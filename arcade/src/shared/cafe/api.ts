// Request/response shapes for /api/cafe, shared by client and server.
import type { Cameo, Move, Species, Trait } from './types';

/** A finished game, as stored. */
export type Result = {
  moves: number;
  seconds: number;
  hints: number;
  stars: number;
  /** guest -> seat at the end. */
  seatOf: number[];
  /** Guests who grumbled at least once. */
  grumbled: number[];
  commented?: boolean;
};

/** What everyone did on this day's puzzle. */
export type Crowd = {
  /** Logged-in players who opened the puzzle / finished it / finished with no re-seats. */
  started: number;
  solved: number;
  flawless: number;
  avgMoves: number;
  /** Per guest index: how many finishers had this guest grumble at them. */
  grumbles: number[];
  /** Share of other finishers this result beat (0..100), or null when there is nobody to compare with. */
  beat: number | null;
};

export type Streak = { current: number; best: number; total: number };

export type StateResponse = {
  user: string | null;
  day: string;
  cameos: Cameo[];
  result: Result | null;
  streak: Streak;
  crowd: Crowd;
  /** The guest this player sent in most recently, if any. */
  myGuest: Cameo | null;
};

/** For the inline feed card. Read-only. */
export type CardResponse = {
  user: string | null;
  result: { stars: number; moves: number; seconds: number } | null;
  streak: number;
  /** Players who have solved today's puzzle. */
  solved: number;
};

export type SolveRequest = { log: Move[]; seconds: number };
export type SolveResponse = { ok: true; recorded: boolean; result: Result; streak: Streak; crowd: Crowd } | { ok: false; error: string };

export type GuestRequest = { name: string; species: Species; tint: number; acc: number; trait: Trait };
export type GuestResponse = { ok: true; guest: Cameo; arrives: string } | { ok: false; error: string };

export type CommentRequest = { note?: string };
export type CommentResponse = { ok: boolean; error?: string };

/** Leaderboards: each category is a fun cafe role. Lower is better for time, moves and first. */
export type BoardCatId = 'time' | 'moves' | 'first' | 'streak';
export const ROLES: Record<BoardCatId, { title: string; emoji: string; blurb: string }> = {
  time: { title: 'Speedy Server', emoji: '⚡', blurb: 'fastest to seat everyone' },
  moves: { title: 'Perfect Host', emoji: '🎩', blurb: 'fewest moves' },
  first: { title: 'Opening Shift', emoji: '☀️', blurb: 'first to finish' },
  streak: { title: 'House Regular', emoji: '🔥', blurb: 'longest daily streak' },
};
export type BoardEntry = { name: string; value: number };
export type BoardCat = { id: BoardCatId; top: BoardEntry[]; mine: { rank: number; value: number } | null };
export type BoardResponse = { day: string; players: number; cats: BoardCat[]; milestones: BoardEntry[] };
