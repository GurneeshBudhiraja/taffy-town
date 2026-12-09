// In-memory stand-in for Reddit's storage and identity, for local testing only.
import type { GameId, PostData } from '../../src/shared/core';
import type { KV, Services, ZMember } from '../../src/server/services';

export const makeMemoryKV = (): KV => {
  const str = new Map<string, string>();
  const hash = new Map<string, Map<string, string>>();
  const zset = new Map<string, Map<string, number>>();
  const h = (k: string) => hash.get(k) ?? hash.set(k, new Map()).get(k)!;
  const z = (k: string) => zset.get(k) ?? zset.set(k, new Map()).get(k)!;
  const sorted = (k: string): ZMember[] =>
    [...z(k)].map(([member, score]) => ({ member, score })).sort((a, b) => a.score - b.score || (a.member < b.member ? -1 : 1));
  return {
    get: async (k) => str.get(k),
    set: async (k, v) => void str.set(k, v),
    del: async (k) => void (str.delete(k), hash.delete(k), zset.delete(k)),
    incrBy: async (k, n) => {
      const v = Number(str.get(k) ?? 0) + n;
      str.set(k, String(v));
      return v;
    },
    hGet: async (k, f) => h(k).get(f),
    hSet: async (k, fields) => void Object.entries(fields).forEach(([f, v]) => h(k).set(f, v)),
    hGetAll: async (k) => Object.fromEntries(h(k)),
    hIncrBy: async (k, f, n) => {
      const v = Number(h(k).get(f) ?? 0) + n;
      h(k).set(f, String(v));
      return v;
    },
    hLen: async (k) => h(k).size,
    hDel: async (k, fields) => void fields.forEach((f) => h(k).delete(f)),
    zAdd: async (k, ...members) => void members.forEach((m) => z(k).set(m.member, m.score)),
    zScore: async (k, m) => z(k).get(m),
    zRevRank: async (k, m) => {
      const arr = sorted(k).reverse();
      const i = arr.findIndex((x) => x.member === m);
      return i < 0 ? undefined : i;
    },
    zCard: async (k) => z(k).size,
    zTop: async (k, start, stop) => sorted(k).reverse().slice(start, stop < 0 ? undefined : stop + 1),
    zCount: async (k, min, max) => sorted(k).filter((x) => x.score >= min && x.score <= max).length,
    zLow: async (k, start, stop) => sorted(k).slice(start, stop < 0 ? undefined : stop + 1),
    zRem: async (k, members) => void members.forEach((m) => z(k).delete(m)),
    zIncrBy: async (k, m, n) => {
      const v = (z(k).get(m) ?? 0) + n;
      z(k).set(m, v);
      return v;
    },
  };
};

export type LocalRequestCtx = { user: string | null; postData: PostData | null; postId: string | null; now: Date };

/** One shared store; identity/post come from the current request (set by the local server). */
export const makeLocalServices = (kv: KV, ctx: () => LocalRequestCtx, log: (m: string) => void): Services => {
  let nextPost = 1;
  return {
    kv,
    user: async () => ({ id: ctx().user ? `t2_${ctx().user}` : null, name: ctx().user }),
    postId: () => ctx().postId,
    postData: () => ctx().postData,
    subreddit: () => 'local_dev',
    now: () => ctx().now,
    createPost: async ({ game, title, day }: { game: GameId; title: string; day: string }) => {
      const id = `t3_local${nextPost++}`;
      log(`[post] ${id} "${title}" game=${game} day=${day}`);
      await kv.hSet('local:posts', { [id]: JSON.stringify({ game, title, day }) });
      return id;
    },
    commentAsUser: async (text, opts) => {
      log(`[comment as ${ctx().user}${opts?.scoreOnly ? ' (reply in score thread)' : ''}] ${text}`);
      return true;
    },
    setFlair: async (username, text) => log(`[flair] ${username}: ${text}`),
    deletePost: async (postId) => {
      log(`[delete post] ${postId}`);
      await kv.hDel('local:posts', [postId]);
    },
    commentAsApp: async (postId, text, opts) => log(`[app comment${opts?.pin ? ', pinned' : ''} on ${postId}]\n${text}`),
  };
};
