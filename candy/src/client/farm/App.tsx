import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  CANDY,
  CANDIES,
  FERTILISER_PRICE,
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
  Lock,
  MenuIcon,
  TruckArt,
} from "./art";
import { MarketSheet, StallSheet } from "./market";
import { Rush, useRushToday } from "./rush";
import { store, type FarmLike } from "./store";
import { Field } from "./field3d/Field3D";
import { loadModels } from "./field3d/models";
import { Intro } from "./intro";
import { Bay, TruckSheet } from "./trucks";
import { secs } from "./util";

const params = new URLSearchParams(location.search);
const initialSheet = ((): Sheet => {
  const k = params.get('sheet');
  if (k === 'market' || k === 'stall' || k === 'seeds' || k === 'pantry') return { k };
  return null;
})();

export type Sheet =
  | null
  | { k: "seeds" }
  | { k: "pantry" }
  | { k: "market"; c?: CandyId }
  | { k: "stall" }
  | { k: "plot"; i: number }
  | { k: "buy"; x: number; y: number }
  | { k: "truck"; id: number };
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

export const App = () => {
  const farm = useFarm();
  const now = useClock();
  const [sheet, setSheet] = useState<Sheet>(initialSheet);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [coinBump, setCoinBump] = useState(0);
  const [rush, setRush] = useState(params.get('rush') === 'result');
  const [introDone, setIntroDone] = useState(false);
  const [entering, setEntering] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  useEffect(() => {
    void loadModels().then(() => setModelsReady(true));
  }, []);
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

  // The intro sits over everything (and stays in the same place in the tree) until the farm and
  // its models are ready, then fades while the camera glides down and the controls slide in.
  const intro = introDone ? null : (
    <Intro ready={ready && modelsReady} onLeave={() => setEntering(true)} onDone={() => setIntroDone(true)} />
  );
  if (!farm) return <>{null}{intro}</>;

  return (
    <>
    <div className={`cf ${entering ? "entering" : ""}`}>
      <header className="cf-hud">
        <span />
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

      {/* Shops and stores: a column on the left, out of the way of the land. */}
        <nav className="cf-menu" aria-label="Menu">
          <button type="button" onClick={() => setSheet({ k: "seeds" })}>
            <MenuIcon name="seeds" size={30} />
            <span>Seeds</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "pantry" })}>
            <MenuIcon name="pantry" size={30} />
            <span>Pantry</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "market" })}>
            <MenuIcon name="market" size={30} />
            <span>Market</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "stall" })}>
            <MenuIcon name="stall" size={30} />
            <span>Stall</span>
            {farm.unread > 0 && <i className="cf-badge">{farm.unread}</i>}
          </button>
        </nav>

      {/* The Daily Rush has its own field; only one 3D view runs at a time. */}
      {!rush && <Field st={store} farm={farm} now={now} pops={pops} onSheet={setSheet} glide={entering} />}

      <Hint farm={farm} now={now} />

      <div className="cf-bottom">
        <Basket
          st={store}
          farm={farm}
          onSell={() => setSheet({ k: "stall" })}
        />
        <Bay farm={farm} now={now} onOpen={(id) => setSheet({ k: "truck", id })} />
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
            <button type="button" className="cf-close" aria-label="Close" onClick={() => setSheet(null)}>
              ×
            </button>
            {sheet.k === "seeds" && <SeedsSheet farm={farm} />}
            {sheet.k === "pantry" && <PantrySheet farm={farm} />}
            {sheet.k === "market" && (
              <MarketSheet farm={farm} start={sheet.c} toast={toast} />
            )}
            {sheet.k === "stall" && <StallSheet farm={farm} toast={toast} />}
            {sheet.k === "truck" && (
              <TruckSheet
                farm={farm}
                id={sheet.id}
                close={() => setSheet(null)}
                shop={(c) => setSheet({ k: "market", c })}
                show={(id) => setSheet({ k: "truck", id })}
              />
            )}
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
    {intro}
    </>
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
    text = "The truck is ready: tap it to load";
  else if (farm.stats.harvested === 0) {
    const p = farm.plots[0]!;
    if (p.stage === "empty") text = "Tap a plot to plant";
    else if (p.stage === "dry") text = "Tap it again to water it";
    else if (!isRipe(p, now)) text = "Growing… plant the others too";
    else text = "Ripe! Tap to pick, or drag the basket";
  } else if (farm.stats.delivered === 0 && farm.basket.length)
    text = "Grow one more, or tap Store";
  else if (farm.plots.length === 4 && farm.coins >= plotPrice(5))
    text = `Land for sale: tap a sign to buy it (${plotPrice(5)} coins)`;
  if (!text) return null;
  return <div className="cf-hint">{text}</div>;
};

/* ---------------------------------------------------------------- sheets */

/** A buy button: what it does and its price; when you cannot afford it, how much is missing. */
export const BuyButton = ({
  cost,
  coins,
  onClick,
  children,
}: {
  cost: number;
  coins: number;
  onClick: () => void;
  children: ReactNode;
}) =>
  coins >= cost ? (
    <button type="button" className="cf-buy" onClick={onClick}>
      <span>{children}</span>
      <span className="cf-cost">
        <Coin size={14} /> {cost}
      </span>
    </button>
  ) : (
    <button type="button" className="cf-buy short" disabled>
      <span>{children}</span>
      <span className="cf-cost">Need {cost - coins} more</span>
    </button>
  );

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
                <span className="cf-count" title="Seeds you have">
                  {farm.seeds[c.id] ?? 0} left
                </span>
                <BuyButton cost={c.seed * 5} coins={farm.coins} onClick={() => store.act({ t: "buySeeds", c: c.id, n: 5 })}>
                  Buy 5
                </BuyButton>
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
                  Grows in {secs(c.grow * 1000)} · sells for {c.price}
                </small>
              </div>
              {reach ? (
                <BuyButton cost={c.unlock} coins={farm.coins} onClick={() => store.act({ t: "unlock", c: c.id })}>
                  Unlock
                </BuyButton>
              ) : (
                <span className="cf-chip">Level {c.level}</span>
              )}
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
        <BuyButton cost={FERTILISER_PRICE} coins={farm.coins} onClick={() => store.act({ t: "buyFert", n: 1 })}>
          Buy 1
        </BuyButton>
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
