/**
 * Review View:
 * - Mode 1: 根据中文打英文 (spelling with character-level diff feedback + hints)
 * - Mode 2: 看英文选 4 个中文翻译 (confusable distractors + confusedWith explanations)
 * - Supports Today / Date range / Mistakes only / Smart mistake priority / All
 * - Summary page with one-click "重练本轮错词" and "导出错词 PDF"
 */

import { getAllWords, getLocalDateStr, recordReviewResult } from '../store.js';
import {
  buildReviewQueue,
  checkSpelling,
  diffSpelling,
  buildChoiceOptions,
  getDisplayMeaning,
} from '../review.js';
import { playWord } from '../audio.js';
import { escapeHtml, showToast } from './utils.js';

let setup = {
  scope: 'priority', // 'today' | 'dateRange' | 'mistakes' | 'priority' | 'all'
  startDate: getLocalDateStr(),
  endDate: getLocalDateStr(),
  count: 20,
  mode: 'choice', // 'choice' | 'spell'
  autoAudio: true,
  showRootHint: false,
};

let phase = 'setup'; // 'setup' | 'active' | 'summary'
let queue = [];
let allWordsCache = [];
let currentIndex = 0;
let sessionResults = []; // { word, isCorrect, mode, chosenOption, typed }
let activeOptions = [];
let answered = false;
let lastResult = null;
let spellHintLevel = 0; // 0 none, 1 first/last letter, 2 root
let keyHandler = null;

export function applyReviewPreset(preset = {}) {
  setup = {
    ...setup,
    ...preset,
  };
  phase = 'setup';
}

export function detachReviewKeyHandler() {
  if (keyHandler) {
    document.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
}

export async function renderReviewView(container, ctx) {
  detachReviewKeyHandler();
  allWordsCache = await getAllWords();

  if (phase === 'active' && queue[currentIndex]) {
    renderActiveQuiz(container, ctx);
    return;
  }
  if (phase === 'summary') {
    renderSummary(container, ctx);
    return;
  }
  renderSetup(container, ctx);
}

function renderSetup(container, ctx) {
  detachReviewKeyHandler();
  const todayStr = getLocalDateStr();
  const mistakeCount = allWordsCache.filter((w) => (w.stats?.wrongCount || 0) > 0).length;
  const todayCount = allWordsCache.filter((w) => (w.learnedDates || []).includes(todayStr)).length;
  const previewQueue = buildReviewQueue(allWordsCache, {
    scope: setup.scope,
    todayStr,
    startDate: setup.startDate,
    endDate: setup.endDate,
    count: setup.count,
    shuffle: false,
  });

  container.innerHTML = `
    <div class="card">
      <div class="section-header">
        <div>
          <h2 class="section-title">智能复习</h2>
          <p class="section-sub">支持中文拼写英文、英文 4 选 1 易混干扰项，答错自动进入错题本并提高出现优先级</p>
        </div>
        ${allWordsCache.length === 0 ? `
          <button class="btn btn-sm btn-primary" id="rev-import-demo-btn" type="button">导入 10 个示例词</button>
        ` : ''}
      </div>

      <div style="margin-bottom:16px;">
        <div class="detail-label" style="margin-bottom:8px;">1. 选择复习模式</div>
        <div class="mode-cards-grid">
          <button class="select-card ${setup.mode === 'choice' ? 'active' : ''}" type="button" data-rev-mode="choice">
            <strong>看英文选 4 个中文翻译</strong>
            <span>3 个错误项为形近 / 同根 / 近义易混词，支持快捷键 1-4</span>
          </button>
          <button class="select-card ${setup.mode === 'spell' ? 'active' : ''}" type="button" data-rev-mode="spell">
            <strong>根据中文拼写英文单词</strong>
            <span>拼错时逐字母红绿对比纠错，支持首尾字母与词根提示</span>
          </button>
        </div>
      </div>

      <div style="margin-bottom:16px;">
        <div class="detail-label" style="margin-bottom:8px;">2. 选择复习范围</div>
        <div class="filter-pills">
          <button class="pill-tab ${setup.scope === 'priority' ? 'active' : ''}" type="button" data-rev-scope="priority">易错词智能优先 (${allWordsCache.length})</button>
          <button class="pill-tab ${setup.scope === 'mistakes' ? 'active' : ''}" type="button" data-rev-scope="mistakes">错题本专项 (${mistakeCount})</button>
          <button class="pill-tab ${setup.scope === 'today' ? 'active' : ''}" type="button" data-rev-scope="today">今日已学 (${todayCount})</button>
          <button class="pill-tab ${setup.scope === 'dateRange' ? 'active' : ''}" type="button" data-rev-scope="dateRange">按日期区间</button>
          <button class="pill-tab ${setup.scope === 'all' ? 'active' : ''}" type="button" data-rev-scope="all">全部随机 (${allWordsCache.length})</button>
        </div>

        ${setup.scope === 'dateRange' ? `
          <div class="form-grid" style="margin-top:12px;">
            <div class="form-field">
              <label>开始日期</label>
              <input class="input" id="rev-start-date" type="date" value="${escapeHtml(setup.startDate)}" />
            </div>
            <div class="form-field">
              <label>结束日期</label>
              <input class="input" id="rev-end-date" type="date" value="${escapeHtml(setup.endDate)}" />
            </div>
          </div>
        ` : ''}
      </div>

      <div class="form-grid" style="margin-bottom:18px;">
        <div class="form-field">
          <label>本轮题量</label>
          <select class="select" id="rev-count-select">
            <option value="10" ${setup.count === 10 ? 'selected' : ''}>10 词</option>
            <option value="20" ${setup.count === 20 ? 'selected' : ''}>20 词</option>
            <option value="50" ${setup.count === 50 ? 'selected' : ''}>50 词</option>
            <option value="0" ${setup.count === 0 ? 'selected' : ''}>全部符合条件的词</option>
          </select>
        </div>
        <div class="form-field" style="justify-content:center;">
          <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:14px; margin-top:18px;">
            <input type="checkbox" id="rev-auto-audio" ${setup.autoAudio ? 'checked' : ''} />
            展示英文时自动朗读美音
          </label>
        </div>
      </div>

      <button class="btn btn-primary btn-pill" id="rev-start-btn" type="button" style="width:100%; min-height:50px; font-size:16px;" ${previewQueue.length === 0 ? 'disabled' : ''}>
        ${previewQueue.length === 0 ? '当前范围暂无可复习单词' : `开始复习（本轮 ${previewQueue.length} 词）`}
      </button>
    </div>
  `;

  container.querySelector('#rev-import-demo-btn')?.addEventListener('click', async () => {
    await ctx.importDemoWords();
    renderReviewView(container, ctx);
  });

  container.querySelectorAll('[data-rev-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setup.mode = btn.getAttribute('data-rev-mode');
      renderSetup(container, ctx);
    });
  });

  container.querySelectorAll('[data-rev-scope]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setup.scope = btn.getAttribute('data-rev-scope');
      renderSetup(container, ctx);
    });
  });

  container.querySelector('#rev-start-date')?.addEventListener('change', (e) => {
    setup.startDate = e.target.value;
    renderSetup(container, ctx);
  });
  container.querySelector('#rev-end-date')?.addEventListener('change', (e) => {
    setup.endDate = e.target.value;
    renderSetup(container, ctx);
  });
  container.querySelector('#rev-count-select')?.addEventListener('change', (e) => {
    setup.count = Number(e.target.value);
    renderSetup(container, ctx);
  });
  container.querySelector('#rev-auto-audio')?.addEventListener('change', (e) => {
    setup.autoAudio = e.target.checked;
  });

  container.querySelector('#rev-start-btn')?.addEventListener('click', () => {
    queue = buildReviewQueue(allWordsCache, {
      scope: setup.scope,
      todayStr,
      startDate: setup.startDate,
      endDate: setup.endDate,
      count: setup.count,
      shuffle: setup.scope !== 'priority',
    });
    if (queue.length === 0) {
      showToast('没有可复习的单词', 'warning');
      return;
    }
    currentIndex = 0;
    sessionResults = [];
    prepareQuestion();
    phase = 'active';
    renderActiveQuiz(container, ctx);
  });
}

function prepareQuestion() {
  answered = false;
  lastResult = null;
  spellHintLevel = 0;
  const word = queue[currentIndex];
  if (word && setup.mode === 'choice') {
    activeOptions = buildChoiceOptions(word, allWordsCache);
  } else {
    activeOptions = [];
  }
}

function getSpellHintText(word) {
  if (spellHintLevel <= 0) return '';
  const w = word.word || '';
  const masked =
    w.length <= 2
      ? `${w[0]} _`
      : `${w[0]} ${'_ '.repeat(Math.max(1, w.length - 2))}${w[w.length - 1]}`;
  if (spellHintLevel === 1) {
    return `首尾提示：${masked}（共 ${w.length} 个字母）`;
  }
  return `首尾提示：${masked} ｜ 词根：${word.etymology?.roots || '暂无'}`;
}

function renderActiveQuiz(container, ctx) {
  detachReviewKeyHandler();
  const word = queue[currentIndex];
  const progress = Math.round(((currentIndex + (answered ? 1 : 0)) / queue.length) * 100);
  const wrongCount = word.stats?.wrongCount || 0;

  container.innerHTML = `
    <div class="card review-card">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <button class="btn btn-sm" id="rev-quit-btn" type="button">返回设置</button>
          <span class="badge badge-orange">${setup.mode === 'choice' ? '英文 4 选 1' : '中文拼写'}</span>
          ${wrongCount > 0 ? `<span class="badge badge-red">历史错 ${wrongCount} 次</span>` : ''}
        </div>
        <span style="font-size:13px; font-weight:700; color:var(--ink-secondary);">${currentIndex + 1} / ${queue.length}</span>
      </div>

      <div class="progress-track">
        <div class="progress-fill" style="width:${progress}%"></div>
      </div>

      ${setup.mode === 'choice' ? renderChoiceBody(word) : renderSpellBody(word)}

      ${answered ? renderFeedbackBlock(word) : ''}
    </div>
  `;

  if (!answered && setup.mode === 'choice' && setup.autoAudio) {
    playWord(word.word, 'us', word.audioUS);
  }

  container.querySelector('#rev-quit-btn')?.addEventListener('click', () => {
    phase = 'setup';
    renderReviewView(container, ctx);
  });

  container.querySelectorAll('[data-quiz-accent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const accent = btn.getAttribute('data-quiz-accent');
      playWord(word.word, accent, accent === 'uk' ? word.audioUK : word.audioUS);
    });
  });

  if (setup.mode === 'choice') {
    container.querySelectorAll('[data-choice-idx]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (answered) return;
        const idx = Number(btn.getAttribute('data-choice-idx'));
        await handleChoiceAnswer(idx, container, ctx);
      });
    });

    keyHandler = (e) => {
      if (phase !== 'active' || !container.querySelector('.review-card')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (!answered && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (activeOptions[idx]) handleChoiceAnswer(idx, container, ctx);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        goNextQuestion(container, ctx);
      }
    };
    document.addEventListener('keydown', keyHandler);
  } else {
    const input = container.querySelector('#spell-input');
    if (!answered) input?.focus();

    container.querySelector('#spell-hint-btn')?.addEventListener('click', () => {
      spellHintLevel = Math.min(2, spellHintLevel + 1);
      renderActiveQuiz(container, ctx);
    });

    container.querySelector('#spell-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (answered) {
        goNextQuestion(container, ctx);
        return;
      }
      await handleSpellAnswer(input?.value || '', container, ctx);
    });

    keyHandler = (e) => {
      if (phase !== 'active' || !container.querySelector('.review-card')) return;
      if (answered && e.key === 'Enter') {
        e.preventDefault();
        goNextQuestion(container, ctx);
      }
    };
    document.addEventListener('keydown', keyHandler);
  }

  container.querySelector('#rev-next-btn')?.addEventListener('click', () => {
    goNextQuestion(container, ctx);
  });
}

function renderChoiceBody(word) {
  return `
    <div class="quiz-prompt-box">
      <h2 class="quiz-word">${escapeHtml(word.word)}</h2>
      <div class="audio-row" style="justify-content:center;">
        <button class="audio-btn" type="button" data-quiz-accent="uk">🔊 英 ${escapeHtml(word.phoneticUK || 'UK')}</button>
        <button class="audio-btn" type="button" data-quiz-accent="us">🔊 美 ${escapeHtml(word.phoneticUS || 'US')}</button>
      </div>
    </div>

    <div class="choice-list">
      ${activeOptions.map((opt, idx) => {
        let cls = 'choice-btn';
        if (answered) {
          if (opt.isCorrect) cls += ' correct';
          else if (lastResult && lastResult.chosenIdx === idx) cls += ' wrong';
        }
        return `
          <button class="${cls}" type="button" data-choice-idx="${idx}" ${answered ? 'disabled' : ''}>
            <span class="choice-key">${idx + 1}</span>
            <span>${escapeHtml(opt.zh)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;
}

function renderSpellBody(word) {
  const hint = getSpellHintText(word);
  return `
    <div class="quiz-prompt-box">
      <p class="quiz-meaning">${escapeHtml(getDisplayMeaning(word))}</p>
      ${hint ? `<div style="margin-top:10px; font-size:13px; color:#c25e1b; font-weight:600;">${escapeHtml(hint)}</div>` : ''}
    </div>

    <form id="spell-form">
      <input
        id="spell-input"
        class="spell-input"
        type="text"
        placeholder="输入对应的英文单词，回车确认"
        value="${escapeHtml(lastResult?.typed || '')}"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        ${answered ? 'readonly' : ''}
      />
      ${!answered ? `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:12px;">
          <button class="btn btn-sm" id="spell-hint-btn" type="button">
            ${spellHintLevel === 0 ? '💡 首尾字母提示' : spellHintLevel === 1 ? '💡 再看词根提示' : '已显示全部提示'}
          </button>
          <button class="btn btn-primary" type="submit" style="min-width:130px;">提交确认</button>
        </div>
      ` : ''}
    </form>
  `;
}

function renderFeedbackBlock(word) {
  const isOk = lastResult?.isCorrect;
  const chosenOpt = lastResult?.chosenOption;

  let extraCompare = '';
  if (setup.mode === 'spell' && !isOk) {
    const diffs = diffSpelling(lastResult?.typed || '', word.word);
    extraCompare = `
      <div style="text-align:center; margin:8px 0;">
        <div style="font-size:12px; color:var(--muted);">拼写逐字母对比（绿=正确，黄虚线=漏写，红划线=多写/拼错）</div>
        <div class="diff-line">
          ${diffs.map((d) => {
            if (d.status === 'wrong') {
              return `<span class="diff-char wrong" title="你输入了 ${escapeHtml(d.typed)}">${escapeHtml(d.char)}</span>`;
            }
            return `<span class="diff-char ${d.status}">${escapeHtml(d.char)}</span>`;
          }).join('')}
        </div>
        <div style="font-size:14px;">正确拼写：<strong>${escapeHtml(word.word)}</strong></div>
      </div>
    `;
  }

  if (setup.mode === 'choice' && !isOk && chosenOpt && (chosenOpt.confusedWith || chosenOpt.reason)) {
    extraCompare = `
      <div class="alert alert-danger" style="margin-top:10px; margin-bottom:0;">
        <strong>易混陷阱提醒：</strong>你选的「${escapeHtml(chosenOpt.zh)}」其实是
        <strong>${escapeHtml(chosenOpt.confusedWith || '易混词')}</strong> 的含义。
        ${escapeHtml(chosenOpt.reason || '')}
      </div>
    `;
  }

  return `
    <div class="detail-block ${isOk ? '' : 'highlight'}" style="margin-top:16px;">
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
        <strong style="color:${isOk ? '#047857' : '#b91c1c'}; font-size:15px;">
          ${isOk ? '✅ 回答正确！' : '❌ 答错了，已记入错题本'}
        </strong>
        <div style="display:flex; gap:6px;">
          <button class="audio-btn" type="button" data-quiz-accent="uk" style="padding:3px 10px; font-size:12px;">🔊 英</button>
          <button class="audio-btn" type="button" data-quiz-accent="us" style="padding:3px 10px; font-size:12px;">🔊 美</button>
        </div>
      </div>

      ${extraCompare}

      <div style="margin-top:8px; font-size:13px;">
        <div><strong>词根拆解：</strong>${escapeHtml(word.etymology?.roots || '暂无')}</div>
        ${word.etymology?.mnemonic ? `<div style="margin-top:3px;"><strong>联想记忆：</strong>${escapeHtml(word.etymology.mnemonic)}</div>` : ''}
      </div>

      <button class="btn btn-primary btn-pill" id="rev-next-btn" type="button" style="width:100%; margin-top:14px; min-height:46px;">
        ${currentIndex + 1 < queue.length ? '下一题 (Enter)' : '查看本轮结算'}
      </button>
    </div>
  `;
}

async function handleChoiceAnswer(idx, container, ctx) {
  const word = queue[currentIndex];
  const opt = activeOptions[idx];
  const isCorrect = Boolean(opt?.isCorrect);
  answered = true;
  lastResult = { isCorrect, chosenIdx: idx, chosenOption: opt };
  sessionResults.push({ word, isCorrect, mode: 'choice' });

  await recordReviewResult(word.id, { mode: 'choice', isCorrect });
  await ctx.refreshNavStats();
  ctx.scheduleAutoSync();
  renderActiveQuiz(container, ctx);
}

async function handleSpellAnswer(typed, container, ctx) {
  const word = queue[currentIndex];
  const isCorrect = checkSpelling(typed, word.word);
  answered = true;
  lastResult = { isCorrect, typed };
  sessionResults.push({ word, isCorrect, mode: 'spell', typed });

  await recordReviewResult(word.id, { mode: 'spell', isCorrect });
  await ctx.refreshNavStats();
  ctx.scheduleAutoSync();
  if (setup.autoAudio) {
    playWord(word.word, 'us', word.audioUS);
  }
  renderActiveQuiz(container, ctx);
}

function goNextQuestion(container, ctx) {
  if (currentIndex + 1 < queue.length) {
    currentIndex += 1;
    prepareQuestion();
    renderActiveQuiz(container, ctx);
  } else {
    phase = 'summary';
    renderSummary(container, ctx);
  }
}

function renderSummary(container, ctx) {
  detachReviewKeyHandler();
  const total = sessionResults.length;
  const correct = sessionResults.filter((r) => r.isCorrect).length;
  const missed = sessionResults.filter((r) => !r.isCorrect).map((r) => r.word);
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

  container.innerHTML = `
    <div class="card review-card" style="text-align:center;">
      <h2 class="section-title" style="font-size:22px;">本轮复习完成 🎉</h2>
      <div style="display:grid; grid-template-columns:repeat(3,1fr); gap:10px; margin:20px 0;">
        <div class="detail-block" style="margin:0;">
          <div style="font-size:26px; font-weight:800; color:var(--primary);">${accuracy}%</div>
          <div style="font-size:12px; color:var(--muted);">正确率</div>
        </div>
        <div class="detail-block" style="margin:0;">
          <div style="font-size:26px; font-weight:800; color:var(--success);">${correct}</div>
          <div style="font-size:12px; color:var(--muted);">答对词数</div>
        </div>
        <div class="detail-block" style="margin:0;">
          <div style="font-size:26px; font-weight:800; color:var(--danger);">${missed.length}</div>
          <div style="font-size:12px; color:var(--muted);">本轮错词</div>
        </div>
      </div>

      ${missed.length > 0 ? `
        <div style="text-align:left; margin-bottom:18px;">
          <div class="detail-label">本轮错词清单（已自动加入错题本）</div>
          ${missed.map((w) => `
            <div class="word-row" style="padding:10px 6px;">
              <div>
                <strong>${escapeHtml(w.word)}</strong>
                <div style="font-size:13px; color:var(--ink-secondary);">${escapeHtml((w.shortMeaning || '').replace(/\n/g, ' · '))}</div>
              </div>
              <button class="audio-btn" type="button" data-sum-play="${escapeHtml(w.word)}" style="padding:4px 10px; font-size:12px;">🔊 朗读</button>
            </div>
          `).join('')}
        </div>
      ` : '<div class="alert alert-success">全对！太厉害了！</div>'}

      <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center;">
        ${missed.length > 0 ? `
          <button class="btn btn-primary btn-pill" id="sum-retry-missed-btn" type="button">重练本轮错词 (${missed.length})</button>
          <button class="btn btn-pill" id="sum-export-missed-btn" type="button">导出错词默写 PDF</button>
        ` : ''}
        <button class="btn btn-pill" id="sum-back-setup-btn" type="button">返回复习设置</button>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-sum-play]').forEach((btn) => {
    btn.addEventListener('click', () => playWord(btn.getAttribute('data-sum-play'), 'us'));
  });

  container.querySelector('#sum-retry-missed-btn')?.addEventListener('click', () => {
    queue = [...missed];
    currentIndex = 0;
    sessionResults = [];
    prepareQuestion();
    phase = 'active';
    renderActiveQuiz(container, ctx);
  });

  container.querySelector('#sum-export-missed-btn')?.addEventListener('click', () => {
    ctx.navigateTo('export', { customWordIds: missed.map((w) => w.id), title: '本轮错词专项默写' });
  });

  container.querySelector('#sum-back-setup-btn')?.addEventListener('click', () => {
    phase = 'setup';
    renderSetup(container, ctx);
  });
}
