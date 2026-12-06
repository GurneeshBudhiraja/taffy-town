// Daily puzzle generator. Works backwards from a hidden valid seating: seat everyone at random,
// then hand each guest wishes that are TRUE in that seating, adding wishes until only a few
// complete seatings remain. So a perfect solution exists by construction.
import { dayNumber, makeRng, type Rng } from '../core';
import { HOUSE } from './cast';
import { MAX_SEATS, buildScene } from './scenes';
import { SPECIES, TEMPLATES, TRAITS, type Cameo, type Difficulty, type Guest, type Puzzle, type Scene, type Species, type TemplateId, type Trait, type Wish } from './types';
import { occupancy, wishStatus } from './wishes';

// ---------------------------------------------------------------------------------------------
// The plan for a day: which scene, how many guests.

const mod = (n: number, m: number): number => ((n % m) + m) % m;

const blockOrder = (block: number): TemplateId[] => makeRng(`cafe:block:${block}`).shuffle(TEMPLATES);

export const templateFor = (day: string): TemplateId => {
  const n = dayNumber(day) - 1;
  const block = Math.floor(n / 4);
  const order = blockOrder(block);
  const prev = blockOrder(block - 1);
  // Never the same scene two days running across a block boundary.
  if (order[0] === prev[3]) [order[0], order[1]] = [order[1]!, order[0]!];
  if (order[0] === prev[3]) [order[0], order[2]] = [order[2]!, order[0]!];
  return order[mod(n, 4)]!;
};

// Sunday rush down to a quiet Monday. Until 7 Dec 2026 each weekday had a fixed count; from then on
// each day picks its count from a range, so the week still leans easy-to-hard but the exact number
// is a surprise. Days before the switch keep their original puzzles.
const GUESTS_BY_WEEKDAY = [9, 5, 6, 6, 7, 7, 8];
const GUEST_RANGE: [number, number][] = [[8, 9], [5, 6], [5, 8], [5, 8], [5, 8], [5, 8], [7, 9]];
const RANGES_FROM = '2026-12-07';
const DIFFICULTY: Record<number, Difficulty> = { 4: 'easy', 5: 'easy', 6: 'easy', 7: 'medium', 8: 'hard', 9: 'rush' };
/** Most complete seatings a finished puzzle may have. */
const MAX_SOLUTIONS: Record<Difficulty, number> = { easy: 6, medium: 4, hard: 3, rush: 2 };

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Quiet day', medium: 'Busy day', hard: 'Packed house', rush: 'Lunch rush' };

export const planFor = (day: string): { template: TemplateId; guests: number; difficulty: Difficulty } => {
  const weekday = new Date(day + 'T00:00:00Z').getUTCDay();
  const [lo, hi] = GUEST_RANGE[weekday] ?? [6, 7];
  const guests = day < RANGES_FROM ? (GUESTS_BY_WEEKDAY[weekday] ?? 7) : makeRng(`cafe:size:${day}`).int(lo, hi);
  return { template: templateFor(day), guests, difficulty: DIFFICULTY[guests] ?? 'medium' };
};

// ---------------------------------------------------------------------------------------------
// Solver: counts complete seatings where every wish is met.

type Core = { scene: Scene; guests: Guest[] };

const domainOf = (p: Core, g: Guest): number[] =>
  p.scene.seats
    .filter((s) =>
      g.wishes.every((w) => {
        if (w.t === 'tag') return s.tags.includes(w.tag);
        if (w.t === 'notag') return !s.tags.includes(w.tag);
        if (w.t === 'group') return s.group >= 0;
        if (w.t === 'across') return p.scene.opp[s.id]! >= 0;
        if (w.t === 'next' || w.t === 'company' || w.t === 'nextkind') return p.scene.adj[s.id]!.length > 0;
        return true;
      })
    )
    .map((s) => s.id);

/** Returns up to `cap` solutions (each: guest -> seat). Gives up after `nodeCap` steps. */
export const solve = (p: Core, cap: number, nodeCap = 60000): { solutions: number[][]; exhausted: boolean } => {
  const n = p.guests.length;
  const scene = p.scene;
  const domains = p.guests.map((g) => domainOf(p, g));
  // Who names whom in a wish: seat related guests one after another so conflicts show up early.
  const related: number[][] = p.guests.map(() => []);
  for (const g of p.guests)
    for (const w of g.wishes)
      if ('g' in w) {
        related[g.id]!.push(w.g);
        related[w.g]!.push(g.id);
      }
  const order: number[] = [];
  const left = new Set(p.guests.map((g) => g.id));
  while (left.size) {
    let pick = -1;
    let pickKey = Infinity;
    for (const g of left) {
      const links = related[g]!.filter((o) => order.includes(o)).length;
      const key = domains[g]!.length - links * 3 + g * 0.001;
      if (key < pickKey) {
        pickKey = key;
        pick = g;
      }
    }
    order.push(pick);
    left.delete(pick);
  }
  // Seats whose occupants can be upset by someone sitting down at seat s.
  const nearby: number[][] = scene.seats.map((s) => {
    const set = new Set<number>(scene.adj[s.id]);
    if (scene.opp[s.id]! >= 0) set.add(scene.opp[s.id]!);
    if (s.group >= 0) for (const o of scene.seats) if (o.group === s.group && o.id !== s.id) set.add(o.id);
    return [...set];
  });
  const seatOf: number[] = new Array<number>(n).fill(-1);
  const occ: number[] = new Array<number>(scene.seats.length).fill(-1);
  const solutions: number[][] = [];
  let nodes = 0;
  let exhausted = true;
  const fine = (g: number): boolean => {
    for (const w of p.guests[g]!.wishes) if (wishStatus(p, w, g, seatOf, occ) === 'bad') return false;
    return true;
  };
  const consistent = (g: number, s: number, last: boolean): boolean => {
    if (last) {
      for (const o of p.guests) if (!fine(o.id)) return false;
      return true;
    }
    if (!fine(g)) return false;
    for (const o of related[g]!) if (seatOf[o]! >= 0 && !fine(o)) return false;
    for (const t of nearby[s]!) if (occ[t]! >= 0 && !fine(occ[t]!)) return false;
    return true;
  };
  const rec = (k: number): boolean => {
    if (k === n) {
      solutions.push(seatOf.slice());
      return solutions.length >= cap;
    }
    const g = order[k]!;
    for (const s of domains[g]!) {
      if (occ[s]! >= 0) continue;
      if (++nodes > nodeCap) {
        exhausted = false;
        return true;
      }
      seatOf[g] = s;
      occ[s] = g;
      const stop = consistent(g, s, k === n - 1) && rec(k + 1);
      seatOf[g] = -1;
      occ[s] = -1;
      if (stop) return true;
    }
    return false;
  };
  rec(0);
  return { solutions, exhausted: exhausted && solutions.length < cap };
};

export const countSolutions = (p: Core, cap: number): number => solve(p, cap).solutions.length;

// ---------------------------------------------------------------------------------------------
// Wishes that are true in the hidden seating.

type Cand = { w: Wish; weight: number };

const sameWish = (a: Wish, b: Wish): boolean => JSON.stringify(a) === JSON.stringify(b);

const candidates = (p: Core, g: number, seatOf: number[]): Cand[] => {
  const scene = p.scene;
  const occ = occupancy(scene.seats.length, seatOf);
  const seat = scene.seats[seatOf[g]!]!;
  const adj = scene.adj[seat.id]!;
  const out: Cand[] = [];
  const total = scene.seats.length;
  for (const tag of scene.tags) {
    const share = scene.seats.filter((s) => s.tags.includes(tag)).length / total;
    if (seat.tags.includes(tag)) out.push({ w: { t: 'tag', tag }, weight: 0.6 + 3 * (1 - share) });
    else if (share >= 0.15) out.push({ w: { t: 'notag', tag }, weight: 0.5 + 2.2 * share });
  }
  const neighbours = adj.map((a) => occ[a]!).filter((o) => o >= 0);
  for (const o of p.guests) {
    if (o.id === g) continue;
    const os = scene.seats[seatOf[o.id]!]!;
    const isAdj = adj.includes(os.id);
    const sameGroup = seat.group >= 0 && os.group === seat.group;
    const isOpp = scene.opp[seat.id] === os.id;
    if (isAdj) out.push({ w: { t: 'next', g: o.id }, weight: 3 });
    else out.push({ w: { t: 'apart', g: o.id }, weight: sameGroup || isOpp ? 1.1 : adj.length ? 0.3 : 0 });
    if (isOpp) out.push({ w: { t: 'across', g: o.id }, weight: 2.6 });
    if (scene.groupWord) {
      if (sameGroup) out.push({ w: { t: 'group', g: o.id }, weight: isAdj || isOpp ? 0.5 : 2.2 });
      else if (seat.group >= 0 && os.group >= 0) out.push({ w: { t: 'nogroup', g: o.id }, weight: 0.3 });
    }
  }
  if (neighbours.length === 0) out.push({ w: { t: 'alone' }, weight: adj.length ? 2.4 : 1.2 });
  else out.push({ w: { t: 'company' }, weight: 0.7 });
  for (const s of SPECIES) {
    const count = p.guests.filter((o) => o.id !== g && o.species === s).length;
    if (count === 0) continue;
    if (neighbours.some((o) => p.guests[o]!.species === s)) out.push({ w: { t: 'nextkind', s }, weight: count >= 2 ? 1.3 : 0.4 });
    else if (adj.length && count >= 2) out.push({ w: { t: 'apartkind', s }, weight: 1.0 });
  }
  return out.filter((c) => c.weight > 0);
};

const weighted = (rng: Rng, cands: Cand[]): Cand | null => {
  const total = cands.reduce((a, c) => a + c.weight, 0);
  if (total <= 0) return null;
  let r = rng.next() * total;
  for (const c of cands) {
    r -= c.weight;
    if (r <= 0) return c;
  }
  return cands[cands.length - 1] ?? null;
};

/** Second wishes that would just repeat the first are not interesting. */
const redundant = (a: Wish, b: Wish): boolean => {
  if (sameWish(a, b)) return true;
  const target = (w: Wish) => ('g' in w ? w.g : -1);
  if (target(a) >= 0 && target(a) === target(b)) return true;
  const pairs: [string, string][] = [['alone', 'apartkind'], ['alone', 'apart'], ['company', 'next'], ['company', 'nextkind'], ['alone', 'company']];
  return pairs.some(([x, y]) => (a.t === x && b.t === y) || (a.t === y && b.t === x));
};

// ---------------------------------------------------------------------------------------------
// Player-made guests

const traitWish = (scene: Scene, trait: Trait): Wish | null => {
  if (trait === 'prime') return scene.tags.includes(scene.prime) ? { t: 'tag', tag: scene.prime } : null;
  if (trait === 'fuss') return scene.tags.includes(scene.nuisance) ? { t: 'notag', tag: scene.nuisance } : null;
  if (trait === 'alone') return { t: 'alone' };
  if (trait === 'company') return { t: 'company' };
  const [kind, species] = trait.split('-') as [string, Species];
  return kind === 'love' ? { t: 'nextkind', s: species } : { t: 'apartkind', s: species };
};

export const validCameo = (c: Cameo): boolean =>
  !!c &&
  typeof c.name === 'string' &&
  c.name.length >= 2 &&
  c.name.length <= 12 &&
  SPECIES.includes(c.species) &&
  Number.isInteger(c.tint) &&
  c.tint >= 0 &&
  c.tint <= 6 &&
  Number.isInteger(c.acc) &&
  c.acc >= 0 &&
  c.acc <= 7 &&
  TRAITS.includes(c.trait) &&
  typeof c.by === 'string';

// ---------------------------------------------------------------------------------------------

const CAP = 60;

export const generatePuzzle = (day: string, cameosIn: Cameo[] = []): Puzzle => {
  const plan = planFor(day);
  const rng = makeRng(`cafe:${day}`);
  const n = plan.guests;
  const spare = rng.int(1, 2) + (plan.difficulty === 'easy' ? 1 : 0);
  const scene = buildScene(rng, plan.template, Math.min(n + spare, MAX_SEATS[plan.template]));

  // Cast: up to two player-made guests, the rest from the house.
  const cameos: Cameo[] = [];
  for (const c of cameosIn) {
    if (cameos.length >= 2 || !validCameo(c)) continue;
    if (cameos.some((o) => (o.species === c.species && o.tint === c.tint) || o.name.toLowerCase() === c.name.toLowerCase())) continue;
    cameos.push(c);
  }
  const house = rng.shuffle(HOUSE).filter((hg) => !cameos.some((c) => (c.species === hg.species && c.tint === hg.tint) || c.name.toLowerCase() === hg.name.toLowerCase()));
  // A guest who must sit next to (or away from) a species needs that species in the room.
  for (const c of cameos) {
    const m = /^(love|no)-(\w+)$/.exec(c.trait);
    if (!m) continue;
    const need = m[1] === 'love' ? 1 : 2;
    for (let k = 0; k < need; k++) {
      const at = house.findIndex((hg, i) => i >= k && hg.species === m[2]);
      if (at > k) house.unshift(...house.splice(at, 1));
    }
  }
  const picks = house.slice(0, n - cameos.length);
  const mixed = rng.shuffle<{ name: string; species: Species; tint: number; acc: number; bio: string; by?: string; trait?: Trait }>([
    ...cameos.map((c) => ({ name: c.name, species: c.species, tint: c.tint, acc: c.acc, bio: '', by: c.by, trait: c.trait })),
    ...picks,
  ]);

  const makeGuests = (): Guest[] =>
    mixed.map((m, id) => ({ id, name: m.name, species: m.species, tint: m.tint, acc: m.acc, bio: m.bio, ...(m.by ? { by: m.by } : {}), wishes: [] }));
  const fixedWish: (Wish | null)[] = mixed.map((m) => (m.trait ? traitWish(scene, m.trait) : null));

  let best: { guests: Guest[]; solution: number[]; count: number } | null = null;
  const target = MAX_SOLUTIONS[plan.difficulty];

  for (let attempt = 0; attempt < 8; attempt++) {
    const guests = makeGuests();
    const core: Core = { scene, guests };

    // Hidden seating. Re-roll until the player-made guests' own wishes hold in it.
    let solution: number[] = [];
    let honoured = fixedWish.map((w) => w !== null);
    for (let tries = 0; tries < 400; tries++) {
      solution = rng.shuffle(scene.seats.map((s) => s.id)).slice(0, n);
      if (tries === 250) honoured = honoured.map(() => false);
      const occ = occupancy(scene.seats.length, solution);
      const ok = fixedWish.every((w, g) => !w || !honoured[g] || wishStatus(core, w, g, solution, occ) === 'ok');
      if (ok) break;
    }
    guests.forEach((g) => {
      const fw = fixedWish[g.id];
      if (fw && honoured[g.id]) g.wishes.push(fw);
    });

    // First wish for everyone else.
    const taken: Wish[] = [];
    for (const g of rng.shuffle(guests)) {
      if (g.wishes.length) continue;
      const cands = candidates(core, g.id, solution).map((c) => {
        // A mirrored wish ("A next to B" when B already wants A) adds nothing.
        const mirrored = 'g' in c.w && guests[c.w.g]!.wishes.some((o) => o.t === c.w.t && 'g' in o && o.g === g.id);
        const repeats = taken.filter((t) => t.t === c.w.t).length;
        return { w: c.w, weight: c.weight * (mirrored ? 0.15 : 1) / (1 + repeats * 0.8) };
      });
      const pick = weighted(rng, cands);
      if (pick) {
        g.wishes.push(pick.w);
        taken.push(pick.w);
      }
    }

    // Tighten: add second wishes until few enough complete seatings remain.
    let count = countSolutions(core, CAP);
    for (let step = 0; step < n * 2 && count > target; step++) {
      let bestAdd: { g: number; w: Wish; count: number } | null = null;
      const open = rng.shuffle(guests.filter((g) => g.wishes.length < 2 && !(fixedWish[g.id] && honoured[g.id]))).slice(0, 5);
      for (const g of open) {
        const first = g.wishes[0];
        const pool = candidates(core, g.id, solution).filter((c) => !first || !redundant(c.w, first));
        for (let k = 0; k < 3 && pool.length; k++) {
          const pick = weighted(rng, pool);
          if (!pick) break;
          pool.splice(pool.indexOf(pick), 1);
          g.wishes.push(pick.w);
          const c = countSolutions(core, count);
          g.wishes.pop();
          if (c < 1) continue; // the solver ran out of steps: cannot judge this wish
          // Prefer the wish that lands closest to the target without overshooting to a forced puzzle.
          const score = c >= target ? c - target : (target - c) * 0.5;
          const bestScore = bestAdd ? (bestAdd.count >= target ? bestAdd.count - target : (target - bestAdd.count) * 0.5) : Infinity;
          if ((c < count || count >= CAP) && score < bestScore) bestAdd = { g: g.id, w: pick.w, count: c };
        }
      }
      if (!bestAdd) continue;
      guests[bestAdd.g]!.wishes.push(bestAdd.w);
      count = bestAdd.count;
    }
    if (!best || count < best.count) best = { guests, solution, count };
    if (count <= target) break;
  }

  const final = best!;
  return { day, scene, guests: final.guests, solution: final.solution, difficulty: plan.difficulty, solutionCount: final.count };
};
