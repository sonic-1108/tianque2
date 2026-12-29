import { Box3, Mesh } from 'three';
import { caveRoute, caveX } from '../../src/game/waterCave';
import { lakeRoute } from '../../src/game/craneLake';
import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { groundHeight } from '../../src/game/world';
import { eastScene } from '../../src/render/jiangnanModel';
const model = eastScene();
model.update(1, caveX, 156);
const king = model.root.getObjectByName('skytrail-monkey-king');
assert.ok(king instanceof Mesh);
assert.equal(king.visible, false, 'skip the detailed sculpture on the far causeway');
model.update(2, caveX, 256);
assert.equal(king.visible, true, 'the king must be visible through the rain court');
const bounds = new Box3().setFromObject(king);
assert.ok(bounds.min.y > 1 && bounds.max.y < 20, 'statue above the water and clear of the vault');
assert.ok(
  bounds.min.z > 270 && bounds.max.z < 290 && bounds.min.x > caveX - 11 && bounds.max.x < caveX + 11,
  'leave the circular route clear',
);
model.root.traverse((o) => {
  if ('geometry' in o)
    for (const a of Object.values((o as import('three').Mesh).geometry.attributes))
      assert.ok(a.array.every(Number.isFinite));
});
for (const route of [
  caveRoute,
  [...caveRoute].reverse(),
  lakeRoute,
  [...lakeRoute].reverse(),
  [
    [252, 82],
    [252, 175],
    [312, 175],
    [312, 137],
    [365, 137],
    [374, 156],
    [440, 156],
    [608, 156],
  ],
  [
    [608, 156],
    [374, 156],
    [365, 175],
    [252, 175],
    [252, 86],
  ],
]) {
  const s = new Sim({ ...fresh(), chosen: true }),
    p = s.player;
  p.pos = [route[0][0], groundHeight(...(route[0] as [number, number])), route[0][1]];
  p.grounded = true;
  for (const [x, z] of route.slice(1)) {
    for (let i = 0; i < 1200; i++) {
      const dx = x - p.pos[0],
        dz = z - p.pos[2],
        d = Math.hypot(dx, dz);
      if (d < 0.47) break;
      s.step(1 / 30, {
        move: [dx / d, -dz / d],
        camYaw: 0,
        interact: false,
        jump: false,
        dodge: false,
        skills: Array(11).fill(false),
        attack: false,
        ultHeld: false,
      });
      assert.ok(p.pos[1] > -1, 'sunken at ' + p.pos);
    }
    assert.ok(Math.hypot(x - p.pos[0], z - p.pos[2]) < 0.5, 'blocked ' + p.pos + ' to ' + [x, z]);
  }
  console.log('OK', route[0], route.at(-1));
}
