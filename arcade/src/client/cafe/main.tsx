// SPIKE: prove three + owner's guest GLBs render and animate in the test browser.
const root = document.getElementById('root')!;
root.style.cssText = 'position:fixed;inset:0;background:#f4e7d3';
const canvas = document.createElement('canvas');
canvas.style.cssText = 'width:100%;height:100%;display:block';
root.appendChild(canvas);

void (async () => {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  cam.position.set(0.5, 0.6, 0.7);
  cam.lookAt(0, 0.03, 0);
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0xb09070, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(0.4, 1, 0.5);
  scene.add(sun);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 48), new THREE.MeshStandardMaterial({ color: 0xd9a066 }));
  floor.position.y = -0.005;
  scene.add(floor);
  const loader = new GLTFLoader();
  const mixers: InstanceType<typeof THREE.AnimationMixer>[] = [];
  const names = ['mochi', 'onigiri', 'tofu'];
  const clips = ['Idle', 'SitHappy', 'SitUnhappy'];
  const tints = ['#faa8c2', '#9eccfa', '#b3e09e'];
  const acc = await loader.loadAsync('/cafe/models/accessories.glb');
  for (let i = 0; i < 3; i++) {
    const g = await loader.loadAsync(`/cafe/models/guest-${names[i]}.glb`);
    const o = g.scene;
    o.position.set((i - 1) * 0.08, 0, 0);
    const clip = clips[i]!;
    const seated = clip.startsWith('Sit');
    o.getObjectByName('Standing')!.visible = !seated;
    o.getObjectByName('Seated')!.visible = seated;
    if (seated) o.position.y = 0.016;
    o.traverse((n) => {
      const m = n as InstanceType<typeof THREE.Mesh>;
      const mat = m.material as InstanceType<typeof THREE.MeshStandardMaterial> | undefined;
      if (m.isMesh && mat && mat.name.startsWith('GuestSkin')) {
        const c = mat.clone();
        c.color.set(tints[i]!);
        m.material = c;
      }
    });
    const hat = acc.scene.getObjectByName(i === 0 ? 'ChefHat' : i === 1 ? 'Glasses' : 'Beret')!;
    const at = hat.userData.attach as string;
    for (const p of ['St-', 'Se-']) o.getObjectByName(p + at)!.add(hat.clone());
    scene.add(o);
    const mx = new THREE.AnimationMixer(o);
    mx.clipAction(g.animations.find((a) => a.name === clip)!).play();
    mixers.push(mx);
  }
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const s = 0.14, a = w / h;
    cam.left = -s * a; cam.right = s * a; cam.top = s; cam.bottom = -s;
    cam.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const d = clock.getDelta();
    mixers.forEach((m) => m.update(d));
    renderer.render(scene, cam);
  });
  document.title = 'spike-ready';
})();
