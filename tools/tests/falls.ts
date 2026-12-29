// node --import tsx tools/tests/falls.ts
import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { bellMask, bells, bridge, CX, BRIDGE_Z, east, trail, pulse } from '../../src/game/falls';
import { groundHeight, WATER_Y, pushOutOfBuildings, pushOutOfTrees, buildingFloor, MAX_SLOPE } from '../../src/game/world';
import { pushOutOfRocks } from '../../src/game/rocks';
import { waterAt } from '../../src/render/Water';
import { valleyScene } from '../../src/render/fallsModel';
import { doTouch, touchable } from '../../src/game/play';
import { DAY_S } from '../../src/game/clock';
import { guestStep } from '../../src/net/coop';
const input = (interact = false, dx = 0) => ({
  move: [dx, 0] as [number, number],
  camYaw: 0,
  attack: false,
  dodge: false,
  jump: false,
  interact,
  skills: Array(11).fill(false),
  ultHeld: false,
});
const s = new Sim({ ...fresh(), chosen: true });
const pos = (x: number, z: number): [number, number, number] => [x, groundHeight(x, z), z];
const place = (sim: Sim, x: number, z: number) => {
  sim.player.pos = pos(x, z);
  sim.player.vel = [0, 0, 0];
  sim.player.grounded = true;
  sim.step(1 / 60, input());
};
for (const line of [trail, east]) {
  for (let j = 1; j < line.length; j++) {
    const [x, z] = line[j - 1],
      [tx, tz] = line[j],
      d = Math.hypot(tx - x, tz - z),
      n = Math.ceil(d * 5);
    let y = groundHeight(x, z);
    for (let i = 1; i <= n; i++) {
      const q = pos(x + ((tx - x) * i) / n, z + ((tz - z) * i) / n);
      assert.ok(Math.abs(q[1] - y) <= (d / n) * MAX_SLOPE, 'trail too steep at ' + q);
      y = q[1];
      if (bells.some((b) => Math.hypot(b.x - q[0], b.z - q[2]) < 1.1)) continue;
      const old = [...q];
      pushOutOfBuildings(q);
      pushOutOfRocks(q);
      pushOutOfTrees(q);
      assert.deepEqual(q, old, 'blocked trail at ' + old);
    }
  }
}
assert.ok(waterAt(CX, 190).d > 2);
assert.ok(waterAt(CX, 144).d <= 0);
for (const { x, y, z } of bridge) assert.ok(Math.abs(buildingFloor(x, z, y) - y) < 0.001);
for (let z = 172; z <= 180; z += 0.25) {
  const q: [number, number, number] = [CX, WATER_Y - 1.1, z];
  pushOutOfBuildings(q);
  assert.deepEqual(q, [CX, WATER_Y - 1.1, z]);
}
for (const dir of [1, -1]) {
  place(s, CX - dir * 26, BRIDGE_Z);
  for (let i = 0; i < 560 && dir * (s.player.pos[0] - CX) < 25; i++) {
    s.step(1 / 60, input(false, dir));
    if (Math.abs(s.player.pos[0] - CX) < 4) assert.ok(Math.abs(s.player.vel[0]) > 6, 'bridge applied wading penalty');
    assert.ok(s.player.pos[1] > -0.2, 'fell off bridge ' + s.player.pos);
  }
  assert.ok(dir * (s.player.pos[0] - CX) > 24, 'blocked on bridge ' + s.player.pos);
}
console.log('ok: two approaches, water depth, underpass and two-way bridge crossing');
const coins = s.progress.coins ?? 0;
function ring(sim: Sim, i: number, hit = true) {
  const b = bells[i];
  place(sim, b.x, b.z - 2);
  assert.equal(sim.touch?.kind, 'falls');
  for (let n = 0; n < 240; n++) {
    if (hit ? Math.abs(pulse(sim, i) - 0.5) < 0.05 : Math.abs(pulse(sim, i) - 0.5) > 0.32) break;
    sim.step(1 / 60, input());
  }
  sim.step(1 / 60, input(true));
}
ring(s, 0, false);
assert.equal(bellMask(s), 0);
ring(s, 1);
assert.equal(bellMask(s), 2);
const p = new Sim(JSON.parse(JSON.stringify(s.progress)));
assert.equal(bellMask(p), 2);
ring(p, 2);
assert.equal(bellMask(p), 6);
ring(p, 0);
assert.equal(bellMask(p), 7);
assert.ok(p.progress.titles?.includes('听瀑客'));
const after = p.progress.coins!;
assert.ok(after > coins);
ring(p, 2);
assert.equal(p.progress.coins, after);
const t = touchable(p)!;
place(p, 0, 6);
p.worldT += DAY_S;
p.step(0.03, input());
assert.equal(bellMask(p), 0);
doTouch(p, t);
assert.equal(bellMask(p), 0);
for (const i of [2, 1, 0]) ring(p, i);
assert.equal(p.progress.done?.fallsCleared, 2);
assert.ok(p.progress.coins! > after && p.progress.coins! - after < after - coins);
console.log('ok: missed beat, F interaction, saved progress, reward once, next game day');
const guest = new Sim({ ...fresh(), chosen: true });
guest.netGuest = true;
guest.player.pos = pos(CX, 142);
guest.time = 0.88;
guestStep(guest, 1 / 60, input(true));
assert.equal(bellMask(guest), 1);
console.log('ok: co-op guest local bell');
const v = valleyScene();
for (const o of v.root.children) {
  if ('geometry' in o) {
    const geo = (o as import('three').Mesh).geometry;
    for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite));
    if (geo.index) assert.ok(geo.index.array.every((i) => i < geo.attributes.position.count));
  }
}
v.update(0.5, 7);
const lamps = v.root.children.find((o) => 'isInstancedMesh' in o) as import('three').InstancedMesh;
assert.equal(lamps.count, 27);
v.update(1, 0);
assert.equal(lamps.count, 0);
console.log('ok: finite vertices, indices and floating lights');
