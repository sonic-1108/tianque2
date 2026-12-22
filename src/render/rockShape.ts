// A boulder that reads as stone, not a twelve-sided die (owner 2026-12: the low-poly lumps looked like mosaic): an
// icosphere pushed out and in by two scales of ripple, its bottom flattened where it sits, smooth normals. Seeded, so
// every copy of a place draws the same rocks. Has a box-projected uv for textured materials.
import * as THREE from 'three';

const nz = (x: number, y: number) => Math.sin(x * 1.7 + Math.sin(y * 0.9) * 2) * 0.5 + Math.sin(x * 0.6 - y * 1.3) * 0.35 + Math.sin(x * 3.1 + y * 2.2) * 0.15;
const cache = new Map<number, THREE.BufferGeometry>();
/** a unit-sized lump (about 1 across each way); clone it before scaling or moving */
export function lumpGeo(seed: number, detail = 3): THREE.BufferGeometry {
  const key = Math.round(seed * 1000) * 10 + detail;
  let g = cache.get(key);
  if (!g) {
    g = new THREE.IcosahedronGeometry(1, detail);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const vx = P.getX(i), vy = P.getY(i), vz = P.getZ(i);
      const k = 1 + nz(vx * 2.1 + seed, vz * 2.3 + vy) * 0.16 + nz(vx * 5.3 - vy * 4.1 + seed, vz * 4.7) * 0.06 + nz(vx * 11 + seed, vy * 9 - vz * 7) * 0.025;
      P.setXYZ(i, vx * k, Math.max(-0.35, vy) * k, vz * k);
    }
    g.computeVertexNormals();
    const uv: number[] = [];
    for (let i = 0; i < P.count; i++) uv.push((P.getX(i) + P.getZ(i)) * 1.4, P.getY(i) * 1.4);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cache.set(key, g);
  }
  return g.clone();
}
