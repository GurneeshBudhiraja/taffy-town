import { CANDY, type CandyId } from '../../shared/farm/candies';
import { nextLot } from '../../shared/farm/land';
import { isRipe, type Farm, type Plot } from '../../shared/farm/rules';

/** A candy's name on this farm: the Candy of the Day is called by the name its inventor gave it. */
export const candyName = (f: Farm, c: CandyId): string => (c === 'special' && f.cotd ? f.cotd.name : CANDY[c].name);
/** "3 lollipops", or for an invented candy its own name as given (it may already be plural). */
export const candyCount = (f: Farm, c: CandyId, n: number): string => (c === 'special' ? `${n} ${candyName(f, c)}` : count(n, CANDY[c].name, true));
/** Who a sale came from, for the news. */
export const buyerName = (b: string): string => (b === '#coop' ? 'The Candy Co-op' : b === '#royalty' ? 'Royalties' : `u/${b}`);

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

/** The one piece of locked land that carries the "for sale" sign: the farm grows evenly around its middle. */
export const featuredLand = (f: Farm): { x: number; y: number } | null => nextLot(f.plots);
