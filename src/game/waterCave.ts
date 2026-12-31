// 水帘洞. A low trail through the mountain. The vault has an open underside.
export const caveX = 784;
export const causeway = Array.from({ length: 66 }, (_, i) => ({
  x: caveX,
  z: 180.5 + i,
  y: 1 + 0.65 * Math.sin((Math.PI * i) / 65) ** 2,
}));
export const caveRoute = [
  [760, 156],
  [768, 172],
  [784, 176],
  [784, 242],
  [784, 262],
  [772, 270],
  [769, 280],
  [773, 291],
  [784, 295],
  [795, 291],
  [799, 280],
  [796, 270],
  [784, 262],
];
export const caveArea = (x: number, z: number) => Math.abs(x - caveX) < 46 && z >= 216 && z < 336;
const smooth = (v: number) => {
  const t = Math.min(1, Math.max(0, v));
  return t * t * (3 - 2 * t);
};
export function caveGround(x: number, z: number, h: number) {
  if (!caveArea(x, z)) return h;
  const u = Math.abs(x - caveX),
    w = smooth((z - 248) / 21),
    exit = 1 - smooth((z - 302) / 31);
  const pool = Math.hypot(u, z - 280);
  const floor = 1 - 6 * (1 - smooth((pool - 5) / 6));
  const foot = 10 + 11 * w;
  const sides = smooth((u - foot) / 11),
    // The 4 m terrain grid interpolates the back wall into the throne at z=297.55.
    // Keep only its central footing level through the next vertex row.
    end = smooth((z - 299) / 14) * Math.max(smooth((u - 4) / 4), smooth((z - 300) / 4));
  const crest = 38 + 4 * Math.sin(z * 0.26 + x * 0.42) + 2 * Math.cos(z * 0.12 + x * 0.73);
  const canyon = floor + (crest - floor) * Math.max(sides, end) * smooth((z - 232) / 19);
  const target = canyon - (1 - smooth((z - 230) / 14)) * 7;
  return h + (target - h) * smooth((z - 216) / 11) * (1 - smooth((u - 32) / 14)) * exit;
}
export const caveSolids = [
  ...[-1, 1].map((sign) => ({ x: caveX + sign * 7.65, z: 255.5, hx: 0.47, hz: 8.89, h: 9 })),
  { x: caveX + 21, z: 223, hx: 5, hz: 4.2, h: 20 },
  { x: caveX, z: 280, hx: 4.25, hz: 4.25, h: 14, posts: [[0, 0, 4.2]] as [number, number, number][] },
  ...causeway.map(({ x, y, z }) => ({ x, z, y0: y - 0.68, underside: y - 0.68, hx: 2.55, hz: 0.51, h: 0.68 })),
  { x: caveX, z: 276, hx: 21, hz: 30, y0: 14, underside: 14, h: 23 },
  ...[-1, 1].flatMap((sign) =>
    [252, 260, 270, 280, 290, 298].map((z) => ({
      x: caveX + sign * (z < 265 ? 11 : 20),
      z,
      hx: 1.6,
      hz: 2.1,
      h: 16,
    })),
  ),
];
