import assert from 'node:assert/strict';
import { fresh } from '../../src/game/progress';
import { Sim } from '../../src/game/sim';
import { GATES, gateAt, lit, travel } from '../../src/game/gates';
import { ROOMS, roomExit } from '../../src/game/interiors';
import { audience, kings, scenicGates, arena, voidDoor } from '../../src/game/celestials';
import { answer, riddle } from '../../src/game/royalVisit';
import { groundHeight } from '../../src/game/world';
import { celestialScene } from '../../src/render/celestialScene';
import { voidTemple } from '../../src/render/voidTemple';
import { choreography } from '../../src/render/duel';
import { Mesh } from 'three';
const midnight = Date.UTC(2026, 11, 29, 16);
const at = (hour: number, min = 0) => midnight + 3600000 * hour + 60000 * min;
const start = at(20, 30);
for (const key of ['awake', 'bull', 'fighting'] as const) {
  const windows =
    key === 'awake'
      ? [[at(20), at(21)]]
      : key === 'bull'
        ? [
            [at(12), at(13)],
            [at(21), at(22)],
          ]
        : [[start, at(20, 45)]];
  for (const [a, b] of windows) {
    assert.equal(audience(a - 1)[key], false);
    assert.equal(audience(a)[key], true);
    assert.equal(audience(b - 1)[key], true);
    assert.equal(audience(b)[key], false);
  }
}
const s = new Sim({ ...fresh(), chosen: true });
const step = (interact = false) =>
  s.step(1 / 30, {
    move: [0, 0],
    camYaw: 0,
    interact,
    jump: false,
    dodge: false,
    skills: Array(11).fill(false),
    attack: false,
    ultHeld: false,
  });
function stand(x: number, z: number, y = groundHeight(x, z)) {
  s.player.pos = [x, y, z];
  s.player.vel = [0, 0, 0];
  s.player.grounded = true;
  s.dialog = -1;
}
const gates = GATES.filter((g) => g.area === '景点');
assert.equal(gates.length, scenicGates.length);
for (const g of gates) {
  assert.ok(lit(s, g));
  stand(g.x, g.z);
  assert.equal(gateAt(s)?.id, g.id);
  assert.equal(travel(s, g.id), null);
  const [x, y, z] = s.player.pos;
  for (let j = 0; j < 5; j++) step();
  assert.ok(Number.isFinite(y) && y > -1.6 && Math.hypot(s.player.pos[0] - x, s.player.pos[2] - z) < 1, g.name);
  console.log(
    g.name,
    g.x.toFixed(1),
    g.z.toFixed(1),
    s.player.pos.map((n) => n.toFixed(2)),
  );
}
const r = ROOMS.find((r) => r.theme === 'void')!;
stand(voidDoor.x, voidDoor.z - 1);
s.progress.level = 29;
step();
assert.equal(s.door, r.id);
step(true);
assert.equal(s.indoor, -1);
s.progress.level = 30;
step();
step(true);
assert.equal(s.indoor, r.id);
stand(...roomExit(r), 0);
step();
step(true);
assert.equal(s.indoor, -1);
const real = Date.now;
try {
  kings.forEach((k, i) => {
    const ms = at(i === 1 ? 12 : 20, 12);
    Date.now = () => ms;
    stand(k.x, k.z - 1.6);
    for (let n = 0; n < 8; n++) step();
    assert.equal(s.near, s.kingIds[i], k.name);
    step(true);
    assert.equal(s.dialog, s.kingIds[i], k.name);
    const choice = riddle(i, audience(ms).day).correct;
    assert.match(answer(s, i, choice, ms), /见面礼/);
    assert.match(answer(s, i, choice, ms), /明日再来/);
    assert.match(answer(s, i, choice, start), /结束/);
  });
} finally {
  Date.now = real;
}
console.log('OK: scenic travel, void threshold, conversations and rewards');
const scene = celestialScene(),
  voidWorld = voidTemple();
for (const world of [scene, voidWorld]) {
  let vertices = 0;
  world.root.traverse((obj) => {
    if (obj instanceof Mesh) {
      const a = obj.geometry.attributes.position;
      vertices += a.count;
      assert.ok(a.array.every(Number.isFinite), obj.name);
      if (obj.geometry.attributes.normal)
        assert.ok(obj.geometry.attributes.normal.array.every(Number.isFinite), obj.name);
    }
  });
  console.log(vertices, 'vertices');
}
for (let i = 0; i < 900 * 8; i++) {
  const t = i / 8;
  scene.update(0, arena.x, arena.z, start + t * 1000);
  assert.ok(scene.fight.root.visible);
  assert.deepEqual(
    scene.actors.map((a) => a.root.visible),
    [true, false, true],
  );
  for (const a of scene.actors)
    if (a.root.visible) {
      a.root.updateMatrixWorld(true);
      a.root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    }
  if (i > 0) {
    const current = choreography(t),
      prev = choreography(t - 0.00001);
    for (let n = 0; n < 2; n++) {
      const a = current.actors[n],
        b = prev.actors[n];
      assert.ok(Math.hypot(a.px - b.px, a.y - b.y, a.pz - b.pz) < 0.004, 'jump at ' + t);
    }
  }
}
scene.update(0, arena.x, arena.z, at(20, 45));
assert.equal(scene.fight.root.visible, false);
for (const [i, k] of kings.entries()) {
  scene.update(0, k.x, k.z, at(i === 1 ? 12 : 20));
  assert.ok(scene.actors[i].root.visible);
  scene.update(0, k.x, k.z, start);
  assert.ok(!scene.actors[i].root.visible);
}
console.log('OK: 900s deterministic duel, all transforms finite, no duplicate NPCs');
