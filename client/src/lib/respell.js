/**
 * "Sounds like" respelling.
 *
 * Takes a romanization (Pinyin, Jyutping, Japanese romaji, Korean Revised
 * Romanization) and rewrites each syllable with the spelling conventions of
 * the listener's native language, e.g. Jyutping "ngo5 oi3 nei5" becomes
 * "ngaw oy nay" for English speakers and "ngo oi nei" for Spanish speakers.
 *
 * It's an approximation meant for singing along, not a phonetics lesson.
 * Natives with a table: English (en) and Spanish (es).
 */

export const HINT_NATIVES = ['en', 'es'];

const stripMarks = (s) =>
  s
    .normalize('NFD')
    .replace(/ü/g, 'v') // ü
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/* ── Mandarin Pinyin ─────────────────────────────────────────────── */

const PY_ONSETS = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?([a-z]+)$/;

const PY = {
  en: {
    onset: { b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l', g: 'g', k: 'k', h: 'h', j: 'j', q: 'ch', x: 'sh', zh: 'j', ch: 'ch', sh: 'sh', r: 'r', z: 'dz', c: 'ts', s: 's' },
    rime: {
      a: 'ah', o: 'aw', e: 'uh', ai: 'eye', ei: 'ay', ao: 'ow', ou: 'oh', an: 'ahn', en: 'un', ang: 'ahng', eng: 'ung', ong: 'oong', er: 'ar',
      i: 'ee', ia: 'yah', ie: 'yeh', iao: 'yow', iou: 'yoh', ian: 'yen', in: 'een', iang: 'yahng', ing: 'eeng', iong: 'yoong',
      u: 'oo', ua: 'wah', uo: 'waw', uai: 'why', uei: 'way', uan: 'wahn', uen: 'wun', uang: 'wahng', ueng: 'wung',
      v: 'ew', ve: 'yweh', van: 'ywen', vn: 'ewn',
    },
    retroflexI: 'r',
    dentalI: 'uh',
  },
  es: {
    onset: { b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l', g: 'g', k: 'k', h: 'j', j: 'ch', q: 'ch', x: 'sh', zh: 'ch', ch: 'ch', sh: 'sh', r: 'r', z: 'ts', c: 'ts', s: 's' },
    rime: {
      a: 'a', o: 'o', e: 'e', ai: 'ai', ei: 'ei', ao: 'ao', ou: 'ou', an: 'an', en: 'en', ang: 'ang', eng: 'eng', ong: 'ung', er: 'er',
      i: 'i', ia: 'ia', ie: 'ie', iao: 'iao', iou: 'iou', ian: 'ien', in: 'in', iang: 'iang', ing: 'ing', iong: 'iung',
      u: 'u', ua: 'ua', uo: 'uo', uai: 'uai', uei: 'uei', uan: 'uan', uen: 'uen', uang: 'uang', ueng: 'ueng',
      v: 'iu', ve: 'iue', van: 'iuan', vn: 'iun',
    },
    retroflexI: 'r',
    dentalI: 'e',
  },
};

function pinyinSyllable(token, native) {
  const t = PY[native];
  const m = stripMarks(token).match(PY_ONSETS);
  if (!m) return null;
  let [, onset = '', rime] = m;

  // Undo the spelling conventions for y- and w- so we can look up one canonical final.
  if (onset === 'y') {
    onset = '';
    if (rime === 'i' || rime === 'in' || rime === 'ing') { /* keep */ }
    else if (rime === 'u') rime = 'v';
    else if (rime === 'ue') rime = 've';
    else if (rime === 'uan') rime = 'van';
    else if (rime === 'un') rime = 'vn';
    else if (rime === 'ou') rime = 'iou';
    else rime = `i${rime}`;
  } else if (onset === 'w') {
    onset = '';
    rime = rime === 'u' ? 'u' : rime === 'ei' ? 'uei' : rime === 'en' ? 'uen' : `u${rime}`;
  }
  if (['j', 'q', 'x'].includes(onset) && rime.startsWith('u')) rime = `v${rime.slice(1)}`;
  if (rime === 'iu') rime = 'iou';
  if (rime === 'ui') rime = 'uei';
  if (rime === 'un') rime = 'uen';
  if (rime === 'ue') rime = 've';

  let r;
  if (rime === 'i' && ['zh', 'ch', 'sh', 'r'].includes(onset)) r = t.retroflexI;
  else if (rime === 'i' && ['z', 'c', 's'].includes(onset)) r = t.dentalI;
  else r = t.rime[rime];
  if (r === undefined) return null;
  return (onset ? t.onset[onset] : '') + r;
}

/* ── Cantonese Jyutping ──────────────────────────────────────────── */

const JP_ONSETS = /^(gw|kw|ng|[bpmfdtnlgkhwzcsj])?([a-z]*)[1-6]?$/;

const JP = {
  en: {
    onset: { b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l', g: 'g', k: 'k', h: 'h', w: 'w', gw: 'gw', kw: 'kw', ng: 'ng', z: 'j', c: 'ch', s: 's', j: 'y' },
    rime: {
      aa: 'ah', aai: 'eye', aau: 'ow', aam: 'ahm', aan: 'ahn', aang: 'ahng', aap: 'ahp', aat: 'aht', aak: 'ahk',
      a: 'uh', ai: 'ai', au: 'ow', am: 'um', an: 'un', ang: 'ung', ap: 'up', at: 'ut', ak: 'uk',
      e: 'eh', ei: 'ay', eu: 'ew', em: 'em', eng: 'eng', ep: 'ep', ek: 'ek',
      i: 'ee', iu: 'ew', im: 'eem', in: 'een', ing: 'ing', ip: 'eep', it: 'eet', ik: 'ik',
      o: 'aw', oi: 'oy', ou: 'oh', on: 'awn', ong: 'awng', ot: 'awt', ok: 'awk',
      oe: 'ur', oeng: 'urng', oek: 'urk', eoi: 'uhy', eon: 'un', eot: 'ut',
      u: 'oo', ui: 'ooey', un: 'oon', ung: 'oong', ut: 'oot', uk: 'ook',
      yu: 'ew', yun: 'ewn', yut: 'ewt',
    },
  },
  es: {
    onset: { b: 'b', p: 'p', m: 'm', f: 'f', d: 'd', t: 't', n: 'n', l: 'l', g: 'g', k: 'k', h: 'j', w: 'u', gw: 'gu', kw: 'ku', ng: 'ng', z: 'ch', c: 'ch', s: 's', j: 'y' },
    rime: {
      aa: 'a', aai: 'ai', aau: 'au', aam: 'am', aan: 'an', aang: 'ang', aap: 'ap', aat: 'at', aak: 'ak',
      a: 'a', ai: 'ai', au: 'au', am: 'am', an: 'an', ang: 'ang', ap: 'ap', at: 'at', ak: 'ak',
      e: 'e', ei: 'ei', eu: 'eu', em: 'em', eng: 'eng', ep: 'ep', ek: 'ek',
      i: 'i', iu: 'iu', im: 'im', in: 'in', ing: 'ing', ip: 'ip', it: 'it', ik: 'ik',
      o: 'o', oi: 'oi', ou: 'ou', on: 'on', ong: 'ong', ot: 'ot', ok: 'ok',
      oe: 'oe', oeng: 'oeng', oek: 'oek', eoi: 'oi', eon: 'on', eot: 'ot',
      u: 'u', ui: 'ui', un: 'un', ung: 'ung', ut: 'ut', uk: 'uk',
      yu: 'iu', yun: 'iun', yut: 'iut',
    },
  },
};

function jyutpingSyllable(token, native) {
  const t = JP[native];
  const m = token.toLowerCase().match(JP_ONSETS);
  if (!m || !/[1-6]$/.test(token)) return null;
  const [, onset = '', rime] = m;
  if (!rime) {
    // syllabic nasals: m4 (唔), ng5 (五)
    return onset === 'm' || onset === 'ng' ? onset : null;
  }
  const r = t.rime[rime];
  if (r === undefined) return null;
  return (onset ? t.onset[onset] : '') + r;
}

/* ── Japanese romaji ─────────────────────────────────────────────── */

const JA_VOWELS = {
  en: { a: 'ah', i: 'ee', u: 'oo', e: 'eh', o: 'oh', A: 'aah', I: 'ee', U: 'oo', E: 'ay', O: 'oh' },
  es: { a: 'a', i: 'i', u: 'u', e: 'e', o: 'o', A: 'aa', I: 'ii', U: 'uu', E: 'ee', O: 'oo' },
};

const ES_JA_ONSET = { sh: 'sh', ch: 'ch', h: 'j', j: 'y', z: 'ds', w: 'u' };

function romajiWord(word, native) {
  const v = JA_VOWELS[native];
  let w = word
    .normalize('NFD')
    .replace(/ā/g, 'A').replace(/ī/g, 'I').replace(/ū/g, 'U')
    .replace(/ē/g, 'E').replace(/ō/g, 'O')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z']/g, '');
  w = w.replace(/[A-Z]/g, (c) => (v[c] ? c : c.toLowerCase()));
  w = w.replace(/ou(?![aiueo])/g, 'O');
  if (!w) return null;

  // Split into morae: consonants + vowel, a moraic n, or a doubled consonant.
  const morae = w.match(/[^aiueoAIUEO]*[aiueoAIUEO]|n'?(?![aiueoyAIUEO])|[^aiueoAIUEOn]+$/g);
  if (!morae || morae.join('').replace(/'/g, '') !== w.replace(/'/g, '')) return null;

  const out = [];
  morae.forEach((mo) => {
    const mm = mo.replace(/'/g, '');
    const cons = mm.replace(/[aiueoAIUEO]$/, '');
    const vowel = mm.slice(cons.length);
    if (!vowel) {
      // moraic n or trailing consonant: attach to previous syllable
      if (out.length) out[out.length - 1] += mm;
      else out.push(mm);
      return;
    }
    let c = cons;
    // Doubled consonant (little tsu): close the previous syllable with it.
    if (c.length >= 2 && c[0] === c[1] && out.length) {
      out[out.length - 1] += c[0] === 't' && c[1] === 'c' ? 't' : c[0];
      c = c.slice(1);
    } else if (c.startsWith('tch') && out.length) {
      out[out.length - 1] += 't';
      c = c.slice(1);
    }
    if (native === 'es') {
      c = c.replace(/^(sh|ch|h|j|z|w)/, (x) => ES_JA_ONSET[x]);
      if (c === 'g' && /[ie]/i.test(vowel)) c = 'gu';
    }
    out.push(c + v[vowel]);
  });

  // "desu", "masu" usually sound like "dess", "mahss".
  if (native === 'en' && /[sk]u$/.test(w) && out.length > 1) {
    const last = out[out.length - 1];
    out[out.length - 1] = last.replace(/oo$/, '');
    if (out[out.length - 1].length === 1) {
      out[out.length - 2] += out.pop() + (last.startsWith('s') ? 's' : '');
    }
  }
  return out.join('-');
}

/* ── Korean Revised Romanization ─────────────────────────────────── */

const KO_VOWEL = /(yae|wae|yeo|ae|ya|eo|ye|wa|oe|yo|wo|we|wi|yu|eu|ui|a|e|i|o|u)/;
const KO_V = {
  en: { a: 'ah', ae: 'eh', ya: 'yah', yae: 'yeh', eo: 'uh', ye: 'yeh', e: 'eh', yeo: 'yuh', o: 'oh', wa: 'wah', wae: 'weh', oe: 'weh', yo: 'yoh', u: 'oo', wo: 'wuh', we: 'weh', wi: 'wee', yu: 'yoo', eu: 'uh', ui: 'uee', i: 'ee' },
  es: { a: 'a', ae: 'e', ya: 'ya', yae: 'ye', eo: 'o', ye: 'ye', e: 'e', yeo: 'yo', o: 'o', wa: 'ua', wae: 'ue', oe: 'ue', yo: 'yo', u: 'u', wo: 'uo', we: 'ue', wi: 'ui', yu: 'yu', eu: 'u', ui: 'ui', i: 'i' },
};
const KO_ONSET_DIGRAPHS = ['kk', 'tt', 'pp', 'ss', 'jj', 'ch'];

const ES_KO_ONSET = { ch: 'ch', h: 'j', j: 'y' };

function koreanWord(word, native) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return null;
  const parts = [];
  let rest = w;
  while (rest) {
    const m = rest.match(new RegExp(`^([^aeiouwy]*|[^aeiou]*?)${KO_VOWEL.source}`));
    if (!m) {
      if (parts.length) parts[parts.length - 1].coda += rest;
      else return null;
      break;
    }
    let [whole, cons, vowel] = m;
    // Consonants between vowels: first goes to previous syllable's coda.
    if (parts.length && cons.length >= 2 && !KO_ONSET_DIGRAPHS.includes(cons)) {
      const coda = cons.startsWith('ng') ? 'ng' : cons[0];
      parts[parts.length - 1].coda += coda;
      cons = cons.slice(coda.length);
    }
    parts.push({ cons, vowel, coda: '' });
    rest = rest.slice(whole.length);
  }
  const v = KO_V[native];
  return parts
    .map(({ cons, vowel, coda }) => {
      let c = cons;
      if (native === 'es') {
        c = c.replace(/^(ch|h|j)/, (x) => ES_KO_ONSET[x]);
        if (c === 'g' && /^[ie]/.test(vowel)) c = 'gu';
      }
      return c + v[vowel] + coda;
    })
    .join('-');
}

/* ── Public API ──────────────────────────────────────────────────── */

const SYLLABLE_SYSTEMS = { pinyin: pinyinSyllable, jyutping: jyutpingSyllable };
const WORD_SYSTEMS = { romaji: romajiWord, revised: koreanWord };

export function canRespell(system, native) {
  return HINT_NATIVES.includes(native) && !!(SYLLABLE_SYSTEMS[system] || WORD_SYSTEMS[system]);
}

/** Respell one romanized line for speakers of `native`. Unknown tokens pass through. */
export function respellLine(line, system, native) {
  if (!line || !canRespell(system, native)) return '';
  const fn = SYLLABLE_SYSTEMS[system] || WORD_SYSTEMS[system];
  return line
    .split(/(\s+|[,.!?;:"()~…]+)/)
    .map((tok) => {
      if (!tok || /^\s+$/.test(tok) || /^[,.!?;:"()~…]+$/.test(tok)) return tok;
      return fn(tok, native) ?? tok;
    })
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
