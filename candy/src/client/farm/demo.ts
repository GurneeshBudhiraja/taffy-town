// A ready-made farm for comparing looks side by side (local only, never on Reddit).
import { newFarm, type Farm } from '../../shared/farm/rules';

export const demoFarm = (now: number): Farm => {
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
  f.basket = [
    { c: 'lollipop', f: 0.9 },
    { c: 'lollipop', f: 0.8 },
  ];
  f.trucks = [
    { id: 7, items: [{ c: 'lollipop', q: 2 }], pay: 10, wait: 70, waitMax: 90 },
    { id: 8, items: [{ c: 'gumdrop', q: 3 }, { c: 'cane', q: 1 }], pay: 34, wait: 40, waitMax: 120 },
    { id: 9, items: [{ c: 'jellybean', q: 2 }], pay: 30, wait: 12, waitMax: 100 },
  ];
  f.truckSeq = 9;
  f.nextTruckAt = now + 30_000;
  f.unread = 2;
  f.sales = [
    { at: now - 120_000, buyer: 'maplesyrup', c: 'gumdrop', q: 2, coins: 14 },
    { at: now - 900_000, buyer: 'toffeeking', c: 'lollipop', q: 3, coins: 12 },
  ];
  return f;
};
