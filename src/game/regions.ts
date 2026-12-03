// 四方 (outer.ts lays out the land): what stands out there and who lives there. Four towns, each built of the
// land's own Tripo models (敕勒川's felt yurts, 月泉镇's mud brick houses and caravan inn, 银溪寨's stilt houses round
// its drum tower, 望潮镇's granite fishermen's houses and its sea goddess's temple), the frontier pass 飞狐关 with its
// wall, the dead city 流沙故城, beacon towers on the desert roads, the covered bridge over the 银溪, the 蛊 altar in
// the swamp, the watch tower on 望海岬, piers and boats in the bay. Pure data: world.ts turns the pieces into
// buildings, render/Regions.tsx draws what's made in code (walls, fences, piers, fires), places.ts adds the folk.
import { CRESCENT, DEAD_CITY, HEADLANDS, OUTER_ROADS, PASS, SWAMP, TOWNS, alongRoad, coastX, riverAt, type Region } from './outer';
import { fit } from './props';
import type { Folk } from './places';

export interface Piece {
  file: string;
  x: number;
  z: number;
  /** the front (+z of the placement) faces this way */
  rot: number;
  size: number;
  /** only these block (open things), in the piece's own frame */
  posts?: [number, number, number][];
  /** seen, not solid (its solid parts are listed in OUTER_SOLIDS) */
  ghost?: boolean;
  /** afloat: stands on the water, not on the bottom */
  float?: boolean;
}
/** a block made in code: rammed earth or brick wall, a fence rail, a pier's deck. Solid (world.ts); drawn by
 * render/Regions.tsx in `mat` (a Builder material) */
export interface Solid {
  x: number;
  z: number;
  rot: number;
  hx: number;
  hz: number;
  h: number;
  mat: 'plaster' | 'pave' | 'plank' | 'log' | 'stone' | 'rock';
  /** its foot (else the ground under its middle) */
  y0?: number;
  /** how it's drawn: a wall with battlements, a fence of posts and rails, a deck on posts */
  look?: 'wall' | 'fence' | 'deck' | 'ruin';
  /** solid only (a model draws it) */
  hidden?: boolean;
}

const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** the distance to the nearest road beyond the old map */
function roadDist(x: number, z: number) {
  let best = Infinity;
  for (const r of OUTER_ROADS)
    for (let k = 1; k < r.pts.length; k++) {
      const [ax, az] = r.pts[k - 1], [bx, bz] = r.pts[k];
      if (Math.min(ax, bx) - best > x || Math.max(ax, bx) + best < x || Math.min(az, bz) - best > z || Math.max(az, bz) + best < z) continue;
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L));
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
    }
  return best;
}
const road = (name: string) => OUTER_ROADS.find((r) => r.name === name)!.pts;
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);

export const OUTER_PIECES: Piece[] = [];
export const OUTER_SOLIDS: Solid[] = [];
/** campfires, braziers (live flames, render/Fire.tsx) */
export const OUTER_FIRES: [number, number][] = [];
/** lanterns on posts (Builder lantern) */
export const OUTER_LAMPS: [number, number][] = [];
/** where each land's piece of story happens */
export const SPOTS: Record<string, { x: number; z: number; r: number; name: string }> = {};

/** the covered bridge over the 银溪 (set below): its middle, turn (the length runs along local x), length, ends */
export const BRIDGE: { x: number; z: number; rot: number; len: number; ends: [number, number][] } = { x: 0, z: 0, rot: 0, len: 0, ends: [] };

/** pieces round a town in rings, kept off the roads and out of `skip` (doors toward the middle) */
function ring(t: { x: number; z: number }, r: number, n: number, file: string, size: number, a0: number, skip?: (x: number, z: number) => boolean, jitter = 4) {
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * Math.PI * 2 + (hash(k, r) - 0.5) * 0.18;
    const rr = r + (hash(r, k) - 0.5) * jitter;
    const x = t.x + Math.cos(a) * rr, z = t.z + Math.sin(a) * rr;
    const g = fit(file, size);
    if (roadDist(x, z) < Math.max(g.hx, g.hz) + 5 || skip?.(x, z)) continue;
    if (OUTER_PIECES.some((p) => Math.hypot(p.x - x, p.z - z) < (Math.max(g.hx, g.hz) + fit(p.file, p.size).hx) * 0.95)) continue;
    OUTER_PIECES.push({ file, x, z, rot: face(x, z, t.x, t.z), size: size * (0.92 + hash(x, z) * 0.16) });
  }
}
/** the nearest spot to (x, z) at least `road` m off the roads and `gap` m clear of every piece placed so far */
function freeSpot(x: number, z: number, road = 4, gap = 1.5): [number, number] {
  const ok = (px: number, pz: number) =>
    roadDist(px, pz) > road &&
    OUTER_PIECES.every((p) => {
      const g = fit(p.file, p.size), c = Math.cos(p.rot), s = Math.sin(p.rot), dx = px - p.x, dz = pz - p.z;
      return Math.abs(dx * c - dz * s) > g.hx + gap || Math.abs(dx * s + dz * c) > g.hz + gap;
    });
  if (ok(x, z)) return [x, z];
  for (let r = 2; r < 40; r += 2)
    for (let k = 0; k < 16; k++) {
      const px = x + Math.cos((k / 16) * Math.PI * 2) * r, pz = z + Math.sin((k / 16) * Math.PI * 2) * r;
      if (ok(px, pz)) return [px, pz];
    }
  return [x, z];
}
/** a piece at a free spot near (x, z) */
function put(file: string, x: number, z: number, size: number, faceTo?: [number, number], road = 4) {
  const g = fit(file, size);
  const [px, pz] = freeSpot(x, z, road + Math.max(g.hx, g.hz), 1);
  OUTER_PIECES.push({ file, x: px, z: pz, rot: faceTo ? face(px, pz, faceTo[0], faceTo[1]) : 0, size });
  return [px, pz] as [number, number];
}
/** a run of wall from (x0, z0) to (x1, z1), in segments laid on the ground (stopping where it climbs too high) */
function wall(x0: number, z0: number, x1: number, z1: number, o: { h: number; w: number; mat: Solid['mat']; look: Solid['look']; seg?: number; gaps?: number[] }) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / (o.seg ?? 8)));
  const rot = Math.atan2(x1 - x0, z1 - z0);
  for (let k = 0; k < n; k++) {
    if (o.gaps?.includes(k)) continue;
    const t = (k + 0.5) / n;
    OUTER_SOLIDS.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, rot, hx: o.w / 2, hz: L / n / 2 + 0.15, h: o.h * (o.look === 'ruin' ? 0.45 + hash(k, L) * 0.6 : 1), mat: o.mat, look: o.look });
  }
}
/** a pen of posts and rails round (x, z), open on the side facing `gate` */
function pen(x: number, z: number, hw: number, hd: number, rot: number) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  const side = (ax: number, az: number, bx: number, bz: number) => {
    const [x0, z0] = at(ax, az), [x1, z1] = at(bx, bz);
    wall(x0, z0, x1, z1, { h: 1.3, w: 0.25, mat: 'log', look: 'fence', seg: 4 });
  };
  side(-hw, -hd, hw, -hd);
  side(-hw, -hd, -hw, hd);
  side(hw, -hd, hw, hd);
  side(-hw, hd, -hw * 0.35, hd); // the gate between
  side(hw * 0.35, hd, hw, hd);
}

// ================================================================ 北境 · 敕勒川, 飞狐关
{
  const T = TOWNS.north;
  // the elder's great yurt at the back, the others round the fire, two rings
  OUTER_PIECES.push({ file: 'bj-yurt.glb', x: T.x - 6, z: T.z - 34, rot: face(T.x - 6, T.z - 34, T.x, T.z), size: 15 });
  ring(T, 24, 7, 'bj-yurt.glb', 9, 0.4);
  ring(T, 46, 10, 'bj-yurt.glb', 9.5, 0.1);
  OUTER_FIRES.push(freeSpot(T.x - 10, T.z - 12, 6, 3));
  // the traders by the road in
  put('stall-weapons.glb', T.x - 14, T.z + 30, 5, [T.x, T.z + 30]);
  put('stall-pottery.glb', T.x + 20, T.z + 26, 5, [T.x, T.z + 26]);
  // the horse pen and the sheepfold north of the yurts, the 敖包 on the swell beyond
  pen(T.x + 52, T.z - 60, 13, 9, face(T.x + 52, T.z - 60, T.x, T.z));
  pen(T.x - 52, T.z - 58, 12, 8, face(T.x - 52, T.z - 58, T.x, T.z));
  OUTER_PIECES.push({ file: 'bj-obo.glb', x: T.x + 10, z: T.z - 118, rot: 0, size: 8 });
  SPOTS.obo = { x: T.x + 10, z: T.z - 118, r: 12, name: '敖包' };
  // 飞狐关: the gate across the north road where it leaves the mountains, a wall of brick either side up the slopes
  const G = 26;
  OUTER_PIECES.push({ file: 'bj-gate.glb', x: PASS.x, z: PASS.z, rot: 0, size: G, ghost: true });
  const gf = fit('bj-gate.glb', G);
  // (the gate is drawn by its model; only its two piers either side of the arch block)
  for (const s of [-1, 1]) OUTER_SOLIDS.push({ x: PASS.x + s * (gf.hx + 3.4) / 2, z: PASS.z, rot: 0, hx: (gf.hx - 3.4) / 2, hz: gf.hz * 0.9, h: gf.h * 0.55, mat: 'pave', look: 'wall', hidden: true });
  wall(PASS.x - gf.hx, PASS.wallZ, PASS.x - gf.hx - 130, PASS.wallZ - 6, { h: 7, w: 3.2, mat: 'pave', look: 'wall' });
  wall(PASS.x + gf.hx, PASS.wallZ, PASS.x + gf.hx + 130, PASS.wallZ + 4, { h: 7, w: 3.2, mat: 'pave', look: 'wall' });
  OUTER_FIRES.push([PASS.x - 9, PASS.z - 16], [PASS.x + 9, PASS.z - 16]);
  SPOTS.pass = { x: PASS.x, z: PASS.z - 20, r: 16, name: '飞狐关' };
  SPOTS.wolfcamp = { x: -930, z: -1660, r: 30, name: '狼王帐' };
}

// ================================================================ 西域 · 月泉镇, 流沙故城, 烽燧
{
  const T = TOWNS.west;
  // the caravan inn on the plaza, the well before it, mud brick houses round
  OUTER_PIECES.push({ file: 'xy-inn.glb', x: T.x - 24, z: T.z - 4, rot: face(T.x - 24, T.z - 4, T.x, T.z), size: 15 });
  put('well.glb', T.x + 4, T.z - 14, 3.4);
  ring(T, 32, 8, 'xy-house.glb', 11, 0.3);
  ring(T, 54, 11, 'xy-house.glb', 12, 0.05);
  // the market at the east gate: silk, dried fruit, pottery
  for (const [f, lx, lz] of [['stall-silk.glb', 26, -12], ['stall-fruit.glb', 24, 12], ['stall-pottery.glb', 36, 14]] as const) put(f, T.x + lx, T.z + lz, 5, [T.x + 30, T.z]);
  // the camel yard north east
  pen(T.x + 30, T.z - 52, 15, 10, face(T.x + 30, T.z - 52, T.x, T.z));
  for (const [lx, lz] of [[16, 14], [-12, 18], [10, -16]]) OUTER_LAMPS.push([T.x + lx, T.z + lz]);
  SPOTS.crescent = { x: CRESCENT.x + 30, z: CRESCENT.z - 60, r: 18, name: '月泉' };
  // 烽燧: beacon towers on the desert roads
  for (const [name, t, side] of [['西域道', 0.42, 1], ['沙州北道', 0.55, -1], ['沙州南道', 0.5, 1], ['沙州北道', 0.92, 1]] as const) {
    const a = alongRoad(name, t);
    const x = a.x - a.uz * 18 * side, z = a.z + a.ux * 18 * side;
    OUTER_PIECES.push({ file: 'xy-beacon.glb', x, z, rot: face(x, z, a.x, a.z), size: 7 });
  }
  SPOTS.beacon = (() => {
    const a = alongRoad('西域道', 0.42);
    return { x: a.x - a.uz * 18, z: a.z + a.ux * 18, r: 12, name: '烽燧' };
  })();
  // 流沙故城: broken walls round a square, the gate in the south wall, the stupa at the back
  const C = DEAD_CITY, W = 72;
  OUTER_PIECES.push({ file: 'xy-ruin.glb', x: C.x, z: C.z + W, rot: 0, size: 22, ghost: true });
  const rg = fit('xy-ruin.glb', 22);
  for (const s of [-1, 1]) OUTER_SOLIDS.push({ x: C.x + s * (rg.hx * 0.62), z: C.z + W, rot: 0, hx: rg.hx * 0.36, hz: rg.hz * 0.5, h: rg.h * 0.8, mat: 'plaster', look: 'ruin', hidden: true });
  wall(C.x - W, C.z + W, C.x - rg.hx, C.z + W, { h: 7, w: 3, mat: 'plaster', look: 'ruin', gaps: [3] });
  wall(C.x + rg.hx, C.z + W, C.x + W, C.z + W, { h: 7, w: 3, mat: 'plaster', look: 'ruin', gaps: [5] });
  wall(C.x - W, C.z - W, C.x - W, C.z + W, { h: 7, w: 3, mat: 'plaster', look: 'ruin', gaps: [4, 5, 13] });
  wall(C.x + W, C.z - W, C.x + W, C.z + W, { h: 7, w: 3, mat: 'plaster', look: 'ruin', gaps: [2, 9, 10] });
  wall(C.x - W, C.z - W, C.x + W, C.z - W, { h: 7, w: 3, mat: 'plaster', look: 'ruin', gaps: [6, 7, 15] });
  OUTER_PIECES.push({ file: 'xy-stupa.glb', x: C.x + 8, z: C.z - 44, rot: 0, size: 20 });
  for (const [lx, lz] of [[-42, -30], [-48, 20], [44, 32], [40, -24]]) OUTER_PIECES.push({ file: 'xy-house.glb', x: C.x + lx, z: C.z + lz, rot: hash(lx, lz) * 6.28, size: 10 });
  SPOTS.deadcity = { x: C.x, z: C.z + W + 10, r: 16, name: '流沙故城' };
}

// ================================================================ 南疆 · 银溪寨, 风雨桥, 瘴林, 蛊神坛
{
  const T = TOWNS.south;
  const drum = put('nj-drum.glb', T.x + 14, T.z - 14, 7.5, [T.x, T.z]);
  OUTER_FIRES.push(freeSpot(drum[0] - 9, drum[1] + 4, 4, 3));
  ring(T, 27, 7, 'nj-house.glb', 11, 0.2);
  ring(T, 48, 10, 'nj-house.glb', 12, 0.5);
  for (const [lx, lz] of [[-10, 14], [12, 12], [-14, -16], [14, -18]]) OUTER_LAMPS.push([T.x + lx, T.z + lz]);
  // 风雨桥: where the swamp path crosses the 银溪
  const p = road('瘴林小路');
  let best = p[0], bi = 0, deep = -999;
  p.forEach((q, i) => {
    const r = riverAt(q[0], q[1]);
    if (r.into > deep) (deep = r.into), (best = q), (bi = i);
  });
  const a = p[Math.max(0, bi - 3)], b = p[Math.min(p.length - 1, bi + 3)];
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
  const L = 34;
  BRIDGE.x = best[0];
  BRIDGE.z = best[1];
  BRIDGE.rot = Math.atan2(-dz / l, dx / l);
  BRIDGE.len = L;
  BRIDGE.ends = [
    [best[0] - (dx / l) * (L / 2 + 2), best[1] - (dz / l) * (L / 2 + 2)],
    [best[0] + (dx / l) * (L / 2 + 2), best[1] + (dz / l) * (L / 2 + 2)],
  ];
  SPOTS.bridge = { x: best[0], z: best[1], r: 14, name: '风雨桥' };
  // the swamp's altar where the path ends
  OUTER_PIECES.push({ file: 'nj-altar.glb', x: SWAMP.x + 8, z: SWAMP.z + 98, rot: face(SWAMP.x + 8, SWAMP.z + 98, SWAMP.x, SWAMP.z), size: 10 });
  SPOTS.swamp = { x: SWAMP.x + 60, z: SWAMP.z - 10, r: 30, name: '瘴林' };
}

// ================================================================ 东海 · 望潮镇, 望海岬, 鲸背岬
{
  const T = TOWNS.east;
  const shore = coastX(T.z);
  const sea = (x: number) => x > shore - 34;
  // the sea goddess's temple at the water, facing out
  OUTER_PIECES.push({ file: 'dh-mazu.glb', x: shore - 40, z: T.z - 30, rot: face(shore - 40, T.z - 30, shore + 100, T.z - 30), size: 15 });
  ring(T, 26, 7, 'dh-house.glb', 10, 0.6, (x) => sea(x));
  ring(T, 48, 11, 'dh-house.glb', 10.5, 0.2, (x) => sea(x));
  for (const [f, lx, lz] of [['stall-noodle.glb', 8, 18], ['stall-fruit.glb', -8, 20], ['stall-pottery.glb', 20, -16]] as const) put(f, T.x + lx, T.z + lz, 5, [T.x, T.z]);
  for (const [lx, lz] of [[14, 6], [-6, -14], [30, 20], [30, -10]]) OUTER_LAMPS.push([T.x + lx, T.z + lz]);
  // two piers out into the bay, boats at them and pulled up on the sand
  for (const [pz, len] of [[T.z + 18, 52], [T.z + 58, 40]]) {
    const x0 = coastX(pz) - 8;
    OUTER_SOLIDS.push({ x: x0 + len / 2, z: pz, rot: Math.PI / 2, hx: 1.6, hz: len / 2, h: 0.75, y0: -1.7, mat: 'plank', look: 'deck' });
    OUTER_PIECES.push({ file: 'dh-boat.glb', x: x0 + len * 0.6, z: pz + 5.5, rot: Math.PI / 2 + 0.05, size: 11, float: true });
  }
  for (const k of [0, 1, 2]) {
    const bz = T.z - 6 - k * 14, bx = coastX(bz) - 14;
    OUTER_PIECES.push({ file: 'dh-boat.glb', x: bx, z: bz, rot: Math.PI / 2 + (hash(k, 3) - 0.5) * 0.6, size: 9.5 });
  }
  // 望海楼 on the first headland, its signal fire on top
  const H0 = HEADLANDS[0];
  const tx = coastX(H0.z) - 30;
  OUTER_PIECES.push({ file: 'dh-tower.glb', x: tx, z: H0.z, rot: face(tx, H0.z, tx - 50, H0.z), size: 6.8 });
  SPOTS.tower = { x: tx - 12, z: H0.z, r: 12, name: '望海楼' };
  SPOTS.port = { x: shore - 30, z: T.z + 18, r: 14, name: '望潮镇码头' };
  // 鲸背岬: the pirates' fort (its den has the palisade), their boats on the beach under it
  const H1 = HEADLANDS[1];
  for (const k of [0, 1]) {
    const bz = H1.z + 70 + k * 16, bx = coastX(bz) - 12;
    OUTER_PIECES.push({ file: 'dh-boat.glb', x: bx, z: bz, rot: Math.PI / 2 - 0.3 + k * 0.5, size: 10 });
  }
}


// ================================================================ the folk of the four lands
const F = (name: string, model: string, x: number, z: number, lines: string[], o: Partial<Folk> = {}): Folk => {
  const [fx, fz] = freeSpot(x, z, 3, 1.2);
  return { name, model, x: fx, z: fz, lines, ...o };
};
export const REGION_FOLK: Folk[] = (() => {
  const out: Folk[] = [];
  const N = TOWNS.north, W = TOWNS.west, S = TOWNS.south, E = TOWNS.east;
  // 北境
  out.push(
    F('牧民长老 · 阿木古', 'npc-herder.glb', N.x - 4, N.z - 18, ['敕勒川的草，一年比一年矮。马也少了。', '狼帐的人从北边的雪山下来，见马就牵，见人就射。', '我们的祖辈说，天阙的钟一响，草原上的狼都要低头。'], {}),
    F('奶茶阿婆', 'npc-granny.glb', N.x + 8, N.z + 6, ['喝一碗咸奶茶，身上的伤就好一半。', '你们关里人喝不惯？多喝几碗就惯了。'], { heal: '阿婆给你盛了一碗滚烫的奶茶，伤口不那么疼了。' }),
    F('马贩 · 乌恩', 'npc-herder.glb', N.x + 40, N.z - 48, ['这几匹都是好马，跑起来像风。', '圈里那匹枣红的，你骑走试试？跑一圈就知道了。'], { walk: 6 }),
    F('牧童', 'npc-boy.glb', N.x - 40, N.z - 44, ['我家的羊会认人，你别吓着它们。', '昨晚我看见湖那边有狼的眼睛，一闪一闪的。'], { walk: 10 }),
    F('守关将军 · 秦烈', 'npc-general.glb', PASS.x + 6, PASS.z + 22, ['飞狐关守了三十年，没让一个胡骑进过关。', '可我手下只剩四十个兵了。狼帐的人越聚越多，关外的牧民也挡不住了。', '你从关里来？天阙的事，我们在关上也听说了。'], {}),
    F('关兵', 'npc-guard.glb', PASS.x - 7, PASS.z + 14, ['出了关就是草原，天大地大，别走丢了。', '晚上关外有狼嚎，分不清是狼还是人。'], {}),
  );
  // 西域
  out.push(
    F('胡商 · 康萨保', 'npc-hushang.glb', W.x + 10, W.z + 8, ['我的驼队从西边来，带着香料、琉璃和葡萄酒。', '可这条路上，马匪比沙子还多。上个月我丢了三十峰骆驼。', '你若肯帮我，月泉镇的商人都会记得你。'], {}),
    F('客栈老板娘 · 金娘', 'npc-merchantwoman.glb', W.x - 14, W.z + 4, ['进来歇歇脚，沙子里走一天，人都烤干了。', '酒是葡萄酿的，伤药是骆驼刺熬的，都管用。'], { heal: '金娘给你上了一层骆驼刺熬的药膏，又倒了一碗葡萄酒。' }),
    F('胡姬', 'npc-dancer.glb', W.x - 6, W.z - 12, ['客官，看一支胡旋舞吧？', '我从更西边来，那里的沙子是红的。'], {}),
    F('驼夫', 'npc-farmer.glb', W.x + 28, W.z - 44, ['骆驼比人能扛，三天不喝水也走得动。', '流沙故城？别去，那地方夜里有哭声。'], { walk: 8 }),
    F('西行僧', 'npc-monk.glb', W.x + 18, W.z + 30, ['贫僧往西天取经，走到这里，经还没取，鞋先磨破了三双。', '故城里那座塔，是古时候的佛塔。佛还在，人都走了。'], { walk: 5 }),
  );
  // 南疆
  out.push(
    F('寨老 · 龙公', 'npc-oldman.glb', S.x + 6, S.z + 4, ['银溪寨在这山上住了九代人。', '这个月，喝了银溪水的孩子都病了。是血蛊门的人在上游下了蛊。', '他们的蛊母住在瘴林深处，没人敢进去。'], {}),
    F('苗家姑娘 · 阿朵', 'npc-miaonv.glb', S.x - 10, S.z + 12, ['你是从山那边来的汉人？你的衣服真好看。', '我阿弟也病了。我认得进瘴林的路，可我一个人不敢去。', '过了风雨桥往南走，林子里的雾是有毒的，别待太久。'], {}),
    F('草医 · 吴婆', 'npc-granny.glb', S.x + 16, S.z - 14, ['山里的草，能毒人，也能救人。', '来，嚼一片这个叶子，伤好得快。'], { heal: '吴婆往你伤口上敷了嚼碎的草药，凉丝丝的。' }),
    F('银匠', 'npc-smith.glb', S.x - 20, S.z - 10, ['苗家的银子，一锤一锤打出来，戴在身上能辟邪。', '血蛊门的人最怕银子。'], {}),
    F('苗家孩子', 'npc-kid2.glb', S.x + 20, S.z + 20, ['鼓楼的鼓一响，全寨的人都要来。', '阿朵姐姐会唱歌，唱得可好听了。'], { walk: 8 }),
  );
  // 东海
  const shore = coastX(E.z);
  out.push(
    F('采珠女 · 阿蚌', 'npc-zhunv.glb', shore - 24, E.z + 14, ['我阿哥出海采珠，被海寇连人带船抓走了。', '鲸王的寨子在北边的鲸背岬上，夜里能看见火。', '我会水，可我打不过他们。'], {}),
    F('渔老大 · 陈三伯', 'npc-fisherman.glb', shore - 30, E.z + 26, ['打了一辈子鱼，没见过这么凶的海寇。', '他们不许我们出海，说海是鲸王的。', '望海楼上的烽火二十年没点了。点起来，沿海的渔船都会回来。'], {}),
    F('鱼丸摊 · 林嫂', 'npc-noodle.glb', E.x + 8, E.z + 22, ['一碗鱼丸汤，热乎乎的，喝了有力气。', '鱼是昨天的，今天没人敢出海。'], { heal: '林嫂端来一碗鱼丸汤，你喝完浑身暖和，伤也不疼了。' }),
    F('妈祖庙庙祝', 'npc-nun.glb', shore - 46, E.z - 18, ['娘妈保佑出海的人平安回来。', '庙里的香火断不得，海寇也不敢进庙。'], {}),
    F('渔家小子', 'npc-boy.glb', E.x - 10, E.z + 12, ['我长大要当船老大！', '你看那边的岛，退潮的时候能看见沉船。'], { walk: 12 }),
  );
  return out;
})();

/** each land's den kind (FOE_KINDS index) */
export const LAND_KIND: Record<Region, number> = { north: 7, west: 8, south: 9, east: 10 };
