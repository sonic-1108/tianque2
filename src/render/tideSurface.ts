import * as T from 'three';
import { Forge } from './royalFigures';

// Fine detail follows the large forms in the same index buffer. A distant
// island can skip its trim without extra draw calls or another set of vertices.
export class CoastBatch extends Forge {
  private trim: number[] = [];
  override put(g: T.BufferGeometry, p: T.Vector3, s: T.Vector3, col: string, q?: T.Quaternion) {
    const start = this.indices.length;
    super.put(g, p, s, col, q);
    if (!g.boundingBox) g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new T.Vector3()).multiply(s);
    const longest = Math.max(size.x, size.y, size.z);
    const thin = Math.min(size.x, size.y, size.z) < 0.32;
    if (longest < 3.65 || (thin && longest < 26)) {
      for (let k = start; k < this.indices.length; k++) this.trim.push(this.indices[k]);
      this.indices.length = start;
    }
  }
  override bake() {
    const farCount = this.indices.length;
    for (const k of this.trim) this.indices.push(k);
    this.trim.length = 0;
    const geometry = super.bake();
    geometry.userData.farCount = farCount;
    return geometry;
  }
}

// Seamless multiscale grain, generated once. Mipmaps keep the incised stone
// and the salt-streaked copper from shimmering when viewed across a court.
export function seaGrain() {
  const n = 256,
    pixels = new Uint8Array(n * n * 4);
  const field = new Float32Array(n * n);
  let seed = 27351;
  for (const scale of [4, 8, 16, 32, 64, 128, 256]) {
    const samples = Float32Array.from({ length: scale * scale }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296 - 0.5;
    });
    const at = (x: number, y: number) => samples[(x % scale) + scale * (y % scale)];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * scale) / n,
          v = (y * scale) / n,
          i = Math.floor(u),
          j = Math.floor(v);
        const a = u - i,
          b = v - j;
        const h =
          (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) + b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1));
        field[y * n + x] += h;
      }
  }
  for (let k = 0; k < field.length; k++) {
    const h = field[k],
      patina = Math.max(0, Math.min(1, (h - 0.5) * 1.3));
    const shade = Math.min(255, Math.max(126, 222 + 31 * h));
    pixels[4 * k] = shade * (1 - 0.24 * patina);
    pixels[4 * k + 1] = shade;
    pixels[4 * k + 2] = shade * (1 - 0.065 * patina);
    pixels[4 * k + 3] = 255;
  }
  const texture = new T.DataTexture(pixels, n, n);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export function saltWeather(mesh: T.Mesh, grain: T.DataTexture) {
  const geo = mesh.geometry,
    { position: p, color, normal } = geo.attributes;
  const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k),
      y = p.getY(k),
      z = p.getZ(k);
    uv.setXY(k, (x + 0.48 * y) / 4.9, (z - 0.73 * y) / 4.9);
    const shade = (0.74 + 0.26 * Math.min(1, Math.max(0, y / 1.34))) * (0.86 + 0.14 * normal.getY(k));
    color.setXYZ(k, color.getX(k) * shade, color.getY(k) * shade, color.getZ(k) * shade);
  }
  geo.setAttribute('uv', uv);
  const material = mesh.material as T.MeshStandardMaterial;
  material.map = grain;
  material.bumpMap = grain;
  material.bumpScale = 0.072;
  material.roughness = 0.69;
  mesh.receiveShadow = true;
}
