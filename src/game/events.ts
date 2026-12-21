// 江湖奇遇 (owner: the game ran out, there was nothing left to do): every few minutes, out on the land, something
// happens somewhere near you, and it's on the map with a purple pillar of light for a few minutes:
//   商队遇劫  a merchant's cart beset by bandits: kill them before they've carried the goods off
//   江湖约战  a named wanderer waits on a hillside for someone worth fighting
//   天降陨铁  a star falls; dig out the iron before the treasure-seekers get to it
//   藏宝残图  somewhere in a circle a chest is buried: warmer, colder, dig
//   高人试招  an old man by the road offers to test you: three palms from nowhere, step out of each
// The bodies are benched with the world (made last, so no one else's number moves) and called up as needed.
import type { Sim } from './sim';
import { inRock } from './rocks';
import type { Fighter } from './types';
import { DENS, DEN_R, FOE_KINDS } from './foes';
import { groundHeight, inBuilding, slopeAt, SNOW_Y, WATER_Y, WORLD_R } from './world';
import { WALL_R } from './village';
import { CT_POS } from './court';
import { TQ_POS } from './layout';
import { addTitle, bag, earn, giveXp } from './play';
import { save } from './progress';
import { xwOf } from './xiuwei';
import { ELS, matId, type Grade } from './mats';
import { giveMats } from './forge';
import type { Tele } from './giants';

export type EvKind = 'caravan' | 'duel' | 'meteor' | 'treasure' | 'master';
export const EV_NAME: Record<EvKind, string> = { caravan: '商队遇劫', duel: '江湖约战', meteor: '天降陨铁', treasure: '藏宝残图', master: '高人试招' };
export interface WEvent {
  kind: EvKind;
  /** a line under the name: who, what */
  who: string;
  x: number;
  z: number;
  /** seconds left before it's gone (it waits while you're at it) */
  t: number;
  state: 'far' | 'on' | 'won' | 'lost';
  ids: number[];
  /** caravan: the goods carried off (0..1); meteor, treasure: dug (0..1); master: palms passed */
  prog: number;
  /** treasure: where it really lies (x, z is only the middle of the circle) */
  hx?: number;
  hz?: number;
  /** master: which palm, its clock, palms that caught you */
  step?: number;
  stepT?: number;
  hits?: number;
  /** when it began (the sim's clock), for the falling star */
  at: number;
  /** how long ago it ended (it lingers a moment on the HUD) */
  endT?: number;
  ambush?: boolean;
}
export interface EvState {
  cur: WEvent | null;
  /** seconds till the next one */
  nextT: number;
  men: number[];
  duel: number[];
  master: number;
}
export const newEvents = (): EvState => ({ cur: null, nextT: 100, men: [], duel: [], master: -1 });

const DUELISTS: [number, string][] = [
  [3, '独行刀客 · 冷七'],
  [1, '女飞侠 · 柳三娘'],
  [2, '行脚武僧 · 了空'],
  [4, '退伍校尉 · 程铁山'],
  [6, '怪道人 · 青阳子'],
];
const DUEL_SAY = ['听说这一带出了个人物，我等你很久了。', '拔刀吧。输了的人，把名字留下。', '我走过七个州，还没碰上对手。', '江湖路远，打一架再走。', '你的刀快，还是我的快？'];

/** made with the world, last (after the ghosts) */
export function makeEvents(s: Sim) {
  const E = s.ev;
  const bench = (k: number, name: string) => {
    const kind = FOE_KINDS[k];
    const f = (s as any).make('sect', kind.house, name, kind.model, 5, 0, -5000) as Fighter;
    f.hp = 0;
    const a = f as any;
    a.benched = true;
    a.pooled = true;
    a.foeKind = kind;
    return f.id;
  };
  for (const k of [0, 0, 1, 3, 0, 2, 5]) E.men.push(bench(k, FOE_KINDS[k].name));
  for (const [k, name] of DUELISTS) E.duel.push(bench(k, name));
  // the old man: a townsman's body that never fights (mode 'still')
  const m = (s as any).make('sect', null, '隐世高人 · 无名老者', 'npc-oldman.glb', 60, 0, -5000) as Fighter;
  m.hp = 0;
  (m as any).benched = true;
  (m as any).pooled = true;
  (m as any).still = true;
  E.master = m.id;
}

// ================================================================ where one can happen
const near = (x: number, z: number, px: number, pz: number, r: number) => Math.hypot(x - px, z - pz) < r;
function okSpot(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < WALL_R + 45 || r > WORLD_R - 70) return false;
  const y = groundHeight(x, z);
  if (y < WATER_Y + 0.8 || y > SNOW_Y - 18) return false;
  if (near(x, z, CT_POS[0], CT_POS[1], 170) || near(x, z, TQ_POS[0], TQ_POS[1], 140)) return false;
  if (DENS.some((d) => near(x, z, d.x, d.z, DEN_R + 35))) return false;
  // flat and open all round (no cliff, no house, no water in the way)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, qx = x + Math.cos(a) * 7, qz = z + Math.sin(a) * 7;
    const qy = groundHeight(qx, qz);
    if (slopeAt(qx, qz) > 0.3 || qy < WATER_Y + 0.5 || Math.abs(qy - y) > 3.5 || inBuilding(qx, qy + 1, qz, 1)) return false;
  }
  return slopeAt(x, z) < 0.22 && !inBuilding(x, y + 1, z, 2) && !inRock(x, y + 0.3, z, 2);
}
function pickSpot(s: Sim, min: number, max: number): [number, number] | null {
  const p = s.player.pos;
  for (let k = 0; k < 60; k++) {
    const a = Math.random() * Math.PI * 2, d = min + Math.random() * (max - min);
    const x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d;
    if (okSpot(x, z)) return [x, z];
  }
  return null;
}
/** may one start now: out on the land, nothing else going on */
function quiet(s: Sim) {
  const p = s.player;
  if (p.hp <= 0 || s.indoor >= 0 || s.war.raid || s.war.hunt || s.spar || s.jh.arena || s.jh.escort || s.end.tower || s.end.ch || s.game || s.dialog >= 0) return false;
  if (s.giantFight >= 0 && s.fighters[s.giantFight]?.hp > 0) return false;
  return !s.fighters.some((f) => f.team === 'sect' && f.hp > 0 && f.aggro && Math.hypot(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]) < 40);
}

// ================================================================ calling men up
function callUp(s: Sim, id: number, name: string, level: number, x: number, z: number, hpMul: number, extra: Record<string, any> = {}) {
  const f = s.fighters[id];
  const a = f as any;
  f.name = name;
  f.level = level;
  f.maxHp = Math.round((180 + level * 55) * 0.85 * hpMul);
  f.home = [x, z];
  a.benched = false;
  a.mode = 'event';
  a.dmgMul = extra.dmgMul ?? 1;
  Object.assign(a, extra);
  (s as any).revive(f);
  f.pos = [x, groundHeight(x, z), z];
  f.aggro = false;
  return f;
}
const bench = (s: Sim, id: number) => {
  const f = s.fighters[id];
  f.hp = 0;
  f.aggro = false;
  (f as any).benched = true;
  (f as any).mode = undefined;
};
const lvlOf = (s: Sim) => Math.max(3, s.progress.level);

// ================================================================ starting one
export function startEvent(s: Sim, kind?: EvKind) {
  const E = s.ev;
  const at = pickSpot(s, 110, 240);
  if (!at) return false;
  const [x, z] = at;
  const done = (s.progress.done ??= {}) as Record<string, number>;
  const kinds: EvKind[] = ['caravan', 'duel', 'meteor', 'treasure', 'master'];
  // not the same as last time
  const k: EvKind = kind ?? kinds.filter((q) => q !== (done['ev:last'] !== undefined ? kinds[done['ev:last']] : null))[Math.floor(Math.random() * 4)];
  done['ev:last'] = kinds.indexOf(k);
  const L = lvlOf(s);
  const ev: WEvent = { kind: k, who: '', x, z, t: 330, state: 'far', ids: [], prog: 0, at: s.time };
  if (k === 'caravan') {
    ev.who = '一辆商车被山贼围了，货快被搬空了';
    const n = 3 + Math.min(3, Math.floor(L / 10));
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + 0.4, r = 4 + (j % 2) * 2.5;
      const f = callUp(s, E.men[j], '劫道的' + (s.fighters[E.men[j]] as any).foeKind.name, L + (j === 0 ? 2 : 0), x + Math.cos(a) * r, z + Math.sin(a) * r, j === 0 ? 1.6 : 1, { evLead: j === 0 });
      ev.ids.push(f.id);
    }
  } else if (k === 'duel') {
    const id = E.duel[Math.floor(Math.random() * E.duel.length)];
    const f = callUp(s, id, s.fighters[id].name, L + 3, x, z, 4.2, { elite: true, dmgMul: 1.15 });
    ev.ids.push(f.id);
    ev.who = `${f.name}在山坡上等人：「${DUEL_SAY[Math.floor(Math.random() * DUEL_SAY.length)]}」`;
  } else if (k === 'meteor') {
    ev.who = '一颗星落在了野地里，烧红的陨铁还冒着烟';
  } else if (k === 'treasure') {
    ev.who = '风里吹来半张藏宝图：宝藏就埋在这片地方';
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 14;
    ev.hx = x + Math.cos(a) * r;
    ev.hz = z + Math.sin(a) * r;
    if (!okSpot(ev.hx, ev.hz)) {
      ev.hx = x;
      ev.hz = z;
    }
    ev.ambush = Math.random() < 0.4;
  } else {
    ev.who = '路边坐着个白胡子老头，说要试试你的身手';
    const m = s.fighters[E.master];
    (m as any).benched = false;
    (s as any).revive(m);
    m.home = [x, z];
    m.pos = [x, groundHeight(x, z), z];
    (m as any).mode = 'still';
    ev.ids.push(m.id);
    ev.step = 0;
    ev.stepT = 0;
    ev.hits = 0;
  }
  E.cur = ev;
  s.toast(`江湖奇遇 · ${EV_NAME[k]}（大地图上的「奇」，紫色光柱）`);
  s.chron(`江湖奇遇：${EV_NAME[k]}。`);
  return true;
}

// ================================================================ every step
export function stepEvents(s: Sim, dt: number) {
  const E = s.ev, ev = E.cur;
  if (!ev) {
    if (!quiet(s)) return;
    E.nextT -= dt;
    if (E.nextT <= 0) {
      if (!startEvent(s)) E.nextT = 20;
    }
    return;
  }
  if (ev.state === 'won' || ev.state === 'lost') {
    ev.endT = (ev.endT ?? 0) + dt;
    if (ev.endT > 8) finish(s);
    return;
  }
  const p = s.player.pos;
  const d = Math.hypot(p[0] - ev.x, p[2] - ev.z);
  if (ev.state === 'far' && d < 45 && s.indoor < 0) ev.state = 'on';
  // it waits while you're at it; otherwise the clock runs
  if (ev.state !== 'on' || d > 70) ev.t -= dt;
  if (ev.t <= 0) return lose(s, ev, '奇遇过去了：' + (ev.kind === 'caravan' ? '山贼带着货走了。' : ev.kind === 'duel' ? '那人等不到你，走了。' : ev.kind === 'master' ? '老人不见了。' : '有人先一步把东西挖走了。'));
  if (ev.state !== 'on') return;
  if (ev.kind === 'caravan') return stepCaravan(s, ev, d, dt);
  if (ev.kind === 'duel') return stepDuel(s, ev);
  if (ev.kind === 'meteor') return stepDig(s, ev, ev.x, ev.z, 6, d, dt);
  if (ev.kind === 'treasure') return stepDig(s, ev, ev.hx!, ev.hz!, 3.5, d, dt);
  if (ev.kind === 'master') return stepMaster(s, ev, dt, d);
}
const alive = (s: Sim, ids: number[]) => ids.filter((id) => s.fighters[id].hp > 0);

function stepCaravan(s: Sim, ev: WEvent, d: number, dt: number) {
  const live = alive(s, ev.ids);
  if (!live.length) return win(s, ev);
  // they keep loading the cart till you come close; then they turn on you
  for (const id of live) if (d < 30) s.fighters[id].aggro = true;
  if (d > 30) ev.prog += dt / 90; // about 90 s to empty the cart while you stand off and watch
  if (ev.prog >= 1) lose(s, ev, '山贼把货搬空，一哄而散。');
}
function stepDuel(s: Sim, ev: WEvent) {
  const f = s.fighters[ev.ids[0]];
  if (f.hp <= 0) return win(s, ev);
  const p = s.player;
  if (p.hp <= 0) return lose(s, ev, `${f.name}收了兵器：「再练几年吧。」`);
}
/** the meteor's iron and the buried chest: stand on it, and nobody else near, and it comes up */
function stepDig(s: Sim, ev: WEvent, x: number, z: number, r: number, dMid: number, dt: number) {
  const p = s.player;
  const dd = Math.hypot(p.pos[0] - x, p.pos[2] - z);
  const live = alive(s, ev.ids);
  if (ev.kind === 'meteor' && !ev.ids.length && dMid < 40) {
    // the treasure-seekers arrive from the far side
    const L = lvlOf(s), E = s.ev;
    for (let j = 0; j < 3; j++) {
      const a = Math.atan2(ev.z - p.pos[2], ev.x - p.pos[0]) + (j - 1) * 0.5, rr = 16;
      const f = callUp(s, E.men[j + 2], '寻宝的' + (s.fighters[E.men[j + 2]] as any).foeKind.name, L + 1, ev.x + Math.cos(a) * rr, ev.z + Math.sin(a) * rr, 1.2);
      f.aggro = true;
      ev.ids.push(f.id);
    }
    s.say(ev.x, groundHeight(ev.x, ev.z) + 2.5, ev.z, '那块铁是我们的！');
  }
  const busy = live.some((id) => Math.hypot(s.fighters[id].pos[0] - p.pos[0], s.fighters[id].pos[2] - p.pos[2]) < 12);
  if (dd < r && !busy && p.hp > 0) ev.prog = Math.min(1, ev.prog + dt / (ev.kind === 'meteor' ? 4 : 3));
  if (ev.prog < 1) return;
  if (ev.kind === 'treasure' && ev.ambush && !ev.ids.length) {
    // a trap: men who were waiting for someone to dig it up
    const L = lvlOf(s), E = s.ev;
    for (let j = 0; j < 2; j++) {
      const a = s.player.yaw + Math.PI + (j - 0.5) * 0.9;
      const f = callUp(s, E.men[j], '守宝的' + (s.fighters[E.men[j]] as any).foeKind.name, L + 1, x - Math.sin(a) * 12, z - Math.cos(a) * 12, 1.2);
      f.aggro = true;
      ev.ids.push(f.id);
    }
    s.toast('箱子一开，四下里窜出人来：「等你半天了！」');
    ev.ambush = false;
    ev.prog = 0.999;
    return;
  }
  if (live.length) return; // dug, but you have to see them off first
  win(s, ev);
}
/** three palms: each lays a mark round you that lands 1.3 s later; step out of it */
function stepMaster(s: Sim, ev: WEvent, dt: number, d: number) {
  const m = s.fighters[ev.ids[0]];
  const p = s.player;
  if (d > 30) return;
  ev.stepT = (ev.stepT ?? 0) + dt;
  const step = ev.step ?? 0;
  const mark = s.teles.find((t) => t.owner === m.id);
  if (!mark) {
    if (step >= 3) return win(s, ev);
    if (ev.stepT > (step === 0 ? 2.5 : 1.6)) {
      // the next palm: round you, a little wider each time
      const T: Tele = { shape: 'circle', x: p.pos[0], z: p.pos[2], yaw: 0, r: 3 + step * 0.8, r2: 0, t: 0, wind: 1.3 - step * 0.15, color: '#c084fc', owner: m.id };
      s.teles.push(T);
      s.faceTo(m, p.pos[0], p.pos[2]);
      s.say(m.pos[0], m.pos[1] + 2.2, m.pos[2], ['第一掌！', '第二掌！', '最后一掌！'][step]);
      ev.stepT = 0;
    }
    return;
  }
  if (mark.t >= mark.wind) {
    const hit = Math.hypot(p.pos[0] - mark.x, p.pos[2] - mark.z) < mark.r;
    s.teles = s.teles.filter((t) => t !== mark);
    s.addFx({ kind: 'ring', x: mark.x, y: groundHeight(mark.x, mark.z) + 0.1, z: mark.z, max: 0.5, r: mark.r, color: '#c084fc' });
    if (hit) {
      ev.hits = (ev.hits ?? 0) + 1;
      p.hp = Math.max(1, p.hp - p.maxHp * 0.08);
      s.text(p, '中掌！', '#c084fc');
    } else s.text(p, '躲开了', '#e9d5ff');
    ev.step = step + 1;
    ev.prog = ev.step;
    ev.stepT = 0;
  }
}

// ================================================================ the ends
function reward(s: Sim, ev: WEvent) {
  const P = s.progress, L = lvlOf(s), luck = 1 + xwOf(P).luck;
  const got: [string, number][] = [];
  const el = ELS[Math.floor(Math.random() * ELS.length)];
  const grade = (g: Grade) => matId(el, g);
  let coins = 0, xp = 0;
  if (ev.kind === 'caravan') {
    coins = 60 + L * 4;
    xp = 40 + L * 12;
    got.push([grade(Math.random() < 0.3 ? 1 : 0), 2]);
  } else if (ev.kind === 'duel') {
    coins = 90 + L * 5;
    xp = 80 + L * 18;
    got.push([grade(1), 1]);
    if (Math.random() < 0.25) got.push([grade(2), 1]);
  } else if (ev.kind === 'meteor') {
    coins = 30 + L * 2;
    xp = 40 + L * 10;
    got.push(['xuan', 2 + Math.floor(Math.random() * 2)], [grade(1), 1]);
    if (Math.random() < 0.35) got.push([grade(2), 1]);
  } else if (ev.kind === 'treasure') {
    coins = 120 + L * 6 + Math.floor(Math.random() * 120);
    xp = 30 + L * 8;
    if (Math.random() < 0.5) got.push([grade(1), 1]);
  } else {
    const clean = 3 - (ev.hits ?? 0);
    coins = 20;
    xp = Math.round((60 + L * 25) * (0.5 + clean * 0.5));
  }
  coins = Math.round(coins * luck);
  xp = Math.round(xp * luck);
  earn(s, coins);
  giveXp(s, xp);
  giveMats(s, got);
  // a count, and names for the many
  const D = (P.done ??= {}) as Record<string, number>;
  D['ev:n'] = (D['ev:n'] ?? 0) + 1;
  D['ev:' + ev.kind] = (D['ev:' + ev.kind] ?? 0) + 1;
  if (D['ev:n'] === 5) addTitle(s, '奇遇不断');
  if (D['ev:n'] === 25) addTitle(s, '江湖百晓');
  if (D['ev:duel'] === 5 && ev.kind === 'duel') addTitle(s, '以武会友');
  if (ev.kind === 'master' && (ev.hits ?? 0) === 0) {
    D['ev:masterClean'] = (D['ev:masterClean'] ?? 0) + 1;
    if (D['ev:masterClean'] === 3) addTitle(s, '身轻如燕');
  }
  save(P);
  return { coins, xp, mats: got.reduce((a, [, n]) => a + n, 0) };
}
function win(s: Sim, ev: WEvent) {
  const r = reward(s, ev);
  ev.state = 'won';
  ev.endT = 0;
  const line =
    ev.kind === 'caravan' ? '商人千恩万谢，硬塞给你一包谢礼。'
    : ev.kind === 'duel' ? `${s.fighters[ev.ids[0]].name}拱手：「佩服。这江湖，记住你了。」`
    : ev.kind === 'meteor' ? '陨铁还烫手，你用布包着揣进了包袱。'
    : ev.kind === 'treasure' ? '箱子里是一串串铜钱，压在最底下的东西还闪着光。'
    : (ev.hits ?? 0) === 0 ? '老人捋着胡子笑：「三掌一掌都没沾身，好身法！」' : `老人点点头：「中了 ${ev.hits} 掌，还得练。」`;
  s.toast(`奇遇 · ${EV_NAME[ev.kind]}：${line}  铜钱 +${r.coins}，经验 +${r.xp}${r.mats ? `，材料 ${r.mats} 件` : ''}`);
  s.chron(`你${ev.kind === 'caravan' ? '从山贼手里救下了一辆商车' : ev.kind === 'duel' ? `在野外和${s.fighters[ev.ids[0]].name}比了一场，赢了` : ev.kind === 'meteor' ? '挖到了一块天外陨铁' : ev.kind === 'treasure' ? '照着残图挖出了一箱宝贝' : '接了隐世高人三掌'}。`);
}
function lose(s: Sim, ev: WEvent, why: string) {
  ev.state = 'lost';
  ev.endT = 0;
  s.toast(why);
}
/** tidy up: the men back to the bench, the old man gone, the next one some minutes off */
export function finish(s: Sim) {
  const E = s.ev, ev = E.cur;
  if (!ev) return;
  for (const id of ev.ids) bench(s, id);
  s.teles = s.teles.filter((t) => t.owner !== E.master);
  E.cur = null;
  E.nextT = 150 + Math.random() * 120;
}
/** the player fell: whatever was going on is lost */
export function eventPlayerDown(s: Sim) {
  const ev = s.ev.cur;
  if (ev && ev.state === 'on') lose(s, ev, '你倒下了，奇遇也散了。');
}
/** how far off and which way, for the HUD; treasure: warmer, colder */
export function eventLine(s: Sim) {
  const ev = s.ev.cur;
  if (!ev) return null;
  const p = s.player.pos;
  const d = Math.round(Math.hypot(p[0] - ev.x, p[2] - ev.z));
  const mins = Math.floor(ev.t / 60), secs = Math.floor(ev.t % 60);
  const clock = `${mins}:${String(secs).padStart(2, '0')}`;
  let what = ev.who;
  if (ev.state === 'won') what = '已了结';
  else if (ev.state === 'lost') what = '错过了';
  else if (ev.state === 'on') {
    const live = alive(s, ev.ids).length;
    if (ev.kind === 'caravan') what = `打退劫道的 · 还剩 ${live} 人 · 货被搬走 ${Math.round(ev.prog * 100)}%`;
    else if (ev.kind === 'duel') what = `击败${s.fighters[ev.ids[0]].name}`;
    else if (ev.kind === 'meteor') what = live ? `打退寻宝的（${live} 人），再去挖陨铁` : ev.prog > 0 ? `挖陨铁 ${Math.round(ev.prog * 100)}%` : '站到陨坑中间挖铁';
    else if (ev.kind === 'treasure') {
      const dh = Math.hypot(p[0] - ev.hx!, p[2] - ev.hz!);
      what = live ? `打退守宝的（${live} 人）` : ev.prog > 0 && dh < 3.5 ? `挖宝 ${Math.round(ev.prog * 100)}%` : dh < 3.5 ? '就在脚下！站着别动' : dh < 8 ? '很近了' : dh < 15 ? '近了' : dh < 25 ? '有点远' : '还远着呢';
    } else what = `接老人三掌：紫圈落下前走出去（${ev.step ?? 0} / 3）${ev.hits ? ` · 中了 ${ev.hits} 掌` : ''}`;
  }
  return { title: `奇遇 · ${EV_NAME[ev.kind]}`, what, dist: ev.state === 'far' || (ev.state === 'on' && d > 40) ? d : 0, clock: ev.state === 'won' || ev.state === 'lost' ? '' : clock, state: ev.state };
}
