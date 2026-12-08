// Real platform implementation. Only this file and index.ts import from @devvit/web/server.
import { context, reddit, redis } from '@devvit/web/server';
import type { PostData } from '../shared/core';
import type { KV, Services } from './services';

const kv: KV = {
  get: (k) => redis.get(k),
  set: async (k, v) => {
    await redis.set(k, v);
  },
  del: async (k) => {
    await redis.del(k);
  },
  incrBy: (k, n) => redis.incrBy(k, n),
  hGet: (k, f) => redis.hGet(k, f),
  hSet: async (k, fields) => {
    await redis.hSet(k, fields);
  },
  hGetAll: async (k) => (await redis.hGetAll(k)) ?? {},
  hIncrBy: (k, f, n) => redis.hIncrBy(k, f, n),
  hLen: async (k) => (await redis.hLen(k)) ?? 0,
  hDel: async (k, fields) => {
    if (fields.length) await redis.hDel(k, fields);
  },
  zAdd: async (k, ...members) => {
    await redis.zAdd(k, ...members);
  },
  zScore: (k, m) => redis.zScore(k, m),
  zRevRank: async (k, m) => {
    const [rank, card] = await Promise.all([redis.zRank(k, m), redis.zCard(k)]);
    return rank === undefined ? undefined : card - 1 - rank;
  },
  zCard: (k) => redis.zCard(k),
  zTop: (k, start, stop) => redis.zRange(k, start, stop, { by: 'rank', reverse: true }),
  zCount: async (k, min, max) => (await redis.zRange(k, min, max, { by: 'score' })).length,
  zIncrBy: (k, m, n) => redis.zIncrBy(k, m, n),
  zLow: (k, start, stop) => redis.zRange(k, start, stop, { by: 'rank' }),
  zRem: async (k, members) => {
    if (members.length) await redis.zRem(k, members);
  },
};

export const devvitServices: Services = {
  kv,
  user: async () => {
    const name = (await reddit.getCurrentUsername()) ?? null;
    return { id: context.userId ?? null, name };
  },
  postId: () => context.postId ?? null,
  postData: () => (context.postData as PostData | undefined) ?? null,
  subreddit: () => context.subredditName ?? '',
  now: () => new Date(),
  createPost: async ({ game, title, day }) => {
    const postData: PostData = { game, day };
    const post = await reddit.submitCustomPost({
      subredditName: context.subredditName ?? '',
      title,
      entry: 'default',
      postData,
    });
    return post.id;
  },
  commentAsUser: async (text, opts) => {
    const postId = context.postId;
    if (!postId) return false;
    let parent: string = postId;
    if (opts?.scoreOnly) {
      // One pinned thread per post collects score-only replies.
      const key = `scorethread:${postId}`;
      let threadId = await redis.get(key);
      if (!threadId) {
        const thread = await reddit.submitComment({ id: postId, text: 'Share your result as a reply here.', runAs: 'APP' });
        try {
          await thread.distinguish(true);
        } catch (e) {
          console.error('could not pin score thread', e);
        }
        threadId = thread.id;
        await redis.set(key, threadId);
      }
      parent = threadId;
    }
    await reddit.submitComment({ id: parent as `t3_${string}`, text, runAs: 'USER' });
    return true;
  },
  commentAsApp: async (postId, text, opts) => {
    const comment = await reddit.submitComment({ id: postId as `t3_${string}`, text, runAs: 'APP' });
    if (opts?.pin) {
      try {
        await comment.distinguish(true);
      } catch (e) {
        console.error('could not pin recap', e);
      }
    }
  },
  deletePost: async (postId) => {
    const post = await reddit.getPostById(postId as `t3_${string}`);
    await post.delete();
  },
  setFlair: async (username, text) => {
    await reddit.setUserFlair({ subredditName: context.subredditName ?? '', username, text });
  },
};
