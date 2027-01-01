import { tideGiants } from './tideData';
// 巨型首领 (owner: the bosses were small and weak; wanted ones several storeys tall, burly, with big moves you have to
// learn, beaten with helpers): a giant is a den's boss fighter made huge. It never flinches; it works through a list
// of big moves, each shown first as a red mark on the ground (a circle, a ring, a cone, a strip, a scatter of circles)
// that fills as the blow comes, so a roll or a step out of it saves you. After its biggest blows it stands open
// (破绽): everything does double for a few seconds. At two thirds and one third of its life it roars into a new phase
// with new moves (and calls its men). Walking into its ground calls three 援手 to fight beside you; fall and you get up
// at the edge of the ground, the giant keeps its wounds; leave the ground and it heals and goes home.
// Telegraphs live in sim.teles (drawn by render/Telegraphs.tsx); the HUD shows its bar (ui/Hud GiantBar).
import type { Sim } from './sim';
import type { Fighter } from './types';

import { FOE_KINDS } from './foes';
import { WATER_Y, groundHeight } from './world';
import { realmById, realmGap } from './realms';
import { KUHAN_FIRE } from './kuhanLava';

export type TeleShape = 'circle' | 'ring' | 'cone' | 'line';
export interface Tele {
  shape: TeleShape;
  x: number;
  z: number;
  yaw: number; // cone / line: pointing along (-sin yaw, -cos yaw)
  r: number; // circle / ring outer / cone and line length
  r2: number; // ring inner / cone half angle (radians) / line half width
  t: number; // seconds since laid
  wind: number; // when it lands
  color: string;
  owner: number;
}

export interface GiantMove {
  id: string;
  name: string; // shouted over its head
  shape: TeleShape;
  /** where the mark goes: on the target, round itself, in front of it toward the target */
  at: 'target' | 'self' | 'front';
  r: number;
  r2?: number;
  /** several marks (a scatter): how many and how far round the target */
  n?: number;
  spread?: number;
  wind: number; // seconds of warning
  dmg: number; // a share of the struck one's full life
  knock?: number;
  launch?: number;
  /** rushes along its line as the blow lands (a mark on the target: leaps onto it) */
  rush?: boolean;
  /** stands open this long after (破绽) */
  open?: number;
  phase: number; // from this phase on
  weight: number;
  anim: string;
  /** what it looks like landing */
  fx: 'slam' | 'rocks' | 'roar' | 'sweep' | 'beam' | 'ice' | 'water' | 'blood' | 'gold' | 'lava';
  /** calls this many of its men (from its pool) */
  adds?: number;
  /** drags whoever is within the mark toward its middle while it winds up (a whirlpool), metres a second */
  pull?: number;
  /** locks whoever it strikes in ice this many seconds (the player can break out sooner: A / D) */
  freeze?: number;
  /** icicles fall onto its marks in the last moment of the warning */
  drop?: 'icicle';
}
export interface GiantDef {
  key: string;
  name: string;
  scale: number; // the body drawn this many times life size
  bodyR: number; // its girth for blows and for pushing
  bodyH: number;
  hpMul: number; // life against an ordinary boss's
  color: string; // its marks and its rage
  /** blood / bronze / gold: a body on two legs (Rig); beast: a Tripo animal (GiantBeasts); serpent: the river dragon
   * that swims (GiantSerpent) */
  look: 'blood' | 'beast' | 'bronze' | 'gold' | 'serpent';
  ground: number; // the radius of its ground
  /** its blows scaled (the first giant is a lesson) */
  soft?: number;
  /** its own body (else the den boss's) */
  model?: string;
  /** a colour multiplied into its skin (a body borrowed from another giant, made its own) */
  tint?: string;
  /** made of ice: drawn bright white-blue, lit from inside (天狼) */
  icy?: boolean;
  /** the men it calls, and the ones who come to stand with you */
  adds?: { name: string; model: string }[];
  helpers?: { name: string; model: string; strong?: boolean }[];
  moves: GiantMove[];
  intro: string; // the toast when you step onto its ground
  phaseLines: string[]; // shouted at phase two and three
}

/** which giant each ring's boss becomes (0: 雷彪's den, 1: 玄阴's, 2: 无面's) */
export const GIANT_OF_RING: Record<number, string> = { 0: 'leibiao', 1: 'tianlang', 2: 'tongren' };
/** the false emperor's other shape: at half his life 萧承乾 becomes this (makeAvatar) */
export const AVATAR_KEY = 'fadi';

export const GIANTS: Record<string, GiantDef> = {
  ...tideGiants,
  leibiao: {
    key: 'leibiao',
    name: '血傀 · 雷彪',
    model: 'giant-leibiao.glb',
    scale: 4.6,
    bodyR: 3.0,
    bodyH: 8.4,
    hpMul: 8,
    color: '#ff3b2f',
    look: 'blood',
    ground: 34,
    soft: 0.7,
    intro: '雷彪的身子被血傀术撑得有三层楼高，血管在皮下一跳一跳。看地上的红圈，等他砸完露出破绽再打！',
    phaseLines: ['血……给我更多的血！', '伪帝许我的，我都要拿到！'],
    moves: [
      { id: 'slam', name: '开山砸', shape: 'circle', at: 'front', r: 5.5, wind: 1.3, dmg: 0.32, launch: 7, knock: 6, open: 2.6, phase: 1, weight: 3, anim: 'attack_3', fx: 'slam' },
      { id: 'sweep', name: '横扫千军', shape: 'cone', at: 'self', r: 9, r2: 1.1, wind: 1.1, dmg: 0.24, knock: 11, phase: 1, weight: 3, anim: 'attack_2', fx: 'sweep' },
      { id: 'charge', name: '蛮牛冲', shape: 'line', at: 'self', r: 18, r2: 2.4, wind: 1.2, dmg: 0.3, knock: 14, rush: true, open: 2.2, phase: 1, weight: 2, anim: 'attack_1', fx: 'slam' },
      { id: 'boulders', name: '飞石雨', shape: 'circle', at: 'target', r: 2.6, n: 5, spread: 7, wind: 1.6, dmg: 0.22, knock: 5, phase: 1, weight: 2, anim: 'skill_slash', fx: 'rocks' },
      { id: 'roar', name: '血吼', shape: 'ring', at: 'self', r: 14, r2: 4, wind: 1.4, dmg: 0.2, knock: 16, phase: 2, weight: 2, anim: 'skill_slash', fx: 'roar', adds: 3 },
      { id: 'pools', name: '血池', shape: 'circle', at: 'target', r: 3.4, n: 4, spread: 9, wind: 1.9, dmg: 0.26, launch: 5, phase: 2, weight: 2, anim: 'attack_3', fx: 'blood' },
      { id: 'quake', name: '地裂三连', shape: 'line', at: 'self', r: 22, r2: 1.8, n: 3, spread: 0.55, wind: 1.3, dmg: 0.3, launch: 8, open: 3.2, phase: 3, weight: 3, anim: 'attack_3', fx: 'slam' },
    ],
  },
  tianlang: {
    key: 'tianlang',
    name: '啸月天狼',
    model: 'giant-tianlang.glb',
    icy: true,
    scale: 1,
    bodyR: 3.6,
    bodyH: 6.5,
    hpMul: 4.5,
    color: '#8fd8ff',
    look: 'beast',
    ground: 38,
    intro: '林子里的雪一下子停了。一头比房子还高的白狼从玄阴真人身后走出来，额头上贴着一道符，眼睛像两盏冰灯。玄阴真人笑了：「天阙封了它三百年，今天放出来，就先拿你喂它。」',
    phaseLines: ['（天狼仰头长啸，林子里的狼一齐应和）', '（额头的符烧了起来，天狼彻底狂了）'],
    adds: [{ name: '玄阴真人', model: 'boss-xuanyin.glb' }, { name: '玄阴弟子', model: 'foe-taoist.glb' }],
    moves: [
      { id: 'pounce', name: '扑杀', shape: 'circle', at: 'target', r: 4.5, wind: 1.1, dmg: 0.3, launch: 7, rush: true, open: 2, phase: 1, weight: 3, anim: 'attack_1', fx: 'slam' },
      { id: 'bite', name: '撕咬', shape: 'cone', at: 'self', r: 8, r2: 0.7, wind: 0.9, dmg: 0.25, knock: 8, phase: 1, weight: 3, anim: 'attack_2', fx: 'sweep' },
      { id: 'tail', name: '甩尾', shape: 'circle', at: 'self', r: 9, wind: 1.3, dmg: 0.24, knock: 13, phase: 1, weight: 2, anim: 'attack_3', fx: 'sweep' },
      { id: 'breath', name: '冰息', shape: 'cone', at: 'self', r: 17, r2: 0.5, wind: 1.5, dmg: 0.3, knock: 6, open: 2.6, phase: 1, weight: 2, anim: 'skill_spell', fx: 'ice', freeze: 6 },
      { id: 'howl', name: '啸月', shape: 'ring', at: 'self', r: 15, r2: 5, wind: 1.4, dmg: 0.2, knock: 14, adds: 3, phase: 2, weight: 2, anim: 'skill_slash', fx: 'roar' },
      { id: 'icicles', name: '冰锥雨', shape: 'circle', at: 'target', r: 2.6, n: 7, spread: 10, wind: 1.4, dmg: 0.2, knock: 4, phase: 2, weight: 2, anim: 'skill_spell', fx: 'ice', freeze: 4, drop: 'icicle' },
      { id: 'chain', name: '天狼连扑', shape: 'line', at: 'self', r: 24, r2: 3, wind: 1.0, dmg: 0.32, knock: 12, rush: true, open: 2.4, phase: 3, weight: 3, anim: 'attack_1', fx: 'ice' },
      { id: 'frost', name: '寒域', shape: 'circle', at: 'self', r: 11, wind: 1.8, dmg: 0.4, phase: 3, weight: 2, anim: 'skill_slash', fx: 'ice', freeze: 7 },
    ],
  },
  tongren: {
    key: 'tongren',
    name: '镇阙铜人',
    model: 'giant-tongren.glb',
    scale: 5.2,
    bodyR: 3.3,
    bodyH: 9.6,
    hpMul: 5.5,
    color: '#ffb347',
    look: 'bronze',
    ground: 38,
    intro: '无面的寨子里站着一尊五层楼高的青铜机关人，胸口嵌着天阙机关一脉的铜印。无面拔刀挡在你身前：「它是冲我们两个来的。」',
    phaseLines: ['（机括轰鸣，铜人眼中亮起红光）', '（铜印碎裂，铜人彻底失控）'],
    adds: [{ name: '铜甲机关兵', model: 'guard.glb' }],
    helpers: [
      { name: '影阁主 · 无面', model: 'boss-wumian.glb', strong: true },
      { name: '援手 · 赵铁枪', model: 'ally-militia.glb' },
      { name: '援手 · 孙二娘', model: 'ally-militia.glb' },
    ],
    moves: [
      { id: 'fist', name: '铜拳震地', shape: 'circle', at: 'front', r: 6, wind: 1.2, dmg: 0.3, launch: 7, knock: 6, open: 2.4, phase: 1, weight: 3, anim: 'attack_3', fx: 'slam' },
      { id: 'spin', name: '旋身横扫', shape: 'circle', at: 'self', r: 10, wind: 1.5, dmg: 0.28, knock: 14, phase: 1, weight: 2, anim: 'attack_2', fx: 'sweep' },
      { id: 'volley', name: '机关连弩', shape: 'circle', at: 'target', r: 2.4, n: 6, spread: 8, wind: 1.4, dmg: 0.18, knock: 4, phase: 1, weight: 2, anim: 'skill_spell', fx: 'rocks' },
      { id: 'beam', name: '镇岳光柱', shape: 'line', at: 'self', r: 28, r2: 2.2, wind: 1.6, dmg: 0.4, knock: 10, open: 3, phase: 1, weight: 2, anim: 'skill_spell', fx: 'beam' },
      { id: 'bell', name: '铜钟震', shape: 'ring', at: 'self', r: 17, r2: 6, wind: 1.4, dmg: 0.25, knock: 16, phase: 2, weight: 2, anim: 'skill_slash', fx: 'roar', adds: 3 },
      { id: 'beam2', name: '双光柱', shape: 'line', at: 'self', r: 28, r2: 2, n: 2, spread: 0.8, wind: 1.6, dmg: 0.35, knock: 10, phase: 2, weight: 2, anim: 'skill_spell', fx: 'beam' },
      { id: 'drop', name: '千斤坠', shape: 'circle', at: 'target', r: 7, wind: 1.8, dmg: 0.45, launch: 9, rush: true, open: 3.4, phase: 3, weight: 3, anim: 'attack_3', fx: 'slam' },
      { id: 'storm', name: '机关暴走', shape: 'circle', at: 'target', r: 2.6, n: 8, spread: 11, wind: 1.2, dmg: 0.2, knock: 5, phase: 3, weight: 2, anim: 'skill_spell', fx: 'rocks' },
    ],
  },
  fadi: {
    key: 'fadi',
    name: '天魔法相 · 萧承乾',
    model: 'emperor.glb',
    scale: 5.8,
    bodyR: 3.5,
    bodyH: 10.5,
    hpMul: 1, // its life is set from his (makeAvatar)
    color: '#ffd24a',
    look: 'gold',
    ground: 44,
    intro: '萧承乾仰天长啸，金光从他七窍里涌出来，化成一尊十丈高的金色法相，头顶悬着天阙的钟。',
    phaseLines: ['朕即天阙！', '七家的东西，朕全都要！'],
    adds: [{ name: '金甲卫', model: 'guard.glb' }],
    helpers: [
      { name: '影阁主 · 无面', model: 'boss-wumian.glb', strong: true },
      { name: '援手 · 赵铁枪', model: 'ally-militia.glb' },
      { name: '援手 · 孙二娘', model: 'ally-militia.glb' },
    ],
    moves: [
      { id: 'sword', name: '天子剑', shape: 'cone', at: 'self', r: 12, r2: 0.9, wind: 1.1, dmg: 0.3, knock: 10, phase: 1, weight: 3, anim: 'attack_2', fx: 'gold' },
      { id: 'dragon', name: '龙吟', shape: 'ring', at: 'self', r: 16, r2: 5, wind: 1.3, dmg: 0.26, knock: 14, phase: 1, weight: 2, anim: 'skill_spell', fx: 'roar' },
      { id: 'thunder', name: '九霄雷罚', shape: 'circle', at: 'target', r: 2.8, n: 6, spread: 9, wind: 1.5, dmg: 0.24, knock: 5, phase: 1, weight: 2, anim: 'skill_spell', fx: 'gold' },
      { id: 'rush', name: '御龙冲', shape: 'line', at: 'self', r: 24, r2: 3, wind: 1.3, dmg: 0.35, knock: 14, rush: true, open: 2.5, phase: 1, weight: 2, anim: 'attack_1', fx: 'gold' },
      { id: 'coil', name: '金龙绕殿', shape: 'circle', at: 'target', r: 2.6, n: 9, spread: 12, wind: 1.3, dmg: 0.22, knock: 5, phase: 2, weight: 2, anim: 'skill_spell', fx: 'gold', adds: 2 },
      { id: 'awe', name: '天威', shape: 'circle', at: 'self', r: 10, wind: 1.9, dmg: 0.5, launch: 9, open: 3.4, phase: 2, weight: 2, anim: 'skill_slash', fx: 'roar' },
      { id: 'swords', name: '万剑归宗', shape: 'line', at: 'self', r: 26, r2: 1.6, n: 5, spread: 0.55, wind: 1.4, dmg: 0.32, launch: 6, phase: 3, weight: 3, anim: 'skill_spell', fx: 'gold' },
      { id: 'fall', name: '天降', shape: 'circle', at: 'target', r: 7, wind: 1.6, dmg: 0.45, launch: 9, rush: true, open: 3, phase: 3, weight: 2, anim: 'attack_3', fx: 'slam' },
    ],
  },
  // 后传: what 萧承乾 drew his 法相 from, sealed under 天阙 for a thousand years and loose now the bell has rung
  tianmo: {
    key: 'tianmo',
    name: '天魔本相',
    model: 'giant-tianmo.glb', // the owner's Tripo demon king (seal-flails chained to its wrists)
    scale: 6,
    bodyR: 3.8,
    bodyH: 11,
    hpMul: 1, // its life is set when it is made (endgame.ts)
    color: '#b86bff',
    look: 'blood',
    ground: 26,
    intro: '石台上的封印一道道崩开，黑烟从地缝里涌出来，聚成一尊顶着洞顶的魔影：天魔本相。它看不见脚下的红圈以外的东西，但你看得见：躲开，等它露出破绽。',
    phaseLines: ['千年……千年了！', '那个小皇帝只借走了我一根指头。'],
    adds: [{ name: '魔影', model: 'foe-assassin.glb' }, { name: '魔影', model: 'foe-taoist.glb' }],
    helpers: [
      { name: '游方僧 · 了尘', model: 'comp-liaochen.glb', strong: true },
      { name: '断刀客 · 石猛', model: 'comp-shimeng.glb' },
      { name: '燕子镖 · 飞燕', model: 'comp-feiyan.glb' },
    ],
    moves: [
      { id: 'claw', name: '魔爪横扫', shape: 'cone', at: 'self', r: 12, r2: 1.0, wind: 1.0, dmg: 0.28, knock: 11, phase: 1, weight: 3, anim: 'attack_2', fx: 'sweep' },
      { id: 'stomp', name: '魔踏', shape: 'circle', at: 'front', r: 7, wind: 1.2, dmg: 0.32, launch: 8, knock: 6, open: 2.6, phase: 1, weight: 3, anim: 'attack_3', fx: 'slam' },
      { id: 'meteor', name: '天外陨火', shape: 'circle', at: 'target', r: 2.8, n: 7, spread: 10, wind: 1.5, dmg: 0.24, knock: 5, phase: 1, weight: 2, anim: 'skill_spell', fx: 'rocks' },
      { id: 'chains', name: '锁魂链', shape: 'line', at: 'self', r: 24, r2: 1.4, n: 6, spread: 1.05, wind: 1.4, dmg: 0.26, knock: 8, phase: 2, weight: 2, anim: 'skill_spell', fx: 'beam' },
      { id: 'shades', name: '万魔朝宗', shape: 'ring', at: 'self', r: 15, r2: 5, wind: 1.4, dmg: 0.22, knock: 14, adds: 3, phase: 2, weight: 2, anim: 'skill_slash', fx: 'roar' },
      { id: 'cross', name: '十字魔光', shape: 'line', at: 'self', r: 30, r2: 2, n: 4, spread: 1.5708, wind: 1.6, dmg: 0.36, knock: 10, open: 2.8, phase: 2, weight: 2, anim: 'skill_spell', fx: 'beam' },
      { id: 'leap', name: '坠星', shape: 'circle', at: 'target', r: 8, wind: 1.7, dmg: 0.45, launch: 9, rush: true, open: 3.2, phase: 3, weight: 3, anim: 'attack_3', fx: 'slam' },
      { id: 'nova', name: '天魔解体', shape: 'ring', at: 'self', r: 20, r2: 5, wind: 1.8, dmg: 0.4, knock: 16, phase: 3, weight: 2, anim: 'skill_slash', fx: 'roar' },
    ],
  },
  // 苦寒 begins with ice and breaks into the fire phase below half health.
  kuhan: {
    key: 'kuhan',
    name: '冰窟狂僧 · 苦寒',
    model: 'boss-kuhan.glb',
    scale: 2.45,
    bodyR: 1.45,
    bodyH: 4.45,
    hpMul: 1, // his life is set when he is made (snow.ts)
    color: '#9fe6ff',
    look: 'gold',
    ground: 18,
    intro: '冰上坐着的老僧睁开了眼，眉毛上结着霜。「又一个想下山去敲钟的？」他一掌按在冰上，整座寒寺都裂开了。看清地上的圈：被冻住了就飞快地交替按 A、D。',
    phaseLines: ['苦寒披上冰甲，窟顶的冰锥开始松动。', '冰甲碎了，底下全是火。岩浆正在蔓延，快往没有发红的石地走！'],
    adds: [],
    helpers: [],
    moves: [
      { id: 'kh_palm', name: '寒冰掌', shape: 'cone', at: 'self', r: 5, r2: 0.65, wind: 0.75, dmg: 0.13, knock: 7, phase: 1, weight: 3, anim: 'skill_slash', fx: 'ice' },
      { id: 'kh_icicles', name: '冰锥雨', shape: 'circle', at: 'target', r: 2.2, n: 6, spread: 7, wind: 1.3, dmg: 0.13, knock: 3, freeze: 3, drop: 'icicle', phase: 1, weight: 2, anim: 'skill_spell', fx: 'ice' },
      { id: 'kh_prison', name: '冰魄寒狱', shape: 'ring', at: 'self', r: 9, r2: 2.6, wind: 1.5, dmg: 0.16, knock: 5, freeze: 4, open: 1.8, phase: 1, weight: 2, anim: 'skill_slash', fx: 'ice' },
      { id: 'kh_dash', name: '踏冰追魂', shape: 'line', at: 'self', r: 15, r2: 1.5, wind: 0.95, dmg: 0.17, knock: 9, rush: true, phase: 2, weight: 3, anim: 'attack_1', fx: 'ice' },
      { id: 'kh_avalanche', name: '雪崩掌', shape: 'cone', at: 'self', r: 12, r2: 0.55, wind: 1.4, dmg: 0.21, knock: 10, freeze: 4, open: 2.4, phase: 2, weight: 2, anim: 'skill_spell', fx: 'ice' },
      { id: 'kh_lotus', name: '冰莲绽', shape: 'circle', at: 'target', r: 4.2, n: 3, spread: 6, wind: 1.6, dmg: 0.18, knock: 6, freeze: 4, phase: 2, weight: 2, anim: 'skill_spell', fx: 'ice' },
      { id: 'kh_domain', name: '万载寒域', shape: 'ring', at: 'self', r: 16, r2: 3.8, wind: 2.2, dmg: 0.3, knock: 8, freeze: 7, open: 3, phase: 2, weight: 2, anim: 'skill_slash', fx: 'ice' },
      { id: 'kh_fire_palm', name: '焚心一掌', shape: 'cone', at: 'self', r: 12, r2: 0.55, wind: 1.25, dmg: 0.24, knock: 8, open: 1.8, phase: 3, weight: 3, anim: 'skill_spell', fx: 'lava' },
      { id: 'kh_fire_cross', name: '四脉地火', shape: 'line', at: 'self', r: 15, r2: 1.4, n: 4, spread: Math.PI / 2, wind: 1.55, dmg: 0.28, knock: 8, open: 2.3, phase: 3, weight: 3, anim: 'skill_slash', fx: 'lava' },
      { id: 'kh_fire_ring', name: '熔狱开坛', shape: 'ring', at: 'self', r: 14, r2: 4.2, wind: 1.9, dmg: 0.32, launch: 5, open: 3, phase: 3, weight: 2, anim: 'skill_slash', fx: 'lava' },
    ],
  },
  // 水战 (owner: fights in the water): a river 蛟 in the wide deep pool below the fisherman, its 水寇 on the banks
  jiao: {
    key: 'jiao',
    name: '覆舟河蛟',
    model: 'giant-jiao.glb', // the owner's Tripo river dragon (four clawed legs, a finned tail), swimming (render/GiantSerpent)
    scale: 1,
    bodyR: 4,
    bodyH: 5.5,
    hpMul: 1, // its life is set when it is made (endgame.ts)
    color: '#38bdf8',
    look: 'serpent',
    ground: 30,
    intro: '水面忽然鼓起一个大包，一条披着青鳞的河蛟从浪里抬起头来，水从它的角上往下淌。脚下是齐腰的水，你走得慢，它游得快：看清水面上的圈，别被漩涡卷进去。',
    phaseLines: ['（河水倒灌，浪头比人还高）', '（它把整条河都搅了起来）'],
    adds: [{ name: '水寇', model: 'foe-bandit.glb' }],
    helpers: [
      { name: '渔翁 · 老钓叟', model: 'ally-militia.glb', strong: true },
      { name: '援手 · 赵铁枪', model: 'ally-militia.glb' },
      { name: '援手 · 孙二娘', model: 'ally-militia.glb' },
    ],
    moves: [
      { id: 'jbite', name: '覆舟一咬', shape: 'cone', at: 'self', r: 7, r2: 0.7, wind: 0.95, dmg: 0.26, knock: 9, phase: 1, weight: 3, anim: 'attack_2', fx: 'sweep' },
      { id: 'jtail', name: '甩尾掀浪', shape: 'circle', at: 'self', r: 10, wind: 1.3, dmg: 0.24, knock: 14, phase: 1, weight: 3, anim: 'attack_3', fx: 'water' },
      { id: 'spout', name: '水龙吐息', shape: 'line', at: 'self', r: 24, r2: 2, wind: 1.5, dmg: 0.3, knock: 10, open: 2.6, phase: 1, weight: 2, anim: 'skill_spell', fx: 'water' },
      { id: 'whirl', name: '漩涡', shape: 'ring', at: 'self', r: 15, r2: 4, wind: 1.6, dmg: 0.22, knock: 12, pull: 3.2, phase: 1, weight: 2, anim: 'skill_slash', fx: 'roar' },
      { id: 'dive', name: '潜渊突袭', shape: 'circle', at: 'target', r: 6, wind: 1.4, dmg: 0.34, launch: 8, rush: true, open: 3, phase: 2, weight: 3, anim: 'attack_1', fx: 'water' },
      { id: 'rain', name: '暴雨', shape: 'circle', at: 'target', r: 2.8, n: 8, spread: 11, wind: 1.4, dmg: 0.2, knock: 5, adds: 2, phase: 2, weight: 2, anim: 'skill_spell', fx: 'water' },
      { id: 'jcross', name: '双流封道', shape: 'line', at: 'self', r: 22, r2: 1.8, n: 2, spread: 0.84, wind: 1.6, dmg: 0.25, knock: 8, open: 2.5, phase: 2, weight: 3, anim: 'skill_spell', fx: 'water' },
      { id: 'tide', name: '怒潮三叠', shape: 'line', at: 'self', r: 28, r2: 2.2, n: 3, spread: 0.6, wind: 1.5, dmg: 0.32, knock: 14, open: 3.2, phase: 3, weight: 3, anim: 'skill_slash', fx: 'water' },
      { id: 'jundertow', name: '回潮断岸', shape: 'ring', at: 'self', r: 17, r2: 7, wind: 1.8, dmg: 0.29, knock: 12, open: 3.3, phase: 3, weight: 3, anim: 'skill_slash', fx: 'water' },
    ],
  },
  // 天工阙's colossus (twin.ts / twinBoss.ts run it; these moves are its poses and what 联机 guests are told)
  qianji: {
    key: 'qianji',
    name: '千机巨像',
    model: 'giant-qianji.glb',
    scale: 3.4,
    bodyR: 2.4,
    bodyH: 7.4,
    hpMul: 1, // its life is set when it wakes (twinBoss.ts)
    color: '#ffb347',
    look: 'bronze',
    ground: 18,
    adds: [],
    helpers: [],
    intro: '',
    phaseLines: ['千机运转', '阴阳逆乱'],
    moves: [
      { id: 'qj_hammer', name: '巨锤', shape: 'circle', at: 'target', r: 4.2, wind: 1.3, dmg: 0.24, launch: 7, phase: 1, weight: 0, anim: 'attack_3', fx: 'slam' },
      { id: 'qj_sweep', name: '千臂横扫', shape: 'cone', at: 'self', r: 12, r2: 1.05, wind: 1.0, dmg: 0.2, knock: 11, phase: 1, weight: 0, anim: 'attack_2', fx: 'sweep' },
      { id: 'qj_beam', name: '光柱扫射', shape: 'cone', at: 'self', r: 24, r2: 1.25, wind: 1.5, dmg: 0.09, phase: 1, weight: 0, anim: 'skill_spell', fx: 'beam' },
      { id: 'qj_saws', name: '回旋锯', shape: 'line', at: 'self', r: 20, r2: 0.8, wind: 0.95, dmg: 0.1, phase: 1, weight: 0, anim: 'skill_slash', fx: 'sweep' },
      { id: 'qj_lock', name: '锁定重压', shape: 'circle', at: 'target', r: 5.5, wind: 3.8, dmg: 0.36, launch: 9, phase: 1, weight: 0, anim: 'attack_3', fx: 'slam' },
      { id: 'qj_cores', name: '双核显露', shape: 'ring', at: 'self', r: 6, r2: 0, wind: 7, dmg: 0, phase: 1, weight: 0, anim: 'skill_spell', fx: 'gold' },
      { id: 'qj_nova', name: '核爆', shape: 'circle', at: 'self', r: 13, wind: 1.3, dmg: 0.3, knock: 13, phase: 1, weight: 0, anim: 'skill_slash', fx: 'roar' },
    ],
  },
};
(globalThis as any).__T2_GIANTS = GIANTS; // headless tests pose giants by move

// ---- what other code asks of a body
export const giantOf = (f: Fighter | undefined | null): GiantDef | undefined => ((f as any)?.giant ? GIANTS[(f as any).giant.key] : undefined);
/** how far a body reaches out from its centre (0 for anyone but a giant) */
export const bodyR = (f: Fighter) => giantOf(f)?.bodyR ?? 0;
export const bodyH = (f: Fighter) => giantOf(f)?.bodyH ?? 2.1;

interface GState {
  key: string;
  phase: number;
  move: { m: GiantMove; t: number; marks: Tele[]; done: boolean; rushTo?: [number, number] } | null;
  cd: number;
  open: number; // 破绽 left
  awake: boolean;
  helpers: number[];
  adds: number[];
  roarT: number;
  lavaT?: number;
  /** its life as first made (challenges and the tower scale from it) */
  baseHp?: number;
}
const G = (f: Fighter) => (f as any).giant as GState;

/** called up afresh (巨人挑战, the trial tower): full life times hpMul, its blows times dmgMul, its rests times cdMul,
 * standing at home asleep; a room it's put in is the only place it fights (the tower, 天魔窟) */
export function rearmGiant(s: Sim, g: Fighter, o: { hpMul?: number; dmgMul?: number; cdMul?: number; home?: [number, number]; room?: number }) {
  const st = G(g);
  if (!st) return;
  st.baseHp ??= g.maxHp;
  g.maxHp = g.hp = Math.round(st.baseHp * (o.hpMul ?? 1));
  Object.assign(st, { phase: 1, move: null, cd: 2.5, open: 0, awake: false, roarT: 0, lavaT: 0 });
  const a = g as any;
  a.tierDmg = o.dmgMul ?? 1;
  a.tierCd = o.cdMul ?? 1;
  if (o.home) g.home = [...o.home] as [number, number];
  a.room = o.room;
  a.benched = false;
  g.respawn = undefined;
  const [x, z] = g.home ?? [g.pos[0], g.pos[2]];
  g.pos = [x, s.floorAt(x, z), z];
  g.vel = [0, 0, 0];
  s.teles = s.teles.filter((m) => m.owner !== g.id);
  for (const id of [...st.adds, ...st.helpers]) {
    const m = s.fighters[id];
    m.hp = 0;
    (m as any).benched = true;
  }
  s.setAct(g, 'idle', 0, 'idle');
}

/** makes a den's boss into a giant (called once when the den is made) */
export function makeGiant(s: Sim, f: Fighter, key: string) {
  const def = GIANTS[key];
  (f as any).giant = { key, phase: 1, move: null, cd: 2, open: 0, awake: false, helpers: [], adds: [], roarT: 0 } as GState;
  f.name = def.name;
  if (def.model) f.model = def.model;
  f.maxHp = f.hp = Math.round(f.maxHp * def.hpMul);
  // its men for the later phases, benched till called
  const st = G(f);
  st.baseHp = f.maxHp;
  for (let k = 0; k < (def.adds && def.adds.length === 0 ? 0 : 4); k++) {
    const list = def.adds ?? [{ name: '血傀喽啰', model: 'foe-bandit.glb' }];
    const ad = list[Math.min(k, list.length - 1)];
    const a = (s as any).make('sect', null, ad.name, ad.model, Math.max(1, f.level - 2), f.pos[0], f.pos[2]);
    a.hp = 0;
    (a as any).benched = true;
    (a as any).pooled = true;
    (a as any).den = (f as any).den;
    (a as any).foeKind = FOE_KINDS.find((k) => k.model === ad.model) ?? FOE_KINDS[0];
    st.adds.push(a.id);
  }
  // three 援手 who come when you step onto its ground
  const hs = def.helpers ?? [
    { name: '援手 · 赵铁枪', model: 'ally-militia.glb' },
    { name: '援手 · 孙二娘', model: 'ally-militia.glb' },
    { name: '援手 · 石大胆', model: 'ally-militia.glb' },
  ];
  for (const hd of hs) {
    const h = (s as any).make('ally', null, hd.name, hd.model, f.level, f.pos[0], f.pos[2]);
    h.hp = 0;
    (h as any).benched = true;
    (h as any).helper = f.id;
    (h as any).strong = !!hd.strong;
    st.helpers.push(h.id);
  }
}

const near = (s: Sim, f: Fighter, def: GiantDef) => {
  const p = s.player, [hx, hz] = f.home ?? [f.pos[0], f.pos[2]];
  // fallen on its ground: it waits for you to get up (and keeps its wounds)
  if (p.hp <= 0) return !!(p as any).giantRes && s.giantFight === f.id;
  // it wakes when you step onto its ground; once awake it lets you go only well beyond it (a blow can throw you out)
  const r = (f as any).giant?.awake ? def.ground + 18 : def.ground;
  // one put in a room (the trial tower, 天魔窟) fights only there; the rest only out on the land
  const room = (f as any).room;
  if (room !== undefined ? s.indoor !== room : s.indoor >= 0) return false;
  return Math.hypot(p.pos[0] - hx, p.pos[2] - hz) < r;
};
function foesOf(s: Sim, f: Fighter) {
  return s.fighters.filter((o) => (o.team === 'player' || o.team === 'ally') && o.hp > 0 && !(o as any).benched && !(o as any).away);
}
const inTele = (m: Tele, x: number, z: number, pad = 0.4) => {
  const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz);
  if (m.shape === 'circle') return d < m.r + pad;
  if (m.shape === 'ring') return d < m.r + pad && d > m.r2 - pad;
  const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
  const along = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
  if (m.shape === 'line') return along > -1 && along < m.r + pad && side < m.r2 + pad;
  // cone
  return d < m.r + pad && (d < 1 || Math.acos(Math.max(-1, Math.min(1, along / d))) < m.r2);
};
export { inTele };

/** is this spot inside any mark about to land (helpers step out of them) */
export function underTele(s: Sim, x: number, z: number) {
  return s.teles.find((m) => m.t < m.wind && inTele(m, x, z, 0.8));
}

/** the giant's mind, every frame (instead of the bandit's) */
export function giantThink(s: Sim, f: Fighter, dt: number) {
  const def = giantOf(f)!, st = G(f), a = f as any;
  a.wish = [0, 0];
  if (f.hp <= 0) return;
  // the ground answers every stride: a thud, a shake, dust from under the foot
  if (def.look !== 'beast' && def.look !== 'serpent' && def.scale > 1.5) {
    const lp = (st as any).lp as number[] | undefined;
    if (lp) (st as any).walked = ((st as any).walked ?? 0) + Math.hypot(f.pos[0] - lp[0], f.pos[2] - lp[2]);
    (st as any).lp = [f.pos[0], f.pos[2]];
    if ((st as any).walked > def.bodyR * 1.3) {
      (st as any).walked = 0;
      const side = ((st as any).foot = -((st as any).foot ?? 1)), r = def.bodyR * 0.35;
      const x = f.pos[0] + Math.cos(f.yaw) * side * r, z = f.pos[2] - Math.sin(f.yaw) * side * r;
      s.shake(0.22, x, z);
      s.vfx('dustPuff', [x, s.floorAt(x, z) + 0.1, z], 14, 1.1, 2.6, 1, '#b9a07a');
    }
  }
  const [hx, hz] = f.home ?? [f.pos[0], f.pos[2]];
  // asleep until you come onto its ground; leave it and it goes home and heals
  if (!near(s, f, def)) {
    // a few seconds' grace before it gives up on you
    if (st.awake && ((f as any).leaveT = ((f as any).leaveT ?? 0) + dt) < 6) return;
    (f as any).leaveT = 0;
    if (st.awake) {
      st.awake = false;
      st.lavaT = 0;
      st.move = null;
      s.teles = s.teles.filter((m) => m.owner !== f.id);
      for (const id of st.helpers) bench(s.fighters[id]);
      s.giantFight = -1;
    }
    f.aggro = false;
    const d = Math.hypot(hx - f.pos[0], hz - f.pos[2]);
    if (d > 1) a.wish = [((hx - f.pos[0]) / d) * 0.6, ((hz - f.pos[2]) / d) * 0.6];
    f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.08 * dt);
    if (f.hp >= f.maxHp) st.phase = 1;
    return;
  }
  (f as any).leaveT = 0;
  if (!st.awake) {
    st.awake = true;
    st.cd = 1.6;
    f.aggro = true;
    s.giantFight = f.id;
    s.toast(def.intro);
    s.shake(0.6, f.pos[0], f.pos[2]);
    callHelpers(s, f);
  }
  f.aggro = true;
  st.open = Math.max(0, st.open - dt);
  // a new phase at two thirds and one third: a roar, a breath, harder moves
  const fireMonk = def.key === 'kuhan';
  const want = f.hp < f.maxHp * (fireMonk ? 0.5 : 0.34) ? 3 : f.hp < f.maxHp * (fireMonk ? 0.75 : 0.67) ? 2 : 1;
  const fireTransition = fireMonk && want === 3;
  if (want > st.phase) {
    st.phase = want;
    st.move = null;
    s.teles = s.teles.filter((m) => m.owner !== f.id);
    st.open = 0;
    st.roarT = 1.6;
    st.cd = 1.8;
    f.st.invuln = 1.6;
    const color = fireTransition ? KUHAN_FIRE : def.color;
    s.text(f, def.phaseLines[want - 2] ?? '吼！', color);
    s.toast(`${def.name}：${def.phaseLines[want - 2] ?? '吼！'}`);
    s.shake(0.9, f.pos[0], f.pos[2]);
    s.vfx('ring', [f.pos[0], f.pos[1] + 0.2, f.pos[2]], 12, color, 0.9, 0.2, 1.4);
    if (fireTransition) {
      st.lavaT = 0;
      s.vfx('sparkBurst', [f.pos[0], f.pos[1] + 1.5, f.pos[2]], 42, color, 10, 0.18, 'up', 1.4);
    } else if (fireMonk) s.vfx('iceRing', f.pos, 2.5, 8, 15, 2.2);
    s.setAct(f, 'cast', 1.6, 'skill_slash');
    // the shout throws everyone near back
    for (const o of foesOf(s, f)) {
      const d = s.dist(o, f);
      if (d < def.bodyR + 5) s.hit(f, o, 1, { knock: 12, noScale: true, stagger: true, fromX: f.pos[0], fromZ: f.pos[2] });
    }
    callAdds(s, f, 2 + want);
    return;
  }
  if (st.roarT > 0) {
    st.roarT -= dt;
    return;
  }
  const foes = foesOf(s, f);
  let t: Fighter | null = null, bd = Infinity;
  for (const o of foes) {
    const d = s.dist(o, f) - (o.id === s.player.id ? 1.5 : 0); // you, a little before the others
    if (d < bd) {
      bd = d;
      t = o;
    }
  }
  if (!t) return;
  if (st.move) return runMove(s, f, def, st, t, dt);
  const d = s.dist(t, f);
  if (def.look === 'serpent') {
    // the river dragon (owner: not stiff) never sits waiting: between blows it swims rings round you, its head on you
    // (render/GiantSerpent turns it), the body trailing; it keeps to the deep water (turning back when the water ahead
    // shoals) and now and then turns the other way round. Open (破绽), it lies still
    a.waterborne = true;
    if (st.open > 0) a.wish = [0, 0];
    else {
      const sv: number = ((st as any).swimDir ??= 1);
      const R = 10.5 + Math.sin(s.time * 0.23 + f.id) * 2.5;
      const ox = (f.pos[0] - t.pos[0]) / (d || 1), oz = (f.pos[2] - t.pos[2]) / (d || 1);
      const radial = Math.max(-1, Math.min(1, (R - d) * 0.3));
      let wx = -oz * sv + ox * radial, wz = ox * sv + oz * radial;
      const wl = Math.hypot(wx, wz) || 1;
      wx /= wl;
      wz /= wl;
      if (groundHeight(f.pos[0] + wx * 7, f.pos[2] + wz * 7) > WATER_Y - 1.4) {
        (st as any).swimDir = -sv; // shoaling: round the other way, toward its home water
        const [hx2, hz2] = f.home ?? [f.pos[0], f.pos[2]], hd = Math.hypot(hx2 - f.pos[0], hz2 - f.pos[2]) || 1;
        wx = (hx2 - f.pos[0]) / hd;
        wz = (hz2 - f.pos[2]) / hd;
      } else if (Math.random() < dt / 10) (st as any).swimDir = -sv;
      a.wish = [wx * 0.72, wz * 0.72];
    }
  } else {
    // between moves: turn on its target, close in a little
    s.faceTo(f, t.pos[0], t.pos[2]);
    if (d > def.bodyR + 5 && !fireMonk) {
      const dx = (t.pos[0] - f.pos[0]) / d, dz = (t.pos[2] - f.pos[2]) / d;
      a.wish = [dx * 0.55, dz * 0.55];
    }
  }
  if ((st.cd -= dt) > 0 || st.open > 0) return;
  // the next move: from those its phase knows, the near ones liked when you're close, the far ones when you're not
  const pool = def.moves.filter((m) => m.phase <= st.phase && m.id !== a.lastMove &&
    (!fireMonk || (m.fx === 'lava') === (st.phase === 3)));
  let total = 0;
  const w = pool.map((m) => {
    const reach = m.at === 'target' ? 30 : m.shape === 'line' ? m.r : m.r + def.bodyR;
    const k = (d < reach ? 1 : 0.15) * m.weight * (m.phase === st.phase && st.phase > 1 ? 1.6 : 1);
    total += k;
    return k;
  });
  let roll = Math.random() * total, m = pool[0];
  for (let i = 0; i < pool.length; i++) if ((roll -= w[i]) <= 0) {
    m = pool[i];
    break;
  }
  a.lastMove = m.id;
  startMove(s, f, def, st, m, t);
}

function startMove(s: Sim, f: Fighter, def: GiantDef, st: GState, m: GiantMove, t: Fighter) {
  s.faceTo(f, t.pos[0], t.pos[2]);
  const fx = -Math.sin(f.yaw), fz = -Math.cos(f.yaw);
  const marks: Tele[] = [];
  const color = m.fx === 'lava' ? KUHAN_FIRE : def.color;
  const lay = (shape: TeleShape, x: number, z: number, yaw: number, r: number, r2: number) => {
    const T: Tele = { shape, x, z, yaw, r, r2, t: 0, wind: m.wind, color, owner: f.id };
    marks.push(T);
    s.teles.push(T);
  };
  const n = m.n ?? 1;
  if (m.at === 'target') {
    for (let k = 0; k < n; k++) {
      // the first on you, the rest scattered round (one leads where you're running)
      const a = k === 0 ? 0 : Math.random() * Math.PI * 2, rr = k === 0 ? 0 : 2 + Math.random() * (m.spread ?? 6);
      const lead = k === 1 ? 1.2 : 0;
      lay(m.shape, t.pos[0] + Math.cos(a) * rr + t.vel[0] * lead, t.pos[2] + Math.sin(a) * rr + t.vel[2] * lead, f.yaw, m.r, m.r2 ?? 0);
    }
  } else if (m.at === 'front') {
    const off = def.bodyR + m.r * 0.6;
    lay(m.shape, f.pos[0] + fx * off, f.pos[2] + fz * off, f.yaw, m.r, m.r2 ?? 0);
  } else {
    for (let k = 0; k < n; k++) {
      const yaw = f.yaw + (n > 1 ? (k - (n - 1) / 2) * (m.spread ?? 0.5) : 0);
      lay(m.shape, f.pos[0], f.pos[2], yaw, m.r + (m.shape === 'cone' ? def.bodyR : 0), m.r2 ?? 0);
    }
  }
  st.move = { m, t: 0, marks, done: false };
  if (m.rush) st.move.rushTo = m.at === 'target' ? [marks[0].x, marks[0].z] : [f.pos[0] + fx * (m.r - 2), f.pos[2] + fz * (m.r - 2)];
  if (def.key === 'kuhan' && st.move.rushTo) {
    const cave = realmById('icecave');
    if (cave) {
      const [tx, tz] = st.move.rushTo;
      const [x, , z] = f.pos;
      let fraction = 0;
      for (let i = 1; i <= 14; i++) {
        const u = i / 14;
        if (realmGap(cave, x + (tx - x) * u, z + (tz - z) * u) < def.bodyR + 0.45) break;
        fraction = u;
      }
      st.move.rushTo = [x + (tx - x) * fraction, z + (tz - z) * fraction];
    }
  }
  s.setAct(f, 'cast', m.wind + 0.6, m.anim);
  s.text(f, m.name, color);
}

function runMove(s: Sim, f: Fighter, def: GiantDef, st: GState, _t: Fighter, dt: number) {
  const mv = st.move!, m = mv.m;
  mv.t += dt;
  // a rush travels the last moments of its wind-up (it used to blink onto its mark as the blow fell): a charge runs
  // its line, a leap flies onto the mark (the render lifts it in an arc; render/giantMotion rushTime agrees)
  if (m.rush && mv.rushTo && !mv.done) {
    const R = m.at === 'target' ? 0.7 : 0.55;
    if (mv.t >= m.wind - R) {
      const from = ((mv as any).from ??= [f.pos[0], f.pos[2]]) as number[];
      const x = Math.min(1, (mv.t - (m.wind - R)) / R), e = m.at === 'target' ? x : x * x * (3 - 2 * x);
      const px = from[0] + (mv.rushTo[0] - from[0]) * e, pz = from[1] + (mv.rushTo[1] - from[1]) * e;
      f.pos = [px, s.floorAt(px, pz), pz];
      f.vel = [0, 0, 0];
    }
  }
  // a whirlpool drags you in while it winds up (fight the current: roll out)
  if (m.pull && !mv.done)
    for (const mk of mv.marks)
      for (const o of foesOf(s, f)) {
        const dx = mk.x - o.pos[0], dz = mk.z - o.pos[2], d = Math.hypot(dx, dz);
        if (d < 0.5 || d > mk.r + 2 || o.st.invuln > 0) continue;
        const k = Math.min(d, m.pull * dt);
        o.pos[0] += (dx / d) * k;
        o.pos[2] += (dz / d) * k;
      }
  if (m.drop === 'icicle' && !(mv as any).dropped && mv.t >= m.wind - 0.4) {
    (mv as any).dropped = true;
    for (const mk of mv.marks) s.vfx('icicleFall', [mk.x, s.floorAt(mk.x, mk.z), mk.z], Math.max(0.05, m.wind - mv.t), mk.r);
  }
  if (!mv.done && mv.t >= m.wind) {
    mv.done = true;
    // the blow lands on whoever is still in a mark (a roll's moment of grace saves you)
    const struck = new Set<number>();
    for (const mk of mv.marks) {
      for (const o of foesOf(s, f)) {
        if (struck.has(o.id) || !inTele(mk, o.pos[0], o.pos[2], 0.3)) continue;
        struck.add(o.id);
        if (o.st.invuln > 0) {
          s.text(o, '闪', '#e5e7eb');
          continue;
        }
        // a share of the victim's life (the player's pool doubled when healing stopped coming free: blows take three quarters of what they did)
        const share = (o.team === 'player' ? m.dmg * 0.75 : m.dmg * 0.6) * (def.soft ?? 1) * ((f as any).tierDmg ?? 1);
        s.hit(f, o, o.maxHp * share, { noScale: true, knock: m.knock, launch: m.launch, down: m.launch ? 0.9 : undefined, heavy: true, fromX: mk.shape === 'circle' ? mk.x : f.pos[0], fromZ: mk.shape === 'circle' ? mk.z : f.pos[2], color: mk.color });
        // 天狼's frost locks whoever it catches in ice
        if (m.freeze && o.hp > 0) s.freeze(o, m.freeze);
      }
      landFx(s, f, def, m, mk);
    }
    if (m.rush && mv.rushTo) {
      const [x, z] = mv.rushTo;
      f.pos = [x, s.floorAt(x, z), z];
    }
    if (m.adds) callAdds(s, f, m.adds);
    if (m.open) {
      st.open = m.open;
      s.text(f, '破绽！', '#fde047');
      s.vfx('ring', [f.pos[0], f.pos[1] + def.bodyH * 0.6, f.pos[2]], def.bodyR + 1, '#fde047', 0.6, 0.15, m.open);
    }
  }
  if (mv.t >= m.wind + 0.5) {
    s.teles = s.teles.filter((x) => !mv.marks.includes(x));
    st.move = null;
    st.cd = ((st.phase === 3 ? 0.7 : st.phase === 2 ? 1.0 : 1.4) + Math.random() * 0.6) * ((f as any).tierCd ?? 1);
  }
}

function landFx(s: Sim, f: Fighter, def: GiantDef, m: GiantMove, mk: Tele) {
  const y = s.floorAt(mk.x, mk.z) + 0.15;
  s.shake(m.fx === 'roar' || m.fx === 'slam' ? 0.8 : 0.5, mk.x, mk.z);
  // WaterFx draws the river dragon's foam and spray at the surface; keep land feedback on dry ground.
  const serpentWater = def.look === 'serpent' && s.indoor < 0;
  if (serpentWater && (mk.shape === 'circle' || mk.shape === 'ring') && groundHeight(mk.x, mk.z) < WATER_Y - 0.12) return;
  if (m.fx === 'ice' && !m.drop) {
    // 寒冰: the ground bursts into spikes of ice over the mark (a strip's grow away from the one who threw it)
    const g = s.floorAt(mk.x, mk.z);
    if (mk.shape === 'circle') s.vfx('iceSpikes', [mk.x, g, mk.z], mk.r, Math.round(6 + mk.r * 2.4), 0.8 + mk.r * 0.16);
    else if (mk.shape === 'ring') s.vfx('iceRing', [mk.x, g, mk.z], mk.r2, mk.r, Math.round(10 + mk.r * 2.2), 1 + mk.r * 0.05);
    else {
      const fx = -Math.sin(mk.yaw), fz = -Math.cos(mk.yaw);
      const lines = mk.shape === 'cone' ? [-0.6, 0, 0.6].map((k) => k * mk.r2) : [0];
      for (const da of lines) {
        const ax = -Math.sin(mk.yaw + da), az = -Math.cos(mk.yaw + da), L = mk.r;
        s.vfx('iceLine', [mk.x + ax * 1, g, mk.z + az * 1], [mk.x + ax * L, s.floorAt(mk.x + ax * L, mk.z + az * L), mk.z + az * L], mk.shape === 'cone' ? 0.8 : mk.r2 * 0.8, Math.round(L * 0.9), 1.1);
      }
      void fx;
      void fz;
    }
  }
  if (mk.shape === 'circle') {
    s.vfx('ring', [mk.x, y, mk.z], mk.r * 1.2, mk.color, 0.9, 0.15, 0.6);
    s.vfx('sparkBurst', [mk.x, y + 0.4, mk.z], 26, m.fx === 'rocks' ? '#9a8b7a' : mk.color, 7, 0.12, 'up', 0.9);
  } else if (mk.shape === 'ring') {
    s.vfx('ring', [mk.x, y, mk.z], mk.r, mk.color, 1, 0.25, 0.8);
    s.vfx('ring', [mk.x, y + 0.5, mk.z], mk.r * 0.7, '#ffffff', 0.6, 0.15, 0.5);
  } else {
    // a strip or a fan: bursts along it
    const fx = -Math.sin(mk.yaw), fz = -Math.cos(mk.yaw);
    for (let k = 1; k <= 6; k++) {
      const u = (k / 6) * mk.r;
      const x = mk.x + fx * u, z = mk.z + fz * u;
      if (serpentWater && groundHeight(x, z) < WATER_Y - 0.12) continue;
      s.vfx('sparkBurst', [x, s.floorAt(x, z) + 0.3, z], 10, mk.color, 5, 0.1, 'up', 0.7);
    }
  }
}

function callAdds(s: Sim, f: Fighter, n: number) {
  const st = G(f);
  let c = 0;
  for (const id of st.adds) {
    if (c >= n) break;
    const a = s.fighters[id];
    if (a.hp > 0) continue;
    const ang = Math.random() * Math.PI * 2, r = giantOf(f)!.bodyR + 4;
    const x = f.pos[0] + Math.cos(ang) * r, z = f.pos[2] + Math.sin(ang) * r;
    a.pos = [x, s.floorAt(x, z), z];
    a.hp = a.maxHp;
    a.home = [x, z];
    (a as any).benched = false;
    a.aggro = true;
    a.respawn = undefined;
    s.setAct(a, 'idle', 0, 'idle');
    c++;
  }
  if (c) s.text(f, '给我上！', '#fca5a5');
}

function callHelpers(s: Sim, f: Fighter) {
  const st = G(f), p = s.player;
  if (!st.helpers.length) return; // one fought alone (苦寒)
  st.helpers.forEach((id, k) => {
    const h = s.fighters[id];
    const a = p.yaw + Math.PI + (k - 1) * 0.7;
    const x = p.pos[0] + Math.sin(a) * 3, z = p.pos[2] + Math.cos(a) * 3;
    h.pos = [x, s.floorAt(x, z), z];
    h.level = Math.max(h.level, s.progress.level);
    h.maxHp = (120 + s.progress.level * 60) * ((h as any).strong ? 2.5 : 1);
    h.hp = h.maxHp;
    (h as any).benched = false;
    h.respawn = undefined;
    s.setAct(h, 'idle', 0, 'idle');
  });
  const def = giantOf(f)!;
  s.toast(def.helpers?.[0]?.strong ? `${def.helpers[0].name.split(' · ')[1]}和两位援手站到了你身边。` : '三位援手赶到：「我们来帮你！」');
}
function bench(h: Fighter | undefined) {
  if (!h) return;
  h.hp = 0;
  (h as any).benched = true;
  h.respawn = undefined;
}

/** a 援手's mind: keep to the giant's side, out of the red, strike when it's open or when there's no mark under them */
export function helperThink(s: Sim, h: Fighter, dt: number) {
  const a = h as any;
  a.wish = [0, 0];
  if (h.hp <= 0 || a.benched) return;
  const g = s.fighters[a.helper];
  if (!g || g.hp <= 0) {
    // the giant is down: they bow out
    if ((a.byeT = (a.byeT ?? 3) - dt) <= 0) {
      bench(h);
      a.byeT = undefined;
    }
    return;
  }
  const def = giantOf(g)!;
  // in a mark: get out of it, away from where it's centred
  const mk = underTele(s, h.pos[0], h.pos[2]);
  if (mk) {
    let dx = h.pos[0] - mk.x, dz = h.pos[2] - mk.z;
    if (mk.shape === 'line' || mk.shape === 'cone') {
      const fx = -Math.sin(mk.yaw), fz = -Math.cos(mk.yaw);
      const side = dx * fz - dz * fx >= 0 ? 1 : -1;
      dx = fz * side;
      dz = -fx * side;
    } else if (mk.shape === 'ring') {
      dx = -dx;
      dz = -dz; // into the eye of the ring
    }
    const d = Math.hypot(dx, dz) || 1;
    a.wish = [dx / d, dz / d];
    return;
  }
  // otherwise its other adds first, then the giant itself
  let t: Fighter = g, bd = s.dist(h, g) - def.bodyR;
  for (const o of s.fighters) {
    if (o.team !== 'sect' || o.hp <= 0 || (o as any).benched || o === g) continue;
    const d = s.dist(o, h);
    if (d < 8 && d < bd) {
      bd = d;
      t = o;
    }
  }
  const reach = (t === g ? def.bodyR : 0) + 1.8;
  const d = s.dist(h, t);
  if (d > reach) {
    a.wish = [(t.pos[0] - h.pos[0]) / d, (t.pos[2] - h.pos[2]) / d];
    return;
  }
  h.aiT = (h.aiT ?? 0) - dt;
  if (!s.free(h) || h.aiT > 0) return;
  s.faceTo(h, t.pos[0], t.pos[2]);
  s.attack(h, false);
  h.aiT = 0.8 + Math.random() * 0.6;
}

/** the giant takes its blows: double while open, never knocked about */
export function giantTakes(f: Fighter, dmg: number) {
  const st = G(f);
  return st.open > 0 ? dmg * 2 : dmg;
}
export const giantCast = (f:Fighter) => G(f)?.move ?? null;
export const giantOpen = (f: Fighter) => G(f)?.open ?? 0;
export const giantPhase = (f: Fighter) => G(f)?.phase ?? 1;
/** keep bodies out of a giant's girth */
export function pushFromGiants(s: Sim) {
  for (const g of s.fighters) {
    const def = giantOf(g);
    if (!def || g.hp <= 0) continue;
    for (const o of s.fighters) {
      if (o === g || o.hp <= 0 || (o as any).benched || (o as any).away) continue;
      const dx = o.pos[0] - g.pos[0], dz = o.pos[2] - g.pos[2], d = Math.hypot(dx, dz), R = def.bodyR + 0.45;
      if (d >= R || Math.abs(o.pos[1] - g.pos[1]) > def.bodyH) continue;
      const k = d < 1e-3 ? 1 : (R - d) / d;
      o.pos[0] += (d < 1e-3 ? R : dx * k);
      o.pos[2] += d < 1e-3 ? 0 : dz * k;
    }
  }
}
/** marks age; where you get up when you fall on a giant's ground */
export function stepTeles(s: Sim, dt: number) {
  for (const m of s.teles) m.t += dt;
}
export function giantRespawn(s: Sim): [number, number] | null {
  const g = s.fighters[s.giantFight];
  if (!g || g.hp <= 0) return null;
  const def = giantOf(g)!, [hx, hz] = g.home ?? [g.pos[0], g.pos[2]];
  const p = s.player, dx = p.pos[0] - hx, dz = p.pos[2] - hz, d = Math.hypot(dx, dz) || 1;
  const r = def.ground - 6;
  return [hx + (dx / d) * r, hz + (dz / d) * r];
}

/** 萧承乾's other shape: a giant made now, benched; at half his life he goes and it comes (avatarCheck) */
export function makeAvatar(s: Sim, man: Fighter) {
  const g = (s as any).make('sect', null, '天魔法相', 'emperor.glb', man.level, man.pos[0], man.pos[2]) as Fighter;
  g.maxHp = man.maxHp;
  (g as any).den = (man as any).den;
  g.home = man.home ? [...man.home] as [number, number] : [man.pos[0], man.pos[2]];
  makeGiant(s, g, AVATAR_KEY);
  g.maxHp = g.hp = Math.round(man.maxHp * 2.6);
  (g as any).boss = true;
  g.hp = 0;
  (g as any).benched = true;
  (man as any).avatar = g.id;
}
/** after every blow on him: at half his life the man becomes the giant */
export function avatarCheck(s: Sim, man: Fighter) {
  const id = (man as any).avatar;
  if (id === undefined || man.hp <= 0 || man.hp > man.maxHp * 0.5) return;
  const g = s.fighters[id];
  if (!(g as any).benched) return;
  (g as any).benched = false;
  g.hp = g.maxHp;
  g.pos = [man.pos[0], man.pos[1], man.pos[2]];
  g.yaw = man.yaw;
  g.respawn = undefined;
  s.setAct(g, 'idle', 0, 'idle');
  // the man is gone into it (no kill: the giant carries the boss's death)
  man.hp = 0;
  (man as any).benched = true;
  man.respawn = undefined;
  s.vfx('ring', [g.pos[0], g.pos[1] + 0.2, g.pos[2]], 14, '#ffd24a', 1, 0.3, 1.6);
  s.shake(1, g.pos[0], g.pos[2]);
  s.slowmo = Math.max(s.slowmo, 1.2);
}
