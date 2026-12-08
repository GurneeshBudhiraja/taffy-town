// The farm field in 3D. Gestures on the farm:
// - a tap on a plot does its next step (plant / water / pick); a long press opens its card
// - a drag moves the land; two fingers zoom (and move); a tap on locked land opens the buy card
// - a drag that starts on a plot's bubble (seed, drop, basket) is a swipe: it does that step to
//   every plot it crosses
// In a Daily Rush the land hardly moves, so any drag that starts on a plot is a swipe.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject, type WheelEvent } from 'react';
import { isRipe, type Farm } from '../../../shared/farm/rules';
import { CANDY, plotPrice } from '../../../shared/farm/candies';
import { CandyArt, Coin, Drop, MenuIcon } from '../art';
import type { Pop, Sheet } from '../App';
import type { FarmLike } from '../store';
import { featuredLand, span, toolFor } from '../util';
import { sfx } from '../sound';
import { loadModels } from './models';
import { FarmScene, growth } from './scene';

const STATS = new URLSearchParams(location.search).has('stats');
// Playtests (game.html?probe): where each plot is on screen and what a tap on it would do, for the
// test player in tools/playtest. Nothing is added to the page without the flag.
const PROBE = new URLSearchParams(location.search).has('probe');
type Tool = 'plant' | 'water' | 'harvest';

export const Field = ({
  st: fs,
  farm,
  now,
  pops,
  onSheet,
  glide = false,
  focus = null,
  readOnly = false,
  onPlotTap,
  lane = 0,
  calm = false,
  asleep = false,
}: {
  st: FarmLike;
  farm: Farm;
  now: number;
  pops: Pop[];
  onSheet: (s: Sheet) => void;
  /** Becomes true when the intro fades: the camera glides down onto the farm. */
  glide?: boolean;
  /** A plot the guide is pointing at. */
  focus?: number | null;
  /** Someone else's farm: look around (drag, zoom), but taps do nothing. */
  readOnly?: boolean;
  /** Read-only farms: a tap on a plot (used to water a neighbour's dry plot). */
  onPlotTap?: (i: number) => void;
  /** Extra room (px) to keep clear above the vans while Granny talks there. */
  lane?: number;
  /** Granny's first tour: nothing to buy or boost is shown yet, so the screen has one thing to do. */
  calm?: boolean;
  /** Hidden behind a full-screen panel (the Market, the Lab): the farm stops drawing until it shows again. */
  asleep?: boolean;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const trailCv = useRef<HTMLCanvasElement>(null);
  const trail = useTrail(trailCv);
  const overlay = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<FarmScene | null>(null);
  const build = !farm.rush;

  useEffect(() => {
    let alive = true;
    let sc: FarmScene | null = null;
    let retry = 0;
    // Load the models; on a failed download try again a few times, a little later each time.
    const start = (tries: number) => {
      loadModels()
        .then((m) => {
          if (!alive || !box.current || !overlay.current) return;
          sc = new FarmScene(box.current, overlay.current, m, () => fs.now());
          setScene(sc);
        })
        .catch(() => {
          if (alive && tries < 4) retry = window.setTimeout(() => start(tries + 1), 1500 * (tries + 1));
        });
    };
    start(0);
    return () => {
      alive = false;
      window.clearTimeout(retry);
      sc?.dispose();
    };
  }, [fs]);

  useEffect(() => {
    if (!PROBE || !scene) return;
    Object.assign(window, {
      __plots: () => fs.farm.plots.map((p, i) => ({ i, candy: p.candy, stage: p.stage, tool: toolFor(fs.farm, p, fs.now()), ...scene.plotOnScreen(p.x, p.y) })),
    });
  }, [scene, fs]);

  useEffect(() => {
    scene?.setFarm(farm, build, !readOnly && !calm);
    scene?.poke(600);
  }, [scene, farm, build, readOnly, calm]);

  useEffect(() => {
    scene?.setPaused(asleep);
  }, [scene, asleep]);

  useEffect(() => {
    scene?.setLane(lane);
  }, [scene, lane]);

  const glided = useRef(false);
  useEffect(() => {
    if (!glide || !scene || glided.current) return;
    glided.current = true;
    scene.glideIn();
  }, [glide, scene]);

  const g = useRef<{
    pts: Map<number, { x: number; y: number }>;
    mode: 'none' | 'pan' | 'swipe' | 'pinch' | 'press';
    start: { x: number; y: number };
    plot: number | null;
    frontier: { x: number; y: number } | null;
    tool: Tool | null;
    done: Set<number>;
    timer: number | null;
    pinch0: number;
    zoom0: number;
    longFired: boolean;
    last: { x: number; y: number } | null;
    /** From the finger to the plot point it works on (a bubble floats above its plot). */
    off: { x: number; y: number };
  }>({ pts: new Map(), mode: 'none', start: { x: 0, y: 0 }, plot: null, frontier: null, tool: null, done: new Set(), timer: null, pinch0: 0, zoom0: 15, longFired: false, last: null, off: { x: 0, y: 0 } });

  /** Seeds in the bag a bare, seedless plot offers: five, or as many as the coins stretch to (0 = none). */
  const bagFor = (f: Farm, i: number): number => {
    const p = f.plots[i];
    if (!build || readOnly || !p || p.stage !== 'empty' || (f.seeds[p.candy] ?? 0) > 0) return 0;
    return Math.min(5, Math.floor(f.coins / CANDY[p.candy].seed));
  };
  /** One tap on a plot that is out of seeds buys a small bag and sows it. */
  const quickBuy = (i: number): boolean => {
    const n = bagFor(fs.farm, i);
    if (n < 1) return false;
    fs.act({ t: 'buySeeds', c: fs.farm.plots[i]!.candy, n });
    return doTool(i, 'plant');
  };
  const doTool = (i: number, tool: Tool): boolean => {
    const f = fs.farm;
    const p = f.plots[i];
    if (!p || toolFor(f, p, fs.now()) !== tool) return false;
    fs.act({ t: tool, i });
    // One sound for the whole gesture: a swipe across ten plots sounds once, not ten times.
    if (g.current.done.size === 0) sfx(tool);
    return true;
  };
  // The mouse pointer says what a press will do here: a sprout, a drop or a basket over a plot that is
  // ready for that step, a hand over anything else that can be tapped, an open hand over land that
  // only moves, and a closed one while it is moving.
  const cur = (c: 'grab' | 'grabbing' | 'point' | Tool) => {
    if (box.current && box.current.dataset.cur !== c) box.current.dataset.cur = c;
  };
  const hover = (x: number, y: number) => {
    if (!scene) return;
    if (readOnly) return cur('grab');
    if (build && boostAt(x, y) !== null) return cur('point');
    const handle = build ? bubbleAt(x, y) : null;
    if (handle) return cur(handle.tool);
    for (const el of overlay.current?.querySelectorAll<HTMLElement>('.cf-sale') ?? []) {
      const r = el.getBoundingClientRect();
      if (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6) return cur('point');
    }
    const hit = scene.pick(x, y);
    if (hit && 'plot' in hit) {
      const p = fs.farm.plots[hit.plot];
      return cur((p && toolFor(fs.farm, p, fs.now())) ?? 'point');
    }
    cur('grab');
  };
  const mid = () => {
    const [a, b] = [...g.current.pts.values()];
    return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, d: Math.hypot(a!.x - b!.x, a!.y - b!.y) };
  };

  const down = (e: PointerEvent) => {
    if (!scene) return;
    const st = g.current;
    try {
      box.current?.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture (e.g. a pen lifted at once); the gesture still works */
    }
    st.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pts.size === 2) {
      const m = mid();
      st.mode = 'pinch';
      st.pinch0 = m.d;
      st.zoom0 = scene.getZoom();
      scene.panStart(m.x, m.y);
      if (st.timer) window.clearTimeout(st.timer);
      return;
    }
    st.start = { x: e.clientX, y: e.clientY };
    if (readOnly) {
      scene.panStart(e.clientX, e.clientY);
      st.mode = 'pan';
      const hit = scene.pick(e.clientX, e.clientY);
      st.plot = hit && 'plot' in hit ? hit.plot : null;
      st.frontier = null;
      cur('grabbing');
      return;
    }
    st.done = new Set();
    st.longFired = false;
    st.last = null;
    st.off = { x: 0, y: 0 };
    const boost = build ? boostAt(e.clientX, e.clientY) : null;
    if (boost !== null) {
      // The potion beside a growing plot's timer: one tap boosts that plot.
      fs.act({ t: 'fert', i: boost });
      sfx('boost');
      st.mode = 'none';
      st.plot = null;
      st.frontier = null;
      st.tool = null;
      return;
    }
    scene.panStart(e.clientX, e.clientY);
    const hit = scene.pick(e.clientX, e.clientY);
    st.plot = hit && 'plot' in hit ? hit.plot : null;
    st.frontier = hit && 'frontier' in hit ? hit.frontier : null;
    // A press on a seedless plot's bubble means that plot, whatever land shows through behind the bubble.
    const owner = build ? seedlessAt(e.clientX, e.clientY) : null;
    if (owner !== null) {
      st.plot = owner;
      st.frontier = null;
    }
    st.mode = st.plot !== null ? 'press' : 'pan';
    st.tool = null;
    const handle = build ? bubbleAt(e.clientX, e.clientY) : null;
    if (handle) {
      // A drag from a bubble works on every plot of that kind it crosses.
      st.plot = handle.i;
      st.tool = handle.tool;
      st.off = { x: handle.x - e.clientX, y: handle.y - e.clientY };
      if (doTool(handle.i, handle.tool)) st.done.add(handle.i);
      st.mode = 'swipe';
    } else if (build && st.plot !== null) {
      // On the farm a plot waits for the finger to lift (a tap) or move (the land moves).
      const i = st.plot;
      st.tool = toolFor(fs.farm, fs.farm.plots[i]!, fs.now());
      st.timer = window.setTimeout(() => {
        if (st.mode === 'press') {
          st.longFired = true;
          st.mode = 'none';
          onSheet({ k: 'plot', i });
        }
      }, 600);
    } else if (st.plot !== null) {
      const i = st.plot;
      st.tool = toolFor(fs.farm, fs.farm.plots[i]!, fs.now());
      if (st.tool === 'water' || st.tool === 'harvest') {
        // Act at once: a tap and the start of a swipe feel the same and nothing waits on a timer.
        if (doTool(i, st.tool)) st.done.add(i);
        st.mode = 'swipe';
      } else if (st.tool === 'plant') {
        // Empty plots wait for the finger to lift or move, so a long press can open the plot's card.
        st.timer = window.setTimeout(() => {
          if (st.mode === 'press') {
            st.longFired = true;
            st.mode = 'none';
            onSheet({ k: 'plot', i });
          }
        }, 600);
      }
    }
    cur(st.mode === 'swipe' && st.tool ? st.tool : st.mode === 'pan' ? 'grabbing' : (st.tool ?? 'point'));
  };

  const move = (e: PointerEvent) => {
    const st = g.current;
    // A mouse moving with no button held: only the pointer changes.
    if (scene && st.pts.size === 0 && e.pointerType === 'mouse') return hover(e.clientX, e.clientY);
    if (!scene || !st.pts.has(e.pointerId)) return;
    st.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.mode === 'pinch' && st.pts.size >= 2) {
      const m = mid();
      scene.setZoom((st.zoom0 * (st.pinch0 || m.d)) / Math.max(20, m.d));
      scene.panMove(m.x, m.y);
      return;
    }
    const far = Math.hypot(e.clientX - st.start.x, e.clientY - st.start.y) > 8;
    if (st.mode === 'press' && far) {
      if (st.timer) window.clearTimeout(st.timer);
      if (st.tool && !build) {
        st.mode = 'swipe';
        if (doTool(st.plot!, st.tool)) st.done.add(st.plot!);
      } else st.mode = 'pan';
      cur(st.mode === 'swipe' && st.tool ? st.tool : 'grabbing');
    }
    if (st.mode === 'swipe' && st.tool) {
      // Check points along the finger's path so a fast swipe does not skip plots between samples.
      const from = st.last ?? st.start;
      const n = Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 16));
      for (let k = 1; k <= n; k++) {
        const hit = scene.groundHit(from.x + ((e.clientX - from.x) * k) / n + st.off.x, from.y + ((e.clientY - from.y) * k) / n + st.off.y);
        if (hit && 'plot' in hit && !st.done.has(hit.plot) && doTool(hit.plot, st.tool)) st.done.add(hit.plot);
      }
      st.last = { x: e.clientX, y: e.clientY };
      trail.add(e.clientX, e.clientY, st.tool);
    } else if (st.mode === 'pan' && far) {
      scene.panMove(e.clientX, e.clientY);
    }
  };

  const up = (e: PointerEvent) => {
    const st = g.current;
    st.pts.delete(e.pointerId);
    if (st.timer) window.clearTimeout(st.timer);
    const tap = Math.hypot(e.clientX - st.start.x, e.clientY - st.start.y) < 8;
    if (st.mode === 'press' && !st.longFired && st.plot !== null) {
      // A tap: do the plot's next step, or open its card to explain why it cannot be done.
      if (st.tool) doTool(st.plot, st.tool);
      else if (!quickBuy(st.plot)) onSheet({ k: 'plot', i: st.plot });
    } else if (readOnly && st.mode === 'pan' && st.plot !== null && tap) {
      onPlotTap?.(st.plot);
    } else if (st.mode === 'pan' && st.frontier && tap) {
      onSheet({ k: 'buy', ...st.frontier });
    }
    if (st.pts.size === 1 && scene) {
      // One finger left after a pinch: carry on moving from where it is.
      const [p] = [...st.pts.values()];
      scene.panStart(p!.x, p!.y);
      st.start = p!;
      st.mode = 'pan';
      st.frontier = null;
    }
    if (st.pts.size === 0) {
      st.mode = 'none';
      if (e.pointerType === 'mouse') hover(e.clientX, e.clientY);
      else cur('grab');
    }
  };

  /** The growing plot whose boost potion is under the finger. */
  const boostAt = (cx: number, cy: number): number | null => {
    for (const el of overlay.current?.querySelectorAll<HTMLElement>('[data-boost]') ?? []) {
      const r = el.getBoundingClientRect();
      if (cx < r.left - 7 || cx > r.right + 7 || cy < r.top - 7 || cy > r.bottom + 7) continue;
      const a = el.closest<HTMLElement>('[data-a]')?.dataset.a;
      const i = fs.farm.plots.findIndex((p) => `${p.x},${p.y}` === a);
      if (i >= 0) return i;
    }
    return null;
  };

  /** The plot whose bubble is under the finger, and what that bubble does. */
  const bubbleAt = (cx: number, cy: number): { i: number; tool: Tool; x: number; y: number } | null => {
    for (const el of overlay.current?.querySelectorAll<HTMLElement>('[data-tool]') ?? []) {
      const r = el.getBoundingClientRect();
      if (cx < r.left - 8 || cx > r.right + 8 || cy < r.top - 8 || cy > r.bottom + 8) continue;
      const a = el.closest<HTMLElement>('[data-a]')?.dataset.a;
      const i = fs.farm.plots.findIndex((p) => `${p.x},${p.y}` === a);
      const tool = el.dataset.tool as Tool;
      const p = fs.farm.plots[i];
      if (p && scene && toolFor(fs.farm, p, fs.now()) === tool) return { i, tool, ...scene.plotOnScreen(p.x, p.y) };
    }
    return null;
  };

  /** The plot whose "out of seeds" bubble is under a finger, if any. */
  const seedlessAt = (cx: number, cy: number): number | null => {
    for (const el of overlay.current?.querySelectorAll<HTMLElement>('.b3.seed.buy, .b3.seed.none') ?? []) {
      const r = el.getBoundingClientRect();
      if (cx < r.left - 6 || cx > r.right + 6 || cy < r.top - 6 || cy > r.bottom + 6) continue;
      const a = el.closest<HTMLElement>('[data-a]')?.dataset.a;
      const i = fs.farm.plots.findIndex((p) => `${p.x},${p.y}` === a);
      if (i >= 0) return i;
    }
    return null;
  };

  const wheel = (e: WheelEvent) => {
    scene?.setZoom(scene.getZoom() * (1 + e.deltaY * 0.0012));
  };

  // Labels over plots: what each plot needs and how long it has left. Locked land carries no label;
  // its sign is enough, and the buy panel shows the price.
  const labels: { a: string; el: ReactNode; keep?: boolean }[] = [];
  farm.plots.forEach((p, i) => {
    const a = `${p.x},${p.y}`;
    const ripe = isRipe(p, now);
    let el: ReactNode = null;
    if (readOnly) {
      // Someone else's farm: only what you can do there (water a thirsty plot); no timers.
      if (p.stage === 'dry' && onPlotTap)
        el = (
          <span className="b3 act water">
            <Drop size={26} />
          </span>
        );
    } else if (p.stage === 'empty') {
      // Bare soil: the candy this bed grows, with a plus. Greyed when you are out of its seeds.
      const none = (farm.seeds[p.candy] ?? 0) < 1;
      // Out of seeds: the bubble offers a small bag at its price (one tap buys and sows); it is grey
      // with a 0 only when there are not even coins for one seed.
      const bag = none ? bagFor(farm, i) : 0;
      el = (
        <span className={`b3 act seed ${none ? (bag ? 'buy' : 'none') : ''}`} data-tool={none ? undefined : 'plant'} data-buy={bag ? '' : undefined}>
          <CandyArt c={p.candy} size={28} />
          {bag ? (
            <i className="b3-price">
              <Coin size={12} />
              {bag * CANDY[p.candy].seed}
            </i>
          ) : (
            <i className="b3-plus">{none ? '0' : '+'}</i>
          )}
        </span>
      );
    } else if (p.stage === 'dry') {
      el = (
        <span className="b3 act water" data-tool="water">
          <Drop size={26} />
        </span>
      );
    } else if (!ripe) {
      // Growing: the time left over a bar that fills as the candy grows.
      el = (
        <span className={`b3t ${p.fert ? 'fert' : ''}`}>
          {build && !readOnly && !calm && !p.fert && farm.fert > 0 && (p.readyAt ?? now) - now > 3000 && (
            <span className="b3-boost" data-boost aria-label="Boost this plot">
              <MenuIcon name="boost" size={24} />
            </span>
          )}
          <b className="ol">{span((p.readyAt ?? now) - now)}</b>
          <i>
            <u style={{ width: `${Math.round(growth(p, now) * 100)}%` }} />
          </i>
        </span>
      );
    } else if (build) {
      // Ripe: the candy itself in a gold bubble that hops; in its last seconds it turns red and counts down.
      const melting = p.melt !== undefined && p.melt <= 10;
      el = (
        <span className={`b3 act pick ${melting ? 'melt' : ''}`} data-tool="harvest">
          <CandyArt c={p.candy} size={30} />
          {melting && <em className="ol">{Math.ceil(p.melt ?? 0)}</em>}
        </span>
      );
    }
    const pp = pops.filter((x) => x.i === i);
    if (focus === i)
      labels.push({
        a: `${a},g`,
        el: (
          <span className="cf-target">
            <i />
            <b />
          </span>
        ),
      });
    if (el || pp.length)
      labels.push({
        a,
        el: (
          <>
            {el}
            {pp.map((x) => (
              <span key={x.id} className="b3 pop">
                {x.text}
              </span>
            ))}
          </>
        ),
      });
  });
  // The one piece of land for sale carries its price.
  const sale = build && !readOnly && !calm ? featuredLand(farm) : null;
  if (sale) {
    const price = plotPrice(farm.plots.length + 1);
    labels.push({
      a: `${sale.x},${sale.y}`,
      keep: true,
      el: (
        <span className={`cf-sale ${farm.coins >= price ? 'can' : ''}`}>
          <i>+</i>
          <small className="ol">
            <Coin size={16} /> {price}
          </small>
        </span>
      ),
    });
  }
  return (
    <div
      ref={box}
      className="cf-field cf-field3d"
      onPointerDown={(e) => {
        scene?.poke();
        down(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons) scene?.poke();
        move(e);
      }}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={(e) => {
        scene?.poke();
        wheel(e);
      }}
    >
      <canvas ref={trailCv} className="cf-trail" aria-hidden="true" />
      <div ref={overlay} className="cf-labels" aria-hidden="true">
        {labels.map((l) => (
          <div key={l.a} data-a={l.a} data-keep={l.keep ? '' : undefined} className="a3">
            {l.el}
          </div>
        ))}
      </div>
      {!scene && <div className="cf-field-loading">Opening the farm…</div>}
      {STATS && scene && <Stats scene={scene} />}
    </div>
  );
};

const Stats = ({ scene }: { scene: FarmScene }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  const s = scene.stats;
  return (
    <div className="cf-stats">
      {s.fps} fps · {s.draws} draws · {Math.round(s.tris / 1000)}k triangles · sharpness {s.dpr}x
    </div>
  );
};

const TRAIL = { harvest: "255, 250, 235", water: "120, 190, 255", plant: "232, 205, 150" } as const;
const TRAIL_MS = 260;

/**
 * The swipe trail: a tapering stroke that follows the finger while it sweeps plots, coloured by what
 * the swipe does (a bright slash for picking, blue for watering, wheat for sowing). Drawn on a 2D canvas
 * over the farm, only while there is something to draw.
 */
const useTrail = (cv: RefObject<HTMLCanvasElement | null>) => {
  const pts = useRef<{ x: number; y: number; t: number }[]>([]);
  const colour = useRef<string>(TRAIL.harvest);
  const raf = useRef(0);
  const draw = useRef<() => void>(() => {});
  useEffect(() => {
    draw.current = () => {
      const c = cv.current;
      const ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (c.width !== Math.round(r.width * dpr)) {
        c.width = Math.round(r.width * dpr);
        c.height = Math.round(r.height * dpr);
      }
      const now = performance.now();
      pts.current = pts.current.filter((p) => now - p.t < TRAIL_MS);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, r.width, r.height);
      const p = pts.current;
      ctx.lineCap = "round";
      for (let i = 1; i < p.length; i++) {
        const age = (now - p[i]!.t) / TRAIL_MS;
        ctx.strokeStyle = `rgba(${colour.current}, ${0.9 * (1 - age)})`;
        ctx.lineWidth = 14 * (1 - age) + 1;
        ctx.shadowColor = `rgba(${colour.current}, 0.8)`;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(p[i - 1]!.x - r.left, p[i - 1]!.y - r.top);
        ctx.lineTo(p[i]!.x - r.left, p[i]!.y - r.top);
        ctx.stroke();
      }
      raf.current = p.length ? requestAnimationFrame(draw.current) : 0;
    };
    return () => cancelAnimationFrame(raf.current);
  }, [cv]);
  return {
    add: (x: number, y: number, tool: "plant" | "water" | "harvest" | null) => {
      colour.current = TRAIL[tool ?? "harvest"];
      pts.current.push({ x, y, t: performance.now() });
      if (!raf.current) raf.current = requestAnimationFrame(draw.current);
    },
  };
};
