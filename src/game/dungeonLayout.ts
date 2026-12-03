// 副本 (owner: three dungeons: chambers, mechanisms, traps, foes, a boss, loot). Pure data, a leaf (interiors.ts reads
// it to make the rooms; dungeon.ts runs them; render/Dungeons.tsx draws them). Each is one long room far off the map,
// 22 m wide and 96 deep, its door wall at local +z: four chambers of 24 m, a cross wall between each with a gate in the
// middle that opens when that chamber is done.
import type { Region } from './outer';
import type { El } from './mats';

export type DgId = 'tomb' | 'wreck' | 'gucave';
export type Goal = 'kill' | 'plates' | 'levers' | 'crank' | 'eggs' | 'braziers' | 'boss';
export interface Chamber {
  name: string;
  goal: Goal;
  /** what the HUD says to do */
  how: string;
  /** the dungeon's benched men to call up when you step in (indices into its `men`) */
  foes?: number[];
}
export interface DgSpec {
  id: DgId;
  name: string;
  land: Region;
  at: [number, number];
  w: number;
  d: number;
  h: number;
  door: [number, number];
  doorYaw: number;
  floor: 'stone' | 'plank';
  /** the men: kind index into FOE_KINDS (-1: the guard), name, and the boss last */
  men: { kind: number; name: string; elite?: boolean; boss?: boolean }[];
  chambers: Chamber[];
  /** room-local things (x, z) */
  plates?: [number, number][];
  spikes?: [number, number][]; // rows: z from, z to (full width)
  darts?: number[]; // z of each dart line
  levers?: [number, number][];
  pits?: [number, number, number][];
  crank?: [number, number];
  eggs?: [number, number][];
  braziers?: [number, number][];
  pool?: [number, number, number];
  chest: [number, number];
  exit: [number, number];
  el: El;
  curio: [string, string];
  title: string;
  intro: string;
}
export const DG_W = 22, DG_D = 96;
/** chamber k spans local z from 48 - 24k down to 24 - 24k; the gate after it stands at 24 - 24k */
export const chamberAt = (lz: number) => Math.max(0, Math.min(3, Math.floor((DG_D / 2 - lz) / 24)));
export const gateZ = (k: number) => 24 - 24 * k;

export const DUNGEONS: DgSpec[] = [
  {
    id: 'tomb',
    name: '流沙故城地宫',
    land: 'west',
    at: [6600, 6200],
    w: DG_W,
    d: DG_D,
    h: 7,
    door: [-1602, -671],
    doorYaw: 0,
    floor: 'stone',
    men: [
      { kind: 0, name: '盗墓贼' },
      { kind: 0, name: '盗墓贼' },
      { kind: 1, name: '盗墓的女贼' },
      { kind: -1, name: '守陵卫' },
      { kind: -1, name: '守陵卫' },
      { kind: -1, name: '守陵将军 · 尉迟烈', boss: true },
    ],
    chambers: [
      { name: '前殿', goal: 'kill', how: '一伙盗墓贼先下来了：打退他们', foes: [0, 1, 2] },
      { name: '机关廊', goal: 'plates', how: '按门上壁画的次序踩石板（踩错了，墙里会射出箭）' },
      { name: '流沙池', goal: 'levers', how: '扳动两边台子上的机关（别陷进流沙）', foes: [3, 4] },
      { name: '墓室', goal: 'boss', how: '守陵将军醒了', foes: [5] },
    ],
    plates: [[-6, 15], [6, 15], [-6, 7], [6, 7]],
    spikes: [[19.5, 21.5], [10.5, 12.5], [2, 4]],
    darts: [17, 5],
    levers: [[-9.6, -14], [9.6, -14]],
    pits: [[-4, -6, 3], [4.5, -9, 2.8], [-2, -17, 3.2], [5, -19, 2.4]],
    chest: [0, -41],
    exit: [7, -45.5],
    el: 'earth',
    curio: ['tomb_crown', '西域古王金冠'],
    title: '摸金校尉',
    intro: '佛塔底下有一道石阶，往下走了很久，空气越来越干。火把照见墙上的壁画：一个戴金冠的王，骑着骆驼，身后跟着成千的驼队。\n\n故城的人都走了，只有王还在这底下。',
  },
  {
    id: 'wreck',
    name: '海底沉船',
    land: 'east',
    at: [6750, 6200],
    w: DG_W,
    d: DG_D,
    h: 6,
    door: [1930, 740],
    doorYaw: 0,
    floor: 'plank',
    men: [
      { kind: 10, name: '捞宝的海寇' },
      { kind: 10, name: '捞宝的海寇' },
      { kind: 10, name: '捞宝的海寇' },
      { kind: 10, name: '海寇' },
      { kind: 10, name: '海寇' },
      { kind: 10, name: '海寇头目', elite: true },
      { kind: 10, name: '鬼鲨 · 海寇船主', boss: true },
    ],
    chambers: [
      { name: '底舱', goal: 'kill', how: '鲸王的人也在捞这艘船：打退他们', foes: [0, 1, 2] },
      { name: '炮舱', goal: 'crank', how: '海水在往上涨！去转右舷的绞盘（F，三圈），升起舱门' },
      { name: '货舱', goal: 'kill', how: '小心头顶掉下来的货箱，打倒海寇', foes: [3, 4, 5] },
      { name: '船长室', goal: 'boss', how: '鬼鲨守着船长的箱子', foes: [6] },
    ],
    crank: [9, 12],
    chest: [0, -41],
    exit: [7, -45.5],
    el: 'water',
    curio: ['sea_seal', '镇海铜印'],
    title: '翻江龙',
    intro: '你憋着一口气钻进船肚子。舱里居然有一口气，海水只淹到脚踝，船板在头顶吱吱地响。\n\n这是三十年前沉下去的官船，听说装着一船的贡品。',
  },
  {
    id: 'gucave',
    name: '万蛊窟',
    land: 'south',
    at: [6900, 6200],
    w: DG_W,
    d: DG_D,
    h: 8,
    door: [-538, 1823],
    doorYaw: 0.56,
    floor: 'stone',
    men: [
      { kind: 9, name: '血蛊门徒' },
      { kind: 9, name: '血蛊门徒' },
      { kind: 9, name: '血蛊门徒' },
      { kind: 9, name: '养蛊人' },
      { kind: 9, name: '养蛊人' },
      { kind: 9, name: '万蛊窟主 · 阿蛮', boss: true },
    ],
    chambers: [
      { name: '蛊道', goal: 'kill', how: '洞里的瘴气比林子里还重（解瘴丹管用）：打倒血蛊门徒', foes: [0, 1, 2] },
      { name: '卵室', goal: 'eggs', how: '砸破墙上的蛊卵（破的时候会飞出一团蛊虫，躲开）' },
      { name: '蛊池', goal: 'braziers', how: '点亮两边的驱蛊火盆（F），别踩进中间的毒池', foes: [3, 4] },
      { name: '母巢', goal: 'boss', how: '万蛊窟主阿蛮', foes: [5] },
    ],
    eggs: [[-9.2, 42], [9.2, 38], [-9.2, 30], [9.2, 28], [0, 33]].map(([x, z]) => [x, z - 24]) as [number, number][],
    braziers: [[-9, -12], [9, -12]],
    pool: [0, -11, 5],
    chest: [0, -41],
    exit: [7, -45.5],
    el: 'venom',
    curio: ['gu_slough', '金蚕王蜕'],
    title: '百毒不侵',
    intro: '窟口的石头上爬满了虫子，你一走近，它们就退开一条路。\n\n里面传来嗡嗡的声音，像有一万只蜂在同时扇翅膀。',
  },
];
export const dgById = (id: string) => DUNGEONS.find((d) => d.id === id);
