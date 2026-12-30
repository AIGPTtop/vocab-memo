/**
 * UK / US Pronunciation Engine
 * Priority: cached audio URL -> Youdao voice stream -> Web Speech API fallback.
 */

let currentAudio = null;

export function stopAudio() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function tryPlayUrl(url, timeoutMs = 4500) {
  return new Promise((resolve, reject) => {
    const audio = new Audio(url);
    currentAudio = audio;
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        audio.pause();
        reject(new Error('audio timeout'));
      }
    }, timeoutMs);

    audio.onplaying = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(true);
      }
    };
    audio.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error('audio error'));
      }
    };
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      });
    }
  });
}

function speakWithSynthesis(word, accent = 'us') {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word);
      const targetLang = accent === 'uk' ? 'en-GB' : 'en-US';
      utter.lang = targetLang;
      utter.rate = 0.92;
      const voices = window.speechSynthesis.getVoices() || [];
      const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase());
      const prefix = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(targetLang.slice(0, 2).toLowerCase()));
      if (exact || prefix) {
        utter.voice = exact || prefix;
      }
      utter.onend = () => resolve(true);
      utter.onerror = () => resolve(false);
      window.speechSynthesis.speak(utter);
    } catch {
      resolve(false);
    }
  });
}

export async function playWord(word, accent = 'us', cachedUrl = '') {
  const clean = String(word || '').trim();
  if (!clean) return false;
  stopAudio();

  const normalizedAccent = accent === 'uk' ? 'uk' : 'us';
  const candidates = [];
  if (cachedUrl && /^https?:\/\//i.test(cachedUrl)) {
    candidates.push(cachedUrl);
  }
  const type = normalizedAccent === 'uk' ? 1 : 2;
  candidates.push(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(clean)}&type=${type}`);

  for (const url of candidates) {
    try {
      await tryPlayUrl(url);
      return true;
    } catch {
      // try next source
    }
  }

  return speakWithSynthesis(clean, normalizedAccent);
}
