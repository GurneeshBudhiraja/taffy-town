// Request and response shapes for the farm's API.
import type { Farm, Stamped } from './rules';
import type { CandyId } from './candies';
import type { Listing } from './market';

export type FarmResponse = {
  user: string;
  /** Server time when the response was made (ms), so the client can line its clock up. */
  now: number;
  farm: Farm;
  /** True when the basket was put away because the player had left. */
  away?: boolean;
  /** How many of the sent actions the server refused (the client then takes the server's copy). */
  rejected?: number;
};

export type ActRequest = { actions: Stamped[] };


export type MarketList = { c: CandyId; today: number; listings: Listing[] };
export type MyStall = { listings: Listing[] };
export type MarketOp = FarmResponse & { ok: boolean; msg: string };
