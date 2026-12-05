import { serve } from '@hono/node-server';
import { createServer, getServerPort } from '@devvit/web/server';
import { buildApp } from './app';
import { devvitServices } from './devvit-services';

serve({ fetch: buildApp(devvitServices).fetch, createServer, port: getServerPort() });
