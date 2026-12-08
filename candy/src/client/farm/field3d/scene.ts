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
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CANDY, type CandyId } from '../../../shared/farm/candies';
import type { Farm, Plot } from '../../../shared/farm/rules';
import type { Models } from './models';
import { featuredLand } from '../util';
import { makeInventionPlant, makePlant, part, WHITE, type Kind, type Plant } from './plants';
import { Batch, LookBatch, type Look } from './batch';
import { lookOf, recipeKey } from './labstage';

const S = 2; // one plot
// A plot is a raised garden bed on the lawn: a timber box a little smaller than its square of land,
// so grass shows between beds and every bed reads as its own thing.
const BED = 1.78; // the timber frame, outside
const BOARD = 0.11; // how thick its boards are
const SOIL = BED - BOARD * 2; // the soil inside the frame
const OWN_TOP = 0.32; // the soil's height above the lawn
const LOT_TOP = 0.095; // the mown square of the lot for sale, just clear of the lawn
const ROW = S / 3; // three rows of plants per plot
const CAM_DIR = new THREE.Vector3(1, 0, 1).normalize(); // the camera sits on the diagonal
const FACE_CAM = Math.atan2(CAM_DIR.x, CAM_DIR.z);
const PITCH = THREE.MathUtils.degToRad(50);
const DIST_MIN = 6;
const HOME_AFTER_MS = 3500; // after the player moves the view, it glides back to show the whole farm
const TILE_MAX_PX = 176; // the most one plot's side may measure across the screen when the farm is framed
const DIST_MAX = 40;

const C = (hex: string) => new THREE.Color(hex);
const DRY = new THREE.Color(1.22, 1.1, 0.98); // sown, waiting for water: paler soil
const WET = new THREE.Color(0.78, 0.76, 0.8); // watered: darker soil
const OWN_CRUMBS = ['#4a210c', '#5b2a10', '#7c4221', '#94552c'].map(C);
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
  const edge = THREE.MathUtils.smoothstep(SOIL / 2 - Math.max(Math.abs(x), Math.abs(z)), 0, 0.12);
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

const soilTop = (segX: number, segZ: number, h: (x: number, z: number) => number, base: string, seed: number) => {
  const g = new THREE.PlaneGeometry(SOIL, SOIL, segX, segZ);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k);
    const z = p.getZ(k);
    const inner = Math.abs(x) < SOIL / 2 - 0.1 && Math.abs(z) < SOIL / 2 - 0.1;
    p.setY(k, h(x, z) + (inner ? Math.sin(x * 12.9898 + z * 78.233) * 0.014 : 0));
  }
  const r = rng(seed);
  const b = C(base);
  return paintFaces(g, (y) => vary(b, 0.035, r).multiplyScalar(0.9 + Math.max(0, y) * 2.2));
};
const wood = (g: THREE.BufferGeometry, hex: string, seed: number) => {
  const r = rng(seed);
  return paintFaces(g, () => vary(C(hex), 0.03, r));
};
/** The timber frame of a bed: a box of planks, a lighter rim of boards around the soil, a post at each corner. */
const bedFrame = (): THREE.BufferGeometry => {
  const h = OWN_TOP - 0.07;
  const rimH = 0.13;
  const rimY = OWN_TOP + 0.055 - rimH / 2;
  const e = BED / 2 - BOARD / 2;
  const post = OWN_TOP + 0.13;
  const pe = BED / 2 - 0.045;
  const parts = [
    wood(new THREE.BoxGeometry(BED - 0.05, h, BED - 0.05).translate(0, h / 2, 0), '#b06f36', 4),
    wood(new THREE.BoxGeometry(BED, rimH, BOARD).translate(0, rimY, e), '#e0a763', 5),
    wood(new THREE.BoxGeometry(BED, rimH, BOARD).translate(0, rimY, -e), '#e0a763', 6),
    wood(new THREE.BoxGeometry(BOARD, rimH, SOIL).translate(e, rimY, 0), '#e0a763', 7),
    wood(new THREE.BoxGeometry(BOARD, rimH, SOIL).translate(-e, rimY, 0), '#e0a763', 8),
    ...[1, -1].flatMap((sx) => [1, -1].map((sz) => wood(new THREE.BoxGeometry(0.17, post, 0.17).translate(sx * pe, post / 2, sz * pe), '#96592a', 9))),
  ];
  const g = mergeGeometries(parts);
  for (const q of parts) q.dispose();
  return g;
};
/** The lot for sale: a square of mown lawn (two greens in stripes, like a cut lawn). */
const lotLawn = (): THREE.BufferGeometry => {
  const g = new THREE.PlaneGeometry(S - 0.3, S - 0.3, 6, 1);
  g.rotateX(-Math.PI / 2);
  const ng = g.toNonIndexed();
  const pos = ng.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const a = C('#9af06a');
  const b = C('#84e254');
  for (let f = 0; f < pos.count; f += 3) {
    const x = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3;
    const c = Math.floor((x + S) / ((S - 0.3) / 6)) % 2 ? a : b;
    for (let v = 0; v < 3; v++) col.set([c.r, c.g, c.b], (f + v) * 3);
  }
  ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ng.computeVertexNormals();
  g.dispose();
  return ng;
};
/** Four stakes with a rope between them, marking out the lot for sale. */
const lotStakes = (): THREE.BufferGeometry => {
  const e = S / 2 - 0.16;
  const stake = 0.62;
  const ropeY = 0.46;
  const parts = [
    ...[1, -1].flatMap((sx) => [1, -1].flatMap((sz) => [
      wood(new THREE.BoxGeometry(0.11, stake, 0.11).translate(sx * e, stake / 2, sz * e), '#c98d4e', 11),
      wood(new THREE.BoxGeometry(0.15, 0.08, 0.15).translate(sx * e, stake, sz * e), '#e8473b', 12),
    ])),
    wood(new THREE.BoxGeometry(e * 2, 0.035, 0.035).translate(0, ropeY, e), '#fff3d6', 13),
    wood(new THREE.BoxGeometry(e * 2, 0.035, 0.035).translate(0, ropeY, -e), '#fff3d6', 14),
    wood(new THREE.BoxGeometry(0.035, 0.035, e * 2).translate(e, ropeY, 0), '#fff3d6', 15),
    wood(new THREE.BoxGeometry(0.035, 0.035, e * 2).translate(-e, ropeY, 0), '#fff3d6', 16),
  ];
  const g = mergeGeometries(parts);
  for (const q of parts) q.dispose();
  return g;
};

/** Growth 0..1 of a plot's crop right now. */
export const growth = (p: Plot, now: number): number => {
  if (p.stage !== 'growing' || p.readyAt === undefined) return 0;
  const grow = CANDY[p.candy].grow * 1000 * (p.fert ? 0.5 : 1);
  return THREE.MathUtils.clamp(1 - (p.readyAt - now) / grow, 0, 1);
};

type Tile = {
  x: number;
  y: number;
  open: boolean;
  node: THREE.Object3D;
  surface: THREE.Object3D;
  crop: { candy: CandyId; node: THREE.Object3D; plants: Plant[]; /** For the Candy of the Day: which recipe it was drawn from. */ recipe?: string } | null;
  /** Land you can buy: its mown square and stakes, shown only on the one lot that is for sale. */
  lot?: THREE.Object3D[];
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
  /** Batches for the Candy of the Day's parts, which carry their own two colours and pattern; made as needed. */
  private looks = new Map<Kind, LookBatch>();
  private owned: THREE.BufferGeometry[] = [];
  private tufts: THREE.InstancedMesh;
  private trees: THREE.InstancedMesh;
  private flowers: THREE.InstancedMesh;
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
  /** On the farm the view keeps clear of the controls around it (menu, top row, vans). */
  private framed = false;
  /** Extra room kept clear above the vans (px), while Granny is talking there. */
  private lane = 0;
  private built = true;
  private forSale: string | null = null;
  private meltedSeen = 0;
  /** Numbers for ?stats. */
  stats = { fps: 0, draws: 0, tris: 0, dpr: 1 };

  constructor(
    private box: HTMLElement,
    private overlay: HTMLElement,
    private models: Models,
    private now: () => number,
  ) {
    // A phone with few cores or little memory starts at 1.5x: a third less for the graphics chip to
    // draw each frame (measured), and still sharp on a small screen.
    const nav: Navigator & { deviceMemory?: number } = navigator;
    const weak = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
    this.maxDpr = Math.min(window.devicePixelRatio || 1, weak ? 1.5 : 2);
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
      ownTop: b(own(soilTop(6, 12, tilledHeight, '#6f3a1b', 3)), 16, false),
      ownSide: b(own(bedFrame()), 16),
      lockTop: b(own(lotLawn()), 4, false),
      lot: b(own(lotStakes()), 4),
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
      own(paintFaces(mg, () => GREENS[Math.floor(r() * 2)]!.clone().lerp(base, 0.9).multiplyScalar(0.985 + r() * 0.03))),
      this.mat,
    );
    meadow.receiveShadow = true;
    this.scene.add(meadow);
    this.tufts = new THREE.InstancedMesh(models.tuft, this.mat, 420);
    this.tufts.castShadow = true;
    this.tufts.receiveShadow = true;
    this.tufts.frustumCulled = false;
    this.scene.add(this.tufts);
    // Wild flowers in little clumps: small domes of colour in the grass.
    this.flowers = new THREE.InstancedMesh(models.gum, this.mat, 150);
    this.flowers.receiveShadow = true;
    this.flowers.frustumCulled = false;
    this.scene.add(this.flowers);
    this.trees = new THREE.InstancedMesh(models.tree, this.mat, 60);
    this.trees.castShadow = true;
    this.trees.receiveShadow = true;
    this.trees.frustumCulled = false;
    this.scene.add(this.trees);

    // When the window changes size the farm is framed again, so it never ends up cut off.
    // While a window is being resized this fires many times a frame: the new size is taken once, in the
    // next frame, together with the drawing (so the canvas is never cleared without being drawn again).
    this.ro = new ResizeObserver(() => {
      this.sizeDirty = true;
    });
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

    for (const [k, t] of this.tiles)
      if (!this.plotAt.has(k) && !frontier.has(k)) {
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
        }
      }
      const want = p.stage === 'empty' ? null : p.candy;
      // A plot of the Candy of the Day is drawn again when a new day brings a new candy.
      const recipe = want === 'special' && farm.cotd ? recipeKey(farm.cotd.recipe) : undefined;
      if (t.crop && (t.crop.candy !== want || t.crop.recipe !== recipe)) this.clearCrop(t, !first, melted);
      if (want && !t.crop) this.plant(t, p, i);
    }
    for (const k of frontier) {
      if (this.tiles.has(k)) continue;
      const [x, y] = k.split(',').map(Number) as [number, number];
      this.buildTile(x, y, false);
    }

    // The land around the beds is plain lawn. One lot is for sale: it is mown, staked out with a
    // rope, and carries the "New plot" sign (a label drawn by Field3D).
    const lot = sale && build ? featuredLand(farm) : null;
    const forSale = lot ? key(lot.x, lot.y) : null;
    if (forSale !== this.forSale) {
      this.forSale = forSale;
      changed = true;
      const t = forSale ? this.tiles.get(forSale) : undefined;
      if (t && !first) {
        const n = t.node;
        n.scale.y = 0.01;
        this.animate(520, (q) => (n.scale.y = Math.max(0.01, backOut(q))));
      }
    }
    for (const [k, t] of this.tiles) for (const o of t.lot ?? []) o.visible = k === forSale;

    this.anchors.clear();
    for (const t of this.tiles.values()) {
      // A bubble floats just over bare soil, or over the candy once something grows there.
      const p = t.open ? farm.plots[this.plotAt.get(key(t.x, t.y)) ?? -1] : undefined;
      const tall = p && p.stage === 'growing';
      this.anchors.set(key(t.x, t.y), new THREE.Vector3(t.x * S, t.open ? (tall ? 1.3 : 0.78) : 0.5, t.y * S));
      // The middle of the soil, for pointers that sit on the plot itself.
      this.anchors.set(`${key(t.x, t.y)},g`, new THREE.Vector3(t.x * S, t.open ? OWN_TOP : LOT_TOP, t.y * S));
    }

    if (changed) {
      this.refreshBounds(build);
      this.scatterGrass();
      // The first time the farm is framed where it stands; after that (a plot bought, a candy
      // unlocked, the lot for sale appearing) the view glides to show all of it again.
      if (first) this.fit(build);
      else this.glideToFit(700);
    }
  }

  private buildTile(x: number, y: number, open: boolean, old?: Tile): Tile {
    if (old) this.root.remove(old.node);
    const n = new THREE.Object3D();
    n.position.set(x * S, 0, y * S);
    const r = rng(hash(x, y));
    let surface: THREE.Object3D;
    let lot: THREE.Object3D[] | undefined;
    if (open) {
      n.add(part('ownSide'));
      surface = part('ownTop');
      surface.position.y = OWN_TOP;
      n.add(surface);
      for (let k = 0; k < 9; k++) {
        const c = part('crumb', OWN_CRUMBS[Math.floor(r() * 4)]);
        const px = (r() - 0.5) * (SOIL - 0.2);
        const pz = (r() - 0.5) * (SOIL - 0.2);
        const s = 0.03 + r() * r() * 0.045;
        c.position.set(px, OWN_TOP + tilledHeight(px, pz) + s * 0.2, pz);
        c.rotation.y = r() * 6;
        c.scale.setScalar(s);
        n.add(c);
      }
    } else {
      surface = part('lockTop');
      surface.position.y = LOT_TOP;
      surface.visible = false;
      const stakes = part('lot');
      stakes.visible = false;
      n.add(surface, stakes);
      lot = [surface, stakes];
    }
    const t: Tile = { x, y, open, node: n, surface, crop: null, lot };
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
        const cotd = this.farm?.cotd;
        const pl = p.candy === 'special' ? makeInventionPlant(cotd?.recipe.mix ?? ['lollipop'], lookOf(cotd?.recipe ?? { mix: ['lollipop'], colors: ['#ff4fa3', '#ffffff'], pattern: 'solid', name: [0, 0, 0] }), r, FACE_CAM) : makePlant(p.candy, r, FACE_CAM, a + b * 2);
        pl.root.position.set(x, OWN_TOP + tilledHeight(x, z), z);
        pl.root.scale.setScalar(1.2);
        node.add(pl.root);
        plants.push(pl);
      }
    t.node.add(node);
    t.crop = { candy: p.candy, node, plants, recipe: p.candy === 'special' && this.farm?.cotd ? recipeKey(this.farm.cotd.recipe) : undefined };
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
      const onLand = [-0.15, 0, 0.15].some((dx) =>
        [-0.15, 0, 0.15].some((dz) => {
          const k = key(Math.round((x + dx) / S), Math.round((z + dz) / S));
          return this.plotAt.has(k) || k === this.forSale;
        }),
      );
      const s = onLand ? 0.0001 : 0.8 + r() * 0.9;
      q.setFromAxisAngle(up, r() * 6);
      m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      this.tufts.setMatrixAt(k, m);
      this.tufts.setColorAt(k, GREENS[Math.floor(r() * 4)]!);
    }
    this.tufts.instanceMatrix.needsUpdate = true;
    this.tufts.instanceColor!.needsUpdate = true;

    // Flowers: clumps of three to five of one colour, off the land.
    const fr = rng(31);
    const petals = ['#ffffff', '#ffe066', '#ff9ec4', '#ffffff', '#c9a6ff'].map(C);
    let fk = 0;
    while (fk < this.flowers.count) {
      const gx = cx + (fr() - 0.5) * 30;
      const gz = cz + (fr() - 0.5) * 30;
      const colour = petals[Math.floor(fr() * petals.length)]!;
      const many = 3 + Math.floor(fr() * 3);
      for (let j = 0; j < many && fk < this.flowers.count; j++, fk++) {
        const x = gx + (fr() - 0.5) * 0.9;
        const z = gz + (fr() - 0.5) * 0.9;
        const k = key(Math.round(x / S), Math.round(z / S));
        const s = this.plotAt.has(k) || k === this.forSale ? 0.0001 : 0.5 + fr() * 0.35;
        q.setFromAxisAngle(up, fr() * 6);
        m.compose(new THREE.Vector3(x, 0.07, z), q, new THREE.Vector3(s, s * 0.8, s));
        this.flowers.setMatrixAt(fk, m);
        this.flowers.setColorAt(fk, colour);
      }
    }
    this.flowers.instanceMatrix.needsUpdate = true;
    this.flowers.instanceColor!.needsUpdate = true;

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
        const d = 5.5 + tr() * 10;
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

  /** The room the controls take at each edge of the screen (px): the farm is framed inside what is left. */
  private insets(): { l: number; r: number; t: number; b: number } {
    if (!this.framed) return { l: 0, r: 0, t: 50, b: 20 };
    // A short window (a phone held sideways): the menu sits in the top bar and the vans are smaller.
    if (this.h < 480 && this.w >= 520) return { l: 12, r: 12, t: 58, b: 98 + Math.min(this.lane, 30) };
    const narrow = this.w < 560;
    // The bottom keeps a lane clear above the vans' order tags, for hints and Granny's words.
    return { l: narrow ? 62 : 78, r: 12, t: 56, b: (narrow ? 158 : 182) + this.lane };
  }

  /** Frames the beds, and the lot for sale, so they sit whole between the menu, the top row and the vans. */
  private fit(build = true): void {
    this.built = build;
    const ps: { x: number; y: number }[] = [...(this.farm?.plots ?? [])];
    if (!ps.length) return;
    if (build && this.forSale) {
      const [x, y] = this.forSale.split(',').map(Number) as [number, number];
      ps.push({ x, y });
    }
    this.framed = build;
    this.resize();
    const i = this.insets();
    // The share of the screen (as half-widths in the camera's -1..1 space) the farm may fill.
    const roomX = ((this.w - i.l - i.r) / this.w) * 0.96;
    const roomY = ((this.h - i.t - i.b) / this.h) * (build ? 0.9 : 0.92);
    // Every bed's own corners (on the lawn, and at the height candy grows to), not the box around
    // them all: an L-shaped farm is framed by its real outline.
    const corners = ps.flatMap((p) =>
      [0, 1.25].flatMap((y) => [-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.Vector3(p.x * S + (sx * S) / 2, y, p.y * S + (sz * S) / 2)))),
    );
    this.dist = 12;
    this.target.set(0, 0, 0);
    for (const c of corners) this.target.add(c);
    this.target.divideScalar(corners.length).setY(0);
    this.bounds = { minX: -1e3, maxX: 1e3, minZ: -1e3, maxZ: 1e3 };
    const across = new THREE.Vector3(CAM_DIR.z, 0, -CAM_DIR.x); // screen right, on the ground
    const toward = new THREE.Vector3(CAM_DIR.x, 0, CAM_DIR.z); // toward the camera, on the ground
    // The size on screen shrinks about in step with distance, so a few corrections settle it; each
    // round also moves the view so what is seen sits in the middle (the far side looks smaller).
    for (let k = 0; k < 8; k++) {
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
      // On a big window a small farm is not blown up to fill it: a plot is never drawn wider than
      // about 250 px, so the farm keeps the look it has in the post's own window.
      const a0 = this.v.copy(this.target).project(this.camera).x;
      const a1 = this.v.copy(this.target).addScaledVector(across, S).project(this.camera).x;
      const tilePx = (Math.abs(a1 - a0) / 2) * this.w;
      const fill = Math.max((r - l) / 2 / roomX, (t - b) / 2 / roomY, tilePx / TILE_MAX_PX);
      this.dist = THREE.MathUtils.clamp(this.dist * fill, DIST_MIN, DIST_MAX);
      // How much ground one unit of the camera's -1..1 space covers at the target, about.
      const span = this.dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
      // The middle of the free room, in the camera's -1..1 space (the screen's middle is 0, 0).
      const cx = (i.l - i.r) / this.w;
      const cy = (i.b - i.t) / this.h;
      this.target.addScaledVector(across, ((l + r) / 2 - cx) * span * this.camera.aspect * 0.9);
      this.target.addScaledVector(toward, -((b + t) / 2 - cy) * (span / Math.sin(PITCH)) * 0.9);
    }
    this.refreshBounds(build);
    this.place();
  }

  /** Keeps more (or less) room clear above the vans, and glides the view to suit. */
  setLane(px: number): void {
    if (px === this.lane) return;
    this.lane = px;
    this.glideToFit(600);
  }

  /** Glides from wherever the view is to the framing that shows the whole farm. */
  private glideToFit(ms: number): void {
    if (!this.farm) return;
    const from = { d: this.dist, t: this.target.clone(), o: this.offset.clone() };
    this.fit(this.built);
    const to = { d: this.dist, t: this.target.clone(), o: this.offset.clone() };
    this.homeAt = 0;
    if (from.t.distanceTo(to.t) < 0.02 && Math.abs(from.d - to.d) < 0.02 && from.o.distanceTo(to.o) < 0.5) return;
    const token = ++this.viewAnim;
    const ease = (k: number) => 1 - Math.pow(1 - k, 3);
    // Start from where the view was (fit() has already jumped to the end).
    this.dist = from.d;
    this.target.copy(from.t);
    this.offset.copy(from.o);
    this.applyOffset();
    this.place();
    this.animate(ms, (k) => {
      // A finger took the land meanwhile: leave it be (it comes home again once it is let go).
      if (token !== this.viewAnim) return;
      const e = ease(k);
      this.dist = from.d + (to.d - from.d) * e;
      this.target.lerpVectors(from.t, to.t, e);
      this.offset.lerpVectors(from.o, to.o, e);
      this.applyOffset();
      this.place();
    });
  }
  private viewAnim = 0;
  /** When to bring the view home after the player has moved it (0 = it is home). */
  private homeAt = 0;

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
    // The controls cover the screen's edges unevenly (menu on the left, vans along the bottom), so the
    // middle of the farm is drawn in the middle of the room that is left, not of the screen.
    const i = this.insets();
    this.offset.set((i.r - i.l) / 2, (i.b - i.t) / 2);
    this.applyOffset();
  }
  private offset = new THREE.Vector2();
  private applyOffset(): void {
    this.camera.setViewOffset(this.w, this.h, Math.round(this.offset.x), Math.round(this.offset.y), this.w, this.h);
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
    this.moved();
  }
  /** The player moved or zoomed the view by hand. */
  private moved(): void {
    this.viewAnim++;
    this.homeAt = performance.now() + HOME_AFTER_MS;
  }
  /** Where the middle of plot (x, y) is on the page. */
  plotOnScreen(x: number, y: number): { x: number; y: number } {
    const r = this.box.getBoundingClientRect();
    this.v.set(x * S, OWN_TOP, y * S).project(this.camera);
    return { x: r.left + ((this.v.x + 1) / 2) * this.w, y: r.top + ((1 - this.v.y) / 2) * this.h };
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
    this.moved();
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
    // Only the lot that is for sale can be bought: a tap on plain lawn does nothing.
    return key(t.x, t.y) === this.forSale ? { frontier: { x: t.x, y: t.y } } : null;
  }

  // ---------------------------------------------------------------- frames

  private animate(dur: number, step: (k: number) => void, done?: () => void): void {
    this.anims.push({ t0: performance.now(), dur, step, done });
  }

  /** Set while the farm is hidden behind a full-screen panel (the Market, the Lab): nothing is drawn. */
  private paused = false;
  setPaused(on: boolean): void {
    this.paused = on;
    if (!on) this.poke(800);
  }
  private sizeDirty = false;
  private lastDraw = 0;
  private activeUntil = 0;
  /** Something is being touched or has just changed: draw at full speed for a moment. */
  poke(ms = 1500): void {
    this.activeUntil = Math.max(this.activeUntil, performance.now() + ms);
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const pnow = performance.now();
    if (this.paused) return;
    if (this.sizeDirty) {
      this.sizeDirty = false;
      const w = this.w;
      const h = this.h;
      this.resize();
      if (this.farm && (Math.abs(this.w - w) > 1 || Math.abs(this.h - h) > 1)) this.fit(this.built);
      this.poke(400);
    }
    // At rest (nothing touched, no camera move or pop) the farm only sways and grows: 30 frames a
    // second is plenty and halves the work. While it is being played it runs at full speed.
    const busy = this.anims.length > 0 || pnow < this.activeUntil;
    if (!busy && pnow - this.lastDraw < 31) return;
    this.lastDraw = pnow;
    if (this.homeAt && pnow >= this.homeAt && this.built) this.glideToFit(800);
    else if (this.homeAt && pnow >= this.homeAt) this.homeAt = 0;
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
    const list = [...Object.values(this.batches), ...this.looks.values()];
    for (const b of list) b.begin();
    this.root.traverseVisible((o) => {
      const kind = o.userData.kind as Kind | undefined;
      if (!kind) return;
      const look = o.userData.look as Look | undefined;
      if (look) this.lookBatch(kind).pushLook(o, look);
      else this.batches[kind].push(o, o.userData.color as THREE.Color);
    });
    for (const b of list) b.end();

    this.renderer.render(this.scene, this.camera);
    this.stats.draws = this.renderer.info.render.calls;
    this.stats.tris = this.renderer.info.render.triangles;
    this.placeLabels();
    // Speed is only judged while running at full speed (at rest, frames are skipped on purpose).
    if (busy) this.watchSpeed(pnow);
    else this.lastFrame = pnow;
  };

  /** Moves each label (an overlay child with data-a="x,y") to sit over its plot. */
  private placeLabels(): void {
    // Pulled back to show a big farm, the plots are small on screen: their bubbles shrink in step, so
    // they do not pile up. The sign on the lot for sale stays easy to read.
    const small = THREE.MathUtils.clamp(21 / this.dist, 0.62, 1);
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
      const k = el.dataset.keep !== undefined ? Math.max(small, 0.85) : small;
      el.style.transform = k < 0.995 ? `translate(${x}px, ${y}px) scale(${k.toFixed(3)})` : `translate(${x}px, ${y}px)`;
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

  private lookBatch(kind: Kind): LookBatch {
    let b = this.looks.get(kind);
    if (!b) {
      b = new LookBatch(this.scene, this.models[kind as keyof Models], 32);
      this.looks.set(kind, b);
    }
    return b;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const b of Object.values(this.batches)) b.dispose();
    for (const b of this.looks.values()) b.dispose();
    for (const g of this.owned) g.dispose();
    this.tufts.dispose();
    this.trees.dispose();
    this.flowers.dispose();
    this.mat.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
