// The feed card, in the Lunch Bunch "Reward" look: warm light rays, the chunky logo, the farm as a
// little island, a ribbon with today's headline, a line about your own farm, and one big Play button.
// Kept light: no 3D here.
import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import './splash.css';
import { CANDY } from '../shared/farm/candies';
import { rushPlan } from '../shared/farm/rush';
import grannyUrl from './farm/img/granny-cheer.webp';
import heroUrl from './img/diorama.webp';
import { openGame, postData } from './lib/platform';
import { startReport } from './lib/report';

startReport('card');

type Card = {
  user: string | null;
  fresh?: boolean;
  coins?: number;
  plots?: number;
  trucks?: number;
  ripe?: number;
  growing?: number;
  special?: { c: string; pct: number } | null;
  /** Today's Candy of the Day, invented in the Lab by a Redditor. */
  cotd?: { name: string; by: string; house: boolean } | null;
  week?: { vans: number; goal: number };
};
const NAMES: Record<string, string> = { lollipop: 'Lollipops', gumdrop: 'Gumdrops', cane: 'Candy canes', jellybean: 'Jelly beans' };

const root = document.getElementById('root')!;
// The ribbon: today's Daily Rush line-up (the same for everyone), known without asking the server.
const many: Record<string, string> = { 'Cotton candy': 'cotton candy', 'Rock candy': 'rock candy', Licorice: 'licorice', Chocolate: 'chocolates' };
const lineup = rushPlan(postData.day).candies.map((id) => many[CANDY[id].name] ?? `${CANDY[id].name.toLowerCase()}s`);
const rushLine = `Daily Rush: ${lineup.slice(0, -1).join(', ')} and ${lineup[lineup.length - 1]}`;

const letters = (word: string, from: number) =>
  word
    .split('')
    .map((ch, i) => `<span style="animation-delay:${120 + (from + i) * 45}ms">${ch}</span>`)
    .join('');
root.innerHTML = `
  <div class="sp">
    <div class="sp-rays" aria-hidden="true"></div>
    <h1 aria-label="Candy Farm">${letters('Candy', 0)} <b>${letters('Farm', 6)}</b></h1>
    <div class="sp-scene">
      <img class="sp-hero" src="${heroUrl}" alt="" />
      <img class="sp-granny" id="granny" src="${grannyUrl}" alt="" hidden />
    </div>
    <div class="sp-copy">
      <p class="sp-ribbon"><span id="special">${rushLine}</span></p>
      <p class="sp-sub" id="status">Grow candy. Fill the vans.</p>
      <p class="sp-week" id="week" hidden></p>
      <button id="play" type="button">Play</button>
    </div>
  </div>`;
document.getElementById('play')!.addEventListener('click', (e) => openGame(e));

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const say = (c: Card): string | null => {
  if (!c.user) return null;
  if (c.fresh) return 'Granny Taffy needs a hand on your new farm';
  if (c.trucks) return `${plural(c.trucks, 'van is', 'vans are')} waiting at your farm`;
  if (c.ripe) return `${plural(c.ripe, 'plot is', 'plots are')} ready to pick`;
  if (c.growing) return `${plural(c.growing, 'plot is', 'plots are')} growing`;
  return `${c.coins ?? 0} coins in the jar · ${plural(c.plots ?? 4, 'plot', 'plots')}`;
};

void fetch('/api/farm/card')
  .then((r) => (r.ok ? (r.json() as Promise<Card>) : null))
  .then((c) => {
    // A candy selling above its usual price takes the ribbon from the Daily Rush line-up.
    if (c?.special) document.getElementById('special')!.textContent = `${NAMES[c.special.c] ?? c.special.c} sell +${c.special.pct}% today`;
    // The Candy of the Day is the day's headline: a Redditor's own candy on every farm.
    if (c?.cotd) document.getElementById('special')!.textContent = `Today's candy: ${c.cotd.name} by ${c.cotd.house ? 'Granny Taffy' : 'u/' + c.cotd.by}`;
    if (c?.week) {
      const w = document.getElementById('week')!;
      const pct = Math.min(100, Math.round((c.week.vans / c.week.goal) * 100));
      w.innerHTML = `<span>Town this week</span><i><b style="width:${pct}%"></b></i><span>${c.week.vans} / ${c.week.goal} vans</span>`;
      w.hidden = false;
    }
    const text = c && say(c);
    if (!text) return;
    document.getElementById('status')!.textContent = text;
    if (c?.fresh) document.getElementById('granny')!.hidden = false;
    document.getElementById('play')!.textContent = 'Open my farm';
  })
  .catch(() => {});
