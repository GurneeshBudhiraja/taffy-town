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
  LEVEL_XP,
  plotPrice,
  type CandyId,
} from "../../shared/farm/candies";
import {
  canFill,
  isRipe,
  level,
  type Farm,
  type FarmEvent,
  type Plot,
} from "../../shared/farm/rules";
import {
  CandyArt,
  Clock,
  Coin,
  Lock,
  MenuIcon,
} from "./art";
import { coopPrice } from "../../shared/farm/market";
import { Market } from "./stall";
import { NewsSheet } from "./news";
import { Rush, useRushToday } from "./rush";
import { store, type FarmLike } from "./store";
import { Field } from "./field3d/Field3D";
import { loadModels } from "./field3d/models";
import { AwayCard } from "./away";
import { Guide, guideStep, useGuide, useTips } from "./guide";
import { onSound, setSound, sfx, soundOn } from "./sound";
import { Intro } from "./intro";
import { Visit } from "./town";
import type { AwaySummary } from "../../shared/farm/api";
import { Bay, TruckSheet, truckName } from "./trucks";
import { count, featuredLand, secs, span } from "./util";

const params = new URLSearchParams(location.search);
// Alternative looks for comparison (?skin=dark or ?skin=shop); the cream look is the default.
const SKIN = params.get("skin");
if (SKIN === "dark" || SKIN === "shop") document.documentElement.classList.add(`skin-${SKIN}`);
const initialSheet = ((): Sheet => {
  const k = params.get('sheet');
  if (k === 'seeds' || k === 'pantry' || k === 'news') return { k };
  return null;
})();

export type Sheet =
  | null
  | { k: "seeds" }
  | { k: "pantry" }
  | { k: "news" }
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
  const [rushPlaying, setRushPlaying] = useState(false);
  const [visiting, setVisiting] = useState<string | null>(null);
  const [market, setMarket] = useState(() => { const k = params.get('sheet'); return k === 'stall' || k === 'market'; });
  const [introDone, setIntroDone] = useState(false);
  const [entering, setEntering] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);
  useEffect(() => {
    // The intro waits for the models, but never forever: if they fail, the field retries on its own.
    const slow = window.setTimeout(() => setModelsReady(true), 9000);
    void loadModels()
      .catch(() => {})
      .finally(() => {
        window.clearTimeout(slow);
        setModelsReady(true);
      });
    return () => window.clearTimeout(slow);
  }, []);
  const [today, setToday, reloadToday] = useRushToday();
  const seq = useRef(1);
  useEffect(() => {
    // Your farm's clock stands still during a Daily Rush and while you are visiting someone.
    store.paused = rush || !!visiting;
  }, [rush, visiting]);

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
  const guide = useGuide(farm);
  const tour = guide.on && farm ? guideStep(farm, now, sheet?.k === "truck") : null;
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [missedOne, setMissedOne] = useState(false);
  const tips = useTips(farm ? { farm, rushDone: !!today?.result, missedOne, levelUp } : null, guide.on);
  const step = tour ?? tips.step;
  const [awaySeen, setAwaySeen] = useState(false);
  // A neighbour watered one of your plots while you are playing: say who.
  const helpsSeen = useRef<number | null>(null);
  const lastHelp = farm?.helps?.[farm.helps.length - 1];
  useEffect(() => {
    const at = lastHelp?.at ?? 0;
    if (helpsSeen.current !== null && at > helpsSeen.current && lastHelp)
      toast(`u/${lastHelp.by} watered one of your plots!`, "good");
    if (ready) helpsSeen.current = at;
  }, [lastHelp, ready]);
  // Someone bought from your stall while you are playing: say so at once (the bell keeps the list).
  const salesSeen = useRef<number | null>(null);
  const lastSale = farm?.sales.reduce<Farm["sales"][number] | null>((a, x) => (!a || x.at > a.at ? x : a), null) ?? null;
  useEffect(() => {
    const at = lastSale?.at ?? 0;
    if (salesSeen.current !== null && at > salesSeen.current && lastSale) {
      toast(`u/${lastSale.buyer} bought ${count(lastSale.q, CANDY[lastSale.c].name, true)}: +${lastSale.coins} coins`, "good");
      sfx("coins");
    }
    if (ready) salesSeen.current = at;
  }, [lastSale, ready]);
  const away: AwaySummary | null = ready && !awaySeen ? store.back : null;
  useEffect(() => {
    // After the intro, so the toast is not hidden under it.
    if (introDone && ready && !store.back && store.cameBack)
      toast("Welcome back! Your basket was put away safely.", "good");
  }, [introDone, ready]);

  useEffect(() => {
    return store.onEvents((evs: FarmEvent[]) => {
      for (const e of evs) {
        if (e.e === "harvested") pop(e.i, `+${e.n}`);
        if (e.e === "truckIn") sfx("horn");
        if (e.e === "truckLeft") setMissedOne(true);
        if (e.e === "levelUp") setLevelUp(e.level);
        if (e.e === "soldCoop") {
          toast(`+${e.coins} coins from the Candy Co-op`, "good");
          sfx("coins");
          setCoinBump((n) => n + 1);
        }
        if (e.e === "gift")
          toast(`Granny left you ${e.n} ${CANDY[e.c].name.toLowerCase()} seeds. Grow them, sell them, start again!`, "good");
        if (e.e === "melted") sfx("melt");
        if (e.e === "delivered") {
          sfx("coins");
          toast(
            e.tip ? `+${e.coins} coins (tip ${e.tip})` : `+${e.coins} coins`,
            "good",
          );
          setCoinBump((n) => n + 1);
        }
        if (e.e === "truckLeft")
          toast("A van got tired of waiting and left", "bad");
        if (e.e === "truckIn") toast("A van pulled up!");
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
    <div className={`cf ${entering ? "entering" : ""} ${farm.basket.length ? "has-basket" : ""} ${step && introDone && !away && !sheet && !rush && !market ? "guide-on" : ""} ${step?.focus && "ui" in step.focus ? `guide-${step.focus.ui}` : ""}`}>
      <header className="cf-hud">
        <div className="cf-hud-l">
          <Level farm={farm} say={toast} />
          <SoundButton />
        </div>
        <span />
        <div className="cf-hud-r">
          <button
            type="button"
            className="cf-bell"
            aria-label={farm.unread ? `News: ${farm.unread} new` : "News"}
            onClick={() => {
              // Nothing to read yet: a short note instead of an empty panel over the farm.
              if (!farm.sales.length && !(farm.helps ?? []).length) toast("No news yet. Sales from your stall show up here.");
              else setSheet({ k: "news" });
            }}
          >
            <MenuIcon name="bell" size={30} />
            {farm.unread > 0 && <i className="cf-badge">{farm.unread}</i>}
          </button>
          <div key={coinBump} className="cf-coins cf-bump">
            <Coin size={30} />
            <b>{farm.coins}</b>
          </div>
        </div>
      </header>
      {farm.stats.delivered > 0 && !rush && !market && <Goal farm={farm} open={(x, y) => setSheet({ k: "buy", x, y })} />}

      {/* Shops and stores: a column on the left, out of the way of the land. */}
        <nav className="cf-menu" aria-label="Menu">
          <button type="button" onClick={() => setSheet({ k: "seeds" })}>
            <MenuIcon name="seeds" size={44} />
            <span>Seeds</span>
          </button>
          <button type="button" onClick={() => setSheet({ k: "pantry" })}>
            <MenuIcon name="pantry" size={44} />
            <span>Pantry</span>
          </button>
          <button type="button" onClick={() => setMarket(true)}>
            <MenuIcon name="stall" size={44} />
            <span>Market</span>
          </button>
          <button type="button" className="cf-menu-rush" onClick={() => setRush(true)}>
            <MenuIcon name="rush" size={44} />
            <span>{today?.result ? `★${today.result.stars}` : "Rush"}</span>
            {today && !today.result && (
              <i className="cf-badge" aria-label="One Daily Rush to play today">
                1
              </i>
            )}
          </button>
        </nav>

      {/* The Daily Rush has its own field; while it is being played the farm's field is put away. */}
      {!rushPlaying && !visiting && <Field st={store} farm={farm} now={now} pops={pops} onSheet={setSheet} glide={entering} focus={step?.focus && "plot" in step.focus ? step.focus.plot : null} lane={step && introDone && !away ? 104 : 0} />}

      {step ? (
        introDone && !away && !sheet && !rush && !market && <Guide step={step} finish={tour ? guide.finish : tips.dismiss} ok={tour ? "Thanks, Granny!" : "Got it"} />
      ) : (
        <Hint farm={farm} now={now} />
      )}

      <div className="cf-bottom">
        <Basket
          st={store}
          farm={farm}
          onSell={() => setMarket(true)}
        />
        <Bay farm={farm} now={now} onOpen={(id) => setSheet({ k: "truck", id })} guide={!!step && introDone && !away && !sheet && !rush} />
      </div>

      <div className="cf-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`cf-toast ${t.tone ?? ""}`}>
            {t.text}
          </div>
        ))}
      </div>
      {banner && <div className="cf-banner">{banner}</div>}
      {introDone && away && <AwayCard s={away} close={() => setAwaySeen(true)} />}
      {market && <Market farm={farm} toast={toast} close={() => setMarket(false)} visit={setVisiting} />}
      {visiting && <Visit name={visiting} back={() => setVisiting(null)} />}
      {rush && (
        <Rush
          today={today}
          setToday={setToday}
          onPlaying={setRushPlaying}
          close={() => {
            setRush(false);
            setRushPlaying(false);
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
            <header className="cf-win-h">
              <b className="ol">{sheetTitle(sheet, farm)}</b>
              <button type="button" className="cf-close" aria-label="Close" onClick={() => setSheet(null)}>
                <span className="ol">×</span>
              </button>
            </header>
            <div className="cf-win-b">
            {sheet.k === "seeds" && <SeedsSheet farm={farm} />}
            {sheet.k === "pantry" && <PantrySheet farm={farm} sell={() => { setSheet(null); setMarket(true); }} />}
            {sheet.k === "news" && <NewsSheet farm={farm} />}
            {sheet.k === "truck" && (
              <TruckSheet
                key={sheet.id}
                farm={farm}
                id={sheet.id}
                close={() => setSheet(null)}
                shop={() => {
                  setSheet(null);
                  setMarket(true);
                }}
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
        </div>
      )}
    </div>
    {intro}
    </>
  );
};

/** What a panel's header says. */
const sheetTitle = (sheet: NonNullable<Sheet>, farm: Farm): string => {
  if (sheet.k === "seeds") return "Seeds";
  if (sheet.k === "pantry") return "Pantry";
  if (sheet.k === "news") return "News";
  if (sheet.k === "buy") return "New plot";
  if (sheet.k === "truck") return truckName(sheet.id);
  const p = farm.plots[sheet.i];
  return p ? CANDY[p.candy].name : "Plot";
};

/**
 * Your level, top left: a star with the number and a bar that fills as you deliver crates. Seeds
 * unlock by level, so the player must be able to see where they stand. A tap says what is left.
 */
const Level = ({ farm, say }: { farm: Farm; say: (text: string) => void }) => {
  const lv = level(farm);
  const from = LEVEL_XP[lv - 1] ?? 0;
  const to = LEVEL_XP[lv];
  const left = to === undefined ? 0 : Math.max(0, to - farm.xp);
  const k = to === undefined ? 1 : (farm.xp - from) / (to - from);
  return (
    <button
      type="button"
      className="cf-level"
      aria-label={to === undefined ? `Level ${lv}` : `Level ${lv}: ${left} more to level ${lv + 1}`}
      onClick={() => say(to === undefined ? `Level ${lv}: the top level!` : `Level ${lv}. Deliver ${count(left, "crate", true)} more to reach level ${lv + 1}.`)}
    >
      <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true">
        <path d="M24 3.5l6 12.4 13.6 1.8-10 9.5 2.5 13.5L24 34.1l-12.1 6.6 2.5-13.5-10-9.5L18 15.9z" fill="#3fa9f5" stroke="#12406e" strokeWidth="3.2" strokeLinejoin="round" />
        <path d="M24 9.5l4.2 8.7 9.4 1.2-6.9 6.5" fill="none" stroke="#bfe6ff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      </svg>
      <i className="ol">{lv}</i>
      <span>
        <u style={{ width: `${Math.round(Math.min(1, Math.max(0, k)) * 100)}%` }} />
      </span>
    </button>
  );
};

/**
 * What you are saving for: the next plot. A bar under the coins fills as you earn; it turns green
 * when you can pay, and a tap opens the plot's card.
 */
const Goal = ({ farm, open }: { farm: Farm; open: (x: number, y: number) => void }) => {
  const lot = featuredLand(farm);
  if (!lot) return null;
  const price = plotPrice(farm.plots.length + 1);
  const can = farm.coins >= price;
  return (
    <button type="button" className={`cf-goal ${can ? "can" : ""}`} aria-label={can ? "You can buy a new plot" : `New plot: ${farm.coins} of ${price} coins`} onClick={() => open(lot.x, lot.y)}>
      <i>+</i>
      <span>
        <u style={{ width: `${Math.min(100, (farm.coins / price) * 100)}%` }} />
        <b className="ol">{can ? "New plot!" : `${farm.coins}/${price}`}</b>
      </span>
    </button>
  );
};

/* ---------------------------------------------------------------- basket */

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

/* ---------------------------------------------------------------- first-time hints */

const Hint = ({ farm, now }: { farm: Farm; now: number }) => {
  let text: string | null = null;
  if (farm.stats.delivered === 0 && farm.trucks.some((t) => canFill(farm, t)))
    text = "The van is ready: tap it to load";
  else if (farm.stats.harvested === 0) {
    const p = farm.plots[0]!;
    if (p.stage === "empty") text = "Tap a plot to plant";
    else if (p.stage === "dry") text = "Tap it again to water it";
    else if (!isRipe(p, now)) text = "Growing… plant the others too";
    else text = "Ripe! Tap to pick, or drag the basket";
  } else if (farm.stats.delivered === 0 && farm.basket.length)
    text = "Grow one more, or tap Store";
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

/** One candy as a tile: the picture first, then a couple of facts as icons. */
const Facts = ({ c }: { c: CandyId }) => (
  <span className="cf-facts">
    <span>
      <Clock size={14} />
      {secs(CANDY[c].grow * 1000)}
    </span>
    <span>
      <Coin size={14} />
      {CANDY[c].price}
    </span>
  </span>
);

const SeedsSheet = ({ farm }: { farm: Farm }) => {
  const lv = level(farm);
  const shown = CANDIES.filter((c) => farm.unlocked.includes(c.id) || c.level <= lv + 1);
  const later = CANDIES.filter((c) => !shown.includes(c));
  return (
    <>
      <div className="cf-tiles">
        {shown.map((c) => {
          const open = farm.unlocked.includes(c.id);
          const n = farm.seeds[c.id] ?? 0;
          const reach = lv >= c.level;
          return (
            <div key={c.id} className={`cf-tile ${open ? "" : "locked"}`}>
              {open && <i className={`cf-tile-n ${n ? "" : "zero"}`}>×{n}</i>}
              <span className="cf-tile-art">
                <CandyArt c={c.id} size={58} className={open ? "" : "cf-dim"} />
                {!open && <Lock size={22} />}
              </span>
              <b>{c.name}</b>
              <Facts c={c.id} />
              {open ? (
                <TileBuy cost={c.seed * 5} coins={farm.coins} onClick={() => store.act({ t: "buySeeds", c: c.id, n: 5 })}>
                  +5
                </TileBuy>
              ) : reach ? (
                <TileBuy cost={c.unlock} coins={farm.coins} onClick={() => store.act({ t: "unlock", c: c.id })}>
                  Unlock
                </TileBuy>
              ) : (
                <span className="cf-tile-lv">Level {c.level}</span>
              )}
            </div>
          );
        })}
      </div>
      {later.length > 0 && (
        <p className="cf-more-candy">
          {later.map((c) => (
            <CandyArt key={c.id} c={c.id} size={22} className="cf-dim" />
          ))}
          <span>+{later.length} later</span>
        </p>
      )}
    </>
  );
};

/** The buy button on a tile: what you get and the price, or how much is missing. */
const TileBuy = ({ cost, coins, onClick, children }: { cost: number; coins: number; onClick: () => void; children: ReactNode }) => (
  <button type="button" className={`cf-tile-buy ${coins >= cost ? "" : "short"}`} disabled={coins < cost} onClick={onClick}>
    {children}
    <span>
      <Coin size={14} />
      {cost}
    </span>
  </button>
);

const PantrySheet = ({ farm, sell }: { farm: Farm; sell: () => void }) => {
  const rows = CANDIES.filter((c) => (farm.pantry[c.id] ?? 0) > 0);
  const [open, setOpen] = useState<CandyId | null>(null);
  return (
    <>
      <p className="cf-sub">Stays fresh here. Vans load from here first.</p>
      <div className="cf-tiles">
        {rows.map((c) => {
          const n = farm.pantry[c.id] ?? 0;
          const on = open === c.id;
          return (
            <div key={c.id} className={`cf-tile jar ${on ? "on" : ""}`} onClick={() => setOpen(on ? null : c.id)}>
              <b>{c.name}</b>
              <span className="cf-tile-art">
                <CandyArt c={c.id} size={54} />
              </span>
              <b className="cf-tile-big">{n}</b>
              {on ? (
                <span className="cf-tile-acts" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="cf-tile-buy" onClick={sell}>
                    Stall
                  </button>
                  <button type="button" className="cf-tile-buy alt" title="The Candy Co-op buys it at half price" onClick={() => store.act({ t: "sellCoop", c: c.id, n })}>
                    Co-op
                    <span>
                      <Coin size={13} />
                      {n * coopPrice(farm.mult, c.id)}
                    </span>
                  </button>
                </span>
              ) : (
                <span className="cf-tile-buy alt">Sell</span>
              )}
            </div>
          );
        })}
        <div className="cf-tile boost">
          <i className={`cf-tile-n ${farm.fert ? "" : "zero"}`}>×{farm.fert}</i>
          <span className="cf-tile-art">
            <MenuIcon name="boost" size={52} />
          </span>
          <b>Grow boost</b>
          <small>Hold a plot: 2× fast</small>
          <TileBuy cost={FERTILISER_PRICE} coins={farm.coins} onClick={() => store.act({ t: "buyFert", n: 1 })}>
            +1
          </TileBuy>
        </div>
      </div>
      {!rows.length && <p className="cf-empty">Empty for now. Pick candy, then tap Store.</p>}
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
  const others = farm.unlocked.filter((id) => id !== p.candy);
  return (
    <>
      <div className="cf-plothead">
        <CandyArt c={p.candy} size={60} />
        <div>
          <small>
            {p.stage === "empty" && (seeds ? `×${seeds} seeds` : "Out of seeds")}
            {p.stage === "dry" && "Needs water"}
            {p.stage === "growing" && !ripe && (
              <>
                <Clock size={15} /> {span((p.readyAt ?? now) - now)}
                {p.fert ? " · boosted" : ""}
              </>
            )}
            {ripe && "Ripe! Pick it"}
          </small>
        </div>
      </div>
      {p.stage === "empty" && (
        <>
          <button type="button" className="cf-wide cf-primary" disabled={farm.coins < c.seed * 5} onClick={() => store.act({ t: "buySeeds", c: p.candy, n: 5 })}>
            +5 seeds · <Coin size={15} /> {c.seed * 5}
          </button>
          {others.length > 0 && (
            <>
              <h3>Grow instead</h3>
              <div className="cf-tiles small">
                {others.map((id) => (
                  <button
                    type="button"
                    key={id}
                    className="cf-tile pick"
                    onClick={() => {
                      store.act({ t: "setCandy", i, c: id });
                      close();
                    }}
                  >
                    <span className="cf-tile-art">
                      <CandyArt c={id} size={44} />
                    </span>
                    <b>{CANDY[id].name}</b>
                  </button>
                ))}
              </div>
            </>
          )}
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
          <MenuIcon name="boost" size={22} /> Boost it ×{farm.fert}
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
  const short = farm.coins < price;
  return (
    <>
      <div className="cf-tiles small">
        {farm.unlocked.map((id) => (
          <button type="button" key={id} className={`cf-tile pick ${pick === id ? "on" : ""}`} onClick={() => setPick(id)} aria-pressed={pick === id}>
            <span className="cf-tile-art">
              <CandyArt c={id} size={48} />
            </span>
            <b>{CANDY[id].name}</b>
            <Facts c={id} />
          </button>
        ))}
      </div>
      {short && (
        <div className="cf-save" aria-label={`${farm.coins} of ${price} coins`}>
          <i style={{ width: `${(farm.coins / price) * 100}%` }} />
          <span>
            <Coin size={14} /> {farm.coins} / {price}
          </span>
        </div>
      )}
      <button
        type="button"
        className="cf-wide cf-primary"
        disabled={short}
        onClick={() => {
          store.act({ t: "buyPlot", x, y, c: pick });
          close();
        }}
      >
        Buy plot · <Coin size={16} /> {price}
      </button>
    </>
  );
};

/** Speaker button: sound on or off, remembered on this device. */
const SoundButton = () => {
  const on = useSyncExternalStore(onSound, soundOn);
  return (
    <button
      type="button"
      className="cf-sound"
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      aria-pressed={on}
      onClick={() => {
        setSound(!on);
        if (!on) sfx("tap");
      }}
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
      </svg>
    </button>
  );
};
