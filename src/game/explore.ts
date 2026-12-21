// 探索 (owner: something to find out on the 4 km land, and a book of what you've found). Fog over the big map that
// lifts where you've been (80 x 80 cells of 50 m, saved as bits in `P.ex.fog`), the share of the land you've seen;
// hidden chests off the roads (each holds one 宝物), 望景 viewpoints on reachable heights (stand on one: the fog lifts
// far round it), 秘洞 grottoes in hillsides (a chest inside), seasonal 奇景 (only at their place, in their season and
// hour), and the 图鉴 (N): 走兽 seen, 鱼 caught, 地方 found, 宝物 dug up, 奇景 seen, each paying out at half and all,
// and the exploration share paying at a quarter, half, three quarters and all.
// Everything placed here is worked out once (deterministic, on first use) from the ground, so it follows the terrain.
import type { Sim } from './sim';
import type { Progress } from './progress';
import { save } from './progress';
import { biomeAt, groundHeight, inBuilding, pathDist, WATER_Y } from './world';
import { INNER_R, ROADS, WORLD_R, SNOW_CAMP, ICE_CAVE, TQ_POS, roadPoint } from './layout';
import { CRESCENT, DEAD_CITY, HEADLANDS, ISLES, LAKE, REGION_NAME, SWAMP, TOWNS, YARDANG, regionAt, type Region } from './outer';
import { SPOTS } from './regions';
import { PLACES } from './places';
import { DENS, DEN_R } from './foes';
import { CT_POS } from './court';
import { SUMMIT } from './snow';
import { FISH, ITEMS } from './economy';
import { DUNGEONS } from './dungeonLayout';
import { addRep } from './rep';
import { addTitle, earn, giveXp } from './play';
import { giveMats, scavWeapon } from './forge';
import type { El } from './mats';
import type { ClockInfo, Weather } from './clock';
import { weatherMix } from './clock';
import { WALL_R } from './village';

export type Zone = Region | 'mid';
export const ZONE_NAME: Record<Zone, string> = { ...REGION_NAME, mid: '中原' };
export const zoneAt = (x: number, z: number): Zone => regionAt(x, z) ?? 'mid';

// ---------------------------------------------------------------- the save
export interface ExSave {
  fog: string;
  /** what's been found: `b:` beasts, `f:` fish, `p:` places, `t:` treasures, `w:` wonders, `c:` chests opened */
  seen: Record<string, number>;
  /** rewards paid */
  rw: Record<string, number>;
}
export const ex = (P: Progress): ExSave => ((P as any).ex ??= { fog: '', seen: {}, rw: {} });

// ---------------------------------------------------------------- fog
export const FOG_N = 80;
export const FOG_CELL = (WORLD_R * 2) / FOG_N;
const cellOf = (x: number, z: number) => {
  const i = Math.floor((x + WORLD_R) / FOG_CELL), j = Math.floor((z + WORLD_R) / FOG_CELL);
  return i < 0 || j < 0 || i >= FOG_N || j >= FOG_N ? -1 : j * FOG_N + i;
};
/** which cells are land (the sea and lakes aren't counted in the share) */
let LAND: Uint8Array | null = null;
let LAND_N = 0;
export function landMask() {
  if (LAND) return LAND;
  LAND = new Uint8Array(FOG_N * FOG_N);
  for (let j = 0; j < FOG_N; j++)
    for (let i = 0; i < FOG_N; i++) {
      // land if most of the cell is above water
      let n = 0;
      for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) if (groundHeight(-WORLD_R + (i + a) * FOG_CELL, -WORLD_R + (j + b) * FOG_CELL) > WATER_Y + 0.2) n++;
      if (n >= 3) {
        LAND[j * FOG_N + i] = 1;
        LAND_N++;
      }
    }
  return LAND;
}
/** the fog bits of a save, kept unpacked on the sim */
export function fogBits(s: Sim): Uint8Array {
  const st = S(s);
  if (st.bits) return st.bits;
  const bits = new Uint8Array(FOG_N * FOG_N);
  const str = ex(s.progress).fog;
  if (str) {
    try {
      const raw = atob(str);
      for (let k = 0; k < bits.length; k++) bits[k] = (raw.charCodeAt(k >> 3) >> (k & 7)) & 1;
    } catch {
      /* a broken string: start over */
    }
  }
  st.bits = bits;
  return bits;
}
function packFog(s: Sim) {
  const bits = fogBits(s);
  let raw = '';
  for (let b = 0; b < bits.length; b += 8) {
    let v = 0;
    for (let k = 0; k < 8; k++) v |= (bits[b + k] ?? 0) << k;
    raw += String.fromCharCode(v);
  }
  ex(s.progress).fog = btoa(raw);
}
/** clear the fog within r of a point; how many cells cleared */
export function reveal(s: Sim, x: number, z: number, r: number) {
  const bits = fogBits(s);
  let n = 0;
  const i0 = Math.floor((x - r + WORLD_R) / FOG_CELL), i1 = Math.floor((x + r + WORLD_R) / FOG_CELL);
  const j0 = Math.floor((z - r + WORLD_R) / FOG_CELL), j1 = Math.floor((z + r + WORLD_R) / FOG_CELL);
  for (let j = Math.max(0, j0); j <= Math.min(FOG_N - 1, j1); j++)
    for (let i = Math.max(0, i0); i <= Math.min(FOG_N - 1, i1); i++) {
      const cx = -WORLD_R + (i + 0.5) * FOG_CELL, cz = -WORLD_R + (j + 0.5) * FOG_CELL;
      if (Math.hypot(cx - x, cz - z) > r + FOG_CELL * 0.5) continue;
      const k = j * FOG_N + i;
      if (!bits[k]) {
        bits[k] = 1;
        n++;
      }
    }
  if (n) S(s).dirty = true;
  return n;
}
export const fogged = (s: Sim, x: number, z: number) => {
  const k = cellOf(x, z);
  return k >= 0 && !fogBits(s)[k];
};
/** the share of the land seen, 0..1 */
export function explored(s: Sim) {
  const L = landMask(), bits = fogBits(s);
  let n = 0;
  for (let k = 0; k < L.length; k++) if (L[k] && bits[k]) n++;
  return LAND_N ? n / LAND_N : 0;
}

// ---------------------------------------------------------------- what's out there
export interface Chest {
  id: string;
  x: number;
  z: number;
  zone: Zone;
  /** the 宝物 inside */
  curio: string;
  /** in a 秘洞 (its index) */
  cave?: number;
}
export interface View {
  id: string;
  name: string;
  x: number;
  z: number;
  zone: Zone;
}
export interface Cave {
  id: string;
  name: string;
  x: number;
  z: number;
  /** the way out of its mouth */
  rot: number;
  zone: Zone;
}
export interface Site {
  id: string;
  name: string;
  x: number;
  z: number;
  r: number;
  zone: Zone;
  kind: 'town' | 'place' | 'view' | 'cave' | 'wild';
}
export interface Wonder {
  id: string;
  name: string;
  x: number;
  z: number;
  r: number;
  zone: Zone;
  /** when it shows */
  when: (c: ClockInfo, w: Weather) => boolean;
  /** the hint in the book before it's seen */
  hint: string;
  /** the card when it's seen */
  text: string;
  /** how Wonders.tsx draws it */
  look: 'flowers' | 'aurora' | 'goldleaves' | 'starwater' | 'butterflies' | 'fireflies' | 'glowsea' | 'sunrise' | 'glory' | 'lanterns';
}
export const CURIOS: Record<Zone, [string, string][]> = {
  mid: [['bronze_jue', '青铜酒爵'], ['old_mirror', '古铜镜'], ['jade_cicada', '玉蝉'], ['tq_scroll', '残卷《天阙志》'], ['gilt_hook', '鎏金带钩'], ['white_bowl', '白瓷小碗'], ['jade_suit', '金缕玉衣片'], ['sword_book', '古剑谱']],
  north: [['wolf_gold', '狼头金饰'], ['bone_flute', '鹿角骨笛'], ['stirrup', '铜马镫'], ['turquoise', '绿松石项链'], ['wolf_bowl', '狼纹银碗'], ['saddle_ring', '银马鞍饰'], ['wolf_totem', '苍狼图腾'], ['ice_jade', '冰魄玉']],
  west: [['silver_ewer', '胡人银壶'], ['glass_cup', '波斯琉璃杯'], ['camel_bell', '驼铃'], ['sogd_coin', '粟特金币'], ['night_cup', '夜光杯'], ['wood_slip', '佉卢文木简'], ['apsara', '飞天壁画残片'], ['hetian_bi', '和田玉璧']],
  south: [['miao_collar', '苗银项圈'], ['bronze_drum', '铜鼓'], ['batik', '蜡染花布'], ['horn_cup', '牛角酒杯'], ['butterfly_pin', '银蝴蝶簪'], ['lusheng', '芦笙'], ['gu_box', '蛊王玉匣'], ['night_pearl', '夜明珠']],
  east: [['coral', '珊瑚树'], ['conch', '海螺号'], ['blue_plate', '青花瓷盘'], ['jiaoxiao', '鲛绡'], ['compass', '罗盘'], ['ambergris', '龙涎香'], ['sea_pearl', '南海明珠'], ['gold_ingot', '沉船金锭']],
};
export const curioName = (id: string) => {
  for (const L of Object.values(CURIOS)) for (const [k, n] of L) if (k === id) return n;
  return id;
};
const ZONES: Zone[] = ['mid', 'north', 'west', 'south', 'east'];
const VIEW_NAMES: Record<Zone, string[]> = {
  mid: ['青石岗', '卧牛岭', '回首峰'],
  north: ['望狼坡', '鹰愁岭'],
  west: ['观沙台', '落日墩'],
  south: ['云雾顶', '望寨坡'],
  east: ['观潮崖', '听涛岭'],
};
const CAVE_NAMES: Record<Zone, string[]> = {
  mid: ['獐子洞', '白云洞'],
  north: ['狼穴', '冰泉洞'],
  west: ['风蚀洞', '藏经窟'],
  south: ['蛇王洞', '水帘洞'],
  east: ['海蚀洞', '龙王洞'],
};
/** the land's own stuff in its chests */
const ZONE_EL: Record<Zone, El[]> = { mid: ['fire', 'wood', 'metal', 'earth'], north: ['ice', 'wind'], west: ['earth', 'metal'], south: ['venom', 'wood'], east: ['water', 'thunder'] };

const hash = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** no den, town, village or building near; above water; not on a cliff */
function quiet(x: number, z: number, pad = 0) {
  if (Math.max(Math.abs(x), Math.abs(z)) > WORLD_R - 70) return false;
  if (Math.hypot(x, z) < WALL_R + 60) return false;
  const y = groundHeight(x, z);
  if (y < WATER_Y + 0.8) return false;
  for (const d of DENS) if (Math.hypot(x - d.x, z - d.z) < DEN_R + 40) return false;
  for (const t of Object.values(TOWNS)) if (Math.hypot(x - t.x, z - t.z) < t.pad + 50) return false;
  if (Math.hypot(x - CT_POS[0], z - CT_POS[1]) < 150 || Math.hypot(x - TQ_POS[0], z - TQ_POS[1]) < 120) return false;
  if (Math.hypot(x - SNOW_CAMP.x, z - SNOW_CAMP.z) < 60) return false;
  if (inBuilding(x, y + 0.5, z, 2.5 + pad)) return false;
  return true;
}
const flatAt = (x: number, z: number, d = 1.6, lim = 0.9) => {
  const y = groundHeight(x, z);
  for (const [ox, oz] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (Math.abs(groundHeight(x + ox, z + oz) - y) > lim) return false;
  return true;
};
/** walking down from (x, z) the easy way reaches a road without a wall on the way */
function reachable(x: number, z: number) {
  let cx = x, cz = z;
  for (let k = 0; k < 140; k++) {
    if (pathDist(cx, cz) < 8) return true;
    const y = groundHeight(cx, cz);
    // step toward the road (the road distance's slope), the gentlest of a few headings round it
    const e = 3;
    const gx = pathDist(cx + e, cz) - pathDist(cx - e, cz), gz = pathDist(cx, cz + e) - pathDist(cx, cz - e);
    const base = Math.atan2(-gx, -gz);
    let best: [number, number] | null = null, bestRise = 1e9;
    for (const da of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
      const nx = cx + Math.sin(base + da) * 4, nz = cz + Math.cos(base + da) * 4;
      const rise = Math.abs(groundHeight(nx, nz) - y) / 4;
      if (groundHeight(nx, nz) < WATER_Y - 1.5) continue; // no swimming the way
      if (rise < bestRise) {
        bestRise = rise;
        best = [nx, nz];
      }
    }
    if (!best || bestRise > 0.95) return false;
    [cx, cz] = best;
  }
  return false;
}

let PLACED: { chests: Chest[]; views: View[]; caves: Cave[]; sites: Site[]; wonders: Wonder[] } | null = null;
/** everything hidden on the land (worked out once) */
export function placed() {
  if (PLACED) return PLACED;
  const chests: Chest[] = [], views: View[] = [], caves: Cave[] = [];
  const taken: [number, number][] = [];
  const far = (x: number, z: number, d: number) => taken.every(([a, b]) => Math.hypot(a - x, b - z) > d);
  for (const zone of ZONES) {
    // 望景: the highest reachable rises, apart from each other
    const highs: [number, number, number][] = [];
    for (let gx = -WORLD_R + 60; gx < WORLD_R - 60; gx += 36)
      for (let gz = -WORLD_R + 60; gz < WORLD_R - 60; gz += 36) {
        const x = gx + (hash(gx, gz) - 0.5) * 20, z = gz + (hash(gz, gx) - 0.5) * 20;
        if (zoneAt(x, z) !== zone) continue;
        const y = groundHeight(x, z);
        // a top: higher than all round it
        if ([[30, 0], [-30, 0], [0, 30], [0, -30], [21, 21], [-21, 21], [21, -21], [-21, -21]].some(([a, b]) => groundHeight(x + a, z + b) > y)) continue;
        highs.push([x, z, y]);
      }
    highs.sort((a, b) => b[2] - a[2]);
    const names = VIEW_NAMES[zone];
    for (const [x, z] of highs) {
      if (views.filter((v) => v.zone === zone).length >= names.length) break;
      if (!quiet(x, z) || !flatAt(x, z, 2, 1.4) || !far(x, z, 420) || !reachable(x, z)) continue;
      const k = views.filter((v) => v.zone === zone).length;
      views.push({ id: `${zone}-${k}`, name: names[k], x, z, zone });
      taken.push([x, z]);
    }
    // 秘洞: a foot of a hillside (the ground climbs steeply behind), the mouth facing down the slope
    const cnames = CAVE_NAMES[zone];
    // (flat lands have few steep feet: a second pass takes a gentler rise)
    for (let k = 0, n = 0; k < 80000 && n < cnames.length; k++) {
      const need = k < 40000 ? 3.2 : 2.2;
      const x = (hash(k, 11 + ZONES.indexOf(zone)) * 2 - 1) * (WORLD_R - 80), z = (hash(k + 0.5, 23 + ZONES.indexOf(zone)) * 2 - 1) * (WORLD_R - 80);
      if (zoneAt(x, z) !== zone || !quiet(x, z) || !flatAt(x, z, 2.5, 0.8) || !far(x, z, 300)) continue;
      const y = groundHeight(x, z);
      let up = -1, rise = 0;
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2;
        const r = groundHeight(x + Math.sin(t) * 9, z + Math.cos(t) * 9) - y;
        if (r > rise) {
          rise = r;
          up = t;
        }
      }
      if (rise < need || pathDist(x, z) < 20 || pathDist(x, z) > 360 || !reachable(x, z)) continue;
      // the ground in front of the mouth is open
      if (!flatAt(x - Math.sin(up) * 5, z - Math.cos(up) * 5, 2, 1.2)) continue;
      caves.push({ id: `${zone}-${n}`, name: cnames[n], x, z, rot: up + Math.PI, zone });
      taken.push([x, z]);
      n++;
    }
    // chests: six a land, off the roads (not too far), in quiet places
    const want = 6;
    for (let k = 0, n = 0; k < 60000 && n < want; k++) {
      const pdMax = k < 20000 ? 170 : 300;
      const x = (hash(k, 101 + ZONES.indexOf(zone)) * 2 - 1) * (WORLD_R - 80), z = (hash(k + 0.25, 203 + ZONES.indexOf(zone)) * 2 - 1) * (WORLD_R - 80);
      if (zoneAt(x, z) !== zone) continue;
      const pd = pathDist(x, z);
      if (pd < 30 || pd > pdMax || !quiet(x, z) || !flatAt(x, z) || !far(x, z, zone === 'mid' ? 200 : 210) || !reachable(x, z)) continue;
      chests.push({ id: `${zone}-${n}`, x, z, zone, curio: CURIOS[zone][n][0] });
      taken.push([x, z]);
      n++;
    }
  }
  // a chest in every cave, a step inside its mouth
  caves.forEach((c, i) => {
    const zi = caves.filter((d) => d.zone === c.zone).indexOf(c);
    chests.push({ id: `cave-${c.id}`, x: c.x - Math.sin(c.rot) * 1.2, z: c.z - Math.cos(c.rot) * 1.2, zone: c.zone, curio: CURIOS[c.zone][6 + zi][0], cave: i });
  });
  // the places in the book
  const sites: Site[] = [];
  const site = (id: string, name: string, x: number, z: number, r: number, kind: Site['kind'] = 'place') => sites.push({ id, name, x, z, r, kind, zone: zoneAt(x, z) });
  site('village', '青石村', 0, 0, 70, 'town');
  const mk = roadPoint(0, 118);
  site('market', '青石集', mk[0], mk[1], 40, 'town');
  for (const p of PLACES) if (p.name) site('pl-' + p.name, p.name, p.x, p.z, Math.max(22, (p as any).pad ?? 20));
  site('court', '永安城', CT_POS[0], CT_POS[1], 110, 'town');
  site('tianque', '天阙', TQ_POS[0], TQ_POS[1], 60);
  site('snowcamp', '雪岭营地', SNOW_CAMP.x, SNOW_CAMP.z, 30);
  site('summit', '雪岭之巅', SUMMIT[0], SUMMIT[1], 14);
  site('icecave', '寒寺遗窟', ICE_CAVE.x, ICE_CAVE.z, 22);
  for (const [k, t] of Object.entries(TOWNS)) site('town-' + k, t.name, t.x, t.z, t.pad + 10, 'town');
  for (const [k, sp] of Object.entries(SPOTS)) if (!sites.some((x) => x.name === sp.name)) site('spot-' + k, sp.name, sp.x, sp.z, Math.max(20, sp.r + 8));
  site('lake', '白狼湖', LAKE.x, LAKE.z, LAKE.r + 30, 'wild');
  site('yardang', '雅丹魔鬼城', YARDANG.x, YARDANG.z, 120, 'wild');
  site('deadcity2', '流沙故城', DEAD_CITY.x, DEAD_CITY.z, DEAD_CITY.r + 10, 'wild');
  site('crescent2', '月牙泉', CRESCENT.x, CRESCENT.z, CRESCENT.r + 20, 'wild');
  site('swamp2', '瘴林沼泽', SWAMP.x, SWAMP.z, 120, 'wild');
  HEADLANDS.forEach((h, i) => site('head-' + i, h.name, h.x, h.z, h.r, 'wild'));
  const isleNames = ['蓬莱屿', '鹰嘴礁', '月牙屿', '大鲸岛'];
  ISLES.forEach((s, i) => site('isle-' + i, isleNames[i] ?? '无名岛', s.x, s.z, s.r + 12, 'wild'));
  for (const d of DUNGEONS) site('dg-' + d.id, d.name, d.door[0], d.door[1], 14);
  for (const v of views) site('view-' + v.id, v.name, v.x, v.z, 8, 'view');
  for (const c of caves) site('cave-' + c.id, c.name, c.x, c.z, 9, 'cave');
  // drop duplicates by name (a SPOT and a PLACE can name the same place)
  const seenName = new Set<string>();
  const uniq = sites.filter((x) => (seenName.has(x.name) ? false : (seenName.add(x.name), true)));
  PLACED = { chests, views, caves, sites: uniq, wonders: makeWonders() };
  return PLACED;
}

// ---------------------------------------------------------------- 奇景
const clearish = (w: Weather) => weatherMix(w, 'rain') + weatherMix(w, 'storm') + weatherMix(w, 'snow') + weatherMix(w, 'fog') < 0.4;
function makeWonders(): Wonder[] {
  const N = TOWNS.north, W = TOWNS.west, Sx = TOWNS.south, E = TOWNS.east;
  // a beach near 望潮镇 for the glowing sea: the first sand south of the town
  let beach: [number, number] = [E.x + 120, E.z + 260];
  for (let z = E.z + 140; z < E.z + 600; z += 10) {
    let hit = false;
    for (let x = E.x; x < E.x + 400; x += 4) {
      const g = groundHeight(x, z);
      if (g < WATER_Y + 0.6 && g > WATER_Y - 0.4 && biomeAt(x, z)[3] > 0.5) {
        beach = [x, z];
        hit = true;
        break;
      }
    }
    if (hit) break;
  }
  return [
    { id: 'flowers', name: '草原花海', x: N.x + 160, z: N.z + 40, r: 90, zone: 'north', look: 'flowers', when: (c) => c.season === 1 && !c.night, hint: '夏天的白天 · 敕勒川东边的草场', text: '一夜之间，草原开满了花。黄的金莲花，紫的马兰，白的芍药，一直铺到天边。牧人的孩子在花里打滚，马低着头吃花。' },
    { id: 'aurora', name: '北境极光', x: SPOTS.obo?.x ?? N.x, z: SPOTS.obo?.z ?? N.z - 118, r: 70, zone: 'north', look: 'aurora', when: (c, w) => c.season === 3 && c.night && clearish(w), hint: '冬天晴朗的夜里 · 敖包', text: '天上挂起了绿色的帘子，一层一层地飘动。牧民说那是祖先骑着马从天上走过，扬起的尘土。你站在敖包下面，看了很久。' },
    { id: 'goldwood', name: '胡杨金林', x: CRESCENT.x + 120, z: CRESCENT.z + 140, r: 110, zone: 'west', look: 'goldleaves', when: (c) => c.season === 2 && !c.night, hint: '秋天的白天 · 月牙泉一带', text: '胡杨一夜之间全黄了，金得发亮。风一吹，叶子哗哗地落，像下了一场金雨。胡商说，胡杨活着一千年不死，死了一千年不倒，倒了一千年不朽。' },
    { id: 'starwater', name: '月泉星河', x: CRESCENT.cx, z: CRESCENT.cz, r: 70, zone: 'west', look: 'starwater', when: (c, w) => c.night && clearish(w) && c.season !== 3, hint: '晴朗的夜里 · 月牙泉', text: '月牙泉里落满了星星。天上一条河，泉里一条河，你站在中间，分不清哪边是天。' },
    { id: 'butterflies', name: '蝴蝶谷', x: Sx.x + 170, z: Sx.z - 120, r: 80, zone: 'south', look: 'butterflies', when: (c, w) => c.season === 0 && !c.night && clearish(w), hint: '春天晴朗的白天 · 银溪寨东北的山谷', text: '成千上万的蝴蝶从林子里飞出来，落在你的肩上、刀上。寨子里的阿妹说，蝴蝶是苗家的妈妈，春天回来看孩子。' },
    { id: 'fireflies', name: '瘴林萤火', x: SWAMP.x + 40, z: SWAMP.z - 60, r: 110, zone: 'south', look: 'fireflies', when: (c) => c.season === 1 && c.night, hint: '夏天的夜里 · 瘴林', text: '白天要人命的瘴林，夜里亮起了千万点萤火。瘴气散了，水面上一片绿光，像有人在林子里提着灯笼走。' },
    { id: 'glowsea', name: '荧光海', x: beach[0], z: beach[1], r: 90, zone: 'east', look: 'glowsea', when: (c) => c.season === 1 && c.night, hint: '夏天的夜里 · 望潮镇南边的沙滩', text: '浪打上来，是蓝的。每一道浪花都亮着蓝光，脚踩进水里，脚印也会发光。渔家说这是海里的龙女在点灯。' },
    { id: 'sunrise', name: '观潮日出', x: SPOTS.tower?.x ?? E.x + 200, z: SPOTS.tower?.z ?? E.z - 380, r: 40, zone: 'east', look: 'sunrise', when: (c, w) => c.hour > 5 && c.hour < 7.2 && clearish(w), hint: '天刚亮的时候 · 望海楼', text: '太阳从海里跳出来，先是一线红，然后半个，然后整个。海面上铺了一条金路，一直铺到你脚下。' },
    { id: 'glory', name: '雪岭佛光', x: SUMMIT[0], z: SUMMIT[1], r: 26, zone: 'mid', look: 'glory', when: (c) => c.hour > 6 && c.hour < 9.5, hint: '清早 · 雪岭之巅', text: '云海在脚下翻滚，太阳从背后照过来，云上出现了一圈七彩的光环，光环中间站着一个人影：是你自己。' },
    { id: 'lanterns', name: '元宵灯海', x: 0, z: 0, r: 80, zone: 'mid', look: 'lanterns', when: (c) => !!c.festival?.name.startsWith('元宵') && c.night, hint: '元宵节的夜里 · 青石村', text: '满村的灯笼都点起来了，河里也漂着灯。石伯说，你小时候也在这儿看过灯，骑在他脖子上。' },
  ];
}
export const wonderNow = (s: Sim, w: Wonder) => w.when(s.clock, s.weather);

// ---------------------------------------------------------------- the book
export const BEASTS: [string, string][] = [
  ['deer', '梅花鹿'], ['rabbit', '野兔'], ['fox', '赤狐'], ['boar', '野猪'], ['ox', '黄牛'], ['dog', '村犬'], ['hen', '芦花鸡'], ['crane', '丹顶鹤'],
  ['horse', '马'], ['wolf', '雪狼'], ['sheep', '绵羊'], ['camel', '骆驼'],
];
export type BookKind = 'b' | 'f' | 'p' | 't' | 'w';
export const BOOK_NAME: Record<BookKind, string> = { b: '走兽', f: '鱼', p: '地方', t: '宝物', w: '奇景' };
export function bookList(kind: BookKind): { id: string; name: string; hint: string; zone?: Zone }[] {
  const P = placed();
  if (kind === 'b') return BEASTS.map(([id, name]) => ({ id, name, hint: id === 'wolf' ? '雪岭' : id === 'camel' ? '西域、北境' : id === 'sheep' ? '北境草原' : id === 'crane' ? '永安城的宫苑' : '' }));
  if (kind === 'f') return FISH.map(([id]) => ({ id, name: ITEMS[id]?.name ?? id, hint: '渔翁那里钓' }));
  if (kind === 'p') return P.sites.map((x) => ({ id: x.id, name: x.name, hint: ZONE_NAME[x.zone], zone: x.zone }));
  if (kind === 't') return [...P.chests.map((c) => ({ id: c.curio, name: curioName(c.curio), hint: `${ZONE_NAME[c.zone]}${c.cave !== undefined ? '的秘洞里' : '的荒野里'}`, zone: c.zone as Zone })), ...DUNGEONS.map((d) => ({ id: d.curio[0], name: d.curio[1], hint: `${d.name}的最深处`, zone: d.land as Zone }))];
  return P.wonders.map((w) => ({ id: w.id, name: w.name, hint: w.hint, zone: w.zone }));
}
export const known = (P: Progress, kind: BookKind, id: string) => !!ex(P).seen[kind + ':' + id];
export function bookCount(P: Progress, kind: BookKind) {
  const L = bookList(kind);
  return [L.filter((x) => known(P, kind, x.id)).length, L.length];
}
/** what each part of the book pays at half and all */
export const BOOK_PAY: Record<BookKind, [number, number, string]> = {
  b: [80, 200, '识遍百兽'],
  f: [60, 200, '百鱼通'],
  p: [200, 600, '踏遍山河'],
  t: [300, 1200, '博古通今'],
  w: [200, 600, '四时游人'],
};
export const EXPLORE_PAY: [number, number, string?][] = [
  [0.25, 150],
  [0.5, 300, '行脚四方'],
  [0.75, 600],
  [1, 1500, '天下行走'],
];
/** something new for the book: a toast, and the book's rewards when a part is half or all done */
export function note(s: Sim, kind: BookKind, id: string, quiet = false) {
  const P = s.progress, E = ex(P), key = kind + ':' + id;
  if (E.seen[key]) return false;
  E.seen[key] = s.clock.day + 1;
  const item = bookList(kind).find((x) => x.id === id);
  if (!quiet && item) s.toast(`图鉴 · ${BOOK_NAME[kind]}：${item.name}（N 打开图鉴）`);
  const [n, all] = bookCount(P, kind);
  const [half, full, title] = BOOK_PAY[kind];
  if (n * 2 >= all && !E.rw[kind + 'half']) {
    E.rw[kind + 'half'] = 1;
    earn(s, half, `图鉴 · ${BOOK_NAME[kind]}收了一半，得 ${half} 文`);
  }
  if (n >= all && !E.rw[kind + 'all']) {
    E.rw[kind + 'all'] = 1;
    earn(s, full, `图鉴 · ${BOOK_NAME[kind]}收全了！得 ${full} 文`);
    addTitle(s, title);
  }
  save(P);
  return true;
}

// ---------------------------------------------------------------- the sim's side
interface ExState {
  bits: Uint8Array | null;
  dirty: boolean;
  t: number;
  last: [number, number];
  saveT: number;
  /** a wonder being looked at (its card shown once) */
  wonder: string;
}
const S = (s: Sim): ExState => ((s as any).exs ??= { bits: null, dirty: false, t: 0, last: [1e9, 1e9], saveT: 0, wonder: '' });
export const REVEAL_R = 110;
export const VIEW_R = 480;
/** once: an old save that had walked the old map gets its fog lifted there */
export function initExplore(s: Sim) {
  const P = s.progress, E = ex(P);
  if (E.fog) return;
  reveal(s, 0, 0, 200);
  // players already into 第六章 have walked the old map
  if ((P.quest?.idx ?? 0) >= 86 || (P.level ?? 1) >= 30) reveal(s, 0, 0, INNER_R - 20);
  packFog(s);
}
export function stepExplore(s: Sim, dt: number) {
  const st = S(s), P = s.progress, p = s.player;
  if (!s.progress.chosen) return;
  if (!ex(P).fog) initExplore(s);
  if (s.indoor >= 0) return;
  st.t -= dt;
  if (st.t > 0) return;
  st.t = 0.5;
  const [x, , z] = p.pos;
  // the fog lifts round you
  if (Math.hypot(x - st.last[0], z - st.last[1]) > 12) {
    st.last = [x, z];
    const before = st.dirty;
    reveal(s, x, z, REVEAL_R);
    if (st.dirty && !before) payExplore(s);
  }
  const E = ex(P), PL = placed();
  // places
  for (const site of PL.sites) {
    if (E.seen['p:' + site.id] || Math.hypot(x - site.x, z - site.z) > site.r) continue;
    note(s, 'p', site.id, true);
    s.toast(`发现：${site.name}${site.kind === 'view' ? '（登高望远，四周的地图都亮了）' : site.kind === 'cave' ? '（洞里好像有东西）' : ''}`);
    if (site.zone !== 'mid') addRep(s, site.zone, site.kind === 'town' ? 10 : site.kind === 'view' || site.kind === 'cave' ? 6 : 4);
    if (site.kind === 'view') {
      reveal(s, site.x, site.z, VIEW_R);
      giveXp(s, 150 + 10 * P.level);
      payExplore(s);
    } else giveXp(s, site.kind === 'town' ? 120 : 60);
  }
  // beasts within sight
  for (const a of s.animals) {
    if ((a as any).mine || (a as any).away || (a as any).dead || a.y < -500) continue;
    if (E.seen['b:' + a.kind]) continue;
    if (Math.hypot(a.x - x, a.z - z) < 22) note(s, 'b', a.kind);
  }
  // wonders: at their place, in their hour
  for (const w of PL.wonders) {
    if (Math.hypot(x - w.x, z - w.z) > w.r || !wonderNow(s, w)) continue;
    if (!E.seen['w:' + w.id]) {
      note(s, 'w', w.id, true);
      s.pushNote?.({ title: `奇景 · ${w.name}`, text: w.text });
      s.chron(`你在${ZONE_NAME[w.zone]}看见了${w.name}。`);
      if (w.zone !== 'mid') addRep(s, w.zone, 15);
      giveXp(s, 300 + 15 * P.level);
    }
  }
  // keep the fog in the save now and then
  if (st.dirty && (st.saveT -= 0.5) <= 0) {
    st.saveT = 8;
    st.dirty = false;
    packFog(s);
    save(P);
  }
}
function payExplore(s: Sim) {
  const E = ex(s.progress), f = explored(s);
  for (const [at, coins, title] of EXPLORE_PAY) {
    const key = 'ex' + at;
    if (f >= at - 1e-6 && !E.rw[key]) {
      E.rw[key] = 1;
      earn(s, coins, `走过的地方已有天下的 ${Math.round(at * 100)}%，得 ${coins} 文`);
      if (title) addTitle(s, title);
    }
  }
}
/** a chest within reach (to open with F), or null */
export function chestNear(s: Sim): Chest | null {
  if (s.indoor >= 0) return null;
  const E = ex(s.progress), [x, , z] = s.player.pos;
  for (const c of placed().chests) if (!E.seen['c:' + c.id] && Math.hypot(c.x - x, c.z - z) < 2.4) return c;
  return null;
}
export function openChest(s: Sim, c: Chest) {
  const P = s.progress, E = ex(P);
  if (E.seen['c:' + c.id]) return;
  E.seen['c:' + c.id] = s.clock.day + 1;
  const deep = c.cave !== undefined;
  const lv = c.zone === 'mid' ? 1 : 2;
  earn(s, Math.round((deep ? 160 : 70) * lv + Math.random() * 40));
  const els = ZONE_EL[c.zone];
  const el = els[Math.floor(Math.random() * els.length)];
  giveMats(s, [[`${el}_c`, deep ? 3 : 2], ...(deep || lv > 1 ? [[`${el}_r`, 1] as [string, number]] : [])]);
  note(s, 't', c.curio, true);
  // 拾荒: a weapon in it now and then (forge.ts), better in the far lands and the hidden caves
  if (Math.random() < (deep ? 0.7 : 0.45)) scavWeapon(s, deep || lv > 1 ? 2 : 1);
  if (c.zone !== 'mid') addRep(s, c.zone, deep ? 10 : 5);
  s.toast(`打开了箱子：得到宝物「${curioName(c.curio)}」（N 图鉴）`);
  s.chron(`你在${ZONE_NAME[c.zone]}${deep ? '的秘洞里' : '的荒野里'}找到了${curioName(c.curio)}。`);
  save(P);
}
/** fish caught go in the book (play.ts landFish) */
export const noteFish = (s: Sim, id: string) => note(s, 'f', id);
export { ROADS };
