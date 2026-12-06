import { useCallback, useEffect, useRef, useState } from 'react';
import { getNowPlaying, setPlayback, AuthError } from '../api';

/**
 * Follows what's playing on Spotify without hammering the API:
 * - while a song plays, the next check is timed for when it should end
 *   (capped at 15s so skips and seeks are noticed),
 * - while paused or idle, checks every 8s,
 * - stops entirely while the tab is hidden and re-checks on return,
 * - honours Spotify's Retry-After when rate-limited.
 *
 * Between checks the playback position is extrapolated locally, which is what
 * drives the synced lyric highlight.
 */
const MAX_PLAYING_DELAY = 15_000;
const IDLE_DELAY = 8_000;
const ERROR_DELAY = 15_000;

export default function useNowPlaying({ enabled, onAuthError }) {
  const [track, setTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const anchor = useRef({ progressMs: 0, at: Date.now(), playing: false });
  const timer = useRef(null);
  const pollRef = useRef(null);

  const schedule = useCallback((ms) => {
    clearTimeout(timer.current);
    if (document.hidden) return;
    timer.current = setTimeout(() => pollRef.current?.(), ms);
  }, []);

  const poll = useCallback(async () => {
    try {
      const data = await getNowPlaying();
      if (data.rateLimitedMs) return schedule(data.rateLimitedMs);
      if (!data.playing) {
        setTrack(null);
        setIsPlaying(false);
        anchor.current = { progressMs: 0, at: Date.now(), playing: false };
        return schedule(IDLE_DELAY);
      }
      anchor.current = { progressMs: data.progressMs, at: data.fetchedAt, playing: data.isPlaying };
      setIsPlaying(data.isPlaying);
      // Only swap the track object when the song changes, so lyrics don't reload.
      setTrack((prev) => (prev?.id === data.id ? prev : data));
      const remaining = data.durationMs - data.progressMs;
      schedule(data.isPlaying ? Math.min(Math.max(remaining + 400, 1500), MAX_PLAYING_DELAY) : IDLE_DELAY);
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthError?.();
        return;
      }
      schedule(ERROR_DELAY);
    }
  }, [schedule, onAuthError]);

  pollRef.current = poll;

  useEffect(() => {
    if (!enabled) return undefined;
    poll();
    const onVisible = () => {
      if (document.hidden) clearTimeout(timer.current);
      else poll();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, poll]);

  const getPositionMs = useCallback(() => {
    const a = anchor.current;
    return a.playing ? a.progressMs + (Date.now() - a.at) : a.progressMs;
  }, []);

  const control = useCallback(
    async (action, positionMs) => {
      if (action === 'seek') {
        anchor.current = { ...anchor.current, progressMs: positionMs, at: Date.now() };
      }
      if (action === 'play' || action === 'pause') {
        // Optimistic: flip immediately and freeze/unfreeze the local clock.
        const pos = getPositionMs();
        anchor.current = { progressMs: pos, at: Date.now(), playing: action === 'play' };
        setIsPlaying(action === 'play');
      }
      try {
        await setPlayback(action, positionMs);
      } catch (err) {
        if (err instanceof AuthError) onAuthError?.();
      }
      // Spotify needs a moment to switch tracks before it reports the new one.
      schedule(action === 'next' || action === 'prev' ? 350 : 800);
    },
    [getPositionMs, schedule, onAuthError]
  );

  return { track, isPlaying, getPositionMs, control };
}
