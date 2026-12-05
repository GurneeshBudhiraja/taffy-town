// Which picture is the daily, and how hard it is.
import { dayNumber } from '../core';
import { DAILY_HOUSE, HOUSE, type HouseDrawing } from './house';

/** Gentle weekly rhythm keyed to the weekday: easy Monday and Tuesday, one tricky Sunday. */
export const dailyDiff = (day: string): number => {
  const wd = new Date(day + 'T00:00:00Z').getUTCDay(); // 0 Sun .. 6 Sat
  return [3, 1, 1, 2, 2, 2, 2][wd] ?? 2;
};

/**
 * The house drawing for a day. Days 1..30 walk the daily list in order. After that the
 * server prefers a community drawing (see server), and this is the fallback: the whole
 * house set on a loop, so the game never runs dry.
 */
export const dailyHouseFor = (day: string): HouseDrawing => {
  const n = Math.max(1, dayNumber(day));
  if (n <= DAILY_HOUSE) return HOUSE[n - 1]!;
  return HOUSE[(n - 1) % HOUSE.length]!;
};

export const DIFF_NAMES = ['', 'Easy', 'Medium', 'Tricky'];
