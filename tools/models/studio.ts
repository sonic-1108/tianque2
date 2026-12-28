import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { prepareEyes, shadeEyes } from '../../src/render/eyes';
import names from './cast.json';
const titles = ['雪岭散人', '白羽', '苏婉', '青石散人', '赵擎', '阿岚', '石伯'];
const eyeLight = { value: 1 };
const source = window['sources'];
const id = (s) => document.getElementById(s);
const view = id('stage');
const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true, canvas: view });
const c = new T.PerspectiveCamera(28, 1, 0.018, 6),
  scene = new T.Scene();
r.toneMapping = T.ACESFilmicToneMapping;
r.toneMappingExposure = 0.96;
function size() {
  r.setPixelRatio(Math.min(2, Math.sqrt(8300000 / (innerWidth * innerHeight))));
  r.setSize(innerWidth, innerHeight);
  c.aspect = innerWidth / innerHeight;
  c.updateProjectionMatrix();
}
size();
window.onresize = size;
const key = new T.DirectionalLight('#ffe3c2', 3.4);
const rim = new T.DirectionalLight('#afdbff', 3.75);
rim.position.set(-2, 1, -2);
const hemi = new T.HemisphereLight('#ced9ff', '#eac8b7', 0.99);
scene.add(key, rim, hemi);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const motion = new WeakMap();
const cache = new Map(),
  orig = new Map(),
  clay = new T.MeshStandardMaterial({ color: '#c7b69f', roughness: 0.68, side: T.DoubleSide });
let mode = false,
  light = 0,
  auto = false,
  drag = null,
  yaw = -0.12,
  pitch = 0.055,
  dist = .84,
  current = null,
  target = new T.Vector3(),
  serial = 0;
function surface() {
  for (const [m, mat] of orig) m.material = mode && !mat.transparent ? clay : mat;
  id('clay').setAttribute('aria-pressed', String(mode));
}
function turn(b) {
  auto = b;
  id('spin').setAttribute('aria-pressed', String(b));
}
async function show(index) {
  const req = ++serial;
  id('busy').hidden = false;
  const name = names[index] + '.glb';
  if (!cache.has(name)) {
    const bytes = Uint8Array.from(atob(source[name]), (v) => v.charCodeAt(0));
    const g = await loader.parseAsync(bytes.buffer, '');
    const o = g.scene;
    o.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(o),
      scale = 1.8 / (box.max.y - box.min.y);
    prepareEyes(o, name, box.max.y - box.min.y);
    o.traverse((mesh) => {
      if (mesh.isSkinnedMesh && mesh.geometry.hasAttribute('tqOrbit')) shadeEyes(mesh.material, name, eyeLight);
    });
    o.scale.setScalar(scale);
    o.rotation.y = index === 3 ? 0 : -Math.PI / 2;
    if (g.animations.length) {
      const mixer = new T.AnimationMixer(o);
      const idle = mixer.clipAction(g.animations.find((clip) => clip.name === 'idle') ?? g.animations[0]);
      const walkClip = g.animations.find((clip) => clip.name === 'walk');
      idle.play();
      motion.set(o, { mixer, idle, walk: walkClip ? mixer.clipAction(walkClip) : null });
      mixer.update(0.28);
    }
    cache.set(name, o);
  }
  if (req !== serial) return;
  if (current) scene.remove(current);
  current = cache.get(name);
  scene.add(current);
  current.traverse((m) => {
    if (m.isMesh && !orig.has(m)) orig.set(m, m.material);
  });
  surface();
  const pose = motion.get(current);
  if (pose) {
    pose.mixer.stopAllAction();
    pose.idle.reset().play();
    pose.mixer.update(0.28);
  }
  id('motion').hidden = !pose?.walk;
  id('motion').textContent = '行走';
  id('motion').setAttribute('aria-pressed', 'false');
  move = false;
  current.updateMatrixWorld(true);
  // Frame the existing head joint, leaving the source mesh and materials intact.
  let joint;
  current.traverse((obj) => {
    if (obj.isBone && /head$/i.test(obj.name)) joint = obj;
  });
  if (joint) joint.getWorldPosition(target);
  else new T.Box3().setFromObject(current).getCenter(target);
  target.y += 0.01;
  id('role').textContent = titles[index];
  for (const [j, b] of Array.from(id('menu').children).entries()) b.setAttribute('aria-pressed', String(j === index));
  id('busy').hidden = true;
  document.body.dataset.ready = String(index);
}
let move = false;
id('motion').onclick = () => {
  const pose = motion.get(current);
  if (!pose?.walk) return;
  move = !move;
  (move ? pose.idle : pose.walk).fadeOut(0.2);
  (move ? pose.walk : pose.idle).reset().fadeIn(0.2).play();
  id('motion').textContent = move ? '站定' : '行走';
  id('motion').setAttribute('aria-pressed', String(move));
};
let last = 0, paused = false;
id('pause').onclick = () => {
  paused = !paused;
  id('pause').textContent = paused ? '继续' : '暂停';
  id('pause').setAttribute('aria-pressed',String(paused));
};
function animate(t) {
  if (current) {
    if (!paused && auto) yaw += Math.min(0.028, (t - last) * 0.00048);
    if (!paused) motion.get(current)?.mixer.update(Math.min(0.05, (t - last) / 1000));
    last = t;
    const radius = dist * Math.max(1, 0.91 / c.aspect);
    c.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(radius)
      .add(target);
    c.lookAt(target);
    key.position.set(Math.sin(yaw + [-0.88, 1.09, -1.26][light]), 0.52, Math.cos(yaw + [-0.88, 1.09, -1.26][light]));
    key.intensity = light ? 4.25 : 3.4;
    hemi.intensity = light ? 0.96 : 1.17;
    rim.position.set(Math.sin(yaw + 2.47), 0.8, Math.cos(yaw + 2.47));
    r.render(scene, c);
  }
  requestAnimationFrame(animate);
}
for (const [i, name] of titles.entries()) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => show(i);
  id('menu').append(b);
}
id('reset').onclick = () => {
  yaw = 0;
  pitch = 0.035;
  dist = 1.06;
  turn(false);
};
id('spin').onclick = () => turn(!auto);
id('clay').onclick = () => {
  mode = !mode;
  id('eyes').disabled = mode;
  surface();
};
id('eyes').onclick = () => {
  eyeLight.value = 1 - eyeLight.value;
  id('eyes').textContent = eyeLight.value ? '眼部 · 优化' : '眼部 · 原版';
  id('eyes').setAttribute('aria-pressed', String(!!eyeLight.value));
};
id('lamp').onclick = () => {
  light = (light + 1) % 3;
  id('lamp').textContent = ['柔光', '右侧光', '左侧光'][light];
};
view.onpointerdown = (e) => {
  view.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
  turn(false);
};
view.onpointermove = (e) => {
  if (drag) {
    yaw -= (e.clientX - drag[0]) * 0.008;
    pitch = T.MathUtils.clamp(pitch + (e.clientY - drag[1]) * 0.007, -0.71, 0.72);
    drag = [e.clientX, e.clientY];
  }
};
view.onlostpointercapture = () => (drag = null);
view.onwheel = (e) => {
  e.preventDefault();
  dist = T.MathUtils.clamp(dist + e.deltaY * 0.001, 0.59, 2.75);
};
function config(i) {
  return show(i).catch((e) => {
    id('busy').textContent = e.message;
    console.error(e);
  });
}
config(1);
requestAnimationFrame(animate);
