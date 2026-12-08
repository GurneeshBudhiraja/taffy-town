// The Candy Lab: Redditors invent candies, the town votes in the taste test, and the winner becomes
// the next day's Candy of the Day on every farm. Pure rules shared by the client and the server.
//
// A contest runs for one UTC day. It closes at 00:00 UTC (7 pm Eastern, 4 pm Pacific): a candy entered
// or a vote cast after that goes into the next day's contest. The winner of day D's contest is the
// Candy of the Day on day D + 1.
import { addDays, makeRng } from '../core';
import { GROWN_IDS, type CandyId } from './candies';

/** How the candy's two colours are laid on it. */
export const PATTERNS = ['solid', 'stripes', 'dots', 'swirl'] as const;
export type Pattern = (typeof PATTERNS)[number];

/**
 * Names are built from three word lists instead of typed, so every name is safe for a young player
 * and no moderation is needed.
 */
export const NAME_WORDS = [
  ['Fizzy', 'Sparkle', 'Sunny', 'Giggle', 'Bubble', 'Cosmic', 'Velvet', 'Zappy', 'Snowy', 'Rainbow', 'Dreamy', 'Crunchy', 'Wobbly', 'Tangy', 'Frosty', 'Jolly', 'Sleepy', 'Mighty'],
  ['Moon', 'Berry', 'Cloud', 'Comet', 'Puff', 'Swirl', 'Twist', 'Crystal', 'Blossom', 'Thunder', 'Pebble', 'Dragon', 'Unicorn', 'Rocket', 'Ocean', 'Lemon', 'Cherry', 'Mango'],
  ['Drops', 'Pops', 'Bites', 'Chews', 'Gems', 'Swirls', 'Twists', 'Puffs', 'Crunch', 'Fizz', 'Bombs', 'Sticks', 'Hearts', 'Stars', 'Bears', 'Rings'],
] as const;

/** The candy colour swatches; any other colour can be picked too. */
export const SWATCHES = ['#ff5c8a', '#e8384f', '#ff8a00', '#ffd400', '#43c06d', '#29c3e0', '#7cc8ff', '#8a5cf6', '#f4d7e6', '#ffffff', '#8b5a3c', '#3a2b3f'];

/**
 * What a player puts together. mix is one to three candies in the order they went into the beaker:
 * the 1st gives the holder and main top, the 2nd its top stacked smaller on the first, the 3rd a finish.
 */
export type Recipe = {
  mix: CandyId[];
  colors: [string, string];
  pattern: Pattern;
  /** Indices into NAME_WORDS, one per list. */
  name: [number, number, number];
};

export type Invention = {
  id: string;
  /** The inventor's username; Granny's entries say 'Granny Taffy' and are marked house. */
  by: string;
  house?: boolean;
  /** The contest day it was entered in (UTC). */
  day: string;
  recipe: Recipe;
  votes: number;
  at: number;
  /** Set on a winner: the day it was the Candy of the Day. */
  won?: string;
};

/** Votes each player has in a day's taste test. */
export const VOTES_PER_DAY = 3;
/** Royalties: the inventor earns this for every crate of their candy anyone delivers, up to the cap a day. */
export const ROYALTY_PER_CRATE = 1;
export const ROYALTY_CAP = 200;
/** Free seeds of the Candy of the Day every farm gets on that day. */
export const DAY_SEEDS = 3;
export const GRANNY = 'Granny Taffy';

export const nameOf = (r: Recipe): string => r.name.map((n, i) => NAME_WORDS[i]![n] ?? '').join(' ');

const HEX = /^#[0-9a-f]{6}$/;

/** Checks and cleans a recipe from the client; null when it is not a valid one. */
export const cleanRecipe = (x: unknown): Recipe | null => {
  if (!x || typeof x !== 'object') return null;
  const r = x as Partial<Recipe>;
  if (!Array.isArray(r.mix) || r.mix.length < 1 || r.mix.length > 3) return null;
  if (!r.mix.every((c) => (GROWN_IDS as string[]).includes(c))) return null;
  if (!Array.isArray(r.colors) || r.colors.length !== 2) return null;
  const colors = r.colors.map((c) => (typeof c === 'string' ? c.toLowerCase() : ''));
  if (!colors.every((c) => HEX.test(c))) return null;
  if (!PATTERNS.includes(r.pattern as Pattern)) return null;
  if (!Array.isArray(r.name) || r.name.length !== 3) return null;
  if (!r.name.every((n, i) => Number.isInteger(n) && n >= 0 && n < NAME_WORDS[i]!.length)) return null;
  return { mix: [...r.mix], colors: [colors[0]!, colors[1]!], pattern: r.pattern as Pattern, name: [r.name[0]!, r.name[1]!, r.name[2]!] };
};

/** Two recipes make the same candy (same mix in the same order, colours, pattern); the name does not count. */
export const sameCandy = (a: Recipe, b: Recipe): boolean =>
  a.mix.join() === b.mix.join() && a.colors.join() === b.colors.join() && a.pattern === b.pattern;

/** A random recipe: Granny's daily entries, and the Mystery Mix from whatever was thrown in. */
export const randomRecipe = (seed: string, from: CandyId[] = GROWN_IDS): Recipe => {
  const rng = makeRng(seed);
  const pool = from.length ? from : GROWN_IDS;
  const n = Math.min(pool.length >= 3 ? rng.int(2, 3) : pool.length, 3);
  const mix: CandyId[] = [];
  for (let k = 0; k < n; k++) mix.push(rng.pick(pool));
  const a = rng.pick(SWATCHES);
  let b = rng.pick(SWATCHES);
  if (b === a) b = SWATCHES[(SWATCHES.indexOf(a) + 4) % SWATCHES.length]!;
  return {
    mix,
    colors: [a, b],
    pattern: rng.pick(PATTERNS),
    name: [rng.int(0, NAME_WORDS[0].length - 1), rng.int(0, NAME_WORDS[1].length - 1), rng.int(0, NAME_WORDS[2].length - 1)],
  };
};

/** Granny enters three candies of her own every day, so the taste test is never empty. */
export const grannyEntries = (day: string): Invention[] =>
  [0, 1, 2].map((k) => ({ id: `g${k}`, by: GRANNY, house: true, day, recipe: randomRecipe(`granny:${day}:${k}`), votes: 0, at: 0 }));

/**
 * The winner of a contest: most votes; a player's candy beats Granny's on a tie, then the earlier entry.
 * With no entries at all there is no winner.
 */
export const pickWinner = (entries: Invention[]): Invention | null => {
  const sorted = [...entries].sort((a, b) => b.votes - a.votes || Number(!!a.house) - Number(!!b.house) || a.at - b.at || a.id.localeCompare(b.id));
  return sorted[0] ?? null;
};

/** The day whose contest is open at this moment, and when it closes (ms). */
export const contestNow = (now: number): { day: string; closesAt: number } => {
  const day = new Date(now).toISOString().slice(0, 10);
  return { day, closesAt: Date.parse(`${addDays(day, 1)}T00:00:00Z`) };
};

/** The contest whose winner is the Candy of the Day on this day. */
export const contestFor = (day: string): string => addDays(day, -1);
