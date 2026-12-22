// 首领巢穴 in the sim (layout in lairs.ts). Owner 2026-12: the bosses are not out in plain sight and nothing points at
// them: you come on a lair's way in by roaming (then it's on the map), and inside nobody is waiting: each lair has its
// own odd way to call its boss out (`RITES`): blood on four bone candles, the frozen pond under the moon, three bronze
// bells in the day's order, 马奶酒 into the obo's bowl, five dead men's spears pulled from the sand, the gu-mother's nests
// burned, three conches blown together. Beaten, or left alone a minute, the boss goes back to the dark until called again.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { ROOMS, roomAt, type Room } from './interiors';
import { DENS } from './foes';
import { LAIRS, LAIR_KIND_NAME, RITES, lairById, lairDen, lairDoor, type Lair } from './lairs';
import { bag } from './play';

interface RiteSt {
  summoned: boolean;
  /** when each candle / conch went (time), -1e9 when not */
  at: number[];
  /** spears pulled, nests burned (this calling) */
  done: boolean[];
  /** bells struck so far in order */
  seq: number[];
  /** seconds stood on the pond under the moon */
  moon: number;
  /** seconds with nobody in the room while it's out */
  alone: number;
  /** when the boss was called (for the rising) */
  calledAt: number;
}
interface LairSt {
  t: number;
  rite: Record<string, RiteSt>;
}
const ST = (s: Sim): LairSt => ((s as any).lairSt ??= { t: 0, rite: {} });
const R_OF = (L: Lair) => ROOMS.find((r) => r.lair === L.id)!;
export const riteOf = (s: Sim, id: string): RiteSt =>
  (ST(s).rite[id] ??= { summoned: false, at: [-1e9, -1e9, -1e9, -1e9, -1e9], done: [false, false, false, false, false], seq: [], moon: 0, alone: 0, calledAt: -1e9 });
const bossOf = (s: Sim, L: Lair) => s.fighters.find((f) => (f as any).lair === L.id) as Fighter | undefined;
const done = (s: Sim) => s.progress.done as any as Record<string, number>;
/** has this lair's way in been come upon */
export const lairFound = (s: Sim, L: Lair) => !!done(s)['lairf:' + L.id];
/** the bells' order today (a permutation of 0, 1, 2, the same for everyone on a day) */
export function bellOrder(day: number): number[] {
  const P = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  return P[((day * 7 + 3) % 6 + 6) % 6];
}
export const BELL_GLYPH = ['天', '地', '人'];
/** night by the clock: the moon's up */
const night = (s: Sim) => {
  const h = (s.clock as any).hour ?? 12;
  return h >= 19 || h < 5;
};

/** called last in the Sim constructor: the bosses go down into (or up onto) their lairs, and wait unseen */
export function toLairs(s: Sim) {
  for (const L of LAIRS) {
    const di = lairDen(L), R = R_OF(L);
    if (di < 0 || !R) continue;
    const boss = s.fighters.find((f) => (f as any).den === di && (f as any).boss && !(f as any).benched);
    if (!boss) continue;
    const g = (boss as any).giant;
    const move = (f: Fighter, x: number, z: number) => {
      f.home = [x, z];
      f.pos = [x, 0, z];
      f.vel = [0, 0, 0];
    };
    const cx = R.ox, cz = R.oz - 4;
    move(boss, cx, cz);
    boss.yaw = 0;
    (boss as any).room = R.id;
    (boss as any).lair = L.id;
    if (!g) {
      (boss as any).mode = 'tower';
      (boss as any).roomId = R.id;
    }
    for (const id of [...(g?.adds ?? []), ...(g?.helpers ?? [])]) {
      const f = s.fighters[id];
      if (f) move(f, cx, cz + 6);
    }
    hide(boss);
  }
  (s as any).riteTouch = riteTouch;
  (s as any).riteDo = riteDo;
}
/** back into the dark: not drawn, not thinking, not hurt, not counted */
function hide(f: Fighter) {
  f.hp = 0;
  f.respawn = undefined;
  (f as any).benched = true;
  (f as any).dormant = false;
}

/** the boss rises at the arena's middle */
function summon(s: Sim, L: Lair, R: Room) {
  const st = riteOf(s, L.id), f = bossOf(s, L);
  if (!f || st.summoned) return;
  st.summoned = true;
  st.calledAt = s.time;
  st.alone = 0;
  (f as any).benched = false;
  (s as any).revive(f);
  f.pos[1] = 0;
  f.yaw = 0;
  f.aggro = true;
  const g = (f as any).giant;
  if (g) g.awake = true;
  s.shake(0.9, R.ox, R.oz - 4);
  s.vfx('groundSlam', [R.ox, 0.1, R.oz - 4], 1.6, '#c8b090');
  s.vfx('dustPuff', [R.ox, 0.2, R.oz - 4], 24, 2.4, 5, 1.4, '#b8a890');
  const LINE: Record<string, string> = {
    xueku: '四根骨烛一齐爆出血光，血池翻滚，雷彪从池底站了起来。',
    hanyue: '月光落在冰面上，一声长嗥从谷顶传下来。天狼踏着冰雾落进谷底。',
    tongtai: '三钟余音未散，铜台中央的齿轮倒转，镇阙铜人从台心升了上来。',
    yingtai: '马奶酒洒进银碗，经幡一齐倒向一边。一只苍鹰掠过台边，赫连铁穹落在了敖包前。',
    heifeng: '最后一杆枪拔出来，峡里的风一下子停了。马蹄声从峡口传来：拓跋烈来收他的枪了。',
    zhanggu: '三巢俱焚，谷里的毒雾忽然倒卷。乌桑从雾里走出来，脸上爬满了虫。',
    jingku: '三螺齐鸣，海水往后退了十丈，又轰地涌回来。邓沧澜踩着浪头上了岸。',
  };
  s.pushNote({ title: `${L.name} · ${f.name}`, text: LINE[L.id] ?? `${f.name}出现了。` });
  s.toast(`${f.name}现身了！`);
}

/** what's within reach in a lair (play.ts touchable asks through `s.riteTouch`) */
export function riteTouch(s: Sim, by: Fighter = s.player): { label: string; d: number; id: number } | null {
  const R = by === s.player ? (s.indoor >= 0 ? ROOMS[s.indoor] : null) : roomAt(by.pos[0], by.pos[2]);
  const L = lairById(R?.lair);
  if (!R || !L) return null;
  const rite = RITES[L.id], st = riteOf(s, L.id), p = by.pos;
  if (st.summoned || rite.kind === 'moon') return null;
  let best: { label: string; d: number; id: number } | null = null;
  rite.pts.forEach(([x, z], k) => {
    const d = Math.hypot(R.ox + x - p[0], R.oz + z - p[2]);
    if (d > 2.8 || (best && best.d < d)) return;
    let label = '';
    if (rite.kind === 'candles') label = s.time - st.at[k] < 25 ? '骨烛（燃着）' : '以血点烛';
    else if (rite.kind === 'gongs') label = k === 3 ? '看铜牌' : `敲铜钟 · ${BELL_GLYPH[k]}`;
    else if (rite.kind === 'offer') label = '往银碗里敬马奶酒';
    else if (rite.kind === 'spears') label = st.done[k] ? '' : '拔枪';
    else if (rite.kind === 'nests') label = st.done[k] ? '' : '烧蛊巢';
    else if (rite.kind === 'conch') label = '吹海螺';
    if (label) best = { label, d, id: k };
  });
  return best;
}
/** F on one of them */
export function riteDo(s: Sim, k: number, by: Fighter = s.player) {
  const R = by === s.player ? (s.indoor >= 0 ? ROOMS[s.indoor] : null) : roomAt(by.pos[0], by.pos[2]);
  const L = lairById(R?.lair);
  if (!R || !L) return;
  const rite = RITES[L.id], st = riteOf(s, L.id), p = by;
  if (st.summoned) return;
  const [x, z] = rite.pts[k];
  const at: [number, number, number] = [R.ox + x, 1.2, R.oz + z];
  switch (rite.kind) {
    case 'candles': {
      if (s.time - st.at[k] < 25) return s.toast('这根已经燃着了。');
      // your own blood for the oil: an eighth of your life, never the last of it
      p.hp = Math.max(1, p.hp - Math.round(p.maxHp * 0.08));
      st.at[k] = s.time;
      s.vfx('sparkBurst', at, 10, '#ff3a20', 3, 0.1);
      const lit = st.at.slice(0, 4).filter((t) => s.time - t < 25).length;
      s.toast(lit < 4 ? `骨烛燃起（${lit} / 4）。烛火只撑得住一会儿。` : '四烛齐燃！');
      if (lit >= 4) summon(s, L, R);
      return;
    }
    case 'gongs': {
      const order = bellOrder(s.clock.day);
      if (k === 3) return s.toast(`铜牌上刻着：先${BELL_GLYPH[order[0]]}，次${BELL_GLYPH[order[1]]}，后${BELL_GLYPH[order[2]]}。（每天不同）`);
      s.say(at[0], 3.5, at[2], '当——');
      s.shake(0.2, at[0], at[2]);
      if (order[st.seq.length] !== k) {
        st.seq = [];
        p.hp = Math.max(1, p.hp - Math.round(p.maxHp * 0.06));
        s.vfx('sparkBurst', [p.pos[0], p.pos[1] + 1, p.pos[2]], 14, '#ffe08a', 5, 0.1);
        return s.toast('次序错了！铜台里窜出一道电光，三钟的余音全断了。');
      }
      st.seq.push(k);
      if (st.seq.length < 3) return s.toast(`钟声未绝（${st.seq.length} / 3）`);
      st.seq = [];
      return summon(s, L, R);
    }
    case 'offer': {
      const B = bag(s.progress);
      if (!(B.kumis > 0)) return s.toast('银碗是空的。你身上没有马奶酒（敕勒川金娘那里有卖，要北境友善）。');
      B.kumis--;
      if (B.kumis <= 0) delete B.kumis;
      return summon(s, L, R);
    }
    case 'spears':
    case 'nests': {
      if (st.done[k]) return;
      st.done[k] = true;
      if (rite.kind === 'nests') {
        // the swarm stings as it burns
        p.hp = Math.max(1, p.hp - Math.round(p.maxHp * 0.05));
        s.vfx('fireColumn', [at[0], 0, at[2]], 1.6, '#ff8a3a');
      } else s.vfx('dustPuff', [at[0], 0.3, at[2]], 12, 1, 3, 0.9, '#c89a6a');
      const n = st.done.slice(0, rite.pts.length).filter(Boolean).length;
      if (n < rite.pts.length) return s.toast(rite.kind === 'spears' ? `拔出一杆锈枪（${n} / 5）。峡里的风更紧了。` : `一个蛊巢烧成了灰（${n} / 3）。`);
      return summon(s, L, R);
    }
    case 'conch': {
      st.at[k] = s.time;
      s.say(at[0], 3, at[2], '呜——');
      const n = st.at.slice(0, 3).filter((t) => s.time - t < 30).length;
      if (n < 3) return s.toast(`海螺长鸣（${n} / 3），要在半盏茶里吹响三只。`);
      return summon(s, L, R);
    }
  }
}

/** every frame: discovering ways in, the moon's rite, the boss going back to the dark */
export function stepLairs(s: Sim, dt: number) {
  const S = ST(s), p = s.player;
  // standing on the frozen pond at night (寒月谷)
  const inR = s.indoor >= 0 ? ROOMS[s.indoor] : null, inL = lairById(inR?.lair);
  {
    // (you, or a 联机 guest standing on it: the host runs it)
    const mR = ROOMS.find((r) => r.lair === 'hanyue')!, mL = lairById('hanyue')!, st = riteOf(s, 'hanyue'), [px, pz] = RITES.hanyue.pts[0];
    const on = [p, ...s.guestBodies.filter((g) => !(g as any).benched)].some((b) => b.hp > 0 && Math.hypot(mR.ox + px - b.pos[0], mR.oz + pz - b.pos[2]) < 5);
    if (!st.summoned && on) {
      if (!night(s)) {
        if (st.moon === 0) s.toast('冰面上只有你的影子。爪印绕着湖心，可白天什么都不会来。');
        st.moon = -1; // said once per visit to the pond
      } else {
        if (st.moon < 0) st.moon = 0;
        const before = Math.floor(st.moon);
        st.moon += dt;
        if (Math.floor(st.moon) !== before && st.moon < 8) s.toast(`月光落在冰上……（${Math.floor(st.moon)} / 8）`);
        if (st.moon >= 8) summon(s, mL, mR);
      }
    } else if (!on && st.moon !== 0) st.moon = 0;
  }
  S.t -= dt;
  if (S.t > 0) return;
  S.t = 0.5;
  lairFinds(s);
  for (const L of LAIRS) {
    const st = riteOf(s, L.id), f = bossOf(s, L);
    if (!f || !st.summoned) continue;
    const R = R_OF(L);
    // beaten: back to the dark (no 60 s respawn out in the open); called again the same way
    if (f.hp <= 0) {
      const a = f as any;
      a.lairDead ??= s.time;
      if (s.time - a.lairDead > 6) {
        a.lairDead = undefined;
        hide(f);
        Object.assign(st, { summoned: false, seq: [], moon: 0, alone: 0, at: st.at.map(() => -1e9), done: st.done.map(() => false) });
      }
      continue;
    }
    // nobody in its lair for a minute: it goes back down, whole
    const someone = s.indoor === R.id || s.guestBodies.some((g) => !(g as any).benched && Math.abs(g.pos[0] - R.ox) < R.w / 2 && Math.abs(g.pos[2] - R.oz) < R.d / 2);
    st.alone = someone ? 0 : st.alone + 0.5;
    if (st.alone > 60) {
      hide(f);
      Object.assign(st, { summoned: false, seq: [], moon: 0, alone: 0, at: st.at.map(() => -1e9), done: st.done.map(() => false) });
    }
  }
}

/** coming upon a way in (then it's on the map) and the first time into a lair (its card); a 联机 guest runs this too */
export function lairFinds(s: Sim) {
  const D = done(s), p = s.player;
  const inR = s.indoor >= 0 ? ROOMS[s.indoor] : null, inL = lairById(inR?.lair);
  if (inL && !D['lair:' + inL.id]) {
    D['lair:' + inL.id] = 1;
    D['lairf:' + inL.id] = 1;
    s.pushNote({ title: `${LAIR_KIND_NAME[inL.kind]} · ${inL.name}`, text: `${inL.intro}\n\n${RITES[inL.id].hint}` });
  }
  if (s.indoor >= 0) return;
  // a boss's camp shows on the maps only once you've come upon it yourself (owner: no pointing at bosses):
  // within 90 m of it, or its lair's way in found
  DENS.forEach((d, i) => {
    if (!(d.boss || d.peak) || D['bossf:' + i]) return;
    if (Math.hypot(p.pos[0] - d.x, p.pos[2] - d.z) < 90) D['bossf:' + i] = 1;
  });
  for (const L of LAIRS) if (D['lairf:' + L.id]) D['bossf:' + lairDen(L)] = 1;
  for (const L of LAIRS) {
    if (D['lairf:' + L.id]) continue;
    const d = lairDoor(L);
    if (Math.hypot(p.pos[0] - d.x, p.pos[2] - d.z) < 18) {
      D['lairf:' + L.id] = 1;
      s.toast(`你发现了一处${LAIR_KIND_NAME[L.kind]}的入口：${L.name}。`);
    }
  }
}
