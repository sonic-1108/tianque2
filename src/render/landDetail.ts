import * as THREE from 'three';

// One seamless field shared by earth, cliff faces and moving water. A mipmapped lookup
// replaces five octaves of per-pixel noise and, for water, three separate height samples.
// RG stores the slope, B the elevation, A the fine-grained part of the elevation.
const SIZE = 256;
let field: THREE.DataTexture | undefined;

export function landDetail() {
  if (field) return field;
  const heights = new Float32Array(SIZE * SIZE);
  const grain = new Float32Array(SIZE * SIZE);
  let seed = 13019;
  for (let cells = 8; cells <= SIZE / 2; cells *= 2) {
    const lattice = new Float32Array(cells * cells);
    for (let i = 0; i < lattice.length; i++) {
      seed = (seed * 16807) % 2147483647;
      lattice[i] = seed / 2147483647;
    }
    const mask = cells - 1;
    const weight = (4 / cells) * (32 / 31);
    for (let y = 0; y < SIZE; y++) {
      const v = (y * cells) / SIZE;
      const row = Math.floor(v);
      const top = row * cells, bottom = ((row + 1) & mask) * cells;
      const fy = v - row, sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < SIZE; x++) {
        const u = (x * cells) / SIZE;
        const left = Math.floor(u), right = (left + 1) & mask;
        const fx = u - left, sx = fx * fx * (3 - 2 * fx);
        const a = lattice[top + left] * (1 - sx) + lattice[top + right] * sx;
        const b = lattice[bottom + left] * (1 - sx) + lattice[bottom + right] * sx;
        const h = a * (1 - sy) + b * sy;
        const i = y * SIZE + x;
        heights[i] += h * weight;
        if (cells >= 64) grain[i] += h * (cells === 64 ? 0.4 : 0.6);
      }
    }
  }
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  const mask = SIZE - 1;
  for (let y = 0; y < SIZE; y++) {
    const row = y * SIZE;
    const up = ((y - 1) & mask) * SIZE, down = ((y + 1) & mask) * SIZE;
    for (let x = 0; x < SIZE; x++) {
      const i = row + x;
      data[i * 4] = 127.5 + 1500 * (heights[row + ((x + 1) & mask)] - heights[row + ((x - 1) & mask)]);
      data[i * 4 + 1] = 127.5 + 1500 * (heights[down + x] - heights[up + x]);
      data[i * 4 + 2] = 255 * heights[i];
      data[i * 4 + 3] = 255 * grain[i];
    }
  }
  field = new THREE.DataTexture(new Uint8Array(data.buffer), SIZE, SIZE);
  field.wrapS = field.wrapT = THREE.RepeatWrapping;
  field.magFilter = THREE.LinearFilter;
  field.minFilter = THREE.LinearMipmapLinearFilter;
  field.generateMipmaps = true;
  field.anisotropy = 2;
  field.needsUpdate = true;
  return field;
}
