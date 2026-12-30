import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { InstancedMesh, Matrix4, Vector3, PerspectiveCamera } from 'three';
import { fresh } from '../../src/game/progress';
import { Sim } from '../../src/game/sim';
import { locals, stalls } from '../../src/game/scenicFolk';
import { ALL_FOLK } from '../../src/game/interiors';
import { groundHeight } from '../../src/game/world';
import { macaques, troop } from '../../src/render/macaques';
import { scenicStalls } from '../../src/render/scenicStalls';
const sim = new Sim({ ...fresh(), chosen: true });
const step = (interact = false) =>
  sim.step(1 / 30, {
    move: [0, 0],
    camYaw: 0,
    interact,
    jump: false,
    dodge: false,
    skills: Array(11).fill(false),
    attack: false,
    ultHeld: false,
  });
const faces = sim.fighters.filter((f) => 'folk' in f);
assert.equal(faces.length, ALL_FOLK.length);
for (const f of faces) assert.equal(ALL_FOLK[(f as any).folk].name, f.name);
assert.equal(new Set(locals.map((n) => n.lines[0])).size, locals.length);
const market = scenicStalls();
for (const n of locals) {
  assert.ok(existsSync('public/models/' + n.model), n.model);
  const f = faces.find((o) => o.name === n.name)!;
  const stand = stalls.find((s) => s.x === n.x && Math.abs(n.z - s.z) < 1.01);
  const x = n.x,
    z = stand ? stand.z + stand.side * 1.18 : n.z + 1.23;
  const p = sim.player;
  p.pos = [x, groundHeight(x, z), z];
  p.vel = [0, 0, 0];
  p.grounded = true;
  sim.dialog = -1;
  for (let i = 0; i < 8; i++) step();
  assert.ok(f.pos[1] > -1 && Math.hypot(f.pos[0] - n.x, f.pos[2] - n.z) < 2, n.name + ' ' + f.pos);
  assert.equal(sim.near, f.id, n.name + ' near ' + sim.fighters[sim.near]?.name + ' ' + f.pos + ' ' + sim.player.pos);
  step(true);
  assert.equal(sim.dialog, f.id, n.name);
  market.update(sim.time, x, z);
}
console.log('OK', locals.length, 'talk prompts and dialogs,', stalls.length, 'stalls');
const monkeys = macaques();
const part = (name: string) => monkeys.root.getObjectByName('macaque-' + name) as InstancedMesh;
const transform = new Matrix4();
const point = (name: string, i: number) => {
  part(name).getMatrixAt(i, transform);
  assert.ok(transform.elements.every(Number.isFinite));
  assert.ok(transform.determinant() > 0);
  return new Vector3().setFromMatrixPosition(transform);
};
for (let frame = 0; frame < 360; frame++) {
  const a = frame / 30;
  monkeys.update(a, 784 + 2 * Math.sin(a), 269);
  assert.equal(part('head').count, troop.length);
  assert.equal(part('eyes').count + part('lids').count, troop.length);
  for (let i = 0; i < troop.length; i++) {
    const scale = troop[i][3];
    point('head', i);
    point('tail', i);
    for (const k of [2 * i, 2 * i + 1]) {
      const shoulder = point('upper', k),
        elbow = point('lower', k),
        hand = point('hand', k);
      assert.ok(Math.abs(elbow.distanceTo(shoulder) / scale - 0.245) < 0.00014, 'upper arm');
      assert.ok(Math.abs(elbow.distanceTo(hand) / scale - 0.25) < 0.00014, 'forearm');
    }
  }
}
const camera = new PerspectiveCamera(53, 16 / 9, 0.1, 350);
camera.position.set(787.14, 1.93, 245.58);
camera.lookAt(787.76, 1.69, 247.7);
monkeys.update(12, camera.position.x, camera.position.z, camera);
const heads = part('head').count;
assert.ok(heads >= 2 && heads < troop.length);
assert.equal(part('upper').count, 2 * heads);
camera.lookAt(787, 2, 220);
monkeys.update(12, camera.position.x, camera.position.z, camera);
assert.equal(part('head').count, 0);
assert.equal(part('hand').count, 0);
for (let j = 0; j <= 120; j++) {
  monkeys.update(j / 30, 788.5, 239 + j / 15);
  const elbow = point('lower', 3),
    wrist = point('hand', 3);
  assert.ok(Math.abs(elbow.distanceTo(wrist) / troop[1][3] - 0.25) < 0.00014);
  if (!j) assert.ok(wrist.y < 1.5);
  if (j === 120) assert.ok(wrist.y > 1.6);
}
monkeys.update(13, 784, 156);
assert.ok(!monkeys.root.visible);
console.log('OK', troop.length, 'monkeys, 360 frames of arm and pose checks');
