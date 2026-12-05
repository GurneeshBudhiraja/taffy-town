// Hand-drawn SVG pieces for Full Bars. Everything is drawn in a 0..10 box per cell.
import type { ReactElement } from 'react';
import type { DeviceKind, PieceKind } from '../../shared/signal/plan';

export const BAR_COLORS = ['#3a4466', '#ff6b81', '#ffcf5c', '#5df2b0'];

/** A little wifi-router creature. `mood`: 0 asleep (in tray), 1 awake. */
export const Router = ({ kind, awake = true, ghost = false, gold = false }: { kind: PieceKind; awake?: boolean; ghost?: boolean; gold?: boolean }) => {
  const body = gold ? '#ffd76a' : '#fdf6e3';
  const line = '#17223b';
  const s = kind === 'big' ? 1 : kind === 'std' ? 0.86 : 0.68;
  return (
    <g transform={`translate(5 5.6) scale(${s}) translate(-5 -5.6)`} opacity={ghost ? 0.55 : 1}>
      {/* antennae */}
      <path d="M3 5.2 L2 1.6 M7 5.2 L8 1.6" stroke={line} strokeWidth="0.75" strokeLinecap="round" fill="none" />
      {kind === 'big' && <path d="M5 5.2 L5 0.9" stroke={line} strokeWidth="0.75" strokeLinecap="round" />}
      <circle cx="2" cy="1.6" r="0.75" fill={awake ? '#5df2b0' : '#8b93ad'} stroke={line} strokeWidth="0.35" />
      <circle cx="8" cy="1.6" r="0.75" fill={awake ? '#5df2b0' : '#8b93ad'} stroke={line} strokeWidth="0.35" />
      {kind === 'big' && <circle cx="5" cy="0.9" r="0.75" fill={awake ? '#5df2b0' : '#8b93ad'} stroke={line} strokeWidth="0.35" />}
      {/* body */}
      <rect x="1" y="4.4" width="8" height="4.4" rx="1.6" fill={body} stroke={line} strokeWidth="0.6" />
      {/* face */}
      {awake ? (
        <>
          <circle cx="3.6" cy="6.3" r="0.62" fill={line} />
          <circle cx="6.4" cy="6.3" r="0.62" fill={line} />
          <path d="M4.2 7.4 Q5 8.1 5.8 7.4" stroke={line} strokeWidth="0.45" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M3 6.4 h1.2 M5.8 6.4 h1.2" stroke={line} strokeWidth="0.45" strokeLinecap="round" />
          <path d="M4.5 7.6 h1" stroke={line} strokeWidth="0.4" strokeLinecap="round" />
        </>
      )}
      {/* feet */}
      <path d="M2.6 8.8 v0.7 M7.4 8.8 v0.7" stroke={line} strokeWidth="0.6" strokeLinecap="round" />
    </g>
  );
};

const glyph: Record<DeviceKind, ReactElement> = {
  laptop: (
    <>
      <rect x="2.6" y="2.6" width="4.8" height="3.3" rx="0.5" />
      <path d="M1.8 6.9 h6.4" />
    </>
  ),
  phone: (
    <>
      <rect x="3.5" y="1.9" width="3" height="6" rx="0.7" />
      <path d="M4.6 6.9 h0.8" />
    </>
  ),
  tv: (
    <>
      <rect x="1.9" y="2.6" width="6.2" height="3.8" rx="0.5" />
      <path d="M3.8 7.6 h2.4 M5 6.4 v1.2" />
    </>
  ),
  console: (
    <>
      <path d="M2.2 4.2 h5.6 a1.2 1.2 0 0 1 1.2 1.2 v1 a1 1 0 0 1 -1.9 0.4 h-4.2 a1 1 0 0 1 -1.9 -0.4 v-1 a1.2 1.2 0 0 1 1.2 -1.2 z" />
      <path d="M3.3 5 v1.2 M2.7 5.6 h1.2" />
      <circle cx="6.8" cy="5.6" r="0.3" />
    </>
  ),
  speaker: (
    <>
      <rect x="3.1" y="1.9" width="3.8" height="6.2" rx="0.8" />
      <circle cx="5" cy="5.9" r="1.1" />
      <circle cx="5" cy="3.3" r="0.4" />
    </>
  ),
  tablet: (
    <>
      <rect x="2.3" y="2.4" width="5.4" height="5.2" rx="0.7" />
      <path d="M4.4 6.7 h1.2" />
    </>
  ),
  camera: (
    <>
      <rect x="2.2" y="3.3" width="4.2" height="3.2" rx="0.6" />
      <path d="M6.4 4.4 l1.6 -0.9 v2.8 l-1.6 -0.9" />
    </>
  ),
  fridge: (
    <>
      <rect x="3" y="1.7" width="4" height="6.6" rx="0.6" />
      <path d="M3 4.3 h4 M6.1 2.6 v0.9 M6.1 5.2 v1.3" />
    </>
  ),
};

/** A gadget tile with a three-bar signal meter. */
export const Gadget = ({ kind, bars, pulse = false }: { kind: DeviceKind; bars: number; pulse?: boolean }) => {
  const ok = bars === 3;
  return (
    <g className={`gadget ${ok ? 'ok' : bars === 0 ? 'dead' : ''} ${pulse ? 'pulse' : ''}`}>
      <rect x="0.9" y="0.9" width="8.2" height="8.2" rx="2" fill={ok ? '#fdf6e3' : '#e9e2cf'} stroke="#17223b" strokeWidth="0.55" />
      <g fill="none" stroke="#17223b" strokeWidth="0.6" strokeLinecap="round" strokeLinejoin="round" transform="translate(-0.6 0.5)">
        {glyph[kind]}
      </g>
      {/* signal meter, top-right */}
      <g transform="translate(6.5 0.2)">
        <rect x="-0.5" y="-0.1" width="4.2" height="3.5" rx="0.9" fill="#17223b" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={0.2 + i * 1.1} y={2.5 - i * 0.75} width="0.75" height={0.6 + i * 0.75} rx="0.2" fill={i < bars ? BAR_COLORS[bars] : '#4a557a'} />
        ))}
      </g>
    </g>
  );
};

/** Small line icons so the UI never falls back to emoji. */
export const Icon = ({ name }: { name: 'sound' | 'mute' | 'help' | 'close' | 'dice' }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'sound' && (
      <>
        <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" fill="currentColor" stroke="none" />
        <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
      </>
    )}
    {name === 'mute' && (
      <>
        <path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z" fill="currentColor" stroke="none" />
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      </>
    )}
    {name === 'help' && (
      <>
        <path d="M9 9.2a3 3 0 1 1 4.6 2.5c-.9.6-1.6 1.2-1.6 2.3" />
        <circle cx="12" cy="17.8" r="0.6" fill="currentColor" />
      </>
    )}
    {name === 'close' && <path d="M6 6l12 12M18 6L6 18" />}
    {name === 'dice' && (
      <>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
        <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
      </>
    )}
  </svg>
);
