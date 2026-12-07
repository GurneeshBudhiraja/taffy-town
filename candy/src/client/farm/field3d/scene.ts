// The farm in 3D: low poly, seen from a fixed angle, built for phones.
//
// - Every kind of model is drawn for the whole farm in one go (instancing): about 20 draws, however
//   much land is open. The farm is a tree of invisible parts; each frame their positions are copied
//   into their kind's batch.
// - One material for everything; colours come from the models' faces times each part's tint.
// - Sharpness steps down if the phone cannot keep up.
// - Labels (timers, prices, "+3") are ordinary page elements that this scene moves to sit over
//   their plot each frame; React decides what they say.
import * as THREE from 'three';
import { CANDY, type CandyId } from '../../../shared/farm/candies';
import type { Farm, Plot } from '../../../shared/farm/rules';
import type { Models } from './models';
import { featuredLand } from '../util';
import { makePlant, part, WHITE, type Kind, type Plant } from './plants';

const S = 2; // one plot
const OWN_TOP = 0.32; // tilled soil sits a little higher than locked land
const LOCK_TOP = 0.24;
const BOTTOM = -0.6;
const ROW = S / 3; // three rows of plants per plot
const CAM_DIR = new THREE.Vector3(1, 0, 1).normalize(); // the camera sits on the diagonal
const FACE_CAM = Math.atan2(CAM_DIR.x, CAM_DIR.z);
const PITCH = THREE.MathUtils.degToRad(50);
const DIST_MIN = 6;
const DIST_MAX = 26;

const C = (hex: string) => new THREE.Color(hex);
const DRY = new THREE.Color(1.22, 1.1, 0.98); // sown, waiting for water: paler soil
const WET = new THREE.Color(0.78, 0.76, 0.8); // watered: darker soil
const OWN_CRUMBS = ['#4a210c', '#5b2a10', '#7c4221', '#94552c'].map(C);
const LOCK_CRUMBS = ['#86552c', '#9b6638', '#b98250', '#7b4a25'].map(C);
const GREENS = ['#4fc82e', '#6fe043', '#3fb922', '#86ec5c'].map(C);

const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (i: number, j: number) => (i * 73856093) ^ (j * 19349663);
const key = (x: number, y: number) => `${x},${y}`;

const tilledHeight = (x: number, z: number): number => {
  const edge = THREE.MathUtils.smoothstep(S / 2 - Math.max(Math.abs(x), Math.abs(z)), 0, 0.14);
  return (0.13 * Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * z) / ROW), 1.6) - 0.04) * edge;
};

/** Gives every triangle one colour, so the facets show. */
const paintFaces = (g: THREE.BufferGeometry, pick: (y: number) => THREE.Color): THREE.BufferGeometry => {
  const ng = g.index ? g.toNonIndexed() : g;
  const pos = ng.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let f = 0; f < pos.count; f += 3) {
    const c = pick((pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3);
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (f + v) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ng.computeVertexNormals();
  return ng;
};
const vary = (base: THREE.Color, k: number, r: () => number) => base.clone().multiplyScalar(1 + (r() - 0.5) * 2 * k);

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

/** Growth 0..1 of a plot's crop right now. */
export const growth = (p: Plot, now: number): number => {
  if (p.stage !== 'growing' || p.readyAt === undefined) return 0;
  const grow = CANDY[p.candy].grow * 1000 * (p.fert ? 0.5 : 1);
  return THREE.MathUtils.clamp(1 - (p.readyAt - now) / grow, 0, 1);
};

/** One kind of model for the whole farm, drawn in one go. Grows when it runs out of room. */
class Batch {
  mesh!: THREE.InstancedMesh;
  nodes: THREE.Object3D[] = [];
  private n = 0;
  private cap = 0;
  constructor(
    private scene: THREE.Scene,
    private mat: THREE.Material,
    readonly geo: THREE.BufferGeometry,
    cap: number,
    private shadow = true,
  ) {
    this.build(cap);
  }
  private build(cap: number): void {
    const old = this.mesh as THREE.InstancedMesh | undefined;
    this.cap = cap;
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, WHITE);
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.shadow;
    this.mesh.receiveShadow = true;
    this.mesh.count = 0;
    if (old) {
      this.mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      this.mesh.instanceColor!.array.set(old.instanceColor!.array);
      this.scene.remove(old);
      old.dispose();
    }
    this.scene.add(this.mesh);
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
  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.dispose();
  }
}

type Tile = {
  x: number;
  y: number;
  open: boolean;
  node: THREE.Object3D;
  surface: THREE.Object3D;
  crop: { candy: CandyId; node: THREE.Object3D; plants: Plant[] } | null;
  /** Locked land on a corner: it rounds off the outline but cannot be bought yet, so it has no sign. */
  deco?: boolean;
  sign?: THREE.Object3D;
};

type Anim = { t0: number; dur: number; step: (k: number) => void; done?: () => void };
const backOut = (k: number) => 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2);

export type Hit = { plot: number } | { frontier: { x: number; y: number } };

export class FarmScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  private sun = new THREE.DirectionalLight('#fff3dc', 2.6);
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  private batches: Record<Kind, Batch>;
  private owned: THREE.BufferGeometry[] = [];
  private tufts: THREE.InstancedMesh;
  private trees: THREE.InstancedMesh;
  private root = new THREE.Object3D(); // never drawn itself; its parts are
  private tiles = new Map<string, Tile>();
  private plotAt = new Map<string, number>();
  private anims: Anim[] = [];
  private farm: Farm | null = null;
  private target = new THREE.Vector3();
  private dist = 15;
  private bounds = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -OWN_TOP);
  private panAnchor: THREE.Vector3 | null = null;
  private raf = 0;
  private ro: ResizeObserver;
  private w = 1;
  private h = 1;
  private dpr: number;
  private maxDpr: number;
  private frames = 0;
  private frameSum = 0;
  private lastFrame = performance.now();
  private windowStart = performance.now();
  private anchors = new Map<string, THREE.Vector3>();
  private v = new THREE.Vector3();
  /** How far up (share of the height) the farm's centre sits; the bottom panel covers the rest. */
  private lift = 0.06;
  /** On narrow screens the farm sits a little right of centre, clear of the menu column. */
  private shifted = false;
  private meltedSeen = 0;
  /** Numbers for ?stats. */
  stats = { fps: 0, draws: 0, tris: 0, dpr: 1 };

  constructor(
    private box: HTMLElement,
    private overlay: HTMLElement,
    models: Models,
    private now: () => number,
  ) {
    this.maxDpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = this.maxDpr;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    const cv = this.renderer.domElement;
    cv.style.position = 'absolute';
    cv.style.inset = '0';
    cv.style.width = '100%';
    cv.style.height = '100%';
    box.prepend(cv);

    const sky = C('#8fd6ff');
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 30, 55);
    this.scene.add(new THREE.HemisphereLight('#f4fbff', '#7cc95a', 2.1));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0006;
    Object.assign(this.sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
    this.scene.add(this.sun, this.sun.target);

    const own = (g: THREE.BufferGeometry) => (this.owned.push(g), g);
    const b = (g: THREE.BufferGeometry, cap: number, shadow = true) => new Batch(this.scene, this.mat, g, cap, shadow);
    this.batches = {
      ownTop: b(own(soilTop(6, 12, tilledHeight, '#7b3f1d', 3, true)), 16, false),
      ownSide: b(own(soilSide(OWN_TOP, '#55290f', 4)), 16, false),
      lockTop: b(own(soilTop(5, 5, () => 0, '#cf8c50', 5, false)), 16, false),
      lockSide: b(own(soilSide(LOCK_TOP, '#a0653a', 6)), 16, false),
      crumb: b(models.crumb, 512),
      tuft: b(models.tuft, 64),
      sign: b(models.sign, 16),
      leaf: b(models.leaf, 256),
      stick: b(models.stick, 64),
      gum: b(models.gum, 64),
      disc0: b(models.disc0, 16),
      disc1: b(models.disc1, 16),
      disc2: b(models.disc2, 16),
      disc3: b(models.disc3, 16),
      cane: b(models.cane, 16),
      bean: b(models.bean, 64),
      cotton: b(models.cotton, 16),
      kiss: b(models.kiss, 32),
      marsh: b(models.marsh, 32),
      licorice: b(models.licorice, 32),
      rock: b(models.rock, 16),
      apple: b(models.apple, 16),
      tree: b(models.tree, 4),
    };

    // The meadow: a faceted green ground with tufts of grass around the land.
    const mg = new THREE.PlaneGeometry(110, 110, 44, 44);
    const mp = mg.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < mp.count; k++) mp.setZ(k, Math.abs((Math.sin(mp.getX(k) * 12.9898 + mp.getY(k) * 78.233) * 43758.5453) % 1) * 0.08);
    mg.rotateX(-Math.PI / 2);
    const r = rng(21);
    const base = C('#63d63b');
    const meadow = new THREE.Mesh(
      own(paintFaces(mg, () => GREENS[Math.floor(r() * 2)]!.clone().lerp(base, 0.6).multiplyScalar(0.95 + r() * 0.1))),
      this.mat,
    );
    meadow.receiveShadow = true;
    this.scene.add(meadow);
    this.tufts = new THREE.InstancedMesh(models.tuft, this.mat, 600);
    this.tufts.castShadow = true;
    this.tufts.receiveShadow = true;
    this.tufts.frustumCulled = false;
    this.scene.add(this.tufts);
    this.trees = new THREE.InstancedMesh(models.tree, this.mat, 60);
    this.trees.castShadow = true;
    this.trees.receiveShadow = true;
    this.trees.frustumCulled = false;
    this.scene.add(this.trees);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(box);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------------------------------------------------------------- the farm

  /** Brings the scene in line with the farm: plots, the land you can buy (build), and crops. */
  setFarm(farm: Farm, build: boolean, sale = true): void {
    const first = this.farm === null;
    // A crop that disappears because candy melted sinks into the soil instead of flying up.
    const melted = !first && farm.stats.melted > this.meltedSeen;
    this.meltedSeen = farm.stats.melted;
    this.farm = farm;
    this.plotAt.clear();
    farm.plots.forEach((p, i) => this.plotAt.set(key(p.x, p.y), i));
    const frontier = new Set<string>();
    if (build)
      for (const p of farm.plots)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const k = key(p.x + dx, p.y + dy);
          if (!this.plotAt.has(k)) frontier.add(k);
        }

    // Corner land (touching a plot only at a corner) is drawn too, so the locked ring is a clean
    // outline instead of a jagged one.
    const deco = new Set<string>();
    if (build)
      for (const p of farm.plots)
        for (const [dx, dy] of [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
        ] as const) {
          const k = key(p.x + dx, p.y + dy);
          if (!this.plotAt.has(k) && !frontier.has(k)) deco.add(k);
        }

    for (const [k, t] of this.tiles)
      if ((!this.plotAt.has(k) && !frontier.has(k) && !deco.has(k)) || (t.deco && frontier.has(k))) {
        this.root.remove(t.node);
        this.tiles.delete(k);
      }

    let changed = first;
    for (const [k, i] of this.plotAt) {
      const p = farm.plots[i]!;
      let t = this.tiles.get(k);
      if (!t || !t.open) {
        const wasLocked = !!t;
        t = this.buildTile(p.x, p.y, true, t);
        changed = true;
        if (wasLocked) {
          const n = t.node;
          n.scale.y = 0.5;
          this.animate(420, (q) => (n.scale.y = 0.5 + 0.5 * backOut(q)));
          this.lookToward(p.x * S, p.y * S);
        }
      }
      const want = p.stage === 'empty' ? null : p.candy;
      if (t.crop && t.crop.candy !== want) this.clearCrop(t, !first, melted);
      if (want && !t.crop) this.plant(t, p, i);
    }
    for (const k of [...frontier, ...deco]) {
      if (this.tiles.has(k)) continue;
      const [x, y] = k.split(',').map(Number) as [number, number];
      const t = this.buildTile(x, y, false, undefined, deco.has(k));
      changed = true;
      if (!first) {
        const n = t.node;
        n.position.y = -0.8;
        this.animate(450, (q) => (n.position.y = -0.8 * (1 - backOut(q))));
      }
    }

    // Only one piece of land carries the "for sale" sign; the rest of the ring is plain locked soil.
    const forSale = sale ? featuredLand(farm) : null;
    // The wooden "New plot" sign is drawn over the land as a label (Field3D), big enough to read.
    for (const t of this.tiles.values()) if (t.sign) t.sign.visible = false;
    void forSale;

    this.anchors.clear();
    for (const t of this.tiles.values()) {
      this.anchors.set(key(t.x, t.y), new THREE.Vector3(t.x * S, t.open ? 1.4 : LOCK_TOP + 1.05, t.y * S));
      // The middle of the soil, for pointers that sit on the plot itself.
      this.anchors.set(`${key(t.x, t.y)},g`, new THREE.Vector3(t.x * S, t.open ? OWN_TOP : LOCK_TOP, t.y * S));
    }

    if (changed) {
      this.refreshBounds(build);
      this.scatterGrass();
      if (first) this.fit(build);
    }
  }

  private buildTile(x: number, y: number, open: boolean, old?: Tile, deco = false): Tile {
    if (old) this.root.remove(old.node);
    const n = new THREE.Object3D();
    n.position.set(x * S, 0, y * S);
    const r = rng(hash(x, y));
    const top = open ? OWN_TOP : LOCK_TOP;
    n.add(part(open ? 'ownSide' : 'lockSide'));
    const surface = part(open ? 'ownTop' : 'lockTop');
    surface.position.y = top;
    n.add(surface);
    for (let k = 0; k < (open ? 14 : 10); k++) {
      const c = part('crumb', (open ? OWN_CRUMBS : LOCK_CRUMBS)[Math.floor(r() * 4)]);
      const px = (r() - 0.5) * (S - 0.2);
      const pz = (r() - 0.5) * (S - 0.2);
      const s = 0.03 + r() * r() * 0.05;
      c.position.set(px, top + (open ? tilledHeight(px, pz) : 0) + s * 0.2, pz);
      c.rotation.y = r() * 6;
      c.scale.setScalar(s);
      n.add(c);
    }
    if (!open) {
      for (let k = 0; k < 4; k++) {
        const px = (r() - 0.5) * 1.5;
        const pz = (r() - 0.5) * 1.5;
        if (Math.abs(px) < 0.45 && Math.abs(pz) < 0.45) continue;
        const w = part('tuft', GREENS[Math.floor(r() * 4)]);
        w.position.set(px, LOCK_TOP, pz);
        w.scale.setScalar(0.6 + r() * 0.5);
        n.add(w);
      }
    }
    let sign: THREE.Object3D | undefined;
    if (!open && !deco) {
      sign = part('sign');
      sign.position.y = LOCK_TOP;
      sign.rotation.y = FACE_CAM;
      n.add(sign);
    }
    const t: Tile = { x, y, open, node: n, surface, crop: null, deco, sign };
    n.userData.tile = t;
    this.tiles.set(key(x, y), t);
    this.root.add(n);
    return t;
  }

  private plant(t: Tile, p: Plot, i: number): void {
    const node = new THREE.Object3D();
    const r = rng(hash(t.x, t.y) + i * 7919 + (this.farm?.stats.harvested ?? 0));
    const plants: Plant[] = [];
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++) {
        const x = (a - 1) * ROW + (r() - 0.5) * 0.06;
        const z = (b - 1) * ROW;
        const pl = makePlant(p.candy, r, FACE_CAM, a + b * 2);
        pl.root.position.set(x, OWN_TOP + tilledHeight(x, z), z);
        pl.root.scale.setScalar(1.2);
        node.add(pl.root);
        plants.push(pl);
      }
    t.node.add(node);
    t.crop = { candy: p.candy, node, plants };
  }

  /** Takes a crop away: picked crops fly up, melted ones sink into the soil. */
  private clearCrop(t: Tile, animate: boolean, sink = false): void {
    const crop = t.crop!;
    t.crop = null;
    if (!animate) {
      t.node.remove(crop.node);
      return;
    }
    if (sink) {
      this.animate(
        1600,
        (k) => {
          const e = k * k * (3 - 2 * k);
          crop.node.position.y = -0.35 * e;
          crop.node.scale.set(1 + 0.3 * e, Math.max(0.001, 1 - e), 1 + 0.3 * e);
        },
        () => t.node.remove(crop.node),
      );
      return;
    }
    this.animate(
      560,
      (k) => {
        const e = 1 - (1 - k) * (1 - k);
        crop.node.position.y = e * 0.8;
        crop.node.scale.setScalar(Math.max(0.001, 1 - k * k));
      },
      () => t.node.remove(crop.node),
    );
    this.burst(t, crop.candy);
  }

  /** A little burst of candy-coloured bits when a crop is picked. */
  private burst(t: Tile, candy: CandyId): void {
    const colour = new THREE.Color(CANDY[candy].color);
    const r = rng(Date.now() & 0xffff);
    const bits: { o: THREE.Object3D; vx: number; vy: number; vz: number }[] = [];
    for (let k = 0; k < 10; k++) {
      const o = part('crumb', colour.clone().offsetHSL(0, 0, (r() - 0.5) * 0.2));
      o.position.set(0, OWN_TOP + 0.4, 0);
      o.scale.setScalar(0.06 + r() * 0.04);
      const a = r() * Math.PI * 2;
      const sp = 1.2 + r() * 1.2;
      bits.push({ o, vx: Math.cos(a) * sp, vy: 2.6 + r() * 1.6, vz: Math.sin(a) * sp });
      t.node.add(o);
    }
    this.animate(
      700,
      (k) => {
        const s = k * 0.7;
        for (const b of bits) {
          b.o.position.set(b.vx * s, OWN_TOP + 0.4 + b.vy * s - 5 * s * s, b.vz * s);
          b.o.rotation.set(s * 9, s * 7, 0);
          b.o.scale.setScalar(Math.max(0.001, 0.09 * (1 - k)));
        }
      },
      () => bits.forEach((b) => t.node.remove(b.o)),
    );
  }

  private scatterGrass(): void {
    const r = rng(99);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const cx = (this.bounds.minX + this.bounds.maxX) / 2;
    const cz = (this.bounds.minZ + this.bounds.maxZ) / 2;
    const n = this.tufts.count;
    for (let k = 0; k < n; k++) {
      const x = cx + (r() - 0.5) * 32;
      const z = cz + (r() - 0.5) * 32;
      const onLand = [-0.15, 0, 0.15].some((dx) => [-0.15, 0, 0.15].some((dz) => this.tiles.has(key(Math.round((x + dx) / S), Math.round((z + dz) / S)))));
      const s = onLand ? 0.0001 : 0.8 + r() * 0.9;
      q.setFromAxisAngle(up, r() * 6);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      this.tufts.setMatrixAt(k, m);
      this.tufts.setColorAt(k, GREENS[Math.floor(r() * 4)]!);
    }
    this.tufts.instanceMatrix.needsUpdate = true;
    this.tufts.instanceColor!.needsUpdate = true;

    // Pines around the land, never on it or on the land next in line to buy (two tiles of room).
    const tr = rng(7);
    const near = (x: number, z: number) => {
      const gx = Math.round(x / S);
      const gz = Math.round(z / S);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (this.plotAt.has(key(gx + dx, gz + dz))) return true;
      return false;
    };
    for (let k = 0; k < this.trees.count; k++) {
      let x = 0;
      let z = 0;
      for (let tries = 0; tries < 12; tries++) {
        const a = tr() * Math.PI * 2;
        const d = 6.5 + tr() * 11;
        x = cx + Math.cos(a) * d;
        z = cz + Math.sin(a) * d;
        if (!near(x, z)) break;
      }
      const s = near(x, z) ? 0.0001 : 0.8 + tr() * 0.6;
      q.setFromAxisAngle(up, tr() * 6);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s * (0.9 + tr() * 0.3), s));
      this.trees.setMatrixAt(k, m);
    }
    this.trees.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- camera

  private refreshBounds(build: boolean): void {
    const ps = this.farm?.plots ?? [];
    if (!ps.length) return;
    // On the farm the view can move out until the locked land around the plots is in the middle.
    const m = build ? S : S * 0.1;
    this.bounds.minX = Math.min(...ps.map((p) => p.x)) * S - m;
    this.bounds.maxX = Math.max(...ps.map((p) => p.x)) * S + m;
    this.bounds.minZ = Math.min(...ps.map((p) => p.y)) * S - m;
    this.bounds.maxZ = Math.max(...ps.map((p) => p.y)) * S + m;
  }

  /** Frames the plots so they fill the screen between the top bar and the bottom panel. */
  private fit(build = true): void {
    const ps = this.farm?.plots ?? [];
    if (!ps.length) return;
    const x0 = Math.min(...ps.map((p) => p.x)) * S - S / 2;
    const x1 = Math.max(...ps.map((p) => p.x)) * S + S / 2;
    const z0 = Math.min(...ps.map((p) => p.y)) * S - S / 2;
    const z1 = Math.max(...ps.map((p) => p.y)) * S + S / 2;
    this.target.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    if (build !== this.shifted) {
      this.shifted = build;
      this.resize();
    }
    const corners = [new THREE.Vector3(x0, OWN_TOP, z0), new THREE.Vector3(x1, OWN_TOP, z0), new THREE.Vector3(x0, OWN_TOP, z1), new THREE.Vector3(x1, OWN_TOP, z1)];
    this.dist = 12;
    // The size on screen shrinks about in step with distance, so a few corrections settle it.
    for (let k = 0; k < 5; k++) {
      this.place();
      this.camera.updateMatrixWorld();
      let l = 1, r = -1, b = 1, t = -1;
      for (const c of corners) {
        this.v.copy(c).project(this.camera);
        l = Math.min(l, this.v.x);
        r = Math.max(r, this.v.x);
        b = Math.min(b, this.v.y);
        t = Math.max(t, this.v.y);
      }
      // The land shows as a diamond, so its left and right tips may run a little off the edges:
      // that way the soil, not the sky, fills the screen.
      // On the farm the tips may run off the edges (you can drag to them); in a Daily Rush the land
      // barely moves, so every plot must be on screen.
      const fill = build ? Math.max((r - l) / 2 / 1.12, (t - b) / 2 / 0.66) : Math.max((r - l) / 2 / 0.94, (t - b) / 2 / 0.6);
      this.dist = THREE.MathUtils.clamp(this.dist * fill, DIST_MIN, DIST_MAX);
    }
    this.place();
  }

  private place(): void {
    this.dist = THREE.MathUtils.clamp(this.dist, DIST_MIN, DIST_MAX * 2);
    const b = this.bounds;
    this.target.x = THREE.MathUtils.clamp(this.target.x, b.minX, b.maxX);
    this.target.z = THREE.MathUtils.clamp(this.target.z, b.minZ, b.maxZ);
    const hz = Math.cos(PITCH) * this.dist;
    this.camera.position.set(this.target.x + CAM_DIR.x * hz, Math.sin(PITCH) * this.dist, this.target.z + CAM_DIR.z * hz);
    this.camera.lookAt(this.target);
    this.sun.position.set(this.target.x - 2, 14, this.target.z + 9); // front-left: faces toward the camera are lit
    this.sun.target.position.copy(this.target);
  }

  private resize(): void {
    const r = this.box.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.fov = this.camera.aspect < 0.8 ? 38 : 30; // phones get a wider view so the land fits across
    // The bottom panel (basket, trucks, buttons) covers the lower part of the screen, so the middle of
    // the farm is drawn a little above the screen's centre. On a narrow screen the menu column covers
    // the left edge, so the farm also moves a little to the right.
    const shift = this.shifted && this.w < 560 ? -Math.round(this.w * 0.08) : 0;
    this.camera.setViewOffset(this.w, this.h, shift, this.h * this.lift, this.w, this.h);
    this.camera.updateProjectionMatrix();
  }

  private ndc(cx: number, cy: number): THREE.Vector2 {
    const r = this.box.getBoundingClientRect();
    return new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  }
  private groundAt(cx: number, cy: number): THREE.Vector3 | null {
    this.ray.setFromCamera(this.ndc(cx, cy), this.camera);
    return this.ray.ray.intersectPlane(this.ground, new THREE.Vector3());
  }

  panStart(cx: number, cy: number): void {
    this.panAnchor = this.groundAt(cx, cy);
  }
  panMove(cx: number, cy: number): void {
    if (!this.panAnchor) return;
    const p = this.groundAt(cx, cy);
    if (!p) return;
    this.target.add(this.panAnchor.clone().sub(p).setY(0));
    this.place();
  }
  /** Where the middle of plot (x, y) is on the page. */
  plotOnScreen(x: number, y: number): { x: number; y: number } {
    const r = this.box.getBoundingClientRect();
    this.v.set(x * S, OWN_TOP, y * S).project(this.camera);
    return { x: r.left + ((this.v.x + 1) / 2) * this.w, y: r.top + ((1 - this.v.y) / 2) * this.h };
  }
  /** Glides the camera part of the way toward a point (a newly bought plot), so it is in view. */
  private lookToward(x: number, z: number): void {
    const from = this.target.clone();
    const to = new THREE.Vector3((from.x + x) / 2, 0, (from.z + z) / 2);
    const ease = (k: number) => 1 - Math.pow(1 - k, 3);
    this.animate(700, (k) => {
      this.target.lerpVectors(from, to, ease(k));
      this.place();
    });
  }

  /** The opening move: start high and far, then settle on the farm. */
  glideIn(ms = 1300): void {
    const end = this.dist;
    const ease = (k: number) => 1 - Math.pow(1 - k, 3);
    this.dist = Math.min(DIST_MAX * 1.4, end * 1.9);
    this.place();
    this.animate(ms, (k) => {
      this.dist = end * (1.9 - 0.9 * ease(k));
      this.place();
    });
  }
  getZoom(): number {
    return this.dist;
  }
  setZoom(d: number): void {
    this.dist = THREE.MathUtils.clamp(d, DIST_MIN, DIST_MAX);
    this.place();
  }

  // ---------------------------------------------------------------- picking

  /** What is under a finger: a model (plants, signs) first, else the soil. */
  pick(cx: number, cy: number): Hit | null {
    this.ray.setFromCamera(this.ndc(cx, cy), this.camera);
    const list = Object.values(this.batches);
    for (const h of this.ray.intersectObjects(
      list.map((b) => b.mesh),
      false,
    )) {
      const batch = list.find((b) => b.mesh === h.object);
      let o: THREE.Object3D | null | undefined = h.instanceId !== undefined ? batch?.nodes[h.instanceId] : null;
      while (o && !o.userData.tile) o = o.parent;
      if (o) return this.hitFor(o.userData.tile as Tile);
    }
    return this.groundHit(cx, cy);
  }

  /** The soil under a finger only (used while swiping, so tall candy doesn't catch the finger). */
  groundHit(cx: number, cy: number): Hit | null {
    const p = this.groundAt(cx, cy);
    const t = p && this.tiles.get(key(Math.round(p.x / S), Math.round(p.z / S)));
    return t ? this.hitFor(t) : null;
  }

  private hitFor(t: Tile): Hit | null {
    const i = this.plotAt.get(key(t.x, t.y));
    if (i !== undefined) return { plot: i };
    return t.deco ? null : { frontier: { x: t.x, y: t.y } };
  }

  // ---------------------------------------------------------------- frames

  private animate(dur: number, step: (k: number) => void, done?: () => void): void {
    this.anims.push({ t0: performance.now(), dur, step, done });
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const pnow = performance.now();
    const now = this.now();
    const t = pnow / 1000;
    this.anims = this.anims.filter((a) => {
      const k = Math.min(1, (pnow - a.t0) / a.dur);
      a.step(k);
      if (k >= 1) a.done?.();
      return k < 1;
    });

    const f = this.farm;
    if (f)
      for (const [k, i] of this.plotAt) {
        const tile = this.tiles.get(k);
        const p = f.plots[i];
        if (!tile || !p) continue;
        tile.surface.userData.color = p.stage === 'dry' ? DRY : p.stage === 'growing' ? WET : WHITE;
        if (!tile.crop) continue;
        const g = growth(p, now);
        for (const pl of tile.crop.plants) pl.update(g, t, g >= 1 ? p.melt : undefined);
      }

    this.root.updateMatrixWorld(true);
    const list = Object.values(this.batches);
    for (const b of list) b.begin();
    this.root.traverseVisible((o) => {
      const kind = o.userData.kind as Kind | undefined;
      if (kind) this.batches[kind].push(o, o.userData.color as THREE.Color);
    });
    for (const b of list) b.end();

    this.renderer.render(this.scene, this.camera);
    this.stats.draws = this.renderer.info.render.calls;
    this.stats.tris = this.renderer.info.render.triangles;
    this.placeLabels();
    this.watchSpeed(pnow);
  };

  /** Moves each label (an overlay child with data-a="x,y") to sit over its plot. */
  private placeLabels(): void {
    for (const el of this.overlay.children) {
      if (!(el instanceof HTMLElement)) continue;
      const pos = this.anchors.get(el.dataset.a ?? '');
      if (!pos) {
        el.style.visibility = 'hidden';
        continue;
      }
      this.v.copy(pos).project(this.camera);
      el.style.visibility = this.v.z < 1 ? 'visible' : 'hidden';
      let x = ((this.v.x + 1) / 2) * this.w;
      let y = ((1 - this.v.y) / 2) * this.h;
      if (el.dataset.keep !== undefined) {
        // Signs that must stay readable are kept inside the screen, clear of the menu and the vans.
        const half = ((el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2;
        x = Math.min(this.w - half - 10, Math.max(half + 76, x));
        y = Math.min(this.h - 170, Math.max(110, y));
      }
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
  }

  /** Lowers sharpness a step at a time if frames take too long (a slow phone), never below 1. */
  private watchSpeed(pnow: number): void {
    const dt = pnow - this.lastFrame;
    this.lastFrame = pnow;
    if (dt > 120) return; // the page was hidden or paused, not slow
    this.frameSum += dt;
    this.frames++;
    if (pnow - this.windowStart < 1500 || this.frames < 30) return;
    const avg = this.frameSum / this.frames;
    if (avg > 22 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.resize();
    }
    this.stats.fps = Math.round(1000 / avg);
    this.stats.dpr = this.dpr;
    this.frames = 0;
    this.frameSum = 0;
    this.windowStart = pnow;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const b of Object.values(this.batches)) b.dispose();
    for (const g of this.owned) g.dispose();
    this.tufts.dispose();
    this.trees.dispose();
    this.mat.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
