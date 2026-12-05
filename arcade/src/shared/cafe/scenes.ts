// Scene assembly. Each template builds a small diorama out of furniture modules chosen from the
// day's seed: which modules, where the door / tree / pond / aisle goes, which seats are by a window,
// and which seats are blocked today. Only plain arithmetic is used, so client and server agree.
import type { Rng } from '../core';
import type { Mood, Prop, Scene, Seat, SeatKind, Tag, TemplateId } from './types';

type Draft = {
  seats: Seat[];
  adj: [number, number][];
  opp: [number, number][];
  props: Prop[];
  groups: number;
  /** Things decor must not overlap: x, z, radius. */
  solid: [number, number, number][];
};

const draft = (): Draft => ({ seats: [], adj: [], opp: [], props: [], groups: 0, solid: [] });

const seat = (b: Draft, x: number, z: number, face: number, kind: SeatKind, tags: Tag[] = [], group = -1, y = 0): number => {
  const id = b.seats.length;
  b.seats.push({ id, x, y, z, face, kind, group, tags: tags.slice() });
  b.solid.push([x, z, 0.45]);
  return id;
};
const chain = (b: Draft, ids: number[]): void => {
  for (let i = 1; i < ids.length; i++) b.adj.push([ids[i - 1]!, ids[i]!]);
};
const prop = (b: Draft, k: string, x: number, z: number, more: Partial<Prop> = {}, solidR = 0): void => {
  b.props.push({ k, x, z, ...more });
  if (solidR > 0) b.solid.push([x, z, solidR]);
};
const dist2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
const tagNearest = (b: Draft, x: number, z: number, tag: Tag, count: number, maxD2: number): void => {
  const order = b.seats.map((s) => ({ s, d: dist2(s.x, s.z, x, z) })).sort((p, q) => p.d - q.d || p.s.id - q.s.id);
  order.slice(0, count).forEach((o, i) => {
    if (i === 0 || o.d <= maxD2) o.s.tags.push(tag);
  });
};
/** Sprinkle decor on free spots. */
const decorate = (b: Draft, rng: Rng, spots: [number, number][], kinds: string[], p: number): void => {
  for (const [x, z] of spots) {
    const k = rng.pick(kinds);
    const roll = rng.next();
    if (roll > p) continue;
    if (b.solid.some(([sx, sz, r]) => dist2(x, z, sx, sz) < (r + 0.45) * (r + 0.45))) continue;
    prop(b, k, x, z, { v: Math.floor(roll * 1000) % 4 }, 0.4);
  }
};

// ---------------------------------------------------------------------------------------------
// Cafe: timber room, shoji windows along the back wall, door on the left wall.

const cafeBench = (b: Draft, xs: number[], windowed: boolean[]): void => {
  const g = b.groups++;
  const ids = xs.map((x, i) => seat(b, x, -1.9, 0, 'bench', windowed[i] ? ['window'] : [], g));
  chain(b, ids);
  const mid = (xs[0]! + xs[xs.length - 1]!) / 2;
  const w = xs[xs.length - 1]! - xs[0]! + 0.92;
  prop(b, 'benchbase', mid, -1.98, { w });
  prop(b, 'lowtable', mid, -1.12, { w: w - 0.25 }, 0.3);
  xs.forEach((x, i) => prop(b, windowed[i] ? 'window' : 'scroll', x, -2.5, { v: i }));
};
const cafeBar = (b: Draft, xs: number[]): void => {
  const ids = xs.map((x) => seat(b, x, -1.42, 2, 'stool', ['bar']));
  chain(b, ids);
  const mid = (xs[0]! + xs[xs.length - 1]!) / 2;
  prop(b, 'counter', mid, -2.1, { w: xs[xs.length - 1]! - xs[0]! + 1.0 });
};
const table2 = (b: Draft, cx: number, cz: number): void => {
  const g = b.groups++;
  const l = seat(b, cx - 0.92, cz, 1, 'chair', [], g);
  const r = seat(b, cx + 0.92, cz, 3, 'chair', [], g);
  b.opp.push([l, r]);
  prop(b, 'table2', cx, cz, {}, 0.5);
};
const table4 = (b: Draft, cx: number, cz: number, farKind: SeatKind = 'chair', nearKind: SeatKind = 'stool', tableProp = 'table4', dz = 0.92): void => {
  const g = b.groups++;
  const fl = seat(b, cx - 0.46, cz - dz, 0, farKind, [], g);
  const fr = seat(b, cx + 0.46, cz - dz, 0, farKind, [], g);
  const nl = seat(b, cx - 0.46, cz + dz, 2, nearKind, [], g);
  const nr = seat(b, cx + 0.46, cz + dz, 2, nearKind, [], g);
  b.adj.push([fl, fr], [nl, nr]);
  b.opp.push([fl, nl], [fr, nr]);
  prop(b, tableProp, cx, cz, {}, 0.55);
};

const CAFE_BACK: Record<string, number> = { A: 4, B: 5, C: 5, D: 5 };
const CAFE_FRONT: Record<string, number> = { F1: 4, F2: 6, F3: 6, F4: 4 };

const buildCafe = (rng: Rng, want: number): { b: Draft; variant: string; w: number; d: number } => {
  const b = draft();
  const combos: [string, string][] = [];
  for (const bk of Object.keys(CAFE_BACK)) for (const fr of Object.keys(CAFE_FRONT)) if (CAFE_BACK[bk]! + CAFE_FRONT[fr]! >= want && CAFE_BACK[bk]! + CAFE_FRONT[fr]! <= want + 3) combos.push([bk, fr]);
  const [back, front] = combos.length ? rng.pick(combos) : (['B', 'F2'] as [string, string]);
  if (back === 'A') {
    const len = rng.int(2, 3);
    const start = rng.int(0, 4 - len);
    cafeBench(b, [-1.38, -0.46, 0.46, 1.38], [0, 1, 2, 3].map((i) => i >= start && i < start + len));
  } else if (back === 'B') {
    cafeBench(b, [-2.0, -1.08], [true, true]);
    cafeBar(b, [0.3, 1.22, 2.14]);
  } else if (back === 'C') {
    cafeBar(b, [-2.0, -1.08]);
    const skip = rng.int(0, 2);
    cafeBench(b, [0.3, 1.22, 2.14], [0, 1, 2].map((i) => i !== skip));
  } else {
    const skip = rng.int(0, 3);
    cafeBench(b, [-2.0, -1.08, -0.16], [0, 1, 2].map((i) => i !== skip));
    cafeBar(b, [1.22, 2.14]);
  }
  if (front === 'F1') {
    table2(b, -1.4, 0.35);
    table2(b, 1.4, 1.25);
  } else if (front === 'F2') {
    table4(b, -1.2, 0.85);
    table2(b, 1.5, 0.85);
  } else if (front === 'F3') {
    table2(b, -1.5, 0.85);
    table4(b, 1.2, 0.85);
  } else {
    table4(b, 0, 0.85);
  }
  const doorZ = rng.pick([-0.5, 0.85, 1.8]);
  prop(b, 'door', -2.8, doorZ);
  b.solid.push([-2.5, doorZ, 0.5]);
  tagNearest(b, -2.8, doorZ, 'door', 2, 1.75 * 1.75);
  prop(b, 'rug', front === 'F4' ? 0 : -0.1, 0.85, { w: front === 'F4' ? 3.0 : 4.6, d: 2.6, v: rng.int(0, 2) });
  decorate(b, rng, [[2.35, 2.1], [-2.3, 2.1], [2.4, -0.4], [0.05, 2.1], [-2.35, -0.9], [0, -0.1]], ['plant', 'plant', 'lantern', 'cat'], 0.6);
  return { b, variant: back + front, w: 5.6, d: 5.0 };
};

// ---------------------------------------------------------------------------------------------
// Tram: bench along the far windows, mixed seats along the near side, driver's cab at the right.

const TRAM_NEAR: Record<string, number> = { N1: 4, N2: 4, N3: 4, N4: 4, N5: 5 };

const buildTram = (rng: Rng, want: number): { b: Draft; variant: string; w: number; d: number } => {
  const b = draft();
  const slots = [-2.86, -1.98, -1.1, -0.22, 0.66, 1.54];
  const nearKeys = Object.keys(TRAM_NEAR).filter((k) => 5 + TRAM_NEAR[k]! >= want);
  const near = rng.pick(nearKeys.length ? nearKeys : ['N5']);
  const doorSlot = rng.int(1, 4);
  const farIds: number[] = [];
  const windowOrder = rng.shuffle([0, 1, 2, 3, 4]);
  let run: number[] = [];
  let n = 0;
  slots.forEach((x, i) => {
    if (i === doorSlot) {
      prop(b, 'tramdoor', x, -1.6);
      chain(b, run);
      run = [];
      return;
    }
    const windowed = windowOrder.indexOf(n) < 3;
    n++;
    const tags: Tag[] = windowed ? ['window'] : [];
    if (i === doorSlot - 1 || i === doorSlot + 1) tags.push('door');
    const id = seat(b, x, -1.02, 0, 'tram', tags);
    prop(b, windowed ? 'tramwindow' : 'poster', x, -1.6, { v: i });
    farIds.push(id);
    run.push(id);
  });
  chain(b, run);
  const single = (x: number): number => seat(b, x, 1.0, 1, 'tram');
  const facing = (x1: number, x2: number): void => {
    const l = seat(b, x1, 1.0, 1, 'tram');
    const r = seat(b, x2, 1.0, 3, 'tram');
    b.opp.push([l, r]);
    prop(b, 'tramtable', (x1 + x2) / 2, 1.0, {}, 0.3);
  };
  if (near === 'N1') {
    single(-2.5);
    single(-1.4);
    facing(0.2, 1.6);
  } else if (near === 'N2') {
    facing(-2.5, -1.1);
    single(0.3);
    single(1.5);
  } else if (near === 'N3') {
    single(-2.5);
    single(-1.35);
    single(0.3);
    single(1.5);
  } else if (near === 'N4') {
    facing(-2.5, -1.1);
    facing(0.2, 1.6);
  } else {
    [-2.6, -1.55, -0.5, 0.55, 1.6].forEach(single);
  }
  for (const s of b.seats) {
    if (s.x >= 1.3) s.tags.push('front');
    if (s.x <= -2.3) s.tags.push('back');
  }
  prop(b, 'cab', 2.78, 0);
  prop(b, 'pole', slots[doorSlot]! + 0.05, -0.15);
  if (near !== 'N5') prop(b, 'pole', -0.45, 1.25);
  return { b, variant: `${near}d${doorSlot}`, w: 6.6, d: 3.2 };
};

// ---------------------------------------------------------------------------------------------
// Picnic: blankets on a lawn, one shady tree, a pond with log seats, somebody's radio.

const blanketRow = (b: Draft, xs: number[], z: number, c: number): number[] => {
  const g = b.groups++;
  const ids = xs.map((x) => seat(b, x, z, 0, 'cushion', [], g));
  chain(b, ids);
  prop(b, 'blanket', (xs[0]! + xs[xs.length - 1]!) / 2, z + 0.12, { w: xs[xs.length - 1]! - xs[0]! + 1.15, d: 1.35, c });
  return ids;
};
const parkBench = (b: Draft, xs: number[], z: number): void => {
  const ids = xs.map((x) => seat(b, x, z, 0, 'bench'));
  chain(b, ids);
  prop(b, 'parkbench', (xs[0]! + xs[xs.length - 1]!) / 2, z - 0.08, { w: xs[xs.length - 1]! - xs[0]! + 0.92 });
};
const logSeat = (b: Draft, x: number, z: number): number => seat(b, x, z, 0, 'log', ['pond']);
const shadeTree = (b: Draft, x: number, z: number, r2: number): void => {
  prop(b, 'tree', x, z, { w: r2 }, 0.35);
  for (const s of b.seats) if (dist2(s.x, s.z, x, z) <= r2) s.tags.push('shade');
};

const PICNIC_CAP: Record<string, number> = { P1: 12, P2: 12, P3: 10 };

const buildPicnic = (rng: Rng, want: number): { b: Draft; variant: string; w: number; d: number } => {
  const b = draft();
  const keys = Object.keys(PICNIC_CAP).filter((k) => PICNIC_CAP[k]! >= want);
  const v = rng.pick(keys.length ? keys : ['P1']);
  const c0 = rng.int(0, 3);
  if (v === 'P1') {
    parkBench(b, [0.35, 1.25, 2.15], -1.85);
    blanketRow(b, [-2.3, -1.4, -0.5], -0.75, c0);
    table4(b, 1.35, 0.8, 'cushion', 'cushion', 'basket', 0.75);
    prop(b, 'blanket', 1.35, 0.8, { w: 2.1, d: 2.5, c: c0 + 1 });
    prop(b, 'pond', -1.75, 1.8, { w: 1.9, d: 1.3 }, 0.9);
    logSeat(b, -0.55, 1.6);
    logSeat(b, -1.75, 0.6);
    shadeTree(b, -1.95, -1.75, 2.25);
    prop(b, 'radio', 0.2, -0.55, {}, 0.3);
    tagNearest(b, 0.2, -0.55, 'radio', 2, 1.3 * 1.3);
  } else if (v === 'P2') {
    parkBench(b, [-2.2, -1.3, -0.4], -1.85);
    table4(b, 1.3, -1.0, 'cushion', 'cushion', 'basket', 0.75);
    prop(b, 'blanket', 1.3, -1.0, { w: 2.1, d: 2.5, c: c0 + 1 });
    blanketRow(b, [-2.2, -1.3, -0.4], 1.45, c0);
    prop(b, 'pond', 1.75, 1.85, { w: 1.9, d: 1.2 }, 0.9);
    logSeat(b, 1.75, 0.7);
    logSeat(b, 0.5, 1.65);
    shadeTree(b, 2.3, -2.1, 2.45);
    prop(b, 'radio', -1.3, -0.2, {}, 0.3);
    tagNearest(b, -1.3, -0.2, 'radio', 2, 1.7 * 1.7);
  } else {
    blanketRow(b, [-0.92, 0, 0.92], -1.1, c0);
    blanketRow(b, [-2.3, -1.38], 0.15, c0 + 1);
    blanketRow(b, [1.38, 2.3], 0.15, c0 + 2);
    prop(b, 'pond', 0, 1.95, { w: 2.2, d: 1.1 }, 1.0);
    logSeat(b, -1.5, 1.75);
    logSeat(b, 1.5, 1.75);
    logSeat(b, 0, 0.75);
    shadeTree(b, 0.25, -2.1, rng.chance(0.5) ? 1.9 : 2.75);
    prop(b, 'radio', 0.85, 0.3, {}, 0.3);
    tagNearest(b, 0.85, 0.3, 'radio', 2, 1.1 * 1.1);
  }
  decorate(b, rng, [[2.4, 2.1], [-2.4, 2.1], [2.4, -0.5], [-2.45, -2.1], [0, 0], [-0.3, 2.2], [2.45, 1.0], [-2.45, 1.1]], ['flowers', 'flowers', 'rock', 'duck', 'bush'], 0.75);
  return { b, variant: v, w: 5.6, d: 5.0 };
};

// ---------------------------------------------------------------------------------------------
// Cinema: three stepped rows facing the player (you are the screen).

const CINEMA_CAP: Record<string, number> = { C1: 13, C2: 11, C3: 11 };

const buildCinema = (rng: Rng, want: number): { b: Draft; variant: string; w: number; d: number } => {
  const b = draft();
  const keys = Object.keys(CINEMA_CAP).filter((k) => CINEMA_CAP[k]! >= want && CINEMA_CAP[k]! <= want + 4);
  const v = rng.pick(keys.length ? keys : ['C1']);
  const rowsZ = [-1.5, -0.35, 0.8];
  const rowsY = [0.8, 0.4, 0];
  const row = (r: number, blocks: number[][], aisleX: number[]): void => {
    const g = b.groups++;
    for (const xs of blocks) {
      const ids = xs.map((x) => {
        const tags: Tag[] = r === 0 ? ['back'] : r === 2 ? ['front'] : [];
        if (aisleX.some((a) => Math.abs(a - x) < 0.01)) tags.push('aisle');
        return seat(b, x, rowsZ[r]!, 0, 'cinema', tags, g, rowsY[r]!);
      });
      chain(b, ids);
    }
  };
  let aisle = 0;
  if (v === 'C1') {
    row(0, [[-1.8, -0.9, 0, 0.9, 1.8]], []);
    row(1, [[-1.9, -1.0], [1.0, 1.9]], [-1.0, 1.0]);
    row(2, [[-1.9, -1.0], [1.0, 1.9]], [-1.0, 1.0]);
    aisle = 0;
  } else if (v === 'C2') {
    row(0, [[-0.9, 0, 0.9, 1.8]], [-0.9]);
    row(1, [[-0.9, 0, 0.9, 1.8]], [-0.9]);
    row(2, [[-0.9, 0, 0.9]], [-0.9]);
    aisle = -1.95;
  } else {
    row(0, [[-1.8, -0.9, 0, 0.9]], [0.9]);
    row(1, [[-1.8, -0.9, 0, 0.9]], [0.9]);
    row(2, [[-0.9, 0, 0.9]], [0.9]);
    aisle = 1.95;
  }
  prop(b, 'riser', 0, rowsZ[0]! - 0.1, { y: rowsY[0]!, w: 5.6, d: 1.35 });
  prop(b, 'riser', 0, rowsZ[1]! + 0.02, { y: rowsY[1]!, w: 5.6, d: 1.2 });
  prop(b, 'aisle', aisle, 0.1, { v: v === 'C1' ? 1 : 0 });
  prop(b, 'projector', v === 'C3' ? -2.0 : 2.0, -2.3);
  prop(b, 'popcorn', v === 'C2' ? -2.2 : 2.25, 1.75, { v: rng.int(0, 3) }, 0.4);
  prop(b, 'exit', v === 'C2' ? -2.8 : -2.8, v === 'C1' ? 1.2 : 0.4);
  return { b, variant: v, w: 5.6, d: 4.8 };
};

// ---------------------------------------------------------------------------------------------

const TITLES: Record<TemplateId, Partial<Record<Mood, string[]>>> = {
  cafe: {
    morning: ['Morning Rush Cafe', 'First Pot of the Day'],
    noon: ['Lunch Hour Cafe', 'The Corner Cafe'],
    dusk: ['Golden Hour Cafe', 'After-Work Cafe'],
    night: ['Late-Night Cafe', 'Last Orders Cafe'],
  },
  tram: { morning: ['The 8:15 Tram', 'The School-Run Tram'], dusk: ['The Sunset Tram', 'The 6:40 Home'], night: ['The Last Tram Home', 'The Night Tram'] },
  picnic: { morning: ['Dewy Morning Picnic', 'Breakfast in the Park'], noon: ['High Noon Picnic', 'Pond-side Picnic'], dusk: ['Golden Hour Picnic', 'Sunset on the Lawn'] },
  cinema: { night: ['Midnight Matinee', 'Double Feature', 'Opening Night', 'Monster Movie Night'] },
};

const META: Record<TemplateId, { groupWord: string; prime: Tag; nuisance: Tag; blocked: string }> = {
  cafe: { groupWord: 'table', prime: 'window', nuisance: 'door', blocked: 'reserved' },
  tram: { groupWord: '', prime: 'window', nuisance: 'door', blocked: 'luggage' },
  picnic: { groupWord: 'blanket', prime: 'shade', nuisance: 'radio', blocked: 'hamper' },
  cinema: { groupWord: 'row', prime: 'back', nuisance: 'front', blocked: 'broken' },
};

/** Largest seat count each template can produce. */
export const MAX_SEATS: Record<TemplateId, number> = { cafe: 11, tram: 10, picnic: 12, cinema: 13 };

export const buildScene = (rng: Rng, template: TemplateId, wantSeats: number): Scene => {
  const want = Math.min(wantSeats, MAX_SEATS[template]);
  const built = template === 'cafe' ? buildCafe(rng, want) : template === 'tram' ? buildTram(rng, want) : template === 'picnic' ? buildPicnic(rng, want) : buildCinema(rng, want);
  const { b } = built;
  const meta = META[template];

  // Block seats until the scene has exactly the wanted number. Never remove the last seat of a tag.
  const removed = new Set<number>();
  let guard = 0;
  while (b.seats.length - removed.size > want && guard++ < 200) {
    const s = b.seats[rng.int(0, b.seats.length - 1)]!;
    if (removed.has(s.id)) continue;
    const lastOfTag = s.tags.some((t) => b.seats.filter((o) => !removed.has(o.id) && o.tags.includes(t)).length <= 1);
    if (lastOfTag && guard < 150) continue;
    removed.add(s.id);
    b.props.push({ k: 'blocked:' + meta.blocked, x: s.x, z: s.z, y: s.y, r: s.face, v: s.id % 3 });
    // The blocked seat itself still stands there, so keep drawing its furniture.
    b.props.push({ k: 'seat:' + s.kind, x: s.x, z: s.z, y: s.y, r: s.face });
  }
  const remap = new Map<number, number>();
  const seats: Seat[] = [];
  for (const s of b.seats) {
    if (removed.has(s.id)) continue;
    remap.set(s.id, seats.length);
    seats.push({ ...s, id: seats.length });
  }
  const adj: number[][] = seats.map(() => []);
  for (const [p, q] of b.adj) {
    const a = remap.get(p);
    const c = remap.get(q);
    if (a === undefined || c === undefined) continue;
    adj[a]!.push(c);
    adj[c]!.push(a);
  }
  const opp: number[] = seats.map(() => -1);
  for (const [p, q] of b.opp) {
    const a = remap.get(p);
    const c = remap.get(q);
    if (a === undefined || c === undefined) continue;
    opp[a] = c;
    opp[c] = a;
  }
  // A group with a single seat left is not a group any more.
  const groupSize = new Map<number, number>();
  for (const s of seats) if (s.group >= 0) groupSize.set(s.group, (groupSize.get(s.group) ?? 0) + 1);
  for (const s of seats) if (s.group >= 0 && (groupSize.get(s.group) ?? 0) < 2) s.group = -1;

  const tags: Tag[] = [];
  for (const s of seats) for (const t of s.tags) if (!tags.includes(t)) tags.push(t);

  const moods = Object.keys(TITLES[template]) as Mood[];
  const mood = rng.pick(moods);
  const title = rng.pick(TITLES[template][mood] ?? ['Cafe Chaos']);
  const hasGroups = seats.some((s) => s.group >= 0);
  return {
    template,
    variant: built.variant,
    title,
    w: built.w,
    d: built.d,
    seats,
    adj,
    opp,
    props: b.props,
    tags,
    groupWord: hasGroups ? meta.groupWord : '',
    mood,
    accent: rng.int(0, 4),
    prime: meta.prime,
    nuisance: meta.nuisance,
  };
};
