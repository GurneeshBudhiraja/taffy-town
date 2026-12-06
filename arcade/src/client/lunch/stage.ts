// Lunch Bunch: the drawn diorama. Guests, drag and drop, wish signs, reactions. Loaded lazily.
import { Clock, Group, Mesh, OrthographicCamera, Plane, Raycaster, Scene as ThreeScene, Vector2, Vector3, type Material, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Look, Puzzle, Species, Status, Tag } from '../../shared/cafe/types';
import { WAIT_LINES, wishLine } from '../../shared/cafe/wishes';
import { sfx } from '../cafe/audio';
import { tagIcon, wishTile } from './icons';
import { PenRenderer } from './pen';
import { tintHex } from './tints';
import { isRainy } from './weather';
import { PAPER, PEN, SEAT_TOP, SKY, box, buildWorld, cyl, put, type Rain } from './world';

export type Assets = { guests: GLTF };
export const loadAssets = async (): Promise<Assets> => ({ guests: await new GLTFLoader().loadAsync('/lunch/guests.glb') });

export type Eval = { wish: Status[][]; guest: Status[] };
export type StageEvents = {
  onPlace: (guest: number, seat: number) => void;
  onUnseat: (guest: number) => void;
  onSelect: (guest: number | null) => void;
  onTouch: () => void;
};

const weatherFor = (p: Puzzle): { rain: boolean; sky: string } => {
  const wet = isRainy(p);
  return { rain: wet, sky: wet ? SKY.rain : SKY[p.scene.mood] };
};

const CAM_YAW = (24 * Math.PI) / 180;
const CAM_PITCH = (50 * Math.PI) / 180;
const GUEST_SCALE = 1.38;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Mode = 'idle' | 'impatient' | 'lifted' | 'happy' | 'sitIdle' | 'sad' | 'eating';

class Actor {
  holder = new Group();
  private body = new Group();
  private mouths: Record<string, Object3D[]> = { happy: [], flat: [], sad: [] };
  private tween: { from: Vector3; to: Vector3; t: number; dur: number; hop: number; done?: () => void } | null = null;
  private squash = 0;
  private squashV = 0;
  private mode: Mode = 'idle';
  private modeT = 0;
  private phase = Math.random() * 10;
  yaw = CAM_YAW;
  tilt = 0;
  home = new Vector3();
  sitting = false;
  busyUntil = 0;

  constructor(look: Look, assets: Assets) {
    const src = assets.guests.scene.getObjectByName(`guest-${look.species}`)!;
    const model = src.clone(true);
    model.position.set(0, 0, 0);
    model.scale.setScalar(GUEST_SCALE);
    const colour = tintHex(look.tint);
    model.traverse((o) => {
      if (o.name.startsWith('mouth-')) {
        const k = o.name.slice(6).replace(/\d+$/, '');
        (this.mouths[k] ??= []).push(o);
      }
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as Material).name;
      // Faces are clean dots of pen: no ink outlines on eyes, mouth, blush or shine.
      const face = /^(eye|shine|blush|mouth)/.test(mesh.name) || /^(eye|shine|blush|mouth)/.test(mesh.parent?.name ?? '');
      mesh.userData.pen = name === 'guest-body' ? colour : name === 'dark' ? PEN.dark : name === 'pen-pink' ? PEN.rose : face ? '#ffffff' : null;
      mesh.userData.lines = !face && name !== 'pen-pink';
    });
    this.body.add(model);
    this.holder.add(this.body);
    this.play('idle');
  }

  play(mode: Mode, offset = 0): void {
    if (this.mode !== mode) this.modeT = offset;
    this.mode = mode;
    const face = mode === 'sad' ? 'sad' : mode === 'idle' || mode === 'sitIdle' || mode === 'impatient' ? 'flat' : 'happy';
    for (const k of Object.keys(this.mouths)) for (const o of this.mouths[k]!) o.visible = k === face;
  }
  setPose(sitting: boolean): void {
    this.sitting = sitting;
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
    this.modeT += dt;
    const t = this.modeT + this.phase;
    if (this.tween) {
      const tw = this.tween;
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      this.holder.position.lerpVectors(tw.from, tw.to, ease(tw.t));
      this.holder.position.y += Math.sin(Math.PI * tw.t) * tw.hop;
      if (tw.t >= 1) {
        this.tween = null;
        tw.done?.();
      }
    }
    // Hand-made animation on the inner body: breathing, hops, wiggles, a droop when unhappy.
    const b = this.body;
    let y = 0;
    let rz = 0;
    let rx = 0;
    let sy = 1;
    switch (this.mode) {
      case 'idle':
        sy = 1 + Math.sin(t * 2.2) * 0.02;
        break;
      case 'impatient':
        y = Math.max(0, Math.sin(this.modeT * 14)) * 0.035 * (this.modeT < 1.2 ? 1 : 0);
        rz = Math.sin(this.modeT * 7) * 0.05;
        break;
      case 'lifted':
        rz = Math.sin(t * 9) * 0.12;
        sy = 1.06;
        break;
      case 'happy':
        y = Math.abs(Math.sin(this.modeT * 9)) * 0.05 * Math.max(0, 1 - this.modeT / 1.6);
        rz = Math.sin(this.modeT * 12) * 0.08 * Math.max(0, 1 - this.modeT / 1.6);
        sy = 1 + Math.sin(t * 2.4) * 0.02;
        break;
      case 'sitIdle':
        sy = 1 + Math.sin(t * 2) * 0.018;
        break;
      case 'sad':
        rx = 0.18;
        rz = Math.sin(t * 1.3) * 0.06;
        sy = 0.95;
        break;
      case 'eating':
        rx = Math.max(0, Math.sin(t * 3.2)) * 0.15;
        break;
    }
    b.position.y = y;
    b.rotation.set(rx, 0, rz);
    // Squash and stretch on a little spring.
    this.squashV += (-this.squash * 170 - this.squashV * 13) * dt;
    this.squash += this.squashV * dt;
    const s = Math.max(-0.35, Math.min(0.35, this.squash));
    this.holder.scale.set(1 - s * 0.5, (1 + s) * sy, 1 - s * 0.5);
    this.holder.rotation.y += wrap(this.yaw - this.holder.rotation.y) * Math.min(1, dt * 12);
    this.holder.rotation.z += (this.tilt - this.holder.rotation.z) * Math.min(1, dt * 10);
  }
}

export class Stage {
  private pen: PenRenderer;
  private scene = new ThreeScene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  private world = new Group();
  private rain: Rain | null = null;
  private actors: Actor[] = [];
  private rings: Mesh[] = [];
  private bubbles: HTMLElement[] = [];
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
    this.pen = new PenRenderer(canvas);
    this.pen.setPaper(PAPER[p.scene.mood]);

    const built = buildWorld(p.scene, weatherFor(p));
    this.world.add(built.root);
    this.rain = built.rain;

    for (const s of p.scene.seats) {
      const ring = put(this.world, cyl(0.2, 0.2, 0.01, 28), s.x, s.y + SEAT_TOP[s.kind] + 0.03, s.z, { pen: PEN.honey, lines: false });
      ring.visible = false;
      this.rings.push(ring);
      for (const tag of s.tags) {
        const el = document.createElement('div');
        el.className = 'lb-seattag';
        el.innerHTML = tagIcon(p.scene, tag);
        overlay.appendChild(el);
        this.seatTags.push({ el, seat: s.id, tag });
      }
    }

    // The queue waits behind a dashed line in front of the room.
    const n = p.guests.length;
    const rows = n > 6 ? 2 : 1;
    const perRow = Math.ceil(n / rows);
    const pitch = 0.98;
    this.queueZ = p.scene.d / 2 + 0.95 + (rows > 1 ? 0.55 : 0);
    this.queueX = this.queueZ * Math.tan(CAM_YAW) * 0.85;
    const lineW = Math.max(3, perRow * pitch + 0.6);
    for (let i = 0; i * 0.32 < lineW; i++) put(this.queueGroup, box(0.16, 0.006, 0.03), this.queueX - lineW / 2 + i * 0.32, 0.004, p.scene.d / 2 + 0.38, { pen: PEN.grey, lines: false });
    this.world.add(this.queueGroup);
    for (let i = 0; i < n; i++) {
      const row = rows > 1 && i >= perRow ? 1 : 0;
      const k = row ? i - perRow : i;
      const count = row ? n - perRow : perRow;
      this.queueSlots.push(new Vector3(this.queueX + (k - (count - 1) / 2) * pitch + (rows > 1 ? (row ? pitch / 4 : -pitch / 4) : 0), 0, this.queueZ + (rows > 1 ? (row ? 0.55 : -0.55) : 0)));
    }
    this.scene.add(this.world);

    p.guests.forEach((g, i) => {
      const a = new Actor(g, assets);
      a.home.copy(this.queueSlots[i]!);
      a.holder.position.copy(a.home);
      a.holder.rotation.y = a.yaw = CAM_YAW + (((i * 37) % 9) - 4) * 0.035;
      this.scene.add(a.holder);
      this.actors.push(a);
      const b = document.createElement('div');
      b.className = 'lb-bub';
      b.innerHTML = `<div class="lb-tiles">${g.wishes.map((w) => `<span class="lb-tile">${wishTile(p, w)}</span>`).join('')}</div><span class="lb-okmark" aria-hidden="true">✓</span>`;
      overlay.appendChild(b);
      this.bubbles.push(b);
    });

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onUp);
    window.addEventListener('resize', this.fit);
    this.fit();
    this.pen.renderer.setAnimationLoop(this.frame);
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
    this.pen.setSize(W, H);
    // The guest maker looks at the guest's face; the room is seen from above.
    const pitch = this.creator ? (16 * Math.PI) / 180 : CAM_PITCH;
    const dir = new Vector3(Math.sin(CAM_YAW) * Math.cos(pitch), Math.sin(pitch), Math.cos(CAM_YAW) * Math.cos(pitch));
    this.camera.position.copy(dir.multiplyScalar(30));
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1);
    const pts: Vector3[] = [];
    if (this.creator) {
      for (const [x, y, z] of [[-0.75, -0.05, 0.6], [0.75, -0.05, 0.6], [-0.75, 0.75, 0], [0.75, 0.75, 0]] as const) pts.push(new Vector3(x, y, z));
    } else {
      // Frame what matters: every seat (with a guest and sign on it), the queue, and a little of the
      // back wall. Far corners of the room may be cropped on narrow phones.
      const { d } = this.puzzle.scene;
      for (const s of this.puzzle.scene.seats) {
        for (const [dx, dz] of [[-0.55, -0.45], [0.55, -0.45], [-0.55, 0.45], [0.55, 0.45]] as const) pts.push(new Vector3(s.x + dx, s.y, s.z + dz));
        pts.push(new Vector3(s.x, s.y + SEAT_TOP[s.kind] + 1.15, s.z));
      }
      const xs = this.puzzle.scene.seats.map((s) => s.x);
      pts.push(new Vector3(Math.min(...xs) - 0.6, 1.0, -d / 2), new Vector3(Math.max(...xs) + 0.6, 1.0, -d / 2));
      if (this.queueGroup.visible) {
        for (const q of this.queueSlots) {
          pts.push(new Vector3(q.x - 0.5, 0, q.z + 0.4), new Vector3(q.x + 0.5, 0, q.z + 0.4), new Vector3(q.x, 1.4, q.z));
        }
      }
    }
    let r0 = Infinity, r1 = -Infinity, u0 = Infinity, u1 = -Infinity;
    for (const v of pts) {
      r0 = Math.min(r0, v.dot(right));
      r1 = Math.max(r1, v.dot(right));
      u0 = Math.min(u0, v.dot(up));
      u1 = Math.max(u1, v.dot(up));
    }
    // Phones: fill the width. Wide screens: keep the room a comfortable size in the middle.
    const safeW = Math.min(W - 8, Math.max(380, H * 0.95));
    const safeH = Math.max(120, H - this.insets.top - this.insets.bottom);
    this.ppu = Math.min(safeW / (r1 - r0), safeH / (u1 - u0), 190) * this.zoom;
    const cx = (r0 + r1) / 2;
    const cy = (u0 + u1) / 2;
    const sx = W / 2;
    const sy = this.insets.top + safeH / 2;
    this.camera.left = cx - sx / this.ppu;
    this.camera.right = this.camera.left + W / this.ppu;
    this.camera.top = cy + sy / this.ppu;
    this.camera.bottom = this.camera.top - H / this.ppu;
    this.camera.updateProjectionMatrix();
    this.overlay.style.setProperty('--tile', `${Math.round(Math.max(20, Math.min(34, this.ppu * 0.32)))}px`);
    this.placeSeatTags();
  };

  private toScreen(v: Vector3): { x: number; y: number } {
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.canvas.clientWidth, y: ((1 - p.y) / 2) * this.canvas.clientHeight };
  }

  private seatPos(s: number): Vector3 {
    const seat = this.puzzle.scene.seats[s]!;
    return new Vector3(seat.x, seat.y + SEAT_TOP[seat.kind], seat.z);
  }

  guestScreen(g: number): { x: number; y: number } {
    return this.toScreen(this.actors[g]!.holder.position.clone().add(new Vector3(0, 0.25, 0)));
  }
  seatScreen(s: number): { x: number; y: number } {
    return this.toScreen(this.seatPos(s).add(new Vector3(0, 0.15, 0)));
  }

  private placeSeatTags(): void {
    for (const t of this.seatTags) {
      const pt = this.toScreen(this.seatPos(t.seat).add(new Vector3(0, 0.02, 0.32)));
      t.el.style.transform = `translate(${pt.x}px, ${pt.y}px) translate(-50%, -50%)`;
    }
  }

  // -------------------------------------------------------------------------------------------
  // State from the game

  private seatYaw(s: number): number {
    const face = this.puzzle.scene.seats[s]!.face;
    const d = wrap((face * Math.PI) / 2 - CAM_YAW);
    return CAM_YAW + Math.max(-0.6, Math.min(0.6, d));
  }

  private settle(g: number, instant: boolean, after?: () => void): void {
    const a = this.actors[g]!;
    const s = this.seatOf[g]!;
    const to = s >= 0 ? this.seatPos(s) : a.home.clone();
    const arrive = () => {
      a.setPose(s >= 0);
      a.tilt = 0;
      if (s >= 0) a.play(this.ev.guest[g] === 'bad' ? 'sad' : 'sitIdle', Math.random());
      else a.play('idle', Math.random() * 2);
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
    a.play('lifted');
    a.moveTo(to, Math.min(0.42, 0.16 + dist * 0.06), Math.min(0.8, 0.22 + dist * 0.1), arrive);
  }

  /** Bring the diorama in line with the game. `mover` is the guest the player just placed. */
  sync(seatOf: number[], ev: Eval, opts: { mover?: number; instant?: boolean } = {}): void {
    const prevSeat = this.seatOf;
    const prev = this.ev;
    this.seatOf = seatOf.slice();
    this.ev = ev;
    this.puzzle.guests.forEach((_guest, g) => {
      const moved = prevSeat[g] !== seatOf[g] || g === opts.mover || !!opts.instant;
      const statusChanged = prev.guest[g] !== ev.guest[g];
      const tiles = this.bubbles[g]!.querySelectorAll('.lb-tile');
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
      a.play('sad');
      const i = this.ev.wish[g]!.indexOf('bad');
      this.say(g, wishLine(this.puzzle, guest.wishes[i]!, 'bad', salt), 'bad');
      this.bubbles[g]!.classList.remove('lb-shake');
      void this.bubbles[g]!.offsetWidth;
      this.bubbles[g]!.classList.add('lb-shake');
      window.setTimeout(sfx.grumble, mover ? 60 : 0);
    } else if (st === 'ok') {
      a.play('happy');
      a.busyUntil = this.time + 1.9;
      if (mover || prev === 'bad') {
        this.say(g, wishLine(this.puzzle, guest.wishes[salt % guest.wishes.length]!, 'ok', salt), 'ok');
        window.setTimeout(() => sfx.happy((g % 5) - 2), 60);
      }
    } else {
      a.play('sitIdle');
      if (mover) {
        this.say(g, WAIT_LINES[salt % WAIT_LINES.length]!, 'wait');
        window.setTimeout(sfx.wait, 60);
      }
    }
  }

  say(g: number, text: string, kind: Status): void {
    const b = this.bubbles[g]!;
    b.querySelector('.lb-say')?.remove();
    const el = document.createElement('div');
    el.className = `lb-say lb-say-${kind}`;
    el.textContent = text;
    b.appendChild(el);
    const r = el.getBoundingClientRect();
    const W = this.canvas.clientWidth;
    if (r.right > W - 6) el.style.translate = `${W - 6 - r.right}px 0`;
    else if (r.left < 6) el.style.translate = `${6 - r.left}px 0`;
    window.setTimeout(() => el.remove(), 2200);
  }

  select(g: number | null): void {
    this.selected = g;
    this.bubbles.forEach((b, i) => b.classList.toggle('lb-sel', i === g));
    if (g !== null) this.actors[g]!.bounce(2.4);
    this.refreshHints();
  }

  /** Seat circles and "this is a window seat" badges for the guest in hand. */
  private refreshHints(): void {
    const g = this.drag?.g ?? this.selected;
    const tags = new Set<Tag>();
    if (g !== null && g !== undefined) for (const w of this.puzzle.guests[g]!.wishes) if (w.t === 'tag' || w.t === 'notag') tags.add(w.tag);
    for (const t of this.seatTags) t.el.classList.toggle('lb-on', tags.has(t.tag));
    const active = this.interactive && g !== null && g !== undefined;
    this.rings.forEach((ring, s) => {
      const target = this.drag?.target === s;
      const taken = this.seatOf.includes(s) && this.seatOf[g ?? -1] !== s;
      ring.visible = active && (target || !taken);
      ring.userData.pen = target ? PEN.apricot : PEN.honey;
      ring.userData.target = target;
    });
  }

  setInteractive(on: boolean): void {
    this.interactive = on;
    if (!on) {
      this.press = null;
      this.drag = null;
    }
    this.refreshHints();
  }

  /** A little plate of food pops up in front of a seated guest. */
  private serve(g: number, delayMs: number): void {
    const s = this.seatOf[g]!;
    if (s < 0) return;
    // In front of the guest's face (they turn towards us), held up like a proud lunch.
    const yaw = this.seatYaw(s);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const base = this.seatPos(s);
    const food = new Group();
    food.position.set(base.x + fx * 0.36, base.y + 0.12, base.z + fz * 0.36);
    food.userData.size = 1.45;
    const kind = this.puzzle.scene.template === 'cinema' ? 3 : (g * 7 + s) % 3;
    if (kind === 3) {
      put(food, cyl(0.08, 0.06, 0.16, 14), 0, 0.08, 0, { pen: PEN.terracotta });
      for (let i = 0; i < 5; i++) put(food, cyl(0.03, 0.03, 0.03, 6), Math.cos(i * 1.3) * 0.04, 0.18, Math.sin(i * 1.3) * 0.04);
    } else {
      put(food, cyl(0.13, 0.1, 0.02, 20), 0, 0.01, 0);
      if (kind === 0) {
        put(food, box(0.14, 0.03, 0.1, 0.012), 0, 0.04, 0, { pen: PEN.honey, ry: 0.4 });
        put(food, box(0.15, 0.012, 0.11, 0.004), 0, 0.06, 0, { pen: PEN.sage, ry: 0.42, lines: false });
        put(food, box(0.14, 0.03, 0.1, 0.012), 0, 0.08, 0, { pen: PEN.honey, ry: 0.4 });
      } else if (kind === 1) {
        put(food, cyl(0.09, 0.06, 0.07, 16), 0, 0.05, 0, { pen: PEN.rose });
        put(food, cyl(0.08, 0.08, 0.01, 16), 0, 0.085, 0, { pen: PEN.apricot, lines: false });
      } else {
        put(food, cyl(0.07, 0.07, 0.07, 3), 0, 0.055, 0, { pen: PEN.rose });
        put(food, cyl(0.02, 0.02, 0.02, 8), 0, 0.1, 0, { pen: PEN.terracotta, lines: false });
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
        a.play('happy');
        a.bounce(3.4);
        a.busyUntil = this.time + 3;
      }, i * 90);
    });
    this.zoomTo = 1.06;
    window.setTimeout(() => (this.zoomTo = 1), 900);
    window.setTimeout(() => {
      this.queueGroup.visible = false;
      this.fit();
    }, 1800);
    window.setTimeout(() => !this.disposed && this.actors.forEach((a) => a.sitting && a.play('eating', Math.random())), 3400);
  }

  /** Solved earlier: show the finished room, everyone eating. */
  showFinished(): void {
    this.actors.forEach((_a, g) => this.serve(g, 0));
    this.setInteractive(false);
    this.queueGroup.visible = false;
    this.fit();
    this.actors.forEach((a) => a.sitting && a.play('eating', Math.random()));
  }

  // -------------------------------------------------------------------------------------------
  // Guest maker preview: one guest on a little round rug

  showCreator(look: Look | null): void {
    if (!look) {
      if (this.creator) {
        this.scene.remove(this.creator.group);
        this.creator = null;
      }
      this.world.visible = true;
      this.actors.forEach((a) => (a.holder.visible = true));
      this.overlay.classList.remove('lb-hide');
      this.fit();
      return;
    }
    if (!this.creator) {
      const group = new Group();
      put(group, cyl(0.6, 0.6, 0.03, 40), 0, -0.015, 0, { pen: '#f3e3c3' });
      this.scene.add(group);
      this.creator = { group, actor: null };
      this.world.visible = false;
      this.actors.forEach((a) => (a.holder.visible = false));
      this.overlay.classList.add('lb-hide');
    }
    const c = this.creator;
    if (c.actor) c.group.remove(c.actor.holder);
    c.actor = new Actor(look, this.assets);
    c.actor.holder.scale.setScalar(1);
    c.actor.holder.rotation.y = c.actor.yaw = CAM_YAW;
    c.actor.play('happy');
    c.actor.bounce(3);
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
    let bestD = Math.max(30, this.ppu * 0.38);
    this.actors.forEach((a, g) => {
      const pt = this.toScreen(a.holder.position.clone().add(new Vector3(0, 0.2, 0)));
      const d = Math.hypot(pt.x - x, (pt.y - y) * 0.85);
      if (d < bestD) {
        bestD = d;
        best = g;
      }
    });
    return best;
  }

  private seatAtScreen(x: number, y: number): number {
    let best = -1;
    let bestD = Math.max(28, this.ppu * 0.4);
    this.puzzle.scene.seats.forEach((s) => {
      const pt = this.toScreen(this.seatPos(s.id).add(new Vector3(0, 0.1, 0)));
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
      if (this.selected !== null) {
        const s = this.seatAtScreen(x, y);
        const sel = this.selected;
        if (s >= 0) this.cb.onPlace(sel, s);
        else {
          const hit = this.ground(x, y, 0);
          if (hit && hit.z > this.puzzle.scene.d / 2 + 0.3 && this.seatOf[sel]! >= 0) this.cb.onUnseat(sel);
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
      a.play('lifted');
      a.yaw = CAM_YAW;
      a.bounce(3);
      sfx.pick();
      this.cb.onSelect(this.press.g);
    }
    this.trackDrag(x, y);
  };

  private trackDrag(x: number, y: number): void {
    const d = this.drag;
    const hit = this.ground(x, y + this.ppu * 0.12, 0.35);
    if (!d || !hit) return;
    d.vx = hit.x - d.x;
    d.x = hit.x;
    d.z = hit.z;
    let best = -1;
    let bestD = 0.5;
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
      if (this.selected !== null && this.selected !== press.g && this.seatOf[press.g]! >= 0) this.cb.onPlace(this.selected, this.seatOf[press.g]!);
      else {
        sfx.tap();
        this.cb.onSelect(this.selected === press.g ? null : press.g);
      }
      return;
    }
    this.actors[d.g]!.tilt = 0;
    if (d.target >= 0) this.cb.onPlace(d.g, d.target);
    else if (this.seatOf[d.g]! >= 0 && d.z > this.puzzle.scene.d / 2 + 0.3) this.cb.onUnseat(d.g);
    else {
      sfx.back();
      this.settle(d.g, false);
    }
    this.cb.onSelect(null);
    this.refreshHints();
  };

  // -------------------------------------------------------------------------------------------

  private frame = (now: number): void => {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.time += dt;
    if (Math.abs(this.zoom - this.zoomTo) > 0.001) {
      this.zoom += (this.zoomTo - this.zoom) * Math.min(1, dt * 6);
      this.fit();
    }
    if (this.drag) {
      const a = this.actors[this.drag.g]!;
      a.holder.position.lerp(new Vector3(this.drag.x, 0.3, this.drag.z), Math.min(1, dt * 22));
      a.tilt = Math.max(-0.5, Math.min(0.5, -this.drag.vx * 2.2));
      this.drag.vx *= 0.8;
    }
    this.actors.forEach((a, g) => {
      a.update(dt);
      if (a.busyUntil && this.time > a.busyUntil) {
        a.busyUntil = 0;
        if (a.sitting && this.ev.guest[g] !== 'bad' && this.interactive) a.play('sitIdle', Math.random());
      }
    });
    // Now and then someone in the queue gets impatient.
    if (this.interactive && Math.floor(this.time / 4) !== Math.floor((this.time - dt) / 4)) {
      const waiting = this.actors.filter((a, g) => this.seatOf[g]! < 0 && !a.moving && this.drag?.g !== g);
      const pick = waiting[Math.floor(this.time * 7) % Math.max(1, waiting.length)];
      if (pick && waiting.length > 1) {
        pick.play('impatient');
        window.setTimeout(() => pick.play('idle'), 1300);
      }
    }
    this.creator?.actor?.update(dt);
    if (this.creator) this.creator.group.rotation.y = Math.sin(this.time * 0.8) * 0.25;
    this.rain?.step(dt);
    for (const f of this.food) {
      const t = this.time - (f.userData.popAt as number);
      if (t < 0) continue;
      const k = t >= 0.5 ? 1 : 1 + Math.sin(t * 9) * Math.exp(-t * 6) * 0.6 - Math.exp(-t * 12);
      f.scale.setScalar(Math.max(0.001, (t >= 0.5 ? 1 : k) * (f.userData.size as number)));
    }
    for (const ring of this.rings) ring.scale.setScalar(ring.userData.target ? 1.2 + Math.sin(this.time * 10) * 0.08 : 1);
    this.pen.render(this.scene, this.camera, now);

    // Wish signs follow their guests.
    this.actors.forEach((a, g) => {
      const b = this.bubbles[g]!;
      const pt = this.toScreen(a.holder.position.clone().add(new Vector3(0, 0.7, 0)));
      b.style.transform = `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px) translate(-50%, -100%)`;
      b.style.zIndex = String(this.drag?.g === g || this.selected === g ? 9000 : Math.round(pt.y));
    });
  };

  dispose(): void {
    this.disposed = true;
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('resize', this.fit);
    this.overlay.textContent = '';
    this.pen.dispose();
  }
}

export type { Species };
