// 千机巨像 (天工阙's last hall, twin.ts runs the rest). A bronze colossus in a round hall: six pillars to hide behind,
// a ring of floor round the rim that turns (faster each phase). Its blows, each shown first on the floor:
//   巨锤: a hammer on where you're going (a red circle); it stands open a moment after.
//   千臂横扫: a sweep of its arms in front of it.
//   光柱扫射: it charges, then sweeps a beam across the hall: only a pillar's shadow (or a roll through) saves you, and
//       the beam wears the pillars down till they crumble.
//   回旋锯: saw blades that fly out and bounce off the rim and the pillars.
//   锁定重压: it locks on one of you (a circle that follows) and leaps onto them. The other strikes its back three
//       times and it loses its footing (and kneels a while).
//   双核: its chest opens on two cores, 阳 on one side, 阴 on the other. Each must be struck by the other seal, both
//       within two seconds of each other: it overloads and kneels (blows do far more). Miss the window and the
//       cores burst round it. In the last phase the cores trade colours halfway through.
// Three lamps of life: each time one of you goes down one burns out; with none left the hall starts the fight again.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { ROOMS, type Room } from './interiors';
import type { Tele } from './giants';
import { GIANTS, makeGiant } from './giants';
import { ARENA, PILLARS, VESTIBULE, POL_COL, POL_NAME, other, type Pol } from './twinLayout';
import { TW, party, twBossDown, type TwRun } from './twin';

const G = (f: Fighter) => (f as any).giant;
const BODY_R = () => GIANTS.qianji.bodyR;
type Act =
  | { k: 'hammer' | 'sweep' | 'nova'; t: number; wind: number; mk: Tele[] }
  | { k: 'beam'; t: number; wind: number; a0: number; a1: number; dur: number; passes: number; mk: Tele[] }
  | { k: 'saws'; t: number; wind: number; dirs: number[]; mk: Tele[] }
  | { k: 'lock'; t: number; wind: number; tgt: number; back: number; mk: Tele[]; to?: [number, number]; from?: [number, number] }
  | { k: 'cores'; t: number; wind: number; mk: Tele[] };
export interface BossState {
  awake: boolean;
  dead: boolean;
  phase: number;
  cd: number;
  act: Act | null;
  kneel: number;
  open: number;
  coresT: number;
  cores: { pol: Pol; t: number; hitL: number; hitR: number; swapped: boolean } | null;
  /** the beam now: angle, how far it reaches (room-local from the colossus), on/off */
  beam: { a: number; len: number; on: boolean } | null;
  saws: { x: number; z: number; vx: number; vz: number; b: number; t: number; spin: number }[];
  pillars: number[];
  roarT: number;
  phaseSeen: number;
}
const B = (run: TwRun): BossState => run.b;

export function makeBoss(s: Sim, R: Room): number {
  const S = s as any;
  const x = R.ox + ARENA.x, z = R.oz + ARENA.z - 3;
  const f = S.make('sect', 'quanshi', '千机巨像', 'giant-qianji.glb', 24, x, z) as Fighter;
  makeGiant(s, f, 'qianji');
  const a = f as any;
  f.hp = 0;
  a.benched = true;
  a.pooled = true;
  a.tw = { boss: true };
  a.room = R.id;
  f.home = [x, z];
  return f.id;
}
/** put it back as it was (the run ended, or the fight starts again) */
export function bossRevive(s: Sim, bench: boolean) {
  const st = TW(s), f = s.fighters[st.boss];
  if (!f) return;
  const a = f as any;
  s.teles = s.teles.filter((m) => m.owner !== f.id);
  const g = G(f);
  if (g) Object.assign(g, { phase: 1, move: null, cd: 2, open: 0, awake: false });
  if (bench) {
    f.hp = 0;
    a.benched = true;
    if (s.giantFight === f.id) s.giantFight = -1;
    return;
  }
  const L0 = Math.max(20, s.progress.level) + 4;
  f.level = L0;
  f.maxHp = f.hp = Math.round((180 + L0 * 55) * 15);
  a.benched = false;
  f.respawn = undefined;
  const [x, z] = f.home!;
  f.pos = [x, 0, z];
  f.vel = [0, 0, 0];
  f.yaw = 0; // facing the door (+z)
  f.st.invuln = 0;
  s.setAct(f, 'idle', 0, 'idle');
}
function fresh(): BossState {
  return { awake: false, dead: false, phase: 1, cd: 2.4, act: null, kneel: 0, open: 0, coresT: 13, cores: null, beam: null, saws: [], pillars: PILLARS.map(() => 2.4), roarT: 0, phaseSeen: 1 };
}
const tele = (s: Sim, f: Fighter, shape: Tele['shape'], x: number, z: number, yaw: number, r: number, r2: number, wind: number, color = '#ff7a2a'): Tele => {
  const T: Tele = { shape, x, z, yaw, r, r2, t: 0, wind, color, owner: f.id };
  s.teles.push(T);
  return T;
};
const fwdOf = (f: Fighter): [number, number] => [-Math.sin(f.yaw), -Math.cos(f.yaw)];
/** a share of someone's life, the way the giants hit (you take three quarters of it) */
function strike(s: Sim, f: Fighter, o: Fighter, share: number, opt: { knock?: number; launch?: number; fromX?: number; fromZ?: number; color?: string }) {
  if (o.st.invuln > 0 || o.act === 'dodge') {
    s.text(o, '闪', '#e5e7eb');
    return;
  }
  const k = o.team === 'player' || (o as any).remote ? 0.75 : 0.55;
  s.hit(f, o, o.maxHp * share * k, { noScale: true, knock: opt.knock, launch: opt.launch, down: opt.launch ? 0.9 : undefined, heavy: true, fromX: opt.fromX ?? f.pos[0], fromZ: opt.fromZ ?? f.pos[2], color: opt.color ?? '#ffb36a' });
}
const local = (R: Room, f: Fighter): [number, number] => [f.pos[0] - R.ox, f.pos[2] - R.oz];

// ================================================================ every frame (from twin.ts stepTwin)
export function bossStep(s: Sim, R: Room, run: TwRun, us: Fighter[], dt: number) {
  run.b ??= fresh();
  const b = B(run), f = s.fighters[run.boss];
  if (!f) return;
  // awake when one of you comes into the ring
  if (!b.awake && !b.dead && us.some((o) => o.hp > 0 && o.pos[2] - R.oz < ARENA.z + ARENA.r - 0.5)) {
    bossRevive(s, false);
    Object.assign(b, fresh(), { awake: true, pillars: b.pillars });
    G(f).awake = true;
    s.giantFight = f.id;
    s.shake(0.9, f.pos[0], f.pos[2]);
    s.vfx('dustPuff', [f.pos[0], 0.4, f.pos[2]], 40, 4, 4, 1.6, '#a8a090');
    s.vfx('motes', 'gear', 'burst', [f.pos[0], 6, f.pos[2]], 24, { r: 3, v: 6, size: 0.5 });
    s.vfx('haze', 'ring', [f.pos[0], 0.3, f.pos[2]], 14, 0.9, 1.2);
    s.toast('千机巨像醒了：躲进柱子后面挡光柱；它露出双核时，两人从左右两边用相反的印同时打');
    s.text(f, '千机巨像', '#ffcf7a');
  }
  if (!b.awake || b.dead) {
    // the hall's floor still turns, slowly
    run.ringA += 0.06 * dt;
    return;
  }
  if (f.hp <= 0) {
    b.dead = true;
    b.act = null;
    b.cores = null;
    b.beam = null;
    b.saws = [];
    s.teles = s.teles.filter((m) => m.owner !== f.id);
    s.giantFight = -1;
    G(f).move = null;
    G(f).open = 0;
    const [x, z] = [f.pos[0], f.pos[2]];
    s.shake(1.4, x, z);
    s.vfx('ultimateImpact', [x, 0.2, z]);
    s.vfx('motes', 'gear', 'burst', [x, 5, z], 40, { r: 3, v: 9, size: 0.6 });
    s.vfx('rocks', [x, 0.5, z], 40, 10, 0.3);
    s.vfx('haze', 'sphere', [x, 4, z], 12, 0.8, 1.5);
    twBossDown(s);
    return;
  }
  // the ring of floor at the rim turns, carrying whoever stands on it
  const ringW = [0.12, 0.22, 0.34][b.phase - 1];
  run.ringA += ringW * dt;
  const cx = R.ox + ARENA.x, cz = R.oz + ARENA.z;
  for (const o of s.fighters) {
    if ((o as any).benched || o.hp <= 0 || Math.abs(o.pos[1]) > 0.35 || o.id === run.boss) continue;
    const dx = o.pos[0] - cx, dz = o.pos[2] - cz, d = Math.hypot(dx, dz);
    if (Math.abs(o.pos[0] - R.ox) > R.w / 2 + 1 || Math.abs(o.pos[2] - R.oz) > R.d / 2 + 1) continue;
    if (d > ARENA.ring0 && d < ARENA.r) {
      const a = ringW * dt, c = Math.cos(a), si = Math.sin(a);
      o.pos[0] = cx + dx * c - dz * si;
      o.pos[2] = cz + dx * si + dz * c;
    }
    // the round wall (the vestibule opens to the north) and the pillars
    const lz = o.pos[2] - R.oz;
    if (lz < ARENA.z + ARENA.r * 0.55 && d > ARENA.r - 0.4) {
      o.pos[0] = cx + (dx / d) * (ARENA.r - 0.4);
      o.pos[2] = cz + (dz / d) * (ARENA.r - 0.4);
    }
    PILLARS.forEach((P, k) => {
      if (b.pillars[k] <= 0) return;
      const px = R.ox + P.x, pz = R.oz + P.z, ex = o.pos[0] - px, ez = o.pos[2] - pz, e = Math.hypot(ex, ez), rr = P.r + 0.45;
      if (e < rr && e > 1e-3) {
        o.pos[0] = px + (ex / e) * rr;
        o.pos[2] = pz + (ez / e) * rr;
      }
    });
  }
  // the saws in flight
  for (const sw of b.saws) {
    sw.t -= dt;
    sw.spin += dt * 30;
    sw.x += sw.vx * dt;
    sw.z += sw.vz * dt;
    const dx = sw.x - ARENA.x, dz = sw.z - ARENA.z, d = Math.hypot(dx, dz);
    if (d > ARENA.r - 0.5) {
      // off the rim: reflect about the wall's normal
      const nx = dx / d, nz = dz / d, dot = sw.vx * nx + sw.vz * nz;
      sw.vx -= 2 * dot * nx;
      sw.vz -= 2 * dot * nz;
      sw.x = ARENA.x + nx * (ARENA.r - 0.6);
      sw.z = ARENA.z + nz * (ARENA.r - 0.6);
      sw.b--;
      s.vfx('sparkBurst', [R.ox + sw.x, 0.8, R.oz + sw.z], 20, '#ffd38a', 8, 0.06, [-nx, 0.3, -nz], 0.7);
      s.shake(0.15, R.ox + sw.x, R.oz + sw.z);
    }
    PILLARS.forEach((P, k) => {
      if (b.pillars[k] <= 0) return;
      const ex = sw.x - P.x, ez = sw.z - P.z, e = Math.hypot(ex, ez);
      if (e > P.r + 0.5) return;
      const nx = ex / e, nz = ez / e, dot = sw.vx * nx + sw.vz * nz;
      if (dot >= 0) return;
      sw.vx -= 2 * dot * nx;
      sw.vz -= 2 * dot * nz;
      sw.b--;
      b.pillars[k] -= 0.35;
      s.vfx('sparkBurst', [R.ox + sw.x, 0.8, R.oz + sw.z], 16, '#ffd38a', 7, 0.06, [nx, 0.3, nz], 0.7);
      s.vfx('motes', 'chip', 'burst', [R.ox + sw.x, 1, R.oz + sw.z], 6, { v: 4, size: 0.2 });
    });
    for (const o of us) {
      if (Math.hypot(o.pos[0] - R.ox - sw.x, o.pos[2] - R.oz - sw.z) > 1 || o.pos[1] > 1.6) continue;
      if ((run.hurt[-o.id - 5000] ?? 0) > run.t) continue;
      run.hurt[-o.id - 5000] = run.t + 0.6;
      strike(s, f, o, 0.1, { knock: 6, fromX: R.ox + sw.x - sw.vx * 0.05, fromZ: R.oz + sw.z - sw.vz * 0.05, color: '#ffcf7a' });
      s.vfx('sparkBurst', [o.pos[0], 1, o.pos[2]], 14, '#ffd38a', 6, 0.06, undefined, 1);
    }
  }
  b.saws = b.saws.filter((sw) => sw.t > 0 && sw.b >= 0);
  // pillars that broke this frame crumble
  PILLARS.forEach((P, k) => {
    if (b.pillars[k] > 0 || b.pillars[k] === -9) return;
    b.pillars[k] = -9;
    const x = R.ox + P.x, z = R.oz + P.z;
    s.shake(0.7, x, z);
    s.vfx('rocks', [x, 2, z], 30, 8, 0.28);
    s.vfx('dustPuff', [x, 1, z], 40, 2, 3, 1.8, '#b8ae9c');
    s.vfx('motes', 'chip', 'burst', [x, 3, z], 20, { r: 1, v: 5, size: 0.3 });
    s.say(x, 4, z, '柱子塌了！');
  });
  b.kneel = Math.max(0, b.kneel - dt);
  b.open = Math.max(0, b.open - dt);
  G(f).open = Math.max(b.kneel, b.open);
  G(f).phase = b.phase;
}

// ================================================================ its mind
export function bossThink(s: Sim, R: Room, run: TwRun, f: Fighter, dt: number) {
  const a = f as any;
  a.wish = [0, 0];
  const b = run.b as BossState | null;
  if (!b || !b.awake || b.dead || f.hp <= 0) return;
  const us = party(s).filter((o) => o.hp > 0);
  if (!us.length) return;
  // a new phase at two thirds and a third: a roar, the floor turns faster, two more automatons out of the walls
  const want = f.hp < f.maxHp * 0.34 ? 3 : f.hp < f.maxHp * 0.67 ? 2 : 1;
  if (want > b.phase) {
    b.phase = want;
    cancel(s, f, b);
    b.kneel = 0;
    b.roarT = 1.8;
    b.cd = 1.6;
    f.st.invuln = 1.8;
    const line = want === 2 ? '（巨像胸口的齿轮越转越快，脚下的环形地面加速了）' : '（它的双核开始忽明忽暗：阴阳随时会对调）';
    s.toast(`千机巨像：${line}`);
    s.text(f, want === 2 ? '千机运转' : '阴阳逆乱', '#ffcf7a');
    s.shake(1, f.pos[0], f.pos[2]);
    s.vfx('ring', [f.pos[0], 0.2, f.pos[2]], 14, '#ffb347', 0.9, 0.25, 1.4);
    s.vfx('haze', 'ring', [f.pos[0], 0.3, f.pos[2]], 16, 0.9, 1.3);
    s.vfx('motes', 'gear', 'burst', [f.pos[0], 6, f.pos[2]], 20, { r: 3, v: 7, size: 0.5 });
    s.setAct(f, 'cast', 1.8, 'skill_slash');
    for (const o of us) if (s.dist(o, f) < BODY_R() + 5) s.hit(f, o, 1, { knock: 12, noScale: true, fromX: f.pos[0], fromZ: f.pos[2] });
    callAdds(s, R, 2);
    return;
  }
  if (b.roarT > 0) {
    b.roarT -= dt;
    return;
  }
  // kneeling: it can't do a thing
  if (b.kneel > 0) {
    G(f).move = null;
    return;
  }
  if (b.act) return runAct(s, R, run, f, b, us, dt);
  if (b.open > 0) return;
  // whom: the nearest, now and then the furthest (both of you have to move)
  const byD = [...us].sort((x, y) => s.dist(x, f) - s.dist(y, f));
  const t = byD[0];
  const d = s.dist(t, f);
  s.faceTo(f, t.pos[0], t.pos[2]);
  if (d > BODY_R() + 4.5) {
    const dx = (t.pos[0] - f.pos[0]) / d, dz = (t.pos[2] - f.pos[2]) / d;
    a.wish = [dx * 0.5, dz * 0.5];
  }
  // stay in the ring
  const lx = f.pos[0] - R.ox - ARENA.x, lz = f.pos[2] - R.oz - ARENA.z, ld = Math.hypot(lx, lz);
  if (ld > ARENA.ring0 - BODY_R() - 0.5) a.wish = [(-lx / ld) * 0.6, (-lz / ld) * 0.6];
  b.coresT -= dt;
  if ((b.cd -= dt) > 0) return;
  if (b.coresT <= 0) return startCores(s, f, b);
  const far = byD[byD.length - 1];
  const pool: [Act['k'], number][] = [
    ['hammer', 3],
    ['sweep', d < BODY_R() + 8 ? 3 : 0.4],
    ['beam', b.pillars.some((p) => p > 0) ? 2.2 : 1.2],
    ['saws', 2],
    ['lock', us.length > 1 ? 2.2 : 1],
  ];
  const last = a.twLast;
  const total = pool.reduce((n, [k, w]) => n + (k === last ? 0 : w), 0);
  let roll = Math.random() * total, pick: Act['k'] = 'hammer';
  for (const [k, w] of pool) {
    if (k === last) continue;
    if ((roll -= w) <= 0) {
      pick = k;
      break;
    }
  }
  a.twLast = pick;
  startAct(s, R, f, b, pick, pick === 'lock' && Math.random() < 0.6 ? far : t);
}
function cancel(s: Sim, f: Fighter, b: BossState) {
  if (b.act) s.teles = s.teles.filter((m) => !b.act!.mk.includes(m));
  b.act = null;
  b.beam = null;
  b.cores = null;
  G(f).move = null;
}
const moveOf = (id: string) => GIANTS.qianji.moves.find((m) => m.id === id)!;
function setMotion(f: Fighter, id: string, t: number) {
  const m = moveOf(id);
  G(f).move = { m, t, marks: [], done: t >= m.wind };
}
function startAct(s: Sim, R: Room, f: Fighter, b: BossState, k: Act['k'], t: Fighter) {
  s.faceTo(f, t.pos[0], t.pos[2]);
  const [fx, fz] = fwdOf(f);
  const yaw = f.yaw;
  const ph = b.phase;
  if (k === 'hammer') {
    const lead = 0.55;
    const x = t.pos[0] + t.vel[0] * lead, z = t.pos[2] + t.vel[2] * lead;
    const mk = [tele(s, f, 'circle', x, z, yaw, 4.2, 0, 1.3)];
    if (ph >= 2) for (const sgn of [-1, 1]) mk.push(tele(s, f, 'circle', x + fz * sgn * 6, z - fx * sgn * 6, yaw, 3.2, 0, 1.55));
    b.act = { k, t: 0, wind: 1.3, mk };
    s.text(f, '巨锤', '#ffb36a');
  } else if (k === 'sweep') {
    b.act = { k, t: 0, wind: 1.0, mk: [tele(s, f, 'cone', f.pos[0], f.pos[2], yaw, 10 + BODY_R(), 1.05, 1.0)] };
    s.text(f, '千臂横扫', '#ffb36a');
  } else if (k === 'beam') {
    // it sweeps a fan of 140 degrees across where you are (and back again in the later phases)
    const span = 1.25;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const a0 = yaw - span * dir, a1 = yaw + span * dir;
    b.act = { k, t: 0, wind: 1.5, a0, a1, dur: 2.5, passes: ph >= 2 ? 2 : 1, mk: [tele(s, f, 'cone', f.pos[0], f.pos[2], yaw, 24, span, 1.5, '#ffd36a')] };
    s.text(f, '光柱扫射', '#ffe08a');
    s.toast('它在蓄光：躲到柱子后面！');
  } else if (k === 'saws') {
    const n = ph + 1;
    const dirs: number[] = [];
    const mk: Tele[] = [];
    for (let i = 0; i < n; i++) {
      const y = yaw + (i - (n - 1) / 2) * 0.45;
      dirs.push(y);
      mk.push(tele(s, f, 'line', f.pos[0], f.pos[2], y, 20, 0.8, 0.95));
    }
    b.act = { k, t: 0, wind: 0.95, dirs, mk };
    s.text(f, '回旋锯', '#ffb36a');
  } else if (k === 'lock') {
    b.act = { k, t: 0, wind: 3.2, tgt: t.id, back: 0, mk: [tele(s, f, 'circle', t.pos[0], t.pos[2], yaw, 5.5, 0, 3.8, '#ff3b2f')] };
    s.text(f, '锁定', '#ff6b5a');
    s.text(t, '被锁定了！', '#ff6b5a');
    if (party(s).length > 1) s.toast(`巨像锁定了${t === s.player ? '你' : t.name}：另一个人绕到它背后连打三下，能把它打失衡`);
  }
  setMotion(f, k === 'hammer' ? 'qj_hammer' : k === 'sweep' ? 'qj_sweep' : k === 'beam' ? 'qj_beam' : k === 'saws' ? 'qj_saws' : 'qj_lock', 0);
}
function startCores(s: Sim, f: Fighter, b: BossState) {
  const pol: Pol = Math.random() < 0.5 ? 'yang' : 'yin';
  b.cores = { pol, t: 0, hitL: -99, hitR: -99, swapped: false };
  b.act = { k: 'cores', t: 0, wind: 7, mk: [] };
  b.coresT = 21 - b.phase * 2;
  setMotion(f, 'qj_cores', 0);
  s.text(f, '双核显露', '#fff2c8');
  s.shake(0.5, f.pos[0], f.pos[2]);
  s.vfx('flash', [f.pos[0], 6, f.pos[2]], '#fff3d0', 30, 0.4, 30);
  s.vfx('haze', 'sphere', [f.pos[0], 6, f.pos[2]], 6, 0.6, 1);
  s.toast(`双核！它左边是${POL_NAME[pol]}核、右边是${POL_NAME[other(pol)]}核：用相反的印，两边两秒内一起打`);
}
function runAct(s: Sim, R: Room, run: TwRun, f: Fighter, b: BossState, us: Fighter[], dt: number) {
  const A = b.act!;
  A.t += dt;
  const g = G(f);
  if (g.move) g.move.t = Math.min(A.t, g.move.m.wind + 0.5);
  const done = () => {
    s.teles = s.teles.filter((m) => !A.mk.includes(m));
    b.act = null;
    b.beam = null;
    g.move = null;
    b.cd = ([1.6, 1.15, 0.8][b.phase - 1] ?? 1) + Math.random() * 0.6;
  };
  const inMk = (o: Fighter, m: Tele, pad = 0.3) => {
    const dx = o.pos[0] - m.x, dz = o.pos[2] - m.z, d = Math.hypot(dx, dz);
    if (m.shape === 'circle') return d < m.r + pad;
    const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
    const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
    if (m.shape === 'line') return along > -1 && along < m.r + pad && side < m.r2 + pad;
    return d < m.r + pad && (d < 1 || Math.acos(Math.max(-1, Math.min(1, along / d))) < m.r2);
  };
  switch (A.k) {
    case 'hammer':
    case 'sweep':
    case 'nova': {
      if (A.t >= A.wind && !(A as any).hit) {
        (A as any).hit = true;
        for (const m of A.mk) {
          for (const o of us) if (inMk(o, m)) strike(s, f, o, A.k === 'hammer' ? 0.24 : A.k === 'sweep' ? 0.2 : 0.3, A.k === 'hammer' ? { launch: 7, fromX: m.x, fromZ: m.z } : { knock: A.k === 'nova' ? 13 : 11 });
          landFx(s, f, A.k, m);
        }
        if (A.k === 'hammer') b.open = 1.2;
      }
      if (A.t >= A.wind + 0.55) done();
      return;
    }
    case 'beam': {
      const charge = A.wind, T = A.dur;
      if (A.t < charge) {
        // gathering light: a thin sight line along where it will start
        if (Math.random() < dt * 14) {
          const ex = f.pos[0] - Math.sin(A.a0) * 3, ez = f.pos[2] - Math.cos(A.a0) * 3;
          s.vfx('motes', 'spark', 'stream', [ex, 5.5, ez], 2, { r: 3, v: 4, color: '#ffe8a8', size: 0.1 });
        }
        b.beam = { a: A.a0, len: 0, on: false };
        return;
      }
      s.teles = s.teles.filter((m) => !A.mk.includes(m));
      const u = (A.t - charge) / T;
      if (u >= A.passes) {
        done();
        return;
      }
      const leg = Math.floor(u), x = u - leg;
      const e = x * x * (3 - 2 * x);
      const ang = leg % 2 === 0 ? A.a0 + (A.a1 - A.a0) * e : A.a1 + (A.a0 - A.a1) * e;
      f.yaw = ang;
      // the beam's reach: to the first standing pillar in its way, else to the wall
      const dx = -Math.sin(ang), dz = -Math.cos(ang);
      const ox = f.pos[0] - R.ox, oz = f.pos[2] - R.oz;
      let len = 30;
      let hitP = -1;
      PILLARS.forEach((P, k) => {
        if (b.pillars[k] <= 0) return;
        const px = P.x - ox, pz = P.z - oz, along = px * dx + pz * dz;
        if (along < 0) return;
        const side = Math.abs(px * dz - pz * dx);
        if (side > P.r) return;
        const hitD = along - Math.sqrt(Math.max(0, P.r * P.r - side * side));
        if (hitD < len) {
          len = hitD;
          hitP = k;
        }
      });
      // the round wall
      {
        const cx = ox - ARENA.x, cz = oz - ARENA.z;
        const bq = cx * dx + cz * dz, c = cx * cx + cz * cz - ARENA.r * ARENA.r;
        const tw = -bq + Math.sqrt(Math.max(0, bq * bq - c));
        len = Math.min(len, tw);
      }
      b.beam = { a: ang, len, on: true };
      if (hitP >= 0) {
        b.pillars[hitP] -= dt;
        if (Math.random() < dt * 12) {
          const hx = f.pos[0] + dx * len, hz = f.pos[2] + dz * len;
          s.vfx('sparkBurst', [hx, 1.6, hz], 6, '#ffe3a0', 6, 0.05, [-dx, 0.4, -dz], 0.8);
          s.vfx('motes', 'chip', 'burst', [hx, 1.6, hz], 2, { v: 3, size: 0.15 });
        }
      }
      for (const o of us) {
        const px = o.pos[0] - f.pos[0], pz = o.pos[2] - f.pos[2];
        const along = px * dx + pz * dz, side = Math.abs(px * dz - pz * dx);
        if (along < BODY_R() * 0.5 || along > len || side > 0.95 || o.pos[1] > 2.4) continue;
        if ((run.hurt[-o.id - 6000] ?? 0) > run.t) continue;
        run.hurt[-o.id - 6000] = run.t + 0.4;
        strike(s, f, o, 0.09, { knock: 4, color: '#ffe08a' });
        s.vfx('embers', [o.pos[0], 1.2, o.pos[2]], 10, '#ffd36a', 0.5, 2, 0.06);
      }
      return;
    }
    case 'saws': {
      if (A.t >= A.wind && !(A as any).thrown) {
        (A as any).thrown = true;
        s.teles = s.teles.filter((m) => !A.mk.includes(m));
        const [ox, oz] = local(R, f);
        for (const y of A.dirs) {
          const dx = -Math.sin(y), dz = -Math.cos(y);
          b.saws.push({ x: ox + dx * (BODY_R() + 0.6), z: oz + dz * (BODY_R() + 0.6), vx: dx * 13, vz: dz * 13, b: 3, t: 6, spin: 0 });
        }
        s.vfx('sparkBurst', [f.pos[0], 3, f.pos[2]], 30, '#ffd38a', 9, 0.07, undefined, 1);
        s.shake(0.4, f.pos[0], f.pos[2]);
      }
      if (A.t >= A.wind + 0.6) done();
      return;
    }
    case 'lock': {
      const t = s.fighters[A.tgt];
      const mk = A.mk[0];
      if (A.t < A.wind) {
        // the circle follows its quarry; it faces them (so the other can get round behind)
        if (t && t.hp > 0) {
          mk.x += (t.pos[0] - mk.x) * Math.min(1, dt * 5);
          mk.z += (t.pos[2] - mk.z) * Math.min(1, dt * 5);
          s.faceTo(f, t.pos[0], t.pos[2]);
        }
        if (A.back >= 3) {
          // thrown off its footing: down on one knee
          cancel(s, f, b);
          b.kneel = 3.2;
          b.cd = 1.2;
          s.text(f, '失衡！', '#fde047');
          s.toast('巨像被从背后打失衡，跪倒了！');
          s.shake(0.8, f.pos[0], f.pos[2]);
          s.vfx('dustPuff', [f.pos[0], 0.3, f.pos[2]], 30, 3, 3, 1.5, '#a8a090');
          s.vfx('motes', 'gear', 'burst', [f.pos[0], 4, f.pos[2]], 14, { r: 2, v: 5, size: 0.45 });
        }
        return;
      }
      // the leap: up and onto where the circle was
      A.from ??= [f.pos[0], f.pos[2]];
      A.to ??= [mk.x, mk.z];
      const u = Math.min(1, (A.t - A.wind) / 0.6);
      const px = A.from[0] + (A.to[0] - A.from[0]) * u, pz = A.from[1] + (A.to[1] - A.from[1]) * u;
      f.pos = [px, 0, pz];
      f.vel = [0, 0, 0];
      if (u >= 1 && !(A as any).hit) {
        (A as any).hit = true;
        for (const o of us) if (inMk(o, mk)) strike(s, f, o, 0.36, { launch: 9, fromX: mk.x, fromZ: mk.z });
        landFx(s, f, 'lock', mk);
        b.open = 1.6;
      }
      if (A.t >= A.wind + 1.1) done();
      return;
    }
    case 'cores': {
      const c = b.cores;
      if (!c) {
        done();
        return;
      }
      c.t += dt;
      // the last phase: halfway through they trade colours
      if (b.phase >= 3 && !c.swapped && c.t > 3.4) {
        c.swapped = true;
        c.pol = other(c.pol);
        s.text(f, '阴阳逆转', '#fff2c8');
        s.vfx('flash', [f.pos[0], 6, f.pos[2]], '#ffffff', 30, 0.25, 26);
        s.vfx('bolt', [f.pos[0] - 2, 6, f.pos[2]], [f.pos[0] + 2, 6, f.pos[2]], '#ffffff', 0.08, 0.3, 3);
        s.toast(`阴阳逆转！现在左边是${POL_NAME[c.pol]}核`);
      }
      if (c.t >= A.wind) {
        // not overloaded in time: the cores burst
        b.cores = null;
        b.act = { k: 'nova', t: 0, wind: 1.3, mk: [tele(s, f, 'circle', f.pos[0], f.pos[2], f.yaw, 13, 0, 1.3, '#fff0b0')] };
        setMotion(f, 'qj_nova', 0);
        s.text(f, '核爆', '#fff2c8');
        s.toast('双核过载失败：它要炸了，快跑出圈！');
      }
      return;
    }
  }
}
function landFx(s: Sim, f: Fighter, k: string, m: Tele) {
  const y = 0.15;
  s.shake(k === 'sweep' ? 0.5 : 0.9, m.x, m.z);
  if (m.shape === 'circle') {
    s.vfx('groundSlam', [m.x, y, m.z], m.r / 3, '#d8b070');
    s.vfx('rocks', [m.x, 0.4, m.z], Math.round(12 + m.r * 3), 8, 0.2);
    s.vfx('haze', 'ring', [m.x, 0.3, m.z], m.r * 1.6, 0.6, 1.2);
    s.vfx('sparkBurst', [m.x, 0.6, m.z], 26, '#ffd38a', 8, 0.07, 'up', 0.9);
    s.vfx('dustPuff', [m.x, 0.3, m.z], 26, m.r * 0.5, 3.5, 1.4, '#b0a690');
  } else {
    const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
    s.vfx('stroke', 'blade', { k: 'arc', c: [f.pos[0], 1.6, f.pos[2]], yaw: m.yaw, r: m.r * 0.8, sp: m.r2 }, { w: 0.5, life: 0.35, sweep: 0.18, tail: 0.6, color: '#ffe6b0' });
    s.vfx('haze', 'arc', [f.pos[0], 1.4, f.pos[2]], m.yaw, m.r, m.r2, 0.5, 1);
    for (let i = 1; i <= 5; i++) s.vfx('sparkBurst', [m.x + fx * i * 1.8, 0.6, m.z + fz * i * 1.8], 6, '#ffd38a', 5, 0.05, 'up', 0.7);
  }
}
function callAdds(s: Sim, R: Room, n: number) {
  const st = TW(s);
  let c = 0;
  for (const id of st.men) {
    if (c >= n) break;
    const f = s.fighters[id], a = f as any;
    if (f.hp > 0 || !a.benched) continue;
    const ang = (c / n) * Math.PI * 2 + Math.random();
    const x = R.ox + ARENA.x + Math.cos(ang) * (ARENA.r - 2), z = R.oz + ARENA.z + Math.sin(ang) * (ARENA.r - 2);
    const L0 = Math.max(20, s.progress.level) + 2;
    f.level = L0;
    f.maxHp = Math.round((180 + L0 * 55) * 0.85);
    a.tw.guard = false;
    f.home = [x, z];
    a.benched = false;
    a.mode = 'tower';
    a.roomId = R.id;
    (s as any).revive(f);
    f.pos = [x, 0, z];
    f.aggro = true;
    a.netDirty = true;
    s.vfx('dustPuff', [x, 0.2, z], 16, 0.8, 2.6, 1.1, '#cfcfcf');
    c++;
  }
}

// ================================================================ its blows taken
/** its armour (a little over half gets through), the kneel (far more), the lock broken from behind, the cores */
export function bossTaken(s: Sim, R: Room, run: TwRun, att: Fighter, f: Fighter, dmg: number, pol: Pol | undefined): number {
  const b = run.b as BossState | null;
  if (!b || !b.awake) return dmg;
  void R;
  const [fx, fz] = fwdOf(f);
  const dx = att.pos[0] - f.pos[0], dz = att.pos[2] - f.pos[2], d = Math.hypot(dx, dz) || 1;
  const front = (dx * fx + dz * fz) / d;
  // the boss's own left: forward turned a quarter to the left (seen from above, yaw + pi/2)
  const lx = -Math.sin(f.yaw + Math.PI / 2), lz = -Math.cos(f.yaw + Math.PI / 2);
  const side = (dx * lx + dz * lz) / d;
  if (b.act?.k === 'lock' && front < -0.45 && att.id !== b.act.tgt) {
    b.act.back++;
    s.text(f, `背后 ${Math.min(3, b.act.back)} / 3`, '#fde047');
  }
  if (b.cores && pol && Math.abs(side) > 0.4) {
    const left = side > 0;
    const corePol = left ? b.cores.pol : other(b.cores.pol);
    const cx = f.pos[0] + lx * (left ? 1.4 : -1.4), cz = f.pos[2] + lz * (left ? 1.4 : -1.4);
    if (pol === corePol) {
      // the same seal: it throws you back
      if ((run.hurt[-att.id - 7000] ?? 0) < run.t) {
        run.hurt[-att.id - 7000] = run.t + 1;
        s.text(att, '印不对，被反震！', '#fca5a5');
        s.hit(f, att, att.maxHp * 0.04, { noScale: true, knock: 7, fromX: cx, fromZ: cz, color: POL_COL[corePol] });
      }
      return dmg * 0.3;
    }
    if (left) b.cores.hitL = run.t;
    else b.cores.hitR = run.t;
    s.vfx('sparkBurst', [cx, 6, cz], 16, POL_COL[corePol], 7, 0.07, undefined, 1);
    s.text(f, `${left ? '左' : '右'}核 ✓`, POL_COL[corePol]);
    if (Math.abs(b.cores.hitL - b.cores.hitR) < 2) overload(s, f, b);
  }
  if (b.kneel > 0) return dmg * 1.7;
  if (b.open > 0) return dmg * 1.0;
  return dmg * 0.55;
}
function overload(s: Sim, f: Fighter, b: BossState) {
  cancel(s, f, b);
  b.kneel = 7;
  b.cd = 1.4;
  const burst = Math.round(f.maxHp * 0.06);
  f.hp = Math.max(1, f.hp - burst);
  s.text(f, `双核过载 -${burst}`, '#fff2c8');
  s.toast('双核过载！它跪下了：现在打它伤害翻倍');
  const x = f.pos[0], z = f.pos[2];
  s.shake(1.2, x, z);
  s.hitstop = Math.max(s.hitstop, 0.25);
  s.vfx('flash', [x, 6, z], '#ffffff', 40, 0.5, 34);
  s.vfx('kitSigil', [x, 0.06, z], 7, '#f8f0d8', 2.2, 2, 'quanshi');
  s.vfx('haze', 'sphere', [x, 5, z], 9, 0.7, 1.6);
  s.vfx('haze', 'ring', [x, 0.3, z], 16, 0.9, 1.2);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    s.vfx('bolt', [x, 6.5, z], [x + Math.cos(a) * 7, 0.2, z + Math.sin(a) * 7], k % 2 ? POL_COL.yang : POL_COL.yin, 0.08, 0.4, 3);
  }
  s.vfx('motes', 'gear', 'burst', [x, 6, z], 30, { r: 2, v: 8, size: 0.55 });
  s.vfx('motes', 'glyph', 'burst', [x, 6, z], 8, { v: 6, glyph: '破', color: '#fff2c8', life: 1.2, size: 0.8 });
}
/** a 阴阳合击 on it counts for both cores at once */
export function bossCoreHit(s: Sim, run: TwRun, f: Fighter, _why: string) {
  const b = run.b as BossState | null;
  if (!b?.cores) return;
  b.cores.hitL = b.cores.hitR = run.t;
  overload(s, f, b);
}
/** the colossus is down: the hall's things stop */
export function bossBeaten(s: Sim, run: TwRun) {
  const b = run.b as BossState | null;
  if (!b) return;
  b.saws = [];
  b.beam = null;
  void s;
}
/** a fall in its hall: a lamp goes out; with none left the fight starts over */
export function twDown(s: Sim, f: Fighter) {
  const st = TW(s), run = st.run;
  if (!run || f.id === run.partner) return;
  const b = run.b as BossState | null;
  if (!b?.awake || b.dead) return;
  run.lanterns--;
  if (run.lanterns >= 0) {
    s.toast(run.lanterns > 0 ? `续命灯灭了一盏（还剩 ${run.lanterns} 盏）` : '最后一盏续命灯也灭了：再倒一次，这一战就要重来');
    return;
  }
  // a wipe: the colossus goes back to sleep, whole; you start the fight again from the vestibule
  s.toast('续命灯全灭了：千机巨像回到了原位，大殿重新启动');
  run.lanterns = 3;
  const boss = s.fighters[run.boss];
  if (boss) {
    s.teles = s.teles.filter((m) => m.owner !== boss.id);
    bossRevive(s, false);
  }
  Object.assign(b, fresh());
  s.giantFight = -1;
  for (const id of st.men) {
    const m = s.fighters[id];
    if (m.hp > 0) {
      m.hp = 0;
      (m as any).benched = true;
    }
  }
  // whoever is still standing is put back in the vestibule too
  const R = ROOMS[run.room];
  for (const o of party(s)) {
    if (o.hp <= 0) continue;
    o.pos = [R.ox + VESTIBULE.x + (o === s.player ? 0 : 1.6), 0, R.oz + VESTIBULE.z];
    o.vel = [0, 0, 0];
    o.st.invuln = 2;
  }
}
/** where 公输灵 should stand in the colossus' hall (room-local), and whether to strike */
export function bossSpot(s: Sim, R: Room, run: TwRun, f: Fighter): [number, number, boolean] | null {
  const b = run.b as BossState | null, boss = s.fighters[run.boss];
  if (!b || !boss || b.dead) return null;
  const [bx, bz] = local(R, boss);
  const [fx, fz] = fwdOf(boss);
  const r = BODY_R();
  const p = s.player;
  const [plx, plz] = local(R, p);
  const mine = run.seal[f.id];
  if (b.act?.k === 'beam') {
    // into the shadow of the nearest standing pillar
    let best: [number, number] | null = null, bd = Infinity;
    PILLARS.forEach((P, k) => {
      if (b.pillars[k] <= 0) return;
      const dx = P.x - bx, dz = P.z - bz, d = Math.hypot(dx, dz) || 1;
      const sx = P.x + (dx / d) * (P.r + 1.1), sz = P.z + (dz / d) * (P.r + 1.1);
      const e = Math.hypot(sx - (f.pos[0] - R.ox), sz - (f.pos[2] - R.oz));
      if (e < bd) {
        bd = e;
        best = [sx, sz];
      }
    });
    if (best) return [best[0], best[1], false];
  }
  if (b.act?.k === 'lock') {
    if (b.act.tgt === f.id) {
      // she's the quarry: away across the ring, and a roll at the end
      const dx = f.pos[0] - R.ox - bx, dz = f.pos[2] - R.oz - bz, d = Math.hypot(dx, dz) || 1;
      const ang = Math.atan2(dz, dx) + (b.act.t > 2.2 ? 1.2 : 0.4);
      return [ARENA.x + Math.cos(ang) * 12, ARENA.z + Math.sin(ang) * 12, false];
    }
    return [bx - fx * (r + 2.8), bz - fz * (r + 2.8), true];
  }
  if (b.cores && mine) {
    // the core her seal breaks: the one of the other colour
    const leftIsMine = b.cores.pol === other(mine);
    const lx = -Math.sin(boss.yaw + Math.PI / 2), lz = -Math.cos(boss.yaw + Math.PI / 2);
    const k = leftIsMine ? 1 : -1;
    return [bx + lx * k * (r + 3.5), bz + lz * k * (r + 3.5), true];
  }
  // a saw coming at her: step aside
  for (const sw of b.saws) {
    const dx = f.pos[0] - R.ox - sw.x, dz = f.pos[2] - R.oz - sw.z, d = Math.hypot(dx, dz);
    if (d < 4 && dx * sw.vx + dz * sw.vz > 0) return [f.pos[0] - R.ox - sw.vz * 0.3, f.pos[2] - R.oz + sw.vx * 0.3, false];
  }
  // otherwise on its flank, away from you
  const pa = Math.atan2(plz - bz, plx - bx);
  const a = pa + Math.PI * 0.65;
  const D = r + 5.5;
  let sx = bx + Math.cos(a) * D, sz = bz + Math.sin(a) * D;
  const ld = Math.hypot(sx - ARENA.x, sz - ARENA.z);
  if (ld > ARENA.r - 1.5) {
    sx = ARENA.x + ((sx - ARENA.x) / ld) * (ARENA.r - 1.5);
    sz = ARENA.z + ((sz - ARENA.z) / ld) * (ARENA.r - 1.5);
  }
  return [sx, sz, b.kneel > 0 || b.open > 0 || !b.act];
}
