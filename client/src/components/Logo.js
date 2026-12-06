import React, { useId } from 'react';

/** Lyric Lens mark: a lens with a sound wave inside, in the sunset gradient. */
export function LogoMark({ size = 36 }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`g${id}`} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#FFB36B" />
          <stop offset=".5" stopColor="#FF6B5A" />
          <stop offset="1" stopColor="#B79CFF" />
        </linearGradient>
      </defs>
      <circle cx="21" cy="21" r="15" fill="none" stroke={`url(#g${id})`} strokeWidth="4.5" />
      <path d="M32 32 L42 42" stroke={`url(#g${id})`} strokeWidth="5.5" strokeLinecap="round" />
      <g fill={`url(#g${id})`}>
        <rect x="12.5" y="18" width="3" height="6" rx="1.5" />
        <rect x="17.5" y="13.5" width="3" height="15" rx="1.5" />
        <rect x="22.5" y="16" width="3" height="10" rx="1.5" />
        <rect x="27.5" y="19" width="3" height="4" rx="1.5" />
      </g>
    </svg>
  );
}

export default function Logo({ size = 32 }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">
        Lyric<span className="logo-accent">Lens</span>
      </span>
    </span>
  );
}
