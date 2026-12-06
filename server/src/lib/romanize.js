/**
 * Romanization of lyric lines, using free open-source libraries where they
 * beat the online option:
 *
 *   Cantonese → Jyutping            (to-jyutping)
 *   Mandarin  → Hanyu Pinyin        (pinyin-pro, with opencc-js to read Traditional characters)
 *   Korean    → Revised Romanization (@romanize/korean)
 *   Japanese and other non-Latin scripts (Russian, Hindi, Arabic, Thai, Greek…)
 *             → Google Translate's transliteration, with wanakana as a kana-only fallback
 */

const ToJyutping = require('to-jyutping');
const { pinyin } = require('pinyin-pro');
const OpenCC = require('opencc-js');
const { romanize: romanizeKorean } = require('@romanize/korean');
const wanakana = require('wanakana');
const google = require('./google');

const toSimplified = OpenCC.Converter({ from: 'hk', to: 'cn' });

const HAN = /\p{Script=Han}/u;
const NON_LATIN_LETTER = /(?![\p{Script=Latin}])\p{L}/u;

// Characters that basically only appear in written Cantonese.
const CANTONESE_MARKERS = /[嘅咗唔係冇佢哋喺啲嚟乜嘢睇噉晒畀俾嗰攞諗咩搵揾嬲咪啱㗎喎囉嘞嚿冚]/gu;

const FULLWIDTH_PUNCT = { '，': ',', '。': '.', '！': '!', '？': '?', '：': ':', '；': ';', '、': ',', '「': '"', '」': '"', '『': '"', '』': '"', '（': '(', '）': ')', '～': '~', '…': '…', '　': ' ' };

function normalizeLang(code) {
  if (!code) return null;
  const c = code.toLowerCase();
  if (c === 'yue' || c === 'zh-hk') return 'yue';
  if (c.startsWith('zh')) return 'zh';
  if (c === 'iw') return 'he';
  return c.split('-')[0];
}

/**
 * Guess the language from the writing system alone, so we don't need a
 * network call. Returns null for Latin script (we let the translator detect).
 */
function detectByScript(text) {
  const count = (re) => (text.match(re) || []).length;
  const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu);
  const hangul = count(/\p{Script=Hangul}/gu);
  const han = count(/\p{Script=Han}/gu);
  const letters = count(/\p{L}/gu) || 1;
  if (kana / letters > 0.05) return 'ja';
  if (hangul / letters > 0.2) return 'ko';
  if (han / letters > 0.2) return looksCantonese(text) ? 'yue' : 'zh';
  const scripts = [
    ['ru', /\p{Script=Cyrillic}/gu], ['el', /\p{Script=Greek}/gu], ['ar', /\p{Script=Arabic}/gu],
    ['he', /\p{Script=Hebrew}/gu], ['hi', /\p{Script=Devanagari}/gu], ['th', /\p{Script=Thai}/gu],
  ];
  for (const [code, re] of scripts) if (count(re) / letters > 0.3) return code;
  if (looksEnglish(text)) return 'en';
  return null;
}

const EN_WORDS = new Set('the you i and to a me my it in of your on that is be all we just know love don\'t i\'m what so but for with like this when no oh baby yeah never can get got'.split(' '));

/** Most lyric lines in English use a handful of very common words. */
function looksEnglish(text) {
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  if (words.length < 8) return false;
  const hits = words.filter((w) => EN_WORDS.has(w)).length;
  return hits / words.length > 0.25;
}

function looksCantonese(text) {
  const hits = text.match(CANTONESE_MARKERS);
  return !!hits && hits.length >= 2;
}

function needsRomanization(lines) {
  return lines.some((l) => NON_LATIN_LETTER.test(l));
}

/**
 * Turn a per-character list [[char, syllable|null], ...] into readable text:
 * syllables separated by spaces, non-Han runs kept as-is, punctuation tidied.
 */
function joinSyllables(pairs) {
  let out = '';
  let prevWasSyllable = false;
  for (const [ch, syl] of pairs) {
    if (syl) {
      if (out && !/\s$/.test(out)) out += ' ';
      out += syl;
      prevWasSyllable = true;
    } else {
      const c = FULLWIDTH_PUNCT[ch] ?? ch;
      if (prevWasSyllable && /[\p{L}\p{N}]/u.test(c)) out += ' ';
      out += c;
      prevWasSyllable = false;
    }
  }
  return out.replace(/\s+([,.!?:;)])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

function jyutpingLine(line) {
  if (!HAN.test(line)) return '';
  const pairs = ToJyutping.getJyutpingList(line).map(([ch, syl]) => [ch, HAN.test(ch) ? syl : null]);
  return joinSyllables(pairs);
}

function pinyinLine(line) {
  if (!HAN.test(line)) return '';
  // Pinyin-pro is tuned for Simplified text; convert first (1:1 per character).
  const simp = toSimplified(line);
  const items = pinyin(simp, { type: 'all' });
  const pairs = items.map((it, i) => [line[i] ?? it.origin, it.isZh ? it.pinyin : null]);
  return joinSyllables(pairs);
}

function koreanLine(line) {
  if (!/\p{Script=Hangul}/u.test(line)) return '';
  try {
    return romanizeKorean(line);
  } catch {
    return '';
  }
}

async function genericLines(lines, lang) {
  try {
    const res = await google.romanizeLines(lines, lang);
    if (res) return res;
  } catch { /* network issue, fall through */ }
  if (lang === 'ja') {
    // Kana-only lines can still be romanized offline.
    return lines.map((l) => (/\p{Script=Han}/u.test(l) ? '' : wanakana.toRomaji(l)));
  }
  return null;
}

/**
 * Romanize lyric lines.
 * Returns { systems: { [name]: string[] }, default: name } or null when the
 * text is already in Latin script.
 */
async function romanize(lines, langCode) {
  if (!needsRomanization(lines)) return null;
  const lang = normalizeLang(langCode);
  const all = lines.join('\n');

  if (lang === 'yue' || lang === 'zh' || (HAN.test(all) && lang !== 'ja')) {
    const cantonese = lang === 'yue' || looksCantonese(all);
    return {
      systems: {
        jyutping: lines.map(jyutpingLine),
        pinyin: lines.map(pinyinLine),
      },
      default: cantonese ? 'jyutping' : 'pinyin',
      variety: cantonese ? 'yue' : 'zh',
    };
  }

  if (lang === 'ko') {
    return { systems: { revised: lines.map(koreanLine) }, default: 'revised' };
  }

  const generic = await genericLines(lines, lang || 'auto');
  if (!generic) return null;
  const name = lang === 'ja' ? 'romaji' : 'latin';
  return { systems: { [name]: generic }, default: name };
}

module.exports = { romanize, normalizeLang, detectByScript, looksCantonese, needsRomanization, jyutpingLine, pinyinLine };
