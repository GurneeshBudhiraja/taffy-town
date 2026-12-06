// Request and response shapes for the farm's API.
import type { Farm, Stamped } from './rules';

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
