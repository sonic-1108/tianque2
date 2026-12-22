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
