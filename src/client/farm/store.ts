// Keeps the farm in step with the server. Taps change the farm at once (the same rules run here);
// actions are sent in small batches and the server's copy replaces ours when it answers.
import { applyAll, newFarm, step, type Action, type Farm, type FarmEvent, type Stamped } from '../../shared/farm/rules';
import type { AwaySummary, FarmResponse, MarketOp } from '../../shared/farm/api';
import { onReddit } from '../lib/platform';
import { demoFarm } from './demo';

type Listener = () => void;
type EventListener = (ev: FarmEvent[]) => void;

const LOCAL_KEY = 'candyfarm:offline';
const FLUSH_MS = 700;
/** Clock ticks alone are sent less often; any real action sends them along at once. */
const TICK_FLUSH_MS = 5000;
const TICK_MS = 1000;
/** While the game is on screen, ask the server for news this often (anything waiting is sent first):
 * sales from your stall and royalties arrive even if you are only watching. */
const NEWS_MS = 60_000;

/** What the farm screen needs from whatever runs the farm (your farm, or a Daily Rush). */
export type FarmLike = {
  readonly farm: Farm;
  act(a: Action): FarmEvent[];
  now(): number;
  readonly offline: boolean;
};

export class FarmStore implements FarmLike {
  user: string | null = null;
  offline = false;
  ready = false;
  /** Set when the server put the basket away because the player had been gone. */
  cameBack = false;
  /** What happened while the player was gone, when they were gone a while. */
  back: AwaySummary | null = null;
  private confirmed!: Farm;
  private inflight: Stamped[] = [];
  private pending: Stamped[] = [];
  private offset = 0;
  private cache: Farm | null = null;
  private listeners = new Set<Listener>();
  private eventListeners = new Set<EventListener>();
  private flushTimer: number | null = null;
  private lastTick = 0;
  /** True while a market request runs; batches wait so the two never overwrite each other. */
  private busy = false;
  /** While a Daily Rush runs, your own farm's clock stands still (trucks wait, nothing melts). */
  paused = false;
  /** Look-comparison mode: a frozen sample farm, nothing saved. */
  demo = false;

  now = (): number => Date.now() + this.offset;

  async load(): Promise<void> {
    const q = new URLSearchParams(location.search);
    const demo = !onReddit && q.has('demo');
    if (demo) {
      this.offline = true;
      this.demo = true;
      this.confirmed = demoFarm(Date.now(), q.get('demo') === 'full', Number(q.get('plots')) || 0);
      this.ready = true;
      this.emit();
      return;
    }
    try {
      const res = await fetch('/api/farm/state');
      if (res.status === 401) throw new Error('offline');
      if (!res.ok) throw new Error(`state ${res.status}`);
      const data = (await res.json()) as FarmResponse;
      this.user = data.user;
      this.offset = data.now - Date.now();
      this.confirmed = data.farm;
      this.cameBack = !!data.away;
      this.back = data.back ?? null;
    } catch {
      // Logged out (or the server is unreachable): play on this device only.
      this.offline = true;
      let f: Farm | null = null;
      try {
        const raw = localStorage.getItem(LOCAL_KEY);
        if (raw) f = JSON.parse(raw) as Farm;
      } catch {
        f = null;
      }
      this.confirmed = f ?? newFarm(`guest-${Math.random().toString(36).slice(2)}`, Date.now());
    }
    this.ready = true;
    this.lastTick = Date.now();
    window.setInterval(() => this.tick(), TICK_MS);
    window.setInterval(() => {
      if (document.visibilityState === 'visible' && !this.busy && !this.inflight.length) void this.reload(); // sends what is waiting first
    }, NEWS_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.act({ t: 'away' });
        void this.flush();
      } else {
        this.lastTick = Date.now();
      }
    });
    this.emit();
  }

  /** The farm as the player sees it: the server's copy plus actions not yet confirmed. */
  get farm(): Farm {
    if (!this.cache) this.cache = applyAll(this.confirmed, [...this.inflight, ...this.pending]).farm;
    return this.cache;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onEvents(fn: EventListener): () => void {
    this.eventListeners.add(fn);
    return () => this.eventListeners.delete(fn);
  }

  /** Does an action now. Returns the events it caused (e.g. 'rejected'), so the UI can react. */
  act(a: Action): FarmEvent[] {
    if (!this.ready) return [];
    const at = this.now();
    const stamped = { ...a, at } as Stamped;
    const f = structuredClone(this.farm);
    const ev: FarmEvent[] = [];
    step(f, stamped, at, ev);
    if (ev.some((e) => e.e === 'rejected')) {
      // Nothing changed except possibly trucks arriving; keep a tick-free record anyway so time flows.
      if (a.t !== 'tick') return ev;
    }
    const last = this.pending[this.pending.length - 1];
    // Ticks are merged to keep requests small, but never across a truck arriving or a crop ripening:
    // the server applies a merged tick in one go, so patience and melting would drift apart.
    const before = this.farm;
    const crosses = (from: number) => before.nextTruckAt <= at || before.plots.some((p) => p.readyAt !== undefined && p.readyAt > from && p.readyAt <= at);
    if (a.t === 'tick' && last && last.t === 'tick' && last.dt + a.dt <= 10 && !crosses(last.at)) {
      // Merge ticks so a batch stays small.
      this.pending[this.pending.length - 1] = { ...last, dt: last.dt + a.dt, at };
    } else {
      this.pending.push(stamped);
    }
    this.cache = f;
    this.emit();
    if (ev.length) this.eventListeners.forEach((fn) => fn(ev));
    this.scheduleFlush(a.t === 'tick' && !ev.length ? TICK_FLUSH_MS : FLUSH_MS);
    return ev;
  }

  private tick(): void {
    const t = Date.now();
    const dt = Math.min(5, (t - this.lastTick) / 1000);
    this.lastTick = t;
    if (document.visibilityState === 'hidden' || dt <= 0 || this.paused) return;
    this.act({ t: 'tick', dt });
  }

  private flushDue = 0;
  private scheduleFlush(ms = FLUSH_MS): void {
    const due = Date.now() + ms;
    if (this.flushTimer !== null) {
      if (due >= this.flushDue) return;
      window.clearTimeout(this.flushTimer);
    }
    this.flushDue = due;
    this.flushTimer = window.setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, ms);
  }

  private async flush(): Promise<void> {
    if (this.demo) return;
    if (this.offline) {
      this.confirmed = this.farm;
      this.pending = [];
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(this.confirmed));
      } catch {
        /* storage full or blocked: keep playing */
      }
      return;
    }
    if (this.busy || this.inflight.length || !this.pending.length) return;
    this.inflight = this.pending;
    this.pending = [];
    try {
      const res = await fetch('/api/farm/act', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actions: this.inflight }),
        keepalive: true,
      });
      if (!res.ok) throw new Error(`act ${res.status}`);
      const data = (await res.json()) as FarmResponse;
      this.confirmed = data.farm;
      this.offset = data.now - Date.now();
      this.inflight = [];
    } catch (e) {
      console.error('sync failed, will retry', e);
      this.pending = [...this.inflight, ...this.pending];
      this.inflight = [];
    }
    this.cache = null;
    this.emit();
    if (this.pending.length) this.scheduleFlush();
  }

  /** Sends what is pending, then takes a fresh copy of the farm from the server. */
  async reload(): Promise<void> {
    if (this.offline) return;
    while (this.inflight.length || this.busy) await new Promise((r) => setTimeout(r, 60));
    await this.flush();
    while (this.inflight.length) await new Promise((r) => setTimeout(r, 60));
    this.busy = true;
    try {
      const res = await fetch('/api/farm/state');
      if (res.ok) {
        const data = (await res.json()) as FarmResponse;
        this.confirmed = data.farm;
        this.offset = data.now - Date.now();
        this.cache = null;
        this.emit();
      }
    } finally {
      this.busy = false;
    }
  }

  /**
   * A market request. Sends everything not yet confirmed first, then runs the request on its own,
   * and takes the farm the server answers with.
   */
  async market(path: string, body: unknown): Promise<MarketOp | null> {
    if (this.offline) return null;
    while (this.inflight.length || this.busy) await new Promise((r) => setTimeout(r, 60));
    await this.flush();
    while (this.inflight.length) await new Promise((r) => setTimeout(r, 60));
    this.busy = true;
    try {
      const res = await fetch(`/api/market/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(`${path} ${res.status}`);
      const data = (await res.json()) as MarketOp;
      this.confirmed = data.farm;
      this.offset = data.now - Date.now();
      this.cache = null;
      this.emit();
      return data;
    } catch (e) {
      console.error('market request failed', e);
      return null;
    } finally {
      this.busy = false;
      if (this.pending.length) this.scheduleFlush();
    }
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }
}

export const store = new FarmStore();
