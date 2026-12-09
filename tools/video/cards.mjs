// Renders the highlight video's still layers in the game's look (warm rays, Baloo 2 lettering with a
// brown outline, the game's speech bubble): the background, the masks and rims for the gameplay
// windows, Granny and her lines, and the full-screen cards. Writes PNGs to ~/Movies/TaffyTown/hl/.
//   node tools/video/cards.mjs        (run from the repo root)
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'tools', 'playtest', 'package.json'));
const { chromium } = require('playwright-core');
const out = join(homedir(), 'Movies', 'TaffyTown', 'hl');
mkdirSync(out, { recursive: true });
const file = (p) => 'file://' + join(root, p);

// Keep in step with cut.py. The desktop stands right of Granny (at XL with the phone, XC alone); the
// phone overlaps its right edge, bottoms level.
const D = { xc: 650, xl: 590, y: 163, w: 1160, h: 753, r: 26 };
const P = { x: 1620, y: 375, w: 250, h: 541, r: 34 };

const css = `
@font-face { font-family: 'Baloo 2'; font-weight: 800; src: url(${file('node_modules/@fontsource/baloo-2/files/baloo-2-latin-800-normal.woff2')}); }
@font-face { font-family: 'Fredoka'; font-weight: 600; src: url(${file('node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2')}); }
html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: transparent; }
.bg { position: absolute; inset: 0; overflow: hidden; background: radial-gradient(80% 90% at 50% 45%, #ffe3a3 0%, #f7a556 52%, #dc6a3a 85%, #b4471f 100%); }
.rays { position: absolute; left: 50%; top: 45%; width: 4200px; height: 4200px; translate: -50% -50%;
  background: repeating-conic-gradient(rgba(255,255,255,0.16) 0 7deg, transparent 7deg 16deg); -webkit-mask: radial-gradient(closest-side, #000 8%, transparent 62%); }
.t { position: absolute; left: 0; right: 0; text-align: center; font: 800 86px/1 'Baloo 2'; color: #fff; white-space: nowrap;
  -webkit-text-stroke: 14px #6b2f12; paint-order: stroke fill; text-shadow: 0 8px 0 #6b2f12, 0 14px 24px rgba(90,30,8,0.35); }
.t b { color: #ffd23f; font-weight: 800; }
.logo { position: absolute; left: 0; right: 0; text-align: center; font: 800 200px/0.9 'Baloo 2'; color: #fff; rotate: -3deg; white-space: nowrap;
  -webkit-text-stroke: 26px #6b2f12; paint-order: stroke fill; text-shadow: 0 18px 0 #6b2f12, 0 26px 40px rgba(90,30,8,0.4); }
.logo b { color: #ffd23f; font-weight: 800; }
.sub { position: absolute; left: 0; right: 0; text-align: center; font: 600 52px/1.2 'Fredoka'; color: #5a3415; }
.pill { display: inline-block; padding: 14px 40px 18px; background: #fff8ea; border: 6px solid #e98a26; border-radius: 999px; box-shadow: 0 9px 0 #b8600f, 0 20px 40px rgba(60,28,8,0.25); }
.rim { position: absolute; box-sizing: border-box; border: 10px solid #fff8ea; box-shadow: 0 0 0 5px #6b2f12, 0 12px 0 5px #6b2f12, 0 28px 56px rgba(60,28,8,0.35); }
.phone { position: absolute; box-sizing: border-box; border: 12px solid #1d1410; box-shadow: 0 0 0 5px #6b2f12, 0 12px 0 5px #6b2f12, -18px 30px 60px rgba(40,16,4,0.5); }
/* Granny's speech bubble, as on the feed card: white, a brown outline, a red label, brown words */
.say { position: absolute; left: 30px; bottom: 470px; width: 530px; box-sizing: border-box; padding: 22px 28px 26px; background: #fff; border: 6px solid #6b2f12; border-radius: 30px;
  box-shadow: 0 8px 0 #6b2f12, 0 22px 36px rgba(90,30,8,0.3); }
.say::before, .say::after { content: ''; position: absolute; clip-path: polygon(0 0, 100% 0, 30% 100%); }
.say::before { left: 150px; bottom: -44px; width: 64px; height: 44px; background: #6b2f12; }
.say::after { left: 160px; bottom: -30px; width: 46px; height: 32px; background: #fff; }
.say small { display: block; margin-bottom: 8px; font: 800 26px/1 'Baloo 2'; letter-spacing: 0.08em; text-transform: uppercase; color: #d0412f; }
.say p { margin: 0; font: 600 36px/1.25 'Fredoka'; color: #2a1606; }
.say p b { color: #c2410c; }
`;

const box = (w, h, r) => `<div style="position:absolute;inset:0;background:#000"></div><div style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;border-radius:${r}px;background:#fff"></div>`;

const pages = {
  bg: [`<div class="bg"><div class="rays"></div></div>`],
  // alpha masks, the size of each window (white shows the recording)
  'mask-d': [box(D.w, D.h, D.r), D.w, D.h],
  'mask-p': [box(P.w, P.h, P.r), P.w, P.h],
  // rims, full-frame layers: the desktop's drawn at XL (cut.py slides it), the phone's at its place
  'rim-d': [`<div class="rim" style="left:${D.xl - 10}px;top:${D.y - 10}px;width:${D.w + 20}px;height:${D.h + 20}px;border-radius:${D.r + 10}px"></div>`],
  'rim-p': [`<div class="phone" style="left:${P.x - 12}px;top:${P.y - 12}px;width:${P.w + 24}px;height:${P.h + 24}px;border-radius:${P.r + 12}px"></div>
    <div style="position:absolute;left:${P.x + P.w / 2 - 40}px;top:${P.y + 7}px;width:80px;height:20px;border-radius:10px;background:#1d1410"></div>`],
  granny: [`<img src="${file('src/client/farm/img/granny-point.webp')}" style="position:absolute;left:-30px;bottom:-40px;height:520px;filter:drop-shadow(0 14px 18px rgba(90,30,8,0.4))">`],
  open: [`<div class="bg"><div class="rays"></div></div>
    <img src="${file('src/client/farm/img/granny-cheer.webp')}" style="position:absolute;left:60px;bottom:-200px;height:720px;filter:drop-shadow(0 16px 20px rgba(90,30,8,0.4))">
    <div class="logo" style="top:250px;padding-left:560px">Taffy <b>Town</b></div>
    <div class="sub" style="top:560px;padding-left:560px"><span class="pill">A candy farm inside a Reddit post</span></div>`],
  twist: [`<div class="bg"><div class="rays"></div></div>
    <img src="${file('src/client/farm/img/icons/lab.webp')}" style="position:absolute;left:50%;top:170px;width:300px;translate:-50% 0;filter:drop-shadow(0 14px 18px rgba(90,30,8,0.35))">
    <div class="t" style="top:560px;font-size:120px">But here's <b>the twist…</b></div>`],
  close: [`<div class="bg"><div class="rays"></div></div>
    <img src="${file('src/client/farm/img/granny-cheer.webp')}" style="position:absolute;left:60px;bottom:-200px;height:720px;filter:drop-shadow(0 16px 20px rgba(90,30,8,0.4))">
    <div class="logo" style="top:190px;padding-left:560px">Taffy <b>Town</b></div>
    <div class="t" style="top:470px;padding-left:560px;font-size:68px">Grow it. Invent it. <b>Let Reddit taste it.</b></div>
    <div class="sub" style="top:640px;padding-left:560px"><span class="pill" style="font-size:62px">Play on r/TaffyTown</span></div>`],
  // the day's post title, close up, in the desktop's place (title-crop.png is cut by cut.py)
  'name-card': [`<img src="file://${join(out, 'title-crop.png')}" style="position:absolute;left:${D.xc}px;top:380px;width:${D.w}px;border-radius:22px;border:8px solid #fff8ea;box-sizing:border-box;box-shadow:0 0 0 5px #6b2f12,0 12px 0 5px #6b2f12,0 28px 56px rgba(60,28,8,0.35)">`],
};

// What Granny says over each part: [label, words]
const LINES = {
  play: ['It lives on Reddit', 'No download, dear! Taffy Town is <b>right inside a Reddit post</b>. Just tap Play, on a phone or a computer.'],
  farm: ['Your own farm', 'Every Redditor gets <b>their very own candy farm</b>, growing in real time.'],
  grow: ['Grow', 'Plant, water, then <b>swipe across your plots</b> to pick a whole patch at once!'],
  vans: ['Deliver', 'Vans pull up with orders. <b>Fill them before the driver gives up</b> and drives off!'],
  lab: ['The Candy Lab', 'Mix up to three candies into <b>a brand-new one</b>. Pick its colours, its pattern and its name.'],
  vote: ['Redditors vote', '<b>Redditors taste every new candy and vote.</b> Tomorrow the winner grows on every farm!'],
  name: ['Your name on it', "The winner's name goes on <b>every farm and on the day's post</b>, and they earn royalties."],
  market: ['Trade with Redditors', 'Sell your spare candy <b>to other Redditors</b>. They buy from your stall, even while you are away.'],
  land: ['Grow your farm', 'Earn coins, <b>buy more land</b>, grow more candy.'],
  rush: ['The Daily Rush', "<b>Win coins for your farm</b> and climb today's leaderboard! Three minutes, the same vans for everyone."],
};
for (const [k, [label, words]] of Object.entries(LINES)) pages[`say-${k}`] = [`<div class="say"><small>${label}</small><p>${words}</p></div>`];

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, [body, w, h]] of Object.entries(pages)) {
  // From a file of its own, so the page may load the game's fonts and pictures from disk.
  const tmp = join(out, '_card.html');
  writeFileSync(tmp, `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`);
  await page.goto('file://' + tmp, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(120);
  const clip = w ? { x: 0, y: 0, width: w, height: h } : undefined;
  await page.screenshot({ path: join(out, `${name}.png`), omitBackground: !name.startsWith('mask'), clip });
}
await browser.close();
console.log('cards done');
