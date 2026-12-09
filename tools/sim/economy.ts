// Economy stress test: bots play the real shared rules (step/applyAll) and report per-day numbers
// and anything that looks wrong. Run from the repo root:  npx tsx tools/sim/economy.ts
// Nothing here changes the game; it only imports the pure rules.
import { addDays, todayUTC } from '../../src/shared/core';
import { CANDY, CANDIES, CANDY_IDS, LEVEL_XP, plotPrice, truckRules, type CandyId } from '../../src/shared/farm/candies';
import { dailyMult } from '../../src/shared/farm/market';
import { applyAll, canFill, have, isRipe, level, newDay, newFarm, newRushFarm, step, type Action, type Farm, type FarmEvent, type Stamped, type Truck } from '../../src/shared/farm/rules';
import { nameOf, randomRecipe } from '../../src/shared/farm/lab';
import { rushPlan, rushReward, starsFor } from '../../src/shared/farm/rush';

type Policy = 'simple' | 'smart';
type DayStats = { delivered: number; missed: number; melted: number; earned: number; spent: number; impossible: number; playS: number; rejected: number };
const blankDay = (): DayStats => ({ delivered: 0, missed: 0, melted: 0, earned: 0, spent: 0, impossible: 0, playS: 0, rejected: 0 });

const anomalies = new Map<string, number>();
const flag = (msg: string) => anomalies.set(msg, (anomalies.get(msg) ?? 0) + 1);

const AWAY_MS = 90_000; // same as src/server/farm.ts

class Bot {
  f: Farm;
  now: number;
  day!: DayStats;
  levelUps: { level: number; playS: number; wall: string }[] = [];
  playS = 0;
  softlockAt: string | null = null;
  missedWhy = new Map<string, number>();
  truckBorn = new Map<number, string>();
  constructor(public name: string, public policy: Policy, start: number, public reserveOn = true) {
    this.now = start;
    this.f = newFarm(name, start);
    this.newDay();
  }

  newDay() {
    this.day = blankDay();
    const d = todayUTC(new Date(this.now));
    const fresh = this.f.priceDay !== d;
    if (fresh) {
      this.f.mult = dailyMult(d, {});
      this.f.priceDay = d;
    }
    // What the server does: every day has a Candy of the Day from the Lab (here a random recipe by a neighbour).
    const r = randomRecipe(`sim-cotd:${d}`);
    newDay(this.f, fresh, { day: d, name: nameOf(r), by: 'neighbour', recipe: r }, this.now);
  }

  act(a: Action): FarmEvent[] {
    const ev: FarmEvent[] = [];
    const coinsBefore = this.f.coins;
    step(this.f, a, this.now, ev);
    const dc = this.f.coins - coinsBefore;
    if (dc < 0) this.day.spent -= dc;
    for (const e of ev) {
      if (e.e === 'delivered') {
        this.day.delivered++;
        this.day.earned += e.coins;
      } else if (e.e === 'truckLeft') {
        this.day.missed++;
        const why = this.truckBorn.get(e.id) ?? 'fillable at arrival';
        this.missedWhy.set(why, (this.missedWhy.get(why) ?? 0) + 1);
      } else if (e.e === 'melted') this.day.melted++;
      else if (e.e === 'levelUp') this.levelUps.push({ level: e.level, playS: this.playS, wall: new Date(this.now).toISOString().slice(5, 16) });
      else if (e.e === 'rejected') {
        this.day.rejected++;
        flag(`bot action rejected: ${e.t} (${e.why})`);
      } else if (e.e === 'truckIn') this.judgeTruck(this.f.trucks.find((t) => t.id === e.id)!);
    }
    this.sanity();
    return ev;
  }

  /** Can this truck be filled from scratch with the plots the farm has? */
  judgeTruck(t: Truck) {
    let worst = 0;
    let why = '';
    for (const it of t.items) {
      if (!this.f.unlocked.includes(it.c)) flag(`truck asks for LOCKED candy ${it.c}`);
      const n = this.f.plots.filter((p) => p.candy === it.c).length;
      if (n === 0) {
        why = `asks ${it.c}, no plot grows it`;
        worst = Infinity;
        continue;
      }
      const need = Math.max(0, it.q - have(this.f, it.c));
      const s = Math.ceil(need / n) * CANDY[it.c].grow;
      if (s > worst) {
        worst = s;
        why = `${it.q}x ${it.c} on ${n} plot(s) needs ${s}s, patience ${t.waitMax}s`;
      }
    }
    if (worst > t.waitMax) {
      this.day.impossible++;
      this.truckBorn.set(t.id, `impossible at arrival (L${level(this.f)})`);
      flag(`truck impossible from scratch at L${level(this.f)}: ${why}`);
    }
  }

  sanity() {
    const f = this.f;
    const nums: [string, number][] = [
      ['coins', f.coins],
      ['xp', f.xp],
      ['fert', f.fert],
      ...Object.entries(f.seeds).map(([c, n]) => [`seeds.${c}`, n!] as [string, number]),
      ...Object.entries(f.pantry).map(([c, n]) => [`pantry.${c}`, n!] as [string, number]),
      ...f.trucks.map((t) => [`truck${t.id}.pay`, t.pay] as [string, number]),
      ...f.basket.map((b) => ['basket.f', b.f] as [string, number]),
    ];
    for (const [k, v] of nums) {
      if (!Number.isFinite(v)) flag(`NaN/Infinity in ${k}`);
      else if (v < 0) flag(`negative ${k} = ${v}`);
    }
  }

  softlocked(): boolean {
    const f = this.f;
    if (f.plots.some((p) => p.stage !== 'empty')) return false;
    if (CANDY_IDS.some((c) => have(f, c) > 0)) return false;
    if (f.unlocked.some((c) => (f.seeds[c] ?? 0) > 0)) return false;
    return f.unlocked.every((c) => f.coins < CANDY[c].seed);
  }

  reserve(): number {
    // Keep enough to replant every plot once, so we never strand ourselves.
    return this.reserveOn ? this.f.plots.reduce((s, p) => s + CANDY[p.candy].seed, 0) : 0;
  }

  freeCell(): { x: number; y: number } {
    const taken = new Set(this.f.plots.map((p) => `${p.x},${p.y}`));
    const cand: { x: number; y: number; r: number }[] = [];
    for (const p of this.f.plots)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = p.x + dx, y = p.y + dy;
        if (!taken.has(`${x},${y}`)) cand.push({ x, y, r: Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) });
      }
    cand.sort((a, b) => a.r - b.r || a.y - b.y || a.x - b.x);
    return cand[0]!;
  }

  spend() {
    const f = this.f;
    const lv = level(f);
    const next = CANDIES.find((c) => !f.unlocked.includes(c.id));
    if (next && lv >= next.level) {
      if (f.coins >= next.unlock + this.reserve()) {
        this.act({ t: 'unlock', c: next.id });
        // Give the new candy a plot: switch one empty plot to it.
        const i = f.plots.findIndex((p) => p.stage === 'empty');
        if (i >= 0) this.act({ t: 'setCandy', i, c: next.id });
      }
      return; // saving for the unlock
    }
    const price = plotPrice(f.plots.length + 1);
    if (f.coins >= price + this.reserve()) {
      const { x, y } = this.freeCell();
      this.act({ t: 'buyPlot', x, y, c: f.unlocked[f.unlocked.length - 1]! });
    }
  }

  pipeline(c: CandyId): number {
    return this.f.plots.filter((p) => p.candy === c && p.stage !== 'empty').reduce((s, p) => s + (p.fert ? 2 : 1), 0);
  }

  chooseCandy(i: number): CandyId {
    const f = this.f;
    const p = f.plots[i]!;
    if (this.policy === 'simple') return p.candy;
    // Smart: grow what a waiting truck is short of and can still get in time.
    let best: CandyId | null = null;
    let bestScore = 0;
    for (const c of f.unlocked) {
      let need = 0;
      let patience = Infinity;
      for (const t of f.trucks)
        for (const it of t.items)
          if (it.c === c) {
            need += it.q;
            patience = Math.min(patience, t.wait);
          }
      need -= have(f, c) + this.pipeline(c);
      if (need <= 0 || CANDY[c].grow > patience) continue;
      const score = need * CANDY[c].price;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best ?? p.candy;
  }

  ensureSeeds(c: CandyId): boolean {
    const f = this.f;
    if ((f.seeds[c] ?? 0) > 0) return true;
    const n = Math.min(10, Math.floor(f.coins / CANDY[c].seed));
    if (n < 1) return false;
    this.act({ t: 'buySeeds', c, n });
    return (f.seeds[c] ?? 0) > 0;
  }

  /** One second of play. */
  second() {
    const f = this.f;
    this.act({ t: 'tick', dt: 1 });
    this.playS++;
    this.day.playS++;
    f.plots.forEach((p, i) => {
      if (isRipe(p, this.now)) this.act({ t: 'harvest', i });
    });
    if (f.basket.length) this.act({ t: 'store' });
    for (const t of [...f.trucks].sort((a, b) => b.pay - a.pay)) if (canFill(f, t)) this.act({ t: 'deliver', id: t.id });
    this.spend();
    f.plots.forEach((p, i) => {
      if (p.stage !== 'empty') return;
      let c = this.chooseCandy(i);
      if (!this.ensureSeeds(c)) {
        // Out of coins for this one: plant anything we still have seeds for.
        const alt = this.policy === 'smart' ? f.unlocked.find((x) => (f.seeds[x] ?? 0) > 0) : undefined;
        if (!alt) return;
        c = alt;
      }
      if (c !== p.candy) this.act({ t: 'setCandy', i, c });
      this.act({ t: 'plant', i });
    });
    f.plots.forEach((p, i) => {
      if (p.stage === 'dry') this.act({ t: 'water', i });
    });
    if (f.fert > 0) {
      const i = f.plots.findIndex((p) => p.stage === 'growing' && !p.fert && (p.readyAt ?? 0) - this.now > 20_000 && CANDY[p.candy].price >= 9);
      if (i >= 0) this.act({ t: 'fert', i });
    }
    if (this.softlocked() && !this.softlockAt) {
      this.softlockAt = new Date(this.now).toISOString();
      flag(`SOFT-LOCK: no seeds, no crops, no coins (${this.name})`);
    }
    this.now += 1000;
  }

  session(start: number, seconds: number) {
    if (start < this.now) throw new Error('time went backwards');
    const prevDay = todayUTC(new Date(this.now));
    this.now = start;
    if (todayUTC(new Date(this.now)) !== prevDay) this.newDay();
    // What the server does on /state.
    if (this.f.basket.length && this.now - this.f.lastAt > AWAY_MS) this.act({ t: 'away' });
    for (let s = 0; s < seconds; s++) this.second();
  }

  row(label: string) {
    const f = this.f;
    const d = this.day;
    const lv = level(f);
    const toNext = LEVEL_XP[lv] !== undefined ? `${f.xp}/${LEVEL_XP[lv]}` : `${f.xp} (max)`;
    const pantry = CANDY_IDS.reduce((s, c) => s + (f.pantry[c] ?? 0), 0);
    return [
      label.padEnd(7),
      `L${lv}`.padEnd(4),
      `xp ${toNext}`.padEnd(12),
      `coins ${f.coins}`.padEnd(11),
      `+${d.earned}/-${d.spent}`.padEnd(11),
      `plots ${f.plots.length}`.padEnd(9),
      `cand ${f.unlocked.length}`.padEnd(7),
      `trucks ${d.delivered}✓ ${d.missed}✗`.padEnd(14),
      `imposs ${d.impossible}`.padEnd(9),
      `melt ${d.melted}`.padEnd(8),
      `pantry ${pantry}`.padEnd(10),
      `c/min ${d.playS ? ((d.earned / d.playS) * 60).toFixed(1) : '-'}`,
    ].join(' ');
  }
}

const T0 = Date.parse('2026-12-07T08:00:00Z');
const H = 3600_000;

const report = (b: Bot) => {
  console.log(`  level-ups: ${b.levelUps.map((l) => `L${l.level}@${Math.round(l.playS / 60)}m play`).join(', ') || 'none'}`);
  if (b.missedWhy.size) console.log(`  trucks missed by reason: ${[...b.missedWhy].map(([k, v]) => `${v}× ${k}`).join('; ')}`);
  console.log(`  unlocked: ${b.f.unlocked.join(', ')}`);
  console.log(`  Candy of the Day: ${b.f.stats.special ?? 0} crates delivered (double pay); plots growing it now: ${b.f.plots.filter((p) => p.candy === 'special').length}`);
  const st = b.f.stats;
  console.log(`  lifetime: trucks ${st.trucks}, delivered ${st.delivered}, missed ${st.missed}, harvested ${st.harvested}, melted ${st.melted}; pantry ${JSON.stringify(b.f.pantry)}`);
  if (b.softlockAt) console.log(`  SOFT-LOCK at ${b.softlockAt}`);
};

// ---------- 1. Casual: four 5-minute sessions a day for 7 days ----------
for (const policy of ['simple', 'smart'] as Policy[]) {
  console.log(`\n=== Casual player (${policy}): 4 × 5 min a day, 7 days ===`);
  const b = new Bot(`casual-${policy}`, policy, T0);
  const offsets = [0, 4.5, 10, 14]; // 08:00, 12:30, 18:00, 22:00 UTC
  for (let d = 0; d < 7; d++) {
    if (d > 0) b.newDay();
    for (const o of offsets) b.session(T0 + d * 24 * H + o * H, 300);
    console.log(b.row(`day ${d + 1}`));
  }
  report(b);
}

// ---------- 2. Engaged: 30 minutes straight on day 1 ----------
for (const policy of ['simple', 'smart'] as Policy[]) {
  console.log(`\n=== Engaged player (${policy}): 30 min straight, reported every 5 min ===`);
  const b = new Bot(`engaged-${policy}`, policy, T0);
  for (let m = 0; m < 6; m++) {
    b.day = blankDay();
    b.session(b.now, 300);
    console.log(b.row(`${(m + 1) * 5}m`));
  }
  report(b);
}

// ---------- 3. Daily grinder: 30 min a day for 7 days ----------
{
  console.log(`\n=== Grinder (smart): 30 min a day at 19:00, 7 days ===`);
  const b = new Bot('grinder', 'smart', T0);
  for (let d = 0; d < 7; d++) {
    if (d > 0) b.newDay();
    b.session(T0 + d * 24 * H + 11 * H, 1800);
    console.log(b.row(`day ${d + 1}`));
  }
  report(b);
}

// ---------- 4. Reckless spender: no reserve kept (soft-lock probe) ----------
{
  console.log(`\n=== Reckless spender (simple, no coin reserve): 4 × 5 min, 3 days ===`);
  const b = new Bot('reckless', 'simple', T0, false);
  for (let d = 0; d < 3; d++) {
    if (d > 0) b.newDay();
    for (const o of [0, 4.5, 10, 14]) b.session(T0 + d * 24 * H + o * H, 300);
    console.log(b.row(`day ${d + 1}`));
  }
  report(b);
}

// ---------- 5. Truck feasibility at every level (fresh farms, typical layouts) ----------
{
  console.log(`\n=== Truck feasibility by level (1 plot of the newest candy, 2 of each older; 200 trucks each) ===`);
  for (let lv = 1; lv <= 11; lv++) {
    const f = newFarm(`feas-${lv}`, T0);
    f.xp = LEVEL_XP[lv - 1]!;
    f.unlocked = CANDIES.filter((c) => c.level <= Math.min(lv, 9)).map((c) => c.id);
    f.plots = [];
    f.unlocked.forEach((c, k) => {
      const n = k === f.unlocked.length - 1 ? 1 : 2;
      for (let j = 0; j < n; j++) f.plots.push({ x: k, y: j, candy: c, stage: 'empty' });
    });
    f.trucks = [];
    let impossible = 0;
    let total = 0;
    const r = truckRules(lv);
    for (let k = 0; k < 200; k++) {
      f.trucks = [];
      f.nextTruckAt = T0;
      const ev: FarmEvent[] = [];
      step(f, { t: 'seen' }, T0, ev);
      for (const t of f.trucks) {
        total++;
        let worst = 0;
        for (const it of t.items) {
          const n = f.plots.filter((p) => p.candy === it.c).length;
          worst = Math.max(worst, Math.ceil(it.q / n) * CANDY[it.c].grow);
        }
        if (worst > t.waitMax) impossible++;
      }
    }
    console.log(`  L${lv}: every ${r.every}s gate ${r.gate} size ${r.min}-${r.max} kinds ${r.kinds} slack ${r.slack} → ${((impossible / total) * 100).toFixed(0)}% of ${total} trucks can't be grown from scratch in time`);
  }
}

// ---------- 6. Client tick merging vs server (store.ts merges 1 s ticks into one ≤10 s tick) ----------
{
  console.log(`\n=== Client/server agreement: ten 1 s ticks vs one merged 10 s tick ===`);
  let diffs = 0;
  for (let k = 0; k < 50; k++) {
    const base = newFarm(`merge-${k}`, T0);
    base.trucks = [];
    const startAt = base.nextTruckAt - 5000 + k * 100; // a truck arrives mid-window
    const client: Stamped[] = [];
    for (let s = 1; s <= 10; s++) client.push({ t: 'tick', dt: 1, at: startAt + s * 1000 });
    const server: Stamped[] = [{ t: 'tick', dt: 10, at: startAt + 10_000 }];
    const a = applyAll(base, client).farm;
    const b = applyAll(base, server).farm;
    if (JSON.stringify(a.trucks.map((t) => t.wait)) !== JSON.stringify(b.trucks.map((t) => t.wait))) diffs++;
  }
  console.log(`  ${diffs}/50 cases where truck patience differs between the client's view and the server's copy`);
  if (diffs) flag('client tick merging makes truck patience (and so the tip) differ from the server');
}

// ---------- 7. Daily Rush: greedy bot over 14 days ----------
{
  console.log(`\n=== Daily Rush bot (14 days) ===`);
  for (const retarget of [false, true]) {
    console.log(`  -- ${retarget ? 'switches plots to what trucks need' : 'keeps the given plots'} --`);
    let day = '2026-12-07';
    for (let d = 0; d < 14; d++, day = addDays(day, 1)) {
      const plan = rushPlan(day);
      const start = Date.parse(day + 'T12:00:00Z');
      const f = newRushFarm(day, start);
      const acts: Stamped[] = [];
      const run = (a: Action, at: number) => {
        const ev: FarmEvent[] = [];
        step(f, a, at, ev);
        acts.push({ ...a, at } as Stamped);
        return ev;
      };
      for (let s = 1; s <= plan.length; s++) {
        const at = start + s * 1000;
        run({ t: 'tick', dt: 1 }, at);
        f.plots.forEach((p, i) => isRipe(p, at) && run({ t: 'harvest', i }, at));
        if (f.basket.length) run({ t: 'store' }, at);
        for (const t of [...f.trucks].sort((a, b) => a.items.length - b.items.length)) if (canFill(f, t)) run({ t: 'deliver', id: t.id }, at);
        f.plots.forEach((p, i) => {
          if (p.stage !== 'empty') return;
          if (retarget) {
            let best: CandyId | null = null;
            let bs = 0;
            for (const c of f.unlocked) {
              const need = f.trucks.reduce((n, t) => n + t.items.filter((it) => it.c === c).reduce((m, it) => m + it.q, 0), 0) - have(f, c) - f.plots.filter((q) => q.candy === c && q.stage !== 'empty').length;
              const sc = need / CANDY[c].grow;
              if (need > 0 && sc > bs) {
                bs = sc;
                best = c;
              }
            }
            if (best && best !== p.candy) run({ t: 'setCandy', i, c: best }, at);
          }
          run({ t: 'plant', i }, at);
          run({ t: 'water', i }, at);
        });
      }
      // Replay the same actions the way the server's /finish does, to check they agree.
      const replay = applyAll(newRushFarm(day, start), acts).farm;
      const stars = starsFor(plan, f.stats.delivered);
      const agree = replay.stats.delivered === f.stats.delivered && replay.coins === f.coins;
      if (!agree) flag('rush replay disagrees with live run');
      const capacity = plan.candies.map((c) => `${c}:${plan.trucks.reduce((n, t) => n + t.items.filter((i) => i.c === c).reduce((m, i) => m + i.q, 0), 0)}`).join(' ');
      console.log(
        `  ${day} heat ${plan.heat}: ${f.stats.delivered}/${plan.trucks.length} trucks (stars at ${plan.stars.join('/')}) → ${stars}★, ${f.coins} coins, reward ${rushReward(f.coins, stars)}; missed ${f.stats.missed}; demand ${capacity}${agree ? '' : ' REPLAY MISMATCH'}`,
      );
    }
  }
}

console.log(`\n=== Anomalies flagged ===`);
if (!anomalies.size) console.log('  none');
for (const [k, v] of [...anomalies].sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(5)} × ${k}`);
