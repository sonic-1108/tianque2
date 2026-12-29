// node --import tsx tools/tests/skytrail.ts
import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { courierPath, reel, skyBridge, runLimit, stations, withinStation } from '../../src/game/skytrail';
import { buildingFloor, groundHeight, pushOutOfBuildings } from '../../src/game/world';
import { guestStep } from '../../src/net/coop';
import { stepLightRun } from '../../src/game/play';
const sim = new Sim({ ...fresh(), chosen: true });
const p = sim.player;
const input = (x = 0, z = 0, interact = false) => ({
  move: [x, -z] as [number, number],
  interact,
  camYaw: 0,
  jump: false,
  dodge: false,
  skills: Array(11).fill(false),
  attack: false,
  ultHeld: false,
});
const dt = 1 / 30;
function goTo(sim: Sim, index: number) {
  const [x, z] = courierPath[index];
  sim.player.pos = [x, groundHeight(x, z), z];
  sim.player.vel = [0, 0, 0];
  sim.player.grounded = true;
  sim.step(dt, input());
}
for (const { x, y, z } of skyBridge) {
  assert.ok(Math.abs(y - buildingFloor(x, z, y)) < 0.001);
  assert.ok(groundHeight(x, z) <= y + 0.01);
}
const below: [number, number, number] = [-160, groundHeight(-160, 248), 248],
  old = [...below];
pushOutOfBuildings(below);
assert.deepEqual(below, old);
function run(reverse = false) {
  const route = reverse ? courierPath.slice().reverse() : courierPath;
  goTo(sim, reverse ? 18 : 0);
  assert.equal(sim.touch?.kind, 'courier');
  sim.step(dt, input(0, 0, true));
  assert.ok(sim.lightRun);
  const start = sim.time;
  for (const [x, z] of route.slice(1)) {
    for (let frame = 0; frame < 330; frame++) {
      const dx = x - p.pos[0],
        dz = z - p.pos[2],
        l = Math.hypot(dx, dz);
      if (l < 0.45) break;
      sim.step(dt, input(dx / l, dz / l));
    }
    assert.ok(
      Math.hypot(x - p.pos[0], z - p.pos[2]) < 0.5,
      'blocked at ' + p.pos + ' target ' + [x, z] + ' run ' + JSON.stringify(sim.lightRun),
    );
  }
  assert.equal(sim.lightRun, null);
  console.log(reverse ? 'west' : 'east', (sim.time - start).toFixed(1), 's', sim.progress.done?.cloudRuns);
}
run();
const paid = sim.progress.coins;
assert.equal(sim.progress.done?.cloudRuns, 1);
assert.ok(sim.progress.done?.cloudEast);
run(true);
assert.equal(sim.progress.done?.cloudRuns, 2);
assert.ok(sim.progress.done?.cloudWest);
assert.equal(sim.progress.coins, paid);
assert.ok(sim.progress.titles?.includes('云渡传灯人'));
const guest = new Sim({ ...fresh(), chosen: true });
goTo(guest, 0);
guest.netGuest = true;
guestStep(guest, dt, input(0, 0, true));
assert.equal(guest.lightRun?.next, 1);
guest.player.pos = [-160, 56.6, 248];
assert.ok(!withinStation(guest, 5));
guest.player.pos = [stations[2].x, stations[2].y, stations[2].z];
stepLightRun(guest, dt);
assert.equal(guest.lightRun?.next, 1);
guest.time += runLimit + 1;
stepLightRun(guest, dt);
assert.equal(guest.lightRun, null);
assert.ok(!guest.progress.done?.cloudRuns);
console.log('ok: two-way continuous run, duplicate reward guard, guest, wrong height, missed waypoint, timeout');

function fly() {
  p.pos = [reel.x, 84, reel.z + 2];
  p.vel = [0, 0, 0];
  p.grounded = true;
  sim.step(dt, input());
  assert.equal(sim.touch?.kind, 'kite');
  sim.step(dt, input(0, 0, true));
  assert.ok(sim.kite);
}
fly();
for (let i = 0; i < 120; i++) sim.step(dt, input());
assert.equal(sim.kite, null);
assert.ok(!sim.progress.done?.kiteFlights);
fly();
for (let i = 0; i < 360 && sim.kite; i++) {
  const k = sim.kite;
  sim.step(dt, input(0, 0, k.pull ? k.tension > 0.64 : k.tension < 0.36));
}
assert.equal(sim.progress.done?.kiteFlights, 1);
assert.ok(sim.progress.titles?.includes('借风客'));
fly();
goTo(sim, 0);
assert.equal(sim.kite, null);
console.log('ok: kite tension loss, successful launch, walking away');
