// Test data for trying the town features on the TEST subreddit only (never on the public one): a few
// clearly-named test players with Lab entries and votes, stalls in the market, Daily Rush results, a sale
// from your stall, the town's weekly counter, and today's Candy of the Day made yours so its royalties
// can be tried. Your own farm's progress is left alone, apart from five seeds of the Candy of the Day.
// Run from the subreddit menu as a moderator: "Taffy Town: load test data". Once a day; again does nothing.
import { addDays, dayNumber, todayUTC } from '../shared/core';
import type { CandyId } from '../shared/farm/candies';
import { contestNow, type Invention, type Recipe } from '../shared/farm/lab';
import { type Sale } from '../shared/farm/market';
import { bumpWeek, inboxKey, prepareFarm, salesKey, saveFarm } from './farm';
import type { Services } from './services';

/** Where test data may be loaded: the test subreddit, and the local test server. */
export const TEST_SUBREDDITS = ['test_hack_26_dev2', 'local_dev'];

const R = (mix: CandyId[], a: string, b: string, pattern: Recipe['pattern'], name: [number, number, number]): Recipe => ({ mix, colors: [a, b], pattern, name });

export const loadTestData = async (svc: Services, user: string): Promise<string> => {
  if (!TEST_SUBREDDITS.includes(svc.subreddit())) return 'Test data is only for the test subreddit';
  const now = svc.now().getTime();
  const day = todayUTC(new Date(now));
  const mark = `testdata:${day}`;
  if (await svc.kv.get(mark)) return 'Test data is already loaded today';
  await svc.kv.set(mark, '1');
  const kv = svc.kv;

  // ---- the Lab: four test players' candies in today's taste test, with some votes
  const { day: contest } = contestNow(now);
  const entries: [string, Recipe, number][] = [
    ['test_maple', R(['cotton', 'gumdrop', 'jellybean'], '#7cc8ff', '#ffffff', 'dots', [9, 2, 6]), 4],
    ['test_fudge', R(['choco', 'marsh'], '#8b5a3c', '#f4d7e6', 'swirl', [11, 17, 2]), 2],
    ['test_sprinkles', R(['lollipop', 'rock', 'cane'], '#ffd400', '#e8384f', 'stripes', [0, 13, 9]), 1],
    ['test_toffee', R(['caramel', 'licorice'], '#ff8a00', '#3a2b3f', 'solid', [15, 16, 13]), 0],
  ];
  for (const [by, recipe, votes] of entries) {
    const id = `p${await kv.incrBy('lab:seq', 1)}`;
    const inv: Invention = { id, by, day: contest, recipe, votes: 0, at: now - 3_600_000 };
    await kv.hSet(`lab:e:${contest}`, { [id]: JSON.stringify(inv) });
    await kv.hSet(`lab:by:${contest}`, { [by]: id });
    if (votes) await kv.zIncrBy(`lab:v:${contest}`, id, votes);
  }

  // ---- today's Candy of the Day is yours (so you can grow it, load a van, and see your own royalty),
  // and two test players' candies are past winners in the Hall
  const yours: Invention = { id: 'test-yours', by: user, day: addDays(day, -1), recipe: R(['lollipop', 'gumdrop', 'jellybean'], '#ff5c8a', '#ffffff', 'stripes', [0, 0, 0]), votes: 7, at: now - 86_400_000, won: day };
  await kv.set(`lab:win:${day}`, JSON.stringify(yours));
  await kv.zAdd('lab:hall', { member: day, score: dayNumber(day) });
  const past: [number, Invention][] = [
    [-1, { id: 'test-past-1', by: 'test_maple', day: addDays(day, -2), recipe: R(['cotton', 'lollipop'], '#8a5cf6', '#ffffff', 'swirl', [10, 0, 3]), votes: 5, at: now - 2 * 86_400_000, won: addDays(day, -1) }],
    [-2, { id: 'test-past-2', by: 'test_fudge', day: addDays(day, -3), recipe: R(['choco', 'cane'], '#8b5a3c', '#ffffff', 'stripes', [6, 1, 8]), votes: 3, at: now - 3 * 86_400_000, won: addDays(day, -2) }],
  ];
  for (const [d, inv] of past) {
    const k = addDays(day, d);
    if (!(await kv.get(`lab:win:${k}`))) {
      await kv.set(`lab:win:${k}`, JSON.stringify(inv));
      await kv.zAdd('lab:hall', { member: k, score: dayNumber(k) });
    }
  }

  // ---- the market: four test stalls
  const stalls: [string, CandyId, number, number][] = [
    ['test_maple', 'gumdrop', 4, 7],
    ['test_maple', 'lollipop', 3, 5],
    ['test_fudge', 'cane', 5, 10],
    ['test_fudge', 'jellybean', 2, 14],
    ['test_sprinkles', 'cotton', 3, 17],
    ['test_toffee', 'choco', 2, 22],
  ];
  for (const [seller, c, q, price] of stalls) {
    const id = String(await kv.incrBy('lstseq', 1));
    await kv.hSet(`lst:${id}`, { seller, c, q: String(q), price: String(price) });
    await kv.zAdd(`mkt:${c}`, { member: id, score: price + Number(id) / 1e9 });
    await kv.hSet(`stall:${seller}`, { [id]: '1' });
  }

  // ---- a sale from your stall (news in the bell, coins in your jar)
  const sale: Sale = { at: now - 60_000, buyer: 'test_maple', c: 'lollipop', q: 3, coins: 15 };
  await kv.hSet(salesKey(user), { [`${sale.at}-test`]: JSON.stringify(sale) });
  await kv.hIncrBy(inboxKey(user), 'coins', sale.coins);

  // ---- the Daily Rush: four test players on today's board, and the town counter
  for (const [name, trucks, coins] of [
    ['test_maple', 11, 260],
    ['test_fudge', 9, 214],
    ['test_sprinkles', 6, 150],
    ['test_toffee', 3, 71],
  ] as const) {
    await kv.zAdd(`rushboard:${day}`, { member: `${name}|${trucks}`, score: coins + trucks / 1000 });
    await kv.hIncrBy(`rushtown:${day}`, 'players', 1);
    await kv.hIncrBy(`rushtown:${day}`, 'trucks', trucks);
  }

  // ---- the town's week: a good start on the 200 vans
  await bumpWeek(svc, day, 64);

  // ---- five seeds of the Candy of the Day on your farm, to grow it now
  const f = await prepareFarm(svc, user, now);
  f.seeds.special = (f.seeds.special ?? 0) + 5;
  if (!f.unlocked.includes('special')) f.unlocked.push('special');
  await saveFarm(svc, user, f);

  return 'Test data loaded: 4 test candies to vote on, today\'s Candy of the Day is yours (+5 seeds), 6 test stalls, a sale in your bell, 4 Rush scores';
};
