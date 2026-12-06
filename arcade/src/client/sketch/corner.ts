// Design test: a corner of the lunch room modelled in Blender (tools/blender/corner.py), drawn as if
// with ink and sketch pens. Rain falls outside the window. Open /corner.html  (?theme=rain|sun)
import {
  BoxGeometry,
  DepthTexture,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshNormalMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
  type Material,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const t0 = performance.now();
const params = new URLSearchParams(location.search);
const THEME = params.get('theme') === 'sun' ? 'sun' : 'rain';
// Line wobble: off, subtle (default) or strong. Phones set to reduce motion always get none.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BOIL_MODE = reduceMotion ? 'off' : (params.get('boil') ?? 'subtle');
const BOIL = { off: { amp: 0, ms: 0 }, subtle: { amp: 0.9, ms: 250 }, strong: { amp: 2.2, ms: 125 } }[BOIL_MODE] ?? { amp: 0.9, ms: 250 };

// Sketch pens. Each day's theme can tint the set; rainy days lean cool, sunny days warm.
const PEN: Record<string, string> = {
  red: '#e9503f',
  orange: '#f29a3a',
  yellow: '#f5cf3d',
  green: '#4daf5b',
  blue: '#3b8be0',
  pink: '#f07bb0',
  purple: '#8d6bd4',
  brown: '#b8865a',
  wood: '#d9b083',
  woodlight: '#e6c79f',
  grey: '#9aa3ad',
  dark: '#2a2624',
};
const SKY = THEME === 'rain' ? '#9fb6cc' : '#9fd3f2';

const canvas = document.createElement('canvas');
document.body.appendChild(canvas);
const renderer = new WebGLRenderer({ canvas, antialias: false });
const dpr = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(dpr);

const scene = new Scene();
const world = new Group();
scene.add(world);

// Rain: thin blue pen strokes between the glass and the street.
// (Blender X,Y,Z becomes three.js X,Z,-Y.)
const RAIN = THEME === 'rain' ? 70 : 0;
const rainGeo = new BoxGeometry(0.006, 0.2, 0.006);
const rain = new InstancedMesh(rainGeo, new MeshBasicMaterial({ color: PEN.blue }), Math.max(1, RAIN));
const drops = Array.from({ length: RAIN }, (_, i) => ({
  x: -0.5 + ((i * 0.6180339) % 1) * 1.5,
  y: ((i * 0.37) % 1) * 1.3 + 0.8,
  z: -(1.68 + ((i * 0.791) % 1) * 0.2),
  v: 2.6 + ((i * 0.53) % 1) * 1.2,
}));
rain.visible = RAIN > 0;
scene.add(rain);

// Sunny days: a patch of sunlight from the window on the floor, coloured with a pale yellow pen.
const sunPatch: Mesh = new Mesh(new PlaneGeometry(1.25, 1.0), new MeshBasicMaterial({ color: '#f9e07a' }));
sunPatch.rotation.x = -Math.PI / 2;
sunPatch.rotation.z = 0.35;
sunPatch.position.set(0.55, 0.004, -0.55);
sunPatch.visible = THEME === 'sun';
scene.add(sunPatch);
const tilt = new Matrix4().makeRotationZ(-0.18);
const m4 = new Matrix4();
const stepRain = (dt: number) => {
  drops.forEach((d, i) => {
    d.y -= d.v * dt;
    d.x += d.v * dt * 0.18;
    if (d.y < 0.8) {
      d.y += 1.3;
      d.x -= 0.25;
    }
    m4.copy(tilt).setPosition(d.x, d.y, d.z);
    rain.setMatrixAt(i, m4);
  });
  rain.instanceMatrix.needsUpdate = true;
};

// ---------------------------------------------------------------------------------------------
// Passes: normals+depth (for ink lines and shading), flat pen colour, then the paper shader.

const rtN = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
const rtC = new WebGLRenderTarget(1, 1);
const normalMat = new MeshNormalMaterial();
const flat = new Map<string, MeshBasicMaterial>();
const flatMat = (hex: string) => {
  let m = flat.get(hex);
  if (!m) flat.set(hex, (m = new MeshBasicMaterial({ color: hex })));
  return m;
};
type Part = { mesh: Mesh; colour: Material; lines: boolean; show: boolean };
const parts: Part[] = [];

const lightW = new Vector3(-0.35, 0.8, 0.5).normalize(); // soft light from the front left
const post = new ShaderMaterial({
  uniforms: {
    tN: { value: rtN.texture },
    tD: { value: rtN.depthTexture },
    tC: { value: rtC.texture },
    res: { value: [1, 1] },
    seed: { value: 0 },
    dpr: { value: dpr },
    light: { value: new Vector4() },
    boil: { value: BOIL.amp },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tN; uniform sampler2D tD; uniform sampler2D tC;
    uniform vec2 res; uniform float seed; uniform float dpr; uniform vec4 light; uniform float boil;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y); }
    float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
    vec4 nAt(vec2 uv){ vec4 t = texture2D(tN, uv); return vec4(t.xyz * 2.0 - 1.0, t.a); }
    float dAt(vec2 uv){ return texture2D(tD, uv).x; }
    float edgeAt(vec2 uv, float r){
      vec2 px = r / res; vec4 n0 = nAt(uv); float d0 = dAt(uv); float e = 0.0;
      for (int i = 0; i < 8; i++){
        float a = float(i) * 0.785398; vec2 o = vec2(cos(a), sin(a)) * px;
        vec4 n = nAt(uv + o); float d = dAt(uv + o);
        e = max(e, smoothstep(0.3, 0.6, length(n.xyz - n0.xyz)));
        e = max(e, smoothstep(0.0009, 0.0024, abs(d - d0)));
      }
      return e;
    }
    void main(){
      vec2 frag = vUv * res; vec2 q = frag / dpr;
      vec3 paper = vec3(0.99, 0.978, 0.948) * (0.968 + 0.05 * fbm(q * 0.9 + 3.0));
      // Pen colour: shifted a little off the lines, spilling past them, streaky, with gaps.
      vec2 bo = (vec2(fbm(q / 90.0 + 3.1), fbm(q / 90.0 + 9.7)) - 0.5) * 8.0 * dpr / res;
      vec3 best = vec3(1.0); float bestK = 0.0;
      for (int i = 0; i < 7; i++){
        vec2 o = i == 0 ? vec2(0.0) : vec2(cos(float(i) * 1.0472), sin(float(i) * 1.0472)) * 2.2 * dpr / res;
        vec3 c = texture2D(tC, vUv + bo + o).rgb; float k = 1.0 - min(c.r, min(c.g, c.b));
        if (k > bestK){ bestK = k; best = c; }
      }
      vec2 sd = mat2(0.883, -0.469, 0.469, 0.883) * q;
      float streak = noise(vec2(sd.x / 40.0, sd.y / 2.4)) * 0.6 + noise(vec2(sd.x / 8.0, sd.y / 1.2)) * 0.4;
      float cover = 0.62 + 0.38 * streak;
      float gap = smoothstep(0.69, 0.75, fbm(q / 15.0 + 11.3));
      float m = bestK > 0.03 ? cover * (1.0 - gap * 0.9) : 0.0;
      vec3 col = paper * mix(vec3(1.0), best, m * 0.9);
      // Shade side: a few hatch lines and a touch of grey pen.
      vec4 n = nAt(vUv); float geo = step(dAt(vUv), 0.99999) * n.a;
      float lit = dot(normalize(n.xyz), light.xyz);
      float shade = geo * (1.0 - smoothstep(-0.25, 0.25, lit));
      float lines = smoothstep(0.78, 0.95, abs(fract((q.x - q.y * 0.6) / 5.5 + 0.25 * noise(q / 16.0 + seed)) - 0.5) * 2.0);
      col *= 1.0 - shade * 0.07;
      float hatch = shade * lines * 0.3;
      // Wobbly ink lines that redraw a few times a second.
      vec2 w = (vec2(noise(q / 30.0 + seed * 13.1), noise(q / 30.0 + seed * 7.7 + 31.0)) - 0.5) * (0.6 + boil) * dpr / res;
      float r = (1.15 + 0.5 * noise(q / 45.0 + seed * 3.0)) * dpr;
      float ink = edgeAt(vUv + w, r) * (0.78 + 0.22 * noise(q / 6.0));
      col = mix(col, vec3(0.13, 0.12, 0.11), clamp(max(ink, hatch), 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const quadScene = new Scene();
const quad = new Mesh(new PlaneGeometry(2, 2), post);
quad.frustumCulled = false;
quadScene.add(quad);
const quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Normals pass writes alpha = 1 for things that get ink lines and 0 for things that don't (sky, rain).
normalMat.transparent = false;

// ---------------------------------------------------------------------------------------------
// Camera: looking into the corner from the open side, like the game's diorama.

const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
const YAW = (32 * Math.PI) / 180;
const PITCH = (33 * Math.PI) / 180;
const TOP = 70;
const BOTTOM = 40;
const TARGET = new Vector3(0, 0.9, 0);
const fit = (W: number, H: number) => {
  const dir = new Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
  camera.position.copy(dir.multiplyScalar(30)).add(TARGET);
  camera.lookAt(TARGET);
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
  for (const x of [-1.72, 1.62]) for (const y of [0, 2.5]) for (const z of [-1.72, 1.62]) {
    const v = new Vector3(x, y, z).sub(TARGET);
    r0 = Math.min(r0, v.dot(right));
    r1 = Math.max(r1, v.dot(right));
    u0 = Math.min(u0, v.dot(up));
    u1 = Math.max(u1, v.dot(up));
  }
  const safeH = H - TOP - BOTTOM;
  // Zoom past the side walls a little: the table and window are what matter.
  const ppu = Math.min((W - 10) / (r1 - r0), safeH / (u1 - u0)) * 1.35;
  const cx = (r0 + r1) / 2 + 0.25;
  const cy = (u0 + u1) / 2 + 0.05;
  camera.left = cx - W / 2 / ppu;
  camera.right = camera.left + W / ppu;
  camera.top = cy + (TOP + safeH / 2) / ppu;
  camera.bottom = camera.top - H / ppu;
  camera.updateProjectionMatrix();
  // Light direction in view space for the shader.
  const lv = lightW.clone().transformDirection(camera.matrixWorldInverse);
  (post.uniforms.light!.value as Vector4).set(lv.x, lv.y, lv.z, 0);
};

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
};

const noLines = new MeshNormalMaterial();
noLines.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a = 0.0;\n}');
};
const rainNormal = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0 });

let last = performance.now();
const draw = (time: number) => {
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  if (RAIN) stepRain(dt);
  post.uniforms.seed!.value = BOIL.ms ? Math.floor(time / BOIL.ms) % 3 : 0; // the lines are redrawn a few times a second
  // Normals and depth.
  for (const p of parts) {
    p.mesh.visible = p.show;
    p.mesh.material = p.lines ? normalMat : noLines;
  }
  rain.material = rainNormal;
  rain.visible = false;
  sunPatch.material = noLines;
  renderer.setRenderTarget(rtN);
  renderer.setClearColor('#000000', 0);
  renderer.clear();
  renderer.render(scene, camera);
  // Pen colour.
  for (const p of parts) p.mesh.material = p.colour;
  rain.visible = RAIN > 0;
  rain.material = flatMat(PEN.blue);
  sunPatch.material = flatMat('#f9e07a');
  renderer.setRenderTarget(rtC);
  renderer.setClearColor('#ffffff', 1);
  renderer.clear();
  renderer.render(scene, camera);
  // Paper.
  renderer.setRenderTarget(null);
  renderer.render(quadScene, quadCam);
};

// ---------------------------------------------------------------------------------------------
// Hand-drawn labels for the test

const css = document.createElement('style');
css.textContent = `
  html,body{margin:0;height:100%;overflow:hidden;background:#fbf8f1;font-family:'Marker Felt','Chalkboard SE','Comic Sans MS',cursive;color:#221f1d}
  canvas{position:fixed;inset:0;display:block}
  .hud{position:fixed;left:14px;right:14px;top:12px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
  .eyebrow{font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.75}
  .title{font-size:30px;line-height:1;margin-top:2px}
  .title b{position:relative;font-weight:inherit}
  .title b::after{content:'';position:absolute;left:-3px;right:-4px;bottom:1px;height:11px;background:${PEN.yellow};opacity:.75;z-index:-1;transform:rotate(-1.5deg);border-radius:3px 9px 4px 7px}
  .tag{position:relative;padding:5px 11px;font-size:15px;color:#1b4f8a;margin-top:4px}
  .box{position:absolute;inset:0;border:2.5px solid ${PEN.blue};border-radius:14px 9px 13px 8px;filter:url(#wob)}
`;
document.head.appendChild(css);
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
svg.setAttribute('width', '0');
svg.setAttribute('height', '0');
svg.style.position = 'absolute';
svg.innerHTML = `<filter id="wob"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="3.5"/></filter>`;
document.body.appendChild(svg);
const hud = document.createElement('div');
hud.className = 'hud';
hud.innerHTML = `<div><div class="eyebrow">#6 · ${THEME === 'rain' ? 'rainy' : 'sunny'} tuesday · wobble ${BOIL_MODE}</div><div class="title">Lunch <b>Bunch</b></div></div>
  <div class="tag"><span class="box"></span>${THEME === 'rain' ? '☂ rainy day' : '☀ sunny day'}</div>`;
document.body.appendChild(hud);

// ---------------------------------------------------------------------------------------------

new GLTFLoader().load('/sketch/corner.glb', (gltf) => {
  const loadedMs = Math.round(performance.now() - t0);
  world.add(gltf.scene);
  gltf.scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const name = (mesh.material as Material).name || 'ink';
    let colour: Material = flatMat('#ffffff');
    let lines = true;
    let show = true;
    if (name.startsWith('pen-')) colour = flatMat(PEN[name.slice(4)] ?? '#ffffff');
    else if (name === 'dark') colour = flatMat(PEN.dark);
    else if (name === 'sky') {
      colour = flatMat(SKY);
      lines = false;
    } else if (name === 'glass') show = false;
    parts.push({ mesh, colour, lines, show });
  });
  resize();
  renderer.setAnimationLoop(draw);
  requestAnimationFrame(() => Object.assign(window, { __timing: { modelLoadedMs: loadedMs, firstFrameMs: Math.round(performance.now() - t0) } }));
});
window.addEventListener('resize', resize);
