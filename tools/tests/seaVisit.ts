import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seaVisit, processionShot } from '../../src/game/seaVisit';
import { groundHeight } from '../../src/game/world';
import { armourLoader } from '../../src/render/monkeyKings';
import { seaFiles, seaProcession } from '../../src/render/seaProcession';

assert.equal(seaVisit(3419.99), null);
assert.equal(seaVisit(3420)?.label, '覆海蛟龙 · 破水');
assert.equal(seaVisit(3495)?.speed, 0);
assert.equal(seaVisit(3535)?.speed, 0);
assert.equal(seaVisit(3569.99)?.label, '龙王赴擂');
assert.equal(seaVisit(3570)?.label, '龙王候战');
assert.equal(seaVisit(3570)?.x, 524);
assert.equal(seaVisit(3599.99)?.x, 524);
assert.equal(seaVisit(0)?.label, '龙王观战');
assert.equal(seaVisit(960), null);
assert.equal(seaVisit(900)?.leaving, true);
assert.equal(seaVisit(0)?.x, 524);
assert.equal(seaVisit(899)?.man, 1);
const visitor = seaProcession();
const loader = armourLoader();
for (const [i, file] of seaFiles.entries()) {
  const buf = readFileSync('public/models/' + file + '.glb');
  const n = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + n));
  json.materials = [{ name: 'test' }];
  buf.write(JSON.stringify(json).padEnd(n, ' '), 20, n);
  visitor.install(i, await loader.parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), ''));
}
const [serpent, king] = visitor.root.children;
let previous = 452;
for (let j = 0; j <= 1800; j++) {
  const sec = (3420 + j / 10) % 3600;
  const v = seaVisit(sec)!;
  const back = seaVisit(960 - v.u);
  if (back) assert.ok(Math.abs(v.x - back.x) < 1e-6 && Math.abs(v.z - back.z) < 1e-6);
  assert.ok(v.x >= previous && v.x - previous < 0.22);
  previous = v.x;
  const cam = processionShot(v, 1.6);
  assert.ok(cam.y >= groundHeight(cam.x, cam.z) + 2);
  visitor.update(sec, 540, 345);
  assert.equal(serpent.visible, v.dragon > 0);
  assert.equal(king.visible, v.man > 0);
  if (king.visible) assert.ok(Math.abs(king.position.x - v.x) < 0.001);
  if (j % 5 === 0) {
    visitor.root.updateMatrixWorld(true);
    visitor.root.traverseVisible((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
}
for (const t of [123, 899, 900, 920, 943, 955, 3591]) {
  visitor.update(t, 540, 345);
  assert.ok(visitor.root.visible);
  assert.equal(king.visible, seaVisit(t)!.man > 0);
}
visitor.update(962, 540, 345);
assert.ok(!visitor.root.visible);
visitor.update(5, -400, 50);
assert.ok(!visitor.root.visible);
visitor.dispose();
assert.equal(visitor.root.children.length, 0);
console.log(
  'OK: sea procession, GLB poses, transformation, camera clearance, walk, late entries, departure and cleanup',
);
