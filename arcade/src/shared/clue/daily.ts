// Which secret word belongs to which day. SERVER-ONLY (imports the word list).
// Deterministic: a post keeps its own word forever, and the list is walked in a seeded
// order with no repeats until every word has been used once.
import { dayNumber, makeRng } from '../core';
import { WORDS, type Secret } from './words';

const ORDER_SEED = 'clue:order:v3';
const orders = new Map<number, number[]>();

/**
 * One full pass through the list. A seeded shuffle, then a greedy pass so that the same
 * category never lands within three days of itself (so a week of posts feels varied).
 */
const orderFor = (cycle: number): number[] => {
  const hit = orders.get(cycle);
  if (hit) return hit;
  const rng = makeRng(`${ORDER_SEED}:${cycle}`);
  const left = rng.shuffle(WORDS.map((_, i) => i));
  const prev = cycle > 0 ? orderFor(cycle - 1) : [];
  const recent: string[] = prev.slice(-2).map((i) => WORDS[i]!.category);
  const out: number[] = [];
  while (left.length) {
    const cats = recent.slice(-2);
    let at = left.findIndex((i) => !cats.includes(WORDS[i]!.category));
    if (at < 0) at = left.findIndex((i) => WORDS[i]!.category !== cats[cats.length - 1]);
    if (at < 0) at = 0;
    const [pick] = left.splice(at, 1);
    out.push(pick!);
    recent.push(WORDS[pick!]!.category);
  }
  orders.set(cycle, out);
  return out;
};

export const secretIndexForDay = (day: string): number => {
  const n = dayNumber(day) - 1;
  const size = WORDS.length;
  const cycle = Math.max(0, Math.floor(n / size));
  const pos = ((n % size) + size) % size;
  return orderFor(cycle)[pos]!;
};

export const secretForDay = (day: string): Secret => WORDS[secretIndexForDay(day)]!;
