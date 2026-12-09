// Builds the whole HTTP app from a Services implementation, so Reddit and the local
// test server run exactly the same routes.
import { Hono } from 'hono';
import { farmRoutes } from './farm';
import { marketRoutes } from './market';
import { rushRoutes } from './rush';
import { labRoutes } from './lab';
import { createDailyPost } from './posts';
import { loadTestData } from './testdata';
import type { Services } from './services';

export const buildApp = (svc: Services) => {
  const app = new Hono();

  app.route('/api/farm', farmRoutes(svc));
  app.route('/api/market', marketRoutes(svc));
  app.route('/api/rush', rushRoutes(svc));
  app.route('/api/lab', labRoutes(svc));

  // The client's screen size and errors, written to the app log (read with `devvit logs`).
  app.post('/api/report', async (c) => {
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const clean = Object.fromEntries(Object.entries(body).slice(0, 12).map(([k, v]) => [k.slice(0, 20), typeof v === 'string' ? v.slice(0, 300) : typeof v === 'number' || typeof v === 'boolean' ? v : null]));
    console.log(`[report] ${JSON.stringify(clean)}`);
    return c.json({ ok: true });
  });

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

  // Moderators on the test subreddit only: test players' candies, stalls, Rush scores and a sale.
  app.post('/internal/menu/test-data', async (c) => {
    try {
      const { name } = await svc.user();
      if (!name) return c.json({ showToast: 'Log in first' });
      return c.json({ showToast: await loadTestData(svc, name) });
    } catch (e) {
      console.error('test-data failed', e);
      return c.json({ showToast: 'Could not load the test data' }, 400);
    }
  });

  // Installing or upgrading the app: today's post is made if there is none, and replaced if its title is out of date.
  app.post('/internal/triggers/on-app-install', async (c) => {
    try {
      const id = await createDailyPost(svc, false, true);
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
