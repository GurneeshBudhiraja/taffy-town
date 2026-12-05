// Inline feed card art: today's drawing being painted by a wagon on its wooden track, stopping
// before the middle is revealed. Pure canvas, no input handling (the feed card must not trap
// scrolling), small imports only.
import { dailyHouseFor } from '../../shared/paint/daily';
import { PALETTE } from '../../shared/paint/palette';
import { CELLS, LINES, N, STOPS, decodeCells, runLap, type Hit } from '../../shared/paint/sim';

type Lap = { color: number; hits: Hit[] };

/** A simple outside-in painting order: always the colour the track can reach most of. */
const planOf = (cells: number[]): Lap[] => {
  const painted = new Uint8Array(CELLS);
  let left = 0;
  cells.forEach((c, i) => {
    if (c === 0) painted[i] = 1;
    else left++;
  });
  const total = left;
  const laps: Lap[] = [];
  let prev = -1;
  for (let guard = 0; guard < 60 && left > total * 0.3; guard++) {
    let best: Lap | null = null;
    for (let c = 1; c < PALETTE.length; c++) {
      if (c === prev) continue;
      const hits: Hit[] = [];
      runLap(cells, painted.slice(), c, 12, hits);
      if (hits.length && (!best || hits.length > best.hits.length)) best = { color: c, hits };
    }
    if (!best) {
      if (prev === -1) break;
      prev = -1;
      continue;
    }
    for (const h of best.hits) painted[h.cell] = 1;
    left -= best.hits.length;
    prev = best.color;
    laps.push(best);
  }
  return laps;
};

const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const isState = (v: unknown): v is { puzzle: { cells: string } } => {
  if (typeof v !== 'object' || v === null || !('puzzle' in v)) return false;
  const p = v.puzzle;
  return typeof p === 'object' && p !== null && 'cells' in p && typeof p.cells === 'string';
};

export const mountSplashArt = (el: HTMLElement, day: string): void => {
  el.textContent = '';
  const card = el.parentElement;
  if (card) {
    card.style.backgroundColor = '#1e5157';
    card.style.backgroundImage =
      'linear-gradient(rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.07) 1px, transparent 1px)';
    card.style.backgroundSize = '32px 32px';
  }
  const cv = document.createElement('canvas');
  cv.style.width = '100%';
  cv.style.height = '100%';
  cv.style.display = 'block';
  cv.style.pointerEvents = 'none';
  el.appendChild(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  let cells = decodeCells(dailyHouseFor(day).cells) ?? [];
  let plan = planOf(cells);
  let t0 = performance.now();

  // The post may feature a community drawing: ask the server which picture this post really is.
  fetch('/api/paint/state')
    .then((r) => (r.ok ? r.json() : null))
    .then((d: unknown) => {
      if (!isState(d)) return;
      const real = decodeCells(d.puzzle.cells);
      if (real && real.join() !== cells.join()) {
        cells = real;
        plan = planOf(cells);
        t0 = performance.now();
      }
    })
    .catch(() => undefined);

  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PER = 34;
  const LAP = (STOPS + 6) * PER;
  let last = 0;

  const draw = (now: number): void => {
    requestAnimationFrame(draw);
    if (now - last < 30) return;
    last = now;
    const box = el.getBoundingClientRect();
    const w = Math.max(40, box.width);
    const h = Math.max(40, box.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const B = Math.min(w, h) - 4;
    const s = B / 15;
    const t = 1.5 * s;
    const bx = (w - B) / 2;
    const by = (h - B) / 2;
    const px = bx + t;
    const py = by + t;
    const P = N * s;

    const cycle = plan.length * LAP + 2600;
    const tt = still ? plan.length * LAP + 100 : (now - t0) % cycle;
    const lapIndex = Math.min(plan.length, Math.floor(tt / LAP));
    const u = (tt - lapIndex * LAP) / PER - 2;

    const painted = new Uint8Array(CELLS);
    const fresh = new Float32Array(CELLS);
    cells.forEach((c, i) => {
      if (c === 0) painted[i] = 1;
    });
    plan.forEach((lap, li) => {
      for (const hit of lap.hits) {
        if (li < lapIndex || (li === lapIndex && u >= hit.stop)) {
          painted[hit.cell] = 1;
          if (li === lapIndex) fresh[hit.cell] = Math.min(1, (u - hit.stop) / 5);
          else fresh[hit.cell] = 1;
        }
      }
    });

    // track
    ctx.fillStyle = '#143a40';
    rr(ctx, bx, by, B, B, t * 0.62);
    ctx.fill();
    const stopPos = (p: number): { x: number; y: number } => {
      const side = Math.floor(p / N);
      const i = p % N;
      if (side === 0) return { x: px - t / 2, y: py + (N - 1 - i + 0.5) * s };
      if (side === 1) return { x: px + (i + 0.5) * s, y: py - t / 2 };
      if (side === 2) return { x: px + P + t / 2, y: py + (i + 0.5) * s };
      return { x: px + (N - 1 - i + 0.5) * s, y: py + P + t / 2 };
    };
    ctx.fillStyle = '#a8743f';
    for (let p = 0; p < STOPS; p++) {
      const q = stopPos(p);
      const vertical = Math.floor(p / N) % 2 === 0;
      if (vertical) ctx.fillRect(q.x - t * 0.36, q.y - s * 0.14, t * 0.72, s * 0.28);
      else ctx.fillRect(q.x - s * 0.14, q.y - t * 0.36, s * 0.28, t * 0.72);
    }
    ctx.strokeStyle = '#f3d3a2';
    ctx.lineWidth = Math.max(1.2, s * 0.1);
    for (const off of [-0.2, 0.2]) {
      const d = t / 2 + off * t;
      rr(ctx, px - d, py - d, P + 2 * d, P + 2 * d, t * 0.62 - (t / 2 - d));
      ctx.stroke();
    }

    // paper + cells
    ctx.fillStyle = PALETTE[0]!.light;
    ctx.fillRect(px - 2, py - 2, P + 4, P + 4);
    ctx.fillStyle = PALETTE[0]!.hex;
    ctx.fillRect(px, py, P, P);
    for (let c = 0; c < CELLS; c++) {
      const col = cells[c]!;
      if (!col) continue;
      const x = px + (c % N) * s;
      const y = py + Math.floor(c / N) * s;
      ctx.fillStyle = PALETTE[col]!.hex;
      if (painted[c]) {
        const f = fresh[c]!;
        const k = f >= 1 ? 1 : 0.4 + 0.75 * f + (f > 0.6 ? -0.15 * ((f - 0.6) / 0.4) : 0);
        const q = s * k;
        ctx.fillRect(x + (s - q) / 2 - 0.3, y + (s - q) / 2 - 0.3, q + 0.6, q + 0.6);
      } else {
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(x + s / 2, y + s / 2, s * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // the wagon
    const lap = plan[lapIndex];
    if (lap && u > -2 && u < STOPS + 1) {
      const uu = Math.max(0, Math.min(STOPS - 1, u));
      const i = Math.floor(uu);
      const a = stopPos(i);
      const b = stopPos(Math.min(STOPS - 1, i + 1));
      const f = uu - i;
      const x = a.x + (b.x - a.x) * f;
      const y = a.y + (b.y - a.y) * f;
      const S = 1.3 * s;
      const sw = PALETTE[lap.color]!;
      const stop = Math.round(uu);
      const line = LINES[stop]!;
      const hit = lap.hits.find((hh) => hh.stop === stop);
      if (hit) {
        const cx = px + ((hit.cell % N) + 0.5) * s;
        const cy = py + (Math.floor(hit.cell / N) + 0.5) * s;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = Math.max(1.5, s * 0.12);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cx, cy);
        ctx.stroke();
      } else if (line) {
        /* nothing to see at this stop */
      }
      ctx.fillStyle = '#2a2233';
      ctx.beginPath();
      ctx.arc(x - S * 0.26, y + S * 0.34, S * 0.14, 0, Math.PI * 2);
      ctx.arc(x + S * 0.26, y + S * 0.34, S * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, S * 0.07);
      ctx.strokeStyle = '#2e2a45';
      ctx.fillStyle = '#d9a56a';
      rr(ctx, x - S * 0.47, y + S * 0.08, S * 0.94, S * 0.2, S * 0.07);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sw.hex;
      rr(ctx, x - S * 0.4, y - S * 0.48, S * 0.8, S * 0.62, S * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sw.light;
      ctx.fillRect(x - S * 0.26, y - S * 0.38, S * 0.52, S * 0.09);
    }
  };
  requestAnimationFrame(draw);
};
