// 首领巢穴 (owner 2026-12: the bosses shouldn't stand about on open ground; put them underground, in valleys, in the
// sky). Each great boss of a den lives in a lair of its own beside its camp: the camp's men stay out on the land, the
// boss waits below, down a gorge or up in the clouds. A lair is a room of interiors.ts (theme `lair`, appended after
// every other room so no number moves), drawn by render/Lairs.tsx; sim.ts `toLairs` moves each boss into its lair.
// A leaf: no sim, no world (world.ts reads the rooms through interiors.ts).
import { DENS, DEN_R } from './foes';
import { denGates } from './props';

export type LairKind = 'under' | 'valley' | 'sky';
export type LairLook = 'blood' | 'sea' | 'snow' | 'sand' | 'miasma' | 'steppe' | 'bronze';
export interface Lair {
  id: string;
  name: string;
  kind: LairKind;
  look: LairLook;
  /** the den boss it holds (its bossName) */
  boss: string;
  /** the arena's radius (bodies kept inside it by a ring of walls) */
  R: number;
  /** the line on the way in, the first time */
  intro: string;
  /** what the way in is called on the land (the door's hint) */
  gate: string;
}
export const LAIRS: Lair[] = [
  {
    id: 'xueku', name: '血傀窟', kind: 'under', look: 'blood', boss: '血傀 · 雷彪', R: 40, gate: '血傀窟 · 洞口',
    intro: '寨子后面的土坡塌开一道口子，往下是一眼望不到底的溶洞。洞底一汪血池，雷彪就泡在里面，等着有人下来。',
  },
  {
    id: 'hanyue', name: '寒月谷', kind: 'valley', look: 'snow', boss: '啸月天狼', R: 40, gate: '寒月谷 · 谷口',
    intro: '一线天的石缝走到头，豁然是一片冰封的深谷。四壁如刀，月亮挂在谷口正上方，冰雾里有东西在嗥。',
  },
  {
    id: 'tongtai', name: '悬空铜台', kind: 'sky', look: 'bronze', boss: '镇阙铜人', R: 40, gate: '悬空铜台 · 升降笼',
    intro: '铁链把你拽上云层。一座铜台悬在半空，齿轮在脚下咬着转，镇阙铜人立在台心，眼里亮起了火。',
  },
  {
    id: 'yingtai', name: '苍狼鹰台', kind: 'sky', look: 'steppe', boss: '狼主 · 赫连铁穹', R: 26, gate: '苍狼鹰台 · 天梯',
    intro: '天梯尽头是一块浮在云上的石台，四面经幡猎猎。狼主赫连铁穹披着狼皮站在台边，脚下就是整片草原。',
  },
  {
    id: 'heifeng', name: '黑风峡', kind: 'valley', look: 'sand', boss: '沙海枪王 · 拓跋烈', R: 26, gate: '黑风峡 · 峡口',
    intro: '红岩夹着一条窄峡，风从峡底卷着沙往上冲。拓跋烈把长枪插在沙里，坐在峡心等你。',
  },
  {
    id: 'zhanggu', name: '瘴母谷', kind: 'valley', look: 'miasma', boss: '蛊母 · 乌桑', R: 26, gate: '瘴母谷 · 谷口',
    intro: '藤蔓遮住的谷口后面，是一片沉在绿雾里的深谷。蛊虫在石壁上爬成一层，乌桑的笑声从雾的另一头传过来。',
  },
  {
    id: 'jingku', name: '鲸骨海窟', kind: 'under', look: 'sea', boss: '鲸王 · 邓沧澜', R: 26, gate: '鲸骨海窟 · 洞口',
    intro: '潮水退下去，崖脚露出一个海蚀洞。洞里一副巨鲸的骨架拱成穹顶，海水在暗处翻着白，邓沧澜站在鲸骨底下。',
  },
];
/** 召唤 (owner: a boss doesn't wait in plain sight; each lair has its own odd way to call it out). Room-local points. */
export type RiteKind = 'candles' | 'moon' | 'gongs' | 'offer' | 'spears' | 'nests' | 'conch';
export interface Rite {
  kind: RiteKind;
  /** the things to touch (F), or the spot to stand on (moon) */
  pts: [number, number][];
  /** what the place says when you look round it (the first time in, and at its plaque) */
  hint: string;
}
export const RITES: Record<string, Rite> = {
  // 以血点烛: four bone candles round the pool, each lit with your own blood; all four burning at once
  xueku: { kind: 'candles', pts: [[11, -22], [-11, -22], [0, -11], [0, -33]], hint: '血池四角立着四根骨烛，烛芯是干的。烛台上刻着一行小字：以血为油。' },
  // 月下立冰: at night, stand on the frozen pond under the moon
  hanyue: { kind: 'moon', pts: [[12, -14]], hint: '冰面上一圈爪印，围着湖心。白天这里什么都没有。老猎人说，天狼只在月下出来。' },
  // 三钟之序: three bronze bells, struck in the order the plaque gives that day
  tongtai: { kind: 'gongs', pts: [[-15, -6], [15, -6], [0, -26], [0, 30]], hint: '台上三口铜钟，分刻天、地、人。台边一块铜牌，刻着今天的次序。敲错了，铜台会咬人。' },
  // 敬天: a bowl of 马奶酒 into the silver bowl at the obo
  yingtai: { kind: 'offer', pts: [[0, -19.5]], hint: '敖包前摆着一只空银碗。草原人敬长生天，用的是马奶酒。' },
  // 拔枪: five old spears driven into the sand, the dead men's; pull them all and he comes for them
  heifeng: { kind: 'spears', pts: [[12, 0], [3.7, 11.4], [-9.7, 7], [-9.7, -7], [3.7, -11.4]], hint: '峡底插着五杆锈枪，枪缨早烂了。拓跋烈的枪阵，死人的枪他也要收回去。' },
  // 焚巢: burn her three gu nests
  zhanggu: { kind: 'nests', pts: [[-12, 8], [14, -6], [-6, -14]], hint: '三个蛊巢挂在毒潭边上，嗡嗡作响。烧了她的巢，她自己会出来。' },
  // 三螺唤潮: blow the three conches on the shore, all within half a minute
  jingku: { kind: 'conch', pts: [[-19, -9], [19, -9], [-14, 14]], hint: '海边三只大海螺，被人用铁链锁在礁石上。渔民说，三螺齐鸣，鲸王听得见。' },
};
export const LAIR_KIND_NAME: Record<LairKind, string> = { under: '地下', valley: '山谷', sky: '天上' };
/** each lair's place off the map (after the dungeons and 天工阙) */
export const LAIR_AT = (k: number): [number, number] => [7200 + (k % 4) * 160, 7200 + Math.floor(k / 4) * 160];
/** the room's size round the arena (the camera may look out past the arena's edge: over the gorge, down at the clouds) */
export const lairRoomW = (L: Lair) => L.R * 2 + (L.kind === 'sky' ? 60 : 16);
export const lairRoomH = (L: Lair) => (L.kind === 'under' ? 30 : 70);
/** the den a lair's boss belongs to */
export const lairDen = (L: Lair) => DENS.findIndex((d) => d.boss && d.bossName === L.boss);
/** its way in on the land: behind the camp, a quarter turn from its gates, a little outside the palisade */
export function lairDoor(L: Lair): { x: number; z: number; yaw: number } {
  const di = lairDen(L), d = DENS[di];
  if (!d) return { x: -99000, z: -99000, yaw: 0 };
  const [g0] = denGates(di), a = g0 + Math.PI / 2, r = DEN_R + 9;
  // yaw: the way out of the door (you come out facing the camp's side, away from the way in)
  return { x: d.x + Math.cos(a) * r, z: d.z + Math.sin(a) * r, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) };
}
/** the arena's ring of walls, room-local: n boxes standing tangent round radius R (rot about y) */
export function lairWalls(L: Lair) {
  const n = 28, R = L.R + 1.2, half = Math.tan(Math.PI / n) * R + 0.6;
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return { x: Math.cos(a) * R, z: Math.sin(a) * R, hx: 1.2, hz: half, h: 40, rot: -a };
  });
}
/** where you come in and where you go out (room-local): at the arena's +z edge */
export const lairSpawn = (L: Lair): [number, number] => [0, L.R - 4];
export const lairExit = (L: Lair): [number, number] => [0, L.R - 1.6];
export const lairById = (id: string | undefined) => (id ? LAIRS.find((l) => l.id === id) : undefined);

/** what stands at a lair's way in on the land, in the door's own frame (+z the way out, the door at 0, 0): round
 *  pieces (rock, pillar) that are solid, drawn by render/Lairs.tsx `LairDoors`, pushed into BUILDINGS by world.ts */
export function lairDoorParts(L: Lair): { x: number; z: number; r: number; h: number }[] {
  if (L.kind === 'under') return [[-3.2, -2.2, 1.9, 4.2], [3.2, -2.2, 1.9, 4.6], [-1.6, -4.4, 2.2, 5.2], [1.8, -4.6, 2.2, 5.4], [0, -6, 2.6, 6]].map(([x, z, r, h]) => ({ x, z, r, h }));
  if (L.kind === 'valley') return [[-3.4, -2, 2.2, 14], [3.4, -2, 2.2, 16], [-5.6, -4.6, 2.4, 11], [5.8, -4.4, 2.4, 12]].map(([x, z, r, h]) => ({ x, z, r, h }));
  // the sky: a tall pillar behind, the lift's frame round you (open at the front)
  return [{ x: 0, z: -3.4, r: 1.5, h: 26 }, { x: -2.2, z: -1.2, r: 0.3, h: 4 }, { x: 2.2, z: -1.2, r: 0.3, h: 4 }];
}
/** a door-frame point in the world */
export function lairDoorAt(L: Lair, lx: number, lz: number): [number, number] {
  const d = lairDoor(L), fx = Math.sin(d.yaw), fz = Math.cos(d.yaw); // +z of the frame: the way out
  // +x of the frame: +z turned a quarter right
  return [d.x + lx * fz + lz * fx, d.z - lx * fx + lz * fz];
}
/** the ring plus the solid things of its rite (bell frames, the plaque, the candle stands, the obo), room-local boxes */
export function lairSolids(L: Lair) {
  const out = lairWalls(L);
  const r = RITES[L.id];
  const box = (x: number, z: number, hx: number, hz: number, h: number, rot = 0) => out.push({ x, z, hx, hz, h, rot });
  if (r.kind === 'gongs') {
    r.pts.slice(0, 3).forEach(([x, z]) => box(x, z, 1.3, 0.3, 3.4, Math.atan2(x, z)));
    box(r.pts[3][0], r.pts[3][1], 0.8, 0.25, 1.8);
  }
  if (r.kind === 'candles') r.pts.forEach(([x, z]) => box(x, z, 0.3, 0.3, 1.6));
  if (r.kind === 'offer') box(0, -L.R + 5, 3.2, 3.2, 4.5); // the obo (render/Lairs.tsx)
  if (r.kind === 'conch') r.pts.forEach(([x, z]) => box(x, z, 0.7, 0.7, 0.9));
  // what render/Lairs.tsx scatters inside the arena (same sums, same hash): solid as drawn
  const R = L.R, way = (a: number) => Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.7;
  if (L.look === 'blood')
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2;
      if (!way(a)) box(Math.cos(a) * (R - 3), Math.sin(a) * (R - 3), 0.3, 0.3, 3.4);
    }
  if (L.look === 'sea') {
    box(0, -R + 4, 3.3, 3.3, 6.8);
    for (const sd of [-1, 1]) box(sd * 3, -R + 9, 0.4, 4.6, 0.8, sd * 0.2);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5;
      if (!way(a)) box(Math.cos(a) * (R - 3), Math.sin(a) * (R - 3), 0.3, 0.3, 3.2);
    }
    box(-R * 0.6 + 3.6, R * 0.45, 4.4, 1.8, 2.1);
    // the whale's ribs come down to the floor on both sides
    for (let k = 0; k < 13; k++) {
      const z = -R * 0.8 + k * ((R * 1.6) / 12), rr = R * 0.72 - Math.abs(z) * 0.18;
      for (const sd of [-1, 1]) box(sd * rr, z, 0.55, 0.55, 3);
    }
  }
  if (L.look === 'snow') {
    for (let k = 0; k < 18; k++) {
      const a = lhash(k, 21) * 6.28, rr = R * 0.5 + lhash(k, 22) * R * 0.42, sz = 0.5 + lhash(k, 23) * 0.8;
      out.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, hx: sz * 0.95, hz: sz * 0.95, h: sz * 1.1, rot: 0 });
    }
    box(0, -R + 5, 2, 1.2, 3.8);
  }
  if (L.look === 'sand')
    for (let k = 0; k < 9; k++) {
      const a = lhash(k, 31) * 6.28, rr = R * 0.45 + lhash(k, 32) * R * 0.45;
      box(Math.cos(a) * rr, Math.sin(a) * rr, 0.42, 0.42, 6);
    }
  if (L.look === 'miasma') {
    for (let k = 0; k < 8; k++) {
      const a = lhash(k, 61) * 6.28, rr = R * 0.35 + lhash(k, 62) * R * 0.5;
      box(Math.cos(a) * rr, Math.sin(a) * rr, 0.3, (4 + lhash(k, 63) * 3) / 2, 0.6, lhash(k, 64) * 3);
    }
    box(0, -R + 4, 2.5, 1.5, 1.6);
  }
  if (L.look === 'bronze')
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      box(Math.cos(a) * (R - 3), Math.sin(a) * (R - 3), 1.1, 1.1, 7);
    }
  return out;
}
/** the hash the lair's drawing scatters things with (render/Lairs.tsx uses the same) */
export function lhash(a: number, b = 0) {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
