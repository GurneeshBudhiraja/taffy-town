// Candy and menu icons are rendered from the Blender models; small UI glyphs (coin, drop, lock) stay SVG.
import type { ReactNode } from 'react';
import type { CandyId } from '../../shared/farm/candies';
import { RecipeArt } from './recipeart';
import { store } from './store';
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
import boostIcon from './img/icons/boost.webp';
import townIcon from './img/icons/town.webp';
import rushIcon from './img/icons/rush.webp';
import bellIcon from './img/icons/bell.webp';
import labIcon from './img/icons/lab.webp';
import voteIcon from './img/icons/vote.webp';
import hallIcon from './img/icons/hall.webp';

type P = { size?: number; className?: string };

const Svg = ({ size = 40, className, children }: P & { children: ReactNode }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
    {children}
  </svg>
);


const CANDY_ICON: Record<Exclude<CandyId, 'special'>, string> = {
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
export const CandyArt = ({ c, size = 40, className }: P & { c: CandyId }) => {
  // The Candy of the Day has no picture of its own: it is drawn from today's recipe.
  if (c === 'special') {
    const r = store.farm.cotd?.recipe;
    return r ? <RecipeArt recipe={r} size={size} className={className} /> : <img src={labIcon} width={size} height={size} className={`cf-icon ${className ?? ''}`} alt="" draggable={false} />;
  }
  return <img src={CANDY_ICON[c]} width={size} height={size} className={`cf-icon ${className ?? ''}`} alt="" draggable={false} />;
};

const MENU_ICON = { seeds: seedsIcon, pantry: pantryIcon, market: marketIcon, stall: stallIcon, boost: boostIcon, town: townIcon, rush: rushIcon, bell: bellIcon, lab: labIcon, vote: voteIcon, hall: hallIcon } as const;
/** Menu icons: smooth, glossy toy models rendered in Blender (tools/models/icons.py). */
export const MenuIcon = ({ name, size = 30 }: { name: keyof typeof MENU_ICON; size?: number }) => (
  <img src={MENU_ICON[name]} width={size} height={size} className="cf-icon" alt="" draggable={false} />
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

export const Lock = ({ size = 18 }: P) => (
  <Svg size={size}>
    <rect x="14" y="28" width="36" height="28" rx="6" fill="#6b5a73" />
    <path d="M22 28 v-8 a10 10 0 0 1 20 0 v8" fill="none" stroke="#6b5a73" strokeWidth="6" />
    <circle cx="32" cy="41" r="4" fill="#fff" />
  </Svg>
);

export const Clock = ({ size = 16 }: P) => (
  <Svg size={size}>
    <circle cx="32" cy="34" r="25" fill="#fffdf6" stroke="#8a5a2a" strokeWidth="5" />
    <path d="M32 20 V34 L42 40" fill="none" stroke="#8a5a2a" strokeWidth="5" strokeLinecap="round" />
  </Svg>
);
