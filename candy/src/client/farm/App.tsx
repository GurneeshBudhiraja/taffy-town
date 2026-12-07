import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type PointerEvent,
  type WheelEvent,
} from "react";
import {
  CANDY,
  CANDIES,
  FERTILISER_PRICE,
  LEVEL_XP,
  plotPrice,
  truckRules,
  type CandyId,
} from "../../shared/farm/candies";
import {
  canFill,
  have,
  isRipe,
  level,
  tipFor,
  type Farm,
  type FarmEvent,
  type Plot,
} from "../../shared/farm/rules";
import {
  Bottle,
  CandyArt,
  Coin,
  Drop,
  Jar,
  Lock,
  Sack,
  SeedMound,
  Sprout,
  Stall,
  TruckArt,
} from "./art";
import { MarketSheet, StallSheet } from "./market";
import { Rush, useRushToday } from "./rush";
import { store, type FarmLike } from "./store";

const params = new URLSearchParams(location.search);
/** The art direction. Chosen in phase 4; ?look= switches it for comparing. */
export const LOOK = params.get('look') ?? 'base';
document.documentElement.className = `look-${LOOK}`;
const initialSheet = ((): Sheet => {
  const k = params.get('sheet');
  if (k === 'market' || k === 'stall' || k === 'seeds' || k === 'pantry') return { k };
  return null;
})();

const CELL = 92;
const PLOT = 84;

const secs = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 60
    ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`
    : `${s}s`;
};

export type Sheet =
  | null
  | { k: "seeds" }
  | { k: "pantry" }
  | { k: "market"; c?: CandyId }
  | { k: "stall" }
  | { k: "plot"; i: number }
  | { k: "buy"; x: number; y: number };
type Toast = { id: number; text: string; tone?: "good" | "bad" };
export type Pop = { id: number; i: number; text: string };

const useFarm = (): Farm | null =>
  useSyncExternalStore(
    (fn) => store.subscribe(fn),
    () => (store.ready ? store.farm : null),
  );

const useClock = (ms = 250): number => {
  const [t, setT] = useState(() => store.now());
  useEffect(() => {
    const id = window.setInterval(() => setT(store.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return t;
};

/** What a tap or swipe does to a plot right now. */
const toolFor = (
  f: Farm,
  p: Plot,
  now: number,
): "plant" | "water" | "harvest" | null => {
  if (p.stage === "empty") return (f.seeds[p.candy] ?? 0) > 0 ? "plant" : null;
  if (p.stage === "dry") return "water";
  if (isRipe(p, now)) return "harvest";
  return null;
};

export const App = () => {
  const farm = useFarm();
  const now = useClock();
  const [sheet, setSheet] = useState<Sheet>(initialSheet);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [coinBump, setCoinBump] = useState(0);
  const [rush, setRush] = useState(params.get('rush') === 'result');
  const [today, setToday, reloadToday] = useRushToday();
  const seq = useRef(1);
  useEffect(() => {
    store.paused = rush;
  }, [rush]);

  const toast = (text: string, tone?: Toast["tone"]) => {
    const id = seq.current++;
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    window.setTimeout(
      () => setToasts((t) => t.filter((x) => x.id !== id)),
      2600,
    );
  };
  const pop = (i: number, text: string) => {
    const id = seq.current++;
    setPops((p) => [...p, { id, i, text }]);
    window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 900);
  };

  const ready = farm !== null;
  useEffect(() => {
    if (ready && store.cameBack)
      toast("Welcome back! Your basket was put away safely.", "good");
  }, [ready]);

  useEffect(() => {
    return store.onEvents((evs: FarmEvent[]) => {
      for (const e of evs) {
        if (e.e === "harvested") pop(e.i, `+${e.n}`);
        if (e.e === "delivered") {
          toast(
            e.tip ? `+${e.coins} coins (tip ${e.tip})` : `+${e.coins} coins`,
            "good",
          );
          setCoinBump((n) => n + 1);
        }
        if (e.e === "truckLeft")
          toast("A truck got tired of waiting and left", "bad");
        if (e.e === "truckIn") toast("A truck pulled up!");
        if (e.e === "melted") toast("A ripe candy melted into the soil", "bad");
        if (e.e === "levelUp") {
          setBanner(`Level ${e.level}!`);
          window.setTimeout(() => setBanner(null), 2200);
        }
      }
    });
  }, []);

  if (!farm) {
    return (
      <div className="cf-loading">
        <CandyArt c="lollipop" size={72} className="cf-spin" />
        <div>Opening the farm…</div>
      </div>
    );
  }

  const lv = level(farm);
  const xpFrom = LEVEL_XP[lv - 1] ?? 0;
  const xpTo = LEVEL_XP[lv] ?? xpFrom + 100;
  const xpPct = Math.min(1, (farm.xp - xpFrom) / (xpTo - xpFrom));

  return (
    <div className={`cf look-${LOOK} dow-${new Date().getUTCDay()}`}>
      <header className="cf-hud">
        <div className="cf-level" title="Level">
          <span>{lv}</span>
          <i style={{ width: `${xpPct * 100}%` }} />
        </div>
        <button
          type="button"
          className={`cf-rushbtn ${today?.result ? "done" : ""}`}
          onClick={() => setRush(true)}
        >
          {today?.result ? `Rush ★${today.result.stars}` : "Daily Rush"}
        </button>
        <div key={coinBump} className="cf-coins cf-bump">
          <Coin size={22} />
          <b>{farm.coins}</b>
        </div>
      </header>

      <Field st={store} farm={farm} now={now} pops={pops} onSheet={setSheet} />

      <Hint farm={farm} now={now} />

      <div className="cf-bottom">
        <Basket
          st={store}
          farm={farm}
          onSell={() => setSheet({ k: "stall" })}
        />
        <Trucks
          st={store}
          farm={farm}
          now={now}
          onShop={(c) => setSheet({ k: "market", c })}
        />
        <nav className="cf-bar">
          <button type="button" onClick={() => setSheet({ k: "seeds" })}>
            <Sack size={26} />
            <span>Seeds</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "pantry" })}>
            <Jar size={26} />
            <span>Pantry</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "market" })}>
            <Coin size={24} />
            <span>Market</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "stall" })}>
            <Stall size={26} />
            <span>Stall</span>
            {farm.unread > 0 && <i className="cf-badge">{farm.unread}</i>}
          </button>
        </nav>
      </div>

      <div className="cf-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`cf-toast ${t.tone ?? ""}`}>
            {t.text}
          </div>
        ))}
      </div>
      {banner && <div className="cf-banner">{banner}</div>}
      {rush && (
        <Rush
          today={today}
          setToday={setToday}
          close={() => {
            setRush(false);
            void reloadToday();
          }}
        />
      )}

      {sheet && (
        <div className="cf-sheet-wrap" onClick={() => setSheet(null)}>
          <div
            className="cf-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
          >
            <i className="cf-grab" />
            {sheet.k === "seeds" && <SeedsSheet farm={farm} />}
            {sheet.k === "pantry" && <PantrySheet farm={farm} />}
            {sheet.k === "market" && (
              <MarketSheet farm={farm} start={sheet.c} toast={toast} />
            )}
            {sheet.k === "stall" && <StallSheet farm={farm} toast={toast} />}
            {sheet.k === "plot" && (
              <PlotSheet
                farm={farm}
                i={sheet.i}
                now={now}
                close={() => setSheet(null)}
              />
            )}
            {sheet.k === "buy" && (
              <BuySheet
                farm={farm}
                x={sheet.x}
                y={sheet.y}
                close={() => setSheet(null)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------------------------------------------------------- the field */

export const Field = ({
  st: fs,
  farm,
  now,
  pops,
  onSheet,
}: {
  st: FarmLike;
  farm: Farm;
  now: number;
  pops: Pop[];
  onSheet: (s: Sheet) => void;
}) => {
  const build = !farm.rush;
  const box = useMemo(() => {
    const xs = farm.plots.map((p) => p.x);
    const ys = farm.plots.map((p) => p.y);
    const m = build ? 1 : 0;
    return {
      minX: Math.min(...xs) - m,
      maxX: Math.max(...xs) + m,
      minY: Math.min(...ys) - m,
      maxY: Math.max(...ys) + m,
    };
  }, [farm.plots, build]);
  const frontier = useMemo(() => {
    const taken = new Set(farm.plots.map((p) => `${p.x},${p.y}`));
    const out = new Map<string, { x: number; y: number }>();
    for (const p of farm.plots)
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const k = `${p.x + dx},${p.y + dy}`;
        if (!taken.has(k)) out.set(k, { x: p.x + dx, y: p.y + dy });
      }
    return [...out.values()];
  }, [farm.plots]);

  const vp = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ x: 0, y: 0, s: 1 });
  const centred = useRef(false);
  useEffect(() => {
    if (centred.current || !vp.current) return;
    const r = vp.current.getBoundingClientRect();
    const w = (box.maxX - box.minX + 1) * CELL;
    const h = (box.maxY - box.minY + 1) * CELL;
    const s = Math.min(
      1.15,
      Math.max(0.6, Math.min(r.width / (w + 20), r.height / (h + 20))),
    );
    setView({ s, x: (r.width - w * s) / 2, y: (r.height - h * s) / 2 });
    centred.current = true;
  }, [box]);

  // Pointer handling: a drag that starts on a plot is a swipe (plant / water / harvest everything it
  // crosses); a drag that starts on the ground moves the field; two fingers zoom; a long press on a
  // plot opens its card.
  const g = useRef<{
    pts: Map<number, { x: number; y: number }>;
    mode: "none" | "pan" | "swipe" | "pinch" | "press";
    start: { x: number; y: number };
    view: { x: number; y: number; s: number };
    plot: number | null;
    frontier: { x: number; y: number } | null;
    tool: "plant" | "water" | "harvest" | null;
    done: Set<number>;
    timer: number | null;
    pinch0: number;
    longFired: boolean;
    last: { x: number; y: number } | null;
  }>({
    pts: new Map(),
    mode: "none",
    start: { x: 0, y: 0 },
    view,
    plot: null,
    frontier: null,
    tool: null,
    done: new Set(),
    timer: null,
    pinch0: 0,
    longFired: false,
    last: null,
  });

  const doTool = (i: number, tool: "plant" | "water" | "harvest"): boolean => {
    const f = fs.farm;
    const p = f.plots[i];
    if (!p || toolFor(f, p, fs.now()) !== tool) return false;
    fs.act({ t: tool, i });
    return true;
  };

  const plotAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest("[data-plot]");
    return el ? Number(el.getAttribute("data-plot")) : null;
  };

  const down = (e: PointerEvent) => {
    const st = g.current;
    vp.current?.setPointerCapture(e.pointerId);
    st.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pts.size === 2) {
      const [a, b] = [...st.pts.values()];
      st.mode = "pinch";
      st.pinch0 = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      st.view = view;
      if (st.timer) window.clearTimeout(st.timer);
      return;
    }
    st.start = { x: e.clientX, y: e.clientY };
    st.view = view;
    st.done = new Set();
    st.longFired = false;
    st.last = null;
    const target = (e.target as Element).closest("[data-plot],[data-frontier]");
    st.plot = target?.hasAttribute("data-plot")
      ? Number(target.getAttribute("data-plot"))
      : null;
    const fr = target?.getAttribute("data-frontier");
    st.frontier = fr
      ? { x: Number(fr.split(",")[0]), y: Number(fr.split(",")[1]) }
      : null;
    st.mode = st.plot !== null ? "press" : "pan";
    if (st.plot !== null) {
      const i = st.plot;
      st.tool = toolFor(fs.farm, fs.farm.plots[i]!, fs.now());
      if (st.tool === "water" || st.tool === "harvest") {
        // Act at once: a tap and the start of a swipe feel the same and nothing waits on a timer.
        if (doTool(i, st.tool)) st.done.add(i);
        st.mode = "swipe";
      } else if (st.tool === "plant") {
        // Empty plots wait for the finger to lift or move, so a long press can open the plot's card
        // (to grow something else there).
        st.timer = window.setTimeout(() => {
          if (st.mode === "press") {
            st.longFired = true;
            st.mode = "none";
            onSheet({ k: "plot", i });
          }
        }, 600);
      }
    }
  };

  const move = (e: PointerEvent) => {
    const st = g.current;
    if (!st.pts.has(e.pointerId)) return;
    st.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.mode === "pinch" && st.pts.size >= 2) {
      const [a, b] = [...st.pts.values()];
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const s = Math.min(
        1.8,
        Math.max(0.45, (st.view.s * d) / (st.pinch0 || d)),
      );
      const r = vp.current!.getBoundingClientRect();
      const cx = (a!.x + b!.x) / 2 - r.left;
      const cy = (a!.y + b!.y) / 2 - r.top;
      setView({
        s,
        x: cx - ((cx - st.view.x) * s) / st.view.s,
        y: cy - ((cy - st.view.y) * s) / st.view.s,
      });
      return;
    }
    const dx = e.clientX - st.start.x;
    const dy = e.clientY - st.start.y;
    const far = Math.hypot(dx, dy) > 8;
    if (st.mode === "press" && far) {
      if (st.timer) window.clearTimeout(st.timer);
      if (st.tool) {
        st.mode = "swipe";
        if (doTool(st.plot!, st.tool)) st.done.add(st.plot!);
      } else {
        st.mode = "pan";
      }
    }
    if (st.mode === "swipe" && st.tool) {
      // Check points along the finger's path so a fast swipe does not skip plots between samples.
      const from = st.last ?? st.start;
      const n = Math.max(
        1,
        Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 16),
      );
      for (let k = 1; k <= n; k++) {
        const i = plotAt(
          from.x + ((e.clientX - from.x) * k) / n,
          from.y + ((e.clientY - from.y) * k) / n,
        );
        if (i !== null && !st.done.has(i) && doTool(i, st.tool)) st.done.add(i);
      }
      st.last = { x: e.clientX, y: e.clientY };
    } else if (st.mode === "pan") {
      setView({ ...st.view, x: st.view.x + dx, y: st.view.y + dy });
    }
  };

  const up = (e: PointerEvent) => {
    const st = g.current;
    st.pts.delete(e.pointerId);
    if (st.timer) window.clearTimeout(st.timer);
    if (st.mode === "press" && !st.longFired && st.plot !== null) {
      // A tap: do the plot's next step, or explain why it cannot be done.
      const i = st.plot;
      const f = fs.farm;
      const p = f.plots[i]!;
      if (st.tool) doTool(i, st.tool);
      else if (p) onSheet({ k: "plot", i });
    } else if (
      st.mode === "pan" &&
      st.frontier &&
      Math.hypot(e.clientX - st.start.x, e.clientY - st.start.y) < 8
    ) {
      onSheet({ k: "buy", ...st.frontier });
    }
    if (st.pts.size === 0) st.mode = "none";
  };

  const wheel = (e: WheelEvent) => {
    const r = vp.current!.getBoundingClientRect();
    const s = Math.min(
      1.8,
      Math.max(0.45, view.s * (e.deltaY < 0 ? 1.1 : 0.9)),
    );
    const cx = e.clientX - r.left;
    const cy = e.clientY - r.top;
    setView({
      s,
      x: cx - ((cx - view.x) * s) / view.s,
      y: cy - ((cy - view.y) * s) / view.s,
    });
  };

  const left = (x: number) => (x - box.minX) * CELL + (CELL - PLOT) / 2;
  const top = (y: number) => (y - box.minY) * CELL + (CELL - PLOT) / 2;
  const nextPrice = plotPrice(farm.plots.length + 1);

  return (
    <div
      ref={vp}
      className="cf-field"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={wheel}
    >
      <div
        className="cf-world"
        style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
        }}
      >
        {build &&
          frontier.map((c) => (
            <div
              key={`${c.x},${c.y}`}
              className={`cf-frontier ${farm.coins >= nextPrice ? "can" : ""}`}
              data-frontier={`${c.x},${c.y}`}
              style={{ left: left(c.x), top: top(c.y) }}
            >
              <b>+</b>
              <span>
                <Coin size={12} /> {nextPrice}
              </span>
            </div>
          ))}
        {farm.plots.map((p, i) => (
          <PlotView
            key={i}
            farm={farm}
            p={p}
            i={i}
            now={now}
            style={{ left: left(p.x), top: top(p.y) }}
            pops={pops.filter((x) => x.i === i)}
          />
        ))}
      </div>
    </div>
  );
};

const PlotView = ({
  farm,
  p,
  i,
  now,
  style,
  pops,
}: {
  farm: Farm;
  p: Plot;
  i: number;
  now: number;
  style: CSSProperties;
  pops: Pop[];
}) => {
  const ripe = isRipe(p, now);
  const grow = CANDY[p.candy].grow * 1000 * (p.fert ? 0.5 : 1);
  const left = p.readyAt ? p.readyAt - now : 0;
  const prog = p.stage === "growing" ? Math.min(1, 1 - left / grow) : 0;
  const melting = ripe && p.melt !== undefined && p.melt <= 10;
  const noSeeds = p.stage === "empty" && (farm.seeds[p.candy] ?? 0) < 1;
  const cls = [
    "cf-plot",
    `st-${ripe ? "ripe" : p.stage}`,
    melting ? "melting" : "",
    p.fert ? "fert" : "",
  ].join(" ");
  return (
    <div className={cls} data-plot={i} style={style}>
      {p.stage === "empty" && (
        <div className={`cf-ghost ${noSeeds ? "none" : ""}`}>
          <CandyArt c={p.candy} size={34} />
        </div>
      )}
      {p.stage === "dry" && (
        <>
          <SeedMound size={60} />
          <div className="cf-need">
            <Drop size={18} />
          </div>
        </>
      )}
      {p.stage === "growing" && !ripe && (
        <>
          {prog < 0.35 ? (
            <Sprout size={44 + prog * 30} />
          ) : (
            <div
              className="cf-growing"
              style={{ transform: `scale(${0.45 + prog * 0.45})` }}
            >
              <CandyArt c={p.candy} size={60} />
            </div>
          )}
          <svg className="cf-ring" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="15" />
            <circle
              cx="18"
              cy="18"
              r="15"
              style={{ strokeDasharray: `${prog * 94.2} 94.2` }}
            />
          </svg>
          <span className="cf-left">{secs(left)}</span>
        </>
      )}
      {ripe && (
        <div className="cf-ripe">
          <CandyArt c={p.candy} size={62} />
        </div>
      )}
      {pops.map((x) => (
        <span key={x.id} className="cf-pop">
          {x.text}
        </span>
      ))}
    </div>
  );
};

/* ---------------------------------------------------------------- basket, trucks */

export const Basket = ({
  st,
  farm,
  onSell,
}: {
  st: FarmLike;
  farm: Farm;
  onSell?: () => void;
}) => {
  const rush = !!farm.rush;
  if (!farm.basket.length) return null;
  const low = Math.min(...farm.basket.map((x) => x.f));
  const counts = new Map<CandyId, number>();
  for (const x of farm.basket) counts.set(x.c, (counts.get(x.c) ?? 0) + 1);
  return (
    <div className={`cf-basket ${low < 0.85 ? "fading" : ""}`}>
      <div className="cf-basket-items">
        {[...counts].map(([c, n]) => (
          <span key={c}>
            <CandyArt c={c} size={22} />
            {n}
          </span>
        ))}
      </div>
      <div className="cf-fresh" title="Freshness">
        <i style={{ width: `${((low - 0.5) / 0.5) * 100}%` }} />
      </div>
      {!rush && (
        <button type="button" onClick={() => st.act({ t: "store" })}>
          Store
        </button>
      )}
      {onSell && !st.offline && (
        <button
          type="button"
          className="sell"
          onClick={() => {
            st.act({ t: "store" });
            onSell();
          }}
        >
          Sell
        </button>
      )}
    </div>
  );
};

const TINTS = [
  "#ff8fb1",
  "#8fd3ff",
  "#ffd36b",
  "#b7f0a0",
  "#c9b3ff",
  "#ffb38f",
];

export const Trucks = ({
  st,
  farm,
  now,
  onShop,
}: {
  st: FarmLike;
  farm: Farm;
  now: number;
  onShop?: (c: CandyId) => void;
}) => {
  const gate = truckRules(level(farm)).gate;
  const next =
    farm.trucks.length < gate && !farm.rush ? farm.nextTruckAt - now : null;
  return (
    <div className="cf-trucks">
      {farm.trucks.map((t) => {
        const ok = canFill(farm, t);
        const pct = Math.max(0, t.wait / t.waitMax);
        return (
          <div
            key={t.id}
            className={`cf-truck ${ok ? "ready" : ""} ${pct < 0.25 ? "hurry" : ""}`}
          >
            <button
              type="button"
              className="cf-x"
              aria-label="Send this truck away"
              onClick={() => st.act({ t: "dismiss", id: t.id })}
            >
              ×
            </button>
            <TruckArt size={46} tint={TINTS[t.id % TINTS.length]} />
            <div className="cf-order">
              {t.items.map((it) => {
                const h = have(farm, it.c);
                return (
                  <span
                    key={it.c}
                    className={h >= it.q ? "got" : ""}
                    onClick={() => h < it.q && onShop?.(it.c)}
                  >
                    <CandyArt c={it.c} size={22} />
                    {Math.min(h, it.q)}/{it.q}
                  </span>
                );
              })}
            </div>
            <div className="cf-wait">
              <i style={{ width: `${pct * 100}%` }} />
            </div>
            <button
              type="button"
              className="cf-load"
              disabled={!ok}
              onClick={() => st.act({ t: "deliver", id: t.id })}
            >
              {ok ? "Load" : "Pays"} <Coin size={14} /> {t.pay + tipFor(t)}
            </button>
          </div>
        );
      })}
      {next !== null && (
        <div className="cf-next">
          <TruckArt size={40} tint="#e6dcef" />
          <span>Next truck {secs(next)}</span>
        </div>
      )}
    </div>
  );
};

/* ---------------------------------------------------------------- first-time hints */

const Hint = ({ farm, now }: { farm: Farm; now: number }) => {
  let text: string | null = null;
  if (farm.stats.delivered === 0 && farm.trucks.some((t) => canFill(farm, t)))
    text = "The truck is ready: tap Load";
  else if (farm.stats.harvested === 0) {
    const p = farm.plots[0]!;
    if (p.stage === "empty") text = "Tap a plot to plant a lollipop";
    else if (p.stage === "dry") text = "Tap it again to water it";
    else if (!isRipe(p, now)) text = "Growing… plant and water the others too";
    else text = "Ripe! Swipe across the plots to harvest";
  } else if (farm.stats.delivered === 0 && farm.basket.length)
    text = "Grow one more, or tap Store to keep candy fresh";
  if (!text) return null;
  return <div className="cf-hint">{text}</div>;
};

/* ---------------------------------------------------------------- sheets */

const SeedsSheet = ({ farm }: { farm: Farm }) => {
  const lv = level(farm);
  return (
    <>
      <h2>Seeds</h2>
      <ul className="cf-list">
        {CANDIES.map((c) => {
          const open = farm.unlocked.includes(c.id);
          if (open) {
            return (
              <li key={c.id}>
                <CandyArt c={c.id} size={40} />
                <div>
                  <b>{c.name}</b>
                  <small>
                    Grows in {secs(c.grow * 1000)} · sells for {c.price}
                  </small>
                </div>
                <span className="cf-count">×{farm.seeds[c.id] ?? 0}</span>
                <button
                  type="button"
                  disabled={farm.coins < c.seed * 5}
                  onClick={() => store.act({ t: "buySeeds", c: c.id, n: 5 })}
                >
                  +5 · <Coin size={13} /> {c.seed * 5}
                </button>
              </li>
            );
          }
          const reach = lv >= c.level;
          return (
            <li key={c.id} className="locked">
              <div className="cf-lockart">
                <CandyArt c={c.id} size={40} />
                <Lock size={18} />
              </div>
              <div>
                <b>{c.name}</b>
                <small>
                  {reach
                    ? `Grows in ${secs(c.grow * 1000)} · sells for ${c.price}`
                    : `Reach level ${c.level} to unlock`}
                </small>
              </div>
              <button
                type="button"
                disabled={!reach || farm.coins < c.unlock}
                onClick={() => store.act({ t: "unlock", c: c.id })}
              >
                Unlock · <Coin size={13} /> {c.unlock}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
};

const PantrySheet = ({ farm }: { farm: Farm }) => {
  const rows = CANDIES.filter((c) => (farm.pantry[c.id] ?? 0) > 0);
  return (
    <>
      <h2>Pantry</h2>
      <p className="cf-sub">
        Candy in the pantry stays fresh. Trucks take from here first.
      </p>
      {rows.length ? (
        <ul className="cf-grid">
          {rows.map((c) => (
            <li key={c.id}>
              <CandyArt c={c.id} size={40} />
              <b>{farm.pantry[c.id]}</b>
              <small>{c.name}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cf-empty">
          Nothing stored yet. Harvest candy, then tap Store.
        </p>
      )}
      <div className="cf-row">
        <Bottle size={34} />
        <div>
          <b>Grow boost ×{farm.fert}</b>
          <small>Hold a growing plot to use: twice as fast, two crates.</small>
        </div>
        <button
          type="button"
          disabled={farm.coins < FERTILISER_PRICE}
          onClick={() => store.act({ t: "buyFert", n: 1 })}
        >
          +1 · <Coin size={13} /> {FERTILISER_PRICE}
        </button>
      </div>
    </>
  );
};

const PlotSheet = ({
  farm,
  i,
  now,
  close,
}: {
  farm: Farm;
  i: number;
  now: number;
  close: () => void;
}) => {
  const p = farm.plots[i];
  if (!p) return null;
  const c = CANDY[p.candy];
  const seeds = farm.seeds[p.candy] ?? 0;
  const ripe = isRipe(p, now);
  return (
    <>
      <div className="cf-plothead">
        <CandyArt c={p.candy} size={48} />
        <div>
          <h2>{c.name} plot</h2>
          <small>
            {p.stage === "empty" &&
              (seeds ? `${seeds} seeds left` : "Out of seeds")}
            {p.stage === "dry" && "Planted. Tap the plot to water it."}
            {p.stage === "growing" &&
              !ripe &&
              `Ready in ${secs((p.readyAt ?? now) - now)}${p.fert ? " · boosted" : ""}`}
            {ripe && "Ripe! Harvest before it melts."}
          </small>
        </div>
      </div>
      {p.stage === "empty" && (
        <>
          <button
            type="button"
            className="cf-wide"
            disabled={farm.coins < c.seed * 5}
            onClick={() => store.act({ t: "buySeeds", c: p.candy, n: 5 })}
          >
            Buy 5 {c.name.toLowerCase()} seeds · <Coin size={14} /> {c.seed * 5}
          </button>
          <h3>Grow something else here</h3>
          <div className="cf-chips">
            {farm.unlocked
              .filter((id) => id !== p.candy)
              .map((id) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    store.act({ t: "setCandy", i, c: id });
                    close();
                  }}
                >
                  <CandyArt c={id} size={28} />
                  {CANDY[id].name}
                </button>
              ))}
          </div>
        </>
      )}
      {(p.stage === "dry" || (p.stage === "growing" && !ripe)) && !p.fert && (
        <button
          type="button"
          className="cf-wide"
          disabled={farm.fert < 1}
          onClick={() => {
            store.act({ t: "fert", i });
            close();
          }}
        >
          <Bottle size={18} /> Use a grow boost ({farm.fert} left)
        </button>
      )}
    </>
  );
};

const BuySheet = ({
  farm,
  x,
  y,
  close,
}: {
  farm: Farm;
  x: number;
  y: number;
  close: () => void;
}) => {
  const price = plotPrice(farm.plots.length + 1);
  const [pick, setPick] = useState<CandyId>(
    farm.unlocked[farm.unlocked.length - 1] ?? "lollipop",
  );
  return (
    <>
      <h2>New plot</h2>
      <p className="cf-sub">What should grow here?</p>
      <div className="cf-chips">
        {farm.unlocked.map((id) => (
          <button
            type="button"
            key={id}
            className={pick === id ? "on" : ""}
            onClick={() => setPick(id)}
          >
            <CandyArt c={id} size={28} />
            {CANDY[id].name}
          </button>
        ))}
      </div>
      <button
        type="button"
        className="cf-wide cf-primary"
        disabled={farm.coins < price}
        onClick={() => {
          store.act({ t: "buyPlot", x, y, c: pick });
          close();
        }}
      >
        {farm.coins < price
          ? `Need ${price - farm.coins} more coins`
          : `Buy plot · ${price} coins`}
      </button>
    </>
  );
};
