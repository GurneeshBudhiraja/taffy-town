// Builds the whole HTTP app from a Services implementation, so Reddit and the local
// test server run exactly the same routes.
import { Hono } from 'hono';
import { GAME_IDS, addDays, todayUTC, type GameId } from '../shared/core';
import { cafeRoutes, seatingRecap } from './games/cafe';
import { clueRoutes } from './games/clue';
import { paintRoutes } from './games/paint';
import { signalRoutes } from './games/signal';
import { createDailyPosts, createGamePost } from './posts';
import type { Services } from './services';

export const buildApp = (svc: Services) => {
  const app = new Hono();

  app.route('/api/signal', signalRoutes(svc));
  app.route('/api/cafe', cafeRoutes(svc));
  // Lunch Bunch: the same seating puzzle in its new look, with its own saves.
  app.route('/api/lunch', cafeRoutes(svc, { ns: 'lunch', title: 'Lunch Bunch' }));
  app.route('/api/clue', clueRoutes(svc));
  app.route('/api/paint', paintRoutes(svc));

  // Who am I + which game/day this post is.
  app.get('/api/whoami', async (c) => {
    const user = await svc.user();
    return c.json({ user: user.name, postData: svc.postData(), postId: svc.postId() });
  });

  const postUrl = (id: string) => `https://reddit.com/r/${svc.subreddit()}/comments/${id.replace(/^t3_/, '')}`;

  app.post('/internal/menu/post-all', async (c) => {
    try {
      const made = await createDailyPosts(svc);
      const n = Object.keys(made).length;
      return c.json({ showToast: n ? `Created ${n} game post(s) for today` : 'Today’s posts already exist' });
    } catch (e) {
      console.error('post-all failed', e);
      return c.json({ showToast: 'Could not create posts' }, 400);
    }
  });

  for (const game of GAME_IDS) {
    app.post(`/internal/menu/post-${game}`, async (c) => {
      try {
        const id = await createGamePost(svc, game as GameId);
        return c.json({ navigateTo: postUrl(id) });
      } catch (e) {
        console.error(`post-${game} failed`, e);
        return c.json({ showToast: 'Could not create the post' }, 400);
      }
    });
  }

  /** Pins yesterday's Lunch Bunch winners on today's post and gives them their role as flair. */
  const postRecap = async (postId: string): Promise<void> => {
    try {
      const day = addDays(todayUTC(svc.now()), -1);
      const recap = await seatingRecap(svc, 'lunch', 'Lunch Bunch', day);
      if (!recap) return;
      await svc.commentAsApp?.(postId, recap.text, { pin: true });
      for (const w of recap.winners) {
        try {
          await svc.setFlair?.(w.name, w.role);
        } catch (e) {
          console.error('flair failed', w.name, e);
        }
      }
      console.log(`recap: posted ${day} with ${recap.winners.length} roles`);
    } catch (e) {
      console.error('recap failed', e);
    }
  };

  app.post('/internal/triggers/on-app-install', async (c) => {
    try {
      const made = await createDailyPosts(svc);
      console.log(`install: created posts for ${Object.keys(made).join(', ') || 'nothing (already existed)'}`);
      return c.json({ status: 'success', message: `created ${Object.keys(made).join(',')}` });
    } catch (e) {
      console.error('install trigger failed', e);
      return c.json({ status: 'error', message: 'failed to create posts' }, 400);
    }
  });

  app.post('/internal/scheduler/daily-posts', async (c) => {
    try {
      const made = await createDailyPosts(svc);
      console.log(`daily: created posts for ${Object.keys(made).join(', ') || 'nothing (already existed)'}`);
      if (made.lunch) await postRecap(made.lunch);
    } catch (e) {
      console.error('daily-posts failed', e);
    }
    return c.json({ status: 'ok' });
  });

  return app;
};
