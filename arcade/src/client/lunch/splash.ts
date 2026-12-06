// Lunch Bunch inline feed card. Paper, ink and a few of today's guests holding up their wishes.
// No 3D and no network beyond the bundled fonts, so it paints instantly in the feed.
// Rules for inline mode: no scrolling inside, no gesture capture, one clear button.
import '@fontsource/gochi-hand/400.css';
import '@fontsource/patrick-hand/400.css';
import { dayNumber, makeRng } from '../../shared/core';
import { HOUSE } from '../../shared/cafe/cast';
import { generatePuzzle } from '../../shared/cafe/generate';
import { onReddit, openGame, postData } from '../lib/platform';
import { tokenSvg } from './icons';
import { isRainy } from './weather';

const PLACE: Record<string, string> = { cafe: 'at the cafe', tram: 'on the tram', picnic: 'in the park', cinema: 'at the movies' };

const CSS = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #fef6e8; color: #3d2b22; font-family: 'Patrick Hand', 'Gochi Hand', cursive; -webkit-tap-highlight-color: transparent; user-select: none; }
.ls { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 10px 14px; box-sizing: border-box; text-align: center; }
.ls-eyebrow { font-size: 15px; color: #7a6355; }
.ls h1 { margin: 0; font-family: 'Gochi Hand', cursive; font-weight: 400; font-size: clamp(34px, 9vw, 48px); line-height: 1; }
.ls h1 b { font-weight: inherit; position: relative; z-index: 0; }
.ls h1 b::after { content: ''; position: absolute; left: -3px; right: -4px; bottom: .05em; height: .36em; background: #f4c65a; opacity: .8; z-index: -1; border-radius: 3px 9px 4px 7px; transform: rotate(-1.5deg); }
.ls-art { position: relative; width: min(92vw, 420px); height: min(34vh, 150px); }
.ls-row { position: absolute; left: 0; right: 0; bottom: 20%; display: flex; justify-content: center; align-items: flex-end; gap: 3%; }
.ls-g { position: relative; width: 15%; max-width: 62px; animation: ls-bob 1.6s ease-in-out infinite; transform-origin: 50% 100%; }
.ls-g svg { width: 100%; height: auto; display: block; }
.ls-g:nth-child(2n) { animation-delay: .3s; }
.ls-g:nth-child(3n) { animation-delay: .6s; }
.ls-b { position: absolute; left: 50%; bottom: 104%; translate: -50% 0; background: #fffaf1; border: 2px solid #3d2b22; border-radius: 10px 7px 11px 6px; padding: 0 7px 1px; font-family: 'Gochi Hand', cursive; font-size: 17px; line-height: 1.3; white-space: nowrap; animation: ls-pop 3.4s ease-in-out infinite; }
.ls-g:nth-child(2n) .ls-b { animation-delay: 1.1s; }
.ls-g:nth-child(3n) .ls-b { animation-delay: 2.2s; }
.ls-b.yes { color: #6f9a45; background: #e7f0d4; }
.ls-b.no { color: #d9614a; background: #fbe0d6; }
.ls-bench { position: absolute; left: 6%; right: 6%; bottom: 8%; height: 12%; border: 2.5px solid #3d2b22; border-radius: 10px 7px 12px 6px; background: #fffaf1; }
.ls-bench::before, .ls-bench::after { content: ''; position: absolute; bottom: -70%; width: 2.5px; height: 70%; background: #3d2b22; }
.ls-bench::before { left: 8%; } .ls-bench::after { right: 8%; }
.ls-sub { font-size: 16px; color: #7a6355; }
.ls-rain { color: #3e6282; }
.ls button { margin-top: 4px; font-family: 'Gochi Hand', cursive; font-size: 24px; line-height: 1; padding: 10px 34px 11px; background: #f4c65a; color: #3d2b22; border: 2.5px solid #3d2b22; border-radius: 16px 12px 17px 11px; box-shadow: 0 3px 0 rgba(61,43,34,.3); cursor: pointer; }
.ls button:active { transform: translateY(3px); box-shadow: none; }
@keyframes ls-bob { 0%,100% { transform: translateY(0) scale(1.03,.97); } 50% { transform: translateY(-6%) scale(.98,1.03); } }
@keyframes ls-pop { 0%,100% { scale: 1; } 8% { scale: 1.18; } 16% { scale: 1; } }
@media (max-height: 260px) { .ls-art { height: 38vh; } .ls-sub { display: none; } }
`;

const WISHES: [string, string][] = [['♥', 'yes'], ['✗', 'no'], ['☀', ''], ['✓', 'yes'], ['✗', 'no'], ['…', '']];

const { day } = postData;
const puzzle = generatePuzzle(day);
const rng = makeRng(`lunch:splash:${day}`);
const cast = rng.shuffle(HOUSE).slice(0, 5);
const wishes = rng.shuffle(WISHES);
const rain = isRainy(puzzle);

const style = document.createElement('style');
style.textContent = CSS;
document.head.appendChild(style);
const root = document.getElementById('root')!;
root.innerHTML = `<div class="ls">
  <div class="ls-eyebrow">Daily #${dayNumber(day)} · lunch ${PLACE[puzzle.scene.template]}${rain ? ' · <span class="ls-rain">☂ rainy</span>' : ''}</div>
  <h1>Lunch <b>Bunch</b></h1>
  <div class="ls-art">
    <div class="ls-row">${cast.map((g, i) => `<div class="ls-g"><span class="ls-b ${wishes[i]![1]}">${wishes[i]![0]}</span>${tokenSvg(g)}</div>`).join('')}</div>
    <div class="ls-bench"></div>
  </div>
  <div class="ls-sub">${puzzle.guests.length} fussy guests. Seat them all happily.</div>
  <button id="play" type="button">Play</button>
</div>`;
// On Reddit this opens the game full screen. Locally it opens the Lunch Bunch page.
document.getElementById('play')!.addEventListener('click', (e) => (onReddit ? openGame(e, 'lunch') : (location.href = `lunch.html${location.search}`)));
