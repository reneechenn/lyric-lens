import React, { useCallback, useEffect, useState } from 'react';
import {
  isLoggedIn, saveTokens, clearTokens, getLoginUrl, getSong,
} from './api';
import useNowPlaying from './hooks/useNowPlaying';
import useDemoPlayback from './hooks/useDemoPlayback';
import { loadPrefs, savePrefs } from './lib/prefs';
import { languageLabel } from './lib/languages';
import { demoSong, DEMO_LANGUAGES } from './lib/demo';
import Logo from './components/Logo';
import Landing from './components/Landing';
import Onboarding from './components/Onboarding';
import Player from './components/Player';
import Lyrics from './components/Lyrics';
import Settings from './components/Settings';
import { Idle, LoadingLyrics, NotFound, LoadError } from './components/States';
import './App.css';

/** Read tokens Spotify's callback put in the URL hash, then clean the URL. */
function consumeAuthRedirect() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const access = params.get('access_token');
  if (!access) return false;
  saveTokens({
    access_token: access,
    refresh_token: params.get('refresh_token'),
    expires_in: params.get('expires_in'),
  });
  window.history.replaceState(null, '', window.location.pathname);
  return true;
}

export default function App() {
  const [loggedIn, setLoggedIn] = useState(() => consumeAuthRedirect() || isLoggedIn());
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [view, setView] = useState(() => (new URLSearchParams(window.location.search).has('demo') ? 'demo' : null));
  const [showSettings, setShowSettings] = useState(false);
  const [song, setSong] = useState(null);
  const [songState, setSongState] = useState('idle'); // idle | loading | ready | notfound | error
  const [retryKey, setRetryKey] = useState(0);
  const [demoLang, setDemoLang] = useState(() => (DEMO_LANGUAGES.some((l) => l.code === prefs.target) ? prefs.target : 'es'));

  const setPrefs = useCallback((patch) => {
    setPrefsState((p) => {
      const next = { ...p, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setLoggedIn(false);
    setSong(null);
    setShowSettings(false);
  }, []);

  const demo = view === 'demo';
  const live = useNowPlaying({ enabled: loggedIn && prefs.onboarded && !demo, onAuthError: logout });
  const demoPlayer = useDemoPlayback({ enabled: demo });
  const player = demo ? demoPlayer : live;
  const { track } = player;

  // Load lyrics + translation once per track/language. Cached in api.js.
  useEffect(() => {
    if (!track) {
      setSong(null);
      setSongState('idle');
      return undefined;
    }
    let cancelled = false;
    setSongState('loading');
    const load = track.demo ? Promise.resolve(demoSong(demoLang)) : getSong(track, prefs.target);
    load
      .then((data) => {
        if (cancelled) return;
        setSong(data);
        setSongState(data.found ? 'ready' : 'notfound');
      })
      .catch(() => !cancelled && setSongState('error'));
    return () => { cancelled = true; };
  }, [track, prefs.target, demoLang, retryKey]);

  const finishOnboarding = ({ native, target }) => {
    setPrefs({ native, target, onboarded: true });
    if (loggedIn) setView(null);
  };

  // ── Not set up yet ──────────────────────────────────────────────────
  if (!demo && !prefs.onboarded) {
    if (view !== 'onboarding' && !loggedIn) {
      return <Landing onStart={() => setView('onboarding')} onDemo={() => setView('demo')} />;
    }
    return (
      <Onboarding
        prefs={prefs}
        loggedIn={loggedIn}
        onFinish={finishOnboarding}
        onConnect={() => { window.location.href = getLoginUrl(); }}
        onDemo={() => setView('demo')}
      />
    );
  }

  if (!demo && !loggedIn) {
    return <Landing onStart={() => { window.location.href = getLoginUrl(); }} onDemo={() => setView('demo')} />;
  }

  const pair = song && !song.sameLanguage && song.sourceLang
    ? `${languageLabel(song.sourceLang === 'zh' ? 'zh-CN' : song.sourceLang)} → ${languageLabel(song.targetLang)}`
    : null;

  return (
    <div className="app">
      <div className="app-glow" aria-hidden="true" />
      <header className="topbar">
        <Logo size={30} />
        <div className="topbar-right">
          {demo && (
            <button className="btn btn-small btn-primary" onClick={() => {
              setView(null);
              window.history.replaceState(null, '', window.location.pathname);
              if (!loggedIn && prefs.onboarded) window.location.href = getLoginUrl();
            }}
            >
              {loggedIn ? 'Back to Spotify' : 'Connect Spotify'}
            </button>
          )}
          <button className="lang-button" onClick={() => setShowSettings(true)}>
            <span className="globe" aria-hidden="true">文A</span>
            {languageLabel(prefs.target)}
          </button>
          <button className="icon-btn" onClick={() => setShowSettings(true)} aria-label="Settings">
            <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8.4 4.6-.1-2.2 2-1.6-2-3.4-2.4.9a8 8 0 0 0-1.9-1.1L15.6 3h-4l-.4 2.6a8 8 0 0 0-1.9 1.1l-2.4-.9-2 3.4 2 1.6a8 8 0 0 0 0 2.2l-2 1.6 2 3.4 2.4-.9c.6.5 1.2.8 1.9 1.1l.4 2.6h4l.4-2.6c.7-.3 1.3-.6 1.9-1.1l2.4.9 2-3.4-2-1.5Z" /></svg>
          </button>
        </div>
      </header>

      <main className="stage">
        {!track && <Idle onDemo={() => setView('demo')} />}
        {track && (
          <>
            <Player
              track={track}
              isPlaying={player.isPlaying}
              getPositionMs={player.getPositionMs}
              control={player.control}
              languagePair={pair}
            />
            {track.demo && (
              <div className="demo-bar">
                <span className="muted small">{player.isPlaying ? 'Playing the demo melody.' : 'Press play to hear the melody.'} Translate into:</span>
                <div className="segmented" role="radiogroup" aria-label="Demo language">
                  {DEMO_LANGUAGES.map((l) => (
                    <button key={l.code} role="radio" aria-checked={demoLang === l.code} className={demoLang === l.code ? 'is-on' : ''} onClick={() => setDemoLang(l.code)}>
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {songState === 'loading' && <LoadingLyrics />}
            {songState === 'notfound' && <NotFound track={track} />}
            {songState === 'error' && <LoadError onRetry={() => setRetryKey((k) => k + 1)} />}
            {songState === 'ready' && song && (
              <Lyrics
                song={song}
                prefs={prefs}
                setPrefs={setPrefs}
                getPositionMs={player.getPositionMs}
                onSeek={(ms) => player.control('seek', ms)}
              />
            )}
          </>
        )}
      </main>

      {showSettings && (
        <Settings
          prefs={prefs}
          setPrefs={setPrefs}
          loggedIn={loggedIn}
          onLogout={logout}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
