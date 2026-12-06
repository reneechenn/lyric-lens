import React from 'react';

export function Idle({ onDemo }) {
  return (
    <div className="state">
      <div className="state-orb" aria-hidden="true"><div className="eq big"><i /><i /><i /><i /></div></div>
      <h2 className="title">Press play on Spotify</h2>
      <p className="muted">Start a song on any device and its lyrics will appear here in a few seconds.</p>
      <button className="btn btn-ghost" onClick={onDemo}>Try the demo meanwhile</button>
    </div>
  );
}

export function LoadingLyrics() {
  return (
    <div className="skeleton" aria-label="Loading lyrics">
      {[78, 62, 85, 54, 70].map((w, i) => (
        <div key={i} className="skeleton-line">
          <div style={{ width: `${w}%` }} />
          <div style={{ width: `${w - 18}%` }} />
        </div>
      ))}
    </div>
  );
}

export function NotFound({ track }) {
  return (
    <div className="state">
      <h2 className="title">No lyrics for this one yet</h2>
      <p className="muted">
        Lyric Lens finds lyrics by looking up “{track.title}” by {track.artist} in free lyric
        databases (lrclib.net and lyrics.ovh). Spotify doesn't let apps access the audio itself,
        so songs nobody has published lyrics for can't be transcribed here.
      </p>
      <p className="muted small">
        Instrumentals, very new releases and some remixes are the usual gaps. You can add lyrics for
        everyone at <a href="https://lrclib.net" target="_blank" rel="noreferrer">lrclib.net</a>.
      </p>
    </div>
  );
}

export function LoadError({ onRetry }) {
  return (
    <div className="state">
      <h2 className="title">Couldn't reach the lyrics service</h2>
      <p className="muted">It may be waking up (the free server sleeps when idle). Give it a few seconds.</p>
      <button className="btn btn-primary" onClick={onRetry}>Try again</button>
    </div>
  );
}
