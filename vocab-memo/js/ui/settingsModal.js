/**
 * Settings Modal:
 * Tab 1: AI 词典配置 (DeepSeek / Gemini / OpenAI / Custom, password-masked key, Test Connection)
 * Tab 2: GitHub 私有 Gist 同步 (auto discover/create, manual sync, clear guide)
 * Tab 3: 密钥安全与数据备份 (session / AES-GCM encrypted vault / local, unlock/lock, clear keys, JSON backup/restore, demo data)
 */

import {
  LLM_PRESETS,
  getSecrets,
  saveSecrets,
  unlockVault,
  lockVault,
  clearAllSecrets,
  maskSecret,
  isCryptoAvailable,
  hasEncryptedVault,
} from '../secrets.js';
import { testLlmConnection } from '../aiLookup.js';
import { discoverOrCreateGist, syncWithGist, refreshSyncIdleState } from '../gistSync.js';
import { exportDatabaseSnapshot, importBackupJSON, getLocalDateStr } from '../store.js';
import { escapeHtml, showToast, formatShortTime } from './utils.js';

let activeTab = 'ai'; // 'ai' | 'sync' | 'security'

export function openSettingsModal(ctx, initialTab = 'ai') {
  activeTab = initialTab;
  renderSettingsModal(ctx);
}

export function openUnlockModal(ctx) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  modalRoot.classList.remove('hidden');
  modalRoot.innerHTML = `
    <div class="modal-panel" style="max-width:420px;">
      <div class="modal-header">
        <h3>🔒 解锁本机加密密钥</h3>
        <button class="btn btn-sm" id="unlock-close-btn" type="button">稍后</button>
      </div>
      <p style="font-size:13px; color:var(--ink-secondary); margin-top:0;">
        你的 API Key 与 GitHub Token 已使用 <strong>PBKDF2 + AES-GCM</strong> 加密存储在本地。输入口令解锁后即可在本会话中使用 AI 查词与 Gist 同步。
      </p>
      <form id="unlock-vault-form">
        <div class="form-field">
          <label>解锁口令</label>
          <input id="unlock-pass-input" class="input" type="password" placeholder="输入你设置的加密口令" autofocus required />
        </div>
        <div id="unlock-error" class="alert alert-danger hidden" style="margin-top:10px; margin-bottom:0;"></div>
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:16px;">
          <button class="btn btn-primary" type="submit">解锁密钥</button>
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
  modalRoot.querySelector('#unlock-close-btn')?.addEventListener('click', close);
  modalRoot.querySelector('#unlock-vault-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pass = modalRoot.querySelector('#unlock-pass-input').value;
    const errBox = modalRoot.querySelector('#unlock-error');
    try {
      await unlockVault(pass);
      showToast('加密密钥已解锁', 'success');
      refreshSyncIdleState();
      ctx.updateVaultBadge();
      close();
      syncWithGist({ silent: true });
    } catch (err) {
      errBox.textContent = err?.message || '口令错误';
      errBox.classList.remove('hidden');
    }
  });
}

function renderSettingsModal(ctx) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  const s = getSecrets();
  const cryptoOk = isCryptoAvailable();

  modalRoot.classList.remove('hidden');
  modalRoot.innerHTML = `
    <div class="modal-panel">
      <div class="modal-header">
        <h3>设置 · 密钥安全与同步</h3>
        <button class="btn btn-sm" id="set-close-btn" type="button">关闭</button>
      </div>

      <div class="modal-tabs">
        <button class="pill-tab ${activeTab === 'ai' ? 'active' : ''}" type="button" data-set-tab="ai">AI 词典设置</button>
        <button class="pill-tab ${activeTab === 'sync' ? 'active' : ''}" type="button" data-set-tab="sync">GitHub Gist 同步</button>
        <button class="pill-tab ${activeTab === 'security' ? 'active' : ''}" type="button" data-set-tab="security">密钥安全与备份</button>
      </div>

      ${s.vaultLocked ? `
        <div class="alert alert-warning" style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
          <span>🔒 当前加密密钥处于锁定状态，请先解锁后再查看或修改密钥。</span>
          <button class="btn btn-sm btn-primary" id="set-go-unlock-btn" type="button">立即解锁</button>
        </div>
      ` : ''}

      <form id="settings-form">
        <div class="${activeTab === 'ai' ? '' : 'hidden'}">
          <div class="alert alert-info">
            🛡 <strong>安全保护</strong>：API Key 仅通过 HTTP <code>Authorization: Bearer</code> 请求头发送，绝不拼接在 URL 中、绝不写入 Gist 同步或 JSON 备份。
          </div>

          <div class="form-grid">
            <div class="form-field">
              <label>大模型服务商</label>
              <select class="select" name="llmProvider" id="set-llm-provider">
                ${Object.entries(LLM_PRESETS).map(([k, p]) => `
                  <option value="${k}" ${s.llmProvider === k ? 'selected' : ''}>${escapeHtml(p.label)}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-field">
              <label>模型名称 (Model)</label>
              <input class="input" name="llmModel" id="set-llm-model" value="${escapeHtml(s.llmModel)}" placeholder="如 deepseek-chat" />
            </div>
            <div class="form-field full">
              <label>接口地址（支持 /v1/responses 与 /v1/chat/completions）</label>
              <input class="input" name="llmBaseUrl" id="set-llm-baseurl" value="${escapeHtml(s.llmBaseUrl)}" placeholder="填入中转站「开始接入」里的地址，如 https://你的中转域名/v1/responses" />
            </div>
            <div class="form-field full">
              <label id="set-llm-key-label">API Key ${s.llmApiKey ? `<span class="badge badge-green">已设置：${escapeHtml(maskSecret(s.llmApiKey))}</span>` : '<span class="badge badge-gray">未设置（使用免费词典兜底）</span>'}</label>
              <input class="input" name="llmApiKey" id="set-llm-key" type="password" autocomplete="off" value="" placeholder="${s.llmApiKey ? '留空保持当前 Key 不变，输入新 Key 将覆盖' : '粘贴你的 API Key'}" />
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-top:14px;">
            <button class="btn" id="set-test-llm-btn" type="button">测试 AI 连接</button>
            <span id="set-llm-test-result" style="font-size:13px; color:var(--muted);"></span>
          </div>
        </div>

        <div class="${activeTab === 'sync' ? '' : 'hidden'}">
          <div class="alert alert-info">
            <strong>3 步开启多设备互通（GitHub 私有 Gist）</strong>：<br/>
            1. 打开 GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)<br/>
            2. 生成一个 <strong>仅勾选 <code>gist</code> 权限</strong> 的 Token（最小权限原则更安全）<br/>
            3. 在不同设备的这里填入同一个 Token，自动发现并合并你的私有词典。
          </div>

          <div class="form-grid">
            <div class="form-field full">
              <label>GitHub Token ${s.githubToken ? `<span class="badge badge-green">已设置：${escapeHtml(maskSecret(s.githubToken))}</span>` : '<span class="badge badge-gray">未配置</span>'}</label>
              <input class="input" name="githubToken" id="set-gh-token" type="password" autocomplete="off" value="" placeholder="${s.githubToken ? '留空保持当前 Token 不变' : 'ghp_...'}" />
            </div>
            <div class="form-field full">
              <label>私有 Gist ID（留空会自动查找或创建，无需手动填）</label>
              <input class="input" name="gistId" id="set-gist-id" value="${escapeHtml(s.gistId)}" placeholder="自动发现/创建 vocab-memo-data.json" />
            </div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:14px;">
            <button class="btn" id="set-discover-gist-btn" type="button">自动查找/创建私有 Gist</button>
            <button class="btn btn-primary" id="set-sync-now-btn" type="button">立即双向同步</button>
            <span style="font-size:12px; color:var(--muted);">上次同步：${escapeHtml(formatShortTime(s.lastSyncAt))}</span>
          </div>
        </div>

        <div class="${activeTab === 'security' ? '' : 'hidden'}">
          <div class="detail-label" style="margin-bottom:8px;">密钥存储安全策略</div>

          <label class="security-option ${s.mode === 'session' ? 'active' : ''}">
            <input type="radio" name="secretMode" value="session" ${s.mode === 'session' ? 'checked' : ''} />
            <div>
              <strong>仅本次会话（默认 · 最安全）</strong>
              <small>保存在 sessionStorage，关闭网页标签页后立即自动销毁，适合公共/办公电脑。</small>
            </div>
          </label>

          <label class="security-option ${s.mode === 'encrypted' ? 'active' : ''}">
            <input type="radio" name="secretMode" value="encrypted" ${s.mode === 'encrypted' ? 'checked' : ''} ${cryptoOk ? '' : 'disabled'} />
            <div>
              <strong>本机口令加密存储（推荐个人设备）</strong>
              <small>${cryptoOk ? '使用 PBKDF2(100,000次) + AES-GCM 加密后存入 localStorage；重启浏览器需输入口令解锁。' : '当前非 HTTPS / localhost 环境，浏览器不支持 Web Crypto 加密。'}</small>
            </div>
          </label>

          <label class="security-option ${s.mode === 'local' ? 'active' : ''}">
            <input type="radio" name="secretMode" value="local" ${s.mode === 'local' ? 'checked' : ''} />
            <div>
              <strong>本机免密保存（仅限绝对私密个人设备）</strong>
              <small>保存在浏览器 localStorage，打开即用；请勿在共用电脑或未知浏览器扩展环境下使用。</small>
            </div>
          </label>

          <div class="form-field ${s.mode === 'encrypted' ? '' : 'hidden'}" id="set-passphrase-wrap" style="margin-top:10px;">
            <label>加密保险箱口令（至少 4 位）${
              s.mode === 'encrypted' && hasEncryptedVault() && !s.vaultLocked
                ? ' <span class="badge badge-green">保险箱已解锁（切去填 Key / Token 无需重输口令）</span>'
                : s.vaultLocked
                  ? ' <span class="badge badge-amber">保险箱已锁定</span>'
                  : ' <span class="badge badge-gray">尚未创建保险箱，请输入口令并点「保存设置」</span>'
            }</label>
            <input class="input" type="password" id="set-passphrase-input" name="passphrase" autocomplete="new-password" placeholder="${hasEncryptedVault() && !s.vaultLocked ? '已创建，如需修改口令可在此输入新口令' : '设置或输入你的加密口令'}" />
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:14px;">
            ${s.mode === 'encrypted' && hasEncryptedVault() && !s.vaultLocked ? '<button class="btn btn-sm" id="set-lock-now-btn" type="button">🔒 立即锁定密钥</button>' : ''}
            <button class="btn btn-sm btn-danger" id="set-clear-secrets-btn" type="button">清除本机全部密钥</button>
          </div>

          <hr style="border:none; border-top:1px solid var(--border); margin:18px 0;" />

          <div class="detail-label" style="margin-bottom:8px;">词典数据备份与演示（不含任何 API Key / Token）</div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button class="btn btn-sm" id="set-export-json-btn" type="button">导出 JSON 备份</button>
            <label class="btn btn-sm" style="cursor:pointer;">
              导入 JSON 恢复
              <input id="set-import-json-input" type="file" accept="application/json,.json" hidden />
            </label>
            <button class="btn btn-sm" id="set-import-demo-btn" type="button">导入示例词库 (10 词)</button>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:20px; padding-top:14px; border-top:1px solid var(--border);">
          <button class="btn btn-primary" type="submit">保存设置</button>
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
  modalRoot.querySelector('#set-close-btn')?.addEventListener('click', close);

  modalRoot.querySelector('#set-go-unlock-btn')?.addEventListener('click', () => {
    openUnlockModal(ctx);
  });

  modalRoot.querySelectorAll('[data-set-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.getAttribute('data-set-tab');
      renderSettingsModal(ctx);
    });
  });

  modalRoot.querySelector('#set-llm-provider')?.addEventListener('change', (e) => {
    const p = LLM_PRESETS[e.target.value];
    if (p && e.target.value !== 'custom') {
      modalRoot.querySelector('#set-llm-baseurl').value = p.baseUrl;
      modalRoot.querySelector('#set-llm-model').value = p.model;
    }
  });

  modalRoot.querySelectorAll('input[name="secretMode"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      modalRoot.querySelectorAll('.security-option').forEach((el) => el.classList.remove('active'));
      radio.closest('.security-option')?.classList.add('active');
      const wrap = modalRoot.querySelector('#set-passphrase-wrap');
      if (wrap) wrap.classList.toggle('hidden', radio.value !== 'encrypted');
    });
  });

  const persistForm = async (formEl) => {
    const fd = new FormData(formEl);
    const mode = fd.get('secretMode') || getSecrets().mode;
    const passphrase = String(fd.get('passphrase') || '');
    const rawKey = String(fd.get('llmApiKey') || '').trim();
    const rawToken = String(fd.get('githubToken') || '').trim();

    const payload = {
      llmProvider: String(fd.get('llmProvider') || 'deepseek'),
      llmBaseUrl: String(fd.get('llmBaseUrl') || '').trim(),
      llmModel: String(fd.get('llmModel') || '').trim(),
      gistId: String(fd.get('gistId') || '').trim(),
    };
    if (rawKey) payload.llmApiKey = rawKey;
    if (rawToken) payload.githubToken = rawToken;

    await saveSecrets(payload, { mode, passphrase });
    refreshSyncIdleState();
    ctx.updateVaultBadge();
  };

  modalRoot.querySelector('#settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await persistForm(e.currentTarget);
      showToast('设置已安全保存', 'success');
      renderSettingsModal(ctx);
    } catch (err) {
      showToast(err?.message || '保存设置失败', 'error');
    }
  });

  modalRoot.querySelector('#set-test-llm-btn')?.addEventListener('click', async () => {
    const resultEl = modalRoot.querySelector('#set-llm-test-result');
    resultEl.textContent = '正在测试连接…';
    resultEl.style.color = 'var(--muted)';
    try {
      await persistForm(modalRoot.querySelector('#settings-form'));
      const saved = getSecrets();
      const keyLabel = modalRoot.querySelector('#set-llm-key-label');
      const keyInput = modalRoot.querySelector('#set-llm-key');
      if (keyLabel && saved.llmApiKey) {
        keyLabel.innerHTML = `API Key <span class="badge badge-green">已设置：${escapeHtml(maskSecret(saved.llmApiKey))}</span>`;
        if (keyInput) {
          keyInput.value = '';
          keyInput.placeholder = '留空保持当前 Key 不变，输入新 Key 将覆盖';
        }
      }
      const res = await testLlmConnection();
      const proxyNote = res.usedProxy ? ' · 经本机代理' : '';
      resultEl.textContent = `✅ 连接成功（${res.model} · ${res.mode}${proxyNote}）`;
      resultEl.style.color = 'var(--success)';
    } catch (err) {
      resultEl.textContent = `❌ ${err?.message || '连接失败'}`;
      resultEl.style.color = 'var(--danger)';
    }
  });

  modalRoot.querySelector('#set-discover-gist-btn')?.addEventListener('click', async () => {
    try {
      await persistForm(modalRoot.querySelector('#settings-form'));
      const token = getSecrets().githubToken;
      const res = await discoverOrCreateGist(token);
      modalRoot.querySelector('#set-gist-id').value = res.gistId;
      showToast(res.created ? '已创建新的私有 Gist！' : '已找到已有私有 Gist！', 'success');
      refreshSyncIdleState();
    } catch (err) {
      showToast(err?.message || '查找/创建 Gist 失败', 'error');
    }
  });

  modalRoot.querySelector('#set-sync-now-btn')?.addEventListener('click', async () => {
    try {
      await persistForm(modalRoot.querySelector('#settings-form'));
      const res = await syncWithGist({ silent: false });
      showToast(`同步完成！当前共 ${res?.totalWords ?? 0} 个词`, 'success');
      await ctx.refreshNavStats();
      ctx.rerenderCurrentView();
      renderSettingsModal(ctx);
    } catch (err) {
      showToast(err?.message || '同步失败', 'error');
    }
  });

  modalRoot.querySelector('#set-lock-now-btn')?.addEventListener('click', () => {
    lockVault();
    refreshSyncIdleState();
    ctx.updateVaultBadge();
    showToast('已锁定本机加密密钥', 'info');
    renderSettingsModal(ctx);
  });

  modalRoot.querySelector('#set-clear-secrets-btn')?.addEventListener('click', () => {
    clearAllSecrets();
    refreshSyncIdleState();
    ctx.updateVaultBadge();
    showToast('已清除本机保存的全部 API Key 与 Token', 'info');
    renderSettingsModal(ctx);
  });

  modalRoot.querySelector('#set-export-json-btn')?.addEventListener('click', async () => {
    try {
      const snap = await exportDatabaseSnapshot();
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vocab-memo-backup_${getLocalDateStr()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('已导出不含任何密钥的 JSON 备份', 'success');
    } catch (err) {
      showToast(err?.message || '导出失败', 'error');
    }
  });

  modalRoot.querySelector('#set-import-json-input')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importBackupJSON(text);
      showToast(`导入并合并完成！当前共 ${res.totalActive} 个单词`, 'success');
      await ctx.refreshNavStats();
      ctx.scheduleAutoSync();
      ctx.rerenderCurrentView();
    } catch (err) {
      showToast(err?.message || '导入失败', 'error');
    }
    e.target.value = '';
  });

  modalRoot.querySelector('#set-import-demo-btn')?.addEventListener('click', async () => {
    await ctx.importDemoWords();
    ctx.rerenderCurrentView();
  });
}
