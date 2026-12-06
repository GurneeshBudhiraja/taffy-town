// Hand-drawn SVG icons for wishes: one small tile per wish, readable at about 22 px.
import { TINTS } from '../../shared/cafe/cast';
import type { Guest, Look, Scene, Species, Tag, Wish } from '../../shared/cafe/types';

const INK = '#3b2a20';
const svg = (body: string, vb = 24): string => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${body}</svg>`;

const SHAPE: Record<Species, string> = {
  mochi: '<circle cx="12" cy="12.6" r="8.6"/>',
  onigiri: '<path d="M12 3.2c1.2 0 2 .7 2.7 1.9l6.2 10.8c1.3 2.4-.2 4.6-2.7 4.6H5.8c-2.5 0-4-2.2-2.7-4.6L9.300 5.100C10 3.900 10.800 3.200 12 3.200Z"/>',
  tofu: '<rect x="3.8" y="4.6" width="16.4" height="16" rx="4.2"/>',
};
const FACE = `<circle cx="9.2" cy="13.4" r="1.15" fill="${INK}"/><circle cx="14.800" cy="13.400" r="1.150" fill="${INK}"/><path d="M10.400 16.100q1.600 1.500 3.200 0" fill="none" stroke="${INK}" stroke-width="1.100" stroke-linecap="round"/>`;
const NORI = `<path d="M8.400 20.500v-3.200h7.200v3.200Z" fill="${INK}" opacity=".82"/>`;

/** A guest's face token: shape + colour identify them everywhere in the UI. */
export const tokenSvg = (look: Look): string =>
  svg(
    `<g fill="${TINTS[look.tint]?.hex ?? '#fff'}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round">${SHAPE[look.species]}</g>${look.species === 'onigiri' ? NORI : ''}${FACE}`
  );

/** "Any mochi / onigiri / tofu": an empty outline of the shape. */
const kindSvg = (s: Species): string =>
  svg(`<g fill="#fffaf0" stroke="${INK}" stroke-width="1.6" stroke-dasharray="2.6 1.8" stroke-linejoin="round">${SHAPE[s]}</g>`);

const stroke = `fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`;

const TAG_ICON: Record<string, string> = {
  window: svg(`<rect x="4" y="3.5" width="16" height="17" rx="2" fill="#bfe6f5" stroke="${INK}" stroke-width="1.7"/><path d="M12 3.500v17M4 12h16" ${stroke}/>`),
  door: svg(`<path d="M6.500 21V4.500c0-.8.600-1.500 1.500-1.500h8c.900 0 1.500.700 1.500 1.500V21" fill="#c98f5a" stroke="${INK}" stroke-width="1.700"/><path d="M4 21h16" ${stroke}/><circle cx="14.600" cy="12.500" r="1.200" fill="${INK}"/>`),
  bar: svg(`<path d="M6 8h10v6.500a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4Z" fill="#fffaf0" stroke="${INK}" stroke-width="1.700" stroke-linejoin="round"/><path d="M16 10h1.500a2 2 0 0 1 0 4H16M8.500 3.500v2M12 3v2.500" ${stroke}/><path d="M4.500 21h13" ${stroke}/>`),
  aisle: svg(`<path d="M5 4v16M19 4v16" ${stroke}/><path d="M12 6v3M12 11v3M12 16v3" stroke="#e2a322" stroke-width="2.400" stroke-linecap="round"/>`),
  shade: svg(`<circle cx="12" cy="9" r="6.500" fill="#6fbb62" stroke="${INK}" stroke-width="1.700"/><path d="M12 15.500V21M8.500 21h7" ${stroke}/>`),
  pond: svg(`<ellipse cx="12" cy="13" rx="9" ry="6" fill="#6fc3df" stroke="${INK}" stroke-width="1.700"/><path d="M7 12.500q1.500-1.500 3 0t3 0 3 0" ${stroke} stroke="#fff"/>`),
  radio: svg(`<path d="M9 17.500V6l9-2v11.500" ${stroke}/><circle cx="6.800" cy="17.500" r="2.400" fill="${INK}"/><circle cx="15.800" cy="15.500" r="2.400" fill="${INK}"/>`),
  'front:tram': svg(`<rect x="2.500" y="7" width="19" height="10" rx="3" fill="#fffaf0" stroke="${INK}" stroke-width="1.600"/><rect x="14" y="7" width="7.500" height="10" rx="3" fill="#e2a322" stroke="${INK}" stroke-width="1.600"/><circle cx="7" cy="18.500" r="1.600" fill="${INK}"/><circle cx="17" cy="18.500" r="1.600" fill="${INK}"/>`),
  'back:tram': svg(`<rect x="2.500" y="7" width="19" height="10" rx="3" fill="#fffaf0" stroke="${INK}" stroke-width="1.600"/><rect x="2.500" y="7" width="7.500" height="10" rx="3" fill="#e2a322" stroke="${INK}" stroke-width="1.600"/><circle cx="7" cy="18.500" r="1.600" fill="${INK}"/><circle cx="17" cy="18.500" r="1.600" fill="${INK}"/>`),
  'front:cinema': svg(`<rect x="4" y="3.500" width="16" height="3.600" rx="1.500" fill="#fffaf0" stroke="${INK}" stroke-width="1.400"/><rect x="4" y="10" width="16" height="3.600" rx="1.500" fill="#fffaf0" stroke="${INK}" stroke-width="1.400"/><rect x="4" y="16.500" width="16" height="4" rx="1.500" fill="#e2a322" stroke="${INK}" stroke-width="1.600"/>`),
  'back:cinema': svg(`<rect x="4" y="3.500" width="16" height="4" rx="1.500" fill="#e2a322" stroke="${INK}" stroke-width="1.600"/><rect x="4" y="10.400" width="16" height="3.600" rx="1.500" fill="#fffaf0" stroke="${INK}" stroke-width="1.400"/><rect x="4" y="16.900" width="16" height="3.600" rx="1.500" fill="#fffaf0" stroke="${INK}" stroke-width="1.400"/>`),
};

export const tagIcon = (scene: Scene, tag: Tag): string => TAG_ICON[`${tag}:${scene.template}`] ?? TAG_ICON[tag] ?? svg('');

const ALONE = svg(`<circle cx="12" cy="12" r="9" fill="none" stroke="${INK}" stroke-width="1.500" stroke-dasharray="2.600 2.600"/><circle cx="12" cy="12" r="3.600" fill="#f4a9bb" stroke="${INK}" stroke-width="1.600"/>`);
const COMPANY = svg(`<circle cx="8.300" cy="12" r="5" fill="#f4a9bb" stroke="${INK}" stroke-width="1.600"/><circle cx="15.700" cy="12" r="5" fill="#9eccfa" stroke="${INK}" stroke-width="1.600"/>`);

const BADGE: Record<string, string> = {
  heart: svg(`<path d="M12 20.500S3.500 15.300 3.500 9.300A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 8.500 2.300c0 6-8.500 11.200-8.500 11.200Z" fill="#e8553f" stroke="#fff" stroke-width="2"/>`),
  no: svg(`<circle cx="12" cy="12" r="9.500" fill="#e8553f" stroke="#fff" stroke-width="2"/><path d="M8 8l8 8M16 8l-8 8" stroke="#fff" stroke-width="2.800" stroke-linecap="round"/>`),
  table: svg(`<circle cx="12" cy="12" r="9.500" fill="#b9804f" stroke="#fff" stroke-width="2"/><path d="M6.500 10.500h11M9 10.500v6M15 10.500v6" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/>`),
  notable: svg(`<circle cx="12" cy="12" r="9.500" fill="#b9804f" stroke="#fff" stroke-width="2"/><path d="M6.500 10.500h11M9 10.500v6M15 10.500v6" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M5 19L19 5" stroke="#e8553f" stroke-width="3" stroke-linecap="round"/>`),
  across: svg(`<circle cx="12" cy="12" r="9.500" fill="#4f63a8" stroke="#fff" stroke-width="2"/><path d="M6.500 12h11M9.500 8.500L6 12l3.500 3.500M14.500 8.500L18 12l-3.500 3.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`),
};
const SLASH = `<svg class="cc-slash" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20L20 4" stroke="#e8553f" stroke-width="3.400" stroke-linecap="round"/></svg>`;

/** Inner HTML of one wish tile. */
export const wishTile = (p: { scene: Scene; guests: Guest[] }, w: Wish): string => {
  const who = (g: number) => tokenSvg(p.guests[g] ?? { species: 'mochi', tint: 0, acc: 0 });
  const badge = (k: string) => `<i class="cc-badge">${BADGE[k]}</i>`;
  switch (w.t) {
    case 'tag':
      return tagIcon(p.scene, w.tag);
    case 'notag':
      return tagIcon(p.scene, w.tag) + SLASH;
    case 'next':
      return who(w.g) + badge('heart');
    case 'apart':
      return who(w.g) + badge('no');
    case 'group':
      return who(w.g) + badge('table');
    case 'nogroup':
      return who(w.g) + badge('notable');
    case 'across':
      return who(w.g) + badge('across');
    case 'alone':
      return ALONE;
    case 'company':
      return COMPANY;
    case 'nextkind':
      return kindSvg(w.s) + badge('heart');
    case 'apartkind':
      return kindSvg(w.s) + badge('no');
  }
};

export const UI = {
  // Line icons for menus and buttons (they take the colour of the text around them).
  trophy: svg(`<path d="M7.500 4.500h9v4a4.500 4.500 0 0 1-9 0Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.500 6.500H4.800a2.700 2.700 0 0 0 2.900 3.600M16.500 6.500h2.700a2.700 2.700 0 0 1-2.900 3.600M12 13v3.500M8.500 19.500h7M9.500 19.500l.6-3h3.800l.6 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  clock: svg(`<circle cx="12" cy="13" r="7.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 9.200V13l2.600 1.800M10 3h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  share: svg(`<path d="M5 6.500A2.500 2.500 0 0 1 7.500 4h9A2.500 2.500 0 0 1 19 6.500v6a2.500 2.500 0 0 1-2.500 2.500H11l-4 3.500V15h0.500A2.500 2.500 0 0 1 5 12.500Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 9.500h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  plate: svg(`<ellipse cx="12" cy="15" rx="8.500" ry="3.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 14.500a6 6 0 0 1 12 0M12 7.300V6M10.500 6h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  replay: svg(`<path d="M5.500 12a6.500 6.500 0 1 0 2-4.700" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.500 3.800v3.500H4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  arrow: svg(`<path d="M5 12h13M13 6.500l5.500 5.500-5.500 5.500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  close: svg(`<path d="M6.500 6.500l11 11M17.500 6.500l-11 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  moves: svg(`<path d="M8 4.500v9.300M8 4.500 5 7.500M8 4.500l3 3M16 19.500v-9.300M16 19.500l-3-3M16 19.500l3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  sun: svg(`<circle cx="12" cy="12" r="4.200" fill="currentColor"/><path d="M12 2.800v2.400M12 18.800v2.400M2.800 12h2.400M18.800 12h2.400M5.500 5.500l1.700 1.700M16.800 16.800l1.700 1.700M5.500 18.500l1.700-1.700M16.800 7.200l1.700-1.700" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  starFlat: svg(`<path d="M12 2.800l2.800 5.900 6.400.800-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.800Z" fill="currentColor" stroke="currentColor" stroke-width="1.400" stroke-linejoin="round"/>`),
  starLine: svg(`<path d="M12 2.800l2.800 5.900 6.400.800-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.800Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
  flameFlat: svg(`<path d="M12 2.500c.500 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 1-3.300 2-4.300.300 1.600 1 2.300 1.800 2.600C10 8.500 10.500 5 12 2.500Z" fill="currentColor"/>`),
  sound: svg(`<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4Z" fill="currentColor"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>`),
  mute: svg(`<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4Z" fill="currentColor"/><path d="M16 9.500l5 5M21 9.500l-5 5" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/>`),
  bell: svg(`<path d="M4.500 17.500h15M6 17.500a6 6 0 0 1 12 0M12 11.500v-2M10 8.200h4" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round"/><path d="M6 17.500a6 6 0 0 1 12 0Z" fill="currentColor" opacity=".25"/>`),
  help: svg(`<path d="M9 9.300a3.100 3.100 0 1 1 4.600 2.700c-.900.500-1.600 1.200-1.600 2.300" fill="none" stroke="currentColor" stroke-width="2.100" stroke-linecap="round"/><circle cx="12" cy="18" r="1.300" fill="currentColor"/>`),
  star: svg(`<path d="M12 2.800l2.800 5.900 6.400.800-4.700 4.400 1.200 6.400L12 17.200l-5.700 3.100 1.200-6.400L2.800 9.500l6.400-.800Z" fill="currentColor" stroke="${INK}" stroke-width="1.400" stroke-linejoin="round"/>`),
  flame: svg(`<path d="M12 2.500c.500 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2 1-3.300 2-4.300.300 1.600 1 2.300 1.800 2.600C10 8.500 10.500 5 12 2.500Z" fill="#f2803a" stroke="${INK}" stroke-width="1.400" stroke-linejoin="round"/>`),
  hand: `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 15V6.500a2.300 2.300 0 0 1 4.600 0V13l6.600 1.500c1.700.400 2.800 2 2.500 3.700l-1 6.300c-.300 2-2 3.500-4 3.500h-5.500c-1.300 0-2.500-.600-3.300-1.600L6.500 19.500c-.800-1-.500-2.500.600-3.200 1-.600 2.200-.400 3 .400Z" fill="#fffaf0" stroke="${INK}" stroke-width="1.800" stroke-linejoin="round"/></svg>`,
};
