// The Candy Lab's little 3D stage: an invented candy turning on a plate (the Lab's preview), and the
// same candy drawn once into a picture (its icon on cards, van tags and the pantry).
import * as THREE from 'three';
import type { CandyId } from '../../../shared/farm/candies';
import { PATTERNS, type Recipe } from '../../../shared/farm/lab';
import { Batch, LookBatch, type Look } from './batch';
import { loadModels, type Models } from './models';
import { inventionBody, type Kind } from './plants';

export const lookOf = (r: Recipe): Look => ({ c1: new THREE.Color(r.colors[0]), c2: new THREE.Color(r.colors[1]), pat: PATTERNS.indexOf(r.pattern) });

const FACE = Math.PI / 4;

export class LabStage {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  private mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
  private plain = new Map<Kind, Batch>();
  private looks = new Map<Kind, LookBatch>();
  private turn = new THREE.Object3D();
  private body: THREE.Object3D | null = null;
  private plate: THREE.Mesh | null = null;
  private box = new THREE.Box3();
  private spin = 0;
  /** Pops the candy in when it changes. */
  private popAt = 0;

  constructor(
    private models: Models,
    opts: { canvas?: HTMLCanvasElement; plate?: boolean } = {},
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: true, alpha: true, preserveDrawingBuffer: !opts.canvas });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(new THREE.HemisphereLight('#fff8ee', '#d9b98a', 2.3));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.4);
    sun.position.set(3, 5, 4);
    this.scene.add(sun);
    this.scene.add(this.turn);
    if (opts.plate) {
      // A cream plate with a gold rim to stand the candy on.
      const g = new THREE.CylinderGeometry(0.34, 0.3, 0.07, 40);
      const plate = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#fff6e6', roughness: 0.5 }));
      plate.position.y = -0.035;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.022, 8, 48), new THREE.MeshStandardMaterial({ color: '#ffbf22', roughness: 0.3, metalness: 0.2 }));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0;
      this.scene.add(plate, rim);
      this.plate = plate;
    }
  }

  /** Shows a candy: its mix in beaker order, colours and pattern. */
  show(mix: CandyId[], look: Look): void {
    if (this.body) this.turn.remove(this.body);
    this.body = mix.length ? inventionBody(mix, look, FACE) : null;
    if (this.body) this.turn.add(this.body);
    this.measure();
    this.popAt = performance.now();
  }

  private batchFor(kind: Kind, look: boolean): Batch {
    const geo = this.models[kind as keyof Models];
    if (look) {
      let b = this.looks.get(kind);
      if (!b) this.looks.set(kind, (b = new LookBatch(this.scene, geo, 8, false)));
      return b;
    }
    let b = this.plain.get(kind);
    if (!b) this.plain.set(kind, (b = new Batch(this.scene, this.mat, geo, 8, false)));
    return b;
  }

  private draw(): void {
    this.turn.updateMatrixWorld(true);
    for (const b of this.plain.values()) b.begin();
    for (const b of this.looks.values()) b.begin();
    this.turn.traverseVisible((o) => {
      const kind = o.userData.kind as Kind | undefined;
      if (!kind) return;
      const look = o.userData.look as Look | undefined;
      if (look) (this.batchFor(kind, true) as LookBatch).pushLook(o, look);
      else this.batchFor(kind, false).push(o, o.userData.color as THREE.Color);
    });
    for (const b of this.plain.values()) b.end();
    for (const b of this.looks.values()) b.end();
  }

  /**
   * Measures the candy once, standing still, so the camera keeps still while it turns: the height it
   * stands, and the widest it gets as it turns.
   */
  private measure(): void {
    this.turn.rotation.y = 0;
    this.turn.scale.setScalar(1);
    this.draw();
    this.box.makeEmpty();
    for (const b of [...this.plain.values(), ...this.looks.values()]) {
      if (b.mesh.count === 0) continue;
      b.mesh.computeBoundingBox();
      this.box.union(b.mesh.boundingBox!);
    }
    if (this.box.isEmpty()) this.box.set(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 0.6, 0.3));
    const reach = Math.max(Math.abs(this.box.min.x), Math.abs(this.box.max.x), Math.abs(this.box.min.z), Math.abs(this.box.max.z)) * 1.2;
    this.box.min.x = this.box.min.z = -reach;
    this.box.max.x = this.box.max.z = reach;
    // The plate only has to show its front edge: the candy sets the framing.
    if (this.plate) this.box.expandByPoint(new THREE.Vector3(0, -0.07, 0.3));
  }

  private aim(aspect: number, fill: number): void {
    const c = this.box.getCenter(new THREE.Vector3());
    const size = this.box.getSize(new THREE.Vector3());
    const r = Math.max(size.y * 1.05, size.x / Math.min(1, aspect)) / 2;
    const dist = r / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) / fill;
    const dir = new THREE.Vector3(0, 0.36, 1).normalize();
    this.camera.aspect = aspect;
    this.camera.position.copy(c).addScaledVector(dir, dist);
    this.camera.lookAt(c);
    this.camera.updateProjectionMatrix();
  }

  /** One frame of the turning preview. */
  render(w: number, h: number, dt: number): void {
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.renderer.getPixelRatio() !== pr) this.renderer.setPixelRatio(pr);
    const cv = this.renderer.domElement;
    if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) this.renderer.setSize(w, h, false);
    this.spin += dt * 0.9;
    const k = Math.min(1, (performance.now() - this.popAt) / 450);
    const pop = k < 1 ? 1 + 2.4 * Math.pow(k - 1, 3) + 1.4 * Math.pow(k - 1, 2) : 1;
    this.turn.rotation.y = this.spin;
    this.turn.scale.setScalar(Math.max(0.001, pop));
    this.draw();
    this.aim(w / h, 0.9);
    this.renderer.render(this.scene, this.camera);
  }

  /** The candy as a still picture (a data URL), at three-quarter view. */
  still(px: number): string {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(px, px, false);
    this.turn.rotation.y = -0.5;
    this.turn.scale.setScalar(1);
    this.draw();
    this.aim(1, 0.95);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose(): void {
    for (const b of [...this.plain.values(), ...this.looks.values()]) b.dispose();
    this.mat.dispose();
    this.renderer.dispose();
  }
}

// ---------------------------------------------------------------- icons
const icons = new Map<string, string>();
const waiting = new Map<string, Promise<string>>();
let painter: Promise<LabStage> | null = null;

export const recipeKey = (r: Recipe): string => `${r.mix.join('+')}|${r.colors.join(',')}|${r.pattern}`;

/** A picture of an invented candy, drawn once and kept (one shared drawing surface for all of them). */
export const recipeIcon = (r: Recipe): Promise<string> => {
  const key = recipeKey(r);
  const done = icons.get(key);
  if (done) return Promise.resolve(done);
  const w = waiting.get(key);
  if (w) return w;
  painter ??= loadModels().then((m) => new LabStage(m));
  const p = painter.then((stage) => {
    stage.show(r.mix, lookOf(r));
    const url = stage.still(160);
    icons.set(key, url);
    waiting.delete(key);
    return url;
  });
  waiting.set(key, p);
  return p;
};

/** The icon if it is drawn already (so a list can show it without waiting a frame). */
export const recipeIconNow = (r: Recipe): string | undefined => icons.get(recipeKey(r));
