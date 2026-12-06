import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_TRACK, DEMO_NOTES } from '../lib/demo';

const LOOKAHEAD = 0.25; // seconds of audio scheduled ahead
const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Same shape as useNowPlaying, but plays the built-in demo song with a small
 * Web Audio synth. Browsers only allow sound after a click, so it starts paused.
 */
export default function useDemoPlayback({ enabled }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const anchor = useRef({ progressMs: 0, at: Date.now(), playing: false });
  const audio = useRef(null);
  const scheduledUpTo = useRef(0); // song time (s) already scheduled
  const voices = useRef([]);
  const durationS = DEMO_TRACK.durationMs / 1000;

  const getPositionMs = useCallback(() => {
    const a = anchor.current;
    const raw = a.playing ? a.progressMs + (Date.now() - a.at) : a.progressMs;
    return raw % DEMO_TRACK.durationMs;
  }, []);

  const stopVoices = useCallback(() => {
    const ctx = audio.current?.ctx;
    voices.current.forEach((v) => {
      try { v.gain.gain.cancelScheduledValues(0); v.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02); v.osc.stop(ctx.currentTime + 0.1); } catch { /* already stopped */ }
    });
    voices.current = [];
  }, []);

  const playNote = useCallback((note, when) => {
    const { ctx, master } = audio.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.kind === 'melody' ? 'triangle' : 'sine';
    osc.frequency.value = freq(note.midi);
    const peak = note.kind === 'melody' ? 0.32 : 0.18;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(peak * 0.5, when + note.dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + note.dur);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(when + note.dur + 0.05);
    const v = { osc, gain };
    voices.current.push(v);
    osc.onended = () => { voices.current = voices.current.filter((x) => x !== v); };
  }, []);

  // Scheduler: every 50ms, queue notes that start within the lookahead window.
  useEffect(() => {
    if (!enabled || !isPlaying) return undefined;
    const tick = () => {
      if (!audio.current) return;
      const { ctx } = audio.current;
      const now = getPositionMs() / 1000;
      let from = scheduledUpTo.current;
      if (from > now + LOOKAHEAD || from < now - 0.5) from = now; // after a seek or loop
      const to = now + LOOKAHEAD;
      const windows = to <= durationS ? [[from, to, 0]] : [[from, durationS, 0], [0, to - durationS, durationS]];
      windows.forEach(([a, b, offset]) => {
        DEMO_NOTES.forEach((n) => {
          if (n.t >= a && n.t < b) playNote(n, ctx.currentTime + (n.t + offset - now));
        });
      });
      scheduledUpTo.current = to > durationS ? to - durationS : to;
    };
    tick();
    const id = setInterval(tick, 50);
    return () => clearInterval(id);
  }, [enabled, isPlaying, getPositionMs, playNote, durationS]);

  // Silence and release audio when the demo is closed.
  useEffect(() => {
    if (enabled) return undefined;
    stopVoices();
    anchor.current = { progressMs: 0, at: Date.now(), playing: false };
    setIsPlaying(false);
    return undefined;
  }, [enabled, stopVoices]);

  useEffect(() => () => audio.current?.ctx.close(), []);

  const ensureAudio = () => {
    if (!audio.current) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
      audio.current = { ctx, master };
    }
    if (audio.current.ctx.state === 'suspended') audio.current.ctx.resume();
  };

  const control = useCallback(
    async (action, positionMs) => {
      const pos = getPositionMs();
      const restart = (ms) => {
        stopVoices();
        scheduledUpTo.current = ms / 1000;
        anchor.current = { ...anchor.current, progressMs: ms, at: Date.now() };
      };
      if (action === 'play') {
        ensureAudio();
        scheduledUpTo.current = pos / 1000;
        anchor.current = { progressMs: pos, at: Date.now(), playing: true };
        setIsPlaying(true);
      } else if (action === 'pause') {
        stopVoices();
        anchor.current = { progressMs: pos, at: Date.now(), playing: false };
        setIsPlaying(false);
      } else if (action === 'seek') {
        restart(positionMs);
      } else {
        restart(0);
      }
    },
    [getPositionMs, stopVoices]
  );

  return { track: enabled ? DEMO_TRACK : null, isPlaying, getPositionMs, control };
}
