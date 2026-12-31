import * as T from 'three';
import { Forge, type Pt } from './royalFigures';
import { V } from './landmarkBatch';

const { sin, cos, PI } = Math,
  tau = 2 * PI;
const gilt = '#dfa859',
  ink = '#101c2a',
  roof = '#163440',
  brass = '#935634',
  lamp = '#ffb44c';
const circle = (r: number, a: number, y: number): Pt => [r * sin(a), y, r * cos(a)];

// All stonework, flags, remote shrines and inlays go into the site's two shared draws.
export function buildStarArena(b: Forge, lit: Forge) {
  b.turned(
    0,
    0,
    0,
    [
      [13.2, -0.4],
      [13.2, 0],
      [0.001, 0],
    ],
    ink,
  );
  const steps = [2.8, 3.16, 4.9, 6.68, 8.54, 9.12, 11.56, 12.06, 13.13];
  const slate = ['#354854', '#405565', '#364d60', '#395363', '#3d5060'];
  for (let i = 1; i < steps.length; i++) {
    const r = steps[i - 1],
      end = steps[i],
      n = i < 4 ? 24 : 48;
    for (let j = 0; j < n; j++) {
      const a = (tau * (j + 0.5 * (i % 2))) / n;
      b.sheet(
        4,
        1,
        (u, v) => circle(r + 0.014 + (end - r - 0.028) * v, a + 0.002 + u * (tau / n - 0.004), 0.016),
        [1, 5, 7].includes(i) ? '#19303b' : slate[(j * 13 + i * 7 + Math.floor(j / 5)) % 5],
      );
    }
  }
  for (const r of steps) {
    lit.sheet(160, 1, (u, v) => circle(r - 0.023 + v * 0.046, tau * u, 0.024), r === 9.12 ? gilt : '#b18350');
  }
  // Interlocking fish with pearl eyes and eight directional seals.
  for (const s of [-1, 1]) {
    const a = s === 1 ? 0 : PI;
    b.sheet(
      64,
      2,
      (u, v) => {
        const p = u * PI;
        return [
          s * 2.8 * sin(p) * (v * Math.sqrt(1 + cos(p) ** 2) + (1 - v) * cos(p)),
          0.021,
          s * 2.8 * cos(p) * Math.abs(cos(p)),
        ];
      },
      s === 1 ? '#789495' : '#152738',
    );
    lit.sheet(
      24,
      1,
      (u, v) => [0.39 * v * sin(u * tau), 0.032, 1.4 * s + 0.39 * v * cos(u * tau)],
      a ? '#73d9e0' : lamp,
    );
  }
  for (let j = 0; j < 8; j++) {
    const a = (tau * j) / 8;
    for (let i = 0; i < 3; i++) {
      const r = 9.69 + 0.46 * i,
        broken = [7, 3, 5, 4, 0, 1, 2, 6][j] & (1 << i);
      for (const s of broken ? [-1, 1] : [0])
        lit.sheet(
          1,
          1,
          (u, v) => {
            const x = s ? s * (0.25 + u * 1.36) : (u - 0.5) * 3.22;
            return [r * sin(a) + x * cos(a) + v * 0.21 * sin(a), 0.036, r * cos(a) - x * sin(a) + v * 0.21 * cos(a)];
          },
          '#d5ac68',
        );
    }
    for (const dir of [-1, 1]) {
      lit.sheet(
        24,
        1,
        (u, v) => circle(3.16 + 5.36 * u, a + dir * (0.013 + 0.29 * sin(PI * u) ** 1.3 + v * 0.009), 0.03),
        '#ae884e',
      );
      lit.sheet(24, 1, (u, v) => circle(5.37 + 3.15 * u, a + dir * ((0.074 + 0.044 * v) * sin(PI * u)), 0.032), gilt);
    }
  }
  for (let j = 0; j < 96; j++) {
    lit.sheet(
      2,
      1,
      (u, v) => circle(12.08 + 0.98 * v, (tau * (j + 0.5 + (u - 0.5) * (0.86 - 0.78 * v))) / 96, 0.031),
      j % 3 ? '#88603c' : gilt,
    );
  }
  const cone = new T.CylinderGeometry(0.68, 1, 1, 8),
    tip = new T.CylinderGeometry(1, 0.39, 1, 7);
  function eave(x: number, y: number, z: number, r: number) {
    for (let j = 0; j < 8; j++) {
      const at = (u: number, v: number, h: number): Pt => {
        const a = (tau * (j + u)) / 8,
          d = r * (1 - 0.81 * v);
        return [x + d * sin(a), y + r * (0.65 * v * v + 0.14 * (2 * u - 1) ** 4 * (1 - v) + h), z + d * cos(a)];
      };
      b.sheet(4, 4, (u, v) => at(u, v, 0), roof);
      lit.sheet(4, 1, (u, v) => at(u, 0, -v * 0.049), gilt);
      b.sheet(1, 4, (u, v) => at(u * 0.11, v, 0.018), brass);
    }
  }
  for (let j = 0; j < 8; j++) {
    const a = ((j + 0.5) * tau) / 8 - (j === 5 ? 0.3 : 0),
      x = 18.6 * sin(a),
      z = 18.6 * cos(a);
    const blue = j % 2 === 1;
    b.turned(
      x,
      0,
      z,
      [
        [1.26, -1],
        [1.26, 0.47],
        [0.86, 0.72],
        [0.72, 1.52],
        [0.51, 1.63],
        [0.42, 5.51],
        [0.88, 5.88],
        [0.88, 6.1],
      ],
      ink,
    );
    for (const y of [0.45, 1.53, 5.63, 6.08])
      b.put(cone, V(x, y, z), V(y < 1 ? 1.32 : y > 6 ? 1 : 0.79, 0.16, y < 1 ? 1.32 : y > 6 ? 1 : 0.79), gilt);
    lit.put(cone, V(x, 6.81, z), V(0.77, 1.41, 0.77), lamp);
    for (let k = 0; k < 6; k++) {
      const xx = x + 0.73 * sin((k * tau) / 6),
        zz = z + 0.73 * cos((k * tau) / 6);
      b.rod(V(xx, 6, zz), V(xx, 7.6, zz), 0.064, ink);
    }
    eave(x, 7.46, z, 1.78);
    b.rod(V(x, 8.1, z), V(x, 11.1, z), 0.089, brass);
    b.put(cone, V(x, 11.35, z), V(0.18, 0.66, 0.18), gilt);
    // Swallowtail silk and an embroidered border.
    const flag = (u: number, v: number): Pt => {
      const d = 0.09 + u * 4.8,
        wind = 0.49 * sin(u * 8 + v + j) * u;
      return [
        x + d * cos(a) + wind * sin(a),
        10.85 + 0.32 * sin(u * 6 + j) * u - 1.61 * v - 0.23 * u + u ** 6 * (v - 0.5),
        z - d * sin(a) + wind * cos(a),
      ];
    };
    b.sheet(16, 3, (u, v) => flag(u, 0.05 + 0.9 * v), blue ? '#175278' : '#a42a24');
    for (const side of [0, 0.95]) lit.sheet(16, 1, (u, v) => flag(u, side + 0.05 * v), gilt);
  }
  // Hanging mountains clear the approach and leave a gap under the islands.
  for (let j = 0; j < 7; j++) {
    const a = (tau * (j + 0.51)) / 7,
      r = 53 + 10 * sin(j * 13),
      x = r * sin(a),
      z = r * cos(a),
      y = 17 + 5 * cos(j * 9);
    for (let k = 0; k < 15; k++) {
      const h = k ? 4 + 5 * sin(k * 13 + j) ** 2 : 10,
        w = k ? 2.4 : 6;
      b.put(
        tip,
        V(x + (k ? 5 : 0) * sin(k * 2.4), y - h / 2 - 0.37 * (k % 4), z + (k ? 5 : 0) * cos(k * 2.4)),
        V(w, h, w),
        k % 2 ? '#314152' : '#273744',
      );
    }
    // Dwarf pines fan out over the edge of each cliff.
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + j,
        px = x + 5 * sin(a),
        pz = z + 5 * cos(a),
        h = 1.2 + 2.1 * sin(k + 2 * j) ** 2;
      b.rod(V(px, y - 0.95, pz), V(px + sin(a), y + h, pz + cos(a)), 0.17, '#3e2b25');
      for (let m = 0; m < 3; m++) {
        const w = 1.74 - 0.29 * m;
        b.put(
          cone,
          V(px + sin(a) * (1 + 0.36 * m), y + h - 0.71 + m * 0.48, pz + cos(a)),
          V(w, 0.78, w),
          m === 2 ? '#3c6754' : '#16433c',
        );
      }
    }
    for (let k = 0; k < 3 + (j % 3); k++) {
      const w = 3.76 - k * 0.5,
        h = y + k * 3.18;
      b.put(cone, V(x, h, z), V(w * 0.65, 2.86, w * 0.65), '#582a28');
      lit.put(cone, V(x, h + 0.64, z), V(w * 0.64, 0.54, w * 0.64), lamp);
      eave(x, h + 1.17, z, w);
    }
  }
  for (const r of [12, 12.5, 14.35, 14.63]) {
    const target = r === 12.5 || r === 14.63 ? lit : b;
    target.put(
      new T.TorusGeometry(r, target === lit ? 0.072 : 0.27, 7, 128),
      V(0, 17, 49),
      V(1, 1, 1),
      target === lit ? gilt : brass,
    );
  }
  for (let j = 0; j < 64; j++) {
    const a = (tau * j) / 64;
    lit.sheet(
      1,
      1,
      (u, v) => {
        const p = a + (u - 0.5) * 0.025;
        const r = 12.56 + v * (j % 4 ? 0.94 : 1.73);
        return [r * sin(p), 17 + r * cos(p), 49];
      },
      gilt,
    );
  }
}
