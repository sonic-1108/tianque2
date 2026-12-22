// 天工阙 drawn (game/twinLayout.ts, game/twin.ts, game/twinBoss.ts). The hall is cut stone and bronze under a dark vault,
// pipes and chains along the walls; the pit under the gears glows with slag far below, the chasm falls into mist.
// The moving things are Tripo models (public/props/tg-*.glb) driven by the run: the gears turn, the blades swing, the
// hubs hiss and blow, the seals' pedestals and the plates light, the mirror turns as it's walked round and throws the
// beam (cut where a 镇光傀 stands in it) onto the crystal, the bridge of light stands (and flickers out), the drawbridge
// comes down with the winch, the crossbow turrets track and fire, the core rises, is carried, flies, sits in its socket;
// in the round hall the floor's ring turns, the pillars stand till the beam wears them down, saws fly, the colossus'
// beam sweeps, its two cores glow on its sides. Seals glow round your feet; the automatons' shields shimmer in theirs.
import { useEffect, useMemo, useRef, useState } from 'react';
import { capTextures, texCap } from './texcap';
import * as THREE from 'three';
import { lumpGeo } from './rockShape';
import { useFrame } from '@react-three/fiber';
import { GLTFLoader, MeshoptDecoder } from 'three-stdlib';
import type { Sim } from '../game/sim';
import type { Room } from '../game/interiors';
import { Builder, Built } from './build';
import {
  ALCOVES, ARENA, CHASM, CHEST, CORE_AT, CRYSTAL, DRAWBRIDGE, GATE_HALF, GATE_Z, GEARS, LIGHT_BRIDGE, MIRROR, NICHES, PEDESTALS, PENDULUMS, PEND_TOP, PILLARS, PIT, PLATES, POL_COL,
  SOCKET, SUN, TURRETS, TW_DOOR, TW_DOOR_YAW, VENT, WINCH, other, stageAt, type Pol,
} from '../game/twinLayout';
import { gearAngle, pendAngle, twRun, ventState, TW } from '../game/twin';
import { groundHeight } from '../game/world';

const OFF = (): string => (globalThis as any).__TW_OFF ?? '';
// ---------------------------------------------------------------- models
const cache = new Map<string, Promise<THREE.Group>>();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? (MeshoptDecoder as any)() : MeshoptDecoder);
function load(file: string) {
  let p = cache.get(file);
  if (!p) {
    p = loader.loadAsync(import.meta.env.BASE_URL + 'props/' + file).then((g) => {
      capTextures(g.scene, texCap('prop')); // (video memory: render/texcap.ts)
      g.scene.traverse((o: any) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          const m = o.material as THREE.MeshStandardMaterial;
          // worked bronze: a little more metal and a little of its own colour so it never reads black in the gloom
          if (m?.isMeshStandardMaterial) {
            m.metalness = Math.max(m.metalness, 0.35);
            m.emissive = new THREE.Color('#ffffff');
            m.emissiveMap = m.map ?? null;
            m.emissiveIntensity = 0.09;
          }
        }
      });
      return g.scene;
    });
    cache.set(file, p);
  }
  return p;
}
type FitBy = 'max' | 'h' | 'xz';
/** a model fitted to a size, centred on x and z, standing on y = 0 (or hanging from it) */
// (Tripo props stand upright facing +x; `tilt` turns one before it's measured: an Euler in the given order)
function Model({ file, size, by = 'max', hang = false, flatTop = false, spin = 0, tilt }: { file: string; size: number; by?: FitBy; hang?: boolean; flatTop?: boolean; spin?: number; tilt?: [number, number, number, THREE.EulerOrder?] }) {
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  useEffect(() => {
    let alive = true;
    load(file).then((g) => {
      if (!alive) return;
      const c = g.clone(true);
      if (tilt) c.rotation.set(tilt[0], tilt[1], tilt[2], tilt[3] ?? 'XYZ');
      else c.rotation.y = spin;
      c.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(c);
      const ex = box.max.x - box.min.x, ey = box.max.y - box.min.y, ez = box.max.z - box.min.z;
      const k = size / (by === 'h' ? ey : by === 'xz' ? Math.max(ex, ez) : Math.max(ex, ey, ez));
      c.scale.setScalar(k);
      const cx = (box.max.x + box.min.x) / 2, cz = (box.max.z + box.min.z) / 2;
      const y = hang || flatTop ? -box.max.y : -box.min.y;
      c.position.set(-cx * k, y * k, -cz * k);
      const wrap = new THREE.Group();
      wrap.add(c);
      setObj(wrap);
    });
    return () => {
      alive = false;
    };
  }, [file, size, by, hang, flatTop, spin, tilt?.join()]);
  return obj ? <primitive object={obj} /> : null;
}

// ---------------------------------------------------------------- the hall's stone and bronze
const hash = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function buildHall(r: Room) {
  const b = new Builder();
  const W = r.w, H = r.h, D = r.d;
  const DEEP = -36;
  // the floors: ledges are solid blocks standing out of the pit and the chasm
  b.box('pave2', 0, -0.5, (100 + GATE_Z[0]) / 2, W, 0.5, 100 - GATE_Z[0]);
  b.box('stone', 0, PIT.floor, (GATE_Z[0] + PIT.z0) / 2, W, -PIT.floor, GATE_Z[0] - PIT.z0);
  b.box('stone', 0, PIT.floor, (PIT.z1 + GATE_Z[1]) / 2, W, -PIT.floor, PIT.z1 - GATE_Z[1]);
  b.box('stone', 0, CHASM.floor, (GATE_Z[1] + CHASM.z0) / 2, W, -CHASM.floor, GATE_Z[1] - CHASM.z0);
  b.box('stone', 0, CHASM.floor, (CHASM.z1 + GATE_Z[2]) / 2, W, -CHASM.floor, CHASM.z1 - GATE_Z[2]);
  b.box('pave2', 0, -0.5, (GATE_Z[2] + GATE_Z[3]) / 2, W, 0.5, GATE_Z[2] - GATE_Z[3]);
  b.box('pave2', 0, -0.5, (GATE_Z[3] - 100) / 2, W, 0.5, GATE_Z[3] + 100);
  // paving joints along the ledges (worked edges where the drop begins)
  for (const z of [PIT.z0, PIT.z1, CHASM.z0, CHASM.z1]) b.box('bronze', 0, -0.05, z + (z === PIT.z0 || z === CHASM.z0 ? 0.25 : -0.25), W, 0.12, 0.5);
  // the pit's floor: dark slag cut by glowing channels; the chasm's floor far down, in mist
  b.box('dark', 0, PIT.floor - 0.5, (PIT.z0 + PIT.z1) / 2, W, 0.5, PIT.z0 - PIT.z1);
  for (let k = 0; k < 7; k++) b.box('flame', -15 + k * 5, PIT.floor + 0.02, (PIT.z0 + PIT.z1) / 2 + Math.sin(k) * 3, 0.5, 0.06, PIT.z0 - PIT.z1 - 2, 0.25 * Math.sin(k * 1.7));
  b.box('rock', 0, CHASM.floor - 0.5, (CHASM.z0 + CHASM.z1) / 2, W, 0.5, CHASM.z0 - CHASM.z1);
  for (let k = 0; k < 30; k++) {
    const g = lumpGeo(k % 9, 2);
    g.scale(1.5 + hash(k) * 2, 1 + hash(k, 1) * 2.5, 1.5 + hash(k, 2) * 2);
    b.add('rock', g, -16 + hash(k, 3) * 32, CHASM.floor + 0.5, CHASM.z1 + 1 + hash(k, 4) * (CHASM.z0 - CHASM.z1 - 2), hash(k, 5) * 6);
  }
  // the long walls, from the bottom of the chasm to the vault, pilasters and bronze bands; the end walls; the vault
  for (const sx of [-1, 1]) {
    b.box('stone', sx * (W / 2 + 0.4), DEEP, 0, 0.8, H - DEEP, D + 1.6);
    for (let z = -D / 2 + 4; z < D / 2; z += 8) {
      b.box('stone', sx * (W / 2 - 0.3), 0, z, 0.8, H, 1.4);
      b.box('bronze', sx * (W / 2 - 0.35), 0, z, 0.95, 0.5, 1.55);
      b.box('bronze', sx * (W / 2 - 0.35), H - 1.2, z, 0.95, 1.2, 1.55);
    }
    // pipes along the walls at two heights, with joints
    for (const y of [5.5, 12.5]) {
      const g = new THREE.CylinderGeometry(0.28, 0.28, D, 10);
      g.rotateX(Math.PI / 2);
      b.add('bronze', g, sx * (W / 2 - 0.55), y, 0);
      for (let z = -D / 2 + 2; z < D / 2; z += 6) b.col('bronze', sx * (W / 2 - 0.55), y - 0.4, z, 0.38, 0.8, 10);
    }
  }
  for (const sz of [-1, 1]) b.box('stone', 0, 0, sz * (D / 2 + 0.4), W + 1.6, H, 0.8);
  b.box('dark', 0, H, 0, W + 1.6, 0.6, D + 1.6);
  for (let z = -D / 2 + 4; z < D / 2; z += 8) b.box('bronze', 0, H - 0.9, z, W, 0.9, 0.7);
  // the cross walls (the gate gap in the middle) with a lintel over each gate and beast-head brackets
  for (const ww of r.walls ?? []) b.box('stone', ww.x, 0, ww.z, ww.hx * 2, ww.h, ww.hz * 2);
  for (const gz of GATE_Z) {
    b.box('stone', 0, 9.2, gz, GATE_HALF * 2 + 0.4, H - 9.2, 1.6);
    b.box('bronze', 0, 8.9, gz, GATE_HALF * 2 + 1.2, 0.6, 1.9);
    for (const sx of [-1, 1]) b.box('bronze', sx * (GATE_HALF + 0.35), 0, gz, 0.7, 9, 1.9);
  }
  // 双生台: two steps up to each pedestal; a carved taiji in the floor between them
  for (const pd of PEDESTALS) b.col('step', pd.x, -0.1, pd.z, 2.6, 0.12, 24);
  // 悬光桥: the furnace's housing, the mirror's dais, the crystal's stand, the winch's base, the turrets' plinths
  b.box('bronze', SUN.x - 1.2, 0, SUN.z, 1.6, 4.4, 2.6);
  b.box('stone', SUN.x - 1.4, 0, SUN.z, 2.2, 1.2, 3.2);
  b.col('stone', MIRROR.x, 0, MIRROR.z, 2.3, 0.2, 24);
  b.col('stone', CRYSTAL.x, 0, CRYSTAL.z, 0.9, 1.6, 8);
  b.col('bronze', CRYSTAL.x, 1.5, CRYSTAL.z, 0.7, 0.18, 8);
  for (const T of TURRETS) b.box('stone', T.x, 0, T.z, 2.4, 0.5, 2.4);
  for (const N of NICHES) b.box('dark', N.x + Math.sign(N.x) * 0.6, 0, N.z, 1.2, 5, 3.4);
  // 铜人阵: the alcoves in the walls the automatons come out of; the socket's ring
  for (const [x, z] of ALCOVES) {
    b.box('dark', x + Math.sign(x) * 0.9, 0, z, 1.2, 4.2, 3);
    b.box('bronze', x + Math.sign(x) * 0.3, 4.2, z, 0.4, 0.4, 3.6);
    for (const s of [-1, 1]) b.box('bronze', x + Math.sign(x) * 0.3, 0, z + s * 1.7, 0.4, 4.2, 0.4);
  }
  b.col('bronze', SOCKET.x, 0, SOCKET.z, SOCKET.r + 0.2, 0.35, 24);
  b.col('stone', CORE_AT.x, 0, CORE_AT.z, 1.2, 0.3, 16);
  // 千机殿: the round wall (open to the vestibule), corners heaped with fallen stone, the chest's dais
  const segs = 48;
  for (let k = 0; k < segs; k++) {
    const a = (k / segs) * Math.PI * 2;
    const x = ARENA.x + Math.cos(a) * (ARENA.r + 0.5), z = ARENA.z + Math.sin(a) * (ARENA.r + 0.5);
    if (z > ARENA.z + ARENA.r - 2.5 && Math.abs(x) < 5) continue; // the way in
    const seg = ((Math.PI * 2 * (ARENA.r + 0.5)) / segs) * 1.08;
    b.box('stone', x, 0, z, 1.0, H, seg, -a);
    if (k % 4 === 0) b.box('bronze', ARENA.x + Math.cos(a) * ARENA.r, 0, ARENA.z + Math.sin(a) * ARENA.r, 0.7, H - 2, 0.9, -a);
  }
  for (let k = 0; k < 40; k++) {
    const sx = k % 2 ? 1 : -1, sz = (k >> 1) % 2 ? 1 : -1;
    const x = sx * (13 + hash(k, 7) * 4.5), z = ARENA.z + sz * (13 + hash(k, 8) * 13);
    if (Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 1) continue;
    const g = lumpGeo(k % 9, 2);
    g.scale(1 + hash(k, 9) * 1.4, 0.8 + hash(k, 10) * 1.8, 1 + hash(k, 11) * 1.4);
    b.add('rock', g, x, 0.4, z, hash(k, 12) * 6);
  }
  b.col('stone', CHEST.x, 0, CHEST.z, 2.4, 0.3, 20);
  // brackets with flames up the walls every 16 m
  for (let z = -D / 2 + 8; z < D / 2; z += 16)
    for (const sx of [-1, 1]) {
      b.box('bronze', sx * (W / 2 - 0.6), 3.6, z + 4, 0.5, 0.25, 0.5);
      b.add('flame', new THREE.SphereGeometry(0.2, 8, 6), sx * (W / 2 - 0.6), 4.05, z + 4);
    }
  return b.build();
}

// ---------------------------------------------------------------- shaders: the beam, the bridge of light, the shields
const glowMat = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
function bridgeMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uT; uniform float uK; varying vec2 vUv;
      void main(){
        float edge = smoothstep(0.42, 0.5, abs(vUv.x - 0.5));
        float plank = smoothstep(0.88, 1.0, fract(vUv.y * 26.0 - uT * 0.6));
        float rune = smoothstep(0.92, 1.0, fract(vUv.x * 5.0 + sin(vUv.y * 40.0) * 0.08)) * 0.5;
        float flow = 0.5 + 0.5 * sin(vUv.y * 60.0 - uT * 6.0);
        vec3 c = mix(vec3(1.0, 0.72, 0.28), vec3(1.0, 0.95, 0.75), flow * 0.4 + edge);
        float a = (0.16 + edge * 0.7 + plank * 0.35 + rune * 0.25) * uK;
        gl_FragColor = vec4(c * a * 1.6, a);
      }`,
  });
}
function shieldMat(color: string) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vP = position; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uC; uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main(){
        float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
        vec2 h = vec2(atan(vP.z, vP.x) * 4.0, vP.y * 6.0);
        float hex = smoothstep(0.9, 1.0, max(abs(fract(h.x) - 0.5), abs(fract(h.y + 0.5 * floor(h.x)) - 0.5)) * 2.0);
        float pulse = 0.6 + 0.4 * sin(uT * 3.0 + vP.y * 4.0);
        float a = (f * 0.8 + hex * 0.25 * pulse) * uA;
        gl_FragColor = vec4(uC * a * 1.4, a);
      }`,
  });
}
/** a glowing line between two points (a cylinder laid along it) */
function laySeg(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = b.clone().sub(a);
  const L = d.length();
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(r, Math.max(1e-3, L), r);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);

// ---------------------------------------------------------------- the moving things
function Gates({ sim }: { sim: Sim }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const run = twRun(sim);
    GATE_Z.forEach((_, k) => {
      const g = refs.current[k];
      if (!g) return;
      const open = !!run?.gates[k];
      g.position.y += ((open ? 9.4 : 0) - g.position.y) * 0.04;
    });
  });
  return (
    <>
      {GATE_Z.map((z, k) => (
        <group key={k} ref={(g) => (refs.current[k] = g)} position={[0, 0, z]}>
          <Model file="tg-gate.glb" size={GATE_HALF * 2 + 0.3} by="xz" spin={Math.PI / 2} />
        </group>
      ))}
    </>
  );
}
function GearHall({ sim }: { sim: Sim }) {
  const gears = useRef<(THREE.Group | null)[]>([]);
  const pends = useRef<(THREE.Group | null)[]>([]);
  const hubs = useRef<(THREE.Mesh | null)[]>([]);
  const steam = useRef<(THREE.Mesh | null)[]>([]);
  const peds = useRef<(THREE.Mesh | null)[]>([]);
  const plates = useRef<(THREE.Mesh | null)[]>([]);
  const R = useMemo(() => ({ hub: glowMat('#ff9a3a', 0.6), steam: glowMat('#f4f6f8', 0.0) }), []);
  useFrame(({ clock }) => {
    const run = twRun(sim);
    const t = run?.t ?? clock.elapsedTime;
    GEARS.forEach((g, k) => {
      const m = gears.current[k];
      if (m) m.rotation.y = run ? -gearAngle(run, k) : -g.w * t;
      const v = ventState(t, k);
      const h = hubs.current[k];
      if (h) {
        const mat = h.material as THREE.MeshBasicMaterial;
        mat.opacity = v === 2 ? 0.9 : v === 1 ? 0.35 + 0.35 * Math.sin(t * 30) : 0.12;
        mat.color.set(v === 2 ? '#ffffff' : '#ff8a2a');
      }
      const st = steam.current[k];
      if (st) {
        const ph = (t + k * 1.7) % VENT.every;
        const on = ph < 0.9;
        st.visible = on;
        if (on) {
          const u = ph / 0.9;
          st.scale.set(1 + u * 1.5, 0.5 + u * 9, 1 + u * 1.5);
          (st.material as THREE.MeshBasicMaterial).opacity = 0.32 * (1 - u);
        }
      }
    });
    PENDULUMS.forEach((_, k) => {
      const m = pends.current[k];
      if (m) m.rotation.z = pendAngle(t, k);
    });
    PEDESTALS.forEach((pd, k) => {
      const m = peds.current[k];
      if (!m) return;
      const taken = run ? Object.values(run.seal).includes(pd.pol) : false;
      (m.material as THREE.MeshBasicMaterial).opacity = taken ? 0.08 : 0.45 + 0.25 * Math.sin(t * 2.4 + k);
    });
    PLATES.forEach((pl, k) => {
      const m = plates.current[k];
      if (!m || !run) return;
      const on = run.ambush === 2 && !run.gates[1];
      (m.material as THREE.MeshBasicMaterial).opacity = run.gates[1] ? 0.15 : on ? 0.5 + 0.4 * Math.min(1, run.plateT / 1.2) + 0.1 * Math.sin(t * 4) : 0.06;
    });
  });
  return (
    <>
      {GEARS.map((g, k) => (
        <group key={k} position={[g.x, 0, g.z]}>
          <group ref={(m) => (gears.current[k] = m)}>
            {!OFF().includes('gearm') && <Model file="tg-gear.glb" size={g.r * 2.06} by="xz" flatTop tilt={[0, 0, Math.PI / 2]} />}
            {/* the deck you stand on, under the spokes */}
            <mesh position={[0, -0.32, 0]} receiveShadow>
              <cylinderGeometry args={[g.r * 0.93, g.r * 0.93, 0.18, 40]} />
              <meshStandardMaterial color="#4a3c22" metalness={0.7} roughness={0.45} />
            </mesh>
          </group>
          {/* its axle down into the pit */}
          <mesh position={[0, PIT.floor / 2 - 0.5, 0]}>
            <cylinderGeometry args={[0.7, 0.9, -PIT.floor - 0.8, 12]} />
            <meshStandardMaterial color="#3a2f1c" metalness={0.8} roughness={0.4} />
          </mesh>
          <mesh ref={(m) => (hubs.current[k] = m)} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} material={R.hub.clone()}>
            <ringGeometry args={[0.5, VENT.r, 32]} />
          </mesh>
          <mesh ref={(m) => (steam.current[k] = m)} position={[0, 0.2, 0]} material={R.steam.clone()}>
            <cylinderGeometry args={[VENT.r * 0.5, VENT.r * 0.9, 1, 16, 1, true]} />
          </mesh>
        </group>
      ))}
      {PENDULUMS.map((P, k) => (
        <group key={k} position={[0, PEND_TOP, P.z]}>
          <mesh>
            <boxGeometry args={[2.4, 0.8, 1.6]} />
            <meshStandardMaterial color="#3a2f1c" metalness={0.8} roughness={0.4} />
          </mesh>
          <group ref={(m) => (pends.current[k] = m)}>
            {!OFF().includes('pend') && <Model file="tg-pendulum.glb" size={PEND_TOP - 0.6} by="h" hang tilt={[Math.PI / 4, Math.PI / 2, 0, 'YXZ']} />}
          </group>
        </group>
      ))}
      {PEDESTALS.map((pd, k) => (
        <group key={k} position={[pd.x, 0, pd.z]}>
          {!OFF().includes('peds') && <Model file="tg-pedestal.glb" size={pd.r * 2.1} by="xz" />}
          <mesh ref={(m) => (peds.current[k] = m)} position={[0, 0.9, 0]} material={glowMat(POL_COL[pd.pol], 0.5)}>
            <cylinderGeometry args={[pd.r * 0.7, pd.r * 0.9, 1.8, 24, 1, true]} />
          </mesh>
          {!OFF().includes('plight') && <pointLight color={POL_COL[pd.pol]} intensity={14} distance={9} decay={1.6} position={[0, 2.2, 0]} />}
        </group>
      ))}
      {PLATES.map((pl, k) => (
        <group key={k} position={[pl.x, 0.03, pl.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[pl.r, 32]} />
            <meshStandardMaterial color="#5a4a2a" metalness={0.7} roughness={0.4} />
          </mesh>
          <mesh ref={(m) => (plates.current[k] = m)} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat(POL_COL[pl.pol], 0.1)}>
            <ringGeometry args={[pl.r * 0.55, pl.r, 32]} />
          </mesh>
        </group>
      ))}
    </>
  );
}
function BridgeHall({ sim }: { sim: Sim }) {
  const mirror = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const beam1 = useRef<THREE.Mesh>(null), beam1g = useRef<THREE.Mesh>(null);
  const beam2 = useRef<THREE.Mesh>(null), beam2g = useRef<THREE.Mesh>(null);
  const hitGlow = useRef<THREE.Mesh>(null);
  const crystal = useRef<THREE.Mesh>(null);
  const crystalLight = useRef<THREE.PointLight>(null);
  const bridge = useRef<THREE.Mesh>(null);
  const draw = useRef<THREE.Group>(null);
  const wheel = useRef<THREE.Group>(null);
  const turrets = useRef<(THREE.Group | null)[]>([]);
  const sights = useRef<(THREE.Mesh | null)[]>([]);
  const bolts = useRef<THREE.InstancedMesh>(null);
  const bm = useMemo(() => bridgeMat(), []);
  const mats = useMemo(() => ({ core: glowMat('#fff6d8', 1), glow: glowMat('#ffbe55', 0.28), sight: glowMat('#ff3a2a', 0.6) }), []);
  const A = useMemo(() => new THREE.Vector3(), []), B = useMemo(() => new THREE.Vector3(), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(({ clock }) => {
    const run = twRun(sim);
    const t = clock.elapsedTime;
    const mirA = run?.mirA ?? MIRROR.rest;
    if (mirror.current) mirror.current.rotation.y = -mirA;
    if (arm.current) arm.current.rotation.y = -(mirA - Math.PI);
    // leg 1: furnace to mirror (or to the 镇光傀 standing in it); leg 2: off the mirror
    const bmv = run?.beam ?? [MIRROR.x, MIRROR.z, MIRROR.x - 20, MIRROR.z];
    const blocked1 = !!run && bmv[0] === bmv[2] && bmv[1] === bmv[3] && bmv[0] !== MIRROR.x;
    A.set(SUN.x, SUN.y + 1, SUN.z);
    B.set(blocked1 ? bmv[0] : MIRROR.x, SUN.y + 1, SUN.z);
    const w = 1 + Math.sin(t * 40) * 0.08;
    if (beam1.current && beam1g.current) {
      laySeg(beam1.current, A, B, 0.07 * w);
      laySeg(beam1g.current, A, B, 0.3 * w);
    }
    const on2 = !!run && !blocked1;
    if (beam2.current && beam2g.current) {
      beam2.current.visible = beam2g.current.visible = on2;
      if (on2) {
        A.set(bmv[0], SUN.y + 1, bmv[1]);
        B.set(bmv[2], SUN.y + 1, bmv[3]);
        laySeg(beam2.current, A, B, 0.07 * w);
        laySeg(beam2g.current, A, B, 0.3 * w);
      }
    }
    if (hitGlow.current) {
      hitGlow.current.position.set(on2 ? bmv[2] : B.x, SUN.y + 1, on2 ? bmv[3] : B.z);
      hitGlow.current.scale.setScalar(0.6 + Math.sin(t * 25) * 0.1);
    }
    const lit = !!run?.lit;
    if (crystal.current) {
      crystal.current.rotation.y = t * (lit ? 2 : 0.3);
      const m = crystal.current.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = lit ? 2.2 + Math.sin(t * 8) * 0.4 : 0.25;
    }
    if (crystalLight.current) crystalLight.current.intensity = lit ? 26 : 2;
    if (bridge.current) {
      const k = run?.litK ?? 0;
      const flick = run && !run.lit && k > 0 ? (Math.sin(t * 60) > 0 ? 1 : 0.15) : 1;
      bm.uniforms.uK.value = k * flick;
      bm.uniforms.uT.value = t;
      bridge.current.visible = k > 0.01;
    }
    if (draw.current) draw.current.rotation.x = -(1 - (run?.drawn ?? 0)) * (Math.PI / 2);
    if (wheel.current && run && run.cranker >= 0) wheel.current.rotation.x += 0.12;
    TURRETS.forEach((_, k) => {
      const g = turrets.current[k];
      const T = run?.turrets[k];
      if (!g || !T) return;
      g.rotation.y = -T.aim;
      const dead = T.hp <= 0;
      g.rotation.z = dead ? 0.5 : 0;
      g.position.y = dead ? -0.3 : 0.5;
      const sm = sights.current[k];
      if (sm) {
        const tg = sim.fighters[T.tgt];
        sm.visible = !dead && T.sight > 0.02 && !!tg;
        if (sm.visible && tg) {
          const r0 = (sim as any).__twR as Room | undefined;
          const ox = r0?.ox ?? 0, oz = r0?.oz ?? 0;
          A.set(TURRETS[k].x, 1.6, TURRETS[k].z);
          B.set(tg.pos[0] - ox, tg.pos[1] + 1.2, tg.pos[2] - oz);
          laySeg(sm, A, B, 0.02 + T.sight * 0.03);
          (sm.material as THREE.MeshBasicMaterial).opacity = 0.25 + T.sight * 0.6;
        }
      }
    });
    const I = bolts.current;
    if (I) {
      const r0 = (sim as any).__twR as Room | undefined;
      const list = run?.bolts ?? [];
      I.count = Math.min(24, list.length);
      for (let i = 0; i < I.count; i++) {
        const b = list[i];
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b.vx, 0, b.vz).normalize());
        m4.compose(new THREE.Vector3(b.x - (r0?.ox ?? 0), b.y, b.z - (r0?.oz ?? 0)), q, new THREE.Vector3(1, 1, 1));
        I.setMatrixAt(i, m4);
      }
      I.instanceMatrix.needsUpdate = true;
    }
  });
  const bx = (LIGHT_BRIDGE.x0 + LIGHT_BRIDGE.x1) / 2, bw = LIGHT_BRIDGE.x1 - LIGHT_BRIDGE.x0, bl = CHASM.z0 - CHASM.z1;
  const dx = (DRAWBRIDGE.x0 + DRAWBRIDGE.x1) / 2, dw = DRAWBRIDGE.x1 - DRAWBRIDGE.x0;
  return (
    <>
      {/* the furnace: a sun crystal in a bronze cage */}
      <group position={[SUN.x, SUN.y + 1, SUN.z]}>
        <mesh material={glowMat('#fff2c0', 1)}>
          <sphereGeometry args={[0.55, 20, 14]} />
        </mesh>
        <mesh material={glowMat('#ffb347', 0.25)}>
          <sphereGeometry args={[1.2, 20, 14]} />
        </mesh>
        <pointLight color="#ffd27a" intensity={30} distance={22} decay={1.4} />
      </group>
      <mesh ref={beam1} geometry={UNIT_CYL} material={mats.core} />
      <mesh ref={beam1g} geometry={UNIT_CYL} material={mats.glow} />
      <mesh ref={beam2} geometry={UNIT_CYL} material={mats.core} />
      <mesh ref={beam2g} geometry={UNIT_CYL} material={mats.glow} />
      <mesh ref={hitGlow} material={glowMat('#fff0b8', 0.7)}>
        <sphereGeometry args={[0.5, 14, 10]} />
      </mesh>
      {/* the mirror on its dais, and the arm you push it round by */}
      <group position={[MIRROR.x, 0.2, MIRROR.z]}>
        <group ref={mirror}>
          <Model file="tg-mirror.glb" size={3.4} by="h" />
        </group>
        <group ref={arm}>
          <mesh position={[0.8, 1.1, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.07, 0.07, 1.6, 8]} />
            <meshStandardMaterial color="#8a6a30" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[1.6, 1.1, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.5, 8]} />
            <meshStandardMaterial color="#5a3a1a" roughness={0.8} />
          </mesh>
        </group>
      </group>
      <mesh ref={crystal} position={[CRYSTAL.x, 2.6, CRYSTAL.z]}>
        <octahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#fff2c8" emissive="#ffcf6a" emissiveIntensity={0.25} metalness={0.1} roughness={0.15} transparent opacity={0.92} />
      </mesh>
      <pointLight ref={crystalLight} position={[CRYSTAL.x, 3, CRYSTAL.z]} color="#ffd88a" intensity={2} distance={20} decay={1.4} />
      <mesh ref={bridge} position={[bx, 0.04, (CHASM.z0 + CHASM.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={bm}>
        <planeGeometry args={[bw, bl, 1, 1]} />
      </mesh>
      {/* the drawbridge: hinged on the far ledge, raised until the winch lets it down */}
      <group ref={draw} position={[dx, 0, CHASM.z1]}>
        <mesh position={[0, -0.2, bl / 2]} castShadow receiveShadow>
          <boxGeometry args={[dw, 0.4, bl]} />
          <meshStandardMaterial color="#6a4a2a" roughness={0.9} />
        </mesh>
        {[0.15, 0.5, 0.85].map((u) => (
          <mesh key={u} position={[0, 0.02, bl * u]}>
            <boxGeometry args={[dw + 0.1, 0.1, 0.35]} />
            <meshStandardMaterial color="#6a5530" metalness={0.8} roughness={0.4} />
          </mesh>
        ))}
      </group>
      <group position={[WINCH.x, 0, WINCH.z]}>
        <Model file="tg-winch.glb" size={2.4} by="xz" />
        <group ref={wheel} position={[1.4, 1.1, 0]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} rotation={[(k * Math.PI) / 4, 0, 0]}>
              <boxGeometry args={[0.08, 1.4, 0.08]} />
              <meshStandardMaterial color="#5a3a1a" />
            </mesh>
          ))}
        </group>
      </group>
      {TURRETS.map((T, k) => (
        <group key={k}>
          <group ref={(g) => (turrets.current[k] = g)} position={[T.x, 0.5, T.z]}>
            <Model file="tg-turret.glb" size={2.3} by="max" />
          </group>
          <mesh ref={(m) => (sights.current[k] = m)} geometry={UNIT_CYL} material={mats.sight.clone()} visible={false} />
        </group>
      ))}
      <instancedMesh ref={bolts} args={[undefined, undefined, 24]} frustumCulled={false}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 5]} />
        <meshBasicMaterial color="#ffcf8a" toneMapped={false} />
      </instancedMesh>
      {/* mist far down in the chasm */}
      <mesh position={[0, CHASM.floor + 6, (CHASM.z0 + CHASM.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat('#7a8aa8', 0.12)}>
        <planeGeometry args={[36, CHASM.z0 - CHASM.z1]} />
      </mesh>
    </>
  );
}
function ArrayHall({ sim }: { sim: Sim }) {
  const core = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const sock = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const run = twRun(sim);
    const t = clock.elapsedTime;
    const c = run?.core;
    const g = core.current;
    if (g && c) {
      const r0 = (sim as any).__twR as Room | undefined;
      g.visible = c.st !== 'hidden';
      // rising out of its dais once the waves are beaten
      const y = c.st === 'rest' ? Math.min(1.3, (g.position.y || -1) + 0.02) : c.y;
      if (c.st === 'held') {
        const f = sim.fighters[c.by];
        if (f && r0) g.position.set(f.pos[0] - r0.ox - Math.sin(f.yaw) * 0.45, f.pos[1] + 1.25, f.pos[2] - r0.oz - Math.cos(f.yaw) * 0.45);
      } else g.position.set(c.x, y, c.z);
      g.rotation.y = t * 1.5;
      g.rotation.x = Math.sin(t) * 0.3;
    }
    if (light.current && g) {
      light.current.position.copy(g.position);
      light.current.intensity = c && c.st !== 'hidden' ? 16 + Math.sin(t * 6) * 3 : 0;
    }
    if (sock.current) (sock.current.material as THREE.MeshBasicMaterial).opacity = c?.st === 'set' ? 0.9 : run?.wave === 4 ? 0.3 + 0.2 * Math.sin(t * 3) : 0.08;
  });
  return (
    <>
      <group ref={core} position={[CORE_AT.x, -1, CORE_AT.z]} visible={false}>
        <Model file="tg-core.glb" size={0.95} by="max" />
        <mesh material={glowMat('#8ff0ff', 0.25)}>
          <sphereGeometry args={[0.7, 16, 12]} />
        </mesh>
      </group>
      <pointLight ref={light} color="#8ff0ff" intensity={0} distance={14} decay={1.5} />
      <mesh ref={sock} position={[SOCKET.x, 0.38, SOCKET.z]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat('#8ff0ff', 0.1)}>
        <ringGeometry args={[SOCKET.r * 0.45, SOCKET.r, 40]} />
      </mesh>
    </>
  );
}
function ringTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#3a3226';
  g.fillRect(0, 0, 1024, 1024);
  g.translate(512, 512);
  // the turning ring: bronze plates with teeth on the rim; the still floor inside: a taiji in a ring of trigrams
  for (let k = 0; k < 96; k++) {
    g.save();
    g.rotate((k / 96) * Math.PI * 2);
    g.fillStyle = k % 2 ? '#6a5530' : '#5a4626';
    g.fillRect(400, -16, 108, 32);
    g.fillStyle = '#8a6e3a';
    g.fillRect(492, -10, 20, 20);
    g.restore();
  }
  g.strokeStyle = '#b08a4a';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 395, 0, Math.PI * 2);
  g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function discTex() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 1024;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#9c9484';
  g.fillRect(0, 0, 1024, 1024);
  g.translate(512, 512);
  for (let k = 0; k < 400; k++) {
    g.fillStyle = `rgba(${60 + (k % 5) * 10},${55 + (k % 3) * 10},${45},${0.05 + (k % 7) * 0.01})`;
    const a = k * 2.39, r = Math.sqrt(k / 400) * 500;
    g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 40, 40);
  }
  g.strokeStyle = 'rgba(70,58,40,0.85)';
  g.lineWidth = 10;
  for (const r of [480, 300, 140]) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  // a taiji inlaid in bronze
  g.fillStyle = 'rgba(120,96,52,0.9)';
  g.beginPath();
  g.arc(0, 0, 135, -Math.PI / 2, Math.PI / 2);
  g.arc(0, 67, 67, Math.PI / 2, -Math.PI / 2, true);
  g.arc(0, -67, 67, Math.PI / 2, -Math.PI / 2);
  g.fill();
  const tri = ['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷'];
  g.fillStyle = 'rgba(70,58,40,0.9)';
  g.font = 'bold 90px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  tri.forEach((c, k) => {
    const a = (k / 8) * Math.PI * 2;
    g.fillText(c, Math.cos(a) * 390, Math.sin(a) * 390);
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function BossHall({ sim }: { sim: Sim }) {
  const ring = useRef<THREE.Mesh>(null);
  const pillars = useRef<(THREE.Group | null)[]>([]);
  const rubble = useRef<(THREE.Group | null)[]>([]);
  const saws = useRef<(THREE.Group | null)[]>([]);
  const beam = useRef<THREE.Mesh>(null), beamG = useRef<THREE.Mesh>(null);
  const charge = useRef<THREE.Mesh>(null);
  const cores = useRef<(THREE.Mesh | null)[]>([]);
  const coreLights = useRef<(THREE.PointLight | null)[]>([]);
  const sides = useRef<(THREE.Mesh | null)[]>([]);
  const chest = useRef<THREE.Group>(null);
  const lift = useRef<THREE.Mesh>(null);
  const tex = useMemo(() => ({ ring: ringTex(), disc: discTex() }), []);
  const mats = useMemo(() => ({ core: glowMat('#fff3d6', 1), glow: glowMat('#ffd36a', 0.3), charge: glowMat('#ffe8a8', 0.6) }), []);
  const A = useMemo(() => new THREE.Vector3(), []), B = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const run = twRun(sim);
    const t = clock.elapsedTime;
    const b = run?.b;
    if (ring.current) ring.current.rotation.z = run?.ringA ?? 0;
    PILLARS.forEach((_, k) => {
      const hp = b?.pillars?.[k] ?? 2.4;
      const p = pillars.current[k], rb = rubble.current[k];
      if (p) {
        p.visible = hp > 0;
        // worn: it shakes and leans a little as the beam eats it
        p.rotation.z = hp > 0 && hp < 1.2 ? Math.sin(t * 20) * 0.01 + (1.2 - hp) * 0.04 : 0;
      }
      if (rb) rb.visible = hp <= 0;
    });
    const r0 = (sim as any).__twR as Room | undefined;
    const boss = run && run.boss >= 0 ? sim.fighters[run.boss] : null;
    const list = b?.saws ?? [];
    saws.current.forEach((g, i) => {
      if (!g) return;
      const sw = list[i];
      g.visible = !!sw;
      if (sw) {
        g.position.set(sw.x, 0.05, sw.z);
        g.rotation.set(0, Math.atan2(sw.vx, sw.vz), 0);
        (g.children[0] as THREE.Object3D).rotation.x = (sw.spin ?? t * 30);
      }
    });
    const bb = b?.beam;
    const on = !!(bb && bb.on && boss && r0);
    if (beam.current && beamG.current) {
      beam.current.visible = beamG.current.visible = on;
      if (on && boss && r0) {
        const dx = -Math.sin(bb.a), dz = -Math.cos(bb.a);
        A.set(boss.pos[0] - r0.ox + dx * 2, 5, boss.pos[2] - r0.oz + dz * 2);
        B.set(boss.pos[0] - r0.ox + dx * bb.len, 1.1, boss.pos[2] - r0.oz + dz * bb.len);
        const w = 1 + Math.sin(t * 50) * 0.1;
        laySeg(beam.current, A, B, 0.22 * w);
        laySeg(beamG.current, A, B, 0.8 * w);
      }
    }
    if (charge.current) {
      const ch = !!(bb && !bb.on && boss && r0 && b?.act?.k === 'beam');
      charge.current.visible = ch;
      if (ch && boss && r0) {
        charge.current.position.set(boss.pos[0] - r0.ox - Math.sin(boss.yaw) * 2, 5, boss.pos[2] - r0.oz - Math.cos(boss.yaw) * 2);
        charge.current.scale.setScalar(0.4 + ((t * 2) % 1) * 1.2);
      }
    }
    // the two cores on its sides (its own left is yaw + a quarter turn)
    const cs = b?.cores;
    [0, 1].forEach((k) => {
      const m = cores.current[k], l = coreLights.current[k], sd = sides.current[k];
      const vis = !!(cs && boss && r0);
      if (m) m.visible = vis;
      if (sd) sd.visible = vis;
      if (l) l.intensity = vis ? 22 : 0;
      if (!vis || !boss || !r0) return;
      const left = k === 0;
      const pol: Pol = left ? cs.pol : other(cs.pol);
      const lx = -Math.sin(boss.yaw + Math.PI / 2), lz = -Math.cos(boss.yaw + Math.PI / 2);
      const s = left ? 1 : -1;
      const x = boss.pos[0] - r0.ox + lx * s * 1.5, z = boss.pos[2] - r0.oz + lz * s * 1.5;
      m!.position.set(x, 5.2, z);
      m!.scale.setScalar(0.7 + Math.sin(t * 9) * 0.08);
      (m!.material as THREE.MeshBasicMaterial).color.set(POL_COL[pol]);
      l!.position.set(x, 5.2, z);
      l!.color.set(POL_COL[pol]);
      sd!.position.set(boss.pos[0] - r0.ox + lx * s * 5, 0.05, boss.pos[2] - r0.oz + lz * s * 5);
      (sd!.material as THREE.MeshBasicMaterial).color.set(POL_COL[other(pol)]); // stand here with the other seal
      (sd!.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.15 * Math.sin(t * 6);
    });
    if (chest.current) chest.current.visible = !!b?.dead;
    if (lift.current) {
      lift.current.visible = !!run?.chest;
      (lift.current.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.2 * Math.sin(t * 3);
    }
  });
  return (
    <>
      <mesh position={[ARENA.x, 0.02, ARENA.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[ARENA.ring0, 64]} />
        <meshStandardMaterial map={tex.disc} roughness={0.9} />
      </mesh>
      <mesh ref={ring} position={[ARENA.x, 0.04, ARENA.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[ARENA.ring0, ARENA.r, 96, 1]} />
        <meshStandardMaterial map={tex.ring} metalness={0.6} roughness={0.5} />
      </mesh>
      {PILLARS.map((P, k) => (
        <group key={k} position={[P.x, 0, P.z]}>
          <group ref={(g) => (pillars.current[k] = g)}>
            <Model file="tg-pillar.glb" size={9} by="h" />
          </group>
          <group ref={(g) => (rubble.current[k] = g)} visible={false}>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} position={[Math.cos(i * 1.3) * 1.1, 0.35 + (i % 2) * 0.3, Math.sin(i * 1.3) * 1.1]} rotation={[i, i * 2, 0]}>
                <dodecahedronGeometry args={[0.55 + (i % 3) * 0.2, 0]} />
                <meshStandardMaterial color="#8a8070" roughness={1} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <group key={i} ref={(g) => (saws.current[i] = g)} visible={false}>
          <group position={[0, 0.85, 0]}>
            <group position={[0, -0.85, 0]}>
              <Model file="tg-saw.glb" size={1.7} by="max" />
            </group>
          </group>
        </group>
      ))}
      <mesh ref={beam} geometry={UNIT_CYL} material={mats.core} visible={false} />
      <mesh ref={beamG} geometry={UNIT_CYL} material={mats.glow} visible={false} />
      <mesh ref={charge} material={mats.charge} visible={false}>
        <sphereGeometry args={[1, 16, 12]} />
      </mesh>
      {[0, 1].map((k) => (
        <group key={k}>
          <mesh ref={(m) => (cores.current[k] = m)} material={glowMat('#ffffff', 1)} visible={false}>
            <sphereGeometry args={[0.6, 16, 12]} />
          </mesh>
          <pointLight ref={(l) => (coreLights.current[k] = l)} intensity={0} distance={12} decay={1.6} />
          <mesh ref={(m) => (sides.current[k] = m)} rotation={[-Math.PI / 2, 0, 0]} material={glowMat('#ffffff', 0.4)} visible={false}>
            <ringGeometry args={[1.4, 2.4, 32]} />
          </mesh>
        </group>
      ))}
      <group ref={chest} position={[CHEST.x, 0.3, CHEST.z]} visible={false}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[1.6, 0.9, 1]} />
          <meshStandardMaterial color="#6a4a22" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.95, 0]}>
          <boxGeometry args={[1.7, 0.16, 1.1]} />
          <meshStandardMaterial color="#d4a23a" metalness={0.8} roughness={0.3} emissive="#7a5a1a" emissiveIntensity={0.4} />
        </mesh>
      </group>
      <mesh ref={lift} position={[CHEST.x, 0.06, CHEST.z + 4]} rotation={[-Math.PI / 2, 0, 0]} material={glowMat('#9fe0ff', 0.4)} visible={false}>
        <ringGeometry args={[0.8, 2.2, 40]} />
      </mesh>
    </>
  );
}
/** the seals round your feet, the automatons' shields (world space: bodies move outside the hall's group) */
function Auras({ sim }: { sim: Sim }) {
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  const shells = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(() => ({ yang: shieldMat(POL_COL.yang), yin: shieldMat(POL_COL.yin), guard: shieldMat('#e8e2d0') }), []);
  const ringMats = useMemo(() => ({ yang: glowMat(POL_COL.yang, 0.6), yin: glowMat(POL_COL.yin, 0.6) }), []);
  useFrame(({ clock }) => {
    const run = twRun(sim);
    const t = clock.elapsedTime;
    for (const k of ['yang', 'yin', 'guard'] as const) mats[k].uniforms.uT.value = t;
    const sealed = run ? Object.entries(run.seal) : [];
    rings.current.forEach((m, i) => {
      if (!m) return;
      const e = sealed[i];
      const f = e ? sim.fighters[+e[0]] : null;
      m.visible = !!f && f.hp > 0;
      if (!f || !e) return;
      m.position.set(f.pos[0], f.pos[1] + 0.06, f.pos[2]);
      m.rotation.z = t * 1.2;
      m.material = ringMats[e[1] as Pol];
    });
    const men = run ? TW(sim).men.map((id) => sim.fighters[id]).filter((f) => f.hp > 0 && !(f as any).benched) : [];
    shells.current.forEach((m, i) => {
      if (!m) return;
      const f = men[i];
      m.visible = !!f;
      if (!f) return;
      const tw = (f as any).tw;
      m.position.set(f.pos[0], f.pos[1] + 1.05, f.pos[2]);
      m.rotation.y = f.yaw;
      if (tw.guard) {
        // the shield bearer's front: a curved wall of light before it
        m.material = mats.guard;
        m.scale.set(1.0, 1.15, 1.0);
        (m.geometry as THREE.BufferGeometry).setDrawRange(0, Infinity);
      } else {
        m.material = mats[tw.pol as Pol];
        m.scale.set(0.85, 1.15, 0.85);
      }
    });
  });
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(m) => (rings.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]} visible={false} material={ringMats.yang}>
          <ringGeometry args={[0.62, 0.78, 6, 1]} />
        </mesh>
      ))}
      {Array.from({ length: 16 }, (_, i) => (
        <mesh key={i} ref={(m) => (shells.current[i] = m)} visible={false} material={mats.yang}>
          <sphereGeometry args={[1, 18, 14]} />
        </mesh>
      ))}
    </>
  );
}

export function TwinScene({ room, sim }: { room: Room; sim: Sim }) {
  const parts = useMemo(() => buildHall(room), [room]);
  (sim as any).__twR = room;
  // only the lights of the stretch you're in and its neighbours
  const [stage, setStage] = useState(0);
  useFrame(() => {
    const k = stageAt(sim.player.pos[2] - room.oz);
    if (k !== stage) setStage(k);
  });
  const near = (k: number) => Math.abs(k - stage) <= 1;
  const off: string = (globalThis as any).__TW_OFF ?? ''; // headless tests leave parts out
  return (
    <>
      <group position={[room.ox, 0, room.oz]}>
        {!off.includes('built') && <Built parts={parts} />}
        {!off.includes('gates') && <Gates sim={sim} />}
        {near(1) && !off.includes('gear') && <GearHall sim={sim} />}
        {near(2) && !off.includes('bridge') && <BridgeHall sim={sim} />}
        {near(3) && !off.includes('array') && <ArrayHall sim={sim} />}
        {stage >= 3 && !off.includes('boss') && <BossHall sim={sim} />}
        {/* the hall's light: torches overhead in the stretch you're in, slag glow in the pit, cold light in the round hall */}
        {stage <= 1 && <pointLight position={[0, 14, 88]} color="#ffc27a" intensity={40} distance={40} decay={1.3} />}
        {near(1) && <pointLight position={[0, PIT.floor + 2, 56]} color="#ff6a2a" intensity={60} distance={30} decay={1.2} />}
        {near(1) && <pointLight position={[0, 16, 56]} color="#ffc890" intensity={34} distance={36} decay={1.3} />}
        {near(2) && <pointLight position={[0, 15, 18]} color="#bcc8ff" intensity={30} distance={40} decay={1.3} />}
        {near(3) && <pointLight position={[0, 14, -22]} color="#ffd8a0" intensity={40} distance={40} decay={1.3} />}
        {stage >= 3 && <pointLight position={[0, 18, ARENA.z]} color="#ffe2b0" intensity={60} distance={50} decay={1.2} />}
        <hemisphereLight args={['#8a7a60', '#1a1610', 0.45]} />
      </group>
      {!off.includes('aura') && <Auras sim={sim} />}
    </>
  );
}

/** its door in the world: the bronze gate set into the hillside north of 飞狐关 */
export function TwinDoor({ sim }: { sim: Sim }) {
  const [near, setNear] = useState(false);
  useFrame(() => {
    const p = sim.player.pos;
    const n = sim.indoor < 0 && Math.hypot(p[0] - TW_DOOR[0], p[2] - TW_DOOR[1]) < 420;
    if (n !== near) setNear(n);
  });
  const y = useMemo(() => groundHeight(TW_DOOR[0], TW_DOOR[1]), []);
  if (!near) return null;
  const fx = Math.sin(TW_DOOR_YAW), fz = Math.cos(TW_DOOR_YAW);
  return (
    <group position={[TW_DOOR[0] - fx * 0.6, y, TW_DOOR[1] - fz * 0.6]} rotation={[0, TW_DOOR_YAW, 0]}>
      <Model file="tg-gate.glb" size={7} by="xz" spin={Math.PI / 2} />
      {/* the carved stone round it, sunk into the hill */}
      <mesh position={[0, 4.5, -1.6]} castShadow receiveShadow>
        <boxGeometry args={[11, 9, 2.4]} />
        <meshStandardMaterial color="#8a8274" roughness={1} />
      </mesh>
      <mesh position={[0, 9.4, -0.6]} castShadow>
        <boxGeometry args={[12, 1.2, 3.2]} />
        <meshStandardMaterial color="#6a5530" metalness={0.6} roughness={0.5} />
      </mesh>
      <pointLight position={[0, 3, 2]} color="#ffb347" intensity={12} distance={14} decay={1.6} />
    </group>
  );
}
