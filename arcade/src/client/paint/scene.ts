// The play scene: one canvas that draws the picture, the wooden track around it, the waiting
// wagons and the siding, and animates every send. The rules live in shared/paint/sim.ts;
// this file only shows what the simulator already decided.
import { PALETTE } from '../../shared/paint/palette';
import { BAY_BASE, CELLS, LINES, N, STOPS, type Cart, type Level, type MoveResult, type Sim } from '../../shared/paint/sim';
import { sfx } from './audio';
import { drawPixelText } from './pixelfont';

const T_HOP = 250;
const PER = 27; // ms per stop on the lap
const T_PARK = 300;
const T_JAM = 560;
const T_POOF = 280;

const INK = '#2e2a45';
const WOOD = '#d9a56a';
const WOOD_DARK = '#a8743f';
const WOOD_LIGHT = '#f3d3a2';

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type Layout = {
  s: number;
  t: number;
  px: number;
  py: number;
  entry: Pt;
  wag: number;
  laneWag: number;
  bayWag: number;
  laneW: number;
  rowH: number;
  rows: number;
  lanes: Pt[];
  bay: Rect[];
  label: Pt;
  labelPx: number;
};

type Particle = { x: number; y: number; vx: number; vy: number; g: number; r: number; color: string; t0: number; life: number; square?: boolean };
type Blob = { from: Pt; to: Pt; t0: number; d: number; color: number; cell: number; idx: number };
type Shown = { x: number; y: number; k: number };
type SendAnim = {
  res: MoveResult;
  cart: Cart;
  from: Pt;
  fromSize: number;
  t0: number;
  fired: number;
  lastClack: number;
  tEmpty: number;
  tLapEnd: number;
  tEnd: number;
  emptied: boolean;
  lapSounded: boolean;
  slot: Pt | null;
  onDone: () => void;
};

export type SceneOpts = { onMove: (move: number) => void };

const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeInOut = (f: number): number => (f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2);
const easeOutBack = (f: number): number => 1 + 2.4 * Math.pow(f - 1, 3) + 1.4 * Math.pow(f - 1, 2);

const lum = (hex: string): number => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

const rr = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  const q = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + q, y);
  ctx.arcTo(x + w, y, x + w, y + h, q);
  ctx.arcTo(x + w, y + h, x, y + h, q);
  ctx.arcTo(x, y + h, x, y, q);
  ctx.arcTo(x, y, x + w, y, q);
  ctx.closePath();
};

type WagonLook = { sx?: number; sy?: number; alpha?: number; aim?: number; roll?: number; rot?: number; glow?: number };

/** A chunky toy wagon: wooden chassis, two wheels, a tub of paint with its shot count. */
export const drawWagon = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  S: number,
  color: number,
  shots: number,
  o: WagonLook = {}
): void => {
  const sw = PALETTE[color] ?? PALETTE[1]!;
  ctx.save();
  ctx.translate(x, y);
  if (o.rot) ctx.rotate(o.rot);
  ctx.scale(o.sx ?? 1, o.sy ?? 1);
  if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
  const lw = Math.max(1.5, S * 0.06);

  ctx.fillStyle = 'rgba(6,22,26,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, S * 0.47, S * 0.47, S * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  if (o.glow) {
    ctx.strokeStyle = `rgba(255,236,170,${0.75 * o.glow})`;
    ctx.lineWidth = lw * 1.6;
    rr(ctx, -S * 0.56, -S * 0.62, S * 1.12, S * 1.18, S * 0.24);
    ctx.stroke();
  }

  // nozzle on the side facing the picture
  if (o.aim !== undefined && o.aim >= 0) {
    const d = [
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
    ][o.aim]!;
    ctx.fillStyle = INK;
    rr(ctx, d.x * S * 0.42 - S * 0.11, -S * 0.16 + d.y * S * 0.34 - S * 0.11, S * 0.22, S * 0.22, S * 0.06);
    ctx.fill();
  }

  // wheels
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = '#2a2233';
    ctx.beginPath();
    ctx.arc(sgn * S * 0.26, S * 0.34, S * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = WOOD_LIGHT;
    ctx.beginPath();
    ctx.arc(sgn * S * 0.26, S * 0.34, S * 0.055, 0, Math.PI * 2);
    ctx.fill();
    if (o.roll !== undefined) {
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.lineWidth = Math.max(1, S * 0.03);
      ctx.beginPath();
      ctx.moveTo(sgn * S * 0.26, S * 0.34);
      ctx.lineTo(sgn * S * 0.26 + Math.cos(o.roll) * S * 0.11, S * 0.34 + Math.sin(o.roll) * S * 0.11);
      ctx.stroke();
    }
  }

  // chassis
  ctx.lineWidth = lw;
  ctx.strokeStyle = INK;
  ctx.fillStyle = WOOD;
  rr(ctx, -S * 0.47, S * 0.08, S * 0.94, S * 0.2, S * 0.07);
  ctx.fill();
  ctx.stroke();

  // tub
  rr(ctx, -S * 0.4, -S * 0.48, S * 0.8, S * 0.62, S * 0.16);
  ctx.fillStyle = sw.hex;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = sw.dark;
  ctx.fillRect(-S * 0.4, S * 0.02, S * 0.8, S * 0.14);
  ctx.fillStyle = sw.light;
  ctx.fillRect(-S * 0.4, -S * 0.48, S * 0.8, S * 0.1);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(-S * 0.33, -S * 0.36, S * 0.07, S * 0.24);
  ctx.restore();
  rr(ctx, -S * 0.4, -S * 0.48, S * 0.8, S * 0.62, S * 0.16);
  ctx.stroke();

  // shot count
  const text = String(shots);
  const px = S * (text.length > 1 ? 0.075 : 0.092);
  if (lum(sw.hex) > 0.62) drawPixelText(ctx, text, 0, -S * 0.15, px, INK);
  else drawPixelText(ctx, text, 0, -S * 0.15, px, '#ffffff', INK);
  ctx.restore();
};

export class Scene {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: SceneOpts;
  private w = 0;
  private h = 0;
  private L: Layout | null = null;
  private cells: number[] = [];
  private level: Level | null = null;
  private sim: Sim | null = null;
  private shown = new Uint8Array(CELLS);
  private aimed = new Uint8Array(CELLS);
  private popAt = new Float64Array(CELLS);
  private disp = new Map<number, Shown>();
  private anim: SendAnim | null = null;
  private blobs: Blob[] = [];
  private parts: Particle[] = [];
  private party: { t0: number; fired: boolean; onDone: () => void } | null = null;
  private wiggle = new Map<number, number>();
  private pressed: { id: number; t: number } | null = null;
  private jamAt = 0;
  private raf = 0;
  private now = 0;
  private ro: ResizeObserver;
  attract = false; // pulse the front wagons (first-time hint)
  frozen = false; // ignore taps (end screen showing)

  constructor(canvas: HTMLCanvasElement, opts: SceneOpts) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no 2d canvas');
    this.ctx = ctx;
    this.opts = opts;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    canvas.addEventListener('pointerdown', this.onDown);
    this.resize();
    this.now = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown);
  }

  setPuzzle(cells: number[], level: Level, sim: Sim): void {
    this.cells = cells;
    this.level = level;
    this.disp.clear();
    this.blobs = [];
    this.parts = [];
    this.anim = null;
    this.party = null;
    this.jamAt = 0;
    this.sim = sim;
    this.shown = sim.painted.slice();
    this.aimed = sim.painted.slice();
    this.popAt.fill(0);
    this.layout();
  }

  /** Jump straight to a state (undo, restart). */
  snap(sim: Sim): void {
    this.finishNow();
    this.sim = sim;
    this.shown = sim.painted.slice();
    this.aimed = sim.painted.slice();
    this.blobs = [];
    this.party = null;
    this.jamAt = sim.jammed ? this.now : 0;
  }

  /** Animate a move the simulator has already applied. */
  play(res: MoveResult, move: number, onDone: () => void): void {
    this.finishNow();
    const L = this.L;
    const cart = res.cart;
    if (!L || !cart || !this.level) {
      this.sim = res.sim;
      onDone();
      return;
    }
    let from: Pt;
    let fromSize: number;
    if (res.fromBay) {
      const r = L.bay[move - BAY_BASE]!;
      from = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      fromSize = L.bayWag;
    } else {
      const d = this.disp.get(cart.id);
      from = d ? { x: d.x, y: d.y } : L.lanes[move]!;
      fromSize = L.laneWag;
    }
    this.disp.delete(cart.id);
    this.sim = res.sim;
    const lastHit = res.hits.length ? res.hits[res.hits.length - 1]!.stop : -1;
    const tLapEnd = T_HOP + (STOPS + 1) * PER;
    const tEmpty = res.leftover === 0 ? T_HOP + (lastHit + 1) * PER + 70 : Infinity;
    const tEnd = res.leftover === 0 ? tEmpty + T_POOF : tLapEnd + (res.jam ? T_JAM : T_PARK);
    const slotRect = res.slot >= 0 ? L.bay[res.slot]! : null;
    this.anim = {
      res,
      cart,
      from,
      fromSize,
      t0: this.now,
      fired: 0,
      lastClack: -9,
      tEmpty,
      tLapEnd,
      tEnd,
      emptied: false,
      lapSounded: false,
      slot: slotRect ? { x: slotRect.x + slotRect.w / 2, y: slotRect.y + slotRect.h / 2 } : null,
      onDone,
    };
    this.jamAt = 0;
    sfx.hop();
  }

  /** Completes any running animation at once (the player is tapping ahead). */
  finishNow(): void {
    const a = this.anim;
    if (!a) return;
    this.anim = null;
    this.blobs = [];
    if (this.sim) {
      this.shown = this.sim.painted.slice();
      this.aimed = this.sim.painted.slice();
    }
    if (a.slot && a.res.leftover > 0) this.disp.set(a.cart.id, { x: a.slot.x, y: a.slot.y, k: 1 });
    if (a.res.jam) this.jamAt = this.now;
    a.onDone();
  }

  celebrate(onDone: () => void): void {
    const L = this.L;
    this.party = { t0: this.now, fired: false, onDone };
    sfx.win();
    if (!L) return;
    const used = [...new Set(this.cells.filter((c) => c > 0))];
    for (let i = 0; i < 70; i++) {
      const c = PALETTE[used[i % Math.max(1, used.length)] ?? 4]!;
      this.parts.push({
        x: L.px + Math.random() * N * L.s,
        y: L.py - L.t - Math.random() * 60,
        vx: (Math.random() - 0.5) * 0.12,
        vy: 0.05 + Math.random() * 0.2,
        g: 0.0005,
        r: L.s * (0.14 + Math.random() * 0.14),
        color: c.hex,
        t0: this.now + Math.random() * 500,
        life: 1500 + Math.random() * 700,
        square: true,
      });
    }
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.w = Math.max(10, r.width);
    this.h = Math.max(10, r.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }

  private layout(): void {
    const level = this.level;
    if (!level) return;
    const { w, h } = this;
    const laneCount = level.lanes.length;
    const bayCount = level.bay;
    const deepest = Math.max(...level.lanes.map((l) => l.length));
    const landscape = w > h * 1.15;
    const old = this.L;
    let L: Layout;
    if (landscape) {
      const pad = 12;
      const B = Math.min(h - 2 * pad, (w - 3 * pad) * 0.64);
      const s = B / 15;
      const t = 1.5 * s;
      const colW = w - B - 3 * pad;
      const bx = pad * 2 + colW;
      const by = (h - B) / 2;
      const laneW = Math.min(3.4 * s, colW / laneCount);
      const laneWag = Math.min(2.2 * s, laneW * 0.82);
      const rowH = laneWag * 1.14;
      const slot = Math.min(2.4 * s, (colW - (bayCount - 1) * 8) / bayCount, laneWag * 1.35);
      const labelPx = Math.max(2, s * 0.085);
      const bayY = by + labelPx * 9;
      const bayTotal = bayCount * slot + (bayCount - 1) * 8;
      const cx = pad + colW / 2;
      const bay: Rect[] = [];
      for (let i = 0; i < bayCount; i++) bay.push({ x: cx - bayTotal / 2 + i * (slot + 8), y: bayY, w: slot, h: slot });
      const lanesTop = bayY + slot + rowH * 0.85;
      const rows = Math.max(2, Math.min(deepest, Math.floor((by + B - lanesTop + rowH * 0.4) / rowH)));
      const lanes: Pt[] = [];
      for (let l = 0; l < laneCount; l++) lanes.push({ x: cx + (l - (laneCount - 1) / 2) * laneW, y: lanesTop });
      L = {
        s, t, px: bx + t, py: by + t, entry: { x: bx + t / 2, y: by + B - t / 2 }, wag: 1.28 * s, laneWag, bayWag: slot * 0.72,
        laneW, rowH, rows, lanes, bay, label: { x: cx, y: by + labelPx * 4 }, labelPx,
      };
    } else {
      const pad = 6;
      const rowsWanted = Math.min(3, deepest);
      const units = (rows: number) => 15 + 0.9 + 2.5 + 0.55 + rows * 2.55 + 0.1;
      let rows = rowsWanted;
      let s = Math.min((w - 2 * pad) / 15.5, (h - 2 * pad) / units(rows));
      if (s < 19 && rows > 2) {
        rows = 2;
        s = Math.min((w - 2 * pad) / 15.5, (h - 2 * pad) / units(rows));
      }
      const t = 1.5 * s;
      const B = 15 * s;
      const bx = (w - B) / 2;
      const by = pad + Math.max(0, (h - 2 * pad - units(rows) * s) / 2);
      const slot = 2.5 * s;
      const gap = 0.3 * s;
      const labelPx = Math.max(2, s * 0.085);
      const bayTotal = bayCount * slot + (bayCount - 1) * gap;
      const bayY = by + B + 0.9 * s;
      const bay: Rect[] = [];
      for (let i = 0; i < bayCount; i++) bay.push({ x: w / 2 - bayTotal / 2 + i * (slot + gap), y: bayY, w: slot, h: slot });
      const laneW = Math.min(3.7 * s, B / laneCount);
      const laneWag = Math.min(2.25 * s, laneW * 0.82);
      const rowH = 2.55 * s;
      const lanesTop = bayY + slot + 0.55 * s + rowH / 2;
      const lanes: Pt[] = [];
      for (let l = 0; l < laneCount; l++) lanes.push({ x: w / 2 + (l - (laneCount - 1) / 2) * laneW, y: lanesTop });
      L = {
        s, t, px: bx + t, py: by + t, entry: { x: bx + t / 2, y: by + B - t / 2 }, wag: 1.28 * s, laneWag, bayWag: slot * 0.72,
        laneW, rowH, rows, lanes, bay, label: { x: w / 2, y: by + B + 0.45 * s }, labelPx,
      };
    }
    this.L = L;
    if (old) this.disp.clear();
  }

  private stopPos(p: number): Pt {
    const L = this.L!;
    const side = Math.floor(p / N);
    const i = p % N;
    if (side === 0) return { x: L.px - L.t / 2, y: L.py + (N - 1 - i + 0.5) * L.s };
    if (side === 1) return { x: L.px + (i + 0.5) * L.s, y: L.py - L.t / 2 };
    if (side === 2) return { x: L.px + N * L.s + L.t / 2, y: L.py + (i + 0.5) * L.s };
    return { x: L.px + (N - 1 - i + 0.5) * L.s, y: L.py + N * L.s + L.t / 2 };
  }

  private corner(side: number): Pt {
    const L = this.L!;
    const x0 = L.px - L.t / 2;
    const y0 = L.py - L.t / 2;
    const x1 = L.px + N * L.s + L.t / 2;
    const y1 = L.py + N * L.s + L.t / 2;
    return [
      { x: x0, y: y0 },
      { x: x1, y: y0 },
      { x: x1, y: y1 },
      { x: x0, y: y1 },
    ][side]!;
  }

  private trackPos(u: number): Pt {
    const L = this.L!;
    if (u <= 0) {
      const b = this.stopPos(0);
      const f = clamp01(u + 1);
      return { x: lerp(L.entry.x, b.x, f), y: lerp(L.entry.y, b.y, f) };
    }
    if (u >= STOPS - 1) {
      const a = this.stopPos(STOPS - 1);
      const f = clamp01(u - (STOPS - 1));
      return { x: lerp(a.x, L.entry.x, f), y: lerp(a.y, L.entry.y, f) };
    }
    const i = Math.floor(u);
    const f = u - i;
    const a = this.stopPos(i);
    const b = this.stopPos(i + 1);
    const sa = Math.floor(i / N);
    if (sa === Math.floor((i + 1) / N)) return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
    const c = this.corner(sa);
    const g = 1 - f;
    return { x: g * g * a.x + 2 * g * f * c.x + f * f * b.x, y: g * g * a.y + 2 * g * f * c.y + f * f * b.y };
  }

  private cellCenter(c: number): Pt {
    const L = this.L!;
    return { x: L.px + ((c % N) + 0.5) * L.s, y: L.py + (Math.floor(c / N) + 0.5) * L.s };
  }

  private burst(at: Pt, color: number, n: number, speed: number, r: number): void {
    const sw = PALETTE[color] ?? PALETTE[2]!;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.parts.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.3,
        g: 0.0009,
        r: r * (0.5 + Math.random() * 0.7),
        color: i % 3 === 0 ? sw.light : sw.hex,
        t0: this.now,
        life: 300 + Math.random() * 220,
      });
    }
  }

  // ---- input -----------------------------------------------------------------------------
  private onDown = (e: PointerEvent): void => {
    const L = this.L;
    const sim = this.sim;
    const level = this.level;
    if (!L || !sim || !level || this.frozen) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    for (let i = 0; i < L.bay.length; i++) {
      const b = L.bay[i]!;
      const cart = sim.bay[i];
      if (cart && x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3) {
        this.pressed = { id: cart.id, t: this.now };
        this.opts.onMove(BAY_BASE + i);
        return;
      }
    }
    for (let l = 0; l < L.lanes.length; l++) {
      const p = L.lanes[l]!;
      if (Math.abs(x - p.x) > L.laneW / 2) continue;
      const row = Math.round((y - p.y) / L.rowH);
      const lane = level.lanes[l]!;
      const head = sim.heads[l]!;
      if (row < 0 || row >= L.rows) continue;
      const cart = lane[head + row];
      if (!cart) continue;
      if (row === 0) this.sendLane(l, cart);
      else {
        this.wiggle.set(cart.id, this.now);
        const front = lane[head];
        if (front) this.wiggle.set(front.id, this.now - 120);
        sfx.locked();
      }
      return;
    }
  };

  private sendLane(l: number, cart: Cart): void {
    this.pressed = { id: cart.id, t: this.now };
    this.opts.onMove(l);
  }

  // ---- frame -----------------------------------------------------------------------------
  private frame = (ts: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(50, ts - this.now);
    this.now = ts;
    if (!this.L || !this.sim || !this.level) return;
    this.step();
    this.draw(dt);
  };

  private step(): void {
    const a = this.anim;
    const now = this.now;
    if (a) {
      const t = now - a.t0;
      const u = (t - T_HOP) / PER - 1;
      const hits = a.res.hits;
      while (a.fired < hits.length && u >= hits[a.fired]!.stop) {
        const hit = hits[a.fired]!;
        const from = this.stopPos(hit.stop);
        const to = this.cellCenter(hit.cell);
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        this.blobs.push({ from, to, t0: now, d: 80 + dist * 0.28, color: a.cart.color, cell: hit.cell, idx: a.fired });
        this.aimed[hit.cell] = 1;
        a.fired++;
      }
      if (u >= 0 && u < STOPS && t < a.tEmpty) {
        const k = Math.floor(u / 3);
        if (k !== a.lastClack) {
          a.lastClack = k;
          sfx.clack();
        }
      }
      if (!a.emptied && t >= a.tEmpty) {
        a.emptied = true;
        const p = this.trackPos(hits[hits.length - 1]!.stop);
        this.burst(p, a.cart.color, 12, 0.16, this.L!.s * 0.2);
        this.burst(p, 2, 6, 0.1, this.L!.s * 0.12);
        sfx.empty();
      }
      if (!a.lapSounded && t >= a.tLapEnd && a.res.leftover > 0) {
        a.lapSounded = true;
        if (a.res.jam) {
          sfx.jam();
          this.jamAt = now;
        } else if (hits.length === 0) sfx.dud();
        else sfx.hop();
      }
      if (t >= a.tEnd) {
        if (!a.res.jam && a.res.leftover > 0) sfx.park();
        this.finishNow();
      }
    }
    // blobs land
    if (this.blobs.length) {
      const keep: Blob[] = [];
      for (const b of this.blobs) {
        if (now - b.t0 >= b.d) {
          this.shown[b.cell] = 1;
          this.popAt[b.cell] = now;
          this.burst(b.to, b.color, 7, 0.11, this.L!.s * 0.13);
          sfx.splat(b.idx);
        } else keep.push(b);
      }
      this.blobs = keep;
    }
    if (this.parts.length) this.parts = this.parts.filter((p) => now - p.t0 < p.life);
    const party = this.party;
    if (party && !party.fired && now - party.t0 > 1700) {
      party.fired = true;
      party.onDone();
    }
  }

  private draw(dt: number): void {
    const ctx = this.ctx;
    const L = this.L!;
    const sim = this.sim!;
    const level = this.level!;
    const now = this.now;
    const { s, t, px, py } = L;
    const P = N * s;
    ctx.clearRect(0, 0, this.w, this.h);

    // ---- track bed
    const ox = px - t;
    const oy = py - t;
    const O = P + 2 * t;
    ctx.fillStyle = 'rgba(4,20,24,0.28)';
    rr(ctx, ox + 2, oy + 5, O, O, t * 0.62);
    ctx.fill();
    ctx.fillStyle = '#143a40';
    rr(ctx, ox, oy, O, O, t * 0.62);
    ctx.fill();
    // sleepers: one per stop, so each lines up with the row or column it looks along
    ctx.fillStyle = WOOD_DARK;
    for (let p = 0; p < STOPS; p++) {
      const q = this.stopPos(p);
      const vertical = Math.floor(p / N) % 2 === 0;
      const lw = t * 0.74;
      const th = s * 0.3;
      if (vertical) rr(ctx, q.x - lw / 2, q.y - th / 2, lw, th, th * 0.3);
      else rr(ctx, q.x - th / 2, q.y - lw / 2, th, lw, th * 0.3);
      ctx.fill();
    }
    for (let k = 0; k < 4; k++) {
      const c = this.corner(k);
      const dx = k === 0 || k === 3 ? 1 : -1;
      const dy = k < 2 ? 1 : -1;
      ctx.save();
      ctx.translate(c.x + dx * t * 0.12, c.y + dy * t * 0.12);
      ctx.rotate(((k % 2 === 0 ? 1 : -1) * Math.PI) / 4);
      rr(ctx, -t * 0.33, -s * 0.15, t * 0.66, s * 0.3, s * 0.09);
      ctx.fill();
      ctx.restore();
    }
    // rails
    for (const off of [-0.2, 0.2]) {
      const d = t / 2 + off * t;
      ctx.strokeStyle = '#6b4526';
      ctx.lineWidth = Math.max(2.5, s * 0.17);
      rr(ctx, px - d, py - d, P + 2 * d, P + 2 * d, t * 0.62 - (t / 2 - d));
      ctx.stroke();
      ctx.strokeStyle = WOOD_LIGHT;
      ctx.lineWidth = Math.max(1.2, s * 0.08);
      rr(ctx, px - d, py - d - 0.6, P + 2 * d, P + 2 * d, t * 0.62 - (t / 2 - d));
      ctx.stroke();
    }
    // start pad with direction chevrons
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, s * 0.07);
    ctx.beginPath();
    ctx.arc(L.entry.x, L.entry.y, t * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, s * 0.1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(L.entry.x - t * 0.15, L.entry.y + t * 0.06);
    ctx.lineTo(L.entry.x, L.entry.y - t * 0.11);
    ctx.lineTo(L.entry.x + t * 0.15, L.entry.y + t * 0.06);
    ctx.stroke();

    // ---- paper
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(px - 2, py + 1, P + 5, P + 4);
    ctx.fillStyle = PALETTE[0]!.light;
    ctx.fillRect(px - 3, py - 3, P + 6, P + 6);
    ctx.fillStyle = PALETTE[0]!.hex;
    ctx.fillRect(px, py, P, P);

    const seen = new Uint8Array(CELLS);
    for (let p = 0; p < STOPS; p++) {
      const line = LINES[p]!;
      for (let d = 0; d < N; d++) {
        const c = line[d]!;
        if (!this.shown[c]) {
          seen[c] = 1;
          break;
        }
      }
    }
    const party = this.party ? now - this.party.t0 : -1;
    for (let c = 0; c < CELLS; c++) {
      const col = this.cells[c]!;
      if (col === 0) continue;
      const cx = px + (c % N) * s;
      const cy = py + Math.floor(c / N) * s;
      const sw = PALETTE[col]!;
      if (!this.shown[c]) {
        ctx.fillStyle = 'rgba(46,42,69,0.07)';
        ctx.fillRect(cx + 0.5, cy + 0.5, s - 1, s - 1);
        const big = seen[c] === 1;
        const r = s * (big ? 0.27 : 0.15);
        ctx.fillStyle = sw.hex;
        ctx.globalAlpha = big ? 1 : 0.8;
        ctx.beginPath();
        ctx.arc(cx + s / 2, cy + s / 2, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (big) {
          ctx.strokeStyle = 'rgba(46,42,69,0.55)';
          ctx.lineWidth = Math.max(1, s * 0.05);
          ctx.stroke();
        }
        continue;
      }
      let k = 1;
      const age = now - this.popAt[c]!;
      if (this.popAt[c]! > 0 && age < 280) k = easeOutBack(clamp01(age / 280));
      if (party >= 0) {
        const ph = (party - ((c % N) + Math.floor(c / N)) * 38) / 320;
        if (ph > 0 && ph < 1) k = 1 + 0.22 * Math.sin(Math.PI * ph);
      }
      const q = s * k;
      const x0 = cx + (s - q) / 2;
      const y0 = cy + (s - q) / 2;
      ctx.fillStyle = sw.hex;
      ctx.fillRect(x0 - 0.3, y0 - 0.3, q + 0.6, q + 0.6);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x0, y0, q, Math.max(1, s * 0.07));
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      ctx.fillRect(x0, y0 + q - Math.max(1, s * 0.07), q, Math.max(1, s * 0.07));
    }
    if (party > 300 && party < 1300) {
      // a shine sweeping across the finished picture
      const f = (party - 300) / 1000;
      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, P, P);
      ctx.clip();
      const gx = px - P * 0.5 + f * P * 2;
      const grad = ctx.createLinearGradient(gx - P * 0.25, py, gx + P * 0.25, py + P * 0.3);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.5)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, P, P);
      ctx.restore();
    }

    // ---- siding (bay)
    const free = sim.bay.filter((b) => b === null).length;
    const tense = sim.bay.length - free;
    const jamAge = this.jamAt ? now - this.jamAt : -1;
    drawPixelText(ctx, 'SIDING', L.label.x, L.label.y, L.labelPx, free === 0 ? '#ff8f8f' : 'rgba(253,246,227,0.55)');
    for (let i = 0; i < L.bay.length; i++) {
      const b = L.bay[i]!;
      const pulse = 0.5 + 0.5 * Math.sin(now / (free === 0 ? 130 : 260) + i);
      ctx.fillStyle = 'rgba(4,22,26,0.38)';
      rr(ctx, b.x, b.y, b.w, b.h, b.w * 0.22);
      ctx.fill();
      let stroke = 'rgba(253,246,227,0.3)';
      let lw = Math.max(1.5, s * 0.07);
      if (sim.jammed || (jamAge >= 0 && jamAge < 700)) {
        stroke = `rgba(255,90,90,${0.6 + 0.4 * pulse})`;
        lw *= 1.7;
      } else if (free === 0) stroke = `rgba(255,120,110,${0.55 + 0.4 * pulse})`;
      else if (free === 1 && tense > 0 && sim.bay[i] === null) stroke = `rgba(255,200,90,${0.5 + 0.5 * pulse})`;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.setLineDash([s * 0.3, s * 0.22]);
      rr(ctx, b.x, b.y, b.w, b.h, b.w * 0.22);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // ---- lane rails
    for (let l = 0; l < L.lanes.length; l++) {
      const p = L.lanes[l]!;
      const top = p.y - L.rowH * 0.52;
      const len = L.rows * L.rowH + L.rowH * 0.04;
      const rw = L.laneWag * 0.62;
      ctx.fillStyle = 'rgba(4,22,26,0.22)';
      rr(ctx, p.x - L.laneWag * 0.56, top, L.laneWag * 1.12, len, L.laneWag * 0.22);
      ctx.fill();
      ctx.fillStyle = '#8a5f37';
      const ties = L.rows * 3;
      for (let i = 0; i < ties; i++) {
        const ty = top + ((i + 0.5) / ties) * len;
        ctx.fillRect(p.x - rw * 0.62, ty - s * 0.09, rw * 1.24, s * 0.18);
      }
      ctx.fillStyle = '#c59758';
      ctx.fillRect(p.x - rw * 0.42, top + 3, Math.max(2, s * 0.1), len - 6);
      ctx.fillRect(p.x + rw * 0.42 - Math.max(2, s * 0.1), top + 3, Math.max(2, s * 0.1), len - 6);
    }

    // ---- wagons waiting in lanes and parked in the siding
    const moving = this.anim ? this.anim.cart.id : -1;
    const ease = 1 - Math.exp(-dt / 75);
    const live = new Set<number>();
    const place = (id: number, tx: number, ty: number, tk: number): Shown => {
      live.add(id);
      let d = this.disp.get(id);
      if (!d) {
        d = { x: tx, y: ty + L.rowH * 0.25, k: tk * 0.6 };
        this.disp.set(id, d);
      }
      d.x = lerp(d.x, tx, ease);
      d.y = lerp(d.y, ty, ease);
      d.k = lerp(d.k, tk, ease);
      return d;
    };
    const squash = (id: number): { sx: number; sy: number; dx: number } => {
      let sx = 1;
      let sy = 1;
      let dx = 0;
      const w0 = this.wiggle.get(id);
      if (w0 !== undefined) {
        const age = now - w0;
        if (age > 420) this.wiggle.delete(id);
        else if (age > 0) dx = Math.sin(age / 22) * (1 - age / 420) * s * 0.16;
      }
      if (this.pressed && this.pressed.id === id) {
        const age = now - this.pressed.t;
        if (age < 160) {
          sx = 1 + 0.14 * (1 - age / 160);
          sy = 1 - 0.16 * (1 - age / 160);
        }
      }
      return { sx, sy, dx };
    };

    const done = sim.left === 0;
    for (let l = 0; l < L.lanes.length; l++) {
      const p = L.lanes[l]!;
      const lane = level.lanes[l]!;
      const head = sim.heads[l]!;
      const hidden = lane.length - head - L.rows;
      for (let j = Math.min(lane.length - 1, head + L.rows - 1); j >= head; j--) {
        const cart = lane[j]!;
        if (cart.id === moving) continue;
        const row = j - head;
        const front = row === 0;
        const d = place(cart.id, p.x, p.y + row * L.rowH, front ? 1 : 0.84);
        const q = squash(cart.id);
        const bob = front && !done ? Math.sin(now / 420 + l * 1.7) * s * 0.05 : 0;
        const fade = row === L.rows - 1 && hidden > 0 ? 0.3 : front ? 1 : 0.62;
        const glow = front && this.attract && !this.anim ? 0.5 + 0.5 * Math.sin(now / 240) : 0;
        drawWagon(ctx, d.x + q.dx, d.y + bob, L.laneWag * d.k, cart.color, cart.shots, { sx: q.sx, sy: q.sy, alpha: fade, glow });
      }
      if (hidden > 0) drawPixelText(ctx, `+${hidden}`, p.x, p.y + (L.rows - 1) * L.rowH + L.rowH * 0.02, L.labelPx * 1.5, '#fdf6e3', INK);
    }
    for (let i = 0; i < L.bay.length; i++) {
      const cart = sim.bay[i];
      if (!cart || cart.id === moving) continue;
      const b = L.bay[i]!;
      const d = place(cart.id, b.x + b.w / 2, b.y + b.h / 2, 1);
      const q = squash(cart.id);
      const bob = Math.sin(now / 380 + i * 2.1) * s * 0.04;
      drawWagon(ctx, d.x + q.dx, d.y + bob, L.bayWag * d.k, cart.color, cart.shots, { sx: q.sx, sy: q.sy });
    }
    for (const id of [...this.disp.keys()]) if (!live.has(id)) this.disp.delete(id);

    // ---- the wagon on the move
    const a = this.anim;
    if (a) {
      const tt = now - a.t0;
      const u = (tt - T_HOP) / PER - 1;
      const shots = a.cart.shots - a.fired;
      if (tt < T_HOP) {
        const f = easeInOut(clamp01(tt / T_HOP));
        const x = lerp(a.from.x, L.entry.x, f);
        const y = lerp(a.from.y, L.entry.y, f) - Math.sin(Math.PI * f) * s * 1.6;
        drawWagon(ctx, x, y, lerp(a.fromSize, L.wag, f), a.cart.color, shots, { sy: 1 + 0.12 * Math.sin(Math.PI * f), sx: 1 - 0.08 * Math.sin(Math.PI * f) });
      } else if (tt < Math.min(a.tEmpty, a.tLapEnd)) {
        const p = this.trackPos(u);
        const stop = Math.max(0, Math.min(STOPS - 1, Math.round(u)));
        const side = Math.floor(stop / N);
        // sight line: what this stop can see right now
        if (u > -0.5 && u < STOPS - 0.5 && shots > 0) {
          const line = LINES[stop]!;
          let target = -1;
          for (let d = 0; d < N; d++) {
            const c = line[d]!;
            if (!this.aimed[c]) {
              target = c;
              break;
            }
          }
          const sp = this.stopPos(stop);
          const end = target >= 0 ? this.cellCenter(target) : this.cellCenter(line[N - 1]!);
          const match = target >= 0 && this.cells[target] === a.cart.color;
          ctx.strokeStyle = match ? 'rgba(255,255,255,0.85)' : 'rgba(46,42,69,0.22)';
          ctx.lineWidth = Math.max(1.5, s * (match ? 0.12 : 0.07));
          ctx.setLineDash(match ? [] : [s * 0.18, s * 0.18]);
          ctx.beginPath();
          ctx.moveTo(sp.x, sp.y);
          ctx.lineTo(end.x, end.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const rock = Math.sin(u * 2.1) * 0.05;
        drawWagon(ctx, p.x, p.y + Math.abs(Math.sin(u * 1.05)) * -s * 0.05, L.wag, a.cart.color, shots, { aim: side, roll: u * 0.9, rot: rock });
      } else if (a.res.leftover === 0) {
        const f = clamp01((tt - a.tEmpty) / T_POOF);
        const p = this.trackPos(a.res.hits[a.res.hits.length - 1]!.stop + 1);
        const k = f < 0.35 ? 1 + 0.35 * (f / 0.35) : 1.35 * (1 - (f - 0.35) / 0.65);
        if (k > 0.02) drawWagon(ctx, p.x, p.y - f * s * 0.8, L.wag * k, a.cart.color, 0, { rot: f * 2.4, alpha: 1 - f * 0.6 });
      } else if (a.res.jam) {
        const f = clamp01((tt - a.tLapEnd) / T_JAM);
        const shake = Math.sin(f * 40) * (1 - f) * s * 0.3;
        drawWagon(ctx, L.entry.x + shake, L.entry.y, L.wag, a.cart.color, shots, {});
      } else if (a.slot) {
        const f = easeInOut(clamp01((tt - a.tLapEnd) / T_PARK));
        const x = lerp(L.entry.x, a.slot.x, f);
        const y = lerp(L.entry.y, a.slot.y, f) - Math.sin(Math.PI * f) * s * 1.5;
        drawWagon(ctx, x, y, lerp(L.wag, L.bayWag, f), a.cart.color, shots, { sy: 1 + 0.1 * Math.sin(Math.PI * f) });
      }
    } else if (sim.jammed && level) {
      // the wagon that could not park stays stuck at the start pad, flashing
      const f = 0.5 + 0.5 * Math.sin(now / 140);
      ctx.fillStyle = `rgba(255,80,80,${0.25 + 0.3 * f})`;
      ctx.beginPath();
      ctx.arc(L.entry.x, L.entry.y, t * 0.75, 0, Math.PI * 2);
      ctx.fill();
      drawPixelText(ctx, '!', L.entry.x, L.entry.y, s * 0.2, '#ffffff', '#c22');
    }

    // ---- paint in flight
    for (const b of this.blobs) {
      const f = clamp01((now - b.t0) / b.d);
      const x = lerp(b.from.x, b.to.x, f);
      const y = lerp(b.from.y, b.to.y, f) - Math.sin(Math.PI * f) * s * 0.45;
      const sw = PALETTE[b.color]!;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sw.hex;
      ctx.beginPath();
      ctx.arc(x, y, s * 0.23, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sw.light;
      ctx.beginPath();
      ctx.arc(x - s * 0.07, y - s * 0.07, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }

    // ---- particles
    for (const p of this.parts) {
      const age = now - p.t0;
      if (age < 0) continue;
      const f = age / p.life;
      const x = p.x + p.vx * age;
      const y = p.y + p.vy * age + 0.5 * p.g * age * age;
      ctx.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1;
      ctx.fillStyle = p.color;
      if (p.square) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(age / 180 + p.vx * 60);
        ctx.fillRect(-p.r, -p.r, p.r * 2, p.r * 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, p.r * (1 - f * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
