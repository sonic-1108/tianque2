import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { travel } from '../../src/game/gates';
import { groundHeight } from '../../src/game/world';
import { coast } from '../../src/game/tideData';
import { tideAction, tideMask, tideStage } from '../../src/game/tideStory';

let s = new Sim({ ...fresh(), chosen: true });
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
function stand(i: number, dx: number, dz: number) {
  const x = coast[i].x + dx,
    z = coast[i].z + dz;
  Object.assign(s.player, { pos: [x, groundHeight(x, z), z], vel: [0, 0, 0], grounded: true });
  step();
}
function talk(i: number) {
  stand(i, 0, -21);
  step(true);
  assert.equal(s.dialog, s.tide.people[2 * i], coast[i].keeper);
}
function pad(i: number, j: number) {
  const [x, z] = coast[i].pads[j];
  stand(i, x, z);
}
const initial = structuredClone(s.progress.quest);
talk(1);
assert.equal(tideAction(s, 1), false);
s.dialog = -1;
for (const [i, c] of coast.entries()) {
  assert.equal(travel(s, 'scene-' + c.name), null);
  talk(i);
  assert(tideAction(s, i));
  s.dialog = -1;
  assert.equal(tideStage(s), 4 * i + 1);
  if (i === 0) {
    pad(0, 1);
    assert.equal(tideMask(s, 0), 0);
    pad(0, 0);
    s = new Sim(structuredClone(s.progress));
    assert.equal(tideMask(s, 0), 1);
    pad(0, 1);
    pad(0, 2);
  } else if (i === 1) {
    pad(1, 0);
    assert.equal(s.tide.relay, 1);
    s.time += 19;
    stand(1, 0, 0);
    assert.equal(s.tide.relay, 0);
    for (let j = 0; j < 4; j++) pad(1, j);
  } else {
    assert.equal(tideMask(s, 2), 3);
    pad(2, 0);
    assert.equal(tideMask(s, 2), 8);
    pad(2, 1);
  }
  assert.equal(tideStage(s), 4 * i + 2);
  assert(s.fighters[s.tide.bosses[i]].hp > 0);
  s = new Sim(structuredClone(s.progress));
  const boss = s.fighters[s.tide.bosses[i]];
  stand(i, 0, 8);
  let cast = false;
  for (let t = 0; t < 180; t++) {
    s.player.st.invuln = 20;
    step();
    if (s.teles.some((v) => v.owner === boss.id)) cast = true;
  }
  assert(cast, boss.name);
  assert.equal(s.giantFight, boss.id);
  s.hit(s.player, boss, 1e7, { noScale: true });
  assert.equal(tideStage(s), 4 * i + 3);
  assert.equal(s.giantFight, -1);
  assert.equal(boss.respawn, undefined);
  talk(i);
  if (i === 2) {
    const before = structuredClone(s.progress);
    assert(tideAction(s, i, 1));
    assert.equal(s.progress.done?.tideEnding, 2);
    s = new Sim(before);
    talk(i);
  }
  assert(tideAction(s, i));
  assert.equal(tideStage(s), 4 * i + 4);
  s.dialog = -1;
}
assert.deepEqual(s.progress.quest, initial);
assert.equal(s.progress.done?.tideEnding, 1);
talk(0);
assert(tideAction(s, 0));
assert.equal(s.tide.replay, 0);
assert(!tideAction(s, 0));
s.dialog = -1;
stand(2, 0, -21);
assert.equal(s.tide.replay, -1);
assert.equal(tideStage(s), 12);
console.log('三更还潮 · 三境通关、重载、超时、双结局与重战通过');
