// node --import tsx tools/tests/odyssey.ts
import assert from 'node:assert/strict';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';
import { ROOMS, roomAt } from '../../src/game/interiors';
import { retry, depart, winds, stars } from '../../src/game/odyssey';

for (const map of ['peak', 'tide'] as const) {
  const s = new Sim({ ...fresh(), chosen: true, level: 30 });
  const p = s.player,
    old = [...p.pos],
    coins = s.progress.coins ?? 0;
  p.grounded = true;
  assert.ok(depart(s, map));
  const room = ROOMS[s.indoor];
  assert.equal(room.vista, map);
  const go = ([x, z]: number[]) => {
    p.pos = [room.ox + x, 0, room.oz + z];
    p.vel = [0, 0, 0];
    p.grounded = true;
    for (let i = 0; i < 3; i++) s.step(0.033, null);
    assert.equal(roomAt(p.pos[0], p.pos[2]), room);
  };
  if (map === 'peak') {
    go(winds[1]);
    assert.equal(s.crossing!.marks, 0);
    go([19, 15]);
    assert.equal(s.crossing!.falls, 1);
  } else {
    go(stars[5]);
    assert.equal(s.crossing!.marks, 0);
  }
  for (let i = 0; i < 2; i++) {
    retry(s);
    (map === 'peak' ? winds : [3, 0, 1, 4, 2, 5].map((k) => stars[k])).forEach(go);
    assert.ok(s.crossing!.finished);
    assert.equal(s.progress.coins, coins + 180);
  }
  s.leaveRoom();
  assert.deepEqual(p.pos, old);
  assert.equal(s.crossing, null);
  console.log('ok', room.name);
}
