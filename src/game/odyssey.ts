import type { Sim } from './sim';
import { ROOMS, type Room } from './interiors';
import { save } from './progress';
import { sailing } from './mounts';

type P = [number, number];
export type Vista = 'peak' | 'tide';
export interface Crossing {
  map: Vista;
  origin: [number, number, number];
  yaw: number;
  marks: number;
  time: number;
  running: boolean;
  finished: boolean;
  falls: number;
  flow: number;
  locked: number;
}
export const ridgeX = (z: number) => 10 * Math.sin(((78 - z) * Math.PI) / 39) * Math.sin(((78 - z) * Math.PI) / 156);
export const winds: P[] = [61, 45, 27, 9, -10, -28, -47, -66].map((z) => [ridgeX(z), z]);
export const stars: P[] = [
  [0, 36],
  [-34, 16],
  [33, -15],
  [-28, -28],
  [38, 21],
  [0, 0],
];
export const points = (map: Vista) => (map === 'peak' ? winds : stars);
export const startZ = (map: Vista) => (map === 'peak' ? 78 : 56);
export const bestKey = (map: Vista) => 'vista:' + map;
export const all = (map: Vista) => (1 << points(map).length) - 1;
export function beginCrossing(s: Sim, r: Room) {
  const p = s.player;
  if (
    !r.vista ||
    s.netGuest ||
    s.guestBodies.length ||
    s.indoor >= 0 ||
    p.hp <= 0 ||
    s.riding >= 0 ||
    sailing(s) ||
    s.dialog >= 0 ||
    s.game ||
    s.giantFight >= 0 ||
    !p.grounded
  ) {
    s.toast('请在单人江湖的户外平地上出发，先下马、下船或离开战斗。');
    return false;
  }
  s.crossing = {
    map: r.vista,
    origin: [...p.pos],
    yaw: p.yaw,
    marks: 0,
    time: 0,
    finished: false,
    running: false,
    falls: 0,
    flow: 0,
    locked: -1,
  };
  return true;
}
export function depart(s: Sim, map: Vista) {
  const room = ROOMS.find((r) => r.vista === map);
  if (room) s.enterRoom(room.id);
  return s.indoor === room?.id;
}
export function retry(s: Sim) {
  const c = s.crossing;
  if (!c) return;
  const r = ROOMS[s.indoor];
  if (r?.vista !== c.map) return;
  Object.assign(c, { marks: 0, time: 0, finished: false, running: false, falls: 0, flow: 0, locked: -1 });
  s.player.pos = [r.ox, 0, r.oz + startZ(c.map)];
  s.player.vel = [0, 0, 0];
  s.player.grounded = true;
  s.player.yaw = 0;
  s.camSnap = 0;
  s.fadeT = 0.28;
}
function finish(s: Sim, c: Crossing) {
  c.finished = true;
  const done = (s.progress.done ??= {}),
    key = bestKey(c.map);
  const old = done[key] ?? 0,
    score = Math.max(1, Math.round(c.time * 100));
  done[key] = old ? Math.min(old, score) : score;
  if (!old) s.progress.coins = (s.progress.coins ?? 0) + 180;
  const msg =
    ROOMS[s.indoor].name +
    ' · ' +
    (score / 100).toFixed(2) +
    ' 秒' +
    (!old ? ' · 首通得 180 文' : score < old ? ' · 新纪录' : ' · 再游');
  s.toast(msg);
  s.chron(msg);
  save(s.progress);
}
export function stepCrossing(s: Sim, dt: number) {
  const c = s.crossing;
  if (!c) return;
  const room = ROOMS[s.indoor];
  if (room?.vista !== c.map) {
    s.crossing = null;
    return;
  }
  const p = s.player,
    x = p.pos[0] - room.ox,
    z = p.pos[2] - room.oz;
  if (!c.running && Math.hypot(x, z - startZ(c.map)) > 1.4) c.running = true;
  if (c.running && !c.finished) c.time += dt;
  c.flow = Math.max(0, c.flow - dt);
  if (c.map === 'peak') {
    let i = 0;
    while (c.marks & (1 << i)) i++;
    // Rescue above the last gate, including a missed jump; never reload a save.
    if (Math.abs(x - ridgeX(z)) > 5.4 && p.pos[1] < 0.15) {
      const [a, b] = winds[i - 1] ?? [0, 78];
      p.pos = [room.ox + a, 0, room.oz + b];
      p.vel = [0, 0, 0];
      p.grounded = true;
      c.flow = 0;
      s.camSnap = 0;
      if (!c.finished) {
        c.falls++;
        c.time += 3;
        s.toast('云风接住了你 · 返回上一道风门，计时加 3 秒');
      }
      return;
    }
    if (i >= winds.length) return;
    const [a, b] = winds[i];
    if (Math.hypot(a - x, b - z) < 3.1) {
      c.marks |= 1 << i;
      c.flow = 1.35;
      s.vfx('ring', [p.pos[0], 0.1, p.pos[2]], 2, '#ffe6a4', 0.6, 0.15, 0.7);
      s.toast('乘风 · ' + (i + 1) + ' / ' + winds.length);
    }
  } else {
    if (c.finished) return;
    const at = stars.findIndex(([a, b]) => Math.hypot(a - x, b - z) < 2.9);
    if (at === -1) c.locked = -1;
    if (at === -1 || at === c.locked) return;
    c.locked = at;
    if (at === 5) {
      if (c.marks !== 31) {
        s.toast('湖心缺了星光，先唤醒周围五盏莲灯。');
        return;
      }
      c.marks |= 32;
    } else if (!(c.marks & (1 << at))) {
      c.marks |= 1 << at;
      s.toast(
        ['南风 · 行舟', '西霞 · 问酒', '东晓 · 归雁', '北辰 · 长夜', '春汀 · 见月'][at] +
          (c.marks === 31 ? ' · 回到湖心！' : ' · 莲灯已亮'),
      );
    }
  }
  if (c.marks === all(c.map)) finish(s, c);
}
