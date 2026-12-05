// Full Bars: floor-plan generator. Pure and deterministic: the same day always gives the
// same flat on the client and the server.
import { makeRng, type Rng } from '../core';

export type PieceKind = 'big' | 'std' | 'mini';
export type Piece = { kind: PieceKind; power: number };
export type DeviceKind = 'laptop' | 'phone' | 'tv' | 'console' | 'speaker' | 'tablet' | 'camera' | 'fridge';
export type Device = { cell: number; kind: DeviceKind; who: string };
export type Room = { id: number; name: string; cells: number[] };

export type Plan = {
  seed: string;
  name: string;
  w: number;
  h: number;
  /** 1 = floor, 0 = outside the flat. */
  floor: number[];
  /** wallE[i] = wall strength between cell i and the cell to its right (0 none, 1 wall, 2 thick). */
  wallE: number[];
  /** wallS[i] = wall strength between cell i and the cell below it. */
  wallS: number[];
  /** Door edges, for drawing: "e:i" or "s:i". */
  doors: string[];
  roomOf: number[];
  rooms: Room[];
  devices: Device[];
  pieces: Piece[];
  /** Cells where a router may not stand (the landlord says no routers in the loo). */
  blocked: number[];
  /** Short line shown under the title. */
  blurb: string;
};

export const W = 9;
export const H = 11;

export const ADJ = ['Leaky', 'Crooked', 'Cursed', 'Tiny', 'Draughty', 'Suspiciously Cheap', 'Windowless', 'Haunted', 'Overpriced', 'Wonky', 'Humid', 'Echoing', 'Sticky', 'Lopsided', 'Mouldy', 'Sun-Baked', 'Thin-Walled', 'Creaky'];
export const PLACE = ['Loft', 'Basement Flat', 'Bungalow', 'Studio', 'Maisonette', 'Garden Flat', 'Bedsit', 'Duplex', 'House Share', 'Granny Annexe', 'Penthouse', 'Flat 4B', 'Converted Garage', 'Houseboat', 'Cottage', 'Shared House'];
const ROOM_BIG = ['Lounge', 'Kitchen', 'Bedroom', 'Dining Room', 'Studio', 'Den'];
const ROOM_MID = ['Bedroom', 'Kitchen', 'Study', 'Spare Room', 'Hall', 'Nursery', 'Office'];
const ROOM_SMALL = ['Bathroom', 'Closet', 'Pantry', 'Hall', 'Utility', 'Loo', 'Cupboard'];
export const NAMES = ['Dana', 'Sam', 'Priya', 'Leo', 'Mina', 'Otis', 'Juno', 'Ravi', 'Greta', 'Kofi', 'Ines', 'Theo', 'Yuki', 'Bram', 'Noor', 'Gus', 'Lola', 'Emeka', 'Ayla', 'Finn'];
export const DEVICE_KINDS: DeviceKind[] = ['laptop', 'phone', 'tv', 'console', 'speaker', 'tablet', 'camera', 'fridge'];

/** What each device's owner is doing, for flavour on the board. */
/** What each owner says once the wifi goes live, by bars (0..3). */
export const DEVICE_REACTION: Record<DeviceKind, [string, string, string, string]> = {
  laptop: ['"You are breaking up. Hello?"', 'Frozen mid-sentence, mouth open.', 'Camera off, just in case.', 'Crisp. Even the bad lighting.'],
  phone: ['Has to look at the wall now.', 'One video an hour.', 'Scrolling, with pauses.', 'Infinite scroll achieved.'],
  tv: ['The finale is a spinning circle.', 'Watching in 144p.', 'A little blurry in the dark scenes.', 'Glorious. Do not disturb.'],
  console: ['Kicked from the match.', 'Ping: 900. Teammates furious.', 'Playable, with excuses.', 'No lag. No excuses either.'],
  speaker: ['Silence. Awkward silence.', 'One. Word. At. A. Time.', 'Skips on the good bit.', 'The neighbours can hear it.'],
  tablet: ['The cartoon stopped. Screaming begins.', 'Buffering wheel is the new show.', 'Mostly watchable.', 'Blessed quiet for 22 minutes.'],
  camera: ['The door is unwatched.', 'A photo every few minutes.', 'A slideshow of the hallway.', 'Sees every parcel thief.'],
  fridge: ['Cannot report the milk situation.', 'Update: 1% complete.', 'Update will finish by spring.', 'Updated. It is still a fridge.'],
};

export const DEVICE_VERB: Record<DeviceKind, string> = {
  laptop: 'is on a video call',
  phone: 'is doomscrolling',
  tv: 'is mid-finale',
  console: 'is in a ranked match',
  speaker: 'is blasting a playlist',
  tablet: 'is watching cartoons',
  camera: 'watches the door',
  fridge: 'wants a firmware update',
};

export const PIECE_SETS: Piece[][] = [
  [{ kind: 'std', power: 5 }, { kind: 'std', power: 5 }, { kind: 'mini', power: 3 }],
  [{ kind: 'big', power: 6 }, { kind: 'mini', power: 3 }, { kind: 'mini', power: 3 }],
  [{ kind: 'std', power: 5 }, { kind: 'std', power: 5 }, { kind: 'std', power: 5 }],
  [{ kind: 'big', power: 6 }, { kind: 'std', power: 5 }, { kind: 'mini', power: 3 }],
  [{ kind: 'big', power: 6 }, { kind: 'big', power: 6 }],
  [{ kind: 'std', power: 5 }, { kind: 'mini', power: 3 }, { kind: 'mini', power: 3 }, { kind: 'mini', power: 3 }],
];

type Rect = { x: number; y: number; w: number; h: number };

const splitRooms = (rng: Rng, r: Rect, out: Rect[], depth: number): void => {
  const area = r.w * r.h;
  const canV = r.w >= 4; // vertical cut -> two rooms side by side, each at least 2 wide
  const canH = r.h >= 4;
  const stop = area <= 9 || (!canV && !canH) || (depth >= 2 && area <= 24 && rng.chance(0.5)) || depth >= 4;
  if (stop) {
    out.push(r);
    return;
  }
  const vertical = canV && canH ? (r.w > r.h ? rng.chance(0.75) : rng.chance(0.25)) : canV;
  if (vertical) {
    const cut = rng.int(2, r.w - 2);
    splitRooms(rng, { x: r.x, y: r.y, w: cut, h: r.h }, out, depth + 1);
    splitRooms(rng, { x: r.x + cut, y: r.y, w: r.w - cut, h: r.h }, out, depth + 1);
  } else {
    const cut = rng.int(2, r.h - 2);
    splitRooms(rng, { x: r.x, y: r.y, w: r.w, h: cut }, out, depth + 1);
    splitRooms(rng, { x: r.x, y: r.y + cut, w: r.w, h: r.h - cut }, out, depth + 1);
  }
};

export const generatePlan = (seed: string): Plan => {
  const rng = makeRng('signal:' + seed);
  const w = W;
  const h = H;
  const n = w * h;
  const floor = new Array<number>(n).fill(1);

  // Carve one or two corner notches so the outline is not always a rectangle.
  const notches = rng.chance(0.75) ? (rng.chance(0.35) ? 2 : 1) : 0;
  const corners = rng.shuffle([0, 1, 2, 3]);
  for (let k = 0; k < notches; k++) {
    const nw = rng.int(2, 4);
    const nh = rng.int(2, 4);
    const c = corners[k]!;
    const x0 = c % 2 === 0 ? 0 : w - nw;
    const y0 = c < 2 ? 0 : h - nh;
    for (let y = y0; y < y0 + nh; y++) for (let x = x0; x < x0 + nw; x++) floor[y * w + x] = 0;
  }

  // Rooms by recursive splitting.
  const rects: Rect[] = [];
  splitRooms(rng, { x: 0, y: 0, w, h }, rects, 0);
  const roomOf = new Array<number>(n).fill(-1);
  let rooms: Room[] = [];
  for (const r of rects) {
    const cells: number[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (floor[y * w + x]) cells.push(y * w + x);
    if (cells.length === 0) continue;
    const id = rooms.length;
    cells.forEach((c) => (roomOf[c] = id));
    rooms.push({ id, name: '', cells });
  }

  // Walls wherever two different rooms touch.
  const wallE = new Array<number>(n).fill(0);
  const wallS = new Array<number>(n).fill(0);
  type Edge = { key: string; a: number; b: number };
  const shared = new Map<string, Edge[]>();
  for (let i = 0; i < n; i++) {
    if (!floor[i]) continue;
    const x = i % w;
    if (x < w - 1 && floor[i + 1] && roomOf[i] !== roomOf[i + 1]) {
      wallE[i] = 1;
      const k = [roomOf[i], roomOf[i + 1]].sort((p, q) => p! - q!).join('-');
      (shared.get(k) ?? shared.set(k, []).get(k)!).push({ key: 'e:' + i, a: roomOf[i]!, b: roomOf[i + 1]! });
    }
    if (i + w < n && floor[i + w] && roomOf[i] !== roomOf[i + w]) {
      wallS[i] = 1;
      const k = [roomOf[i], roomOf[i + w]].sort((p, q) => p! - q!).join('-');
      (shared.get(k) ?? shared.set(k, []).get(k)!).push({ key: 's:' + i, a: roomOf[i]!, b: roomOf[i + w]! });
    }
  }

  // Doors: a random spanning tree over touching rooms, plus the odd extra door.
  const parent = rooms.map((_, i) => i);
  const find = (a: number): number => (parent[a] === a ? a : (parent[a] = find(parent[a]!)));
  const doors: string[] = [];
  const openDoor = (edges: Edge[]) => {
    const e = rng.pick(edges);
    const i = Number(e.key.slice(2));
    if (e.key[0] === 'e') wallE[i] = 0;
    else wallS[i] = 0;
    doors.push(e.key);
  };
  for (const [, edges] of rng.shuffle([...shared.entries()])) {
    const a = find(edges[0]!.a);
    const b = find(edges[0]!.b);
    if (a !== b) {
      parent[a] = b;
      openDoor(edges);
    } else if (rng.chance(0.18)) {
      openDoor(edges);
    }
  }

  // Some days have a thick (brick) wall or two: much harder for signal to cross.
  if (rng.chance(0.55)) {
    const keys = rng.shuffle([...shared.keys()]).slice(0, rng.int(1, 2));
    for (const k of keys)
      for (const e of shared.get(k)!) {
        const i = Number(e.key.slice(2));
        if (e.key[0] === 'e' && wallE[i]) wallE[i] = 2;
        if (e.key[0] === 's' && wallS[i]) wallS[i] = 2;
      }
  }

  // Name rooms by size.
  const bySize = rooms.slice().sort((a, b) => b.cells.length - a.cells.length);
  const used = new Set<string>();
  const nameFrom = (pool: string[]) => {
    const free = pool.filter((p) => !used.has(p));
    const name = rng.pick(free.length ? free : pool);
    used.add(name);
    return name;
  };
  bySize.forEach((r, idx) => {
    r.name = r.cells.length >= 12 || idx === 0 ? nameFrom(ROOM_BIG) : r.cells.length >= 6 ? nameFrom(ROOM_MID) : nameFrom(ROOM_SMALL);
  });

  // Devices: spread across rooms, one per room first.
  const deviceCount = Math.min(rng.int(5, 7), rooms.length + 2);
  const who = rng.shuffle(NAMES);
  const kinds = rng.shuffle(DEVICE_KINDS);
  const roomOrder = rng.shuffle(rooms);
  const taken = new Set<number>();
  const devices: Device[] = [];
  for (let d = 0; d < deviceCount; d++) {
    const room = roomOrder[d % roomOrder.length]!;
    const free = room.cells.filter((c) => !taken.has(c));
    if (!free.length) continue;
    const cell = rng.pick(free);
    taken.add(cell);
    devices.push({ cell, kind: kinds[d % kinds.length]!, who: who[d % who.length]! });
  }

  const pieces = rng.pick(PIECE_SETS).map((p) => ({ ...p }));

  // Some days one or two small rooms are off limits for routers.
  const blocked: number[] = [];
  if (rng.chance(0.45)) {
    const small = rng.shuffle(rooms.filter((r) => r.cells.length <= 6)).slice(0, rng.int(1, 2));
    for (const r of small) blocked.push(...r.cells);
  }
  const name = `The ${rng.pick(ADJ)} ${rng.pick(PLACE)}`;
  const star = rng.pick(devices);
  const blurb = `${star.who} ${DEVICE_VERB[star.kind]} in the ${rooms[roomOf[star.cell]!]!.name.toLowerCase()}.`;

  return { seed, name, w, h, floor, wallE, wallS, doors, roomOf, rooms, devices, pieces, blocked, blurb };
};
