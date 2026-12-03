// The map picture of the whole 4 km world (public/world_map.jpg, 2 m a pixel): drawn from the terrain itself, in the
// manner of the owner's painted map of the old middle (bright meadows, olive hills lit from the north west with warm
// crests, white snow, blue water, dark woods). The minimap and the big map lay the painted map over its middle.
// Run: npx tsx tools/worldmap.mts && python3 -c "..." (see the end of this file's output)
import { writeFileSync } from 'fs';
const W = await import('../src/game/world');
const { WORLD_R, groundHeight, biomeAt, WATER_Y, TREES } = W;
const N = 2048, P = (2 * WORLD_R) / N;
// how wooded each pixel is (trees counted, then blurred)
const wood = new Float32Array(N * N);
for (const t of TREES) {
  const i = Math.floor((t.x + WORLD_R) / P), j = Math.floor((t.z + WORLD_R) / P);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) {
    const ii = i + a, jj = j + b;
    if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
    wood[jj * N + ii] += Math.exp(-(a * a + b * b) / 5) * 0.35;
  }
}
const buf = Buffer.alloc(N * N * 3);
const b: [number, number, number, number] = [0, 0, 0, 0];
const L = [-0.6, 0.62, -0.5];
const Ln = Math.hypot(...L);
const lerp = (c: number[], d: number[], t: number) => c.map((v, k) => v + (d[k] - v) * Math.max(0, Math.min(1, t)));
for (let j = 0; j < N; j++) {
  for (let i = 0; i < N; i++) {
    const x = -WORLD_R + (i + 0.5) * P, z = -WORLD_R + (j + 0.5) * P;
    const h = groundHeight(x, z), e = 4;
    const hx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e), hz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e);
    const nl = Math.hypot(hx, 1, hz);
    const lit = (-hx * L[0] + L[1] - hz * L[2]) / nl / Ln; // 0..1
    const slope = Math.hypot(hx, hz);
    biomeAt(x, z, b);
    const [sand, lush, steppe, beach] = b;
    // meadow, by land
    let c = [138, 166, 52];
    c = lerp(c, [176, 168, 92], steppe);
    c = lerp(c, [70, 118, 40], lush);
    c = lerp(c, [222, 190, 128], sand);
    c = lerp(c, [232, 214, 168], beach);
    // hills: olive, warm on the lit crests
    const hill = Math.min(1, Math.max(0, (slope - 0.25) * 1.6) + Math.max(0, (h - 30) / 90));
    c = lerp(c, sand > 0.4 ? [180, 128, 84] : [96, 108, 46], hill * 0.8);
    // woods
    c = lerp(c, lush > 0.4 ? [34, 72, 30] : [44, 82, 34], Math.min(0.85, wood[j * N + i]));
    // snow
    if (h > 92) c = lerp(c, [236, 238, 246], Math.min(1, (h - 92) / 18) * (slope < 1.2 ? 1 : 0.4));
    // light: shade the slopes facing away, warm highlights on the ones facing the light
    const sh = 0.45 + 0.75 * lit;
    c = c.map((v) => v * sh);
    if (lit > 0.85 && slope > 0.3) c = lerp(c, [255, 245, 170], (lit - 0.85) * 3 * Math.min(1, slope));
    // water
    if (h < WATER_Y - 0.05) {
      const d = Math.min(1, (WATER_Y - h) / 10);
      c = lerp([70, 150, 220], [22, 70, 140], d);
      if (WATER_Y - h < 0.6) c = lerp(c, [120, 190, 225], 0.5);
    }
    for (let k = 0; k < 3; k++) buf[(j * N + i) * 3 + k] = Math.max(0, Math.min(255, Math.round(c[k])));
  }
}
writeFileSync(process.argv[2] ?? '/tmp/world_map.rgb', buf);
console.log('ok', N, 'px; convert: python3 -c "from PIL import Image; Image.frombytes(\'RGB\',(2048,2048),open(\'/tmp/world_map.rgb\',\'rb\').read()).save(\'public/world_map.jpg\', quality=85)"');
