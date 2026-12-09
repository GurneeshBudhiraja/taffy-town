// A ready-made farm for comparing looks side by side (local only, never on Reddit).
import { CANDIES } from '../../shared/farm/candies';
import { nextLot } from '../../shared/farm/land';
import { newFarm, type Farm } from '../../shared/farm/rules';

export const demoFarm = (now: number, full = false, plots = 0): Farm => {
  const f = newFarm('demo', now);
  f.coins = 186;
  f.xp = 26;
  f.unlocked = ['lollipop', 'gumdrop', 'cane', 'jellybean'];
  f.seeds = { lollipop: 8, gumdrop: 5, cane: 4, jellybean: 3 };
  f.pantry = { gumdrop: 3, cane: 1 };
  f.fert = 2;
  f.plots = [
    { x: 0, y: 0, candy: 'lollipop', stage: 'growing', readyAt: now - 1000 },
    { x: 1, y: 0, candy: 'lollipop', stage: 'growing', readyAt: now - 1000 },
    { x: 2, y: 0, candy: 'cane', stage: 'growing', readyAt: now + 22_000 },
    { x: 0, y: 1, candy: 'gumdrop', stage: 'dry' },
    { x: 1, y: 1, candy: 'gumdrop', stage: 'growing', readyAt: now + 6_000 },
    { x: 2, y: 1, candy: 'jellybean', stage: 'empty' },
  ];
  f.basket = [];
  f.trucks = [
    { id: 7, items: [{ c: 'lollipop', q: 2 }], pay: 10, wait: 70, waitMax: 90 },
    { id: 8, items: [{ c: 'gumdrop', q: 3 }, { c: 'cane', q: 1 }], pay: 34, wait: 40, waitMax: 120 },
    { id: 9, items: [{ c: 'jellybean', q: 2 }], pay: 30, wait: 12, waitMax: 100 },
  ];
  f.cotd = { day: '2026-12-08', name: 'Fizzy Moon Drops', by: 'maplesyrup', recipe: { mix: ['lollipop', 'gumdrop', 'jellybean'], colors: ['#ff5c8a', '#ffffff'], pattern: 'stripes', name: [0, 0, 0] } };
  f.unlocked.push('special');
  f.seeds.special = 3;
  f.pantry.special = 1;
  f.plots.push({ x: 0, y: 2, candy: 'special', stage: 'growing', readyAt: now - 1000 }, { x: 1, y: 2, candy: 'special', stage: 'growing', readyAt: now + 25_000 });
  f.trucks.push({ id: 10, items: [{ c: 'special', q: 2 }], pay: 56, wait: 80, waitMax: 120 });
  f.truckSeq = 10;
  f.nextTruckAt = now + 30_000;
  f.unread = 2;
  f.unread = 4;
  f.sales = [
    { at: now - 40_000, buyer: 'maplesyrup', c: 'gumdrop', q: 2, coins: 14 },
    { at: now - 400_000, buyer: 'a_very_long_reddit_username', c: 'cane', q: 5, coins: 60 },
    { at: now - 900_000, buyer: 'toffeeking', c: 'lollipop', q: 3, coins: 12 },
    { at: now - 5_400_000, buyer: 'sourpatch', c: 'jellybean', q: 1, coins: 16 },
    { at: now - 30_000_000, buyer: 'fudge_fan', c: 'gumdrop', q: 4, coins: 28 },
    { at: now - 100_000_000, buyer: 'mintleaf', c: 'lollipop', q: 2, coins: 8 },
  ];
  if (full) {
    // Everything a long-running farm could have: every candy unlocked, seeds and a pantry jar for each.
    f.xp = 100_000;
    f.coins = 12_480;
    f.unlocked = CANDIES.map((c) => c.id);
    f.seeds = Object.fromEntries(CANDIES.map((c, k) => [c.id, k === 3 ? 0 : 3 + k * 7]));
    f.pantry = Object.fromEntries(CANDIES.map((c, k) => [c.id, 2 + k * 13]));
    f.fert = 12;
    // A busy road late in the game: six vans, orders of up to three candies, some ready, some not.
    f.pantry.licorice = 0;
    f.trucks = [
      { id: 21, items: [{ c: 'lollipop', q: 3 }, { c: 'choco', q: 2 }, { c: 'marsh', q: 1 }], pay: 112, wait: 200, waitMax: 220 },
      { id: 22, items: [{ c: 'licorice', q: 2 }, { c: 'cane', q: 3 }, { c: 'rock', q: 1 }], pay: 201, wait: 120, waitMax: 300 },
      { id: 23, items: [{ c: 'gumdrop', q: 4 }, { c: 'jellybean', q: 2 }], pay: 60, wait: 30, waitMax: 140 },
      { id: 24, items: [{ c: 'caramel', q: 1 }, { c: 'cotton', q: 3 }, { c: 'licorice', q: 2 }], pay: 244, wait: 300, waitMax: 400 },
      { id: 25, items: [{ c: 'licorice', q: 1 }], pay: 50, wait: 14, waitMax: 150 },
      { id: 26, items: [{ c: 'rock', q: 2 }, { c: 'marsh', q: 2 }, { c: 'choco', q: 2 }], pay: 238, wait: 380, waitMax: 400 },
    ];
    f.truckSeq = 26;
    f.stats.delivered = 120;
    // The Candy of the Day is still there: its seeds, a jar, and a van that wants two.
    f.unlocked.push('special');
    f.seeds.special = 3;
    f.pantry.special = 1;
    f.trucks.push({ id: 27, items: [{ c: 'special', q: 2 }, { c: 'gumdrop', q: 1 }], pay: 62, wait: 90, waitMax: 120 });
    f.truckSeq = 27;
  }
  if (plots > 0) {
    // A farm of any size, grown one plot at a time the way a player's would be (game.html?demo&plots=18).
    f.plots = newFarm('demo', now).plots;
    // A farm this size has loaded vans before: Granny's first tour is over and land can be bought.
    f.stats.delivered = 12;
    // Level 4 with coins in hand: cotton candy can be unlocked, so the Seeds badge and glow show.
    f.xp = 40;
    while (f.plots.length < plots) {
      const lot = nextLot(f.plots);
      if (!lot) break;
      const k = f.plots.length;
      const c = f.unlocked[k % f.unlocked.length]!;
      f.plots.push(k % 3 === 0 ? { ...lot, candy: c, stage: 'empty' } : { ...lot, candy: c, stage: 'growing', readyAt: now + (k % 3 === 1 ? -1000 : 40_000 + k * 3000) });
    }
  }
  return f;
};
