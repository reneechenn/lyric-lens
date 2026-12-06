import React, { useState } from 'react';
import Logo from './Logo';
import LanguagePicker from './LanguagePicker';
import { languageLabel } from '../lib/languages';

/**
 * First-run setup: which language you read, which language lyrics should be
 * translated into, then connect Spotify. Saved to localStorage by the caller.
 */
export default function Onboarding({ prefs, loggedIn, onFinish, onConnect, onDemo }) {
  const [step, setStep] = useState(0);
  const [native, setNative] = useState(prefs.native);
  const [target, setTarget] = useState(prefs.target || prefs.native);
  const [targetTouched, setTargetTouched] = useState(false);

  const steps = loggedIn ? 2 : 3;

  const chooseNative = (code) => {
    setNative(code);
    if (!targetTouched) setTarget(code);
  };

  const finish = () => onFinish({ native, target });

  return (
    <div className="onboarding">
      <div className="landing-glow" aria-hidden="true" />
      <header className="onboarding-top">
        <Logo size={30} />
        <ol className="stepper" aria-label={`Step ${step + 1} of ${steps}`}>
          {Array.from({ length: steps }, (_, i) => (
            <li key={i} className={i <= step ? 'is-done' : ''} />
          ))}
        </ol>
      </header>

      <main className="onboarding-card">
        {step === 0 && (
          <>
            <p className="eyebrow">Step 1</p>
            <h2 className="title">Which language do you read best?</h2>
            <p className="muted">
              We use this to write pronunciation hints with sounds you already know.
            </p>
            <LanguagePicker value={native} onChange={chooseNative} name="Your language" />
            <div className="onboarding-actions">
              <span />
              <button className="btn btn-primary" onClick={() => setStep(1)}>Continue</button>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <p className="eyebrow">Step 2</p>
            <h2 className="title">Translate lyrics into…</h2>
            <p className="muted">
              Pick {languageLabel(native)} to understand songs, or a language you're learning to practice with music.
            </p>
            <LanguagePicker
              value={target}
              onChange={(c) => { setTarget(c); setTargetTouched(true); }}
              name="Translate into"
            />
            <div className="onboarding-actions">
              <button className="btn btn-ghost" onClick={() => setStep(0)}>Back</button>
              <button
                className="btn btn-primary"
                onClick={() => (loggedIn ? finish() : setStep(2))}
              >
                {loggedIn ? 'Start listening' : 'Continue'}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <div className="connect-step">
            <p className="eyebrow">Step 3</p>
            <h2 className="title">Connect Spotify</h2>
            <p className="muted">
              Lyric Lens reads what's currently playing and lets you play, pause and skip from here.
              It never posts anything or changes your library.
            </p>
            <button className="btn btn-spotify" onClick={() => { finish(); onConnect(); }}>
              <SpotifyIcon /> Connect with Spotify
            </button>
            <button className="btn btn-link" onClick={() => { finish(); onDemo(); }}>
              Not now, show me the demo
            </button>
            <div className="onboarding-actions">
              <button className="btn btn-ghost" onClick={() => setStep(1)}>Back</button>
              <span />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export function SpotifyIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="currentColor" opacity=".18" />
      <path d="M6.5 9.3c3.8-1.1 8-.8 11.2 1M7.2 12.4c3.1-.9 6.4-.6 9.1.9M7.8 15.3c2.5-.6 5-.4 7.1.7"
        fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
