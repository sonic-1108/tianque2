// Tripo props placed on the map. Their sizes come from propdims.json (measured off the files by tools/propdims.mts),
// so collision always matches the model. Tripo's newer models face +x and sit centred on their origin; the older
// ones (house.glb, paifang.glb, pavilion.glb) face +z with their feet at 0. `fit` hides the difference: give it the
// size you want (the longest side, in metres) and it says how to scale, turn and lift the model, and the footprint
// (in the placement's own frame, +z = its front). Pure data, no three.js.
import DIMS from './propdims.json';
import { DENS, DEN_R } from './foes';
import { roadFrame } from './layout';

type Dim = { min: number[]; max: number[] };
const D = DIMS as Record<string, Dim>;
/** the measured models (a file is placed only once it is in here) */
export const PROP_DIMS = D;
/** Tripo v3 models: centred, facing +x */
export const isNewTripo = (file: string) => (D[file]?.min[1] ?? 0) < -0.05;

export function fit(file: string, size: number) {
  const d = D[file];
  if (!d) return { scale: size, hx: size / 2, hz: size / 2, h: size, turn: 0, lift: 0 };
  const ex = d.max[0] - d.min[0], ey = d.max[1] - d.min[1], ez = d.max[2] - d.min[2];
  const scale = size / Math.max(ex, ez);
  const t = isNewTripo(file);
  return {
    scale,
    // turned a quarter round so the model's front (+x) becomes the placement's front (+z)
    hx: ((t ? ez : ex) * scale) / 2,
    hz: ((t ? ex : ez) * scale) / 2,
    h: ey * scale,
    turn: t ? -Math.PI / 2 : 0,
    lift: t ? -d.min[1] * scale - 0.12 : -0.25,
  };
}
/** a point measured on the model (its own x, z, in model units) in the placement's frame */
export function modelPoint(file: string, mx: number, mz: number, scale: number): [number, number] {
  return isNewTripo(file) ? [-mz * scale, mx * scale] : [mx * scale, mz * scale];
}

/** things that stand on the map only to be seen (no collision): bandit tents and watchtowers in every den */
export interface Decor {
  file: string;
  x: number;
  z: number;
  rot: number;
  size: number;
}
const rnd = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
export const DECOR: Decor[] = (() => {
  const out: Decor[] = [];
  DENS.forEach((d, i) => {
    if (d.peak) return;
    const g0 = rnd(i, 3) * 6.28; // the gate bearing World's palisade uses
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + i;
      // (the north's raiders sleep in felt yurts)
      const yurt = d.land === 'north';
      out.push({ file: yurt ? 'bj-yurt.glb' : 'bandit-tent.glb', x: d.x + Math.cos(a) * 9.5, z: d.z + Math.sin(a) * 9.5, rot: Math.atan2(-Math.cos(a), -Math.sin(a)), size: yurt ? 6.5 : 5 });
    }
    const a = g0 + Math.PI / 2, R = DEN_R + 0.5;
    out.push({ file: 'watchtower.glb', x: d.x + Math.cos(a) * (R - 2.6), z: d.z + Math.sin(a) * (R - 2.6), rot: Math.atan2(-Math.cos(a), -Math.sin(a)), size: d.boss ? 9 : 7.5 });
  });
  return out;
})();

/** (owner 2026-12: less 穿模) what a den is built of, as solids: World.tsx buildDens draws the palisade, the gate posts,
 *  crates, barrels, the weapon rack and the campfire; DECOR the tents and the watchtower. Each was walked through. The
 *  palisade is a ring of short straight runs with its two gates open (`denGates`: bodies inside head for a gate to get
 *  out, sim physics `denDetour`) */
export interface DenSolid { x: number; z: number; rot: number; hx: number; hz: number; h: number; posts?: [number, number, number][] }
export const DEN_GATE_W = 0.2;
export const denGates = (i: number) => {
  const g0 = rnd(i, 3) * 6.28;
  return [g0, g0 + Math.PI];
};
export const DEN_SOLIDS: DenSolid[] = (() => {
  const out: DenSolid[] = [];
  DENS.forEach((d, i) => {
    if (d.peak) return;
    const R = DEN_R + 0.5, [g0] = denGates(i);
    const off = (a: number) => Math.min(Math.abs(Math.atan2(Math.sin(a - g0), Math.cos(a - g0))), Math.abs(Math.atan2(Math.sin(a - g0 - Math.PI), Math.cos(a - g0 - Math.PI))));
    // the palisade: runs of about two and a half metres, none across a gate
    const n = Math.round((Math.PI * 2 * R) / 2.5);
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
      if (off(a0) < DEN_GATE_W || off(a1) < DEN_GATE_W || off(am) < DEN_GATE_W) continue;
      const x0 = d.x + Math.cos(a0) * R, z0 = d.z + Math.sin(a0) * R, x1 = d.x + Math.cos(a1) * R, z1 = d.z + Math.sin(a1) * R;
      out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, rot: Math.atan2(x1 - x0, z1 - z0), hx: 0.25, hz: Math.hypot(x1 - x0, z1 - z0) / 2 + 0.05, h: 2.6 });
    }
    // the gate posts
    for (const ga of denGates(i))
      for (const sg of [-1, 1]) {
        const a = ga + sg * 0.22;
        out.push({ x: d.x + Math.cos(a) * R, z: d.z + Math.sin(a) * R, rot: 0, hx: 0.3, hz: 0.3, h: 4, posts: [[0, 0, 0.3]] });
      }
    // crates and barrels, the weapon rack, the campfire
    for (let k = 0; k < 4; k++) {
      const a = i * 1.3 + k * 0.5 + 2.6;
      out.push({ x: d.x + Math.cos(a) * 6, z: d.z + Math.sin(a) * 6, rot: a, hx: 0.5, hz: 0.5, h: 0.95, posts: [[0, 0, 0.48]] });
    }
    {
      const a = i * 1.3 + 4.4;
      out.push({ x: d.x + Math.cos(a) * 6.5, z: d.z + Math.sin(a) * 6.5, rot: Math.atan2(Math.sin(a), -Math.cos(a)), hx: 1.05, hz: 0.15, h: 1.6 });
    }
    out.push({ x: d.x + 2.5, z: d.z, rot: 0, hx: 0.85, hz: 0.85, h: 0.6, posts: [[0, 0, 0.8]] });
  });
  // the tents (round: a post as wide as most of the tent) and the watchtower (its four legs)
  for (const dc of DECOR) {
    const g = fit(dc.file, dc.size);
    // (穿模 audit: the tower's braces run between its legs at knee and waist height, so the space between them is closed;
    // a tent is long, its sloped sides reach the ground front and back; a yurt is round to its rim)
    if (/tower/.test(dc.file)) {
      if ((globalThis as any).__TOWERLEGS) out.push({ x: dc.x, z: dc.z, rot: dc.rot, hx: g.hx, hz: g.hz, h: g.h, posts: [[-g.hx * 0.7, -g.hz * 0.7, 0.3], [g.hx * 0.7, -g.hz * 0.7, 0.3], [-g.hx * 0.7, g.hz * 0.7, 0.3], [g.hx * 0.7, g.hz * 0.7, 0.3]] });
      else {
        // its braced legs as four big round posts (a body slides round them; a flat box face stopped the men dead)
        const ax = g.hx * 0.93, az = g.hz * 0.7, r = Math.min(ax, az) * 0.55;
        out.push({ x: dc.x, z: dc.z, rot: dc.rot, hx: g.hx, hz: g.hz, h: g.h, posts: [[-(ax - r), -(az - r), r], [ax - r, -(az - r), r], [-(ax - r), az - r, r], [ax - r, az - r, r]] });
      }
    }
    else if (/yurt/.test(dc.file)) out.push({ x: dc.x, z: dc.z, rot: dc.rot, hx: g.hx, hz: g.hz, h: g.h, posts: [[0, 0, Math.min(g.hx, g.hz) * 0.98]] });
    else {
      // a tent: long, so two round posts along it (front and back), its sides reaching the ground
      const r = Math.min(g.hx, g.hz) * 0.92, L = Math.max(g.hx, g.hz) * 0.94 - r;
      out.push({ x: dc.x, z: dc.z, rot: dc.rot, hx: g.hx, hz: g.hz, h: g.h, posts: g.hz > g.hx ? [[0, -L, r], [0, L, r]] : [[-L, 0, r], [L, 0, r]] });
    }
  }
  return out;
})();
/** a body near a den's palisade heading across it: the way round by the nearest gate (two points: the gate's mouth on
 *  its own side, then the far side), or null to carry on. The way it heads (wx, wz) is followed out to the wall; through
 *  a gate it simply goes on */
export function denDetour(x: number, z: number, wx: number, wz: number): [number, number][] | null {
  const sp = Math.hypot(wx, wz);
  if (sp < 0.01) return null;
  const ux = wx / sp, uz = wz / sp;
  for (let i = 0; i < DENS.length; i++) {
    const d = DENS[i];
    if (d.peak) continue;
    const dx = x - d.x, dz = z - d.z, r = Math.hypot(dx, dz), R = DEN_R + 0.5;
    if (r > R + 3 || r < 0.01) continue;
    const inside = r < R;
    // where the way it heads meets the wall (within 8 m), if it does
    const bq = dx * ux + dz * uz, cq = r * r - R * R, disc = bq * bq - cq;
    if (disc < 0) return null;
    const t = inside ? -bq + Math.sqrt(disc) : -bq - Math.sqrt(disc);
    if (t < 0 || t > (inside ? 8 : 3)) return null;
    const ex = dx + ux * t, ez = dz + uz * t, ea = Math.atan2(ez, ex);
    const offOf = (aa: number) => Math.min(...denGates(i).map((g) => Math.abs(Math.atan2(Math.sin(g - aa), Math.cos(g - aa)))));
    if (offOf(ea) < DEN_GATE_W * 0.7) return null; // it goes through a gate anyway
    const a = Math.atan2(dz, dx);
    // outside: round the wall the short way toward where it was heading (if it wants in, it comes to a gate on the way
    // and walks straight through there)
    if (!inside) {
      const side = Math.sign(Math.atan2(Math.sin(ea - a), Math.cos(ea - a))) || 1, rr = Math.max(r, R + 2.5);
      return [[d.x + Math.cos(a + side * 0.45) * rr, d.z + Math.sin(a + side * 0.45) * rr]];
    }
    // inside: the gate nearest where it stands
    let g = 0, best = 9;
    for (const gg of denGates(i)) {
      const da = Math.abs(Math.atan2(Math.sin(gg - a), Math.cos(gg - a)));
      if (da < best) (best = da), (g = gg);
    }
    // the gate's mouth on its own side, then out the far side
    const m0 = inside ? R - 2 : R + 2, m1 = inside ? R + 2.5 : R - 2.5;
    return [
      [d.x + Math.cos(g) * m0, d.z + Math.sin(g) * m0],
      [d.x + Math.cos(g) * m1, d.z + Math.sin(g) * m1],
    ];
  }
  return null;
}

/** 青石集: the market street on the east road out of the village, stalls on both sides, the teahouse at its end */
export interface Stall {
  file: string;
  name: string;
  x: number;
  z: number;
  rot: number;
  size: number;
}
export const MARKET_ROAD = 0;
export const MARKET_FROM = 74, MARKET_TO = 162;
const STALL_FILES = ['stall-fruit.glb', 'stall-pottery.glb', 'stall-silk.glb', 'stall-lantern.glb', 'stall-medicine.glb', 'stall-noodle.glb', 'stall-tanghulu.glb', 'stall-birds.glb', 'stall-weapons.glb', 'stall-books.glb'];
const STALL_NAMES: Record<string, string> = {
  'stall-fruit.glb': '菜果摊', 'stall-pottery.glb': '陶器摊', 'stall-silk.glb': '绸缎摊', 'stall-lantern.glb': '灯笼铺', 'stall-medicine.glb': '草药摊',
  'stall-noodle.glb': '面摊', 'stall-tanghulu.glb': '糖葫芦', 'stall-birds.glb': '鸟市', 'stall-weapons.glb': '兵器摊', 'stall-books.glb': '书摊',
};
/** stalls whose model is in (the list grows as Tripo's models come back) */
export const STALLS: Stall[] = (() => {
  const have = STALL_FILES.filter((f) => D[f]);
  const out: Stall[] = [];
  let k = 0;
  for (let r = MARKET_FROM; r <= MARKET_TO - 8 && have.length; r += 8.5, k++) {
    const side = k % 2 ? 1 : -1;
    const f = roadFrame(MARKET_ROAD, r);
    const off = 7.2;
    // +x of the frame is (uz, -ux): the stall stands beside the road and faces it
    const x = f.x + side * f.uz * off, z = f.z - side * f.ux * off;
    const file = have[k % have.length];
    out.push({ file, name: STALL_NAMES[file], x, z, rot: Math.atan2(f.x - x, f.z - z), size: 4.6 });
  }
  return out;
})();
export const TEAHOUSE = (() => {
  const f = roadFrame(MARKET_ROAD, MARKET_TO + 4);
  const x = f.x + f.uz * 15, z = f.z - f.ux * 15;
  return { file: 'teahouse.glb', x, z, rot: Math.atan2(f.x - x, f.z - z), size: 13 };
})();
/** a watermill on the river nearest the village (worked out by world.ts, which knows where the water is) */
export const MILL_FILE = 'waterwheel.glb';
