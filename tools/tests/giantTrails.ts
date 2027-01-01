import assert from 'node:assert/strict';
import { giantTrails } from '../../src/render/vfx/GiantTrails';
import { giantPose } from '../../src/render/giantMotion';
import type { Sim } from '../../src/game/sim';
import { giantCast, type Tele } from '../../src/game/giants';
const fx = giantTrails();
const m = { id: 'slam', wind: 1.5, fx: 'water', at: 'self' };
const move = { t: 0, m };
const mob = { hp: 100, giant: { move, key: 'boneCourt', phase: 2 } };
const s = { player: { pos: [0, 0, 0] }, fighters: [mob], floorAt: () => 0, teles: [] } as unknown as Sim;
const geo = fx.mesh.geometry;
assert.equal(giantCast(s.fighters[0]), move);
for (const shape of ['circle', 'ring', 'cone', 'line'] as const) {
  const mark: Tele = {
    x: 1,
    z: 2,
    yaw: 0.4,
    r: 9,
    r2: shape === 'cone' ? 0.93 : 3,
    wind: m.wind,
    t: 0,
    owner: 0,
    shape,
    color: '#ff4433',
  };
  s.teles = Array(24).fill(mark);
  for (const dt of [-1.2, -0.15, 0, 0.12, 0.42, 0.5]) {
    m.fx = dt < 0 ? 'water' : 'ice';
    move.t = mark.t = m.wind + dt;
    fx.update(s);
    assert.equal(fx.mesh.visible, dt < 0.45);
    assert.equal(geo.drawRange.count > 0, fx.mesh.visible);
    assert(geo.drawRange.count <= geo.index!.count);
    const pose = giantPose(s.fighters[0], 0)!;
    assert(pose && pose.u >= 0 && pose.u <= 1 && Number.isFinite(pose.lean));
    for (const attr of Object.values(geo.attributes)) assert(attr.array.every(Number.isFinite));
  }
}
s.teles[0].t = 1.5;
mob.hp = 0;
fx.update(s);
assert(!fx.mesh.visible);
fx.dispose();
console.log('巨灵四种预警、命中、收招、24 重叠与死亡清场通过');
