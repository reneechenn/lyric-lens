import React, { useEffect, useRef } from 'react';

const fmt = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Progress bar updated with requestAnimationFrame, so React never re-renders for it. */
function Progress({ getPositionMs, durationMs, onSeek }) {
  const fill = useRef(null);
  const now = useRef(null);
  useEffect(() => {
    let raf;
    const tick = () => {
      const pos = Math.min(getPositionMs(), durationMs);
      if (fill.current) fill.current.style.transform = `scaleX(${durationMs ? pos / durationMs : 0})`;
      if (now.current) now.current.textContent = fmt(pos);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getPositionMs, durationMs]);

  const seek = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    onSeek(((e.clientX - r.left) / r.width) * durationMs);
  };

  return (
    <div className="progress">
      <span ref={now} className="time">0:00</span>
      <div className="progress-track" onClick={seek} role="presentation">
        <div ref={fill} className="progress-fill" />
      </div>
      <span className="time">{fmt(durationMs)}</span>
    </div>
  );
}

export default function Player({ track, isPlaying, getPositionMs, control, languagePair }) {
  return (
    <section className="player">
      {track.albumArt && (
        <div className="player-backdrop" style={{ backgroundImage: `url(${track.albumArt})` }} aria-hidden="true" />
      )}
      <div className="player-inner">
        {track.albumArt ? (
          <img src={track.albumArt} alt="" className="album-art" />
        ) : (
          <div className="album-art album-art-placeholder" aria-hidden="true">
            <div className="eq big"><i /><i /><i /><i /></div>
          </div>
        )}
        <div className="track-meta">
          <span className="now-label">
            {isPlaying && <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span>}
            {track.demo ? 'Demo' : isPlaying ? 'Now playing' : 'Paused'}
          </span>
          {track.spotifyUrl ? (
            <a href={track.spotifyUrl} target="_blank" rel="noreferrer" className="track-title">{track.title}</a>
          ) : (
            <span className="track-title">{track.title}</span>
          )}
          <span className="track-artist">{track.artist}</span>
          {languagePair && <span className="lang-pair">{languagePair}</span>}
        </div>
        <div className="controls">
          <button className="ctrl" onClick={() => control('prev')} aria-label="Previous">
            <svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
          </button>
          <button className="ctrl ctrl-main" onClick={() => control(isPlaying ? 'pause' : 'play')} aria-label={isPlaying ? 'Pause' : 'Play'}>
            {isPlaying ? (
              <svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            )}
          </button>
          <button className="ctrl" onClick={() => control('next')} aria-label="Next">
            <svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>
          </button>
        </div>
      </div>
      <Progress getPositionMs={getPositionMs} durationMs={track.durationMs} onSeek={(ms) => control('seek', ms)} />
    </section>
  );
}
