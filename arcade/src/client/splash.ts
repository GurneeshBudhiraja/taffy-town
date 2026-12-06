// Inline feed card. One small script for all games: it reads which game this post is and
// shows that game's card. Rules for inline mode: no scrolling inside, no gesture capture,
// one clear button that opens the full game.
import '@fontsource/baloo-2/600.css';
import '@fontsource/baloo-2/800.css';
import './splash.css';
import { GAME_META, dayNumber, type GameId } from '../shared/core';
import { openGame, postData } from './lib/platform';
import { mountSplashArt as cafeArt } from './cafe/splash';
import { mountSplashArt as clueArt } from './clue/splash';
import { mountSplashArt as paintArt } from './paint/splash';
import { mountSplashArt as signalArt } from './signal/splash';

const art: Partial<Record<GameId, (el: HTMLElement, day: string) => void>> = { signal: signalArt, cafe: cafeArt, clue: clueArt, paint: paintArt, lunch: cafeArt };
const { game, day } = postData;
const meta = GAME_META[game] ?? GAME_META.signal;

const root = document.getElementById('root')!;
// Lunch Bunch wears the Cafe Chaos card style.
root.className = `card card-${game === 'lunch' ? 'cafe' : game}`;
root.innerHTML = `
  <div class="art" id="art"></div>
  <div class="copy">
    <div class="eyebrow">Daily #${dayNumber(day)}</div>
    <h1>${meta.title}</h1>
    <p>${meta.tagline}</p>
    <button id="play" type="button">Play</button>
  </div>`;
art[game]?.(document.getElementById('art')!, day);
document.getElementById('play')!.addEventListener('click', (e) => openGame(e, game));
