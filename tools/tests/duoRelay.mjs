// node --import tsx tools/tests/duoRelay.mjs
// Isolated game clients, each with its own coop singleton. No live accounts or remote relay.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { WebSocketServer } from 'ws';
import { setTimeout as pause } from 'node:timers/promises';
const wait = async (fn, label) => {
  for (let k = 0; k < 280; k++) {
    if (fn()) return;
    await pause(30);
  }
  throw Error('timeout ' + label);
};
const role = process.argv[2];
if (!role) {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await once(server, 'listening');
  const children = [];
  server.on('connection', (socket, req) => {
    socket.side = new URL(req.url, 'http://localhost').searchParams.get('side');
    socket.on('message', (msg) => {
      for (const c of server.clients) if (c.side !== socket.side) c.send(String(msg));
    });
  });
  function run(name) {
    const child = fork(fileURLToPath(import.meta.url), [name, String(server.address().port)]);
    children.push(child);
    return once(child, 'exit').then(([code]) => assert.equal(code, 0, name));
  }
  try {
    const host = run('host');
    await wait(() => server.clients.size === 1, 'host socket');
    await Promise.all([host, run('guest'), run('spectator')]);
    console.log('本地 WebSocket · 双端结算一致，第三人未入局');
  } finally {
    for (const child of children) child.kill();
    server.close();
  }
} else {
  globalThis.location = { search: '?relay=ws://127.0.0.1:' + process.argv[3] };
  const { Sim } = await import('../../src/game/sim.ts');
  const { fresh } = await import('../../src/game/progress.ts');
  const { coop, hostRoom, joinRoom } = await import('../../src/net/coop.ts');
  const s = new Sim({ ...fresh(), chosen: true, name: role });
  const duo = coop.duo;
  const move = (n) => duo.move(s, coop.relay, coop.gid, duo.board, n);
  if (role === 'host') {
    hostRoom(s, 'PAIR');
    await wait(() => coop.peers.length === 2, 'join');
    const p = coop.peers.find((x) => x.name === 'guest');
    duo.invite(s, coop.relay, 'sword', p.gid, ['host', 'guest']);
  } else {
    joinRoom(s, 'PAIR');
    await wait(() => s.netGuest, 'guest connected');
    if (role === 'guest') {
      await wait(() => duo.board?.phase === 'invite', 'invitation');
      move(-1);
    } else {
      await pause(1300);
      assert(!duo.board);
      assert(!s.progress.done?.duoDay_sword);
      process.exit(0);
    }
  }
  const seat = role === 'host' ? 0 : 1;
  for (let round = 1; round <= 5; round++) {
    await wait(
      () => duo.board?.phase === 'play' && duo.board.round === round && duo.board.picks[seat] === -1,
      'round ' + round,
    );
    move(seat ? 0 : 1);
  }
  await wait(() => duo.board?.phase === 'end', 'finish');
  assert.equal(duo.board.result, 0);
  assert(s.progress.done.duoDay_sword);
  await pause(250);
  process.exit(0);
}
