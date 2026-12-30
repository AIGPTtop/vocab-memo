/**
 * VocabMemo SPA Entry Controller
 */

import { initDB, getAllWords, getLocalDateStr, bulkPutWordsAndLogs } from './store.js';
import { buildDemoWords } from './rootsData.js';
import { isVaultLocked, getSecrets } from './secrets.js';
import { onSyncStatus, syncWithGist, scheduleAutoSync, refreshSyncIdleState } from './gistSync.js';
import { renderLearnView } from './ui/learnView.js';
import { renderDictView } from './ui/dictView.js';
import { renderReviewView, applyReviewPreset, detachReviewKeyHandler } from './ui/reviewView.js';
import { renderExportView, applyExportPreset } from './ui/exportView.js';
import { openSettingsModal, openUnlockModal } from './ui/settingsModal.js';
import { showToast } from './ui/utils.js';

let activeTab = 'learn';

const mainEl = document.getElementById('app-main');

const ctx = {
  async refreshNavStats() {
    const words = await getAllWords();
    const today = getLocalDateStr();
    const todayCount = words.filter((w) => (w.learnedDates || []).includes(today)).length;
    const mistakeCount = words.filter((w) => (w.stats?.wrongCount || 0) > 0).length;

    const totalEl = document.getElementById('nav-total-words');
    const todayEl = document.getElementById('nav-today-words');
    const mistakeEl = document.getElementById('nav-mistake-words');
    if (totalEl) totalEl.textContent = String(words.length);
    if (todayEl) todayEl.textContent = String(todayCount);
    if (mistakeEl) mistakeEl.textContent = String(mistakeCount);
  },

  updateVaultBadge() {
    const btn = document.getElementById('vault-status-btn');
    if (!btn) return;
    if (isVaultLocked()) {
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  },

  scheduleAutoSync() {
    scheduleAutoSync();
  },

  async importDemoWords() {
    const demos = buildDemoWords(getLocalDateStr());
    await bulkPutWordsAndLogs(demos, [], { silent: false });
    await ctx.refreshNavStats();
    ctx.scheduleAutoSync();
    showToast(`已导入 ${demos.length} 个示例单词（含词根与易混项）`, 'success');
  },

  navigateTo(tab, preset = null) {
    if (tab === 'review' && preset) applyReviewPreset(preset);
    if (tab === 'export' && preset) applyExportPreset(preset);
    activeTab = tab;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
    });
    ctx.rerenderCurrentView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  rerenderCurrentView() {
    if (!mainEl) return;
    if (activeTab !== 'review') detachReviewKeyHandler();
    if (activeTab === 'learn') renderLearnView(mainEl, ctx);
    else if (activeTab === 'dict') renderDictView(mainEl, ctx);
    else if (activeTab === 'review') renderReviewView(mainEl, ctx);
    else if (activeTab === 'export') renderExportView(mainEl, ctx);
  },
};

function bindGlobalChrome() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      ctx.navigateTo(btn.getAttribute('data-tab'));
    });
  });

  document.getElementById('settings-btn')?.addEventListener('click', () => {
    openSettingsModal(ctx, 'ai');
  });

  document.getElementById('vault-status-btn')?.addEventListener('click', () => {
    openUnlockModal(ctx);
  });

  document.getElementById('sync-status-btn')?.addEventListener('click', async () => {
    const s = getSecrets();
    if (s.vaultLocked) {
      openUnlockModal(ctx);
      return;
    }
    if (!s.githubToken) {
      openSettingsModal(ctx, 'sync');
      return;
    }
    try {
      const res = await syncWithGist({ silent: false });
      await ctx.refreshNavStats();
      ctx.rerenderCurrentView();
      showToast(`已与 GitHub 私有 Gist 同步（共 ${res?.totalWords ?? 0} 词）`, 'success');
    } catch (err) {
      showToast(err?.message || '同步失败', 'error');
    }
  });

  onSyncStatus((state) => {
    const dot = document.getElementById('sync-dot');
    const txt = document.getElementById('sync-status-text');
    if (dot) dot.className = `sync-dot ${state.status}`;
    if (txt) txt.textContent = state.message;
  });

  window.addEventListener('online', () => {
    const s = getSecrets();
    if (s.githubToken && !s.vaultLocked) {
      syncWithGist({ silent: true });
    }
  });
}

async function bootstrap() {
  bindGlobalChrome();
  try {
    await initDB();
    await ctx.refreshNavStats();
  } catch (err) {
    showToast(err?.message || '本地数据库初始化失败', 'error');
  }

  ctx.updateVaultBadge();
  refreshSyncIdleState();
  ctx.rerenderCurrentView();

  // Background auto-pull on startup when unlocked & configured
  const s = getSecrets();
  if (s.githubToken && !s.vaultLocked) {
    syncWithGist({ silent: true }).then((res) => {
      if (res?.pulled) {
        ctx.refreshNavStats();
        ctx.rerenderCurrentView();
      }
    });
  }
}

bootstrap();
