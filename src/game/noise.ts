// 2D gradient noise (deterministic), shared by the terrain (world.ts) and the lands beyond the rim (outer.ts). A leaf.
const PERM = (() => {
  const p = new Uint8Array(512);
  let s = 1337;
  const a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  return p;
})();
const GX = [1, -1, 1, -1, 1, -1, 0, 0];
const GZ = [1, 1, -1, -1, 0, 0, 1, -1];
function grad(h: number, x: number, z: number) {
  const g = h & 7;
  return GX[g] * x + GZ[g] * z;
}
/** Perlin noise, about -1..1 */
export function noise(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const X = xi & 255;
  const Z = zi & 255;
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
  const v = zf * zf * zf * (zf * (zf * 6 - 15) + 10);
  const aa = PERM[PERM[X] + Z], ab = PERM[PERM[X] + Z + 1], ba = PERM[PERM[X + 1] + Z], bb = PERM[PERM[X + 1] + Z + 1];
  const x1 = grad(aa, xf, zf) + u * (grad(ba, xf - 1, zf) - grad(aa, xf, zf));
  const x2 = grad(ab, xf, zf - 1) + u * (grad(bb, xf - 1, zf - 1) - grad(ab, xf, zf - 1));
  return (x1 + v * (x2 - x1)) * 1.4;
}

