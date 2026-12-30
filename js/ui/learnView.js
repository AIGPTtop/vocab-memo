/**
 * Learn View:
 * - Type English word -> Enter/Confirm -> Show POS, Chinese meaning, roots, mnemonic, examples, UK/US audio
 * - Supports inline editing, force AI refresh, and saving to chosen date (default today)
 * - Displays today's learned words below for quick review
 */

import { lookupWord } from '../aiLookup.js';
import { playWord } from '../audio.js';
import { getAllWords, getLocalDateStr, upsertWord } from '../store.js';
import { escapeHtml, showToast, parseMeaningsText, meaningsToText } from './utils.js';

let currentDraft = null;
let currentSource = '';
let currentWarning = '';
let selectedDate = getLocalDateStr();
let editMode = false;
let isLoading = false;
let lastQuery = '';

export async function renderLearnView(container, ctx) {
  const allWords = await getAllWords();
  const todayStr = getLocalDateStr();
  const dateWords = allWords
    .filter((w) => (w.learnedDates || []).includes(selectedDate))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <div>
          <h2 class="section-title">学习录入</h2>
          <p class="section-sub">输入英文单词回车确认，自动解析词性、中文、词根记忆法与易混干扰项，按日期归档</p>
        </div>
        <button class="btn btn-sm" id="learn-import-demo-btn" type="button" ${allWords.length > 0 ? 'style="display:none"' : ''}>
          导入 10 个示例词体验
        </button>
      </div>

      <form id="lookup-form" class="lookup-bar" autocomplete="off">
        <input
          id="word-input"
          class="input lookup-input"
          type="text"
          placeholder="输入英文单词，例如：corresponding / adapt"
          value="${escapeHtml(lastQuery)}"
          spellcheck="false"
          autocapitalize="none"
          autofocus
        />
        <input id="learn-date-input" class="input date-input" type="date" value="${escapeHtml(selectedDate)}" aria-label="记录日期" />
        <button id="lookup-submit-btn" class="btn btn-primary" type="submit" style="min-height:50px; padding:0 22px;" ${isLoading ? 'disabled' : ''}>
          ${isLoading ? '解析中…' : '查询单词'}
        </button>
      </form>
    </div>

    ${renderDraftCard()}

    <div class="card">
      <div class="section-header">
        <div>
          <h3 class="section-title" style="font-size:16px;">${selectedDate === todayStr ? '今日' : escapeHtml(selectedDate)} 已学单词（${dateWords.length}）</h3>
          <p class="section-sub">点击单词可重新查看详情或播报发音</p>
        </div>
        ${dateWords.length > 0 ? `
          <div style="display:flex; gap:8px;">
            <button class="btn btn-sm" id="learn-review-date-btn" type="button">复习本日</button>
            <button class="btn btn-sm" id="learn-export-date-btn" type="button">导出本日 PDF</button>
          </div>
        ` : ''}
      </div>
      ${dateWords.length === 0 ? `
        <div class="empty-state" style="padding:20px 12px;">
          <p style="margin:0;">该日期还没有记录单词，在上方输入一个单词开始吧。</p>
        </div>
      ` : `
        <div class="today-chips">
          ${dateWords.map((w) => `
            <button class="word-chip" type="button" data-quick-word="${escapeHtml(w.word)}">
              <strong>${escapeHtml(w.word)}</strong>
              <span class="chip-zh">${escapeHtml((w.shortMeaning || '').replace(/\n/g, ' '))}</span>
            </button>
          `).join('')}
        </div>
      `}
    </div>
  `;

  bindLearnEvents(container, ctx);
}

function renderDraftCard() {
  if (isLoading) {
    return `
      <div class="card" style="text-align:center; padding:34px 16px;">
        <div style="font-size:15px; font-weight:700; color:var(--primary);">正在解析「${escapeHtml(lastQuery)}」…</div>
        <p class="section-sub" style="margin-top:6px;">正在获取音标、释义、词根词缀及 3 个易混干扰项</p>
      </div>
    `;
  }

  if (!currentDraft) return '';

  const w = currentDraft;
  const sourceBadge =
    currentSource === 'ai'
      ? '<span class="badge badge-green">AI 深度解析</span>'
      : currentSource === 'cache'
        ? `<span class="badge badge-orange">词典已缓存 · 首次 ${escapeHtml(w.firstLearnedDate || '')}</span>`
        : '<span class="badge badge-amber">免费词典兜底</span>';

  if (editMode) {
    const distractorsText = (w.distractors || [])
      .map((d) => `${d.zh} | ${d.confusedWith || ''} | ${d.reason || ''}`)
      .join('\n');
    const examplesText = (w.examples || [])
      .map((e) => `${e.en} | ${e.zh || ''}`)
      .join('\n');

    return `
      <div class="card">
        <div class="section-header">
          <div>
            <h3 class="section-title">编辑「${escapeHtml(w.word)}」</h3>
            <p class="section-sub">你可以自由微调释义、词根、例句或易混干扰项</p>
          </div>
          <button class="btn btn-sm" id="cancel-edit-btn" type="button">取消编辑</button>
        </div>

        <form id="draft-edit-form" class="form-grid">
          <div class="form-field">
            <label>美式音标</label>
            <input class="input" name="phoneticUS" value="${escapeHtml(w.phoneticUS || '')}" />
          </div>
          <div class="form-field">
            <label>英式音标</label>
            <input class="input" name="phoneticUK" value="${escapeHtml(w.phoneticUK || '')}" />
          </div>
          <div class="form-field full">
            <label>词性与中文释义（每行一条，格式：词性. 中文）</label>
            <textarea class="textarea" name="meanings">${escapeHtml(meaningsToText(w.meanings))}</textarea>
          </div>
          <div class="form-field full">
            <label>精炼释义（用于 A4 PDF 默写表与选择题选项）</label>
            <textarea class="textarea" name="shortMeaning" style="min-height:58px;">${escapeHtml(w.shortMeaning || '')}</textarea>
          </div>
          <div class="form-field full">
            <label>词根词缀拆解</label>
            <input class="input" name="roots" value="${escapeHtml(w.etymology?.roots || '')}" />
          </div>
          <div class="form-field full">
            <label>联想记忆法</label>
            <textarea class="textarea" name="mnemonic" style="min-height:58px;">${escapeHtml(w.etymology?.mnemonic || '')}</textarea>
          </div>
          <div class="form-field full">
            <label>用法笔记 / 辨析</label>
            <input class="input" name="notes" value="${escapeHtml(w.etymology?.notes || '')}" />
          </div>
          <div class="form-field full">
            <label>例句（每行一条，格式：英文 | 中文）</label>
            <textarea class="textarea" name="examples">${escapeHtml(examplesText)}</textarea>
          </div>
          <div class="form-field full">
            <label>3 个易混干扰项（每行一条，格式：干扰中文释义 | 易混原词 | 原因）</label>
            <textarea class="textarea" name="distractors">${escapeHtml(distractorsText)}</textarea>
          </div>
          <div class="form-field full" style="display:flex; gap:10px; flex-direction:row; justify-content:flex-end;">
            <button class="btn" id="apply-edit-btn" type="submit">保存修改</button>
          </div>
        </form>
      </div>
    `;
  }

  const alreadyToday = (w.learnedDates || []).includes(selectedDate) && currentSource === 'cache';

  return `
    <div class="card">
      ${currentWarning ? `<div class="alert alert-warning">${escapeHtml(currentWarning)}</div>` : ''}

      <div class="word-hero">
        <div>
          <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
            <h3 class="word-title">${escapeHtml(w.word)}</h3>
            ${sourceBadge}
          </div>
          <div class="audio-row">
            <button class="audio-btn" type="button" data-play-accent="uk">
              🔊 英 ${escapeHtml(w.phoneticUK || 'UK')}
            </button>
            <button class="audio-btn" type="button" data-play-accent="us">
              🔊 美 ${escapeHtml(w.phoneticUS || 'US')}
            </button>
          </div>
        </div>

        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-sm" id="re-lookup-ai-btn" type="button" title="跳过缓存重新调用 AI 或词典解析">重新解析</button>
          <button class="btn btn-sm" id="edit-draft-btn" type="button">编辑内容</button>
        </div>
      </div>

      <div class="detail-block">
        <div class="detail-label">词性与中文释义</div>
        <div class="meaning-list">
          ${(w.meanings && w.meanings.length > 0 ? w.meanings : [{ pos: '', zh: w.shortMeaning || '待补充' }]).map((m) => `
            <div class="meaning-item">
              ${m.pos ? `<span class="pos-tag">${escapeHtml(m.pos)}</span>` : ''}
              <span>${escapeHtml(m.zh)}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="detail-block highlight">
        <div class="detail-label">词根词缀与联想记忆</div>
        <div><strong>词根拆解：</strong>${escapeHtml(w.etymology?.roots || '暂无')}</div>
        ${w.etymology?.mnemonic ? `<div style="margin-top:6px;"><strong>记忆法：</strong>${escapeHtml(w.etymology.mnemonic)}</div>` : ''}
        ${w.etymology?.notes ? `<div style="margin-top:6px; font-size:13px; color:var(--ink-secondary);"><strong>补充笔记：</strong>${escapeHtml(w.etymology.notes)}</div>` : ''}
      </div>

      ${(w.examples && w.examples.length > 0) ? `
        <div class="detail-block">
          <div class="detail-label">双语例句</div>
          ${w.examples.map((ex) => `
            <div class="example-item">
              <div class="example-en">${escapeHtml(ex.en)}</div>
              ${ex.zh ? `<div class="example-zh">${escapeHtml(ex.zh)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="detail-block">
        <div class="detail-label">复习易错干扰项预览（4 选 1 题型将使用）</div>
        <div class="distractor-grid">
          ${(w.distractors || []).slice(0, 3).map((d) => `
            <div class="distractor-chip">
              <strong>${escapeHtml(d.zh)}</strong>
              ${d.confusedWith ? `<small>易混原词：${escapeHtml(d.confusedWith)}</small>` : ''}
              ${d.reason ? `<small>${escapeHtml(d.reason)}</small>` : ''}
            </div>
          `).join('')}
        </div>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-top:16px;">
        <span style="font-size:13px; color:var(--muted);">
          ${alreadyToday ? `该词已记录在 ${escapeHtml(selectedDate)}，点击确认可更新当前内容。` : `将写入日期：${escapeHtml(selectedDate)}`}
        </span>
        <button class="btn btn-primary btn-pill" id="confirm-save-word-btn" type="button" style="min-width:190px; min-height:46px;">
          ${alreadyToday ? '更新词典记录' : '确认写入词典'}
        </button>
      </div>
    </div>
  `;
}

function bindLearnEvents(container, ctx) {
  const form = container.querySelector('#lookup-form');
  const wordInput = container.querySelector('#word-input');
  const dateInput = container.querySelector('#learn-date-input');

  dateInput?.addEventListener('change', () => {
    selectedDate = dateInput.value || getLocalDateStr();
    renderLearnView(container, ctx);
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = (wordInput?.value || '').trim();
    if (!q) {
      showToast('请输入英文单词', 'warning');
      wordInput?.focus();
      return;
    }
    lastQuery = q;
    editMode = false;
    isLoading = true;
    renderLearnView(container, ctx);
    try {
      const res = await lookupWord(q, { forceRefresh: false });
      currentDraft = res.data;
      currentSource = res.source;
      currentWarning = res.warning;
    } catch (err) {
      showToast(err?.message || '查询失败', 'error');
      currentDraft = null;
    } finally {
      isLoading = false;
      renderLearnView(container, ctx);
    }
  });

  container.querySelector('#learn-import-demo-btn')?.addEventListener('click', async () => {
    await ctx.importDemoWords();
    renderLearnView(container, ctx);
  });

  container.querySelector('#learn-review-date-btn')?.addEventListener('click', () => {
    ctx.navigateTo('review', { scope: 'dateRange', startDate: selectedDate, endDate: selectedDate });
  });

  container.querySelector('#learn-export-date-btn')?.addEventListener('click', () => {
    ctx.navigateTo('export', { dateMode: 'single', singleDate: selectedDate });
  });

  container.querySelectorAll('[data-quick-word]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const w = btn.getAttribute('data-quick-word');
      lastQuery = w;
      editMode = false;
      const res = await lookupWord(w, { forceRefresh: false });
      currentDraft = res.data;
      currentSource = res.source;
      currentWarning = res.warning;
      renderLearnView(container, ctx);
      playWord(res.data.word, 'us', res.data.audioUS);
    });
  });

  container.querySelectorAll('[data-play-accent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!currentDraft) return;
      const accent = btn.getAttribute('data-play-accent');
      const url = accent === 'uk' ? currentDraft.audioUK : currentDraft.audioUS;
      playWord(currentDraft.word, accent, url);
    });
  });

  container.querySelector('#re-lookup-ai-btn')?.addEventListener('click', async () => {
    if (!currentDraft) return;
    isLoading = true;
    renderLearnView(container, ctx);
    try {
      const res = await lookupWord(currentDraft.word, { forceRefresh: true });
      currentDraft = {
        ...currentDraft,
        ...res.data,
        learnedDates: currentDraft.learnedDates,
        stats: currentDraft.stats,
      };
      currentSource = res.source;
      currentWarning = res.warning;
      showToast(res.source === 'ai' ? 'AI 重新解析完成' : '已使用免费词典重新解析', 'success');
    } catch (err) {
      showToast(err?.message || '重新解析失败', 'error');
    } finally {
      isLoading = false;
      renderLearnView(container, ctx);
    }
  });

  container.querySelector('#edit-draft-btn')?.addEventListener('click', () => {
    editMode = true;
    renderLearnView(container, ctx);
  });

  container.querySelector('#cancel-edit-btn')?.addEventListener('click', () => {
    editMode = false;
    renderLearnView(container, ctx);
  });

  container.querySelector('#draft-edit-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentDraft) return;
    const fd = new FormData(e.currentTarget);
    const meanings = parseMeaningsText(fd.get('meanings'));
    const examples = String(fd.get('examples') || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [en, zh] = line.split('|').map((s) => s.trim());
        return { en: en || '', zh: zh || '' };
      })
      .filter((x) => x.en || x.zh);
    const distractors = String(fd.get('distractors') || '')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [zh, confusedWith, reason] = line.split('|').map((s) => s.trim());
        return { zh: zh || '', confusedWith: confusedWith || '', reason: reason || '' };
      })
      .filter((x) => x.zh);

    currentDraft = {
      ...currentDraft,
      phoneticUS: String(fd.get('phoneticUS') || '').trim(),
      phoneticUK: String(fd.get('phoneticUK') || '').trim(),
      meanings: meanings.length > 0 ? meanings : currentDraft.meanings,
      shortMeaning: String(fd.get('shortMeaning') || '').trim() || currentDraft.shortMeaning,
      etymology: {
        roots: String(fd.get('roots') || '').trim(),
        mnemonic: String(fd.get('mnemonic') || '').trim(),
        notes: String(fd.get('notes') || '').trim(),
      },
      examples,
      distractors,
    };
    editMode = false;
    showToast('已更新预览内容，请点击「确认写入词典」保存', 'info');
    renderLearnView(container, ctx);
  });

  container.querySelector('#confirm-save-word-btn')?.addEventListener('click', async () => {
    if (!currentDraft) return;
    try {
      const saved = await upsertWord(currentDraft, { dateToAdd: selectedDate });
      currentDraft = saved;
      currentSource = 'cache';
      showToast(`已将「${saved.word}」写入 ${selectedDate} 词典`, 'success');
      await ctx.refreshNavStats();
      ctx.scheduleAutoSync();
      // Reset focus neatly for continuous typing
      lastQuery = '';
      renderLearnView(container, ctx);
      container.querySelector('#word-input')?.focus();
    } catch (err) {
      showToast(err?.message || '写入词典失败', 'error');
    }
  });
}
