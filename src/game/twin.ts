// 天工阙 · 阴阳机关城 at work (layout in twinLayout.ts, the colossus in twinBoss.ts, drawn by render/Twin.tsx). A run
// starts when you step in and is forgotten when you leave. Everything is done with the body, in the hall:
//   印: each of the two takes a seal (阳 or 阴) off its pedestal. A shielded automaton takes full blows only from the
//       other seal; two of you striking the same foe within 0.7 s is a 阴阳合击 (x1.8, it reels). Stand together and
//       press T to swap seals.
//   齿轮廊: three great gears turn over a pit and carry whoever stands on them; blades swing across them and their hubs
//       blow steam. Fall and you climb back at the start, hurt. Past them an ambush, then the two plates held together.
//   悬光桥: walk the bronze mirror round (it turns as you push its arm) until the beam strikes the crystal across the
//       chasm and a bridge of light stands over it. Whoever lets go lets the mirror swing back and the bridge go out.
//       镇光傀 walk into the beam to cut it. Across, crossbow turrets fire on the winch that lets the drawbridge down.
//   铜人阵: three waves of shielded automatons and shield bearers (blows to the front ring off them), then a power core
//       carried to the socket by the far gate: whoever holds it walks slowly and can't fight, and can throw it (F) to
//       the other; the automatons go for whoever has it.
//   千机殿: the colossus (twinBoss.ts).
// Alone you have 公输灵, a 墨家 mechanist, who does the other half of every job. With a friend (联机) the two of you do.
import type { Sim } from './sim';
import type { Fighter, InputState } from './types';
import type { FoeKind } from './foes';
import { ROOMS, type Room } from './interiors';
import {
  ALCOVES, ARENA, CHASM, CHEST, CORE_AT, CRYSTAL, DRAWBRIDGE, GATE_HALF, GATE_Z, GEARS, LIGHT_BRIDGE, MIRROR, NICHES, PEDESTALS, PENDULUMS, PEND_TOP, PIT, PLATES, POL_COL, POL_NAME,
  SOCKET, SPAWN_LZ, STAGES, SUN, TURRETS, VENT, VESTIBULE, WINCH, other, stageAt, twinFloorLocal, type Pol,
} from './twinLayout';
import { addTitle, done, earn, giveXp } from './play';
import { addRep } from './rep';
import { giveMats } from './forge';
import { save } from './progress';
import { bossBeaten, bossStep, bossTaken, bossThink, makeBoss, bossRevive, bossCoreHit, bossSpot } from './twinBoss';

export const TW_THEME = 'twin';
/** the automatons: bronze men with fists (the 拳师's), their seal in their shield */
export const TW_KIND: FoeKind = { name: '机关铜人', model: 'foe-jia-yang.glb', house: 'quanshi', ranged: false, color: '#c9a36a', skills: ['crushing_fist', 'chain_punch'] };
const MODEL: Record<Pol, string> = { yang: 'foe-jia-yang.glb', yin: 'foe-jia-yin.glb' };

export type CoreState = 'hidden' | 'rest' | 'held' | 'air' | 'floor' | 'set';
export interface TwBolt { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number }
export interface TwRun {
  room: number;
  t: number;
  /** the furthest stretch anyone of you has reached */
  reached: number;
  gates: boolean[];
  /** each of you: the seal (fighter id → seal) */
  seal: Record<number, Pol>;
  swapT: number;
  // 齿轮廊
  ambush: number; // 0 not yet, 1 fighting, 2 beaten
  plateT: number;
  // 悬光桥
  mirA: number; // where the mirror's face points (x = cos, z = sin)
  holder: number;
  lit: boolean;
  litK: number; // the bridge's light 0..1 (it fades in, and flickers 0.6 s before it goes)
  cutBy: number;
  beam: [number, number, number, number]; // the reflected beam: from x, z, to x, z (room-local)
  blockers: number; // 0 none yet, 1 walking, 2 beaten
  guards2: number; // the men on the near ledge once someone is across
  drawn: number;
  cranker: number;
  turrets: { hp: number; aim: number; cd: number; sight: number; tgt: number }[];
  bolts: TwBolt[];
  // 铜人阵
  wave: number; // 0 not yet, 1..3 waves, 4 the core
  waveT: number;
  core: { st: CoreState; by: number; x: number; z: number; y: number; ax: number; az: number; bx: number; bz: number; t: number; T: number };
  spawnT: number;
  // 千机殿
  boss: number;
  lanterns: number;
  ringA: number;
  chest: boolean;
  /** trap cooldowns per body; who last struck what (合击) */
  hurt: Record<number, number>;
  last: Record<number, { by: number; pol: Pol; t: number }>;
  heCd: Record<number, number>;
  partner: number;
  /** what the colossus is doing (twinBoss.ts) */
  b: any;
}
interface TwState {
  run: TwRun | null;
  men: number[];
  blk: number[];
  partner: number;
  boss: number;
}
export const TW = (s: Sim): TwState => ((s as any).tw ??= { run: null, men: [], blk: [], partner: -1, boss: -1 });
export const twRun = (s: Sim): TwRun | null => TW(s).run;
export const twRoom = (): Room | undefined => ROOMS.find((r) => r.theme === TW_THEME);
/** what the floor needs to know (module-level: floorAt has no sim; one sim per page) */
export const TW_LIVE = { on: false, lit: false, drawn: 0, room: -1 };
export function twinFloor(r: Room, x: number, z: number) {
  return twinFloorLocal(x - r.ox, z - r.oz, TW_LIVE.lit, TW_LIVE.drawn);
}
const L = (R: Room, f: Fighter): [number, number] => [f.pos[0] - R.ox, f.pos[2] - R.oz];
const W = (R: Room, lx: number, lz: number): [number, number] => [R.ox + lx, R.oz + lz];
const inside = (R: Room, f: Fighter) => Math.abs(f.pos[0] - R.ox) < R.w / 2 + 1 && Math.abs(f.pos[2] - R.oz) < R.d / 2 + 1;

/** the two of you (or more, with friends): you, 公输灵 when she's with you, guests' bodies in the hall */
export function party(s: Sim): Fighter[] {
  const run = twRun(s), R = twRoom();
  if (!run || !R) return [];
  return s.fighters.filter((f) => (f === s.player || f.id === run.partner || (f as any).remote) && !(f as any).benched && inside(R, f));
}
export const isParty = (s: Sim, f: Fighter) => {
  const run = twRun(s);
  return !!run && (f === s.player || f.id === run.partner || !!(f as any).remote);
};
export const sealOf = (s: Sim, f: Fighter): Pol | undefined => twRun(s)?.seal[f.id];

// ================================================================ the bodies, benched in the hall (Sim constructor, last)
export function makeTwin(s: Sim) {
  const S = s as any, st = TW(s), R = twRoom();
  if (!R) return;
  // sixteen automatons (waves, the ambush, the near-ledge men, the boss's adds): 阳 and 阴 in turn; four of them bear shields
  for (let k = 0; k < 16; k++) {
    const pol: Pol = k % 2 ? 'yin' : 'yang';
    const f = S.make('sect', 'quanshi', pol === 'yang' ? '阳甲铜人' : '阴甲铜人', MODEL[pol], 20, R.ox, R.oz) as Fighter;
    const a = f as any;
    f.hp = 0;
    a.benched = true;
    a.pooled = true;
    a.foeKind = { ...TW_KIND, model: MODEL[pol] };
    a.tw = { pol, guard: false };
    st.men.push(f.id);
  }
  // two 镇光傀 (tall: the beam passes over everyone else's head)
  for (let k = 0; k < 2; k++) {
    const pol: Pol = k ? 'yin' : 'yang';
    const f = S.make('sect', 'quanshi', '镇光傀', MODEL[pol], 20, R.ox, R.oz) as Fighter;
    const a = f as any;
    f.hp = 0;
    a.benched = true;
    a.pooled = true;
    a.foeKind = { ...TW_KIND, model: MODEL[pol] };
    a.tw = { blocker: true };
    a.bodyScale = 1.55;
    st.blk.push(f.id);
  }
  // 公输灵
  const p = S.make('ally', 'jiguan', '公输灵', 'ally-gongshu.glb', 20, R.ox, R.oz) as Fighter;
  const pa = p as any;
  p.hp = 0;
  pa.benched = true;
  pa.tw = { partner: true };
  pa.twPartner = true;
  pa.ranged = true;
  st.partner = p.id;
  // 千机巨像
  st.boss = makeBoss(s, R);
}

// ================================================================ in and out
function begin(s: Sim, R: Room) {
  const st = TW(s);
  st.run = {
    room: R.id, t: 0, reached: 0, gates: [false, false, false, false], seal: {}, swapT: 0,
    ambush: 0, plateT: 0,
    mirA: MIRROR.rest, holder: -1, lit: false, litK: 0, cutBy: -1, beam: [MIRROR.x, MIRROR.z, MIRROR.x - 20, MIRROR.z], blockers: 0, guards2: 0, drawn: 0, cranker: -1,
    turrets: TURRETS.map(() => ({ hp: 3, aim: 0, cd: 2 + Math.random(), sight: 0, tgt: -1 })), bolts: [],
    wave: 0, waveT: 0, core: { st: 'hidden', by: -1, x: CORE_AT.x, z: CORE_AT.z, y: 1.1, ax: 0, az: 0, bx: 0, bz: 0, t: 0, T: 0 }, spawnT: 0,
    boss: st.boss, lanterns: 3, ringA: 0, chest: false, hurt: {}, last: {}, heCd: {}, partner: -1, b: null,
  };
  TW_LIVE.on = true;
  TW_LIVE.room = R.id;
  TW_LIVE.lit = false;
  TW_LIVE.drawn = 0;
  const D0 = done(s.progress);
  if (!D0['tw:seen']) {
    D0['tw:seen'] = 1;
    s.pushNote({
      title: '双人副本 · 天工阙',
      text: '石门在身后合上，四面响起齿轮咬合的声音。墨家先人在这山腹里造了一座机关城，城里的一切都分阴阳。\n\n门口两座印台，一阴一阳。机关铜人身上的护盾也分阴阳：阳盾只怕阴印，阴盾只怕阳印。两个人同时打中同一个敌人，就是「阴阳合击」。\n\n站在一起按 T，可以互换印记。',
    });
  }
  s.toast('天工阙：两座印台，一阴一阳，各站上一座');
}
function end(s: Sim) {
  const st = TW(s), run = st.run;
  if (!run) return;
  for (const id of [...st.men, ...st.blk]) bench(s.fighters[id]);
  bench(s.fighters[st.partner]);
  bossRevive(s, true);
  st.run = null;
  TW_LIVE.on = false;
  TW_LIVE.lit = false;
  TW_LIVE.drawn = 0;
  s.teles = s.teles.filter((m) => m.owner !== st.boss);
}
function bench(f: Fighter | undefined) {
  if (!f) return;
  f.hp = 0;
  (f as any).benched = true;
  f.respawn = undefined;
  (f as any).focus = undefined;
}
function lvl(s: Sim) {
  return Math.max(20, s.progress.level) + 2;
}
/** call up an automaton at a room-local spot */
function callMan(s: Sim, R: Room, lx: number, lz: number, o: { pol?: Pol; guard?: boolean; focus?: number } = {}): Fighter | null {
  const st = TW(s);
  const id = st.men.find((i) => {
    const f = s.fighters[i];
    return f.hp <= 0 && (f as any).benched && (o.pol === undefined || (f as any).tw.pol === o.pol);
  }) ?? st.men.find((i) => s.fighters[i].hp <= 0 && (s.fighters[i] as any).benched);
  if (id === undefined) return null;
  const f = s.fighters[id], a = f as any;
  const L0 = lvl(s);
  f.level = L0;
  a.tw.guard = !!o.guard;
  f.name = o.guard ? '持盾铜卫' : a.tw.pol === 'yang' ? '阳甲铜人' : '阴甲铜人';
  f.maxHp = Math.round((180 + L0 * 55) * (o.guard ? 1.2 : 0.7));
  const [x, z] = W(R, lx, lz);
  f.home = [x, z];
  a.benched = false;
  a.mode = 'tower';
  a.roomId = R.id;
  a.elite = !!o.guard;
  a.focus = o.focus;
  (s as any).revive(f);
  f.pos = [x, 0, z];
  f.aggro = true;
  f.st.invuln = 0.8;
  a.netDirty = true;
  s.faceTo(f, s.player.pos[0], s.player.pos[2]);
  // out of the wall in a burst of steam and sparks
  s.vfx('dustPuff', [x, 0.2, z], 18, 0.8, 2.6, 1.1, '#cfcfcf');
  s.vfx('sparkBurst', [x, 1.2, z], 16, '#ffcf7a', 6, 0.08, 'up', 0.9);
  return f;
}
const aliveMen = (s: Sim) => TW(s).men.filter((i) => s.fighters[i].hp > 0 && !(s.fighters[i] as any).benched);

/** a blow from the hall itself (never the last of you): steam, blades, bolts, a fall */
function trap(s: Sim, f: Fighter, frac: number, label: string, o: { knock?: number; launch?: number; fromX?: number; fromZ?: number; cool?: number } = {}) {
  const run = twRun(s)!;
  if ((run.hurt[f.id] ?? 0) > run.t || f.hp <= 0 || f.st.invuln > 0) return false;
  run.hurt[f.id] = run.t + (o.cool ?? 1);
  const n = Math.max(1, Math.min(f.hp - 1, Math.round(f.maxHp * frac)));
  const att = { id: -11, team: 'sect', name: label, pos: [o.fromX ?? f.pos[0], f.pos[1], o.fromZ ?? f.pos[2]], hp: 1, maxHp: 1, st: { rage: 0, crit: 0, buffAtk: 0, weak: 0 } } as unknown as Fighter;
  s.hit(att, f, n, { noScale: true, knock: o.knock, launch: o.launch, down: o.launch ? 0.7 : undefined, heavy: !!(o.launch || (o.knock ?? 0) > 6), fromX: o.fromX, fromZ: o.fromZ, color: '#ff8a5a' });
  s.text(f, label, '#fca5a5');
  return true;
}

// ================================================================ the step (host and alone)
export function stepTwin(s: Sim, dt: number) {
  const st = TW(s), R = twRoom();
  const p = s.player;
  const inHall = !!R && s.indoor === R.id;
  if (!R || !inHall || p.hp <= 0 && !st.run) {
    if (st.run && !inHall) end(s);
    return;
  }
  if (!st.run) begin(s, R);
  const run = st.run!;
  run.t += dt;
  run.swapT = Math.max(0, run.swapT - dt);
  TW_LIVE.room = R.id;
  const us = party(s);
  // 公输灵 comes when you're on your own (with a friend in the hall she stays out)
  const friends = us.some((f) => (f as any).remote);
  const pf = s.fighters[st.partner];
  if (!friends && run.partner < 0) {
    run.partner = st.partner;
    const [x, z] = W(R, 1.6, SPAWN_LZ - 1);
    pf.home = [x, z];
    (pf as any).benched = false;
    pf.level = s.progress.level;
    pf.maxHp = Math.round((150 + s.progress.level * 62) * 1.6);
    (s as any).revive(pf);
    pf.pos = [x, 0, z];
    s.faceTo(pf, x, z - 5);
    s.text(pf, '公输灵', '#d6a35c');
    s.toast('公输灵：「这城我祖上造的，机关都要两个人才开得了。你挑一座印台，另一座归我。」');
  } else if (friends && run.partner >= 0) {
    bench(pf);
    const sl = run.seal[run.partner];
    delete run.seal[run.partner];
    run.partner = -1;
    s.toast('朋友来了，公输灵退到一边：「两位请。」');
    // her seal goes to the friend without one
    const fr = us.find((f) => (f as any).remote && !run.seal[f.id]);
    if (fr && sl) run.seal[fr.id] = sl;
  }
  // how far in
  for (const f of us) {
    const [, lz] = L(R, f);
    const k = stageAt(lz);
    if (k > run.reached && f === p) {
      run.reached = k;
      s.toast(`${STAGES[k].name}：${STAGES[k].how}`);
    }
  }
  // the gates hold whoever isn't through
  for (const f of s.fighters) if (f.hp > 0 && !(f as any).benched && inside(R, f)) pushTwGates(run, R, f);
  stepSeals(s, R, run, us);
  stepGears(s, R, run, us, dt);
  stepBridge(s, R, run, us, dt);
  stepArray(s, R, run, us, dt);
  bossStep(s, R, run, us, dt);
  // falls: into the pit or the chasm. You climb back at the start of the stretch, hurt (an automaton is lost)
  // 公输灵 never falls far: her grapple bites the ledge and pulls her up
  if (pf && run.partner >= 0 && pf.hp > 0 && pf.pos[1] < -1.2 && !(pf as any).twFly) {
    const [cx, cz] = checkpoint(run, (pf as any).twLastZ ?? pf.pos[2] - R.oz);
    (pf as any).twFly = { pts: [[cx + 1.5, cz]], k: 0, t: 0, from: [pf.pos[0] - R.ox, pf.pos[2] - R.oz] };
  }
  for (const f of s.fighters) {
    if ((f as any).benched || f.hp <= 0 || !inside(R, f) || f.pos[1] > -3.2) continue;
    if (isParty(s, f)) fallBack(s, R, f);
    else {
      f.hp = 0;
      (f as any).benched = true;
      f.respawn = undefined;
    }
  }
  TW_LIVE.lit = run.lit || run.litK > 0.05;
  TW_LIVE.drawn = run.drawn;
}
/** where you climb back after a fall, or get up after going down */
export function checkpoint(run: TwRun, lz: number): [number, number] {
  const k = stageAt(lz);
  if (k === 0) return [0, SPAWN_LZ - 1];
  if (k === 1) return lz < PIT.z1 ? [0, 41] : [0, 71.5];
  if (k === 2) return lz < CHASM.z1 ? [0, 4] : [0, 33];
  if (k === 3) return [0, -3];
  void run;
  return [VESTIBULE.x, VESTIBULE.z];
}
function fallBack(s: Sim, R: Room, f: Fighter) {
  const run = twRun(s)!;
  // which side you fell from: the side you came in on
  const lz = (f as any).twLastZ ?? f.pos[2] - R.oz;
  const [cx, cz] = checkpoint(run, lz);
  const [x, z] = W(R, cx + (f === s.player ? 0 : 1.5), cz);
  f.pos = [x, 0, z];
  f.vel = [0, 0, 0];
  f.grounded = true;
  if (run.holder === f.id) run.holder = -1;
  if (run.cranker === f.id) run.cranker = -1;
  if (run.core.st === 'held' && run.core.by === f.id) dropCore(s, R, run, f);
  const n = Math.round(f.maxHp * 0.1);
  f.hp = Math.max(1, f.hp - n);
  f.st.invuln = 1.5;
  s.setAct(f, 'down', 0.8, 'down');
  s.text(f, `-${n} 坠落`, '#fca5a5');
  if (f === s.player) s.toast('掉下去了……顺着铁链爬回了起点');
  s.vfx('dustPuff', [x, 0.2, z], 14, 0.6, 2, 1, '#b8b0a0');
}

// ================================================================ 双生台: the seals, the swap, the twin strike
function stepSeals(s: Sim, R: Room, run: TwRun, us: Fighter[]) {
  for (const pd of PEDESTALS) {
    if (Object.values(run.seal).includes(pd.pol)) continue;
    for (const f of us) {
      if (run.seal[f.id]) continue;
      const [lx, lz] = L(R, f);
      if (Math.hypot(lx - pd.x, lz - pd.z) > pd.r) continue;
      run.seal[f.id] = pd.pol;
      const [x, z] = W(R, pd.x, pd.z);
      s.vfx('kitSigil', [x, 0.05, z], 2.2, POL_COL[pd.pol], 1.4, 2, 'quanshi');
      s.vfx('ring', [x, 0.1, z], 3, POL_COL[pd.pol], 0.8, 0.2, 0.6);
      s.vfx('motes', 'glyph', 'rise', [f.pos[0], 0.4, f.pos[2]], 8, { r: 0.8, v: 1.2, vy: 2.4, color: POL_COL[pd.pol], glyph: pd.pol === 'yang' ? '天' : '静', life: 1.4 });
      s.text(f, `${POL_NAME[pd.pol]}印`, POL_COL[pd.pol]);
      s.shake(0.25, x, z);
      if (f === s.player) s.toast(`你领了${POL_NAME[pd.pol]}印：专打${POL_NAME[other(pd.pol)]}盾的铜人`);
      break;
    }
  }
  // 公输灵 takes what you didn't (she walks over: twPartnerThink)
  const both = Object.values(run.seal).length >= 2;
  if (both && !run.gates[0]) {
    run.gates[0] = true;
    gateFx(s, R, 0);
    s.toast('两枚印都有了主人：石门升起');
  }
}
/** T: two of you close together trade seals */
export function twSwap(s: Sim, f: Fighter = s.player) {
  const run = twRun(s);
  if (!run || run.swapT > 0 || !run.seal[f.id]) return false;
  const mate = party(s).find((o) => o !== f && run.seal[o.id] && s.dist(o, f) < 3.2 && o.hp > 0);
  if (!mate) {
    if (f === s.player) s.toast('要和同伴站在一起（三步以内）才能换印');
    return false;
  }
  const a = run.seal[f.id];
  run.seal[f.id] = run.seal[mate.id];
  run.seal[mate.id] = a;
  run.swapT = 3;
  const mx = (f.pos[0] + mate.pos[0]) / 2, mz = (f.pos[2] + mate.pos[2]) / 2;
  s.vfx('kitSigil', [mx, 0.06, mz], 2.6, '#f8f4e8', 1.1, 3, 'quanshi');
  s.vfx('haze', 'sphere', [mx, 1.1, mz], 3.2, 0.45, 0.8);
  s.vfx('bolt', [f.pos[0], 1.3, f.pos[2]], [mate.pos[0], 1.3, mate.pos[2]], POL_COL[run.seal[f.id]], 0.06, 0.3, 2);
  s.text(f, `${POL_NAME[run.seal[f.id]]}印`, POL_COL[run.seal[f.id]]);
  s.text(mate, `${POL_NAME[run.seal[mate.id]]}印`, POL_COL[run.seal[mate.id]]);
  return true;
}
/** a blow on something in the hall: the seals, the shields, the shield bearers' fronts, the twin strike, the colossus */
export function twTaken(s: Sim, att: Fighter, def: Fighter, dmg: number, o: { ranged?: boolean; noScale?: boolean }): number {
  const run = twRun(s), R = twRoom();
  if (!run || !R || !inside(R, def)) return dmg;
  const ours = isParty(s, att);
  if (def.id === run.partner && !ours) return dmg * 0.6; // 公输灵's mechanical armour
  if (!ours) return dmg;
  const tw = (def as any).tw as { pol?: Pol; guard?: boolean; blocker?: boolean } | undefined;
  if (!tw && def.id !== run.boss) return dmg;
  if (att.id === run.partner) dmg *= 1.25; // she hits a little under you
  const pol = run.seal[att.id];
  // a shield bearer turns its shield on you: only the sides and back are open
  if (tw?.guard && !o.noScale) {
    const fx = -Math.sin(def.yaw), fz = -Math.cos(def.yaw);
    const dx = att.pos[0] - def.pos[0], dz = att.pos[2] - def.pos[2], d = Math.hypot(dx, dz) || 1;
    if ((dx * fx + dz * fz) / d > 0.35) {
      s.text(def, '格挡', '#e5e7eb');
      s.vfx('sparkBurst', [def.pos[0] + fx * 0.7, 1.3, def.pos[2] + fz * 0.7], 18, '#ffe7a8', 8, 0.06, [fx, 0.3, fz], 0.7);
      s.vfx('motes', 'spark', 'fan', [def.pos[0] + fx * 0.7, 1.3, def.pos[2] + fz * 0.7], 10, { v: 6, size: 0.12 });
      if (!o.ranged && s.dist(att, def) < 3) {
        att.vel[0] = (dx / d) * 5;
        att.vel[2] = (dz / d) * 5;
        if (att.act === 'attack') s.setAct(att, 'hit', 0.28, 'hit');
      }
      return 0;
    }
    dmg *= 1.5; // round its side: wide open
  }
  // the seals against the shields
  if (tw?.pol && pol) {
    if (pol === tw.pol) {
      dmg *= 0.2;
      if ((run.hurt[-def.id - 100] ?? 0) < run.t) {
        run.hurt[-def.id - 100] = run.t + 0.6;
        s.text(def, `${POL_NAME[tw.pol]}盾`, POL_COL[tw.pol]);
        s.vfx('ring', [def.pos[0], 1.2, def.pos[2]], 1.1, POL_COL[tw.pol], 0.3, 0.12, 0);
        s.vfx('sparkBurst', [def.pos[0], 1.3, def.pos[2]], 10, POL_COL[tw.pol], 5, 0.06, undefined, 1);
      }
    } else dmg *= 1.35;
  }
  // the colossus: its armour, its cores, its kneel (twinBoss.ts)
  if (def.id === run.boss) dmg = bossTaken(s, R, run, att, def, dmg, pol);
  // 阴阳合击: the other seal struck the same thing just now
  const prev = run.last[def.id];
  if (pol) run.last[def.id] = { by: att.id, pol, t: run.t };
  if (pol && prev && prev.by !== att.id && prev.pol !== pol && run.t - prev.t < 0.7 && (run.heCd[def.id] ?? 0) <= run.t) {
    run.heCd[def.id] = run.t + 1.6;
    dmg *= 1.8;
    const y = def.pos[1] + (def.id === run.boss ? 3.5 : 1.2);
    s.vfx('kitSigil', [def.pos[0], 0.06, def.pos[2]], def.id === run.boss ? 4.5 : 2.4, '#f6f0dc', 0.9, 4, 'quanshi');
    s.vfx('haze', 'sphere', [def.pos[0], y, def.pos[2]], def.id === run.boss ? 6 : 3.4, 0.5, 1.2);
    s.vfx('ring', [def.pos[0], 0.15, def.pos[2]], def.id === run.boss ? 6 : 3.2, '#fff6d8', 0.5, 0.2, 0);
    s.vfx('bolt', [att.pos[0], 1.3, att.pos[2]], [def.pos[0], y, def.pos[2]], POL_COL[pol], 0.07, 0.25, 2);
    const by = s.fighters[prev.by];
    if (by) s.vfx('bolt', [by.pos[0], 1.3, by.pos[2]], [def.pos[0], y, def.pos[2]], POL_COL[prev.pol], 0.07, 0.25, 2);
    s.vfx('motes', 'glyph', 'burst', [def.pos[0], y, def.pos[2]], 6, { v: 5, glyph: '破', color: '#fff2c8', life: 0.9, size: 0.5 });
    s.text(def, '阴阳合击', '#fff2c8');
    s.shake(0.45, def.pos[0], def.pos[2]);
    s.hitstop = Math.max(s.hitstop, 0.14);
    if (def.id !== run.boss) {
      def.st.stun = Math.max(def.st.stun, 0.9);
      s.setAct(def, 'hit', 0.6, 'hit');
    }
    if (def.id === run.boss) bossCoreHit(s, run, def, 'he');
  }
  return dmg;
}
function gateFx(s: Sim, R: Room, k: number) {
  const [x, z] = W(R, 0, GATE_Z[k]);
  s.shake(0.5, x, z);
  s.vfx('dustPuff', [x, 0.3, z], 30, 3, 3, 1.4, '#a8a090');
  s.vfx('motes', 'gear', 'burst', [x, 3.5, z], 10, { r: 1.5, v: 4, size: 0.4 });
  s.vfx('haze', 'tube', [x - GATE_HALF, 2, z], [x + GATE_HALF, 2, z], 2, 0.6, 0.6);
}
/** a shut gate pushes a body back to its side */
export function pushTwGates(run: TwRun, R: Room, f: Fighter) {
  const fx = f.pos[0] - R.ox, fz = f.pos[2] - R.oz;
  for (let g = 0; g < 4; g++) {
    if (run.gates[g]) continue;
    const gz = GATE_Z[g];
    if (Math.abs(fx) < GATE_HALF + 0.3 && Math.abs(fz - gz) < 0.8) f.pos[2] = R.oz + gz + (fz >= gz ? 0.8 : -0.8);
  }
  (f as any).twLastZ = fz > PIT.z1 && fz < PIT.z0 ? (f as any).twLastZ ?? fz : fz > CHASM.z1 && fz < CHASM.z0 ? (f as any).twLastZ ?? fz : fz;
}

// ================================================================ 齿轮廊
export const gearAngle = (run: TwRun, k: number) => GEARS[k].w * run.t;
export const pendAngle = (t: number, k: number) => {
  const P = PENDULUMS[k];
  return P.amp * Math.sin((Math.PI * 2 * t) / P.period + P.ph);
};
/** a hub's steam: 0 quiet, 1 hissing (the warning), 2 blowing */
export function ventState(t: number, k: number) {
  const ph = (t + k * 1.7) % VENT.every;
  return ph < 0.45 ? 2 : ph > VENT.every - VENT.wind ? 1 : 0;
}
function stepGears(s: Sim, R: Room, run: TwRun, us: Fighter[], dt: number) {
  // the gears carry whoever stands on them (foes too)
  for (const f of s.fighters) {
    if ((f as any).benched || f.hp <= 0 || !inside(R, f) || Math.abs(f.pos[1]) > 0.35) continue;
    const [lx, lz] = L(R, f);
    if (lz > PIT.z0 || lz < PIT.z1) continue;
    for (const g of GEARS) {
      const dx = lx - g.x, dz = lz - g.z, d = Math.hypot(dx, dz);
      if (d > g.r) continue;
      const a = g.w * dt, c = Math.cos(a), si = Math.sin(a);
      // turning about the hub (x, z with +a counter-clockwise from above: z = sin)
      const nx = dx * c - dz * si, nz = dx * si + dz * c;
      f.pos[0] = R.ox + g.x + nx;
      f.pos[2] = R.oz + g.z + nz;
      if (f !== s.player) f.yaw -= a;
      break;
    }
  }
  // the blades and the steam
  for (const f of us) {
    const [lx, lz] = L(R, f);
    if (lz > PIT.z0 + 1 || lz < PIT.z1 - 1) continue;
    PENDULUMS.forEach((P, k) => {
      if (Math.abs(lz - P.z) > 1.3) return;
      const th = pendAngle(run.t, k), len = PEND_TOP - 1;
      const bx = Math.sin(th) * len, by = PEND_TOP - Math.cos(th) * len;
      if (Math.abs(lx - bx) > 1.1 || by > f.pos[1] + 2 || by < f.pos[1] - 0.4) return;
      const swing = Math.cos((Math.PI * 2 * run.t) / P.period + P.ph) >= 0 ? 1 : -1;
      const [wx, wz] = W(R, bx - swing * 2, lz);
      if (trap(s, f, 0.08, '摆刀', { knock: 10, fromX: wx, fromZ: wz, cool: 0.9 })) {
        s.vfx('sparkBurst', [f.pos[0], f.pos[1] + 1.2, f.pos[2]], 22, '#ffe2a8', 9, 0.07, [swing, 0.4, 0], 0.6);
        s.shake(0.35, f.pos[0], f.pos[2]);
      }
    });
    GEARS.forEach((g, k) => {
      if (ventState(run.t, k) !== 2 || Math.hypot(lx - g.x, lz - g.z) > VENT.r) return;
      const [hx, hz] = W(R, g.x, g.z);
      if (trap(s, f, 0.06, '蒸汽', { launch: 7.5, fromX: hx, fromZ: hz, cool: 0.8 })) s.vfx('haze', 'heat', [hx, 0.2, hz], 2.2, 3, 0.6, 1);
    });
  }
  // steam bursts: the look (once a burst)
  GEARS.forEach((g, k) => {
    const v = ventState(run.t, k);
    const key = -1000 - k;
    if (v === 2 && (run.hurt[key] ?? -1) < run.t) {
      run.hurt[key] = run.t + 1;
      const [hx, hz] = W(R, g.x, g.z);
      s.vfx('dustPuff', [hx, 0.4, hz], 26, 1.2, 6, 1.6, '#eef0f2');
      s.vfx('motes', 'puff', 'rise', [hx, 0.3, hz], 12, { r: 1.2, v: 1, vy: 7, size: 1.4, color: '#f4f6f8', life: 1.4 });
      s.vfx('haze', 'heat', [hx, 0.2, hz], 2.4, 5, 1, 1.2);
    }
  });
  // the ambush on the far ledge, then the plates
  const R1 = run;
  if (R1.ambush === 0 && us.some((f) => f.pos[2] - R.oz < PIT.z1 + 1.5 && f.pos[2] - R.oz > GATE_Z[1])) {
    R1.ambush = 1;
    const spots: [number, number, Pol][] = [[-15, 40.5, 'yang'], [15, 40.5, 'yin'], [-12.5, 38, 'yin'], [12.5, 38, 'yang']];
    for (const [x, z, pol] of spots) callMan(s, R, x, z, { pol });
    s.toast('两边墙板翻开，四具铜人走了出来！（阳盾怕阴印，阴盾怕阳印）');
  }
  if (R1.ambush === 1 && !aliveMen(s).length) {
    R1.ambush = 2;
    s.toast('铜人倒了：阳印站阳台，阴印站阴台，两人一起站住');
  }
  if (R1.ambush === 2 && !run.gates[1]) {
    let ok = 0;
    let wrong = false;
    for (const pl of PLATES) {
      const on = us.filter((f) => Math.hypot(f.pos[0] - R.ox - pl.x, f.pos[2] - R.oz - pl.z) < pl.r);
      if (on.some((f) => run.seal[f.id] === pl.pol)) ok++;
      else if (on.length) wrong = true;
    }
    if (wrong && (run.hurt[-2000] ?? 0) < run.t) {
      run.hurt[-2000] = run.t + 2.5;
      s.toast('印和台子对不上：阳印要站阳台，阴印要站阴台');
    }
    run.plateT = ok === 2 ? run.plateT + dt : Math.max(0, run.plateT - dt * 2);
    if (run.plateT >= 1.2) {
      run.gates[1] = true;
      gateFx(s, R, 1);
      s.toast('两块台子一起沉下去：石门开了');
      giveXp(s, 60 + s.progress.level * 4);
    }
  }
}

// ================================================================ 悬光桥
const HOLD_R = 1.6;
/** the mirror face that throws the beam straight down onto the crystal */
export const MIRROR_LOCK = -Math.PI * 0.75;
/** where the beam goes off the mirror (unit x, z) */
function reflect(a: number): [number, number] {
  const ux = Math.cos(a), uz = Math.sin(a);
  const d = 1 * ux; // incoming (1, 0)
  return [1 - 2 * d * ux, -2 * d * uz];
}
function stepBridge(s: Sim, R: Room, run: TwRun, us: Fighter[], dt: number) {
  // the holder walks the mirror's arm round; let go and it swings back on its counterweight
  const h = s.fighters[run.holder];
  if (h && (h.hp <= 0 || (h as any).benched || h.act === 'down' || h.act === 'dodge' || Math.hypot(h.pos[0] - R.ox - MIRROR.x, h.pos[2] - R.oz - MIRROR.z) > 2.8)) letGo(s, run, h);
  const H = s.fighters[run.holder];
  if (H && H.act === 'hit') {
    // a blow doesn't turn the mirror: the holder is held at its arm
    const b = run.mirA - Math.PI;
    H.pos[0] = R.ox + MIRROR.x + Math.cos(b) * HOLD_R;
    H.pos[2] = R.oz + MIRROR.z + Math.sin(b) * HOLD_R;
    H.vel[0] = H.vel[2] = 0;
  } else if (H) {
    const dx = H.pos[0] - R.ox - MIRROR.x, dz = H.pos[2] - R.oz - MIRROR.z, d = Math.hypot(dx, dz) || 1;
    H.pos[0] = R.ox + MIRROR.x + (dx / d) * HOLD_R;
    H.pos[2] = R.oz + MIRROR.z + (dz / d) * HOLD_R;
    const want = Math.atan2(dz, dx) + Math.PI;
    // a detent where the beam strikes the crystal: within a hand's breadth of it, it clicks into place
    const near = Math.abs(angDiff(MIRROR_LOCK, want)) < 0.13;
    if (near && Math.abs(angDiff(MIRROR_LOCK, run.mirA)) > 0.01) {
      const [cx, cz] = W(R, MIRROR.x, MIRROR.z);
      s.say(cx, 3.4, cz, '咔');
      s.vfx('sparkBurst', [cx, 2.6, cz], 6, '#ffe3a0', 3, 0.04, undefined, 1);
    }
    run.mirA = near ? MIRROR_LOCK : want;
    s.faceTo(H, R.ox + MIRROR.x, R.oz + MIRROR.z);
  } else {
    const da = angDiff(MIRROR.rest, run.mirA);
    run.mirA += Math.sign(da) * Math.min(Math.abs(da), dt * 0.14);
  }
  // the beam: off the furnace, across the near ledge (a 镇光傀 there cuts it), off the mirror, over the chasm
  const [rx, rz] = reflect(run.mirA);
  let cut = -1;
  const blockAt = (ax: number, az: number, bx: number, bz: number) => {
    for (const id of TW(s).blk) {
      const b = s.fighters[id];
      if (b.hp <= 0 || (b as any).benched) continue;
      const [px, pz] = L(R, b);
      const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
      const u = Math.max(0, Math.min(1, ((px - ax) * ex + (pz - az) * ez) / l2));
      if (Math.hypot(ax + ex * u - px, az + ez * u - pz) < 1.1) return { id, u };
    }
    return null;
  };
  const b1 = blockAt(SUN.x, SUN.z, MIRROR.x, MIRROR.z);
  let ex = MIRROR.x + rx * 40, ez = MIRROR.z + rz * 40;
  // the beam ends at a wall
  const tw = (18 - Math.sign(rx || 1) * MIRROR.x) / Math.max(1e-3, Math.abs(rx));
  const tz = rz < 0 ? (MIRROR.z - (-100)) / -rz : (100 - MIRROR.z) / Math.max(1e-3, rz);
  const tl = Math.min(40, tw, tz);
  ex = MIRROR.x + rx * tl;
  ez = MIRROR.z + rz * tl;
  let hit = false;
  if (b1) {
    cut = b1.id;
    ex = MIRROR.x;
    ez = MIRROR.z;
    run.beam = [SUN.x + (MIRROR.x - SUN.x) * b1.u, SUN.z, SUN.x + (MIRROR.x - SUN.x) * b1.u, SUN.z];
  } else {
    const b2 = blockAt(MIRROR.x, MIRROR.z, ex, ez);
    if (b2) {
      cut = b2.id;
      ex = MIRROR.x + (ex - MIRROR.x) * b2.u;
      ez = MIRROR.z + (ez - MIRROR.z) * b2.u;
    } else {
      // the crystal: within its girth of the line
      const cx = CRYSTAL.x - MIRROR.x, cz = CRYSTAL.z - MIRROR.z;
      const u = cx * rx + cz * rz;
      if (u > 0 && u < tl && Math.hypot(cx - rx * u, cz - rz * u) < CRYSTAL.r) {
        hit = true;
        ex = CRYSTAL.x;
        ez = CRYSTAL.z;
      }
    }
    run.beam = [MIRROR.x, MIRROR.z, ex, ez];
  }
  if (cut >= 0 && run.cutBy !== cut) {
    const b = s.fighters[cut];
    s.text(b, '挡住了光', '#fde68a');
  }
  run.cutBy = cut;
  const was = run.lit;
  run.lit = hit;
  if (hit) run.litK = Math.min(1, run.litK + dt * 3);
  else run.litK = Math.max(0, run.litK - dt / 0.6); // flickers, then goes
  if (hit && !was) {
    const [x, z] = W(R, CRYSTAL.x, CRYSTAL.z);
    s.vfx('flash', [x, 2, z], '#fff3c4', 30, 0.3, 26);
    s.vfx('motes', 'glyph', 'rise', [x, 1, z], 6, { r: 0.6, v: 1, vy: 2, glyph: '天', color: '#fff2c8', life: 1.2 });
    s.vfx('haze', 'sphere', [x, 1.6, z], 3, 0.5, 0.8);
    if (!done(s.progress)['tw:lit']) {
      done(s.progress)['tw:lit'] = 1;
      s.toast('光打在晶石上：一座光桥架过了深渊。放手它就会灭');
    }
    if (run.blockers === 0) {
      run.blockers = 1;
      TW(s).blk.forEach((id, k) => {
        const f = s.fighters[id], a = f as any;
        const [x0, z0] = W(R, NICHES[k].x, NICHES[k].z);
        f.level = lvl(s) + 1;
        f.maxHp = Math.round((180 + f.level * 55) * 0.55);
        f.home = [x0, z0];
        a.benched = false;
        a.mode = 'tower';
        a.roomId = R.id;
        a.twGoal = k ? [3, SUN.z] : [-6, SUN.z];
        (s as any).revive(f);
        f.pos = [x0, 0, z0];
        a.netDirty = true;
        s.vfx('dustPuff', [x0, 0.3, z0], 20, 1.2, 3, 1.4, '#bdb7aa');
      });
      s.toast('两尊镇光傀从壁龛里走出来，要用身子去挡光！');
    }
  }
  if (!hit && was && us.some((f) => onBridge(R, f))) s.toast('光被挡住了！桥在闪：快跑！');
  if (run.blockers === 1 && TW(s).blk.every((id) => s.fighters[id].hp <= 0)) run.blockers = 2;
  // across: men on the near ledge come for whoever stayed (the crosser is under the crossbows)
  if (run.guards2 === 0 && run.cranker >= 0 && !run.gates[2]) {
    run.guards2 = 1;
    callMan(s, R, -16, 34, { pol: 'yang' });
    callMan(s, R, 16, 34, { pol: 'yin' });
    s.toast('近岸的壁板翻开：又有铜人出来了！');
  }
  // the turrets: a red sight on one of you on the far side, then a bolt
  run.turrets.forEach((T, k) => {
    if (T.hp <= 0) return;
    const [tx, tz] = W(R, TURRETS[k].x, TURRETS[k].z);
    const tgts = us.filter((f) => f.hp > 0 && f.pos[2] - R.oz < CHASM.z0 && f.pos[2] - R.oz > GATE_Z[2] && Math.hypot(f.pos[0] - tx, f.pos[2] - tz) < 34);
    if (!tgts.length) {
      T.sight = 0;
      T.tgt = -1;
      return;
    }
    let t = s.fighters[T.tgt];
    if (!t || !tgts.includes(t)) t = tgts.find((f) => f.id === run.cranker) ?? tgts[0];
    T.tgt = t.id;
    const want = Math.atan2(t.pos[2] - tz, t.pos[0] - tx);
    T.aim += angDiff(want, T.aim) * Math.min(1, dt * 5);
    T.cd -= dt;
    if (T.cd < 0.85) T.sight = Math.min(1, T.sight + dt / 0.85);
    if (T.cd <= 0) {
      T.cd = 1.9 + Math.random() * 0.5;
      T.sight = 0;
      const sp = 30, dx = Math.cos(T.aim), dz = Math.sin(T.aim);
      run.bolts.push({ x: tx + dx * 0.9, y: 1.5, z: tz + dz * 0.9, vx: dx * sp, vy: 0, vz: dz * sp, t: 1.4 });
      s.vfx('sparkBurst', [tx + dx * 1, 1.6, tz + dz * 1], 8, '#ffd9a0', 5, 0.05, [dx, 0, dz], 0.5);
    }
  });
  for (const b of run.bolts) {
    b.t -= dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    for (const f of us) {
      if (Math.hypot(f.pos[0] - b.x, f.pos[2] - b.z) > 0.7 || Math.abs(f.pos[1] + 1.2 - b.y) > 1.2) continue;
      b.t = 0;
      if (f.act === 'dodge' || f.st.invuln > 0) {
        s.text(f, '闪', '#e5e7eb');
        continue;
      }
      if (trap(s, f, f.id === run.partner ? 0.03 : 0.07, '弩箭', { knock: 3, fromX: b.x - b.vx * 0.05, fromZ: b.z - b.vz * 0.05, cool: 0.3 })) {
        s.vfx('sparkBurst', [b.x, b.y, b.z], 10, '#ffcf8a', 5, 0.05, undefined, 1);
        if (run.cranker === f.id) {
          run.cranker = -1;
          if (f === s.player) s.toast('被弩箭打断了！再按 F 接着摇');
        }
      }
    }
  }
  run.bolts = run.bolts.filter((b) => b.t > 0 && Math.abs(b.x - R.ox) < 18 && Math.abs(b.z - R.oz) < 100);
  // swings break the turrets (three blows)
  for (const f of us) {
    const swung = (f.act === 'attack' || f.act === 'cast') && f.actT < dt * 1.5;
    if (!swung) continue;
    run.turrets.forEach((T, k) => {
      if (T.hp <= 0) return;
      const [tx, tz] = W(R, TURRETS[k].x, TURRETS[k].z);
      if (Math.hypot(f.pos[0] - tx, f.pos[2] - tz) > 2.9) return;
      T.hp--;
      s.vfx('sparkBurst', [tx, 1.4, tz], 24, '#ffd38a', 8, 0.07, undefined, 1);
      s.vfx('motes', T.hp > 0 ? 'chip' : 'gear', 'burst', [tx, 1.4, tz], T.hp > 0 ? 8 : 16, { v: 5, size: 0.25 });
      s.say(tx, 2.4, tz, T.hp > 0 ? '铛！' : '散架了！');
      s.shake(T.hp > 0 ? 0.2 : 0.5, tx, tz);
      if (T.hp <= 0) s.vfx('dustPuff', [tx, 0.5, tz], 24, 1, 3, 1.2, '#8a8070');
    });
  }
  // the winch (held F): the drawbridge comes down a notch at a time; anything that hurts you stops it
  const C = s.fighters[run.cranker];
  if (C) {
    const [lx, lz] = L(R, C);
    const hp0 = (C as any).twHp ?? C.hp;
    if (C.hp <= 0 || C.hp < hp0 - 0.5 || C.act === 'hit' || C.act === 'down' || Math.hypot(lx - WINCH.x, lz - WINCH.z) > WINCH.reach + 0.4) {
      run.cranker = -1;
      if (C === s.player && C.hp > 0) s.toast('松开了绞盘');
    } else {
      run.drawn = Math.min(1, run.drawn + dt / WINCH.need);
      s.faceTo(C, R.ox + WINCH.x, R.oz + WINCH.z - 0.1);
      if (C.act !== 'cast') s.setAct(C, 'cast', 0.6, 'skill_spell');
      if (Math.random() < dt * 6) {
        const [wx, wz] = W(R, WINCH.x, WINCH.z);
        s.vfx('sparkBurst', [wx, 1.1, wz], 3, '#ffd9a0', 3, 0.04, 'up', 0.8);
      }
      if (run.drawn >= 1) {
        run.cranker = -1;
        run.gates[2] = true;
        const [x, z] = W(R, (DRAWBRIDGE.x0 + DRAWBRIDGE.x1) / 2, (CHASM.z0 + CHASM.z1) / 2);
        s.shake(0.8, x, z);
        s.vfx('dustPuff', [x, 0.3, R.oz + CHASM.z0], 34, 2.6, 3, 1.5, '#b0a898');
        s.vfx('motes', 'chip', 'burst', [x, 0.6, R.oz + CHASM.z0], 20, { r: 2, v: 4, size: 0.2 });
        gateFx(s, R, 2);
        s.toast('吊桥轰地落下，铜门也开了：两个人都过来');
        giveXp(s, 80 + s.progress.level * 5);
      }
    }
    (C as any).twHp = C.hp;
  }
}
export const onBridge = (R: Room, f: Fighter) => {
  const lx = f.pos[0] - R.ox, lz = f.pos[2] - R.oz;
  return lz < CHASM.z0 && lz > CHASM.z1 && lx > LIGHT_BRIDGE.x0 && lx < LIGHT_BRIDGE.x1;
};
function letGo(s: Sim, run: TwRun, f: Fighter | undefined) {
  if (!f) {
    run.holder = -1;
    return;
  }
  run.holder = -1;
  if (f === s.player && f.hp > 0) s.toast('松开了铜镜：它慢慢转回去了');
}
export const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// ================================================================ 铜人阵
const WAVES: { pol: Pol; guard?: boolean }[][] = [
  [{ pol: 'yang' }, { pol: 'yin' }, { pol: 'yang' }, { pol: 'yin' }],
  [{ pol: 'yang' }, { pol: 'yin' }, { pol: 'yang', guard: true }, { pol: 'yin', guard: true }],
  [{ pol: 'yin' }, { pol: 'yang' }, { pol: 'yin' }, { pol: 'yang', guard: true }, { pol: 'yin', guard: true }],
];
function stepArray(s: Sim, R: Room, run: TwRun, us: Fighter[], dt: number) {
  const inA = us.filter((f) => stageAt(f.pos[2] - R.oz) === 3);
  if (run.wave === 0 && inA.some((f) => f.pos[2] - R.oz < -2.5)) {
    run.wave = 1;
    run.waveT = 0;
    spawnWave(s, R, 0);
    s.toast('铜人阵：第一波');
  }
  if (run.wave >= 1 && run.wave <= 3 && !aliveMen(s).length) {
    run.waveT += dt;
    if (run.waveT > 1.6) {
      run.waveT = 0;
      if (run.wave < 3) {
        spawnWave(s, R, run.wave);
        run.wave++;
        s.toast(run.wave === 2 ? '第二波：持盾的铜卫正面打不动，一个引它，一个绕到它背后' : '第三波！');
      } else {
        run.wave = 4;
        run.core.st = 'rest';
        const [x, z] = W(R, CORE_AT.x, CORE_AT.z);
        s.vfx('flash', [x, 2, z], '#b7f5ff', 24, 0.4, 20);
        s.vfx('ring', [x, 0.1, z], 3, '#9ff0ff', 0.8, 0.2, 0.5);
        s.toast('阵眼升起一颗能量核心：抱去阵门前的凹槽（F 抱起 / F 扔给同伴）');
      }
    }
  }
  if (run.wave < 4) return;
  const c = run.core;
  // whoever holds it: slow, no blows; it goes in the socket by walking up to it
  if (c.st === 'held') {
    const f = s.fighters[c.by];
    if (!f || f.hp <= 0 || (f as any).benched || f.act === 'down') {
      if (f) dropCore(s, R, run, f);
      else c.st = 'floor';
    } else {
      c.x = f.pos[0] - R.ox;
      c.z = f.pos[2] - R.oz;
      c.y = f.pos[1] + 1.25;
      if (Math.hypot(c.x - SOCKET.x, c.z - SOCKET.z) < SOCKET.r + 0.5) {
        c.st = 'set';
        c.x = SOCKET.x;
        c.z = SOCKET.z;
        c.y = 1.1;
        run.gates[3] = true;
        const [x, z] = W(R, SOCKET.x, SOCKET.z);
        s.vfx('flash', [x, 2, z], '#c9f8ff', 40, 0.5, 30);
        s.vfx('haze', 'sphere', [x, 1.2, z], 6, 0.6, 1.2);
        s.vfx('kitSigil', [x, 0.06, z], 4, '#9ff0ff', 2, 2, 'jiguan');
        s.vfx('bolt', [x, 1.2, z], [R.ox, 9, R.oz + GATE_Z[3]], '#bff6ff', 0.1, 0.5, 4);
        s.shake(0.9, x, z);
        gateFx(s, R, 3);
        s.toast('核心嵌进了阵眼！千机殿的门开了');
        giveXp(s, 100 + s.progress.level * 6);
        for (const id of aliveMen(s)) (s.fighters[id] as any).focus = undefined;
      }
    }
  } else if (c.st === 'air') {
    c.t += dt;
    const u = Math.min(1, c.t / c.T);
    c.x = c.ax + (c.bx - c.ax) * u;
    c.z = c.az + (c.bz - c.az) * u;
    c.y = 1.3 + Math.sin(u * Math.PI) * 3.2 - u * 0.4;
    if (u >= 1) {
      // caught by whoever is under it, else it lands and rolls
      const [x, z] = W(R, c.x, c.z);
      const catcher = us.filter((f) => f.hp > 0 && f.act !== 'down' && Math.hypot(f.pos[0] - x, f.pos[2] - z) < 1.9).sort((a, b) => Math.hypot(a.pos[0] - x, a.pos[2] - z) - Math.hypot(b.pos[0] - x, b.pos[2] - z))[0];
      if (catcher) {
        c.st = 'held';
        c.by = catcher.id;
        s.text(catcher, '接住了！', '#9ff0ff');
        s.vfx('ring', [catcher.pos[0], 1.3, catcher.pos[2]], 1.2, '#9ff0ff', 0.3, 0.12, 0);
      } else {
        c.st = 'floor';
        c.y = 0.5;
        s.vfx('sparkBurst', [x, 0.5, z], 16, '#9ff0ff', 6, 0.06, 'up', 0.8);
        s.vfx('dustPuff', [x, 0.2, z], 10, 0.5, 2, 0.8, '#c8c0b0');
        s.say(x, 1.6, z, '咚');
      }
    }
  }
  // the automatons keep coming for it while it's out
  if (c.st !== 'set') {
    run.spawnT -= dt;
    const n = aliveMen(s).length;
    if (run.spawnT <= 0 && n < 6) {
      run.spawnT = 5.2;
      const carrier = c.st === 'held' ? c.by : undefined;
      for (let k = 0; k < 2; k++) {
        const [ax, az] = ALCOVES[Math.floor(Math.random() * ALCOVES.length)];
        callMan(s, R, ax, az, { pol: Math.random() < 0.5 ? 'yang' : 'yin', focus: carrier });
      }
    }
    if (c.st === 'held') for (const id of aliveMen(s)) (s.fighters[id] as any).focus = c.by;
  }
}
function spawnWave(s: Sim, R: Room, w: number) {
  const list = WAVES[w];
  list.forEach((m, k) => {
    const [ax, az] = ALCOVES[(k + w * 2) % ALCOVES.length];
    callMan(s, R, ax, az, m);
  });
}
function dropCore(s: Sim, R: Room, run: TwRun, f: Fighter) {
  const c = run.core;
  c.st = 'floor';
  c.by = -1;
  c.x = f.pos[0] - R.ox;
  c.z = f.pos[2] - R.oz;
  c.y = 0.5;
  s.text(f, '核心脱手了', '#9ff0ff');
  s.vfx('sparkBurst', [f.pos[0], 1, f.pos[2]], 14, '#9ff0ff', 5, 0.06, 'up', 0.8);
}
/** F with the core in your arms: a throw, to the other if they're ahead of you, else ten paces on */
export function throwCore(s: Sim, R: Room, run: TwRun, f: Fighter) {
  const c = run.core;
  const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
  let tx = f.pos[0] + fx * 10, tz = f.pos[2] + fz * 10;
  let best = Infinity;
  for (const o of party(s)) {
    if (o === f || o.hp <= 0) continue;
    const dx = o.pos[0] - f.pos[0], dz = o.pos[2] - f.pos[2], d = Math.hypot(dx, dz);
    if (d < 2 || d > 17 || (dx * fx + dz * fz) / d < 0.75) continue;
    if (d < best) {
      best = d;
      tx = o.pos[0] + o.vel[0] * 0.5;
      tz = o.pos[2] + o.vel[2] * 0.5;
    }
  }
  // not through a wall
  const lx = Math.max(-17, Math.min(17, tx - R.ox)), lz = Math.max(GATE_Z[3] + 1, Math.min(GATE_Z[2] - 1, tz - R.oz));
  c.st = 'air';
  c.by = -1;
  c.ax = f.pos[0] - R.ox;
  c.az = f.pos[2] - R.oz;
  c.bx = lx;
  c.bz = lz;
  c.t = 0;
  c.T = 0.45 + Math.hypot(lx - c.ax, lz - c.az) * 0.035;
  s.setAct(f, 'attack', 0.35, 'throw');
  s.vfx('stroke', 'qi', { k: 'line', a: [f.pos[0], 1.4, f.pos[2]], b: [R.ox + lx, 1.2, R.oz + lz], vert: true, amp: 2.4 }, { w: 0.12, life: c.T + 0.1, sweep: c.T, tail: 0.35, color: '#9ff0ff' });
}

// ================================================================ F in the hall
export type TwTouch = { kind: 'twmirror' | 'twwinch' | 'twcore' | 'twchest' | 'twexit'; id: number; label: string; d: number };
export function twTouch(s: Sim, f: Fighter = s.player): TwTouch | null {
  const run = twRun(s), R = twRoom();
  if (!run || !R) return null;
  const [lx, lz] = L(R, f);
  const d = (x: number, z: number) => Math.hypot(lx - x, lz - z);
  if (run.core.st === 'held' && run.core.by === f.id) return { kind: 'twcore', id: 1, label: '把核心扔出去（朝同伴扔，他会接住）', d: 0 };
  if (run.holder === f.id) return { kind: 'twmirror', id: 0, label: '松开铜镜', d: 0 };
  if (run.cranker === f.id) return { kind: 'twwinch', id: 0, label: `松开绞盘（${Math.round(run.drawn * 100)}%）`, d: 0 };
  if (!run.gates[2] && run.holder < 0 && d(MIRROR.x, MIRROR.z) < MIRROR.reach) return { kind: 'twmirror', id: 0, label: '扶住铜镜（走动推它转）', d: d(MIRROR.x, MIRROR.z) };
  if (!run.gates[2] && run.cranker < 0 && d(WINCH.x, WINCH.z) < WINCH.reach) return { kind: 'twwinch', id: 0, label: `摇绞盘放吊桥（${Math.round(run.drawn * 100)}%）`, d: d(WINCH.x, WINCH.z) };
  if ((run.core.st === 'rest' || run.core.st === 'floor') && d(run.core.x, run.core.z) < 2.2) return { kind: 'twcore', id: 0, label: '抱起能量核心', d: d(run.core.x, run.core.z) };
  if (run.b?.dead && !run.chest && d(CHEST.x, CHEST.z) < 2.6) return { kind: 'twchest', id: 0, label: '打开千机宝匣', d: 0 };
  if (run.b?.dead && run.chest && d(CHEST.x, CHEST.z + 4) < 3) return { kind: 'twexit', id: 0, label: '乘升降台回到地面', d: 0 };
  return null;
}
export function twDo(s: Sim, t: TwTouch, f: Fighter = s.player) {
  const run = twRun(s), R = twRoom();
  if (!run || !R) return;
  switch (t.kind) {
    case 'twmirror':
      if (run.holder === f.id) letGo(s, run, f);
      else if (run.holder < 0) {
        run.holder = f.id;
        if (f === s.player) s.toast('扶住了铜镜：绕着它走，把光推到对岸的晶石上');
      }
      return;
    case 'twwinch':
      if (run.cranker === f.id) run.cranker = -1;
      else if (run.cranker < 0) {
        run.cranker = f.id;
        (f as any).twHp = f.hp;
      }
      return;
    case 'twcore':
      if (t.id === 1) throwCore(s, R, run, f);
      else {
        run.core.st = 'held';
        run.core.by = f.id;
        s.text(f, '抱起了核心', '#9ff0ff');
        s.vfx('ring', [f.pos[0], 1.3, f.pos[2]], 1, '#9ff0ff', 0.3, 0.1, 0);
      }
      return;
    case 'twchest':
      openChest(s, run);
      return;
    case 'twexit':
      s.leaveRoom();
      return;
  }
}

// ================================================================ the body's keys and speed while busy
/** what you can't do with your hands full: no blows, no rolls (the core), nothing but walking (the mirror, the winch) */
export function twFilter(s: Sim, f: Fighter, inp: InputState): InputState {
  const run = twRun(s);
  if (!run) return inp;
  const busy = run.core.st === 'held' && run.core.by === f.id;
  const fixed = run.holder === f.id || run.cranker === f.id;
  if (!busy && !fixed) return inp;
  // a roll still lets go of the mirror (stepBridge sees the dodge)
  return { ...inp, attack: false, jump: false, ultHeld: false, skills: inp.skills.map(() => false), dodge: fixed ? inp.dodge : false };
}
/** the wish after the keys: the mirror's holder walks only round it, the winch's stands */
export function twWish(s: Sim, f: Fighter) {
  const run = twRun(s), R = twRoom();
  if (!run || !R) return;
  const a = f as any;
  if (run.cranker === f.id) {
    // walking off lets go
    if (Math.hypot(a.wish[0], a.wish[1]) > 0.6 && f === s.player) {
      run.cranker = -1;
      s.toast('松开了绞盘');
    } else a.wish = [0, 0];
  }
  if (run.holder === f.id) {
    const dx = f.pos[0] - R.ox - MIRROR.x, dz = f.pos[2] - R.oz - MIRROR.z, d = Math.hypot(dx, dz) || 1;
    const tx = -dz / d, tz = dx / d;
    const along = a.wish[0] * tx + a.wish[1] * tz;
    a.wish = [tx * along, tz * along];
  }
  if (f !== s.player) a.spdMul = (a.spdMul ?? 1) * twSpd(s, f);
}
export function twSpd(s: Sim, f: Fighter) {
  const run = twRun(s);
  if (!run) return 1;
  if (run.core.st === 'held' && run.core.by === f.id) return 0.55;
  if (run.holder === f.id) return 0.32;
  return 1;
}

// ================================================================ the mind of what's in the hall
/** returns true when it did the thinking (公输灵, the 镇光傀, the colossus); else the usual mind runs */
export function twThink(s: Sim, f: Fighter, dt: number): boolean {
  const run = twRun(s), R = twRoom();
  const a = f as any;
  if (!run || !R) {
    if (a.twPartner && !a.benched) bench(f);
    return a.twPartner || false;
  }
  if (a.twPartner) {
    partnerThink(s, R, run, f, dt);
    // she never walks off an edge (the pit, the chasm, a bridge that isn't there)
    const w = a.wish as number[];
    if (!a.twFly && f.pos[1] > -0.5 && Math.hypot(w[0], w[1]) > 0.05) {
      const l = Math.hypot(w[0], w[1]);
      const ax = f.pos[0] + (w[0] / l) * 0.9, az = f.pos[2] + (w[1] / l) * 0.9;
      if (twinFloor(R, ax, az) < -1) a.wish = [0, 0];
    }
    return true;
  }
  if (f.id === run.boss) {
    bossThink(s, R, run, f, dt);
    return true;
  }
  if (a.tw?.blocker) {
    blockerThink(s, R, run, f, dt);
    return true;
  }
  // an automaton busy with nobody: whoever has the core, else as usual
  return false;
}
function blockerThink(s: Sim, R: Room, run: TwRun, f: Fighter, dt: number) {
  const a = f as any;
  a.wish = [0, 0];
  if (f.hp <= 0) return;
  // swing at whoever comes close, else walk into the beam and stand in it
  const near = party(s).filter((o) => o.hp > 0 && s.dist(o, f) < 2.6);
  if (near.length) {
    f.aiT = (f.aiT ?? 0) - dt;
    if (s.free(f) && f.aiT <= 0) {
      s.faceTo(f, near[0].pos[0], near[0].pos[2]);
      s.attack(f, false);
      f.aiT = 1.3 + Math.random() * 0.6;
    }
    return;
  }
  const [gx, gz] = a.twGoal ?? [0, SUN.z];
  const [lx, lz] = L(R, f);
  const d = Math.hypot(gx - lx, gz - lz);
  if (d > 0.5) a.wish = [((gx - lx) / d) * 0.55, ((gz - lz) / d) * 0.55];
  else s.faceTo(f, R.ox + MIRROR.x, R.oz + MIRROR.z);
}

// ---------------------------------------------------------------- 公输灵
function goTo(s: Sim, R: Room, f: Fighter, tx: number, tz: number, run: TwRun, spd = 1): number {
  const a = f as any;
  const [lx, lz] = L(R, f);
  let wx = tx, wz = tz;
  const sf = stageAt(lz), sT = stageAt(tz);
  if (sf === sT) {
    // never along the face of a cross wall
    const hi = sf === 0 ? 99 : GATE_Z[sf - 1] - 1.3, lo = sf === 4 ? -99 : GATE_Z[sf] + 1.3;
    wz = Math.max(lo, Math.min(hi, wz));
  }
  if (sf !== sT) {
    // first to the gate out of this stretch (the gap is in the middle), then through it
    const g = sT > sf ? sf : sf - 1;
    const gz = GATE_Z[g];
    const sg = Math.sign(lz - gz) || 1;
    if (Math.abs(lx) < GATE_HALF - 0.9 && Math.abs(lz - gz) < 2.2) {
      wx = 0;
      wz = gz - sg * 2.4;
    } else {
      wx = 0;
      wz = gz + sg * 1.7;
    }
  }
  // the obstacles inside the stretch, toward (wx, wz)
  if (sf === 2) {
    // the chasm: over a bridge that stands
    const near = (z: number) => z > CHASM.z0 - 0.5, far = (z: number) => z < CHASM.z1 + 0.5;
    if ((near(lz) && wz < CHASM.z0) || (far(lz) && wz > CHASM.z1) || (lz < CHASM.z0 && lz > CHASM.z1)) {
      const bx = run.drawn >= 1 ? (DRAWBRIDGE.x0 + DRAWBRIDGE.x1) / 2 : run.litK > 0.9 ? (LIGHT_BRIDGE.x0 + LIGHT_BRIDGE.x1) / 2 : null;
      if (bx === null) {
        a.wish = [0, 0];
        return Infinity;
      }
      const goIn = wz < lz;
      // lined up at the bridge's head (or on it): straight over; else to the head first
      const onIt = Math.abs(lx - bx) < 0.6 && lz < CHASM.z0 + 1.5 && lz > CHASM.z1 - 1.5;
      wx = bx;
      wz = onIt ? (goIn ? CHASM.z1 - 1.6 : CHASM.z0 + 1.6) : goIn ? CHASM.z0 + 1.2 : CHASM.z1 - 1.2;
    }
  } else if (sf === 1) {
    // the pit: she swings across on her grapple from gear to gear
    const nearSide = lz > PIT.z0 - 0.3, farSide = lz < PIT.z1 + 0.3;
    if ((nearSide && wz < PIT.z1) || (farSide && wz > PIT.z0) || (!nearSide && !farSide)) {
      startGrapple(s, R, f, wz < lz ? 'in' : 'out');
      return Infinity;
    }
  }
  const dx = wx - lx, dz = wz - lz, d = Math.hypot(dx, dz);
  a.wish = d > 0.4 ? [(dx / d) * spd, (dz / d) * spd] : [0, 0];
  return Math.hypot(tx - lx, tz - lz);
}
function startGrapple(s: Sim, R: Room, f: Fighter, dir: 'in' | 'out') {
  const a = f as any;
  if (a.twFly) return;
  // from wherever she is: the gears still ahead of her, then the ledge
  const lz = f.pos[2] - R.oz;
  const ahead = GEARS.filter((g) => (dir === 'in' ? g.z < lz - 1 : g.z > lz + 1)).map((g) => [g.x, g.z] as [number, number]);
  if (dir === 'out') ahead.reverse();
  const pts: [number, number][] = [...ahead, dir === 'in' ? [-2, PIT.z1 - 2] : [-2, PIT.z0 + 2]];
  a.twFly = { pts, k: 0, t: 0, from: [f.pos[0] - R.ox, f.pos[2] - R.oz] };
}
function stepGrapple(s: Sim, R: Room, f: Fighter, dt: number): boolean {
  const a = f as any, g = a.twFly;
  if (!g) return false;
  const T = 0.55;
  if (g.t === 0) {
    const [tx, tz] = g.pts[g.k];
    s.vfx('stroke', 'chain', { k: 'line', a: [f.pos[0], 1.5, f.pos[2]], b: [R.ox + tx, 2.5, R.oz + tz] }, { w: 0.06, life: 0.5, sweep: 0.15, tail: 1, color: '#9a8a6a' });
    s.setAct(f, 'jump', 0, 'jump');
  }
  g.t += dt;
  const u = Math.min(1, g.t / T);
  const [fx, fz] = g.from, [tx, tz] = g.pts[g.k];
  const x = fx + (tx - fx) * u, z = fz + (tz - fz) * u;
  f.pos = [R.ox + x, Math.sin(u * Math.PI) * 2.6, R.oz + z];
  f.vel = [0, 0, 0];
  f.grounded = false;
  f.yaw = Math.atan2(-(tx - fx), -(tz - fz));
  f.st.invuln = Math.max(f.st.invuln, 0.2);
  a.wish = [0, 0];
  if (u >= 1) {
    g.k++;
    g.t = 0;
    g.from = [tx, tz];
    f.pos[1] = 0;
    f.grounded = true;
    if (g.k >= g.pts.length) {
      a.twFly = null;
      s.setAct(f, 'idle', 0, 'idle');
    }
  }
  return true;
}
function partnerThink(s: Sim, R: Room, run: TwRun, f: Fighter, dt: number) {
  const a = f as any, p = s.player;
  a.wish = [0, 0];
  a.spdMul = twSpd(s, f) * (a.twFast ?? 1);
  if (f.hp <= 0) return;
  if (stepGrapple(s, R, f, dt)) return;
  const mine = run.seal[f.id];
  const [lx, lz] = L(R, f);
  const [plx, plz] = L(R, p);
  const shoot = (t: Fighter, aim = 0.9) => {
    f.aiT = (f.aiT ?? 0) - dt;
    if (!s.free(f) || f.aiT > 0) return;
    s.faceTo(f, t.pos[0], t.pos[2]);
    if (s.dist(f, t) > 2.5 && (f.cds['repeater'] ?? 0) <= 0 && Math.random() < 0.25) s.cast(f, 'repeater');
    else s.attack(f, s.dist(f, t) > 2.2);
    f.aiT = aim + Math.random() * 0.3;
  };
  // 双生台: the seal you didn't take
  if (!mine) {
    const taken = Object.values(run.seal);
    const pd = PEDESTALS.find((q) => !taken.includes(q.pol));
    if (taken.length && pd) goTo(s, R, f, pd.x + 0.3, pd.z, run, 0.8);
    else goTo(s, R, f, 2, SPAWN_LZ - 2, run, 0.6);
    return;
  }
  // out of the red marks first
  const mk = s.teles.find((m) => m.t < m.wind && insideTele(m, f.pos[0], f.pos[2]));
  if (mk) {
    let dx = f.pos[0] - mk.x, dz = f.pos[2] - mk.z;
    if (mk.shape === 'line' || mk.shape === 'cone') {
      const fx = -Math.sin(mk.yaw), fz = -Math.cos(mk.yaw);
      const side = dx * fz - dz * fx >= 0 ? 1 : -1;
      dx = fz * side;
      dz = -fx * side;
    }
    const d = Math.hypot(dx, dz) || 1;
    a.wish = [dx / d, dz / d];
    if (mk.wind - mk.t < 0.35 && (f.cds.dodge ?? 0) <= 0) s.dodge(f, dx / d, dz / d);
    return;
  }
  const foes = s.fighters.filter((o) => o.team === 'sect' && o.hp > 0 && !(o as any).benched && inside(R, o) && o.id !== run.boss);
  const pick = (r: number, around: Fighter = f) => {
    let best: Fighter | null = null, bs = Infinity;
    for (const o of foes) {
      const d = s.dist(o, around);
      if (d > r) continue;
      // the ones her seal is made for first; a shield bearer she keeps busy from its front
      const tw = (o as any).tw;
      const k = d * (tw?.pol && tw.pol !== mine ? 0.6 : 1) * (tw?.guard ? 0.8 : 1) * (tw?.blocker ? 0.5 : 1);
      if (k < bs) {
        bs = k;
        best = o;
      }
    }
    return best;
  };
  const stage = stageAt(lz);
  const pStage = stageAt(plz);
  // ---- 悬光桥
  if (stage === 2 || pStage === 2) {
    if (run.drawn < 1 && (stage === 2 || pStage === 2)) {
      const pAcross = plz < CHASM.z1 + 0.5;
      const meAcross = lz < CHASM.z1 + 0.5;
      if (run.holder === p.id) {
        // you hold the mirror: she clears the 镇光傀, crosses, breaks the turrets, works the winch
        if (run.blockers === 1) {
          const b = pick(40);
          if (b) {
            if (s.dist(f, b) > 9) goTo(s, R, f, b.pos[0] - R.ox, b.pos[2] - R.oz + 3, run);
            shoot(b, 0.75);
            return;
          }
        }
        if (!meAcross) {
          if (run.litK > 0.9) goTo(s, R, f, 9, CHASM.z1 - 2, run);
          else {
            goTo(s, R, f, 9, CHASM.z0 + 1.5, run, 0.6);
            if ((run.hurt[-3000] ?? 0) < run.t && s.dist(f, p) < 30) {
              run.hurt[-3000] = run.t + 8;
              s.say(f.pos[0], 2.4, f.pos[2], '把光推到晶石上！');
            }
          }
          return;
        }
        return farSideJob(s, R, run, f, shoot);
      }
      if (meAcross) return farSideJob(s, R, run, f, shoot);
      // you're across, or about to go: she takes the mirror and holds it till the drawbridge is down
      const wantHold = pAcross || (stage === 2 && plz < CHASM.z0 + 3 && run.holder < 0) || run.holder === f.id;
      if (wantHold) {
        if (run.holder === f.id) {
          // hold: walk the arm round to the lock; shoot whatever comes near from where she stands
          const want = MIRROR_LOCK - Math.PI; // the arm's bearing for the lock
          const cur = Math.atan2(lz - MIRROR.z, lx - MIRROR.x);
          const da = angDiff(want, cur);
          if (Math.abs(da) > 0.03) {
            const tx = -Math.sin(cur), tz = Math.cos(cur);
            a.wish = [tx * Math.sign(da), tz * Math.sign(da)];
          }
          const b = pick(16);
          if (b && Math.abs(da) < 0.1) {
            f.aiT = (f.aiT ?? 0) - dt;
            if (f.aiT <= 0 && s.free(f)) {
              f.aiT = 0.9;
              const yaw = Math.atan2(-(b.pos[0] - f.pos[0]), -(b.pos[2] - f.pos[2]));
              s.shoot(f, { speed: 34, yaw, life: 1, dmg: 16, color: '#ffd28a', skill: 'tw_bolt', radius: 0.5 });
              s.vfx('sparkBurst', [f.pos[0], 1.3, f.pos[2]], 4, '#ffd9a0', 3, 0.04, undefined, 1);
            }
          }
          return;
        }
        if (run.holder < 0) {
          const hx = MIRROR.x + Math.cos(MIRROR_LOCK - Math.PI) * 1.6, hz = MIRROR.z + Math.sin(MIRROR_LOCK - Math.PI) * 1.6;
          const d = goTo(s, R, f, hx, hz, run);
          if (d < 1.2) {
            twDo(s, { kind: 'twmirror', id: 0, label: '', d: 0 }, f);
            s.say(f.pos[0], 2.4, f.pos[2], '镜子我扶着，你过去！');
          }
          return;
        }
      }
      // near side, nothing to hold yet: keep the men off you
      const t = pick(14, p);
      if (t) {
        if (s.dist(f, t) > 8) goTo(s, R, f, t.pos[0] - R.ox, t.pos[2] - R.oz, run);
        shoot(t);
        return;
      }
      goTo(s, R, f, Math.max(-12, Math.min(12, plx + 2.5)), Math.max(CHASM.z0 + 1, plz + 2), run, 0.7);
      return;
    }
    if (run.holder === f.id) letGo(s, run, f);
  }
  // ---- 铜人阵: the core
  if (run.wave === 4 && run.core.st !== 'set' && (stage === 3 || pStage === 3)) {
    const c = run.core;
    if (c.st === 'held' && c.by === f.id) {
      // carrying: to the socket; throw it on to you when you're ahead of her and closer to the socket
      const dP = Math.hypot(plx - SOCKET.x, plz - SOCKET.z), dMe = Math.hypot(lx - SOCKET.x, lz - SOCKET.z);
      if (dP < dMe - 5 && s.dist(f, p) < 15 && s.dist(f, p) > 4 && (a.throwT ?? 0) < run.t) {
        a.throwT = run.t + 3;
        s.faceTo(f, p.pos[0], p.pos[2]);
        throwCore(s, R, run, f);
        s.say(f.pos[0], 2.4, f.pos[2], '接着！');
        return;
      }
      goTo(s, R, f, SOCKET.x, SOCKET.z, run);
      return;
    }
    if (c.st === 'held' && c.by === p.id) {
      // you carry: she keeps them off you
      const t = pick(9, p);
      if (t) {
        if (s.dist(f, t) > 7) goTo(s, R, f, t.pos[0] - R.ox, t.pos[2] - R.oz, run);
        shoot(t, 0.6);
        return;
      }
      goTo(s, R, f, plx + 2, plz - 2.5, run);
      return;
    }
    if (c.st === 'rest' || c.st === 'floor') {
      const dP = Math.hypot(plx - c.x, plz - c.z);
      a.coreWait = dP > 5 ? (a.coreWait ?? 0) + dt : 0;
      if (a.coreWait > 3.5 || Math.hypot(lx - c.x, lz - c.z) < 1.6) {
        const d = goTo(s, R, f, c.x, c.z, run);
        if (d < 1.6) twDo(s, { kind: 'twcore', id: 0, label: '', d: 0 }, f);
        return;
      }
    }
  }
  // ---- 千机殿 (twinBoss.ts says where she should be)
  if (stage === 4 && run.boss >= 0 && run.b?.awake && !run.b.dead) {
    const spot = bossSpot(s, R, run, f);
    const boss = s.fighters[run.boss];
    if (spot) {
      const [sx, sz, strike] = spot;
      const d = goTo(s, R, f, sx, sz, run);
      if (strike && d < 2.2) shoot(boss, 0.45);
      else if (d < 0.8) s.faceTo(f, boss.pos[0], boss.pos[2]);
      return;
    }
  }
  // ---- 齿轮廊: the plates
  if (run.ambush === 2 && !run.gates[1] && stage === 1) {
    const pl = PLATES.find((q) => q.pol === mine)!;
    if (lz < PIT.z1 + 0.5 || plz < PIT.z1) {
      goTo(s, R, f, pl.x, pl.z, run, 0.9);
      return;
    }
  }
  // ---- otherwise: a fight near you, then at your side
  const t = pick(13, p) ?? pick(9);
  if (t) {
    const d = s.dist(f, t);
    // a shield bearer: she stands in front of it (it turns its shield to her) so you get its back
    if ((t as any).tw?.guard) {
      const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw);
      goTo(s, R, f, t.pos[0] - R.ox + fx * 4, t.pos[2] - R.oz + fz * 4, run);
    } else if (d > 7.5) goTo(s, R, f, t.pos[0] - R.ox, t.pos[2] - R.oz, run);
    else if (d < 3) {
      const dx = f.pos[0] - t.pos[0], dz = f.pos[2] - t.pos[2], dd = Math.hypot(dx, dz) || 1;
      a.wish = [dx / dd * 0.8, dz / dd * 0.8];
    }
    shoot(t);
    return;
  }
  const side = (f.id % 2 ? 1 : -1) * 2.4;
  const tx = Math.max(-16, Math.min(16, plx + side)), tz = plz + 2.2;
  if (Math.hypot(tx - lx, tz - lz) > 2.5 || stageAt(lz) !== pStage) goTo(s, R, f, tx, stageAt(tz) === pStage ? tz : plz, run, Math.min(1, 0.5 + Math.hypot(tx - lx, tz - lz) * 0.1));
}
/** across the chasm (her side of the job): the turrets first, then the winch */
function farSideJob(s: Sim, R: Room, run: TwRun, f: Fighter, shoot: (t: Fighter, aim?: number) => void) {
  const [lx, lz] = L(R, f);
  const k = run.turrets.findIndex((T) => T.hp > 0);
  const near = s.fighters.filter((o) => o.team === 'sect' && o.hp > 0 && !(o as any).benched && inside(R, o) && o.pos[2] - R.oz < CHASM.z1);
  if (near.length && s.dist(f, near[0]) < 8) return shoot(near[0]);
  if (k >= 0) {
    const tx = TURRETS[k].x - Math.sign(TURRETS[k].x) * 1.6, tz = TURRETS[k].z + 0.6;
    const d = goTo(s, R, f, tx, tz, run);
    if (d < 1.4) {
      f.aiT = (f.aiT ?? 0) - (s as any).lastDt;
      if (s.free(f) && (f.aiT ?? 0) <= 0) {
        s.faceTo(f, R.ox + TURRETS[k].x, R.oz + TURRETS[k].z);
        s.attack(f, false);
        f.aiT = 0.6;
      }
    }
    return;
  }
  if (run.cranker === f.id) return;
  if (run.cranker < 0) {
    const d = goTo(s, R, f, WINCH.x + 0.8, WINCH.z + 0.6, run);
    if (d < 1.2) twDo(s, { kind: 'twwinch', id: 0, label: '', d: 0 }, f);
  }
  void lx;
  void lz;
}
function insideTele(m: { shape: string; x: number; z: number; yaw: number; r: number; r2: number }, x: number, z: number) {
  const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz), pad = 0.8;
  if (m.shape === 'circle') return d < m.r + pad;
  if (m.shape === 'ring') return d < m.r + pad && d > m.r2 - pad;
  const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
  const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
  if (m.shape === 'line') return along > -1 && along < m.r + pad && side < m.r2 + pad;
  return d < m.r + pad && (d < 1 || Math.acos(Math.max(-1, Math.min(1, along / d))) < m.r2);
}

// ================================================================ down and up, the chest
/** where you get up after going down in the hall (null: not in it) */
export function twRespawn(s: Sim, f: Fighter): [number, number] | null {
  const run = twRun(s), R = twRoom();
  if (!run || !R || !inside(R, f)) return null;
  const [, lz] = L(R, f);
  const [x, z] = checkpoint(run, lz);
  return W(R, x, z);
}
function openChest(s: Sim, run: TwRun) {
  const P = s.progress, Dn = done(P);
  run.chest = true;
  const today = s.clock.day + 1;
  const full = Dn['tw:day'] !== today;
  const first = !Dn['tw:first'];
  const R = twRoom()!;
  const [x, z] = W(R, CHEST.x, CHEST.z);
  s.vfx('flash', [x, 2, z], '#ffe6a8', 30, 0.5, 24);
  s.vfx('motes', 'gear', 'burst', [x, 1.2, z], 18, { v: 5, size: 0.35 });
  s.vfx('motes', 'gold', 'rise', [x, 0.8, z], 24, { r: 1, v: 1.5, vy: 4 });
  if (full) {
    Dn['tw:day'] = today;
    earn(s, 520 + P.level * 22, '千机宝匣');
    (s as any).payGuests?.(600 + P.level * 25, 400 + P.level * 18, '天工阙');
    giveMats(s, [['metal_r', 4], ['metal_x', first ? 2 : 1], ['thunder_r', 2]]);
    addRep(s, 'north', first ? 40 : 12, '天工阙');
  } else {
    earn(s, 80, '宝匣里只剩些零件（今天已经开过了）');
    giveMats(s, [['metal_c', 3]]);
  }
  if (first) {
    Dn['tw:first'] = 1;
    ((P as any).ex ??= { fog: '', seen: {}, rw: {} }).seen['t:tw_core'] = today;
    s.toast('宝匣里有一枚「千机枢核」（收进图鉴）');
    addTitle(s, '天工开物');
    s.chron('你和同伴打通了天工阙，带出了千机枢核。');
  }
  if (party(s).some((f) => (f as any).remote) && !Dn['tw:duo']) {
    Dn['tw:duo'] = 1;
    addTitle(s, '阴阳同心');
  }
  save(P);
}
/** the colossus fell (twinBoss.ts calls) */
export function twBossDown(s: Sim) {
  const run = twRun(s);
  if (!run) return;
  bossBeaten(s, run);
  for (const id of aliveMen(s)) {
    const f = s.fighters[id];
    f.hp = 0;
    (f as any).benched = true;
  }
  giveXp(s, 300 + s.progress.level * 12);
  s.toast('千机巨像倒下了！去打开大殿深处的宝匣');
  s.chron('你和同伴在天工阙击倒了千机巨像。');
}

// ================================================================ the HUD's line
export function twLine(s: Sim): { title: string; what: string; extra?: string; bar?: number } | null {
  const run = twRun(s), R = twRoom();
  if (!run || !R) return null;
  const p = s.player;
  const k = stageAt(p.pos[2] - R.oz);
  const S = STAGES[k];
  const me = run.seal[p.id];
  const sealTxt = me ? `你：${POL_NAME[me]}印` : '还没领印';
  let what: string = S.how;
  let extra: string | undefined = sealTxt;
  let bar: number | undefined;
  if (k === 0 && run.gates[0]) what = '往里走';
  if (k === 1) {
    if (run.ambush === 1) what = '打倒伏击的铜人（看清盾的颜色）';
    else if (run.ambush === 2 && !run.gates[1]) {
      what = '阳印站阳台、阴印站阴台，两人一起站住';
      bar = Math.min(100, (run.plateT / 1.2) * 100);
    } else if (run.gates[1]) what = '石门开了，往里走';
  }
  if (k === 2) {
    if (run.gates[2]) what = '吊桥放下了，往里走';
    else if (run.drawn > 0 || p.pos[2] - R.oz < CHASM.z1) {
      what = '摇绞盘（F）放下吊桥：弩塔会打断你，先拆掉它们';
      bar = run.drawn * 100;
      extra = `${sealTxt} · 弩塔 ${run.turrets.filter((t) => t.hp > 0).length} / 2`;
    } else if (run.lit) what = run.blockers === 1 ? '打倒挡光的镇光傀，再过光桥' : '光桥亮着：一人扶镜，一人过桥';
  }
  if (k === 3) {
    if (run.wave >= 1 && run.wave <= 3) what = `铜人阵 · 第 ${run.wave} 波`;
    else if (run.wave === 4 && run.core.st !== 'set') what = run.core.st === 'held' ? (run.core.by === p.id ? '抱着核心走向阵门前的凹槽（F 扔给同伴）' : '护住抱核心的同伴') : '抱起能量核心（F）';
    else if (run.core.st === 'set') what = '千机殿的门开了';
  }
  if (k === 4 && run.b) {
    const B = run.b as { dead: boolean; cores: { pol: Pol } | null; kneel: number };
    if (B.dead) what = run.chest ? '乘大殿深处的升降台回到地面' : '打开大殿深处的千机宝匣';
    else if (B.cores) what = `双核！${POL_NAME[B.cores.pol]}核在它左边、${POL_NAME[other(B.cores.pol)]}核在右边：用相反的印，两人同时打`;
    else if (B.kneel > 0) what = '它跪倒了！全力打';
    extra = `${sealTxt} · 续命灯 ${run.lanterns}`;
  }
  return { title: `天工阙 · ${S.name}`, what, extra, bar };
}

// ================================================================ 联机: what the host sends, what a guest does with it
/** the run as guests need it (no cooldown books) */
export function twSnap(s: Sim) {
  const run = twRun(s);
  if (!run) return null;
  const { hurt, last, heCd, ...rest } = run;
  void hurt;
  void last;
  void heCd;
  const b = rest.b ? { ...rest.b, act: rest.b.act ? { k: rest.b.act.k, t: rest.b.act.t, wind: rest.b.act.wind, tgt: rest.b.act.tgt } : null } : null;
  return { ...rest, b, bolts: rest.bolts.map((x) => [Math.round(x.x * 10) / 10, Math.round(x.z * 10) / 10, Math.round(x.vx), Math.round(x.vz)]) };
}
/** a guest takes the host's run (ids turned into its own numbers) */
export function twApply(s: Sim, m: any, map: (id: number) => number) {
  const st = TW(s);
  if (!m) {
    st.run = null;
    TW_LIVE.on = false;
    TW_LIVE.lit = false;
    TW_LIVE.drawn = 0;
    return;
  }
  const seal: Record<number, Pol> = {};
  for (const [k, v] of Object.entries(m.seal ?? {})) seal[map(+k)] = v as Pol;
  const id = (n: number) => (n >= 0 ? map(n) : -1);
  st.run = {
    ...m,
    seal,
    holder: id(m.holder),
    cranker: id(m.cranker),
    partner: id(m.partner),
    boss: id(m.boss),
    core: { ...m.core, by: id(m.core.by) },
    bolts: (m.bolts ?? []).map((r: number[]) => ({ x: r[0], y: 1.5, z: r[1], vx: r[2], vy: 0, vz: r[3], t: 1 })),
    hurt: {},
    last: {},
    heCd: {},
  };
  st.boss = id(m.boss);
  TW_LIVE.on = true;
  TW_LIVE.room = m.room;
  TW_LIVE.lit = !!m.lit || m.litK > 0.05;
  TW_LIVE.drawn = m.drawn;
}
/** the guest's own body in the hall: carried by the gears and the ring, held by the gates, round the mirror */
export function twGuestStep(s: Sim, dt: number, me: Fighter) {
  const run = twRun(s), R = twRoom();
  if (!run || !R || !inside(R, me)) return;
  run.t += dt;
  const b = run.b as { awake?: boolean; dead?: boolean; phase?: number } | null;
  run.ringA += (b?.awake && !b.dead ? [0.12, 0.22, 0.34][(b.phase ?? 1) - 1] : 0.06) * dt;
  for (const bo of run.bolts) {
    bo.x += bo.vx * dt;
    bo.z += bo.vz * dt;
  }
  pushTwGates(run, R, me);
  if (Math.abs(me.pos[1]) < 0.35 && me.hp > 0) {
    const [lx, lz] = L(R, me);
    if (lz < PIT.z0 && lz > PIT.z1)
      for (const g of GEARS) {
        const dx = lx - g.x, dz = lz - g.z;
        if (Math.hypot(dx, dz) > g.r) continue;
        const a = g.w * dt, c = Math.cos(a), si = Math.sin(a);
        me.pos[0] = R.ox + g.x + dx * c - dz * si;
        me.pos[2] = R.oz + g.z + dx * si + dz * c;
        break;
      }
    const ax = lx - ARENA.x, az = lz - ARENA.z, ad = Math.hypot(ax, az);
    if (b?.awake && !b.dead && ad > ARENA.ring0 && ad < ARENA.r) {
      const a = [0.12, 0.22, 0.34][(b.phase ?? 1) - 1] * dt, c = Math.cos(a), si = Math.sin(a);
      me.pos[0] = R.ox + ARENA.x + ax * c - az * si;
      me.pos[2] = R.oz + ARENA.z + ax * si + az * c;
    }
  }
  if (run.holder === me.id) {
    const dx = me.pos[0] - R.ox - MIRROR.x, dz = me.pos[2] - R.oz - MIRROR.z, d = Math.hypot(dx, dz) || 1;
    me.pos[0] = R.ox + MIRROR.x + (dx / d) * HOLD_R;
    me.pos[2] = R.oz + MIRROR.z + (dz / d) * HOLD_R;
  }
}
/** busy hands: no blows (the host checks a guest's body with this) */
export const twBusy = (s: Sim, f: Fighter) => {
  const run = twRun(s);
  return !!run && ((run.core.st === 'held' && run.core.by === f.id) || run.holder === f.id || run.cranker === f.id);
};
