import { tideCoast } from './tideCoast';
import { tideStage,tideMask } from '../game/tideStory';
import { celestialScene } from './celestialScene';
import { scenicStalls } from './scenicStalls';
import { eastScene } from './jiangnanModel';
import { useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Mesh, Group } from 'three';
import { bellMask, CX, BRIDGE_Z } from '../game/falls';
import type { Sim } from '../game/sim';
import { valleyScene } from './fallsModel';

export function Falls({ sim }: { sim: Sim }) {
  const valley = useMemo(() => {
    const v = valleyScene(),
      east = eastScene();
    const group = new Group();
    const stalls = scenicStalls();
    const divine = celestialScene();
    const tide=tideCoast();
    group.add(tide.root,divine.root, v.root, east.root, stalls.root);
    return { ...v, east, stalls, divine, tide, group };
  }, []);
  useFrame(({ camera }) => {
    const [x, , z] = sim.player.pos;
    valley.tide.root.visible = sim.indoor < 0;
    if (valley.tide.root.visible) {
      const lights = sim.netGuest ? sim.tide.guestLights : undefined;
      valley.tide.sites.forEach((site, i) =>
        site.update(sim.time, x, z, lights?.[0] ?? tideStage(sim), lights?.[i+1] ?? tideMask(sim, i)),
      );
    }
    valley.divine.root.visible = sim.indoor < 0;
    if (valley.divine.root.visible) valley.divine.update(sim.time, x, z, Date.now(), sim.dialog === sim.kingIds[1] ? sim.bullLineAt : 0);
    valley.stalls.root.visible = sim.indoor < 0;
    if (valley.stalls.root.visible) valley.stalls.update(sim.time, x, z);
    valley.east.root.visible = sim.indoor < 0;
    if (valley.east.root.visible) valley.east.update(sim.time, x, z, camera);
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
        sim.riteTrial,
        sim.progress.done?.courtSeals ?? 0,
        sim.time - sim.finaleAt,
        Math.hypot(x + 176, z - 335),
      );
  });
  useEffect(() => {
    valley.divine.visitor.activate();
    valley.divine.actors.forEach((a) => {
      if ('activate' in a) a.activate();
    });
    return () => {
      valley.tide.sites.forEach(site => site.dispose());
      valley.divine.visitor.dispose();
      valley.divine.actors.forEach((a) => {
        if ('dispose' in a) a.dispose();
      });
      valley.group.traverse((o) => {
        if ('geometry' in o) {
          const mesh = o as Mesh;
          mesh.geometry.dispose();
          if (!Array.isArray(mesh.material)) mesh.material.dispose();
        }
      });
    };
  }, [valley]);
  return <primitive object={valley.group} />;
}
