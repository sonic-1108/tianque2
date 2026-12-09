// 天阙 · 阴阳机关城 (owner: a two-player dungeon, deep, 3D, hard but fair). The plan of the hall, a leaf (interiors.ts
// makes the room from it, twin.ts runs it, render/Twin.tsx draws it). One long hall far off the map, 36 m wide and 200
// deep, its door wall at local +z; five stretches from the door inward, each shut off by a bronze gate:
//   双生台   z 100 → 76  two seals on two pedestals, 阳 and 阴: each of you takes one
//   齿轮廊   z 76 → 36   three great meshing gears over a pit, pendulum blades above, steam from their hubs; an
//                        ambush on the far ledge, then the 阳 and 阴 plates held together open the gate
//   悬光桥   z 36 → 0    a chasm: turn the bronze mirror to throw the beam across as a bridge of light; whoever
//                        crosses works the winch under the crossbows to let the drawbridge down for the other
//   铜人阵   z 0 → -44   waves of shielded automatons, shield guards, then a power core carried (and thrown) to the
//                        socket while they come at the carrier
//   千机殿   z -44 → -100 the colossus in a round hall: pillars for cover, a turning gear ring round the rim
import type { Region } from './outer';

export const TW_W = 36, TW_D = 200, TW_H = 24;
/** where the hall lies (room centre) and its door in the world */
export const TW_AT: [number, number] = [8000, 6200];
/** its door: a bronze gate in the hillside north of 飞狐关, facing the road (east) */
export const TW_DOOR: [number, number] = [-78, -1184];
export const TW_DOOR_YAW = Math.PI / 2;
export type Pol = 'yin' | 'yang';
export const POL_NAME: Record<Pol, string> = { yin: '阴', yang: '阳' };
export const POL_COL: Record<Pol, string> = { yang: '#ffb347', yin: '#6cc8ff' };
export const other = (p: Pol): Pol => (p === 'yin' ? 'yang' : 'yin');

/** the stretches: name, from z (door side) to z, the gate at its inner end */
export const STAGES = [
  { name: '双生台', z0: 100, z1: 76, how: '两座印台，一阴一阳：各站上一座，领一枚印' },
  { name: '齿轮廊', z0: 76, z1: 36, how: '踩着转动的巨齿轮过坑，躲开摆刀和蒸汽；到对岸后阳印站阳台、阴印站阴台' },
  { name: '悬光桥', z0: 36, z1: 0, how: '推转铜镜把光折过深渊成桥；过去的人守住绞盘放下吊桥，接另一个人过来' },
  { name: '铜人阵', z0: 0, z1: -44, how: '阳盾只怕阴印，阴盾只怕阳印；最后把能量核心送进阵眼（抱着跑不快，可以扔给队友）' },
  { name: '千机殿', z0: -44, z1: -100, how: '千机巨像：躲进柱后避光柱；它露出双核时，两人从它左右两侧同时打对面颜色的核' },
] as const;
export const GATE_Z = [76, 36, 0, -44];
export const GATE_HALF = 3.2; // the gap's half width
export const stageAt = (lz: number) => (lz > 76 ? 0 : lz > 36 ? 1 : lz > 0 ? 2 : lz > -44 ? 3 : 4);

// ---------------------------------------------------------------- 双生台
export const PEDESTALS: { pol: Pol; x: number; z: number; r: number }[] = [
  { pol: 'yang', x: -6.5, z: 86, r: 1.7 },
  { pol: 'yin', x: 6.5, z: 86, r: 1.7 },
];
export const SPAWN_LZ = 98.4;

// ---------------------------------------------------------------- 齿轮廊
export const PIT = { z0: 67.6, z1: 44.4, floor: -16 };
/** the meshing gears: centre, radius, turn (rad/s, counter-clockwise seen from above is +) */
export const GEARS = [
  { x: -4.6, z: 62.2, r: 5.9, w: 0.3 },
  { x: 4.6, z: 56, r: 5.9, w: -0.3 },
  { x: -4.6, z: 49.8, r: 5.9, w: 0.3 },
];
/** pendulum blades swinging across x over each gear: pivot height, reach, period, phase */
export const PENDULUMS = [
  { z: 62.2, len: 15, amp: 0.62, period: 3.3, ph: 0 },
  { z: 56, len: 15, amp: 0.62, period: 3.0, ph: 1.9 },
  { z: 49.8, len: 15, amp: 0.62, period: 3.6, ph: 3.6 },
];
export const PEND_TOP = 17.5;
/** steam from each gear's hub: every `every` s, a burst after a hiss of `wind` */
export const VENT = { every: 5.2, wind: 1.1, r: 2.3 };
export const PLATES: { pol: Pol; x: number; z: number; r: number }[] = [
  { pol: 'yang', x: -8, z: 39.5, r: 1.5 },
  { pol: 'yin', x: 8, z: 39.5, r: 1.5 },
];

// ---------------------------------------------------------------- 悬光桥
export const CHASM = { z0: 28, z1: 8, floor: -34 };
export const SUN = { x: -15.4, z: 32, y: 1.6 }; // the sun-crystal furnace, beam toward +x
export const MIRROR = { x: 9, z: 32, y: 1.6, r: 1.1, reach: 2.2, rest: 0 };
export const CRYSTAL = { x: 9, z: 4.2, y: 1.6, r: 1.1 };
/** the bridge of light (solid while the beam strikes the crystal) and the drawbridge (once the winch is done) */
export const LIGHT_BRIDGE = { x0: 7.5, x1: 10.5 };
export const DRAWBRIDGE = { x0: -11.5, x1: -6.5 };
export const WINCH = { x: -9, z: 3.2, reach: 2.4, need: 6 };
export const TURRETS = [
  { x: -16.2, z: 1.6 },
  { x: 16.2, z: 1.6 },
];
/** side niches on the near ledge whose automatons walk into the beam */
export const NICHES = [
  { x: -17, z: 34 },
  { x: 17, z: 34 },
];

// ---------------------------------------------------------------- 铜人阵
export const SOCKET = { x: 0, z: -22, r: 1.8 };
export const CORE_AT = { x: 0, z: -39 };
export const ALCOVES = [
  [-16.5, -6],
  [16.5, -6],
  [-16.5, -20],
  [16.5, -20],
  [-16.5, -34],
  [16.5, -34],
] as [number, number][];

// ---------------------------------------------------------------- 千机殿
export const ARENA = { x: 0, z: -73, r: 17.2, ring0: 13.2 };
export const PILLARS = [0, 1, 2, 3, 4, 5].map((k) => {
  const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
  return { x: ARENA.x + Math.cos(a) * 10, z: ARENA.z + Math.sin(a) * 10, r: 1.25 };
});
export const CHEST = { x: 0, z: -86.5 };
/** where you get up in 千机殿 (the vestibule between the gate and the ring) */
export const VESTIBULE = { x: 0, z: -48 };

/** what the hall's floor is here (room-local), given the state of its bridges: pits and the chasm drop away */
export function twinFloorLocal(lx: number, lz: number, lit: boolean, drawn: number, ringA = 0): number {
  if (lz < PIT.z0 && lz > PIT.z1) {
    for (const g of GEARS) if (Math.hypot(lx - g.x, lz - g.z) < g.r) return 0;
    return PIT.floor;
  }
  if (lz < CHASM.z0 && lz > CHASM.z1) {
    if (lit && lx > LIGHT_BRIDGE.x0 && lx < LIGHT_BRIDGE.x1) return 0;
    if (drawn > 0.98 && lx > DRAWBRIDGE.x0 && lx < DRAWBRIDGE.x1) return 0;
    return CHASM.floor;
  }
  void ringA;
  return 0;
}
/** the land it belongs to (rewards' materials) and its door's place */
export const TW_LAND: Region = 'north';
