// The feed card: the logo, the farm island, Granny Taffy and one big Play button. The day's news is
// told by pictures, not sentences: a gold sticker with today's Candy of the Day (from the Lab), and a
// badge on the button when vans are waiting at your farm. Kept light: no 3D here.
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import './splash.css';
import grannyUrl from './farm/img/granny-cheer.webp';
import labUrl from './farm/img/icons/lab.webp';
import vanUrl from './farm/img/truck-rose.webp';
import heroUrl from './img/diorama.webp';
import { openGame } from './lib/platform';
import { startReport } from './lib/report';

startReport('card');

type Card = {
  user: string | null;
  fresh?: boolean;
  trucks?: number;
  ripe?: number;
  /** Today's Candy of the Day, invented in the Lab by a Redditor (or Granny). */
  cotd?: { name: string; by: string; house: boolean } | null;
};

const letters = (word: string, from: number) =>
  word
    .split('')
    .map((ch, i) => `<span style="animation-delay:${120 + (from + i) * 45}ms">${ch}</span>`)
    .join('');
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const root = document.getElementById('root')!;
root.innerHTML = `
  <div class="sp">
    <div class="sp-rays" aria-hidden="true"></div>
    <h1 aria-label="Taffy Town">${letters('Taffy', 0)} <b>${letters('Town', 6)}</b></h1>
    <div class="sp-scene">
      <img class="sp-hero" src="${heroUrl}" alt="" />
      <div class="sp-today" id="today" hidden></div>
      <img class="sp-granny" src="${grannyUrl}" alt="" />
    </div>
    <button id="play" type="button"><span>Play</span><i class="sp-badge" id="badge" hidden></i></button>
  </div>`;
document.getElementById('play')!.addEventListener('click', (e) => openGame(e));

void fetch('/api/farm/card')
  .then((r) => (r.ok ? (r.json() as Promise<Card>) : null))
  .then((c) => {
    if (!c) return;
    // Today's Candy of the Day: a gold sticker by the island. A Redditor's candy carries their name.
    if (c.cotd) {
      const t = document.getElementById('today')!;
      t.innerHTML = `<img src="${labUrl}" alt="" /><span><small>Today's candy</small><b>${esc(c.cotd.name)}</b>${c.cotd.house ? '' : `<em>by u/${esc(c.cotd.by)}</em>`}</span>`;
      t.setAttribute('aria-label', `Today's candy: ${c.cotd.name}${c.cotd.house ? '' : ` by u/${c.cotd.by}`}`);
      t.hidden = false;
    }
    // Vans waiting at your farm: a van and a number on the button, like the game's own badges.
    if (c.user && !c.fresh && c.trucks) {
      const b = document.getElementById('badge')!;
      b.innerHTML = `<img src="${vanUrl}" alt="" />${c.trucks}`;
      b.setAttribute('aria-label', `${c.trucks} ${c.trucks === 1 ? 'van is' : 'vans are'} waiting at your farm`);
      b.hidden = false;
    }
  })
  .catch(() => {});
