// Candy and menu icons are rendered from the Blender models; small UI glyphs (coin, drop, lock) stay SVG.
import type { ReactNode } from 'react';
import type { CandyId } from '../../shared/farm/candies';
import lollipopIcon from './img/icons/lollipop.webp';
import gumdropIcon from './img/icons/gumdrop.webp';
import caneIcon from './img/icons/cane.webp';
import jellybeanIcon from './img/icons/jellybean.webp';
import cottonIcon from './img/icons/cotton.webp';
import chocoIcon from './img/icons/choco.webp';
import marshIcon from './img/icons/marsh.webp';
import licoriceIcon from './img/icons/licorice.webp';
import rockIcon from './img/icons/rock.webp';
import caramelIcon from './img/icons/caramel.webp';
import seedsIcon from './img/icons/seeds.webp';
import pantryIcon from './img/icons/pantry.webp';
import marketIcon from './img/icons/market.webp';
import stallIcon from './img/icons/stall.webp';

type P = { size?: number; className?: string };

const Svg = ({ size = 40, className, children }: P & { children: ReactNode }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
    {children}
  </svg>
);


const CANDY_ICON: Record<CandyId, string> = {
  lollipop: lollipopIcon,
  gumdrop: gumdropIcon,
  cane: caneIcon,
  jellybean: jellybeanIcon,
  cotton: cottonIcon,
  choco: chocoIcon,
  marsh: marshIcon,
  licorice: licoriceIcon,
  rock: rockIcon,
  caramel: caramelIcon,
};

/** A candy, rendered in Blender from the same model the farm grows (tools/models/icons.py). */
export const CandyArt = ({ c, size = 40, className }: P & { c: CandyId }) => (
  <img src={CANDY_ICON[c]} width={size} height={size} className={`cf-icon ${className ?? ''}`} alt="" draggable={false} />
);

const MENU_ICON = { seeds: seedsIcon, pantry: pantryIcon, market: marketIcon, stall: stallIcon } as const;
/** Menu icons rendered the same way: seed sack, pantry jar, market basket, stall. */
export const MenuIcon = ({ name, size = 30 }: { name: keyof typeof MENU_ICON; size?: number }) => (
  <img src={MENU_ICON[name]} width={size} height={size} className="cf-icon" alt="" draggable={false} />
);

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
