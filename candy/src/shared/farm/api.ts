// Request and response shapes for the farm's API.
import type { Farm, Stamped } from './rules';
import type { CandyId } from './candies';
import type { Listing } from './market';
import type { Invention } from './lab';

export type FarmResponse = {
  user: string;
  /** Server time when the response was made (ms), so the client can line its clock up. */
  now: number;
  farm: Farm;
  /** True when the basket was put away because the player had left. */
  away?: boolean;
  /** What happened while the player was gone (sent when they were away a few minutes or more). */
  back?: AwaySummary;
  /** How many of the sent actions the server refused (the client then takes the server's copy). */
  rejected?: number;
};

export type ActRequest = { actions: Stamped[] };


export type MarketList = { c: CandyId; today: number; listings: Listing[] };
export type MyStall = { listings: Listing[] };
export type MarketOp = FarmResponse & { ok: boolean; msg: string };

export type AwaySummary = {
  /** Minutes since the player last did anything. */
  mins: number;
  trucksIn: number;
  trucksLeft: number;
  /** Plots ripe and waiting now. */
  ripe: number;
  /** Candy other players bought from your stall, and the coins it made. */
  sold: number;
  earned: number;
  /** Coins from the Co-op buying yesterday's leftover Candy of the Day, and from royalties. */
  coop?: number;
  royalty?: number;
  stored: boolean;
  /** Neighbours who watered plots here while you were away. */
  helpers?: string[];
  helped?: number;
};

/** Everything the Candy Lab shows. */
export type LabState = {
  /** Server time (ms). */
  now: number;
  /** The contest open now, and when it closes (ms). */
  day: string;
  closesAt: number;
  /** Today's Candy of the Day (yesterday's winner), if there is one. */
  cotd: Invention | null;
  /** Today's entries, Granny's included, most votes first. */
  entries: Invention[];
  /** Your own entry today, if you made one. */
  mine: string | null;
  /** The entries you voted for today. */
  voted: string[];
  votesLeft: number;
  /** Past winners, newest first. */
  hall: Invention[];
  /** False for a logged-out visitor: they can look but not enter or vote. */
  canPlay: boolean;
  /** Set by the client: when it got this answer (ms, its own clock). */
  at?: number;
};
export type LabOp = LabState & { ok: boolean; msg: string };
