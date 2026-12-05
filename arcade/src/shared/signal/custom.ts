// Player-made flats travel as a short string in the post's data (well under 2 KB).
//   v1|name|author|pieceSet|floor(0/1 per cell)|wallE(0-2 per cell)|wallS(0-2 per cell)|cell.kind,cell.kind,...
import { makeRng } from '../core';
import { DEVICE_KINDS, DEVICE_VERB, H, NAMES, PIECE_SETS, W, generatePlan, type Device, type Plan, type Room } from './plan';

export const MIN_FLOOR = 36;
export const MIN_DEVICES = 3;
export const MAX_DEVICES = 8;

export const cleanName = (s: string): string =>
  s
    .replace(/[^A-Za-z0-9 '!?&-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);

/** A small blocklist so flat names stay friendly. Checked with letters only, so spacing tricks do not help. */
const BLOCKED = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'whore', 'slut', 'dick', 'cock', 'pussy', 'penis', 'vagina', 'retard', 'kys'];
export const isFriendlyName = (s: string): boolean => {
  const flat = s.toLowerCase().replace(/[^a-z]/g, '');
  return !BLOCKED.some((b) => flat.includes(b));
};

export type Draft = { name: string; pieceSet: number; floor: number[]; wallE: number[]; wallS: number[]; devices: { cell: number; kind: number }[] };

export const draftFromPlan = (plan: Plan): Draft => ({
  name: plan.name,
  pieceSet: Math.max(0, PIECE_SETS.findIndex((s) => s.map((p) => p.power).join() === plan.pieces.map((p) => p.power).join())),
  floor: plan.floor.slice(),
  wallE: plan.wallE.slice(),
  wallS: plan.wallS.slice(),
  devices: plan.devices.map((d) => ({ cell: d.cell, kind: DEVICE_KINDS.indexOf(d.kind) })),
});

/** Why a draft cannot be published yet, or null if it is fine. */
export const draftProblem = (d: Draft): string | null => {
  const n = W * H;
  const floorCount = d.floor.reduce((a, b) => a + (b ? 1 : 0), 0);
  if (floorCount < MIN_FLOOR) return `Needs at least ${MIN_FLOOR} floor squares (has ${floorCount}).`;
  // The floor must be one connected shape (walls do not matter for this).
  const start = d.floor.findIndex((f) => f);
  const seen = new Uint8Array(n);
  const stack = [start];
  seen[start] = 1;
  let reached = 0;
  while (stack.length) {
    const c = stack.pop()!;
    reached++;
    const x = c % W;
    const nb = [x < W - 1 ? c + 1 : -1, x > 0 ? c - 1 : -1, c + W < n ? c + W : -1, c - W >= 0 ? c - W : -1];
    for (const t of nb) if (t >= 0 && d.floor[t] && !seen[t]) (seen[t] = 1), stack.push(t);
  }
  if (reached !== floorCount) return 'The floor must be one connected flat.';
  if (d.devices.length < MIN_DEVICES) return `Add at least ${MIN_DEVICES} gadgets.`;
  if (d.devices.length > MAX_DEVICES) return `At most ${MAX_DEVICES} gadgets.`;
  if (!cleanName(d.name)) return 'Give your flat a name.';
  if (!isFriendlyName(d.name)) return 'Pick a friendlier name.';
  return null;
};

export const encodeCustom = (d: Draft, author: string): string => {
  const devs = d.devices.map((x) => `${x.cell}.${x.kind}`).join(',');
  return ['v1', cleanName(d.name), author.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24), d.pieceSet, d.floor.map((f) => (f ? 1 : 0)).join(''), d.wallE.join(''), d.wallS.join(''), devs].join('|');
};

export const decodeCustom = (s: string | null | undefined): { plan: Plan; author: string; draft: Draft } | null => {
  if (!s || s.length > 1500) return null;
  const parts = s.split('|');
  if (parts.length !== 8 || parts[0] !== 'v1') return null;
  const n = W * H;
  const [, rawName, author, ps, f, we, ws, dv] = parts as [string, string, string, string, string, string, string, string];
  if (f.length !== n || we.length !== n || ws.length !== n) return null;
  if (!/^[01]+$/.test(f) || !/^[0-2]+$/.test(we) || !/^[0-2]+$/.test(ws)) return null;
  const pieceSet = Number(ps);
  if (!Number.isInteger(pieceSet) || pieceSet < 0 || pieceSet >= PIECE_SETS.length) return null;
  const floor = [...f].map(Number);
  const wallE = [...we].map(Number);
  const wallS = [...ws].map(Number);
  const seenCells = new Set<number>();
  const devices: { cell: number; kind: number }[] = [];
  for (const tok of dv.split(',').filter(Boolean)) {
    const [c, k] = tok.split('.').map(Number);
    if (!Number.isInteger(c) || !Number.isInteger(k) || c! < 0 || c! >= n || k! < 0 || k! >= DEVICE_KINDS.length) return null;
    if (!floor[c!] || seenCells.has(c!)) return null;
    seenCells.add(c!);
    devices.push({ cell: c!, kind: k! });
  }
  const draft: Draft = { name: cleanName(rawName), pieceSet, floor, wallE, wallS, devices };
  if (draftProblem(draft)) return null;
  return { plan: planFromDraft(draft, s), author, draft };
};

/** Builds a playable flat from a draft (no validation: the editor previews unfinished drafts too). */
export const planFromDraft = (draft: Draft, seed = 'draft'): Plan => {
  const n = W * H;
  const floor = draft.floor.map((f) => (f ? 1 : 0));
  const wallE = draft.wallE.slice();
  const wallS = draft.wallS.slice();
  // Walls only count between two floor cells.
  for (let i = 0; i < n; i++) {
    const x = i % W;
    if (!(floor[i] && x < W - 1 && floor[i + 1])) wallE[i] = 0;
    if (!(floor[i] && i + W < n && floor[i + W])) wallS[i] = 0;
  }
  // Rooms = areas enclosed by walls (an open doorway joins two areas into one room).
  const roomOf = new Array<number>(n).fill(-1);
  const rooms: Room[] = [];
  for (let i = 0; i < n; i++) {
    if (!floor[i] || roomOf[i] !== -1) continue;
    const id = rooms.length;
    const cells: number[] = [];
    const stack = [i];
    roomOf[i] = id;
    while (stack.length) {
      const c = stack.pop()!;
      cells.push(c);
      const x = c % W;
      const tryGo = (t: number, wall: number) => {
        if (t >= 0 && t < n && floor[t] && !wall && roomOf[t] === -1) (roomOf[t] = id), stack.push(t);
      };
      if (x < W - 1) tryGo(c + 1, wallE[c]!);
      if (x > 0) tryGo(c - 1, wallE[c - 1]!);
      tryGo(c + W, wallS[c]!);
      if (c - W >= 0) tryGo(c - W, wallS[c - W]!);
    }
    rooms.push({ id, name: '', cells });
  }
  const rng = makeRng('custom:' + seed);
  const who = rng.shuffle(NAMES);
  const devs: Device[] = draft.devices.filter((d) => floor[d.cell]).map((d, i) => ({ cell: d.cell, kind: DEVICE_KINDS[d.kind]!, who: who[i % who.length]! }));
  const star = devs[0];
  return {
    seed: 'custom',
    name: cleanName(draft.name) || 'Unnamed Flat',
    w: W,
    h: H,
    floor,
    wallE,
    wallS,
    doors: [],
    roomOf,
    rooms,
    devices: devs,
    pieces: PIECE_SETS[draft.pieceSet % PIECE_SETS.length]!.map((p) => ({ ...p })),
    blocked: [],
    blurb: star ? `${star.who} ${DEVICE_VERB[star.kind]}.` : '',
  };
};

/** The flat for a post: the day's generated flat, or the player-made one it carries. */
export const planFor = (day: string, custom: string | null | undefined): Plan => decodeCustom(custom)?.plan ?? generatePlan(day);
