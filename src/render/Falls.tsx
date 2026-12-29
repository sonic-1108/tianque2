import { useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Mesh } from 'three';
import { bellMask, CX, BRIDGE_Z } from '../game/falls';
import type { Sim } from '../game/sim';
import { valleyScene } from './fallsModel';

export function Falls({ sim }: { sim: Sim }) {
  const valley = useMemo(valleyScene, []);
  useFrame(() => {
    const [x, , z] = sim.player.pos;
    const d = Math.hypot(x - CX, z - BRIDGE_Z);
    valley.root.visible = sim.indoor < 0 && d < 510;
    if (valley.root.visible)
      valley.update(
        sim.time,
        bellMask(sim),
        d < 205,
        sim.lightRun?.next,
        sim.progress.done?.cloudDay === sim.clock.day,
        sim.kite,
        !!sim.progress.done?.kiteFlights,
      );
  });
  useEffect(
    () => () =>
      valley.root.traverse((o) => {
        if ('geometry' in o) {
          const mesh = o as Mesh;
          mesh.geometry.dispose();
          if (!Array.isArray(mesh.material)) mesh.material.dispose();
        }
      }),
    [valley],
  );
  return <primitive object={valley.root} />;
}
