/**
 * Google Translate's free public endpoint (the one the translate.google.com
 * widget uses). No API key. We POST so long lyrics don't hit URL limits.
 *
 *   dt=t  → translation segments
 *   dt=rm → romanization (transliteration) of the source text
 */

const axios = require('axios');

const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';
const SEP = '¶'; // survives translation and transliteration untouched

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call({ text, sl = 'auto', tl, dts }, attempt = 0) {
  const params = new URLSearchParams({ client: 'gtx', sl, tl });
  dts.forEach((dt) => params.append('dt', dt));
  try {
    const { data } = await axios.post(`${ENDPOINT}?${params}`, new URLSearchParams({ q: text }), {
      timeout: 15000,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    });
    return data;
  } catch (err) {
    // The free endpoint rate-limits bursts; back off once before giving up.
    if (err.response?.status === 429 && attempt < 2) {
      await sleep(1200 * (attempt + 1));
      return call({ text, sl, tl, dts }, attempt + 1);
    }
    throw err;
  }
}

function joinSegments(data) {
  return (data[0] || [])
    .filter((s) => Array.isArray(s) && typeof s[0] === 'string')
    .map((s) => s[0])
    .join('');
}

function sourceTranslit(data) {
  const last = (data[0] || []).find((s) => Array.isArray(s) && s[0] === null && typeof s[3] === 'string');
  return last ? last[3] : '';
}

/** Split a SEP-joined response back into exactly `n` pieces, or null if it doesn't line up. */
function splitBySep(text, n) {
  const parts = text.split(SEP).map((p) => p.replace(/\s+/g, ' ').trim());
  return parts.length === n ? parts : null;
}

/**
 * Translate an array of lines, keeping a 1:1 line mapping.
 * Empty lines are passed through untouched and never sent.
 * Returns { lines, detected } where detected is Google's source language guess.
 */
async function translateLines(lines, tl) {
  const idx = [];
  const payload = [];
  lines.forEach((l, i) => {
    if (l.trim()) {
      idx.push(i);
      payload.push(l.trim());
    }
  });
  const out = lines.map(() => '');
  if (!payload.length) return { lines: out, detected: null };

  // Newline-joined is the most natural for the translator; verify alignment,
  // and fall back to explicit separators if lines merged or split.
  let data = await call({ text: payload.join('\n'), tl, dts: ['t'] });
  let pieces = joinSegments(data).split('\n').map((s) => s.trim());
  if (pieces.length !== payload.length) {
    data = await call({ text: payload.join(`\n${SEP}\n`), tl, dts: ['t'] });
    pieces = splitBySep(joinSegments(data), payload.length);
  }
  if (!pieces) {
    // Last resort: still return something readable rather than nothing.
    pieces = payload.map(() => '');
  }
  pieces.forEach((p, k) => { out[idx[k]] = p; });
  return { lines: out, detected: data[2] || null };
}

/** Romanize lines written in language `sl` via Google's transliteration. */
async function romanizeLines(lines, sl) {
  const idx = [];
  const payload = [];
  lines.forEach((l, i) => {
    if (l.trim()) {
      idx.push(i);
      payload.push(l.trim());
    }
  });
  const out = lines.map(() => '');
  if (!payload.length) return out;
  const data = await call({ text: payload.join(`\n${SEP}\n`), sl, tl: sl === 'en' ? 'es' : 'en', dts: ['rm'] });
  const pieces = splitBySep(sourceTranslit(data), payload.length);
  if (!pieces) return null;
  pieces.forEach((p, k) => { out[idx[k]] = p; });
  return out;
}

module.exports = { translateLines, romanizeLines };
