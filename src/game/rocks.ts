import {reserved} from '../game/jiangnan';
import { trailDist } from './falls';
// The land's rocks as things in the world, not only pictures (owner: bodies walked through rocks, 穿模). One list says
// where every boulder and stone lies, how big it is and how it's turned; render/Terrain.tsx draws exactly these, and the
// sim treats each as a low rounded solid: you step onto the small ones (their top is a floor), the big ones turn you
// aside, the camera stays out of them. (The idea: one model of the world that both drawing and physics read, so what
// you see is what you bump into.)
import { DENS, DEN_R } from './foes';
import { nearTq, onGudao } from './layout';
import { nearPlace } from './places';
import { TOWNS } from './outer';
import { CT_PAD, nearCourt } from './court';
import { INNER_R, STEP_UP, VILLAGE_R, WATER_Y, WORLD_R, biomeAt, groundHeight, onSnowPad, pathDist, slopeAt, snowTrailDist } from './world';

export interface Rock {
  x: number;
  z: number;
  /** the ground under its middle */
  y: number;
  /** its size (the drawn sphere's vertical radius, before squashing) */
  s: number;
  /** the drawn scale across */
  sx: number;
  sz: number;
  /** turned (Euler x y z) */
  rx: number;
  ry: number;
  rz: number;
  /** how far round it reaches at a body's feet, and how high its top stands */
  r: number;
  top: number;
}
/** the same hash Terrain used, so the rocks stay where they always were */
const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
let ROCKS: Rock[] | null = null;
const CELL = 8;
const grid = new Map<number, Rock[]>();
const key = (i: number, j: number) => i * 8192 + j;

function rock(x: number, z: number, s: number, y: number): Rock {
  const sx = s * (0.8 + hash(x, 6) * 0.5), sz = s * (0.8 + hash(z, 7) * 0.5);
  // the drawn shape: a lumpy unit ball squashed to 0.62 tall, sunk a quarter of s; at the ground it's about 0.9 as wide
  return { x, z, y, s, sx, sz, rx: (hash(x, 3) - 0.5) * 0.5, ry: hash(z, 4) * 6.28, rz: (hash(x, 5) - 0.5) * 0.5, r: 0.42 * (sx + sz), top: y + 0.33 * s };
}
export function worldRocks(): Rock[] {
  if (ROCKS) return ROCKS;
  const out: Rock[] = [];
  const R = INNER_R - 30;
  for (let k = 0; k < 9000 && out.length < 2600; k++) {
    const x = (hash(k, 1.7) * 2 - 1) * R;
    const z = (hash(k * 1.3, 9.1) * 2 - 1) * R;
    const h = groundHeight(x, z);
    if (reserved(x,z) || h < WATER_Y + 0.5 || Math.hypot(x, z) < VILLAGE_R + 15 || trailDist(x,z) < 5 || pathDist(x, z) < 3.5 || snowTrailDist(x, z) < 6.5 || onSnowPad(x, z, 3)) continue;
    if (nearTq(x, z, 47) || nearCourt(x, z, CT_PAD) || onGudao(x, z, pathDist(x, z)) || nearPlace(x, z, 2) || DENS.some((d) => Math.hypot(d.x - x, d.z - z) < DEN_R + 4)) continue;
    const sl = slopeAt(x, z);
    const want = sl > 0.35 ? 0.9 : h > 40 ? 0.6 : pathDist(x, z) < 12 ? 0.5 : 0.18;
    if (hash(x, z) > want) continue;
    const s = sl > 0.35 ? 0.6 + hash(z, x) * 2.4 : 0.25 + hash(z, x) * 0.9;
    out.push(rock(x, z, s, h));
  }
  // the lands beyond: stones on the steppe, sandstone blocks in the desert, mossy boulders in the south, rocks along the
  // shore and under the headlands, scree in the mountains
  const bb: [number, number, number, number] = [0, 0, 0, 0];
  for (let k = 0; k < 40000 && out.length < 6400; k++) {
    const x = (hash(k, 4.7) * 2 - 1) * (WORLD_R - 30);
    const z = (hash(k * 1.9, 2.3) * 2 - 1) * (WORLD_R - 30);
    if (Math.max(Math.abs(x), Math.abs(z)) < INNER_R + 20) continue;
    const h = groundHeight(x, z);
    if (h < WATER_Y - 1.5 || pathDist(x, z) < 3.5 || nearPlace(x, z, 2) || DENS.some((d) => Math.hypot(d.x - x, d.z - z) < DEN_R + 4)) continue;
    if (Object.values(TOWNS).some((t) => Math.hypot(t.x - x, t.z - z) < t.pad + 6)) continue;
    const [sand, , , beach] = biomeAt(x, z, bb);
    const sl = slopeAt(x, z);
    const want = sl > 0.35 ? 0.7 : beach > 0.3 ? 0.35 : h > 40 ? 0.5 : sand > 0.5 ? 0.05 : 0.14;
    if (hash(x, z) > want) continue;
    const s = sl > 0.35 ? 0.6 + hash(z, x) * 2.4 : beach > 0.3 ? 0.4 + hash(z, x) * 1.6 : 0.25 + hash(z, x) * 0.9;
    out.push(rock(x, z, s, h));
  }
  ROCKS = out;
  for (const r of out) {
    const i0 = Math.floor((r.x - r.r) / CELL), i1 = Math.floor((r.x + r.r) / CELL);
    const j0 = Math.floor((r.z - r.r) / CELL), j1 = Math.floor((r.z + r.r) / CELL);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        let l = grid.get(key(i, j));
        if (!l) grid.set(key(i, j), (l = []));
        l.push(r);
      }
  }
  return out;
}
const NONE: Rock[] = [];
function rocksAt(x: number, z: number) {
  if (!ROCKS) worldRocks();
  return grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE;
}
/** a body (feet at p, radius R) pushed out of any rock it's in whose top is too high to step onto */
export function pushOutOfRocks(p: [number, number, number], R = 0.35) {
  for (const r of rocksAt(p[0], p[2])) {
    if (p[1] >= r.top - STEP_UP) continue;
    const dx = p[0] - r.x, dz = p[2] - r.z, d = Math.hypot(dx, dz), min = r.r + R;
    if (d < min && d > 1e-4) {
      p[0] = r.x + (dx / d) * min;
      p[2] = r.z + (dz / d) * min;
    }
  }
}
/** the top of the rock under (x, z) that feet at y stand on (it's below them or a step up), else -Infinity */
export function rockTop(x: number, z: number, y: number) {
  let t = -Infinity;
  for (const r of rocksAt(x, z)) {
    if (r.top > y + STEP_UP || r.top <= t) continue;
    const d = Math.hypot(x - r.x, z - r.z);
    if (d > r.r * 0.8) continue;
    // a dome: highest in the middle, falling off toward its rim
    const k = d / (r.r * 0.8);
    const h = r.y + (r.top - r.y) * Math.sqrt(Math.max(0, 1 - k * k));
    if (h > t) t = h;
  }
  return t;
}
/** inside a rock (for the camera's boom) */
export function inRock(x: number, y: number, z: number, pad = 0) {
  for (const r of rocksAt(x, z)) {
    if (y > r.top + pad) continue;
    if (Math.hypot(x - r.x, z - r.z) < r.r * 0.85 + pad) return true;
  }
  return false;
}
