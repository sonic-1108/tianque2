// 雪岭之巅 (owner: the top looked cheap, its lettering poor, and people will come here to 打卡). Laid out in game/snowmap.ts
// (SUM and its parts, solid in world.ts): a square terrace of cut stone on the levelled top with steps down to the
// path and a balustrade on its open sides; the 摩崖 on the west, a great rock with a polished face and the inscription
// cut and gilded in it (public/textures/summit-inscription.jpg, baked by tools/fonts/inscription.py); the 寒钟 in its
// lacquered frame under a little roof, its striking log on ropes (swung by game/hanzhong.ts's rings, the nails it was
// silenced with until they're pulled); a bronze 鼎 with incense smoke, stone lanterns lit at night, the cairn and its
// pole with prayer flags strung to the frame and the lanterns, the boundary stele.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { SUM_CLIMB, climbStep, SUM_GAP, SUM_STAIRS, SUM, SUM_BELL, SUM_CAIRN, SUM_DING, SUM_HALF, SUM_LANTERNS, SUM_PANEL, SUM_ROCK, SUM_Y, STELE_AT, STELE_ROT, SUMMIT_TOP } from '../game/snowmap';
import { hzStep, type HzState } from '../game/hanzhong';
import { Builder, Built } from './build';
import { climbTops } from '../game/world';
import { boardTex } from './brush';

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function lump(r: number, seed: number, sx: number, sy: number, sz: number) {
  const g = new THREE.IcosahedronGeometry(r, 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let s = seen.get(k);
    if (s === undefined) seen.set(k, (s = 0.84 + hash(v.x * 9 + seed, v.z * 7 + v.y * 3) * 0.3));
    p.setXYZ(i, v.x * s * sx, v.y * s * sy, v.z * s * sz);
  }
  g.computeVertexNormals();
  return g;
}
/** the 梵钟's shape, round its axis (mouth at y 0, crown at y 1.62): slight flare, a waist, a rounded shoulder */
function bellGeo() {
  const pts = [
    [0.0, 1.36], [0.46, 1.34], [0.52, 0.9], [0.56, 0.12], [0.6, 0.02],
    [0.67, 0.0], [0.66, 0.1], [0.6, 0.3], [0.575, 0.7], [0.57, 1.15], [0.55, 1.36], [0.49, 1.52], [0.32, 1.6], [0.0, 1.63],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 40);
  g.computeVertexNormals();
  return g;
}

function build() {
  const L = new Builder(); // in the terrace's frame, y 0 on its top
  const H = SUM_HALF, W0 = -H, W1 = SUM_ROCK[0] - 1.85; // the west side runs under the rock's face
  const cx = (W0 + W1) / 2, w = W1 - W0;
  const deep = 7.5;
  // the top: a slab of paving on a course of cut stone, the walls going down into the rock
  L.box('pave', cx, -0.36, 0, w, 0.36, 2 * H);
  L.box('step', cx, -0.42, 0, w + 0.24, 0.3, 2 * H + 0.24);
  L.box('stone', cx, -deep, 0, w + 0.1, deep - 0.4, 2 * H + 0.1);
  // a raised kerb round the open edges
  L.box('step', cx, -0.06, -H + 0.2, w, 0.1, 0.4);
  L.box('step', W0 + 0.2, -0.06, 0, 0.4, 0.1, 2 * H);
  // the steps down to the path (+z), three of them, wide
  const [g0, gh] = SUM_GAP, gc = g0 + gh;
  for (let k = 0; k < SUM_STAIRS; k++) L.box('step', gc, -3, H + 0.25 + k * 0.5, 2 * gh, 3 - 0.3 * (k + 1), 0.5);
  for (const s of [-1, 1]) L.add('stone', new THREE.BoxGeometry(0.34, 0.5, SUM_STAIRS * 0.5 + 0.3).rotateX(-Math.atan2(0.3, 0.5)), gc + s * (gh + 0.17), -0.55, H + (SUM_STAIRS * 0.5) / 2);
  // 天梯: the straight flight up from the path's last bend, between low stone cheeks
  {
    const C = SUM_CLIMB;
    for (let k = 0; k < C.n; k++) {
      const st = climbStep(k);
      const top = climbTops()[k] - SUM_Y;
      L.add('step', new THREE.BoxGeometry(2 * C.half, 2.4, C.tread + 0.04), st.lx, top - 1.2, st.lz, C.rot);
    }
    const len = Math.hypot(C.to[0] - C.from[0], C.to[1] - C.from[1]), slope = Math.atan2(C.rise * C.n, len);
    for (const s of [-1, 1]) {
      const ox = Math.cos(C.rot) * (C.half + 0.14) * s, oz = -Math.sin(C.rot) * (C.half + 0.14) * s;
      const mx = (C.from[0] + C.to[0]) / 2 + ox, mz = (C.from[1] + C.to[1]) / 2 + oz;
      L.add('stone', new THREE.BoxGeometry(0.28, 0.9, len / Math.cos(slope) + 0.3).rotateX(-slope), mx, (C.top0 + C.top0 + C.rise * C.n) / 2 + 0.3, mz, C.rot);
    }
  }
  // balustrade: posts with caps, two rails; the south side, the east side, the north side either side of the steps
  const post = (x: number, z: number) => {
    L.box('stone', x, 0, z, 0.24, 1.0, 0.24);
    L.add('stone', new THREE.SphereGeometry(0.16, 10, 6), x, 1.08, z);
  };
  const run = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.25));
    for (let k = 0; k <= n; k++) post(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n);
    const L0 = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0);
    for (const y of [0.32, 0.84]) L.add('stone', new THREE.BoxGeometry(0.1, 0.12, L0), (x0 + x1) / 2, y, (z0 + z1) / 2, ry);
  };
  const e = H - 0.15;
  run(W0 + 0.15, -e, W1 - 0.2, -e);
  run(-e, -e, -e, e);
  run(-e, e, g0, e);
  run(g0 + 2 * gh, e, W1 - 0.2, e);
  // the 摩崖: a great rock, its polished face set in it (the inscription is a plane on the face, below)
  {
    const [rx, rz] = SUM_ROCK;
    const P = SUM_PANEL;
    L.box('dark', P.lx + 0.28, -0.4, P.lz, 0.5, P.h + 1.4, P.w + 0.7);
    L.box('stone', P.lx + 0.16, -0.4, P.lz, 0.2, 0.5, P.w + 1.2);
    // (each lump's near face stays behind the polished face: radius 1.6 x sx x 1.14 at most)
    const big: [number, number, number, number, number, number][] = [
      [rx + 1.4, 3.5, rz, 1.3, 2.6, 2.4],
      [rx + 1.3, 8.3, rz - 1.2, 1.2, 1.8, 1.7],
      [rx + 1.5, 10.2, rz + 1.4, 1.1, 1.5, 1.5],
      [rx + 0.9, 1.0, rz - 3.4, 1.1, 2.2, 1.3],
      [rx + 1.0, 1.2, rz + 3.4, 1.1, 2.4, 1.3],
      [rx + 1.9, -2.5, rz, 1.6, 2.0, 2.0],
      [rx + 1.4, 12.0, rz - 0.2, 1.0, 1.0, 1.2],
    ];
    big.forEach(([x, y, z, sx, sy, sz], k) => L.add('rock', lump(1.6, 300 + k, sx, sy, sz), x, y, z));
  }
  // the 寒钟's frame: lacquered posts on stone, the beam, a little roof; the arms the striking log hangs from
  {
    const [bx, bz] = SUM_BELL;
    for (const s of [-1, 1]) {
      L.box('stone', bx, 0, bz + s * 1.45, 0.62, 0.42, 0.62);
      L.box('red', bx, 0.4, bz + s * 1.45, 0.28, 3.85, 0.28);
      L.box('wood', bx, 3.35, bz + s * 1.45, 0.5, 0.18, 0.5);
    }
    L.box('wood', bx, 3.95, bz, 0.34, 0.38, 3.9);
    L.box('wood', bx, 3.55, bz, 0.2, 0.2, 2.8);
    for (const s of [-1, 1]) L.box('wood', bx - 1.15, 3.9, bz + s * 0.38, 2.5, 0.16, 0.16);
    L.roof(bx - 0.4, 4.32, bz, 2.2, 3.6, 1.2, 0.75);
    // the bell's hanger: a bronze loop on the beam
    L.add('bronze', new THREE.TorusGeometry(0.14, 0.045, 8, 16), bx, 3.72, bz);
  }
  // the bronze 鼎: a stone plinth, the bowl, three legs, two ears, ash and three sticks of incense
  {
    const [dx, dz] = SUM_DING;
    L.box('stone', dx, 0, dz, 1.5, 0.32, 1.5);
    const bowl = new THREE.LatheGeometry([[0, 0], [0.5, 0.02], [0.66, 0.2], [0.7, 0.55], [0.74, 0.62], [0.66, 0.64], [0.62, 0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    L.add('bronze', bowl, dx, 0.82, dz);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      L.add('bronze', new THREE.CylinderGeometry(0.08, 0.12, 0.62, 8), dx + Math.cos(a) * 0.42, 0.62, dz + Math.sin(a) * 0.42);
    }
    for (const s of [-1, 1]) L.add('bronze', new THREE.TorusGeometry(0.17, 0.045, 6, 12, Math.PI).rotateY(Math.PI / 2), dx, 1.45, dz + s * 0.62);
    L.add('dark', new THREE.CylinderGeometry(0.6, 0.6, 0.04, 20), dx, 1.38, dz);
    for (let k = 0; k < 3; k++) L.add('red', new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), dx - 0.1 + k * 0.1, 1.64, dz + (k - 1) * 0.04);
  }
  // stone lanterns
  for (const [lx, lz] of SUM_LANTERNS) L.lantern(lx, 0, lz);
  // the patrol's cairn and its pole
  {
    const [cx2, cz2] = SUM_CAIRN;
    for (let k = 0; k < 7; k++) L.add('rock', lump(0.5 - k * 0.055, k + 40, 1, 0.65, 1), cx2 + Math.sin(k * 2.1) * 0.1, 0.2 + k * 0.36, cz2 + Math.cos(k * 1.7) * 0.1);
    L.col('wood', cx2, 0, cz2, 0.06, 5.2, 6);
  }
  const W = new Builder();
  W.merge(L, SUM.x, SUM_Y, SUM.z, SUM.rot);
  // the boundary stele by the rock's south end
  {
    const [sx, sz] = STELE_AT;
    W.box('stone', sx, SUM_Y, sz, 1.4, 0.42, 0.8, STELE_ROT);
    W.box('stone', sx, SUM_Y + 0.42, sz, 1.0, 2.3, 0.34, STELE_ROT);
    W.add('stone', new THREE.CylinderGeometry(0.55, 0.55, 0.36, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), sx, SUM_Y + 2.72, sz, STELE_ROT);
  }
  return W.build();
}

/** a soft round puff for the incense */
function puffTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

(globalThis as any).__T2_SUM = { ...SUM, y: SUM_Y }; // tests: the terrace's frame
export function Summit({ sim }: { sim: Sim }) {
  const parts = useMemo(build, []);
  const D = useMemo(() => {
    const root = new THREE.Group();
    root.position.set(SUM.x, SUM_Y, SUM.z);
    root.rotation.y = SUM.rot;
    // the inscription, on the polished face (facing in: -x of the frame)
    const P = SUM_PANEL;
    const base = (import.meta as any).env?.BASE_URL ?? '/';
    const tex = new THREE.TextureLoader().load(`${base}textures/summit-inscription.jpg`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(P.w, P.h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.12, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.14 }),
    );
    panel.position.set(P.lx - 0.005, P.y + P.h / 2, P.lz);
    panel.rotation.y = -Math.PI / 2;
    root.add(panel);
    // the bell, hung from the beam: it sways when struck; the nails in its lip
    const [bx, bz] = SUM_BELL;
    const bronze = new THREE.MeshStandardMaterial({ color: '#5e5230', roughness: 0.42, metalness: 0.75, side: THREE.DoubleSide, emissive: '#2a2210', emissiveIntensity: 0.25 });
    const bell = new THREE.Group();
    bell.position.set(bx, 3.72, bz);
    const body = new THREE.Mesh(bellGeo(), bronze);
    body.position.y = -1.92;
    body.castShadow = true;
    bell.add(body);
    // bands and the bosses (乳钉) on its shoulder
    for (const [y, r] of [[0.3, 0.6], [0.95, 0.575], [1.35, 0.552]] as const) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 6, 40).rotateX(Math.PI / 2), bronze);
      band.position.y = -1.92 + y;
      bell.add(band);
    }
    const boss = new THREE.SphereGeometry(0.035, 6, 4);
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          const a = (k / 4) * Math.PI * 2 + (i - 1) * 0.16;
          const m = new THREE.Mesh(boss, bronze);
          m.position.set(Math.cos(a) * 0.58, -1.92 + 1.02 + j * 0.1, Math.sin(a) * 0.58);
          bell.add(m);
        }
    const nails: THREE.Mesh[] = [];
    const nailMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.6, metalness: 0.6 });
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1;
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 6).rotateZ(-Math.PI / 2), nailMat);
      n.position.set(Math.cos(a) * 0.72, -1.92 + 0.12, Math.sin(a) * 0.72);
      n.rotation.y = Math.PI - a; // (point in, driven into the lip)
      bell.add(n);
      nails.push(n);
    }
    root.add(bell);
    // the striking log: on two ropes from the arms, swung about the arms' line
    const striker = new THREE.Group();
    striker.position.set(bx - 1.6, 3.82, bz);
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#8a6a3e', roughness: 1 });
    for (const s of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.5, 4), ropeMat);
      rope.position.set(s * 0.45, -0.75, 0);
      striker.add(rope);
    }
    const log = new THREE.Group();
    const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 1.7, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6b4a2c', roughness: 0.9 }));
    log.add(wood);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.12, 12).rotateZ(Math.PI / 2), bronze);
      cap.position.x = s * 0.8;
      log.add(cap);
    }
    log.position.y = -1.55;
    striker.add(log);
    root.add(striker);
    // incense smoke from the 鼎
    const puff = new THREE.SpriteMaterial({ map: puffTex(), color: '#e8e4dc', transparent: true, depthWrite: false, opacity: 0.5 });
    const smoke: THREE.Sprite[] = [];
    for (let k = 0; k < 10; k++) {
      const s = new THREE.Sprite(puff.clone());
      s.userData.t = k / 10;
      root.add(s);
      smoke.push(s);
    }
    // prayer flags: from the pole's top to the bell's roof, to the south lantern, and from the roof to the east lantern
    const flags: THREE.Mesh[] = [];
    const cols = ['#2563eb', '#f8fafc', '#dc2626', '#16a34a', '#facc15'];
    const pole = new THREE.Vector3(SUM_CAIRN[0], 5.1, SUM_CAIRN[1]);
    const roofC = new THREE.Vector3(bx - 0.2, 4.7, bz + 1.6);
    const lanS = new THREE.Vector3(SUM_LANTERNS[3][0], 2.3, SUM_LANTERNS[3][1]);
    const lanE = new THREE.Vector3(SUM_LANTERNS[2][0], 2.3, SUM_LANTERNS[2][1]);
    const flagGeo = new THREE.PlaneGeometry(0.34, 0.42).translate(0, -0.21, 0);
    const mats = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.9 }));
    for (const [a, b, n] of [[pole, roofC, 14], [pole, lanS, 10], [roofC, lanE, 9]] as const) {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, a.distanceTo(b), 3), ropeMat);
      line.position.copy(a).lerp(b, 0.5);
      line.position.y -= 0.25;
      line.lookAt(b.x, b.y - 0.25, b.z);
      line.rotateX(Math.PI / 2);
      root.add(line);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, p = a.clone().lerp(b, u);
        p.y -= Math.sin(Math.PI * u) * 0.5;
        const m = new THREE.Mesh(flagGeo, mats[k % 5]);
        m.position.copy(p);
        m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
        root.add(m);
        flags.push(m);
      }
    }
    // the stele's lettering
    const st = boardTex('雪岭界', true, '#2f2a24', null);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 2.0), new THREE.MeshStandardMaterial({ map: st, transparent: true, roughness: 0.9 }));
    sm.position.set(STELE_AT[0] + Math.sin(STELE_ROT) * 0.18, SUM_Y + 1.6, STELE_AT[1] + Math.cos(STELE_ROT) * 0.18);
    sm.rotation.y = STELE_ROT;
    // a warm light among the lanterns at night
    const lamp = new THREE.PointLight('#ffb35a', 0, 22, 1.6);
    lamp.position.set(0, 2.6, 0);
    root.add(lamp);
    return { root, bell, striker, log, nails, smoke, flags, stele: sm, lamp };
  }, []);
  const near = useRef(false);
  const far = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    const p = sim.player.pos;
    const d = Math.hypot(p[0] - SUMMIT_TOP[0], p[2] - SUMMIT_TOP[1]);
    const out = sim.indoor < 0;
    // the stone can be seen from far off (a landmark on the skyline); what moves only near
    if (far.current) far.current.visible = out && d < 1400;
    near.current = out && d < 260;
    D.root.visible = near.current;
    D.stele.visible = near.current;
    if (!near.current) return;
    const t = state.clock.elapsedTime;
    const st = (sim as any).hz as HzState | undefined;
    const step = hzStep(sim);
    // the ring: the log pulled back, let go, into the bell; the bell sways after
    const rt = st ? sim.time - st.ringAt : 99;
    let a = Math.sin(t * 0.7) * 0.015;
    if (rt > -1.25 && rt < 0) {
      const u = (rt + 1.25) / 1.25;
      a = u < 0.72 ? -0.55 * Math.sin((u / 0.72) * Math.PI * 0.5) : -0.55 + (0.67 * (u - 0.72)) / 0.28;
    } else if (rt >= 0 && rt < 6) a = 0.12 * Math.exp(-rt * 2.2) * Math.cos(rt * 6) - 0.04 * Math.sin(rt * 2.4) * Math.exp(-rt * 0.8);
    D.striker.rotation.z = a;
    D.bell.rotation.z = rt >= 0 && rt < 10 ? -0.05 * Math.exp(-rt * 0.5) * Math.sin(rt * 3.1) : Math.sin(t * 0.5) * 0.004;
    // the nails until they're pulled (the first ring), the log once it's hung
    const pulling = st?.first && rt < 0 && rt > -3.2;
    D.nails.forEach((n, k) => (n.visible = step < 4 || (step === 4 && (!pulling || rt < -3.0 + 0.3 + k * 0.55))));
    D.log.visible = step >= 5 || (step === 4 && !!pulling && rt > -1.4);
    // incense: puffs rise, swell and fade, drifting with the wind
    const [dx, dz] = SUM_DING;
    D.smoke.forEach((s, k) => {
      s.userData.t = (s.userData.t + dt * 0.18) % 1;
      const u = s.userData.t;
      s.position.set(dx + Math.sin(u * 5 + k) * 0.15 + u * 0.8, 1.9 + u * 3.2, dz + u * 0.3);
      const sc = 0.25 + u * 1.1;
      s.scale.set(sc, sc, 1);
      (s.material as THREE.SpriteMaterial).opacity = 0.42 * Math.sin(u * Math.PI);
    });
    D.flags.forEach((m, k) => (m.rotation.x = Math.sin(t * 6 + k * 0.8) * 0.45));
    // lanterns light the terrace after dusk
    D.lamp.intensity = (1 - sim.clock.light) * 14;
  });
  return (
    <>
      <group ref={far}>
        <Built parts={parts} />
      </group>
      <primitive object={D.root} />
      <primitive object={D.stele} />
    </>
  );
}
