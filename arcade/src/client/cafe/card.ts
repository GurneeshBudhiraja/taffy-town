// Lunch Bunch inline feed card. What people see while scrolling, before they tap Play.
// Research rules (docs/ui-looks.md, "Entrance"): show the game itself (a still of today's real 3D
// room), change every day, one Play button low and centred, the day's identity in small type,
// returning players see their result, CSS-only idle motion, no 3D engine, no scrolling, taps only.
import '@fontsource/baloo-2/800.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/gochi-hand/400.css';
import './card.css';
import { dayNumber } from '../../shared/core';
import type { CardResponse } from '../../shared/cafe/api';
import { generatePuzzle } from '../../shared/cafe/generate';
import { api, openGame, postData } from '../lib/platform';
import { cardBody, cardSkin } from './cardart';

const { day } = postData;
const skin = cardSkin();
const p = generatePuzzle(day, []);
const root = document.getElementById('root')!;
root.className = `lb lb-${skin} lb-t-${p.scene.template}`;

const render = (me: CardResponse | null): void => {
  const done = me?.result ? { ...me.result, streak: me.streak } : null;
  const foot = `<button id="play" class="lb-play" type="button">${done ? 'See results' : 'Play'}</button>`;
  root.innerHTML = cardBody(skin, { template: p.scene.template, title: p.scene.title, guests: p.guests.length, no: dayNumber(day), day, done, solved: me?.solved ?? 0, foot });
  document.getElementById('play')!.addEventListener('click', (e) => openGame(e, 'lunch'));
};

render(null);
// Returning players see today's result; everyone sees how many have played. Never blocks the card.
api<CardResponse>('/api/lunch/card')
  .then((me) => {
    if (me.result || me.solved > 0) render(me);
  })
  .catch(() => {});
