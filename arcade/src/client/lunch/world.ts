// Lunch Bunch scenery: turns the day's Scene (cafe, tram, picnic or cinema) into calm, simple
// furniture drawn in ink on paper. Colour only where it helps: the view outside, plants, the pond,
// picnic blankets, and a few small treats. Everything is built from primitives, so nothing loads.
import {
  BoxGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Mood, Prop, Scene, SeatKind } from '../../shared/cafe/types';

/** Warm sketch pens. */
export const PEN = {
  honey: '#f4c65a',
  sage: '#9db86a',
  rose: '#ef9a9a',
  terracotta: '#e8674f',
  apricot: '#f3a35f',
  mauve: '#c48fae',
  cocoa: '#b88660',
  pond: '#9cbfcc',
  rain: '#6f93b5',
  shade: '#ddd3c0',
  dark: '#3d2b22',
  grey: '#b3a497',
};

/** What you see through the windows, by time of day; rain greys it over. */
export const SKY: Record<Mood | 'rain', string> = {
  morning: '#f8d8bd',
  noon: '#f6d89c',
  dusk: '#f0ab86',
  night: '#5d6290',
  rain: '#bcc4c4',
};

/** Paper colour by time of day: a touch dimmer for dusk and night. */
export const PAPER: Record<Mood, string> = { morning: '#fef6e8', noon: '#fef6e8', dusk: '#fcefe0', night: '#f2e6d6' };

/** Height of a seat's top above its base, per kind (matches the puzzle's seat heights). */
export const SEAT_TOP: Record<SeatKind, number> = { chair: 0.29, stool: 0.29, bench: 0.29, cushion: 0.12, tram: 0.29, cinema: 0.29, log: 0.27 };

const MAT = new MeshBasicMaterial();
const cache = new Map<string, BufferGeometry>();
const geo = (key: string, make: () => BufferGeometry): BufferGeometry => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const box = (w: number, h: number, d: number, r = 0) =>
  r > 0 ? geo(`rb${r3(w)},${r3(h)},${r3(d)},${r3(r)}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2))) : geo(`b${r3(w)},${r3(h)},${r3(d)}`, () => new BoxGeometry(w, h, d));
export const cyl = (rt: number, rb: number, h: number, seg = 18) => geo(`c${r3(rt)},${r3(rb)},${r3(h)},${seg}`, () => new CylinderGeometry(rt, rb, h, seg));
const sph = (r: number, seg = 14) => geo(`s${r3(r)},${seg}`, () => new SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))));
const cone = (r: number, h: number, seg = 10) => geo(`k${r3(r)},${r3(h)},${seg}`, () => new ConeGeometry(r, h, seg));
const disc = (r: number, seg = 32) => geo(`d${r3(r)},${seg}`, () => new CircleGeometry(r, seg));
const plane = (w: number, h: number) => geo(`p${r3(w)},${r3(h)}`, () => new PlaneGeometry(w, h));
const ring = (R: number, r: number) => geo(`t${r3(R)},${r3(r)}`, () => new TorusGeometry(R, r, 6, 20, Math.PI));

type Opt = { pen?: string | null; lines?: boolean; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number };
export const put = (parent: Object3D, g: BufferGeometry, x: number, y: number, z: number, o: Opt = {}): Mesh => {
  const m = new Mesh(g, MAT);
  m.position.set(x, y, z);
  m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  m.scale.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
  m.userData.pen = o.pen ?? null;
  m.userData.lines = o.lines ?? true;
  parent.add(m);
  return m;
};
const at = (x: number, z: number, ry = 0): Group => {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  return g;
};

// ---------------------------------------------------------------------------------------------
// Seats. face: quarter turns, 0 = the sitter looks towards the player (+z).

export const buildSeat = (kind: SeatKind, face: number, y = 0): Group => {
  const g = new Group();
  g.rotation.y = (face * Math.PI) / 2;
  g.position.y = y;
  if (kind === 'chair') {
    put(g, box(0.36, 0.035, 0.34, 0.012), 0, 0.27, 0);
    for (const [x, z] of [[-0.15, -0.14], [0.15, -0.14], [-0.15, 0.14], [0.15, 0.14]] as const) put(g, cyl(0.012, 0.012, 0.27, 6), x, 0.135, z);
    for (const x of [-0.15, 0.15]) put(g, cyl(0.012, 0.012, 0.24, 6), x, 0.4, -0.155);
    put(g, box(0.36, 0.11, 0.03, 0.012), 0, 0.5, -0.16);
  } else if (kind === 'stool') {
    put(g, cyl(0.15, 0.15, 0.04, 20), 0, 0.27, 0);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.4;
      put(g, cyl(0.012, 0.012, 0.27, 6), Math.cos(a) * 0.1, 0.135, Math.sin(a) * 0.1);
    }
  } else if (kind === 'tram') {
    put(g, box(0.5, 0.06, 0.4, 0.02), 0, 0.26, 0.02);
    put(g, box(0.5, 0.24, 0.05, 0.02), 0, 0.42, -0.18);
    put(g, box(0.44, 0.24, 0.3), 0, 0.12, 0.02);
  } else if (kind === 'cinema') {
    put(g, box(0.44, 0.06, 0.38, 0.02), 0, 0.26, 0.02);
    put(g, box(0.44, 0.36, 0.06, 0.02), 0, 0.46, -0.17);
    for (const x of [-0.24, 0.24]) put(g, box(0.04, 0.3, 0.38, 0.01), x, 0.18, 0.0);
  } else if (kind === 'log') {
    put(g, cyl(0.13, 0.13, 0.5, 14), 0, 0.13, 0, { rz: Math.PI / 2, pen: PEN.cocoa });
  } else if (kind === 'cushion') {
    put(g, cyl(0.17, 0.17, 0.06, 18), 0, 0.06, 0);
  }
  // bench: the long bench prop draws it.
  return g;
};

// ---------------------------------------------------------------------------------------------
// Windows with the view outside, and rain falling past them.

export type Weather = { rain: boolean; sky: string };
type Win = { x0: number; x1: number; y0: number; y1: number; z: number };

const windowOnBackWall = (parent: Object3D, x: number, z: number, w: number, h: number, y: number, sky: string, wins: Win[]): void => {
  const g = new Group();
  g.position.set(x, 0, z);
  parent.add(g);
  // One clean frame around the view, and a thin sill. No cross bars: they hid the weather.
  put(g, plane(w, h), 0, y, 0.005, { pen: sky, lines: false });
  const f = 0.022;
  put(g, box(w + f, f, 0.02), 0, y + h / 2, 0.012);
  put(g, box(w + f, f, 0.02), 0, y - h / 2, 0.012);
  put(g, box(f, h, 0.02), -w / 2, y, 0.012);
  put(g, box(f, h, 0.02), w / 2, y, 0.012);
  put(g, box(w + 0.1, 0.025, 0.08), 0, y - h / 2 - 0.02, 0.04);
  wins.push({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, z: z + 0.012 });
};

/** Thin blue pen strokes falling across each window. */
export class Rain {
  mesh: InstancedMesh;
  private drops: { w: number; x: number; y: number; v: number }[] = [];
  private m4 = new Matrix4();
  constructor(private wins: Win[]) {
    const per = 9;
    this.mesh = new InstancedMesh(box(0.014, 0.12, 0.004), MAT, Math.max(1, wins.length * per));
    this.mesh.userData.pen = PEN.rain;
    this.mesh.userData.lines = false;
    wins.forEach((_, w) => {
      for (let i = 0; i < per; i++) this.drops.push({ w, x: ((i * 0.618 + w * 0.3) % 1), y: (i * 0.37) % 1, v: 0.9 + ((i * 0.53) % 1) * 0.5 });
    });
    this.mesh.count = this.drops.length;
    this.step(0);
  }
  step(dt: number): void {
    this.drops.forEach((d, i) => {
      const win = this.wins[d.w]!;
      d.y -= d.v * dt;
      if (d.y < 0) {
        d.y += 1;
        d.x = (d.x + 0.37) % 1;
      }
      const x = win.x0 + 0.04 + d.x * (win.x1 - win.x0 - 0.08) + (1 - d.y) * 0.04;
      const y = win.y0 + 0.07 + d.y * (win.y1 - win.y0 - 0.14);
      this.m4.makeRotationZ(-0.18).setPosition(x, y, win.z);
      this.mesh.setMatrixAt(i, this.m4);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------------------------------------
// Props

const plant = (p: Object3D, x: number, z: number, s = 1): void => {
  const g = at(x, z);
  p.add(g);
  put(g, cyl(0.12 * s, 0.09 * s, 0.22 * s, 14), 0, 0.11 * s, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    put(g, sph(0.05 * s, 8), Math.cos(a) * 0.07 * s, (0.3 + (i % 3) * 0.07) * s, Math.sin(a) * 0.07 * s, { pen: PEN.sage, sx: 0.8, sy: 2.0, sz: 0.5, rz: Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 });
  }
};

const tableTop = (p: Object3D, x: number, z: number, w: number, d: number, h = 0.45, round = false): void => {
  const g = at(x, z);
  p.add(g);
  if (round) {
    put(g, cyl(w / 2, w / 2, 0.03, 28), 0, h, 0);
    put(g, cyl(0.025, 0.025, h, 8), 0, h / 2, 0);
    put(g, cyl(0.16, 0.16, 0.02, 20), 0, 0.01, 0);
  } else {
    put(g, box(w, 0.03, d, 0.01), 0, h, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) put(g, cyl(0.014, 0.014, h, 6), sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05));
  }
};

const cup = (p: Object3D, x: number, y: number, z: number, colour: string | null = null): void => {
  put(p, cyl(0.035, 0.03, 0.06, 12), x, y + 0.03, z, { pen: colour });
};

const blockedMark = (p: Object3D, pr: Prop): void => {
  const kind = pr.k.slice(8);
  const g = at(pr.x, pr.z, ((pr.r ?? 0) * Math.PI) / 2);
  g.position.y = pr.y ?? 0;
  p.add(g);
  const top = 0.3;
  if (kind === 'reserved') {
    put(g, box(0.2, 0.12, 0.02, 0.008), 0, top + 0.06, 0, { rx: -0.35 });
    put(g, box(0.16, 0.025, 0.005), 0, top + 0.08, 0.012, { rx: -0.35, pen: PEN.terracotta, lines: false });
  } else if (kind === 'luggage') {
    put(g, box(0.3, 0.24, 0.14, 0.03), 0, top + 0.12, 0, { pen: PEN.cocoa });
    put(g, ring(0.05, 0.008), 0, top + 0.25, 0, { pen: PEN.dark });
  } else if (kind === 'hamper') {
    put(g, box(0.28, 0.18, 0.2, 0.03), 0, 0.2, 0, { pen: PEN.honey });
    put(g, ring(0.1, 0.01), 0, 0.29, 0);
  } else if (kind === 'broken') {
    put(g, box(0.36, 0.03, 0.006), 0, top + 0.2, -0.13, { pen: PEN.terracotta, lines: false, rz: 0.6 });
    put(g, box(0.36, 0.03, 0.006), 0, top + 0.2, -0.13, { pen: PEN.terracotta, lines: false, rz: -0.6 });
  }
};

// ---------------------------------------------------------------------------------------------

export type Built = { root: Group; rain: Rain | null; ground: number };

export const buildWorld = (scene: Scene, weather: Weather): Built => {
  const root = new Group();
  const wins: Win[] = [];
  const { w, d, template } = scene;
  const sky = weather.sky;

  // Ground
  if (template === 'picnic') {
    put(root, cyl(1, 1, 0.06, 48), 0, -0.03, 0, { sx: w / 2 + 0.2, sz: d / 2 + 0.2 });
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996;
      const r = 1.1 + ((i * 0.37) % 1) * 1.4;
      const x = Math.cos(a) * r * 1.05;
      const z = Math.sin(a) * r * 0.95;
      for (const k of [-1, 1]) put(root, cone(0.012, 0.09, 4), x + k * 0.02, 0.04, z, { pen: PEN.sage, lines: false, rz: k * 0.35 });
    }
  } else {
    put(root, box(w, 0.06, d), 0, -0.03, 0);
  }

  // Walls
  if (template === 'cafe') {
    put(root, box(w, 1.35, 0.08), 0, 0.675, -d / 2 - 0.04);
    const door = scene.props.find((p) => p.k === 'door');
    const dz = door?.z ?? 0.85;
    const lx = -w / 2 - 0.04;
    const a0 = -d / 2;
    const a1 = dz - 0.42;
    const b0 = dz + 0.42;
    const b1 = d / 2;
    if (a1 > a0) put(root, box(0.08, 0.45, a1 - a0), lx, 0.225, (a0 + a1) / 2);
    if (b1 > b0) put(root, box(0.08, 0.45, b1 - b0), lx, 0.225, (b0 + b1) / 2);
    for (const z of [dz - 0.42, dz + 0.42]) put(root, box(0.08, 1.05, 0.06), lx, 0.525, z);
    put(root, box(0.08, 0.06, 0.9), lx, 1.06, dz);
    put(root, box(0.03, 0.98, 0.7, 0.01), lx + 0.12, 0.5, dz - 0.12, { pen: PEN.apricot, ry: -0.9 });
    put(root, box(0.5, 0.008, 0.7, 0.01), lx + 0.35, 0.005, dz, { pen: PEN.rose });
  } else if (template === 'tram') {
    put(root, box(w, 1.3, 0.08), 0, 0.65, -d / 2 - 0.04);
    put(root, box(w, 0.3, 0.06), 0, 0.15, d / 2 + 0.03);
    put(root, box(0.08, 1.3, d), -w / 2 - 0.04, 0.65, 0);
    put(root, box(0.08, 1.3, d), w / 2 + 0.04, 0.65, 0);
    put(root, plane(d * 0.55, 0.5), w / 2, 0.9, 0, { pen: sky, lines: false, ry: -Math.PI / 2 });
    put(root, box(0.02, 0.56, d * 0.6), w / 2 - 0.005, 0.9, 0);
  } else if (template === 'cinema') {
    put(root, box(w, 1.7, 0.08), 0, 0.85, -d / 2 - 0.04);
    put(root, box(0.08, 0.5, d), -w / 2 - 0.04, 0.25, 0);
    // A "now showing" marquee with little bulbs, so it reads as a cinema at a glance.
    const m = at(-0.6, -d / 2 + 0.01);
    root.add(m);
    put(m, box(1.7, 0.42, 0.05, 0.02), 0, 1.42, 0, { pen: PEN.rose });
    put(m, box(1.4, 0.2, 0.02, 0.01), 0, 1.42, 0.03, { pen: '#fff3d6' });
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      put(m, sph(0.028, 8), -0.82 + t * 1.64, 1.62, 0.04, { pen: PEN.honey, lines: false });
      put(m, sph(0.028, 8), -0.82 + t * 1.64, 1.22, 0.04, { pen: PEN.honey, lines: false });
    }
  }

  for (const pr of scene.props) {
    const k = pr.k;
    if (k.startsWith('blocked:')) {
      blockedMark(root, pr);
      continue;
    }
    if (k.startsWith('seat:')) {
      const s = buildSeat(k.slice(5) as SeatKind, pr.r ?? 0, pr.y ?? 0);
      s.position.x = pr.x;
      s.position.z = pr.z;
      root.add(s);
      continue;
    }
    switch (k) {
      case 'window':
        windowOnBackWall(root, pr.x, -d / 2, 0.74, 0.66, 0.84, sky, wins);
        break;
      case 'tramwindow':
        windowOnBackWall(root, pr.x, -d / 2, 0.74, 0.56, 0.84, sky, wins);
        break;
      case 'tramdoor': {
        const g = at(pr.x, -d / 2 + 0.01);
        root.add(g);
        put(g, box(0.78, 1.15, 0.03), 0, 0.575, 0, { pen: PEN.honey });
        put(g, box(0.01, 1.1, 0.04), 0, 0.575, 0.01);
        for (const x of [-0.2, 0.2]) put(g, plane(0.24, 0.36), x, 0.82, 0.03, { pen: sky, lines: false });
        break;
      }
      case 'benchbase': {
        const len = pr.w ?? 2;
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, box(len, 0.06, 0.42, 0.02), 0, 0.25, 0.05);
        put(g, box(len, 0.22, 0.36), 0, 0.11, 0.05);
        put(g, box(len, 0.3, 0.06, 0.02), 0, 0.44, -0.2);
        break;
      }
      case 'lowtable':
        tableTop(root, pr.x, pr.z, pr.w ?? 1.5, 0.42, 0.33);
        break;
      case 'counter': {
        const len = pr.w ?? 2;
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, box(len, 0.58, 0.42), 0, 0.29, 0);
        put(g, box(len + 0.06, 0.04, 0.5, 0.01), 0, 0.6, 0);
        put(g, cyl(0.1, 0.1, 0.03, 18), -len / 2 + 0.3, 0.635, 0);
        put(g, cyl(0.07, 0.07, 0.09, 18), -len / 2 + 0.3, 0.69, 0, { pen: PEN.rose });
        cup(g, len / 2 - 0.35, 0.62, 0.05, PEN.honey);
        cup(g, len / 2 - 0.5, 0.62, -0.06);
        break;
      }
      case 'table2':
        tableTop(root, pr.x, pr.z, 0.62, 0.62, 0.45, true);
        cup(root, pr.x + 0.12, 0.47, pr.z - 0.05);
        break;
      case 'table4':
        tableTop(root, pr.x, pr.z, 1.0, 0.66);
        cup(root, pr.x - 0.25, 0.465, pr.z + 0.05);
        put(root, cyl(0.1, 0.08, 0.02, 16), pr.x + 0.2, 0.475, pr.z, {});
        break;
      case 'tramtable':
        tableTop(root, pr.x, pr.z, 0.4, 0.34, 0.42);
        break;
      case 'basket': {
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, box(0.42, 0.2, 0.3, 0.04), 0, 0.1, 0, { pen: PEN.honey });
        put(g, ring(0.15, 0.014), 0, 0.2, 0, { pen: PEN.cocoa });
        break;
      }
      case 'pole':
        put(root, cyl(0.02, 0.02, 1.3, 8), pr.x, 0.65, pr.z);
        break;
      case 'cab': {
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, box(0.5, 0.55, 0.7, 0.03), 0, 0.275, 0, { pen: PEN.honey });
        put(g, cyl(0.12, 0.12, 0.03, 16), -0.05, 0.62, 0, { rz: 0.5 });
        break;
      }
      case 'blanket': {
        const colours = [PEN.rose, PEN.honey, PEN.sage, PEN.apricot];
        put(root, box(pr.w ?? 2, 0.012, pr.d ?? 1.3, 0.004), pr.x, 0.008, pr.z, { pen: colours[(pr.c ?? 0) % 4]! });
        break;
      }
      case 'parkbench': {
        const len = pr.w ?? 2;
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, box(len, 0.05, 0.4, 0.015), 0, 0.27, 0.05);
        put(g, box(len, 0.16, 0.04, 0.015), 0, 0.46, -0.16);
        for (const x of [-len / 2 + 0.1, len / 2 - 0.1]) {
          put(g, box(0.05, 0.27, 0.36), x, 0.135, 0.05);
        }
        break;
      }
      case 'pond': {
        put(root, cyl(1, 1, 0.02, 36), pr.x, 0.012, pr.z, { pen: PEN.pond, sx: (pr.w ?? 2) / 2, sz: (pr.d ?? 1.2) / 2 });
        // a duck, because ponds have ducks
        const g = at(pr.x + 0.25, pr.z - 0.05, 0.6);
        root.add(g);
        put(g, sph(0.07, 10), 0, 0.06, 0, { pen: PEN.honey, sx: 1.3, sz: 0.9 });
        put(g, sph(0.045, 10), 0.07, 0.13, 0, { pen: PEN.honey });
        put(g, cone(0.02, 0.05, 6), 0.12, 0.13, 0, { pen: PEN.apricot, rz: -Math.PI / 2 });
        break;
      }
      case 'tree': {
        const r = Math.sqrt(pr.w ?? 4);
        put(root, disc(r * 0.72), pr.x, 0.006, pr.z, { pen: PEN.shade, lines: false, rx: -Math.PI / 2, sy: 0.9 });
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, cyl(0.07, 0.09, 1.2, 10), 0, 0.6, 0, { pen: PEN.cocoa });
        put(g, sph(0.42, 16), 0, 1.35, 0, { pen: PEN.sage });
        put(g, sph(0.3, 14), 0.3, 1.2, 0.1, { pen: PEN.sage });
        put(g, sph(0.3, 14), -0.28, 1.22, -0.05, { pen: PEN.sage });
        break;
      }
      case 'radio': {
        const g = at(pr.x, pr.z, 0.3);
        root.add(g);
        put(g, box(0.3, 0.18, 0.12, 0.03), 0, 0.09, 0, { pen: PEN.terracotta });
        put(g, cyl(0.045, 0.045, 0.02, 14), -0.07, 0.1, 0.065, { rx: Math.PI / 2 });
        put(g, cyl(0.006, 0.006, 0.22, 5), 0.1, 0.27, 0, { rz: -0.3 });
        break;
      }
      case 'riser':
        put(root, box(pr.w ?? 5.6, pr.y ?? 0.4, pr.d ?? 1.2), pr.x, (pr.y ?? 0.4) / 2, pr.z);
        break;
      case 'aisle': {
        for (let i = 0; i < 6; i++) put(root, sph(0.025, 8), pr.x, 0.03 + (i < 2 ? 0.8 : i < 4 ? 0.4 : 0), -1.95 + i * 0.6, { pen: PEN.honey, lines: false });
        break;
      }
      case 'projector': {
        const g = at(pr.x, -d / 2);
        root.add(g);
        put(g, plane(0.36, 0.26), 0, 1.35, 0.005, { pen: PEN.honey, lines: false });
        put(g, box(0.4, 0.3, 0.04), 0, 1.35, 0.01);
        put(g, plane(0.3, 0.22), 0, 1.35, 0.035, { pen: PEN.honey, lines: false });
        break;
      }
      case 'popcorn': {
        const g = at(pr.x, pr.z);
        root.add(g);
        put(g, cyl(0.14, 0.1, 0.3, 16), 0, 0.15, 0, { pen: PEN.terracotta });
        for (let i = 0; i < 7; i++) put(g, sph(0.05, 8), Math.cos(i * 0.9) * 0.08, 0.32 + (i % 2) * 0.04, Math.sin(i * 0.9) * 0.08);
        break;
      }
      case 'exit': {
        const g = at(-w / 2 - 0.04, pr.z);
        root.add(g);
        for (const z of [-0.35, 0.35]) put(g, box(0.08, 1.0, 0.06), 0, 0.5, z);
        put(g, box(0.08, 0.06, 0.76), 0, 1.0, 0);
        put(g, box(0.05, 0.12, 0.34, 0.02), 0.05, 1.13, 0, { pen: PEN.sage });
        break;
      }
      case 'plant':
        plant(root, pr.x, pr.z, 1.1);
        break;
      case 'flowers':
        for (let i = 0; i < 5; i++) put(root, sph(0.035, 8), pr.x + Math.cos(i * 1.3) * 0.12, 0.05, pr.z + Math.sin(i * 1.3) * 0.1, { pen: i % 2 ? PEN.rose : PEN.honey });
        break;
      case 'bush':
        put(root, sph(0.22, 12), pr.x, 0.14, pr.z, { pen: PEN.sage, sy: 0.7 });
        break;
      default:
        // rug, scroll, poster, lantern, cat, rock, door (drawn with the wall): left out to keep it calm.
        break;
    }
  }

  for (const s of scene.seats) {
    const seat = buildSeat(s.kind, s.face, s.y);
    seat.position.x = s.x;
    seat.position.z = s.z;
    root.add(seat);
  }

  let rain: Rain | null = null;
  if (weather.rain && wins.length) {
    rain = new Rain(wins);
    root.add(rain.mesh);
  }
  return { root, rain, ground: 0 };
};
