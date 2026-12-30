/**
 * Dictionary Management View:
 * - Date-grouped timeline with quick "复习本日" & "导出本日 PDF"
 * - Search bar + filter tabs (全部 / 错题本)
 * - Word detail/edit modal with UK/US audio, AI refresh, stats reset, delete
 */

import {
  getAllWords,
  getDatesSummaryFromWords,
  upsertWord,
  softDeleteWord,
  resetWordStats,
} from '../store.js';
import { lookupWord } from '../aiLookup.js';
import { playWord } from '../audio.js';
import { escapeHtml, showToast, parseMeaningsText, meaningsToText } from './utils.js';

let searchQuery = '';
let filterMode = 'all'; // 'all' | 'mistakes'

export async function renderDictView(container, ctx) {
  const allWords = await getAllWords();
  const q = searchQuery.trim().toLowerCase();

  const filtered = allWords.filter((w) => {
    if (filterMode === 'mistakes' && (w.stats?.wrongCount || 0) === 0) return false;
    if (!q) return true;
    const hay = `${w.word} ${w.shortMeaning} ${w.etymology?.roots || ''} ${(w.meanings || []).map((m) => m.zh).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  const groups = getDatesSummaryFromWords(filtered);
  const mistakeTotal = allWords.filter((w) => (w.stats?.wrongCount || 0) > 0).length;

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <div>
          <h2 class="section-title">我的词典（${allWords.length} 词）</h2>
          <p class="section-sub">按日期归档记录，支持搜索、错题筛选、编辑与快速导出默写 PDF</p>
        </div>
        ${allWords.length === 0 ? `
          <button class="btn btn-sm btn-primary" id="dict-import-demo-btn" type="button">导入 10 个示例词</button>
        ` : ''}
      </div>

      <div class="toolbar-row">
        <input id="dict-search-input" class="input" type="search" placeholder="搜索单词、中文释义或词根…" value="${escapeHtml(searchQuery)}" style="flex:1; min-width:200px;" />
        <div class="filter-pills">
          <button class="pill-tab ${filterMode === 'all' ? 'active' : ''}" type="button" data-filter="all">全部 (${allWords.length})</button>
          <button class="pill-tab ${filterMode === 'mistakes' ? 'active' : ''}" type="button" data-filter="mistakes">错题本 (${mistakeTotal})</button>
        </div>
      </div>
    </div>

    ${groups.length === 0 ? `
      <div class="card empty-state">
        <h4>${filterMode === 'mistakes' ? '太棒了，当前没有错题！' : '词典还是空的'}</h4>
        <p>${filterMode === 'mistakes' ? '复习中答错的单词会自动进入错题本，便于优先强化。' : '去「学习录入」添加单词，或者点击上方按钮导入示例词库。'}</p>
      </div>
    ` : groups.map((g) => `
      <div class="date-group">
        <div class="date-group-header">
          <div class="date-group-title">
            <span>📅 ${escapeHtml(g.date)}</span>
            <span class="badge badge-orange">${g.count} 词</span>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-sm" type="button" data-review-date="${escapeHtml(g.date)}">复习本日</button>
            <button class="btn btn-sm" type="button" data-export-date="${escapeHtml(g.date)}">导出本日 PDF</button>
          </div>
        </div>
        <div>
          ${g.words.map((w) => {
            const wrong = w.stats?.wrongCount || 0;
            const rev = w.stats?.reviewCount || 0;
            return `
              <div class="word-row">
                <div class="word-row-main" data-open-word="${escapeHtml(w.id)}">
                  <div>
                    <span class="word-row-en">${escapeHtml(w.word)}</span>
                    <span class="word-row-ph">${escapeHtml(w.phoneticUS || w.phoneticUK || '')}</span>
                    ${wrong > 0 ? `<span class="badge badge-red">错 ${wrong}</span>` : rev > 0 ? `<span class="badge badge-green">已练 ${rev}</span>` : ''}
                  </div>
                  <div class="word-row-zh">${escapeHtml((w.shortMeaning || '').replace(/\n/g, ' · '))}</div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                  <button class="btn btn-sm" type="button" data-audio-uk="${escapeHtml(w.word)}" data-url="${escapeHtml(w.audioUK || '')}" title="英音">英</button>
                  <button class="btn btn-sm" type="button" data-audio-us="${escapeHtml(w.word)}" data-url="${escapeHtml(w.audioUS || '')}" title="美音">美</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `).join('')}
  `;

  const searchInput = container.querySelector('#dict-search-input');
  searchInput?.addEventListener('input', () => {
    searchQuery = searchInput.value;
    const pos = searchInput.selectionStart;
    renderDictView(container, ctx).then(() => {
      const next = container.querySelector('#dict-search-input');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  });

  container.querySelector('#dict-import-demo-btn')?.addEventListener('click', async () => {
    await ctx.importDemoWords();
    renderDictView(container, ctx);
  });

  container.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filterMode = btn.getAttribute('data-filter');
      renderDictView(container, ctx);
    });
  });

  container.querySelectorAll('[data-review-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-review-date');
      ctx.navigateTo('review', { scope: 'dateRange', startDate: d, endDate: d });
    });
  });

  container.querySelectorAll('[data-export-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const d = btn.getAttribute('data-export-date');
      ctx.navigateTo('export', { dateMode: 'single', singleDate: d });
    });
  });

  container.querySelectorAll('[data-audio-uk]').forEach((btn) => {
    btn.addEventListener('click', () => playWord(btn.getAttribute('data-audio-uk'), 'uk', btn.getAttribute('data-url')));
  });

  container.querySelectorAll('[data-audio-us]').forEach((btn) => {
    btn.addEventListener('click', () => playWord(btn.getAttribute('data-audio-us'), 'us', btn.getAttribute('data-url')));
  });

  container.querySelectorAll('[data-open-word]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.getAttribute('data-open-word');
      const target = allWords.find((w) => w.id === id);
      if (target) openWordDetailModal(target, container, ctx);
    });
  });
}

function openWordDetailModal(word, listContainer, ctx) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;

  const s = word.stats || {};
  const distractorsText = (word.distractors || [])
    .map((d) => `${d.zh} | ${d.confusedWith || ''} | ${d.reason || ''}`)
    .join('\n');
  const examplesText = (word.examples || [])
    .map((e) => `${e.en} | ${e.zh || ''}`)
    .join('\n');

  modalRoot.classList.remove('hidden');
  modalRoot.innerHTML = `
    <div class="modal-panel">
      <div class="modal-header">
        <div>
          <h3>${escapeHtml(word.word)}</h3>
          <div style="font-size:12px; color:var(--muted); margin-top:2px;">
            记录日期：${escapeHtml((word.learnedDates || []).join(', '))} · 复习 ${s.reviewCount || 0} 次 · 答错 ${s.wrongCount || 0} 次
          </div>
        </div>
        <button class="btn btn-sm" id="modal-close-btn" type="button">关闭</button>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
        <button class="audio-btn" id="modal-uk-btn" type="button">🔊 英 ${escapeHtml(word.phoneticUK || 'UK')}</button>
        <button class="audio-btn" id="modal-us-btn" type="button">🔊 美 ${escapeHtml(word.phoneticUS || 'US')}</button>
        <button class="btn btn-sm" id="modal-ai-refresh-btn" type="button">重新 AI 解析</button>
        ${(s.wrongCount || 0) > 0 ? '<button class="btn btn-sm" id="modal-reset-stats-btn" type="button">重置错题统计</button>' : ''}
      </div>

      <form id="modal-edit-word-form" class="form-grid">
        <div class="form-field">
          <label>美式音标</label>
          <input class="input" name="phoneticUS" value="${escapeHtml(word.phoneticUS || '')}" />
        </div>
        <div class="form-field">
          <label>英式音标</label>
          <input class="input" name="phoneticUK" value="${escapeHtml(word.phoneticUK || '')}" />
        </div>
        <div class="form-field full">
          <label>词性与中文释义</label>
          <textarea class="textarea" name="meanings">${escapeHtml(meaningsToText(word.meanings))}</textarea>
        </div>
        <div class="form-field full">
          <label>精炼释义（用于 PDF / 选择题）</label>
          <textarea class="textarea" name="shortMeaning" style="min-height:56px;">${escapeHtml(word.shortMeaning || '')}</textarea>
        </div>
        <div class="form-field full">
          <label>词根词缀</label>
          <input class="input" name="roots" value="${escapeHtml(word.etymology?.roots || '')}" />
        </div>
        <div class="form-field full">
          <label>联想记忆法</label>
          <textarea class="textarea" name="mnemonic" style="min-height:56px;">${escapeHtml(word.etymology?.mnemonic || '')}</textarea>
        </div>
        <div class="form-field full">
          <label>补充笔记</label>
          <input class="input" name="notes" value="${escapeHtml(word.etymology?.notes || '')}" />
        </div>
        <div class="form-field full">
          <label>例句（英文 | 中文）</label>
          <textarea class="textarea" name="examples">${escapeHtml(examplesText)}</textarea>
        </div>
        <div class="form-field full">
          <label>易混干扰项（干扰释义 | 易混原词 | 原因）</label>
          <textarea class="textarea" name="distractors">${escapeHtml(distractorsText)}</textarea>
        </div>
        <div class="form-field full" style="display:flex; flex-direction:row; justify-content:space-between; gap:10px; margin-top:6px;">
          <button class="btn btn-danger" id="modal-delete-word-btn" type="button">删除单词</button>
          <button class="btn btn-primary" type="submit">保存修改</button>
        </div>
      </form>
    </div>
  `;

  const close = () => {
    modalRoot.classList.add('hidden');
    modalRoot.innerHTML = '';
  };

  modalRoot.onclick = (e) => {
    if (e.target === modalRoot) close();
  };
  modalRoot.querySelector('#modal-close-btn')?.addEventListener('click', close);
  modalRoot.querySelector('#modal-uk-btn')?.addEventListener('click', () => playWord(word.word, 'uk', word.audioUK));
  modalRoot.querySelector('#modal-us-btn')?.addEventListener('click', () => playWord(word.word, 'us', word.audioUS));

  modalRoot.querySelector('#modal-reset-stats-btn')?.addEventListener('click', async () => {
    await resetWordStats(word.id);
    showToast('已重置该词的复习与错题统计', 'success');
    await ctx.refreshNavStats();
    ctx.scheduleAutoSync();
    close();
    renderDictView(listContainer, ctx);
  });

  modalRoot.querySelector('#modal-ai-refresh-btn')?.addEventListener('click', async () => {
    const btn = modalRoot.querySelector('#modal-ai-refresh-btn');
    btn.disabled = true;
    btn.textContent = '解析中…';
    try {
      const res = await lookupWord(word.word, { forceRefresh: true });
      const merged = await upsertWord({
        ...word,
        ...res.data,
        learnedDates: word.learnedDates,
        stats: word.stats,
      });
      showToast(res.source === 'ai' ? 'AI 已更新词条内容' : '已用免费词典更新', 'success');
      ctx.scheduleAutoSync();
      openWordDetailModal(merged, listContainer, ctx);
      renderDictView(listContainer, ctx);
    } catch (err) {
      showToast(err?.message || '重新解析失败', 'error');
      btn.disabled = false;
      btn.textContent = '重新 AI 解析';
    }
  });

  modalRoot.querySelector('#modal-delete-word-btn')?.addEventListener('click', async () => {
    await softDeleteWord(word.id);
    showToast(`已移除「${word.word}」`, 'info');
    await ctx.refreshNavStats();
    ctx.scheduleAutoSync();
    close();
    renderDictView(listContainer, ctx);
  });

  modalRoot.querySelector('#modal-edit-word-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const meanings = parseMeaningsText(fd.get('meanings'));
    const examples = String(fd.get('examples') || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [en, zh] = l.split('|').map((s) => s.trim());
        return { en: en || '', zh: zh || '' };
      });
    const distractors = String(fd.get('distractors') || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const [zh, confusedWith, reason] = l.split('|').map((s) => s.trim());
        return { zh: zh || '', confusedWith: confusedWith || '', reason: reason || '' };
      })
      .filter((x) => x.zh);

    await upsertWord({
      ...word,
      phoneticUS: String(fd.get('phoneticUS') || '').trim(),
      phoneticUK: String(fd.get('phoneticUK') || '').trim(),
      meanings: meanings.length > 0 ? meanings : word.meanings,
      shortMeaning: String(fd.get('shortMeaning') || '').trim() || word.shortMeaning,
      etymology: {
        roots: String(fd.get('roots') || '').trim(),
        mnemonic: String(fd.get('mnemonic') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      },
      examples,
      distractors,
    });
    showToast('已保存修改', 'success');
    ctx.scheduleAutoSync();
    close();
    renderDictView(listContainer, ctx);
  });
}
