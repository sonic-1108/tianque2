import assert from 'node:assert/strict';
import { deal, act, legal, reveal } from '../../src/game/duo';
import { DuoRoom, paidToday } from '../../src/net/duoRoom';
import { Sim } from '../../src/game/sim';
import { fresh } from '../../src/game/progress';

const host = new Sim({ ...fresh(), chosen: true }),
  guest = new Sim({ ...fresh(), chosen: true });
guest.netGuest = true;
const A = new DuoRoom(),
  B = new DuoRoom();
const names: [string, string] = ['浮云', '明月'];
const ha = {
  send(m: any) {
    assert.equal(m.gid, 'g');
    B.receive(guest, structuredClone(m));
  },
  close() {},
};
const gb = {
  send(m: any) {
    A.input(host, ha, m.gid, m);
  },
  close() {},
};
const accept = () => B.move(guest, gb, 'g', B.board!, -1);
const play = (n: number) => A.move(host, ha, 'g', A.board!, n);
const join = (n: number) => B.move(guest, gb, 'g', B.board!, n);
A.invite(host, ha, 'boat', 'g', names);
A.input(host, ha, 'third', { turn: 0, id: A.board!.id, n: -1 });
assert.equal(A.board?.phase, 'invite');
accept();
for (let k = 0; k < 8; k++) {
  const b = A.board!;
  const v = b.gate - b.boat - b.current;
  assert(Math.abs(v) <= 2);
  const old = B.board!;
  play(b.lead === 0 ? Math.sign(v) + 1 : Math.abs(v));
  B.move(guest, gb, 'g', old, b.lead === 1 ? Math.sign(v) + 1 : Math.abs(v));
  assert.equal(A.board?.boat, b.gate);
  B.move(guest, gb, 'g', old, 0);
  assert.equal(A.board?.turn, b.turn + 2);
}
assert.equal(A.board?.result, 'pass');
assert.equal(B.board?.result, 'pass');
for (const s of [host, guest]) assert(paidToday(s, 'boat'));
const wallet = guest.progress.coins;
A.sync(ha, 'g');
assert.equal(guest.progress.coins, wallet);
join(-2);
assert(!A.board && !B.board);
A.invite(host, ha, 'pairs', 'g', names);
accept();
assert(B.board!.cards.every((v) => v === -1));
const deck = A.table!.deck;
join(0);
assert.equal(A.table!.board.turn, 1);
play(0);
join(0);
assert.equal(B.board!.turn, 2);
const wrong = deck.findIndex((n) => n !== deck[0]);
join(wrong);
assert(legal(B.board!, 1, wrong));
for (let k = 0; k < 8; k++) {
  const a = deck.indexOf(k),
    b = deck.lastIndexOf(k);
  if (A.board!.lead === 0) {
    play(a);
    join(b);
  } else {
    join(a);
    play(b);
  }
}
assert.equal(B.board!.result, 'pass');
assert.equal(A.board!.matches, 8);
play(-2);
for (const winner of [0, 1]) {
  A.invite(host, ha, 'sword', 'g', names);
  accept();
  play(3);
  assert.equal(A.board!.turn, 1);
  const [first, second] = winner === 0 ? [play, join] : [join, play];
  first(2);
  const hidden = winner === 0 ? B.board! : A.board!;
  assert.equal(hidden.picks[winner], -2);
  second(1);
  first(3);
  second(1);
  assert.equal(A.board!.hp[1 - winner], 5);
  for (let k = 0; k < 3; k++) {
    first(1);
    second(0);
  }
  assert.equal(A.board!.result, winner);
  play(-2);
}
for (const s of [host, guest]) {
  assert(s.progress.titles?.includes('江湖知己'));
  assert.equal(s.progress.titles?.filter((n) => n === '江湖知己').length, 1);
}
A.invite(host, ha, 'pairs', 'g', names);
A.tick(host, ha, []);
assert(!A.board && !B.board);
A.invite(host, ha, 'boat', 'g', names);
A.table!.until = 0;
A.tick(host, ha, [{ gid: 'g' }]);
assert(!B.board);
const t = deal('sword', 'g', names);
act(t, 1, 0, -1);
for (let i = 0; i < 12; i++) {
  act(t, 1, t.board.turn, 1);
  act(t, 0, t.board.turn, 1);
}
assert.equal(t.board.result, 'draw');
assert.equal(act(t, 1, t.board.turn, 2), false);
const lost = deal('boat', 'g', names);
act(lost, 1, 0, -1);
for (let n = 0; n < 3; n++) {
  const { boat, gate, current, lead } = lost.board;
  act(lost, lead, lost.board.turn, gate === boat + current ? 0 : 1);
  act(lost, lead === 0 ? 1 : 0, lost.board.turn, 1);
}
assert.equal(reveal(lost, 1).result, 'lose');
A.invite(host, ha, 'dragon', 'g', names);
accept();
for (let i = 0; i < 5; i++) {
  const cells = A.board!.cards;
  assert.deepEqual(cells, B.board!.cards);
  const idx = [0, 1, 2, 3].find((k) => cells[k] === 0 && cells[8 - k] === 0)!;
  assert(Number.isInteger(idx));
  const prev = B.board!;
  play(idx);
  B.move(guest, gb, 'g', prev, 8 - idx);
  assert.equal(B.board!.hp[1], 12 - 3 * i);
}
assert.equal(A.board!.result, 'pass');
for (const s of [host, guest]) assert(s.progress.titles?.includes('伏蛟客'));
play(-2);
A.invite(host, ha, 'four', 'g', names);
accept();
const starter = A.board!.lead;
const moves = [play, join];
moves[1 - starter](4);
assert.equal(A.board!.turn, 1);
for (let k = 0; k < 7; k++) moves[A.board!.lead](k % 2);
assert.equal(B.board!.result, starter);
assert.equal(A.board!.last.length, 4);
assert([host, guest][starter].progress.titles?.includes('五绝同游'));
for (const s of [host, guest]) assert(paidToday(s, 'four'));
for (const cols of [
  [0, 6, 1, 6, 2, 6, 3],
  [0, 1, 1, 2, 4, 2, 2, 3, 4, 3, 5, 3, 3],
  [6, 5, 5, 4, 2, 4, 4, 3, 2, 3, 1, 3, 3],
]) {
  const t = deal('four', 'g', names),
    b = t.board;
  act(t, 1, 0, -1);
  const first = b.lead;
  for (const col of cols) {
    assert(act(t, b.lead, b.turn, col));
    assert(!act(t, b.lead, b.turn - 1, col));
  }
  assert.equal(b.result, first);
}
const full = deal('four', 'g', names);
act(full, 1, 0, -1);
for (let i = 0; i < 6; i++) assert(act(full, full.board.lead, full.board.turn, 0));
assert(!legal(full.board, full.board.lead, 0));
console.log('双人五局、交错操作、隐藏信息、连珠四向、退出、超时、奖励通过');
