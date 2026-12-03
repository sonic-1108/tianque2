// What lives out there: bandit dens scattered over the map, tougher the further from the village. Each den is one
// kind of outlaw, fighting with one house's moves (the models are the old heroes' bodies).
import type { SectId } from './types';
import { ROAD_N, roadAngle, roadPoint, tqWorld } from './layout';
import { DEAD_CITY, SWAMP, alongRoad, wetOuter, type Region } from './outer';
import { mapWater } from './mapsample';

export interface FoeKind {
  name: string;
  model: string;
  house: SectId;
  ranged: boolean;
  color: string;
  skills: string[];
  boss?: string; // the boss's own name
  bossModel?: string; // the boss's body when it isn't the men's
}
export const FOE_KINDS: FoeKind[] = [
  { name: '山贼', model: 'foe-bandit.glb', house: 'kuangren', ranged: false, color: '#e0452b', skills: ['earth_cleave', 'bull_charge', 'whirlwind_blade'] },
  { name: '女飞贼', model: 'foe-thief.glb', house: 'anqi', ranged: true, color: '#2dd4bf', skills: ['pin_dart', 'boomerang', 'swallow_flip'] },
  { name: '野和尚', model: 'foe-monk.glb', house: 'fanyin', ranged: false, color: '#f5b942', skills: ['vajra_palm', 'zen_domain', 'six_syllable_mantra'] },
  { name: '刺客', model: 'foe-assassin.glb', house: 'yingren', ranged: false, color: '#a78bfa', skills: ['shadow_step', 'fan_knives', 'burrow'] },
  { name: '伪朝禁军', model: 'guard.glb', bossModel: 'emperor.glb', house: 'tianzi', ranged: false, color: '#ffd36a', skills: ['edict', 'jade_seal', 'phantom_guard'] },
  { name: '奸商', model: 'foe-merchant.glb', house: 'jiaoyi', ranged: true, color: '#4ade80', skills: ['rolex_throw', 'make_it_rain'] },
  { name: '妖道', model: 'foe-taoist.glb', house: 'dixian', ranged: false, color: '#86efac', skills: ['drain_surplus', 'earth_spring', 'qingfeng'] },
  // 四方 (outer.ts): the four lands beyond the mountains each have their own outlaws, fighting with the added houses' moves
  /* 7 */ { name: '狼帐武士', model: 'foe-langzhang.glb', house: 'gongshou', ranged: true, color: '#b7793f', skills: ['piercing_arrow', 'triple_shot', 'snare_arrow'] },
  /* 8 */ { name: '马匪', model: 'foe-mafei.glb', house: 'qiangwang', ranged: false, color: '#e0a040', skills: ['dragon_thrust', 'turn_back_spear', 'sweep_army'] },
  /* 9 */ { name: '血蛊门徒', model: 'foe-gutu.glb', house: 'duzong', ranged: false, color: '#7cb342', skills: ['viper_stab', 'gu_swarm', 'poison_fog'] },
  /* 10 */ { name: '海寇', model: 'foe-haikou.glb', house: 'shuangdao', ranged: false, color: '#38a3d8', skills: ['twin_dragon', 'turn_slash', 'gale_blade'] },
];
/** the old map's seven kinds (its dens cycle through these; the four lands' kinds come after) */
export const OLD_KINDS = 7;
/** 水战: river pirates with harpoons, at home in the water (kept out of FOE_KINDS: the dens pick their kinds from it).
 * Until their own Tripo body (foe-pirate.glb) comes they wear the bandit's. */
export const PIRATE: FoeKind = { name: '水寇', model: 'foe-bandit.glb', house: 'anqi', ranged: true, color: '#38bdf8', skills: ['pin_dart', 'boomerang', 'swallow_flip'] };

export interface Den {
  x: number;
  z: number;
  kind: number;
  level: number;
  count: number;
  boss: boolean;
  road: number; // the road it sits beside
  r: number; // how far along that road
  ring: number; // 0, 1, 2 out from the village; 3 = 天阙; 4 = the four lands beyond the mountains
  /** out in the four lands (its men are made after everyone else, so no one's number moves; the old story skips it) */
  land?: Region;
  name?: string; // the men's name when it isn't the kind's
  bossName?: string;
  /** the ring boss's own body */
  bossModel?: string;
  peak?: boolean; // 天阙: on the mesa (the ground isn't flattened to the valley floor)
}
/** the story's bosses: one per ring (the ring's last den), then the false emperor on 天阙 */
const RING_BOSS: { kind: number; bossName: string; bossModel: string }[] = [
  { kind: 0, bossName: '血傀 · 雷彪', bossModel: 'boss-leibiao.glb' },
  { kind: 6, bossName: '啸月天狼', bossModel: 'boss-xuanyin.glb' },
  { kind: 3, bossName: '镇阙铜人', bossModel: 'boss-wumian.glb' },
];
export const TQ_DEN = 21;
/** the name a den's boss goes by */
export const bossNameOf = (d: Den) => d.bossName ?? FOE_KINDS[d.kind].boss ?? FOE_KINDS[d.kind].name + '头目';
export const menNameOf = (d: Den) => d.name ?? FOE_KINDS[d.kind].name;
export const DEN_R = 14;

/** three rings of dens out along the roads (just off them), tougher further out; one boss den per ring */
export const DENS: Den[] = (() => {
  const out: Den[] = [];
  const rings = [
    { r: 150, n: 7, lvl: 1, span: 6 },
    { r: 420, n: 7, lvl: 9, span: 8 },
    { r: 720, n: 7, lvl: 18, span: 11 },
  ];
  let kind = 0;
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const road = (i + ri * 3) % ROAD_N;
      const r = ring.r + ((i * 37) % 60) - 30;
      const [x, z] = roadPoint(road, r);
      const a = roadAngle(road, r);
      let side = i % 2 ? 1 : -1;
      const off = 34; // beside the road, not on it
      // never in (or right beside) the river: try the other side of the road, then further along
      let dx = x - Math.sin(a) * off * side, dz = z + Math.cos(a) * off * side;
      const wet = (px: number, pz: number) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => mapWater(px + Math.cos(k * 0.785) * 30, pz + Math.sin(k * 0.785) * 30) > 0.1) || mapWater(px, pz) > 0.05;
      if (wet(dx, dz)) {
        side = -side;
        dx = x - Math.sin(a) * off * side;
        dz = z + Math.cos(a) * off * side;
      }
      for (let k = 1; k < 8 && wet(dx, dz); k++) {
        const [x2, z2] = roadPoint(road, r + k * 25);
        dx = x2 - Math.sin(a) * off * side;
        dz = z2 + Math.cos(a) * off * side;
      }
      const boss = i === ring.n - 1;
      const k = kind++ % OLD_KINDS;
      out.push({ x: dx, z: dz, kind: boss ? RING_BOSS[ri].kind : k, level: ring.lvl + Math.floor((i / ring.n) * ring.span), count: 3 + (i % 2), boss, road, r, ring: ri, bossName: boss ? RING_BOSS[ri].bossName : undefined, bossModel: boss ? RING_BOSS[ri].bossModel : undefined });
    }
  });
  // 天阙: the false emperor and his gold-armoured guard
  const [tx, tz] = tqWorld(0, 16); // in the courtyard before the hall
  out.push({ x: tx, z: tz, kind: 4, level: 30, count: 4, boss: true, road: 4, r: 872, ring: 3, name: '金甲卫', bossName: '伪帝 · 萧承乾', peak: true });
  // 四方: three dens beside each land's roads, its lord's at the end of one (after 天阙's, so every number before stays)
  const LANDS: { land: Region; kind: number; lvl: number; dens: [string, number, number][]; boss: [number, number]; bossName: string; bossModel: string }[] = [
    { land: 'north', kind: 7, lvl: 30, dens: [['北境东道', 0.3, 1], ['北境东道', 0.76, -1], ['北境西道', 0.45, 1]], boss: [-930, -1660], bossName: '狼主 · 赫连铁穹', bossModel: 'boss-helian.glb' },
    { land: 'west', kind: 8, lvl: 31, dens: [['西域道', 0.62, -1], ['沙州北道', 0.4, 1], ['沙州南道', 0.62, -1]], boss: [DEAD_CITY.x, DEAD_CITY.z - 6], bossName: '沙海枪王 · 拓跋烈', bossModel: 'boss-tuoba.glb' },
    { land: 'south', kind: 9, lvl: 32, dens: [['苗岭西道', 0.55, 1], ['苗岭东道', 0.36, -1], ['苗岭东道', 0.8, 1]], boss: [SWAMP.x + 4, SWAMP.z + 74], bossName: '蛊母 · 乌桑', bossModel: 'boss-gumu.glb' },
    { land: 'east', kind: 10, lvl: 33, dens: [['海道北', 0.45, 1], ['海道南', 0.5, 1], ['海道北', 0.86, 1]], boss: [1700, -905], bossName: '鲸王 · 邓沧澜', bossModel: 'boss-jingwang.glb' },
  ];
  for (const L of LANDS) {
    L.dens.forEach(([road, t, side], i) => {
      let p = alongRoad(road, t), x = p.x - p.uz * 36 * side, z = p.z + p.ux * 36 * side;
      // never in the wet: the other side, then further along
      for (let k = 0; k < 12 && wetOuter(x, z, 8); k++) {
        side = k % 2 ? side : -side;
        p = alongRoad(road, t + (k >> 1) * 0.03);
        x = p.x - p.uz * 36 * side;
        z = p.z + p.ux * 36 * side;
      }
      out.push({ x, z, kind: L.kind, level: L.lvl + i * 2, count: 3 + (i % 2), boss: false, road: -1, r: 0, ring: 4, land: L.land });
    });
    out.push({ x: L.boss[0], z: L.boss[1], kind: L.kind, level: L.lvl + 6, count: 4, boss: true, road: -1, r: 0, ring: 4, land: L.land, bossName: L.bossName, bossModel: L.bossModel });
  }
  return out;
})();
