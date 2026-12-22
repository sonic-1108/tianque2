// 四方玩法 on the land (game/landplay.ts): the race's eight flags on the steppe (the next one lit while you race), the
// archery lane's straw targets (knocked flat when hit), the herbs of 南疆 (a glint over each one not picked today), the
// gu nests in 瘴林, and the pearl beds' buoys with bubbles rising round them.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { lp, lpPlaces, type Spot } from '../game/landplay';
import { groundHeight, WATER_Y } from '../game/world';
import { LairDoors } from './Lairs';
import { done } from '../game/play';
import { DUNGEONS } from '../game/dungeonLayout';
import { TwinDoor } from './Twin';

const near = (cam: THREE.Vector3, x: number, z: number, r: number) => Math.hypot(cam.x - x, cam.z - z) < r;
const GLOW = (() => {
  if (typeof document === 'undefined') return null as any;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,230,1)');
  r.addColorStop(0.25, 'rgba(200,255,170,0.6)');
  r.addColorStop(1, 'rgba(120,255,120,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
})();

function Flags({ sim }: { sim: Sim }) {
  const { course } = useMemo(() => lpPlaces(), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ camera, clock }) => {
    const R = lp(sim)?.race;
    course.flags.forEach(([x, z], i) => {
      const g = refs.current[i];
      if (g) g.visible = near(camera.position, x, z, 600);
    });
    const r = ring.current;
    if (r) {
      r.visible = !!R && R.state !== 'end';
      if (R) {
        const [x, z] = course.flags[R.next % 8];
        r.position.set(x, groundHeight(x, z) + 6 + Math.sin(clock.elapsedTime * 2) * 0.4, z);
        r.rotation.y = clock.elapsedTime;
      }
    }
  });
  return (
    <>
      {course.flags.map(([x, z], i) => {
        const y = groundHeight(x, z);
        return (
          <group key={i} ref={(g) => (refs.current[i] = g)} position={[x, y, z]}>
            <mesh position={[0, 3, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.09, 6, 6]} />
              <meshStandardMaterial color="#6b4a2a" roughness={0.9} />
            </mesh>
            <mesh position={[0.75, 5.3, 0]}>
              <boxGeometry args={[1.5, 1.0, 0.03]} />
              <meshStandardMaterial color={i === 0 ? '#f2e6c8' : '#b8322a'} roughness={0.8} side={THREE.DoubleSide} />
            </mesh>
          </group>
        );
      })}
      <mesh ref={ring} visible={false}>
        <torusGeometry args={[3.2, 0.12, 8, 40]} />
        <meshBasicMaterial color="#ffd36a" transparent opacity={0.8} fog={false} />
      </mesh>
    </>
  );
}
function Targets({ sim }: { sim: Sim }) {
  const { lane } = useMemo(() => lpPlaces(), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ camera }) => {
    const A = lp(sim)?.arch;
    lane.targets.forEach(([x, z], i) => {
      const g = refs.current[i];
      if (!g) return;
      g.visible = near(camera.position, x, z, 400);
      const down = !!A && !A.up[i];
      g.rotation.x += ((down ? -1.45 : 0) - g.rotation.x) * 0.15;
    });
  });
  const yaw = Math.atan2(lane.dir[0], lane.dir[1]);
  return (
    <>
      {lane.targets.map(([x, z], i) => (
        <group key={i} ref={(g) => (refs.current[i] = g)} position={[x, groundHeight(x, z), z]} rotation={[0, yaw + (i % 2 ? -Math.PI / 2 : Math.PI / 2), 0]}>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 1.6, 5]} />
            <meshStandardMaterial color="#6b4a2a" />
          </mesh>
          <mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.7, 0.7, 0.25, 18]} />
            <meshStandardMaterial color="#c9a860" roughness={1} />
          </mesh>
          <mesh position={[0, 1.6, 0.13]}>
            <circleGeometry args={[0.24, 18]} />
            <meshStandardMaterial color="#b8322a" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </>
  );
}
const HERB_COL: Record<string, string> = { qiye: '#7ccf5a', jinxian: '#e8c24a', lingzhi: '#a0522d', longdan: '#7a6ad8' };
function Herbs({ sim, list, kind }: { sim: Sim; list: Spot[]; kind: 'herb' | 'nest' }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const glints = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ camera, clock }) => {
    const D = done(sim.progress), day = sim.clock.day + 1;
    list.forEach((h, i) => {
      const g = refs.current[i];
      if (!g) return;
      const taken = D[(kind === 'herb' ? 'lh:' : 'ln:') + h.id] === day;
      g.visible = !taken && near(camera.position, h.x, h.z, 120);
      const s = glints.current[i];
      if (s) {
        const t = clock.elapsedTime + i;
        s.scale.setScalar(0.4 + Math.max(0, Math.sin(t * 2)) * 0.5);
      }
    });
  });
  return (
    <>
      {list.map((h, i) => (
        <group key={h.id} ref={(g) => (refs.current[i] = g)} position={[h.x, groundHeight(h.x, h.z), h.z]}>
          {kind === 'herb' ? (
            <>
              {[0, 1, 2, 3, 4].map((k) => (
                <mesh key={k} position={[Math.cos(k * 1.26) * 0.12, 0.22, Math.sin(k * 1.26) * 0.12]} rotation={[0.5, k * 1.26, 0]}>
                  <boxGeometry args={[0.07, 0.4, 0.02]} />
                  <meshStandardMaterial color="#3f6b2c" roughness={0.9} />
                </mesh>
              ))}
              <mesh position={[0, 0.45, 0]}>
                <sphereGeometry args={[0.09, 8, 6]} />
                <meshStandardMaterial color={HERB_COL[h.kind]} emissive={HERB_COL[h.kind]} emissiveIntensity={0.35} />
              </mesh>
            </>
          ) : (
            <>
              <mesh position={[0, 0.15, 0]} scale={[1, 0.45, 1]}>
                <sphereGeometry args={[0.6, 10, 8]} />
                <meshStandardMaterial color="#4a3b2a" roughness={1} />
              </mesh>
              {[0, 1, 2].map((k) => (
                <mesh key={k} position={[Math.cos(k * 2.1) * 0.3, 0.42, Math.sin(k * 2.1) * 0.3]}>
                  <sphereGeometry args={[0.05, 6, 5]} />
                  <meshStandardMaterial color="#c8a03a" emissive="#c8a03a" emissiveIntensity={0.4} />
                </mesh>
              ))}
            </>
          )}
          <sprite ref={(s) => (glints.current[i] = s)} position={[0, 0.8, 0]} material={GLOW} />
        </group>
      ))}
    </>
  );
}
function Beds({ sim }: { sim: Sim }) {
  const { beds } = useMemo(() => lpPlaces(), []);
  const refs = useRef<(THREE.Group | null)[]>([]);
  const bubbles = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = beds.length * 24;
    const pos = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, [beds]);
  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime;
    const pos = bubbles.getAttribute('position') as THREE.BufferAttribute;
    beds.forEach((b, i) => {
      const g = refs.current[i];
      if (g) {
        g.visible = near(camera.position, b.x, b.z, 500);
        g.position.y = WATER_Y + 0.2 + Math.sin(t * 1.4 + i) * 0.12;
        g.rotation.z = Math.sin(t * 1.1 + i) * 0.12;
      }
      for (let k = 0; k < 24; k++) {
        const ph = (t * 0.6 + k * 0.137 + i * 0.31) % 1;
        const a = k * 2.4;
        pos.setXYZ(i * 24 + k, b.x + 3 + Math.cos(a) * (1 + (k % 5) * 0.5), WATER_Y - 2.5 + ph * 2.55, b.z + Math.sin(a) * (1 + (k % 5) * 0.5));
      }
    });
    pos.needsUpdate = true;
    void sim;
  });
  return (
    <>
      {beds.map((b, i) => (
        <group key={b.id} ref={(g) => (refs.current[i] = g)} position={[b.x, WATER_Y, b.z]}>
          <mesh position={[0, 0.25, 0]}>
            <cylinderGeometry args={[0.35, 0.45, 0.6, 10]} />
            <meshStandardMaterial color="#c8b48a" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 1.3, 5]} />
            <meshStandardMaterial color="#5b4a32" />
          </mesh>
          <mesh position={[0.22, 1.6, 0]}>
            <boxGeometry args={[0.45, 0.3, 0.02]} />
            <meshStandardMaterial color="#e9e4d4" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <points geometry={bubbles} frustumCulled={false}>
        <pointsMaterial color="#dff4ff" size={0.18} transparent opacity={0.7} depthWrite={false} />
      </points>
    </>
  );
}
/** the ways down into the three 副本: a stair cut under 流沙故城's stupa, a broken mast off the isle, a rock mouth by the 蛊母's lair */
function DungeonDoors() {
  return (
    <>
      {DUNGEONS.map((d) => {
        const [x, z] = d.door, y = d.id === 'wreck' ? WATER_Y : groundHeight(x, z);
        const back = d.doorYaw + Math.PI; // into the door
        return (
          <group key={d.id} position={[x - Math.sin(d.doorYaw) * 1.6, y, z - Math.cos(d.doorYaw) * 1.6]} rotation={[0, back, 0]}>
            {d.id === 'wreck' ? (
              <>
                <mesh position={[0, 2.4, 0]} rotation={[0.25, 0, 0.18]}>
                  <cylinderGeometry args={[0.16, 0.22, 6, 8]} />
                  <meshStandardMaterial color="#4a3a28" roughness={1} />
                </mesh>
                <mesh position={[0.9, 4.4, 0.6]} rotation={[0.25, 0, 0.18 + Math.PI / 2]}>
                  <cylinderGeometry args={[0.08, 0.08, 2.6, 6]} />
                  <meshStandardMaterial color="#4a3a28" roughness={1} />
                </mesh>
                <mesh position={[0.6, 3.6, 0.8]} rotation={[0.2, 0.4, 0.1]}>
                  <planeGeometry args={[1.6, 1.4]} />
                  <meshStandardMaterial color="#cfc3a0" side={THREE.DoubleSide} transparent opacity={0.8} />
                </mesh>
              </>
            ) : d.id === 'tomb' ? (
              <>
                {[0, 1, 2].map((k) => (
                  <mesh key={k} position={[0, 0.25 - k * 0.3, -k * 0.6]}>
                    <boxGeometry args={[2.6, 0.3, 0.6]} />
                    <meshStandardMaterial color="#b8a888" roughness={1} />
                  </mesh>
                ))}
                <mesh position={[0, 0.6, -1.9]}>
                  <boxGeometry args={[2.6, 2.4, 0.2]} />
                  <meshStandardMaterial color="#0c0a08" />
                </mesh>
                {[-1, 1].map((s) => (
                  <mesh key={s} position={[s * 1.6, 1.1, -1.4]}>
                    <boxGeometry args={[0.5, 2.6, 1.6]} />
                    <meshStandardMaterial color="#c2b08a" roughness={1} />
                  </mesh>
                ))}
                <mesh position={[0, 2.55, -1.4]}>
                  <boxGeometry args={[3.8, 0.4, 1.7]} />
                  <meshStandardMaterial color="#c2b08a" roughness={1} />
                </mesh>
              </>
            ) : (
              <>
                {[0, 1, 2, 3, 4, 5, 6].map((k) => {
                  const a = (k / 6) * Math.PI;
                  return (
                    <mesh key={k} position={[Math.cos(a) * 2.2, Math.sin(a) * 2.4 + 0.3, -0.6]} rotation={[k, k * 2, 0]}>
                      <dodecahedronGeometry args={[0.9, 0]} />
                      <meshStandardMaterial color="#4f4a3a" roughness={1} />
                    </mesh>
                  );
                })}
                <mesh position={[0, 1.2, -1.4]}>
                  <boxGeometry args={[3.2, 2.6, 0.3]} />
                  <meshStandardMaterial color="#0b0d08" />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </>
  );
}
export function LandPlayThings({ sim }: { sim: Sim }) {
  const P = useMemo(() => lpPlaces(), []);
  return (
    <>
      <Flags sim={sim} />
      <Targets sim={sim} />
      <Herbs sim={sim} list={P.herbs} kind="herb" />
      <Herbs sim={sim} list={P.nests} kind="nest" />
      <Beds sim={sim} />
      <DungeonDoors />
      <LairDoors />
      <TwinDoor sim={sim} />
    </>
  );
}
