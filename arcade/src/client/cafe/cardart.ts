// Shared by the feed card and the game's loading screen, so the two look the same and opening the
// game has no visual jump. Small on purpose: no React, no 3D.
import type { TemplateId } from '../../shared/cafe/types';

export type CardSkin = 'chalk' | 'juicy' | 'calm' | 'soft';
const SKINS: CardSkin[] = ['chalk', 'juicy', 'calm', 'soft'];

/** The look: ?look= wins, then the one picked in the game (same key as skins.tsx), else Reward. */
export const cardSkin = (): CardSkin => {
  const q = new URLSearchParams(location.search).get('look');
  let pick: string | null = q;
  if (!pick) {
    try {
      pick = localStorage.getItem('lunchbunch:skin');
    } catch {
      pick = null;
    }
  }
  return SKINS.includes(pick as CardSkin) ? (pick as CardSkin) : 'juicy';
};

/**
 * Stills of the real 3D rooms, everyone seated and eating, rendered from the game itself
 * (see docs/ui-looks.md for how to re-render). `signs` are guests' head positions in % of the
 * picture, where little hearts pop up.
 */
export const CARD_ROOMS: Record<TemplateId, { ratio: number; signs: [number, number][] }> = {
  cinema: { ratio: 1.1294, signs: [[34.6, 14.8], [64, 39.1], [23.1, 44.5], [69.9, 57.1]] },
  picnic: { ratio: 1.2865, signs: [[31.4, 8], [61.5, 38], [79.4, 26], [48.9, 54.5]] },
  tram: { ratio: 1.3716, signs: [[41.5, 26.5], [72.5, 36.7], [29.4, 46.7], [48.2, 52.8]] },
  cafe: { ratio: 1.1435, signs: [[34.1, 18.4], [60.1, 30.5], [82.6, 36.6], [36.6, 57.2]] },
};

export const roomStill = (t: TemplateId): string => `/lunch/cards/room-${t}.webp`;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7.5 2.4c0 5.5-7.5 10.1-7.5 10.1z"/></svg>`;
const STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>`;

export type CardParts = {
  template: TemplateId;
  /** Today's room name, e.g. "Midnight Matinee". */
  title: string;
  guests: number;
  /** Daily number. */
  no: number;
  day: string;
  /** Today's result, for returning players. */
  done?: { stars: number; moves: number; streak: number } | null;
  /** "N players seated today's bunch", if any. */
  solved?: number;
  /** The button, or a waiting line on the game's loading screen. Plain HTML. */
  foot: string;
};

/** The card's inside, one layout per look. The feed card and the game's loading screen both use it. */
export const cardBody = (skin: CardSkin, o: CardParts): string => {
  const room = CARD_ROOMS[o.template];
  const date = new Date(o.day + 'T12:00:00Z');
  const dateLong = date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  const dateShort = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
  const title = esc(o.title);
  const signs = room.signs.map(([x, y], i) => `<i class="lb-sign" style="left:${x}%;top:${y}%;--d:${(i * 0.9).toFixed(1)}s">${HEART}</i>`).join('');
  const scene = `<div class="lb-scene"><div class="lb-room" style="--r:${room.ratio}"><img src="${roomStill(o.template)}" alt="Today's room: ${title}, ${o.guests} guests" decoding="async" fetchpriority="high" />${signs}</div></div>`;
  const logo = `<div class="lb-logo" aria-label="Lunch Bunch"><span>Lunch</span> <b>Bunch</b></div>`;
  const d = o.done ?? null;
  const stars = d ? `<span class="lb-stars" aria-label="${d.stars} stars">${[0, 1, 2].map((i) => `<i data-on="${i < d.stars ? 1 : 0}">${STAR}</i>`).join('')}</span>` : '';
  const doneLine = d ? `${stars}<span>Solved in ${d.moves} moves${d.streak > 1 ? ` · ${d.streak}-day streak` : ''}</span>` : '';
  const crowd = o.solved ? `<div class="lb-meta">${o.solved.toLocaleString('en-US')} ${o.solved === 1 ? 'player' : 'players'} seated today’s bunch</div>` : '';
  if (skin === 'calm') {
    return `${scene}<div class="lb-copy">${logo}
      <p class="lb-rule">${d ? `<span class="lb-done">${doneLine}</span>` : 'Seat today’s guests so every wish comes true.'}</p>
      ${o.foot}
      <div class="lb-meta"><b>${dateLong}</b><span>No. ${o.no} · ${title} · ${o.guests} guests</span></div></div>`;
  }
  if (skin === 'chalk') {
    return `<div class="lb-board"><svg class="lb-hang" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M22 24 L50 3 L78 24"/></svg>${logo}<div class="lb-today">Today: ${title}</div><div class="lb-sub">${d ? doneLine : `${o.guests} fussy guests · No. ${o.no}`}</div></div>
      ${scene}<div class="lb-copy">${o.foot}${crowd}</div>`;
  }
  if (skin === 'soft') {
    return `<div class="lb-top">${logo}<div class="lb-pill">No. ${o.no} · ${dateShort}</div></div>
      ${scene}<div class="lb-copy"><div class="lb-today">${title}</div><div class="lb-sub">${d ? doneLine : `${o.guests} guests to seat`}</div>${o.foot}${crowd}</div>`;
  }
  return `<div class="lb-rays" aria-hidden="true"></div>${logo}${scene}
    <div class="lb-copy"><div class="lb-ribbon"><span>${title}</span></div><div class="lb-sub">${d ? doneLine : `Daily #${o.no} · ${o.guests} guests`}</div>${o.foot}</div>`;
};
