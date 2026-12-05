// The rules of play, shared by the client (live game) and the server (replaying a submitted game).
import { solve } from './generate';
import type { Move, Puzzle } from './types';
import { evaluate, isSolved } from './wishes';

/** A waiter hint counts as this many moves. */
export const HINT_COST = 3;
export const MAX_LOG = 400;

export type Play = {
  /** guest -> seat id, or -1 while waiting. */
  seatOf: number[];
  moves: number;
  hints: number;
  /** Guests who grumbled at least once. */
  grumbled: boolean[];
  solved: boolean;
  log: Move[];
};

export const newPlay = (p: Puzzle): Play => ({
  seatOf: p.guests.map(() => -1),
  moves: 0,
  hints: 0,
  grumbled: p.guests.map(() => false),
  solved: false,
  log: [],
});

/**
 * Applies one move in place. Dropping on an occupied seat swaps the two guests (the other one
 * goes back to the queue if the mover came from the queue). Returns false for an illegal move.
 */
export const applyMove = (p: Puzzle, play: Play, move: Move): boolean => {
  const [g, s, hint] = move;
  if (play.solved) return false;
  if (!Number.isInteger(g) || !Number.isInteger(s)) return false;
  if (g < 0 || g >= p.guests.length || s < -1 || s >= p.scene.seats.length) return false;
  const from = play.seatOf[g]!;
  if (from === s) return false;
  if (s === -1) {
    play.seatOf[g] = -1; // back to the queue: free
  } else {
    const other = play.seatOf.indexOf(s);
    play.seatOf[g] = s;
    if (other >= 0) play.seatOf[other] = from;
    if (hint) {
      play.hints += 1;
      play.moves += HINT_COST;
    } else {
      play.moves += 1;
    }
  }
  play.log.push(hint ? [g, s, 1] : [g, s]);
  const ev = evaluate(p, play.seatOf);
  ev.guest.forEach((st, i) => {
    if (st === 'bad') play.grumbled[i] = true;
  });
  play.solved = isSolved(p, play.seatOf);
  return true;
};

/** Replays a move log from scratch. Returns null when the log is malformed or contains an illegal move. */
export const replay = (p: Puzzle, log: unknown): Play | null => {
  if (!Array.isArray(log) || log.length > MAX_LOG) return null;
  const play = newPlay(p);
  for (const m of log) {
    if (!Array.isArray(m) || m.length < 2 || m.length > 3) return null;
    const g = Number(m[0]);
    const s = Number(m[1]);
    const move: Move = m[2] ? [g, s, 1] : [g, s];
    if (!applyMove(p, play, move)) return null;
  }
  return play;
};

/** 3 = everyone seated first try, 2 = a few re-seats, 1 = got there in the end. */
export const starsFor = (p: Puzzle, moves: number): number => {
  const par = p.guests.length;
  if (moves <= par) return 3;
  if (moves <= par + Math.max(3, Math.ceil(par / 2))) return 2;
  return 1;
};

export const RATING = ['', 'Got there in the end', 'Smooth service', 'Flawless service'];

/** Lower is better. Moves first, then seconds. */
export const scoreOf = (moves: number, seconds: number): number => moves * 100000 + Math.min(99999, Math.max(0, Math.round(seconds)));

/**
 * Waiter hint: the next placement towards the valid seating closest to what is on the floor now.
 * Returns null when nothing needs to move.
 */
export const hintMove = (p: Puzzle, seatOf: number[]): Move | null => {
  const { solutions } = solve(p, 24);
  const all = solutions.length ? solutions : [p.solution];
  let best = all[0]!;
  let bestAgree = -1;
  for (const sol of all) {
    const agree = sol.filter((s, g) => seatOf[g] === s).length;
    if (agree > bestAgree) {
      bestAgree = agree;
      best = sol;
    }
  }
  const ev = evaluate(p, seatOf);
  const wrong = p.guests.map((g) => g.id).filter((g) => seatOf[g] !== best[g]);
  if (!wrong.length) return null;
  // Fix a grumbling guest first, then a seated one in the wrong place, then someone from the queue.
  const rank = (g: number) => (ev.guest[g] === 'bad' ? 0 : seatOf[g]! >= 0 ? 1 : 2);
  wrong.sort((a, b) => rank(a) - rank(b) || a - b);
  const g = wrong[0]!;
  return [g, best[g]!, 1];
};

export const formatTime = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
