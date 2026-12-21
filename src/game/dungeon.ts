// 副本 at work (layout in dungeonLayout.ts, drawn by render/Dungeons.tsx). A run starts when you step in and is
// forgotten when you leave (or fall): chamber by chamber, each one's men are called up as you enter it, its trap runs
// while you're in it, and its gate opens when it's done. Traps: spike rows rising in turn, darts across the corridor,
// pressure plates in the mural's order (wrong: a volley), quicksand that drags and bites, two levers, a crank against
// rising water, falling crates, poison mist, gu eggs that burst into swarms, braziers, a poison pool. The boss guards
// the chest: a full haul once a day (coins, the land's 精 and 极, the first time a 宝物 for the book and a title).
import type { Sim } from './sim';
import type { Fighter } from './types';
import { DUNGEONS, chamberAt, gateZ, dgById, type DgSpec } from './dungeonLayout';
import { ROOMS, type Room } from './interiors';
import { FOE_KINDS } from './foes';
import { addTitle, done, earn, giveXp } from './play';
import { addRep } from './rep';
import { giveMats, scavWeapon } from './forge';
import { save } from './progress';

export interface DgRun {
  id: string;
  room: number;
  t: number;
  reached: number;
  cleared: boolean[];
  spawned: boolean[];
  order: number[];
  step: number;
  levers: boolean[];
  crank: number;
  crankCool: number;
  water: number;
  eggs: number[];
  braziers: boolean[];
  chest: boolean;
  hurt: Record<number, number>;
  crates: { x: number; z: number; t: number }[];
  crateT: number;
  swarms: { x: number; z: number; t: number }[];
  swing: number;
  volley: number;
  sandT: number;
}
const GLYPH = ['日', '月', '星', '辰'];
export const plateGlyph = (r: DgRun, i: number) => GLYPH[i];
interface DgState {
  run: DgRun | null;
  men: Record<string, number[]>;
}
export const DG = (s: Sim): DgState => ((s as any).dg ??= { run: null, men: {} });
export const dgRun = (s: Sim): DgRun | null => DG(s).run;
const roomOf = (id: string) => ROOMS.find((r) => r.theme === id) as Room;

/** the men of every dungeon, benched in their rooms (Sim constructor, last) */
export function makeDungeons(s: Sim) {
  const S = s as any, st = DG(s);
  const guard = FOE_KINDS.find((k) => k.model === 'guard.glb') ?? FOE_KINDS[0];
  for (const D of DUNGEONS) {
    const R = roomOf(D.id);
    st.men[D.id] = D.men.map((m) => {
      const kind = m.kind < 0 ? guard : FOE_KINDS[m.kind];
      const f = S.make('sect', kind.house, m.name, kind.model, 10, R.ox, R.oz) as Fighter;
      const a = f as any;
      f.hp = 0;
      a.benched = true;
      a.pooled = true;
      a.foeKind = kind;
      return f.id;
    });
  }
}
function begin(s: Sim, D: DgSpec, R: Room) {
  const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  DG(s).run = {
    id: D.id, room: R.id, t: 0, reached: -1, cleared: [false, false, false, false], spawned: [false, false, false, false], order, step: 0,
    levers: (D.levers ?? []).map(() => false), crank: 0, crankCool: 0, water: 0, eggs: (D.eggs ?? []).map(() => 3), braziers: (D.braziers ?? []).map(() => false),
    chest: false, hurt: {}, crates: [], crateT: 2, swarms: [], swing: 0, volley: 0, sandT: 0,
  };
  const D0 = done(s.progress);
  if (!D0['dg:seen:' + D.id]) {
    D0['dg:seen:' + D.id] = 1;
    s.pushNote({ title: `副本 · ${D.name}`, text: `${D.intro}\n\n四间石室，一间一道门：做完一间，下一道门才开。最里面有守着宝箱的人。每天头一回打通，宝箱里的东西最多。` });
  }
}
function end(s: Sim) {
  const st = DG(s), run = st.run;
  if (!run) return;
  for (const id of st.men[run.id] ?? []) {
    const f = s.fighters[id] as any;
    f.hp = 0;
    f.benched = true;
  }
  st.run = null;
}
/** call up a chamber's men */
function spawn(s: Sim, D: DgSpec, R: Room, k: number) {
  const run = dgRun(s)!, ids = DG(s).men[D.id];
  const lvl = Math.max(18, s.progress.level) + 2;
  const foes = D.chambers[k].foes ?? [];
  foes.forEach((mi, j) => {
    const m = D.men[mi], f = s.fighters[ids[mi]], a = f as any;
    const lx = foes.length > 1 ? -5 + (10 * j) / (foes.length - 1) : 0;
    const lz = gateZ(k) + 7;
    const x = R.ox + lx, z = R.oz + lz;
    f.level = lvl + (m.boss ? 4 : m.elite ? 2 : 0);
    f.maxHp = Math.round((180 + f.level * 55) * (m.boss ? 6 : m.elite ? 2.2 : 0.95));
    f.home = [x, z];
    a.benched = false;
    a.mode = 'tower';
    a.roomId = R.id;
    a.boss = !!m.boss;
    a.elite = !!m.elite;
    (s as any).revive(f);
    f.pos = [x, 0, z];
    f.aggro = true;
    s.faceTo(f, s.player.pos[0], s.player.pos[2]);
    if (m.boss) s.text(f, f.name, '#fca5a5');
  });
  run.spawned[k] = true;
}
const alive = (s: Sim, D: DgSpec, k: number) => (D.chambers[k].foes ?? []).some((mi) => s.fighters[DG(s).men[D.id][mi]].hp > 0);
/** a blow from a trap (never takes the last of you; a cooldown per body) */
function trapHit(s: Sim, f: Fighter, frac: number, label: string, cool = 1) {
  const run = dgRun(s)!;
  if ((run.hurt[f.id] ?? 0) > run.t || f.hp <= 0) return;
  run.hurt[f.id] = run.t + cool;
  const n = f.maxHp * frac;
  f.hp = Math.max(f === s.player ? 1 : 0, f.hp - n);
  s.text(f, `-${Math.round(n)} ${label}`, '#fca5a5');
}
/** the fighters on your side inside (you and the companions with you) */
const ours = (s: Sim, R: Room) => s.fighters.filter((f) => (f === s.player || f.team === 'ally') && f.hp > 0 && Math.abs(f.pos[0] - R.ox) < R.w / 2 + 1 && Math.abs(f.pos[2] - R.oz) < R.d / 2 + 1);

export function stepDungeon(s: Sim, dt: number) {
  const st = DG(s);
  const R = s.indoor >= 0 ? ROOMS[s.indoor] : null;
  const D = R ? dgById(R.theme) : undefined;
  if (!R || !D || s.player.hp <= 0) {
    if (st.run) end(s);
    return;
  }
  if (!st.run || st.run.room !== R.id) {
    end(s);
    begin(s, D, R);
  }
  const run = st.run!, p = s.player;
  run.t += dt;
  const lx = p.pos[0] - R.ox, lz = p.pos[2] - R.oz;
  const k = chamberAt(lz);
  if (k > run.reached) {
    run.reached = k;
    s.toast(`${D.name} · ${D.chambers[k].name}：${D.chambers[k].how}`);
  }
  if (!run.spawned[k] && D.chambers[k].foes && D.chambers[k].goal !== 'levers' && D.chambers[k].goal !== 'braziers') spawn(s, D, R, k);
  // the gates: closed until the chamber before is done; nobody walks through a closed one
  for (const f of s.fighters) if (f.hp > 0 && !(f as any).benched) pushGates(run, R, f);
  const mine = ours(s, R);
  const inCh = (f: Fighter, c: number) => chamberAt(f.pos[2] - R.oz) === c;
  // ---- the traps, by dungeon
  if (D.id === 'tomb') {
    // 机关廊: spike rows rising in turn across the width
    for (const [z0, z1] of D.spikes ?? [])
      for (const f of mine) {
        const fz = f.pos[2] - R.oz, fx = f.pos[0] - R.ox;
        if (fz < z0 || fz > z1) continue;
        if (spikeUp(run.t, fx, z0)) trapHit(s, f, 0.07, '地刺');
      }
    // darts across the corridor
    for (const [i, z] of (D.darts ?? []).entries()) {
      const dx = dartX(run.t, i);
      if (dx === null) continue;
      for (const f of mine) if (Math.abs(f.pos[2] - R.oz - z) < 0.7 && Math.abs(f.pos[0] - R.ox - dx) < 0.8) trapHit(s, f, 0.06, '暗箭', 0.8);
    }
    // the plates: the mural's order
    if (!run.cleared[1] && k === 1) {
      (D.plates ?? []).forEach(([px, pz], i) => {
        if (!mine.some((f) => Math.hypot(f.pos[0] - R.ox - px, f.pos[2] - R.oz - pz) < 1.1) || run.order.indexOf(i) < run.step) return;
        if (run.order[run.step] === i) {
          run.step++;
          s.say(R.ox + px, 1.5, R.oz + pz, GLYPH[i]);
          if (run.step >= 4) clear(s, D, 1);
        } else if (run.volley <= run.t) {
          run.volley = run.t + 2;
          run.step = 0;
          s.toast('踩错了！两边墙里射出一排箭。');
          for (const f of mine) trapHit(s, f, 0.09, '乱箭', 0.2);
        }
      });
    }
    // 流沙池: the sand drags at your feet and, if you linger, bites
    let sunk = false;
    for (const [px, pz, pr] of D.pits ?? [])
      for (const f of mine)
        if (Math.hypot(f.pos[0] - R.ox - px, f.pos[2] - R.oz - pz) < pr) {
          f.pos[0] -= f.vel[0] * dt * 0.62;
          f.pos[2] -= f.vel[2] * dt * 0.62;
          if (f === p) sunk = true;
        }
    run.sandT = sunk ? run.sandT + dt : 0;
    if (run.sandT > 1.5) trapHit(s, p, 0.03, '流沙', 0.6);
  }
  if (D.id === 'wreck') {
    // 炮舱: the sea comes in until the crank's turned thrice
    if (k === 1 && !run.cleared[1]) run.water = Math.min(1.8, run.water + dt * 0.045);
    else if (run.cleared[1]) run.water = Math.max(0, run.water - dt * 0.3);
    if (run.water > 1.25) for (const f of mine) if (inCh(f, 1)) trapHit(s, f, 0.03, '呛水');
    run.crankCool -= dt;
    // 货舱: crates come down where you stand (a mark first)
    if (k === 2 && !run.cleared[2]) {
      run.crateT -= dt;
      if (run.crateT <= 0) {
        run.crateT = 2.4;
        for (let j = 0; j < 2; j++) run.crates.push({ x: Math.max(-10, Math.min(10, lx + (Math.random() - 0.5) * 6)), z: Math.max(-23, Math.min(-1, lz + (Math.random() - 0.5) * 6)), t: 1.3 });
      }
    }
    for (const c of run.crates) {
      c.t -= dt;
      if (c.t <= 0 && c.t > -dt * 1.5) for (const f of mine) if (Math.hypot(f.pos[0] - R.ox - c.x, f.pos[2] - R.oz - c.z) < 1.4) trapHit(s, f, 0.1, '砸中', 0.3);
    }
    run.crates = run.crates.filter((c) => c.t > -1.2);
  }
  if (D.id === 'gucave') {
    // 蛊道: the mist, unless 解瘴丹 wards you
    if (k === 0 && s.buffs.zhang <= 0) for (const f of mine) if (inCh(f, 0) && f.hp > f.maxHp * 0.2) trapHit(s, f, 0.012, '瘴毒', 1);
    // 卵室: your swings break the eggs; each bursts into a swarm
    // (each body's own swing timer kept beside the trap cooldowns, under its negative number)
    for (const sw of mine) {
    const swung = (sw.act === 'attack' || sw.act === 'cast') && sw.actT < 0.12;
    if (swung && (run.hurt[-sw.id - 1] ?? 0) <= run.t) {
      run.hurt[-sw.id - 1] = run.t + 0.3;
      const sx = sw.pos[0] - R.ox, sz = sw.pos[2] - R.oz;
      (D.eggs ?? []).forEach(([ex, ez], i) => {
        if (run.eggs[i] <= 0 || Math.hypot(sx - ex, sz - ez) > 3) return;
        run.eggs[i]--;
        s.say(R.ox + ex, 2, R.oz + ez, run.eggs[i] > 0 ? '咔' : '破了！');
        if (run.eggs[i] <= 0) {
          run.swarms.push({ x: ex, z: ez, t: 6 });
          if (run.eggs.every((h) => h <= 0)) clear(s, D, 1);
        }
      });
    }
    }
    for (const w of run.swarms) {
      w.t -= dt;
      for (const f of mine) if (Math.hypot(f.pos[0] - R.ox - w.x, f.pos[2] - R.oz - w.z) < 2.8) trapHit(s, f, 0.02, '蛊噬', 0.5);
    }
    run.swarms = run.swarms.filter((w) => w.t > 0);
    // 蛊池: the pool burns
    if (D.pool) {
      const [px, pz, pr] = D.pool;
      for (const f of mine) if (Math.hypot(f.pos[0] - R.ox - px, f.pos[2] - R.oz - pz) < pr) trapHit(s, f, 0.04, '毒水', 1);
    }
  }
  // ---- what's done
  for (let c = 0; c < 4; c++) {
    if (run.cleared[c] || !run.spawned[c]) continue;
    const g = D.chambers[c].goal;
    if ((g === 'kill' || g === 'boss') && !alive(s, D, c)) clear(s, D, c);
  }
}
function clear(s: Sim, D: DgSpec, c: number) {
  const run = dgRun(s)!;
  if (run.cleared[c]) return;
  run.cleared[c] = true;
  if (c < 3) s.toast(`${D.chambers[c].name}过了：前面的石门开了。`);
  else {
    s.toast(`打倒了${D.men[D.men.length - 1].name.split(' · ').pop()}！去开最里面的宝箱。`);
    s.chron(`你打通了${D.name}。`);
  }
  giveXp(s, 80 + s.progress.level * 6);
}
/** a closed gate pushes a body back to the side it stands on */
export function pushGates(run: DgRun, R: Room, f: Fighter) {
  const fx = f.pos[0] - R.ox, fz = f.pos[2] - R.oz;
  if (Math.abs(fx) > R.w / 2 + 1 || Math.abs(fz) > R.d / 2 + 1) return;
  for (let g = 0; g < 3; g++) {
    if (run.cleared[g]) continue;
    const gz = gateZ(g);
    if (Math.abs(fx) < 2.4 && Math.abs(fz - gz) < 0.75) f.pos[2] = R.oz + gz + (fz >= gz ? 0.75 : -0.75);
  }
}
export const spikeUp = (t: number, fx: number, row: number) => {
  const tile = Math.floor((fx + 11) / 3.67);
  return (t * 0.7 + tile * 0.16 + row * 0.07) % 1 < 0.42;
};
/** a dart's x on line i (it crosses in 0.7 s every 2.4 s), or null between darts */
export const dartX = (t: number, i: number) => {
  const ph = (t + i * 1.2) % 2.4;
  return ph < 0.7 ? -11 + (ph / 0.7) * 22 * (i % 2 ? -1 : 1) + (i % 2 ? 22 : 0) : null;
};

// ---- what F does in a dungeon
export type DgTouch = { kind: 'dglever' | 'dgcrank' | 'dgfire' | 'dgchest' | 'dgexit'; id: number; label: string; d: number };
export function dgTouch(s: Sim, p: Fighter = s.player): DgTouch | null {
  const run = dgRun(s);
  if (!run) return null;
  const R = ROOMS[run.room], D = dgById(run.id)!;
  const lx = p.pos[0] - R.ox, lz = p.pos[2] - R.oz;
  const near = (x: number, z: number, r = 1.8) => Math.hypot(lx - x, lz - z) < r;
  for (const [i, [x, z]] of (D.levers ?? []).entries()) if (!run.levers[i] && near(x, z)) return { kind: 'dglever', id: i, label: '扳动机关', d: 1 };
  if (D.crank && !run.cleared[1] && near(D.crank[0], D.crank[1], 2)) return { kind: 'dgcrank', id: 0, label: `转绞盘（${run.crank} / 3）`, d: 1 };
  for (const [i, [x, z]] of (D.braziers ?? []).entries()) if (!run.braziers[i] && near(x, z)) return { kind: 'dgfire', id: i, label: '点亮火盆', d: 1 };
  if (run.cleared[3] && !run.chest && near(D.chest[0], D.chest[1], 2.2)) return { kind: 'dgchest', id: 0, label: '打开宝箱', d: 1 };
  if (run.cleared[3] && near(D.exit[0], D.exit[1], 2)) return { kind: 'dgexit', id: 0, label: '顺着绳子爬出去', d: 1 };
  return null;
}
export function dgDo(s: Sim, t: DgTouch) {
  const run = dgRun(s);
  if (!run) return;
  const R = ROOMS[run.room], D = dgById(run.id)!;
  switch (t.kind) {
    case 'dglever':
      run.levers[t.id] = true;
      s.toast(run.levers.every(Boolean) ? '两个机关都扳下了：石门轰隆隆地升起来。' : '咔嚓一声，墙里有什么东西动了。另一边还有一个。');
      if (!run.spawned[2]) {
        spawn(s, D, R, 2);
        s.toast('墙边的石棺打开了：守陵卫走了出来！');
      }
      if (run.levers.every(Boolean)) clear(s, D, 2);
      return;
    case 'dgcrank':
      if (run.crankCool > 0) return;
      run.crankCool = 1.2;
      run.crank++;
      run.water = Math.max(0, run.water - 0.55);
      if (run.crank >= 3) clear(s, D, 1);
      else s.toast(`绞盘转了一圈，舱门升起一截（${run.crank} / 3）`);
      return;
    case 'dgfire':
      run.braziers[t.id] = true;
      if (!run.spawned[2]) spawn(s, D, R, 2);
      s.toast(run.braziers.every(Boolean) ? '两盆火都点着了：蛊虫退回了洞壁里，石门开了。' : '火盆烧起来，蛊虫往后退了。还有一盆。');
      if (run.braziers.every(Boolean)) clear(s, D, 2);
      return;
    case 'dgchest':
      openDgChest(s, D);
      return;
    case 'dgexit':
      s.leaveRoom();
      return;
  }
}
function openDgChest(s: Sim, D: DgSpec) {
  const run = dgRun(s)!, P = s.progress, Dn = done(P);
  run.chest = true;
  const today = s.clock.day + 1;
  const full = Dn['dg:day:' + D.id] !== today;
  const first = !Dn['dg:first:' + D.id];
  if (full) {
    Dn['dg:day:' + D.id] = today;
    earn(s, 300 + P.level * 15, `${D.name}的宝箱`);
    (s as any).payGuests?.(400 + P.level * 20, 200 + P.level * 10, D.name); // 联机: the party's share
    giveMats(s, [[`${D.el}_r`, 3], [`${D.el}_x`, first ? 2 : 1]]);
    scavWeapon(s, 3); // the day's haul has a good weapon in it (白银 or 黄金)
    addRep(s, D.land, first ? 30 : 10, D.name);
  } else {
    earn(s, 60, '宝箱里只剩些零碎（今天已经打开过了）');
    giveMats(s, [[`${D.el}_c`, 2]]);
  }
  if (first) {
    Dn['dg:first:' + D.id] = 1;
    ((P as any).ex ??= { fog: '', seen: {}, rw: {} }).seen['t:' + D.curio[0]] = today;
    s.toast(`宝箱里有一件「${D.curio[1]}」（收进图鉴）`);
    addTitle(s, D.title);
    s.chron(`你从${D.name}里带出了${D.curio[1]}。`);
  }
  save(P);
}
/** the HUD's line */
export function dgLine(s: Sim): { title: string; what: string; extra?: string; bar?: number } | null {
  const run = dgRun(s);
  if (!run) return null;
  const D = dgById(run.id)!;
  const k = Math.max(0, run.reached), c = D.chambers[k];
  if (run.cleared[3]) return { title: D.name, what: run.chest ? '顺着最里头的绳子爬出去，或者原路走回门口' : '打开最里面的宝箱' };
  let extra: string | undefined;
  if (c.goal === 'plates') extra = `壁画：${run.order.map((i) => GLYPH[i]).join(' → ')} · 已踩 ${run.step} / 4`;
  if (c.goal === 'levers') extra = `机关 ${run.levers.filter(Boolean).length} / 2`;
  if (c.goal === 'crank') extra = `绞盘 ${run.crank} / 3 · 水深 ${run.water.toFixed(1)} 米`;
  if (c.goal === 'eggs') extra = `蛊卵还剩 ${run.eggs.filter((h) => h > 0).length} 个`;
  if (c.goal === 'braziers') extra = `火盆 ${run.braziers.filter(Boolean).length} / 2`;
  return { title: `${D.name} · ${c.name}`, what: run.cleared[k] ? '这间过了，往里走' : c.how, extra, bar: c.goal === 'crank' ? (run.water / 1.8) * 100 : undefined };
}
export const DGS = DUNGEONS;
