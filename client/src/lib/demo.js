/**
 * Demo song: "Twinkle, Twinkle, Little Star" (Jane Taylor, 1806; public domain).
 * The melody is played with the Web Audio API, so there's no audio file and
 * nothing copyrighted. Translations are bundled so the demo works offline.
 */
import TRANSLATIONS from './demoTranslations.json';

const BEAT = 0.5; // seconds per beat (120 bpm)
const INTRO = 2; // beats before the first note
const LINE_BEATS = 8;

export const DEMO_LANGUAGES = [
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
];

const TEXT = [
  'Twinkle, twinkle, little star,',
  'How I wonder what you are!',
  'Up above the world so high,',
  'Like a diamond in the sky.',
  'Twinkle, twinkle, little star,',
  'How I wonder what you are!',
];

export const DEMO_LINES = TEXT.map((text, i) => ({
  time: Math.round((INTRO + i * LINE_BEATS) * BEAT * 1000),
  text,
}));

export const DEMO_TRACK = {
  id: 'demo',
  title: 'Twinkle, Twinkle, Little Star',
  artist: 'Lyric Lens Demo · traditional',
  albumArt: null,
  durationMs: Math.round((INTRO + TEXT.length * LINE_BEATS + 2) * BEAT * 1000),
  demo: true,
};

// Melody per line as [note, beats]; MIDI numbers, C4 = 60.
const C = 60; const D = 62; const E = 64; const F = 65; const G = 67; const A = 69;
const A_LINE = [[C, 1], [C, 1], [G, 1], [G, 1], [A, 1], [A, 1], [G, 2]];
const B_LINE = [[F, 1], [F, 1], [E, 1], [E, 1], [D, 1], [D, 1], [C, 2]];
const C_LINE = [[G, 1], [G, 1], [F, 1], [F, 1], [E, 1], [E, 1], [D, 2]];
const MELODY_LINES = [A_LINE, B_LINE, C_LINE, C_LINE, A_LINE, B_LINE];
// One chord root per 2 beats.
const CHORDS = [
  [48, 48, 53, 48], [53, 48, 43, 48], [48, 53, 48, 43],
  [48, 53, 48, 43], [48, 48, 53, 48], [53, 48, 43, 48],
];

/** Every note as { t (seconds), dur, midi, kind }. */
export const DEMO_NOTES = (() => {
  const notes = [];
  MELODY_LINES.forEach((line, li) => {
    let beat = INTRO + li * LINE_BEATS;
    line.forEach(([midi, beats]) => {
      notes.push({ t: beat * BEAT, dur: beats * BEAT * 0.92, midi, kind: 'melody' });
      beat += beats;
    });
    CHORDS[li].forEach((root, k) => {
      notes.push({ t: (INTRO + li * LINE_BEATS + k * 2) * BEAT, dur: 2 * BEAT * 0.95, midi: root, kind: 'bass' });
    });
  });
  return notes.sort((a, b) => a.t - b.t);
})();

/** Song data in the same shape the server returns. */
export function demoSong(target) {
  const code = TRANSLATIONS[target] ? target : 'es';
  const t = TRANSLATIONS[code];
  return {
    found: true,
    synced: true,
    source: 'Lyric Lens demo',
    sourceLang: 'en',
    targetLang: code,
    sameLanguage: false,
    lines: DEMO_LINES,
    translation: t.translation,
    translationFailed: false,
    romanization: null,
    translationRomanization: t.translationRomanization,
  };
}
