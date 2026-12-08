// A whole Candy Lab day against the local server, in a real (headless) Chrome:
//   today     alice, bob and carol each make a candy in the Lab; they vote; the taste test shows the counts
//   7 pm ET   the clock is moved past the close (the local server's skew); the daily job makes the post
//   tomorrow  the winner is the Candy of the Day: the post's title, the pinned comment, the feed card, every
//             farm's free seeds and Seeds tile, the New plot picker, the Lab's "today" strip, royalties
//   node day.mjs [port]   writes pictures to runs/day/ and prints what it checked
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = process.argv[2] ?? '5211';
const base = `http://localhost:${PORT}`;
const out = join(dirname(fileURLToPath(import.meta.url)), 'runs', 'day');
mkdirSync(out, { recursive: true });
const DAY = 86_400;
const problems = [];
const ok = (cond, what) => {
  console.log(`${cond ? 'ok ' : 'BAD'} ${what}`);
  if (!cond) problems.push(what);
};
const api = async (path, user, skew = 0, body) => {
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${base}${path}${sep}_u=${user}&_skew=${skew}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  return res.json();
};

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const open = async (url, size = { width: 724, height: 596 }) => {
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  await page.goto(`${base}${url}`);
  return page;
};

// ---- today: three players make candies and vote
const RECIPES = {
  alice: ['Lollipop', 'Gumdrop', 'Jelly bean'],
  bob: ['Rock candy', 'Cotton candy'],
  carol: ['Chocolate', 'Marshmallow', 'Candy cane'],
};
for (const [user, mix] of Object.entries(RECIPES)) {
  const page = await open(`/game.html?u=${user}&sheet=lab`);
  await page.waitForSelector('.lb', { timeout: 30000 });
  await page.waitForTimeout(2000);
  for (const c of mix) await page.click(`button[aria-label="Drop in ${c}"]`, { force: true });
  await page.click('.lb-mix', { force: true });
  await page.waitForTimeout(3600);
  // A pattern and a colour of their own, so no two are the same candy.
  await page.click('.lb-parts button:nth-child(2)', { force: true });
  await page.click(`.lb-pat:nth-child(${1 + Object.keys(RECIPES).indexOf(user)})`, { force: true });
  await page.click('.lb-enter', { force: true });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: join(out, `1-${user}-entered.png`) });
  const mine = await page.$('.lb-card.mine');
  ok(!!mine, `${user}: their candy is in the taste test`);
  await page.close();
}
let lab = await api('/api/lab', 'alice');
ok(lab.entries.length === 6, `six entries today (Granny's three and three players): ${lab.entries.length}`);
const names = Object.fromEntries(lab.entries.filter((e) => !e.house).map((e) => [e.by, e.id]));
// Votes: bob's candy gets the most.
for (const [voter, picks] of [
  ['alice', ['bob', 'carol']],
  ['carol', ['bob', 'alice']],
  ['dave', ['bob']],
  ['bob', ['carol']],
]) {
  for (const who of picks) {
    const r = await api('/api/lab/vote', voter, 0, { id: names[who] });
    ok(r.ok, `${voter} votes for ${who}'s candy: ${r.msg}`);
  }
}
const self = await api('/api/lab/vote', 'alice', 0, { id: names.alice });
ok(!self.ok, `alice cannot vote for her own: ${self.msg}`);
lab = await api('/api/lab', 'alice');
const bobs = lab.entries.find((e) => e.by === 'bob');
ok(bobs?.votes === 3, `bob's candy has 3 votes: ${bobs?.votes}`);
{
  const page = await open('/game.html?u=alice&sheet=lab', { width: 375, height: 596 });
  await page.waitForSelector('.lb', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.click('.lb-tabs .mk-tab:nth-child(2)', { force: true });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(out, '2-taste-test-phone.png'), fullPage: false });
  const pill = await page.textContent('.lb-pill.clock');
  ok(/Closes in/.test(pill ?? ''), `the countdown shows: "${pill}"`);
  await page.close();
}

// ---- 7 pm Eastern passes: the daily job runs, the post is made
const lateVote = await api('/api/lab/vote', 'erin', DAY, { id: names.bob });
ok(!lateVote.ok, `a vote after the close does not count: ${lateVote.msg}`);
const job = await fetch(`${base}/internal/scheduler/daily-post?_skew=${DAY}`, { method: 'POST' });
ok(job.ok, 'the daily job ran');
const posts = await (await fetch(`${base}/local/posts`)).json();
const post = posts[posts.length - 1];
ok(/Day \d+: .* by u\/bob is today's Candy of the Day/.test(post?.title ?? ''), `the post is titled after the winner: "${post?.title}"`);

// ---- tomorrow
const card = await api('/api/farm/card', 'alice', DAY);
ok(card.cotd?.by === 'bob', `the feed card names it: ${JSON.stringify(card.cotd)}`);
const state = await api('/api/farm/state', 'alice', DAY);
ok(state.farm.cotd?.by === 'bob', `alice's farm knows the Candy of the Day: ${state.farm.cotd?.name}`);
// Today's three were never sown, and unsown seeds carry over: tomorrow brings three more.
ok(state.farm.seeds.special === 6, `alice has 6 seeds (3 carried over + 3 new): ${state.farm.seeds.special}`);
ok(state.farm.unlocked.includes('special'), 'it can be sown');
lab = await api('/api/lab', 'alice', DAY);
ok(lab.cotd?.by === 'bob' && lab.entries.length === 3, `the Lab shows it as today's candy and a fresh taste test (${lab.entries.length} entries)`);
ok(lab.hall[0]?.by === 'bob', 'the Hall lists it first');
{
  const page = await open(`/game.html?u=alice&skew=${DAY}`);
  await page.waitForSelector('.cf-menu', { timeout: 30000 });
  await page.waitForTimeout(9000);
  for (let k = 0; k < 4; k++) {
    const b = await page.$('.cf-say-go, .cf-say-skip');
    if (!b) break;
    await b.click();
    await page.waitForTimeout(700);
  }
  await page.click('.cf-menu button:nth-child(1)', { force: true });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(out, '3-seeds-tomorrow.png') });
  const tile = await page.textContent('.cf-tile-day');
  ok(/by u\/bob/.test(tile ?? ''), `the Seeds tile says who invented it: "${(tile ?? '').slice(0, 60)}"`);
  await page.close();
  const splash = await open(`/splash.html?u=alice&skew=${DAY}`);
  await splash.waitForTimeout(3000);
  await splash.screenshot({ path: join(out, '4-card-tomorrow.png') });
  const say = (await splash.textContent('.sp-say'))?.replace(/\s+/g, ' ');
  ok(/Today's candy.*by u\/bob/i.test(say ?? ''), `Granny's bubble on the feed card: "${say}"`);
  await splash.close();
}
// Royalties: carol loads a van with two of bob's candy (put in her jar directly; the rules are the same as growing it).
{
  const farm = (await api('/api/farm/state', 'carol', DAY)).farm;
  const give = await fetch(`${base}/local/give-special?u=carol&_skew=${DAY}`);
  if (give.ok) {
    const now = Date.now() + DAY * 1000;
    const res = await api('/api/farm/act', 'carol', DAY, { actions: [{ t: 'deliver', id: 9900, at: now }] });
    ok(res.rejected === 0, `carol loads a van with the Candy of the Day (pay ${farm.trucks.find?.((t) => t.id === 9900)?.pay ?? '?'} coins)`);
    const bobFarm = (await api('/api/farm/state', 'bob', DAY)).farm;
    ok(bobFarm.sales[0]?.buyer === '#royalty' && bobFarm.sales[0]?.coins === 2, `bob's bell has the royalties: ${JSON.stringify(bobFarm.sales[0])}`);
    const page = await open(`/game.html?u=bob&skew=${DAY}`, { width: 375, height: 596 });
    await page.waitForSelector('.cf-menu', { timeout: 30000 });
    await page.waitForTimeout(9000);
    for (let k = 0; k < 4; k++) {
      const b = await page.$('.cf-say-go, .cf-say-skip');
      if (!b) break;
      await b.click();
      await page.waitForTimeout(700);
    }
    await page.click('.cf-bell', { force: true });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(out, '5-bob-royalties.png') });
    const news = await page.textContent('.cf-news');
    ok(/Royalties/.test(news ?? ''), `the news line: "${(news ?? '').slice(0, 80)}"`);
    await page.close();
  } else ok(false, 'the local helper /local/give-special is missing');
}
// The day after: bob's candy is gone from the farms, leftovers were bought.
{
  const s2 = await api('/api/farm/state', 'carol', 2 * DAY);
  ok(s2.farm.cotd?.by !== 'bob', `two days on, the Candy of the Day is someone else's (${s2.farm.cotd?.by ?? 'none'})`);
}

await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s):\n- ${problems.join('\n- ')}` : '\nall good');
process.exit(problems.length ? 1 : 0);
