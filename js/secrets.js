/**
 * VocabMemo Secrets & Security Manager
 * - Keeps API keys & GitHub tokens strictly isolated from IndexedDB, Gist sync, and JSON exports.
 * - Supports 3 modes:
 *   1. 'session'   (default, safest for shared devices): sessionStorage, cleared when tab closes
 *   2. 'encrypted' (recommended for personal devices): PBKDF2(100k, SHA-256) + AES-GCM ciphertext in localStorage
 *   3. 'local'     (convenience mode): plain localStorage on personal device only
 * - Decrypted secrets live only in module closure memory (never attached to window).
 */

const CONFIG_KEY = 'vocab_memo_config_v1';
const SESSION_KEY = 'vocab_memo_secrets_session_v1';
const LOCAL_KEY = 'vocab_memo_secrets_local_v1';
const VAULT_KEY = 'vocab_memo_vault_v1';
const MODE_KEY = 'vocab_memo_secret_mode_v1';

const SECRET_FIELDS = ['llmApiKey', 'githubToken'];
const SENSITIVE_KEY_PATTERN = /token|apikey|api_key|secret|password|authorization/i;

export const LLM_PRESETS = {
  deepseek: {
    label: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
    keyHint: 'sk-...',
  },
  gemini: {
    label: 'Gemini (OpenAI 兼容)',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    model: 'gemini-2.5-flash',
    keyHint: 'AIza...',
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    keyHint: 'sk-...',
  },
  custom: {
    label: '自定义 / 中转站（支持 responses & chat）',
    baseUrl: '',
    model: '',
    keyHint: 'API Key',
  },
};

const DEFAULT_CONFIG = {
  llmProvider: 'deepseek',
  llmBaseUrl: LLM_PRESETS.deepseek.baseUrl,
  llmModel: LLM_PRESETS.deepseek.model,
  gistId: '',
  lastSyncAt: '',
};

// Closure-scoped in-memory decrypted secrets & non-extractable derived key (never exposed globally)
let memorySecrets = {
  llmApiKey: '',
  githubToken: '',
};
let activeVaultKey = null; // { key: CryptoKey, salt: Uint8Array, iterations: number }
let vaultUnlocked = false;

function hasWebCrypto() {
  return typeof window !== 'undefined' && Boolean(window.crypto && window.crypto.subtle);
}

function bytesToBase64(bytes) {
  let binary = '';
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < view.length; i += 1) {
    binary += String.fromCharCode(view[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveKey(passphrase, salt, iterations = 100000) {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptWithDerivedKey(obj, key, salt, iterations) {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(obj));
  const cipherBuffer = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    v: 1,
    alg: 'AES-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function encryptPayload(obj, passphrase) {
  if (!hasWebCrypto()) {
    throw new Error('当前环境不支持 Web Crypto 加密（请使用 HTTPS 或 http://localhost 访问）');
  }
  if (!passphrase || passphrase.length < 4) {
    throw new Error('加密口令至少需要 4 个字符');
  }
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100000;
  const key = await deriveKey(passphrase, salt, iterations);
  return encryptWithDerivedKey(obj, key, salt, iterations);
}

export async function decryptPayload(vault, passphrase) {
  if (!hasWebCrypto()) {
    throw new Error('当前环境不支持 Web Crypto 解密（请使用 HTTPS 或 http://localhost 访问）');
  }
  if (!vault || !vault.salt || !vault.iv || !vault.ct) {
    throw new Error('加密保险箱数据损坏');
  }
  const salt = base64ToBytes(vault.salt);
  const iv = base64ToBytes(vault.iv);
  const ct = base64ToBytes(vault.ct);
  const iterations = Number(vault.iterations) || 100000;
  const key = await deriveKey(passphrase, salt, iterations);
  try {
    const plainBuffer = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
    return JSON.parse(new TextDecoder().decode(plainBuffer));
  } catch {
    throw new Error('口令错误，无法解锁加密密钥');
  }
}

export function isCryptoAvailable() {
  return hasWebCrypto();
}

export function getSecretMode() {
  const mode = localStorage.getItem(MODE_KEY);
  if (mode === 'session' || mode === 'encrypted' || mode === 'local') {
    return mode;
  }
  return 'session';
}

export function hasEncryptedVault() {
  return Boolean(localStorage.getItem(VAULT_KEY));
}

export function isVaultLocked() {
  return getSecretMode() === 'encrypted' && hasEncryptedVault() && !vaultUnlocked;
}

export function getConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      llmProvider: parsed.llmProvider || DEFAULT_CONFIG.llmProvider,
      llmBaseUrl: parsed.llmBaseUrl ?? DEFAULT_CONFIG.llmBaseUrl,
      llmModel: parsed.llmModel ?? DEFAULT_CONFIG.llmModel,
      gistId: parsed.gistId || '',
      lastSyncAt: parsed.lastSyncAt || '',
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(partial) {
  const current = getConfig();
  const next = {
    llmProvider: partial.llmProvider ?? current.llmProvider,
    llmBaseUrl: partial.llmBaseUrl ?? current.llmBaseUrl,
    llmModel: partial.llmModel ?? current.llmModel,
    gistId: partial.gistId ?? current.gistId,
    lastSyncAt: partial.lastSyncAt ?? current.lastSyncAt,
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  return next;
}

function readRawStoredSecrets(mode) {
  try {
    if (mode === 'session') {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    }
    if (mode === 'local') {
      const raw = localStorage.getItem(LOCAL_KEY);
      return raw ? JSON.parse(raw) : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSecrets() {
  const mode = getSecretMode();
  const config = getConfig();
  let secrets = { llmApiKey: '', githubToken: '' };

  if (mode === 'encrypted') {
    if (vaultUnlocked) {
      secrets = { ...memorySecrets };
    }
  } else {
    const stored = readRawStoredSecrets(mode);
    if (stored) {
      secrets = {
        llmApiKey: typeof stored.llmApiKey === 'string' ? stored.llmApiKey : '',
        githubToken: typeof stored.githubToken === 'string' ? stored.githubToken : '',
      };
      memorySecrets = { ...secrets };
    } else if (memorySecrets.llmApiKey || memorySecrets.githubToken) {
      secrets = { ...memorySecrets };
    }
  }

  return {
    ...config,
    ...secrets,
    mode,
    vaultLocked: isVaultLocked(),
  };
}

export async function saveSecrets(input, options = {}) {
  const mode = options.mode || getSecretMode();
  const passphrase = options.passphrase || '';

  // Save non-secret config separately
  saveConfig({
    llmProvider: input.llmProvider,
    llmBaseUrl: input.llmBaseUrl,
    llmModel: input.llmModel,
    gistId: input.gistId,
    lastSyncAt: input.lastSyncAt,
  });

  // Preserve existing secrets if omitted in partial save
  const existing = getSecrets();
  const nextSecrets = {
    llmApiKey: input.llmApiKey !== undefined ? String(input.llmApiKey).trim() : existing.llmApiKey,
    githubToken: input.githubToken !== undefined ? String(input.githubToken).trim() : existing.githubToken,
  };

  if (mode === 'encrypted') {
    const hasAnyKey = Boolean(nextSecrets.llmApiKey || nextSecrets.githubToken);
    if (passphrase) {
      if (!hasWebCrypto()) {
        throw new Error('当前环境不支持 Web Crypto 加密（请使用 HTTPS 或 http://localhost 访问）');
      }
      if (passphrase.length < 4) {
        throw new Error('加密口令至少需要 4 个字符');
      }
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const iterations = 100000;
      const key = await deriveKey(passphrase, salt, iterations);
      // Create vault immediately even if keys are still empty so later Tab 1/2 saves work seamlessly
      const vault = await encryptWithDerivedKey(nextSecrets, key, salt, iterations);
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
      activeVaultKey = { key, salt, iterations };
      vaultUnlocked = true;
    } else if (vaultUnlocked && activeVaultKey) {
      // Reuse the in-memory non-extractable CryptoKey with a fresh random IV
      const vault = await encryptWithDerivedKey(
        nextSecrets,
        activeVaultKey.key,
        activeVaultKey.salt,
        activeVaultKey.iterations,
      );
      localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
    } else if (hasAnyKey || !hasEncryptedVault()) {
      throw new Error('选择「本机口令加密」时，请先在「密钥安全与备份」输入至少 4 位的加密口令（或先解锁密钥）');
    }
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LOCAL_KEY);
    memorySecrets = { ...nextSecrets };
    localStorage.setItem(MODE_KEY, 'encrypted');
  } else if (mode === 'local') {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(nextSecrets));
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(VAULT_KEY);
    activeVaultKey = null;
    vaultUnlocked = false;
    memorySecrets = { ...nextSecrets };
    localStorage.setItem(MODE_KEY, 'local');
  } else {
    // Default: session mode
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSecrets));
    localStorage.removeItem(LOCAL_KEY);
    localStorage.removeItem(VAULT_KEY);
    activeVaultKey = null;
    vaultUnlocked = false;
    memorySecrets = { ...nextSecrets };
    localStorage.setItem(MODE_KEY, 'session');
  }

  return getSecrets();
}

export async function unlockVault(passphrase) {
  const raw = localStorage.getItem(VAULT_KEY);
  if (!raw) {
    throw new Error('未找到本机加密保险箱');
  }
  const vault = JSON.parse(raw);
  const salt = base64ToBytes(vault.salt);
  const iterations = Number(vault.iterations) || 100000;
  const decrypted = await decryptPayload(vault, passphrase);
  const key = await deriveKey(passphrase, salt, iterations);
  memorySecrets = {
    llmApiKey: typeof decrypted.llmApiKey === 'string' ? decrypted.llmApiKey : '',
    githubToken: typeof decrypted.githubToken === 'string' ? decrypted.githubToken : '',
  };
  activeVaultKey = { key, salt, iterations };
  vaultUnlocked = true;
  return getSecrets();
}

export function lockVault() {
  memorySecrets = { llmApiKey: '', githubToken: '' };
  activeVaultKey = null;
  vaultUnlocked = false;
}

export function clearAllSecrets() {
  memorySecrets = { llmApiKey: '', githubToken: '' };
  activeVaultKey = null;
  vaultUnlocked = false;
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(LOCAL_KEY);
  localStorage.removeItem(VAULT_KEY);
}

export function maskSecret(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length <= 6) return '••••••';
  return `${trimmed.slice(0, 3)}••••${trimmed.slice(-4)}`;
}

/**
 * Redacts any known secret values from strings (e.g., error messages before displaying in UI).
 */
export function redactSecretsFromText(text) {
  let out = String(text ?? '');
  const candidates = [memorySecrets.llmApiKey, memorySecrets.githubToken];
  for (const field of SECRET_FIELDS) {
    const fromSession = readRawStoredSecrets('session')?.[field];
    const fromLocal = readRawStoredSecrets('local')?.[field];
    if (fromSession) candidates.push(fromSession);
    if (fromLocal) candidates.push(fromLocal);
  }
  for (const secret of candidates) {
    if (secret && secret.length >= 6) {
      out = out.split(secret).join('[REDACTED]');
    }
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, 'Bearer [REDACTED]');
  out = out.replace(/gh[pousr]_[A-Za-z0-9_]{16,}/g, '[REDACTED_GH_TOKEN]');
  out = out.replace(/sk-[A-Za-z0-9\-_]{16,}/g, '[REDACTED_API_KEY]');
  return out;
}

/**
 * Deeply strips any credential-like fields before Gist sync upload or JSON backup export.
 */
export function sanitizeForExport(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeForExport(item));
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        continue;
      }
      out[k] = sanitizeForExport(v);
    }
    return out;
  }
  return value;
}
