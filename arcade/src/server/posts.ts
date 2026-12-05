import { GAME_IDS, GAME_META, dayNumber, todayUTC, type GameId } from '../shared/core';
import { generatePlan } from '../shared/signal/plan';
import type { Services } from './services';

/** Each game may supply a nicer daily title (e.g. the day's level name). */
export const titleFor: Partial<Record<GameId, (day: string) => string>> = {
  signal: (day) => `Full Bars #${dayNumber(day)}: ${generatePlan(day).name}`,
};

export const defaultTitle = (game: GameId, day: string): string =>
  `${GAME_META[game].title} #${dayNumber(day)}`;

export const createGamePost = async (svc: Services, game: GameId, day?: string): Promise<string> => {
  const d = day ?? todayUTC(svc.now());
  const title = (titleFor[game] ?? ((x: string) => defaultTitle(game, x)))(d);
  const id = await svc.createPost({ game, title, day: d });
  await svc.kv.hSet(`posts:${d}`, { [game]: id });
  return id;
};

/** Creates today's post for every game that does not have one yet. */
export const createDailyPosts = async (svc: Services): Promise<Record<string, string>> => {
  const d = todayUTC(svc.now());
  const existing = await svc.kv.hGetAll(`posts:${d}`);
  const made: Record<string, string> = {};
  for (const game of GAME_IDS) {
    if (existing[game]) continue;
    made[game] = await createGamePost(svc, game, d);
  }
  return made;
};
