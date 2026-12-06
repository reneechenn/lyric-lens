import React from 'react';
import Logo from './Logo';

const PREVIEW = [
  { o: '我喺耳筒入面聽到你把聲', r: 'ngo5 hai2 ji5 tung2 jap6 min6 teng1 dou3 nei5 baa2 sing1', h: 'ngaw hai yee toong yup meen teng doh nay bah sing', t: 'I hear your voice in my earphones', active: true },
  { o: '每一句歌詞都係一道門', r: 'mui5 jat1 geoi3 go1 ci4 dou1 hai6 jat1 dou6 mun4', t: 'Every lyric is a door' },
];

export default function Landing({ onStart, onDemo }) {
  return (
    <div className="landing">
      <div className="landing-glow" aria-hidden="true" />
      <header className="landing-top">
        <Logo size={34} />
      </header>

      <main className="landing-main">
        <section className="landing-copy">
          <p className="eyebrow">For Spotify listeners and language learners</p>
          <h1 className="display">
            Understand every song <span className="grad-text">you love.</span>
          </h1>
          <p className="lede">
            Lyric Lens follows what you're playing on Spotify and shows the lyrics line by line,
            translated into your language, romanized so you can read any script, with
            sounds-like hints so you can sing along.
          </p>
          <div className="cta-row">
            <button className="btn btn-primary" onClick={onStart}>Get started</button>
            <button className="btn btn-ghost" onClick={onDemo}>Try the demo</button>
          </div>
          <ul className="feature-list">
            <li><span className="dot dot-mint" />Jyutping, Pinyin, romaji and Korean romanization</li>
            <li><span className="dot dot-lilac" />Translations into 20+ languages</li>
            <li><span className="dot dot-coral" />Lyrics that light up as the song plays</li>
          </ul>
        </section>

        <section className="landing-preview" aria-label="Example of Lyric Lens">
          <div className="preview-card">
            <div className="preview-head">
              <div className="preview-art" />
              <div>
                <div className="preview-title">街燈下</div>
                <div className="preview-sub">Cantonese → English</div>
              </div>
              <div className="eq" aria-hidden="true"><i /><i /><i /><i /></div>
            </div>
            {PREVIEW.map((l) => (
              <div key={l.o} className={`line${l.active ? ' is-active' : ''}`}>
                <div className="line-original" lang="yue">{l.o}</div>
                <div className="line-roman">{l.r}</div>
                {l.h && <div className="line-hint"><span className="hint-tag">sounds like</span>{l.h}</div>}
                <div className="line-translation">{l.t}</div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
