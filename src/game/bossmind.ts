// 首领心智 (owner: every boss goes 红血, and learns its footwork from how you fight it, growing stronger; a learning tree
// with a top, the rewards rising with it). Each boss (any fighter with `boss`, giants included) keeps what it has
// learned about you in the save (`P.bm[name]`): lessons in five branches, earned from what you do to it, each branch a
// row of four nodes that open in turn as its lessons pass `NEED`:
//   闪 from your shots and long-range moves     拆 from your three-hit chains      绕 from your blows to its back
//   避 from your zones, big casts and R charges  追 from your dodges, retreats and potions
// So a boss you only cut at close quarters learns to break your chains; one you shoot from afar learns to sidestep,
// weave and rush you. What it has learned shows at once (a toast, the 图鉴's 首领 page), it fights with it from then on,
// and every node it holds makes it a little tougher and its fall pay a little more. Under 35% life it goes 红血: a
// roar that throws you back, faster, harder blows, quicker to use what it knows, learning faster still.
import type { Sim } from './sim';
import type { Fighter } from './types';
import type { HitOpts } from './sim';
import { DENS } from './foes';
import { SKILLS } from './skills';
import { save } from './progress';

export type Branch = 'shan' | 'chai' | 'rao' | 'bi' | 'zhui';
export interface Node {
  id: string;
  name: string;
  desc: string;
}
export const BRANCHES: { id: Branch; name: string; from: string; nodes: Node[] }[] = [
  {
    id: 'shan',
    name: '闪',
    from: '你的暗器和远攻',
    nodes: [
      { id: 'shan1', name: '侧步避箭', desc: '看见你的暗器飞来，侧身一闪' },
      { id: 'shan2', name: '抢步近身', desc: '你离得远，它就猛扑过来' },
      { id: 'shan3', name: '之字前冲', desc: '冲过来时左右摇摆，暗器难中' },
      { id: 'shan4', name: '拨箭', desc: '迎面来的暗器，三成被它拨开' },
    ],
  },
  {
    id: 'chai',
    name: '拆',
    from: '你的三段连招',
    nodes: [
      { id: 'chai1', name: '后撤避三', desc: '吃了你两刀，抢在第三刀前退开' },
      { id: 'chai2', name: '截击', desc: '连吃两下，硬顶着还你一招' },
      { id: 'chai3', name: '卸力', desc: '你的挑飞、击倒对它不灵了，重击少伤一成半' },
      { id: 'chai4', name: '反击架势', desc: '你一出手，它有时架住，顺势反击' },
    ],
  },
  {
    id: 'rao',
    name: '绕',
    from: '你绕到它背后出手',
    nodes: [
      { id: 'rao1', name: '护背', desc: '转身更快，背后挨打少两成' },
      { id: 'rao2', name: '绕身', desc: '你站着出招时，它绕到你侧后' },
      { id: 'rao3', name: '贴身缠斗', desc: '贴着你打，出手更勤' },
      { id: 'rao4', name: '回身斩', desc: '背后挨了一下，回身一记横扫' },
    ],
  },
  {
    id: 'bi',
    name: '避',
    from: '你的阵法、大招和蓄力',
    nodes: [
      { id: 'bi1', name: '出圈', desc: '踩进你的阵里，马上走出来' },
      { id: 'bi2', name: '断蓄', desc: '你一按住 R 蓄力，它就冲上来打断' },
      { id: 'bi3', name: '预判闪身', desc: '你一起手出招，它先闪开' },
      { id: 'bi4', name: '化劲', desc: '你的招式打它少两成' },
    ],
  },
  {
    id: 'zhui',
    name: '追',
    from: '你的闪躲、后撤和吃药',
    nodes: [
      { id: 'zhui1', name: '紧追', desc: '你一退，它追得更快' },
      { id: 'zhui2', name: '诈招', desc: '你刚闪完，它的刀就到了' },
      { id: 'zhui3', name: '断药', desc: '你一吃药，它就扑上来，下一击更重' },
      { id: 'zhui4', name: '飞镖', desc: '你躲在远处，它甩飞镖' },
    ],
  },
];
/** lessons a branch needs for each of its four nodes */
export const NEED = [6, 18, 36, 64];
export const MAX_NODES = 20;
/** what each node it holds gives it */
export const PER_NODE = { hp: 0.02, dmg: 0.015, pay: 0.06 };
export const RED_AT = 0.35;

export interface BossMemo {
  les: Record<Branch, number>;
  fights: number;
  /** times it put you down, times you put it down */
  won: number;
  lost: number;
  /** the best it held when you beat it */
  best: number;
}
const BM = (s: Sim) => ((s.progress as any).bm ??= {}) as Record<string, BossMemo>;
export const bossKey = (f: Fighter) => f.name;
export function memo(s: Sim, f: Fighter): BossMemo {
  const all = BM(s), k = bossKey(f);
  return (all[k] ??= { les: { shan: 0, chai: 0, rao: 0, bi: 0, zhui: 0 }, fights: 0, won: 0, lost: 0, best: 0 });
}
/** how far a boss may climb (雷彪, the first, stops at two nodes a branch) */
const capTier = (f: Fighter) => ((f as any).den !== undefined && DENS[(f as any).den]?.ring === 0 && !DENS[(f as any).den]?.land ? 2 : 4);
export const tierOf = (m: BossMemo, b: Branch, cap = 4) => Math.min(cap, NEED.filter((n) => m.les[b] >= n).length);
export const knows = (s: Sim, f: Fighter, id: string) => {
  const b = id.slice(0, -1) as Branch, t = +id.slice(-1);
  return tierOf(memo(s, f), b, capTier(f)) >= t;
};
export const nodesOf = (s: Sim, f: Fighter) => BRANCHES.reduce((n, B) => n + tierOf(memo(s, f), B.id, capTier(f)), 0);
export const nodesIn = (m: BossMemo) => BRANCHES.reduce((n, B) => n + tierOf(m, B.id), 0);

// ---------------------------------------------------------------- the fight's own state on the boss
interface Mind {
  on: boolean;
  quiet: number;
  red: boolean;
  cool: Record<string, number>;
  hits: number[];
  react: null | { kind: 'back' | 'counter' | 'spin' | 'parry'; at: number };
  parryTill: number;
  seenCast: number;
  seenCharge: boolean;
  seenDodge: number;
  seenHeal: number;
  farT: number;
  punish: number;
  lastD: number;
  k: number;
}
const mind = (f: Fighter): Mind =>
  ((f as any).bm ??= { on: false, quiet: 0, red: false, cool: {}, hits: [], react: null, parryTill: 0, seenCast: -1, seenCharge: false, seenDodge: -1, seenHeal: -1, farT: 0, punish: 0, lastD: 0, k: 0 });
const ready = (s: Sim, M: Mind, key: string, cd: number) => {
  if ((M.cool[key] ?? 0) > s.time) return false;
  M.cool[key] = s.time + cd;
  return true;
};
const chance = (M: Mind, p: number) => Math.random() < p * (M.red ? 1.5 : 1);

/** a lesson: the branch grows, and a node that opens is told at once */
function learn(s: Sim, f: Fighter, b: Branch, n: number) {
  const M = mind(f), m = memo(s, f), cap = capTier(f);
  const before = tierOf(m, b, cap);
  if (before >= cap) return;
  m.les[b] = Math.min(NEED[cap - 1], m.les[b] + n * (M.red ? 1.5 : 1));
  const after = tierOf(m, b, cap);
  if (after > before) {
    const node = BRANCHES.find((B) => B.id === b)!.nodes[after - 1];
    const short = f.name.split(' · ').pop();
    s.toast(`${short}看穿了你的打法，学会了「${node.name}」：${node.desc}（已学 ${nodesOf(s, f)} / ${MAX_NODES}）`);
    s.text(f, `学会 ${node.name}`, '#fca5a5');
    s.chron(`${short}学会了「${node.name}」。`);
    save(s.progress);
  }
}

// ---------------------------------------------------------------- every frame, for every boss (giants too)
export function bmTick(s: Sim, f: Fighter, dt: number) {
  const M = mind(f), p = s.player;
  const near = p.hp > 0 && f.aggro && s.dist(f, p) < 32;
  // a fight begins: it comes at you as strong as what it knows
  if (near && !M.on) {
    M.on = true;
    M.red = false;
    M.hits = [];
    const m = memo(s, f);
    m.fights++;
    const n = nodesOf(s, f);
    M.k = 1 + PER_NODE.hp * n;
    if (f.hp >= f.maxHp * 0.999) {
      (f as any).bmBase ??= f.maxHp;
      f.maxHp = Math.round((f as any).bmBase * M.k);
      f.hp = f.maxHp;
    }
    if (n > 0) s.text(f, `已学 ${n} 招`, '#fca5a5');
  }
  if (!near) {
    M.quiet += dt;
    if (M.on && M.quiet > 6) {
      M.on = false;
      M.red = false;
      (f as any).red = false;
      save(s.progress);
    }
    return;
  }
  M.quiet = 0;
  // 红血
  if (!M.red && f.hp > 0 && f.hp < f.maxHp * RED_AT) {
    M.red = true;
    (f as any).red = true;
    f.st.invuln = Math.max(f.st.invuln, 0.6);
    s.text(f, '红血！', '#ff3030');
    s.toast(`${f.name.split(' · ').pop()}红血了：更快、更狠，学得更快！`);
    s.shake(0.5, f.pos[0], f.pos[2]);
    s.vfx('ring', [f.pos[0], f.pos[1] + 0.06, f.pos[2]], 6, '#ff3b2f', 0.6, 0.18, 0.3);
    if (s.dist(f, p) < 5.5) s.hit(f, p, p.maxHp * 0.04, { noScale: true, knock: 9, heavy: true, dur: 0.4, color: '#ff6b6b' });
  }
  // what it sees you do
  const d = s.dist(f, p);
  // your shots coming at it
  for (const pr of s.proj) {
    if (pr.owner !== p.id || (pr as any).bmSeen?.[f.id] || Math.hypot(pr.pos[0] - f.pos[0], pr.pos[2] - f.pos[2]) > 9) continue;
    ((pr as any).bmSeen ??= {})[f.id] = 1;
    learn(s, f, 'shan', 0.6);
    // 侧步避箭 / 之字前冲: a sidestep across its line
    const vx = pr.vel[0], vz = pr.vel[2], vl = Math.hypot(vx, vz) || 1;
    const tx = f.pos[0] - pr.pos[0], tz = f.pos[2] - pr.pos[2], tl = Math.hypot(tx, tz) || 1;
    if ((vx * tx + vz * tz) / (vl * tl) > 0.85 && !(f as any).giant) {
      const p2 = knows(s, f, 'shan3') ? 0.55 : knows(s, f, 'shan1') ? 0.3 : 0;
      if (p2 && chance(M, p2) && ready(s, M, 'side', 1.6)) {
        const sg = Math.random() < 0.5 ? 1 : -1;
        s.dodge(f, (-vz / vl) * sg, (vx / vl) * sg);
      }
    }
  }
  // your casts and charges near it
  if (p.act === 'cast' && p.actT < 0.2 && M.seenCast !== Math.round(s.time * 2) && d < 12) {
    M.seenCast = Math.round(s.time * 2);
    learn(s, f, d > 7 ? 'shan' : 'bi', 1);
    if (knows(s, f, 'bi3') && chance(M, 0.45) && ready(s, M, 'precast', 3) && !(f as any).giant) {
      const ax = f.pos[0] - p.pos[0], az = f.pos[2] - p.pos[2], al = Math.hypot(ax, az) || 1;
      s.dodge(f, az / al, -ax / al);
    }
  }
  if (s.ultCharge !== null && d < 16) {
    if (!M.seenCharge) {
      M.seenCharge = true;
      learn(s, f, 'bi', 2);
    }
  } else M.seenCharge = false;
  // your dodges right as it swings
  if (p.act === 'dodge' && p.actT < 0.1 && M.seenDodge < s.time - 0.5 && d < 6) {
    M.seenDodge = s.time;
    if (f.act === 'attack' || f.act === 'cast') learn(s, f, 'zhui', 2);
    M.punish = s.time + 0.55;
  }
  // your potions mid-fight
  const healAt = (s as any).healAt ?? -9;
  if (healAt > M.seenHeal && s.time - healAt < 0.5) {
    M.seenHeal = healAt;
    learn(s, f, 'zhui', 3);
    if (knows(s, f, 'zhui3')) (f as any).bmRush = s.time + 2;
  }
  // backing off
  if (d > 8 && M.lastD < 8 && f.act !== 'dead') learn(s, f, 'zhui', 1);
  M.lastD = d;
  // standing in your zones
  for (const z of s.zones)
    if ((z.owner === p.id || s.fighters[z.owner]?.team === 'ally') && Math.hypot(z.x - f.pos[0], z.z - f.pos[2]) < z.r) {
      learn(s, f, 'bi', dt * 1.2);
      break;
    }
  // a blow it means to answer (set when it was struck, played a beat later so the stagger doesn't swallow it)
  if (M.react && s.time >= M.react.at) {
    const R = M.react;
    M.react = null;
    if (f.hp > 0 && !(f as any).giant) {
      const ax = f.pos[0] - p.pos[0], az = f.pos[2] - p.pos[2], al = Math.hypot(ax, az) || 1;
      if (R.kind === 'back') s.dodge(f, ax / al, az / al);
      else if (R.kind === 'counter' || R.kind === 'spin') {
        f.st.armor = Math.max(f.st.armor, 0.5);
        if (f.act === 'hit' || f.act === 'idle' || f.act === 'run') s.setAct(f, 'idle', 0, 'idle');
        s.faceTo(f, p.pos[0], p.pos[2]);
        if (R.kind === 'spin') {
          if (d < 3.4) s.hit(f, p, 60, { knock: 6, heavy: true, dur: 0.45, color: '#fca5a5' });
          s.vfx('ring', [f.pos[0], f.pos[1] + 0.06, f.pos[2]], 3.4, '#fca5a5', 0.4, 0.12, 0.2);
          s.text(f, '回身斩', '#fca5a5');
        } else {
          s.attack(f);
          s.text(f, '截击', '#fca5a5');
        }
      } else if (R.kind === 'parry') {
        M.parryTill = s.time + 0.6;
        s.text(f, '架', '#fde68a');
      }
    }
  }
}

/** its footwork, for a boss that walks (sim.think, after its usual wish): true when it acted on its own */
export function bmThink(s: Sim, f: Fighter, tg: Fighter, d2: number, dt: number): boolean {
  const M = mind(f), p = s.player;
  if (!M.on) return false;
  const a = f as any;
  let [wx, wz] = (a.wish ?? [0, 0]) as [number, number];
  const dx = (tg.pos[0] - f.pos[0]) / (d2 || 1), dz = (tg.pos[2] - f.pos[2]) / (d2 || 1);
  let spd = M.red ? 1.2 : 1;
  const ranged = !!s.kindOf(f)?.ranged;
  if (tg === p) {
    // 断蓄: your R charge is a target
    if (knows(s, f, 'bi2') && s.ultCharge !== null && d2 < 16) {
      wx = dx;
      wz = dz;
      spd *= 1.7;
      if (d2 < 2.6 && s.free(f)) s.attack(f);
    }
    // 断药 / 抢步近身 / 紧追
    else if (a.bmRush > s.time) {
      wx = dx;
      wz = dz;
      spd *= 1.8;
    } else if (!ranged && knows(s, f, 'shan2') && d2 > 9) {
      wx = dx;
      wz = dz;
      spd *= 1.8;
    } else if (!ranged && knows(s, f, 'zhui1') && d2 > 6) spd *= 1.3;
    // 之字前冲
    if (!ranged && knows(s, f, 'shan3') && d2 > 4) {
      const w = Math.sin(s.time * 3.2 + f.id) * 0.75;
      wx += -dz * w;
      wz += dx * w;
    }
    // 绕身: you stand and work; it slips round to your side and back
    if (knows(s, f, 'rao2') && d2 < 4 && (p.act === 'attack' || p.act === 'cast' || p.act === 'channel')) {
      const [fx, fz] = s.fwd(p);
      const behind = (f.pos[0] - p.pos[0]) * fx + (f.pos[2] - p.pos[2]) * fz < 0;
      if (!behind) {
        const sg = f.id % 2 ? 1 : -1;
        wx = -dz * sg * 0.9 + dx * 0.2;
        wz = dx * sg * 0.9 + dz * 0.2;
        spd *= 1.25;
      }
    }
    // 出圈: out of your zones
    if (knows(s, f, 'bi1'))
      for (const z of s.zones)
        if ((z.owner === p.id || s.fighters[z.owner]?.team === 'ally') && Math.hypot(z.x - f.pos[0], z.z - f.pos[2]) < z.r + 0.5) {
          const ox = f.pos[0] - z.x, oz = f.pos[2] - z.z, ol = Math.hypot(ox, oz) || 1;
          wx = ox / ol;
          wz = oz / ol;
          spd *= 1.3;
          break;
        }
    // 诈招: you've just rolled; it's there as you come out
    if (knows(s, f, 'zhui2') && M.punish > s.time && p.act !== 'dodge' && d2 < 4 && s.free(f)) {
      M.punish = 0;
      s.faceTo(f, p.pos[0], p.pos[2]);
      s.attack(f);
      s.text(f, '诈', '#fca5a5');
    }
    // 飞镖: you keep away
    if (knows(s, f, 'zhui4') && d2 > 8 && d2 < 20) {
      M.farT += dt;
      if (M.farT > 1.5 && s.free(f) && ready(s, M, 'dart', 2.6)) {
        M.farT = 0;
        s.faceTo(f, p.pos[0], p.pos[2]);
        const dir: [number, number, number] = [dx, 0.02, dz];
        s.shoot(f, { speed: 26, life: 1.2, dmg: 26, dir, color: '#d9d2c3', shape: 'dart', radius: 0.45 });
        s.text(f, '飞镖', '#fca5a5');
      }
    } else M.farT = 0;
    // 贴身缠斗 / 红血: it presses its blows
    if ((knows(s, f, 'rao3') || M.red) && f.aiT !== undefined) f.aiT -= dt * ((knows(s, f, 'rao3') ? 0.25 : 0) + (M.red ? 0.6 : 0));
    // 转身快
    if (knows(s, f, 'rao1') && d2 < 6 && s.free(f)) s.faceTo(f, p.pos[0], p.pos[2]);
  }
  const l = Math.hypot(wx, wz);
  if (l > 1) {
    wx /= l;
    wz /= l;
  }
  a.wish = [wx, wz];
  if (spd !== 1) a.spdMul = Math.max(a.spdMul ?? 1, spd);
  return false;
}

/** what your blow does to a boss (after its guards): lessons, its own guards; returns the damage (0: turned aside) */
export function bmTaken(s: Sim, att: Fighter, def: Fighter, dmg: number, o: HitOpts): { dmg: number; o: HitOpts } {
  const M = mind(def), p = s.player;
  if (!M.on || o.noScale) return { dmg, o };
  const mineHit = att === p;
  const [fx, fz] = s.fwd(def);
  const ax = att.pos[0] - def.pos[0], az = att.pos[2] - def.pos[2], al = Math.hypot(ax, az) || 1;
  const fromBehind = (ax * fx + az * fz) / al < -0.35;
  const basic = !o.skill || o.skill === '_throw';
  // 架: a parry up
  if (M.parryTill > s.time && !o.ranged) {
    M.parryTill = 0;
    s.text(def, '架开', '#fde68a');
    s.vfx('sparkBurst', [def.pos[0], def.pos[1] + 1.2, def.pos[2]], 10, '#fde68a', 3, 0.05, 'up', 1);
    if (s.dist(att, def) < 3.5) s.hit(def, att, 50, { knock: 5, heavy: true, dur: 0.4, color: '#fca5a5' });
    return { dmg: 0, o };
  }
  // 拨箭
  if (o.ranged && knows(s, def, 'shan4') && (ax * fx + az * fz) / al > 0.35 && chance(M, 0.3)) {
    s.text(def, '拨开', '#e5e7eb');
    s.vfx('sparkBurst', [def.pos[0], def.pos[1] + 1.3, def.pos[2]], 6, '#e5e7eb', 3, 0.04, 'up', 1);
    return { dmg: 0, o };
  }
  if (mineHit) {
    if (o.ranged) learn(s, def, 'shan', 1);
    if (basic && !o.ranged) {
      if (p.combo === 2) learn(s, def, 'chai', 2);
      else if (p.combo === 1) learn(s, def, 'chai', 1);
    }
    if (fromBehind) learn(s, def, 'rao', 2);
    if (!basic && s.dist(att, def) > 7) learn(s, def, 'shan', 0.5);
    else if (!basic && SKILLS[o.skill!]?.mp > 20) learn(s, def, 'bi', 0.5);
  }
  let k = 1;
  if (fromBehind && knows(s, def, 'rao1')) k *= 0.8;
  if (!basic && knows(s, def, 'bi4')) k *= 0.8;
  if (basic && p.combo === 2 && knows(s, def, 'chai3')) k *= 0.85;
  if (knows(s, def, 'chai3') && (o.launch || o.down)) o = { ...o, launch: undefined, down: undefined, knock: Math.min(o.knock ?? 3, 3), heavy: true };
  // its answers, a beat later
  if (!(def as any).giant && def.hp > dmg * k) {
    M.hits = M.hits.filter((t) => t > s.time - 1.2);
    M.hits.push(s.time);
    if (fromBehind && knows(s, def, 'rao4') && ready(s, M, 'spin', 4)) M.react = { kind: 'spin', at: s.time + 0.14 };
    else if (basic && p.combo === 1 && knows(s, def, 'chai1') && chance(M, 0.4) && ready(s, M, 'back', 2)) M.react = { kind: 'back', at: s.time + 0.14 };
    else if (M.hits.length >= 2 && knows(s, def, 'chai2') && chance(M, 0.5) && ready(s, M, 'counter', 3)) M.react = { kind: 'counter', at: s.time + 0.14 };
    else if (basic && p.combo === 0 && knows(s, def, 'chai4') && chance(M, 0.25) && ready(s, M, 'parry', 3)) M.react = { kind: 'parry', at: s.time + 0.05 };
  }
  return { dmg: dmg * k, o };
}
/** a boss's blows: harder for what it knows, harder still 红血; the blow after your potion (断药) heavier */
export function bmDealt(s: Sim, att: Fighter): number {
  const M = mind(att);
  if (!M.on) return 1;
  let k = (1 + PER_NODE.dmg * nodesOf(s, att)) * (M.red ? 1.2 : 1);
  if ((att as any).bmRush > s.time) {
    (att as any).bmRush = 0;
    k *= 1.3;
  }
  return k;
}
/** it fell to you: it pays for what it knew */
export function bmBeaten(s: Sim, f: Fighter) {
  const M = mind(f), m = memo(s, f), n = nodesOf(s, f), P = s.progress;
  m.lost++;
  m.best = Math.max(m.best, n);
  M.on = false;
  M.red = false;
  (f as any).red = false;
  if ((f as any).bmBase) f.maxHp = (f as any).bmBase;
  if (n > 0) {
    const coins = Math.round(n * (20 + P.level * 2) * (1 + PER_NODE.pay * n * 0.5));
    P.coins = (P.coins ?? 0) + coins;
    s.toast(`你破了它学会的 ${n} 招：多得 ${coins} 文`);
    if (n >= 10 && !(P.titles ?? []).includes('知己知彼')) {
      (P.titles ??= []).push('知己知彼');
      s.toast('得了个名号：「知己知彼」');
    }
    if (n >= MAX_NODES && !(P.titles ?? []).includes('破尽千招')) {
      (P.titles ??= []).push('破尽千招');
      s.toast('得了个名号：「破尽千招」');
    }
  }
  save(P);
}
/** it put you down */
export function bmWon(s: Sim, f: Fighter) {
  const m = memo(s, f);
  m.won++;
  // it learns most from a fight it won
  for (const B of BRANCHES) if (m.les[B.id] > 0) learn(s, f, B.id, 2);
  save(s.progress);
}
/** the extra the kill's own pay is multiplied by (sim's kill uses it for xp) */
export const bmPay = (s: Sim, f: Fighter) => 1 + PER_NODE.pay * nodesOf(s, f);
export const isRed = (f: Fighter) => !!(f as any).red;
