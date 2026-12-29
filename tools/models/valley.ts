// Local art viewer. Uses the game's terrain, water, trees, bridge and falls.
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { valleyScene } from '../../src/render/fallsModel';
import { buildChunk, groundMaterial } from '../../src/render/Terrain';
import { waterMaterial } from '../../src/render/Water';
import { WATER_U, SEASON_U } from '../../src/render/season';
import { KINDS, kindOf, matrixOf, FLORA_U, leafMat, barkMat, leafDepth } from '../../src/render/Flora';
import { TREES, WATER_Y } from '../../src/game/world';
import { CX } from '../../src/game/falls';
const views = [
  [-119, 39, 106, CX, 16, 186],
  [-160, 6, 175, CX, 21, 218],
  [-169, 3, 153, -163, 10, 200],
  [-125, 3, 180, -124, 3, 188],
];
export function landscape(software = false) {
  const scene = new T.Scene(),
    valley = valleyScene();
  scene.add(valley.root);
  const ground = groundMaterial();
  for (let i = 12; i <= 18; i++)
    for (let j = 14; j <= 21; j++) {
      const mesh = new T.Mesh(buildChunk(i, j, 32), ground);
      mesh.name = 'terrain';
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
    }
  const river = new T.Mesh(new T.PlaneGeometry(850, 850, 25, 25), waterMaterial());
  river.name = 'water';
  river.rotation.x = -Math.PI / 2;
  river.position.set(CX, WATER_Y, 180);
  river.renderOrder = 1;
  scene.add(river);
  FLORA_U.uNearR.value = 450;
  const trees = TREES.filter((t) => Math.hypot(t.x - CX, t.z - 180) < 102);
  for (const k of Object.keys(KINDS) as (keyof typeof KINDS)[]) {
    const set = trees.filter((t) => ('pk' in t ? t.pk : kindOf(t)) === k);
    if (!set.length) continue;
    const def = KINDS[k],
      g = def.grow(0.137 + k.length * 0.0731);
    for (const leaves of [false, true]) {
      const geometry = leaves ? g.leaves : g.bark;
      if (!geometry) continue;
      const m = software
        ? new T.MeshBasicMaterial({ color: leaves ? (k === 'blossom' ? '#db9085' : '#345734') : '#634632' })
        : leaves
          ? leafMat(def, 'all')
          : barkMat(def, 'near');
      const im = new T.InstancedMesh(geometry, m, set.length);
      im.castShadow = im.receiveShadow = true;
      if (!software && leaves) im.customDepthMaterial = leafDepth(def);
      im.name = leaves ? 'canopy' : 'trunk';
      set.forEach((t, i) => im.setMatrixAt(i, matrixOf(t, g.H, k, new T.Matrix4())));
      scene.add(im);
    }
  }
  valley.update(0, 7);
  return { scene, valley };
}

if (typeof document !== 'undefined') {
  const { scene, valley } = landscape();
  const renderer = new T.WebGLRenderer({ antialias: true, canvas: document.querySelector('canvas')! });
  const camera = new T.PerspectiveCamera(53, 1, 0.1, 850);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 3;
  controls.maxDistance = 170;
  controls.maxPolarAngle = 1.68;
  const sun = new T.DirectionalLight(0xffecd1, 2.65),
    sky = new T.HemisphereLight(0xd9eeff, 0xb7a88a, 1.55);
  scene.add(sun, sky, sun.target);
  sun.target.position.set(CX, 12, 185);
  sun.position.copy(sun.target.position).add(new T.Vector3(84, 123, -54));
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 370 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.075;
  WATER_U.uSunDir.value.subVectors(sun.position, sun.target.position).normalize();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  scene.fog = new T.FogExp2(0xc3d8df, 0.0056);
  scene.background = new T.Color(0xc3d8df);
  function resize() {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, 3840 / innerWidth));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener('resize', resize);
  let mask = 7,
    autumn = false;
  function show(n: number) {
    const v = views[n];
    camera.position.fromArray(v);
    controls.target.fromArray(v, 3);
    controls.update();
  }
  show(0);
  document.querySelectorAll('button').forEach(
    (el, i) =>
      (el.onclick = () => {
        if (i < 4) show(i);
        if (i === 4) {
          autumn = !autumn;
          SEASON_U.uSeason.value.set(autumn ? 0 : 1, 0, autumn ? 1 : 0, 0);
        }
        if (i === 5) mask = mask ? 0 : 7;
      }),
  );
  renderer.setAnimationLoop((ms) => {
    const t = ms * 0.001;
    WATER_U.uTime.value = FLORA_U.uTime.value = t;
    valley.update(t, mask);
    controls.update();
    renderer.render(scene, camera);
  });
}
export { views };
