// Local art viewer. Uses the game's terrain, water, trees, bridge and falls.
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { valleyScene } from '../../src/render/fallsModel';
import { buildChunk, groundMaterial } from '../../src/render/Terrain';
import { waterMaterial } from '../../src/render/Water';
import { WATER_U, SEASON_U } from '../../src/render/season';
import { KINDS, kindOf, matrixOf, FLORA_U, leafMat, barkMat, leafDepth } from '../../src/render/Flora';
import { TREES, WATER_Y } from '../../src/game/world';
import { advanceKite, kiteGoal, newKite, type KiteFlight } from '../../src/game/skytrail';
import { CX } from '../../src/game/falls';
const views = [
  [-119, 39, 106, CX, 16, 186],
  [-160, 6, 175, CX, 21, 218],
  [-169, 3, 153, -163, 10, 200],
  [-125, 3, 180, -124, 3, 188],
  [-195, 109, 164, -148, 75, 245],
  [-175, 82, 248, -119, 88, 245],
  [-139, 97, 206, -110, 99, 238],
  [-160, 112, 283, -160, 56, 191],
  [-231, 23, 191, -247, 19, 217],
  [-118, 87, 247, -127, 97, 220],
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
  const trees = TREES.filter((t) => Math.hypot(t.x - CX, t.z - 212) < 144);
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
  valley.update(0, 7, true, -1, true, null, true);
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
  sun.target.position.set(CX, 45, 211);
  sun.position.copy(sun.target.position).add(new T.Vector3(84, 123, -54));
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 1, far: 370 });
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
    current = 4,
    won = true,
    flight: KiteFlight | null = null,
    last = 0;
  const el = (id: string) => document.getElementById(id)!;
  const spots = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-view]'));
  const meter = el('meter'),
    guide = el('guide'),
    thumb = el('thumb'),
    toggle = el('launch');
  const select = (btn: HTMLElement, on: boolean) => btn.setAttribute('aria-pressed', String(on));
  function show(n: number) {
    current = n;
    const v = views[n];
    controls.enableDamping = false;
    controls.update();
    camera.position.fromArray(v);
    controls.target.fromArray(v, 3);
    controls.update();
    controls.enableDamping = true;
    el('view').textContent = spots.find((b) => Number(b.dataset.view) === n)!.textContent;
    for (const b of spots) select(b, Number(b.dataset.view) === n);
    if (n !== 9) flight = null;
    el('play').hidden = n !== 9;
    meter.hidden = !flight;
    if (!flight) {
      guide.textContent = '按 F 或点下方按钮放纸鸢';
      toggle.textContent = '放飞纸鸢';
    }
  }
  for (const b of spots) b.onclick = () => show(Number(b.dataset.view));
  function act() {
    if (current !== 9) return;
    if (flight) flight.pull = !flight.pull;
    else {
      flight = newKite();
      won = false;
      meter.hidden = false;
    }
  }
  toggle.onclick = act;
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat) act();
  });
  function switcher(id: string, apply: (v: boolean) => void, on = false) {
    const b = el(id);
    function draw() {
      select(b, on);
      apply(on);
    }
    b.onclick = () => {
      on = !on;
      draw();
    };
    draw();
  }
  switcher('autumn', (on) => SEASON_U.uSeason.value.set(on ? 0 : 1, 0, on ? 1 : 0, 0));
  switcher('lights', (on) => (mask = on ? 7 : 0), true);
  // Use the same moving sky colours for the mist and reflections.
  const horizon = new T.Color(),
    zenith = new T.Color();
  const dome = new T.Mesh(
    new T.SphereGeometry(680, 36, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { horizon: { value: horizon }, zenith: { value: zenith } },
      vertexShader:
        'varying float altitude;void main(){altitude=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying float altitude;uniform vec3 horizon,zenith;void main(){
     gl_FragColor=vec4(mix(horizon,zenith,smoothstep(-.08,.65,altitude)),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);
  switcher('evening', (on) => {
    sun.color.set(on ? 0xffac6c : 0xffebcf);
    sun.intensity = on ? 1.35 : 2.75;
    sky.color.set(on ? 0x92aeff : 0xdaf0ff);
    sky.groundColor.set(on ? 0x705f79 : 0xbaaa8a);
    sky.intensity = on ? 0.74 : 1.52;
    horizon.set(on ? 0xd68a71 : 0xc6e3ec);
    zenith.set(on ? 0x1f3359 : 0x498fc8);
    sun.position.copy(sun.target.position).add(on ? new T.Vector3(-125, 46, -77) : new T.Vector3(84, 123, -54));
    WATER_U.uSunDir.value.subVectors(sun.position, sun.target.position).normalize();
    WATER_U.uHorizon.value.copy(horizon);
    WATER_U.uZenith.value.copy(zenith);
    WATER_U.uDay.value = on ? 0.33 : 1;
    WATER_U.uNight.value = on ? 0.57 : 0;
    scene.fog = new T.FogExp2(on ? 0x987477 : 0xb8d3dd, on ? 0.0046 : 0.0041);
  });
  show(4);
  renderer.setAnimationLoop((ms) => {
    const t = ms * 0.001,
      dt = Math.min(0.05, t - last);
    last = t;
    if (flight) {
      const outcome = advanceKite(flight, dt);
      thumb.style.left = 100 * flight.tension + '%';
      guide.textContent = '保持在青色区  ' + flight.steady.toFixed(1) + ' / ' + kiteGoal + ' 秒';
      toggle.textContent = flight.pull ? 'F  放线' : 'F  收线';
      if (outcome !== 'flying') {
        won = outcome === 'won';
        guide.textContent = won
          ? '纸燕乘风，试试切换暮色。'
          : flight.tension <= 0
            ? '线松了，试着早点收线。'
            : '线太紧了，试着早点放线。';
        toggle.textContent = '重新放飞';
        meter.hidden = true;
        flight = null;
      }
    }
    WATER_U.uTime.value = FLORA_U.uTime.value = t;
    valley.update(t, mask, true, -1, !!mask, flight, won);
    controls.update();
    dome.position.copy(camera.position);
    renderer.render(scene, camera);
  });
}
export { views };
