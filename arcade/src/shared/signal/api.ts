import type { Placement } from './signal';

export type SignalMe = { name: string | null; streak: number; bestStreak: number; plays: number; perfects: number };

export type SignalResults = {
  score: number;
  best: number;
  /** What the landlord's quick setup scores (a house benchmark). */
  house: number;
  bestPlacement: Placement;
  pct: number;
  stars: number;
  /** Players who have gone live on this flat (including me, if recorded). */
  players: number;
  /** Share of other players I beat, 0..100. Null when I am the only one. */
  beat: number | null;
  perfects: number;
  rank: number | null;
  /** cell -> how many transmitters players put there. */
  heat: Record<string, number>;
  top: { name: string; score: number }[];
};

export type CommunityFlat = { postId: string; name: string; author: string };

export type SignalState = {
  day: string;
  dayNo: number;
  custom: string | null;
  /** Who made this flat, for player-made posts. */
  author: string | null;
  isDaily: boolean;
  /** Scores needed for one and two stars. */
  targets: { one: number; two: number };
  me: SignalMe;
  /** My locked-in placement, if I have gone live on this flat. */
  placement: Placement | null;
  results: SignalResults | null;
  /** Recent player-made flats to try next. */
  community: CommunityFlat[];
  /** Yesterday's daily, for a line of continuity. Null if nobody played. */
  yesterday: { players: number; perfects: number } | null;
  subreddit: string;
};

export type SubmitBody = { placement: Placement };
export type SubmitResponse = { ok: true; me: SignalMe; results: SignalResults } | { ok: false; error: string };
export type CommentBody = { note?: string };
export type PublishBody = { custom: string };
