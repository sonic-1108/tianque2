// node --import tsx tools/tests/lanternCourt.ts
import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { groundHeight } from '../../src/game/world';
import { guestStep } from '../../src/net/coop';
import {
  ascent,
  stars,
  sites,
  beats,
  orbitAngle,
  beginRite,
  advanceRite,
  strike,
  stepLimit,
} from '../../src/game/lanternCourt';
import { lanternCourt } from '../../src/render/lanternCourtModel';
const dt = 1 / 30;
const input = (x = 0, z = 0, interact = false) => ({
  move: [x, -z] as [number, number],
  camYaw: 0,
  interact,
  jump: false,
  dodge: false,
  skills: Array(11).fill(false),
  attack: false,
  ultHeld: false,
});
function spawn(x: number, z: number) {
  const s = new Sim({ ...fresh(), chosen: true });
  s.player.pos = [x, groundHeight(x, z), z];
  s.player.grounded = true;
  s.step(dt, input());
  return s;
}
function walk(s: Sim, x: number, z: number) {
  for (let frame = 0; frame < 320; frame++) {
    const dx = x - s.player.pos[0],
      dz = z - s.player.pos[2],
      d = Math.hypot(dx, dz);
    if (d < 0.45) return;
    s.step(dt, input(dx / d, dz / d));
  }
  assert.fail('blocked at ' + s.player.pos + ' heading to ' + [x, z]);
}
function start(s: Sim, id: number) {
  s.step(dt, input());
  assert.equal(s.touch?.kind, 'riteTrial', 'no prompt at ' + s.player.pos);
  assert.equal(s.touch.id, id);
  s.step(dt, input(0, 0, true));
  assert.equal(s.riteTrial?.site, id);
}
function play(s: Sim, id: number) {
  start(s, id);
  if (id === 2) for (const p of stars) walk(s, p.x, p.z);
  for (let i = 0; i < 800 && s.riteTrial; i++) {
    const r = s.riteTrial;
    const press =
      id === 0 ? beats.some((t) => Math.abs(r.time - t) < dt * 0.51) : Math.abs(orbitAngle(r)) < 0.2 && r.flash === 0;
    s.step(dt, input(0, 0, press));
  }
  assert.equal(s.riteTrial, null);
  assert.ok(s.progress.done!.courtSeals & (1 << id), 'lost at ' + id);
}
for (const [side, route] of ascent.entries()) {
  const s = spawn(route[0][0], route[0][1]);
  for (const [x, z] of route.slice(1)) walk(s, x, z);
  walk(s, -176, 335);
  play(s, 2);
  walk(s, -176, 333);
  walk(s, -196, 333);
  walk(s, -216, 329);
  play(s, 0);
  walk(s, -176, 333);
  walk(s, -136, 329);
  play(s, 1);
  assert.equal(s.progress.done?.courtSeals, 7);
  assert.ok(s.progress.titles?.includes('九霄燃灯使'));
  assert.ok(s.time - s.finaleAt < 1);
  const paid = s.progress.coins;
  play(s, 1);
  assert.equal(s.progress.coins, paid);
  start(s, 1);
  walk(s, -151, 329);
  assert.equal(s.riteTrial, null);
  console.log('ascent', side, 'and all three rites, finale, retry, no duplicate coins, leave OK');
}
const guest = spawn(sites[0].x, sites[0].z);
guest.netGuest = true;
guestStep(guest, dt, input(0, 0, true));
assert.equal(guest.riteTrial?.site, 0);
for (let i = 0; i < 280; i++) guestStep(guest, dt, input());
assert.equal(guest.riteTrial, null);
assert.ok(!guest.progress.done?.courtSeals);
const r = beginRite(0);
r.time = beats[0];
assert.ok(strike(r));
assert.ok(!strike(r));
assert.equal(r.hits, 1);
assert.equal(advanceRite(beginRite(2), stepLimit + 1, 0, 0), 'lost');
assert.equal(advanceRite(beginRite(1), 25, 0, 0), 'lost');
const model = lanternCourt();
for (const t of [0, 3, 17, 27.9, 29]) {
  model.update(t, true, beginRite(2), 7, t);
  model.root.traverse((o) => {
    if ('geometry' in o)
      for (const a of Object.values((o as import('three').Mesh).geometry.attributes))
        assert.ok(a.array.every(Number.isFinite));
  });
}
console.log('guest timeout, beat deduplication, countdowns, fireworks and geometry OK');
