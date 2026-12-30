/**
 * Hybrid AI Dictionary Lookup Engine
 * 1. Local IndexedDB cache first (zero API cost for already-learned words)
 * 2. OpenAI-compatible LLM endpoint (supports both /v1/responses and /v1/chat/completions)
 *    - Automatically fixes duplicate slashes and incomplete /v1 base URLs
 *    - Uses direct fetch first; on localhost CORS/network failure automatically retries via /api/llm-proxy
 * 3. Free Dictionary API + MyMemory translation + offline roots & confusable groups fallback
 */

import { getSecrets, LLM_PRESETS, redactSecretsFromText } from './secrets.js';
import { getWord, getAllWords, getLocalDateStr, normalizeWordKey } from './store.js';
import { analyzeWordRoots, generateFallbackDistractors } from './rootsData.js';

const SYSTEM_PROMPT = `你是一位资深英语词典与词汇记忆专家。请针对用户输入的英文单词返回严格合法的 JSON 对象（不要包含任何 Markdown 代码块或多余说明文字）。

JSON 字段格式必须严格如下：
{
  "word": "单词标准拼写（小写）",
  "phoneticUS": "美式音标，如 /əˈdæpt/",
  "phoneticUK": "英式音标，如 /əˈdæpt/",
  "meanings": [
    { "pos": "词性缩写如 adj. / n. / v. / adv.", "zh": "准确简练的中文释义" }
  ],
  "shortMeaning": "用于A4默写表的精炼释义，含词性前缀，多词性用 \\n 换行，如 adj. 符合的，相应的",
  "etymology": {
    "roots": "词根词缀拆解，如 cor-（共同）+ respond（回应）+ -ing",
    "mnemonic": "一句生动好记的联想/谐音/逻辑记忆法",
    "notes": "高频搭配、用法注意点或近义词辨析"
  },
  "examples": [
    { "en": "地道实用的英文例句", "zh": "对应中文翻译" }
  ],
  "distractors": [
    {
      "zh": "干扰项中文释义（必须含词性前缀，且与 shortMeaning 的词性和字数风格高度接近，避免长度暴露答案）",
      "confusedWith": "对应的形近/同根/近义易混英文原词",
      "reason": "简要说明为什么容易与目标单词混淆"
    }
  ]
}

要求：
1. distractors 必须恰好包含 3 个高质量易错干扰项，优先选择拼写极相似（如 adapt/adopt/adept、finding/funding）、同词根、或反义/近义易混词。
2. 所有干扰项释义不得与正确答案重复或过于接近。`;

export function normalizeEndpointUrl(rawUrl) {
  let url = String(rawUrl || '').trim();
  if (!url) return '';
  // Fix accidental duplicate slashes in path while keeping protocol "://"
  url = url.replace(/([^:]\/)\/+/g, '$1');
  // Remove trailing slash for path checks
  url = url.replace(/\/+$/, '');
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/+$/, '');
    if (!path || path === '') {
      parsed.pathname = '/v1/chat/completions';
      return parsed.toString();
    }
    if (/\/v1$/i.test(path)) {
      parsed.pathname = `${path}/chat/completions`;
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

export function isResponsesEndpoint(url) {
  return /\/responses\/?$/i.test(String(url || '').trim());
}

export function extractModelText(data, responsesMode = false) {
  if (!data || typeof data !== 'object') return '';

  const readFromResponses = () => {
    if (typeof data.output_text === 'string' && data.output_text.trim()) {
      return data.output_text;
    }
    if (Array.isArray(data.output)) {
      const parts = [];
      for (const item of data.output) {
        if (typeof item?.text === 'string') parts.push(item.text);
        if (Array.isArray(item?.content)) {
          for (const c of item.content) {
            if ((c?.type === 'output_text' || c?.type === 'text' || !c?.type) && typeof c?.text === 'string') {
              parts.push(c.text);
            }
          }
        }
      }
      if (parts.length > 0) return parts.join('\n');
    }
    return '';
  };

  const readFromChat = () => {
    const msg = data?.choices?.[0]?.message?.content;
    if (typeof msg === 'string') return msg;
    if (Array.isArray(msg)) {
      return msg.map((part) => (typeof part?.text === 'string' ? part.text : '')).join('\n');
    }
    return '';
  };

  if (responsesMode) {
    return readFromResponses() || readFromChat();
  }
  return readFromChat() || readFromResponses();
}

function isLocalhostOrigin() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1';
}

async function sendLlmRequest(url, apiKey, payload) {
  const normalizedUrl = normalizeEndpointUrl(url);
  if (!normalizedUrl) {
    throw new Error('接口地址不能为空');
  }

  let res;
  try {
    res = await fetch(normalizedUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return { res, usedProxy: false, url: normalizedUrl };
  } catch (directErr) {
    // Retry via localhost-only CORS proxy when running under serve.py
    if (isLocalhostOrigin() && directErr?.name === 'TypeError') {
      try {
        const proxyRes = await fetch('/api/llm-proxy', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ targetUrl: normalizedUrl, payload }),
        });
        if (proxyRes.status !== 404 && proxyRes.status !== 405) {
          return { res: proxyRes, usedProxy: true, url: normalizedUrl };
        }
        throw new Error('当前本机 serve.py 版本未开启代理，请按 Ctrl+C 停止后重新运行 python serve.py 8080');
      } catch (proxyErr) {
        if (proxyErr?.message?.includes('serve.py')) throw proxyErr;
        throw new Error(
          redactSecretsFromText(
            `浏览器直连与本机代理均失败。请检查：① 接口地址是否填了中转站「开始接入」里的域名（不要填 api.openai.com）；② 终端是否已重启 python serve.py 8080`,
          ),
        );
      }
    }
    throw new Error(
      redactSecretsFromText(
        `网络请求失败（${directErr?.message || 'Failed to fetch'}）。若使用中转站，请确认地址正确且中转站允许浏览器跨域（或在本机通过 python serve.py 8080 打开以启用零落盘代理）。`,
      ),
    );
  }
}

function extractJsonObject(text) {
  const raw = String(text || '').trim();
  const unfenced = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(unfenced.slice(start, end + 1));
    }
    throw new Error('模型返回内容不是合法 JSON');
  }
}

function getEffectiveLlmConfig() {
  const s = getSecrets();
  const preset = LLM_PRESETS[s.llmProvider] || LLM_PRESETS.custom;
  const baseUrl = normalizeEndpointUrl(s.llmBaseUrl || preset.baseUrl || '');
  const model = (s.llmModel || preset.model || '').trim();
  const apiKey = (s.llmApiKey || '').trim();
  return { baseUrl, model, apiKey, provider: s.llmProvider, vaultLocked: s.vaultLocked };
}

async function callLlmForWord(word, cfg) {
  const responsesMode = isResponsesEndpoint(cfg.baseUrl);
  const payload = responsesMode
    ? {
        model: cfg.model,
        instructions: SYSTEM_PROMPT,
        input: `请解析英文单词：${word}`,
      }
    : {
        model: cfg.model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `请解析英文单词：${word}` },
        ],
      };

  const { res } = await sendLlmRequest(cfg.baseUrl, cfg.apiKey, payload);

  if (!res.ok) {
    let errText = '';
    try {
      const errJson = await res.json();
      errText = errJson?.error?.message || errJson?.message || '';
    } catch {
      // ignore
    }
    throw new Error(redactSecretsFromText(`AI 接口请求失败（HTTP ${res.status}）${errText ? '：' + errText : ''}`));
  }

  const data = await res.json();
  const content = extractModelText(data, responsesMode);
  if (!content) {
    throw new Error('AI 接口未返回有效文本');
  }
  const parsed = extractJsonObject(content);
  const meanings = Array.isArray(parsed.meanings) && parsed.meanings.length > 0
    ? parsed.meanings.map((m) => ({ pos: String(m.pos || '').trim(), zh: String(m.zh || '').trim() })).filter((m) => m.zh)
    : [{ pos: '', zh: String(parsed.shortMeaning || '').trim() }];

  const shortMeaning = String(parsed.shortMeaning || '').trim()
    || meanings.slice(0, 2).map((m) => `${m.pos ? m.pos + ' ' : ''}${m.zh}`).join('\n');

  const allWords = await getAllWords();
  let distractors = Array.isArray(parsed.distractors)
    ? parsed.distractors
        .map((d) => ({
          zh: String(d?.zh || '').trim(),
          confusedWith: String(d?.confusedWith || '').trim(),
          reason: String(d?.reason || '').trim(),
        }))
        .filter((d) => d.zh)
        .slice(0, 3)
    : [];

  if (distractors.length < 3) {
    const extra = generateFallbackDistractors(word, meanings[0]?.pos || '', shortMeaning, allWords);
    const seen = new Set([shortMeaning, ...distractors.map((d) => d.zh)]);
    for (const item of extra) {
      if (!seen.has(item.zh)) {
        seen.add(item.zh);
        distractors.push(item);
      }
      if (distractors.length === 3) break;
    }
  }

  return {
    id: normalizeWordKey(word),
    word: String(parsed.word || word).trim(),
    phoneticUS: String(parsed.phoneticUS || '').trim(),
    phoneticUK: String(parsed.phoneticUK || '').trim(),
    audioUS: '',
    audioUK: '',
    meanings,
    shortMeaning,
    etymology: {
      roots: String(parsed.etymology?.roots || analyzeWordRoots(word)).trim(),
      mnemonic: String(parsed.etymology?.mnemonic || '').trim(),
      notes: String(parsed.etymology?.notes || '').trim(),
    },
    examples: Array.isArray(parsed.examples)
      ? parsed.examples
          .map((e) => ({ en: String(e?.en || '').trim(), zh: String(e?.zh || '').trim() }))
          .filter((e) => e.en || e.zh)
          .slice(0, 2)
      : [],
    distractors,
    learnedDates: [getLocalDateStr()],
  };
}

function posToAbbr(partOfSpeech) {
  const map = {
    noun: 'n.',
    verb: 'v.',
    adjective: 'adj.',
    adverb: 'adv.',
    preposition: 'prep.',
    conjunction: 'conj.',
    pronoun: 'pron.',
    interjection: 'int.',
  };
  return map[String(partOfSpeech || '').toLowerCase()] || (partOfSpeech ? `${partOfSpeech}.` : '');
}

async function fetchFreeDictionary(word) {
  const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
  if (!res.ok) return null;
  const json = await res.json();
  if (!Array.isArray(json) || !json[0]) return null;
  const entry = json[0];

  let phoneticUS = '';
  let phoneticUK = '';
  let audioUS = '';
  let audioUK = '';

  for (const ph of entry.phonetics || []) {
    const text = ph?.text || '';
    const audio = ph?.audio || '';
    if (audio.includes('-us') || audio.includes('us.mp3')) {
      if (!audioUS) audioUS = audio;
      if (!phoneticUS && text) phoneticUS = text;
    } else if (audio.includes('-uk') || audio.includes('uk.mp3')) {
      if (!audioUK) audioUK = audio;
      if (!phoneticUK && text) phoneticUK = text;
    }
    if (!phoneticUS && text) phoneticUS = text;
    if (!phoneticUK && text) phoneticUK = text;
  }
  if (!phoneticUS && entry.phonetic) phoneticUS = entry.phonetic;
  if (!phoneticUK && entry.phonetic) phoneticUK = entry.phonetic;

  const meanings = [];
  const examples = [];
  for (const m of (entry.meanings || []).slice(0, 3)) {
    const pos = posToAbbr(m.partOfSpeech);
    const def = m.definitions?.[0];
    if (def?.definition) {
      meanings.push({ pos, enDef: def.definition });
    }
    if (def?.example && examples.length < 2) {
      examples.push({ en: def.example, zh: '' });
    }
  }
  return { phoneticUS, phoneticUK, audioUS, audioUK, meanings, examples };
}

async function translateToZh(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|zh-CN`,
    );
    if (!res.ok) return '';
    const json = await res.json();
    const translated = json?.responseData?.translatedText || '';
    return translated.replace(/\s+/g, ' ').trim();
  } catch {
    return '';
  }
}

async function fallbackLookup(word) {
  const [dictData, zhWord, allWords] = await Promise.all([
    fetchFreeDictionary(word).catch(() => null),
    translateToZh(word).catch(() => ''),
    getAllWords().catch(() => []),
  ]);

  const meanings = [];
  if (dictData?.meanings?.length) {
    for (const m of dictData.meanings.slice(0, 2)) {
      meanings.push({
        pos: m.pos,
        zh: zhWord && meanings.length === 0 ? zhWord : m.enDef || zhWord,
      });
    }
  } else {
    meanings.push({ pos: '', zh: zhWord || '（请点击编辑补充中文释义）' });
  }

  const firstPos = meanings[0]?.pos || '';
  const shortMeaning = zhWord
    ? `${firstPos ? firstPos + ' ' : ''}${zhWord}`
    : `${firstPos ? firstPos + ' ' : ''}${meanings[0]?.zh || '（待补充释义）'}`;

  const distractors = generateFallbackDistractors(word, firstPos, shortMeaning, allWords);

  return {
    id: normalizeWordKey(word),
    word,
    phoneticUS: dictData?.phoneticUS || '',
    phoneticUK: dictData?.phoneticUK || '',
    audioUS: dictData?.audioUS || '',
    audioUK: dictData?.audioUK || '',
    meanings,
    shortMeaning,
    etymology: {
      roots: analyzeWordRoots(word),
      mnemonic: '未启用 AI 解析，可在「设置 → AI 词典」配置 API Key 获取深度词根联想记忆法。',
      notes: dictData?.meanings?.[0]?.enDef ? `英文释义：${dictData.meanings[0].enDef}` : '',
    },
    examples: dictData?.examples || [],
    distractors,
    learnedDates: [getLocalDateStr()],
  };
}

export async function lookupWord(rawWord, { forceRefresh = false } = {}) {
  const word = String(rawWord || '').trim().replace(/\s+/g, ' ');
  if (!word) {
    throw new Error('请输入英文单词');
  }

  if (!forceRefresh) {
    const cached = await getWord(word);
    if (cached && !cached.deleted) {
      return { data: cached, source: 'cache', warning: '' };
    }
  }

  const cfg = getEffectiveLlmConfig();
  if (cfg.apiKey && cfg.baseUrl && cfg.model && !cfg.vaultLocked) {
    try {
      const data = await callLlmForWord(word, cfg);
      return { data, source: 'ai', warning: '' };
    } catch (err) {
      const fallback = await fallbackLookup(word);
      return {
        data: fallback,
        source: 'fallback',
        warning: `${redactSecretsFromText(err?.message || 'AI 解析失败')}，已自动切换为免费词典兜底。`,
      };
    }
  }

  const fallback = await fallbackLookup(word);
  const warning = cfg.vaultLocked
    ? '加密密钥尚未解锁，当前使用免费词典兜底。'
    : '尚未配置 AI API Key，当前使用免费词典 + 本地词根/易混词库兜底。';
  return { data: fallback, source: 'fallback', warning };
}

export async function testLlmConnection() {
  const cfg = getEffectiveLlmConfig();
  if (cfg.vaultLocked) throw new Error('加密保险箱已锁定，请先输入口令解锁');
  if (!cfg.apiKey) throw new Error('请先输入 API Key');
  if (!cfg.baseUrl || !cfg.model) throw new Error('请填写完整的接口地址 (Base URL) 与模型名称');

  const responsesMode = isResponsesEndpoint(cfg.baseUrl);
  const payload = responsesMode
    ? {
        model: cfg.model,
        input: 'Reply with OK',
        max_output_tokens: 16,
      }
    : {
        model: cfg.model,
        max_tokens: 16,
        messages: [{ role: 'user', content: 'Reply with OK' }],
      };

  const { res, usedProxy } = await sendLlmRequest(cfg.baseUrl, cfg.apiKey, payload);

  if (!res.ok) {
    let detail = '';
    try {
      const json = await res.json();
      detail = json?.error?.message || json?.message || '';
    } catch {
      // ignore
    }
    throw new Error(redactSecretsFromText(`连接失败（HTTP ${res.status}）${detail ? '：' + detail : ''}`));
  }
  const data = await res.json();
  const reply = extractModelText(data, responsesMode) || 'OK';
  return {
    ok: true,
    model: data?.model || cfg.model,
    reply: String(reply).slice(0, 30),
    usedProxy,
    mode: responsesMode ? 'responses' : 'chat',
  };
}
