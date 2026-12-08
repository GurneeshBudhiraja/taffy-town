import { todayUTC } from '../shared/core';
import { candyOfTheDay, dailyPostText } from './lab';
import type { Services } from './services';

/**
 * The day's post. Its title names the Candy of the Day (yesterday's taste-test winner) and its inventor,
 * and the app comments on it with the news (mentioning the inventor, which Reddit tells them about).
 */
export const createDailyPost = async (svc: Services, force = false): Promise<string | null> => {
  const day = todayUTC(svc.now());
  const existing = await svc.kv.get(`post:${day}`);
  if (existing && !force) return null;
  const cotd = await candyOfTheDay(svc, day).catch((e: unknown) => {
    console.error('candy of the day failed', e);
    return null;
  });
  const { title, comment } = dailyPostText(day, cotd);
  const id = await svc.createPost({ game: 'candy', title, day });
  await svc.kv.set(`post:${day}`, id);
  if (comment && svc.commentAsApp) {
    try {
      await svc.commentAsApp(id, comment, { pin: true });
    } catch (e) {
      console.error('daily comment failed', e);
    }
  }
  return id;
};
