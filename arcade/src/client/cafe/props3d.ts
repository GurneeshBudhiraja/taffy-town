// Chunky toy furniture and scenery, built from primitives so every scene loads instantly and
// shares one hand-made look. Each factory draws around its own origin; the stage places it.
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Mood, Prop, Scene, SeatKind, TemplateId } from '../../shared/cafe/types';

// ---------------------------------------------------------------------------------------------
// Palette

export const ACCENTS: [string, string][] = [
  ['#4f63a8', '#f4a9bb'],
  ['#d8623a', '#f2cc72'],
  ['#4f9a72', '#f7e2ae'],
  ['#e2a322', '#7fbccc'],
  ['#b6506d', '#f6c8a2'],
];

export type Pal = { a: string; b: string; wood: string; woodDark: string; woodLight: string };

export const paletteFor = (scene: Scene): Pal => {
  const [a, b] = ACCENTS[scene.accent % ACCENTS.length]!;
  return { a, b, wood: '#b9804f', woodDark: '#7c4f33', woodLight: '#e2b780' };
};

export const MOODS: Record<Mood, { bg: [string, string]; sun: string; sunI: number; sky: string; ground: string; hemiI: number; dark: boolean; lamp: number }> = {
  morning: { bg: ['#fff1de', '#f7cdb9'], sun: '#fff1df', sunI: 2.3, sky: '#fff6ea', ground: '#d9bfa6', hemiI: 1.75, dark: false, lamp: 0 },
  noon: { bg: ['#fff7dc', '#f4dfa6'], sun: '#ffffff', sunI: 2.6, sky: '#fffbee', ground: '#d6c7a2', hemiI: 1.8, dark: false, lamp: 0 },
  dusk: { bg: ['#ffd9b0', '#ec9f8b'], sun: '#ffc48f', sunI: 2.4, sky: '#ffe3cc', ground: '#c99a86', hemiI: 1.55, dark: false, lamp: 0.6 },
  night: { bg: ['#34325f', '#1b1a3a'], sun: '#aebcff', sunI: 1.25, sky: '#c9ccff', ground: '#57527c', hemiI: 1.25, dark: true, lamp: 1.6 },
};

/** Height of the seat top for each kind of seat (the guest's hips sit here). */
export const SEAT_TOP: Record<SeatKind, number> = { chair: 0.29, stool: 0.29, bench: 0.29, cushion: 0.13, tram: 0.29, cinema: 0.29, log: 0.27 };

// ---------------------------------------------------------------------------------------------
// Tiny mesh toolkit with caches

const mats = new Map<string, MeshStandardMaterial>();
export const mat = (color: string, o: { emissive?: string; emissiveI?: number; rough?: number; opacity?: number; flat?: boolean } = {}): MeshStandardMaterial => {
  const key = `${color}|${o.emissive ?? ''}|${o.emissiveI ?? ''}|${o.rough ?? ''}|${o.opacity ?? ''}|${o.flat ? 1 : 0}`;
  let m = mats.get(key);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness: o.rough ?? 0.82, metalness: 0, flatShading: !!o.flat });
    if (o.emissive) {
      m.emissive.set(o.emissive);
      m.emissiveIntensity = o.emissiveI ?? 1;
    }
    if (o.opacity !== undefined && o.opacity < 1) {
      m.transparent = true;
      m.opacity = o.opacity;
      m.depthWrite = false;
    }
    mats.set(key, m);
  }
  return m;
};

const geos = new Map<string, BufferGeometry>();
const geo = <T extends BufferGeometry>(key: string, make: () => T): T => {
  let g = geos.get(key);
  if (!g) {
    g = make();
    geos.set(key, g);
  }
  return g as T;
};
const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const rbox = (w: number, h: number, d: number, r = 0.06) =>
  geo(`rb${r3(w)},${r3(h)},${r3(d)},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)));
export const box = (w: number, h: number, d: number) => geo(`b${r3(w)},${r3(h)},${r3(d)}`, () => new BoxGeometry(w, h, d));
export const cyl = (rt: number, rb: number, h: number, seg = 20) => geo(`c${r3(rt)},${r3(rb)},${r3(h)},${seg}`, () => new CylinderGeometry(rt, rb, h, seg));
export const sph = (r: number, seg = 16) => geo(`s${r3(r)},${seg}`, () => new SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7))));
export const ico = (r: number, detail = 1) => geo(`i${r3(r)},${detail}`, () => new IcosahedronGeometry(r, detail));
export const cone = (r: number, h: number, seg = 16) => geo(`k${r3(r)},${r3(h)},${seg}`, () => new ConeGeometry(r, h, seg));

type Opt = { ry?: number; rx?: number; rz?: number; s?: [number, number, number]; cast?: boolean; recv?: boolean };
export const put = (parent: Object3D, g: BufferGeometry, m: Material, x: number, y: number, z: number, o: Opt = {}): Mesh => {
  const mesh = new Mesh(g, m);
  mesh.position.set(x, y, z);
  if (o.ry) mesh.rotation.y = o.ry;
  if (o.rx) mesh.rotation.x = o.rx;
  if (o.rz) mesh.rotation.z = o.rz;
  if (o.s) mesh.scale.set(o.s[0], o.s[1], o.s[2]);
  mesh.castShadow = o.cast ?? true;
  mesh.receiveShadow = o.recv ?? true;
  parent.add(mesh);
  return mesh;
};

// ---------------------------------------------------------------------------------------------
// Procedural textures (small canvases, no downloads)

const textures = new Map<string, CanvasTexture>();
const tex = (key: string, size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, repeatX = 1, repeatY = 1): CanvasTexture => {
  const k = `${key}|${repeatX}|${repeatY}`;
  let t = textures.get(k);
  if (!t) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d')!;
    draw(c, size);
    t = new CanvasTexture(cv);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    textures.set(k, t);
  }
  return t;
};
// Deterministic speckle so the art is identical on every load.
const lcg = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const woodTex = (base: string, line: string, rx: number, ry: number) =>
  tex(`wood${base}`, 256, (c, s) => {
    const rnd = lcg(7);
    c.fillStyle = base;
    c.fillRect(0, 0, s, s);
    const rows = 4;
    for (let i = 0; i < rows; i++) {
      c.fillStyle = `rgba(255,255,255,${0.03 + rnd() * 0.07})`;
      c.fillRect(0, (i * s) / rows, s, s / rows);
      c.fillStyle = line;
      c.fillRect(0, (i * s) / rows, s, 3);
      const cut = Math.floor(rnd() * s);
      c.fillRect(cut, (i * s) / rows, 3, s / rows);
      c.fillRect((cut + s / 2) % s, (i * s) / rows, 3, s / rows);
    }
    c.globalAlpha = 0.06;
    for (let i = 0; i < 60; i++) {
      c.fillStyle = rnd() > 0.5 ? '#000' : '#fff';
      c.fillRect(rnd() * s, rnd() * s, 20 + rnd() * 60, 1.5);
    }
  }, rx, ry);

const grassTex = (rx: number, ry: number) =>
  tex('grass', 256, (c, s) => {
    const rnd = lcg(11);
    c.fillStyle = '#9bcf6c';
    c.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(255,255,220,0.10)';
    c.fillRect(0, 0, s / 2, s);
    for (let i = 0; i < 260; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(60,130,60,0.28)' : 'rgba(225,245,150,0.35)';
      const x = rnd() * s;
      const y = rnd() * s;
      c.fillRect(x, y, 2.5, 6 + rnd() * 5);
    }
  }, rx, ry);

const linoTex = (rx: number, ry: number) =>
  tex('lino', 128, (c, s) => {
    const rnd = lcg(5);
    c.fillStyle = '#a9bcc0';
    c.fillRect(0, 0, s, s);
    for (let i = 0; i < 180; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(70,90,100,0.18)';
      c.fillRect(rnd() * s, rnd() * s, 3, 3);
    }
  }, rx, ry);

const carpetTex = (rx: number, ry: number) =>
  tex('carpet', 128, (c, s) => {
    c.fillStyle = '#7d2f3f';
    c.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(255,200,120,0.22)';
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        c.beginPath();
        c.arc(x * 32 + (y % 2 ? 16 : 0) + 8, y * 32 + 16, 4, 0, 7);
        c.fill();
      }
  }, rx, ry);

const pavingTex = (rx: number, ry: number) =>
  tex('paving', 128, (c, s) => {
    c.fillStyle = '#cdbfae';
    c.fillRect(0, 0, s, s);
    c.strokeStyle = 'rgba(120,100,85,0.5)';
    c.lineWidth = 3;
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) c.strokeRect(x * 64 + (y % 2 ? 32 : 0) - 64, y * 64, 64, 64), c.strokeRect(x * 64 + (y % 2 ? 32 : 0), y * 64, 64, 64);
  }, rx, ry);

const ginghamTex = (color: string, rx: number, ry: number) =>
  tex(`ging${color}`, 64, (c, s) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, s, s);
    c.fillStyle = color;
    c.globalAlpha = 0.55;
    c.fillRect(0, 0, s / 2, s);
    c.fillRect(0, 0, s, s / 2);
  }, rx, ry);

const texMat = (key: string, t: CanvasTexture, rough = 0.9): MeshStandardMaterial => {
  const k = `tex|${key}|${t.repeat.x}|${t.repeat.y}`;
  let m = mats.get(k);
  if (!m) {
    m = new MeshStandardMaterial({ map: t, roughness: rough, metalness: 0 });
    mats.set(k, m);
  }
  return m;
};

// ---------------------------------------------------------------------------------------------
// Seats

export const buildSeat = (kind: SeatKind, face: number, pal: Pal, template: TemplateId, alt: boolean): Group => {
  const g = new Group();
  g.rotation.y = (face * Math.PI) / 2;
  const cushion = mat(alt ? pal.b : pal.a);
  if (kind === 'chair') {
    put(g, rbox(0.64, 0.09, 0.6, 0.04), mat(pal.wood), 0, 0.2, 0);
    put(g, rbox(0.56, 0.07, 0.52, 0.035), cushion, 0, 0.255, 0.01);
    for (const [x, z] of [[-0.25, -0.23], [0.25, -0.23], [-0.25, 0.23], [0.25, 0.23]] as const) put(g, cyl(0.04, 0.035, 0.18, 8), mat(pal.woodDark), x, 0.09, z);
    put(g, rbox(0.64, 0.44, 0.09, 0.04), mat(pal.wood), 0, 0.46, -0.3);
    put(g, rbox(0.5, 0.1, 0.1, 0.04), cushion, 0, 0.56, -0.29);
  } else if (kind === 'stool') {
    put(g, cyl(0.31, 0.29, 0.1, 24), cushion, 0, 0.24, 0);
    put(g, cyl(0.06, 0.06, 0.2, 10), mat(pal.woodDark), 0, 0.1, 0);
    put(g, cyl(0.2, 0.23, 0.04, 20), mat(pal.woodDark), 0, 0.02, 0);
  } else if (kind === 'bench') {
    put(g, rbox(0.78, 0.09, 0.56, 0.04), cushion, 0, 0.245, 0.02);
  } else if (kind === 'cushion') {
    put(g, rbox(0.66, 0.13, 0.66, 0.06), cushion, 0, 0.065, 0);
    put(g, cyl(0.05, 0.05, 0.02, 10), mat('#fff7e6'), 0, 0.135, 0);
  } else if (kind === 'tram') {
    put(g, rbox(0.62, 0.17, 0.5, 0.04), mat('#6f7f86'), 0, 0.085, 0);
    put(g, rbox(0.72, 0.1, 0.62, 0.045), cushion, 0, 0.24, 0.01);
    put(g, rbox(0.72, 0.5, 0.11, 0.05), cushion, 0, 0.5, -0.3);
    put(g, rbox(0.4, 0.06, 0.07, 0.03), mat('#f4c430'), 0, 0.78, -0.3);
  } else if (kind === 'cinema') {
    put(g, rbox(0.7, 0.2, 0.52, 0.05), mat('#3a2230'), 0, 0.1, 0);
    put(g, rbox(0.7, 0.1, 0.58, 0.045), cushion, 0, 0.24, 0.02);
    put(g, rbox(0.74, 0.62, 0.13, 0.06), cushion, 0, 0.52, -0.3);
    for (const x of [-0.39, 0.39]) put(g, rbox(0.09, 0.22, 0.56, 0.04), mat('#3a2230'), x, 0.34, 0);
  } else {
    put(g, cyl(0.31, 0.34, 0.27, 14), mat('#8a5a3c'), 0, 0.135, 0);
    put(g, cyl(0.27, 0.27, 0.02, 14), mat('#e7c79a'), 0, 0.272, 0);
    put(g, cyl(0.15, 0.15, 0.022, 14), mat('#d6ae7a'), 0, 0.273, 0);
  }
  void template;
  return g;
};

// ---------------------------------------------------------------------------------------------
// Scenery

type Ctx = { pal: Pal; scene: Scene };
type Factory = (g: Group, p: Prop, ctx: Ctx) => void;

const cups = (g: Group, xs: number[], y: number, z: number): void => {
  xs.forEach((x, i) => {
    put(g, cyl(0.055, 0.045, 0.07, 10), mat(i % 2 ? '#fffaf0' : '#f6d8c4'), x, y + 0.035, z + (i % 2 ? 0.05 : -0.04));
    put(g, cyl(0.045, 0.045, 0.01, 10), mat(i % 2 ? '#7a4a2a' : '#9fbf6a'), x, y + 0.071, z + (i % 2 ? 0.05 : -0.04), { cast: false });
  });
};

const plant: Factory = (g, p) => {
  put(g, cyl(0.2, 0.15, 0.26, 14), mat('#d8774f'), 0, 0.13, 0);
  put(g, cyl(0.21, 0.21, 0.04, 14), mat('#c4623c'), 0, 0.26, 0);
  const green = ['#5fa463', '#4f9a72', '#79b65a', '#3f8d63'][(p.v ?? 0) % 4]!;
  if ((p.v ?? 0) % 2 === 0) {
    put(g, ico(0.26, 1), mat(green, { flat: true }), 0, 0.55, 0);
    put(g, ico(0.2, 1), mat(green, { flat: true }), 0.14, 0.78, 0.04);
    put(g, ico(0.17, 1), mat(green, { flat: true }), -0.12, 0.84, -0.03);
  } else {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      put(g, cone(0.07, 0.7, 6), mat(green, { flat: true }), Math.sin(a) * 0.09, 0.6, Math.cos(a) * 0.09, { rz: Math.sin(a) * 0.35, rx: Math.cos(a) * 0.35 });
    }
  }
};

const lanternProp: Factory = (g) => {
  put(g, rbox(0.3, 0.06, 0.3, 0.02), mat('#7c4f33'), 0, 0.03, 0);
  put(g, rbox(0.25, 0.46, 0.25, 0.05), mat('#fff3cf', { emissive: '#ffcf7a', emissiveI: 0.9 }), 0, 0.29, 0, { cast: false });
  put(g, rbox(0.32, 0.05, 0.32, 0.02), mat('#7c4f33'), 0, 0.54, 0);
};

const cat: Factory = (g, p) => {
  const fur = ['#f0a35a', '#ffffff', '#5c5c66', '#f3d6a5'][(p.v ?? 0) % 4]!;
  g.rotation.y = ((p.v ?? 0) * 1.3) % 6;
  put(g, sph(0.2, 14), mat(fur), 0, 0.12, 0, { s: [1.25, 0.62, 0.95] });
  put(g, sph(0.12, 12), mat(fur), 0.2, 0.17, 0.05);
  for (const z of [0.0, 0.1]) put(g, cone(0.04, 0.08, 4), mat(fur), 0.2, 0.3, z);
  put(g, geo('tail', () => new TorusGeometry(0.13, 0.03, 6, 12, Math.PI)), mat(fur), -0.2, 0.05, 0.08, { rx: Math.PI / 2 });
};

const windowProp: Factory = (g, _p, { scene }) => {
  const glow = MOODS[scene.mood].dark ? { emissive: '#ffd98a', emissiveI: 0.9 } : { emissive: '#fff4d6', emissiveI: 0.35 };
  put(g, rbox(0.82, 0.92, 0.07, 0.02), mat('#7c4f33'), 0, 1.3, 0.1);
  put(g, box(0.7, 0.8, 0.03), mat('#fffaf0', glow), 0, 1.3, 0.135, { cast: false });
  put(g, box(0.035, 0.8, 0.02), mat('#8f6042'), 0, 1.3, 0.155, { cast: false });
  for (const y of [1.1, 1.5]) put(g, box(0.7, 0.03, 0.02), mat('#8f6042'), 0, y, 0.155, { cast: false });
};

const scroll: Factory = (g, p) => {
  const v = (p.v ?? 0) % 3;
  if (v === 0) {
    put(g, box(0.34, 0.74, 0.02), mat('#fff7e6'), 0, 1.3, 0.09, { cast: false });
    put(g, cyl(0.03, 0.03, 0.42, 8), mat('#7c4f33'), 0, 1.68, 0.1, { rz: Math.PI / 2 });
    put(g, cyl(0.03, 0.03, 0.42, 8), mat('#7c4f33'), 0, 0.92, 0.1, { rz: Math.PI / 2 });
    put(g, cyl(0.09, 0.09, 0.012, 16), mat('#d8543c'), 0, 1.38, 0.105, { rx: Math.PI / 2, cast: false });
    put(g, box(0.035, 0.24, 0.012), mat('#3b2a20'), 0, 1.12, 0.105, { cast: false });
  } else if (v === 1) {
    put(g, rbox(0.6, 0.46, 0.04, 0.02), mat('#7c4f33'), 0, 1.35, 0.09);
    put(g, box(0.5, 0.36, 0.02), mat('#cfe6dc'), 0, 1.35, 0.112, { cast: false });
    put(g, cone(0.16, 0.2, 4), mat('#6fa58a'), -0.05, 1.3, 0.12, { cast: false });
    put(g, cyl(0.05, 0.05, 0.012, 12), mat('#f6b04a'), 0.14, 1.44, 0.122, { rx: Math.PI / 2, cast: false });
  } else {
    put(g, rbox(0.62, 0.5, 0.04, 0.02), mat('#3b2a20'), 0, 1.35, 0.09);
    for (let i = 0; i < 4; i++) put(g, box(0.34 - (i % 2) * 0.1, 0.03, 0.012), mat('#fff7e6'), -0.06 + (i % 2) * 0.05, 1.5 - i * 0.09, 0.113, { cast: false });
  }
};

const door: Factory = (g, _p, { pal }) => {
  // On the left wall; local +x points into the room.
  put(g, box(0.1, 1.62, 1.0), mat('#5a3a28'), 0.03, 0.81, 0);
  put(g, box(0.06, 1.5, 0.84), mat('#2f2430'), 0.09, 0.75, 0, { cast: false });
  for (const z of [-0.21, 0.21]) put(g, box(0.03, 0.62, 0.38), mat(pal.a), 0.13, 1.18, z, { cast: false });
  for (const z of [-0.21, 0.21]) put(g, cyl(0.07, 0.07, 0.012, 14), mat('#fffaf0'), 0.147, 1.2, z, { rz: Math.PI / 2, cast: false });
  put(g, rbox(0.62, 0.03, 0.86, 0.012), mat('#c98f5a'), 0.48, 0.015, 0, { cast: false });
  put(g, rbox(0.5, 0.032, 0.74, 0.012), mat('#e3b27c'), 0.48, 0.017, 0, { cast: false });
};

const benchbase: Factory = (g, p, { pal }) => {
  const w = p.w ?? 2;
  put(g, rbox(w, 0.2, 0.62, 0.04), mat(pal.wood), 0, 0.1, 0.07);
  put(g, rbox(w, 0.56, 0.1, 0.04), mat(pal.wood), 0, 0.42, -0.26);
  put(g, rbox(w + 0.06, 0.05, 0.13, 0.02), mat(pal.woodDark), 0, 0.71, -0.26);
};

const lowtable: Factory = (g, p, { pal }) => {
  const w = p.w ?? 2;
  put(g, rbox(w, 0.06, 0.44, 0.025), mat(pal.woodLight), 0, 0.33, 0);
  for (const x of [-w / 2 + 0.14, w / 2 - 0.14]) put(g, rbox(0.1, 0.3, 0.36, 0.03), mat(pal.woodDark), x, 0.15, 0);
  const n = Math.max(2, Math.round(w / 0.9));
  cups(g, Array.from({ length: n }, (_, i) => -w / 2 + 0.45 + (i * (w - 0.9)) / Math.max(1, n - 1)), 0.36, 0);
};

const counter: Factory = (g, p, { pal }) => {
  const w = p.w ?? 2.6;
  put(g, rbox(w, 0.6, 0.5, 0.04), mat(pal.wood), 0, 0.3, 0);
  put(g, rbox(w + 0.1, 0.07, 0.62, 0.03), mat(pal.woodLight), 0, 0.635, 0.03);
  for (let x = -w / 2 + 0.3; x < w / 2 - 0.1; x += 0.6) put(g, box(0.03, 0.5, 0.02), mat(pal.woodDark), x, 0.3, 0.26, { cast: false });
  // Coffee machine, cake dome, cups.
  put(g, rbox(0.36, 0.34, 0.3, 0.04), mat('#d8543c'), -w / 2 + 0.38, 0.84, -0.04);
  put(g, rbox(0.2, 0.06, 0.2, 0.02), mat('#3b2a20'), -w / 2 + 0.38, 0.7, 0.14);
  put(g, cyl(0.03, 0.03, 0.1, 8), mat('#e9e2d6'), -w / 2 + 0.38, 0.86, 0.14);
  put(g, cyl(0.17, 0.17, 0.03, 16), mat('#fffaf0'), w / 2 - 0.4, 0.685, 0);
  put(g, cyl(0.11, 0.11, 0.1, 14), mat('#f4a9bb'), w / 2 - 0.4, 0.75, 0);
  put(g, sph(0.035, 8), mat('#d8543c'), w / 2 - 0.4, 0.82, 0);
  put(g, sph(0.17, 16), mat('#ffffff', { opacity: 0.28 }), w / 2 - 0.4, 0.72, 0, { s: [1, 0.85, 1], cast: false });
  cups(g, [-0.1, 0.12], 0.67, 0.08);
  // Shelf with jars on the wall behind.
  put(g, rbox(w - 0.3, 0.05, 0.16, 0.02), mat(pal.woodDark), 0, 1.35, -0.3);
  const jar = ['#f2cc72', '#9fbf6a', '#f4a9bb', '#7fbccc', '#fffaf0'];
  for (let i = 0; i < Math.floor((w - 0.5) / 0.3); i++) put(g, cyl(0.07, 0.07, 0.17, 10), mat(jar[i % jar.length]!), -w / 2 + 0.4 + i * 0.3, 1.46, -0.3);
};

const tableTop = (g: Group, w: number, d: number, pal: Pal): void => {
  put(g, rbox(w, 0.07, d, 0.03), mat(pal.woodLight), 0, 0.5, 0);
  put(g, rbox(w - 0.12, 0.04, d - 0.12, 0.02), mat(pal.wood), 0, 0.455, 0, { cast: false });
};
const table2: Factory = (g, _p, { pal }) => {
  tableTop(g, 0.82, 0.82, pal);
  put(g, cyl(0.08, 0.1, 0.44, 10), mat(pal.woodDark), 0, 0.22, 0);
  put(g, cyl(0.26, 0.3, 0.04, 16), mat(pal.woodDark), 0, 0.02, 0);
  put(g, cyl(0.05, 0.065, 0.14, 10), mat('#7fbccc'), 0, 0.605, 0);
  put(g, sph(0.06, 8), mat('#f4a9bb'), 0, 0.72, 0);
  put(g, sph(0.045, 8), mat('#f2cc72'), 0.05, 0.69, 0.03);
};
const table4: Factory = (g, _p, { pal }) => {
  tableTop(g, 1.66, 0.86, pal);
  for (const x of [-0.5, 0.5]) {
    put(g, cyl(0.08, 0.1, 0.44, 10), mat(pal.woodDark), x, 0.22, 0);
    put(g, cyl(0.22, 0.26, 0.04, 16), mat(pal.woodDark), x, 0.02, 0);
  }
  put(g, cyl(0.13, 0.11, 0.13, 12), mat('#fffaf0'), 0, 0.6, 0);
  put(g, cyl(0.04, 0.03, 0.06, 8), mat('#fffaf0'), 0.15, 0.64, 0, { rz: -0.9 });
  put(g, sph(0.035, 8), mat('#3b2a20'), 0, 0.68, 0);
  cups(g, [-0.5, 0.5], 0.535, 0.18);
  cups(g, [-0.45, 0.48], 0.535, -0.18);
};

const rug: Factory = (g, p, { pal }) => {
  const w = p.w ?? 3;
  const d = p.d ?? 2;
  const tone = ['#f3dcc0', pal.b, '#e9d3b4'][(p.v ?? 0) % 3]!;
  put(g, rbox(w, 0.02, d, 0.008), mat(tone), 0, 0.01, 0, { cast: false });
  put(g, rbox(w - 0.3, 0.021, d - 0.3, 0.008), mat('#fff3df'), 0, 0.012, 0, { cast: false });
  put(g, rbox(w - 0.42, 0.022, d - 0.42, 0.008), mat(tone), 0, 0.014, 0, { cast: false });
};

// --- tram

const tramwindow: Factory = (g, _p, { scene }) => {
  const dark = MOODS[scene.mood].dark;
  put(g, rbox(0.8, 0.74, 0.06, 0.05), mat('#f1e8d6'), 0, 1.32, 0.1);
  put(g, rbox(0.68, 0.62, 0.03, 0.05), mat(dark ? '#3d4b86' : scene.mood === 'dusk' ? '#ffcf9a' : '#bfe6f5', { emissive: dark ? '#2a3570' : '#ffffff', emissiveI: dark ? 0.6 : 0.15 }), 0, 1.32, 0.125, { cast: false });
  if (dark) for (const [x, y] of [[-0.18, 1.45], [0.14, 1.22], [0.22, 1.5]] as const) put(g, sph(0.018, 6), mat('#fff6c8', { emissive: '#fff6c8', emissiveI: 2 }), x, y, 0.145, { cast: false });
};
const poster: Factory = (g, p) => {
  const cols = ['#f2cc72', '#f4a9bb', '#7fbccc', '#b9d98a', '#f6c8a2', '#cfb8f0'];
  put(g, rbox(0.62, 0.66, 0.03, 0.02), mat(cols[(p.v ?? 0) % cols.length]!), 0, 1.32, 0.1, { cast: false });
  put(g, cyl(0.14, 0.14, 0.012, 3), mat('#fffaf0'), -0.08, 1.38, 0.118, { rx: Math.PI / 2, cast: false });
  put(g, box(0.4, 0.045, 0.012), mat('#3b2a20'), 0, 1.12, 0.118, { cast: false });
};
const tramdoor: Factory = (g) => {
  put(g, rbox(0.9, 1.7, 0.08, 0.03), mat('#2f6f6b'), 0, 0.92, 0.09);
  for (const x of [-0.21, 0.21]) {
    put(g, rbox(0.38, 1.5, 0.04, 0.02), mat('#3f8f8a'), x, 0.88, 0.14, { cast: false });
    put(g, rbox(0.26, 0.56, 0.02, 0.04), mat('#bfe6f5', { emissive: '#ffffff', emissiveI: 0.12 }), x, 1.22, 0.165, { cast: false });
  }
  put(g, box(0.9, 0.012, 0.42), mat('#f4c430'), 0, 0.008, 0.36, { cast: false });
  for (let i = -3; i <= 3; i++) put(g, box(0.05, 0.014, 0.42), mat('#3b2a20'), i * 0.12, 0.009, 0.36, { cast: false });
};
const tramtable: Factory = (g, _p, { pal }) => {
  put(g, rbox(0.56, 0.05, 0.56, 0.025), mat(pal.woodLight), 0, 0.46, 0);
  put(g, cyl(0.05, 0.07, 0.44, 8), mat('#6f7f86'), 0, 0.22, 0);
  put(g, cyl(0.055, 0.045, 0.07, 10), mat('#fffaf0'), 0.08, 0.52, 0.05);
};
const cab: Factory = (g, _p, { scene }) => {
  const d = scene.d - 0.3;
  put(g, rbox(0.14, 1.9, d, 0.04), mat('#3f8f8a'), -0.42, 0.95, 0);
  put(g, rbox(0.1, 0.7, d * 0.5, 0.04), mat('#bfe6f5', { opacity: 0.55 }), -0.42, 1.35, -d * 0.18, { cast: false });
  put(g, rbox(0.5, 0.62, 0.9, 0.05), mat('#2f6f6b'), 0.02, 0.37, -0.75);
  put(g, cyl(0.17, 0.17, 0.035, 16), mat('#3b2a20'), -0.02, 0.76, -0.75, { rz: 0.5 });
  put(g, rbox(0.42, 0.1, 0.5, 0.04), mat('#f4c430'), 0.02, 0.24, 0.1);
  put(g, rbox(0.42, 0.44, 0.1, 0.04), mat('#f4c430'), 0.02, 0.46, -0.16);
  put(g, rbox(0.34, 0.2, 0.4, 0.03), mat('#6f7f86'), 0.02, 0.1, 0.1);
};
const pole: Factory = (g) => {
  put(g, cyl(0.035, 0.035, 2.0, 8), mat('#f4c430', { rough: 0.4 }), 0, 1.06, 0);
  put(g, cyl(0.07, 0.07, 0.03, 12), mat('#d9a614'), 0, 0.075, 0);
  put(g, geo('strap', () => new TorusGeometry(0.07, 0.016, 6, 14)), mat('#fffaf0'), 0, 1.55, 0.09);
};

// --- picnic

const BLANKETS = ['#d8543c', '#3f7fc4', '#e2a322', '#4f9a72', '#b6506d', '#7a62c9'];
const blanket: Factory = (g, p) => {
  const w = p.w ?? 2;
  const d = p.d ?? 1.4;
  const color = BLANKETS[(p.c ?? 0) % BLANKETS.length]!;
  put(g, rbox(w, 0.03, d, 0.012), texMat(`ging${color}${r3(w)}${r3(d)}`, ginghamTex(color, w * 2.5, d * 2.5)), 0, 0.015, 0, { cast: false });
};
const basket: Factory = (g) => {
  put(g, rbox(0.5, 0.26, 0.36, 0.05), mat('#c9965c'), 0, 0.22, 0);
  put(g, rbox(0.54, 0.05, 0.4, 0.02), mat('#a87643'), 0, 0.36, 0);
  put(g, geo('handle', () => new TorusGeometry(0.2, 0.025, 6, 14, Math.PI)), mat('#a87643'), 0, 0.38, 0);
  put(g, cyl(0.05, 0.06, 0.26, 10), mat('#4f9a72'), 0.42, 0.22, 0.1);
  put(g, cyl(0.02, 0.03, 0.09, 8), mat('#4f9a72'), 0.42, 0.39, 0.1);
  put(g, cyl(0.16, 0.16, 0.02, 16), mat('#fffaf0'), -0.42, 0.1, -0.05);
  put(g, rbox(0.16, 0.07, 0.16, 0.03), mat('#f2cc72'), -0.42, 0.145, -0.05, { ry: 0.6 });
  put(g, sph(0.07, 10), mat('#d8543c'), -0.34, 0.16, 0.2);
};
const parkbench: Factory = (g, p) => {
  const w = p.w ?? 2.8;
  for (const z of [-0.12, 0.08, 0.28]) put(g, rbox(w, 0.05, 0.16, 0.02), mat('#b9804f'), 0, 0.215, z);
  for (const y of [0.42, 0.6]) put(g, rbox(w, 0.13, 0.05, 0.02), mat('#b9804f'), 0, y, -0.22);
  for (const x of [-w / 2 + 0.15, 0, w / 2 - 0.15]) {
    put(g, rbox(0.08, 0.2, 0.5, 0.02), mat('#4a5560'), x, 0.1, 0.08);
    put(g, rbox(0.08, 0.5, 0.07, 0.02), mat('#4a5560'), x, 0.45, -0.25);
  }
};
const tree: Factory = (g, p) => {
  const r = Math.sqrt(p.w ?? 2.2);
  put(g, geo(`shade${r3(r)}`, () => new CircleGeometry(r, 40)), new MeshBasicMaterial({ color: '#2f5b3a', transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.012, 0, { rx: -Math.PI / 2, cast: false, recv: false });
  put(g, cyl(0.16, 0.25, 1.3, 10), mat('#8a5a3c'), 0, 0.65, 0);
  put(g, cyl(0.07, 0.1, 0.5, 8), mat('#8a5a3c'), 0.22, 1.2, 0.05, { rz: -0.8 });
  const leaf = [mat('#5aa85f', { flat: true }), mat('#6fbb62', { flat: true }), mat('#4c9a5c', { flat: true })];
  put(g, ico(0.78, 1), leaf[0]!, 0, 1.95, 0);
  put(g, ico(0.6, 1), leaf[1]!, 0.62, 1.7, 0.2);
  put(g, ico(0.55, 1), leaf[2]!, -0.6, 1.72, 0.1);
  put(g, ico(0.5, 1), leaf[1]!, 0.1, 2.5, -0.1);
  put(g, ico(0.46, 1), leaf[0]!, 0.05, 1.75, 0.62);
  for (const [x, y, z] of [[0.5, 1.5, 0.6], [-0.4, 2.2, 0.5], [0.75, 2.05, 0.1]] as const) put(g, sph(0.07, 8), mat('#e8553f'), x, y, z);
};
const pond: Factory = (g, p) => {
  const w = (p.w ?? 2) / 2;
  const d = (p.d ?? 1.2) / 2;
  put(g, cyl(1, 1, 0.03, 36), mat('#e9d8a6'), 0, 0.006, 0, { s: [w + 0.12, 1, d + 0.12], cast: false });
  put(g, cyl(1, 1, 0.03, 36), mat('#6fc3df', { rough: 0.25 }), 0, 0.012, 0, { s: [w, 1, d], cast: false });
  put(g, cyl(1, 1, 0.03, 36), mat('#9ad9ec', { rough: 0.25 }), -w * 0.15, 0.016, -d * 0.1, { s: [w * 0.55, 1, d * 0.5], cast: false });
  for (const [x, z, s] of [[0.45, 0.2, 0.14], [-0.4, 0.3, 0.11], [0.1, -0.35, 0.12]] as const) {
    put(g, cyl(s, s, 0.02, 12), mat('#4f9a72'), x * w, 0.035, z * d * 2, { cast: false });
    if (s > 0.115) put(g, sph(0.045, 8), mat('#f4a9bb'), x * w, 0.06, z * d * 2);
  }
  // A duck paddling.
  const duck = new Group();
  duck.position.set(-w * 0.35, 0.04, -d * 0.2);
  duck.userData.bob = 1;
  put(duck, sph(0.11, 12), mat('#fffaf0'), 0, 0.05, 0, { s: [1.25, 0.8, 1] });
  put(duck, sph(0.075, 10), mat('#fffaf0'), 0.1, 0.16, 0);
  put(duck, cone(0.03, 0.08, 6), mat('#f2a33a'), 0.19, 0.15, 0, { rz: -Math.PI / 2 });
  g.add(duck);
};
const radio: Factory = (g) => {
  g.userData.pulse = 1;
  put(g, rbox(0.5, 0.3, 0.18, 0.05), mat('#d8543c'), 0, 0.22, 0);
  for (const x of [-0.13, 0.13]) put(g, cyl(0.085, 0.085, 0.02, 14), mat('#3b2a20'), x, 0.21, 0.095, { rx: Math.PI / 2 });
  put(g, rbox(0.3, 0.035, 0.03, 0.01), mat('#f2cc72'), 0, 0.33, 0.095);
  put(g, cyl(0.012, 0.012, 0.4, 6), mat('#6f7f86'), 0.18, 0.52, -0.04, { rz: -0.35 });
  put(g, geo('rhandle', () => new TorusGeometry(0.14, 0.02, 6, 12, Math.PI)), mat('#3b2a20'), 0, 0.37, 0);
};
const flowers: Factory = (g, p) => {
  const cols = ['#f4a9bb', '#fff3a8', '#ffffff', '#cfb8f0'];
  const rnd = lcg(31 + (p.v ?? 0) * 17 + Math.round(p.x * 10));
  for (let i = 0; i < 5; i++) {
    const x = (rnd() - 0.5) * 0.5;
    const z = (rnd() - 0.5) * 0.4;
    put(g, cyl(0.012, 0.012, 0.16, 5), mat('#4f9a72'), x, 0.14, z, { cast: false });
    put(g, sph(0.05, 8), mat(cols[(i + (p.v ?? 0)) % cols.length]!), x, 0.24, z);
    put(g, sph(0.022, 6), mat('#f2a33a'), x, 0.275, z, { cast: false });
  }
};
const rock: Factory = (g, p) => {
  put(g, ico(0.2, 0), mat('#a9a59c', { flat: true }), 0, 0.14, 0, { s: [1.3, 0.75, 1], ry: (p.v ?? 0) * 0.9 });
  put(g, ico(0.11, 0), mat('#bdb9af', { flat: true }), 0.24, 0.1, 0.1);
};
const duckProp: Factory = (g, p) => {
  g.rotation.y = (p.v ?? 0) * 1.7;
  put(g, sph(0.12, 12), mat('#f7d94c'), 0, 0.16, 0, { s: [1.2, 0.85, 1] });
  put(g, sph(0.085, 10), mat('#f7d94c'), 0.1, 0.3, 0);
  put(g, cone(0.035, 0.09, 6), mat('#f2a33a'), 0.2, 0.29, 0, { rz: -Math.PI / 2 });
  put(g, sph(0.014, 6), mat('#3b2a20'), 0.15, 0.33, 0.05, { cast: false });
};
const bush: Factory = (g) => {
  put(g, ico(0.28, 1), mat('#5aa85f', { flat: true }), 0, 0.26, 0);
  put(g, ico(0.2, 1), mat('#6fbb62', { flat: true }), 0.24, 0.2, 0.06);
  put(g, ico(0.17, 1), mat('#4c9a5c', { flat: true }), -0.22, 0.18, 0.04);
};

// --- cinema

const riser: Factory = (g, p, { scene }) => {
  const h = p.y ?? 0.4;
  const d = p.d ?? 1.2;
  put(g, box(scene.w, h, d), texMat(`carpetR${r3(d)}`, carpetTex(scene.w * 1.2, d * 1.2)), 0, h / 2, 0);
  put(g, box(scene.w, 0.035, 0.05), mat('#f2cc72', { emissive: '#ffcf7a', emissiveI: 0.7 }), 0, h - 0.012, d / 2 + 0.01, { cast: false });
};
const aisle: Factory = (g, p, { scene }) => {
  const rows: [number, number][] = p.v === 1 ? [[-0.35, 0.4], [0.8, 0]] : [[-1.5, 0.8], [-0.35, 0.4], [0.8, 0]];
  for (const [z, y] of rows) {
    put(g, box(0.86, 0.02, 1.16), mat('#a8455a'), 0, y + 0.012, z - p.z + 0.05, { cast: false });
    for (const x of [-0.36, 0.36]) put(g, sph(0.035, 8), mat('#ffe2a0', { emissive: '#ffd27a', emissiveI: 2 }), x, y + 0.03, z - p.z + 0.5, { cast: false });
  }
  void scene;
};
const projector: Factory = (g) => {
  put(g, rbox(0.5, 0.3, 0.36, 0.05), mat('#4a4868'), 0, 2.0, 0.05);
  for (const y of [2.28, 2.3]) put(g, cyl(0.15, 0.15, 0.06, 14), mat('#2b2a4a'), y === 2.28 ? -0.13 : 0.14, y, 0.02, { rz: Math.PI / 2, ry: Math.PI / 2 });
  put(g, cyl(0.07, 0.09, 0.12, 12), mat('#fff6c8', { emissive: '#fff6c8', emissiveI: 2 }), 0, 2.0, 0.28, { rx: Math.PI / 2 });
  const beam = new MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.1, depthWrite: false, side: DoubleSide });
  const m = put(g, geo('beam', () => new ConeGeometry(1.5, 4.6, 20, 1, true)), beam, 0, 1.25, 2.5, { rx: -Math.PI / 2 + 0.33, cast: false, recv: false });
  m.renderOrder = 5;
};
const popcorn: Factory = (g) => {
  put(g, rbox(0.56, 0.5, 0.44, 0.04), mat('#d8543c'), 0, 0.37, 0);
  for (const x of [-0.14, 0.14]) put(g, box(0.07, 0.5, 0.445), mat('#fffaf0'), x, 0.37, 0, { cast: false });
  put(g, rbox(0.6, 0.36, 0.48, 0.04), mat('#ffffff', { opacity: 0.3 }), 0, 0.8, 0, { cast: false });
  const rnd = lcg(3);
  for (let i = 0; i < 16; i++) put(g, sph(0.06, 6), mat(i % 3 ? '#fff3b8' : '#f2cc72'), (rnd() - 0.5) * 0.42, 0.66 + rnd() * 0.14, (rnd() - 0.5) * 0.32, { cast: false });
  put(g, rbox(0.66, 0.06, 0.54, 0.02), mat('#f2cc72'), 0, 1.0, 0);
  for (const x of [-0.2, 0.2]) put(g, cyl(0.09, 0.09, 0.05, 12), mat('#3b2a20'), x, 0.09, 0.2, { rx: Math.PI / 2 });
};
const exit: Factory = (g) => {
  put(g, rbox(0.06, 0.24, 0.6, 0.02), mat('#3fae6a', { emissive: '#3fe08a', emissiveI: 1.3 }), 0.11, 1.62, 0, { cast: false });
  put(g, box(0.02, 0.07, 0.36), mat('#ffffff', { emissive: '#ffffff', emissiveI: 1 }), 0.145, 1.62, 0, { cast: false });
};

// --- blocked seats

const reserved: Factory = (g) => {
  put(g, rbox(0.34, 0.24, 0.03, 0.01), mat('#fffaf0'), 0, 0.42, 0.06, { rx: -0.35 });
  put(g, rbox(0.34, 0.24, 0.03, 0.01), mat('#fffaf0'), 0, 0.42, -0.06, { rx: 0.35 });
  put(g, box(0.24, 0.05, 0.012), mat('#d8543c'), 0, 0.44, 0.085, { rx: -0.35, cast: false });
  put(g, box(0.16, 0.03, 0.012), mat('#3b2a20'), 0, 0.37, 0.108, { rx: -0.35, cast: false });
};
const luggage: Factory = (g, p) => {
  const col = ['#b6506d', '#4f63a8', '#e2a322'][(p.v ?? 0) % 3]!;
  put(g, rbox(0.52, 0.42, 0.26, 0.06), mat(col), 0, 0.51, 0);
  for (const x of [-0.13, 0.13]) put(g, box(0.05, 0.43, 0.27), mat('#3b2a20'), x, 0.51, 0, { cast: false });
  put(g, geo('lh', () => new TorusGeometry(0.08, 0.02, 6, 12, Math.PI)), mat('#3b2a20'), 0, 0.72, 0);
  put(g, rbox(0.12, 0.08, 0.02, 0.01), mat('#fffaf0'), 0.14, 0.6, 0.135, { cast: false });
};
const hamper: Factory = (g) => {
  put(g, rbox(0.42, 0.24, 0.32, 0.05), mat('#c9965c'), 0, 0.25, 0);
  put(g, rbox(0.46, 0.05, 0.36, 0.02), mat('#a87643'), 0, 0.385, 0);
  put(g, geo('handle', () => new TorusGeometry(0.2, 0.025, 6, 14, Math.PI)), mat('#a87643'), 0, 0.4, 0, { s: [0.8, 0.8, 1] });
  put(g, rbox(0.3, 0.02, 0.2, 0.008), mat('#d8543c'), 0.02, 0.415, 0.1, { rx: 0.25, cast: false });
};
const broken: Factory = (g) => {
  put(g, cone(0.15, 0.4, 14), mat('#f2803a'), 0, 0.52, 0);
  put(g, cyl(0.105, 0.125, 0.07, 14), mat('#fffaf0'), 0, 0.48, 0, { cast: false });
  put(g, rbox(0.34, 0.03, 0.34, 0.012), mat('#f2803a'), 0, 0.31, 0);
};

const FACTORIES: Record<string, Factory> = {
  plant,
  lantern: lanternProp,
  cat,
  window: windowProp,
  scroll,
  door,
  benchbase,
  lowtable,
  counter,
  table2,
  table4,
  rug,
  tramwindow,
  poster,
  tramdoor,
  tramtable,
  cab,
  pole,
  blanket,
  basket,
  parkbench,
  tree,
  pond,
  radio,
  flowers,
  rock,
  duck: duckProp,
  bush,
  riser,
  aisle,
  projector,
  popcorn,
  exit,
  'blocked:reserved': reserved,
  'blocked:luggage': luggage,
  'blocked:hamper': hamper,
  'blocked:broken': broken,
};

export const buildProp = (p: Prop, ctx: Ctx): Group | null => {
  const g = new Group();
  g.position.set(p.x, p.k.startsWith('blocked:') ? (p.y ?? 0) : 0, p.z);
  if (p.k.startsWith('seat:')) {
    const seat = buildSeat(p.k.slice(5) as SeatKind, p.r ?? 0, ctx.pal, ctx.scene.template, false);
    seat.position.set(p.x, p.y ?? 0, p.z);
    return seat;
  }
  const f = FACTORIES[p.k];
  if (!f) return null;
  f(g, p, ctx);
  return g;
};

// ---------------------------------------------------------------------------------------------
// The board the scene stands on, its walls, and the strip where guests queue.

const SHELL: Record<TemplateId, { base: string; baseEdge: string; wallH: number }> = {
  cafe: { base: '#8a5a3c', baseEdge: '#6c432b', wallH: 2.1 },
  tram: { base: '#3f8f8a', baseEdge: '#2f6f6b', wallH: 2.1 },
  picnic: { base: '#7fb35a', baseEdge: '#8a5a3c', wallH: 0.9 },
  cinema: { base: '#2b2a4a', baseEdge: '#1f1e38', wallH: 2.3 },
};

export const wallHeight = (t: TemplateId): number => SHELL[t].wallH;

export const buildShell = (scene: Scene, pal: Pal): Group => {
  const g = new Group();
  const { w, d, template } = scene;
  const sh = SHELL[template];
  const H = sh.wallH;
  put(g, rbox(w + 0.5, 0.42, d + 0.5, 0.16), mat(sh.base), 0, -0.26, 0);
  put(g, rbox(w + 0.62, 0.12, d + 0.62, 0.06), mat(sh.baseEdge), 0, -0.46, 0);
  if (template === 'cafe') {
    put(g, box(w, 0.06, d), texMat('woodfloor', woodTex('#dba86c', 'rgba(120,75,40,0.55)', w / 1.6, d / 1.6)), 0, -0.03, 0, { cast: false });
    put(g, box(w, H, 0.14), mat('#f6ead3'), 0, H / 2, -d / 2 - 0.02);
    put(g, box(0.14, H, d), mat('#f1e2c6'), -w / 2 - 0.02, H / 2, 0);
    put(g, box(w, 0.5, 0.15), mat('#c98f5a'), 0, 0.25, -d / 2 - 0.018);
    put(g, box(0.15, 0.5, d), mat('#c98f5a'), -w / 2 - 0.018, 0.25, 0);
    put(g, rbox(w + 0.3, 0.14, 0.24, 0.03), mat(pal.woodDark), 0, H + 0.05, -d / 2 - 0.02);
    put(g, rbox(0.24, 0.14, d + 0.16, 0.03), mat(pal.woodDark), -w / 2 - 0.02, H + 0.05, 0.06);
    for (const [x, z] of [[-w / 2 - 0.02, -d / 2 - 0.02], [w / 2, -d / 2 - 0.02], [-w / 2 - 0.02, d / 2]] as const) put(g, rbox(0.2, H + 0.1, 0.2, 0.03), mat(pal.woodDark), x, H / 2, z);
    // Paper lanterns strung along the back wall.
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + 0.7 + (i * (w - 1.4)) / 4;
      put(g, sph(0.13, 12), mat(i % 2 ? '#fff3cf' : '#ffd9c2', { emissive: '#ffcf7a', emissiveI: MOODS[scene.mood].dark ? 1.4 : 0.5 }), x, H - 0.18, -d / 2 + 0.28, { s: [1, 1.15, 1], cast: false });
      put(g, cyl(0.008, 0.008, 0.2, 4), mat('#3b2a20'), x, H - 0.0, -d / 2 + 0.28, { cast: false });
    }
  } else if (template === 'tram') {
    put(g, box(w, 0.06, d), texMat('lino', linoTex(w, d)), 0, -0.03, 0, { cast: false });
    put(g, box(w - 0.9, 0.012, 0.09), mat('#f4c430'), -0.45, 0.008, 0.02, { cast: false });
    put(g, box(w, 0.75, 0.14), mat('#3f8f8a'), 0, 0.375, -d / 2 - 0.02);
    put(g, box(w, H - 0.75, 0.14), mat('#f6ead3'), 0, 0.75 + (H - 0.75) / 2, -d / 2 - 0.02);
    put(g, box(w, 0.07, 0.16), mat('#f4c430'), 0, 0.78, -d / 2 - 0.02, { cast: false });
    put(g, rbox(w + 0.4, 0.16, 0.5, 0.07), mat('#f6ead3'), 0, H + 0.06, -d / 2 + 0.1);
    put(g, rbox(0.14, 1.0, d, 0.04), mat('#3f8f8a'), -w / 2 - 0.02, 0.5, 0);
    // Overhead rail.
    put(g, cyl(0.025, 0.025, w - 0.6, 6), mat('#f4c430', { rough: 0.4 }), -0.2, H - 0.05, -0.15, { rz: Math.PI / 2 });
    // Wheels and bumper lamps: this board is the tram.
    for (const x of [-w / 2 + 1.0, -w / 2 + 1.9, w / 2 - 1.9, w / 2 - 1.0]) {
      put(g, cyl(0.3, 0.3, 0.16, 18), mat('#3b3540'), x, -0.42, d / 2 + 0.12, { rx: Math.PI / 2 });
      put(g, cyl(0.13, 0.13, 0.17, 12), mat('#c9c2b8'), x, -0.42, d / 2 + 0.13, { rx: Math.PI / 2 });
    }
    for (const z of [-0.8, 0.8]) put(g, sph(0.13, 12), mat('#fff6c8', { emissive: '#ffe9a0', emissiveI: MOODS[scene.mood].dark ? 2.2 : 0.6 }), w / 2 + 0.24, -0.1, z, { cast: false });
    put(g, rbox(0.5, 0.36, 0.06, 0.03), mat('#f6ead3'), w / 2 - 0.5, H + 0.3, -d / 2 + 0.1);
    put(g, box(0.3, 0.14, 0.02), mat('#d8543c'), w / 2 - 0.5, H + 0.3, -d / 2 + 0.135, { cast: false });
  } else if (template === 'picnic') {
    put(g, box(w, 0.06, d), texMat('grass', grassTex(w / 2, d / 2)), 0, -0.03, 0, { cast: false });
    // Hedge at the back, picket fence on the left.
    for (let x = -w / 2 + 0.35; x < w / 2; x += 0.62) put(g, ico(0.4, 1), mat(Math.round(x * 10) % 2 ? '#5aa85f' : '#62b068', { flat: true }), x, 0.34, -d / 2 + 0.02, { s: [1, 0.95, 0.7] });
    for (let z = -d / 2 + 0.5; z < d / 2; z += 0.36) {
      put(g, rbox(0.06, 0.52, 0.2, 0.02), mat('#fffaf0'), -w / 2 + 0.02, 0.3, z);
    }
    put(g, box(0.04, 0.06, d - 0.5), mat('#f1e8d6'), -w / 2 + 0.0, 0.42, 0.2);
    put(g, box(0.04, 0.06, d - 0.5), mat('#f1e8d6'), -w / 2 + 0.0, 0.22, 0.2);
  } else {
    put(g, box(w, 0.06, d), texMat('carpet', carpetTex(w * 1.2, d * 1.2)), 0, -0.03, 0, { cast: false });
    put(g, box(w, H, 0.14), mat('#35335c'), 0, H / 2, -d / 2 - 0.02);
    put(g, box(0.14, H, d), mat('#2f2d54'), -w / 2 - 0.02, H / 2, 0);
    put(g, rbox(w + 0.3, 0.12, 0.22, 0.03), mat('#f2cc72'), 0, H + 0.04, -d / 2 - 0.02);
    put(g, rbox(0.22, 0.12, d + 0.16, 0.03), mat('#f2cc72'), -w / 2 - 0.02, H + 0.04, 0.06);
    // Curtain pleats on the left wall, sconces on the back wall.
    for (let z = -d / 2 + 0.25; z < d / 2 - 1.0; z += 0.3) put(g, cyl(0.13, 0.15, H - 0.3, 8), mat(Math.round(z * 10) % 2 ? '#b6394a' : '#a02f41'), -w / 2 + 0.12, (H - 0.3) / 2 + 0.06, z);
    for (const x of [-1.6, 0, 1.6]) {
      put(g, cone(0.14, 0.22, 10), mat('#ffe2a0', { emissive: '#ffd27a', emissiveI: 1.6 }), x, 1.75, -d / 2 + 0.14, { rx: Math.PI, cast: false });
    }
    // The bottom edge of the screen: the player is the film.
    put(g, rbox(w - 0.8, 0.1, 0.1, 0.03), mat('#ffffff', { emissive: '#cfe3ff', emissiveI: 1.6 }), 0, 0.06, d / 2 - 0.08, { cast: false });
  }
  return g;
};

export const buildQueueStrip = (template: TemplateId, w: number, d: number, pal: Pal): Group => {
  const g = new Group();
  if (template === 'cafe') {
    put(g, rbox(w, 0.3, d, 0.12), mat('#b9ab99'), 0, -0.17, 0);
    put(g, box(w - 0.24, 0.02, d - 0.24), texMat(`pave${r3(w)}`, pavingTex(w / 1.3, d / 1.3)), 0, -0.012, 0, { cast: false });
  } else if (template === 'tram') {
    put(g, rbox(w, 0.3, d, 0.1), mat('#8f9aa3'), 0, -0.17, 0);
    put(g, box(w - 0.24, 0.02, d - 0.24), mat('#b8c2c9'), 0, -0.012, 0, { cast: false });
    put(g, box(w - 0.3, 0.022, 0.16), mat('#f4c430'), 0, -0.008, -d / 2 + 0.26, { cast: false });
  } else if (template === 'picnic') {
    put(g, rbox(w, 0.3, d, 0.14), mat('#7fb35a'), 0, -0.17, 0);
    put(g, rbox(w - 0.4, 0.02, d - 0.4, 0.008), mat('#e6cf9c'), 0, -0.012, 0, { cast: false });
  } else {
    put(g, rbox(w, 0.3, d, 0.12), mat('#2b2a4a'), 0, -0.17, 0);
    put(g, box(w - 0.3, 0.02, d - 0.3), mat('#c23b4b'), 0, -0.012, 0, { cast: false });
    for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) {
      put(g, cyl(0.035, 0.035, 0.62, 8), mat('#f2cc72', { rough: 0.35 }), x, 0.27, d / 2 - 0.18);
      put(g, sph(0.06, 8), mat('#f2cc72', { rough: 0.35 }), x, 0.6, d / 2 - 0.18);
      put(g, cyl(0.1, 0.12, 0.04, 12), mat('#f2cc72', { rough: 0.35 }), x, -0.02, d / 2 - 0.18);
    }
  }
  void pal;
  return g;
};
