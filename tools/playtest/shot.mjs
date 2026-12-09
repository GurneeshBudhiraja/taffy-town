// Takes a picture of one game screen in a real (headless) Chrome.
//   node shot.mjs "<url>" <width> <height> <out.png> [--keep-granny] [--click "<css>"]...
import { chromium } from 'playwright-core';

const [url, w, h, out, ...rest] = process.argv.slice(2);
const keep = rest.includes('--keep-granny');
const clicks = rest.flatMap((a, i) => (a === '--click' ? [rest[i + 1]] : []));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(url);
// The opening screen fades once the farm is ready.
await page.waitForSelector('.cf:not(.entering) .cf-menu, .cf-menu', { timeout: 30000 });
await page.waitForTimeout(9000);
if (!keep) {
  for (let k = 0; k < 4; k++) {
    const b = await page.$('.cf-say-go, .cf-say-skip');
    if (!b) break;
    await b.click();
    await page.waitForTimeout(700);
  }
}
for (const c of clicks) {
  await page.click(c, { force: true });
  await page.waitForTimeout(900);
}
await page.waitForTimeout(1200);
await page.screenshot({ path: out });
await browser.close();
