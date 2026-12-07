import { isRipe, type Farm, type Plot } from '../../shared/farm/rules';

export const secs = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`;
};

/** Time left the way builder games write it: "45s", "2m 20s", "1h 5m". */
export const span = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return s % 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s / 60}m`;
  const m = Math.floor((s % 3600) / 60);
  return m ? `${Math.floor(s / 3600)}h ${m}m` : `${Math.floor(s / 3600)}h`;
};

/** What a tap or swipe does to a plot right now. */
export const toolFor = (f: Farm, p: Plot, now: number): 'plant' | 'water' | 'harvest' | null => {
  if (p.stage === 'empty') return (f.seeds[p.candy] ?? 0) > 0 ? 'plant' : null;
  if (p.stage === 'dry') return 'water';
  if (isRipe(p, now)) return 'harvest';
  return null;
};

const PLURAL: Record<string, string> = { 'Cotton candy': 'Cotton candies', 'Rock candy': 'Rock candies', Licorice: 'Licorice twists' };
/** "1 lollipop", "2 lollipops", "3 cotton candies". */
export const count = (n: number, name: string, lower = false): string => {
  const word = n === 1 ? name : (PLURAL[name] ?? `${name}s`);
  return `${n} ${lower ? word.toLowerCase() : word}`;
};

/**
 * The one piece of locked land that carries the "for sale" sign: of the land touching your plots on a
 * side, the one furthest right on screen, so it stays in view and clear of the guide and menu.
 */
export const featuredLand = (f: Farm): { x: number; y: number } | null => {
  const taken = new Set(f.plots.map((p) => `${p.x},${p.y}`));
  let best: { x: number; y: number } | null = null;
  for (const p of f.plots)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const x = p.x + dx;
      const y = p.y + dy;
      if (taken.has(`${x},${y}`)) continue;
      // Prefer land to the right (it shows on the right of the screen, clear of Granny and the menu).
      if (!best || x - y > best.x - best.y || (x - y === best.x - best.y && x > best.x)) best = { x, y };
    }
  return best;
};
