/**
 * Languages offered in onboarding and settings.
 * `code` is what Google Translate accepts; `native` is the name in that language.
 */
const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'yue', label: 'Cantonese', native: '粵語' },
  { code: 'zh-CN', label: 'Mandarin (Simplified)', native: '简体中文' },
  { code: 'zh-TW', label: 'Mandarin (Traditional)', native: '繁體中文' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'ko', label: 'Korean', native: '한국어' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'it', label: 'Italian', native: 'Italiano' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'vi', label: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'tl', label: 'Filipino', native: 'Filipino' },
  { code: 'th', label: 'Thai', native: 'ไทย' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'ru', label: 'Russian', native: 'Русский' },
  { code: 'tr', label: 'Turkish', native: 'Türkçe' },
  { code: 'nl', label: 'Dutch', native: 'Nederlands' },
  { code: 'pl', label: 'Polish', native: 'Polski' },
];

export const languageLabel = (code) =>
  LANGUAGES.find((l) => l.code === code)?.label ?? code;

/** Collapse codes to a base language: zh-CN → zh, yue stays yue. */
export const baseLang = (code) => {
  if (!code) return null;
  const c = code.toLowerCase();
  if (c === 'yue') return 'yue';
  return c.split('-')[0];
};

/** Guess a default from the browser, falling back to English. */
export function browserLanguage() {
  const nav = (typeof navigator !== 'undefined' && navigator.language) || 'en';
  const lc = nav.toLowerCase();
  if (lc === 'zh-hk' || lc === 'zh-mo') return 'yue';
  if (lc.startsWith('zh')) return lc.includes('tw') || lc.includes('hant') ? 'zh-TW' : 'zh-CN';
  const base = lc.split('-')[0];
  return LANGUAGES.some((l) => l.code === base) ? base : 'en';
}

export default LANGUAGES;
