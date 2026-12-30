/**
 * Review Scheduling, Mistake Priority Ranking, Spelling Diff & 4-Choice Builder.
 */

import { generateFallbackDistractors } from './rootsData.js';

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function computeMistakePriority(word, nowMs = Date.now()) {
  const s = word?.stats || {};
  const reviewCount = Number(s.reviewCount) || 0;
  const wrongCount = Number(s.wrongCount) || 0;
  const streak = Number(s.streak) || 0;
  const errorRate = reviewCount > 0 ? wrongCount / reviewCount : 0.35;

  let daysSince = 14;
  if (s.lastReviewedAt) {
    const parsed = Date.parse(s.lastReviewedAt);
    if (!Number.isNaN(parsed)) {
      daysSince = Math.max(0, (nowMs - parsed) / 86400000);
    }
  }

  const neverReviewedBoost = reviewCount === 0 ? 2 : 0;
  return wrongCount * 3 + errorRate * 5 + Math.min(daysSince, 30) * 0.4 - streak * 1.5 + neverReviewedBoost;
}

export function buildReviewQueue(
  words,
  {
    scope = 'today',
    todayStr = '',
    startDate = '',
    endDate = '',
    count = 0,
    shuffle = true,
  } = {},
) {
  let pool = (words || []).filter((w) => !w.deleted);

  if (scope === 'today' && todayStr) {
    pool = pool.filter((w) => (w.learnedDates || []).includes(todayStr));
  } else if (scope === 'dateRange' && (startDate || endDate)) {
    pool = pool.filter((w) =>
      (w.learnedDates || []).some((d) => {
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        return true;
      }),
    );
  } else if (scope === 'mistakes') {
    pool = pool
      .filter((w) => (w.stats?.wrongCount || 0) > 0)
      .sort((a, b) => computeMistakePriority(b) - computeMistakePriority(a));
  } else if (scope === 'priority') {
    pool = [...pool].sort((a, b) => computeMistakePriority(b) - computeMistakePriority(a));
  }

  const limit = Number(count) || 0;
  if (limit > 0 && pool.length > limit) {
    pool = pool.slice(0, limit);
  }

  if (shuffle && scope !== 'priority') {
    return shuffleArray(pool);
  }
  return pool;
}

export function checkSpelling(input, target) {
  const cleanIn = String(input || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanTarget = String(target || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return Boolean(cleanTarget) && cleanIn === cleanTarget;
}

/**
 * Character-level DP diff between typed input and target word.
 * Returns array of { char, status: 'correct' | 'missing' | 'extra' | 'wrong' }.
 */
export function diffSpelling(input, target) {
  const a = String(input || '').trim().toLowerCase();
  const b = String(target || '').trim().toLowerCase();
  const m = a.length;
  const n = b.length;

  // LCS matrix
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) dp[i][j] = 1 + dp[i + 1][j + 1];
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const raw = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ char: b[j], status: 'correct' });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ char: a[i], status: 'extra' });
      i += 1;
    } else {
      raw.push({ char: b[j], status: 'missing' });
      j += 1;
    }
  }
  while (i < m) {
    raw.push({ char: a[i], status: 'extra' });
    i += 1;
  }
  while (j < n) {
    raw.push({ char: b[j], status: 'missing' });
    j += 1;
  }

  // Collapse adjacent extra + missing into intuitive wrong marker pairs
  const compact = [];
  for (let k = 0; k < raw.length; k += 1) {
    if (k + 1 < raw.length && raw[k].status === 'extra' && raw[k + 1].status === 'missing') {
      compact.push({ char: raw[k + 1].char, typed: raw[k].char, status: 'wrong' });
      k += 1;
    } else {
      compact.push(raw[k]);
    }
  }
  return compact;
}

export function getDisplayMeaning(word) {
  if (word?.shortMeaning && word.shortMeaning.trim()) {
    return word.shortMeaning.trim();
  }
  if (Array.isArray(word?.meanings) && word.meanings.length > 0) {
    return word.meanings
      .slice(0, 2)
      .map((m) => `${m.pos ? m.pos + ' ' : ''}${m.zh}`)
      .join('\n');
  }
  return '（暂无释义）';
}

/**
 * Builds 4 unique shuffled choice options: 1 correct + 3 confusable distractors.
 */
export function buildChoiceOptions(word, allWords = []) {
  const correctZh = getDisplayMeaning(word).replace(/\n/g, '；');
  const norm = (s) => String(s || '').replace(/\s+/g, '').replace(/[；;，,]/g, '');
  const seen = new Set([norm(correctZh)]);

  const options = [
    {
      zh: correctZh,
      isCorrect: true,
      confusedWith: '',
      reason: '',
    },
  ];

  // 1. Cached AI/user distractors first
  const cached = Array.isArray(word?.distractors) ? word.distractors : [];
  for (const d of cached) {
    const zh = String(d?.zh || '').trim().replace(/\n/g, '；');
    if (!zh || seen.has(norm(zh))) continue;
    seen.add(norm(zh));
    options.push({
      zh,
      isCorrect: false,
      confusedWith: String(d?.confusedWith || '').trim(),
      reason: String(d?.reason || '').trim(),
    });
    if (options.length === 4) break;
  }

  // 2. Fallback confusable generation if fewer than 3 distractors
  if (options.length < 4) {
    const posHint = word?.meanings?.[0]?.pos || '';
    const extra = generateFallbackDistractors(word.word, posHint, correctZh, allWords);
    for (const d of extra) {
      const zh = String(d?.zh || '').trim().replace(/\n/g, '；');
      if (!zh || seen.has(norm(zh))) continue;
      seen.add(norm(zh));
      options.push({
        zh,
        isCorrect: false,
        confusedWith: d.confusedWith || '',
        reason: d.reason || '',
      });
      if (options.length === 4) break;
    }
  }

  return shuffleArray(options);
}
