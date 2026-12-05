// Paint Line: the rules. Pure and deterministic, shared by client, server, generator and solver.
//
// The picture is an N x N grid of colour indexes (0 = bare paper, never painted).
// A cart has a colour and a number of shots. A sent cart rides once around the frame,
// clockwise, starting at the bottom-left corner. At each of the 4N stops it looks straight
// into the picture; if the first unpainted cell it sees is its colour, it paints it.
// A cart that ends its lap with shots left parks in the bay and can be sent again.
// A lane cart that needs to park when the bay is full jams the line (undo to recover).

export const N = 12;
export const CELLS = N * N;
export const STOPS = 4 * N;
export const BAY_BASE = 100; // move = lane index, or BAY_BASE + bay slot

const CHARS = '0123456789abcde';
export const MAX_COLOR = CHARS.length - 1;

export const decodeCells = (s: string): number[] | null => {
  if (typeof s !== 'string' || s.length !== CELLS) return null;
  const out: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    const v = CHARS.indexOf(s[i] ?? '?');
    if (v < 0) return null;
    out.push(v);
  }
  return out;
};

export const encodeCells = (cells: readonly number[]): string => cells.map((c) => CHARS[c] ?? '0').join('');

/** LINES[stop] = the 12 cell indexes that stop looks along, nearest first. */
export const LINES: readonly (readonly number[])[] = Array.from({ length: STOPS }, (_, p) => {
  const side = Math.floor(p / N);
  const i = p % N;
  const out: number[] = [];
  for (let d = 0; d < N; d++) {
    let x = 0;
    let y = 0;
    if (side === 0) {
      y = N - 1 - i; // up the left edge, looking right
      x = d;
    } else if (side === 1) {
      x = i; // along the top, looking down
      y = d;
    } else if (side === 2) {
      y = i; // down the right edge, looking left
      x = N - 1 - d;
    } else {
      x = N - 1 - i; // back along the bottom, looking up
      y = N - 1 - d;
    }
    out.push(y * N + x);
  }
  return out;
});

export type Cart = { id: number; color: number; shots: number };
export type Level = {
  lanes: Cart[][];
  bay: number; // bay slots
  par: number; // fewest sends we know solves it
  diff: number; // 1 easy, 2 medium, 3 hard
};
export type Hit = { stop: number; cell: number };

export type Sim = {
  painted: Uint8Array; // 1 = painted or bare paper
  heads: number[]; // next cart index per lane
  bay: (Cart | null)[];
  sends: number;
  left: number; // cells still to paint
  jammed: boolean;
};

/** One lap. Mutates `painted`. Returns shots left over. */
export const runLap = (
  target: ArrayLike<number>,
  painted: Uint8Array,
  color: number,
  shots: number,
  hits?: Hit[]
): number => {
  let left = shots;
  for (let p = 0; p < STOPS && left > 0; p++) {
    const line = LINES[p]!;
    for (let d = 0; d < N; d++) {
      const c = line[d]!;
      if (painted[c]) continue;
      if (target[c] === color) {
        painted[c] = 1;
        left--;
        if (hits) hits.push({ stop: p, cell: c });
      }
      break;
    }
  }
  return left;
};

/** The cell each stop currently sees (or -1). Used for hints and for drawing sight lines. */
export const frontier = (painted: Uint8Array): number[] => {
  const out: number[] = [];
  for (let p = 0; p < STOPS; p++) {
    const line = LINES[p]!;
    let seen = -1;
    for (let d = 0; d < N; d++) {
      const c = line[d]!;
      if (!painted[c]) {
        seen = c;
        break;
      }
    }
    out.push(seen);
  }
  return out;
};

export const initSim = (target: ArrayLike<number>, level: Level): Sim => {
  const painted = new Uint8Array(CELLS);
  let left = 0;
  for (let i = 0; i < CELLS; i++) {
    if (target[i] === 0) painted[i] = 1;
    else left++;
  }
  return {
    painted,
    heads: level.lanes.map(() => 0),
    bay: Array.from({ length: level.bay }, () => null),
    sends: 0,
    left,
    jammed: false,
  };
};

export type MoveResult = {
  ok: boolean; // false = illegal move (nothing happened)
  sim: Sim;
  cart: Cart | null; // the cart as it was when sent
  fromBay: boolean;
  hits: Hit[];
  leftover: number;
  slot: number; // bay slot it parked in, or -1
  jam: boolean;
  win: boolean;
};

const fail = (sim: Sim): MoveResult => ({
  ok: false,
  sim,
  cart: null,
  fromBay: false,
  hits: [],
  leftover: 0,
  slot: -1,
  jam: false,
  win: false,
});

/** Applies one move and returns the new state (the old one is left untouched, for undo). */
export const applyMove = (target: ArrayLike<number>, level: Level, sim: Sim, move: number): MoveResult => {
  if (sim.jammed || sim.left === 0 || !Number.isInteger(move)) return fail(sim);
  const fromBay = move >= BAY_BASE;
  let cart: Cart | null = null;
  if (fromBay) cart = sim.bay[move - BAY_BASE] ?? null;
  else if (move >= 0 && move < level.lanes.length) cart = level.lanes[move]![sim.heads[move]!] ?? null;
  if (!cart) return fail(sim);

  const painted = sim.painted.slice();
  const hits: Hit[] = [];
  const leftover = runLap(target, painted, cart.color, cart.shots, hits);
  const heads = sim.heads.slice();
  const bay = sim.bay.slice();
  let slot = -1;
  let jam = false;
  if (fromBay) {
    slot = move - BAY_BASE;
    bay[slot] = leftover > 0 ? { ...cart, shots: leftover } : null;
    if (leftover === 0) slot = -1;
  } else {
    heads[move] = heads[move]! + 1;
    if (leftover > 0) {
      slot = bay.indexOf(null);
      if (slot < 0) jam = true;
      else bay[slot] = { ...cart, shots: leftover };
    }
  }
  const left = sim.left - hits.length;
  const next: Sim = { painted, heads, bay, sends: sim.sends + 1, left, jammed: jam };
  return { ok: true, sim: next, cart, fromBay, hits, leftover, slot, jam, win: left === 0 };
};

export type Replay = { valid: boolean; win: boolean; sends: number };

/** Replays a whole move list from the start. The server trusts only this. */
export const replay = (target: ArrayLike<number>, level: Level, moves: readonly number[]): Replay => {
  let sim = initSim(target, level);
  for (const m of moves) {
    const r = applyMove(target, level, sim, m);
    if (!r.ok || r.jam) return { valid: false, win: false, sends: sim.sends };
    sim = r.sim;
  }
  return { valid: true, win: sim.left === 0, sends: sim.sends };
};

export const cartCount = (level: Level): number => level.lanes.reduce((n, l) => n + l.length, 0);

/** 3 stars = matched (or beat) the best known line; 2 = within three sends; 1 = finished. */
export const starsFor = (sends: number, par: number): number => (sends <= par ? 3 : sends <= par + 3 ? 2 : 1);
