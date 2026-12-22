// 副本 drawn (game/dungeonLayout.ts, game/dungeon.ts): the room you're in, built in its own stuff (the tomb in cut
// stone and sand, the wreck in tilted planks and ribs, the gu cave in rock with roots), the cross walls and their gates
// (stone slabs or a hatch that rise when the chamber's done), and the traps as they run: spike rows, darts, the
// mural plates, quicksand, levers, the rising sea and the crank, crates coming down, poison mist, gu eggs and swarms,
// braziers, the pool, the chest and the rope out. Torches light it; nothing outside is drawn while you're in here.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { lumpGeo } from './rockShape';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import type { Room } from '../game/interiors';
import { dgById, gateZ, type DgSpec } from '../game/dungeonLayout';
import { dartX, dgRun, spikeUp } from '../game/dungeon';
import { Builder, Built } from './build';

const hash = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function rock(b: Builder, x: number, y: number, z: number, s: number, seed: number) {
  const g = lumpGeo(seed % 17, 2);
  g.scale(s * (0.8 + hash(seed) * 0.5), s * (0.7 + hash(seed, 1) * 0.5), s * (0.8 + hash(seed, 2) * 0.5));
  b.add('rock', g, x, y, z, hash(seed, 3) * 6.28);
}
function buildDungeon(D: DgSpec, r: Room) {
  const b = new Builder();
  const { w, d, h } = r;
  const wreck = D.id === 'wreck', cave = D.id === 'gucave';
  b.box(wreck ? 'plank' : cave ? 'soil' : 'pave2', 0, -0.2, 0, w, 0.2, d);
  // the walls, the end walls, a dark vault
  const wm = wreck ? 'plank' : cave ? 'rock' : 'stone';
  for (const sx of [-1, 1]) b.box(wm, sx * (w / 2 + 0.3), 0, 0, 0.6, h, d + 1.2);
  for (const sz of [-1, 1]) b.box(wm, 0, 0, sz * (d / 2 + 0.3), w + 1.2, h, 0.6);
  b.box('dark', 0, h, 0, w + 1.2, 0.3, d + 1.2);
  // the cross walls (the gate gap between them)
  for (const ww of r.walls ?? []) b.box(wm, ww.x, 0, ww.z, ww.hx * 2, ww.h, ww.hz * 2);
  for (let k = 0; k < 3; k++) b.box(wreck ? 'wood' : 'stone', 0, h - 1.4, gateZ(k), 4.8, 1.4, 1.1); // the lintel over each gate
  if (wreck) {
    // ribs of the hull and the deck beams overhead; barrels, a cannon in the gun deck, cargo in the hold
    for (let z = -d / 2 + 2; z < d / 2; z += 3) {
      for (const sx of [-1, 1]) b.box('wood', sx * (w / 2 - 0.2), 0, z, 0.4, h, 0.35);
      b.box('wood', 0, h - 0.35, z, w, 0.35, 0.3);
    }
    for (let k = 0; k < 10; k++) b.col('wood', -8 + hash(k) * 16, 0, 40 - hash(k, 1) * 14, 0.42, 1.0, 10);
    for (const z of [18, 14, 8, 4]) for (const sx of [-1, 1]) {
      b.col('dark', sx * 9.4, 0.5, z, 0.32, 0.5, 10);
      b.box('dark', sx * 8.6, 0.6, z, 1.8, 0.35, 0.35);
    }
    for (let k = 0; k < 14; k++) b.box('wood', -9 + hash(k, 5) * 18, 0, -3 - hash(k, 6) * 19, 1.1, 0.9 + hash(k, 7) * 0.6, 1.1, hash(k, 8));
    b.box('canvas', 0, 0, -44, 6, 0.8, 2.4); // the captain's bunk
    b.box('wood', -6, 0, -40, 2.4, 0.85, 1.2); // his table
  } else if (cave) {
    // rock heaped along the walls, roots hanging, green-lit pools of muck
    for (let k = 0; k < 60; k++) {
      const z = -d / 2 + hash(k, 1) * d, sx = k % 2 ? 1 : -1;
      if (Math.abs(z - gateZ(0)) < 1.5 || Math.abs(z - gateZ(1)) < 1.5 || Math.abs(z - gateZ(2)) < 1.5) continue;
      rock(b, sx * (w / 2 - 0.6 - hash(k, 2) * 1.4), hash(k, 3) * 2.5, z, 0.9 + hash(k, 4) * 1.2, k);
    }
    for (let k = 0; k < 40; k++) b.box('log', -10 + hash(k, 9) * 20, h - 2.4 - hash(k, 10) * 1.6, -46 + hash(k, 11) * 92, 0.06, 2.4 + hash(k, 12) * 1.5, 0.06);
  } else {
    // the tomb: pillars down both sides, painted walls, broken jars, the sarcophagus in the last room
    for (let z = -d / 2 + 4; z < d / 2; z += 6) for (const sx of [-1, 1]) {
      b.box('stone', sx * (w / 2 - 0.9), 0, z, 1.2, h, 1.2);
      b.box('gold', sx * (w / 2 - 0.9), h - 0.9, z, 1.35, 0.25, 1.35);
    }
    for (let z = -d / 2 + 7; z < d / 2; z += 6) for (const sx of [-1, 1]) b.box(sx > 0 ? 'silk' : 'silk2', sx * (w / 2 - 0.02), 1.2, z, 0.04, 3, 3.6);
    for (let k = 0; k < 12; k++) b.col('soil', -8 + hash(k, 3) * 16, 0, 42 - hash(k, 4) * 14, 0.35, 0.7, 8);
    b.box('stone', 0, 0, -44, 3.2, 1.4, 1.6);
    b.box('gold', 0, 1.4, -44, 3.3, 0.12, 1.7);
  }
  // the chest at the end, the rope out
  b.box('wood', D.chest[0], 0, D.chest[1], 1.3, 0.7, 0.8);
  b.box('gold', D.chest[0], 0.69, D.chest[1], 1.35, 0.08, 0.85);
  b.box('log', D.exit[0], 0, D.exit[1], 0.08, h, 0.08);
  for (let k = 0; k < 6; k++) b.box('cloth', D.exit[0], 0.6 + k * 1, D.exit[1], 0.3, 0.06, 0.06);
  // torches along the walls
  for (let z = -d / 2 + 6; z < d / 2; z += 12) for (const sx of [-1, 1]) {
    b.box('wood', sx * (w / 2 - 0.25), 2.2, z, 0.12, 0.6, 0.12);
    b.add('flame', new THREE.SphereGeometry(0.16, 8, 6), sx * (w / 2 - 0.25), 3.0, z);
  }
  return b.build();
}

function Gates({ D, r, sim }: { D: DgSpec; r: Room; sim: Sim }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(() => {
    const run = dgRun(sim);
    for (let k = 0; k < 3; k++) {
      const m = refs.current[k];
      if (!m) continue;
      const open = !!run?.cleared[k];
      m.position.y += ((open ? r.h - 1.2 : (r.h - 1.4) / 2) - m.position.y) * 0.06;
    }
  });
  return (
    <>
      {[0, 1, 2].map((k) => (
        <mesh key={k} ref={(m) => (refs.current[k] = m)} position={[0, (r.h - 1.4) / 2, gateZ(k)]}>
          <boxGeometry args={[4.6, r.h - 1.4, 0.5]} />
          <meshStandardMaterial color={D.id === 'wreck' ? '#5a4128' : D.id === 'gucave' ? '#4a4a3a' : '#a89a7c'} roughness={0.95} />
        </mesh>
      ))}
    </>
  );
}
/** spikes, darts, plates, pits, levers (the tomb) */
function TombTraps({ D, sim }: { D: DgSpec; sim: Sim }) {
  const spikes = useRef<THREE.InstancedMesh>(null);
  const darts = useRef<(THREE.Mesh | null)[]>([]);
  const plates = useRef<(THREE.Mesh | null)[]>([]);
  const levers = useRef<(THREE.Group | null)[]>([]);
  const cells = useMemo(() => {
    const out: [number, number, number][] = [];
    for (const [z0, z1] of D.spikes ?? []) for (let x = -10.5; x <= 10.5; x += 0.75) for (let z = z0 + 0.3; z < z1; z += 0.75) out.push([x, z, z0]);
    return out;
  }, [D]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  useFrame(() => {
    const run = dgRun(sim);
    const t = run?.t ?? 0;
    const S = spikes.current;
    if (S) {
      cells.forEach(([x, z, row], i) => {
        const up = spikeUp(t, x, row);
        m4.makeTranslation(x, up ? 0.35 : -0.3, z);
        S.setMatrixAt(i, m4);
      });
      S.instanceMatrix.needsUpdate = true;
    }
    (D.darts ?? []).forEach((z, i) => {
      const m = darts.current[i];
      if (!m) return;
      const x = dartX(t, i);
      m.visible = x !== null;
      if (x !== null) m.position.set(x, 1.1, z);
    });
    (D.plates ?? []).forEach((_, i) => {
      const m = plates.current[i];
      if (!m || !run) return;
      const lit = run.order.indexOf(i) < run.step;
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity = lit ? 0.8 : 0.05;
      m.position.y = lit ? 0.02 : 0.08;
    });
    (D.levers ?? []).forEach((_, i) => {
      const g = levers.current[i];
      if (g) g.rotation.z += ((run?.levers[i] ? 0.9 : -0.9) - g.rotation.z) * 0.12;
    });
  });
  return (
    <>
      <instancedMesh ref={spikes} args={[undefined, undefined, cells.length]}>
        <coneGeometry args={[0.13, 0.75, 5]} />
        <meshStandardMaterial color="#8c8a84" metalness={0.6} roughness={0.4} />
      </instancedMesh>
      {(D.darts ?? []).map((z, i) => (
        <mesh key={i} ref={(m) => (darts.current[i] = m)} rotation={[0, 0, Math.PI / 2]} position={[0, 1.1, z]}>
          <cylinderGeometry args={[0.025, 0.025, 0.9, 4]} />
          <meshStandardMaterial color="#3a2a18" />
        </mesh>
      ))}
      {(D.plates ?? []).map(([x, z], i) => (
        <mesh key={i} ref={(m) => (plates.current[i] = m)} position={[x, 0.08, z]}>
          <boxGeometry args={[1.6, 0.12, 1.6]} />
          <meshStandardMaterial color="#b8a77e" emissive="#ffcf6a" emissiveIntensity={0.05} />
        </mesh>
      ))}
      {(D.pits ?? []).map(([x, z, r], i) => (
        <mesh key={i} position={[x, 0.015, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r, 28]} />
          <meshStandardMaterial color="#c9a56b" roughness={1} />
        </mesh>
      ))}
      {(D.levers ?? []).map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[0.6, 1, 0.6]} />
            <meshStandardMaterial color="#8f8572" />
          </mesh>
          <group ref={(g) => (levers.current[i] = g)} position={[0, 1, 0]}>
            <mesh position={[0, 0.5, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 1, 6]} />
              <meshStandardMaterial color="#5a4630" />
            </mesh>
          </group>
        </group>
      ))}
      {/* the mural over the plates' gate: the order (dungeon.ts plateGlyph), as glowing marks on the wall */}
      <MuralGlyphs D={D} sim={sim} />
    </>
  );
}
function MuralGlyphs({ D, sim }: { D: DgSpec; sim: Sim }) {
  const tex = useMemo(() => {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 128;
    return { cv, t: new THREE.CanvasTexture(cv), key: '' };
  }, []);
  useFrame(() => {
    const run = dgRun(sim);
    const key = run ? run.order.join('') + run.step : '';
    if (key === tex.key) return;
    tex.key = key;
    const g = tex.cv.getContext('2d')!;
    g.fillStyle = '#3a2f22';
    g.fillRect(0, 0, 512, 128);
    if (run)
      run.order.forEach((i, k) => {
        g.fillStyle = k < run.step ? '#ffd36a' : '#d9c7a0';
        g.font = 'bold 84px serif';
        g.textAlign = 'center';
        g.fillText(['日', '月', '星', '辰'][i], 64 + k * 128, 98);
      });
    tex.t.needsUpdate = true;
  });
  void D;
  return (
    <mesh position={[0, 4.6, gateZ(1) + 0.56]}>
      <planeGeometry args={[6, 1.5]} />
      <meshBasicMaterial map={tex.t} />
    </mesh>
  );
}
/** the sea coming in, the crank, crates coming down (the wreck) */
function WreckTraps({ D, sim }: { D: DgSpec; sim: Sim }) {
  const water = useRef<THREE.Mesh>(null);
  const crank = useRef<THREE.Group>(null);
  const crates = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    const run = dgRun(sim);
    if (water.current) {
      water.current.position.y = Math.max(0.02, run?.water ?? 0) + Math.sin(clock.elapsedTime * 1.4) * 0.03;
      water.current.visible = (run?.water ?? 0) > 0.03;
    }
    if (crank.current) crank.current.rotation.z += (((run?.crank ?? 0) * Math.PI * 2) / 3 - crank.current.rotation.z) * 0.08;
    for (let i = 0; i < 6; i++) {
      const g = crates.current[i], c = run?.crates[i];
      if (!g) continue;
      g.visible = !!c;
      if (!c) continue;
      g.position.set(c.x, 0, c.z);
      const box = g.children[1];
      box.position.y = c.t > 0 ? 0.55 + Math.max(0, c.t) * 7 : 0.55;
      const mark = g.children[0] as THREE.Mesh;
      (mark.material as THREE.MeshBasicMaterial).opacity = c.t > 0 ? 0.65 : 0;
    }
  });
  return (
    <>
      <mesh ref={water} position={[0, 0.02, 12]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[21.6, 23.4]} />
        <meshStandardMaterial color="#1f4a5a" transparent opacity={0.78} roughness={0.15} metalness={0.3} />
      </mesh>
      {D.crank && (
        <group position={[D.crank[0], 1.1, D.crank[1]]}>
          <group ref={crank} rotation={[0, Math.PI / 2, 0]}>
            <mesh>
              <torusGeometry args={[0.7, 0.07, 6, 18]} />
              <meshStandardMaterial color="#6b4a2a" />
            </mesh>
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k} rotation={[0, 0, (k * Math.PI) / 4]}>
                <boxGeometry args={[1.4, 0.07, 0.07]} />
                <meshStandardMaterial color="#6b4a2a" />
              </mesh>
            ))}
          </group>
        </group>
      )}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <group key={i} ref={(g) => (crates.current[i] = g)} visible={false}>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.0, 1.35, 24]} />
            <meshBasicMaterial color="#ff7a4a" transparent opacity={0.6} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.55, 0]}>
            <boxGeometry args={[1.1, 1.1, 1.1]} />
            <meshStandardMaterial color="#7a5a34" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </>
  );
}
/** mist, eggs and their swarms, braziers, the pool (the gu cave) */
function CaveTraps({ D, sim }: { D: DgSpec; sim: Sim }) {
  const eggs = useRef<(THREE.Group | null)[]>([]);
  const fires = useRef<(THREE.Group | null)[]>([]);
  const mist = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = 500, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) pos.set([-10 + hash(k, 1) * 20, 0.2 + hash(k, 2) * 2.4, 24 + hash(k, 3) * 24], k * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  const swarm = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 60 * 3), 3));
    return g;
  }, []);
  const mistRef = useRef<THREE.Points>(null);
  useFrame(({ clock }) => {
    const run = dgRun(sim), t = clock.elapsedTime;
    (D.eggs ?? []).forEach((_, i) => {
      const g = eggs.current[i];
      if (!g) return;
      const hp = run?.eggs[i] ?? 3;
      g.visible = hp > 0;
      g.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.04 + (3 - hp) * 0.06);
    });
    (D.braziers ?? []).forEach((_, i) => {
      const g = fires.current[i];
      if (g) g.children[1].visible = !!run?.braziers[i];
    });
    if (mistRef.current) (mistRef.current.material as THREE.PointsMaterial).opacity = run?.cleared[0] ? 0.12 : 0.32;
    const pos = swarm.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < 5; i++) {
      const w = run?.swarms[i];
      for (let k = 0; k < 60; k++) {
        if (!w) {
          pos.setXYZ(i * 60 + k, 0, -999, 0);
          continue;
        }
        const a = t * (2 + (k % 7) * 0.4) + k, r = 0.6 + (k % 9) * 0.25;
        pos.setXYZ(i * 60 + k, w.x + Math.cos(a) * r, 0.6 + ((k * 0.37 + t * 0.8) % 1) * 2, w.z + Math.sin(a * 1.3) * r);
      }
    }
    pos.needsUpdate = true;
  });
  return (
    <>
      <points ref={mistRef} geometry={mist}>
        <pointsMaterial color="#9fbf6a" size={1.6} transparent opacity={0.3} depthWrite={false} sizeAttenuation />
      </points>
      <points geometry={swarm} frustumCulled={false}>
        <pointsMaterial color="#2a2a18" size={0.09} />
      </points>
      {(D.eggs ?? []).map(([x, z], i) => (
        <group key={i} ref={(g) => (eggs.current[i] = g)} position={[x, 0, z]}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.6) * 0.35, 0.45 + (k % 2) * 0.35, Math.sin(k * 1.6) * 0.35]}>
              <sphereGeometry args={[0.42, 12, 10]} />
              <meshStandardMaterial color="#c9c08a" emissive="#6f7a2a" emissiveIntensity={0.3} roughness={0.5} transparent opacity={0.9} />
            </mesh>
          ))}
        </group>
      ))}
      {(D.braziers ?? []).map(([x, z], i) => (
        <group key={i} ref={(g) => (fires.current[i] = g)} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.6, 0.35, 1, 10]} />
            <meshStandardMaterial color="#6a5a3a" metalness={0.5} />
          </mesh>
          <group visible={false}>
            <mesh position={[0, 1.25, 0]}>
              <coneGeometry args={[0.45, 1.1, 10]} />
              <meshBasicMaterial color="#ffb24a" />
            </mesh>
            <pointLight position={[0, 1.8, 0]} color="#ffa94a" intensity={14} distance={12} decay={1.5} />
          </group>
        </group>
      ))}
      {D.pool && (
        <mesh position={[D.pool[0], 0.02, D.pool[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[D.pool[2], 32]} />
          <meshStandardMaterial color="#4f6a1c" emissive="#3a5a10" emissiveIntensity={0.5} roughness={0.2} />
        </mesh>
      )}
    </>
  );
}

export function DungeonScene({ room, sim }: { room: Room; sim: Sim }) {
  const D = dgById(room.theme)!;
  const parts = useMemo(() => buildDungeon(D, room), [D, room]);
  const lights = useMemo(() => [36, 12, -12, -36].map((z) => [0, room.h - 1.4, z] as [number, number, number]), [room]);
  return (
    <group position={[room.ox, 0, room.oz]}>
      <Built parts={parts} />
      <Gates D={D} r={room} sim={sim} />
      {D.id === 'tomb' && <TombTraps D={D} sim={sim} />}
      {D.id === 'wreck' && <WreckTraps D={D} sim={sim} />}
      {D.id === 'gucave' && <CaveTraps D={D} sim={sim} />}
      {lights.map((p, i) => (
        <pointLight key={i} position={p} color={D.id === 'gucave' ? '#c8e08a' : D.id === 'wreck' ? '#a8d0e0' : '#ffc27a'} intensity={22} distance={26} decay={1.4} />
      ))}
      <hemisphereLight args={[D.id === 'wreck' ? '#6a8a9a' : '#8a7a60', '#1a1610', 0.35]} />
    </group>
  );
}
