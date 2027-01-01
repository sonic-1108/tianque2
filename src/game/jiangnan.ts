import { coast } from './tideData';
// 江南四景. Use the same banks, roads and bridge courses for the terrain, model and player.
import { shrines } from './celestials';
import { stalls } from './scenicFolk';
import { caveRoute } from './waterCave';
import { inLake, lakeLand, lakeSolids, lakeTrees, lakeRoute, lakeTrail } from './craneLake';
import { noise } from './noise';
export const riverZ = 156,
  floorY = 0.6,
  gateX = 556;
export const spans = [252, 312];
export const mill = { x: 342, y: 4.5, z: 146 };
export const hamlet = [
  [219, -1, 6, 2],
  [234, -1, 7, 1],
  [266, -1, 6, 2],
  [281, -1, 7, 2],
  [296, -1, 6, 1],
  [327, -1, 6, 1],
  [342, -1, 7, 2],
  [225, 1, 7, 1],
  [239, 1, 5, 2],
  [266, 1, 6, 1],
  [285, 1, 8, 2],
  [299, 1, 5, 1],
  [327, 1, 7, 2],
  [350, 1, 6, 1],
].map(([x, s, w, n]) => ({ x, z: riverZ + s * (27 + (x % 3)), s, w, n }));
export const stops = [
  ...coast,
  ...shrines,
  { x: 784, z: 280, name: '水帘洞', mark: '帘' },
  { x: 784, z: 156, name: '鹤鸣泽', mark: '鹤' },
  { x: 252, z: 156, name: '烟雨埠', mark: '埠' },
  { x: 342, z: 146, name: '柳溪水坊', mark: '坊' },
  { x: 440, z: 156, name: '金穗梯田', mark: '穗' },
  { x: 556, z: 156, name: '苍龙天门', mark: '龙' },
];
export const avenues = [
  [[520,156],[520,278]],[[520,254],[430,250]],[[540,365],[620,350],[610,270],[540,254]],[[540,365],[540,314],[520,304]],
  lakeRoute,
  caveRoute,
  [
    [252, 52],
    [252, 156],
  ],
  [
    [216, 137],
    [365, 137],
    [374, 156],
    [608, 156],
  ],
  [
    [216, 175],
    [365, 175],
    [374, 156],
  ],
  [
    [312, 137],
    [312, 175],
  ],
];
export const bridgeCourse = spans.flatMap((x) =>
  Array.from({ length: 32 }, (_, k) => {
    const t = k - 15.5,
      u = Math.abs(t / 16),
      y = floorY + 3.7 * (1 - u * u);
    return { x, z: riverZ + t, y, underside: y - 1.12 - 5 * u ** 4 };
  }),
);
export const scenerySolids = [
  ...lakeSolids,
  ...stalls.map(({ x, z }) => ({ x, z, hx: 1.43, hz: 0.46, h: 1.15 })),
  ...hamlet.map(({ x, z, w, n }) => ({ x, z, hx: w, hz: 5, h: 4.1 * n + 2.4 })),
  { x: mill.x, z: mill.z, hx: 7, hz: 1.65, h: 14, y0: -3 },
  { x: mill.x, z: 141, hx: 0.5, hz: 2.9, h: 4 },
  ...[-1, 1].map((s) => ({ x: gateX, z: riverZ + s * 29, hx: 6, hz: 6, h: 17 })),
  ...[-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: 440 + 3.4 * i, z: 156 + 3.4 * j, hx: 0.25, hz: 0.25, h: 6 }))),
  ...bridgeCourse.map(({ x, z, y, underside }) => ({
    x,
    z,
    y0: underside,
    underside,
    hx: 2.6,
    hz: 0.501,
    h: y - underside,
  })),
  ...bridgeCourse.flatMap(({ x, z, y }) =>
    [-1, 1].map((s) => ({ x: x + s * 2.43, z, y0: y, underside: y, hx: 0.09, hz: 0.501, h: 1.02 })),
  ),
];
export const inEast = (x: number, z: number) => x > 170 && x < 690 && z > 50 && z < 286;
export const canal = (x: number, z: number) => inLake(x, z) || (x > 166 && x < 374 && Math.abs(z - riverZ) < 22);
const ease = (u: number) => {
  u = Math.min(1, Math.max(0, u));
  return u * u * (3 - 2 * u);
};
export function fieldRadius(x: number, z: number) {
  const a = x - 440,
    b = (z - 156) * 1.04;
  return Math.hypot(a, b) + Math.sin(0.09 * b + 0.04 * a) * 4 + Math.sin(0.116 * a - 0.041 * b) * 3;
}
export function eastPath(x: number, z: number) {
  if (!inEast(x, z)) return lakeTrail(x, z);
  const v = Math.abs(z - riverZ);
  return Math.min(
    lakeTrail(x, z),
    Math.hypot(x - 252, Math.max(0, z - 194)),
    Math.hypot(x - 312, Math.max(0, v - 32)),
    Math.hypot(Math.max(0, 212 - x, x - 364), v - 19),
    Math.hypot(x - 365, Math.max(0, v - 20)),
    Math.hypot(Math.max(0, 365 - x, x - 615), v),
  );
}
export function reserved(x: number, z: number) {
  if (coast.some(s=>Math.abs(x-s.x)<s.r+2 && Math.abs(z-s.z)<s.r+2)) return true;
  if (shrines.some(s=>Math.abs(x-s.x)<s.r+2 && Math.abs(z-s.z)<s.r+2)) return true;
  return (
    inLake(x, z) ||
    lakeTrail(x, z) < 5 ||
    (inEast(x, z) &&
      ((x >= 206 && x <= 366 && Math.abs(z - riverZ) < 38) || fieldRadius(x, z) < 75 || eastPath(x, z) < 5))
  );
}
// Eroded limestone spires surround the pass. Don't raise the ground above the approach.
export const crags = [
  [-35, 5, 89, 17],
  [35, 3, 81, 18],
  [-51, 19, 68, 19],
  [58, -4, 53, 16],
  [-28, 38, 46, 15],
  [42, 47, 99, 19],
  [-65, 55, 109, 18],
  [70, 67, 83, 20],
  [25, 94, 67, 18],
  [-32, 106, 54, 17],
];
export function carveEast(x: number, z: number, h: number) {
  if (!inEast(x, z)) return lakeLand(x, z, h);
  const v = z - riverZ,
    u = Math.abs(v);
  if (x < 390) {
    const reach = ease((x - 190) / 20) * ease((389 - x) / 25) * ease((59 - u) / 20);
    h += (floorY - h) * reach;
    const d = Math.hypot(Math.max(0, x - 349), v);
    const bed = -5.4 + 6 * ease((d - 7) / 9);
    h += (bed - h) * ease((x - 170) / 26) * (1 - ease((d - 16) / 3));
  }
  if (x > 350 && x < 530) {
    const r = fieldRadius(x, z);
    const step = Math.max(0, Math.min(6, (72 - r) / 10));
    const top = 4 + 4.45 * (Math.floor(step) + ease(((step % 1) - 0.28) / 0.48));
    h += (top - h) * (1 - ease((r - 72) / 12));
    const road = 4 + 26.7 * ease((74 - Math.abs(x - 440)) / 62);
    h += (road - h) * (1 - ease((u - 4) / 6)) * ease((x - 362) / 10) * (1 - ease((x - 504) / 12));
  }
  if (x > 482) {
    const gate = ease((x - 482) / 38) * (1 - ease((x - 594) / 36)) * (1 - ease((u - 32) / 26));
    h += (4 - h) * gate;
    for (const [a, b, H, R] of crags) {
      const dx = x - gateX - b,
        dz = v - a;
      if (Math.abs(dx) > R * 1.65 || Math.abs(dz) > R * 1.65) continue;
      const d = Math.hypot(dx, dz) / R + 0.12 * noise(x * 0.14, z * 0.14);
      h += H * (1 - ease((d - 0.24) / 1.26)) * (0.94 + 0.06 * Math.cos(dx * 1.27)) * ease((u - 14) / 15);
    }
  }
  return lakeLand(x, z, h);
}
export const eastGrove = [
  ...lakeTrees,
  ...[
    [212, 133],
    [221, 179],
    [259, 134],
    [275, 180],
    [290, 132],
    [319, 180],
    [359, 132],
    [368, 182],
  ].map(([x, z]) => ({ x, z, kind: 1 as const, s: 1.06, pk: 'willow' as const })),
  ...[
    [209, 182],
    [244, 118],
    [258, 195],
    [274, 118],
    [304, 195],
    [355, 120],
    [358, 199],
    [391, 218],
    [409, 99],
    [459, 87],
    [474, 223],
  ].map(([x, z]) => ({ x, z, kind: 1 as const, s: 1.38, pk: 'blossom' as const })),
  ...[
    [511, 146],
    [538, 141],
    [541, 171],
    [568, 140],
    [575, 170],
    [596, 169],
    [523, 174],
    [584, 144],
  ].map(([x, z]) => ({ x, z, kind: 0 as const, s: 1.15, pk: 'pine' as const })),
];
