// Inline feed card art: three clue-givers holding signs, the middle one in a terrible
// disguise. Plain DOM and SVG strings (no React) so the card stays tiny and fast.
// The sample clues are for a word that is NOT in the game's list, so nothing is spoiled.
import './splash.css';
import { INK, disguisePaths, lookFor } from './blobParts';

const blobSvg = (seed: string, bluffing: boolean): string => {
  const { color, shape } = lookFor(seed);
  const y = shape.eyeY;
  const dx = shape.eyeDx;
  const d = disguisePaths(y, dx);
  const eyes = `
    <g class="cs-eyes">
      <circle cx="${60 - dx}" cy="${y}" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <circle cx="${60 + dx}" cy="${y}" r="10" fill="#fff" stroke="${INK}" stroke-width="3"/>
      <g class="${bluffing ? 'cs-shifty' : 'cs-pupils'}">
        <circle cx="${60 - dx}" cy="${y}" r="4.6" fill="${INK}"/>
        <circle cx="${60 + dx}" cy="${y}" r="4.6" fill="${INK}"/>
      </g>
    </g>`;
  const face = bluffing
    ? `<path d="${d.brows}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
       <circle cx="${d.lensL.cx}" cy="${d.lensL.cy}" r="${d.lensL.r}" fill="rgba(255,255,255,0.22)" stroke="${INK}" stroke-width="4.5"/>
       <circle cx="${d.lensR.cx}" cy="${d.lensR.cy}" r="${d.lensR.r}" fill="rgba(255,255,255,0.22)" stroke="${INK}" stroke-width="4.5"/>
       <path d="${d.bridge}" fill="none" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>
       <ellipse cx="${d.nose.cx}" cy="${d.nose.cy}" rx="${d.nose.rx}" ry="${d.nose.ry}" fill="#ffb38a" stroke="${INK}" stroke-width="3"/>
       <path d="${d.tache}" fill="${INK}"/>`
    : `<path d="M53 ${y + 19}q7 5 14 0" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 120 104" aria-hidden="true">
    <path d="${shape.body}" fill="${color}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    ${eyes}${face}
    <g fill="${color}" stroke="${INK}" stroke-width="3.5"><rect x="18" y="90" width="22" height="20" rx="9"/><rect x="80" y="90" width="22" height="20" rx="9"/></g>
  </svg>`;
};

const tile = (seed: string, clue: string, bluffing: boolean): string =>
  `<div class="cs-tile${bluffing ? ' cs-bluff' : ''}">${blobSvg(seed, bluffing)}<div class="cs-sign">${clue}</div></div>`;

const isTeaser = (v: unknown): v is { category: string; players: number } =>
  typeof v === 'object' && v !== null && 'category' in v && typeof v.category === 'string' && 'players' in v && typeof v.players === 'number';

/** Draws this game's artwork into the inline feed card. */
export const mountSplashArt = (el: HTMLElement, _day: string): void => {
  el.innerHTML = `
    <div class="cs">
      <div class="cs-row">
        ${tile('hi3', 'FANGS', false)}
        ${tile('hb0', 'YODEL', true)}
        ${tile('p7', 'CAPE', false)}
      </div>
      <div class="cs-today" id="cs-today">One of these never saw the word</div>
    </div>`;

  // Nice to have: today's category and how many clues are in. The card works without it.
  fetch('/api/clue/teaser')
    .then((r) => (r.ok ? r.json() : null))
    .then((t: unknown) => {
      const line = document.getElementById('cs-today');
      if (!line || !isTeaser(t)) return;
      const n = t.players;
      line.textContent = `Today: ${t.category}${n > 0 ? ` · ${n} clue${n === 1 ? '' : 's'} in` : ' · be the first clue'}`;
    })
    .catch(() => {
      /* keep the default line */
    });
};
