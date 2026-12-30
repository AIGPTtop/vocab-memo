/**
 * PDF Dictation Export View (faithful to uploaded reference template):
 * - Filter by date (all / single / range / multi-select chips) AND count (all / newest N / mistake-priority N)
 * - Live "- 模版效果图 -" WYSIWYG preview using exact same renderer as #print-root
 * - 3 Template cards: A4 默写 (dual folded bidirectional) / 中文词表 (spell words) / 英文词表 (write meanings)
 * - Shuffle toggle ("乱序导出") + full-width orange "导出 PDF 词表" CTA
 */

import { getAllWords, filterAndSortWords, getDatesSummaryFromWords, getLocalDateStr } from '../store.js';
import { shuffleArray, getDisplayMeaning } from '../review.js';
import { escapeHtml, showToast } from './utils.js';

let exportState = {
  title: 'VocabMemo 词汇默写表',
  dateMode: 'all', // 'all' | 'single' | 'range' | 'multi' | 'custom'
  singleDate: getLocalDateStr(),
  startDate: getLocalDateStr(),
  endDate: getLocalDateStr(),
  selectedDates: [],
  customWordIds: null,
  onlyMistakes: false,
  sortBy: 'newest', // 'newest' | 'mistake' | 'alpha'
  limitMode: 'all', // 'all' | 'custom'
  limitCount: 20,
  rowsPerPage: 20,
  template: 'dual', // 'dual' | 'zh' | 'en'
  shuffle: false,
  previewPage: 0,
};

let cachedOrderedWords = [];
let cachedShuffleSeed = '';

export function applyExportPreset(preset = {}) {
  exportState = {
    ...exportState,
    customWordIds: null,
    ...preset,
    previewPage: 0,
  };
  cachedShuffleSeed = '';
}

export function paginateWords(words, rowsPerPage = 20) {
  const size = Math.max(1, Number(rowsPerPage) || 20);
  const pages = [];
  for (let i = 0; i < words.length; i += size) {
    pages.push(words.slice(i, i + size));
  }
  return pages;
}

export function buildSheetHtml(pageWords, { title, template, pageIndex, totalPages, startNumber, dateLabel }) {
  const tipLine =
    template === 'dual'
      ? '沿中间虚线对折<br/>正反自测，展开核对'
      : template === 'zh'
        ? '看中文默写英文<br/>完成后勾选核对'
        : '看英文默写释义<br/>完成后勾选核对';

  const headerHtml = `
    <div class="sheet-top">
      <div class="sheet-title-wrap">
        <h2 class="sheet-title">${escapeHtml(title || 'VocabMemo 词汇默写表')}</h2>
        <div class="sheet-date-line">
          <span aria-hidden="true">📅</span>
          <span class="line-blank">${escapeHtml(dateLabel || '')}</span>
        </div>
      </div>
      <div class="sheet-tip-box">${tipLine}</div>
    </div>
  `;

  const footerHtml = `
    <div class="sheet-footer">
      <span>VocabMemo 随身词典 · 默写纸</span>
      <span>第 ${pageIndex + 1} / ${Math.max(1, totalPages)} 页</span>
    </div>
  `;

  if (template === 'dual') {
    const pairedRows = pageWords
      .map((w, idx) => {
        const rowClass = idx % 2 === 0 ? 'row-even' : 'row-odd';
        const num = startNumber + idx;
        return `
          <tr class="${rowClass}">
            <td class="col-idx">${num}</td>
            <td class="col-word">${escapeHtml(w.word)}</td>
            <td class="col-meaning"></td>
            <td class="col-check fold-seam"><span class="sheet-checkbox"></span></td>
            <td class="col-idx">${num}</td>
            <td class="col-word"></td>
            <td class="col-meaning">${escapeHtml(getDisplayMeaning(w))}</td>
            <td class="col-check"><span class="sheet-checkbox"></span></td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="a4-sheet">
        ${headerHtml}
        <div class="sheet-dual-wrap">
          <table class="sheet-table dual-table">
            <thead>
              <tr>
                <th class="col-idx"></th>
                <th class="col-word">Word</th>
                <th class="col-meaning">Meaning</th>
                <th class="col-check fold-seam"></th>
                <th class="col-idx"></th>
                <th class="col-word">Word</th>
                <th class="col-meaning">Meaning</th>
                <th class="col-check"></th>
              </tr>
            </thead>
            <tbody>${pairedRows}</tbody>
          </table>
        </div>
        ${footerHtml}
      </div>
    `;
  }

  const showWord = template === 'en';
  const showMeaning = template === 'zh';
  const singleRows = pageWords
    .map((w, idx) => {
      const rowClass = idx % 2 === 0 ? 'row-even' : 'row-odd';
      const num = startNumber + idx;
      return `
        <tr class="${rowClass}">
          <td class="col-idx">${num}</td>
          <td class="col-word">${showWord ? escapeHtml(w.word) : ''}</td>
          <td class="col-meaning">${showMeaning ? escapeHtml(getDisplayMeaning(w)) : ''}</td>
          <td class="col-check"><span class="sheet-checkbox"></span></td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="a4-sheet">
      ${headerHtml}
      <div class="sheet-single-wrap">
        <table class="sheet-table single">
          <thead>
            <tr>
              <th class="col-idx"></th>
              <th class="col-word">Word</th>
              <th class="col-meaning">Meaning</th>
              <th class="col-check"></th>
            </tr>
          </thead>
          <tbody>${singleRows}</tbody>
        </table>
      </div>
      ${footerHtml}
    </div>
  `;
}

function getFilteredWordsForExport(allWords) {
  let base;
  if (exportState.dateMode === 'custom' && Array.isArray(exportState.customWordIds)) {
    const idSet = new Set(exportState.customWordIds);
    base = allWords.filter((w) => idSet.has(w.id));
  } else {
    base = filterAndSortWords(allWords, {
      dateMode: exportState.dateMode === 'custom' ? 'all' : exportState.dateMode,
      singleDate: exportState.singleDate,
      startDate: exportState.startDate,
      endDate: exportState.endDate,
      selectedDates: exportState.selectedDates,
      onlyMistakes: exportState.onlyMistakes,
      sortBy: exportState.sortBy,
      limit: exportState.limitMode === 'custom' ? exportState.limitCount : 0,
    });
  }

  const key = `${base.map((w) => w.id).join(',')}|${exportState.shuffle}`;
  if (key !== cachedShuffleSeed) {
    cachedShuffleSeed = key;
    cachedOrderedWords = exportState.shuffle ? shuffleArray(base) : base;
  }
  return cachedOrderedWords;
}

function getDateLabelForSheet() {
  if (exportState.dateMode === 'single') return exportState.singleDate;
  if (exportState.dateMode === 'range') return `${exportState.startDate || ''} ~ ${exportState.endDate || ''}`;
  if (exportState.dateMode === 'multi' && exportState.selectedDates.length > 0) {
    return exportState.selectedDates.slice(0, 3).join(', ') + (exportState.selectedDates.length > 3 ? '…' : '');
  }
  return '';
}

export async function renderExportView(container, ctx) {
  const allWords = await getAllWords();
  const dateSummaries = getDatesSummaryFromWords(allWords);
  const selectedWords = getFilteredWordsForExport(allWords);
  const pages = paginateWords(selectedWords, exportState.rowsPerPage);
  const totalPages = Math.max(1, pages.length);

  if (exportState.previewPage >= totalPages) {
    exportState.previewPage = 0;
  }

  const currentPageWords = pages[exportState.previewPage] || [];
  const startNumber = exportState.previewPage * exportState.rowsPerPage + 1;
  const dateLabel = getDateLabelForSheet();
  const displayTitle = exportState.shuffle ? `${exportState.title}（乱序版）` : exportState.title;

  container.innerHTML = `
    <div class="export-topbar">
      <h2>${escapeHtml(displayTitle)}</h2>
      <p>共 ${selectedWords.length} 词 &nbsp;${pages.length} 页${exportState.dateMode === 'custom' ? ' · 来自复习错词' : ''}</p>
    </div>

    <div class="card export-filters-card">
      <div class="section-header" style="margin-bottom:10px;">
        <div>
          <h3 class="section-title" style="font-size:15px;">筛选与排版设置</h3>
        </div>
        ${allWords.length === 0 ? `
          <button class="btn btn-sm btn-primary" id="exp-import-demo-btn" type="button">导入 10 个示例词预览</button>
        ` : exportState.dateMode === 'custom' ? `
          <button class="btn btn-sm" id="exp-clear-custom-btn" type="button">切回全部筛选</button>
        ` : ''}
      </div>

      <div class="form-grid">
        <div class="form-field">
          <label>词表标题</label>
          <input id="exp-title-input" class="input" type="text" value="${escapeHtml(exportState.title)}" placeholder="例如：今日词汇闪过 · 复习中" />
        </div>
        <div class="form-field">
          <label>每页行数</label>
          <select id="exp-rows-select" class="select">
            <option value="10" ${exportState.rowsPerPage === 10 ? 'selected' : ''}>10 词 / 页（大字宽松）</option>
            <option value="15" ${exportState.rowsPerPage === 15 ? 'selected' : ''}>15 词 / 页（适中）</option>
            <option value="20" ${exportState.rowsPerPage === 20 ? 'selected' : ''}>20 词 / 页（标准 A4）</option>
            <option value="25" ${exportState.rowsPerPage === 25 ? 'selected' : ''}>25 词 / 页（紧凑）</option>
          </select>
        </div>

        <div class="form-field full">
          <label>按日期筛选</label>
          <div class="filter-pills">
            <button class="pill-tab ${exportState.dateMode === 'all' ? 'active' : ''}" type="button" data-exp-datemode="all">全部日期</button>
            <button class="pill-tab ${exportState.dateMode === 'single' ? 'active' : ''}" type="button" data-exp-datemode="single">指定单日</button>
            <button class="pill-tab ${exportState.dateMode === 'range' ? 'active' : ''}" type="button" data-exp-datemode="range">日期区间</button>
            <button class="pill-tab ${exportState.dateMode === 'multi' ? 'active' : ''}" type="button" data-exp-datemode="multi">多选日期</button>
          </div>
        </div>

        ${exportState.dateMode === 'single' ? `
          <div class="form-field">
            <label>选择日期</label>
            <input id="exp-single-date" class="input" type="date" value="${escapeHtml(exportState.singleDate)}" />
          </div>
        ` : exportState.dateMode === 'range' ? `
          <div class="form-field">
            <label>开始日期</label>
            <input id="exp-start-date" class="input" type="date" value="${escapeHtml(exportState.startDate)}" />
          </div>
          <div class="form-field">
            <label>结束日期</label>
            <input id="exp-end-date" class="input" type="date" value="${escapeHtml(exportState.endDate)}" />
          </div>
        ` : exportState.dateMode === 'multi' ? `
          <div class="form-field full">
            <label>勾选要导出的日期（可多选）</label>
            <div class="date-chip-grid">
              ${dateSummaries.length === 0 ? '<span style="font-size:12px; color:var(--muted);">暂无日期记录</span>' : dateSummaries.map((g) => `
                <button class="date-chip ${exportState.selectedDates.includes(g.date) ? 'active' : ''}" type="button" data-exp-datechip="${escapeHtml(g.date)}">
                  ${escapeHtml(g.date)} (${g.count})
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="form-field">
          <label>按数量导出</label>
          <div style="display:flex; gap:8px;">
            <select id="exp-limit-mode" class="select" style="flex:1;">
              <option value="all" ${exportState.limitMode === 'all' ? 'selected' : ''}>全部单词</option>
              <option value="custom" ${exportState.limitMode === 'custom' ? 'selected' : ''}>限定前 N 个词</option>
            </select>
            ${exportState.limitMode === 'custom' ? `
              <input id="exp-limit-count" class="input" type="number" min="1" max="1000" value="${exportState.limitCount}" style="width:92px;" />
            ` : ''}
          </div>
        </div>

        <div class="form-field">
          <label>排序规则</label>
          <select id="exp-sort-select" class="select">
            <option value="newest" ${exportState.sortBy === 'newest' ? 'selected' : ''}>按日期最新优先</option>
            <option value="mistake" ${exportState.sortBy === 'mistake' ? 'selected' : ''}>按错题/易错优先</option>
            <option value="alpha" ${exportState.sortBy === 'alpha' ? 'selected' : ''}>按字母 A-Z</option>
          </select>
        </div>

        <div class="form-field full">
          <label style="display:inline-flex; align-items:center; gap:8px; cursor:pointer; font-size:13px;">
            <input id="exp-mistakes-only" type="checkbox" ${exportState.onlyMistakes ? 'checked' : ''} />
            仅导出错题本中的单词
          </label>
        </div>
      </div>
    </div>

    <!-- Live Preview Frame (matching reference screenshot) -->
    <div class="export-preview-frame">
      <div class="template-banner-wrap">
        <span class="template-banner">- 模版效果图 -</span>
      </div>

      ${currentPageWords.length === 0 ? `
        <div class="empty-state">
          <h4>当前筛选条件下没有单词</h4>
          <p>请调整日期/数量筛选条件，或先导入示例词库体验默写排版效果。</p>
        </div>
      ` : `
        <div class="preview-scroll">
          ${buildSheetHtml(currentPageWords, {
            title: displayTitle,
            template: exportState.template,
            pageIndex: exportState.previewPage,
            totalPages: pages.length,
            startNumber,
            dateLabel,
          })}
        </div>
        ${pages.length > 1 ? `
          <div class="preview-pager">
            <button class="btn btn-sm" id="exp-prev-page" type="button" ${exportState.previewPage === 0 ? 'disabled' : ''}>上一页</button>
            <span>预览第 ${exportState.previewPage + 1} / ${pages.length} 页</span>
            <button class="btn btn-sm" id="exp-next-page" type="button" ${exportState.previewPage >= pages.length - 1 ? 'disabled' : ''}>下一页</button>
          </div>
        ` : ''}
      `}
    </div>

    <!-- Bottom Mode Cards (exact match to screenshot) -->
    <div class="export-mode-grid">
      <button class="export-mode-card ${exportState.template === 'dual' ? 'active' : ''}" type="button" data-exp-tpl="dual">
        <strong>A4 默写</strong>
        <span>单词、释义双向测试</span>
      </button>
      <button class="export-mode-card ${exportState.template === 'zh' ? 'active' : ''}" type="button" data-exp-tpl="zh">
        <strong>中文词表</strong>
        <span>默写单词</span>
      </button>
      <button class="export-mode-card ${exportState.template === 'en' ? 'active' : ''}" type="button" data-exp-tpl="en">
        <strong>英文词表</strong>
        <span>默写释义</span>
      </button>
    </div>

    <div class="shuffle-row">
      <strong>乱序导出</strong>
      <label class="toggle-switch" aria-label="乱序导出">
        <input id="exp-shuffle-toggle" type="checkbox" ${exportState.shuffle ? 'checked' : ''} />
        <span class="toggle-slider"></span>
      </label>
    </div>

    <button class="export-cta-btn" id="exp-print-btn" type="button" ${selectedWords.length === 0 ? 'disabled' : ''}>
      导出 PDF 词表
    </button>
    <p style="text-align:center; font-size:12px; color:var(--muted); margin-top:8px;">
      点击后请在打印窗口将目标打印机选为「另存为 PDF」，并勾选「背景图形」以保留柔和橘粉斑马纹。
    </p>
  `;

  bindExportEvents(container, ctx, selectedWords, pages, displayTitle, dateLabel);
}

function bindExportEvents(container, ctx, selectedWords, pages, displayTitle, dateLabel) {
  container.querySelector('#exp-import-demo-btn')?.addEventListener('click', async () => {
    await ctx.importDemoWords();
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-clear-custom-btn')?.addEventListener('click', () => {
    exportState.dateMode = 'all';
    exportState.customWordIds = null;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-title-input')?.addEventListener('input', (e) => {
    exportState.title = e.target.value;
    const sheetTitleEl = container.querySelector('.sheet-title');
    const topH2 = container.querySelector('.export-topbar h2');
    const nextTitle = exportState.shuffle ? `${exportState.title}（乱序版）` : exportState.title;
    if (sheetTitleEl) sheetTitleEl.textContent = nextTitle || 'VocabMemo 词汇默写表';
    if (topH2) topH2.textContent = nextTitle || 'VocabMemo 词汇默写表';
  });

  container.querySelector('#exp-rows-select')?.addEventListener('change', (e) => {
    exportState.rowsPerPage = Number(e.target.value) || 20;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelectorAll('[data-exp-datemode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      exportState.dateMode = btn.getAttribute('data-exp-datemode');
      exportState.customWordIds = null;
      exportState.previewPage = 0;
      renderExportView(container, ctx);
    });
  });

  container.querySelector('#exp-single-date')?.addEventListener('change', (e) => {
    exportState.singleDate = e.target.value;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });
  container.querySelector('#exp-start-date')?.addEventListener('change', (e) => {
    exportState.startDate = e.target.value;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });
  container.querySelector('#exp-end-date')?.addEventListener('change', (e) => {
    exportState.endDate = e.target.value;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelectorAll('[data-exp-datechip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-exp-datechip');
      const set = new Set(exportState.selectedDates);
      if (set.has(d)) set.delete(d);
      else set.add(d);
      exportState.selectedDates = [...set].sort();
      exportState.previewPage = 0;
      renderExportView(container, ctx);
    });
  });

  container.querySelector('#exp-limit-mode')?.addEventListener('change', (e) => {
    exportState.limitMode = e.target.value;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-limit-count')?.addEventListener('change', (e) => {
    exportState.limitCount = Math.max(1, Number(e.target.value) || 20);
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-sort-select')?.addEventListener('change', (e) => {
    exportState.sortBy = e.target.value;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-mistakes-only')?.addEventListener('change', (e) => {
    exportState.onlyMistakes = e.target.checked;
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-prev-page')?.addEventListener('click', () => {
    exportState.previewPage = Math.max(0, exportState.previewPage - 1);
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-next-page')?.addEventListener('click', () => {
    exportState.previewPage = Math.min(pages.length - 1, exportState.previewPage + 1);
    renderExportView(container, ctx);
  });

  container.querySelectorAll('[data-exp-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      exportState.template = btn.getAttribute('data-exp-tpl');
      renderExportView(container, ctx);
    });
  });

  container.querySelector('#exp-shuffle-toggle')?.addEventListener('change', (e) => {
    exportState.shuffle = e.target.checked;
    cachedShuffleSeed = ''; // force reshuffle
    exportState.previewPage = 0;
    renderExportView(container, ctx);
  });

  container.querySelector('#exp-print-btn')?.addEventListener('click', () => {
    if (selectedWords.length === 0) {
      showToast('当前没有可导出的单词', 'warning');
      return;
    }
    const printRoot = document.getElementById('print-root');
    if (!printRoot) return;

    printRoot.innerHTML = pages
      .map((pageWords, idx) =>
        buildSheetHtml(pageWords, {
          title: displayTitle,
          template: exportState.template,
          pageIndex: idx,
          totalPages: pages.length,
          startNumber: idx * exportState.rowsPerPage + 1,
          dateLabel,
        }),
      )
      .join('');

    const origTitle = document.title;
    const safeTitle = (displayTitle || 'VocabMemo').replace(/[\\/:*?"<>|]/g, '_');
    document.title = `${safeTitle}_${getLocalDateStr()}`;

    const restore = () => {
      document.title = origTitle;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);

    setTimeout(() => window.print(), 60);
  });
}
