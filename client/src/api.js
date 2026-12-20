/**
 * Talks to Spotify (directly, with the user's token) and to our backend.
 *
 * Tokens live in localStorage. Spotify access tokens last one hour, so we
 * renew them through the backend (which holds the client secret) shortly
 * before they expire, and once more if Spotify ever answers 401.
 */

import { translateLines, romanizeLines, needsRomanization } from './lib/translate';

const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:3001').replace(/\/$/, '');
const SPOTIFY = 'https://api.spotify.com/v1';

const K = {
  access: 'sp_access_token',
  refresh: 'sp_refresh_token',
  expires: 'sp_expires_at',
};

export class AuthError extends Error {}

// ── Token management ────────────────────────────────────────────────

export function saveTokens({ access_token, refresh_token, expires_in }) {
  localStorage.setItem(K.access, access_token);
  if (refresh_token) localStorage.setItem(K.refresh, refresh_token);
  localStorage.setItem(K.expires, String(Date.now() + Number(expires_in || 3600) * 1000));
}

export const isLoggedIn = () => !!localStorage.getItem(K.access);

export function clearTokens() {
  Object.values(K).forEach((k) => localStorage.removeItem(k));
}

export const getLoginUrl = () => `${API_URL}/auth/login`;

let refreshing = null;

async function refreshAccessToken() {
  // Share one in-flight refresh between concurrent callers.
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const refresh_token = localStorage.getItem(K.refresh);
    if (!refresh_token) throw new AuthError('No refresh token');
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token }),
    });
    if (res.status === 400 || res.status === 401) throw new AuthError('Refresh rejected');
    if (!res.ok) throw new Error(`Refresh failed (${res.status})`);
    const data = await res.json();
    saveTokens(data);
    return data.access_token;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function getValidToken() {
  const token = localStorage.getItem(K.access);
  if (!token) throw new AuthError('Not logged in');
  const expiresAt = Number(localStorage.getItem(K.expires) || 0);
  if (Date.now() > expiresAt - 60_000) return refreshAccessToken();
  return token;
}

async function spotify(method, path, { retried = false } = {}) {
  const token = await getValidToken();
  const res = await fetch(`${SPOTIFY}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 && !retried) {
    await refreshAccessToken();
    return spotify(method, path, { retried: true });
  }
  if (res.status === 401) throw new AuthError('Spotify rejected the token');
  return res;
}

// ── Spotify ─────────────────────────────────────────────────────────

/**
 * Returns { playing:false } or the current track. When Spotify rate-limits
 * us, returns { rateLimitedMs } so the poller can back off.
 */
export async function getNowPlaying() {
  const res = await spotify('GET', '/me/player/currently-playing');
  if (res.status === 429) {
    return { rateLimitedMs: Number(res.headers.get('Retry-After') || 5) * 1000 };
  }
  if (res.status === 204 || !res.ok) return { playing: false };
  const data = await res.json().catch(() => null);
  if (!data?.item) return { playing: false };

  const t = data.item;
  return {
    playing: true,
    isPlaying: !!data.is_playing,
    id: t.id,
    title: t.name,
    artist: t.artists.map((a) => a.name).join(', '),
    album: t.album?.name,
    albumArt: t.album?.images?.[0]?.url ?? null,
    progressMs: data.progress_ms ?? 0,
    durationMs: t.duration_ms,
    spotifyUrl: t.external_urls?.spotify,
    fetchedAt: Date.now(),
  };
}

const CONTROL = {
  play: ['PUT', '/me/player/play'],
  pause: ['PUT', '/me/player/pause'],
  next: ['POST', '/me/player/next'],
  prev: ['POST', '/me/player/previous'],
};

export async function setPlayback(action, positionMs) {
  if (action === 'seek') {
    return spotify('PUT', `/me/player/seek?position_ms=${Math.max(0, Math.round(positionMs))}`);
  }
  const [method, path] = CONTROL[action];
  return spotify(method, path);
}

// ── Lyrics (one cached call per track + language) ───────────────────

const SONG_CACHE_KEY = 'resonance.songs.v2';
localStorage.removeItem('lyriclens.songs.v2'); // cache from before the rename
const SONG_CACHE_MAX = 30;
const memory = new Map();

function readSongCache() {
  try {
    return JSON.parse(localStorage.getItem(SONG_CACHE_KEY) || '[]');
  } catch {
    return [];
  }
}

function writeSongCache(key, value) {
  try {
    const list = readSongCache().filter(([k]) => k !== key);
    list.unshift([key, value]);
    localStorage.setItem(SONG_CACHE_KEY, JSON.stringify(list.slice(0, SONG_CACHE_MAX)));
  } catch {
    /* storage full: memory cache still works */
  }
}

async function getJson(url, init, timeoutMs = 45_000) {
  // The free Render server can take ~30s to wake up; don't spin forever.
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const res = await fetch(url, { ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer));
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

const base = (code) => {
  if (!code) return null;
  const c = code.toLowerCase();
  return c === 'yue' || c === 'zh-hk' ? 'yue' : c.split('-')[0];
};
const OFFLINE_ROMANIZERS = ['zh', 'yue', 'ko'];

async function romanizeAny(lines, lang) {
  if (!needsRomanization(lines)) return null;
  if (OFFLINE_ROMANIZERS.includes(base(lang))) {
    const data = await getJson(`${API_URL}/song/romanize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines, lang }),
    });
    return data.romanization;
  }
  const roman = await romanizeLines(lines, lang);
  if (!roman) return null;
  const name = base(lang) === 'ja' ? 'romaji' : 'latin';
  return { systems: { [name]: roman }, default: name };
}

/**
 * Lyrics + romanization come from our server; translation (and romanization
 * that needs Google) runs in the browser so it isn't rate-limited.
 */
async function buildSong(track, target) {
  const params = new URLSearchParams({ artist: track.artist, title: track.title, target, translate: 'client' });
  if (track.album) params.set('album', track.album);
  if (track.durationMs) params.set('durationMs', String(track.durationMs));
  const data = await getJson(`${API_URL}/song?${params}`);
  if (!data.found) return data;

  const texts = data.lines.map((l) => l.text);
  const song = { ...data, translationFailed: false };

  if (!data.sameLanguage && !data.translation) {
    try {
      const { lines, detected } = await translateLines(texts, target);
      song.sourceLang = data.sourceLang || base(detected);
      if (song.sourceLang && song.sourceLang === base(target)) {
        song.sameLanguage = true;
      } else {
        song.translation = lines;
      }
    } catch (err) {
      console.warn('Translation failed:', err);
      song.translationFailed = true;
    }
  }

  const missingRoman = !song.romanization && needsRomanization(texts);
  const [roman, tRoman] = await Promise.all([
    missingRoman ? romanizeAny(texts, song.sourceLang || 'auto').catch(() => null) : null,
    song.translation ? romanizeAny(song.translation, target).catch(() => null) : null,
  ]);
  if (roman) song.romanization = roman;
  song.translationRomanization = tRoman || song.translationRomanization || null;
  return song;
}

export async function getSong(track, target) {
  const key = `${track.id}|${target}`;
  if (memory.has(key)) return memory.get(key);
  const stored = readSongCache().find(([k]) => k === key);
  if (stored) {
    memory.set(key, stored[1]);
    return stored[1];
  }

  const data = await buildSong(track, target);
  // Only remember complete answers; a failed translation should be retried later.
  if (!data.translationFailed) {
    memory.set(key, data);
    writeSongCache(key, data);
  }
  return data;
}

/** Translate + romanize arbitrary lines (used by the demo). */
export async function annotateLines(lines, target) {
  const key = `demo|${target}|${lines.length}`;
  if (memory.has(key)) return memory.get(key);
  const data = await getJson(`${API_URL}/song/annotate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lines, target }),
  });
  if (!data.translationFailed) memory.set(key, data);
  return data;
}
