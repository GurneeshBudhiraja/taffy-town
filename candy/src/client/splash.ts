// The feed card: the game's name comes in over a picture of a farm, then a line about your own
// farm (trucks waiting, candy ready) and the Play button. Kept light: no 3D here.
import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/dm-sans';
import './splash.css';
import { dayNumber } from '../shared/core';
import { CANDY } from '../shared/farm/candies';
import { rushPlan } from '../shared/farm/rush';
import grannyUrl from './farm/img/granny-cheer.webp';
import heroUrl from './img/hero.webp';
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
  week?: { vans: number; goal: number };
};
const NAMES: Record<string, string> = { lollipop: 'Lollipops', gumdrop: 'Gumdrops', cane: 'Candy canes', jellybean: 'Jelly beans' };

const root = document.getElementById('root')!;
const title = 'Candy Farm'
  .split('')
  .map((ch, i) => `<span style="animation-delay:${120 + i * 45}ms">${ch === ' ' ? '&nbsp;' : ch}</span>`)
  .join('');
root.innerHTML = `
  <div class="sp">
    <img class="sp-hero" src="${heroUrl}" alt="" />
    <div class="sp-top">
      <p class="sp-day">Day ${dayNumber(postData.day)}</p>
      <h1 aria-label="Candy Farm">${title}</h1>
      <p class="sp-tag">Grow candy. Fill the vans.</p>
      <p class="sp-special" id="special" hidden></p>
    </div>
    <img class="sp-granny" id="granny" src="${grannyUrl}" alt="" hidden />
    <div class="sp-bottom">
      <p class="sp-week" id="week" hidden></p>
      <p class="sp-status" id="status" hidden></p>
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
    // The day's headline: a candy selling above its usual price, or else the Daily Rush line-up.
    const sp = document.getElementById('special')!;
    if (c?.special) sp.textContent = `Today: ${NAMES[c.special.c] ?? c.special.c} sell +${c.special.pct}%`;
    else {
      const many: Record<string, string> = { 'Cotton candy': 'cotton candy', 'Rock candy': 'rock candy', Licorice: 'licorice', Chocolate: 'chocolates' };
      const names = rushPlan(postData.day).candies.map((id) => many[CANDY[id].name] ?? `${CANDY[id].name.toLowerCase()}s`);
      sp.textContent = `Today's Daily Rush: ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    }
    sp.hidden = false;
    if (c?.week) {
      const w = document.getElementById('week')!;
      const pct = Math.min(100, Math.round((c.week.vans / c.week.goal) * 100));
      w.innerHTML = `<span>Town goal this week</span><i><b style="width:${pct}%"></b></i><span>${c.week.vans} / ${c.week.goal} vans</span>`;
      w.hidden = false;
    }
    const text = c && say(c);
    if (!text) return;
    const el = document.getElementById('status')!;
    el.textContent = text;
    el.hidden = false;
    if (c?.fresh) document.getElementById('granny')!.hidden = false;
    document.getElementById('play')!.textContent = 'Open my farm';
  })
  .catch(() => {});
