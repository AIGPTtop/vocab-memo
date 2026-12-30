/**
 * Local-First IndexedDB Storage & Cross-Device Merge Engine.
 * Zero secrets stored here; all exported backups are passed through sanitizeForExport().
 */

import { sanitizeForExport } from './secrets.js';
import { computeMistakePriority } from './review.js';

const DB_NAME = 'VocabMemoDB';
const DB_VERSION = 1;
const STORE_WORDS = 'words';
const STORE_LOGS = 'reviewLogs';
const MAX_LOGS = 2000;

let dbPromise = null;
const changeListeners = new Set();

export function onStoreChange(cb) {
  changeListeners.add(cb);
  return () => changeListeners.delete(cb);
}

function emitChange(reason) {
  for (const cb of changeListeners) {
    try {
      cb(reason);
    } catch {
      // ignore listener errors
    }
  }
}

export function getLocalDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeWordKey(rawWord) {
  return `w_${String(rawWord || '').trim().toLowerCase()}`;
}

export function createEmptyStats() {
  return {
    reviewCount: 0,
    correctCount: 0,
    wrongCount: 0,
    spellWrongCount: 0,
    choiceWrongCount: 0,
    streak: 0,
    lastReviewedAt: null,
  };
}

export function initDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_WORDS)) {
        const words = db.createObjectStore(STORE_WORDS, { keyPath: 'id' });
        words.createIndex('word', 'word', { unique: false });
        words.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        const logs = db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
        logs.createIndex('timestamp', 'timestamp', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('无法打开本地 IndexedDB 数据库'));
    };
  });
  return dbPromise;
}

function txPromise(storeName, mode, operation) {
  return initDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let result;
        try {
          const req = operation(store);
          if (req && typeof req === 'object' && 'onsuccess' in req) {
            req.onsuccess = () => {
              result = req.result;
            };
          } else {
            result = req;
          }
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || new Error('数据库读写失败'));
        tx.onabort = () => reject(tx.error || new Error('数据库事务已中止'));
      }),
  );
}

export function normalizeWordRecord(raw) {
  const cleanWord = String(raw.word || '').trim();
  const id = raw.id || normalizeWordKey(cleanWord);
  const now = new Date().toISOString();
  const dates = Array.isArray(raw.learnedDates)
    ? [...new Set(raw.learnedDates.filter(Boolean).map((d) => String(d).slice(0, 10)))].sort()
    : [];
  const firstLearnedDate = raw.firstLearnedDate || dates[0] || getLocalDateStr();
  if (dates.length === 0 && !raw.deleted) {
    dates.push(firstLearnedDate);
  }
  const s = raw.stats || {};
  return {
    id,
    word: cleanWord,
    phoneticUS: String(raw.phoneticUS || '').trim(),
    phoneticUK: String(raw.phoneticUK || '').trim(),
    audioUS: String(raw.audioUS || '').trim(),
    audioUK: String(raw.audioUK || '').trim(),
    meanings: Array.isArray(raw.meanings)
      ? raw.meanings
          .map((m) => ({ pos: String(m?.pos || '').trim(), zh: String(m?.zh || '').trim() }))
          .filter((m) => m.zh)
      : [],
    shortMeaning: String(raw.shortMeaning || '').trim(),
    etymology: {
      roots: String(raw.etymology?.roots || '').trim(),
      mnemonic: String(raw.etymology?.mnemonic || '').trim(),
      notes: String(raw.etymology?.notes || '').trim(),
    },
    examples: Array.isArray(raw.examples)
      ? raw.examples
          .map((e) => ({ en: String(e?.en || '').trim(), zh: String(e?.zh || '').trim() }))
          .filter((e) => e.en || e.zh)
      : [],
    distractors: Array.isArray(raw.distractors)
      ? raw.distractors
          .map((d) => ({
            zh: String(d?.zh || '').trim(),
            confusedWith: String(d?.confusedWith || '').trim(),
            reason: String(d?.reason || '').trim(),
          }))
          .filter((d) => d.zh)
      : [],
    learnedDates: dates,
    firstLearnedDate,
    stats: {
      reviewCount: Number(s.reviewCount) || 0,
      correctCount: Number(s.correctCount) || 0,
      wrongCount: Number(s.wrongCount) || 0,
      spellWrongCount: Number(s.spellWrongCount) || 0,
      choiceWrongCount: Number(s.choiceWrongCount) || 0,
      streak: Number(s.streak) || 0,
      lastReviewedAt: s.lastReviewedAt || null,
    },
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
    deleted: Boolean(raw.deleted),
  };
}

export async function getWord(wordOrId) {
  const id = String(wordOrId || '').startsWith('w_') ? wordOrId : normalizeWordKey(wordOrId);
  const found = await txPromise(STORE_WORDS, 'readonly', (s) => s.get(id));
  return found ? normalizeWordRecord(found) : null;
}

export async function getAllWords({ includeDeleted = false } = {}) {
  const rows = await txPromise(STORE_WORDS, 'readonly', (s) => s.getAll());
  const normalized = (rows || []).map(normalizeWordRecord);
  return includeDeleted ? normalized : normalized.filter((w) => !w.deleted);
}

export async function getAllLogs() {
  const rows = await txPromise(STORE_LOGS, 'readonly', (s) => s.getAll());
  return (rows || []).sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));
}

export async function upsertWord(record, { silent = false, dateToAdd = null, touchUpdatedAt = true } = {}) {
  const existing = await getWord(record.id || record.word);
  const now = new Date().toISOString();

  const mergedDates = new Set([...(existing?.learnedDates || []), ...(record.learnedDates || [])]);
  if (dateToAdd) mergedDates.add(String(dateToAdd).slice(0, 10));
  const sortedDates = [...mergedDates].filter(Boolean).sort();
  if (sortedDates.length === 0) sortedDates.push(getLocalDateStr());

  const next = normalizeWordRecord({
    ...(existing || {}),
    ...record,
    learnedDates: sortedDates,
    firstLearnedDate: sortedDates[0],
    stats: record.stats || existing?.stats || createEmptyStats(),
    createdAt: existing?.createdAt || record.createdAt || now,
    updatedAt: touchUpdatedAt ? now : record.updatedAt || existing?.updatedAt || now,
    deleted: Boolean(record.deleted),
  });

  await txPromise(STORE_WORDS, 'readwrite', (s) => s.put(next));
  if (!silent) emitChange('word:upsert');
  return next;
}

export async function bulkPutWordsAndLogs(words, logs, { silent = true } = {}) {
  const db = await initDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_WORDS, STORE_LOGS], 'readwrite');
    const wStore = tx.objectStore(STORE_WORDS);
    const lStore = tx.objectStore(STORE_LOGS);
    for (const w of words || []) {
      wStore.put(normalizeWordRecord(w));
    }
    for (const l of logs || []) {
      if (l && l.id) lStore.put(l);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('批量写入数据库失败'));
  });
  if (!silent) emitChange('db:bulk');
}

export async function softDeleteWord(id) {
  const existing = await getWord(id);
  if (!existing) return null;
  const next = {
    ...existing,
    deleted: true,
    updatedAt: new Date().toISOString(),
  };
  await txPromise(STORE_WORDS, 'readwrite', (s) => s.put(next));
  emitChange('word:delete');
  return next;
}

export async function resetWordStats(id) {
  const existing = await getWord(id);
  if (!existing) return null;
  const next = {
    ...existing,
    stats: createEmptyStats(),
    updatedAt: new Date().toISOString(),
  };
  await txPromise(STORE_WORDS, 'readwrite', (s) => s.put(next));
  emitChange('word:stats-reset');
  return next;
}

export async function recordReviewResult(id, { mode = 'choice', isCorrect = false } = {}) {
  const existing = await getWord(id);
  if (!existing) return null;
  const now = new Date().toISOString();
  const s = { ...createEmptyStats(), ...existing.stats };
  s.reviewCount += 1;
  s.lastReviewedAt = now;
  if (isCorrect) {
    s.correctCount += 1;
    s.streak += 1;
  } else {
    s.wrongCount += 1;
    s.streak = 0;
    if (mode === 'spell') s.spellWrongCount += 1;
    else s.choiceWrongCount += 1;
  }

  const nextWord = {
    ...existing,
    stats: s,
    updatedAt: now,
  };

  const logEntry = {
    id: `l_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    wordId: existing.id,
    word: existing.word,
    mode,
    isCorrect: Boolean(isCorrect),
    date: getLocalDateStr(),
    timestamp: now,
  };

  const db = await initDB();
  await new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_WORDS, STORE_LOGS], 'readwrite');
    tx.objectStore(STORE_WORDS).put(nextWord);
    tx.objectStore(STORE_LOGS).put(logEntry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('保存复习结果失败'));
  });

  emitChange('review:record');
  return nextWord;
}

export function getDatesSummaryFromWords(words) {
  const map = new Map();
  for (const w of words) {
    if (w.deleted) continue;
    const dates = w.learnedDates && w.learnedDates.length > 0 ? w.learnedDates : [w.firstLearnedDate];
    for (const d of dates) {
      if (!d) continue;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(w);
    }
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => ({
      date,
      words: list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
      count: list.length,
    }));
}

export function filterAndSortWords(
  words,
  {
    dateMode = 'all',
    singleDate = '',
    startDate = '',
    endDate = '',
    selectedDates = [],
    onlyMistakes = false,
    sortBy = 'newest',
    limit = 0,
  } = {},
) {
  let out = (words || []).filter((w) => !w.deleted);

  if (dateMode === 'single' && singleDate) {
    out = out.filter((w) => (w.learnedDates || []).includes(singleDate));
  } else if (dateMode === 'range' && (startDate || endDate)) {
    out = out.filter((w) =>
      (w.learnedDates || []).some((d) => {
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        return true;
      }),
    );
  } else if (dateMode === 'multi' && selectedDates.length > 0) {
    const set = new Set(selectedDates);
    out = out.filter((w) => (w.learnedDates || []).some((d) => set.has(d)));
  }

  if (onlyMistakes) {
    out = out.filter((w) => (w.stats?.wrongCount || 0) > 0);
  }

  if (sortBy === 'mistake') {
    out = [...out].sort((a, b) => computeMistakePriority(b) - computeMistakePriority(a));
  } else if (sortBy === 'alpha') {
    out = [...out].sort((a, b) => a.word.localeCompare(b.word));
  } else {
    // newest: latest learned date, then updatedAt desc
    out = [...out].sort((a, b) => {
      const da = a.learnedDates?.[a.learnedDates.length - 1] || a.firstLearnedDate || '';
      const db = b.learnedDates?.[b.learnedDates.length - 1] || b.firstLearnedDate || '';
      if (da !== db) return db.localeCompare(da);
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
  }

  const numLimit = Number(limit) || 0;
  if (numLimit > 0 && out.length > numLimit) {
    out = out.slice(0, numLimit);
  }

  return out;
}

/**
 * Pure cross-device merge algorithm:
 * - LWW by `updatedAt` for word content and `deleted` tombstone
 * - Union of `learnedDates` (deduplicated & sorted)
 * - Stats: higher `reviewCount` wins (tie-break by newer `lastReviewedAt`)
 * - Logs: deduplicated union by `id`, sorted desc, capped at MAX_LOGS
 */
export function mergeDatabases(localData, remoteData) {
  const localWords = Array.isArray(localData?.words) ? localData.words : [];
  const remoteWords = Array.isArray(remoteData?.words) ? remoteData.words : [];
  const wordMap = new Map();

  for (const raw of localWords) {
    const w = normalizeWordRecord(raw);
    wordMap.set(w.id, w);
  }

  for (const raw of remoteWords) {
    const incoming = normalizeWordRecord(raw);
    const current = wordMap.get(incoming.id);
    if (!current) {
      wordMap.set(incoming.id, incoming);
      continue;
    }

    const currentTs = Date.parse(current.updatedAt) || 0;
    const incomingTs = Date.parse(incoming.updatedAt) || 0;
    const winner = incomingTs >= currentTs ? incoming : current;
    const loser = incomingTs >= currentTs ? current : incoming;

    const unionDates = [...new Set([...(current.learnedDates || []), ...(incoming.learnedDates || [])])]
      .filter(Boolean)
      .sort();

    // Pick stats with higher reviewCount; tie-break on latest lastReviewedAt
    const cStats = current.stats || createEmptyStats();
    const iStats = incoming.stats || createEmptyStats();
    let mergedStats = cStats;
    if (iStats.reviewCount > cStats.reviewCount) {
      mergedStats = iStats;
    } else if (iStats.reviewCount === cStats.reviewCount) {
      const cRev = Date.parse(cStats.lastReviewedAt) || 0;
      const iRev = Date.parse(iStats.lastReviewedAt) || 0;
      mergedStats = iRev >= cRev ? iStats : cStats;
    }

    const createdAt =
      (Date.parse(current.createdAt) || Infinity) <= (Date.parse(incoming.createdAt) || Infinity)
        ? current.createdAt
        : incoming.createdAt;

    wordMap.set(incoming.id, {
      ...loser,
      ...winner,
      learnedDates: unionDates,
      firstLearnedDate: unionDates[0] || winner.firstLearnedDate || loser.firstLearnedDate,
      stats: mergedStats,
      createdAt,
      updatedAt: winner.updatedAt,
      deleted: winner.deleted,
    });
  }

  const logMap = new Map();
  for (const l of [...(localData?.reviewLogs || []), ...(remoteData?.reviewLogs || [])]) {
    if (l && l.id && !logMap.has(l.id)) {
      logMap.set(l.id, l);
    }
  }

  const mergedWords = [...wordMap.values()].sort((a, b) => a.id.localeCompare(b.id));
  const mergedLogs = [...logMap.values()]
    .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
    .slice(0, MAX_LOGS);

  return {
    schemaVersion: 1,
    app: 'VocabMemo',
    exportedAt: new Date().toISOString(),
    words: mergedWords,
    reviewLogs: mergedLogs,
  };
}

export async function exportDatabaseSnapshot() {
  const [words, reviewLogs] = await Promise.all([getAllWords({ includeDeleted: true }), getAllLogs()]);
  return sanitizeForExport({
    schemaVersion: 1,
    app: 'VocabMemo',
    exportedAt: new Date().toISOString(),
    words,
    reviewLogs: reviewLogs.slice(0, MAX_LOGS),
  });
}

export async function importBackupJSON(rawData) {
  const parsed = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
  if (!parsed || !Array.isArray(parsed.words)) {
    throw new Error('备份文件格式无效：缺少 words 数组');
  }
  const local = await exportDatabaseSnapshot();
  const merged = mergeDatabases(local, sanitizeForExport(parsed));
  await bulkPutWordsAndLogs(merged.words, merged.reviewLogs, { silent: false });
  return {
    totalActive: merged.words.filter((w) => !w.deleted).length,
    importedCount: parsed.words.length,
  };
}

export function computeContentDigest(snapshot) {
  const payload = {
    words: (snapshot?.words || []).map((w) => ({
      id: w.id,
      u: w.updatedAt,
      d: w.deleted ? 1 : 0,
      ld: w.learnedDates,
      rc: w.stats?.reviewCount || 0,
      wc: w.stats?.wrongCount || 0,
    })),
    logCount: (snapshot?.reviewLogs || []).length,
    topLogId: snapshot?.reviewLogs?.[0]?.id || '',
  };
  return JSON.stringify(payload);
}
