// Renders the highlight video's still layers in the game's look (warm rays, Baloo 2 lettering with a
// brown outline): the background, the frame around the gameplay, the captions, the opening and
// closing cards. Writes 1920x1080 PNGs to ~/Movies/TaffyTown/hl/.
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

/** Where the gameplay sits: the recordings are 2542x1650, shown 860 high under the caption. */
export const FRAME = { x: 297, y: 196, w: 1326, h: 860, r: 30 };
/** With a phone beside it: the desktop frame moves left and the phone stands on the right. */
const LEFT = { ...FRAME, x: 70 };
const PHONE = { x: 1460, y: 196, w: 398, h: 860, r: 52 };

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
.logo { position: absolute; left: 0; right: 0; text-align: center; font: 800 220px/0.9 'Baloo 2'; color: #fff; rotate: -3deg; white-space: nowrap;
  -webkit-text-stroke: 26px #6b2f12; paint-order: stroke fill; text-shadow: 0 18px 0 #6b2f12, 0 26px 40px rgba(90,30,8,0.4); }
.logo b { color: #ffd23f; font-weight: 800; }
.sub { position: absolute; left: 0; right: 0; text-align: center; font: 600 52px/1.2 'Fredoka'; color: #5a3415; }
.pill { display: inline-block; padding: 14px 40px 18px; background: #fff8ea; border: 6px solid #e98a26; border-radius: 999px; box-shadow: 0 9px 0 #b8600f, 0 20px 40px rgba(60,28,8,0.25); }
.frame { position: absolute; left: ${FRAME.x}px; top: ${FRAME.y}px; width: ${FRAME.w}px; height: ${FRAME.h}px; border-radius: ${FRAME.r}px; box-sizing: border-box; }
.ring { position: absolute; left: ${FRAME.x - 10}px; top: ${FRAME.y - 10}px; width: ${FRAME.w + 20}px; height: ${FRAME.h + 20}px; border-radius: ${FRAME.r + 10}px;
  box-sizing: border-box; border: 10px solid #fff8ea; box-shadow: 0 0 0 5px #6b2f12, 0 14px 0 5px #6b2f12, 0 30px 60px rgba(60,28,8,0.35); }
.granny { position: absolute; }
`;

const pages = {
  // the warm background behind everything
  bg: `<div class="bg"><div class="rays"></div></div>`,
  // the rounded window the gameplay shows through (white inside, black outside: an alpha mask)
  mask: `<div style="position:absolute;inset:0;background:#000"></div><div class="frame" style="background:#fff"></div>`,
  // the cream rim and brown outline around the gameplay, drawn over it
  ring: `<div class="ring"></div>`,
  // the same pair for a section with a phone clip beside the desktop one
  mask2: `<div style="position:absolute;inset:0;background:#000"></div>
    <div style="position:absolute;left:${LEFT.x}px;top:${LEFT.y}px;width:${LEFT.w}px;height:${LEFT.h}px;border-radius:${LEFT.r}px;background:#fff"></div>
    <div style="position:absolute;left:${PHONE.x}px;top:${PHONE.y}px;width:${PHONE.w}px;height:${PHONE.h}px;border-radius:${PHONE.r}px;background:#fff"></div>`,
  ring2: `<div class="ring" style="left:${LEFT.x - 10}px"></div>
    <div style="position:absolute;left:${PHONE.x - 14}px;top:${PHONE.y - 14}px;width:${PHONE.w + 28}px;height:${PHONE.h + 28}px;border-radius:${PHONE.r + 14}px;box-sizing:border-box;
      border:14px solid #1d1410;box-shadow:0 0 0 5px #6b2f12,0 14px 0 5px #6b2f12,0 30px 60px rgba(60,28,8,0.35)"></div>
    <div style="position:absolute;left:${PHONE.x + PHONE.w / 2 - 60}px;top:${PHONE.y + 10}px;width:120px;height:30px;border-radius:15px;background:#1d1410"></div>`,
  open: `<div class="bg"><div class="rays"></div></div>
    <img class="granny" src="${file('src/client/farm/img/granny-cheer.webp')}" style="left:110px;bottom:-260px;height:900px;filter:drop-shadow(0 16px 20px rgba(90,30,8,0.4))">
    <div class="logo" style="top:300px;padding-left:360px">Taffy <b>Town</b></div>
    <div class="sub" style="top:610px;padding-left:360px"><span class="pill">A candy farm inside a Reddit post</span></div>`,
};

const captions = {
  'c-play': 'No download. Just tap <b>Play.</b>',
  'c-farm': 'Every Redditor gets their <b>own farm</b>',
  'c-grow': 'Plant. Water. <b>Swipe to pick.</b>',
  'c-vans': 'Fill the vans <b>before they drive off</b>',
  'c-lab': 'Invent <b>your own candy</b>',
  'c-vote': 'Reddit <b>tastes and votes</b>',
  'c-market': 'Sell to other farmers in the <b>Market</b>',
  'c-land': 'Buy land. <b>Grow more.</b>',
  'c-rush': 'The <b>Daily Rush:</b> same vans for everyone',
};
for (const [k, v] of Object.entries(captions)) pages[k] = `<div class="t fit" style="top:58px">${v}</div>`;

// the twist, on its own
pages.twist = `<div class="bg"><div class="rays"></div></div>
  <img src="${file('src/client/farm/img/icons/lab.webp')}" style="position:absolute;left:50%;top:170px;width:300px;translate:-50% 0;filter:drop-shadow(0 14px 18px rgba(90,30,8,0.35))">
  <div class="t" style="top:560px;font-size:120px">But here's <b>the twist…</b></div>`;
// the day's post, named after the winner
pages.name = `<div class="bg"><div class="rays"></div></div>
  <div class="t fit" style="top:150px">Your candy. Your name. <b>On every farm.</b></div>
  <img src="file://${join(out, 'title-crop.png')}" style="position:absolute;left:50%;top:400px;width:1600px;translate:-50% 0;border-radius:26px;border:8px solid #fff8ea;box-shadow:0 0 0 5px #6b2f12,0 14px 0 5px #6b2f12,0 30px 60px rgba(60,28,8,0.35)">
  <div class="sub" style="top:680px"><span class="pill">The winner names the day's post, and earns royalties</span></div>`;
// the end card
pages.close = `<div class="bg"><div class="rays"></div></div>
  <img class="granny" src="${file('src/client/farm/img/granny-cheer.webp')}" style="left:60px;bottom:-200px;height:720px;filter:drop-shadow(0 16px 20px rgba(90,30,8,0.4))">
  <div class="logo" style="top:190px;padding-left:560px;font-size:200px">Taffy <b>Town</b></div>
  <div class="t" style="top:470px;padding-left:560px;font-size:68px">Grow it. Invent it. <b>Let Reddit taste it.</b></div>
  <div class="sub" style="top:640px;padding-left:560px"><span class="pill" style="font-size:62px">Play on r/TaffyTown</span></div>`;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, body] of Object.entries(pages)) {
  // From a file of its own, so the page may load the game's fonts and pictures from disk.
  const tmp = join(out, '_card.html');
  writeFileSync(tmp, `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`);
  await page.goto('file://' + tmp, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
  // A caption too wide for the screen gets smaller until it fits.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('.fit')) {
      let size = parseFloat(getComputedStyle(el).fontSize);
      el.style.left = 'auto'; el.style.right = 'auto'; el.style.width = 'max-content';
      while (el.scrollWidth > 1780 && size > 40) el.style.fontSize = `${(size -= 2)}px`;
      el.style.left = '50%'; el.style.translate = '-50% 0';
    }
  });
  await page.screenshot({ path: join(out, `${name}.png`), omitBackground: name !== 'mask' });
  console.log('card', name);
}
await browser.close();
