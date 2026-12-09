// What each candy looks like as it grows. Plants are trees of invisible "parts"; the scene draws
// every part of a kind for the whole farm in one go.
import * as THREE from 'three';
import type { CandyId } from '../../../shared/farm/candies';

/** The ten candies with a shape of their own (the Candy of the Day is built from them). */
type Grown = Exclude<CandyId, 'special'>;
import type { ModelName } from './models';
import type { Look } from './batch';

export type Kind = ModelName | 'ownTop' | 'ownSide' | 'lockTop' | 'lot';

export const WHITE = new THREE.Color('#ffffff');
const C = (hex: string) => new THREE.Color(hex);

export const part = (kind: Kind, color: THREE.Color = WHITE): THREE.Object3D => {
  const o = new THREE.Object3D();
  o.userData.kind = kind;
  o.userData.color = color;
  return o;
};

export type Plant = {
  root: THREE.Object3D;
  /** g = growth 0..1 (0 = seeds just sown), t = seconds, melt = seconds left before a ripe crop melts. */
  update: (g: number, t: number, melt: number | undefined) => void;
};

const ease = (k: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(k, 0, 1), 3);
const SEED = C('#f3e2bf');
const GUMS = ['#ff2a3d', '#ff8a00', '#39d12f', '#a43dff', '#ffd400'].map(C);
const BEANS = ['#ff3b6b', '#ffb400', '#7ad13a', '#9b5cff', '#29c3e0', '#ff7a1a'].map(C);
const MARSH = ['#ffffff', '#ffd6ea'].map(C);
const LICORICE = ['#d6233a', '#3a2b3f'].map(C);

const leaf = (angle: number, len: number, tilt: number): THREE.Object3D => {
  const o = part('leaf');
  o.scale.setScalar(len);
  o.position.y = 0.02;
  o.rotation.set(0, angle, tilt);
  return o;
};

const leaves = (r: () => number, n: number, len: number, tilt: number): THREE.Object3D => {
  const g = new THREE.Object3D();
  const a0 = r() * Math.PI;
  for (let k = 0; k < n; k++) g.add(leaf(a0 + (k * 2 * Math.PI) / n, len, tilt));
  return g;
};

/** The candy part of each plant, built around (0,0,0) on the soil. */
const BODY: Record<Exclude<Grown, 'lollipop'>, (r: () => number) => THREE.Object3D> = {
  gumdrop: (r) => {
    const g = new THREE.Object3D();
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + r();
      const m = part('gum', GUMS[Math.floor(r() * GUMS.length)]);
      m.position.set(Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1);
      m.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3);
      m.scale.setScalar(0.85 + r() * 0.3);
      g.add(m);
    }
    return g;
  },
  cane: (r) => {
    const g = new THREE.Object3D();
    const m = part('cane');
    m.rotation.y = r() * Math.PI * 2;
    m.scale.setScalar(1.1);
    g.add(m);
    return g;
  },
  jellybean: (r) => {
    const g = new THREE.Object3D();
    for (let k = 0; k < 5; k++) {
      const a = (k * 2 * Math.PI) / 5 + r() * 0.5;
      const m = part('bean', BEANS[Math.floor(r() * BEANS.length)]);
      m.position.set(Math.cos(a) * 0.09, 0.07 + (k % 2) * 0.07, Math.sin(a) * 0.09);
      m.rotation.set(r() * 1.5, r() * 6, r() * 1.5);
      g.add(m);
    }
    return g;
  },
  cotton: (r) => {
    const g = new THREE.Object3D();
    const m = part('cotton');
    m.rotation.y = r() * 6;
    m.scale.setScalar(1.1);
    g.add(m);
    return g;
  },
  choco: (r) => {
    const g = new THREE.Object3D();
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + r();
      const m = part('kiss');
      m.position.set(Math.cos(a) * 0.1, 0.02, Math.sin(a) * 0.1);
      m.rotation.y = r() * 6;
      m.scale.setScalar(1.1 + r() * 0.3);
      g.add(m);
    }
    return g;
  },
  marsh: (r) => {
    const g = new THREE.Object3D();
    for (let k = 0; k < 2; k++) {
      const m = part('marsh', MARSH[k % 2]);
      m.position.set((r() - 0.5) * 0.04, 0.03 + k * 0.08, (r() - 0.5) * 0.04);
      m.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3);
      m.scale.setScalar(1.3);
      g.add(m);
    }
    return g;
  },
  licorice: (r) => {
    const g = new THREE.Object3D();
    const c = LICORICE[Math.floor(r() * 2)];
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + r() * 0.4;
      const m = part('licorice', c);
      m.position.set(Math.cos(a) * 0.05, 0.01, Math.sin(a) * 0.05);
      m.rotation.set(Math.sin(a) * 0.3, r() * 6, -Math.cos(a) * 0.3);
      m.scale.setScalar(1.15);
      g.add(m);
    }
    return g;
  },
  rock: (r) => {
    const g = new THREE.Object3D();
    const m = part('rock');
    m.rotation.y = r() * 6;
    g.add(m);
    return g;
  },
  caramel: (r) => {
    const g = new THREE.Object3D();
    const m = part('apple');
    m.rotation.y = r() * 6;
    m.scale.setScalar(1.25);
    g.add(m);
    return g;
  },
};

const LEAVES: Record<Grown, number> = { lollipop: 2, gumdrop: 4, cane: 2, jellybean: 3, cotton: 2, choco: 3, marsh: 3, licorice: 2, rock: 2, caramel: 3 };

/**
 * One plant. faceCam turns lollipop faces toward the camera.
 * Growth: seeds (g = 0, not yet watered) -> leaves -> the candy swells -> ripe (sways) -> melting (sinks).
 */
/** Smoothstep: slow at both ends. */
const soft = (x: number): number => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

export const makePlant = (c: Grown, r: () => number, faceCam: number, colour: number): Plant => {
  const root = new THREE.Object3D();
  const seed = part('crumb', SEED);
  seed.scale.set(0.05, 0.035, 0.05);
  root.add(seed);
  const lv = leaves(r, LEAVES[c], c === 'gumdrop' ? 0.22 : 0.2, c === 'lollipop' ? 0.2 : 0.15);
  root.add(lv);
  const phase = r() * 6;

  if (c === 'lollipop') {
    const stick = part('stick');
    const head = new THREE.Object3D();
    head.add(part(`disc${colour % 4}` as Kind));
    head.rotation.y = faceCam + (r() - 0.5) * 0.5;
    const top = new THREE.Object3D();
    top.add(stick, head);
    top.rotation.z = (r() - 0.5) * 0.12;
    root.add(top);
    return {
      root,
      update: (g, t, melt) => {
        seed.visible = g < 0.03;
        lv.scale.setScalar(Math.max(0.001, ease(g / 0.2)));
        const h = g < 0.03 ? 0.001 : 0.06 + 0.52 * ease((g - 0.12) / 0.88);
        stick.scale.y = h;
        const s = g < 0.12 ? 0.001 : 0.2 + 0.8 * ease((g - 0.25) / 0.75);
        // Melting is a slow droop: the candy softens, spreads a little and bows its head.
        const sink = melt !== undefined && melt <= 12 ? soft(1 - melt / 12) : 0;
        const ripe = g >= 1;
        const breathe = ripe ? 1 + 0.025 * Math.sin(t * 1.5 + phase) * (1 - sink) : 1;
        head.scale.set(s * breathe * (1 + sink * 0.15), s * breathe * (1 - sink * 0.45), s * breathe * (1 + sink * 0.15));
        head.position.y = h + 0.2 * s - sink * 0.22;
        top.rotation.x = ripe ? Math.sin(t * 0.9 + phase) * 0.035 + sink * 0.35 : 0;
        head.rotation.z = ripe ? Math.sin(t * 0.8 + phase) * 0.05 : 0;
        lv.rotation.y = Math.sin(t * 0.6 + phase) * 0.06;
      },
    };
  }

  const body = BODY[c](r);
  root.add(body);
  return {
    root,
    update: (g, t, melt) => {
      seed.visible = g < 0.03;
      lv.scale.setScalar(Math.max(0.001, ease(g / 0.25)));
      const s = g < 0.15 ? 0.001 : 0.15 + 0.85 * ease((g - 0.15) / 0.85);
      const sink = melt !== undefined && melt <= 12 ? soft(1 - melt / 12) : 0;
      const ripe = g >= 1;
      // Ripe candy breathes gently instead of hopping; melting candy slumps and spreads.
      const breathe = ripe ? 1 + 0.03 * Math.sin(t * 1.5 + phase) * (1 - sink) : 1;
      body.scale.set(s * breathe * (1 + sink * 0.22), s * (2 - breathe) * (1 - sink * 0.55), s * breathe * (1 + sink * 0.22));
      body.position.y = -sink * 0.06;
      body.rotation.z = ripe ? Math.sin(t * 0.8 + phase) * 0.03 : 0;
      lv.rotation.y = Math.sin(t * 0.6 + phase) * 0.06;
    },
  };
};

// ---------------------------------------------------------------- invented candy (the Candy Lab)
// A recipe is up to three candies in the order they went into the beaker. The 1st is the base: its
// own shape, full size (a lollipop brings its stick). The 2nd is stacked on top of it, smaller. The
// 3rd is a finish: little pieces of it sprinkled over the candy. The player's colours and pattern are
// laid over every part (see lookMaterial).

/** The one model that stands for each candy when it is stacked or sprinkled. */
const PIECE: Record<Grown, ModelName> = {
  lollipop: 'disc0', gumdrop: 'gum', cane: 'cane', jellybean: 'bean', cotton: 'cotton',
  choco: 'kiss', marsh: 'marsh', licorice: 'licorice', rock: 'rock', caramel: 'apple',
};
/** Each base's height (model units, at the size it is built). */
const BASE_H: Record<Grown, number> = {
  lollipop: 0.99, gumdrop: 0.24, cane: 0.57, jellybean: 0.2, cotton: 0.62, choco: 0.24, marsh: 0.22, licorice: 0.49, rock: 0.53, caramel: 0.45,
};
/** Each piece's own height, and whether the model is centred on its middle (the rest stand on y = 0). */
const PIECE_H: Record<Grown, number> = {
  lollipop: 0.42, gumdrop: 0.16, cane: 0.52, jellybean: 0.09, cotton: 0.56, choco: 0.16, marsh: 0.075, licorice: 0.43, rock: 0.53, caramel: 0.36,
};
const CENTRED = new Set<Grown>(['lollipop', 'jellybean']);
/** How the 3rd candy's finish is called. */
export const FINISH_NAME: Record<Grown, string> = {
  lollipop: 'mini swirls', gumdrop: 'gum drops', cane: 'cane bits', jellybean: 'bean sprinkles', cotton: 'fluff puffs',
  choco: 'choc drops', marsh: 'mini marshmallows', licorice: 'licorice bits', rock: 'sugar crystals', caramel: 'mini apples',
};

const lookPart = (kind: Kind, look: Look): THREE.Object3D => {
  const o = part(kind, look.c1);
  o.userData.look = look;
  return o;
};

/** The base candy of an invention, and the height of its top. */
const base = (c: Grown, look: Look, faceCam: number): THREE.Object3D => {
  const g = new THREE.Object3D();
  const add = (kind: Kind, x: number, y: number, z: number, s: number, ry = 0, rx = 0) => {
    const m = lookPart(kind, look);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.scale.setScalar(s);
    g.add(m);
  };
  switch (c) {
    case 'lollipop': {
      const stick = part('stick');
      stick.scale.y = 0.58;
      g.add(stick);
      add('disc0', 0, 0.78, 0, 1, faceCam);
      break;
    }
    case 'gumdrop': add('gum', 0, 0, 0, 1.5); break;
    case 'cane': add('cane', 0, 0, 0, 1.1, faceCam); break;
    case 'jellybean':
      for (let k = 0; k < 3; k++) add('bean', Math.cos(k * 2.1) * 0.06, 0.05 + (k === 2 ? 0.07 : 0), Math.sin(k * 2.1) * 0.06, 1.1, k, 0.4 * k);
      break;
    case 'cotton': add('cotton', 0, 0, 0, 1.1); break;
    case 'choco': add('kiss', 0, 0, 0, 1.5); break;
    case 'marsh': add('marsh', 0, 0.01, 0, 1.4); add('marsh', 0.01, 0.115, 0, 1.3, 0.6); break;
    case 'licorice': for (let k = 0; k < 3; k++) add('licorice', Math.cos(k * 2.1) * 0.04, 0.01, Math.sin(k * 2.1) * 0.04, 1.15, k * 2.1, 0.12); break;
    case 'rock': add('rock', 0, 0, 0, 1); break;
    case 'caramel': add('apple', 0, 0, 0, 1.25); break;
  }
  return g;
};

/** The whole invented candy, standing on y = 0, about as tall as the farm's own candy. */
export const inventionBody = (mix: CandyId[], look: Look, faceCam: number): THREE.Object3D => {
  const body = new THREE.Object3D();
  const [a, b, f] = mix.filter((c): c is Grown => c !== 'special');
  if (!a) return body;
  body.add(base(a, look, faceCam));
  let top = BASE_H[a];
  if (b) {
    const s = 0.62;
    const m = lookPart(PIECE[b], look);
    // Sits on the base a little sunk in, so it reads as one candy.
    m.position.y = top - 0.03 + (CENTRED.has(b) ? (PIECE_H[b] / 2) * s : 0);
    m.scale.setScalar(s);
    m.rotation.y = b === 'lollipop' || b === 'cane' ? faceCam : 0.7;
    body.add(m);
    top += PIECE_H[b] * s - 0.03;
  }
  if (f) {
    // Six little pieces around the candy's upper half, in the second colour.
    const bits: Look = { c1: look.c2, c2: look.c1, pat: 0 };
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2 + 0.3;
      const y = top * (0.45 + 0.5 * ((k * 0.37) % 1));
      const r = (a === 'lollipop' && y > 0.55 ? 0.16 : 0.13) + (k % 2) * 0.02;
      const m = lookPart(PIECE[f], bits);
      m.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      m.rotation.set(k * 0.9, k * 1.3, k * 0.4);
      m.scale.setScalar(f === 'jellybean' || f === 'marsh' ? 0.55 : 0.22);
      body.add(m);
    }
  }
  // Tall stacks are scaled down to stay about as tall as a lollipop.
  const tall = Math.max(top, 0.3);
  if (tall > 1.05) body.scale.setScalar(1.05 / tall);
  return body;
};

/** A plant of invented candy: leaves, then the candy swells and breathes like the others. */
export const makeInventionPlant = (mix: CandyId[], look: Look, r: () => number, faceCam: number): Plant => {
  const root = new THREE.Object3D();
  const seed = part('crumb', SEED);
  seed.scale.set(0.05, 0.035, 0.05);
  root.add(seed);
  const lv = leaves(r, 3, 0.2, 0.15);
  root.add(lv);
  const phase = r() * 6;
  const body = new THREE.Object3D();
  const inner = inventionBody(mix, look, faceCam);
  body.add(inner);
  root.add(body);
  return {
    root,
    update: (g, t, melt) => {
      seed.visible = g < 0.03;
      lv.scale.setScalar(Math.max(0.001, ease(g / 0.25)));
      const s = g < 0.15 ? 0.001 : 0.15 + 0.85 * ease((g - 0.15) / 0.85);
      const sink = melt !== undefined && melt <= 12 ? soft(1 - melt / 12) : 0;
      const ripe = g >= 1;
      const breathe = ripe ? 1 + 0.03 * Math.sin(t * 1.5 + phase) * (1 - sink) : 1;
      body.scale.set(s * breathe * (1 + sink * 0.22), s * (2 - breathe) * (1 - sink * 0.55), s * breathe * (1 + sink * 0.22));
      body.position.y = -sink * 0.06;
      body.rotation.z = ripe ? Math.sin(t * 0.8 + phase) * 0.03 : 0;
      lv.rotation.y = Math.sin(t * 0.6 + phase) * 0.06;
    },
  };
};
