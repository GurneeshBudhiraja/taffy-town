// Builds the whole HTTP app from a Services implementation, so Reddit and the local
// test server run exactly the same routes.
import { Hono } from 'hono';
import { farmRoutes } from './farm';
import { marketRoutes } from './market';
import { rushRoutes } from './rush';
import { createDailyPost } from './posts';
import type { Services } from './services';

export const buildApp = (svc: Services) => {
  const app = new Hono();

  app.route('/api/farm', farmRoutes(svc));
  app.route('/api/market', marketRoutes(svc));
  app.route('/api/rush', rushRoutes(svc));

  app.get('/api/whoami', async (c) => {
    const user = await svc.user();
    return c.json({ user: user.name, postData: svc.postData(), postId: svc.postId() });
  });

  const postUrl = (id: string) => `https://reddit.com/r/${svc.subreddit()}/comments/${id.replace(/^t3_/, '')}`;

  app.post('/internal/menu/new-post', async (c) => {
    try {
      const id = await createDailyPost(svc, true);
      return c.json({ navigateTo: postUrl(id!) });
    } catch (e) {
      console.error('new-post failed', e);
      return c.json({ showToast: 'Could not create the post' }, 400);
    }
  });

  app.post('/internal/triggers/on-app-install', async (c) => {
    try {
      const id = await createDailyPost(svc);
      return c.json({ status: 'success', message: id ? `created ${id}` : 'post already exists' });
    } catch (e) {
      console.error('install trigger failed', e);
      return c.json({ status: 'error', message: 'failed to create post' }, 400);
    }
  });

  app.post('/internal/scheduler/daily-post', async (c) => {
    try {
      const id = await createDailyPost(svc);
      console.log(`daily: ${id ?? 'post already existed'}`);
    } catch (e) {
      console.error('daily-post failed', e);
    }
    return c.json({ status: 'ok' });
  });

  return app;
};
