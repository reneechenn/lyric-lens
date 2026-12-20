import { browserLanguage } from './languages';

const KEY = 'resonance.prefs.v1';
// Settings saved before the app was renamed from Lyric Lens.
const LEGACY_KEY = 'lyriclens.prefs.v1';

export const DEFAULT_PREFS = {
  onboarded: false,
  native: browserLanguage(), // language the listener reads comfortably
  target: browserLanguage(), // language lyrics get translated into
  showRomanization: true,
  showHints: true,
  showTranslation: true,
  chineseSystem: 'auto', // 'auto' | 'jyutping' | 'pinyin'
};

export function loadPrefs() {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(LEGACY_KEY) || '{}') };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs) {
  localStorage.setItem(KEY, JSON.stringify(prefs));
  localStorage.removeItem(LEGACY_KEY);
}
