import { wolfCrest } from './bossRegalia';
// The giants that are beasts (giants.ts look 'beast': 啸月天狼): the Tripo animal's body, many times its size, its walk
// played fast as it lopes and faster still as it springs, its fur lit from inside with the giant's colour (and gold
// while it stands open). Drawn here, not by Rig, which knows only bodies on two legs.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { SkeletonUtils } from 'three-stdlib';
import type { Sim } from '../game/sim';
import type { Fighter } from '../game/types';
import { ANIMALS } from '../game/animals';
import { giantOf, giantOpen, giantPhase } from '../game/giants';
import { kitOf } from './Animals';
import { makeGait, walkByHand, type Gait } from './beastGait';

function Beast({ sim, f }: { sim: Sim; f: Fighter }) {
  const def = giantOf(f)!;
  const spec = useMemo(() => (def.model && def.model !== ANIMALS.wolf.file ? { ...ANIMALS.wolf, file: def.model } : ANIMALS.wolf), [def]);
  const group = useRef<THREE.Group>(null);
  const [body, setBody] = useState<{ obj: THREE.Object3D; mixer: THREE.AnimationMixer; walk: THREE.AnimationAction | null; gait: Gait | null; scale: number; floor: number; turn: number; mats: THREE.MeshStandardMaterial[] } | null>(null);
  useEffect(() => {
    let alive = true;
    kitOf(spec).then((kit) => {
      if (!alive) return;
      const obj = SkeletonUtils.clone(kit.scene);
      const mats: THREE.MeshStandardMaterial[] = [];
      obj.traverse((o: any) => {
        if (!o.isMesh) return;
        o.material = (o.material as THREE.MeshStandardMaterial).clone();
        const mm = o.material as THREE.MeshStandardMaterial;
        if (def.tint) mm.color.multiply(new THREE.Color(def.tint));
        // ice (天狼): bright white-blue, lit from inside by its own pattern, a little gloss on the frost
        if (def.icy) {
          mm.color.multiplyScalar(1.55);
          mm.emissiveMap = mm.map;
          mm.roughness = 0.38;
          mm.metalness = 0.08;
          mm.needsUpdate = true;
        }
        mats.push(o.material);
      });
      const mixer = new THREE.AnimationMixer(obj);
      const walk = kit.clip ? mixer.clipAction(kit.clip) : null;
      walk?.play();
      const gait = walk ? null : makeGait(obj, kit.turn);
      const k = def.bodyH / spec.h;
      wolfCrest(obj,kit.scale,kit.turn);
      setBody({ obj, mixer, walk, gait, scale: kit.scale * k, floor: kit.floor * k, turn: kit.turn, mats });
    });
    return () => {
      alive = false;
    };
  }, [spec, def]);
  const live = useMemo(() => ({ last: [0, 0] as [number, number], speed: 0 }), []);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const p = sim.player.pos;
    g.visible = f.hp > 0 && !(f as any).benched && sim.indoor === ((f as any).room ?? -1) && Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]) < 140;
    if (!g.visible || !body) return;
    g.position.set(f.pos[0], f.pos[1], f.pos[2]);
    g.rotation.y = f.yaw + Math.PI;
    const sp = Math.hypot(f.pos[0] - live.last[0], f.pos[2] - live.last[1]) / Math.max(dt, 1e-3);
    live.last = [f.pos[0], f.pos[2]];
    live.speed += (Math.min(sp, 30) - live.speed) * Math.min(1, dt * 6);
    if (body.walk) body.walk.setEffectiveTimeScale(f.act === 'cast' ? 2.6 : Math.max(0.35, live.speed / 4));
    body.mixer.update(dt);
    if (body.gait) {
      // it watches you: the head turns your way (positive is the beast's left)
      const P = sim.player.pos, dx = P[0] - f.pos[0], dz = P[2] - f.pos[2], dl = Math.hypot(dx, dz) || 1;
      const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw), lx = -Math.cos(f.yaw), lz = Math.sin(f.yaw);
      const look = Math.max(-0.8, Math.min(0.8, Math.atan2((dx * lx + dz * lz) / dl, (dx * fx + dz * fz) / dl)));
      walkByHand(body.gait, f, live.speed, dt, body.obj, body.floor, def.bodyH, look);
    }
    const t = performance.now() / 1000, ph = giantPhase(f);
    // a body painted with its own colours (giant-*.glb) only glows faintly, so its fur still reads white
    const c = def.icy
      ? new THREE.Color('#bfe9ff').multiplyScalar(0.42 + ph * 0.04 + Math.sin(t * (ph * 1.5 + 1.5)) * 0.06) // frost glowing from inside
      : new THREE.Color(def.color).multiplyScalar((0.06 + ph * 0.025 + Math.sin(t * (ph * 2 + 2)) * 0.04) * (body.gait ? 0.35 : 1));
    if (giantOpen(f) > 0) c.lerp(new THREE.Color('#ffd84a'), 0.35 + Math.sin(t * 12) * 0.12);
    for (const m of body.mats) m.emissive?.copy(c);
  });
  return (
    <group ref={group}>
      {body && (
        <group rotation={[0, body.turn, 0]}>
          <primitive object={body.obj} scale={body.scale} position={[0, body.floor, 0]} />
        </group>
      )}
    </group>
  );
}

export function GiantBeasts({ sim }: { sim: Sim }) {
  const list = useMemo(() => sim.fighters.filter((f) => giantOf(f)?.look === 'beast'), [sim]);
  return (
    <>
      {list.map((f) => (
        <Beast key={f.id} sim={sim} f={f} />
      ))}
    </>
  );
}
