// The 3D diorama: scene, guests, drag and drop, wish bubbles. Loaded lazily (three.js lives here).
import {
  AnimationMixer,
  ShaderMaterial,
  BackSide,
  Color,
  Clock,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFSoftShadowMap,
  Plane,
  PointLight,
  Quaternion,
  Raycaster,
  SRGBColorSpace,
  Scene as ThreeScene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type AnimationAction,
  type AnimationClip,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TINTS, accNode } from '../../shared/cafe/cast';
import type { Look, Puzzle, Species, Status, Tag } from '../../shared/cafe/types';
import { WAIT_LINES, wishLine } from '../../shared/cafe/wishes';
import { sfx } from './audio';
import { wishTile } from './icons';
import { MOODS, SEAT_TOP, buildProp, buildQueueStrip, buildSeat, buildShell, cyl, mat, paletteFor, put, rbox, wallHeight } from './props3d';

export type Assets = { guests: Record<Species, GLTF>; acc: GLTF };

export const loadAssets = async (): Promise<Assets> => {
  const loader = new GLTFLoader();
  const [mochi, onigiri, tofu, acc] = await Promise.all(
    ['guest-mochi', 'guest-onigiri', 'guest-tofu', 'accessories'].map((n) => loader.loadAsync(`/cafe/models/${n}.glb`))
  );
  return { guests: { mochi: mochi!, onigiri: onigiri!, tofu: tofu! }, acc: acc! };
};

export type Eval = { wish: Status[][]; guest: Status[] };
export type StageEvents = {
  onPlace: (guest: number, seat: number) => void;
  onUnseat: (guest: number) => void;
  onSelect: (guest: number | null) => void;
  onTouch: () => void;
};

const K = 17; // guest models are a few centimetres tall
const CAM_YAW = (20 * Math.PI) / 180;
const CAM_PITCH = (41 * Math.PI) / 180;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Highlight styles to compare: ?hl=mint (default), white or sky. */
const HL = (() => {
  const v = new URLSearchParams(location.search).get('hl');
  if (v === 'white') return { seat: '#ffd25e', seatLine: '#ffffff', guest: '#ffd25e' };
  if (v === 'sky') return { seat: '#5ec8ff', seatLine: '#5ec8ff', guest: '#8fd8ff' };
  return { seat: '#3fe0a8', seatLine: '#3fe0a8', guest: '#ffffff' };
})();

/** A soft band around a shape: the back faces pushed out along their normals, drawn in one colour. */
const outlineMat = (color: string, width: number, alpha = 1): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: { c: { value: new Color(color) }, w: { value: width }, a: { value: alpha } },
    vertexShader: 'uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); mv.xyz += n * w; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float a; void main(){ gl_FragColor = vec4(c, a); }',
    side: BackSide,
    transparent: true,
    depthWrite: false,
  });
/** A soft halo: a bright thin band close to the seat and a fainter, wider one around it. */
const SEAT_HALO = [outlineMat(HL.seatLine, 0.035, 0.85), outlineMat(HL.seatLine, 0.085, 0.32)];

/** Adds hidden outline copies to the meshes under `root` that pass `keep`. */
const addOutline = (root: Object3D, mat: ShaderMaterial, keep: (m: Mesh) => boolean): Mesh[] => {
  const out: Mesh[] = [];
  const meshes: Mesh[] = [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh && keep(o as Mesh)) meshes.push(o as Mesh);
  });
  for (const m of meshes) {
    const line = new Mesh(m.geometry, mat);
    line.visible = false;
    line.castShadow = false;
    line.userData.outline = true;
    m.add(line);
    out.push(line);
  }
  return out;
};

class Actor {
  holder = new Group();
  private model: Object3D;
  private mixer: AnimationMixer;
  private actions = new Map<string, AnimationAction>();
  private standing: Object3D;
  private seated: Object3D;
  private clip = '';
  /** Every bone and face part at rest, so a new animation never inherits a leftover pose. */
  private rest: { o: Object3D; p: Vector3; q: Quaternion; s: Vector3 }[] = [];
  private tween: { from: Vector3; to: Vector3; t: number; dur: number; hop: number; done?: () => void } | null = null;
  private squash = 0;
  private squashV = 0;
  yaw = CAM_YAW;
  tilt = 0;
  home = new Vector3();
  sitting = false;
  busyUntil = 0;

  constructor(look: Look, assets: Assets) {
    const src = assets.guests[look.species];
    this.model = src.scene.clone(true);
    this.model.scale.setScalar(K);
    // The model files keep each species at its showroom spot: bring it back to the origin.
    for (const child of this.model.children) {
      child.position.x = 0;
      child.position.z = 0;
    }
    this.holder.add(this.model);
    this.standing = this.model.getObjectByName('Standing')!;
    this.seated = this.model.getObjectByName('Seated')!;
    let skin: MeshStandardMaterial | null = null;
    this.model.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const m = mesh.material as MeshStandardMaterial;
      if (m?.name?.startsWith('GuestSkin')) {
        skin ??= m.clone();
        mesh.material = skin;
      }
    });
    (skin as MeshStandardMaterial | null)?.color.set(TINTS[look.tint]?.hex ?? '#ffffff');
    const node = accNode(look);
    const accSrc = node ? assets.acc.scene.getObjectByName(node) : null;
    if (accSrc) {
      for (const pre of ['St-', 'Se-']) {
        const at = this.model.getObjectByName(pre + String(accSrc.userData.attach));
        if (!at) continue;
        const c = accSrc.clone();
        c.position.set(0, 0, 0);
        c.traverse((o) => ((o as Mesh).castShadow = true));
        at.add(c);
      }
    }
    this.model.traverse((o) => {
      if (!o.userData.outline) this.rest.push({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
    });
    this.mixer = new AnimationMixer(this.model);
    for (const clip of src.animations as AnimationClip[]) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.setPose(false);
    this.play('Idle', Math.random() * 2);
  }

  setPose(sitting: boolean): void {
    this.sitting = sitting;
    this.standing.visible = !sitting;
    this.seated.visible = sitting;
  }

  play(name: string, offset = 0): void {
    if (this.clip === name) return;
    const a = this.actions.get(name);
    if (!a) return;
    this.mixer.stopAllAction();
    for (const r of this.rest) {
      r.o.position.copy(r.p);
      r.o.quaternion.copy(r.q);
      r.o.scale.copy(r.s);
    }
    a.reset();
    a.time = offset;
    a.play();
    this.clip = name;
  }

  moveTo(to: Vector3, dur: number, hop: number, done?: () => void): void {
    this.tween = { from: this.holder.position.clone(), to: to.clone(), t: 0, dur, hop, done };
  }
  get moving(): boolean {
    return !!this.tween;
  }
  bounce(v = -3.2): void {
    this.squashV = v;
  }

  update(dt: number): void {
    this.mixer.update(dt);
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      const e = ease(tw.t);
      this.holder.position.lerpVectors(tw.from, tw.to, e);
      this.holder.position.y += Math.sin(Math.PI * tw.t) * tw.hop;
      if (tw.t >= 1) {
        this.tween = null;
        tw.done?.();
      }
    }
    // Squash and stretch on a little spring.
    this.squashV += (-this.squash * 170 - this.squashV * 13) * dt;
    this.squash += this.squashV * dt;
    const s = Math.max(-0.35, Math.min(0.35, this.squash));
    this.holder.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    this.holder.rotation.y += wrap(this.yaw - this.holder.rotation.y) * Math.min(1, dt * 12);
    this.holder.rotation.z += (this.tilt - this.holder.rotation.z) * Math.min(1, dt * 10);
  }
}

export class Stage {
  private renderer: WebGLRenderer;
  private scene = new ThreeScene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  private world = new Group();
  private actors: Actor[] = [];
  /** Each seat's own materials, so the seat under a held guest can glow. */
  private seatGlow: { mats: MeshStandardMaterial[]; base: { c: Color; i: number }[]; lines: Mesh[]; group?: Object3D }[] = [];
  private glowSeat = -1;
  private bubbles: HTMLElement[] = [];
  private bubLift: number[] = [];
  private speaker = -1;
  private speakKind: Status = 'wait';
  private speakAt = 0;
  private seatTags: { el: HTMLElement; seat: number; tag: Tag }[] = [];
  private clock = new Clock();
  private ray = new Raycaster();
  private seatOf: number[];
  private ev: Eval;
  private selected: number | null = null;
  private press: { g: number; x: number; y: number; id: number } | null = null;
  private drag: { g: number; target: number; x: number; z: number; vx: number } | null = null;
  private ppu = 50;
  private insets = { top: 60, bottom: 150 };
  private queueZ: number;
  private queueX = 0;
  private queueGroup = new Group();
  private queueSlots: Vector3[] = [];
  private interactive = true;
  private animated: Object3D[] = [];
  private flicker: PointLight | null = null;
  private creator: { group: Group; actor: Actor | null } | null = null;
  private disposed = false;
  private time = 0;
  private zoom = 1;
  private zoomTo = 1;
  private food: Group[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private overlay: HTMLElement,
    private puzzle: Puzzle,
    private assets: Assets,
    private cb: StageEvents
  ) {
    const p = puzzle;
    this.seatOf = p.guests.map(() => -1);
    this.ev = { wish: p.guests.map((g) => g.wishes.map(() => 'wait' as Status)), guest: p.guests.map(() => 'wait' as Status) };
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    const scene = p.scene;
    const mood = MOODS[scene.mood];
    const pal = paletteFor(scene);
    this.scene.add(new HemisphereLight(mood.sky, mood.ground, mood.hemiI));
    const sun = new DirectionalLight(mood.sun, mood.sunI);
    sun.position.set(scene.mood === 'dusk' ? 6 : -4, 9, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -7;
    sc.right = 7;
    sc.top = 7;
    sc.bottom = -7;
    sc.near = 1;
    sc.far = 30;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    this.scene.add(sun);
    if (mood.lamp > 0) {
      const lamp = new PointLight('#ffc98a', mood.lamp * 14, 14, 1.6);
      lamp.position.set(0, 3.2, 0.4);
      this.scene.add(lamp);
    }
    if (scene.template === 'cinema') {
      this.flicker = new PointLight('#bcd4ff', 16, 12, 1.5);
      this.flicker.position.set(0, 1.2, scene.d / 2 + 1.2);
      this.scene.add(this.flicker);
    }

    // Scenery
    this.world.add(buildShell(scene, pal));
    for (const pr of scene.props) {
      const g = buildProp(pr, { pal, scene });
      if (!g) continue;
      this.world.add(g);
      g.traverse((o) => {
        if (o.userData.bob || o.userData.pulse) this.animated.push(o);
      });
    }
    for (const s of scene.seats) {
      const seat = buildSeat(s.kind, s.face, pal, scene.template, s.group >= 0 && s.group % 2 === 1);
      seat.position.set(s.x, s.y, s.z);
      this.world.add(seat);
      const glow: { mats: MeshStandardMaterial[]; base: { c: Color; i: number }[]; lines: Mesh[]; group?: Object3D } = { mats: [], base: [], lines: [] };
      seat.traverse((o) => {
        const mesh = o as Mesh;
        if (!mesh.isMesh || !(mesh.material as MeshStandardMaterial).isMeshStandardMaterial) return;
        const m = (mesh.material as MeshStandardMaterial).clone();
        mesh.material = m;
        glow.mats.push(m);
        glow.base.push({ c: m.emissive.clone(), i: m.emissiveIntensity });
      });
      glow.lines = SEAT_HALO.flatMap((m) => addOutline(seat, m, () => true));
      glow.group = seat;
      this.seatGlow.push(glow);
    }

    // Queue strip in front of the board.
    const n = p.guests.length;
    const rows = n > 5 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const pitch = 0.98;
    const qw = Math.max(3.2, (perRow - 1) * pitch + (rows > 1 ? 1.9 : 1.4));
    const qd = rows > 1 ? 3.7 : 1.45;
    this.queueZ = scene.d / 2 + 0.7 + qd / 2;
    // Slide the queue sideways so that, seen from the camera, it sits straight below the board.
    this.queueX = this.queueZ * Math.tan(CAM_YAW) * 0.85;
    const strip = buildQueueStrip(scene.template, qw, qd, pal);
    strip.position.set(this.queueX, 0, this.queueZ);
    this.queueGroup.add(strip);
    this.world.add(this.queueGroup);
    this.addSign(scene.template, this.queueX - qw / 2 + 0.2, this.queueZ - qd / 2 + 0.18);
    for (let i = 0; i < n; i++) {
      const row = rows > 1 && i >= perRow ? 1 : 0;
      const k = row ? i - perRow : i;
      const count = row ? n - perRow : perRow;
      this.queueSlots.push(new Vector3(this.queueX + (k - (count - 1) / 2) * pitch + (rows > 1 ? (row ? 0.24 : -0.24) : 0), 0, this.queueZ + (rows > 1 ? (row ? 1.2 : -1.05) : 0.05)));
    }
    this.scene.add(this.world);

    // Guests
    p.guests.forEach((g, i) => {
      const a = new Actor(g, assets);
      a.home.copy(this.queueSlots[i]!);
      a.holder.position.copy(a.home);
      a.holder.rotation.y = a.yaw = CAM_YAW + (((i * 37) % 9) - 4) * 0.035;
      this.scene.add(a.holder);
      this.actors.push(a);
      const b = document.createElement('div');
      b.className = 'cc-bub';
      b.innerHTML = `<div class="cc-tiles">${g.wishes.map((w) => `<span class="cc-tile">${wishTile(p, w)}</span>`).join('')}</div><span class="cc-okmark" aria-hidden="true">✓</span>`;
      overlay.appendChild(b);
      this.bubbles.push(b);
    });

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    window.addEventListener('resize', this.fit);
    this.fit();
    this.renderer.setAnimationLoop(this.frame);
  }

  private addSign(template: string, x: number, z: number): void {
    const g = new Group();
    g.position.set(x, 0, z);
    put(g, cyl(0.035, 0.035, 1.0, 8), mat(template === 'tram' ? '#6f7f86' : '#7c4f33'), 0, 0.5, 0);
    if (template === 'tram') {
      put(g, cyl(0.24, 0.24, 0.05, 20), mat('#d8543c'), 0, 1.1, 0, { rx: Math.PI / 2 });
      put(g, rbox(0.3, 0.09, 0.06, 0.02), mat('#fffaf0'), 0, 1.1, 0.02);
    } else {
      put(g, rbox(0.56, 0.36, 0.06, 0.03), mat(template === 'cinema' ? '#f2cc72' : '#fffaf0'), 0, 1.0, 0);
      put(g, rbox(0.4, 0.05, 0.02, 0.01), mat('#3b2a20'), 0, 1.06, 0.035, { cast: false });
      put(g, rbox(0.28, 0.05, 0.02, 0.01), mat('#d8543c'), 0, 0.95, 0.035, { cast: false });
    }
    g.rotation.y = 0.25;
    this.queueGroup.add(g);
  }

  // -------------------------------------------------------------------------------------------
  // Camera

  setInsets(top: number, bottom: number): void {
    this.insets = { top, bottom };
    this.fit();
  }

  private fit = (): void => {
    const W = this.canvas.clientWidth || window.innerWidth;
    const H = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(W, H, false);
    const pitch = this.creator ? (18 * Math.PI) / 180 : CAM_PITCH;
    const dir = new Vector3(Math.sin(CAM_YAW) * Math.cos(pitch), Math.sin(pitch), Math.cos(CAM_YAW) * Math.cos(pitch));
    this.camera.position.copy(dir.multiplyScalar(30));
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const pts: Vector3[] = [];
    if (this.creator) {
      for (const [x, y, z] of [[-0.9, 0, 0.6], [0.9, 0, 0.6], [-0.9, 1.9, 0], [0.9, 1.9, 0]] as const) pts.push(new Vector3(x, y, z));
    } else {
      const { w, d, template } = this.puzzle.scene;
      const h = wallHeight(template) + 0.25;
      const qa = Math.min(...this.queueSlots.map((q) => q.x)) - 0.7;
      const qb = Math.max(...this.queueSlots.map((q) => q.x)) + 0.7;
      const qf = Math.max(...this.queueSlots.map((q) => q.z)) + 0.6;
      const queue: [number, number, number][] = this.queueGroup.visible ? [[qa, 0, qf], [qb, 0, qf], [qa, 1.75, qf - 1], [qb, 1.75, qf - 1]] : [];
      for (const [x, y, z] of [
        [-w / 2 - 0.3, 0, -d / 2], [w / 2 + 0.3, 0, -d / 2], [-w / 2 - 0.3, h, -d / 2], [w / 2 + 0.3, h, -d / 2],
        [-w / 2 - 0.3, 0, d / 2], [w / 2 + 0.3, 0, d / 2], [-w / 2 - 0.3, h, d / 2],
        ...queue,
      ] as [number, number, number][]) pts.push(new Vector3(x, y, z));
    }
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
    for (const v of pts) {
      const r = v.dot(right);
      const u = v.dot(up);
      r0 = Math.min(r0, r);
      r1 = Math.max(r1, r);
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
    }
    const safeW = W - 12;
    const safeH = Math.max(120, H - this.insets.top - this.insets.bottom);
    this.ppu = Math.min(safeW / (r1 - r0), safeH / (u1 - u0), 150) * this.zoom;
    const cx = (r0 + r1) / 2;
    const cy = (u0 + u1) / 2;
    const sx = W / 2;
    const sy = this.insets.top + safeH / 2;
    this.camera.left = cx - sx / this.ppu;
    this.camera.right = this.camera.left + W / this.ppu;
    this.camera.top = cy + sy / this.ppu;
    this.camera.bottom = this.camera.top - H / this.ppu;
    this.camera.updateProjectionMatrix();
    this.overlay.style.setProperty('--tile', `${Math.round(Math.max(18, Math.min(28, this.ppu * 0.32)))}px`);
    this.placeSeatTags();
  };

  private toScreen(v: Vector3): { x: number; y: number } {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight };
  }

  private seatPos(s: number): Vector3 {
    const seat = this.puzzle.scene.seats[s]!;
    // On chairs, sit a little back from the table so nobody sinks into its edge.
    const back = seat.kind === 'chair' ? 0.08 : 0;
    const a = (seat.face * Math.PI) / 2;
    return new Vector3(seat.x - Math.sin(a) * back, seat.y + SEAT_TOP[seat.kind], seat.z - Math.cos(a) * back);
  }

  /** Screen position of a guest's middle, for the tutorial hand. */
  guestScreen(g: number): { x: number; y: number } {
    return this.toScreen(this.actors[g]!.holder.position.clone().add(new Vector3(0, 0.55, 0)));
  }
  seatScreen(s: number): { x: number; y: number } {
    return this.toScreen(this.seatPos(s).add(new Vector3(0, 0.3, 0)));
  }

  private placeSeatTags(): void {
    for (const t of this.seatTags) {
      const pt = this.toScreen(this.seatPos(t.seat).add(new Vector3(0, 0.05, 0.42)));
      t.el.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(-50%, -50%)`;
    }
  }

  // -------------------------------------------------------------------------------------------
  // State from the game

  private seatYaw(s: number): number {
    const face = this.puzzle.scene.seats[s]!.face;
    const d = wrap((face * Math.PI) / 2 - CAM_YAW);
    return CAM_YAW + Math.max(-0.95, Math.min(0.95, d));
  }

  private settle(g: number, instant: boolean, after?: () => void): void {
    const a = this.actors[g]!;
    const s = this.seatOf[g]!;
    const to = s >= 0 ? this.seatPos(s) : a.home.clone();
    const arrive = () => {
      a.setPose(s >= 0);
      a.tilt = 0;
      if (s >= 0) a.play(this.ev.guest[g] === 'bad' ? 'SitUnhappy' : 'SitIdle', Math.random());
      else a.play('Idle', Math.random() * 2);
      if (!instant) a.bounce();
      after?.();
    };
    a.yaw = s >= 0 ? this.seatYaw(s) : CAM_YAW + (((g * 37) % 9) - 4) * 0.035;
    if (instant) {
      a.holder.position.copy(to);
      a.holder.rotation.y = a.yaw;
      arrive();
      return;
    }
    const dist = a.holder.position.distanceTo(to);
    if (dist < 0.02 && a.sitting === s >= 0) {
      arrive();
      return;
    }
    a.setPose(false);
    a.play('Idle');
    a.moveTo(to, Math.min(0.42, 0.16 + dist * 0.06), Math.min(0.9, 0.25 + dist * 0.12), arrive);
  }

  /** Bring the diorama in line with the game. `mover` is the guest the player just placed. */
  sync(seatOf: number[], ev: Eval, opts: { mover?: number; instant?: boolean } = {}): void {
    const prevSeat = this.seatOf;
    const prev = this.ev;
    this.seatOf = seatOf.slice();
    this.ev = ev;
    this.puzzle.guests.forEach((guest, g) => {
      const moved = prevSeat[g] !== seatOf[g] || g === opts.mover || !!opts.instant;
      const statusChanged = prev.guest[g] !== ev.guest[g];
      const tiles = this.bubbles[g]!.querySelectorAll('.cc-tile');
      ev.wish[g]!.forEach((st, i) => tiles[i]?.setAttribute('data-s', seatOf[g]! >= 0 ? st : 'queue'));
      this.bubbles[g]!.dataset.s = seatOf[g]! >= 0 ? ev.guest[g]! : 'queue';
      if (moved) {
        this.settle(g, !!opts.instant, () => {
          if (opts.instant) return;
          if (g === opts.mover) sfx.drop();
          if (seatOf[g]! >= 0) this.react(g, g === opts.mover, prev.guest[g]!);
        });
      } else if (statusChanged && seatOf[g]! >= 0 && !opts.instant) {
        window.setTimeout(() => !this.disposed && this.react(g, false, prev.guest[g]!), 260);
      }
    });
    this.refreshHints();
  }

  private react(g: number, mover: boolean, prev: Status): void {
    const a = this.actors[g]!;
    const st = this.ev.guest[g]!;
    const guest = this.puzzle.guests[g]!;
    if (this.seatOf[g]! < 0) return;
    const salt = g + this.seatOf[g]! + Math.floor(this.time);
    if (st === 'bad') {
      a.play('SitUnhappy');
      const i = this.ev.wish[g]!.indexOf('bad');
      this.say(g, wishLine(this.puzzle, guest.wishes[i]!, 'bad', salt), 'bad');
      this.bubbles[g]!.classList.remove('cc-shake');
      void this.bubbles[g]!.offsetWidth;
      this.bubbles[g]!.classList.add('cc-shake');
      window.setTimeout(sfx.grumble, mover ? 60 : 0);
    } else if (st === 'ok') {
      a.play('SitHappy');
      a.busyUntil = this.time + 1.9;
      if (mover || prev === 'bad') {
        this.say(g, wishLine(this.puzzle, guest.wishes[salt % guest.wishes.length]!, 'ok', salt), 'ok');
        window.setTimeout(() => sfx.happy((g % 5) - 2), 60);
      }
    } else {
      a.play('SitIdle');
      if (mover) {
        this.say(g, WAIT_LINES[salt % WAIT_LINES.length]!, 'wait');
        window.setTimeout(sfx.wait, 60);
      }
    }
  }

  say(g: number, text: string, kind: Status): void {
    // One speech bubble at a time, so lines never pile up. A complaint is not talked over by a happy line.
    if (this.speaker >= 0 && this.speaker !== g && this.speakKind === 'bad' && kind !== 'bad' && this.time - this.speakAt < 0.6) return;
    this.overlay.querySelectorAll('.cc-say').forEach((e) => e.remove());
    this.speaker = g;
    this.speakKind = kind;
    this.speakAt = this.time;
    const b = this.bubbles[g]!;
    const el = document.createElement('div');
    el.className = `cc-say cc-say-${kind}`;
    el.textContent = text;
    b.appendChild(el);
    // Keep the speech bubble on screen.
    const r = el.getBoundingClientRect();
    const W = this.canvas.clientWidth;
    if (r.right > W - 6) el.style.translate = `${W - 6 - r.right}px 0`;
    else if (r.left < 6) el.style.translate = `${6 - r.left}px 0`;
    window.setTimeout(() => {
      el.remove();
      if (this.speaker === g && !b.querySelector('.cc-say')) this.speaker = -1;
    }, 2100);
  }

  select(g: number | null): void {
    this.selected = g;
    this.bubbles.forEach((b, i) => b.classList.toggle('cc-sel', i === g));
    if (g !== null) this.actors[g]!.bounce(2.4);
    this.refreshHints();
  }

  /** The seat under the guest you are holding glows. No hints: it says where, not whether. */
  private refreshHints(): void {
    const t = this.interactive && this.drag ? this.drag.target : -1;
    if (t === this.glowSeat) return;
    if (this.glowSeat >= 0) {
      const old = this.seatGlow[this.glowSeat]!;
      old.mats.forEach((m, i) => {
        m.emissive.copy(old.base[i]!.c);
        m.emissiveIntensity = old.base[i]!.i;
      });
      old.lines.forEach((l) => (l.visible = false));
    }
    this.glowSeat = t;
    if (t >= 0) {
      for (const m of this.seatGlow[t]!.mats) m.emissive.set(HL.seat);
      this.seatGlow[t]!.lines.forEach((l) => (l.visible = true));
    }
  }

  setInteractive(on: boolean): void {
    this.interactive = on;
    if (!on) {
      this.press = null;
      this.drag = null;
    }
    this.refreshHints();
  }

  /** Lunch is served: a little plate pops up in front of a seated guest. */
  private serve(g: number, delayMs: number): void {
    const s = this.seatOf[g]!;
    if (s < 0) return;
    const yaw = this.seatYaw(s);
    const base = this.seatPos(s);
    const food = new Group();
    food.position.set(base.x + Math.sin(yaw) * 0.42, base.y + 0.16, base.z + Math.cos(yaw) * 0.42);
    const kind = this.puzzle.scene.template === 'cinema' ? 3 : (g * 7 + s) % 3;
    if (kind === 3) {
      put(food, cyl(0.08, 0.06, 0.16, 14), mat('#e8553f'), 0, 0.08, 0);
      for (let i = 0; i < 6; i++) put(food, cyl(0.028, 0.028, 0.03, 6), mat('#fff3d6'), Math.cos(i * 1.2) * 0.04, 0.18, Math.sin(i * 1.2) * 0.04);
    } else {
      put(food, cyl(0.13, 0.1, 0.02, 20), mat('#fffaf0'), 0, 0.01, 0);
      if (kind === 0) {
        put(food, rbox(0.14, 0.03, 0.1, 0.012), mat('#f2c46b'), 0, 0.04, 0, { ry: 0.4 });
        put(food, rbox(0.15, 0.012, 0.11, 0.004), mat('#7fbf5a'), 0, 0.06, 0, { ry: 0.42 });
        put(food, rbox(0.14, 0.03, 0.1, 0.012), mat('#f2c46b'), 0, 0.08, 0, { ry: 0.4 });
      } else if (kind === 1) {
        put(food, cyl(0.09, 0.06, 0.07, 16), mat('#d8543c'), 0, 0.05, 0);
        put(food, cyl(0.08, 0.08, 0.01, 16), mat('#f7c873'), 0, 0.085, 0);
      } else {
        put(food, cyl(0.07, 0.07, 0.07, 3), mat('#f4a9bb'), 0, 0.055, 0);
        put(food, cyl(0.02, 0.02, 0.02, 8), mat('#e8553f'), 0, 0.1, 0);
      }
    }
    food.scale.setScalar(0.001);
    food.userData.popAt = this.time + delayMs / 1000;
    this.world.add(food);
    this.food.push(food);
  }

  /** Everyone is seated and happy. */
  celebrate(): void {
    this.actors.forEach((_a, g) => this.serve(g, 900 + g * 160));
    this.setInteractive(false);
    this.select(null);
    this.actors.forEach((a, i) => {
      window.setTimeout(() => {
        if (this.disposed) return;
        a.play('SitHappy');
        a.bounce(3.4);
        a.busyUntil = this.time + 3;
      }, i * 70);
    });
    this.zoomTo = 1.06;
    window.setTimeout(() => (this.zoomTo = 1), 900);
    window.setTimeout(() => {
      this.queueGroup.visible = false;
      this.fit();
    }, 1800);
    window.setTimeout(() => !this.disposed && this.actors.forEach((a) => a.sitting && a.play('SitEating', Math.random())), 3400);
  }

  /** Solved earlier: show the finished room, everyone eating. */
  showFinished(): void {
    this.actors.forEach((_a, g) => this.serve(g, 0));
    this.setInteractive(false);
    this.queueGroup.visible = false;
    this.fit();
    this.actors.forEach((a) => a.sitting && a.play('SitEating', Math.random()));
  }

  // -------------------------------------------------------------------------------------------
  // Guest creator preview: one guest on a little plinth

  showCreator(look: Look | null): void {
    if (!look) {
      if (this.creator) {
        this.scene.remove(this.creator.group);
        this.creator = null;
      }
      this.world.visible = true;
      this.actors.forEach((a) => (a.holder.visible = true));
      this.overlay.classList.remove('cc-hide');
      this.fit();
      return;
    }
    if (!this.creator) {
      const group = new Group();
      put(group, cyl(0.85, 0.95, 0.2, 40), mat('#e2b780'), 0, -0.1, 0);
      put(group, cyl(0.98, 1.02, 0.1, 40), mat('#b9804f'), 0, -0.25, 0);
      this.scene.add(group);
      this.creator = { group, actor: null };
      this.world.visible = false;
      this.actors.forEach((a) => (a.holder.visible = false));
      this.overlay.classList.add('cc-hide');
    }
    const c = this.creator;
    if (c.actor) c.group.remove(c.actor.holder);
    c.actor = new Actor(look, this.assets);
    c.actor.holder.rotation.y = c.actor.yaw = CAM_YAW;
    c.actor.play('Idle');
    c.actor.bounce(3);
    const actor = c.actor;
    window.setTimeout(() => actor.play('Idle'), 700);
    c.group.add(c.actor.holder);
    this.fit();
  }

  // -------------------------------------------------------------------------------------------
  // Pointer

  private local(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private guestAt(x: number, y: number): number | null {
    let best: number | null = null;
    let bestD = Math.max(30, this.ppu * 0.6);
    this.actors.forEach((a, g) => {
      const pt = this.toScreen(a.holder.position.clone().add(new Vector3(0, a.sitting ? 0.4 : 0.6, 0)));
      const d = Math.hypot(pt.x - x, (pt.y - y) * 0.8);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    });
    return best;
  }

  private seatAtScreen(x: number, y: number): number {
    let best = -1;
    let bestD = Math.max(28, this.ppu * 0.55);
    this.puzzle.scene.seats.forEach((s) => {
      const pt = this.toScreen(this.seatPos(s.id).add(new Vector3(0, 0.15, 0)));
      const d = Math.hypot(pt.x - x, pt.y - y);
      if (d < bestD) {
        bestD = d;
        best = s.id;
      }
    });
    return best;
  }

  private ground(x: number, y: number, height: number): Vector3 | null {
    const ndc = new Vector2((x / this.canvas.clientWidth) * 2 - 1, -(y / this.canvas.clientHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    return this.ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3());
  }

  private onDown = (e: PointerEvent): void => {
    this.cb.onTouch();
    if (!this.interactive || this.creator) return;
    const { x, y } = this.local(e);
    const g = this.guestAt(x, y);
    if (g === null) {
      // Tap-to-place: a guest is selected and the player taps a seat (or the queue).
      if (this.selected !== null) {
        const s = this.seatAtScreen(x, y);
        const sel = this.selected;
        if (s >= 0) this.cb.onPlace(sel, s);
        else {
          const hit = this.ground(x, y, 0);
          if (hit && hit.z > this.puzzle.scene.d / 2 + 0.5 && this.seatOf[sel]! >= 0) this.cb.onUnseat(sel);
          else this.cb.onSelect(null);
        }
      }
      return;
    }
    this.press = { g, x, y, id: e.pointerId };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* not critical */
    }
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.press || e.pointerId !== this.press.id) return;
    const { x, y } = this.local(e);
    if (!this.drag) {
      if (Math.hypot(x - this.press.x, y - this.press.y) < 7) return;
      const a = this.actors[this.press.g]!;
      this.drag = { g: this.press.g, target: -1, x: a.holder.position.x, z: a.holder.position.z, vx: 0 };
      a.setPose(false);
      a.play('Idle');
      a.yaw = CAM_YAW;
      a.bounce(3);
      sfx.pick();
      this.cb.onSelect(this.press.g);
    }
    this.trackDrag(x, y);
  };

  /** Moves the held guest under the pointer and works out which seat it is over. */
  private trackDrag(x: number, y: number): void {
    const d = this.drag;
    // The finger holds the guest around the middle; the feet hang below it.
    const hit = this.ground(x, y + this.ppu * 0.15, 0.55);
    if (!d || !hit) return;
    d.vx = hit.x - d.x;
    d.x = hit.x;
    d.z = hit.z;
    let best = -1;
    let bestD = 0.66;
    for (const s of this.puzzle.scene.seats) {
      const dd = Math.hypot(s.x - hit.x, s.z - hit.z - s.y * 0.6);
      if (dd < bestD && this.seatOf[d.g] !== s.id) {
        bestD = dd;
        best = s.id;
      }
    }
    if (best !== d.target) {
      d.target = best;
      if (best >= 0) sfx.tap();
      this.refreshHints();
    }
  }

  private onUp = (e: PointerEvent): void => {
    if (!this.press || e.pointerId !== this.press.id) return;
    const press = this.press;
    this.press = null;
    if (this.drag && e.type === 'pointerup') {
      const pt = this.local(e);
      this.trackDrag(pt.x, pt.y);
    }
    const d = this.drag;
    this.drag = null;
    if (!d) {
      // A tap: select this guest, or swap with the selected one.
      if (this.selected !== null && this.selected !== press.g && this.seatOf[press.g]! >= 0) this.cb.onPlace(this.selected, this.seatOf[press.g]!);
      else {
        sfx.tap();
        this.cb.onSelect(this.selected === press.g ? null : press.g);
      }
      return;
    }
    this.actors[d.g]!.tilt = 0;
    if (d.target >= 0) {
      this.cb.onPlace(d.g, d.target);
    } else if (this.seatOf[d.g]! >= 0 && d.z > this.puzzle.scene.d / 2 + 0.5) {
      this.cb.onUnseat(d.g);
    } else {
      sfx.back();
      this.settle(d.g, false);
    }
    this.cb.onSelect(null);
    this.refreshHints();
  };

  // -------------------------------------------------------------------------------------------

  private frame = (): void => {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    if (Math.abs(this.zoom - this.zoomTo) > 0.001) {
      this.zoom += (this.zoomTo - this.zoom) * Math.min(1, dt * 6);
      this.fit();
    }
    if (this.drag) {
      const a = this.actors[this.drag.g]!;
      const target = new Vector3(this.drag.x, 0.95, this.drag.z - 0.25);
      a.holder.position.lerp(target, Math.min(1, dt * 22));
      a.tilt = Math.max(-0.5, Math.min(0.5, -this.drag.vx * 2.2));
      this.drag.vx *= 0.8;
    }
    this.actors.forEach((a, g) => {
      a.update(dt);
      if (a.busyUntil && this.time > a.busyUntil) {
        a.busyUntil = 0;
        if (a.sitting && this.ev.guest[g] !== 'bad' && this.interactive) a.play('SitIdle', Math.random());
      }
    });
    // Now and then someone in the queue taps a foot.
    if (this.interactive && Math.floor(this.time / 5) !== Math.floor((this.time - dt) / 5)) {
      const waiting = this.actors.filter((a, g) => this.seatOf[g]! < 0 && !a.moving && this.drag?.g !== g);
      waiting.forEach((a) => a.play('Idle'));
      const pick = waiting[Math.floor(this.time * 7) % Math.max(1, waiting.length)];
      if (pick && waiting.length > 1) pick.play('Impatient');
    }
    this.creator?.actor?.update(dt);
    if (this.creator) this.creator.group.rotation.y = Math.sin(this.time * 0.8) * 0.25;
    for (const o of this.animated) {
      if (o.userData.bob) {
        o.position.x += Math.cos(this.time * 0.5) * dt * 0.12;
        o.rotation.y = Math.cos(this.time * 0.5) > 0 ? 0 : Math.PI;
      }
      if (o.userData.pulse) o.scale.setScalar(1 + Math.max(0, Math.sin(this.time * 9)) * 0.05);
    }
    if (this.glowSeat >= 0) {
      const k = 0.22 + Math.sin(this.time * 6) * 0.08;
      for (const m of this.seatGlow[this.glowSeat]!.mats) m.emissiveIntensity = k;
    }
    // The hovered seat pops up a touch; others settle back.
    this.seatGlow.forEach((g, i) => {
      if (!g.group) return;
      const want = i === this.glowSeat ? 1.08 : 1;
      const cur = g.group.scale.x;
      if (Math.abs(cur - want) > 0.001) g.group.scale.setScalar(cur + (want - cur) * Math.min(1, dt * 16));
    });
    for (const f of this.food) {
      const t = this.time - (f.userData.popAt as number);
      if (t < 0) continue;
      const k = t >= 0.5 ? 1 : 1 + Math.sin(t * 9) * Math.exp(-t * 6) * 0.6 - Math.exp(-t * 12);
      f.scale.setScalar(Math.max(0.001, k) * 1.6);
    }
    if (this.flicker) this.flicker.intensity = 13 + Math.sin(this.time * 3.1) * 3 + Math.sin(this.time * 7.7) * 2;
    this.renderer.render(this.scene, this.camera);

    // Wish bubbles follow their guests. Front guests keep theirs in place; a bubble behind that would
    // overlap one already placed is lifted just above it, and eases there so nothing jumps.
    const anchors = this.actors.map((a, g) => ({ g, pt: this.toScreen(a.holder.position.clone().add(new Vector3(0, a.sitting ? 1.0 : 1.32, 0))) }));
    anchors.sort((p, q) => q.pt.y - p.pt.y);
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    for (const { g, pt } of anchors) {
      const b = this.bubbles[g]!;
      const held = this.drag?.g === g;
      let y = pt.y;
      const w = b.offsetWidth;
      const h = b.offsetHeight;
      if (!held && w > 0) {
        for (let k = 0; k < 10; k++) {
          const hit = placed.find((o) => pt.x - w / 2 - 3 < o.x1 && pt.x + w / 2 + 3 > o.x0 && y - h - 3 < o.y1 && y > o.y0);
          if (!hit) break;
          y = hit.y0 - 2;
        }
        placed.push({ x0: pt.x - w / 2, x1: pt.x + w / 2, y0: y - h, y1: y });
      }
      const lift = (this.bubLift[g] ?? 0) + (pt.y - y - (this.bubLift[g] ?? 0)) * (held ? 1 : 0.25);
      this.bubLift[g] = lift;
      b.style.transform = `translate(${pt.x.toFixed(1)}px, ${(pt.y - lift).toFixed(1)}px) translate(-50%, -100%)`;
      b.style.zIndex = String(held || this.selected === g ? 9000 : this.speaker === g ? 8000 : Math.round(pt.y));
    }
  };

  dispose(): void {
    this.disposed = true;
    this.renderer.setAnimationLoop(null);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('resize', this.fit);
    this.overlay.textContent = '';
    this.renderer.dispose();
  }
}
