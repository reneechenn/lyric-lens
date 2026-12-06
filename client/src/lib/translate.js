/**
 * Translation and transliteration from the browser, using Google Translate's
 * free public endpoint (it allows cross-origin requests).
 *
 * Doing this in the browser means each listener uses their own quota. From a
 * shared server IP (like Render's), Google quickly answers "429 Too Many Requests".
 */

const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
const SEP = '¶';

async function call({ text, sl = 'auto', tl, dts }, attempt = 0) {
  const params = new URLSearchParams({ client: 'gtx', sl, tl });
  dts.forEach((dt) => params.append('dt', dt));
  const res = await fetch(`${ENDPOINT}?${params}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams({ q: text }),
  });
  if (res.status === 429 && attempt < 2) {
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    return call({ text, sl, tl, dts }, attempt + 1);
  }
  if (!res.ok) throw new Error(`Translate failed (${res.status})`);
  return res.json();
}

const segments = (data) =>
  (data[0] || []).filter((s) => Array.isArray(s) && typeof s[0] === 'string').map((s) => s[0]).join('');

const transliteration = (data) => {
  const seg = (data[0] || []).find((s) => Array.isArray(s) && s[0] === null && typeof s[3] === 'string');
  return seg ? seg[3] : '';
};

/** Unique non-empty lines, plus a function mapping per-unique results back to every line. */
function uniqueLines(lines) {
  const unique = [...new Set(lines.map((l) => l.trim()).filter(Boolean))];
  const back = (results) => {
    const lookup = new Map(unique.map((l, i) => [l, results[i] ?? '']));
    return lines.map((l) => lookup.get(l.trim()) ?? '');
  };
  return { unique, back };
}

/** Translate lines 1:1. Returns { lines, detected }. */
export async function translateLines(lines, tl) {
  const { unique, back } = uniqueLines(lines);
  if (!unique.length) return { lines: lines.map(() => ''), detected: null };
  let data = await call({ text: unique.join('\n'), tl, dts: ['t'] });
  let parts = segments(data).split('\n').map((s) => s.trim());
  if (parts.length !== unique.length) {
    data = await call({ text: unique.join(`\n${SEP}\n`), tl, dts: ['t'] });
    parts = segments(data).split(SEP).map((s) => s.replace(/\s+/g, ' ').trim());
    if (parts.length !== unique.length) throw new Error('Translation lines did not line up');
  }
  return { lines: back(parts), detected: data[2] || null };
}

/** Romanize lines written in `sl`. Returns string[] or null. */
export async function romanizeLines(lines, sl) {
  const { unique, back } = uniqueLines(lines);
  if (!unique.length) return null;
  const data = await call({ text: unique.join(`\n${SEP}\n`), sl, tl: sl === 'en' ? 'es' : 'en', dts: ['rm'] });
  const parts = transliteration(data).split(SEP).map((s) => s.replace(/\s+/g, ' ').trim());
  return parts.length === unique.length ? back(parts) : null;
}

const NON_LATIN = /(?![\p{Script=Latin}])\p{L}/u;
export const needsRomanization = (lines) => lines.some((l) => NON_LATIN.test(l));
