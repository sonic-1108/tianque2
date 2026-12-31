import { readFileSync } from 'node:fs';
import { Mesh, Vector3 } from 'three';
import { armourLoader, armourFiles } from '../../src/render/monkeyKings';
import assert from 'node:assert/strict';
import { fresh } from '../../src/game/progress';
import { Sim } from '../../src/game/sim';
import { GATES, gateAt, lit, travel } from '../../src/game/gates';
import { ROOMS, roomExit } from '../../src/game/interiors';
import { audience, kings, scenicGates, arena, voidDoor } from '../../src/game/celestials';
import { answer, riddle, bullLines } from '../../src/game/royalVisit';
import { bullPatrol, patrolSeconds } from '../../src/game/bullPatrol';
import { worldRocks } from '../../src/game/rocks';
import { groundHeight, inBuilding, TREES } from '../../src/game/world';
import { celestialScene } from '../../src/render/celestialScene';
import { voidTemple } from '../../src/render/voidTemple';
import { choreography } from '../../src/render/duel';

const midnight = Date.UTC(2026, 11, 29, 16);
const at = (hour: number, min = 0) => midnight + 3600000 * hour + 60000 * min;
const start = at(20);
for (let hour = 0; hour <= 24; hour++) {
  const a = at(hour),
    b = at(hour, 15);
  assert.equal(audience(a - 1).fighting, false);
  assert.equal(audience(a).duel, 0);
  assert.equal(audience(a).fighting, true);
  assert.equal(audience(b - 1).fighting, true);
  assert.equal(audience(b).fighting, false);
  assert.equal(audience(b).awake, hour === 20);
  assert.deepEqual(audience(a).present, [false, true, false]);
  assert.deepEqual(audience(b).present, [true, true, true]);
}
assert.equal(audience(at(24)).day, audience(at(0)).day + 1);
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
    const ms = i === 1 ? at(4, 22) : at(20, 20);
    const site = i === 1 ? bullPatrol(ms) : k;
    Date.now = () => ms;
    stand(site.x, site.z - 1.6);
    for (let n = 0; n < 8; n++) step();
    assert.equal(s.near, s.kingIds[i], k.name);
    step(true);
    assert.equal(s.dialog, s.kingIds[i], k.name);
    const choice = riddle(i, audience(ms).day).correct;
    if (i === 1) {
      Date.now = () => ms + 12000;
      step();
      assert.equal(s.dialog, s.kingIds[1]);
      assert.ok(s.inBullMeeting());
      assert.match(answer(s, i, choice), /见面礼/);
      assert.match(answer(s, i, choice), /明日再来/);
      Date.now = () => ms + 61000;
      step();
      assert.equal(s.dialog, -1);
      return;
    }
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
// Node has no WebP decoder. Drop texture references only; use the real compressed geometry, rig and idle tracks.
const loader = armourLoader();
for (const [i, file] of armourFiles.entries()) {
  const data = readFileSync('public/models/' + file + '.glb');
  const len = data.readUInt32LE(12),
    json = JSON.parse(data.toString('utf8', 20, 20 + len));
  json.materials = [{ name: 'test' }];
  const header = JSON.stringify(json);
  data.write(header.padEnd(len, ' '), 20, len);
  const g = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  const actor = scene.actors[i * 2];
  assert.ok('install' in actor);
  actor.install(g);
  actor.pose(1, 0);
  actor.root.updateMatrixWorld(true);
  const head = actor.root.getObjectByName(i ? 'six-ears' : 'golden-mane')!;
  const height = head.getWorldPosition(new Vector3()).y;
  assert.ok(height > 5.3 && height < 6.4, 'head height ' + height);
  if (i === 0) {
    const sun = actor.root,
      pos = (name: string) => sun.getObjectByName(name)!.getWorldPosition(new Vector3());
    const crest = sun.getObjectByName('wind-swept crest')!;
    assert.ok(sun.getObjectByName('cloud embroidered capelet'));
    scene.update(1, kings[0].x, kings[0].z, at(20, 16));
    sun.updateMatrixWorld(true);
    const sole = pos('planted sole');
    assert.ok(sole.y > groundHeight(sole.x, sole.z) + 0.038, 'wet cave floor must clear the sole');
    assert.ok(Math.abs(sole.y - 1.1045) < 0.015, 'boot planted on the throne steps');
    sun.position.set(0, 0, 0);
    sun.rotation.y = 0;
    for (let j = 0; j <= 60; j++) {
      actor.pose(j / 6, 0);
      sun.updateMatrixWorld(true);
      assert.ok(!crest.visible);
      assert.ok(pos('mixamorigLeftLeg').y > pos('mixamorigHips').y);
      assert.ok(pos('mixamorigLeftFoot').x < pos('mixamorigRightFoot').x);
      const rod = sun.getObjectByName('magic-staff')!;
      const foot = rod.worldToLocal(pos('mixamorigLeftFoot'));
      assert.ok(Math.hypot(foot.x, foot.z) > 0.48, 'staff must clear raised foot');
      const hand = rod.worldToLocal(pos('mixamorigRightHandThumb3'));
      assert.ok(Math.hypot(hand.x, hand.z) < 0.12, 'thumb at grip');
    }
    actor.pose(2, 1);
    assert.ok(sun.getObjectByName('resting eyes')!.visible);
    actor.pose(2, 0, 0, 0, 0, 0, 0, 0, 0, 4);
    assert.ok(crest.visible);
  } else assert.ok(!actor.root.getObjectByName('split silk robe'));
  console.log(file, 'eye height', height.toFixed(2));
}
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
const nearRoute = ({ x, z }: { x: number; z: number }) => x > 440 && x < 600 && z > 230 && z < 352;
const trees = TREES.filter(nearRoute),
  rocks = worldRocks().filter(nearRoute);
const boots: Mesh[] = [];
scene.actors[1].root.traverse((o) => {
  if (o instanceof Mesh && o.name === 'boot') boots.push(o);
});
assert.equal(boots.length, 2);
const stops = new Set<string>();
let prev = bullPatrol(start);
const guest = new Sim({ ...fresh(), chosen: true });
guest.netGuest = true;
for (let i = 0; i <= patrolSeconds * 10; i++) {
  const ms = start + i * 100,
    b = bullPatrol(ms),
    { x, z } = b;
  if (b.resting) stops.add(b.place);
  assert.ok(Math.hypot(prev.x - x, prev.z - z) < 0.26);
  assert.ok(Math.cos(prev.yaw - b.yaw) > 0.96, 'turn ' + i);
  prev = b;
  const y = groundHeight(x, z);
  assert.ok(y > 0 && !inBuilding(x, y + 1, z, 1));
  for (const tree of trees) assert.ok(Math.hypot(x - tree.x, z - tree.z) > 2);
  for (const rock of rocks) assert.ok(Math.hypot(x - rock.x, z - rock.z) > rock.r + 0.7);
  for (const g of gates) assert.ok(Math.hypot(x - g.x, z - g.z) > 3.5);
  scene.update(i / 10, x, z, ms);
  const npc = scene.actors[1].root;
  assert.ok(npc.visible);
  assert.deepEqual(npc.position.toArray(), [x, y, z]);
  const feet = boots.map((boot) => boot.getWorldPosition(new Vector3()).y - y);
  assert.ok(Math.abs(Math.min(...feet) - 0.123 * npc.scale.x) < 1e-5, 'ground contact ' + i);
  for (const sim of [s, guest]) {
    sim.syncKings(ms);
    const bull = sim.fighters[sim.kingIds[1]];
    assert.deepEqual(bull.pos, [x, y, z]);
    assert.ok(!(bull as any).away);
  }
}
assert.equal(stops.size, 4);
{
  const bull = scene.actors[1].root,
    gaze = bull.getObjectByName('bull gaze')!,
    jaw = bull.getObjectByName('bull jaw')!;
  const ms = start + 12000,
    den = bullPatrol(ms);
  for (const side of [1, -1]) {
    const lineAt = ms + (side === 1 ? 0 : 1000);
    for (let j = 0; j < 20; j++) scene.update(0, den.x + side * 2, den.z - 2, lineAt + j * 50, lineAt);
    assert.ok(gaze.rotation.y * side < -0.2 && gaze.rotation.x > 0.25, 'turn toward the speaker');
    assert.ok(jaw.position.y < 0, 'move jaw when speaking');
  }
  scene.update(0, den.x, den.z - 10, ms + 7000);
  assert.ok(Math.abs(jaw.position.y) < 1e-5, 'jaw eases shut after dialogue');
  const times = [12, 82, 166, 239, 38];
  assert.equal(new Set(times.map((t) => bullLines(start + t * 1000)[0])).size, times.length);
  assert.notEqual(bullLines(start + 166000)[0], bullLines(start + 166000 + 1800000)[0]);
  for (const t of times) {
    const now = start + t * 1000,
      b = bullPatrol(now);
    scene.update(t, b.x + 10, b.z, now);
    assert.equal(bull.getObjectByName('peach blossom')!.visible, t === 82);
  }
}
console.log('OK: hourly schedule, patrol, guest and host positions, obstacles, stops', ...stops);
for (let i = 0; i < 900 * 8; i++) {
  const t = i / 8;
  scene.update(0, arena.x, arena.z, start + t * 1000);
  assert.ok(scene.fight.root.visible);
  assert.deepEqual(
    scene.actors.map((a) => a.root.visible),
    [true, Math.hypot(bullPatrol(start + t * 1000).x - arena.x, bullPatrol(start + t * 1000).z - arena.z) < 155, true],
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
scene.update(0, arena.x, arena.z, at(20, 15));
assert.equal(scene.fight.root.visible, false);
for (const [i, k] of kings.entries()) {
  scene.update(0, k.x, k.z, at(20, 15));
  assert.ok(scene.actors[i].root.visible);
  scene.update(0, k.x, k.z, start);
  assert.equal(scene.actors[i].root.visible, i === 1);
}
for (const t of [2.08, 58.56, 898.56]) {
  scene.update(0, arena.x, arena.z, start + t * 1000);
  const target = new Vector3(arena.x, arena.y + 4.26, arena.z);
  for (const i of [0, 2]) {
    const stick = scene.actors[i].root.getObjectByName('magic-staff')!;
    const point = stick.worldToLocal(target.clone());
    assert.ok(
      Math.hypot(point.x, point.z) < 0.01 && point.y <= 2.26 && point.y >= -1.48,
      'contact ' + [t, i, point.toArray()],
    );
  }
}
console.log('OK: 900s deterministic duel, all transforms finite, no duplicate NPCs');
