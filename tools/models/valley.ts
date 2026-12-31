import {seaVisit, seaStart, seaLead, processionShot} from '../../src/game/seaVisit';
import { bullPatrol } from '../../src/game/bullPatrol';
import { trackingShot } from '../../src/render/duel';
import { celestialScene } from '../../src/render/celestialScene';
import { voidTemple } from '../../src/render/voidTemple';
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
import {
  advanceRite,
  beginRite,
  beats,
  beatWindow,
  beatPosition,
  orbitWindow,
  pointer,
  riteText,
  sites,
  strike,
  type Rite,
} from '../../src/game/lanternCourt';
import { WuxiaSound } from '../../src/audio/wuxiaSound';
import { scenicStalls } from '../../src/render/scenicStalls';
import { eastScene } from '../../src/render/jiangnanModel';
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
  [-195, 114, 239, -175, 113, 354],
  [-176, 85, 283, -176, 90, 322],
  [-210, 84, 322, -216, 83, 334],
  [-145, 88, 321, -136, 87, 335],
  [-176, 119, 324, -176, 80, 335],
  [-176, 87, 316, -176, 118, 372],
  [213, 12, 156, 278, 4, 156],
  [325, 6, 166, 342, 4, 146],
  [392, 53, 223, 445, 19, 156],
  [479, 31, 154, 556, 29, 156],
  [514, 55, 129, 550, 42, 155],
  [675, 31, 140, 784, 26, 156],
  [696, 6, 159, 732, 7, 153],
  [748, 48, 132, 778, 39, 157],
  [831, 101, 273, 784, 10, 156],
  [778, 8, 173, 784, 22, 241],
  [784, 4.7, 225, 784, 9, 248],
  [784, 5, 257, 784, 8, 280],
  [792, 9, 268, 784, 9, 280],
  [784, 5, 259, 784, 5, 219],
  [786, 11, 273, 784.5, 10.7, 280],
  [779, 4.3, 247, 787, 5, 257],
  [796, 4, 270, 802, 7, 284],
  [787.14, 1.93, 245.58, 787.76, 1.69, 247.7],
  [779.58, 1.78, 261.27, 779, 1.72, 263.3],
  [784, 3.36, 289.11, 784, 4.24, 297.55],
  [784, 4.15, 285.5, 784, 4.55, 297.55],
  [522, 6.35, 277.6, 520, 6.58, 286],
  [-780, 25.87, 191.92, -780, 27.68, 200],
  [540, 10.5, 348.8, 540, 9.3, 365],
  [17500, 7, 14521, 17500, 8, 14490],
  [430, 5.2, 236, 430, 5.7, 250],
  [610, 10, 246, 610, 15, 275],
  [520, 9, 236, 520, 10, 268],
  [620, 8, 339, 620, 9, 350],
  [784.55, 6.45, 294.12, 784, 6.75, 297.55],
  [-780.62, 29.44, 196.62, -780, 29.6, 200],
  [460,7,370,454,1,356],
];
export function landscape(software = false) {
  const scene = new T.Scene(),
    valley = valleyScene();
  const east = eastScene();
  const stalls = scenicStalls();
  const divine = celestialScene(), temple = voidTemple();
  temple.root.position.set(17500, 0, 14500);
  scene.add(divine.root, temple.root);
  scene.add(valley.root, east.root, stalls.root);
  const ground = groundMaterial();
  for (let i = 9; i <= 24; i++)
    for (let j = 14; j <= 21; j++) {
      const mesh = new T.Mesh(buildChunk(i, j, 32), ground);
      mesh.name = 'terrain';
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      scene.add(mesh);
    }
  const river = new T.Mesh(new T.PlaneGeometry(1680, 1680, 25, 25), waterMaterial());
  river.name = 'water';
  river.rotation.x = -Math.PI / 2;
  river.position.set(195, WATER_Y, 180);
  river.renderOrder = 1;
  scene.add(river);
  FLORA_U.uNearR.value = 450;
  const trees = TREES.filter(
    (t) => Math.hypot(t.x - CX, t.z - 267) < 164 || (t.x > 184 && t.x < 920 && t.z > 60 && t.z < 263),
  );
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
  return { scene, valley, east, stalls, divine, temple };
}

if (typeof document !== 'undefined') {
  const { scene, valley, east, stalls, divine, temple } = landscape();
  const renderer = new T.WebGLRenderer({ antialias: true, canvas: document.querySelector('canvas')! });
  const camera = new T.PerspectiveCamera(53, 1, 0.1, 850);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 0.75;
  controls.maxDistance = 170;
  controls.maxPolarAngle = 1.68;
  const sun = new T.DirectionalLight(0xffecd1, 2.65),
    sky = new T.HemisphereLight(0xd9eeff, 0xb7a88a, 1.55);
  scene.add(sun, sky, sun.target);
  sun.target.position.set(CX, 56, 266);
  sun.position.copy(sun.target.position).add(new T.Vector3(84, 123, -54));
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -176, right: 176, top: 176, bottom: -176, near: 1, far: 370 });
  sun.shadow.mapSize.set(innerWidth > 1800 ? 4096 : 2048, innerWidth > 1800 ? 4096 : 2048);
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
    current = 19,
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
  const fx = new WuxiaSound();
  function sound(drum = false) {
    if (typeof AudioContext === 'undefined' || new URLSearchParams(location.search).get('silent') === '1') return;
    try {
      if (!fx.ctx) {
        const ctx = new AudioContext();
        fx.attach(ctx, ctx.destination, ctx.destination);
      }
      if (drum) fx.courtDrum();
      else fx.chime();
    } catch {
      /* audio may be unavailable in a local viewer */
    }
  }
  let rite: Rite | null = null,
    seals = 0,
    showAt = 0;
  const track = el('track'),
    zone = el('zone'),
    needle = el('needle');
  const dots = beats.map(() => track.appendChild(document.createElement('i')));
  const floor = new T.Plane(new T.Vector3(0, 1, 0), -80.2),
    ray = new T.Raycaster(),
    tap = new T.Vector3();
  const cursor = new T.Vector2();
  let downX = 0,
    downY = 0;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (rite?.site !== 2 || Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(cursor, camera);
    if (ray.ray.intersectPlane(floor, tap)) {
      const hits = rite.hits;
      advanceRite(rite, 0, tap.x, tap.z);
      if (hits !== rite.hits) sound();
    }
  });
  let autoTrack = false;
  controls.addEventListener('start',()=>{autoTrack=false});
  function show(n: number) {
    autoTrack = n === 39 || n === 47;
    camera.fov = autoTrack ? 62 : 53;
    camera.updateProjectionMatrix();
    if (n === 15 || n === 10 || n === 37 || autoTrack) showAt = last;
    current = n;
    const offset = sun.position.clone().sub(sun.target.position);
    if (n >= 16) sun.target.position.fromArray(views[n], 3);
    else sun.target.position.set(CX, 56, 266);
    sun.position.copy(sun.target.position).add(offset);
    el('area').textContent =
      n >= 35 ? '天阙 · 诸天奇境　演示时刻' : n >= 25 ? '天阙 · 水帘洞' : n >= 21 ? '天阙 · 鹤鸣泽' : n >= 16 ? '天阙 · 江南四景' : '天阙 · 青石村西南';
    el('seals').hidden = n >= 16;
    east.root.visible = n >= 16;
    valley.root.visible = n < 16;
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
    const activity = n >= 12 && n <= 14;
    el('play').hidden = n !== 9 && !activity;
    el('play').classList.toggle('top', n === 14);
    track.hidden = true;
    rite = null;
    if (activity) {
      guide.textContent = ['跟着金点，八拍中六拍', '将三层星环依次锁定', '点亮金色星位，连成北斗'][n - 12];
      toggle.textContent = sites[n - 12].action;
      meter.hidden = true;
      return;
    }
    meter.hidden = !flight;
    if (!flight) {
      guide.textContent = '按 F 或点下方按钮放纸鸢';
      toggle.textContent = '放飞纸鸢';
    }
  }
  for (const b of spots) b.onclick = () => show(Number(b.dataset.view));
  function act() {
    if (current >= 12 && current <= 14) {
      if (!rite) {
        rite = beginRite(current - 12);
        sound();
        track.hidden = rite.site === 2;
        toggle.textContent = ['F　击鼓', 'F　锁定', '重新开始'][rite.site];
      } else if (rite.site === 2) rite = beginRite(2);
      else if (strike(rite)) sound(rite.site === 0);
      return;
    }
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
  switcher(
    'evening',
    (on) => {
      sun.color.set(on ? 0xffac6c : 0xffebcf);
      sun.intensity = on ? 1.35 : 2.75;
      sky.color.set(on ? 0x92aeff : 0xdaf0ff);
      sky.groundColor.set(on ? 0x705f79 : 0xbaaa8a);
      sky.intensity = on ? 0.74 : 1.52;
      horizon.set(on ? 0x985b61 : 0xc6e3ec);
      zenith.set(on ? 0x101734 : 0x498fc8);
      sun.position.copy(sun.target.position).add(on ? new T.Vector3(-125, 46, -77) : new T.Vector3(84, 123, -54));
      WATER_U.uSunDir.value.subVectors(sun.position, sun.target.position).normalize();
      WATER_U.uHorizon.value.copy(horizon);
      WATER_U.uZenith.value.copy(zenith);
      WATER_U.uDay.value = on ? 0.33 : 1;
      WATER_U.uNight.value = on ? 0.57 : 0;
      scene.fog = new T.FogExp2(on ? 0x836179 : 0xb8d3dd, on ? 0.0029 : 0.0035);
    },
    true,
  );
  show(47);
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
    if (rite) {
      const r = rite;
      const outcome = advanceRite(r, dt, Infinity, Infinity);
      guide.textContent = r.site === 2 ? '点击金色星位 · ' + riteText(r) : riteText(r);
      if (r.site !== 2) {
        const center = r.site === 0 ? 32 : 50,
          w = r.site === 0 ? beatWindow * 32 : (orbitWindow * 50) / Math.PI;
        zone.style.left = center - w + '%';
        zone.style.width = 2 * w + '%';
        zone.style.background = r.flash < 0 ? '#bb4329' : r.flash > 0 ? '#f7c456' : '#329d8d';
        needle.style.left = pointer(r) + '%';
        dots.forEach((dot, i) => {
          dot.hidden = r.site !== 0;
          dot.style.left = beatPosition(r.time, beats[i]) + '%';
          dot.style.background = r.used & (1 << i) ? '#8dffd8' : '#ffbd4b';
        });
      }
      if (outcome !== 'playing') {
        if (outcome === 'won') seals |= 1 << r.site;
        el('seals').textContent = '集印　' + sites.map((p, i) => (seals & (1 << i) ? '◆' : '◇')).join(' ');
        guide.textContent =
          outcome === 'won'
            ? sites[r.site].name + '已点亮 · ' + (sites.find((_, i) => !(seals & (1 << i)))?.name ?? '三印齐聚')
            : '错过了，试试再来一次';
        toggle.textContent = '再来一次';
        rite = null;
        track.hidden = true;
        if (outcome === 'won' && seals === 7) show(15);
      }
    }
    controls.update();
    const patrolTime = 3 + (t-showAt)%31;
    const start = Date.UTC(2026,0,1,12);
    const elapsed = (t-showAt)%(seaLead+60);
    const preview = current === 47 ? start+(elapsed-seaLead)*1000 : current === 39 ? start + ((t-showAt)%900)*1000
      : current === 37 ? start + patrolTime*1000
      : Date.UTC(2026,0,1,current === 35 ? 10 : 12, 15);
    const bull = current === 37 ? bullPatrol(preview) : null;
    if (bull) {
      camera.position.x += bull.x-controls.target.x;
      camera.position.z += bull.z-controls.target.z;
      controls.target.set(bull.x,controls.target.y,bull.z);
      controls.update();
    }
    if (autoTrack && current===47 && elapsed<seaLead) {
      const shot = processionShot(seaVisit(seaStart+elapsed)!,camera.aspect);
      camera.position.set(shot.x,shot.y,shot.z);
      controls.target.set(shot.tx,shot.ty,shot.tz);
      controls.update();
    } else if (autoTrack) {
      const shot = trackingShot(current===47 ? elapsed-seaLead : (t-showAt)%900, camera.aspect);
      camera.position.set(shot.x,shot.y,shot.z);
      controls.target.set(540,shot.aim,365);
      controls.update();
    }
    if (bull && patrolTime >= 13 && patrolTime < 18) {
      divine.update(t,bull.x+1.6,bull.z-2,preview,start+13000);
    } else divine.update(t, camera.position.x, camera.position.z, preview);
    temple.root.visible = current === 40;
    if (temple.root.visible) temple.update(t);
    stalls.update(t, camera.position.x, camera.position.z);
    if (current >= 16) east.update(t, camera.position.x, camera.position.z, camera);
    else
      valley.update(
        t,
        mask,
        true,
        -1,
        !!mask,
        flight,
        won,
        rite,
        seals,
        current === 15 || current === 10 ? (t - showAt + 4) % 28 : Infinity,
      );
    dome.position.copy(camera.position);
    renderer.render(scene, camera);
  });
}
export { views };
