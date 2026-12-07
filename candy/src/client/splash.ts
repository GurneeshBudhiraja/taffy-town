// Feed card (phase 1 placeholder; phase 5 makes it show the player's farm).
import '@fontsource-variable/fraunces/soft.css';
import '@fontsource-variable/dm-sans';
import './splash.css';
import { openGame } from './lib/platform';
import { startReport } from './lib/report';

startReport('card');

const root = document.getElementById('root')!;
root.innerHTML = `<div class="sp"><h1>Candy Farm</h1><p>Grow candy. Fill the trucks.</p><button id="play" type="button">Play</button></div>`;
document.getElementById('play')!.addEventListener('click', (e) => openGame(e));
