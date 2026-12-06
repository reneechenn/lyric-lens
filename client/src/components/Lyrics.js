import React, { useEffect, useMemo, useRef, useState } from 'react';
import { respellLine, canRespell } from '../lib/respell';
import { baseLang, languageLabel } from '../lib/languages';

const SYSTEM_LABEL = {
  jyutping: 'Jyutping',
  pinyin: 'Pinyin',
  romaji: 'Romaji',
  revised: 'Romanization',
  latin: 'Romanization',
};

/** Index of the line being sung, re-checked 5×/s but only re-rendering on change. */
function useActiveLine(lines, synced, getPositionMs) {
  const [active, setActive] = useState(-1);
  useEffect(() => {
    if (!synced) {
      setActive(-1);
      return undefined;
    }
    const id = setInterval(() => {
      const pos = getPositionMs() + 250; // light lead so the highlight lands on the beat
      let lo = 0;
      let hi = lines.length - 1;
      let idx = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid].time <= pos) {
          idx = mid;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      setActive((prev) => (prev === idx ? prev : idx));
    }, 200);
    return () => clearInterval(id);
  }, [lines, synced, getPositionMs]);
  return active;
}

function pickSystem(roman, preferred) {
  if (!roman) return null;
  if (preferred && preferred !== 'auto' && roman.systems[preferred]) return preferred;
  return roman.default;
}

export default function Lyrics({ song, prefs, setPrefs, getPositionMs, onSeek }) {
  const lines = song.lines;
  const active = useActiveLine(lines, song.synced, getPositionMs);
  const listRef = useRef(null);
  const userScrolledAt = useRef(0);

  const native = baseLang(prefs.native);
  const isChinese = !!song.romanization?.systems?.jyutping;
  const system = pickSystem(song.romanization, isChinese ? prefs.chineseSystem : null);
  const tSystem = pickSystem(song.translationRomanization, null);

  const canHintOriginal = !!system && baseLang(song.sourceLang) !== native && canRespell(system, native);
  const canHintTranslation = !!tSystem && baseLang(song.targetLang) !== native && canRespell(tSystem, native);
  const hintsForOriginal = prefs.showHints && canHintOriginal;
  const hintsForTranslation = prefs.showHints && canHintTranslation;

  const hints = useMemo(
    () => (hintsForOriginal ? song.romanization.systems[system].map((r) => respellLine(r, system, native)) : null),
    [hintsForOriginal, song, system, native]
  );
  const tHints = useMemo(
    () => (hintsForTranslation ? song.translationRomanization.systems[tSystem].map((r) => respellLine(r, tSystem, native)) : null),
    [hintsForTranslation, song, tSystem, native]
  );

  // Keep the active line in view unless the listener is scrolling around.
  useEffect(() => {
    if (active < 0 || Date.now() - userScrolledAt.current < 4000) return;
    const el = listRef.current?.querySelector(`[data-i="${active}"]`);
    if (!el) return;
    // Only scroll when the line drifts out of the comfortable middle band,
    // so the player stays visible at the start of a song.
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    if (r.top < vh * 0.28 || r.bottom > vh * 0.82) {
      window.scrollTo({ top: window.scrollY + r.top - vh * 0.38, behavior: 'smooth' });
    }
  }, [active]);

  useEffect(() => {
    const mark = () => { userScrolledAt.current = Date.now(); };
    window.addEventListener('wheel', mark, { passive: true });
    window.addEventListener('touchmove', mark, { passive: true });
    return () => {
      window.removeEventListener('wheel', mark);
      window.removeEventListener('touchmove', mark);
    };
  }, []);

  const roman = prefs.showRomanization && system ? song.romanization.systems[system] : null;
  const tRoman = prefs.showRomanization && tSystem ? song.translationRomanization.systems[tSystem] : null;
  const translation = prefs.showTranslation ? song.translation : null;

  return (
    <section className="lyrics">
      <div className="lyrics-toolbar">
        <div className="toolbar-left">
          <span className="pill">{languageLabel(song.sourceLang === 'zh' ? 'zh-CN' : song.sourceLang) || 'Original'}</span>
          {!song.sameLanguage && <span className="arrow">→</span>}
          {!song.sameLanguage && <span className="pill pill-lilac">{languageLabel(song.targetLang)}</span>}
          {song.synced && <span className="pill pill-ghost">Live sync</span>}
        </div>
        <div className="toolbar-right">
          {isChinese && (
            <div className="segmented" role="radiogroup" aria-label="Chinese romanization">
              {['jyutping', 'pinyin'].map((s) => (
                <button
                  key={s}
                  role="radio"
                  aria-checked={system === s}
                  className={system === s ? 'is-on' : ''}
                  onClick={() => setPrefs({ chineseSystem: s })}
                >
                  {s === 'jyutping' ? 'Jyutping · 粵' : 'Pinyin · 普'}
                </button>
              ))}
            </div>
          )}
          <Toggle label={isChinese ? 'Romanization' : SYSTEM_LABEL[system || tSystem] || 'Romanization'} on={prefs.showRomanization} disabled={!system && !tSystem} onClick={() => setPrefs({ showRomanization: !prefs.showRomanization })} />
          <Toggle label="Sounds like" on={prefs.showHints} disabled={!canHintOriginal && !canHintTranslation} onClick={() => setPrefs({ showHints: !prefs.showHints })} />
          <Toggle label="Translation" on={prefs.showTranslation} disabled={!song.translation} onClick={() => setPrefs({ showTranslation: !prefs.showTranslation })} />
        </div>
      </div>

      {song.translationFailed && (
        <p className="notice">Translation couldn't load this time. The lyrics are shown as is; replay the song or switch languages to try again.</p>
      )}

      <ol className="lines" ref={listRef}>
        {lines.map((l, i) => {
          if (!l.text) return <li key={i} data-i={i} className="line-gap" aria-hidden="true" />;
          const state = i === active ? ' is-active' : i < active ? ' is-past' : '';
          return (
            <li
              key={i}
              data-i={i}
              className={`line${state}${song.synced ? ' is-clickable' : ''}`}
              onClick={song.synced ? () => onSeek(l.time) : undefined}
            >
              <div className="line-original" lang={song.sourceLang || undefined}>{l.text}</div>
              {roman?.[i] && roman[i] !== l.text && <div className="line-roman">{roman[i]}</div>}
              {hints?.[i] && <div className="line-hint"><span className="hint-tag">sounds like</span>{hints[i]}</div>}
              {translation?.[i] && translation[i] !== l.text && (
                <div className="line-translation" lang={song.targetLang}>
                  {translation[i]}
                  {tRoman?.[i] && <span className="line-roman small">{tRoman[i]}</span>}
                  {tHints?.[i] && <span className="line-hint small"><span className="hint-tag">sounds like</span>{tHints[i]}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="credit">
        Lyrics from {song.source || 'lrclib.net'}{song.translation ? ' · Translation by Google Translate' : ''}
      </p>
    </section>
  );
}

function Toggle({ label, on, onClick, disabled }) {
  return (
    <button className={`toggle${on ? ' is-on' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={on}>
      <span className="toggle-knob" aria-hidden="true" />
      {label}
    </button>
  );
}
