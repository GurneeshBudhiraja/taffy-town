// Drawing many copies of one model in one go (instancing), shared by the farm and the Candy Lab.
import * as THREE from 'three';

const WHITE = new THREE.Color('#ffffff');

/** One kind of model drawn in one go. Grows when it runs out of room. */
export class Batch {
  mesh!: THREE.InstancedMesh;
  nodes: THREE.Object3D[] = [];
  protected n = 0;
  protected cap = 0;
  constructor(
    protected scene: THREE.Object3D,
    protected mat: THREE.Material,
    readonly geo: THREE.BufferGeometry,
    cap: number,
    protected shadow = true,
  ) {
    this.build(cap);
  }
  protected build(cap: number): void {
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

/** How an invented candy's part is painted: its two colours and pattern (0 solid, 1 stripes, 2 dots, 3 swirl). */
export type Look = { c1: THREE.Color; c2: THREE.Color; pat: number };

/**
 * The material for invented candy. The model's own face colours become light and shade only (so a
 * lollipop's swirl or a cane's stripes still show), and the player's two colours are laid over the
 * part in its pattern, measured on the model itself so the pattern turns with the candy.
 */
export const lookMaterial = (geo: THREE.BufferGeometry): THREE.MeshStandardMaterial => {
  geo.computeBoundingBox();
  const size = geo.boundingBox!.getSize(new THREE.Vector3());
  const freq = 4.5 / Math.max(0.05, size.x, size.y, size.z);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFreq = { value: freq };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aColor2;\nattribute float aPat;\nuniform float uFreq;\nvarying vec3 vC1;\nvarying vec3 vC2;\nvarying float vPat;\nvarying float vLum;\nvarying vec3 vObj;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvObj = position * uFreq;\nvC2 = aColor2;\nvPat = aPat;\nvLum = dot(color.rgb, vec3(0.299, 0.587, 0.114));\n#ifdef USE_INSTANCING_COLOR\nvC1 = instanceColor.rgb;\n#else\nvC1 = vec3(1.0);\n#endif',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vC1;\nvarying vec3 vC2;\nvarying float vPat;\nvarying float vLum;\nvarying vec3 vObj;')
      .replace(
        '#include <color_fragment>',
        [
          'float m = 0.0;',
          'if (vPat > 0.5 && vPat < 1.5) m = step(0.5, fract(vObj.y * 0.9 + vObj.x * 0.35));',
          'else if (vPat > 1.5 && vPat < 2.5) { vec3 q = fract(vObj * 0.8) - 0.5; m = step(length(q), 0.3); }',
          'else if (vPat > 2.5) { float a = atan(vObj.z, vObj.x) / 6.2832; m = step(0.5, fract(a * 4.0 + vObj.y * 0.35)); }',
          'float shade = 0.5 + 0.5 * smoothstep(0.0, 0.85, vLum);',
          'diffuseColor.rgb *= mix(vC1, vC2, m) * shade;',
        ].join('\n'),
      );
  };
  m.customProgramCacheKey = () => 'candy-look';
  return m;
};

/** A batch for invented candy: each copy also carries its second colour and pattern. */
export class LookBatch extends Batch {
  private declare c2: THREE.InstancedBufferAttribute;
  private declare pat: THREE.InstancedBufferAttribute;
  constructor(scene: THREE.Object3D, geo: THREE.BufferGeometry, cap: number, shadow = true) {
    // Its own copy of the model, so the extra attributes do not reach the farm's ordinary batches.
    const own = geo.clone();
    super(scene, lookMaterial(own), own, cap, shadow);
  }
  protected override build(cap: number): void {
    const oldC2 = this.c2 as THREE.InstancedBufferAttribute | undefined;
    const oldPat = this.pat as THREE.InstancedBufferAttribute | undefined;
    this.c2 = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    this.pat = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
    this.c2.setUsage(THREE.DynamicDrawUsage);
    this.pat.setUsage(THREE.DynamicDrawUsage);
    if (oldC2 && oldPat) {
      this.c2.array.set(oldC2.array);
      this.pat.array.set(oldPat.array);
    }
    this.geo.setAttribute('aColor2', this.c2);
    this.geo.setAttribute('aPat', this.pat);
    super.build(cap);
  }
  pushLook(o: THREE.Object3D, look: Look): void {
    const k = this.n;
    this.push(o, look.c1);
    this.c2.setXYZ(k, look.c2.r, look.c2.g, look.c2.b);
    this.pat.setX(k, look.pat);
  }
  override end(): void {
    super.end();
    this.c2.needsUpdate = true;
    this.pat.needsUpdate = true;
  }
  override dispose(): void {
    super.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}
