// Sends the screen size (on load and after the page is resized) and any errors to the server
// log, so we can see how the game opens on Reddit without being able to look at it.
import { api, onReddit } from './platform';

let sent = 0;
const send = (kind: string, data: Record<string, unknown>) => {
  if (!onReddit || sent >= 12) return;
  sent += 1;
  void api('/api/report', { kind, ...data }).catch(() => {});
};

const size = (where: string) => ({
  where,
  w: innerWidth,
  h: innerHeight,
  dpr: devicePixelRatio,
  screen: `${screen.width}x${screen.height}`,
  touch: navigator.maxTouchPoints > 0,
  ua: navigator.userAgent.slice(0, 160),
});

export const startReport = (where: 'card' | 'game'): void => {
  send('size', size(where));
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(() => send('resize', size(where)), 600);
  });
  addEventListener('error', (e) => send('error', { where, msg: String(e.message).slice(0, 300), at: `${e.filename}:${e.lineno}` }));
  addEventListener('unhandledrejection', (e) => send('error', { where, msg: String(e.reason).slice(0, 300) }));
};
