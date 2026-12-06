// Thin wrapper over the Reddit client SDK that also works in the local test server.
import { context as devvitContext, navigateTo, requestExpandedMode, showToast } from '@devvit/web/client';
import { todayUTC, type GameId, type PostData } from '../../shared/core';

const params = new URLSearchParams(location.search);
const ctx = devvitContext as { username?: string; postData?: unknown; postId?: string; subredditName?: string } | undefined;

/** True when running inside a Reddit post; false in the local test server. */
export const onReddit = !!ctx;

export const username: string | null = ctx ? (ctx.username ?? null) : params.get('u');

export const subredditName: string = ctx?.subredditName ?? 'local_dev';

const pageGame = location.pathname.replace(/^.*\//, '').replace(/\.html$/, '').replace(/-splash$/, '') as GameId;

/** Which game and day this post is. Falls back to URL params locally. */
export const postData: PostData = (() => {
  const pd = ctx?.postData as PostData | undefined;
  if (pd && pd.game) return pd;
  const game = (params.get('game') ?? pageGame) as GameId;
  const custom = params.get('custom');
  return { game, day: params.get('day') ?? todayUTC(), ...(custom ? { custom } : {}) };
})();

/** Open a game full screen from the inline card. Must be called from a click handler. */
export const openGame = (event: MouseEvent, game: GameId): void => {
  if (onReddit) {
    try {
      requestExpandedMode(event, game);
    } catch (e) {
      console.error('expand failed', e);
    }
  } else {
    location.href = `${game}.html${location.search}`;
  }
};

export const toast = (text: string): void => {
  if (onReddit) {
    try {
      showToast(text);
      return;
    } catch {
      /* fall through */
    }
  }
  console.log('[toast]', text);
};

export const goTo = (url: string): void => {
  if (onReddit) navigateTo(url);
  else window.open(url, '_blank');
};

/** JSON fetch against this app's server. Throws on a non-2xx response. */
export const api = async <T>(path: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return (await res.json()) as T;
};
