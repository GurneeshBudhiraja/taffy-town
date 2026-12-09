// A picture of any local page (no game start-up wait): node page.mjs "<url>" <w> <h> <out.png> [waitMs]
import { chromium } from 'playwright-core';
const [url, w, h, out, wait = '3500'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2 });
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(url);
await p.waitForTimeout(Number(wait));
await p.screenshot({ path: out });
await b.close();
