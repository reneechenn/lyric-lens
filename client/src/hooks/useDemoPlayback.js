import { useCallback, useRef, useState } from 'react';
import { DEMO_TRACK } from '../lib/demo';

/** Same shape as useNowPlaying, but plays the built-in demo on a loop. */
export default function useDemoPlayback({ enabled }) {
  const [isPlaying, setIsPlaying] = useState(true);
  const anchor = useRef({ progressMs: 0, at: Date.now(), playing: true });

  const getPositionMs = useCallback(() => {
    const a = anchor.current;
    const raw = a.playing ? a.progressMs + (Date.now() - a.at) : a.progressMs;
    return raw % DEMO_TRACK.durationMs;
  }, []);

  const control = useCallback(
    async (action, positionMs) => {
      const pos = getPositionMs();
      if (action === 'play' || action === 'pause') {
        anchor.current = { progressMs: pos, at: Date.now(), playing: action === 'play' };
        setIsPlaying(action === 'play');
      } else if (action === 'seek') {
        anchor.current = { ...anchor.current, progressMs: positionMs, at: Date.now() };
      } else {
        anchor.current = { ...anchor.current, progressMs: 0, at: Date.now() };
      }
    },
    [getPositionMs]
  );

  return { track: enabled ? DEMO_TRACK : null, isPlaying, getPositionMs, control };
}
