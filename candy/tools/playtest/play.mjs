// Plays the real game in real time, in a real (headless) Chrome, as two kinds of player at the three
// window sizes Reddit shows a game in. Each player is the paced script in player.js: it presses what
// is on screen with human pauses. At every pause point (each 150 s, and at every new level) a picture
// of the screen and the farm's numbers are saved, to be looked at afterwards.
//
//   node play.mjs --run r1 --minutes 60 [--port 5211] [--only adult-desk,grade5-phone]
//
// Output: runs/<run>/<player>/NNNm-Lx.png, runs/<run>/<player>/diary.txt, runs/<run>/summary.json
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const RUN = arg('run', 'r1');
const MINUTES = Number(arg('minutes', 30));
const PORT = arg('port', '5211');
const ONLY = arg('only', '');
const SHOT_EVERY = Number(arg('shot', 150));

// Reddit's three windows: the game window in a desktop post, the same game made full screen, and a phone.
const SIZES = { desk: { width: 724, height: 596 }, full: { width: 1440, height: 820 }, phone: { width: 375, height: 596 } };
const PLAYERS = ['adult', 'grade5'].flatMap((who) => Object.keys(SIZES).map((size) => ({ who, size, name: `${who}-${size}` }))).filter((p) => !ONLY || ONLY.split(',').includes(p.name));

const out = join(here, 'runs', RUN);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  // The player keeps the game in front, as a person playing does: timers are not slowed down.
  args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
});

const pages = [];
for (const p of PLAYERS) {
  const dir = join(out, p.name);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: SIZES[p.size], deviceScaleFactor: 1, hasTouch: p.size === 'phone' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`${new Date().toISOString()} ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${new Date().toISOString()} console: ${m.text().slice(0, 300)}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${new Date().toISOString()} ${r.status()} ${r.url()}`); });
  await page.goto(`http://localhost:${PORT}/game.html?u=${RUN}_${p.who}_${p.size}&probe`);
  pages.push({ ...p, page, dir, errors, lastLevel: 0, shots: 0 });
}

const stamp = (s) => `${String(Math.floor(s / 60)).padStart(3, '0')}m${String(s % 60).padStart(2, '0')}`;
const start = Date.now();
const secs = () => Math.round((Date.now() - start) / 1000);

// The opening screen: a picture of it, then the players begin once the farm is on screen.
await Promise.all(
  pages.map(async (p) => {
    await p.page.waitForTimeout(1500);
    await p.page.screenshot({ path: join(p.dir, `000m00-opening.png`) });
    await p.page.waitForSelector('.cf-menu', { timeout: 60000 });
    await p.page.waitForTimeout(4500);
    await p.page.screenshot({ path: join(p.dir, `${stamp(secs())}-first-screen.png`) });
    await p.page.addScriptTag({ path: join(here, 'player.js') });
    await p.page.evaluate((who) => window.startPlayer(who), p.who);
  }),
);
console.log(`run ${RUN}: ${pages.length} players for ${MINUTES} min → ${out}`);

let nextShot = SHOT_EVERY;
while (secs() < MINUTES * 60) {
  await new Promise((r) => setTimeout(r, 5000));
  const s = secs();
  const due = s >= nextShot;
  if (due) nextShot += SHOT_EVERY;
  await Promise.all(
    pages.map(async (p) => {
      try {
        const snap = await p.page.evaluate(() => ({ snap: window.__snap ?? null, hidden: window.report?.(0).hiddenPlots ?? 0, where: document.querySelector('.rs-play') ? 'rush' : document.querySelector('.mk') ? 'market' : document.querySelector('.cf-sheet') ? `panel:${document.querySelector('.cf-win-h b')?.textContent}` : 'farm' }));
        const lv = snap.snap?.lv ?? 0;
        const levelled = lv > p.lastLevel && p.lastLevel > 0;
        if (lv) p.lastLevel = Math.max(p.lastLevel, lv);
        if (due || levelled) {
          p.shots += 1;
          await p.page.screenshot({ path: join(p.dir, `${stamp(s)}-L${lv}${levelled ? '-levelup' : ''}.png`) });
          appendFileSync(join(p.dir, 'pauses.jsonl'), JSON.stringify({ s, why: levelled ? 'level' : 'time', where: snap.where, hiddenPlots: snap.hidden, ...snap.snap }) + '\n');
          // The diary so far is saved at every pause, so a run that is stopped early still leaves its story.
          const r = await p.page.evaluate(() => window.report(100000));
          writeFileSync(join(p.dir, 'diary.txt'), r.log.join('\n') + '\n');
          writeFileSync(join(p.dir, 'counts.json'), JSON.stringify(r.counts));
        }
      } catch (e) {
        p.errors.push(`${new Date().toISOString()} runner: ${String(e).slice(0, 200)}`);
      }
    }),
  );
  if (due) console.log(`${stamp(s)}  ` + pages.map((p) => `${p.name}:L${p.lastLevel}`).join('  '));
}

const summary = {};
for (const p of pages) {
  try {
    const r = await p.page.evaluate(() => { window.stopPlayer(); return window.report(100000); });
    await p.page.screenshot({ path: join(p.dir, `${stamp(secs())}-end.png`) });
    writeFileSync(join(p.dir, 'diary.txt'), r.log.join('\n') + '\n');
    writeFileSync(join(p.dir, 'series.json'), JSON.stringify(r.series));
    summary[p.name] = { minutes: Math.round(r.t / 60), ...r.last, counts: r.counts, errors: p.errors.length };
  } catch (e) {
    summary[p.name] = { failed: String(e).slice(0, 200), errors: p.errors.length };
  }
  if (p.errors.length) writeFileSync(join(p.dir, 'errors.txt'), p.errors.join('\n') + '\n');
}
writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
