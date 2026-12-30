/**
 * GitHub Private Gist Two-Way Sync Engine.
 * - Uses Bearer token strictly in Authorization header (never logged or saved to Gist).
 * - Automatically discovers existing `vocab-memo-data.json` private gist or creates one.
 * - Merges conflicts cleanly via store.mergeDatabases().
 */

import { getSecrets, saveConfig, redactSecretsFromText } from './secrets.js';
import {
  exportDatabaseSnapshot,
  mergeDatabases,
  bulkPutWordsAndLogs,
  computeContentDigest,
} from './store.js';

export const GIST_FILENAME = 'vocab-memo-data.json';
const GITHUB_API_BASE = 'https://api.github.com';

let syncTimer = null;
let isSyncing = false;
let currentState = { status: 'unconfigured', message: '未配置同步', lastSyncAt: '' };
const listeners = new Set();

export function onSyncStatus(cb) {
  listeners.add(cb);
  cb(currentState);
  return () => listeners.delete(cb);
}

export function getSyncState() {
  return { ...currentState };
}

function setSyncState(status, message, extra = {}) {
  const secrets = getSecrets();
  currentState = {
    status,
    message,
    lastSyncAt: extra.lastSyncAt ?? secrets.lastSyncAt ?? currentState.lastSyncAt,
  };
  for (const cb of listeners) {
    try {
      cb(currentState);
    } catch {
      // ignore
    }
  }
}

function buildHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };
}

async function safeGithubError(res) {
  let detail = '';
  try {
    const json = await res.json();
    detail = json?.message || '';
  } catch {
    // ignore
  }
  const msg =
    res.status === 401
      ? 'GitHub Token 无效或已过期'
      : res.status === 403
        ? `GitHub API 拒绝访问（请确认 Token 勾选了 gist 权限）${detail ? '：' + detail : ''}`
        : res.status === 404
          ? '未找到指定的 Gist（请清空 Gist ID 重新自动查找/创建）'
          : `GitHub 同步失败（HTTP ${res.status}）${detail ? '：' + detail : ''}`;
  return new Error(redactSecretsFromText(msg));
}

export async function discoverOrCreateGist(tokenOverride) {
  const secrets = getSecrets();
  const token = (tokenOverride || secrets.githubToken || '').trim();
  if (!token) {
    throw new Error('请先填写具有 gist 权限的 GitHub Personal Access Token');
  }

  // 1. Search existing gists
  const listRes = await fetch(`${GITHUB_API_BASE}/gists?per_page=100`, {
    method: 'GET',
    headers: buildHeaders(token),
  });
  if (!listRes.ok) {
    throw await safeGithubError(listRes);
  }
  const gists = await listRes.json();
  const matching = (Array.isArray(gists) ? gists : []).filter(
    (g) => g && g.files && Object.prototype.hasOwnProperty.call(g.files, GIST_FILENAME),
  );
  // Prefer secret/private gist
  const preferred = matching.find((g) => g.public === false) || matching[0];
  if (preferred) {
    saveConfig({ gistId: preferred.id });
    return { gistId: preferred.id, created: false };
  }

  // 2. Create new private gist with current local snapshot
  const snapshot = await exportDatabaseSnapshot();
  const createRes = await fetch(`${GITHUB_API_BASE}/gists`, {
    method: 'POST',
    headers: buildHeaders(token),
    body: JSON.stringify({
      description: 'VocabMemo Personal Dictionary Sync (Private)',
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(snapshot, null, 2),
        },
      },
    }),
  });
  if (!createRes.ok) {
    throw await safeGithubError(createRes);
  }
  const created = await createRes.json();
  saveConfig({ gistId: created.id });
  return { gistId: created.id, created: true };
}

async function fetchGistSnapshot(token, gistId) {
  const res = await fetch(`${GITHUB_API_BASE}/gists/${encodeURIComponent(gistId)}`, {
    method: 'GET',
    headers: buildHeaders(token),
  });
  if (!res.ok) {
    throw await safeGithubError(res);
  }
  const gist = await res.json();
  const file = gist?.files?.[GIST_FILENAME];
  if (!file) {
    return null;
  }
  let text = file.content || '';
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!rawRes.ok) {
      throw await safeGithubError(rawRes);
    }
    text = await rawRes.text();
  }
  if (!text.trim()) return null;
  return JSON.parse(text);
}

async function pushGistSnapshot(token, gistId, snapshot) {
  const res = await fetch(`${GITHUB_API_BASE}/gists/${encodeURIComponent(gistId)}`, {
    method: 'PATCH',
    headers: buildHeaders(token),
    body: JSON.stringify({
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(snapshot, null, 2),
        },
      },
    }),
  });
  if (!res.ok) {
    throw await safeGithubError(res);
  }
  return res.json();
}

export function refreshSyncIdleState() {
  const secrets = getSecrets();
  if (secrets.vaultLocked) {
    setSyncState('locked', '密钥待解锁');
  } else if (!secrets.githubToken) {
    setSyncState('unconfigured', '仅本机存储');
  } else {
    setSyncState('idle', secrets.lastSyncAt ? '已连接 Gist' : '待同步');
  }
}

export async function syncWithGist({ silent = false } = {}) {
  const secrets = getSecrets();
  if (secrets.vaultLocked) {
    setSyncState('locked', '密钥待解锁');
    if (!silent) throw new Error('加密保险箱已锁定，请先解锁后再同步');
    return null;
  }
  const token = (secrets.githubToken || '').trim();
  if (!token) {
    setSyncState('unconfigured', '仅本机存储');
    if (!silent) throw new Error('尚未配置 GitHub Token');
    return null;
  }
  if (isSyncing) return null;

  isSyncing = true;
  setSyncState('syncing', '正在同步…');

  try {
    let gistId = (secrets.gistId || '').trim();
    if (!gistId) {
      const discovered = await discoverOrCreateGist(token);
      gistId = discovered.gistId;
      if (discovered.created) {
        const ts = new Date().toISOString();
        saveConfig({ lastSyncAt: ts });
        setSyncState('synced', '已创建并同步', { lastSyncAt: ts });
        return { created: true, gistId, pushed: true, pulled: false };
      }
    }

    const [localSnap, remoteSnap] = await Promise.all([
      exportDatabaseSnapshot(),
      fetchGistSnapshot(token, gistId),
    ]);

    const merged = mergeDatabases(localSnap, remoteSnap || { words: [], reviewLogs: [] });
    const localDigest = computeContentDigest(localSnap);
    const remoteDigest = remoteSnap ? computeContentDigest(remoteSnap) : '';
    const mergedDigest = computeContentDigest(merged);

    let pulled = false;
    let pushed = false;

    if (mergedDigest !== localDigest) {
      await bulkPutWordsAndLogs(merged.words, merged.reviewLogs, { silent: false });
      pulled = true;
    }

    if (mergedDigest !== remoteDigest) {
      await pushGistSnapshot(token, gistId, merged);
      pushed = true;
    }

    const ts = new Date().toISOString();
    saveConfig({ gistId, lastSyncAt: ts });
    setSyncState('synced', pushed || pulled ? '已双向同步' : '已是最新', { lastSyncAt: ts });

    return {
      gistId,
      pulled,
      pushed,
      totalWords: merged.words.filter((w) => !w.deleted).length,
      lastSyncAt: ts,
    };
  } catch (err) {
    const cleanMsg = redactSecretsFromText(err?.message || '同步失败');
    setSyncState('error', '同步异常');
    if (!silent) throw new Error(cleanMsg);
    return null;
  } finally {
    isSyncing = false;
  }
}

export function scheduleAutoSync() {
  const secrets = getSecrets();
  if (!secrets.githubToken || secrets.vaultLocked) return;
  setSyncState('pending', '等待自动同步…');
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    syncWithGist({ silent: true });
  }, 2000);
}
