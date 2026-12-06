// Draws a three.js scene as if with ink and sketch pens on warm paper.
//
// Every mesh says how it should be drawn through userData:
//   pen:   a colour (hex) to fill it with, or null/undefined for plain paper
//   lines: false to skip ink outlines (sky, light patches, rings)
//   skip:  true to leave it out entirely
// Three passes: normals + depth (for the ink lines), flat pen colour, then one shader that lays
// down paper, the pen colour (a little off the lines, streaky, with gaps) and wobbly ink on top.
import {
  DepthTexture,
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
  type Camera,
  type Object3D,
} from 'three';

export const INK = '#3d2b22';

const FRAG = /* glsl */ `
  uniform sampler2D tN; uniform sampler2D tD; uniform sampler2D tC;
  uniform vec2 res; uniform float seed; uniform float dpr; uniform vec4 light; uniform float boil;
  uniform vec3 paperCol; uniform vec3 inkCol;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y); }
  float fbm(vec2 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
  vec4 nAt(vec2 uv){ vec4 t = texture2D(tN, uv); return vec4(t.xyz * 2.0 - 1.0, t.a); }
  float dAt(vec2 uv){ return texture2D(tD, uv).x; }
  float edgeAt(vec2 uv, float r){
    vec2 px = r / res; vec4 n0 = nAt(uv); float d0 = dAt(uv); float e = 0.0;
    for (int i = 0; i < 4; i++){
      float a = float(i) * 0.785398; vec2 o = vec2(cos(a), sin(a)) * px;
      vec4 na = nAt(uv + o); vec4 nb = nAt(uv - o);
      float da = dAt(uv + o); float db = dAt(uv - o);
      float both = max(max(na.a, nb.a), n0.a);
      e = max(e, both * smoothstep(0.3, 0.6, max(length(na.xyz - n0.xyz), length(nb.xyz - n0.xyz))));
      // Depth: a flat surface seen side-on changes depth evenly, so look for a kink, not a slope.
      e = max(e, both * smoothstep(0.0008, 0.002, abs(da + db - 2.0 * d0)));
    }
    return e;
  }
  void main(){
    vec2 frag = vUv * res; vec2 q = frag / dpr;
    vec3 paper = paperCol * (0.978 + 0.03 * fbm(q * 0.9 + 3.0));
    // Pen colour: shifted a little off the lines, spilling past them, streaky, with gaps.
    vec2 bo = (vec2(fbm(q / 90.0 + 3.1), fbm(q / 90.0 + 9.7)) - 0.5) * 7.0 * dpr / res;
    vec4 best = vec4(1.0); float bestK = 0.0;
    for (int i = 0; i < 7; i++){
      vec2 o = i == 0 ? vec2(0.0) : vec2(cos(float(i) * 1.0472), sin(float(i) * 1.0472)) * 2.0 * dpr / res;
      vec4 c = texture2D(tC, vUv + bo + o); float k = (1.0 - min(c.r, min(c.g, c.b))) * c.a;
      if (k > bestK){ bestK = k; best = c; }
    }
    vec3 pen = pow(best.rgb, vec3(0.4545));
    vec2 sd = mat2(0.883, -0.469, 0.469, 0.883) * q;
    float streak = noise(vec2(sd.x / 40.0, sd.y / 2.4)) * 0.6 + noise(vec2(sd.x / 8.0, sd.y / 1.2)) * 0.4;
    float cover = 0.66 + 0.34 * streak;
    float gap = smoothstep(0.7, 0.76, fbm(q / 15.0 + 11.3));
    float m = bestK > 0.02 ? cover * (1.0 - gap * 0.85) : 0.0;
    vec3 col = paper * mix(vec3(1.0), pen, m * 0.92);
    // Wobbly ink that is redrawn a few times a second.
    vec2 w = (vec2(noise(q / 30.0 + seed * 13.1), noise(q / 30.0 + seed * 7.7 + 31.0)) - 0.5) * (0.6 + boil) * dpr / res;
    float r = (1.0 + 0.4 * noise(q / 45.0 + seed * 3.0)) * dpr;
    float ink = edgeAt(vUv + w, r) * (0.8 + 0.2 * noise(q / 6.0));
    col = mix(col, inkCol, clamp(ink, 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** A #rrggbb colour as 0..1 values, straight to the screen. */
const srgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

export class PenRenderer {
  readonly renderer: WebGLRenderer;
  private rtN = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
  private rtC = new WebGLRenderTarget(1, 1);
  private lines = new MeshNormalMaterial();
  private noLines = new MeshNormalMaterial();
  private flat = new Map<string, MeshBasicMaterial>();
  private white = new MeshBasicMaterial({ color: '#ffffff' });
  private post: ShaderMaterial;
  private quadScene = new Scene();
  private quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private lightW = new Vector3(-0.35, 0.8, 0.5).normalize();
  private dpr: number;
  private boilMs: number;
  private meshes: Mesh[] = [];

  constructor(canvas: HTMLCanvasElement, opts: { boil?: 'off' | 'subtle' | 'strong' } = {}) {
    this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.dpr);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const mode = reduce ? 'off' : (opts.boil ?? 'subtle');
    const amp = { off: 0, subtle: 0.9, strong: 2.2 }[mode];
    this.boilMs = { off: 0, subtle: 250, strong: 125 }[mode];
    this.noLines.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(/}\s*$/, '  gl_FragColor.a = 0.0;\n}');
    };
    this.post = new ShaderMaterial({
      uniforms: {
        tN: { value: this.rtN.texture },
        tD: { value: this.rtN.depthTexture },
        tC: { value: this.rtC.texture },
        res: { value: [1, 1] },
        seed: { value: 0 },
        dpr: { value: this.dpr },
        light: { value: new Vector4() },
        boil: { value: amp },
        paperCol: { value: srgb('#fef6e8') },
        inkCol: { value: srgb(INK) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: FRAG,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.post);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  /** Paper and ink colours (sRGB-ish values straight to the screen). */
  setPaper(paper: string, ink = INK): void {
    this.post.uniforms.paperCol!.value = srgb(paper);
    this.post.uniforms.inkCol!.value = srgb(ink);
  }

  setSize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.rtN.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr));
    this.rtC.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr));
    this.post.uniforms.res!.value = [Math.round(w * this.dpr), Math.round(h * this.dpr)];
  }

  private flatMat(hex: string): MeshBasicMaterial {
    let m = this.flat.get(hex);
    if (!m) this.flat.set(hex, (m = new MeshBasicMaterial({ color: hex })));
    return m;
  }

  render(scene: Scene, camera: Camera, timeMs: number): void {
    // Light direction in view space for nothing more than keeping the uniform meaningful.
    const lv = this.lightW.clone().transformDirection(camera.matrixWorldInverse);
    (this.post.uniforms.light!.value as Vector4).set(lv.x, lv.y, lv.z, 0);
    this.post.uniforms.seed!.value = this.boilMs ? Math.floor(timeMs / this.boilMs) % 3 : 0;

    this.meshes.length = 0;
    scene.traverseVisible((o: Object3D) => {
      if ((o as Mesh).isMesh && !o.userData.skip) this.meshes.push(o as Mesh);
    });
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      if (o.userData.skip && o.visible) {
        o.visible = false;
        hidden.push(o);
      }
    });
    for (const m of this.meshes) m.material = m.userData.lines === false ? this.noLines : this.lines;
    const r = this.renderer;
    r.setRenderTarget(this.rtN);
    r.setClearColor('#000000', 0);
    r.clear();
    r.render(scene, camera);
    for (const m of this.meshes) m.material = m.userData.pen ? this.flatMat(m.userData.pen as string) : this.white;
    r.setRenderTarget(this.rtC);
    r.setClearColor('#ffffff', 1);
    r.clear();
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
    for (const o of hidden) o.visible = true;
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.rtN.dispose();
    this.rtC.dispose();
    this.renderer.dispose();
  }
}

/** Mark every mesh under `root` with a pen colour (or plain paper) and whether it gets ink lines. */
export const pen = <T extends Object3D>(root: T, colour: string | null, lines = true): T => {
  root.traverse((o) => {
    if ((o as Mesh).isMesh) {
      o.userData.pen = colour;
      o.userData.lines = lines;
    }
  });
  return root;
};
