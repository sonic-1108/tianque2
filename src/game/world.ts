// The big map: 2 km square, laid out by the owner's Gemini maps (src/game/mapdata.ts): mountains and snow in the west,
// rivers and plains in the east, the village in the middle; noise adds the ridges and cliffs. Height is a pure function, so the sim, the renderer and the camera
// all agree on where the ground is. Slopes steeper than MAX_SLOPE can't be walked up (the mountains are walls).
import {sacredLand,sacredSolids} from './celestials';
import {carveEast, scenerySolids, reserved, eastGrove} from './jiangnan';
import { carveCourt, festivalSolids, gardens } from './lanternCourt';
import { reel, carveSkyTrail, inHighlands, skyBridge, tower, stations } from './skytrail';
import { carveFalls, bridge, bells, grove, trailDist, CX as FALLS_X } from './falls';
import { STELE, TOWER } from './endLayout';
import { DENS, DEN_R } from './foes';
import { INNER_R, ROADS, nearTq, TQ_POS, TQ_ROT, TQ_TOP, tqWorld, TQ_Y, VILLAGE_R, WORLD_R, TQ_ROAD, GD_ARCH_R, GD_PAV, GD_PAV_R, onGudao, roadFrame, roadPoint } from './layout';
import { SUM_CLIMB, SUM_Y, canyonCrystals, climbStep, sumAt, BASIN, CAVE, PADS, PEAK_SLOPE, ROAD_EASE, ROAD_HALF, SNOW_BOX, SNOW_PARTS, SNOW_ROAD, SUMMIT_H, SUMMIT_PATH, SUMMIT_TOP, inSnowBox, nearOnLine, padById } from './snowmap';
import { mapBig, mapRough, mapSnow, mapWater } from './mapsample';
import { FISH_SPOT, IN_TOWN, PLACES, PLACE_PARTS, innHouses, nearPlace, placeAt } from './places';
import { ROOM_Y, roomSolids } from './interiors';
import { LAIRS, lairDoorAt, lairDoorParts } from './lairs';
import { DEN_SOLIDS, MILL_FILE, PROP_DIMS, STALLS, TEAHOUSE, fit, modelPoint } from './props';
import { GATE_A, GATE_HALF, WALL_R, GATE_TOWERS, HOME, HOME_D, HOME_W, VILLAGE_PROPS, WALL_RUNS } from './village';
import { BOARDS, COURT_PIECES, CT_PAD, CT_POS, CT_ROT, CT_Y, ctWorld, nearCourt } from './court';
import { DRESS_SOLIDS } from './dress';
import { OUTER_ROADS, TOWNS, outerLand, seamRange } from './outer';
import { BRIDGE, OUTER_LAMPS, OUTER_PIECES, OUTER_SOLIDS } from './regions';
export { WORLD_R, VILLAGE_R, INNER_R } from './layout';

export const WATER_Y = -2; // lakes fill the ground below this
/** the river frozen over in deep winter (jianghu.ts steps it): on, you walk on the water's surface; amt eases the look */
export const ICE = { on: false, amt: 0 };
export const SNOW_Y = 95;
export const MAX_SLOPE = 1.25; // rise per metre a body can walk up (about 51 degrees)

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

import { noise } from './noise';
import OCC from './propocc.json';
export { noise } from './noise';

/** the raw mountains: rolling ground plus ridged peaks that grow taller away from the village */
function mountains(x: number, z: number) {
  const r = Math.hypot(x, z);
  // a slow warp so ridges bend instead of running in rows
  const wx = x + noise(x * 0.002, z * 0.002) * 120;
  const wz = z + noise(x * 0.002 + 40, z * 0.002 + 40) * 120;
  const rolling = noise(wx * 0.004, wz * 0.004) * 14 + noise(wx * 0.012, wz * 0.012) * 4 + noise(wx * 0.05, wz * 0.05) * 0.8;
  // ridged peaks: 1 - |noise| folded into sharp crests
  let ridge = 0;
  let amp = 1;
  let f = 0.0028;
  let wsum = 0;
  for (let o = 0; o < 5; o++) {
    const n = 1 - Math.abs(noise(wx * f + o * 17, wz * f - o * 31));
    ridge += n * n * amp;
    wsum += amp;
    amp *= 0.5;
    f *= 2.1;
  }
  ridge /= wsum; // 0..1, crests near 1
  void r;
  const tall = 115; // the owner's map decides where they rise (see rawHeight)
  const ridgeH = Math.max(0, ridge - 0.42) * tall * 2.2;
  return rolling + ridgeH;
}

/** distance to the nearest road, precomputed on a 4 m grid out to 90 m (further than that is "far") */
const G = 4;
const GN = Math.ceil((WORLD_R * 2) / G) + 1;
const g2w = (i: number) => i * G - WORLD_R;
const ROAD_D = (() => {
  const d = new Float32Array(GN * GN).fill(999);
  const reach = 90;
  for (const road of [...ROADS, ...OUTER_ROADS.map((r) => r.pts)])
    for (let k = 1; k < road.length; k++) {
      const [ax, az] = road[k - 1];
      const [bx, bz] = road[k];
      const dx = bx - ax, dz = bz - az;
      const L = dx * dx + dz * dz;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + WORLD_R) / G));
      const i1 = Math.min(GN - 1, Math.ceil((Math.max(ax, bx) + reach + WORLD_R) / G));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - reach + WORLD_R) / G));
      const j1 = Math.min(GN - 1, Math.ceil((Math.max(az, bz) + reach + WORLD_R) / G));
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const x = g2w(i), z = g2w(j);
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
          const e = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
          const idx = i * GN + j;
          if (e < d[idx]) d[idx] = e;
        }
    }
  return d;
})();
function bilinear(grid: Float32Array, x: number, z: number) {
  const fx = Math.min(GN - 1.001, Math.max(0, (x + WORLD_R) / G));
  const fz = Math.min(GN - 1.001, Math.max(0, (z + WORLD_R) / G));
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = fx - i, v = fz - j;
  const a = grid[i * GN + j], b = grid[(i + 1) * GN + j], c = grid[i * GN + j + 1], d = grid[(i + 1) * GN + j + 1];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const pathDist = (x: number, z: number) => bilinear(ROAD_D, x, z);

const inOld = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < INNER_R - 40;
const CAMPS = DENS.filter((d) => !d.peak && inOld(d.x, d.z)).map((d) => [d.x, d.z] as [number, number]);
const OUTER_CAMPS = DENS.filter((d) => !d.peak && !inOld(d.x, d.z)).map((d) => [d.x, d.z] as [number, number]);

/** set by rawHeight: this point is open ground of 雪岭 or outside its layout (the pit filling starts from these) */
let snowSeed = true;
/** the old 2 km map's ground (inside INNER_R; its rim of mountains is seamRange, added in rawHeight) */
function innerRaw(x: number, z: number): number {
  const r = Math.hypot(x, z);
  // the owner's map: its broad shape, its rugged parts (mountains in the west, the rim) and its painted snow
  const rough = smooth(0.16, 0.55, mapRough(x, z));
  const floor = (mapBig(x, z) - 0.45) * 30 + noise(x * 0.004, z * 0.004) * 4 + noise(x * 0.02, z * 0.02) * 1;
  let h = Math.max(WATER_Y + 0.8, floor + rough * mountains(x, z) + mapSnow(x, z) * 45); // only the painted rivers hold water
  // trails: a road through the mountains is cut down near the floor
  const trail = 1 - smooth(6, 34, pathDist(x, z));
  h += (Math.max(floor + 1, WATER_Y + 0.8) - h) * trail * 0.96;
  // 雪岭: laid out by hand (snowmap.ts) instead of the raw ridges
  if (inSnowBox(x, z)) {
    const s = snowLand(x, z, h);
    h = s.h;
    snowSeed = s.w < 0.02 || s.open < 0;
  } else snowSeed = true;
  // the painted rivers
  // a road crossing a river becomes a shallow ford (you wade across instead of meeting a cliff): on the road the
  // bank is let down over a much wider stretch of the river's edge, so the way in is a walkable slope
  const wm = mapWater(x, z);
  const w = smooth(0.08, 0.55, wm) * (1 - trail) + smooth(0.02, 0.98, wm) * trail;
  h += (Math.min(h, WATER_Y - 2.6 + 2.15 * trail) - h) * w;
  // flat pads: the village, then each den (blended one after another, no seams)
  h += (1.5 - h) * (1 - smooth(VILLAGE_R, VILLAGE_R + 50, r));
  for (const [cx, cz] of CAMPS) {
    const dd = Math.hypot(x - cx, z - cz);
    if (dd > DEN_R + 40) continue;
    const f = 1 - smooth(DEN_R, DEN_R + 40, dd);
    h += (padHeight(cx, cz) - h) * f;
  }
  // the workshops and waystations stand on levelled yards
  for (const p of PLACES) {
    const dd = Math.hypot(x - p.x, z - p.z);
    if (dd > p.pad + 26 || !inOld(p.x, p.z)) continue;
    const ph = IN_TOWN(p.kind) ? 1.5 : padHeight(p.x, p.z);
    h += (ph - h) * (1 - smooth(p.pad, p.pad + 26, dd));
  }
  // 天阙: a mesa walled by cliffs; the road climbs to it along a ridge (the only way up)
  {
    const dd = Math.hypot(x - TQ_POS[0], z - TQ_POS[1]);
    if (dd < 260) {
      const mesa = TQ_Y * (1 - smooth(TQ_TOP, TQ_TOP + 22, dd)) + noise(x * 0.05, z * 0.05) * 1.5 * smooth(TQ_TOP, TQ_TOP + 10, dd);
      const ramp = TQ_Y * (1 - smooth(TQ_TOP - 4, 210, dd)); // the climb: steepest about 0.6
      const tr = 1 - smooth(5, 16, pathDist(x, z));
      h = Math.max(h, mesa, ramp * tr);
    }
    // 望阙台: a flat lookout beside the climb, level with the road there
    const dp = Math.hypot(x - GD_PAV[0], z - GD_PAV[1]);
    if (dp < 24) {
      const [rx, rz] = roadPoint(TQ_ROAD, GD_PAV_R);
      const top = TQ_Y * (1 - smooth(TQ_TOP - 4, 210, Math.hypot(rx - TQ_POS[0], rz - TQ_POS[1])));
      h = Math.max(h, top * (1 - smooth(9, 22, dp)) + (h * smooth(9, 22, dp)));
    }
  }
  // 永安城: the court's plain, levelled
  {
    const dd = Math.hypot(x - CT_POS[0], z - CT_POS[1]);
    if (dd < CT_PAD + 40) h += (CT_Y - h) * (1 - smooth(CT_PAD, CT_PAD + 40, dd));
  }
  return sacredLand(x,z,trail > 0.94 ? h : carveEast(x,z,carveCourt(x, z, carveSkyTrail(x, z, carveFalls(x, z, h)))));
}
/** what the ground is made of beyond the old map, kept per grid point while the heights are worked out (sand, lush,
 * steppe, beach: 0..255 each), for the ground's shader and the plants */
let biomeOut: [number, number, number, number] = [0, 0, 0, 0];
/** the four towns' levelled grounds */
const TOWN_PADS = Object.values(TOWNS).map((t) => ({ ...t, y: 0 }));
const OUTER_PLACES = PLACES.filter((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) >= INNER_R);
function rawHeight(x: number, z: number): number {
  const e = Math.max(Math.abs(x), Math.abs(z));
  const pd = pathDist(x, z);
  let h: number;
  biomeOut = [0, 0, 0, 0];
  if (e < INNER_R - 40) h = innerRaw(x, z);
  else {
    const o = outerLand(x, z, pd);
    biomeOut = [o.sand, o.lush, o.steppe, o.beach];
    if (e > INNER_R + 40) {
      h = o.h;
      snowSeed = true;
    } else {
      const hi = innerRaw(x, z);
      h = hi + (o.h - hi) * smooth(INNER_R - 40, INNER_R + 40, e);
    }
    // the towns, and the dens out here (the old map's are levelled in innerRaw)
    for (const t of TOWN_PADS) {
      const dd = Math.hypot(x - t.x, z - t.z);
      if (dd > t.pad + 40) continue;
      h += (t.y - h) * (1 - smooth(t.pad, t.pad + 40, dd));
    }
    for (const [cx, cz] of OUTER_CAMPS) {
      const dd = Math.hypot(x - cx, z - cz);
      if (dd > DEN_R + 40) continue;
      h += (padHeight(cx, cz) - h) * (1 - smooth(DEN_R, DEN_R + 40, dd));
    }
    for (const p of OUTER_PLACES) {
      const dd = Math.hypot(x - p.x, z - p.z);
      if (dd > p.pad + 26) continue;
      h += (padHeight(p.x, p.z) - h) * (1 - smooth(p.pad, p.pad + 26, dd));
    }
  }
  // the old map's rim of mountains, cut through where the roads go out (the passes)
  h += seamRange(x, z) * smooth(8, 40, pd);
  return h;
}
const padCache = new Map<string, number>();
function padHeight(cx: number, cz: number) {
  const k = cx + ',' + cz;
  let v = padCache.get(k);
  if (v === undefined) {
    // the den sits on the valley floor height (out beyond the old map: the land's road bed there)
    v = Math.max(Math.abs(cx), Math.abs(cz)) > INNER_R - 40 ? Math.max(WATER_Y + 1.5, outerLand(cx, cz, 999).floor + 0.5) : Math.max(WATER_Y + 1.5, (mapBig(cx, cz) - 0.45) * 30 + noise(cx * 0.004, cz * 0.004) * 4 + 1);
    padCache.set(k, v);
  }
  return v;
}

// ---------------------------------------------------------------- 雪岭 (snowmap.ts)
const CAVE_FLOOR = padById('cave').h;
/** smooth minimum (rounded joins between the open pieces) */
function smin(a: number, b: number, k: number) {
  const t = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k));
  return b + (a - b) * t - k * t * (1 - t);
}
/** crags: folded noise, 0..1 with sharp crests */
function crags(x: number, z: number) {
  let r = 0, amp = 1, f = 0.0065, ws = 0;
  for (let o = 0; o < 4; o++) {
    const n = 1 - Math.abs(noise(x * f + o * 23 + 100, z * f - o * 41 - 70));
    r += n * n * amp;
    ws += amp;
    amp *= 0.5;
    f *= 2.05;
  }
  return r / ws;
}
/** the snow mountain's ground at a point, given what the land would be there: open floors (the valley, the basin)
 * at the heights the layout gives, rising at their edges into cliffs and crags (walls you can't climb, with no pits
 * between them), the level pads, the summit standing above the land round it, the summit's ledge path and the road
 * (level across, graded along). `open` is how far outside the open ground (negative inside), `w` how much of the
 * layout shows (it fades into the ordinary land) */
export function snowLand(x: number, z: number, raw: number): { h: number; open: number; w: number } {
  const road = nearOnLine(SNOW_ROAD, x, z);
  let open = road.d - road.w;
  let fw = Math.exp(-Math.max(0, open) / 10), fh = fw * road.h;
  for (const b of BASIN) {
    const d = Math.hypot(x - b.x, z - b.z) - b.r;
    open = smin(open, d, 14);
    const w = Math.exp(-Math.max(0, d) / 10);
    fw += w;
    fh += w * b.h;
  }
  const floor = fh / fw;
  // never over 天阙's mesa, and the 天阙 road keeps its own ground
  const wTq = smooth(60, 76, Math.hypot(x - TQ_POS[0], z - TQ_POS[1]));
  const dsTop = Math.hypot(x - SUMMIT_TOP[0], z - SUMMIT_TOP[1]);
  // how far out the layout reaches: wide round the massif, close round the valley, and never south of the 天阙 road
  const south = smooth(-640, -560, z);
  const reach = 1 - smooth(60 - 25 * south, 130 - 55 * south, open);
  const [fx, fz] = SNOW_ROAD[0];
  const mouth = 1 - smooth(-480, -420, z) * (1 - smooth(-4, 14, (x - fx) * 0.61 - (z - fz) * 0.79));
  const w = Math.max(reach, 1 - smooth(80, 120, dsTop)) * wTq * smooth(8, 26, pathDist(x, z)) * mouth;
  let h = raw;
  if (w > 0) {
    // drifts on the open snow (none on the road)
    let g = floor + (noise(x * 0.025, z * 0.025) * 2.4 + noise(x * 0.08 + 5, z * 0.08) * 0.7) * smooth(ROAD_HALF, ROAD_EASE + 6, road.d);
    const ds = dsTop;
    // the edges rise into cliffs (a sheer first rise easing off), crags above them, then the land's own mountains
    const d = open + noise(x * 0.06, z * 0.06) * 3.5;
    if (d > 0) {
      const rise = 2.1 * (Math.sqrt(d * d + 16) - 4);
      const wall = g + 34 * Math.tanh(rise / 34) + Math.max(0, crags(x, z) - 0.3) * 95 * smooth(5, 40, d) * smooth(70, 120, ds);
      g = Math.max(wall, g + (raw - g) * smooth(8, 45, d) * smooth(70, 120, ds));
    }
    for (const p of PADS) {
      const dp = Math.hypot(x - p.x, z - p.z);
      if (dp < p.r + p.edge) g += (p.h - g) * (1 - smooth(p.r, p.r + p.edge, dp));
    }
    // the ice cave's cliff: sheer right behind its mouth (its rock frame stands against the face)
    {
      const dx = x - CAVE.x, dz = z - CAVE.z, c = Math.cos(CAVE.rot), sn = Math.sin(CAVE.rot);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      if (lz < 1 && Math.abs(lx) < 24) {
        const back = Math.max(0, -lz - 3.2);
        const face = CAVE_FLOOR + Math.min(28, back * 3.4) + Math.max(0, crags(x * 2, z * 2) - 0.4) * 10 * smooth(2, 10, back);
        g = Math.max(g, CAVE_FLOOR + (face - CAVE_FLOOR) * (1 - smooth(9, 20, Math.abs(lx))));
        // the mouth itself: a level alcove into the face, as wide as the opening (else the slope buried it)
        const alc = (1 - smooth(3.2, 5.5, Math.abs(lx))) * (1 - smooth(2.8, 4.6, -lz));
        if (alc > 0) g += (Math.min(g, CAVE_FLOOR) - g) * alc;
      }
    }
    // 雪岭之巅 stands out of the rim, steep all round; near it the crags keep below it
    if (ds < 80) {
      // not a cone: five ridges run down from the top with gullies between, and the rock is broken into knobs
      const th = Math.atan2(z - SUMMIT_TOP[1], x - SUMMIT_TOP[0]);
      const spur = 0.5 + 0.5 * Math.sin(th * 5 + noise(x * 0.02 + 3, z * 0.02) * 2.4);
      const knobs = (crags(x * 1.7 + 40, z * 1.7) - 0.42) * 12 + noise(x * 0.09, z * 0.09) * 1.6;
      const peak = SUMMIT_H + 0.6 - Math.max(0, ds - 6) * (PEAK_SLOPE + 0.25 - 0.45 * spur) + knobs * smooth(7, 26, ds) + spur * 5 * smooth(10, 40, ds);
      g = Math.max(g, peak);
      if (ds < 9) g += (SUMMIT_H - g) * (1 - smooth(5, 9, ds));
    }
    // the ledge path winding up it
    const sp = nearOnLine(SUMMIT_PATH, x, z);
    if (sp.d < 7.5) g += (sp.h - g) * (1 - smooth(2.6, 7.5, sp.d));
    h = raw + (g - raw) * w;
  }
  // the road, all the way down to where it leaves the 天阙 road
  // (where it leaves the 天阙 road it rises out of that road's own climb: levelling the climb at the fork left a 2 m
  // step in it, and easing off toward the land beside it dipped into the cut along the road)
  if (road.d < ROAD_EASE) {
    const climb = TQ_Y * (1 - smooth(TQ_TOP - 4, 210, Math.hypot(x - TQ_POS[0], z - TQ_POS[1])));
    const target = climb + (road.h - climb) * smooth(2.5, 9, pathDist(x, z));
    h += (target - h) * (1 - smooth(ROAD_HALF, ROAD_EASE, road.d)) * wTq;
  }
  return { h, open, w };
}
/** how far from 雪岭山道 or the summit's path (far away: Infinity, cheaply) */
export const snowTrailDist = (x: number, z: number) => (inSnowBox(x, z) ? Math.min(nearOnLine(SNOW_ROAD, x, z).d, nearOnLine(SUMMIT_PATH, x, z).d) : Infinity);
/** on one of 雪岭's level pads (the camp, the gate's yard, the lake, the cave's apron...) with room to spare */
export const onSnowPad = (x: number, z: number, pad = 0) => inSnowBox(x, z) && PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + pad);

/** the ground, precomputed on the 4 m grid and read back smoothly (the full formula is far too slow per query) */
const BIOME = new Uint8Array(GN * GN * 4);
const HEIGHT = (() => {
  for (const t of TOWN_PADS) t.y = Math.max(WATER_Y + 1.5, outerLand(t.x, t.z, 999).floor + 0.6);
  const h = new Float32Array(GN * GN);
  const seed = new Uint8Array(GN * GN);
  for (let i = 0; i < GN; i++)
    for (let j = 0; j < GN; j++) {
      const k = i * GN + j;
      h[k] = rawHeight(g2w(i), g2w(j));
      seed[k] = snowSeed ? 1 : 0;
      if (biomeOut[0] + biomeOut[1] + biomeOut[2] + biomeOut[3] > 0) for (let c = 0; c < 4; c++) BIOME[k * 4 + c] = Math.round(biomeOut[c] * 255);
    }
  // Break up bare slopes with inclined beds and wind-cut ribs. Never move a
  // road, settlement, snow route, shoreline or mesa. Sample the unmodified grid.
  const relief = h.slice();
  for (let i = 1; i < GN - 1; i++)
    for (let j = 1; j < GN - 1; j++) {
      const k = i * GN + j,
        y = relief[k];
      if (y < 14 || ROAD_D[k] < 14) continue;
      const x = g2w(i),
        z = g2w(j);
      const dx = relief[k + GN] - relief[k - GN],
        dz = relief[k + 1] - relief[k - 1];
      const exposed = smooth(14, 48, y) * smooth(14, 44, ROAD_D[k]) * smooth(2, 12, Math.hypot(dx, dz));
      if (!exposed) continue;
      if (
        inSnowBox(x, z) ||
        nearTq(x, z, 260) ||
        nearCourt(x, z, CT_PAD + 40) ||
        (x >= -236 && x <= -84 && z >= 116 && z <= 272) ||
        inHighlands(x, z) || reserved(x,z) ||
        nearPlace(x, z, 12) ||
        TOWN_PADS.some((t) => Math.hypot(x - t.x, z - t.z) < t.pad + 12) ||
        DENS.some((d) => Math.hypot(x - d.x, z - d.z) < DEN_R + 12)
      )
        continue;
      const fold = noise(x * 0.009, z * 0.009);
      const bed = Math.sin(y * 0.43 + x * 0.068 - z * 0.037 + fold * 3);
      const rib = Math.abs(noise(x * 0.029 + fold, z * 0.024 - fold));
      h[k] += exposed * (bed * 1.15 + (0.32 - rib) * 6.5 + fold * 4);
    }
  // Keep the original walkable edges AND triangles walkable. Each end
  // can move by at most half the remaining rise budget in opposite directions.
  const budget = new Float32Array(h.length).fill(12);
  const cap = (a: number, b: number, c: number) => {
    if (h[a] === relief[a] && h[b] === relief[b] && h[c] === relief[c]) return;
    const u = relief[b] - relief[a],
      v = relief[c] - relief[a];
    const left = G * MAX_SLOPE,
      tri = left - Math.sqrt(u * u + v * v);
    const room = tri < 0 ? 12 : 0.35 * tri;
    const du = left - Math.abs(u),
      dv = left - Math.abs(v),
      dd = left * Math.SQRT2 - Math.abs(u - v);
    const bu = du < 0 ? 12 : 0.49 * du,
      bv = dv < 0 ? 12 : 0.49 * dv,
      bd = dd < 0 ? 12 : 0.49 * dd;
    budget[a] = Math.min(budget[a], room, bu, bv);
    budget[b] = Math.min(budget[b], room, bu, bd);
    budget[c] = Math.min(budget[c], room, bv, bd);
  };
  for (let i = 0; i < GN - 1; i++)
    for (let j = 0; j < GN - 1; j++) {
      const a = i * GN + j;
      cap(a, a + 1, a + GN);
      cap(a + GN + 1, a + 1, a + GN);
    }
  for (let k = 0; k < h.length; k++) h[k] = relief[k] + Math.max(-budget[k], Math.min(budget[k], h[k] - relief[k]));
  fillSnowPits(h, seed);
  return h;
})();
/** 雪岭's crags must not hold pits: someone gliding or falling in among them could never climb out (the slopes are too
 * steep to walk up). Every hollow is filled to where it spills, with a slight fall, so from anywhere on the mountain
 * there's a way down to open ground (priority flood from the open ground and the layout's edge) */
function fillSnowPits(h: Float32Array, seed: Uint8Array) {
  const i0 = Math.max(1, Math.floor((SNOW_BOX.x0 + WORLD_R) / G)), i1 = Math.min(GN - 2, Math.ceil((SNOW_BOX.x1 + WORLD_R) / G));
  const j0 = Math.max(1, Math.floor((SNOW_BOX.z0 + WORLD_R) / G)), j1 = Math.min(GN - 2, Math.ceil((SNOW_BOX.z1 + WORLD_R) / G));
  const ni = i1 - i0 + 1, nj = j1 - j0 + 1;
  const closed = new Uint8Array(ni * nj);
  // a binary heap of cells by height
  const heap: number[] = [];
  const hv = (c: number) => h[(i0 + Math.floor(c / nj)) * GN + j0 + (c % nj)];
  const push = (c: number) => {
    heap.push(c);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hv(heap[p]) <= hv(heap[k])) break;
      [heap[p], heap[k]] = [heap[k], heap[p]];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const a = 2 * k + 1, b = a + 1;
        let m = k;
        if (a < heap.length && hv(heap[a]) < hv(heap[m])) m = a;
        if (b < heap.length && hv(heap[b]) < hv(heap[m])) m = b;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k], heap[m]];
        k = m;
      }
    }
    return top;
  };
  for (let a = 0; a < ni; a++)
    for (let b = 0; b < nj; b++) {
      const edge = a === 0 || b === 0 || a === ni - 1 || b === nj - 1;
      if (edge || seed[(i0 + a) * GN + j0 + b]) {
        closed[a * nj + b] = 1;
        push(a * nj + b);
      }
    }
  while (heap.length) {
    const c = pop();
    const a = Math.floor(c / nj), b = c % nj, hc = hv(c);
    for (let da = -1; da <= 1; da++)
      for (let db = -1; db <= 1; db++) {
        const na = a + da, nb = b + db;
        if ((!da && !db) || na < 0 || nb < 0 || na >= ni || nb >= nj || closed[na * nj + nb]) continue;
        closed[na * nj + nb] = 1;
        const k = (i0 + na) * GN + j0 + nb;
        if (h[k] < hc + 0.02) h[k] = hc + 0.02;
        push(na * nj + nb);
      }
  }
}
/** the grid read back as the very triangles the ground mesh is made of (render/Terrain.tsx lays its near chunks on
 * this grid, split along the same diagonal), so a body's feet are always exactly on the ground you see: read
 * bilinearly, on steep ground the two parted by up to 4 m and people sank into the slopes out of sight */
function tri(grid: Float32Array, x: number, z: number) {
  const fx = Math.min(GN - 1.001, Math.max(0, (x + WORLD_R) / G));
  const fz = Math.min(GN - 1.001, Math.max(0, (z + WORLD_R) / G));
  const i = Math.floor(fx), j = Math.floor(fz);
  const u = fx - i, v = fz - j;
  const a = grid[i * GN + j], b = grid[(i + 1) * GN + j], c = grid[i * GN + j + 1], d = grid[(i + 1) * GN + j + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
export const groundHeight = (x: number, z: number) => tri(HEIGHT, x, z);
/** what the ground is made of beyond the old map (sand, lush, steppe, beach; 0..1 each; all 0 in the old map), read off
 * the nearest grid point */
export function biomeAt(x: number, z: number, out: [number, number, number, number] = [0, 0, 0, 0]) {
  const i = Math.min(GN - 1, Math.max(0, Math.round((x + WORLD_R) / G))), j = Math.min(GN - 1, Math.max(0, Math.round((z + WORLD_R) / G)));
  const k = (i * GN + j) * 4;
  for (let c = 0; c < 4; c++) out[c] = BIOME[k + c] / 255;
  return out;
}
/** the height of a town's levelled ground */
export const townY = (t: { x: number; z: number }) => TOWN_PADS.find((p) => p.x === t.x && p.z === t.z)?.y ?? groundHeight(t.x, t.z);
/** the ground grid's spacing and origin (the mesh's near chunks are laid on it) */
export const GROUND_CELL = G;

/** how steep the ground is here (rise per metre) */
export function slopeAt(x: number, z: number) {
  const e = 0.75;
  const hx = groundHeight(x + e, z) - groundHeight(x - e, z);
  const hz = groundHeight(x, z + e) - groundHeight(x, z - e);
  return Math.hypot(hx, hz) / (2 * e);
}
export const inWater = (x: number, y: number, z: number) => y < WATER_Y - 0.3 && groundHeight(x, z) < WATER_Y - 0.3;

// ---------------------------------------------------------------- buildings (Tripo models in public/props)
export interface Building {
  x: number;
  z: number;
  rot: number; // the door (model +Z) turned to face this way
  hx: number; // half width / half depth of the footprint, metres
  hz: number;
  h: number; // roof height (the camera keeps out below it)
  model: string;
  scale: number;
  /** open structures (a gate): only these posts block, as circles [local x, local z, radius] */
  posts?: [number, number, number][];
  /** the ground its footprint stands on (filled in on first use) */
  y0?: number;
  /** A bridge deck with open space below. */
  underside?: number;
  /** how the model sits in its frame (props.ts fit): an extra quarter turn for Tripo's +x facing models, and its lift */
  turn?: number;
  lift?: number;
}
/** a box whose top is at most this far above your feet is a step you walk up onto, not a wall */
export const STEP_UP = 0.6;
const baseOf = (b: Building) => (b.y0 ??= groundHeight(b.x, b.z));
// buildings by grid cell (each listed in every cell its reach touches), with their turn's cos / sin worked out once:
// a body only ever looks at the few buildings round it, never the whole list
const BC = 24;
let bgrid: Map<number, Building[]> | null = null;
/** solids worked out in a module that needs the world first (gates.ts): added once, the grid rebuilt on next use */
export function addSolids(list: Building[]) {
  BUILDINGS.push(...list);
  bgrid = null;
}
const trig = new WeakMap<Building, [number, number]>();
function nearBuildings(x: number, z: number): Building[] {
  if (!bgrid) {
    bgrid = new Map();
    for (const b of BUILDINGS) {
      trig.set(b, [Math.cos(b.rot), Math.sin(b.rot)]);
      const reach = Math.max(b.hx, b.hz) + 3;
      for (let i = Math.floor((b.x - reach) / BC); i <= Math.floor((b.x + reach) / BC); i++)
        for (let j = Math.floor((b.z - reach) / BC); j <= Math.floor((b.z + reach) / BC); j++) {
          const k = i * 4096 + j;
          let l = bgrid.get(k);
          if (!l) bgrid.set(k, (l = []));
          l.push(b);
        }
    }
  }
  return bgrid.get(Math.floor(x / BC) * 4096 + Math.floor(z / BC)) ?? NONE;
}
const NONE: Building[] = [];
/** 天阙's solid parts in its own frame (+z toward the gate): the hall on its terrace, the side halls, the bell tower, the gate */
export const TQ_PARTS: { name: string; x: number; z: number; hx: number; hz: number; h: number; posts?: [number, number, number][] }[] = [
  // the terrace you climb by its front stairs, and the hall standing on it
  { name: 'terrace', x: 0, z: -10, hx: 20, hz: 14, h: 2.4 },
  ...Array.from({ length: 8 }, (_, k) => ({ name: 'stair', x: 0, z: 8 - k * 0.45, hx: 4.8, hz: 0.235, h: 0.3 * (k + 1) })),
  // the stone cheeks either side of the stairs, the cauldron in the court (render/Tianque.tsx)
  ...[-1, 1].map((sd) => ({ name: 'cheek', x: sd * 5.1, z: 6.4, hx: 0.3, hz: 1.9, h: 2.8 })),
  { name: 'cauldron', x: 0, z: 16, hx: 1.6, hz: 1.6, h: 2.2, posts: [[0, 0, 1.55]] },
  { name: 'hall', x: 0, z: -12, hx: 15.2, hz: 8.7, h: 24 },
  { name: 'west', x: -24, z: 4, hx: 6, hz: 8, h: 10 },
  { name: 'east', x: 24, z: 4, hx: 6, hz: 8, h: 10 },
  { name: 'tower', x: 0, z: -32, hx: 5.5, hz: 5.5, h: 44 },
  (() => {
    // the stone gate (paifang-b.glb at 22 m): only its four pillars block
    const g = fit('paifang-b.glb', 22);
    const posts = ([[0, -0.42, 0.05], [0, -0.15, 0.075], [0, 0.15, 0.075], [0, 0.42, 0.05]] as const).map(([mx, mz, r]) => [...modelPoint('paifang-b.glb', mx, mz, g.scale), r * g.scale * 1.15] as [number, number, number]); // (the pillars' plinths are wider than the pillars)
    return { name: 'gate', x: 0, z: 38, hx: g.hx, hz: g.hz, h: g.h, posts };
  })(),
];
export const TQ_WALL_R = 43;
/** the mesa wall's segments in 天阙's frame: centre, length, turn */
export function tqWall() {
  const out: { x: number; z: number; L: number; ry: number }[] = [];
  const N = 40;
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    if (Math.abs(Math.atan2(Math.sin(am), Math.cos(am)) - Math.PI / 2) < 0.28) continue; // the gate's gap (+z)
    const x0 = Math.cos(a0) * TQ_WALL_R, z0 = Math.sin(a0) * TQ_WALL_R, x1 = Math.cos(a1) * TQ_WALL_R, z1 = Math.sin(a1) * TQ_WALL_R;
    out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, L: Math.hypot(x1 - x0, z1 - z0) + 0.1, ry: Math.atan2(x1 - x0, z1 - z0) });
  }
  return out;
}
/** pavilion.glb's columns, in model units (measured off the model: a ring of six round the open floor) */
const PAVILION_POSTS: [number, number, number][] = [
  [-0.1, -0.29, 0.05], [0.145, -0.25, 0.05], [-0.286, -0.1, 0.05], [0.206, -0.058, 0.05], [-0.18, 0.19, 0.05], [0.083, 0.21, 0.05],
];
/** a Tripo prop as a solid building: its footprint from the model's own size */
function propBuilding(file: string, x: number, z: number, rot: number, size: number): Building {
  const g = fit(file, size);
  return { x, z, rot, hx: g.hx * 0.92, hz: g.hz * 0.92, h: g.h, model: file, scale: g.scale, turn: g.turn, lift: g.lift };
}
/** the watermill: on the bank where a river runs closest to the village (x, z, facing the water) */
const MILL: [number, number, number] | null = (() => {
  let best: [number, number, number] | null = null, bd = Infinity;
  for (let r = 70; r < 260; r += 6)
    for (let k = 0; k < 72; k++) {
      const a = (k / 72) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (mapWater(x, z) < 0.5) continue;
      // step back out of the water onto the bank, toward the village
      for (let s = 2; s < 30; s += 2) {
        const bx = x - Math.cos(a) * s, bz = z - Math.sin(a) * s;
        if (mapWater(bx, bz) < 0.02 && pathDist(bx, bz) > 14) {
          if (r < bd) {
            bd = r;
            best = [bx, bz, Math.atan2(x - bx, z - bz)];
          }
          break;
        }
      }
    }
  return best;
})();
export const MILL_AT = MILL;
/** 雪岭's boulders (owner: you walked through the rocks on the snow mountain): talus at the feet of the cliffs round the
 *  basin and up the canyon, a few out on the snow. Worked out here once so the renderer (render/Snow.tsx) draws exactly
 *  these and the bodies bump into them (solid as round posts, BUILDINGS). [x, z, r, sx, sz, tilt seed] */
let BOULDERS: [number, number, number][] | null = null;
const bh = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export function snowBoulders() {
  if (BOULDERS) return BOULDERS;
  BOULDERS = [];
  for (let k = 0; k < 6000 && BOULDERS.length < 420; k++) {
    const x = -905 + bh(k, 1.3) * 430, z = -905 + bh(k * 1.7, 4.1) * 365;
    const L = snowLand(x, z, 0);
    const foot = L.open > -3 && L.open < 9;
    if (!foot && !(L.open < -3 && bh(x, z) < 0.05)) continue;
    if (snowTrailDist(x, z) < 6.5 || onSnowPad(x, z, 3) || slopeAt(x, z) > 1.1) continue;
    if (SNOW_PARTS.some((q) => Math.hypot(q.x - x, q.z - z) < Math.max(q.hx, q.hz) + 2)) continue;
    BOULDERS.push([x, z, foot ? 0.45 + bh(z, x) * 1.3 : 0.3 + bh(z, x) * 0.5]);
  }
  return BOULDERS;
}
/** the tops of 雪岭之巅's 天梯 (snowmap.ts SUM_CLIMB): the even flight, raised where the ground under a step is higher */
let CLIMB_TOPS: number[] | null = null;
export function climbTops() {
  if (CLIMB_TOPS) return CLIMB_TOPS;
  const C = SUM_CLIMB, c = Math.cos(C.rot), s = Math.sin(C.rot);
  CLIMB_TOPS = [];
  for (let k = 0; k < C.n; k++) {
    const st = climbStep(k);
    // the middle third of the step's width (where you walk) clear of the ground; each step 0.12 to 0.32 above the last
    let g = -Infinity;
    for (let a = -0.4; a <= 0.41; a += 0.2)
      for (let b = -1; b <= 1; b += 0.5) {
        const lx = st.lx + c * a * C.half + s * b * (C.tread / 2), lz = st.lz - s * a * C.half + c * b * (C.tread / 2);
        const [x, z] = sumAt(lx, lz);
        g = Math.max(g, groundHeight(x, z));
      }
    const prev = k ? CLIMB_TOPS[k - 1] : -Infinity;
    const want = Math.max(SUM_Y + st.top, g + 0.05, prev + 0.12);
    CLIMB_TOPS.push(k ? Math.min(prev + 0.32, want) : want);
  }
  return CLIMB_TOPS;
}
export const BUILDINGS: Building[] = (() => {
  const out: Building[] = [];
  // village houses round the square, between the roads (doors facing the well)
  const S = 10; // house.glb is about 1 x 0.66 x 0.82 units
  for (let k = 0; k < ROADS.length; k++) {
    const a0 = Math.atan2(ROADS[k][2][1], ROADS[k][2][0]);
    let a1 = Math.atan2(ROADS[(k + 1) % ROADS.length][2][1], ROADS[(k + 1) % ROADS.length][2][0]);
    if (a1 < a0) a1 += Math.PI * 2;
    const a = (a0 + a1) / 2;
    const x = Math.cos(a) * 20;
    const z = Math.sin(a) * 20;
    out.push(propBuilding(k % 2 ? 'house-b.glb' : 'house-a.glb', x, z, Math.atan2(-x, -z), k % 2 ? 9.6 : 11));
  }
  // the stone gate (牌坊) over the road east out of the village
  {
    const PF = 14; // paifang.glb is about 1 x 0.82 x 0.22 units
    const [x0, z0] = ROADS[0][2];
    const [x1, z1] = ROADS[0][3];
    const rot = Math.atan2(x1 - x0, z1 - z0);
    void PF;
    const g = fit('paifang-b.glb', 15);
    // its four pillars (with the lions at the middle two), measured off the model
    const posts = ([[0, -0.42, 0.05], [0, -0.15, 0.075], [0, 0.15, 0.075], [0, 0.42, 0.05]] as const).map(([mx, mz, r]) => [...modelPoint('paifang-b.glb', mx, mz, g.scale), r * g.scale * 1.15] as [number, number, number]); // (the pillars' plinths are wider than the pillars)
    out.push({ x: x0, z: z0, rot, hx: g.hx, hz: g.hz, h: g.h, model: 'paifang-b.glb', scale: g.scale, turn: g.turn, lift: g.lift, posts });
  }
  // a pavilion beside each road, 230 m out: a landmark to steer by
  const P = 9; // pavilion.glb is about 1 x 0.96 x 0.92 units
  for (const road of ROADS) {
    const [x0, z0] = road[11];
    const [x1, z1] = road[12];
    const l = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / l, uz = (z1 - z0) / l;
    const x = x0 - uz * 12;
    const z = z0 + ux * 12;
    void P;
    const g = fit('pavilion-b.glb', 10);
    // six columns on a ring (measured off the model), the floor open between them
    const posts = Array.from({ length: 6 }, (_, k) => {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 2;
      return [...modelPoint('pavilion-b.glb', Math.cos(a) * 0.24, Math.sin(a) * 0.27, g.scale), 0.04 * g.scale] as [number, number, number];
    });
    out.push({ x, z, rot: Math.atan2(uz, -ux), hx: g.hx, hz: g.hz, h: g.h, model: 'pavilion-b.glb', scale: g.scale, turn: g.turn, lift: g.lift, posts });
  }
  // the village well (a Tripo model), where the square's flagstones meet
  out.push(propBuilding('well.glb', 0, -3, 0, 3.4));
  // the fisherman's boat, pulled up on the bank beside him
  if (FISH_SPOT) {
    const [x, z, a] = FISH_SPOT;
    const ux = Math.cos(a), uz = Math.sin(a);
    out.push(propBuilding('inn-boat.glb', x - uz * 3.5, z + ux * 3.5, Math.atan2(ux, uz), 6));
  }
  // 青石村's stockade (village.ts): every run of wall blocks; at each gate the two towers block, the road runs between
  for (const [x0, z0, x1, z1] of WALL_RUNS) {
    const L = Math.hypot(x1 - x0, z1 - z0);
    // the logs and, inside them, the plank walk at head height (Stockade.tsx): nobody walks in under it
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, k = 0.5 / Math.hypot(mx, mz);
    out.push({ x: mx - mx * k, z: mz - mz * k, rot: Math.atan2(x1 - x0, z1 - z0), hx: 0.85, hz: L / 2 + 0.25, h: 3.6, model: '', scale: 1 });
  }
  for (const pair of GATE_TOWERS) for (const [x, z] of pair) out.push({ x, z, rot: Math.atan2(-x, -z), hx: 1.3, hz: 1.3, h: 7.4, model: '', scale: 1 });
  // the gate doors, swung open outward along the road (render/Stockade.tsx)
  for (const a of GATE_A) for (const s of [-1, 1]) {
    const da = a + (s * (GATE_HALF - 0.25)) / WALL_R;
    out.push({ x: Math.cos(da) * (WALL_R + 2.4), z: Math.sin(da) * (WALL_R + 2.4), rot: -a, hx: GATE_HALF * 0.475, hz: 0.18, h: 3.3, model: '', scale: 1 });
  }
  // and what stands in its grounds (each once its model is in)
  for (const [file, deg, r, size] of VILLAGE_PROPS) {
    if (!(file in PROP_DIMS)) continue;
    const a = (deg * Math.PI) / 180, x = Math.cos(a) * r, z = Math.sin(a) * r;
    out.push(propBuilding(file, x, z, Math.atan2(-x, -z), size));
  }
  // the dens (props.ts DEN_SOLIDS): palisade runs, gate posts, tents, watchtowers, crates, barrels, the rack, the fire
  if (!(globalThis as any).__NODEN) for (const d of DEN_SOLIDS) out.push({ x: d.x, z: d.z, rot: d.rot, hx: d.hx, hz: d.hz, h: d.h, model: '', scale: 1, posts: d.posts });
  // the village dressing (dress.ts): yard walls, wood piles, vats, racks, trees, bamboo, the square's furniture
  for (const d of DRESS_SOLIDS) out.push({ x: d.x, z: d.z, rot: d.rot, hx: d.hx, hz: d.hz, h: d.h, model: '', scale: 1, posts: d.posts });
  // the house for sale (jianghu.ts, drawn by render/Home.tsx)
  out.push({ x: HOME.x, z: HOME.z, rot: HOME.rot, hx: HOME_W / 2, hz: HOME_D / 2, h: 4.8, model: '', scale: 1 });
  // after 伪帝 (endLayout.ts): the trial tower's walls (its platform is a step) and 巨灵碑
  out.push({ x: TOWER.x, z: TOWER.z, rot: TOWER.rot, hx: 5.2, hz: 5.2, h: TOWER.h, model: '', scale: 1 });
  out.push({ x: TOWER.x, z: TOWER.z, rot: TOWER.rot, hx: 7, hz: 7, h: 0.6, model: '', scale: 1, y0: groundHeight(TOWER.x, TOWER.z) }); // its platform (Endgame.tsx), stepped onto
  out.push({ x: STELE.x, z: STELE.z, rot: STELE.rot, hx: 1.7, hz: 1.1, h: 7.6, model: '', scale: 1 });
  // the notice boards: their two legs block
  for (const [x, z] of BOARDS) out.push({ x, z, rot: Math.atan2(-x, -z), hx: 1.3, hz: 0.2, h: 2.7, model: '', scale: 1, posts: [[-1.1, 0, 0.18], [1.1, 0, 0.18]] });
  // 永安城 · 朝廷 (court.ts): the wall, the gate (open between its piers), the hall, the towers, the street outside
  for (const c of COURT_PIECES) {
    const [x, z] = ctWorld(c.lx, c.lz);
    const b = propBuilding(c.file, x, z, CT_ROT + c.rot, c.size);
    if (c.posts) b.posts = c.posts;
    out.push(b);
  }
  // 青石集: the market stalls along the east road and the teahouse at its end
  for (const s of STALLS) out.push(propBuilding(s.file, s.x, s.z, s.rot, s.size));
  out.push(propBuilding(TEAHOUSE.file, TEAHOUSE.x, TEAHOUSE.z, TEAHOUSE.rot, TEAHOUSE.size));
  // the watermill on the river nearest the village
  if (MILL) out.push(propBuilding(MILL_FILE, MILL[0], MILL[1], MILL[2], 11));
  // the rooms off the map: their walls and furniture (render/Interiors.tsx draws them)
  for (const r of roomSolids()) out.push({ ...r, model: '', scale: 1, y0: ROOM_Y });
  // the workshops and inns (drawn by render/Places.tsx): each one's solid parts, and the two houses at each waystation
  for (const p of PLACES) {
    for (const b of PLACE_PARTS[p.kind]) {
      const [x, z] = placeAt(p, b.x, b.z);
      out.push({ x, z, rot: p.rot + (b.ry ?? 0), hx: b.hx, hz: b.hz, h: b.h, model: '', scale: 1, posts: b.posts, y0: groundHeight(p.x, p.z) - 0.05 });
    }
    if (p.kind === 'inn') innHouses(p).forEach((hs, k) => out.push(propBuilding(k ? 'house-b.glb' : 'house-a.glb', hs.x, hs.z, hs.rot, k ? 8.6 : 9.4)));
  }
  // 天阙 (drawn by render/Tianque.tsx; these are only the solid footprints, in its frame, see TQ_PARTS)
  for (const t of TQ_PARTS) {
    const [x, z] = tqWorld(t.x, t.z);
    out.push({ x, z, rot: TQ_ROT, hx: t.hx, hz: t.hz, h: t.h, model: '', scale: 1, posts: t.posts });
  }
  // 天阙古道: the stone arch at the foot of the climb (two pillars each side of the road) and the lookout pavilion
  {
    const f = roadFrame(TQ_ROAD, GD_ARCH_R);
    out.push({ x: f.x, z: f.z, rot: f.rot, hx: 7, hz: 1, h: 9, model: '', scale: 1, posts: [[-6.2, 0, 0.75], [-3.4, 0, 0.6], [3.4, 0, 0.6], [6.2, 0, 0.75]] });
    const g = roadFrame(TQ_ROAD, GD_PAV_R);
    out.push({ x: GD_PAV[0], z: GD_PAV[1], rot: g.rot, hx: 4, hz: 4, h: 6, model: '', scale: 1, posts: [[-3.4, -3.4, 0.4], [3.4, -3.4, 0.4], [-3.4, 3.4, 0.4], [3.4, 3.4, 0.4]] });
  }
  // the low wall round the mesa's top (keeps bodies from walking off the cliff), open at the gate
  for (const w of tqWall()) {
    const [x, z] = tqWorld(w.x, w.z);
    out.push({ x, z, rot: TQ_ROT + w.ry, hx: 0.6, hz: w.L / 2, h: 6, model: '', scale: 1 });
  }
  // 雪岭 (snowmap.ts, drawn by render/Snow.tsx): the gate's pillars, the pavilion's posts, the camp's tents and stakes,
  // the stupas and the temple's broken gate before the ice cave, the summit's stele, the rock shelters
  // 雪岭's boulders: round posts as wide as the rock is at a body's height (the big ones stand out of the snow)
  for (const [x, z] of canyonCrystals()) out.push({ x, z, rot: 0, hx: 0.9, hz: 0.9, h: 1.6, model: '', scale: 1, posts: [[0, 0, 0.75]] });
  for (const [x, z, r] of snowBoulders()) if (r > 0.55) out.push({ x, z, rot: 0, hx: r, hz: r, h: r * 0.8, model: '', scale: 1, posts: [[0, 0, r * 0.82]] });
  for (const p of SNOW_PARTS) {
    // 雪岭之巅's 天梯: each step at least a hand above the ground under it (so you always stand on stone, never on the
    // slope the steps climb, which is steeper than a body can walk)
    if (p.climb !== undefined) {
      const top = climbTops()[p.climb];
      out.push({ x: p.x, z: p.z, rot: p.rot, hx: p.hx, hz: p.hz, h: 3, model: '', scale: 1, y0: top - 3 });
      continue;
    }
    out.push({ x: p.x, z: p.z, rot: p.rot, hx: p.hx, hz: p.hz, h: p.h, model: '', scale: 1, posts: p.posts, y0: p.y0 });
  }
  // 四方 (regions.ts): the four lands' towns and landmarks (Tripo models), and what's made in code (walls, fences, piers)
  for (const p of OUTER_PIECES) {
    if (!(p.file in PROP_DIMS)) continue;
    const b = propBuilding(p.file, p.x, p.z, p.rot, p.size);
    if (p.ghost) b.posts = [];
    if (p.float) {
      // afloat: its keel just under the water, not on the bottom
      const g = groundHeight(p.x, p.z), up = Math.max(0, WATER_Y - 0.7 - g);
      b.lift = (b.lift ?? 0) + up;
      b.y0 = g + up;
    }
    out.push(b);
  }
  for (const w of OUTER_SOLIDS) out.push({ x: w.x, z: w.z, rot: w.rot, hx: w.hx, hz: w.hz, h: w.h, model: '', scale: 1, y0: w.y0 });
  // 风雨桥: the model stands so its deck is level with the banks; the deck is what you walk on
  if (BRIDGE.len && 'nj-bridge.glb' in PROP_DIMS) {
    const g = fit('nj-bridge.glb', BRIDGE.len);
    const y0 = groundHeight(BRIDGE.x, BRIDGE.z);
    const bank = Math.max(...BRIDGE.ends.map(([x, z]) => groundHeight(x, z)));
    const deck = Math.max(bank, WATER_Y + 0.6) + 0.25;
    const bottom = deck - 0.33 * g.h;
    out.push({ x: BRIDGE.x, z: BRIDGE.z, rot: BRIDGE.rot, hx: g.hx, hz: g.hz, h: g.h, model: 'nj-bridge.glb', scale: g.scale, turn: g.turn, lift: g.lift + 0.12 + bottom - y0, posts: [] });
    out.push({ x: BRIDGE.x, z: BRIDGE.z, rot: BRIDGE.rot, hx: g.hx + 1.5, hz: Math.min(1.9, g.hz * 0.55), h: deck - Math.min(y0, WATER_Y - 2), model: '', scale: 1, y0: Math.min(y0, WATER_Y - 2) });
  }
  // what render/World.tsx VillageDressing lays round the village (same sums): haystacks by the fields, barrels and a
  // crate by every house.glb, the hay cart
  {
    const solid = (x: number, z: number, hx: number, hz: number, h: number, rot = 0, posts?: [number, number, number][]) => out.push({ x, z, rot, hx, hz, h, model: '', scale: 1, posts });
    const RA = ROADS.map((r) => Math.atan2(r[2][1], r[2][0]));
    for (let k = 0; k < RA.length; k += 2) {
      let a0 = RA[k], a1 = RA[(k + 1) % RA.length];
      if (a1 < a0) a1 += Math.PI * 2;
      const am = (a0 + a1) / 2, cx = Math.cos(am) * 52, cz = Math.sin(am) * 52, ux = Math.cos(am), uz = Math.sin(am), vx = -uz, vz = ux;
      for (let h = 0; h < 3; h++) solid(cx + vx * (11 + h * 2.6) + ux * (h - 1) * 3, cz + vz * (11 + h * 2.6) + uz * (h - 1) * 3, 1.3, 1.3, 2.5, 0, [[0, 0, 1.25]]);
    }
    out.forEach((h, i) => {
      if (h.model !== 'house.glb') return;
      const c = Math.cos(h.rot), sn = Math.sin(h.rot);
      const at = (lx: number, lz: number): [number, number] => [h.x + lx * c + lz * sn, h.z - lx * sn + lz * c];
      const side = i % 2 ? 1 : -1;
      solid(...at(side * (h.hx + 0.8), h.hz - 1), 0.5, 0.5, 1, 0, [[0, 0, 0.42]]);
      solid(...at(side * (h.hx + 0.9), h.hz - 2.1), 0.5, 0.5, 1, 0, [[0, 0, 0.42]]);
      solid(...at(-side * (h.hx + 0.9), h.hz - 1.5), 0.5, 0.5, 1.5, h.rot + 0.3);
    });
    solid(-7, -6, 1.3, 0.9, 1.3, 0.4);
    // stone lanterns (Builder.lantern: a 0.9 m base, its cap 0.85 m across at 2.3 m): the court's way and street, the
    // four lands' towns, 天阙's forecourt
    const lamp = (x: number, z: number) => solid(x, z, 0.5, 0.5, 2.35, 0, [[0, 0, 0.5]]);
    for (const lz of [33, 19, 5, -9]) for (const sd of [-1, 1]) lamp(...ctWorld(sd * 14, lz));
    for (const lz of [64, 80, 96, 112]) for (const sd of [-1, 1]) lamp(...ctWorld(sd * 8.5, lz));
    for (const [x, z] of OUTER_LAMPS) lamp(x, z);
    for (const lz of [26, 18, 10]) for (const sd of [-1, 1]) lamp(...tqWorld(sd * 7, lz));
  }
  // 首领巢穴: the rocks, cliffs and pillars at each lair's way in (render/Lairs.tsx LairDoors)
  for (const L of LAIRS) for (const pc of lairDoorParts(L)) {
    const [x, z] = lairDoorAt(L, pc.x, pc.z);
    out.push({ x, z, rot: 0, hx: pc.r, hz: pc.r, h: pc.h, model: '', scale: 1, posts: [[0, 0, pc.r]] });
  }
  for (const part of [...scenerySolids,...sacredSolids]) out.push({ ...part, rot: 0, model: '', scale: 1 });
  for (const part of festivalSolids) out.push({ ...part, rot: 0, model: '', scale: 1 });
  // 悬索桥: walkable deck, low rope rail and open air below.
  for (const { x, y, z, underside } of skyBridge) {
    out.push({ x, z, rot: 0, hx: 0.501, hz: 1.91, underside, y0: underside, h: y - underside, model: '', scale: 1 });
    if (Math.abs(x + 160) > 34) continue;
    for (const side of [-1, 1])
      out.push({ x, z: z + 1.78 * side, rot: 0, hx: 0.501, hz: 0.055, underside: y, y0: y, h: 1.05, model: '', scale: 1 });
  }
  out.push({ x: reel.x, z: reel.z, rot: 0, hx: 0.8, hz: 0.45, h: 1.3, model: '', scale: 1 });
  out.push({ x: tower.x, z: tower.z, rot: 0, hx: 5.6, hz: 5.6, h: 28, model: '', scale: 1 });
  for (const { x, y, z, angle } of stations) {
    if (x === -160) continue;
    out.push({
      x,
      z,
      rot: angle,
      hx: 2.8,
      hz: 1,
      h: 5,
      y0: y,
      model: '',
      scale: 1,
      posts: [
        [-2.65, 0, 0.18],
        [2.65, 0, 0.18],
      ],
    });
  }
  for (const { x, y, z, underside } of bridge) {
    out.push({ x, z, rot: 0, hx: 0.501, hz: 2.1, underside, y0: underside, h: y - underside, model: '', scale: 1 });
    for (const side of [-1, 1])
      out.push({ x, z: z + 1.94 * side, rot: 0, hx: 0.501, hz: 0.08, underside: y, y0: y, h: 0.94, model: '', scale: 1 });
  }
  for (const { x, z } of bells)
    out.push({
      x,
      z,
      rot: 0,
      hx: 2.6,
      hz: 2.6,
      h: 4,
      model: '',
      scale: 1,
      posts: [
        [0, 0, 0.58],
        [-2, -2, 0.17],
        [-2, 2, 0.17],
        [2, -2, 0.17],
        [2, 2, 0.17],
      ],
    });
  if (!(globalThis as any).__NOOCC) occPass(out);
  return out;
})();

/** 穿模 audit (owner 2026-12): what a prop's box misses. tools/propocc.mts measured each prop in columns; a column
 *  outside the box (or in an open prop) whose surface fills any of a body's height (0.55 to 1.7 m over the ground there)
 *  becomes a round post. Things that move, float or are walked on keep their own rules. */
function occPass(list: Building[]) {
  const OCC_SKIP = /^(tg-|dh-boat|inn-boat|nj-bridge|waterwheel|v-stage|v-cart|pavilion|bj-gate)/; // pavilions: walked into, their floor raised; 飞狐关 gate: its doors stand in the road
  const occCache = new Map<string, Uint32Array>();
  const extra: Building[] = [];
  for (const b of list) {
    const d = (OCC as Record<string, { x0: number; z0: number; c: number; y0: number; y1: number; s: string }>)[b.model];
    if (!d || OCC_SKIP.test(b.model)) continue;
    let m = occCache.get(b.model);
    if (!m) {
      // (kept sparse: pairs of a column's number (2 bytes) and its bands (4 bytes), only the columns with anything)
      const bin = atob(d.s), dv = new DataView(new ArrayBuffer(bin.length));
      for (let i = 0; i < bin.length; i++) dv.setUint8(i, bin.charCodeAt(i));
      m = new Uint32Array(32 * 32);
      for (let o = 0; o + 6 <= bin.length; o += 6) m[dv.getUint16(o, true)] = dv.getUint32(o + 2, true);
      occCache.set(b.model, m);
    }
    const N = 32, c = Math.cos(b.rot), sn = Math.sin(b.rot), y0 = b.y0 ?? groundHeight(b.x, b.z), lift = b.lift ?? 0;
    const bh = (d.y1 - d.y0) / 32;
    // columns are merged in blocks of k x k so a post is at least 0.4 m across
    const cm = d.c * b.scale, K = Math.max(1, Math.ceil(0.4 / cm)), blocks = new Map<number, [number, number, number]>();
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const mk = m[j * N + i];
        if (!mk) continue;
        const [lx, lz] = modelPoint(b.model, d.x0 + (i + 0.5) * d.c, d.z0 + (j + 0.5) * d.c, b.scale);
        if (!b.posts && Math.abs(lx) < b.hx && Math.abs(lz) < b.hz) continue; // the box has it
        const g = groundHeight(b.x + lx * c + lz * sn, b.z - lx * sn + lz * c);
        // what fills the body's height there: a run of surface at least half a metre tall (a wall, a post, a rail with
        // its balusters) blocks; a single thin layer is a floor, a step or a stair's tread (sunk into, never a wall)
        let run = 0, best = 0;
        const bm = bh * b.scale;
        for (let k = 0; k < 32; k++) {
          const lo = y0 + lift + (d.y0 + k * bh) * b.scale, hi = lo + bm;
          if (hi <= g + 0.55 || lo >= g + 1.7) continue;
          if (mk & (1 << k)) best = Math.max(best, (run += Math.min(hi, g + 1.7) - Math.max(lo, g + 0.55)));
          else run = 0;
        }
        if (best < Math.max(0.45, bm * 1.5)) continue;
        const key = Math.floor(j / K) * 64 + Math.floor(i / K), e = blocks.get(key);
        if (e) { e[0] += lx; e[1] += lz; e[2]++; } else blocks.set(key, [lx, lz, 1]);
      }
    const posts: [number, number, number][] = [];
    let ext = 0;
    for (const [sx, sz, n] of blocks.values()) {
      const r = cm * (0.5 * Math.sqrt(n) + 0.15), lx = sx / n, lz = sz / n;
      posts.push([lx, lz, r]);
      ext = Math.max(ext, Math.abs(lx) + r, Math.abs(lz) + r);
    }
    if (!posts.length) continue;
    if (b.posts) b.posts.push(...posts);
    else extra.push({ x: b.x, z: b.z, rot: b.rot, hx: ext, hz: ext, h: b.h, model: '', scale: 1, posts, y0 });
  }
  list.push(...extra);
}
/** a point inside a building footprint (and below its roof)? */
export function inBuilding(x: number, y: number, z: number, pad = 0) {
  for (const b of nearBuildings(x, z)) {
    const dx = x - b.x;
    const dz = z - b.z;
    const reach = Math.max(b.hx, b.hz) + 3;
    if (dx * dx + dz * dz > reach * reach) continue;
    const [c, s] = trig.get(b)!;
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    if (b.underside !== undefined && y < b.underside) continue;
    if (b.posts) continue; // an open gate never hides the player
    if (Math.abs(lx) < b.hx + pad && Math.abs(lz) < b.hz + pad && y < baseOf(b) + b.h) return true;
  }
  return false;
}
/** the highest building top under (x, z) that a body with its feet at y stands on (it's above it, or it's a step) */
export function buildingFloor(x: number, z: number, y: number) {
  let top = -Infinity;
  for (const b of nearBuildings(x, z)) {
    if (b.posts) continue;
    const dx = x - b.x;
    const dz = z - b.z;
    const reach = Math.max(b.hx, b.hz) + 1;
    if (dx * dx + dz * dz > reach * reach) continue;
    const [c, s] = trig.get(b)!;
    if (Math.abs(dx * c - dz * s) > b.hx || Math.abs(dx * s + dz * c) > b.hz) continue;
    const t = baseOf(b) + b.h;
    if (t <= y + STEP_UP && t > top) top = t;
  }
  return top;
}
/** push a body out of any building it walked into (out through the nearest wall). Height matters: over a
 *  building's top (flying, gliding, jumping off a roof) nothing pushes, and a low block is a step to climb */
export function pushOutOfBuildings(p: [number, number, number]) {
  const R = 0.35;
  for (const b of nearBuildings(p[0], p[2])) {
    const dx = p[0] - b.x;
    const dz = p[2] - b.z;
    const reach = Math.max(b.hx, b.hz) + 3;
    if (dx * dx + dz * dz > reach * reach) continue;
    const [c, s] = trig.get(b)!;
    let lx = dx * c - dz * s;
    let lz = dx * s + dz * c;
    if (b.underside !== undefined && p[1] + 1.8 <= b.underside) continue;
    if (p[1] >= baseOf(b) + (b.posts ? b.h * 0.85 : b.h) - (b.posts ? 0 : STEP_UP)) continue;
    if (b.posts) {
      for (const [px, pz, pr] of b.posts) {
        let ex = lx - px, ez = lz - pz;
        if (Math.abs(ex) + Math.abs(ez) < 1e-4) ex = 1e-3; // dead on a post's centre (a spawn, a teleport): out along +x
        const d = Math.hypot(ex, ez);
        if (d < pr + R) {
          lx = px + (ex / d) * (pr + R);
          lz = pz + (ez / d) * (pr + R);
          p[0] = b.x + lx * c + lz * s;
          p[2] = b.z - lx * s + lz * c;
        }
      }
      continue;
    }
    const ox = b.hx + R - Math.abs(lx);
    const oz = b.hz + R - Math.abs(lz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) lx = Math.sign(lx || 1) * (b.hx + R);
    else lz = Math.sign(lz || 1) * (b.hz + R);
    p[0] = b.x + lx * c + lz * s;
    p[2] = b.z - lx * s + lz * c;
  }
}

// ---------------------------------------------------------------- trees (kept in a grid so a lookup is cheap)
export interface Tree {
  x: number;
  z: number;
  s: number;
  kind: 0 | 1 | 2; // pine, broadleaf, dead
}
/** a building within its own size and `pad` of (x, z) (looked up in the building grid round the point) */
function nearAnyBuilding(x: number, z: number, pad: number) {
  for (let a = -1; a <= 1; a++)
    for (let c = -1; c <= 1; c++)
      for (const bd of nearBuildings(x + a * BC, z + c * BC)) if (Math.hypot(bd.x - x, bd.z - z) < Math.max(bd.hx, bd.hz) + pad) return true;
  return false;
}
const CELL = 10;
const grid = new Map<number, Tree[]>();
const cellKey = (cx: number, cz: number) => (cx + 500) * 1000 + (cz + 500);
export const TREES: Tree[] = (() => {
  const out: Tree[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // the old map's (as they always were: the same seed over the same 2 km square)
  for (let i = 0; i < 60000 && out.length < 7000; i++) {
    const x = (rnd() * 2 - 1) * INNER_R;
    const z = (rnd() * 2 - 1) * INNER_R;
    const k1 = rnd(), k2 = rnd(), s1 = rnd();
    const r = Math.hypot(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) > INNER_R - 30 || r < VILLAGE_R + 15) continue;
    if (reserved(x,z) || mapWater(x, z) > 0.02 || trailDist(x,z)<5 || (Math.abs(x-FALLS_X)<13 && z>=205 && z<=240)) continue;
    // forests come in patches
    if (noise(x * 0.008 + 9, z * 0.008 - 4) < -0.05) continue;
    if (CAMPS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < DEN_R + 8)) continue;
    if (nearTq(x, z, 52) || nearCourt(x, z, CT_PAD + 6) || nearAnyBuilding(x, z, 7)) continue;
    if (pathDist(x, z) < 7 || onGudao(x, z, pathDist(x, z)) || nearPlace(x, z, 4) || snowTrailDist(x, z) < 6) continue;
    const h = groundHeight(x, z);
    // 雪岭: pines up the valley and canyon rims, a few stunted ones and dead snags round the basin (none on its pads)
    const snowy = inSnowBox(x, z) && h > SNOW_Y + 10;
    if (h < WATER_Y + 0.5 || h > (inSnowBox(x, z) ? 150 : SNOW_Y + 10)) continue;
    if (snowy && (k2 > 0.42 || onSnowPad(x, z, 5))) continue;
    if (inSnowBox(x, z) && onSnowPad(x, z, 3)) continue;
    if (slopeAt(x, z) > 0.9) continue;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    // trunks never so close that a pocket between them could trap someone
    let close = false;
    for (let gx = cx - 1; gx <= cx + 1 && !close; gx++)
      for (let gz = cz - 1; gz <= cz + 1 && !close; gz++)
        for (const t of grid.get(cellKey(gx, gz)) ?? []) if (Math.hypot(t.x - x, t.z - z) < 3.6) close = true;
    if (close) continue;
    const t: Tree = { x, z, s: snowy ? 0.6 + s1 * 0.6 : 0.8 + s1 * 0.9, kind: snowy ? (k1 < 0.8 ? 0 : 2) : h > SNOW_Y - 20 || k1 < 0.55 ? 0 : k2 < 0.85 ? 1 : 2 };
    out.push(t);
    const k = cellKey(cx, cz);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(t);
  }
  for(const t of eastGrove){
    const k=cellKey(Math.floor(t.x/CELL),Math.floor(t.z/CELL));
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k)!.push(t);out.push(t);
  }
  for(const {x,z} of gardens){
    const t={x,z,s:1.45,kind:1,pk:'blossom'} as const;
    const k=cellKey(Math.floor(x/CELL),Math.floor(z/CELL));
    if(!grid.has(k))grid.set(k,[]);
    grid.get(k)!.push(t);out.push(t);
  }
  for (const t of grove) {
    if (trailDist(t.x, t.z) < 4 || (Math.abs(t.x - FALLS_X) < 37 && Math.abs(t.z - 248) < 5)) continue;
    const key = cellKey(Math.floor(t.x / CELL), Math.floor(t.z / CELL));
    if (out.some((other) => Math.abs(other.x - t.x) < 4 && Math.hypot(other.x - t.x, other.z - t.z) < 3.6)) continue;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key)!.push(t);
    out.push(t);
  }
  outerTrees(out);
  return out;
})();
/** the lands beyond: thick in the south's hills, pines along the coast and on the headlands, a few elms and willows by
 * the steppe's water, poplars and willows round the oasis and along the rivers in the desert, firs under the snow peaks */
function outerTrees(out: Tree[]) {
  let seed = 913;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const b: [number, number, number, number] = [0, 0, 0, 0];
  const nearB = (x: number, z: number) => nearAnyBuilding(x, z, 6);
  const townNear = (x: number, z: number) => TOWN_PADS.some((t) => Math.hypot(t.x - x, t.z - z) < t.pad + 4);
  for (let i = 0; i < 300000 && out.length < 30000; i++) {
    const x = (rnd() * 2 - 1) * (WORLD_R - 30), z = (rnd() * 2 - 1) * (WORLD_R - 30);
    const k1 = rnd(), k2 = rnd(), s1 = rnd(), p = rnd();
    if (Math.max(Math.abs(x), Math.abs(z)) < INNER_R + 60) continue;
    const h = groundHeight(x, z);
    if (h < WATER_Y + 0.5 || h > SNOW_Y + 25) continue;
    biomeAt(x, z, b);
    const [sand, lush, steppe, beach] = b;
    // near water? (the rivers, the lake, the spring, the swamp's pools)
    let wet = false;
    for (let j = 0; j < 6 && !wet; j++) wet = groundHeight(x + Math.cos(j * 1.05) * 14, z + Math.sin(j * 1.05) * 14) < WATER_Y;
    const patch = noise(x * 0.008 + 9, z * 0.008 - 4);
    let want = 0.12;
    if (lush > 0.4) want = patch > -0.3 ? 0.3 : 0.1;
    else if (sand > 0.4) want = wet ? 0.5 : 0.006;
    else if (steppe > 0.4) want = wet ? 0.35 : patch > 0.35 ? 0.07 : 0.01;
    else if (beach > 0.5) want = 0.01;
    else want = patch > -0.05 ? 0.3 : 0.05;
    if (h > 60) want *= 0.5;
    if (p > want) continue;
    const pd = pathDist(x, z);
    if (pd < 7 || slopeAt(x, z) > 0.9 || townNear(x, z) || nearPlace(x, z, 4) || OUTER_CAMPS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < DEN_R + 8)) continue;
    if (nearB(x, z)) continue;
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let close = false;
    for (let gx = cx - 1; gx <= cx + 1 && !close; gx++)
      for (let gz = cz - 1; gz <= cz + 1 && !close; gz++)
        for (const t of grid.get(cellKey(gx, gz)) ?? []) if (Math.hypot(t.x - x, t.z - z) < 3.6) close = true;
    if (close) continue;
    const high = h > SNOW_Y - 20;
    // (dead snags: up high, in the desert; hardly any in the green south and east)
    const kind: 0 | 1 | 2 = high ? (k1 < 0.85 ? 0 : 2) : sand > 0.4 ? (wet ? 1 : k1 < 0.7 ? 2 : 1) : beach > 0.2 || (k1 < 0.25 && lush < 0.3) ? 0 : k2 < (lush > 0.3 || beach > 0.05 || steppe < 0.3 ? 0.993 : 0.96) ? 1 : 2;
    const t: Tree = { x, z, s: (lush > 0.4 ? 0.95 : 0.8) + s1 * 0.9, kind };
    out.push(t);
    const k = cellKey(cx, cz);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(t);
  }
}

/** trunks block movement */
export function pushOutOfTrees(p: [number, number, number]) {
  const cx = Math.floor(p[0] / CELL), cz = Math.floor(p[2] / CELL);
  for (let gx = cx - 1; gx <= cx + 1; gx++)
    for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const list = grid.get(cellKey(gx, gz));
      if (!list) continue;
      for (const t of list) {
        const dx = p[0] - t.x;
        const dz = p[2] - t.z;
        const r = 0.45 * t.s + 0.35;
        const d = Math.hypot(dx, dz);
        if (d < r && d > 1e-4) {
          p[0] = t.x + (dx / d) * r;
          p[2] = t.z + (dz / d) * r;
        }
      }
    }
}

/** keep inside the world */
export function clampWorld(p: [number, number, number]) {
  const max = WORLD_R - 20;
  p[0] = Math.max(-max, Math.min(max, p[0]));
  p[2] = Math.max(-max, Math.min(max, p[2]));
}

export const VILLAGE_SPAWN: [number, number] = [0, 6];
