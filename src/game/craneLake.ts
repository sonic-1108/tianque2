import { caveArea, caveGround, caveSolids } from './waterCave';
import { noise } from './noise';
export const lotusX = 784,
  lotusZ = 156;
const fade = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
export const lakeZone = (x: number, z: number) => x >= 600 && x <= 948 && z >= 44 && z <= 336;
export const inLake = (x: number, z: number) =>
  caveArea(x, z) || (Math.abs(x - lotusX) < 110 && Math.abs(z - lotusZ) < 90);
export const shoreWalk = [680, 808].map((x0) =>
  Array.from({ length: 81 }, (_, k) => {
    const x = x0 + k;
    const z = lotusZ + 8 * Math.sin((k * Math.PI) / 40) ** 3;
    return { x, z, y: 1 + 2.2 * Math.sin((k * Math.PI) / 80) ** 2 };
  }),
);
export const lakeRoute = [
  [608, 156],
  [668, 156],
  ...shoreWalk[0].filter((_, k) => k % 5 === 0).map((p) => [p.x, p.z]),
  [768, 140],
  [784, 136],
  [800, 140],
  ...shoreWalk[1].filter((_, k) => k % 5 === 0).map((p) => [p.x, p.z]),
  [914, 156],
];
export function lakeTrail(x: number, z: number) {
  if (!lakeZone(x, z)) return Infinity;
  const d = Math.hypot(x - lotusX, z - lotusZ);
  if (x < 680 || x > 888) return Math.hypot(z - 156, Math.max(0, x - 914));
  return Math.abs(d - 20);
}
export function lakeLand(x: number, z: number, h: number) {
  if (!lakeZone(x, z)) return h;
  const u = x - lotusX,
    v = z - lotusZ,
    d = Math.hypot(u, v);
  const r = Math.hypot(u, v * 1.24) + noise(0.044 * x, 0.044 * z) * 6 * fade((Math.abs(v) - 12) / 14);
  const rim = fade((r - 103) / 24);
  const bed = 1 - 7 * fade((d - 28) / 12) * (1 - fade((r - 85) / 12));
  h += (bed - h) * (1 - rim);
  if (Math.abs(v) < 18)
    h +=
      (1 - h) *
      (1 - fade((Math.abs(v) - 5) / 13)) *
      fade((x - 600) / 28) *
      (1 - fade((x - 906) / 25)) *
      fade((Math.abs(u) - 92) / 10);
  if (z > 229 && z < 305 && x > 687 && x < 927) {
    const ridge = Math.sin(((x - 687) / 240) * Math.PI) ** 2 * Math.sin(((z - 229) / 76) * Math.PI) ** 2;
    h += ridge * (48 + 38 * noise(x * 0.05, z * 0.05) + 19 * Math.cos(x * 0.21));
  }
  return caveGround(x, z, h);
}
export const lakeSolids = [
  ...caveSolids,
  { x: lotusX, z: lotusZ, hx: 12, hz: 12, h: 12, posts: [[0, 0, 12]] as [number, number, number][] },
  ...shoreWalk.flatMap((line) =>
    line.flatMap(({ x, y, z }) => [
      { x, z, y0: y - 0.56, underside: y - 0.56, hx: 0.51, hz: 2.92, h: 0.56 },
      ...[-1, 1].map((sign) => ({ x, z: z + sign * 2.75, y0: y, underside: y, hx: 0.51, hz: 0.1, h: 1.12 })),
    ]),
  ),
];
export const lakeTrees = Array.from({ length: 54 }, (_, k) => {
  const a = ((k + 0.25) * 2 * Math.PI) / 54,
    r = 103 + 6 * Math.sin(k * 9);
  return {
    x: lotusX + Math.cos(a) * r,
    z: lotusZ + Math.sin(a) * r * 0.81,
    kind: 1 as const,
    s: 1.24 + 0.36 * Math.cos(k * 4),
    pk: k % 5 === 0 ? ('willow' as const) : ('blossom' as const),
  };
}).filter((t) => Math.abs(t.z - lotusZ) > 9 && !caveArea(t.x, t.z));
