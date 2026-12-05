// Request/response shapes shared by the paint client and server.
import type { Level } from './sim';

export type PuzzleKind = 'daily' | 'community' | 'house';

export type Puzzle = {
  key: string; // opaque: drawing id + difficulty. Sent back with /solve, /like etc.
  id: string;
  cells: string;
  title: string;
  artist: string | null; // null = a house drawing
  kind: PuzzleKind;
  diff: number;
  day: string | null; // set for dailies
  dayNum: number | null;
  mine: boolean;
};

export type Result = { sends: number; par: number; stars: number; undos: number; ms: number; opening: string };

export type Stats = {
  solves: number;
  stars: [number, number, number]; // how many solvers got 1, 2, 3 stars
  avgSends: number | null;
  likes: number;
  beat: number | null; // % of other solvers who needed more sends than me
};

export type Me = { name: string | null; streak: number; best: number; solved: number; drawn: number };

export type StateResp = {
  puzzle: Puzzle;
  level: Level;
  result: Result | null;
  stats: Stats;
  liked: boolean;
  me: Me;
  today: string;
};

export type SolveResp = { ok: true; result: Result; stats: Stats; me: Me; improved: boolean } | { ok: false; error: string };

export type Tile = {
  id: string;
  cells: string;
  title: string;
  artist: string | null;
  kind: PuzzleKind;
  likes: number;
  solves: number;
  myStars: number; // 0 = not solved by me yet
  mine: boolean;
};

export type CommunityResp = { fresh: Tile[]; top: Tile[]; house: Tile[]; mine: Tile[] };

export type DrawingResp = { ok: true; id: string; carts: number; already: boolean } | { ok: false; error: string };
export type LikeResp = { ok: boolean; liked: boolean; likes: number };
export type SimpleResp = { ok: boolean; error?: string; text?: string; url?: string };
