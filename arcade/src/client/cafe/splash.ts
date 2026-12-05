// Inline feed card art for Cafe Chaos: a few of today's guests queueing behind the cafe counter,
// each holding up a wish. Pure SVG + CSS, no 3D and no network, so the card paints instantly.
import { makeRng } from '../../shared/core';
import { HOUSE } from '../../shared/cafe/cast';
import { planFor } from '../../shared/cafe/generate';
import { tokenSvg } from './icons';

const PLACE: Record<string, string> = { cafe: 'the cafe', tram: 'the tram', picnic: 'the picnic', cinema: 'the cinema' };

const CSS = `
.card-cafe { background: radial-gradient(120% 90% at 50% 30%, #fff3e2 0%, #f6c9b4 100%) !important; color: #3b2a20 !important; }
.card-cafe h1 { font-weight: 900; letter-spacing: -0.01em; }
.card-cafe button { background: #f2b134 !important; color: #3b2a20 !important; border: 2.5px solid #3b2a20 !important; box-shadow: 0 4px 0 #3b2a20 !important; }
.card-cafe .art { width: min(92vw, 420px); height: min(36vh, 190px); }
.cs-wrap { position: relative; width: 100%; height: 100%; }
.cs-row { position: absolute; left: 0; right: 0; bottom: 24%; display: flex; justify-content: center; align-items: flex-end; gap: 2%; }
.cs-g { position: relative; width: 17%; max-width: 74px; animation: cs-bob 1.5s ease-in-out infinite; transform-origin: 50% 100%; }
.cs-g svg { width: 100%; height: auto; display: block; filter: drop-shadow(0 3px 0 rgba(59,42,32,.18)); }
.cs-g:nth-child(2n) { animation-delay: .25s; margin-bottom: 5%; }
.cs-g:nth-child(3n) { animation-delay: .5s; }
.cs-b { position: absolute; left: 50%; bottom: 104%; translate: -50% 0; background: #fffaf0; border: 2px solid #3b2a20; border-radius: 9px; padding: 1px 6px; font-size: 15px; line-height: 1.3; font-weight: 900; white-space: nowrap; box-shadow: 0 2px 0 rgba(59,42,32,.5); animation: cs-pop 3.2s ease-in-out infinite; }
.cs-g:nth-child(2n) .cs-b { animation-delay: 1.1s; }
.cs-g:nth-child(3n) .cs-b { animation-delay: 2.1s; }
.cs-b.no { color: #e8553f; }
.cs-b.yes { color: #4fa262; }
.cs-counter { position: absolute; left: 4%; right: 4%; bottom: 0; height: 27%; background: #b9804f; border: 2.5px solid #3b2a20; border-radius: 12px 12px 6px 6px; box-shadow: inset 0 7px 0 #e2b780, inset 0 -6px 0 rgba(59,42,32,.18); }
.cs-tag { position: absolute; left: 50%; bottom: 4%; translate: -50% 0; background: #fffaf0; border: 2px solid #3b2a20; border-radius: 999px; padding: 2px 12px; font-size: 12px; font-weight: 800; white-space: nowrap; }
@keyframes cs-bob { 0%,100% { transform: translateY(0) scale(1.03,.97); } 50% { transform: translateY(-7%) scale(.98,1.03); } }
@keyframes cs-pop { 0%,100% { scale: 1; } 8% { scale: 1.18; } 16% { scale: 1; } }
`;

const WISHES: [string, string][] = [['♥', 'yes'], ['✕', 'no'], ['☕', ''], ['♥', 'yes'], ['✕', 'no'], ['…', '']];

/** Draws this game's artwork into the inline feed card. Keep it tiny and fast: no heavy imports. */
export const mountSplashArt = (el: HTMLElement, day: string): void => {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const rng = makeRng(`cafe:splash:${day}`);
  const plan = planFor(day);
  const cast = rng.shuffle(HOUSE).slice(0, 5);
  const wishes = rng.shuffle(WISHES);
  el.innerHTML = `<div class="cs-wrap">
    <div class="cs-row">${cast.map((g, i) => `<div class="cs-g"><span class="cs-b ${wishes[i]![1]}">${wishes[i]![0]}</span>${tokenSvg(g)}</div>`).join('')}</div>
    <div class="cs-counter"></div>
    <div class="cs-tag">Today: ${plan.guests} fussy guests at ${PLACE[plan.template]}</div>
  </div>`;
};
