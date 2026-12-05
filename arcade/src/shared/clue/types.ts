// Odd Clue Out: the shapes that travel between server and client.
import type { ClueProblem, Role } from './rules';

export type Phase = 'clue' | 'guess' | 'lineup' | 'done';

export type LineupClue = { id: string; text: string };

export type RevealClue = {
  id: string;
  text: string;
  role: Role;
  /** Reddit username, or null when the clue was written by the house. */
  author: string | null;
  /** How many players have judged a line-up containing this clue, and how many accused it. */
  shown: number;
  accused: number;
  picked: boolean;
  hidden: boolean;
  canReport: boolean;
};

export type ScoreLine = { label: string; points: number; pending?: boolean };

export type MyClue = {
  text: string;
  role: Role;
  shown: number;
  accused: number;
  overheard: number;
  leaked: number;
};

export type BoardRow = { name: string; score: number; me: boolean };

export type Award = { title: string; clue: string | null; who: string | null; detail: string };

export type Result = {
  word: string;
  lineup: RevealClue[];
  caught: boolean;
  bluffText: string;
  pickText: string;
  guess: { text: string; ok: boolean } | null;
  myClue: MyClue;
  lines: ScoreLine[];
  total: number;
  /** null for logged-out visitors (they are not on the board). */
  rank: number | null;
  ranked: number;
  board: BoardRow[];
  allTime: BoardRow[];
  awards: Award[];
  commented: boolean;
  suggested: boolean;
};

export type Recap = {
  day: string;
  num: number;
  word: string;
  role: Role;
  clue: string;
  shown: number;
  accused: number;
  total: number;
};

export type ClueState = {
  day: string;
  num: number;
  user: string | null;
  role: Role;
  category: string;
  /** Insiders: always. Bluffers: only once phase is 'done'. */
  word: string | null;
  phase: Phase;
  /** Bluffers only: two honest clues they "overheard" before writing their own. */
  overheard: string[];
  myClue: string | null;
  lineup: LineupClue[] | null;
  result: Result | null;
  me: { streak: number; best: number; plays: number };
  recap: Recap | null;
  today: { players: number; judged: number; caught: number };
  nextInMs: number;
};

export type StateReply = { ok: true; state: ClueState } | { ok: false; problem?: ClueProblem; error: string };

export type Teaser = { num: number; category: string; players: number };
