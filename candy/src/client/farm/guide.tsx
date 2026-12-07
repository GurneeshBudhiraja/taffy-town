// Granny Taffy shows a new player around: one short line at a time, and each step waits for the
// player to do the thing (learn by doing). What she points at pulses. She leaves after the first
// truck is loaded, or when skipped, and does not come back.
import { useState } from "react";
import { CANDY } from "../../shared/farm/candies";
import { canFill, isRipe, type Farm } from "../../shared/farm/rules";
import cheerUrl from "./img/granny-cheer.webp";
import pointUrl from "./img/granny-point.webp";
import talkUrl from "./img/granny-talk.webp";
import { username } from "../lib/platform";

const KEY = `cf-guide-done:${username ?? "guest"}`;
const POSES = { talk: talkUrl, point: pointUrl, cheer: cheerUrl } as const;

/** What she is pointing at: a plot (by index) or a part of the screen. */
export type Focus = { plot: number } | { ui: "van" | "load" | "rush" } | null;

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
      say: "Splendid! Coins buy seeds, land and new candy. And every day there is a Daily Rush: the same trucks for everyone. Off you go!",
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
            say: `The van needs more ${name}s. Sow the plot with the arrow again.`,
            pose: "point",
            focus: { plot: empty.i },
          }
        : {
            id: "plant",
            say: `Hello, dear! I'm Granny Taffy. That van wants ${name}s. Tap the plot with the arrow to sow some.`,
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

export const Guide = ({ step, finish }: { step: Step; finish: () => void }) => (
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
          Thanks, Granny!
        </button>
      ) : (
        <button type="button" className="cf-say-skip" onClick={finish}>
          Skip
        </button>
      )}
    </div>
  </div>
);
