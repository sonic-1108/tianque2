// 四方: the lands beyond the old map's mountains (owner: the map was run through and too small; 4 km now, four lands
// round the old 2 km middle). North 北境 (the steppe past the frontier pass), west 西域 (desert, oasis, a dead city),
// south 南疆 (hot hills, karst peaks, a river and a swamp), east 东海 (the coast, a fishing port, headlands, islets).
// The corners: snow peaks in the north west, a dry range in the south west, the sea round both eastern ones.
// Only the shape of the land and where things are: the terrain (world.ts) asks `outerLand`, the content is in
// regions.ts. A leaf (layout and noise only), so foes, places and the terrain can all use it.
import { INNER_R, WORLD_R, roadPoint, ROAD_LEN } from './layout';
import { noise } from './noise';

export type Region = 'north' | 'west' | 'south' | 'east';
export const REGION_NAME: Record<Region, string> = { north: '北境', west: '西域', south: '南疆', east: '东海' };

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---------------------------------------------------------------- where things are
/** the four towns (levelled pads) */
export const TOWNS = {
  /** 敕勒川: the herders' yurt town on the steppe */
  north: { name: '敕勒川', x: 60, z: -1450, pad: 72 },
  /** 月泉镇: the oasis town by its crescent spring */
  west: { name: '月泉镇', x: -1480, z: 380, pad: 70 },
  /** 银溪寨: stilt houses on the hill above the 银溪 */
  south: { name: '银溪寨', x: -160, z: 1460, pad: 62 },
  /** 望潮镇: the fishing port on its bay */
  east: { name: '望潮镇', x: 1470, z: 60, pad: 70 },
} as const;
/** the frontier pass on the north road, and the wall either side of it along the ridge */
export const PASS = { x: -46, z: -1130, wallZ: -1130 };
/** the crescent spring west of 月泉镇 (centre of the outer circle, its radius; the inner circle cut out of it) */
export const CRESCENT = { x: -1585, z: 395, r: 62, cx: -1556, cz: 380, cr: 50 };
/** 白狼湖, the steppe's lake */
export const LAKE = { x: 520, z: -1650, r: 125 };
/** 流沙故城: the dead city at the end of the desert road north */
export const DEAD_CITY = { x: -1610, z: -640, r: 95 };
/** the swamp south west of 银溪寨 (瘴气: slow, poison, mist) */
export const SWAMP = { x: -560, z: 1720, r: 210 };
/** 雅丹: wind-cut clay ridges west of the oasis */
export const YARDANG = { x: -1740, z: 40, r: 260 };
/** the headlands on the east coast: 望海楼 on the first, the pirates' fort 鲸王寨 on the second */
export const HEADLANDS = [
  { x: 1690, z: -320, r: 95, out: 110, name: '望海岬' },
  { x: 1730, z: -900, r: 120, out: 160, name: '鲸背岬' },
];
/** islets off the east coast */
export const ISLES: { x: number; z: number; r: number; h: number }[] = [
  { x: 1850, z: 220, r: 38, h: 9 },
  { x: 1890, z: -560, r: 26, h: 14 },
  { x: 1810, z: 520, r: 22, h: 6 },
  { x: 1930, z: 820, r: 45, h: 18 },
];

// ---------------------------------------------------------------- roads
const end = (k: number): [number, number] => roadPoint(k, ROAD_LEN);
/** waypoints of each road beyond the old map (the four spokes out through the passes, then the roads of each land and
 * the coast road joining them round) */
const ROUTES: { name: string; pts: [number, number][] }[] = [
  // the spokes (from the old roads' ends, through the mountains)
  { name: '北境道', pts: [end(5), [-46, -1000], [PASS.x, PASS.z], [-20, -1260], [TOWNS.north.x, TOWNS.north.z]] },
  { name: '西域道', pts: [end(3), [-1000, 455], [-1160, 440], [-1330, 410], [TOWNS.west.x, TOWNS.west.z]] },
  { name: '南疆道', pts: [end(2), [-312, 1005], [-285, 1170], [-225, 1320], [TOWNS.south.x, TOWNS.south.z]] },
  { name: '东海道', pts: [end(0), [1005, -22], [1150, 5], [1310, 40], [TOWNS.east.x, TOWNS.east.z]] },
  // 北境: east past the lake to the coast, west to the wolf banners under the snow peaks
  { name: '北境东道', pts: [[TOWNS.north.x, TOWNS.north.z], [330, -1490], [640, -1480], [920, -1430], [1130, -1440], [1310, -1390]] },
  { name: '北境西道', pts: [[TOWNS.north.x, TOWNS.north.z], [-240, -1500], [-520, -1560], [-760, -1610], [-900, -1630]] },
  // 西域: north to the dead city, south to the dry range
  { name: '沙州北道', pts: [[TOWNS.west.x, TOWNS.west.z], [-1515, 120], [-1560, -170], [-1590, -420], [DEAD_CITY.x, DEAD_CITY.z + 70]] },
  { name: '沙州南道', pts: [[TOWNS.west.x, TOWNS.west.z], [-1455, 650], [-1395, 930], [-1290, 1150], [-1120, 1300]] },
  // 南疆: west through the hills to the dry range, east to the coast; south over the river into the swamp
  { name: '苗岭西道', pts: [[TOWNS.south.x, TOWNS.south.z], [-430, 1420], [-720, 1380], [-950, 1340], [-1120, 1300]] },
  { name: '苗岭东道', pts: [[TOWNS.south.x, TOWNS.south.z], [140, 1520], [440, 1560], [760, 1530], [1050, 1430], [1240, 1260]] },
  { name: '瘴林小路', pts: [[TOWNS.south.x - 10, TOWNS.south.z + 40], [-200, 1585], [-300, 1680], [-440, 1760], [-560, 1800]] },
  // 东海: the coast road north to the steppe and south to the hills
  { name: '海道北', pts: [[TOWNS.east.x, TOWNS.east.z], [1500, -230], [1475, -540], [1440, -840], [1390, -1130], [1310, -1390]] },
  { name: '海道南', pts: [[TOWNS.east.x, TOWNS.east.z], [1475, 350], [1450, 650], [1405, 950], [1240, 1260]] },
  // spurs: the headland fort, the watch tower
  { name: '鲸背小路', pts: [[1440, -840], [1560, -880], [1660, -900]] },
  { name: '望海小路', pts: [[1500, -230], [1590, -290], [1650, -320]] },
];
/** Catmull-Rom through the waypoints, every ~8 m */
function spline(pts: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 8));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
export const OUTER_ROADS: { name: string; pts: [number, number][] }[] = ROUTES.map((r) => ({ name: r.name, pts: spline(r.pts) }));

// ---------------------------------------------------------------- rivers (half width grows toward the sea)
export interface River {
  name: string;
  pts: [number, number][];
  w0: number;
  w1: number;
}
export const RIVERS: River[] = [
  // the old map's north east river, on through the rim and across the steppe to the sea
  { name: '白狼河', pts: spline([[800, -820], [835, -900], [880, -1000], [945, -1120], [1050, -1240], [1200, -1330], [1380, -1400], [1570, -1470], [1760, -1510], [1990, -1540]]), w0: 8, w1: 16 },
  // the old map's south east river, out to the sea
  { name: '清河', pts: spline([[818, 836], [855, 905], [900, 1000], [985, 1095], [1100, 1170], [1250, 1220], [1430, 1290], [1610, 1335], [1800, 1355], [1990, 1365]]), w0: 8, w1: 17 },
  // 银溪: from the dry range east through the hills past 银溪寨 to the sea
  { name: '银溪', pts: spline([[-1150, 1560], [-900, 1530], [-650, 1570], [-420, 1555], [-215, 1560], [40, 1625], [330, 1680], [640, 1660], [900, 1600], [1110, 1530], [1300, 1480], [1560, 1500], [1990, 1520]]), w0: 6, w1: 15 },
];

// ---------------------------------------------------------------- the coast
/** where the shore is: its x at a given z (east of it is the sea) */
export function coastX(z: number) {
  let x = 1650 + noise(z * 0.0024 + 3.3, 1.7) * 55 + noise(z * 0.011 + 7.1, 4.4) * 18;
  // the bay 望潮镇 sits on
  x -= 70 * Math.exp(-(((z - TOWNS.east.z) / 150) ** 2));
  for (const h of HEADLANDS) x += h.out * Math.exp(-(((z - h.z) / h.r) ** 2));
  return x;
}

// ---------------------------------------------------------------- distance to polylines on a coarse grid (built once)
const OG = 8;
const ON = Math.ceil((WORLD_R * 2) / OG) + 1;
function distGrid(lines: [number, number][][], reach: number) {
  const d = new Float32Array(ON * ON).fill(999);
  const along = new Int16Array(ON * ON).fill(-1); // which line
  const tt = new Float32Array(ON * ON); // how far along it (0..1)
  lines.forEach((pts, li) => {
    let acc = 0;
    const total = pts.slice(1).reduce((s, p, k) => s + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0);
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k];
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, Ls = Math.sqrt(L);
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + WORLD_R) / OG)), i1 = Math.min(ON - 1, Math.ceil((Math.max(ax, bx) + reach + WORLD_R) / OG));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach + WORLD_R) / OG)), j1 = Math.min(ON - 1, Math.ceil((Math.max(az, bz) + reach + WORLD_R) / OG));
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const x = i * OG - WORLD_R, z = j * OG - WORLD_R;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
          const e = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
          const q = i * ON + j;
          if (e < d[q]) {
            d[q] = e;
            along[q] = li;
            tt[q] = (acc + t * Ls) / total;
          }
        }
      acc += Ls;
    }
  });
  return { d, along, tt };
}
let RIV: ReturnType<typeof distGrid> | null = null;
const rivGrid = () => (RIV ??= distGrid(RIVERS.map((r) => r.pts), 90));
function bil(a: Float32Array, x: number, z: number) {
  const fx = Math.min(ON - 1.001, Math.max(0, (x + WORLD_R) / OG)), fz = Math.min(ON - 1.001, Math.max(0, (z + WORLD_R) / OG));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const A = a[i * ON + j], B = a[(i + 1) * ON + j], C = a[i * ON + j + 1], D = a[(i + 1) * ON + j + 1];
  if (A > 900 || B > 900 || C > 900 || D > 900) return 999; // (past the grid's reach: far)
  return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v;
}
/** how far into a river (> 0 inside its banks: metres from the bank inward; < 0 outside), and its line */
export function riverAt(x: number, z: number) {
  const g = rivGrid();
  const fx = Math.min(ON - 1, Math.max(0, Math.round((x + WORLD_R) / OG))), fz = Math.min(ON - 1, Math.max(0, Math.round((z + WORLD_R) / OG)));
  const q = fx * ON + fz, li = g.along[q];
  if (li < 0) return { into: -999, river: -1, t: 0 };
  const r = RIVERS[li], t = g.tt[q];
  const w = r.w0 + (r.w1 - r.w0) * t + noise(x * 0.02, z * 0.02) * 2;
  return { into: w - bil(g.d, x, z), river: li, t };
}

// ---------------------------------------------------------------- the lands
/** how much each land owns a point: soft weights east, west, south, north (they meet along the diagonals) */
export function landWeights(x: number, z: number): [number, number, number, number] {
  const T = 170;
  const m = Math.max(x, -x, z, -z);
  const e = Math.exp((x - m) / T), w = Math.exp((-x - m) / T), s = Math.exp((z - m) / T), n = Math.exp((-z - m) / T);
  const k = 1 / (e + w + s + n);
  return [e * k, w * k, s * k, n * k];
}
export function regionAt(x: number, z: number): Region | null {
  if (Math.max(Math.abs(x), Math.abs(z)) < INNER_R) return null;
  const [e, w, s, n] = landWeights(x, z);
  const m = Math.max(e, w, s, n);
  return m === e ? 'east' : m === w ? 'west' : m === s ? 'south' : 'north';
}
/** ridged noise, 0..1 with sharp crests */
function ridged(x: number, z: number, f: number, oct: number, seed: number) {
  let r = 0, amp = 1, ws = 0;
  for (let o = 0; o < oct; o++) {
    const n = 1 - Math.abs(noise(x * f + o * 17 + seed, z * f - o * 31 - seed));
    r += n * n * amp;
    ws += amp;
    amp *= 0.5;
    f *= 2.07;
  }
  return r / ws;
}
const WATER_Y = -2; // (world.ts WATER_Y)
/** the steppe: long low swells, a lake */
function steppe(x: number, z: number) {
  const swell = noise(x * 0.0011 + 11, z * 0.0011) * 15 + noise(x * 0.0026 - 4, z * 0.0026 + 8) * 9 + noise(x * 0.0042, z * 0.0042 + 5) * 4.5 + noise(x * 0.02, z * 0.02) * 0.9;
  // low stony ridges here and there
  const ridge = Math.max(0, ridged(x, z, 0.0035, 3, 41) - 0.62) * 70 * smooth(0.1, 0.5, noise(x * 0.0017 - 30, z * 0.0017));
  // (never below the water: the steppe's only water is its lake and the river)
  return Math.max(WATER_Y + 2.2 + noise(x * 0.01, z * 0.01) * 0.8, 10 + swell + ridge);
}
/** the desert floor (gobi) under its dunes */
function desertBase(x: number, z: number) {
  return 13 + noise(x * 0.0014 - 21, z * 0.0014) * 8 + noise(x * 0.009, z * 0.009) * 1.2;
}
/** dunes: crests running north to south across the west wind, in fields; and the yardang clay ridges */
function dunes(x: number, z: number) {
  const field = smooth(-0.15, 0.3, noise(x * 0.0019 + 50, z * 0.0019 - 13));
  const u = x + noise(x * 0.004, z * 0.004) * 60;
  const big = Math.pow(1 - Math.abs(noise(u * 0.011, z * 0.0028 + 3)), 3) * 20;
  const small = Math.pow(1 - Math.abs(noise(u * 0.034 + 9, z * 0.009)), 2) * 3.5;
  let h = (big + small) * field + noise(x * 0.06, z * 0.03) * 0.25;
  const dy = Math.hypot(x - YARDANG.x, z - YARDANG.z);
  if (dy < YARDANG.r + 40) {
    const k = 1 - smooth(YARDANG.r - 60, YARDANG.r + 40, dy);
    const ridge = smooth(0.46, 0.53, noise(x * 0.0055 + 3, z * 0.019 - 8) * 0.5 + 0.5 + noise(x * 0.03, z * 0.03) * 0.04);
    h = h * (1 - k) + ridge * (9 + noise(x * 0.01, z * 0.01) * 4) * k;
  }
  return h;
}
/** the south's hills: rounded, wooded, cut by valleys */
function hillsBase(x: number, z: number) {
  return Math.max(WATER_Y + 1.8, 12 + noise(x * 0.0021 + 7, z * 0.0021 - 3) * 13 + noise(x * 0.0075, z * 0.0075 + 2) * 4.5 + noise(x * 0.025, z * 0.025) * 0.8);
}
/** karst peaks: steep tall towers standing in clusters (峰林) about the south's valleys, some joined in pairs */
function karst(x: number, z: number) {
  const C = 75;
  const ci = Math.floor(x / C), cj = Math.floor(z / C);
  let h = 0;
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const i = ci + a, j = cj + b;
      const cl = noise(i * C * 0.0032 + 17, j * C * 0.0032 - 9);
      if (hash(i * 3.1, j * 7.7) > smooth(-0.05, 0.45, cl) * 0.8) continue;
      for (let m = 0; m < (hash(i, j * 2.3) < 0.35 ? 2 : 1); m++) {
        const px = (i + 0.15 + hash(i + m * 7, j) * 0.7) * C, pz = (j + 0.15 + hash(j * 1.3, i + m * 5) * 0.7) * C;
        const R = 13 + hash(i * 5.3 + m, j) * 26, H = (26 + hash(i, j * 9.1 + m) * 60) * (0.6 + 0.5 * smooth(0, 0.5, cl));
        const d = Math.hypot(x - px, z - pz) + noise(x * 0.045 + m, z * 0.045) * R * 0.25;
        if (d > R * 1.3) continue;
        const t = Math.min(1, d / R);
        const prof = Math.pow(Math.cos(t * Math.PI * 0.5), 0.5) * (1 - smooth(1, 1.3, d / R));
        h = Math.max(h, H * prof + (ridged(x, z, 0.06, 2, i) - 0.5) * 7 * prof);
      }
    }
  return h;
}
/** mountains (the world's rim, the corners): ridged, height H */
function mountains(x: number, z: number, H: number, seed: number) {
  const wx = x + noise(x * 0.002 + seed, z * 0.002) * 120, wz = z + noise(x * 0.002, z * 0.002 + seed) * 120;
  const r = ridged(wx, wz, 0.0026, 5, seed);
  return Math.max(0, r - 0.3) * H * 1.7 + noise(x * 0.004 + seed, z * 0.004) * 12;
}

/** the land at a point outside the old map (and in the band where they meet), roads, rivers and all (only the towns
 * and dens are levelled after, in world.ts), and what the ground is made of there */
export interface OuterLand {
  h: number;
  /** a level the roads are laid at (the land without its dunes, peaks and crags) */
  floor: number;
  /** sand (desert), lush (the south's hills), steppe grass, beach / shore (0..1 each) */
  sand: number;
  lush: number;
  steppe: number;
  beach: number;
}
/** pd: how far to the nearest road (world.ts pathDist) */
export function outerLand(x: number, z: number, pd: number): OuterLand {
  const [we, ww, ws, wn] = landWeights(x, z);
  const E = 0.002;
  let h = 0, floor = 0;
  // each land's ground, weighted (a land with no say here isn't worked out)
  if (wn > E) {
    const st = steppe(x, z);
    h += wn * st;
    floor += wn * st;
  }
  if (ww > E) {
    const db = desertBase(x, z);
    h += ww * (db + dunes(x, z) * smooth(4, 30, pd));
    floor += ww * db;
  }
  if (ws > E) {
    const hb = hillsBase(x, z);
    h += ws * (hb + (ws > 0.25 ? karst(x, z) * smooth(0.25, 0.6, ws) * smooth(30, 80, pd) : 0));
    floor += ws * hb;
  }
  const cx = coastX(z), cd = cx - x; // + inland, - out at sea
  if (we > E) {
    const el = Math.max(WATER_Y + 2, 7 + noise(x * 0.002 + 40, z * 0.002) * 7 + noise(x * 0.008, z * 0.008) * 2.5);
    h += we * el;
    floor += we * el;
  }
  // the corners: snow peaks in the north west, a dry range in the south west
  const nw = smooth(-1020, -1250, x) * smooth(-1020, -1250, z);
  const sw = smooth(-1050, -1280, x) * smooth(1050, 1280, z);
  if (nw > 0) h += mountains(x, z, 190, 77) * nw;
  if (sw > 0) h += mountains(x, z, 110, 31) * sw;
  // the world's rim: mountains along the land's edges (the sea runs open to the horizon)
  const rim = smooth(WORLD_R - 170, WORLD_R - 20, Math.max(-x, x < cx - 150 ? Math.abs(z) : 0));
  if (rim > 0) h += rim * (60 + mountains(x, z, 120, 5));
  // the sea: beaches, and the headlands dropping sheer
  let beach = 0;
  if (cd < 160) {
    let cliff = 0;
    for (const hd of HEADLANDS) cliff = Math.max(cliff, Math.exp(-(((z - hd.z) / (hd.r * 0.75)) ** 2)));
    const ck = smooth(0.25, 0.5, cliff);
    const shoreW = 45 + (9 - 45) * ck;
    const toLand = smooth(shoreW, shoreW + 70, cd);
    const prof = toLand + (smooth(2, 12, cd) - toLand) * ck;
    const beachH = WATER_Y + 0.25 + Math.max(0, cd) * 0.05;
    const sea = WATER_Y - 0.6 - Math.min(24, Math.max(0, -cd) * 0.13);
    h = cd < 0 ? sea + (beachH - sea) * smooth(-14, 0, cd) : beachH + (h - beachH) * prof;
    floor = Math.max(WATER_Y + 1.2, floor * toLand + (WATER_Y + 1.2) * (1 - toLand));
    beach = cd < 0 ? 1 : (1 - prof) * (1 - ck * 0.8);
    for (const s of ISLES) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d > s.r * 2) continue;
      const a = Math.atan2(z - s.z, x - s.x);
      const R = s.r * (0.75 + 0.3 * noise(Math.cos(a) * 1.3 + s.x, Math.sin(a) * 1.3) + 0.15 * noise(Math.cos(a) * 3.1, Math.sin(a) * 3.1 + s.z));
      h = Math.max(h, s.h * Math.pow(Math.max(0, 1 - d / R), 0.55) + (WATER_Y - 3) * smooth(R * 0.8, R * 1.6, d) + (ridged(x, z, 0.05, 2, 3) - 0.5) * 4 * (1 - smooth(0, R, d)));
    }
  }
  // the steppe's lake, the oasis's crescent spring, the swamp's pools
  {
    const d = Math.hypot(x - LAKE.x, z - LAKE.z) + noise(x * 0.012, z * 0.012) * 26;
    if (d < LAKE.r + 80) {
      const bed = WATER_Y - 2.2 - Math.max(0, LAKE.r - d) * 0.05;
      h += (bed - h) * (1 - smooth(LAKE.r - 10, LAKE.r + 30, d));
    }
    const c1 = Math.hypot(x - CRESCENT.x, z - CRESCENT.z), c2 = Math.hypot(x - CRESCENT.cx, z - CRESCENT.cz);
    const inC = Math.min(CRESCENT.r - c1, c2 - CRESCENT.cr); // > 0 inside the crescent
    if (c1 < CRESCENT.r + 150) {
      // the hollow the spring lies in (the dunes kept back from it), then the water
      const bowl = 1 - smooth(20, 140, c1 - CRESCENT.r);
      const base = desertBase(x, z) - 4;
      h += (base - h) * bowl * 0.9;
      h += (WATER_Y - 1.6 - h) * smooth(-3, 6, inC);
    }
    const ds = Math.hypot(x - SWAMP.x, z - SWAMP.z) + noise(x * 0.01, z * 0.01) * 40;
    if (ds < SWAMP.r + 60) {
      const k = 1 - smooth(SWAMP.r - 50, SWAMP.r + 60, ds);
      const pools = noise(x * 0.022 + 4, z * 0.022 - 9) + noise(x * 0.07, z * 0.07) * 0.25;
      const flat = WATER_Y + 0.35 - smooth(-0.05, 0.12, pools) * 1.5;
      h += (flat - h) * k;
      floor += (WATER_Y + 0.6 - floor) * k;
    }
  }
  // roads: cut down (or built up) to their bed, which comes down gently to the rivers they ford
  const rv = riverAt(x, z);
  if (rv.into > -85) floor += (Math.min(floor, WATER_Y + 1 + Math.max(0, -rv.into) * 0.12) - floor) * smooth(-85, -50, rv.into);
  const trail = 1 - smooth(6, 34, pd);
  if (trail > 0) h += (Math.max(floor + 1, WATER_Y + 0.8) - h) * trail * 0.96;
  // the rivers: a channel with low banks; where a road crosses it's a ford you wade
  {
    const r = rv;
    if (r.into > -40) {
      h += (Math.min(h, WATER_Y + 0.7) - h) * smooth(-30, -2, r.into) * 0.85 * (1 - trail);
      const wm = smooth(-6, 3, r.into);
      const w = smooth(0.08, 0.55, wm) * (1 - trail) + smooth(0.02, 0.98, wm) * trail;
      h += (Math.min(h, WATER_Y - 2.6 - Math.min(1.5, Math.max(0, r.into) * 0.15) * (1 - trail) + 2.15 * trail) - h) * w;
    }
  }
  // what the ground is made of (fading in from the old map's edge)
  const out = smooth(INNER_R - 10, INNER_R + 90, Math.max(Math.abs(x), Math.abs(z)));
  const hi = smooth(60, 110, h);
  return {
    h,
    floor,
    sand: ww * out * (1 - nw) * (1 - sw * 0.5) * (1 - hi * 0.7),
    lush: ws * out * (1 - sw * 0.7) * (1 - beach),
    steppe: wn * out * (1 - nw) * (1 - hi),
    beach: Math.min(1, beach) * out,
  };
}

/** the old map's rim of mountains (inside it as it always was), carried on outside as a real range: wide here and narrow
 * there, peaks and saddles, spurs running out into the lands beyond, so they begin behind a range and not a wall */
export function seamRange(x: number, z: number) {
  const e = Math.max(Math.abs(x), Math.abs(z));
  if (e < INNER_R - 75 || e > INNER_R + 330) return 0;
  // along the edge: which side, and how far along it (for the range's own variation)
  const along = Math.abs(x) > Math.abs(z) ? z + (x > 0 ? 5000 : 9000) : x + (z > 0 ? 13000 : 17000);
  // the crest broken into peaks and saddles (the inner face below it as it was)
  const peaks = (ridged(x, z, 0.011, 3, 29) - 0.45) * 60 * smooth(INNER_R - 30, INNER_R, e);
  const inside = 150 * smooth(INNER_R - 70, INNER_R + 10, e) + peaks;
  if (e <= INNER_R) return inside;
  const width = 150 + noise(along * 0.004, 3.1) * 70 + noise(along * 0.013, 8.2) * 35;
  const fall = 1 - smooth(INNER_R + 20, INNER_R + width, e + noise(x * 0.012, z * 0.012) * 45);
  const crest = 0.55 + 0.5 * noise(along * 0.006 + 2.2, 0.7) + 0.25 * noise(along * 0.02, 5.5);
  const rug = ridged(x, z, 0.0075, 4, 13);
  const h = 150 * Math.max(0.25, Math.min(1.25, crest)) * (0.55 + 0.6 * rug) * fall;
  // the inner face stays as it was (the old map looks the same from inside)
  return inside + (h - inside) * smooth(INNER_R, INNER_R + 25, e);
}

/** frozen in deep winter: the old map's rivers and the north's water (never the sea, the desert or the south) */
export function freezes(x: number, z: number) {
  if (Math.max(Math.abs(x), Math.abs(z)) < INNER_R) return true;
  return z < -1080 && x < coastX(z) - 40;
}

// ---------------------------------------------------------------- placing things
/** a point t of the way along a road (by its samples), and the way it runs there */
export function alongRoad(name: string, t: number) {
  const p = OUTER_ROADS.find((r) => r.name === name)!.pts, i = Math.min(p.length - 2, Math.max(0, Math.floor(t * (p.length - 1))));
  const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz) || 1;
  return { x: p[i][0], z: p[i][1], ux: dx / l, uz: dz / l };
}
/** wet out there (a river, the sea, the lake, the spring, the swamp's middle) */
export function wetOuter(x: number, z: number, pad = 0) {
  if (riverAt(x, z).into > -14 - pad || x > coastX(z) - 30 - pad) return true;
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 40 + pad) return true;
  if (Math.hypot(x - CRESCENT.x, z - CRESCENT.z) < CRESCENT.r + 20 + pad) return true;
  return false;
}
