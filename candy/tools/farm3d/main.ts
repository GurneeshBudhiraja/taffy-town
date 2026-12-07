// Candy Farm 3D test: one block of soil seen from an angle, locked land around it, and nothing past that.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ---------- sizes ----------
const S = 2; // one plot
const OWN_TOP = 0.32; // tilled soil sits a little higher than locked land
const LOCK_TOP = 0.24;
const BOTTOM = -0.6;
const ROW = S / 3; // three rows per plot
const GROW_MS = 15000;
const CAM_DIR = new THREE.Vector3(1, 0, 1).normalize(); // camera sits on the diagonal
const FACE_CAM = Math.atan2(CAM_DIR.x, CAM_DIR.z); // turns +z toward the camera
const PITCH = THREE.MathUtils.degToRad(50);
/** Two looks to compare: chunky low-poly (default) or the smoother, textured one (?look=polished). */
const LOW = new URLSearchParams(location.search).get('look') !== 'polished';

// ---------- seeded random ----------
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (i: number, j: number) => (i * 73856093) ^ (j * 19349663);

// ---------- renderer, scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const SKY = new THREE.Color('#8fd6ff');
const scene = new THREE.Scene();
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 34, 62);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

scene.add(new THREE.HemisphereLight('#dff3ff', '#5aa83a', 1.1));
const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
const target = new THREE.Vector3(S / 2, 0, S / 2);
let dist = 15;
const DIST_MIN = 7;
const DIST_MAX = 24;

// ---------- textures ----------
type Draw = (g: CanvasRenderingContext2D, n: number) => void;
const tex = (n: number, draw: Draw, srgb = true, repeat = 1): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  draw(c.getContext('2d')!, n);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
};

/** Crumbly soil: a base colour, thousands of crumbs, and (for tilled soil) shaded rows. */
const soilDraw =
  (base: string, dark: string, mid: string, light: string, rows: boolean, seed: number): Draw =>
  (g, n) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    if (rows) {
      for (let k = 0; k < 3; k++) {
        const y0 = (k / 3) * n;
        const grad = g.createLinearGradient(0, y0, 0, y0 + n / 3);
        // ridge tops (the band's middle) catch light; furrows between them are darker
        grad.addColorStop(0, 'rgba(30,10,0,0.22)');
        grad.addColorStop(0.5, 'rgba(255,220,170,0.08)');
        grad.addColorStop(1, 'rgba(30,10,0,0.22)');
        g.fillStyle = grad;
        g.fillRect(0, y0, n, n / 3);
      }
    }
    const cols = [dark, dark, mid, mid, mid, light];
    for (let k = 0; k < 5200; k++) {
      const x = r() * n;
      const y = r() * n;
      const s = 0.8 + r() * r() * 5;
      g.fillStyle = cols[Math.floor(r() * cols.length)]!;
      g.beginPath();
      g.ellipse(x, y, s, s * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2);
      g.fill();
      if (s > 3 && r() < 0.5) {
        g.fillStyle = 'rgba(255,225,180,0.35)';
        g.beginPath();
        g.ellipse(x - s * 0.3, y - s * 0.3, s * 0.35, s * 0.25, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
  };

const grassDraw: Draw = (g, n) => {
  const r = rng(11);
  g.fillStyle = '#58cf33';
  g.fillRect(0, 0, n, n);
  for (let k = 0; k < 2600; k++) {
    const x = r() * n;
    const y = r() * n;
    const l = 3 + r() * 6;
    g.strokeStyle = ['#46bd26', '#6ddc44', '#7fe656', '#4fc72c'][Math.floor(r() * 4)]!;
    g.lineWidth = 1 + r() * 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 3, y - l);
    g.stroke();
  }
};

const swirlTex = (color: string): THREE.CanvasTexture =>
  tex(256, (g, n) => {
    const img = g.createImageData(n, n);
    const c = new THREE.Color(color);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const dx = (x - n / 2) / (n / 2);
        const dy = (y - n / 2) / (n / 2);
        const rad = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        let v = (a / (2 * Math.PI)) * 2 + rad * 2.4;
        v -= Math.floor(v);
        const s = 0.5 + 0.5 * Math.cos(v * 2 * Math.PI);
        const k = THREE.MathUtils.clamp((s - 0.5) * 5 + 0.5, 0, 1);
        const edge = rad > 0.9 ? 0.85 : 1;
        const i = (y * n + x) * 4;
        img.data[i] = (255 * (1 - k) + c.r * 255 * k) * edge;
        img.data[i + 1] = (250 * (1 - k) + c.g * 255 * k) * edge;
        img.data[i + 2] = (245 * (1 - k) + c.b * 255 * k) * edge;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  });

const sugarTex = tex(
  128,
  (g, n) => {
    const r = rng(5);
    g.fillStyle = '#808080';
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 1800; k++) {
      const v = Math.floor(r() * 255);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(r() * n, r() * n, 1 + r() * 2, 1 + r() * 2);
    }
  },
  false,
  3,
);

// ---------- materials ----------
const ownTex = tex(512, soilDraw('#6a3519', '#4a210c', '#7c4221', '#9a5a2f', true, 3));
const lockTex = tex(512, soilDraw('#a5703f', '#86552c', '#b17c49', '#c99a62', false, 4));
const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });
const pinwheel = (color: string): THREE.CanvasTexture =>
  tex(128, (g, n) => {
    g.fillStyle = '#fffaf2';
    g.fillRect(0, 0, n, n);
    g.fillStyle = color;
    for (let k = 0; k < 10; k += 2) {
      g.beginPath();
      g.moveTo(n / 2, n / 2);
      g.arc(n / 2, n / 2, n, (k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2);
      g.fill();
    }
  });
const MAT_LOW = {
  own: flat('#7b3f1d', { roughness: 1 }),
  lock: flat('#cf8c50', { roughness: 1 }),
  ownSide: flat('#55290f', { roughness: 1 }),
  lockSide: flat('#a0653a', { roughness: 1 }),
  crumb: flat('#ffffff', { roughness: 1 }),
  grass: flat('#63d63b', { roughness: 1 }),
  blade: flat('#ffffff'),
  leaf: flat('#2fd35e', { roughness: 0.6 }),
  stick: flat('#fffaf0'),
  post: flat('#c98a4b'),
  board: flat('#fff4e0'),
  gold: flat('#ffc531', { metalness: 0.4, roughness: 0.45 }),
};
const MAT_POLISHED = {
  own: new THREE.MeshStandardMaterial({ map: ownTex, bumpMap: ownTex, bumpScale: 1.2, roughness: 0.95 }),
  lock: new THREE.MeshStandardMaterial({ map: lockTex, bumpMap: lockTex, bumpScale: 1.6, roughness: 0.95 }),
  ownSide: new THREE.MeshStandardMaterial({ color: '#4d250f', roughness: 0.95 }),
  lockSide: new THREE.MeshStandardMaterial({ color: '#7a4c27', roughness: 0.95 }),
  crumb: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
  grass: new THREE.MeshStandardMaterial({ map: tex(256, grassDraw, true, 70), roughness: 0.9 }),
  blade: new THREE.MeshStandardMaterial({ color: '#5fd83a', roughness: 0.6 }),
  leaf: new THREE.MeshPhysicalMaterial({ color: '#2fd35e', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0.4, sheenColor: new THREE.Color('#c9ffd8') }),
  stick: new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.55 }),
  post: new THREE.MeshStandardMaterial({ color: '#c98a4b', roughness: 0.7 }),
  board: new THREE.MeshStandardMaterial({ color: '#fff4e0', roughness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: '#ffc531', metalness: 1, roughness: 0.25 }),
};
const MAT = LOW ? MAT_LOW : MAT_POLISHED;
const LOLLI = ['#ff3d8b', '#14c4d6', '#ffa114', '#9b5cff'].map((c) => {
  if (LOW) {
    const cap = new THREE.MeshStandardMaterial({ map: pinwheel(c), flatShading: true, roughness: 0.5 });
    return [flat(c, { roughness: 0.5 }), cap, cap];
  }
  const swirl = swirlTex(c);
  const cap = new THREE.MeshPhysicalMaterial({ map: swirl, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  const side = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
  return [side, cap, cap];
});
const GUM = ['#ff2a3d', '#ff8a00', '#39d12f', '#a43dff', '#ffd400'].map((c) =>
  LOW
    ? flat(c, { roughness: 0.55 })
    : new THREE.MeshPhysicalMaterial({
      color: c,
      roughness: 0.45,
      bumpMap: sugarTex,
      bumpScale: 3,
      sheen: 1,
      sheenColor: new THREE.Color('#ffffff'),
      sheenRoughness: 0.35,
      clearcoat: 0.3,
      clearcoatRoughness: 0.4,
    }),
);

// ---------- geometry ----------
const tilledHeight = (x: number, z: number): number => {
  const edge = THREE.MathUtils.smoothstep(S / 2 - Math.max(Math.abs(x), Math.abs(z)), 0, 0.14);
  const ridge = (LOW ? 0.13 : 0.06) * Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * z) / ROW), 1.6) - (LOW ? 0.04 : 0.02);
  const n = 0.004 * Math.sin(x * 9.3 + z * 2.1) + 0.003 * Math.sin(x * 17.7 - z * 13.3);
  return (ridge + n) * edge;
};
const lockedHeight = (x: number, z: number): number => {
  const edge = THREE.MathUtils.smoothstep(S / 2 - Math.max(Math.abs(x), Math.abs(z)), 0, 0.14);
  return (0.012 * Math.sin(x * 4.1 + z * 2.3) + 0.01 * Math.sin(x * 9.7 - z * 8.1)) * edge;
};
const topGeo = (h: (x: number, z: number) => number): THREE.BufferGeometry => {
  const g = LOW ? new THREE.PlaneGeometry(S - 0.05, S - 0.05, 6, 12) : new THREE.PlaneGeometry(S - 0.05, S - 0.05, 48, 48);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k);
    const z = p.getZ(k);
    // low poly: knock inner points about a little so the facets catch the light
    const inner = Math.abs(x) < S / 2 - 0.1 && Math.abs(z) < S / 2 - 0.1;
    const j = LOW && inner ? Math.sin(x * 12.9898 + z * 78.233) * 0.018 : 0;
    p.setY(k, h(x, z) + j);
  }
  g.computeVertexNormals();
  return g;
};
const GEO = {
  ownTop: topGeo(tilledHeight),
  lockTop: topGeo(lockedHeight),
  ownBody: new THREE.BoxGeometry(S, OWN_TOP - 0.03 - BOTTOM, S).translate(0, (OWN_TOP - 0.03 + BOTTOM) / 2, 0),
  lockBody: new THREE.BoxGeometry(S, LOCK_TOP - 0.03 - BOTTOM, S).translate(0, (LOCK_TOP - 0.03 + BOTTOM) / 2, 0),
  crumb: new THREE.IcosahedronGeometry(1, 0),
  blade: (() => {
    const parts = [0, 1, 2].map((k) => {
      const c = new THREE.ConeGeometry(0.035, 0.28, 4);
      c.translate(0, 0.14, 0);
      c.rotateZ((k - 1) * 0.35);
      c.rotateY(k * 2.1);
      return c;
    });
    return mergeAll(parts);
  })(),
  leaf: LOW ? new THREE.SphereGeometry(1, 5, 3) : new THREE.SphereGeometry(1, 16, 10),
  stick: new THREE.CylinderGeometry(0.022, 0.022, 1, LOW ? 5 : 8).translate(0, 0.5, 0),
  disc: new THREE.CylinderGeometry(0.21, 0.21, 0.075, LOW ? 10 : 40).rotateX(Math.PI / 2),
  gum: (() => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
    const steps = LOW ? 4 : 16;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      pts.push(new THREE.Vector2(0.13 * Math.pow(1 - Math.pow(t, 2.2), 0.55) * (1 - 0.12 * t) + 0.0001, 0.16 * t));
    }
    return new THREE.LatheGeometry(pts, LOW ? 7 : 32);
  })(),
};

function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // A tiny merge for non-indexed copies of the same layout.
  const flat = geos.map((g) => g.toNonIndexed());
  const total = flat.reduce((s, g) => s + g.attributes.position!.count, 0);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const arr = new Float32Array(total * 3);
    let o = 0;
    for (const g of flat) {
      arr.set(g.attributes[name]!.array as Float32Array, o);
      o += g.attributes[name]!.array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  return out;
}

const shadowed = <T extends THREE.Object3D>(o: T, cast = true): T => {
  o.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.castShadow = cast;
      m.receiveShadow = true;
    }
  });
  return o;
};

// ---------- plants ----------
type Crop = 'lollipop' | 'gumdrop';
type Plant = { root: THREE.Group; update: (g: number, t: number) => void };

const jellyLeaf = (angle: number, len: number, wid: number, tilt: number): THREE.Mesh => {
  const m = new THREE.Mesh(GEO.leaf, MAT.leaf);
  m.scale.set(len / 2, wid * 0.22, wid / 2);
  m.position.set((Math.cos(angle) * len) / 2, 0.03, (-Math.sin(angle) * len) / 2);
  m.rotation.set(0, angle, tilt);
  return m;
};

const ease = (k: number) => 1 - Math.pow(1 - THREE.MathUtils.clamp(k, 0, 1), 3);

const makeLollipop = (r: () => number, colour: number): Plant => {
  const root = new THREE.Group();
  const leaves = new THREE.Group();
  const a = r() * Math.PI;
  leaves.add(jellyLeaf(a, 0.2, 0.09, 0.15), jellyLeaf(a + Math.PI, 0.2, 0.09, 0.15));
  const stick = new THREE.Mesh(GEO.stick, MAT.stick);
  const disc = new THREE.Mesh(GEO.disc, LOLLI[colour % LOLLI.length]);
  const head = new THREE.Group();
  head.add(disc);
  head.rotation.y = FACE_CAM + (r() - 0.5) * 0.5;
  const lean = (r() - 0.5) * 0.12;
  const top = new THREE.Group();
  top.add(stick, head);
  top.rotation.z = lean;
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
  const root = new THREE.Group();
  const leaves = new THREE.Group();
  const a0 = r() * Math.PI;
  for (let k = 0; k < 4; k++) leaves.add(jellyLeaf(a0 + (k * Math.PI) / 2, 0.22, 0.1, 0.12));
  const drops = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + r();
    const m = new THREE.Mesh(GEO.gum, GUM[Math.floor(r() * GUM.length)]);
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
      const s = g < 0.2 ? 0.001 : ease((g - 0.2) / 0.8);
      drops.scale.setScalar(Math.max(0.001, s));
      drops.position.y = g >= 1 ? Math.abs(Math.sin(t * 2.4 + phase)) * 0.025 : 0;
    },
  };
};

// ---------- tiles ----------
type Tile = {
  i: number;
  j: number;
  open: boolean;
  group: THREE.Group;
  pick: THREE.Mesh;
  crop: Crop | null;
  planted: number;
  plants: Plant[];
  plantGroup: THREE.Group | null;
};
const tiles = new Map<string, Tile>();
const key = (i: number, j: number) => `${i},${j}`;
const world = new THREE.Group();
scene.add(world);

const crumbs = (r: () => number, top: number, h: (x: number, z: number) => number, count: number, palette: string[]): THREE.InstancedMesh => {
  const im = new THREE.InstancedMesh(GEO.crumb, MAT.crumb, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const x = (r() - 0.5) * (S - 0.15);
    const z = (r() - 0.5) * (S - 0.15);
    const s = LOW ? 0.03 + r() * r() * 0.05 : 0.015 + r() * r() * 0.04;
    q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
    m.compose(new THREE.Vector3(x, top + h(x, z) + s * 0.3, z), q, new THREE.Vector3(s, s * (0.6 + r() * 0.4), s));
    im.setMatrixAt(k, m);
    im.setColorAt(k, c.set(palette[Math.floor(r() * palette.length)]!));
  }
  return im;
};

const lockSign = (): THREE.Group => {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.62, LOW ? 5 : 10), MAT.post);
  post.position.y = 0.31;
  const board = new THREE.Mesh(LOW ? new THREE.BoxGeometry(0.56, 0.4, 0.07) : new RoundedBoxGeometry(0.56, 0.4, 0.07, 3, 0.04), MAT.board);
  board.position.y = 0.68;
  const body = new THREE.Mesh(LOW ? new THREE.BoxGeometry(0.22, 0.17, 0.09) : new RoundedBoxGeometry(0.22, 0.17, 0.09, 3, 0.035), MAT.gold);
  body.position.set(0, 0.64, 0.07);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.02, LOW ? 4 : 8, LOW ? 5 : 18, Math.PI), MAT.gold);
  shackle.position.set(0, 0.725, 0.07);
  g.add(post, board, body, shackle);
  g.rotation.y = FACE_CAM;
  return shadowed(g);
};

const buildTile = (t: Tile): void => {
  if (t.group.parent) world.remove(t.group);
  const g = new THREE.Group();
  g.position.set(t.i * S, 0, t.j * S);
  const r = rng(hash(t.i, t.j));
  if (t.open) {
    g.add(shadowed(new THREE.Mesh(GEO.ownBody, MAT.ownSide), false));
    const top = new THREE.Mesh(GEO.ownTop, MAT.own);
    top.position.y = OWN_TOP;
    top.receiveShadow = true;
    g.add(top);
    g.add(shadowed(crumbs(r, OWN_TOP, tilledHeight, LOW ? 16 : 70, ['#4a210c', '#5b2a10', '#7c4221', '#94552c'])));
    t.pick = top;
    t.plantGroup = null;
    t.plants = [];
  } else {
    g.add(shadowed(new THREE.Mesh(GEO.lockBody, MAT.lockSide), false));
    const top = new THREE.Mesh(GEO.lockTop, MAT.lock);
    top.position.y = LOCK_TOP;
    top.receiveShadow = true;
    g.add(top);
    g.add(shadowed(crumbs(r, LOCK_TOP, lockedHeight, LOW ? 10 : 40, ['#86552c', '#9b6638', '#b98250', '#7b4a25'])));
    // a few weeds
    const weeds = new THREE.InstancedMesh(GEO.blade, MAT.blade, 4);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 4; k++) {
      const x = (r() - 0.5) * 1.5;
      const z = (r() - 0.5) * 1.5;
      const far = Math.abs(x) > 0.4 || Math.abs(z) > 0.4;
      m.compose(new THREE.Vector3(x, LOCK_TOP, z), new THREE.Quaternion(), new THREE.Vector3().setScalar(far ? 0.6 + r() * 0.5 : 0.001));
      weeds.setMatrixAt(k, m);
      weeds.setColorAt(k, new THREE.Color(LOW ? '#4fc82e' : '#ffffff'));
    }
    g.add(shadowed(weeds));
    const sign = lockSign();
    sign.position.set(0, LOCK_TOP, 0);
    g.add(sign);
    t.pick = top;
  }
  t.pick.userData.tile = t;
  t.group = g;
  world.add(g);
};

const plantTile = (t: Tile, crop: Crop, planted: number): void => {
  if (t.plantGroup) t.group.remove(t.plantGroup);
  t.crop = crop;
  t.planted = planted;
  const pg = new THREE.Group();
  const r = rng(hash(t.i, t.j) + planted);
  t.plants = [];
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 3; b++) {
      const x = (a - 1) * ROW + (r() - 0.5) * 0.06;
      const z = (b - 1) * ROW;
      const p = crop === 'lollipop' ? makeLollipop(r, a + b * 2) : makeGumdrop(r);
      p.root.position.set(x, OWN_TOP + tilledHeight(x, z), z);
      pg.add(shadowed(p.root));
      t.plants.push(p);
    }
  t.plantGroup = pg;
  t.group.add(pg);
};

const addTile = (i: number, j: number, open: boolean): Tile => {
  const t: Tile = { i, j, open, group: new THREE.Group(), pick: new THREE.Mesh(), crop: null, planted: 0, plants: [], plantGroup: null };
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
        n.group.position.y = -0.8;
        animate(450, (k) => (n.group.position.y = -0.8 * (1 - backOut(k))));
      }
  }
  refreshBounds();
  scatterGrass();
};

// ---------- meadow ----------
const meadowGeo = LOW ? new THREE.PlaneGeometry(120, 120, 90, 90) : new THREE.PlaneGeometry(240, 240);
if (LOW) {
  const p = meadowGeo.attributes.position as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) p.setZ(k, (Math.sin(p.getX(k) * 12.9898 + p.getY(k) * 78.233) * 43758.5453 % 1) * 0.07);
}
const meadow = new THREE.Mesh(meadowGeo, MAT.grass);
meadow.rotation.x = -Math.PI / 2;
meadow.receiveShadow = true;
scene.add(meadow);
const TUFTS = 1600;
const tufts = new THREE.InstancedMesh(GEO.blade, MAT.blade, TUFTS);
tufts.castShadow = true;
tufts.receiveShadow = true;
scene.add(tufts);
const scatterGrass = (): void => {
  const r = rng(99);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  for (let k = 0; k < TUFTS; k++) {
    const x = cx + (r() - 0.5) * 34;
    const z = cz + (r() - 0.5) * 34;
    const onLand = [-0.15, 0, 0.15].some((dx) => [-0.15, 0, 0.15].some((dz) => tiles.has(key(Math.round((x + dx) / S), Math.round((z + dz) / S)))));
    const s = onLand ? 0.0001 : 0.7 + r() * 0.8;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
    tufts.setMatrixAt(k, m);
    tufts.setColorAt(k, c.set(['#4fc82e', '#6fe043', '#3fb922', '#86ec5c'][Math.floor(r() * 4)]!));
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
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
const clampTarget = (): void => {
  target.x = THREE.MathUtils.clamp(target.x, bounds.minX, bounds.maxX);
  target.z = THREE.MathUtils.clamp(target.z, bounds.minZ, bounds.maxZ);
};
const placeCamera = (): void => {
  dist = THREE.MathUtils.clamp(dist, DIST_MIN, DIST_MAX);
  clampTarget();
  const h = Math.cos(PITCH) * dist;
  camera.position.set(target.x + CAM_DIR.x * h, target.y + Math.sin(PITCH) * dist, target.z + CAM_DIR.z * h);
  camera.lookAt(target);
  sun.position.set(target.x - 7, 14, target.z + 3);
  sun.target.position.copy(target);
};

// ---------- start: four open plots in four stages ----------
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
target.set(S / 2, 0, S / 2);

// ---------- input ----------
const lookEl = document.getElementById('look');
if (lookEl instanceof HTMLAnchorElement) {
  lookEl.textContent = LOW ? 'See the polished look' : 'See the low-poly look';
  lookEl.href = LOW ? '?look=polished' : '?look=low';
}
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

el.addEventListener('pointerdown', (e) => {
  el.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    const a = groundAt(e.clientX, e.clientY);
    drag = a ? { anchor: a, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false } : null;
  } else if (pointers.size === 2) {
    const [p, q] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
    pinch = { d0: Math.hypot(p.x - q.x, p.y - q.y), dist0: dist };
    drag = null;
  }
});
el.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [p, q] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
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

const tap = (x: number, y: number): void => {
  ray.setFromCamera(ndc(x, y), camera);
  const hits = ray.intersectObjects(
    [...tiles.values()].map((t) => t.group),
    true,
  );
  for (const h of hits) {
    let o: THREE.Object3D | null = h.object;
    let t: Tile | undefined;
    while (o && !t) {
      t = [...tiles.values()].find((x) => x.group === o);
      o = o.parent;
    }
    if (t) return tapTile(t);
  }
};

let nextCrop: Crop = 'gumdrop';
const tapTile = (t: Tile): void => {
  const now = performance.now();
  if (!t.open) {
    t.open = true;
    buildTile(t);
    t.group.scale.y = 0.5;
    animate(420, (k) => (t.group.scale.y = 0.5 + 0.5 * backOut(k)));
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
  if (g < 1) {
    toast(`Growing · ${Math.round(g * 100)}%`);
    const pg = t.plantGroup!;
    animate(300, (k) => (pg.rotation.y = Math.sin(k * Math.PI * 3) * 0.04 * (1 - k)));
    return;
  }
  const pg = t.plantGroup!;
  t.crop = null;
  t.plants = [];
  t.plantGroup = null;
  toast('Picked 9!');
  animate(
    450,
    (k) => {
      pg.position.y = k * 0.8;
      pg.scale.setScalar(Math.max(0.001, 1 - k));
    },
    () => t.group.remove(pg),
  );
};

// ---------- loop ----------
const resize = (): void => {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  // Narrow (phone) screens get a wider view so the land fits across.
  camera.fov = camera.aspect < 0.8 ? 38 : 30;
  camera.updateProjectionMatrix();
};
window.addEventListener('resize', resize);
resize();
placeCamera();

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
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
};
loop();
