// Drawn candies and small icons. Plain SVG so they stay sharp and light; phase 3 restyles them.
import type { ReactNode } from 'react';
import type { CandyId } from '../../shared/farm/candies';

type P = { size?: number; className?: string };

const Svg = ({ size = 40, className, children }: P & { children: ReactNode }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
    {children}
  </svg>
);

const shine = <ellipse cx="24" cy="20" rx="6" ry="3.5" fill="#fff" opacity="0.55" transform="rotate(-30 24 20)" />;

export const CandyArt = ({ c, size, className }: P & { c: CandyId }) => {
  switch (c) {
    case 'lollipop':
      return (
        <Svg size={size} className={className}>
          <rect x="30" y="34" width="4" height="26" rx="2" fill="#f3e6d8" stroke="#c9b29a" strokeWidth="1" />
          <circle cx="32" cy="24" r="18" fill="#ff5c8a" stroke="#c23562" strokeWidth="2" />
          <path d="M32 24 m0 -3 a3 3 0 1 1 -3 3 a6 6 0 1 0 6 -6 a9 9 0 1 1 -9 9 a12 12 0 1 0 12 -12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.9" />
          {shine}
        </Svg>
      );
    case 'gumdrop':
      return (
        <Svg size={size} className={className}>
          <path d="M12 52 C12 28 20 12 32 12 C44 12 52 28 52 52 Z" fill="#43c06d" stroke="#25803f" strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="32" cy="52" rx="20" ry="4" fill="#2f9a52" />
          {[
            [24, 26],
            [36, 22],
            [42, 36],
            [28, 40],
            [20, 46],
            [38, 46],
          ].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="3" height="3" rx="0.8" fill="#eafff0" opacity="0.9" transform={`rotate(${i * 25} ${x} ${y})`} />
          ))}
          <ellipse cx="25" cy="22" rx="4" ry="2.5" fill="#fff" opacity="0.5" transform="rotate(-35 25 22)" />
        </Svg>
      );
    case 'cane':
      return (
        <Svg size={size} className={className}>
          <path d="M26 58 L26 22 A10 10 0 0 1 46 22 L46 28" fill="none" stroke="#8f1d2c" strokeWidth="13" strokeLinecap="round" />
          <path d="M26 58 L26 22 A10 10 0 0 1 46 22 L46 28" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
          <path d="M26 58 L26 22 A10 10 0 0 1 46 22 L46 28" fill="none" stroke="#e8384f" strokeWidth="10" strokeDasharray="5 6" />
        </Svg>
      );
    case 'jellybean':
      return (
        <Svg size={size} className={className}>
          <path d="M14 38 C10 24 22 12 34 16 C40 18 42 24 48 24 C56 26 56 42 44 48 C30 56 18 50 14 38 Z" fill="#8a5cf6" stroke="#5a32b8" strokeWidth="2" />
          <ellipse cx="26" cy="24" rx="7" ry="3.5" fill="#fff" opacity="0.5" transform="rotate(-25 26 24)" />
        </Svg>
      );
    case 'cotton':
      return (
        <Svg size={size} className={className}>
          <path d="M26 40 L32 62 L38 40 Z" fill="#f6d36b" stroke="#c99b2a" strokeWidth="1.5" strokeLinejoin="round" />
          <g stroke="#5aa6db" strokeWidth="1.5">
            <circle cx="22" cy="28" r="11" fill="#9ed6ff" />
            <circle cx="42" cy="28" r="11" fill="#ffc2dc" />
            <circle cx="32" cy="18" r="12" fill="#b9e3ff" />
            <circle cx="32" cy="34" r="10" fill="#ffd6e8" />
          </g>
          <circle cx="28" cy="14" r="3" fill="#fff" opacity="0.7" />
        </Svg>
      );
    case 'choco':
      return (
        <Svg size={size} className={className}>
          <rect x="14" y="10" width="36" height="46" rx="4" fill="#8b5a3c" stroke="#5b3622" strokeWidth="2" />
          {[0, 1, 2].map((r) =>
            [0, 1].map((k) => <rect key={`${r}${k}`} x={18 + k * 15} y={14 + r * 13} width="13" height="11" rx="2" fill="#a36b48" stroke="#6e4229" strokeWidth="1" />),
          )}
          <path d="M14 40 L50 34 L50 56 L14 56 Z" fill="#d94f5c" stroke="#9e2f3a" strokeWidth="1.5" />
          <path d="M14 40 L50 34" stroke="#f2c14e" strokeWidth="3" />
        </Svg>
      );
    case 'marsh':
      return (
        <Svg size={size} className={className}>
          <rect x="16" y="20" width="32" height="30" rx="10" fill="#fbe9f1" stroke="#d6a4bd" strokeWidth="2" />
          <ellipse cx="32" cy="22" rx="16" ry="7" fill="#fff6fa" stroke="#d6a4bd" strokeWidth="2" />
          <ellipse cx="26" cy="32" rx="4" ry="8" fill="#fff" opacity="0.6" />
        </Svg>
      );
    case 'licorice':
      return (
        <Svg size={size} className={className}>
          <path d="M18 56 C18 40 46 36 46 22 C46 14 38 10 32 12" fill="none" stroke="#2a1f2e" strokeWidth="11" strokeLinecap="round" />
          <path d="M18 56 C18 40 46 36 46 22 C46 14 38 10 32 12" fill="none" stroke="#5c4466" strokeWidth="11" strokeLinecap="round" strokeDasharray="3 5" />
          <path d="M22 50 C24 42 40 38 42 26" fill="none" stroke="#fff" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
        </Svg>
      );
    case 'rock':
      return (
        <Svg size={size} className={className}>
          <rect x="30" y="30" width="4" height="30" rx="2" fill="#e8d6bc" />
          <g stroke="#2f8f8c" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M32 6 L40 18 L36 40 L28 40 L24 18 Z" fill="#7fe3df" />
            <path d="M20 16 L28 24 L26 42 L18 40 L14 26 Z" fill="#5fd4d0" />
            <path d="M44 16 L50 26 L46 40 L38 42 L36 24 Z" fill="#a6f0ed" />
          </g>
          <path d="M30 12 L32 30" stroke="#fff" strokeWidth="2" opacity="0.7" />
        </Svg>
      );
    case 'caramel':
      return (
        <Svg size={size} className={className}>
          <rect x="30" y="2" width="4" height="22" rx="2" fill="#c99d6b" />
          <circle cx="32" cy="38" r="20" fill="#e24b3b" stroke="#a52a1f" strokeWidth="2" />
          <path d="M13 33 C14 22 22 18 32 18 C42 18 50 22 51 33 C48 36 46 31 43 37 C40 43 38 34 35 38 C32 44 30 35 27 39 C24 44 22 35 19 38 C16 41 14 36 13 33 Z" fill="#d98a2b" stroke="#a5611a" strokeWidth="1.5" />
          <ellipse cx="25" cy="26" rx="5" ry="2.5" fill="#fff" opacity="0.5" transform="rotate(-25 25 26)" />
        </Svg>
      );
  }
};

export const Sprout = ({ size = 40 }: P) => (
  <Svg size={size}>
    <path d="M32 54 L32 32" stroke="#4f9d4a" strokeWidth="4" strokeLinecap="round" />
    <path d="M32 36 C22 36 18 28 18 22 C26 22 32 26 32 36 Z" fill="#6cc26a" stroke="#3f8a3c" strokeWidth="1.5" />
    <path d="M32 32 C42 32 46 24 46 18 C38 18 32 22 32 32 Z" fill="#7ed47b" stroke="#3f8a3c" strokeWidth="1.5" />
  </Svg>
);

export const SeedMound = ({ size = 40 }: P) => (
  <Svg size={size}>
    <ellipse cx="32" cy="44" rx="16" ry="7" fill="#7a4a35" />
    <ellipse cx="27" cy="41" rx="3" ry="2" fill="#f6e3b4" />
    <ellipse cx="36" cy="42" rx="3" ry="2" fill="#f6e3b4" />
    <ellipse cx="32" cy="38" rx="3" ry="2" fill="#f6e3b4" />
  </Svg>
);

export const Drop = ({ size = 20 }: P) => (
  <Svg size={size}>
    <path d="M32 6 C22 22 14 32 14 42 A18 18 0 0 0 50 42 C50 32 42 22 32 6 Z" fill="#5ab4ff" stroke="#2a7fd0" strokeWidth="3" />
    <ellipse cx="25" cy="40" rx="4" ry="7" fill="#fff" opacity="0.6" />
  </Svg>
);

export const Coin = ({ size = 20 }: P) => (
  <Svg size={size}>
    <circle cx="32" cy="34" r="26" fill="#e3a400" />
    <circle cx="32" cy="30" r="26" fill="#ffd23f" stroke="#c48a00" strokeWidth="3" />
    <circle cx="32" cy="30" r="17" fill="#ffe27a" />
    <path d="M32 17 l4 8.5 9 1.2 -6.6 6.2 1.7 9 -8.1 -4.4 -8.1 4.4 1.7 -9 -6.6 -6.2 9 -1.2 z" fill="#f2b100" />
  </Svg>
);

export const TruckArt = ({ size = 56, tint = '#ff8fb1' }: P & { tint?: string }) => (
  <svg viewBox="0 0 96 64" width={size} height={(size * 64) / 96} aria-hidden="true">
    <rect x="4" y="14" width="56" height="34" rx="6" fill={tint} stroke="#7a2c47" strokeWidth="2.5" />
    <path d="M4 22 h56" stroke="#fff" strokeWidth="4" opacity="0.6" />
    <path d="M60 24 h18 l12 12 v12 h-30 z" fill="#fff4d6" stroke="#7a2c47" strokeWidth="2.5" strokeLinejoin="round" />
    <rect x="66" y="28" width="12" height="9" rx="2" fill="#9fd8ff" stroke="#7a2c47" strokeWidth="2" />
    <circle cx="20" cy="50" r="7" fill="#3b2a30" stroke="#fff" strokeWidth="2" />
    <circle cx="74" cy="50" r="7" fill="#3b2a30" stroke="#fff" strokeWidth="2" />
    <circle cx="32" cy="10" r="6" fill="#fff" stroke="#7a2c47" strokeWidth="2" />
    <circle cx="32" cy="10" r="3" fill="#ff5c8a" />
  </svg>
);

export const Lock = ({ size = 18 }: P) => (
  <Svg size={size}>
    <rect x="14" y="28" width="36" height="28" rx="6" fill="#6b5a73" />
    <path d="M22 28 v-8 a10 10 0 0 1 20 0 v8" fill="none" stroke="#6b5a73" strokeWidth="6" />
    <circle cx="32" cy="41" r="4" fill="#fff" />
  </Svg>
);

export const Sack = ({ size = 22 }: P) => (
  <Svg size={size}>
    <path d="M20 22 C10 32 10 56 32 56 C54 56 54 32 44 22 Z" fill="#d9b07a" stroke="#8c6236" strokeWidth="2.5" />
    <path d="M22 22 L42 22 L38 14 L26 14 Z" fill="#c69a63" stroke="#8c6236" strokeWidth="2.5" strokeLinejoin="round" />
    <circle cx="32" cy="40" r="6" fill="#6cc26a" />
  </Svg>
);

export const Bottle = ({ size = 22 }: P) => (
  <Svg size={size}>
    <rect x="26" y="6" width="12" height="10" rx="2" fill="#a36b48" />
    <path d="M24 16 h16 l6 12 v24 a6 6 0 0 1 -6 6 h-16 a6 6 0 0 1 -6 -6 v-24 z" fill="#b48cff" stroke="#6b3fd1" strokeWidth="2.5" />
    <path d="M20 34 h24" stroke="#fff" strokeWidth="3" opacity="0.6" />
  </Svg>
);

export const Jar = ({ size = 22 }: P) => (
  <Svg size={size}>
    <rect x="16" y="8" width="32" height="8" rx="3" fill="#ff8fb1" stroke="#b8466e" strokeWidth="2" />
    <rect x="12" y="16" width="40" height="40" rx="10" fill="#e9f7ff" stroke="#7ab3d6" strokeWidth="2.5" />
    <circle cx="26" cy="38" r="6" fill="#ff5c8a" />
    <circle cx="38" cy="42" r="5" fill="#43c06d" />
    <circle cx="33" cy="30" r="5" fill="#8a5cf6" />
  </Svg>
);

export const Stall = ({ size = 22 }: P) => (
  <Svg size={size}>
    <rect x="12" y="30" width="40" height="24" rx="3" fill="#ffe9c2" stroke="#b8466e" strokeWidth="2.5" />
    <path d="M8 30 L14 12 H50 L56 30 Z" fill="#ff8fb1" stroke="#b8466e" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M20 12 L18 30 M32 12 V30 M44 12 L46 30" stroke="#fff" strokeWidth="4" />
    <rect x="22" y="38" width="20" height="10" rx="2" fill="#ff5c8a" />
  </Svg>
);
