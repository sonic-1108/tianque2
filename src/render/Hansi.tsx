// 寒寺's things (game/hansi.ts) laid into the splat hall: five stone lotus lamps (lit ones burn), the fire in the bronze
// ding, and the flame you carry before you with its light.
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DING, HS, LAMPS } from '../game/hansi';
import type { Sim } from '../game/sim';
import { ROOMS } from '../game/interiors';
import { Fires } from './Fire';

function lampGeo() {
  // a worn stone foot, a waisted stem, a lotus of two rows of petals, a bowl
  const pts = [[0, 0], [0.34, 0], [0.36, 0.08], [0.27, 0.14], [0.2, 0.2], [0.11, 0.34], [0.1, 0.62], [0.15, 0.72], [0.26, 0.8], [0.3, 0.88], [0.24, 0.9], [0, 0.86]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 20);
}
function petalGeo() {
  const g = new THREE.SphereGeometry(0.14, 8, 6).scale(0.62, 1.15, 0.24);
  return g.translate(0, 0.12, 0);
}
export function Hansi({ sim }: { sim: Sim }) {
  const [on, setOn] = useState(false);
  useFrame(() => {
    const now = sim.indoor >= 0 && ROOMS[sim.indoor]?.realm === 'icecave';
    if (now !== on) setOn(now);
  });
  return on ? <Things sim={sim} /> : null;
}
function Things({ sim }: { sim: Sim }) {
  const flames = useRef<(THREE.Group | null)[]>([]);
  const hand = useRef<THREE.Group>(null), ding = useRef<THREE.Group>(null);
  const { stem, petal, stone, spots } = useMemo(
    () => ({
      stem: lampGeo(),
      petal: petalGeo(),
      stone: new THREE.MeshStandardMaterial({ color: '#9fb0ba', roughness: 0.85, emissive: '#24323c', emissiveIntensity: 0.5 }),
      spots: LAMPS.map(([x, z]) => [x, sim.floorAt(x, z), z] as const),
    }),
    [sim],
  );
  const unit = useMemo(() => [{ x: 0, y: 0, z: 0, s: 0.42 }], []);
  useFrame(() => {
    const st = HS(sim);
    if (!st) return;
    flames.current.forEach((g, k) => g && (g.visible = !!(st.lit & (1 << k))));
    if (ding.current) ding.current.visible = ((sim.progress.done as any)?.hs ?? 0) > 0;
    const h = hand.current, p = sim.player;
    if (h) {
      h.visible = st.fire > 0;
      const low = st.wind > 0 && st.wind <= 1 ? 0.45 : 1; // it cowers in the wind
      h.position.set(p.pos[0] - Math.sin(p.yaw) * 0.42, p.pos[1] + 1.12, p.pos[2] - Math.cos(p.yaw) * 0.42);
      h.scale.setScalar((0.5 + 0.35 * Math.min(1, st.fire / 10)) * low);
    }
  });
  return (
    <group>
      {spots.map(([x, y, z], k) => (
        <group key={k} position={[x, y, z]}>
          <mesh geometry={stem} material={stone} castShadow receiveShadow />
          {Array.from({ length: 14 }, (_, i) => {
            const row = i < 8 ? 0 : 1, a = row ? ((i - 8) / 6) * Math.PI * 2 + 0.3 : (i / 8) * Math.PI * 2;
            const r = row ? 0.17 : 0.25;
            return <mesh key={i} geometry={petal} material={stone} position={[Math.sin(a) * r, row ? 0.84 : 0.76, Math.cos(a) * r]} rotation={[row ? 0.25 : 0.6, a, 0, 'YXZ']} castShadow />;
          })}
          <group ref={(g) => void (flames.current[k] = g)} position={[0, 0.88, 0]} visible={false}>
            <Fires spots={unit} />
            <pointLight color="#ffb066" intensity={9} distance={9} decay={1.6} position={[0, 0.5, 0]} />
          </group>
        </group>
      ))}
      <group ref={ding} position={[DING[0], sim.floorAt(DING[0], DING[1]) + 1.25, DING[1]]} visible={false} scale={1.7}>
        <Fires spots={unit} />
        <pointLight color="#ff9a4a" intensity={12} distance={10} decay={1.6} position={[0, 0.4, 0]} />
      </group>
      <group ref={hand} visible={false}>
        <Fires spots={unit} />
        <pointLight color="#ffb066" intensity={7} distance={8} decay={1.6} position={[0, 0.3, 0]} />
      </group>
    </group>
  );
}
