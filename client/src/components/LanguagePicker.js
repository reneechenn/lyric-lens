import React from 'react';
import LANGUAGES from '../lib/languages';

/** Grid of language chips showing each language in its own script. */
export default function LanguagePicker({ value, onChange, name }) {
  return (
    <div className="lang-grid" role="radiogroup" aria-label={name}>
      {LANGUAGES.map((l) => (
        <button
          type="button"
          key={l.code}
          role="radio"
          aria-checked={value === l.code}
          className={`lang-chip${value === l.code ? ' is-selected' : ''}`}
          onClick={() => onChange(l.code)}
        >
          <span className="lang-native" lang={l.code}>{l.native}</span>
          {l.native !== l.label && <span className="lang-label">{l.label}</span>}
        </button>
      ))}
    </div>
  );
}
