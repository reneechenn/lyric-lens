import React, { useEffect } from 'react';
import LanguagePicker from './LanguagePicker';
import { HINT_NATIVES } from '../lib/respell';
import { baseLang } from '../lib/languages';

export default function Settings({ prefs, setPrefs, onClose, onLogout, loggedIn }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="drawer-scrim" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} aria-label="Settings">
        <div className="drawer-head">
          <h2 className="title">Settings</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close settings">✕</button>
        </div>

        <h3 className="drawer-label">I read best in</h3>
        <LanguagePicker value={prefs.native} onChange={(native) => setPrefs({ native })} name="Your language" />
        {!HINT_NATIVES.includes(baseLang(prefs.native)) && (
          <p className="muted small">
            "Sounds like" hints are written for English and Spanish speakers for now. Romanization still shows for every language.
          </p>
        )}

        <h3 className="drawer-label">Translate lyrics into</h3>
        <LanguagePicker value={prefs.target} onChange={(target) => setPrefs({ target })} name="Translate into" />

        {loggedIn && (
          <button className="btn btn-ghost full" onClick={onLogout}>Disconnect Spotify</button>
        )}
      </aside>
    </div>
  );
}
