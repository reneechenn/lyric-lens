/**
 * Lyrics lookup.
 *
 * Spotify's Web API does not expose audio, so lyrics are looked up by track
 * metadata (title, artist, album, duration) from free community databases:
 *   1. lrclib.net  – often has time-synced lyrics (LRC format)
 *   2. lyrics.ovh  – plain lyrics fallback
 */

const axios = require('axios');

const http = axios.create({
  timeout: 8000,
  headers: { 'User-Agent': 'LyricLens/2.0' },
});

const LRC_TIME = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

/** Parse LRC text into [{ time, text }], time in ms. Lines without tags are skipped. */
function parseSynced(lrc) {
  const out = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const stamps = [...raw.matchAll(LRC_TIME)];
    if (!stamps.length) continue;
    const text = raw.replace(LRC_TIME, '').trim();
    for (const [, m, s, frac = '0'] of stamps) {
      const ms = Number(frac.padEnd(3, '0').slice(0, 3));
      out.push({ time: Number(m) * 60_000 + Number(s) * 1000 + ms, text });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

function parsePlain(text) {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .split('\n')
    .map((line) => ({ time: null, text: line.trim() }));
}

function fromLrclibRecord(rec) {
  if (!rec || rec.instrumental) return null;
  if (rec.syncedLyrics) {
    const lines = parseSynced(rec.syncedLyrics);
    if (lines.some((l) => l.text)) return { synced: true, lines, source: 'lrclib' };
  }
  if (rec.plainLyrics) return { synced: false, lines: parsePlain(rec.plainLyrics), source: 'lrclib' };
  return null;
}

async function lrclibGet({ artist, title, album, durationSec }) {
  try {
    const params = { artist_name: artist, track_name: title };
    if (album) params.album_name = album;
    if (durationSec) params.duration = durationSec;
    const { data } = await http.get('https://lrclib.net/api/get', { params });
    return fromLrclibRecord(data);
  } catch {
    return null;
  }
}

async function lrclibSearch({ artist, title, durationSec }) {
  try {
    const { data } = await http.get('https://lrclib.net/api/search', {
      params: { artist_name: artist, track_name: title },
    });
    if (!Array.isArray(data) || !data.length) return null;
    // Prefer synced lyrics, then the closest duration to what Spotify reports.
    const scored = data
      .filter((r) => !r.instrumental && (r.syncedLyrics || r.plainLyrics))
      .map((r) => ({
        r,
        score:
          (r.syncedLyrics ? 0 : 1000) +
          (durationSec && r.duration ? Math.abs(r.duration - durationSec) : 50),
      }))
      .sort((a, b) => a.score - b.score);
    // A wildly different duration is probably a different recording; ignore sync then.
    const best = scored[0]?.r;
    if (!best) return null;
    const result = fromLrclibRecord(best);
    if (result?.synced && durationSec && best.duration && Math.abs(best.duration - durationSec) > 8) {
      return best.plainLyrics ? { synced: false, lines: parsePlain(best.plainLyrics), source: 'lrclib' } : result;
    }
    return result;
  } catch {
    return null;
  }
}

async function lyricsOvh({ artist, title }) {
  try {
    const { data } = await http.get(
      `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`
    );
    if (data?.lyrics) return { synced: false, lines: parsePlain(data.lyrics), source: 'lyrics.ovh' };
  } catch { /* not found */ }
  return null;
}

/** Spotify titles often carry suffixes like " - Remastered 2011" or "(feat. X)". */
function simplifyTitle(title) {
  return title
    .replace(/\s+-\s+.*(remaster|version|live|edit|mix|mono|stereo).*$/i, '')
    .replace(/\s*[([](feat|ft|with)\.?\s[^)\]]*[)\]]/gi, '')
    .trim();
}

async function findLyrics({ artist, title, album, durationSec }) {
  const primaryArtist = artist.split(',')[0].trim();
  const simple = simplifyTitle(title);
  const q = { artist: primaryArtist, title, album, durationSec };
  return (
    (await lrclibGet(q)) ||
    (simple !== title && (await lrclibGet({ ...q, title: simple }))) ||
    (await lrclibSearch({ ...q, title: simple })) ||
    (await lyricsOvh({ artist: primaryArtist, title: simple })) ||
    null
  );
}

module.exports = { findLyrics, parseSynced, parsePlain, simplifyTitle };
