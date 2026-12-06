/**
 * GET /song?artist=&title=&album=&durationMs=&target=
 *
 * One round trip per track: lyrics (synced when available), source-language
 * detection, line-by-line translation, and romanization of both the original
 * and (for non-Latin target languages) the translation.
 *
 * Every expensive step is cached in memory, so replays, language switches and
 * other listeners of the same song are near-instant.
 */

const express = require('express');
const crypto = require('crypto');
const { LruCache, memoizeAsync } = require('../lib/cache');
const { findLyrics } = require('../lib/lyrics');
const google = require('../lib/google');
const { romanize, normalizeLang, detectByScript } = require('../lib/romanize');

const router = express.Router();

const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');

/**
 * Choruses repeat, so only send each distinct line once and map results back.
 * `fn` gets the unique lines and returns an object whose `key` field is an
 * array aligned with them.
 */
async function viaUnique(lines, fn, key) {
  const unique = [...new Set(lines)];
  const res = await fn(unique);
  if (!res) return res;
  const arr = key ? res[key] : res;
  const lookup = new Map(unique.map((l, i) => [l, arr[i]]));
  const mapped = lines.map((l) => lookup.get(l) ?? '');
  return key ? { ...res, [key]: mapped } : mapped;
}

async function romanizeUnique(lines, lang) {
  const res = await romanize([...new Set(lines)], lang);
  if (!res) return null;
  const unique = [...new Set(lines)];
  const systems = {};
  for (const [name, arr] of Object.entries(res.systems)) {
    const lookup = new Map(unique.map((l, i) => [l, arr[i]]));
    systems[name] = lines.map((l) => lookup.get(l) ?? '');
  }
  return { ...res, systems };
}

const getLyrics = memoizeAsync(
  new LruCache({ max: 1000, ttlMs: 1000 * 60 * 60 * 24 }),
  (q) => `${q.artist}|${q.title}|${q.durationSec}`.toLowerCase(),
  async (q) => (await findLyrics(q)) || { notFound: true }
);

const translate = memoizeAsync(
  new LruCache({ max: 2000 }),
  (lines, tl) => `${hash(lines.join('\n'))}|${tl}`,
  (lines, tl) => viaUnique(lines, (u) => google.translateLines(u, tl), 'lines')
);

const romanizeCached = memoizeAsync(
  new LruCache({ max: 2000 }),
  (lines, lang) => `${hash(lines.join('\n'))}|${lang}`,
  (lines, lang) => romanizeUnique(lines, lang)
);

/** Translate + romanize lyric lines. Shared by GET / and POST /annotate. */
async function annotate(texts, target, { skipTranslation = false } = {}) {
  const targetLang = normalizeLang(target);
  const scriptLang = detectByScript(texts.join('\n'));
  // Cantonese and Mandarin share characters, so zh and yue still get translated.
  const sameLanguage = !!scriptLang && scriptLang === targetLang;

  let translationFailed = false;
  const translation = sameLanguage || skipTranslation
    ? null
    : await translate(texts, target).catch((e) => {
      console.error('translate failed:', e.message);
      translationFailed = true;
      return null;
    });
  const sourceLang = scriptLang || normalizeLang(translation?.detected) || null;
  const translationIsNoop = !!translation && sourceLang === targetLang;
  const useTranslation = translation && !translationIsNoop;

  const [romanization, translationRomanization] = await Promise.all([
    romanizeCached(texts, sourceLang).catch(() => null),
    useTranslation ? romanizeCached(translation.lines, target).catch(() => null) : null,
  ]);

  return {
    sourceLang,
    targetLang: target,
    sameLanguage: sameLanguage || translationIsNoop,
    translation: useTranslation ? translation.lines : null,
    translationFailed,
    romanization,
    translationRomanization,
  };
}

router.get('/', async (req, res) => {
  // translate=client: the browser translates (Google rate-limits shared server IPs).
  const { artist, title, album, durationMs, target = 'en', translate: translateMode } = req.query;
  if (!artist || !title) {
    return res.status(400).json({ error: 'Missing artist or title' });
  }

  try {
    const durationSec = durationMs ? Math.round(Number(durationMs) / 1000) : undefined;
    const lyrics = await getLyrics({ artist, title, album, durationSec });
    if (lyrics.notFound) return res.json({ found: false });

    const extra = await annotate(lyrics.lines.map((l) => l.text), target, {
      skipTranslation: translateMode === 'client',
    });
    res.set('Cache-Control', 'private, max-age=3600');
    res.json({ found: true, source: lyrics.source, synced: lyrics.synced, lines: lyrics.lines, ...extra });
  } catch (err) {
    console.error('song error:', err.message);
    res.status(502).json({ error: 'Could not load this song right now' });
  }
});

/**
 * POST /song/annotate  { lines: string[], target }
 * Translate + romanize arbitrary lines (used by the demo and for pasted lyrics).
 */
router.post('/annotate', async (req, res) => {
  const { lines, target = 'en' } = req.body || {};
  if (!Array.isArray(lines) || !lines.length || lines.length > 400 || lines.some((l) => typeof l !== 'string')) {
    return res.status(400).json({ error: 'lines must be an array of up to 400 strings' });
  }
  try {
    res.json({ found: true, ...(await annotate(lines.map((l) => l.slice(0, 300)), target)) });
  } catch (err) {
    console.error('annotate error:', err.message);
    res.status(502).json({ error: 'Could not annotate these lines right now' });
  }
});

/**
 * POST /song/romanize  { lines: string[], lang }
 * Offline romanization (Jyutping, Pinyin, Korean) for text the browser translated.
 */
router.post('/romanize', async (req, res) => {
  const { lines, lang } = req.body || {};
  if (!Array.isArray(lines) || lines.length > 400 || lines.some((l) => typeof l !== 'string')) {
    return res.status(400).json({ error: 'lines must be an array of up to 400 strings' });
  }
  try {
    res.json({ romanization: await romanizeCached(lines.map((l) => l.slice(0, 300)), lang) });
  } catch (err) {
    res.status(502).json({ error: 'Could not romanize' });
  }
});

module.exports = router;
