import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/lilita-one/400.css';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import './farm/farm.css';
import { createRoot } from 'react-dom/client';
import { App } from './farm/App';
import { store } from './farm/store';
import { startReport } from './lib/report';

startReport('game');

// A picture that fails to load (the connection dropped for a moment) is asked for again a few times,
// each wait twice the last, so a van or an icon never stays a broken box.
const tries = new WeakMap<HTMLImageElement, number>();
window.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const src = img.getAttribute('src');
    const n = tries.get(img) ?? 0;
    if (!src || n >= 6) return;
    tries.set(img, n + 1);
    window.setTimeout(() => {
      if (!img.isConnected || img.getAttribute('src') !== src) return;
      img.removeAttribute('src');
      img.setAttribute('src', src);
    }, 500 * 2 ** n);
  },
  true,
);

createRoot(document.getElementById('root')!).render(<App />);
void store.load();
