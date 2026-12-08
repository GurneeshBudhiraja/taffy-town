import { todayUTC } from '../shared/core';
import { candyOfTheDay, dailyPostText } from './lab';
import type { Services } from './services';

const postKey = (day: string) => `post:${day}`;
const titleKey = (day: string) => `posttitle:${day}`;

/**
 * The day's post. Its title names the Candy of the Day (yesterday's taste-test winner) and its inventor,
 * and the app comments on it with the news (mentioning the inventor, which Reddit tells them about).
 *
 * force: always make a new post (the moderators' menu item).
 * refresh: when a new version of the app is installed and today's post would now have a different
 * title (Reddit cannot rename a post), make the new post and delete the app's own old one.
 */
export const createDailyPost = async (svc: Services, force = false, refresh = false): Promise<string | null> => {
  const day = todayUTC(svc.now());
  const existing = await svc.kv.get(postKey(day));
  const cotd = await candyOfTheDay(svc, day).catch((e: unknown) => {
    console.error('candy of the day failed', e);
    return null;
  });
  const { title, comment } = dailyPostText(day, cotd);
  if (existing && !force) {
    const stale = refresh && (await svc.kv.get(titleKey(day))) !== title;
    if (!stale) return null;
  }
  const id = await svc.createPost({ game: 'candy', title, day });
  await svc.kv.set(postKey(day), id);
  await svc.kv.set(titleKey(day), title);
  if (comment && svc.commentAsApp) {
    try {
      await svc.commentAsApp(id, comment, { pin: true });
    } catch (e) {
      console.error('daily comment failed', e);
    }
  }
  // The old post of today, replaced because its title was out of date, is taken down.
  if (existing && existing !== id && refresh && !force && svc.deletePost) {
    try {
      await svc.deletePost(existing);
    } catch (e) {
      console.error('could not delete the old post', e);
    }
  }
  return id;
};
