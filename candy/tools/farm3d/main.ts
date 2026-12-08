// Taffy Town 3D test, low poly and built for phones.
//
// How it stays cheap on a phone:
// - The models come from Blender (tools/models/lowpoly.py) as one ~21 KB file, with colours per face
//   and no textures, so they all share one material.
// - Each kind of model is drawn for the whole farm in one go (instancing). The farm is described as
//   a tree of invisible "parts"; every frame each part's position is copied into its kind's batch.
//   About 16 batches, however much land is open.
// - Sharpness drops automatically if the phone can't keep up. Add ?stats to see the numbers.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import glbUrl from '../../src/client/farm/field3d/candy.glb?url';

// ---------- sizes ----------
const S = 2; // one plot
const OWN_TOP = 0.32; // tilled soil sits a little higher than locked land
const LOCK_TOP = 0.24;
const BOTTOM = -0.6;
const ROW = S / 3; // three rows per plot
const GROW_MS = 15000;
const CAM_DIR = new THREE.Vector3(1, 0, 1).normalize(); // the camera sits on the diagonal
const FACE_CAM = Math.atan2(CAM_DIR.x, CAM_DIR.z); // turns +z toward the camera
const PITCH = THREE.MathUtils.degToRad(50);
const STATS = new URLSearchParams(location.search).has('stats');

// ---------- seeded random ----------
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (i: number, j: number) => (i * 73856093) ^ (j * 19349663);

// ---------- renderer, scene, light ----------
const MAX_DPR = Math.min(window.devicePixelRatio || 1, 2);
let dpr = MAX_DPR;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.body.prepend(renderer.domElement);

const SKY = new THREE.Color('#8fd6ff');
const scene = new THREE.Scene();
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 30, 55);
scene.add(new THREE.HemisphereLight('#f4fbff', '#7cc95a', 2.1));
const sun = new THREE.DirectionalLight('#fff3dc', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
const target = new THREE.Vector3(S / 2, 0, S / 2);
let dist = 15;
const DIST_MIN = 7;
const DIST_MAX = 24;

/** The one material: colours come from the models' faces, times each part's own tint. */
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
const WHITE = new THREE.Color('#ffffff');
const C = (hex: string) => new THREE.Color(hex);

// ---------- code-made low-poly pieces: soil tops, soil sides, meadow ----------
/** Gives every triangle one colour from pick(centerY), so the facets show. */
const paintFaces = (g: THREE.BufferGeometry, pick: (y: number) => THREE.Color): THREE.BufferGeometry => {
  const ng = g.index ? g.toNonIndexed() : g;
  const pos = ng.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let f = 0; f < pos.count; f += 3) {
    const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    const c = pick(y);
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (f + v) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ng.computeVertexNormals();
  return ng;
};
const vary = (base: THREE.Color, k: number, r: () => number) => base.clone().multiplyScalar(1 + (r() - 0.5) * 2 * k);

const tilledHeight = (x: number, z: number): number => {
  const edge = THREE.MathUtils.smoothstep(S / 2 - Math.max(Math.abs(x), Math.abs(z)), 0, 0.14);
  const ridge = 0.13 * Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * z) / ROW), 1.6) - 0.04;
  return ridge * edge;
};
const soilTop = (segX: number, segZ: number, h: (x: number, z: number) => number, base: string, seed: number, ridgeLight: boolean) => {
  const g = new THREE.PlaneGeometry(S - 0.05, S - 0.05, segX, segZ);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k);
    const z = p.getZ(k);
    const inner = Math.abs(x) < S / 2 - 0.1 && Math.abs(z) < S / 2 - 0.1;
    p.setY(k, h(x, z) + (inner ? Math.sin(x * 12.9898 + z * 78.233) * 0.018 : 0));
  }
  const r = rng(seed);
  const b = C(base);
  return paintFaces(g, (y) => vary(b, 0.06, r).multiplyScalar(ridgeLight ? 0.9 + Math.max(0, y) * 2.2 : 1));
};
const soilSide = (top: number, base: string, seed: number) => {
  const g = new THREE.BoxGeometry(S, top - 0.03 - BOTTOM, S).translate(0, (top - 0.03 + BOTTOM) / 2, 0);
  const r = rng(seed);
  return paintFaces(g, () => vary(C(base), 0.05, r));
};

// ---------- batches ----------
/** One kind of model for the whole farm, drawn in one go. Grows when it runs out of room. */
class Batch {
  mesh!: THREE.InstancedMesh;
  nodes: THREE.Object3D[] = [];
  private n = 0;
  private cap = 0;
  constructor(
    readonly geo: THREE.BufferGeometry,
    cap: number,
    private shadow = true,
  ) {
    this.build(cap);
  }
  private build(cap: number): void {
    const old = this.mesh as THREE.InstancedMesh | undefined;
    this.cap = cap;
    this.mesh = new THREE.InstancedMesh(this.geo, MAT, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, WHITE);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.shadow;
    this.mesh.receiveShadow = true;
    if (old) {
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      this.mesh.instanceColor!.array.set(old.instanceColor!.array);
      scene.remove(old);
      old.dispose();
    }
    scene.add(this.mesh);
  }
  begin(): void {
    this.n = 0;
  }
  push(o: THREE.Object3D, c: THREE.Color): void {
    if (this.n >= this.cap) this.build(this.cap * 2);
    this.mesh.setMatrixAt(this.n, o.matrixWorld);
    this.mesh.setColorAt(this.n, c);
    this.nodes[this.n] = o;
    this.n++;
  }
  end(): void {
    this.mesh.count = this.n;
    this.nodes.length = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.boundingSphere = null; // recomputed when tapped
  }
}

type Kind = 'ownTop' | 'ownSide' | 'lockTop' | 'lockSide' | 'crumb' | 'tuft' | 'sign' | 'leaf' | 'stick' | 'gum' | 'disc0' | 'disc1' | 'disc2' | 'disc3';
let B: Record<Kind, Batch>;

/** An invisible part of the farm that is drawn by its kind's batch. */
const part = (kind: Kind, color: THREE.Color = WHITE): THREE.Object3D => {
  const o = new THREE.Object3D();
  o.userData.kind = kind;
  o.userData.color = color;
  return o;
};

// ---------- plants ----------
type Crop = 'lollipop' | 'gumdrop';
type Plant = { root: THREE.Object3D; update: (g: number, t: number) => void };
const ease = (k: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(k, 0, 1), 3);
const GUMS = ['#ff2a3d', '#ff8a00', '#39d12f', '#a43dff', '#ffd400'].map(C);
const DISCS: Kind[] = ['disc0', 'disc1', 'disc2', 'disc3'];

const leaf = (angle: number, len: number, tilt: number): THREE.Object3D => {
  const o = part('leaf');
  o.scale.setScalar(len);
  o.position.y = 0.02;
  o.rotation.set(0, angle, tilt);
  return o;
};

const makeLollipop = (r: () => number, colour: number): Plant => {
  const root = new THREE.Object3D();
  const leaves = new THREE.Object3D();
  const a = r() * Math.PI;
  leaves.add(leaf(a, 0.2, 0.2), leaf(a + Math.PI, 0.2, 0.2));
  const stick = part('stick');
  const head = new THREE.Object3D();
  head.add(part(DISCS[colour % 4]!));
  head.rotation.y = FACE_CAM + (r() - 0.5) * 0.5;
  const top = new THREE.Object3D();
  top.add(stick, head);
  top.rotation.z = (r() - 0.5) * 0.12;
  root.add(leaves, top);
  const phase = r() * 6;
  return {
    root,
    update: (g, t) => {
      leaves.scale.setScalar(Math.max(0.001, ease(g / 0.2)));
      const h = 0.06 + 0.52 * ease((g - 0.12) / 0.88);
      stick.scale.y = h;
      const s = g < 0.12 ? 0.001 : 0.2 + 0.8 * ease((g - 0.25) / 0.75);
      head.scale.setScalar(s);
      head.position.y = h + 0.2 * s;
      const ripe = g >= 1;
      top.rotation.x = ripe ? Math.sin(t * 2.2 + phase) * 0.05 : 0;
      head.rotation.z = ripe ? Math.sin(t * 1.7 + phase) * 0.08 : 0;
    },
  };
};

const makeGumdrop = (r: () => number): Plant => {
  const root = new THREE.Object3D();
  const leaves = new THREE.Object3D();
  const a0 = r() * Math.PI;
  for (let k = 0; k < 4; k++) leaves.add(leaf(a0 + (k * Math.PI) / 2, 0.22, 0.15));
  const drops = new THREE.Object3D();
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + r();
    const m = part('gum', GUMS[Math.floor(r() * GUMS.length)]!);
    m.position.set(Math.cos(a) * 0.1, 0.03, Math.sin(a) * 0.1);
    m.rotation.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3);
    m.scale.setScalar(0.85 + r() * 0.3);
    drops.add(m);
  }
  root.add(leaves, drops);
  const phase = r() * 6;
  return {
    root,
    update: (g, t) => {
      leaves.scale.setScalar(Math.max(0.001, ease(g / 0.25)));
      drops.scale.setScalar(Math.max(0.001, g < 0.2 ? 0 : ease((g - 0.2) / 0.8)));
      drops.position.y = g >= 1 ? Math.abs(Math.sin(t * 2.4 + phase)) * 0.025 : 0;
    },
  };
};

// ---------- tiles ----------
type Tile = { i: number; j: number; open: boolean; node: THREE.Object3D; crop: Crop | null; planted: number; plants: Plant[]; plantNode: THREE.Object3D | null };
const tiles = new Map<string, Tile>();
const key = (i: number, j: number) => `${i},${j}`;
const farm = new THREE.Object3D(); // never drawn itself; its parts are

const OWN_CRUMBS = ['#4a210c', '#5b2a10', '#7c4221', '#94552c'].map(C);
const LOCK_CRUMBS = ['#86552c', '#9b6638', '#b98250', '#7b4a25'].map(C);
const GREENS = ['#4fc82e', '#6fe043', '#3fb922', '#86ec5c'].map(C);

const buildTile = (t: Tile): void => {
  farm.remove(t.node);
  const n = new THREE.Object3D();
  n.userData.tile = t;
  n.position.set(t.i * S, 0, t.j * S);
  const r = rng(hash(t.i, t.j));
  const top = t.open ? OWN_TOP : LOCK_TOP;
  n.add(part(t.open ? 'ownSide' : 'lockSide'));
  const surface = part(t.open ? 'ownTop' : 'lockTop');
  surface.position.y = top;
  n.add(surface);
  for (let k = 0; k < (t.open ? 16 : 10); k++) {
    const c = part('crumb', (t.open ? OWN_CRUMBS : LOCK_CRUMBS)[Math.floor(r() * 4)]!);
    const x = (r() - 0.5) * (S - 0.2);
    const z = (r() - 0.5) * (S - 0.2);
    const s = 0.03 + r() * r() * 0.05;
    c.position.set(x, top + (t.open ? tilledHeight(x, z) : 0) + s * 0.2, z);
    c.rotation.set(0, r() * 6, 0);
    c.scale.setScalar(s);
    n.add(c);
  }
  if (!t.open) {
    for (let k = 0; k < 4; k++) {
      const x = (r() - 0.5) * 1.5;
      const z = (r() - 0.5) * 1.5;
      if (Math.abs(x) < 0.4 && Math.abs(z) < 0.4) continue;
      const w = part('tuft', GREENS[Math.floor(r() * 4)]!);
      w.position.set(x, LOCK_TOP, z);
      w.scale.setScalar(0.6 + r() * 0.5);
      n.add(w);
    }
    const sign = part('sign');
    sign.position.y = LOCK_TOP;
    sign.rotation.y = FACE_CAM;
    n.add(sign);
  }
  t.node = n;
  t.plantNode = null;
  t.plants = [];
  farm.add(n);
};

const plantTile = (t: Tile, crop: Crop, planted: number): void => {
  if (t.plantNode) t.node.remove(t.plantNode);
  t.crop = crop;
  t.planted = planted;
  const pn = new THREE.Object3D();
  const r = rng(hash(t.i, t.j) + planted);
  t.plants = [];
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      const x = (a - 1) * ROW + (r() - 0.5) * 0.06;
      const z = (b - 1) * ROW;
      const p = crop === 'lollipop' ? makeLollipop(r, a + b * 2) : makeGumdrop(r);
      p.root.position.set(x, OWN_TOP + tilledHeight(x, z), z);
      pn.add(p.root);
      t.plants.push(p);
    }
  t.plantNode = pn;
  t.node.add(pn);
};

const addTile = (i: number, j: number, open: boolean): Tile => {
  const t: Tile = { i, j, open, node: new THREE.Object3D(), crop: null, planted: 0, plants: [], plantNode: null };
  tiles.set(key(i, j), t);
  buildTile(t);
  return t;
};

// ---------- little animations ----------
type Anim = { t0: number; dur: number; step: (k: number) => void; done?: () => void };
let anims: Anim[] = [];
const animate = (dur: number, step: (k: number) => void, done?: () => void) => anims.push({ t0: performance.now(), dur, step, done });
const backOut = (k: number) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);

/** Every open plot shows the locked land touching it (sides and corners); nothing further out. */
const refreshRing = (): void => {
  for (const t of [...tiles.values()]) {
    if (!t.open) continue;
    for (let di = -1; di <= 1; di++)
      for (let dj = -1; dj <= 1; dj++) {
        if (tiles.has(key(t.i + di, t.j + dj))) continue;
        const n = addTile(t.i + di, t.j + dj, false);
        n.node.position.y = -0.8;
        animate(450, (k) => (n.node.position.y = -0.8 * (1 - backOut(k))));
      }
  }
  refreshBounds();
  scatterGrass();
};

// ---------- meadow ----------
const meadow = new THREE.Mesh(
  (() => {
    const g = new THREE.PlaneGeometry(110, 110, 44, 44);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setZ(k, Math.abs((Math.sin(p.getX(k) * 12.9898 + p.getY(k) * 78.233) * 43758.5453) % 1) * 0.08);
    g.rotateX(-Math.PI / 2);
    const r = rng(21);
    const base = C('#63d63b');
    return paintFaces(g, () => GREENS[Math.floor(r() * 2)]!.clone().lerp(base, 0.6).multiplyScalar(0.95 + r() * 0.1));
  })(),
  MAT,
);
meadow.receiveShadow = true;
scene.add(meadow);
const TUFTS = 700;
let tufts: THREE.InstancedMesh;
const scatterGrass = (): void => {
  const r = rng(99);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  for (let k = 0; k < TUFTS; k++) {
    const x = cx + (r() - 0.5) * 30;
    const z = cz + (r() - 0.5) * 30;
    const onLand = [-0.15, 0, 0.15].some((dx) => [-0.15, 0, 0.15].some((dz) => tiles.has(key(Math.round((x + dx) / S), Math.round((z + dz) / S)))));
    const s = onLand ? 0.0001 : 0.8 + r() * 0.9;
    q.setFromAxisAngle(up, r() * 6);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
    tufts.setMatrixAt(k, m);
    tufts.setColorAt(k, GREENS[Math.floor(r() * 4)]!);
  }
  tufts.instanceMatrix.needsUpdate = true;
  tufts.instanceColor!.needsUpdate = true;
};

// ---------- camera limits ----------
const bounds = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
const refreshBounds = (): void => {
  const open = [...tiles.values()].filter((t) => t.open);
  bounds.minX = Math.min(...open.map((t) => t.i)) * S - S * 0.1;
  bounds.maxX = Math.max(...open.map((t) => t.i)) * S + S * 0.1;
  bounds.minZ = Math.min(...open.map((t) => t.j)) * S - S * 0.1;
  bounds.maxZ = Math.max(...open.map((t) => t.j)) * S + S * 0.1;
};
const placeCamera = (): void => {
  dist = THREE.MathUtils.clamp(dist, DIST_MIN, DIST_MAX);
  target.x = THREE.MathUtils.clamp(target.x, bounds.minX, bounds.maxX);
  target.z = THREE.MathUtils.clamp(target.z, bounds.minZ, bounds.maxZ);
  const h = Math.cos(PITCH) * dist;
  camera.position.set(target.x + CAM_DIR.x * h, target.y + Math.sin(PITCH) * dist, target.z + CAM_DIR.z * h);
  camera.lookAt(target);
  sun.position.set(target.x - 2, 14, target.z + 9); // from the front-left, so faces toward the camera are lit
  sun.target.position.copy(target);
};

// ---------- input ----------
const toastEl = document.getElementById('toast')!;
let toastTimer = 0;
const toast = (s: string) => {
  toastEl.textContent = s;
  toastEl.classList.add('on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('on'), 1400);
};

const ray = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -OWN_TOP);
const ndc = (x: number, y: number) => new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
const groundAt = (x: number, y: number): THREE.Vector3 | null => {
  ray.setFromCamera(ndc(x, y), camera);
  return ray.ray.intersectPlane(ground, new THREE.Vector3());
};

const pointers = new Map<number, { x: number; y: number }>();
let drag: { anchor: THREE.Vector3; sx: number; sy: number; t: number; moved: boolean } | null = null;
let pinch: { d0: number; dist0: number } | null = null;
const el = renderer.domElement;
const two = () => [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];

el.addEventListener('pointerdown', (e) => {
  el.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    const a = groundAt(e.clientX, e.clientY);
    drag = a ? { anchor: a, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false } : null;
  } else if (pointers.size === 2) {
    const [p, q] = two();
    pinch = { d0: Math.hypot(p.x - q.x, p.y - q.y), dist0: dist };
    drag = null;
  }
});
el.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [p, q] = two();
    dist = (pinch.dist0 * pinch.d0) / Math.max(20, Math.hypot(p.x - q.x, p.y - q.y));
    placeCamera();
    return;
  }
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (!drag.moved) return;
  const p = groundAt(e.clientX, e.clientY);
  if (!p) return;
  target.add(drag.anchor.clone().sub(p).setY(0));
  placeCamera();
});
const end = (e: PointerEvent) => {
  const wasTap = drag && !drag.moved && pointers.size === 1 && performance.now() - drag.t < 500;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (wasTap) tap(e.clientX, e.clientY);
  if (pointers.size === 0) drag = null;
};
el.addEventListener('pointerup', end);
el.addEventListener('pointercancel', end);
el.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    dist *= 1 + e.deltaY * 0.0012;
    placeCamera();
  },
  { passive: false },
);

/** Finds the plot under a finger: the nearest model hit, or else the soil under it. */
const tap = (x: number, y: number): void => {
  ray.setFromCamera(ndc(x, y), camera);
  const list = Object.values(B);
  const hits = ray.intersectObjects(
    list.map((b) => b.mesh),
    false,
  );
  for (const h of hits) {
    const batch = list.find((b) => b.mesh === h.object);
    let o: THREE.Object3D | null | undefined = h.instanceId !== undefined ? batch?.nodes[h.instanceId] : null;
    while (o && !o.userData.tile) o = o.parent;
    if (o) return tapTile(o.userData.tile as Tile);
  }
  const p = groundAt(x, y);
  const t = p && tiles.get(key(Math.round(p.x / S), Math.round(p.z / S)));
  if (t) tapTile(t);
};

let nextCrop: Crop = 'gumdrop';
const tapTile = (t: Tile): void => {
  const now = performance.now();
  if (!t.open) {
    t.open = true;
    buildTile(t);
    t.node.scale.y = 0.5;
    animate(420, (k) => (t.node.scale.y = 0.5 + 0.5 * backOut(k)));
    refreshRing();
    toast('New land opened');
    return;
  }
  if (!t.crop) {
    plantTile(t, nextCrop, now);
    nextCrop = nextCrop === 'lollipop' ? 'gumdrop' : 'lollipop';
    toast(`Planted ${t.crop === 'lollipop' ? 'lollipops' : 'gumdrops'}`);
    return;
  }
  const g = (now - t.planted) / GROW_MS;
  const pn = t.plantNode!;
  if (g < 1) {
    toast(`Growing · ${Math.round(g * 100)}%`);
    animate(300, (k) => (pn.rotation.y = Math.sin(k * Math.PI * 3) * 0.04 * (1 - k)));
    return;
  }
  t.crop = null;
  t.plants = [];
  t.plantNode = null;
  toast('Picked 9!');
  animate(
    450,
    (k) => {
      pn.position.y = k * 0.8;
      pn.scale.setScalar(Math.max(0.001, 1 - k));
    },
    () => t.node.remove(pn),
  );
};

// ---------- size, sharpness, stats ----------
const resize = (): void => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.fov = camera.aspect < 0.8 ? 38 : 30; // phones get a wider view so the land fits across
  camera.updateProjectionMatrix();
};
window.addEventListener('resize', resize);

const statsEl = STATS ? document.body.appendChild(document.createElement('div')) : null;
if (statsEl) statsEl.id = 'stats';
let frames = 0;
let windowStart = performance.now();
let lastFrame = performance.now();
let frameSum = 0;
let draws = 0;
let tris = 0;
let work = 0; // ms of JS per frame (updating and sending the farm), averaged
/** Lowers sharpness a step at a time if frames take too long (a slow phone), never below 1. */
const watchSpeed = (now: number): void => {
  const dt = now - lastFrame;
  lastFrame = now;
  // A gap this long means the page was hidden or paused, not that the phone is slow.
  if (dt > 120) return;
  frameSum += dt;
  frames++;
  if (now - windowStart < 1500 || frames < 30) return;
  const avg = frameSum / frames;
  if (avg > 22 && dpr > 1) {
    dpr = Math.max(1, dpr - 0.25);
    renderer.setPixelRatio(dpr);
    resize();
  }
  if (statsEl) statsEl.textContent = `${Math.round(1000 / avg)} fps · ${work.toFixed(1)} ms work · ${draws} draws · ${Math.round(tris / 1000)}k triangles · sharpness ${dpr}x`;
  frames = 0;
  frameSum = 0;
  windowStart = now;
};

// ---------- start ----------
const start = async (): Promise<void> => {
  const gltf = await new GLTFLoader().loadAsync(glbUrl);
  const geo = (name: string): THREE.BufferGeometry => {
    const m = gltf.scene.getObjectByName(name);
    if (!(m instanceof THREE.Mesh)) throw new Error(`model ${name} missing`);
    const g = (m.geometry as THREE.BufferGeometry).clone();
    g.computeVertexNormals();
    return g;
  };
  B = {
    ownTop: new Batch(soilTop(6, 12, tilledHeight, '#7b3f1d', 3, true), 32, false),
    ownSide: new Batch(soilSide(OWN_TOP, '#55290f', 4), 32, false),
    lockTop: new Batch(soilTop(5, 5, () => 0, '#cf8c50', 5, false), 32, false),
    lockSide: new Batch(soilSide(LOCK_TOP, '#a0653a', 6), 32, false),
    crumb: new Batch(geo('crumb'), 512),
    tuft: new Batch(geo('tuft'), 128),
    sign: new Batch(geo('sign'), 32),
    leaf: new Batch(geo('leaf'), 256),
    stick: new Batch(geo('stick'), 64),
    gum: new Batch(geo('gum'), 128),
    disc0: new Batch(geo('disc0'), 32),
    disc1: new Batch(geo('disc1'), 32),
    disc2: new Batch(geo('disc2'), 32),
    disc3: new Batch(geo('disc3'), 32),
  };
  tufts = new THREE.InstancedMesh(geo('tuft'), MAT, TUFTS);
  tufts.castShadow = true;
  tufts.receiveShadow = true;
  scene.add(tufts);

  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const)
    addTile(i, j, true);
  const now0 = performance.now();
  plantTile(tiles.get(key(0, 1))!, 'lollipop', now0 - GROW_MS); // ripe
  plantTile(tiles.get(key(1, 1))!, 'gumdrop', now0 - GROW_MS * 0.55); // growing
  plantTile(tiles.get(key(0, 0))!, 'lollipop', now0 - GROW_MS * 0.1); // just planted
  refreshRing();
  resize();
  placeCamera();
  document.body.classList.add('ready');
  loop();
};

const loop = (): void => {
  const now = performance.now();
  const t = now / 1000;
  anims = anims.filter((a) => {
    const k = Math.min(1, (now - a.t0) / a.dur);
    a.step(k);
    if (k >= 1) a.done?.();
    return k < 1;
  });
  for (const tile of tiles.values()) {
    if (!tile.crop) continue;
    const g = Math.min(1, (now - tile.planted) / GROW_MS);
    for (const p of tile.plants) p.update(g, t);
  }
  // copy every part into its batch
  farm.updateMatrixWorld(true);
  const list = Object.values(B);
  for (const b of list) b.begin();
  farm.traverseVisible((o) => {
    const kind = o.userData.kind as Kind | undefined;
    if (kind) B[kind].push(o, o.userData.color as THREE.Color);
  });
  for (const b of list) b.end();
  renderer.render(scene, camera);
  work = work * 0.95 + (performance.now() - now) * 0.05;
  draws = renderer.info.render.calls;
  tris = renderer.info.render.triangles;
  watchSpeed(now);
  requestAnimationFrame(loop);
};

void start();
