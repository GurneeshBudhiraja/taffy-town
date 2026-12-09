// Granny Taffy shows a new player around: one short line at a time, and each step waits for the
// player to do the thing (learn by doing). What she points at pulses. She leaves after the first
// truck is loaded, or when skipped, and does not come back.
import { useState } from "react";
import { CANDIES, CANDY, jarSize, levelFor, plotPrice } from "../../shared/farm/candies";
import { canFill, isRipe, type Farm } from "../../shared/farm/rules";
import cheerUrl from "./img/granny-cheer.webp";
import pointUrl from "./img/granny-point.webp";
import talkUrl from "./img/granny-talk.webp";
import { username } from "../lib/platform";

const KEY = `cf-guide-done:${username ?? "guest"}`;
const POSES = { talk: talkUrl, point: pointUrl, cheer: cheerUrl } as const;

/** What she is pointing at: a plot (by index) or a part of the screen. */
export type Focus = { plot: number } | { ui: "van" | "load" | "rush" | "pantry" | "seeds" | "lab" } | null;

type Step = {
  id: string;
  say: string;
  pose: keyof typeof POSES;
  focus: Focus;
  done?: boolean;
};

/** The step for this moment of a new farm; null once the tour is over. */
export const guideStep = (
  f: Farm,
  now: number,
  truckOpen: boolean,
): Step | null => {
  if (f.stats.delivered > 0)
    return {
      id: "done",
      say: "Splendid, dear! Coins grow your farm. Now, see the stopwatch? That's the Daily Rush: three minutes, the same vans for everyone. Can you beat the whole town?",
      pose: "cheer",
      focus: { ui: "rush" },
      done: true,
    };
  const first = f.trucks[0];
  if (first && canFill(f, first))
    return truckOpen
      ? {
          id: "load",
          say: "Everything is ticked. Load it up!",
          pose: "point",
          focus: { ui: "load" },
        }
      : {
          id: "van",
          say: "That is enough. Tap the van to see its order.",
          pose: "point",
          focus: { ui: "van" },
        };
  const want = first?.items[0]?.c ?? "lollipop";
  const name = CANDY[want].name.toLowerCase();
  // Front plots first (nearest the camera), so what she points at is never hidden under the top bar.
  const plots = f.plots
    .map((p, i) => ({ p, i }))
    .filter((x) => x.p.candy === want)
    .sort((a, b) => b.p.x + b.p.y - (a.p.x + a.p.y));
  const ripe = plots.find((x) => x.p.stage === "growing" && isRipe(x.p, now));
  if (ripe)
    return {
      id: "pick",
      say: `Ripe! Tap it to pick. Don't let candy melt in the sun.`,
      pose: "cheer",
      focus: { plot: ripe.i },
    };
  const dry = plots.find((x) => x.p.stage === "dry");
  if (dry)
    return {
      id: "water",
      say: "Now tap it again to water it.",
      pose: "point",
      focus: { plot: dry.i },
    };
  const empty = plots.find((x) => x.p.stage === "empty");
  const started = plots.some((x) => x.p.stage !== "empty");
  if (empty && (f.seeds[want] ?? 0) > 0)
    return started
      ? {
          id: "plant2",
          say: `Lovely. Do the same with the other ${name} plot.`,
          pose: "point",
          focus: { plot: empty.i },
        }
      : f.stats.harvested > 0
        ? {
            id: "more",
            say: `The van needs more ${name}s. Sow the ringed plot again.`,
            pose: "point",
            focus: { plot: empty.i },
          }
        : {
            id: "plant",
            say: `Hello, dear! I'm Granny Taffy. That van wants ${name}s. Tap the ringed plot to sow some.`,
            pose: "talk",
            focus: { plot: empty.i },
          };
  return {
    id: "wait",
    say: "Now we wait. Candy grows by itself, even while you are away.",
    pose: "talk",
    focus: null,
  };
};

export const useGuide = (farm: Farm | null) => {
  // Players who already loaded a truck before this visit never see her.
  const [on, setOn] = useState<boolean | null>(null);
  if (farm && on === null) {
    let seen = false;
    try {
      seen = localStorage.getItem(KEY) === "1";
    } catch {
      /* private mode */
    }
    setOn(!seen && farm.stats.delivered === 0);
  }
  const finish = () => {
    setOn(false);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* private mode */
    }
  };
  return { on: on === true, finish };
};

export const Guide = ({ step, finish, ok = "Thanks, Granny!" }: { step: Step; finish: () => void; ok?: string }) => (
  <div className="cf-guide" role="status" aria-live="polite">
    <img
      key={step.pose}
      src={POSES[step.pose]}
      alt="Granny Taffy"
      className="cf-granny"
      draggable={false}
    />
    <div key={step.id} className="cf-say">
      <p>{step.say}</p>
      {step.done ? (
        <button type="button" className="cf-say-go" onClick={finish}>
          {ok}
        </button>
      ) : (
        <button type="button" className="cf-say-skip" onClick={finish}>
          Skip
        </button>
      )}
    </div>
  </div>
);

// ---------------------------------------------------------------- tips after the tour
// Once the tour is over, Granny comes back for one short tip the first time each thing happens
// (contextual, once each, dismissed with one tap).

const TIPS_KEY = `cf-tips:${username ?? "guest"}`;
const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(TIPS_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
};

type TipState = { farm: Farm; rushDone: boolean; missedOne: boolean; levelUp: number | null };

const TIPS: { id: string; when: (s: TipState) => boolean; say: (s: TipState) => string; focus?: Focus; pose: keyof typeof POSES }[] = [
  {
    id: "level",
    when: (s) => s.levelUp !== null && CANDIES.some((c) => c.level === s.levelUp),
    say: (s) => {
      const c = CANDIES.find((x) => x.level === s.levelUp)!;
      return `Level ${s.levelUp}! ${c.name} can be unlocked in Seeds now. It comes with its own plot.`;
    },
    focus: { ui: "seeds" },
    pose: "cheer",
  },
  {
    // Out of coins and seeds, with candy sitting in the pantry: say where the coins are.
    id: "broke",
    when: (s) => {
      const f = s.farm;
      const bare = f.plots.filter((p) => p.stage === "empty" && (f.seeds[p.candy] ?? 0) < 1);
      return f.stats.delivered > 0 && bare.length > 0 && bare.every((p) => f.coins < CANDY[p.candy].seed) && CANDIES.some((c) => (f.pantry[c.id] ?? 0) > 0);
    },
    say: () => "Out of coins for seeds, dear? Open the Pantry and sell a jar of candy. The Co-op always buys.",
    focus: { ui: "pantry" },
    pose: "point",
  },
  {
    id: "missed",
    when: (s) => s.missedOne,
    say: () => "That driver gave up waiting. The thin line under each tag shows how long a van will wait.",
    focus: { ui: "van" },
    pose: "talk",
  },
  {
    id: "land",
    when: (s) => s.farm.stats.delivered > 0 && s.farm.plots.length === 4 && s.farm.coins >= plotPrice(5),
    say: () => `You can afford more land, dear. Tap the green plus beside your plots (${plotPrice(5)} coins).`,
    pose: "point",
  },
  {
    // The Lab button appears with the first van loaded: say what it is for.
    id: "lab",
    when: (s) => s.farm.stats.delivered > 0,
    say: () => "My Candy Lab is open to you now, dear! Mix up to three candies into a brand-new one and enter it in today's taste test. Reddit votes, and the winner grows on every farm tomorrow, with your name on it.",
    focus: { ui: "lab" },
    pose: "cheer",
  },
  {
    // A day with a Candy of the Day: where its free seeds are, and why it is worth growing.
    id: "cotd",
    when: (s) => !!s.farm.cotd && s.farm.stats.delivered > 0 && (s.farm.seeds.special ?? 0) > 0,
    say: (s) => `Today's Candy of the Day is ${s.farm.cotd!.name}, invented by ${s.farm.cotd!.house ? "yours truly" : `u/${s.farm.cotd!.by}`}! Your free seeds are in Seeds, and the vans pay double for it.`,
    focus: { ui: "seeds" },
    pose: "point",
  },
  {
    id: "rush",
    when: (s) => s.farm.stats.delivered >= 2 && !s.rushDone,
    say: () => "Psst! Today's Daily Rush is open. Same vans for everyone, three minutes on the clock. Go for three stars!",
    focus: { ui: "rush" },
    pose: "point",
  },
  {
    id: "swipe",
    when: (s) => s.farm.plots.length >= 6 && s.farm.stats.harvested >= 10,
    say: () => "Lots of plots now! Press a plot's bubble and drag it across the others: one swipe sows, waters or picks them all.",
    pose: "point",
  },
  {
    id: "coop",
    when: (s) => CANDIES.some((c) => (s.farm.pantry[c.id] ?? 0) >= jarSize(levelFor(s.farm.xp))),
    say: () => "A jar is full, dear! Extra candy you pick goes to the Co-op for half price. Vans and your stall pay better, so grow what the vans ask for.",
    pose: "talk",
  },
];

/** The first tip that applies now and has not been seen; `dismiss` marks it seen for good. */
export const useTips = (state: TipState | null, tourOn: boolean, now: number) => {
  const [seen, setSeen] = useState<string[]>(readSeen);
  // A level-up tip is one per level; the others are once ever.
  const keyOf = (id: string) => (id === "level" && state ? `level${state.levelUp}` : id);
  // One tip at a time, and a breather between them: after one is closed the next waits most of a
  // minute, so a new player is not stopped again and again. News that cannot wait (a new level, being
  // out of coins) comes straight away.
  const [quietUntil, setQuietUntil] = useState(0);
  const quiet = now < quietUntil;
  const tip = !state || tourOn ? null : (TIPS.find((t) => !seen.includes(keyOf(t.id)) && t.when(state) && (!quiet || t.id === "level" || t.id === "broke")) ?? null);
  const dismiss = (id: string) => {
    const next = [...seen, id];
    setSeen(next);
    setQuietUntil(now + 50_000);
    try {
      localStorage.setItem(TIPS_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };
  const step: Step | null = tip && state ? { id: tip.id, say: tip.say(state), pose: tip.pose, focus: tip.focus ?? null, done: true } : null;
  return { step, dismiss: () => tip && dismiss(keyOf(tip.id)), rest: () => setQuietUntil(now + 50_000) };
};
