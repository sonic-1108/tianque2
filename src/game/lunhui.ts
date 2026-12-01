// 轮回秘境 (owner: the game ran out): 算命的刘半仙 opens your 命盘 and you walk into it. Stage after stage of phantoms
// of the foes you know, a phantom of a ring boss every fifth; after each stage pick one of three 机缘 (blessings) that
// last the run, and from the third stage on a stage may come with a twist that pays more. Fall or walk out and the run
// is over; how deep you got is kept (and goes on the leaderboard). The phantoms scale with your level, so it never
// runs dry. Its hall is a room off the map (interiors.ts 'lunhui'); the bodies are benched with the world, last.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { FOE_KINDS } from './foes';
import { ROOMS, type Room } from './interiors';
import { addTitle, bag, earn } from './play';
import { save, type Progress } from './progress';
import { ELS, matId } from './mats';
import { giveMats } from './forge';

export interface Bless {
  id: string;
  name: string;
  icon: string;
  desc: string;
  max: number;
  rare?: boolean;
}
export const BLESS: Bless[] = [
  { id: 'atk', name: '破军', icon: '⚔️', desc: '伤害 +15%', max: 5 },
  { id: 'guard', name: '金钟罩', icon: '🛡️', desc: '受到的伤害 -12%', max: 3 },
  { id: 'leech', name: '嗜血', icon: '🩸', desc: '打中敌人回复伤害的 4% 气血', max: 4 },
  { id: 'spring', name: '回春', icon: '🌿', desc: '每破一层回复 25% 气血', max: 3 },
  { id: 'reap', name: '斩首', icon: '💀', desc: '每杀一人回复 5% 气血', max: 3 },
  { id: 'wind', name: '疾风', icon: '🍃', desc: '移动 +12%', max: 3 },
  { id: 'qi', name: '聚气', icon: '🌀', desc: '内力回复 +50%', max: 3 },
  { id: 'gold', name: '招财', icon: '💰', desc: '这一轮的铜钱 +50%', max: 3 },
  { id: 'medic', name: '灵药', icon: '🍶', desc: '立刻回满气血，再得金疮药一贴', max: 99 },
  { id: 'berserk', name: '狂刀', icon: '🔥', desc: '伤害 +30%，受到的伤害 +15%', max: 2, rare: true },
  { id: 'mountain', name: '不动如山', icon: '⛰️', desc: '受到的伤害 -25%，移动 -8%', max: 2, rare: true },
];
export const blessOf = (id: string) => BLESS.find((b) => b.id === id)!;

export interface LhMod {
  id: string;
  name: string;
  desc: string;
  hp?: number;
  dmg?: number;
  more?: number;
  fast?: number;
  pay: number;
}
const MODS: LhMod[] = [
  { id: 'rage', name: '狂暴', desc: '这一层的敌人伤害 +40%，赏钱多一半', dmg: 1.4, pay: 1.5 },
  { id: 'iron', name: '铁壁', desc: '这一层的敌人气血 +60%，赏钱多一半', hp: 1.6, pay: 1.5 },
  { id: 'horde', name: '人潮', desc: '这一层的敌人多一倍，赏钱 ×1.8', more: 2, pay: 1.8 },
  { id: 'swift', name: '速决', desc: '40 秒内清场，赏钱翻倍', fast: 40, pay: 1 },
];

export interface LhRun {
  /** the stage being fought (or just cleared) */
  depth: number;
  state: 'intro' | 'fight' | 'pick' | 'rest';
  t: number;
  ids: number[];
  bless: Record<string, number>;
  offer: string[];
  mod: LhMod | null;
  /** seconds into this stage's fight */
  stageT: number;
  coins: number;
  kills: number;
  /** where you stood when you went in (you come back out there) */
  back: [number, number, number];
}
export interface LhState {
  run: LhRun | null;
  men: number[];
  elites: number[];
  bosses: number[];
}
export const newLunhui = (): LhState => ({ run: null, men: [], elites: [], bosses: [] });

const BOSSES: [string, string, number][] = [
  ['幻影 · 雷彪', 'boss-leibiao.glb', 0],
  ['幻影 · 玄阴真人', 'boss-xuanyin.glb', 6],
  ['幻影 · 无面', 'boss-wumian.glb', 3],
  ['幻影 · 苦寒', 'boss-kuhan.glb', 2],
];
const lhRoom = () => ROOMS.find((r) => r.theme === 'lunhui') as Room;
/** the door is wherever you went in from: off the map while nobody's inside */
const NOWHERE: [number, number] = [-99000, -99000];

export function makeLunhui(s: Sim) {
  const L = s.lh, R = lhRoom();
  const bench = (k: number, name: string, model?: string) => {
    const kind = FOE_KINDS[k];
    const f = (s as any).make('sect', kind.house, name, model ?? kind.model, 10, R.ox, R.oz) as Fighter;
    f.hp = 0;
    const a = f as any;
    a.benched = true;
    a.pooled = true;
    a.foeKind = kind;
    return f.id;
  };
  for (const k of [0, 1, 2, 3, 4, 5, 6, 0, 1, 3, 0, 2, 4, 6]) L.men.push(bench(k, '幻影 · ' + FOE_KINDS[k].name));
  for (const k of [3, 4, 2]) L.elites.push(bench(k, '幻影 · ' + FOE_KINDS[k].name + '头目'));
  for (const [name, model, k] of BOSSES) L.bosses.push(bench(k, name, model));
  R.door = [...NOWHERE];
}

export const lhBest = (P: Progress) => ((P.done as any)?.['lh:best'] as number) ?? 0;
export const inLunhui = (s: Sim) => !!s.lh.run && s.indoor >= 0 && ROOMS[s.indoor]?.theme === 'lunhui';

/** 刘半仙 opens the way: into the hall, the first stage two seconds later */
export function startLunhui(s: Sim) {
  const R = lhRoom(), p = s.player;
  if (s.lh.run) return;
  const back: [number, number, number] = [p.pos[0], p.pos[2], p.yaw];
  // the door is where you stand (so walking out puts you back here), facing the way you were facing
  R.door = [p.pos[0], p.pos[2]];
  R.doorYaw = p.yaw + Math.PI;
  s.lh.run = { depth: 0, state: 'intro', t: 2.5, ids: [], bless: {}, offer: [], mod: null, stageT: 0, coins: 0, kills: 0, back };
  s.dialog = -1;
  (s as any).enterRoom(R.id);
  const best = lhBest(s.progress);
  s.pushNote({
    title: '轮回秘境',
    text: `刘半仙往你眉心一点：「看看你命里的劫数。」\n\n眼前一黑，再亮起来，你站在一座没有天的大殿里。四周走来的，都是你见过的人的影子。\n\n一层一层打下去，每破一层，挑一样机缘带在身上（只管这一轮）。第三层起，有的层会有变数：难些，赏钱也多些。\n\n倒下或者走出殿门，这一轮就结束了。${best ? `\n\n你最深到过第 ${best} 层。` : ''}`,
  });
}

function spawnStage(s: Sim, n: number) {
  const run = s.lh.run!, L = s.lh, R = lhRoom();
  run.ids = [];
  run.stageT = 0;
  const lvl = Math.min(70, Math.max(5, s.progress.level) + Math.floor(n / 3));
  const mod = run.mod;
  const hpK = (1 + n * 0.08) * (mod?.hp ?? 1);
  const dmgK = (1 + n * 0.03) * (mod?.dmg ?? 1);
  const callUp = (id: number, x: number, z: number, hpMul: number, extra: Record<string, any> = {}) => {
    const f = s.fighters[id];
    const a = f as any;
    f.level = lvl;
    f.maxHp = Math.round((180 + lvl * 55) * 0.85 * hpMul);
    f.home = [x, z];
    a.benched = false;
    a.mode = 'tower';
    a.roomId = R.id;
    a.dmgMul = dmgK;
    a.lh = true;
    Object.assign(a, extra);
    (s as any).revive(f);
    f.pos = [x, s.floorAt(x, z), z];
    f.aggro = true;
    s.faceTo(f, s.player.pos[0], s.player.pos[2]);
    run.ids.push(id);
  };
  const at = (k: number, of: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (of > 1 ? (k / (of - 1) - 0.5) * 2.4 : 0);
    return [R.ox + Math.cos(a) * r, R.oz + Math.sin(a) * r * 0.8 - 2];
  };
  const boss = n % 5 === 0;
  const men = Math.min(L.men.length, (boss ? 2 : Math.min(6, 2 + Math.floor(n / 2))) * (mod?.more ?? 1));
  for (let k = 0; k < men; k++) {
    const id = L.men[(n * 5 + k) % L.men.length];
    const [x, z] = at(k, men, 10 + (k % 2) * 1.5);
    callUp(id, x, z, hpK);
  }
  if (!boss && n % 3 === 0) callUp(L.elites[(n / 3) % L.elites.length], R.ox, R.oz - 10, hpK * 2.4, { elite: true });
  if (boss) {
    const b = L.bosses[(n / 5 - 1) % L.bosses.length];
    callUp(b, R.ox, R.oz - 9, hpK * 5, { boss: true });
    s.text(s.fighters[b], `第 ${n} 层 · ${s.fighters[b].name}`, '#c4b5fd');
  }
}

function rollOffer(run: LhRun) {
  const can = BLESS.filter((b) => (run.bless[b.id] ?? 0) < b.max && (!b.rare || Math.random() < 0.45));
  const out: string[] = [];
  while (out.length < 3 && can.length) out.push(can.splice(Math.floor(Math.random() * can.length), 1)[0].id);
  return out;
}

/** the run's blessings worked into the numbers the sim uses (only while you're in the hall) */
export function lhMods(s: Sim) {
  const run = s.lh.run;
  if (!run || !inLunhui(s)) return null;
  const b = (id: string) => run.bless[id] ?? 0;
  return {
    dmg: 1 + 0.15 * b('atk') + 0.3 * b('berserk'),
    taken: Math.max(0.3, (1 - 0.12 * b('guard')) * (1 - 0.25 * b('mountain')) * (1 + 0.15 * b('berserk'))),
    leech: 0.04 * b('leech'),
    spd: (1 + 0.12 * b('wind')) * (1 - 0.08 * b('mountain')),
    mp: 1 + 0.5 * b('qi'),
  };
}

/** you picked one of the three */
export function pickBless(s: Sim, id: string) {
  const run = s.lh.run;
  if (!run || run.state !== 'pick' || !run.offer.includes(id)) return;
  run.bless[id] = (run.bless[id] ?? 0) + 1;
  const p = s.player;
  if (id === 'medic') {
    p.hp = p.maxHp;
    const B = bag(s.progress);
    B.plaster = (B.plaster ?? 0) + 1;
  }
  s.text(p, `${blessOf(id).name}`, '#e9d5ff');
  run.state = 'rest';
  run.t = 2.2;
  // the next stage's twist (from the third on, not on a boss's)
  const next = run.depth + 1;
  run.mod = next >= 3 && next % 5 !== 0 && Math.random() < 0.35 ? MODS[Math.floor(Math.random() * MODS.length)] : null;
  s.game = null;
}

function stageCleared(s: Sim) {
  const run = s.lh.run!, P = s.progress, n = run.depth, p = s.player;
  const fast = run.mod?.fast && run.stageT <= run.mod.fast ? 2 : 1;
  const coins = Math.round((10 + n * 6) * (run.mod?.pay ?? 1) * fast * (1 + 0.5 * (run.bless.gold ?? 0)));
  run.coins += coins;
  earn(s, coins);
  if (run.mod?.fast) s.toast(fast > 1 ? `速决：${Math.round(run.stageT)} 秒清场，赏钱翻倍！` : `速决：用了 ${Math.round(run.stageT)} 秒，没赶上`);
  if (run.bless.spring) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25 * run.bless.spring);
  if (n % 5 === 0) {
    const el = ELS[Math.floor(Math.random() * ELS.length)];
    giveMats(s, [[matId(el, n >= 15 ? 2 : 1), 1], ['iron', 2]]);
  }
  const D = (P.done ??= {}) as Record<string, number>;
  if (n > (D['lh:best'] ?? 0)) D['lh:best'] = n;
  for (const [at, t] of [[10, '轮回客'], [20, '看破轮回'], [30, '跳出三界']] as [number, string][]) if (n === at) addTitle(s, t);
  save(P);
  s.text(p, `第 ${n} 层 已破`, '#c4b5fd');
  run.state = 'pick';
  run.offer = rollOffer(run);
  s.game = { kind: 'lunhui' };
}

export function stepLunhui(s: Sim, dt: number) {
  const run = s.lh.run;
  if (!run) return;
  if (!inLunhui(s)) return endLunhui(s, 'left');
  run.t -= dt;
  if (run.state === 'intro' || run.state === 'rest') {
    if (run.t <= 0 && !s.note && !s.noteQ?.length) {
      run.depth++;
      run.state = 'fight';
      spawnStage(s, run.depth);
      s.toast(`轮回秘境 · 第 ${run.depth} 层${run.mod ? ` · 变数「${run.mod.name}」：${run.mod.desc}` : ''}`);
    }
    return;
  }
  if (run.state === 'pick') {
    if (!s.game) s.game = { kind: 'lunhui' }; // (closed without picking: it asks again)
    return;
  }
  run.stageT += dt;
  if (run.ids.length && run.ids.every((id) => s.fighters[id].hp <= 0)) stageCleared(s);
}

/** a phantom fell to you: 斩首 heals */
export function lhKill(s: Sim, def: Fighter) {
  const run = s.lh.run;
  if (!run || !(def as any).lh) return;
  run.kills++;
  if (run.bless.reap) s.player.hp = Math.min(s.player.maxHp, s.player.hp + s.player.maxHp * 0.05 * run.bless.reap);
}

/** out (walked out, or fell): the phantoms fade, the door goes back to nowhere, what you did is written down */
export function endLunhui(s: Sim, why: 'left' | 'down') {
  const run = s.lh.run;
  if (!run) return;
  for (const id of run.ids) {
    const f = s.fighters[id];
    f.hp = 0;
    (f as any).benched = true;
  }
  const R = lhRoom();
  s.lh.run = null;
  if (s.game?.kind === 'lunhui') s.game = null;
  const reached = run.state === 'fight' ? run.depth - 1 : run.depth;
  s.pushNote({
    title: '轮回秘境 · 梦醒',
    text: `${why === 'down' ? '一口气没接上，眼前的大殿碎成了千万片。' : '你一步跨出殿门，刘半仙的铜钱正好落在桌上。'}\n\n这一轮破了 ${Math.max(0, reached)} 层，打散 ${run.kills} 个幻影，得铜钱 ${run.coins} 文。最深的记录：第 ${lhBest(s.progress)} 层。\n\n「劫数这东西，」刘半仙收起铜钱，「打不完的。想再来，随时找我。」`,
  });
  s.chron(`你在轮回秘境里破了 ${Math.max(0, reached)} 层。`);
  // (leaveRoom has already put you on the doorstep when you walked out; a fall sends you to the village as always)
  R.door = [...NOWHERE];
}
