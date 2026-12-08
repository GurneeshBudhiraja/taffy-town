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
  jarSize,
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
  Drop,
  Lock,
  MenuIcon,
} from "./art";
import { coopPrice } from "../../shared/farm/market";
import { Market } from "./stall";
import { Lab, fetchLab } from "./lab";
import type { LabState } from "../../shared/farm/api";
import { NewsSheet } from "./news";
import { Rush, useRushToday } from "./rush";
import { store, type FarmLike } from "./store";
import { Field } from "./field3d/Field3D";
import { loadModels } from "./field3d/models";
import { AwayCard } from "./away";
import { Guide, guideStep, useGuide, useTips } from "./guide";
import { onSound, setSound, sfx, soundOn } from "./sound";
import { Intro } from "./intro";
import type { AwaySummary } from "../../shared/farm/api";
import { Bay, TruckSheet, VanIcon, truckName } from "./trucks";
import { count, featuredLand, secs, span, candyName } from "./util";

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
type Toast = { id: number; text: string; tone?: "good" | "bad"; icon?: ReactNode; coins?: number; n: number };
type ToastMore = { icon?: ReactNode; coins?: number };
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
  // Picked candy goes to the pantry: its button hops and shows how many just went in.
  const [pantryIn, setPantryIn] = useState({ k: 0, n: 0 });
  const [rush, setRush] = useState(params.get('rush') === 'result');
  const [rushPlaying, setRushPlaying] = useState(false);
  // The market: closed, open on My stall, or open on the Buy tab at one candy (from a van's Buy button).
  const [market, setMarket] = useState<false | true | { buy: CandyId }>(() => {
    const k = params.get("sheet");
    return k === "stall" || k === "market";
  });
  // The Candy Lab: open or not, and what it last said (for the badge on its button).
  const [lab, setLab] = useState(() => params.get("sheet") === "lab");
  const [labState, setLabState] = useState<LabState | null>(null);
  const covered = useRef(false);
  useEffect(() => {
    covered.current = !!market || lab;
  }, [market, lab]);
  useEffect(() => {
    void fetchLab().then((s) => s && setLabState({ ...s, at: Date.now() }));
  }, []);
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
    // Your farm's clock stands still during a Daily Rush.
    store.paused = rush;
  }, [rush]);

  // A note with a picture beside it. The same note twice becomes one note with a count, never a stack of copies.
  const toast = (text: string, tone?: Toast["tone"], more?: ToastMore) => {
    const id = seq.current++;
    setToasts((t) => {
      const k = t.findIndex((x) => x.text === text && x.coins === more?.coins);
      if (k >= 0) return t.map((x, j) => (j === k ? { ...x, id, n: x.n + 1 } : x));
      return [...t.slice(-2), { id, text, tone, n: 1, ...more }];
    });
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  };
  const pop = (i: number, text: string) => {
    const id = seq.current++;
    setPops((p) => [...p, { id, i, text }]);
    window.setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 900);
  };

  const ready = farm !== null;
  // Look tests: game.html?sheet=newplot, van or plot opens that panel as soon as the farm is there.
  useEffect(() => {
    const k = params.get("sheet");
    if (!ready || (k !== "newplot" && k !== "van" && k !== "plot")) return;
    const id = window.setTimeout(() => {
      const f = store.farm;
      const lot = featuredLand(f);
      if (k === "newplot" && lot) setSheet({ k: "buy", x: lot.x, y: lot.y });
      if (k === "van" && f.trucks[0]) setSheet({ k: "truck", id: f.trucks[0].id });
      if (k === "plot") setSheet({ k: "plot", i: f.plots.findIndex((p) => p.stage === "empty") });
    }, 0);
    return () => window.clearTimeout(id);
  }, [ready]);
  const guide = useGuide(farm);
  const tour = guide.on && farm ? guideStep(farm, now, sheet?.k === "truck") : null;
  // Coming back from the Market or the Rush, the farm's controls slide in again, as they do when the game opens.
  const [returning, setReturning] = useState(false);
  const comeBack = () => {
    setReturning(true);
    window.setTimeout(() => setReturning(false), 700);
  };
  // Granny's first tour (until the first van is loaded): the shops and the land for sale wait their turn.
  const touring = !!tour && !tour.done;
  const [levelUp, setLevelUp] = useState<number | null>(null);
  const [missedOne, setMissedOne] = useState(false);
  const tips = useTips(farm ? { farm, rushDone: !!today?.result, missedOne, levelUp } : null, guide.on, now);
  const step = tour ?? tips.step;
  // No Granny on screen and nothing loaded yet: point at the next thing to tap.
  const hint = !step && farm && introDone ? hintFor(farm, now) : null;
  const [awaySeen, setAwaySeen] = useState(false);
  // A neighbour watered one of your plots while you are playing: say who.
  const helpsSeen = useRef<number | null>(null);
  const lastHelp = farm?.helps?.[farm.helps.length - 1];
  useEffect(() => {
    const at = lastHelp?.at ?? 0;
    if (helpsSeen.current !== null && at > helpsSeen.current && lastHelp)
      toast(`u/${lastHelp.by} watered your plot`, "good", { icon: <Drop size={24} /> });
    if (ready) helpsSeen.current = at;
  }, [lastHelp, ready]);
  // Someone bought from your stall while you are playing: say so at once (the bell keeps the list).
  const salesSeen = useRef<number | null>(null);
  const lastSale = farm?.sales.reduce<Farm["sales"][number] | null>((a, x) => (!a || x.at > a.at ? x : a), null) ?? null;
  useEffect(() => {
    const at = lastSale?.at ?? 0;
    if (salesSeen.current !== null && at > salesSeen.current && lastSale) {
      toast(lastSale.buyer === "#royalty" ? `Royalties: ${count(lastSale.q, "crate")} of your candy delivered` : lastSale.buyer === "#coop" ? `The Co-op bought your leftover ${candyName(store.farm, lastSale.c).toLowerCase()}` : `u/${lastSale.buyer} bought ${count(lastSale.q, candyName(store.farm, lastSale.c), true)}`, "good", { icon: <CandyArt c={lastSale.c} size={28} />, coins: lastSale.coins });
      sfx("coins");
    }
    if (ready) salesSeen.current = at;
  }, [lastSale, ready]);
  const away: AwaySummary | null = ready && !awaySeen ? store.back : null;

  useEffect(() => {
    // After the intro, so the toast is not hidden under it.
    if (introDone && ready && !store.back && store.cameBack)
      toast("Welcome back! Your basket is safe in the pantry", "good", { icon: <MenuIcon name="pantry" size={28} /> });
  }, [introDone, ready]);

  // Local look test (game.html?demo&toasts): every kind of note, three at a time, round and round.
  useEffect(() => {
    if (!introDone || !store.demo || !params.has("toasts")) return;
    const all: (() => void)[] = [
      () => toast("u/maplesyrup bought 3 gumdrops", "good", { icon: <CandyArt c="gumdrop" size={28} />, coins: 18 }),
      () => toast("A new van pulled up", undefined, { icon: <VanIcon size={34} /> }),
      () => toast("Van loaded! +3 for being fast", "good", { icon: <VanIcon size={34} />, coins: 37 }),
      () => toast("A van gave up and left", "bad", { icon: <VanIcon size={34} /> }),
      () => toast("A ripe candy melted", "bad"),
      () => toast("A ripe candy melted", "bad"),
      () => toast("Sold to the Candy Co-op", "good", { icon: <CandyArt c="lollipop" size={28} />, coins: 8 }),
      () => toast("Granny left you 4 lollipop seeds", "good", { icon: <MenuIcon name="seeds" size={28} /> }),
      () => toast("Level 4. Deliver 6 more crates to reach level 5."),
    ];
    let k = 0;
    const id = window.setInterval(() => all[k++ % all.length]!(), 1100);
    return () => window.clearInterval(id);
  }, [introDone]);

  useEffect(() => {
    return store.onEvents((evs: FarmEvent[]) => {
      for (const e of evs) {
        if (e.e === "harvested") {
          pop(e.i, `+${e.n}`);
          setPantryIn((x) => ({ k: x.k + 1, n: e.n }));
        }
        if (e.e === "truckIn") sfx("horn");
        if (e.e === "truckLeft") setMissedOne(true);
        if (e.e === "levelUp") setLevelUp(e.level);
        if (e.e === "soldCoop") {
          toast(e.full ? "Jar full! Extra sold to the Co-op" : "Sold to the Candy Co-op", "good", { icon: <CandyArt c={e.c} size={28} />, coins: e.coins });
          sfx("coins");
          setCoinBump((n) => n + 1);
        }
        if (e.e === "gift")
          toast(`Granny left you ${e.n} ${CANDY[e.c].name.toLowerCase()} seeds`, "good", { icon: <MenuIcon name="seeds" size={28} /> });
        if (e.e === "melted") sfx("melt");
        if (e.e === "delivered") {
          sfx("coins");
          toast(e.tip ? `Van loaded! +${e.tip} for being fast` : "Van loaded!", "good", { icon: <VanIcon size={34} />, coins: e.coins });
          setCoinBump((n) => n + 1);
        }
        if (e.e === "truckLeft")
          toast("A van gave up and left", "bad", { icon: <VanIcon size={34} /> });
        // Not while the Market or the Lab fills the screen: a farm note there only gets in the way.
        if (e.e === "truckIn" && !covered.current) toast("A new van pulled up", undefined, { icon: <VanIcon size={34} /> });
        if (e.e === "melted") toast("A ripe candy melted", "bad");
        if (e.e === "levelUp") {
          sfx("ching");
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
    <div className={`cf ${entering ? "entering" : ""} ${returning ? "returning" : ""} ${touring ? "touring" : ""} ${farm.basket.length ? "has-basket" : ""} ${step && introDone && !away && !sheet && !rush && !market && !lab ? "guide-on" : ""} ${step?.focus && "ui" in step.focus ? `guide-${step.focus.ui}` : ""}`}>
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
            onClick={() => setSheet({ k: "news" })}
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
      {farm.stats.delivered > 0 && !rush && !market && !lab && <Goal farm={farm} open={(x, y) => setSheet({ k: "buy", x, y })} />}

      {/* Shops and stores: a column on the left, out of the way of the land. */}
        <nav className="cf-menu" aria-label="Menu">
          <button type="button" onClick={() => setSheet({ k: "seeds" })}>
            <MenuIcon name="seeds" size={44} />
            <span>Seeds</span>
            {/* A new candy can be unlocked right now (the level is reached and the coins are there). */}
            {CANDIES.some((c) => !farm.unlocked.includes(c.id) && level(farm) >= c.level && farm.coins >= c.unlock) && (
              <i className="cf-badge new" aria-label="A new candy can be unlocked">
                !
              </i>
            )}
          </button>
          <button type="button" key={pantryIn.k} className={pantryIn.k ? "cf-bump" : ""} onClick={() => setSheet({ k: "pantry" })}>
            <MenuIcon name="pantry" size={44} />
            <span>Pantry</span>
            {pantryIn.k > 0 && <i className="cf-menu-in">+{pantryIn.n}</i>}
          </button>
          <button type="button" onClick={() => setMarket(true)}>
            <MenuIcon name="stall" size={44} />
            <span>Market</span>
          </button>
          {/* The Candy Lab joins the menu once the first van is loaded (the farm comes first); a dot while today's candy is not made. */}
          {farm.stats.delivered > 0 && (
            <button type="button" className="cf-menu-lab" onClick={() => setLab(true)}>
              <MenuIcon name="lab" size={44} />
              <span>Lab</span>
              {/* The nudge waits until level 3: at level 2 the Rush badge has just appeared and the farm is still new. */}
              {labState?.canPlay && !labState.mine && level(farm) >= 3 && (
                <i className="cf-badge" aria-label="Make today's candy">
                  !
                </i>
              )}
            </button>
          )}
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
      {!rushPlaying && <Field st={store} farm={farm} now={now} pops={pops} onSheet={setSheet} glide={entering} focus={step?.focus && "plot" in step.focus ? step.focus.plot : hint && "plot" in hint ? hint.plot : null} lane={step && introDone && !away ? 104 : 0} calm={touring} asleep={!!market || lab} />}

      {step && introDone && !away && !sheet && !rush && !market && !lab && (
        <Guide step={step} finish={tour ? () => { guide.finish(); tips.rest(); } : tips.dismiss} ok={tour ? "Thanks, Granny!" : "Got it"} />
      )}

      <div className="cf-bottom">
        <Bay farm={farm} now={now} onOpen={(id) => setSheet({ k: "truck", id })} guide={!!step && introDone && !away && !sheet && !rush} nudge={!!hint && "ui" in hint} />
      </div>

      <div className="cf-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`cf-toast ${t.tone ?? ""}`}>
            <span className="cf-toast-i">{t.icon ?? (t.tone === "bad" ? <b>!</b> : <MenuIcon name="bell" size={26} />)}</span>
            <span className="cf-toast-t">{t.text}</span>
            {t.coins !== undefined && (
              <b className="cf-toast-c">
                +{t.coins} <Coin size={17} />
              </b>
            )}
            {t.n > 1 && <i className="cf-toast-n">×{t.n}</i>}
          </div>
        ))}
      </div>
      {banner && <div className="cf-banner">{banner}</div>}
      {introDone && away && <AwayCard s={away} close={() => setAwaySeen(true)} />}
      {market && (
        <Market
          farm={farm}
          toast={toast}
          close={() => {
            setMarket(false);
            comeBack();
          }}
          buy={market === true ? null : market.buy}
        />
      )}
      {lab && (
        <Lab
          farm={farm}
          toast={toast}
          onState={setLabState}
          close={() => {
            setLab(false);
            comeBack();
          }}
        />
      )}
      {rush && (
        <Rush
          today={today}
          setToday={setToday}
          onPlaying={setRushPlaying}
          close={() => {
            setRush(false);
            setRushPlaying(false);
            void reloadToday();
            comeBack();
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
            {sheet.k === "seeds" && (
              <SeedsSheet
                farm={farm}
                unlocked={(c) => {
                  setSheet(null);
                  toast(`${CANDY[c].name} unlocked: a new plot and 3 seeds!`, "good", { icon: <CandyArt c={c} size={28} /> });
                }}
              />
            )}
            {sheet.k === "pantry" && <PantrySheet farm={farm} sell={() => { setSheet(null); setMarket(true); }} />}
            {sheet.k === "news" && <NewsSheet farm={farm} />}
            {sheet.k === "truck" && (
              <TruckSheet
                key={sheet.id}
                farm={farm}
                id={sheet.id}
                close={() => setSheet(null)}
                shop={(c) => {
                  setSheet(null);
                  setMarket({ buy: c });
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
                pantry={() => setSheet({ k: "pantry" })}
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
  return p ? candyName(farm, p.candy) : "Plot";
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

/**
 * With Granny's tour skipped, a first-time player still gets shown the next step, on the thing itself:
 * a ring on the plot to tap, or a hand on the van that is ready. No line of text over the road.
 */
const hintFor = (farm: Farm, now: number): { plot: number } | { ui: "van" } | null => {
  if (farm.stats.delivered > 0) return null;
  if (farm.trucks.some((t) => canFill(farm, t))) return { ui: "van" };
  const want = farm.trucks[0]?.items[0]?.c;
  const mine = farm.plots.map((p, i) => ({ p, i })).filter((x) => !want || x.p.candy === want);
  const next = mine.find((x) => isRipe(x.p, now)) ?? mine.find((x) => x.p.stage === "dry") ?? mine.find((x) => x.p.stage === "empty" && (farm.seeds[x.p.candy] ?? 0) > 0);
  return next ? { plot: next.i } : null;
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
const Facts = ({ c, words }: { c: CandyId; words?: boolean }) => (
  <span className={`cf-facts ${words ? "words" : ""}`}>
    <span>
      <Clock size={14} />
      {words ? `Grows in ${span(CANDY[c].grow * 1000)}` : secs(CANDY[c].grow * 1000)}
    </span>
    <span>
      {words && "Sells for"}
      <Coin size={14} />
      {words ? CANDY[c].price : `+${CANDY[c].price}`}
    </span>
  </span>
);

const SeedsSheet = ({ farm, unlocked }: { farm: Farm; /** A candy was just unlocked: show the farm. */ unlocked: (c: CandyId) => void }) => {
  const lv = level(farm);
  // A candy that can be unlocked right now is brought into view when the panel opens (on a phone it
  // may be below the fold) and its tile glows.
  const tiles = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tiles.current?.querySelector('.cf-tile.can-unlock')?.scrollIntoView({ block: 'center' });
  }, []);
  // Every candy is on show from the start: the ones still locked say which level opens them.
  return (
    <>
      <div className="cf-tiles" ref={tiles}>
        {farm.cotd && farm.unlocked.includes("special") && (
          <div className="cf-tile cf-tile-day">
            <i className={`cf-tile-n ${farm.seeds.special ? "" : "zero"}`}>{count(farm.seeds.special ?? 0, "seed")}</i>
            <span className="cf-tile-art">
              <CandyArt c="special" size={58} />
            </span>
            <b>{farm.cotd.name}</b>
            <small className="cf-tile-by">Candy of the Day · by {farm.cotd.house ? "Granny Taffy" : `u/${farm.cotd.by}`}</small>
            <Facts c="special" words />
            <TileBuy cost={CANDY.special.seed * 5} coins={farm.coins} onClick={() => store.act({ t: "buySeeds", c: "special", n: 5 })}>
              Buy 5
            </TileBuy>
            <small className="cf-tile-gift">Vans pay double for it today</small>
          </div>
        )}
        {CANDIES.map((c) => {
          const open = farm.unlocked.includes(c.id);
          const n = farm.seeds[c.id] ?? 0;
          const reach = lv >= c.level;
          return (
            <div key={c.id} className={`cf-tile ${open ? "" : "locked"} ${!open && reach && farm.coins >= c.unlock ? "can-unlock" : ""}`}>
              {open && <i className={`cf-tile-n ${n ? "" : "zero"}`}>{count(n, "seed")}</i>}
              <span className="cf-tile-art">
                <CandyArt c={c.id} size={58} className={open ? "" : "cf-dim"} />
                {!open && <Lock size={22} />}
              </span>
              <b>{c.name}</b>
              <Facts c={c.id} words />
              {open ? (
                <>
                  <TileBuy cost={c.seed * 5} coins={farm.coins} onClick={() => store.act({ t: "buySeeds", c: c.id, n: 5 })}>
                    Buy 5
                  </TileBuy>
                  {/* A big bag once the farm is big enough to use one: fewer trips to the shop. */}
                  {farm.plots.length >= 8 && farm.coins >= c.seed * 20 && (
                    <TileBuy alt cost={c.seed * 20} coins={farm.coins} onClick={() => store.act({ t: "buySeeds", c: c.id, n: 20 })}>
                      Buy 20
                    </TileBuy>
                  )}
                </>
              ) : reach ? (
                <TileBuy
                  cost={c.unlock}
                  coins={farm.coins}
                  onClick={() => {
                    store.act({ t: "unlock", c: c.id });
                    sfx("ching");
                    unlocked(c.id);
                  }}
                >
                  Unlock
                </TileBuy>
              ) : (
                <span className="cf-tile-lv">Reach level {c.level}</span>
              )}
              {!open && reach && <small className="cf-tile-gift">+ a plot and 3 seeds</small>}
            </div>
          );
        })}
      </div>
    </>
  );
};

/** The buy button on a tile: what you get and the price, or how much is missing. */
const TileBuy = ({ cost, coins, onClick, children, alt = false }: { cost: number; coins: number; onClick: () => void; children: ReactNode; alt?: boolean }) => (
  <button type="button" className={`cf-tile-buy ${alt ? "alt" : ""} ${coins >= cost ? "" : "short"}`} disabled={coins < cost} onClick={onClick}>
    {children}
    <span>
      <Coin size={14} />
      {cost}
    </span>
  </button>
);

const PantrySheet = ({ farm, sell }: { farm: Farm; sell: () => void }) => {
  const rows = [...CANDIES, CANDY.special].filter((c) => (farm.pantry[c.id] ?? 0) > 0);
  const [open, setOpen] = useState<CandyId | null>(null);
  return (
    <>
      <div className="cf-boost">
        <MenuIcon name="boost" size={50} />
        <div>
          <b>
            Grow boost <i className={farm.fert ? "" : "zero"}>×{farm.fert}</i>
          </b>
          <small>Tap the potion on a growing plot: it grows twice as fast</small>
        </div>
        <TileBuy cost={FERTILISER_PRICE} coins={farm.coins} onClick={() => store.act({ t: "buyFert", n: 1 })}>
          Buy 1
        </TileBuy>
      </div>
      <p className="cf-sub">Vans are loaded from here. Each jar holds {jarSize(level(farm))}: extra candy you pick is sold to the Co-op.</p>
      <div className="cf-tiles">
        {rows.map((c) => {
          const n = farm.pantry[c.id] ?? 0;
          const on = open === c.id;
          // What the waiting vans ask for stays in the jar: only the spare candy is sold (all of it if none is spare).
          const asked = Math.min(n, farm.trucks.reduce((k, t) => k + (t.items.find((it) => it.c === c.id)?.q ?? 0), 0));
          const out = n - asked > 0 ? n - asked : n;
          return (
            <div key={c.id} className={`cf-tile jar ${on ? "on" : ""}`} onClick={() => setOpen(on ? null : c.id)}>
              <b>{candyName(farm, c.id)}</b>
              <span className="cf-tile-art">
                <CandyArt c={c.id} size={54} />
              </span>
              <b className={`cf-tile-big ${n >= jarSize(level(farm)) ? "full" : ""}`}>
                ×{n}
                {n >= jarSize(level(farm)) && <i>Full</i>}
              </b>
              {on ? (
                <span className="cf-tile-acts" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="cf-tile-buy" onClick={sell}>
                    To my stall
                  </button>
                  <button type="button" className="cf-tile-buy alt" title="The Candy Co-op buys it at half price" onClick={() => store.act({ t: "sellCoop", c: c.id, n: out })}>
                    Sell {out}
                    <span>
                      <Coin size={13} />
                      {out * coopPrice(farm.mult, c.id)}
                    </span>
                  </button>
                  {asked > 0 && out < n && <small className="cf-tile-gift">{asked} kept for vans</small>}
                </span>
              ) : (
                <span className="cf-tile-buy alt">Sell</span>
              )}
            </div>
          );
        })}
      </div>
      {!rows.length && <p className="cf-empty">Empty for now. Candy you pick lands here.</p>}
    </>
  );
};

const PlotSheet = ({
  farm,
  i,
  now,
  close,
  pantry,
}: {
  farm: Farm;
  i: number;
  now: number;
  close: () => void;
  pantry: () => void;
}) => {
  const p = farm.plots[i];
  if (!p) return null;
  const c = CANDY[p.candy];
  const seeds = farm.seeds[p.candy] ?? 0;
  const ripe = isRipe(p, now);
  // A bag of five, or as many as the coins stretch to; the plot is sown straight away.
  const pack = Math.min(5, Math.floor(farm.coins / c.seed));
  const spare = CANDIES.some((k) => (farm.pantry[k.id] ?? 0) > 0);
  return (
    <>
      <div className="cf-plothead">
        <CandyArt c={p.candy} size={60} />
        <div>
          <small>
            {p.stage === "empty" && (seeds ? `${count(seeds, "seed")} left` : "Out of seeds")}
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
          {pack >= 1 ? (
            <button
              type="button"
              className="cf-wide cf-primary"
              onClick={() => {
                store.act({ t: "buySeeds", c: p.candy, n: pack });
                if (!seeds) {
                  store.act({ t: "plant", i });
                  close();
                }
              }}
            >
              Buy {count(pack, "seed")} <Coin size={16} /> {c.seed * pack}
            </button>
          ) : (
            <>
              <p className="cf-sub">Not enough coins for seeds.{spare ? " Sell some candy from your pantry." : " Load a van or play the Daily Rush to earn some."}</p>
              {spare && (
                <button type="button" className="cf-wide cf-primary" onClick={pantry}>
                  <MenuIcon name="pantry" size={24} /> Sell candy for coins
                </button>
              )}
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
  // The candy picked to begin with (the newest) may be below the fold on a phone: bring it into view.
  const tiles = useRef<HTMLDivElement>(null);
  useEffect(() => {
    tiles.current?.querySelector('.cf-tile.pick.on')?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <>
      <p className="cf-sub">Pick the candy this plot will grow. It keeps it for good, and 2 seeds come with it.</p>
      <div className="cf-tiles small picks" ref={tiles}>
        {[...(farm.cotd && farm.unlocked.includes("special") ? [CANDY.special] : []), ...CANDIES].map(({ id, level: lv }) => {
          // Every candy is on show (today's Candy of the Day first); the ones not unlocked yet say which level opens them.
          const open = farm.unlocked.includes(id);
          return (
            <button type="button" key={id} className={`cf-tile pick ${pick === id ? "on" : ""} ${open ? "" : "locked"}`} disabled={!open} onClick={() => setPick(id)} aria-pressed={pick === id}>
              {pick === id && <i className="vn-ok">✓</i>}
              <span className="cf-tile-art">
                <CandyArt c={id} size={48} className={open ? "" : "cf-dim"} />
                {!open && <Lock size={18} />}
              </span>
              <b>{candyName(farm, id)}</b>
              {open ? <Facts c={id} /> : <span className="cf-facts">Level {lv}</span>}
            </button>
          );
        })}
      </div>
      {short && (
        <div className="cf-save" aria-label={`${farm.coins} of ${price} coins`}>
          <i style={{ width: `${(farm.coins / price) * 100}%` }} />
          <span>
            <Coin size={14} /> {farm.coins} / {price}
          </span>
        </div>
      )}
      <div className="cf-stick">
      <button
        type="button"
        className="cf-wide cf-primary"
        disabled={short}
        onClick={() => {
          store.act({ t: "buyPlot", x, y, c: pick });
          sfx("ching");
          close();
        }}
      >
        Buy {candyName(farm, pick).toLowerCase()} plot <Coin size={18} /> {price}
      </button>
      </div>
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
