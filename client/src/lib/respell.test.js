import { respellLine, canRespell } from './respell';

describe('respellLine', () => {
  test('Cantonese Jyutping for English speakers', () => {
    expect(respellLine('ngo5 oi3 nei5', 'jyutping', 'en')).toBe('ngaw oy nay');
  });

  test('keeps punctuation and non-romanized words', () => {
    expect(respellLine('Baby ngo5 oi3 nei5!', 'jyutping', 'en')).toBe('Baby ngaw oy nay!');
  });

  test('Mandarin Pinyin handles tone marks, y/w spellings and ü', () => {
    expect(respellLine('wǒ ài nǐ', 'pinyin', 'en')).toBe('waw eye nee');
    expect(respellLine('nǚ yuè xiè', 'pinyin', 'en')).toBe('new yweh shyeh');
    expect(respellLine('shì', 'pinyin', 'en')).toBe('shr');
  });

  test('Japanese romaji splits into syllables', () => {
    expect(respellLine('arigatou', 'romaji', 'en')).toBe('ah-ree-gah-toh');
    expect(respellLine('kitto', 'romaji', 'en')).toBe('keet-toh');
  });

  test('Korean revised romanization', () => {
    expect(respellLine('saranghae', 'revised', 'en')).toBe('sah-rahng-heh');
  });

  test('Spanish speakers get Spanish spelling', () => {
    expect(respellLine('hai6', 'jyutping', 'es')).toBe('jai');
    expect(respellLine('dorehodo', 'romaji', 'es')).toBe('do-re-jo-do');
  });

  test('unsupported native languages get no hints', () => {
    expect(canRespell('pinyin', 'fr')).toBe(false);
    expect(respellLine('wǒ', 'pinyin', 'fr')).toBe('');
  });
});
