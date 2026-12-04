// 四方玩法 (owner: each of the four lands its own play). 北境: 赛马 against three herders round eight flags on the steppe
// east of 敕勒川, 骑射 at straw targets down a lane from the saddle. 西域: 驼队护送, 康萨保's camels down 沙州南道 with a
// sandstorm and two 马匪 ambushes on the way. 南疆: 瘴林 (the swamp's air poisons you unless 解瘴丹 wards it), herbs to
// pick there and in the hills, gu nests, and 斗蛊 (a gu against a gu: bite, coil, venom) with 阿朵. 东海: pearl beds off
// the isles and the bay (dive from the water or the boat, pry the shells in time), squalls at sea that try to sink your
// boat before you make land.
// State lives on the sim (`lp`), what's kept in the save in `P.done` (herbs and nests by day, pearl beds by day, gu
// wins, firsts) and `P.gu` (your gu). Bodies and beasts are made last in the Sim (`makeLandPlay`), so no number moves.
import type { Sim } from './sim';
import type { Fighter, InputState } from './types';
import type { Animal } from './animals';
import { biomeAt, groundHeight, WATER_Y } from './world';
import { ISLES, OUTER_ROADS, SWAMP, TOWNS } from './outer';
import { DENS, DEN_R, FOE_KINDS } from './foes';
import { addTitle, bag, done, earn, giveXp } from './play';
import { addRep } from './rep';
import { endEscort, startEscort } from './jianghu';
import { save } from './progress';
import { mt, rideMul, sailBlocked, sailing, shoreNear } from './mounts';
import { kitOf } from './kit';

const RUN = 6.8;
const hash = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const flat = (x: number, z: number, d = 3, lim = 1.2) => {
  const y = groundHeight(x, z);
  return [[d, 0], [-d, 0], [0, d], [0, -d]].every(([a, b]) => Math.abs(groundHeight(x + a, z + b) - y) < lim);
};
const noDen = (x: number, z: number, pad = 30) => DENS.every((d) => Math.hypot(d.x - x, d.z - z) > DEN_R + pad);

// ---------------------------------------------------------------- the places (worked out once)
export interface Course {
  /** the flags in order (the first is the start and the finish) */
  flags: [number, number][];
  /** the line the herders ride, every few metres, and its length */
  line: [number, number][];
  len: number;
}
export interface Lane {
  a: [number, number];
  dir: [number, number];
  targets: [number, number][];
}
export interface Spot {
  id: string;
  x: number;
  z: number;
  kind: string;
}
let PLACES: { course: Course; lane: Lane; caravan: [number, number][]; herbs: Spot[]; nests: Spot[]; beds: Spot[] } | null = null;
export function lpPlaces() {
  if (PLACES) return PLACES;
  const N = TOWNS.north;
  // 赛马: an oval of eight flags on open steppe, every stretch between them gentle
  let course: Course | null = null;
  for (let k = 0; k < 60 && !course; k++) {
    const cx = N.x + 180 + (hash(k, 1) - 0.5) * 360, cz = N.z + 60 + (hash(k, 2) - 0.5) * 260;
    const rx = 170, rz = 115, rot = hash(k, 3) * Math.PI;
    const flags: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      const lx = Math.cos(t) * rx * (0.9 + hash(k, i) * 0.2), lz = Math.sin(t) * rz * (0.9 + hash(i, k) * 0.2);
      flags.push([cx + lx * Math.cos(rot) - lz * Math.sin(rot), cz + lx * Math.sin(rot) + lz * Math.cos(rot)]);
    }
    const line = smoothLoop(flags);
    let good = true;
    for (let i = 1; i < line.length && good; i++) {
      const [x, z] = line[i], [px, pz] = line[i - 1];
      const g = groundHeight(x, z);
      if (g < WATER_Y + 0.6 || Math.abs(g - groundHeight(px, pz)) / Math.max(1, Math.hypot(x - px, z - pz)) > 0.35 || !noDen(x, z, 20) || Math.hypot(x - N.x, z - N.z) < N.pad + 15) good = false;
    }
    if (good) course = { flags, line, len: lineLen(line, true) };
  }
  if (!course) {
    const flags: [number, number][] = [];
    for (let i = 0; i < 8; i++) flags.push([N.x + 240 + Math.cos((i / 8) * 6.283) * 150, N.z + 80 + Math.sin((i / 8) * 6.283) * 100]);
    const line = smoothLoop(flags);
    course = { flags, line, len: lineLen(line, true) };
  }
  // 骑射: a straight lane of 480 m, targets either side
  let lane: Lane | null = null;
  for (let k = 0; k < 80 && !lane; k++) {
    const ax = N.x - 260 + (hash(k, 7) - 0.5) * 300, az = N.z + 40 + (hash(k, 8) - 0.5) * 240;
    const t = hash(k, 9) * Math.PI * 2, dir: [number, number] = [Math.sin(t), Math.cos(t)];
    let good = true;
    for (let d = 0; d <= 500 && good; d += 6) {
      const x = ax + dir[0] * d, z = az + dir[1] * d;
      const g = groundHeight(x, z);
      if (g < WATER_Y + 0.6 || !flat(x, z, 4, 1.4) || !noDen(x, z, 20) || Math.hypot(x - N.x, z - N.z) < N.pad + 15) good = false;
    }
    if (good) {
      const targets: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const side = i % 2 ? 1 : -1, off = 13 + hash(i, k) * 7, along = 45 + i * 44;
        targets.push([ax + dir[0] * along + dir[1] * side * off, az + dir[1] * along - dir[0] * side * off]);
      }
      lane = { a: [ax, az], dir, targets };
    }
  }
  lane ??= { a: [N.x - 300, N.z + 60], dir: [1, 0], targets: Array.from({ length: 10 }, (_, i) => [N.x - 255 + i * 44, N.z + 60 + (i % 2 ? 15 : -15)] as [number, number]) };
  // 驼队: 沙州南道 from 月泉镇 to where it meets 苗岭西道
  const road = OUTER_ROADS.find((r) => r.name === '沙州南道')!.pts;
  const caravan: [number, number][] = [];
  let acc = 0;
  caravan.push(road[0]);
  for (let i = 1; i < road.length; i++) {
    acc += Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]);
    if (acc >= 28 || i === road.length - 1) {
      caravan.push(road[i]);
      acc = 0;
    }
  }
  // 瘴林 and the hills round 银溪寨: herbs; gu nests in the swamp
  const herbs: Spot[] = [], nests: Spot[] = [];
  const HERB_KINDS = ['qiye', 'jinxian', 'lingzhi', 'longdan'];
  const S = TOWNS.south;
  for (let k = 0, n = 0; k < 6000 && n < 16; k++) {
    const inSwamp = n < 10;
    const a = hash(k, 21) * 6.283, r = Math.sqrt(hash(k, 22)) * (inSwamp ? SWAMP.r * 0.9 : 380);
    const x = (inSwamp ? SWAMP.x : S.x) + Math.cos(a) * r, z = (inSwamp ? SWAMP.z : S.z) + Math.sin(a) * r;
    if (groundHeight(x, z) < WATER_Y + 0.25 || !flat(x, z, 1.5, 0.8) || !noDen(x, z, 15) || (!inSwamp && Math.hypot(x - S.x, z - S.z) < S.pad + 20)) continue;
    if (herbs.some((h) => Math.hypot(h.x - x, h.z - z) < 28)) continue;
    herbs.push({ id: 'h' + n, x, z, kind: HERB_KINDS[n % 4] });
    n++;
  }
  for (let k = 0, n = 0; k < 6000 && n < 6; k++) {
    const a = hash(k, 31) * 6.283, r = Math.sqrt(hash(k, 32)) * SWAMP.r * 0.85;
    const x = SWAMP.x + Math.cos(a) * r, z = SWAMP.z + Math.sin(a) * r;
    if (groundHeight(x, z) < WATER_Y + 0.25 || !flat(x, z, 1.5, 0.8) || !noDen(x, z, 15)) continue;
    if ([...herbs, ...nests].some((h) => Math.hypot(h.x - x, h.z - z) < 22)) continue;
    nests.push({ id: 'n' + n, x, z, kind: 'nest' });
    n++;
  }
  // pearl beds: off each isle and in the bay south of 望潮镇, in water you can swim and dive
  const beds: Spot[] = [];
  const E = TOWNS.east;
  const around: [number, number, number, number][] = [...ISLES.slice(0, 4).map((s) => [s.x, s.z, s.r + 12, s.r + 70] as [number, number, number, number]), [E.x + 160, E.z + 160, 40, 240]];
  around.forEach(([cx, cz, r0, r1], ai) => {
    for (let k = 0, n = 0; k < 400 && n < (ai === 4 ? 2 : 1); k++) {
      const a = hash(k + ai * 100, 41) * 6.283, r = r0 + hash(k + ai * 100, 42) * (r1 - r0);
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const g = groundHeight(x, z);
      if (g > WATER_Y - 2.2 || g < WATER_Y - 9) continue;
      if (beds.some((b) => Math.hypot(b.x - x, b.z - z) < 40)) continue;
      beds.push({ id: 'b' + beds.length, x, z, kind: 'bed' });
      n++;
    }
  });
  PLACES = { course, lane, caravan, herbs, nests, beds };
  return PLACES;
}
function smoothLoop(pts: [number, number][]) {
  const out: [number, number][] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < 10; k++) {
      const t = k / 10, t2 = t * t, t3 = t2 * t;
      const c = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
const lineLen = (L: [number, number][], loop = false) => {
  let n = 0;
  for (let i = 1; i < L.length; i++) n += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  if (loop) n += Math.hypot(L[0][0] - L[L.length - 1][0], L[0][1] - L[L.length - 1][1]);
  return n;
};
/** a point a distance along a closed line, with its heading */
function along(L: [number, number][], d: number): [number, number, number] {
  const n = L.length;
  for (let i = 0; i < n * 2; i++) {
    const a = L[i % n], b = L[(i + 1) % n];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= seg) {
      const t = seg ? d / seg : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
    }
    d -= seg;
  }
  return [L[0][0], L[0][1], 0];
}

// ---------------------------------------------------------------- items
export const HERBS: Record<string, string> = { qiye: '七叶一枝花', jinxian: '金线莲', lingzhi: '灵芝', longdan: '龙胆草' };
export const PEARLS = ['pearl', 'bigpearl', 'nanzhu'];
export const GU_KINDS = {
  jincan: { name: '金蚕蛊', hp: 30, atk: 7, best: 0 },
  bishe: { name: '碧蛇蛊', hp: 34, atk: 6, best: 1 },
  chiwu: { name: '赤蜈蛊', hp: 26, atk: 8, best: 2 },
  yuchan: { name: '玉蟾蛊', hp: 38, atk: 5, best: -1 },
} as const;
export type GuKind = keyof typeof GU_KINDS;
export const GU_MOVES = ['撕咬', '缠绕', '喷毒'] as const;
/** what each move beats: bite beats coil, coil beats venom, venom beats bite */
const BEATS = [1, 2, 0];
const TELLS = ['它弓起了身子，颚张开了', '它把身子盘成了一圈', '它颚边渗出了绿液'];
export const GU_FOES: { name: string; kind: GuKind; lv: number }[] = [
  { name: '寨童 · 阿牛的碧蛇', kind: 'bishe', lv: 1 },
  { name: '阿朵的金蚕', kind: 'jincan', lv: 2 },
  { name: '吴婆的玉蟾', kind: 'yuchan', lv: 4 },
  { name: '蛊神坛巫师的赤蜈', kind: 'chiwu', lv: 6 },
  { name: '蛊母座下 · 黑苗的金蚕', kind: 'jincan', lv: 9 },
];
export interface Gu {
  kind: GuKind;
  lv: number;
}
export const guList = (P: any): Gu[] => (P.gu ??= []);
export const guStats = (g: Gu) => {
  const k = GU_KINDS[g.kind];
  return { hp: Math.round(k.hp * (1 + 0.1 * (g.lv - 1))), atk: k.atk * (1 + 0.08 * (g.lv - 1)) };
};

// ---------------------------------------------------------------- the state
export interface LP {
  /** herders and their horses (benched), the caravan's camels, the 马匪 */
  riders: number[];
  rhorses: number[];
  camels: number[];
  bandits: number[];
  race: null | { state: 'count' | 'run' | 'end'; t: number; next: number; s: number[]; place: number; finish: number[]; v0: number; loaner: boolean; endT: number; lap: number };
  arch: null | { t: number; up: boolean[]; hits: number; shots: number; cool: number; prev: boolean; loaner: boolean; endT: number; over: boolean };
  caravan: null | { storm: number; stormDone: boolean; ambush: number; crumbs: [number, number][]; farT: number };
  /** the sandstorm (0 .. 1) and the swamp's air (0 .. 100) */
  sand: number;
  zhang: number;
  zhangTick: number;
  storm: null | { t: number; flood: number; wind: [number, number] };
  stormT: number;
  gudou: null | { foe: number; mine: number; hp: [number, number]; max: [number, number]; tell: string; foeMove: number; log: string[]; over: '' | 'won' | 'lost' };
  dive: null | { bed: string; breath: number; max: number; got: string[]; left: number };
}
export const lp = (s: Sim) => (s as any).lp as LP;
/** the herders, their horses, the caravan's camels and the 马匪 for the ambushes: benched till needed (Sim constructor, last) */
export function makeLandPlay(s: Sim) {
  const S = s as any;
  const L: LP = { riders: [], rhorses: [], camels: [], bandits: [], race: null, arch: null, caravan: null, sand: 0, zhang: 0, zhangTick: 0, storm: null, stormT: 150 + Math.random() * 120, gudou: null, dive: null };
  const beast = (kind: 'horse' | 'camel') => {
    const a: Animal = { id: s.animals.length, kind, x: 0, y: -999, z: 0, yaw: 0, speed: 0, home: [0, 0], herd: -1, state: 'graze', t: 99, goal: [0, 0], say: '', sayT: 0, cool: 0 };
    (a as any).away = true;
    (a as any).scripted = true;
    s.animals.push(a);
    return a.id;
  };
  for (const name of ['牧民骑手 · 巴特尔', '牧民骑手 · 其木格', '牧民骑手 · 苏和']) {
    const f = S.make('npc', null, name, 'npc-herder.glb', 12, 0, -5000) as Fighter;
    const a = f as any;
    a.scripted = true;
    a.rider = true;
    a.away = true;
    f.st.invuln = 1e9;
    L.riders.push(f.id);
    L.rhorses.push(beast('horse'));
  }
  L.rhorses.push(beast('horse')); // the one lent to you
  for (let k = 0; k < 2; k++) L.camels.push(beast('camel'));
  const kind = FOE_KINDS[8];
  for (let k = 0; k < 6; k++) {
    const f = S.make('sect', kind.house, '马匪', kind.model, 1, 0, -5000) as Fighter;
    const a = f as any;
    f.hp = 0;
    a.benched = true;
    a.pooled = true;
    a.foeKind = kind;
    L.bandits.push(f.id);
  }
  S.lp = L;
  // jianghu.ts tells a tagged escort's arrival through this (no import loop)
  S.escortArrived = escortArrived;
}
const hide = (s: Sim, id: number) => {
  const f = s.fighters[id] as any;
  f.away = true;
  f.pos = [0, -5000, 0];
};
const hideBeast = (a: Animal) => {
  (a as any).away = true;
  a.y = -999;
  a.speed = 0;
};
/** the player's horse for the bout: their own if they're on it, else the lent one */
function mountUp(s: Sim): boolean {
  const L = lp(s), p = s.player;
  if (s.riding >= 0) return false;
  const a = s.animals[L.rhorses[3]];
  (a as any).away = false;
  a.x = p.pos[0];
  a.z = p.pos[2];
  a.y = groundHeight(a.x, a.z);
  (a as any).ridden = true;
  s.riding = a.id;
  return true;
}
function getDown(s: Sim, loaner: boolean) {
  const L = lp(s), a = s.animals[L.rhorses[3]];
  if (!loaner) return;
  if (s.riding === a.id) {
    (a as any).ridden = false;
    s.riding = -1;
  }
  hideBeast(a);
}
const busy = (s: Sim) => !!(lp(s).race || lp(s).arch || lp(s).caravan || s.jh.escort || s.war.raid);

// ---------------------------------------------------------------- 北境: 赛马
export function startRace(s: Sim) {
  const L = lp(s), P = s.progress;
  if (busy(s)) return s.toast('你手上还有事没办完。');
  if ((P.coins ?? 0) < 50) return s.toast('报名要 50 文。');
  P.coins! -= 50;
  const { course } = lpPlaces();
  const p = s.player;
  const [sx, sz, h] = along(course.line, 0);
  p.pos = [sx, groundHeight(sx, sz), sz];
  p.vel = [0, 0, 0];
  p.yaw = h;
  const loaner = mountUp(s);
  const v0 = RUN * rideMul(s, s.animals[s.riding]);
  L.race = { state: 'count', t: 0, next: 1, s: [0, 0, 0], place: 0, finish: [], v0, loaner, endT: 0, lap: 0 };
  L.riders.forEach((id, i) => {
    const f = s.fighters[id] as any;
    f.away = false;
    f.hp = f.maxHp;
    s.animals[L.rhorses[i]] && ((s.animals[L.rhorses[i]] as any).away = false);
  });
  placeRiders(s);
  s.toast('赛马！跟着红旗跑一圈，八面旗按顺序过。三、二、一……');
  save(P);
}
function placeRiders(s: Sim) {
  const L = lp(s), R = L.race!, { course } = lpPlaces();
  L.riders.forEach((id, i) => {
    const f = s.fighters[id];
    const [x, z, h] = along(course.line, Math.max(0, R.s[i]) % course.len);
    const off = (i - 1) * 3.2 + 1.5;
    const ox = x + Math.cos(h) * off, oz = z - Math.sin(h) * off;
    f.pos = [ox, groundHeight(ox, oz), oz];
    f.yaw = h;
    const a = s.animals[L.rhorses[i]];
    a.x = ox;
    a.z = oz;
    a.y = f.pos[1];
    a.yaw = h;
  });
}
function stepRace(s: Sim, dt: number) {
  const L = lp(s), R = L.race!, p = s.player, { course } = lpPlaces();
  R.t += dt;
  if (R.state === 'count') {
    const [sx, sz, h] = along(course.line, 0);
    p.pos[0] = sx;
    p.pos[2] = sz;
    p.vel = [0, 0, 0];
    p.yaw = h;
    if (R.t >= 3) {
      R.state = 'run';
      R.t = 0;
      s.toast('跑！');
    }
    L.riders.forEach((_, i) => (s.animals[L.rhorses[i]].speed = 0));
    return;
  }
  if (R.state === 'end') {
    R.endT -= dt;
    if (R.endT <= 0) endRace(s);
    return;
  }
  // the herders: each its own pace, easing off when far ahead, pushing when behind
  const me = playerAlong(s);
  L.riders.forEach((id, i) => {
    if (R.finish.includes(i + 1)) return;
    let v = R.v0 * [0.91, 0.97, 1.02][i] * (1 + 0.05 * Math.sin(R.t * 0.35 + i * 2));
    const gap = R.s[i] - me;
    if (gap > 60) v *= 0.93;
    if (gap < -80) v *= 1.06;
    R.s[i] += v * dt;
    s.animals[L.rhorses[i]].speed = v;
    if (R.s[i] >= course.len) R.finish.push(i + 1);
  });
  placeRiders(s);
  // you: the flags in order
  const [fx, fz] = course.flags[R.next % 8];
  if (Math.hypot(p.pos[0] - fx, p.pos[2] - fz) < 11) {
    if (R.next === 8) R.finish.push(0);
    else {
      R.next++;
      s.say(fx, groundHeight(fx, fz) + 4, fz, `第 ${R.next - 1} 旗`);
    }
  }
  if (R.finish.includes(0)) {
    const place = R.finish.indexOf(0) + 1;
    R.place = place;
    R.state = 'end';
    R.endT = 4;
    const pay = [0, 300, 100, 40, 10][place];
    earn(s, pay, `赛马第 ${place} 名！得 ${pay} 文`);
    if (place === 1) {
      addRep(s, 'north', 20, '赛马夺魁');
      addTitle(s, '草原飞骑');
      s.chron('你在敕勒川的赛马会上拔了头筹。');
    } else addRep(s, 'north', 6);
    return;
  }
  // off the horse, too far off the course or fallen: out of the race
  if (s.riding < 0 || p.hp <= 0 || Math.hypot(p.pos[0] - fx, p.pos[2] - fz) > 420) {
    s.toast('你退出了赛马。');
    endRace(s);
  } else if (R.finish.length >= 3 && R.t > 0) {
    // the herders are all in: you're last, but finish it anyway
  }
}
/** how far round the course you are (for the places) */
function playerAlong(s: Sim) {
  const R = lp(s).race!, { course } = lpPlaces(), p = s.player;
  const seg = course.len / 8;
  const [fx, fz] = course.flags[R.next % 8];
  return (R.next - 1) * seg + Math.max(0, seg - Math.hypot(p.pos[0] - fx, p.pos[2] - fz));
}
export function racePlace(s: Sim) {
  const R = lp(s).race;
  if (!R) return 0;
  if (R.place) return R.place;
  const me = playerAlong(s);
  return 1 + R.s.filter((v, i) => R.finish.includes(i + 1) || v > me).length;
}
function endRace(s: Sim) {
  const L = lp(s), R = L.race;
  if (!R) return;
  L.riders.forEach((id, i) => {
    hide(s, id);
    hideBeast(s.animals[L.rhorses[i]]);
  });
  getDown(s, R.loaner);
  L.race = null;
}

// ---------------------------------------------------------------- 北境: 骑射
export function startArchery(s: Sim) {
  const L = lp(s), P = s.progress;
  if (busy(s)) return s.toast('你手上还有事没办完。');
  if ((P.coins ?? 0) < 30) return s.toast('射一场要 30 文。');
  P.coins! -= 30;
  const { lane } = lpPlaces(), p = s.player;
  p.pos = [lane.a[0], groundHeight(lane.a[0], lane.a[1]), lane.a[1]];
  p.vel = [0, 0, 0];
  p.yaw = Math.atan2(lane.dir[0], lane.dir[1]);
  const loaner = mountUp(s);
  L.arch = { t: 0, up: lane.targets.map(() => true), hits: 0, shots: 0, cool: 0, prev: false, loaner, endT: 0, over: false };
  s.toast('骑射！策马沿着靶道跑，按攻击放箭（离靶子越近越准），七十五秒。');
  save(P);
}
function stepArchery(s: Sim, dt: number, inp: InputState | null) {
  const L = lp(s), A = L.arch!, p = s.player, { lane } = lpPlaces();
  if (A.over) {
    A.endT -= dt;
    if (A.endT <= 0) {
      getDown(s, A.loaner);
      L.arch = null;
    }
    return;
  }
  A.t += dt;
  A.cool -= dt;
  const press = !!inp?.attack && !A.prev;
  A.prev = !!inp?.attack;
  if (press && A.cool <= 0 && s.riding >= 0) {
    A.cool = 0.55;
    A.shots++;
    // the nearest standing target in front (within 75 degrees of where you face)
    let best = -1, bd = 40;
    lane.targets.forEach(([x, z], i) => {
      if (!A.up[i]) return;
      const dx = x - p.pos[0], dz = z - p.pos[2], d = Math.hypot(dx, dz);
      const off = Math.abs(((Math.atan2(dx, dz) - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (d < bd && off < 1.3) {
        bd = d;
        best = i;
      }
    });
    const eye: [number, number, number] = [p.pos[0], p.pos[1] + 2.6, p.pos[2]];
    if (best >= 0) {
      const [x, z] = lane.targets[best];
      const chance = bd < 20 ? 0.95 : 0.95 - ((bd - 20) / 20) * 0.45;
      const hit = Math.random() < chance;
      const ty = groundHeight(x, z) + 1.6;
      s.vfx('tracer', eye, hit ? [x, ty, z] : [x + (Math.random() - 0.5) * 3, ty + 1.5, z + (Math.random() - 0.5) * 3], '#f5e6c8');
      if (hit) {
        A.up[best] = false;
        A.hits++;
        s.say(x, ty + 1.5, z, '中！');
      } else s.say(x, ty + 1.5, z, '偏了');
    } else s.vfx('tracer', eye, [eye[0] + Math.sin(p.yaw) * 30, eye[1] + 2, eye[2] + Math.cos(p.yaw) * 30], '#f5e6c8');
  }
  const along = (p.pos[0] - lane.a[0]) * lane.dir[0] + (p.pos[2] - lane.a[1]) * lane.dir[1];
  if (A.t >= 75 || along > 520 || A.up.every((u) => !u) || s.riding < 0 || p.hp <= 0) {
    A.over = true;
    A.endT = 3;
    const n = A.hits;
    if (n >= 10) {
      earn(s, 200, '十箭十中！得 200 文');
      addRep(s, 'north', 15, '百步穿杨');
      addTitle(s, '百步穿杨');
      s.chron('你在敕勒川骑射，十靶全中。');
    } else if (n >= 6) {
      earn(s, 80, `中了 ${n} 靶，得 80 文`);
      addRep(s, 'north', 8);
    } else earn(s, 20, `中了 ${n} 靶，得 20 文`);
  }
}

// ---------------------------------------------------------------- 西域: 驼队护送
export function startCaravan(s: Sim) {
  const L = lp(s);
  if (busy(s)) return s.toast('你手上还有事没办完。');
  const path = lpPlaces().caravan;
  startEscort(s, { name: '驼夫 · 阿里', model: 'npc-farmer.glb', path, hello: '驼铃一响就走！这一路马匪多，全靠你了。', tag: 'caravan', noAmbush: true });
  L.caravan = { storm: 0, stormDone: false, ambush: 0, crumbs: [], farT: 0 };
  L.camels.forEach((id) => {
    const a = s.animals[id];
    (a as any).away = false;
    a.x = path[0][0];
    a.z = path[0][1];
    a.y = groundHeight(a.x, a.z);
  });
  s.toast('康萨保的驼队要去南边，跟着驼夫阿里走（沙州南道）。到了地方才算数。');
}
function stepCaravan(s: Sim, dt: number) {
  const L = lp(s), C = L.caravan!, E = s.jh.escort, p = s.player;
  if (!E || E.tag !== 'caravan') {
    endCaravan(s);
    return;
  }
  const lead = s.fighters[s.jh.escortId];
  // the camels walk in his steps
  const last = C.crumbs[C.crumbs.length - 1];
  if (!last || Math.hypot(lead.pos[0] - last[0], lead.pos[2] - last[1]) > 0.6) C.crumbs.push([lead.pos[0], lead.pos[2]]);
  if (C.crumbs.length > 60) C.crumbs.shift();
  L.camels.forEach((id, i) => {
    const a = s.animals[id];
    const back = Math.min(C.crumbs.length - 1, (i + 1) * 6);
    const [tx, tz] = C.crumbs[C.crumbs.length - 1 - back] ?? [lead.pos[0], lead.pos[2]];
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    const v = Math.min(d / Math.max(dt, 1e-3), 5);
    if (d > 0.05) {
      a.x += (dx / d) * v * dt;
      a.z += (dz / d) * v * dt;
      a.yaw = Math.atan2(dx, dz);
    }
    a.y = groundHeight(a.x, a.z);
    a.speed = d > 0.2 ? v : 0;
  });
  const frac = E.k / Math.max(1, E.path.length - 1);
  // the sandstorm, about two fifths along: the air goes brown, everyone slows
  if (!C.stormDone && frac > 0.38 && !C.storm) {
    C.storm = 45;
    s.toast('起沙暴了！看不清路，跟紧驼队！');
    s.say(lead.pos[0], lead.pos[1] + 2.2, lead.pos[2], '沙暴来了！别走散！');
  }
  if (C.storm > 0) {
    C.storm -= dt;
    if (C.storm <= 0) {
      C.stormDone = true;
      s.toast('沙暴过去了。');
    }
  }
  L.sand += ((C.storm > 0 ? 1 : 0) - L.sand) * Math.min(1, dt * 0.6);
  // 马匪 twice: a third and two thirds along, from the side ahead
  const want = frac > 0.66 ? 2 : frac > 0.3 ? 1 : 0;
  if (C.ambush < want) {
    C.ambush++;
    const yaw = lead.yaw;
    L.bandits.slice((C.ambush - 1) * 3, C.ambush * 3).forEach((id, j) => {
      const side = j === 1 ? -1 : 1;
      const x = lead.pos[0] + Math.sin(yaw) * 22 + Math.cos(yaw) * side * (14 + j * 3), z = lead.pos[2] + Math.cos(yaw) * 22 - Math.sin(yaw) * side * (14 + j * 3);
      const f = s.fighters[id], a = f as any;
      f.name = j === 2 && C.ambush === 2 ? '马匪头目' : '马匪';
      f.level = Math.max(8, s.progress.level);
      f.maxHp = Math.round((180 + f.level * 55) * (j === 2 && C.ambush === 2 ? 1.3 : 0.85));
      f.home = [x, z];
      a.benched = false;
      a.mode = 'hunt';
      (s as any).revive(f);
      f.pos = [x, groundHeight(x, z), z];
      f.aggro = true;
    });
    s.toast(C.ambush === 1 ? '沙丘后面冲出一伙马匪！' : '马匪头目带人杀来了！护住驼队！');
  }
  // left behind far: the caravan won't wait forever
  if (Math.hypot(p.pos[0] - lead.pos[0], p.pos[2] - lead.pos[2]) > 300) {
    C.farT += dt;
    if (C.farT > 20) {
      s.toast('你离驼队太远，阿里只好带着驼队回了月泉镇。');
      endEscort(s);
      endCaravan(s);
    }
  } else C.farT = 0;
}
/** jianghu.ts calls this when a tagged escort arrives */
export function escortArrived(s: Sim, tag: string) {
  if (tag !== 'caravan') return;
  earn(s, 260, '驼队平安到了！康萨保付你 260 文');
  (s as any).payGuests?.(300, 180, '驼队'); // 联机: the party's share
  addRep(s, 'west', 25, '护送驼队');
  bag(s.progress).grapewine = (bag(s.progress).grapewine ?? 0) + 1;
  s.toast('阿里塞给你一壶葡萄美酒（在包袱里）。');
  const D = done(s.progress);
  if (!D.caravanOnce) {
    D.caravanOnce = 1;
    addTitle(s, '驼铃知己');
    s.chron('你护送康萨保的驼队穿过了沙暴和马匪。');
  }
  endCaravan(s);
}
function endCaravan(s: Sim) {
  const L = lp(s);
  L.caravan = null;
  L.camels.forEach((id) => hideBeast(s.animals[id]));
  for (const id of L.bandits) {
    const f = s.fighters[id] as any;
    if (f.hp > 0 && Math.hypot(f.pos[0] - s.player.pos[0], f.pos[2] - s.player.pos[2]) > 60) {
      f.hp = 0;
      f.benched = true;
    }
  }
}

// ---------------------------------------------------------------- 南疆: 瘴林, herbs, gu
export const inSwamp = (x: number, z: number) => Math.hypot(x - SWAMP.x, z - SWAMP.z) < SWAMP.r;
function stepSwamp(s: Sim, dt: number) {
  const L = lp(s), p = s.player;
  const inside = s.indoor < 0 && p.hp > 0 && inSwamp(p.pos[0], p.pos[2]);
  if (inside && s.buffs.zhang <= 0) {
    const before = L.zhang;
    L.zhang = Math.min(100, L.zhang + dt * 3.5);
    if (before < 50 && L.zhang >= 50) s.toast('瘴气越来越重，头昏眼花……（吴婆的解瘴丹能挡）');
    if (L.zhang >= 100) {
      // the swamp's air eats at you, but never takes the last of you
      L.zhangTick -= dt;
      if (L.zhangTick <= 0) {
        L.zhangTick = 1;
        const bite = p.maxHp * 0.025;
        if (p.hp - bite > p.maxHp * 0.15) {
          p.hp -= bite;
          s.text(p, `-${Math.round(bite)} 瘴毒`, '#8fd16a');
        }
      }
    }
  } else L.zhang = Math.max(0, L.zhang - dt * (s.buffs.zhang > 0 ? 30 : 12));
}
export function herbNear(s: Sim): Spot | null {
  if (s.indoor >= 0) return null;
  const D = done(s.progress), p = s.player.pos;
  for (const h of lpPlaces().herbs) if (D['lh:' + h.id] !== s.clock.day + 1 && Math.hypot(h.x - p[0], h.z - p[2]) < 2.4) return h;
  return null;
}
export function pickHerb(s: Sim, h: Spot) {
  const D = done(s.progress);
  D['lh:' + h.id] = s.clock.day + 1;
  bag(s.progress)[h.kind] = (bag(s.progress)[h.kind] ?? 0) + 1;
  s.toast(`采到一株${HERBS[h.kind]}（吴婆和御医都收）`);
  addRep(s, 'south', 2);
  giveXp(s, 20 + s.progress.level * 2);
  save(s.progress);
}
export function nestNear(s: Sim): Spot | null {
  if (s.indoor >= 0) return null;
  const D = done(s.progress), p = s.player.pos;
  for (const n of lpPlaces().nests) if (D['ln:' + n.id] !== s.clock.day + 1 && Math.hypot(n.x - p[0], n.z - p[2]) < 2.4) return n;
  return null;
}
export function catchGu(s: Sim, n: Spot) {
  const G = guList(s.progress);
  if (G.length >= 6) return s.toast('蛊罐满了（最多六只）。');
  done(s.progress)['ln:' + n.id] = s.clock.day + 1;
  const r = Math.random();
  const kind: GuKind = r < 0.32 ? 'bishe' : r < 0.62 ? 'chiwu' : r < 0.88 ? 'jincan' : 'yuchan';
  G.push({ kind, lv: 1 });
  s.toast(`捉到一只${GU_KINDS[kind].name}！（找阿朵斗蛊）`);
  save(s.progress);
}
export function giveFirstGu(s: Sim) {
  const D = done(s.progress);
  if (D.guGift) return;
  D.guGift = 1;
  guList(s.progress).push({ kind: 'jincan', lv: 1 });
  s.toast('阿朵送你一只金蚕蛊：“好好养它，它会认你。”');
  save(s.progress);
}
export function startGudou(s: Sim, foe: number, mine: number) {
  const L = lp(s), G = guList(s.progress);
  const me = G[mine], F = GU_FOES[foe];
  if (!me || !F) return;
  const a = guStats(me), b = guStats({ kind: F.kind, lv: F.lv });
  L.gudou = { foe, mine, hp: [a.hp, b.hp], max: [a.hp, b.hp], tell: '', foeMove: 0, log: [`${GU_KINDS[me.kind].name}对上了${F.name}！`], over: '' };
  nextTell(s);
}
function nextTell(s: Sim) {
  const g = lp(s).gudou!, F = GU_FOES[g.foe];
  const best = GU_KINDS[F.kind].best;
  const r = Math.random();
  g.foeMove = best >= 0 ? (r < 0.5 ? best : r < 0.75 ? (best + 1) % 3 : (best + 2) % 3) : Math.floor(r * 3);
  // the tell is true two times in three
  g.tell = Math.random() < 0.66 ? TELLS[g.foeMove] : TELLS[(g.foeMove + 1 + Math.floor(Math.random() * 2)) % 3];
}
/** one round of 斗蛊: you pick a move */
export function guRound(s: Sim, move: number) {
  const g = lp(s).gudou;
  if (!g || g.over) return;
  const me = guList(s.progress)[g.mine], F = GU_FOES[g.foe];
  const sa = guStats(me), sb = guStats({ kind: F.kind, lv: F.lv });
  const fm = g.foeMove;
  const bonus = (kind: GuKind, m: number) => (GU_KINDS[kind].best === m ? 1.3 : 1);
  let dA = 0, dB = 0; // damage you deal, damage you take
  if (move === fm) {
    dA = sa.atk * 0.5 * bonus(me.kind, move);
    dB = sb.atk * 0.5 * bonus(F.kind, fm);
  } else if (BEATS[move] === fm) dA = sa.atk * bonus(me.kind, move);
  else dB = sb.atk * bonus(F.kind, fm);
  g.hp[1] = Math.max(0, g.hp[1] - dA);
  g.hp[0] = Math.max(0, g.hp[0] - dB);
  if (me.kind === 'yuchan') g.hp[0] = Math.min(g.max[0], g.hp[0] + 3 * (1 + 0.1 * (me.lv - 1)));
  if (F.kind === 'yuchan') g.hp[1] = Math.min(g.max[1], g.hp[1] + 3 * (1 + 0.1 * (F.lv - 1)));
  g.log.unshift(`你：${GU_MOVES[move]} · 对面：${GU_MOVES[fm]} → ${dA && !dB ? `你的蛊咬中了（-${Math.round(dA)}）` : dB && !dA ? `你的蛊吃了亏（-${Math.round(dB)}）` : `两败俱伤（-${Math.round(dA)} / -${Math.round(dB)}）`}`);
  g.log = g.log.slice(0, 5);
  if (g.hp[1] <= 0 || g.hp[0] <= 0) {
    const won = g.hp[1] <= 0 && g.hp[0] > 0;
    g.over = won ? 'won' : 'lost';
    if (won) {
      const D = done(s.progress);
      earn(s, 40 * (g.foe + 1), `赢了${F.name}，得 ${40 * (g.foe + 1)} 文`);
      addRep(s, 'south', 6 + 2 * g.foe);
      if (me.lv < 10) me.lv++;
      D['gu:rank'] = Math.max(D['gu:rank'] ?? 0, g.foe + 1);
      if (g.foe === GU_FOES.length - 1 && !D.guKing) {
        D.guKing = 1;
        addTitle(s, '蛊王');
        s.chron('你的蛊斗赢了蛊母座下的黑苗。银溪寨的人叫你蛊王。');
      }
      g.log.unshift(`赢了！${GU_KINDS[me.kind].name}长到了 ${me.lv} 级。`);
    } else g.log.unshift('输了。你的蛊缩回了罐子里，养养再来。');
    save(s.progress);
    return;
  }
  nextTell(s);
}

// ---------------------------------------------------------------- 东海: pearls, squalls
export function bedNear(s: Sim): Spot | null {
  if (s.indoor >= 0) return null;
  const p = s.player.pos;
  if (!(s.player as any).swim && !sailing(s)) return null;
  for (const b of lpPlaces().beds) if (Math.hypot(b.x - p[0], b.z - p[2]) < 7) return b;
  return null;
}
export const shellsLeft = (s: Sim, b: Spot) => 3 - (done(s.progress)['pb:' + b.id + ':' + s.clock.day] ?? 0);
export function startDive(s: Sim, b: Spot) {
  const L = lp(s);
  const left = shellsLeft(s, b);
  if (left <= 0) return s.toast('这片珠床今天采空了，明天再来。');
  const max = bag(s.progress).bishui ? 36 : 12;
  L.dive = { bed: b.id, breath: max, max, got: [], left };
  s.game = { kind: 'dive' } as any;
}
/** the pry: hit is whether the needle stopped in the mark */
export function divePry(s: Sim, hit: boolean) {
  const L = lp(s), D = L.dive;
  if (!D || D.left <= 0) return;
  if (!hit) {
    D.breath -= 2;
    return;
  }
  D.left--;
  const r = Math.random();
  const id = r < 0.05 ? 'nanzhu' : r < 0.22 ? 'bigpearl' : 'pearl';
  D.got.push(id);
  bag(s.progress)[id] = (bag(s.progress)[id] ?? 0) + 1;
  const k = 'pb:' + D.bed + ':' + s.clock.day;
  done(s.progress)[k] = (done(s.progress)[k] ?? 0) + 1;
  save(s.progress);
}
export function diveEnd(s: Sim) {
  const L = lp(s), D = L.dive;
  if (!D) return;
  L.dive = null;
  s.game = null;
  if (D.got.length) {
    addRep(s, 'east', 2 * D.got.length);
    giveXp(s, 30 * D.got.length);
    s.toast(`浮上水面：采到 ${D.got.length} 颗珠子（阿蚌和陈三伯收）`);
  } else s.toast('一口气用完了，什么也没撬开。');
}
function stepStorm(s: Sim, dt: number) {
  const L = lp(s), p = s.player;
  const atSea = sailing(s) && groundHeight(p.pos[0], p.pos[2]) < WATER_Y - 4;
  if (!L.storm) {
    if (!atSea) return;
    L.stormT -= dt * (s.weather.kind === 'storm' ? 3 : 1);
    if (L.stormT > 0) return;
    const a = Math.random() * Math.PI * 2;
    L.storm = { t: 0, flood: 0, wind: [Math.sin(a), Math.cos(a)] };
    s.weather.prev = s.weather.kind;
    s.weather.prevAmt = s.weather.amt;
    s.weather.kind = 'storm';
    s.weather.amt = 0;
    s.weather.left = Math.max(s.weather.left, 2400);
    s.toast('海上起风暴了！浪头打进船里，赶紧找地方靠岸！');
    return;
  }
  const St = L.storm;
  St.t += dt;
  if (!sailing(s)) {
    // ashore (or out of the boat): made it
    if (St.flood < 100 && p.hp > 0) {
      earn(s, 80, '你冲过了风暴，平安靠了岸！得 80 文');
      addRep(s, 'east', 10, '踏浪');
      const D = done(s.progress);
      if (!D.stormOnce) {
        D.stormOnce = 1;
        addTitle(s, '踏浪');
        s.chron('你驾着小船从海上的风暴里闯了回来。');
      }
    }
    L.storm = null;
    L.stormT = 200 + Math.random() * 160;
    return;
  }
  // the wind shoves the boat; the sea comes in over the side
  const nx = p.pos[0] + St.wind[0] * 2.6 * dt, nz = p.pos[2] + St.wind[1] * 2.6 * dt;
  if (!sailBlocked(nx, nz)) {
    p.pos[0] = nx;
    p.pos[2] = nz;
  }
  St.flood = Math.min(100, St.flood + dt * 1.15);
  if (St.flood >= 100) {
    // she goes over: you're in the water, the fishermen will tow what's left home
    const m = (s as any).mt;
    m.sailing = false;
    p.pos[1] = WATER_Y - 0.6;
    L.storm = null;
    L.stormT = 240 + Math.random() * 160;
    m.boat.x = 1e9; // towed home by mounts.ts when you're far (put it out of reach now)
    s.toast('船被浪打翻了！你落进了海里。渔家会把船拖回码头。');
    s.chron('你的小船在海上的风暴里翻了。');
  }
}

// ---------------------------------------------------------------- the step
export function stepLandPlay(s: Sim, dt: number, inp: InputState | null) {
  const L = lp(s);
  if (!L) return;
  if (L.race) stepRace(s, dt);
  if (L.arch) stepArchery(s, dt, inp);
  if (L.caravan) stepCaravan(s, dt);
  else L.sand = Math.max(0, L.sand - dt * 0.5);
  stepSwamp(s, dt);
  stepStorm(s, dt);
  // a dive is held only while you're there
  if (L.dive && (s.game as any)?.kind !== 'dive') L.dive = null;
}
/** the HUD's line for what's under way */
export function lpLine(s: Sim): { title: string; what: string; extra?: string; bar?: number } | null {
  const L = lp(s);
  if (!L) return null;
  if (L.race) {
    const R = L.race;
    if (R.state === 'count') return { title: '赛马', what: `${Math.max(1, 3 - Math.floor(R.t))}……` };
    if (R.state === 'end') return { title: '赛马', what: `第 ${R.place} 名` };
    return { title: '赛马', what: `第 ${Math.min(8, R.next)} 面旗 · 现在第 ${racePlace(s)} 名`, extra: `${Math.floor(R.t)} 秒 · 跟着红旗` };
  }
  if (L.arch) {
    const A = L.arch;
    return { title: '骑射', what: `中 ${A.hits} / 10 靶`, extra: A.over ? '结束' : `还剩 ${Math.max(0, Math.ceil(75 - A.t))} 秒 · 按攻击放箭` };
  }
  if (L.caravan && s.jh.escort) {
    const E = s.jh.escort;
    const left = Math.round(((E.path.length - 1 - E.k) * 28) / 10) * 10;
    return { title: '驼队护送', what: E.waiting ? '去找驼夫阿里' : `离目的地约 ${left} 米`, extra: L.caravan.storm > 0 ? '沙暴！跟紧驼队' : undefined };
  }
  if (L.storm) return { title: '海上风暴', what: '找地方靠岸（F 上岸）', bar: L.storm.flood, extra: `船里进水 ${Math.round(L.storm.flood)}%` };
  if (L.zhang > 1) return { title: '瘴气', what: L.zhang >= 100 ? '中了瘴毒！快出林子或吃解瘴丹' : '林子里的瘴气在往身上钻', bar: L.zhang };
  return null;
}
export { kitOf };
