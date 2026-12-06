// Style sample: the lunch room drawn in ink on paper, with sketch-pen colour that bleeds past the
// lines and leaves gaps. Not part of the game yet. Open /sketch.html?v=a|b|c
import {
  CircleGeometry,
  Color,
  DepthTexture,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
  type Material,
  type Object3D,
} from 'three';
import { EPOCH, addDays } from '../../shared/core';
import { generatePuzzle } from '../../shared/cafe/generate';
import type { Species } from '../../shared/cafe/types';
import { SEAT_TOP, buildProp, buildSeat, buildShell, paletteFor, rbox, wallHeight } from '../cafe/props3d';

const params = new URLSearchParams(location.search);
const V = (params.get('v') ?? 'b').toLowerCase();
const NAPKIN = V === 'c';
const t0 = performance.now();

// Six classic sketch pens plus black.
const PEN = { red: '#ea4a3c', orange: '#f59a2c', yellow: '#f6d33c', green: '#4fb45c', blue: '#3c8fe2', purple: '#8e6ad6', pink: '#f27ab2', black: '#2b2725' };
const HUES: [number, string][] = [
  [5, PEN.red], [30, PEN.orange], [52, PEN.yellow], [125, PEN.green], [205, PEN.blue], [270, PEN.purple], [330, PEN.pink], [365, PEN.red],
];
const penFor = (c: Color): string => {
  const h = c.getHSL({ h: 0, s: 0, l: 0 }).h * 360;
  let best = HUES[0]!;
  for (const e of HUES) if (Math.abs(e[0] - h) < Math.abs(best[0] - h)) best = e;
  return best[1];
};

// A cafe-room day near launch.
let day = params.get('day') ?? '';
if (!day) {
  for (let i = 0; i < 40; i++) {
    const d = addDays(EPOCH, i);
    if (generatePuzzle(d).scene.template === 'cafe') {
      day = d;
      break;
    }
  }
}
const puzzle = generatePuzzle(day);
const sceneDef = puzzle.scene;
const pal = paletteFor(sceneDef);

// ---------------------------------------------------------------------------------------------
// Room

const scene = new Scene();
const world = new Group();
scene.add(world);
world.add(buildShell(sceneDef, pal));
for (const pr of sceneDef.props) {
  const g = buildProp(pr, { pal, scene: sceneDef });
  if (g) world.add(g);
}
for (const s of sceneDef.seats) {
  const seat = buildSeat(s.kind, s.face, pal, sceneDef.template, s.group >= 0 && s.group % 2 === 1);
  seat.position.set(s.x, s.y, s.z);
  seat.traverse((o) => (o.userData.noPen = true)); // furniture stays ink-only
  world.add(seat);
}

// Which pen (if any) each mesh gets. Big surfaces stay paper-white; small bright things get a pen,
// but some are left uncoloured on purpose, as a kid colouring in would.
let salt = 7;
const rand = () => ((salt = (salt * 16807) % 2147483647) / 2147483647);
world.updateMatrixWorld(true);
world.traverse((o) => {
  const m = o as Mesh;
  if (!m.isMesh) return;
  const mat = m.material as Material & { color?: Color; opacity?: number; transparent?: boolean };
  m.userData.pen = null;
  if (!mat.color) return;
  if (mat.transparent && (mat.opacity ?? 1) < 0.95) {
    m.userData.pen = NAPKIN ? PEN.blue : null; // windows: blue only on the rainy sample
    m.userData.glass = true;
    return;
  }
  m.geometry.computeBoundingSphere();
  const ws = new Vector3();
  m.getWorldScale(ws);
  const r = (m.geometry.boundingSphere?.radius ?? 1) * Math.max(ws.x, ws.y, ws.z);
  const hsl = mat.color.getHSL({ h: 0, s: 0, l: 0 });
  // Only small bright decor gets a pen, and about half of it is left uncoloured.
  if (!m.userData.noPen && r < 0.32 && hsl.s > 0.32 && hsl.l > 0.2 && hsl.l < 0.86) m.userData.pen = rand() < 0.5 ? null : penFor(mat.color);
});

// Sunny window seats get a yellow swash on the floor.
for (const s of sceneDef.seats) {
  if (!s.tags.includes('window')) continue;
  const swash = new Mesh(new CircleGeometry(0.42, 24), new MeshBasicMaterial());
  swash.rotation.x = -Math.PI / 2;
  swash.position.set(s.x, s.y + 0.012, s.z);
  swash.userData.pen = PEN.yellow;
  swash.scale.set(1, 0.8, 1);
  world.add(swash);
}

// ---------------------------------------------------------------------------------------------
// Guests: simple shapes (rice ball, mochi, tofu), so nothing heavy to download.

const GUEST_PENS = [PEN.pink, PEN.blue, PEN.green, PEN.orange, PEN.purple, PEN.yellow, PEN.red, PEN.pink, PEN.blue];
const eyeGeo = new SphereGeometry(0.034, 10, 8);
const mouthGeo = new TorusGeometry(0.045, 0.012, 6, 14, Math.PI);

const riceShape = (() => {
  const s = new Shape();
  const R = 0.3;
  const pts = [0, 1, 2].map((i) => {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    return [Math.cos(a) * R, Math.sin(a) * R] as const;
  });
  const k = 0.34;
  const lerp = (a: readonly [number, number], b: readonly [number, number], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
  const start = lerp(pts[0]!, pts[1]!, k);
  s.moveTo(start[0], start[1]);
  for (let i = 0; i < 3; i++) {
    const a = pts[(i + 1) % 3]!;
    const b = pts[(i + 2) % 3]!;
    const p = pts[i]!;
    const e1 = lerp(p, a, 1 - k);
    const s2 = lerp(a, b, k);
    s.lineTo(e1[0], e1[1]);
    s.quadraticCurveTo(a[0], a[1], s2[0], s2[1]);
  }
  return s;
})();

const makeGuest = (species: Species, pen: string | null): Group => {
  const g = new Group();
  const body = new Group();
  g.add(body);
  let faceZ = 0.3;
  let faceY = 0.24;
  if (species === 'mochi') {
    const m = new Mesh(new SphereGeometry(0.31, 28, 18), new MeshBasicMaterial());
    m.scale.set(1, 0.72, 1);
    m.position.y = 0.22;
    m.userData.pen = pen;
    body.add(m);
    faceZ = 0.29;
    faceY = 0.25;
  } else if (species === 'tofu') {
    const m = new Mesh(rbox(0.46, 0.42, 0.42, 0.07), new MeshBasicMaterial());
    m.position.y = 0.21;
    m.userData.pen = pen;
    body.add(m);
    faceZ = 0.215;
    faceY = 0.25;
  } else {
    const geo = new ExtrudeGeometry(riceShape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 4, curveSegments: 10 });
    geo.translate(0, 0, -0.1);
    const m = new Mesh(geo, new MeshBasicMaterial());
    m.position.y = 0.24;
    m.userData.pen = pen;
    body.add(m);
    const nori = new Mesh(rbox(0.26, 0.17, 0.34, 0.02), new MeshBasicMaterial());
    nori.position.set(0, 0.09, 0);
    nori.userData.pen = PEN.black;
    body.add(nori);
    faceZ = 0.17;
    faceY = 0.3;
  }
  for (const x of [-0.085, 0.085]) {
    const e = new Mesh(eyeGeo, new MeshBasicMaterial());
    e.position.set(x, faceY, faceZ);
    e.userData.pen = PEN.black;
    body.add(e);
  }
  const mouth = new Mesh(mouthGeo, new MeshBasicMaterial());
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, faceY - 0.07, faceZ);
  mouth.userData.pen = PEN.black;
  body.add(mouth);
  g.scale.setScalar(1.45);
  return g;
};

const CAM_YAW = (20 * Math.PI) / 180;
const CAM_PITCH = (50 * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

const guests = puzzle.guests;
const seatedCount = Math.ceil(guests.length * 0.6);
const queueIdx: number[] = [];
guests.forEach((gu, i) => {
  const seated = i < seatedCount;
  const coloured = V === 'a' || seated;
  const mesh = makeGuest(gu.species, coloured ? GUEST_PENS[i % GUEST_PENS.length]! : null);
  if (seated) {
    const s = sceneDef.seats[puzzle.solution[i]!]!;
    mesh.position.set(s.x, s.y + SEAT_TOP[s.kind] - 0.02, s.z);
    const d = wrap((s.face * Math.PI) / 2 - CAM_YAW);
    mesh.rotation.y = CAM_YAW + Math.max(-0.95, Math.min(0.95, d));
  } else queueIdx.push(i);
  world.add(mesh);
  mesh.userData.guest = i;
});

// Queue on a paper strip in front of the room.
const qz = sceneDef.d / 2 + 1.25;
const qx = qz * Math.tan(CAM_YAW) * 0.85;
const strip = new Mesh(new PlaneGeometry(Math.max(3.2, queueIdx.length * 0.95 + 0.8), 1.3), new MeshBasicMaterial());
strip.rotation.x = -Math.PI / 2;
strip.position.set(qx, 0.005, qz);
strip.userData.pen = null;
world.add(strip);
world.children
  .filter((o) => o.userData.guest !== undefined && queueIdx.includes(o.userData.guest as number))
  .forEach((o, k) => {
    o.position.set(qx + (k - (queueIdx.length - 1) / 2) * 0.95, 0.02, qz);
    o.rotation.y = CAM_YAW;
  });

// ---------------------------------------------------------------------------------------------
// Camera (same framing as the game)

const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
const INSET_TOP = 78;
const INSET_BOTTOM = 168;
const fit = (W: number, H: number) => {
  const dir = new Vector3(Math.sin(CAM_YAW) * Math.cos(CAM_PITCH), Math.sin(CAM_PITCH), Math.cos(CAM_YAW) * Math.cos(CAM_PITCH));
  camera.position.copy(dir.multiplyScalar(30));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const { w, d, template } = sceneDef;
  const h = wallHeight(template) + 0.25;
  const pts = [
    [-w / 2 - 0.3, 0, -d / 2], [w / 2 + 0.3, 0, -d / 2], [-w / 2 - 0.3, h, -d / 2], [w / 2 + 0.3, h, -d / 2],
    [-w / 2 - 0.3, 0, d / 2], [w / 2 + 0.3, 0, d / 2], [qx - 2, 0, qz + 0.8], [qx + 2, 0, qz + 0.8],
  ].map(([x, y, z]) => new Vector3(x, y, z));
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
  for (const v of pts) {
    r0 = Math.min(r0, v.dot(right));
    r1 = Math.max(r1, v.dot(right));
    u0 = Math.min(u0, v.dot(up));
    u1 = Math.max(u1, v.dot(up));
  }
  const safeH = H - INSET_TOP - INSET_BOTTOM;
  const ppu = Math.min((W - 16) / (r1 - r0), safeH / (u1 - u0), 150);
  const cx = (r0 + r1) / 2;
  const cy = (u0 + u1) / 2;
  camera.left = cx - W / 2 / ppu;
  camera.right = camera.left + W / ppu;
  camera.top = cy + (INSET_TOP + safeH / 2) / ppu;
  camera.bottom = camera.top - H / ppu;
  camera.updateProjectionMatrix();
};

// ---------------------------------------------------------------------------------------------
// Renderer: a normals+depth pass for ink lines, a flat colour pass for the pens, then one shader
// that draws paper, pen colour (offset, streaky, with gaps) and wobbly ink on top.

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: false });
const dpr = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);

const rtN = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
const rtC = new WebGLRenderTarget(1, 1);
const normalMat = new MeshNormalMaterial();
const penMats = new Map<string, MeshBasicMaterial>();
const paperMat = new MeshBasicMaterial({ color: '#ffffff' });
const penMat = (hex: string | null) => {
  if (!hex) return paperMat;
  let m = penMats.get(hex);
  if (!m) penMats.set(hex, (m = new MeshBasicMaterial({ color: hex })));
  return m;
};
const meshes: Mesh[] = [];
world.traverse((o: Object3D) => {
  if ((o as Mesh).isMesh) meshes.push(o as Mesh);
});
const original = new Map<Mesh, Material | Material[]>(meshes.map((m) => [m, m.material]));
const colourMat = new Map<Mesh, Material>(meshes.map((m) => [m, penMat((m.userData.pen as string | null) ?? null)]));
// Glass is see-through in the game; in ink it is a plain pane.
const glassNormal = meshes.filter((m) => m.userData.glass);

const post = new ShaderMaterial({
  uniforms: {
    tN: { value: rtN.texture },
    tD: { value: rtN.depthTexture },
    tC: { value: rtC.texture },
    res: { value: [1, 1] },
    seed: { value: 0 },
    dpr: { value: dpr },
    napkin: { value: NAPKIN ? 1 : 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tN; uniform sampler2D tD; uniform sampler2D tC;
    uniform vec2 res; uniform float seed; uniform float dpr; uniform float napkin;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y); }
    float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
    vec3 nAt(vec2 uv){ return texture2D(tN, uv).xyz * 2.0 - 1.0; }
    float dAt(vec2 uv){ return texture2D(tD, uv).x; }
    float edgeAt(vec2 uv, float r){
      vec2 px = r / res; vec3 n0 = nAt(uv); float d0 = dAt(uv); float e = 0.0;
      for (int i = 0; i < 8; i++){
        float a = float(i) * 0.785398; vec2 o = vec2(cos(a), sin(a)) * px;
        vec3 n = nAt(uv + o); float d = dAt(uv + o);
        e = max(e, smoothstep(0.28, 0.55, length(n - n0)));
        e = max(e, smoothstep(0.0012, 0.003, abs(d - d0)));
      }
      return e;
    }
    void main(){
      vec2 frag = vUv * res; vec2 q = frag / dpr;
      // Paper (or a napkin with its pressed pattern and a folded border).
      vec3 paper = vec3(0.988, 0.976, 0.945);
      paper *= 0.968 + 0.05 * fbm(q * 0.9 + 3.0);
      if (napkin > 0.5){
        paper = vec3(0.995, 0.99, 0.975) * (0.975 + 0.035 * fbm(q * 1.4));
        float dia = abs(fract((q.x + q.y) / 30.0) - 0.5) + abs(fract((q.x - q.y) / 30.0) - 0.5);
        paper *= 1.0 - 0.05 * smoothstep(0.08, 0.0, abs(dia - 0.5));
        vec2 b = min(q, res / dpr - q);
        float border = smoothstep(16.0, 14.0, min(b.x, b.y));
        float dots = step(0.72, noise(q * 0.42));
        paper *= 1.0 - border * (0.03 + 0.05 * dots);
      }
      // Pen colour: offset a little, spread past the lines, streaky, with gaps.
      vec2 bo = (vec2(fbm(q / 110.0 + 3.1), fbm(q / 110.0 + 9.7)) - 0.5) * 9.0 * dpr / res;
      vec3 best = vec3(1.0); float bestK = 0.0;
      for (int i = 0; i < 7; i++){
        vec2 o = i == 0 ? vec2(0.0) : vec2(cos(float(i) * 1.0472), sin(float(i) * 1.0472)) * 2.4 * dpr / res;
        vec3 c = texture2D(tC, vUv + bo + o).rgb; float k = 1.0 - min(c.r, min(c.g, c.b));
        if (k > bestK){ bestK = k; best = c; }
      }
      vec2 sd = mat2(0.883, -0.469, 0.469, 0.883) * q;
      float streak = noise(vec2(sd.x / 46.0, sd.y / 2.6)) * 0.6 + noise(vec2(sd.x / 9.0, sd.y / 1.3)) * 0.4;
      float cover = 0.66 + 0.34 * streak;
      float gap = smoothstep(0.64, 0.72, fbm(q / 24.0 + 11.3));
      float m = bestK > 0.03 ? cover * (1.0 - gap * 0.92) : 0.0;
      vec3 col = paper * mix(vec3(1.0), best, m * 0.92);
      // Wobbly ink lines that redraw a few times a second.
      vec2 w = (vec2(noise(q / 34.0 + seed * 13.1), noise(q / 34.0 + seed * 7.7 + 31.0)) - 0.5) * 2.4 * dpr / res;
      float r = (1.3 + 0.55 * noise(q / 50.0 + seed * 3.0)) * dpr;
      float ink = edgeAt(vUv + w, r) * (0.8 + 0.2 * noise(q / 7.0));
      // A few hatch lines in the shade, nothing heavy.
      vec3 n = nAt(vUv); float geo = step(dAt(vUv), 0.99999);
      float light = dot(normalize(n), normalize(vec3(-0.5, 0.45, 0.75)));
      float lines = smoothstep(0.8, 0.95, abs(fract((q.x + q.y) / 6.5 + 0.25 * noise(q / 18.0 + seed)) - 0.5) * 2.0);
      float hatch = geo * (1.0 - smoothstep(-0.2, 0.12, light)) * lines * 0.28 * (1.0 - step(0.03, bestK));
      // Rainy-day twist: blue pen rain doodled outside the room.
      if (napkin > 0.5 && geo < 0.5){
        vec2 rq = mat2(0.97, 0.26, -0.26, 0.97) * q;
        vec2 cell = floor(rq / vec2(26.0, 34.0));
        vec2 f = fract(rq / vec2(26.0, 34.0));
        float on = step(0.55, hash(cell));
        float dash = smoothstep(0.09, 0.0, abs(f.x - 0.5)) * step(0.25, f.y) * step(f.y, 0.62);
        col = mix(col, vec3(0.24, 0.56, 0.89), on * dash * 0.85);
      }
      vec3 inkC = vec3(0.13, 0.12, 0.11);
      col = mix(col, inkC, clamp(max(ink, hatch), 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const quadScene = new Scene();
const quad = new Mesh(new PlaneGeometry(2, 2), post);
quad.frustumCulled = false;
quadScene.add(quad);
const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

const resize = () => {
  const W = window.innerWidth;
  const H = window.innerHeight;
  renderer.setSize(W, H, false);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  rtN.setSize(W * dpr, H * dpr);
  rtC.setSize(W * dpr, H * dpr);
  post.uniforms.res!.value = [W * dpr, H * dpr];
  fit(W, H);
  placeOverlay();
};

const draw = (time: number) => {
  post.uniforms.seed!.value = Math.floor(time / 125) % 3; // line boil: a new drawing every 1/8 s
  glassNormal.forEach((m) => (m.visible = true));
  scene.overrideMaterial = normalMat;
  renderer.setRenderTarget(rtN);
  renderer.setClearColor('#000000', 1);
  renderer.clear();
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  for (const m of meshes) m.material = colourMat.get(m)!;
  renderer.setRenderTarget(rtC);
  renderer.setClearColor('#ffffff', 1);
  renderer.clear();
  renderer.render(scene, camera);
  for (const m of meshes) m.material = original.get(m)!;
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCam);
};

// ---------------------------------------------------------------------------------------------
// Hand-drawn HUD for the sample

const css = document.createElement('style');
css.textContent = `
  html,body{margin:0;height:100%;overflow:hidden;background:#fbf8f1;font-family:'Marker Felt','Chalkboard SE','Comic Sans MS',cursive;color:#221f1d}
  canvas{position:fixed;inset:0;display:block}
  .hud{position:fixed;left:12px;right:12px;top:12px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
  .eyebrow{font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.75}
  .title{font-size:30px;line-height:1;margin-top:2px}
  .title b{position:relative;font-weight:inherit}
  .title b::after{content:'';position:absolute;left:-3px;right:-4px;bottom:1px;height:11px;background:${PEN.yellow};opacity:.75;z-index:-1;transform:rotate(-1.5deg);border-radius:3px 9px 4px 7px}
  .pill{position:relative;padding:6px 12px;font-size:18px}
  .box{position:absolute;inset:0;border:2.5px solid #221f1d;border-radius:14px 9px 13px 8px;filter:url(#wob)}
  .ticket{position:fixed;left:12px;right:12px;bottom:14px;padding:14px 16px 16px;background:rgba(253,251,246,.92)}
  .ticket .box{border-radius:16px 11px 18px 10px}
  .name{font-size:22px;display:flex;align-items:center;gap:8px}
  .name span{font-size:14px;opacity:.7}
  .wish{display:flex;align-items:center;gap:10px;font-size:17px;margin-top:8px}
  .ok{color:${PEN.green};font-size:22px} .bad{color:${PEN.red};font-size:22px}
  .bubble{position:fixed;transform:translate(-50%,-100%);padding:3px 8px;font-size:15px;pointer-events:none;background:rgba(253,251,246,.9)}
  .bubble .box{border-radius:10px 7px 11px 6px;border-width:2px}
  .rain{position:fixed;right:16px;top:64px;font-size:15px;padding:4px 10px;color:#1b4f8a}
  .rain .box{border-color:${PEN.blue}}
  .label{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);display:none}
`;
document.head.appendChild(css);
const svgNS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(svgNS, 'svg');
svg.setAttribute('width', '0');
svg.setAttribute('height', '0');
svg.style.position = 'absolute';
svg.innerHTML = `<filter id="wob"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>`;
document.body.appendChild(svg);

const twist = NAPKIN ? 'Rainy day · everyone wants a window' : '';
const hud = document.createElement('div');
hud.className = 'hud';
hud.innerHTML = `
  <div><div class="eyebrow">#6 · ${NAPKIN ? 'rainy tuesday' : 'tuesday'}</div><div class="title">Lunch <b>Bunch</b></div></div>
  <div class="pill"><span class="box"></span>3 moves · par ${guests.length}</div>`;
document.body.appendChild(hud);
if (twist) {
  const r = document.createElement('div');
  r.className = 'rain';
  r.innerHTML = `<span class="box"></span>☂ ${twist}`;
  document.body.appendChild(r);
}
const focus = guests[seatedCount] ?? guests[0]!;
const ticket = document.createElement('div');
ticket.className = 'ticket';
ticket.innerHTML = `<span class="box"></span>
  <div class="name">${focus.name} <span>is waiting for a seat</span></div>
  <div class="wish"><span class="ok">✓</span> wants to sit by the window</div>
  <div class="wish"><span class="bad">✗</span> not next to anyone loud</div>`;
document.body.appendChild(ticket);

const bubbles: { el: HTMLDivElement; g: number }[] = [];
for (const g of [0, 1, 2].filter((g) => g < seatedCount)) {
  const el = document.createElement('div');
  el.className = 'bubble';
  el.innerHTML = `<span class="box"></span>${g === 1 ? '<span class="bad">✗</span> too loud!' : '<span class="ok">✓</span> nice!'}`;
  document.body.appendChild(el);
  bubbles.push({ el, g });
}
function placeOverlay() {
  for (const b of bubbles) {
    const s = sceneDef.seats[puzzle.solution[b.g]!]!;
    const v = new Vector3(s.x, s.y + SEAT_TOP[s.kind] + 1.0, s.z).project(camera);
    b.el.style.left = `${((v.x + 1) / 2) * window.innerWidth}px`;
    b.el.style.top = `${((1 - v.y) / 2) * window.innerHeight}px`;
  }
}

window.addEventListener('resize', resize);
resize();
renderer.setAnimationLoop(draw);
// Time from page start to the first frame, for the load-time question.
requestAnimationFrame(() => requestAnimationFrame(() => Object.assign(window, { __firstFrameMs: Math.round(performance.now() - t0), __day: day })));
