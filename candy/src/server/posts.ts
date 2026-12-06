import { GAME_TITLE, dayNumber, todayUTC } from '../shared/core';
import type { Services } from './services';

export const createDailyPost = async (svc: Services, force = false): Promise<string | null> => {
  const day = todayUTC(svc.now());
  const existing = await svc.kv.get(`post:${day}`);
  if (existing && !force) return null;
  const id = await svc.createPost({ game: 'candy', title: `${GAME_TITLE} · Day ${dayNumber(day)}`, day });
  await svc.kv.set(`post:${day}`, id);
  return id;
};
