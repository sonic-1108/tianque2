import * as T from 'three';
import { BuddhaCourt } from '../game/celestials';
import { Forge, type Pt, Sculpture, series, gold, light, bronze, black, ivory, ruby } from './royalFigures';
import { V } from './landmarkBatch';
const { sin, cos, PI } = Math,
  TAU = 2 * PI;
function figure(i: number) {
  const main = i === 0,
    skin = main ? '#efb05b' : '#f1bc83',
    robe = ['#be5a1b', ivory, '#087672', '#4485b3', ruby][i];
  const b = new Forge(),
    halo = new Sculpture(),
    hair = '#23233a';
  b.turned(
    0,
    0,
    0,
    [
      [2.54, 0],
      [2.54, 0.19],
      [2.29, 0.23],
      [2.03, 0.57],
      [2.12, 0.74],
      [2.48, 1.01],
      [0.001, 1.01],
    ],
    bronze,
  );
  for (const y of [0.2, 0.69, 1.03]) b.hoop([0, y, 0], y === 0.69 ? 2.11 : 2.46, 0.058, light, true);
  // Overlapping pointed petals with a central rib, turned up along the rim.
  for (let layer = 0; layer < 2; layer++)
    for (let j = 0; j < 20; j++) {
      const a = ((j + 0.5 * layer) * TAU) / 20;
      const petal = (u: number, v: number): Pt => {
        const w = 2 * u - 1,
          theta = a + 0.225 * w * Math.pow(sin(v * PI), 0.74);
        const r = 1.93 + 0.79 * v - 0.26 * layer + 0.173 * sin(v * PI) * (1 - w * w);
        return [sin(theta) * r, 0.33 + 0.82 * v * v + 0.285 * layer + 0.075 * w * w * sin(PI * v), cos(theta) * r];
      };
      b.sheet(8, 10, petal, layer ? gold : '#b8612a');
      for (const u of [0, 0.5])
        b.line(
          series(10, (v) => petal(u, v)),
          0.018,
          layer ? light : gold,
          0.15,
          12,
        );
    }
  b.oval([0, 2.83, 0], [1.25, 1.64, 0.81], robe);
  b.oval([0, 3.93, 0.12], [0.64, 0.68, 0.46], skin);
  for (const s of [-1, 1]) {
    b.oval([s * 0.89, 1.57, 0.37], [1.24, 0.6, 1.12], robe, s * 0.097);
    b.oval([s * 1.12, 2.92, 0.16], [0.51, 1.08, 0.59], robe, s * 0.25);
    for (let j = 0; j < 6; j++)
      b.line(
        series(10, (t) => [
          s * (0.13 + 1.78 * t),
          1.29 + 0.102 * j + 0.08 * sin(t * PI),
          0.4 + (1.07 - 0.017 * j) * sin(PI * (0.21 + 0.71 * t)),
        ]),
        0.032,
        j % 2 ? bronze : gold,
      );
    b.oval([s * 0.666, 4.92, 0.02], [0.148, 0.44, 0.14], skin);
    b.oval([s * 0.714, 4.96, 0.13], [0.065, 0.23, 0.038], bronze);
    if (!main) b.hoop([s * 0.71, 4.48, 0.095], 0.134, 0.032, gold);
  }
  for (let j = 0; j < 9; j++)
    b.line(
      series(18, (t) => [2.2 * t - 1.1, 3.73 - 0.13 * j - 0.6 * sin(PI * t) + 0.38 * t, 0.46 + 0.426 * sin(t * PI)]),
      j === 0 ? 0.067 : 0.032,
      j % 3 ? gold : light,
    );
  // A single carved face, with the eyelids and lips seated on its contours.
  const width = (y: number) => 0.706 * Math.sqrt(Math.max(0.0001, 1 - ((y - 5) / 0.946) ** 2)) * (main ? 1 : 0.94);
  const front = (x: number, y: number) => {
    const g = (x: number, y: number) => Math.exp(-x * x - y * y),
      u = Math.abs(x);
    return (
      Math.sqrt(Math.max(0, 1 - (x / width(y)) ** 2)) *
      (width(y) +
        0.146 * g(x / 0.103, (y - 4.94) / 0.271) +
        0.105 * g(x / 0.137, (y - 4.793) / 0.084) +
        0.072 * g((u - 0.31) / 0.197, (y - 4.81) / 0.166) -
        0.036 * g((u - 0.271) / 0.154, (y - 5.04) / 0.067) +
        0.067 * g(x / 0.274, (y - 4.56) / 0.127))
    );
  };
  const faceStart = b.pos.length;
  b.sheet(
    84,
    66,
    (u, v) => {
      const a = (u - 0.5) * TAU,
        y = 5 + 0.945 * cos(v * PI),
        x = width(y) * sin(a);
      return [x, y, cos(a) > 0 ? front(x, y) : width(y) * cos(a)];
    },
    skin,
  );
  // Warm glaze at the cheeks and under the brow. Keep the lip seam shallow.
  const tint = new T.Color(),
    umber = new T.Color('#803622');
  for (let j = faceStart; j < b.pos.length; j += 3) {
    const x = Math.abs(b.pos[j]),
      y = b.pos[j + 1];
    if (b.pos[j + 2] < 0.25) continue;
    const shade = (a: number, h: number) => Math.exp(-a * a - h * h);
    tint
      .set(skin)
      .lerp(
        umber,
        0.41 * shade((x - 0.265) / 0.197, (y - 5.026) / 0.108) +
          0.32 * shade((x - 0.106) / 0.061, (y - 4.84) / 0.147) +
          0.27 * shade((x - 0.419) / 0.164, (y - 4.754) / 0.114) +
          0.39 * shade(x / 0.179, (y - 4.57) / 0.068),
      );
    tint.toArray(b.colors, j);
  }
  for (const side of [-1, 1]) {
    const x = 0.085 * side;
    b.oval([x, 4.752, front(x, 4.752)], [0.032, 0.013, 0.016], '#9d4a29', side * 0.28);
  }
  b.oval([0, 5.54, -0.05], [0.746, 0.597, 0.707], hair);
  b.oval([0, 6.03, -0.1], [0.327, 0.403, 0.35], hair);
  if (main) {
    for (let m = 0; m < 7; m++) {
      const r = m < 5 ? 0.73 * Math.sqrt(1 - (m / 5.6) ** 2) : 0.304,
        n = Math.round((27 * r) / 0.73);
      for (let j = 0; j < n; j++) {
        const a = (TAU * (j + 0.5 * (m % 2))) / n;
        b.oval(
          [r * sin(a), 5.48 + m * 0.137 - 0.104 * cos(2 * a) * r, r * cos(a) - 0.05],
          [0.099, 0.108, 0.092],
          j % 2 ? hair : '#33334a',
        );
      }
    }
  } else {
    for (let m = -3; m <= 3; m++) {
      const a = m * 0.431;
      b.oval([0.676 * sin(a), 5.8, 0.676 * cos(a)], [0.166, 0.67 - Math.abs(m) * 0.11, 0.104], gold, -a * 0.32);
      b.oval([0.76 * sin(a), 5.78, 0.76 * cos(a)], [0.076, 0.16, 0.07], m === 0 ? ruby : light);
    }
  }
  for (const s of [-1, 1]) {
    b.line(
      series(12, (t) => [
        s * (0.09 + 0.435 * t),
        5.158 + 0.084 * sin(PI * t) - 0.047 * t,
        front(0.09 + 0.435 * t, 5.158 + 0.084 * sin(PI * t) - 0.047 * t) + 0.006,
      ]),
      0.033,
      hair,
      0.22,
    );
    b.line(
      series(12, (t) => [
        s * (0.101 + 0.385 * t),
        5.005 - 0.051 * sin(PI * t) + 0.031 * t,
        front(0.101 + 0.385 * t, 5.005 - 0.051 * sin(PI * t) + 0.031 * t) + 0.006,
      ]),
      0.024,
      black,
      0.48,
    );
  }
  b.oval([0, 5.263, front(0, 5.263)], [0.037, 0.041, 0.038], light);
  b.line(
    series(22, (t) => {
      const x = 0.377 * t - 0.188,
        y = 4.566 + 0.014 * cos(TAU * t);
      return [x, y, front(x, y) + 0.012];
    }),
    0.024,
    '#9e4c31',
    0.85,
  );
  const trim = ['#ba3914', '#46a392', '#f0a635', '#d7efff', '#e6a647'][i];
  for (const side of [-1, 1]) {
    const sash = (u: number, v: number): Pt => [
      side * (0.78 + 0.427 * u + 0.167 * sin(v * PI) - 0.275 * v),
      4.132 - 1.794 * v - 0.192 * u + 0.13 * sin(PI * v),
      0.493 + 0.446 * v + 0.109 * sin(PI * v) + 0.054 * sin(4 * PI * u + v),
    ];
    b.sheet(22, 23, sash, trim);
    for (const u of [0, 0.09, 0.92, 1])
      b.line(
        series(19, (v) => sash(u, v)),
        0.02,
        gold,
      );
    for (let j = 0; j < 13; j++) {
      const v = j / 13;
      b.oval(
        [side * (0.641 - 0.617 * v), 3.942 - 0.943 * sin((v * PI) / 2), 0.597 + 0.353 * v],
        [0.059, 0.061, 0.058],
        j % 4 ? bronze : light,
      );
    }
  }
  b.gem(0, 2.898, 0.979, 0.121, 0.178, main ? ruby : trim);
  b.line(
    [
      [-1.24, 2.4, 0.34],
      [-1.27, 2.18, 1],
      [-0.39, 2.16, 1.24],
    ],
    0.323,
    robe,
  );
  b.oval([-0.08, 2.17, 1.28], [0.476, 0.144, 0.257], skin);
  b.line(
    [
      [1.2, 2.46, 0.26],
      [1.42, 2.18, 0.83],
      [1.37, 2.86, 1.12],
    ],
    0.31,
    robe,
  );
  b.oval([1.37, 3.087, 1.15], [0.24, 0.329, 0.13], skin);
  for (let j = 0; j < 4; j++) b.oval([1.198 + j * 0.113, 3.356 + 0.06 * sin(j), 1.15], [0.063, 0.236, 0.069], skin);
  b.oval([1.14, 3.085, 1.18], [0.078, 0.195, 0.089], skin, 0.53);
  if (i === 1)
    b.turned(
      0,
      2.27,
      1.34,
      [
        [0.16, 0],
        [0.27, 0.26],
        [0.09, 0.57],
        [0.12, 0.76],
      ],
      ivory,
    );
  if (i === 3) for (let j = -2; j <= 2; j++) b.oval([0.136 * j, 2.5, 1.34], [0.12, 0.293, 0.14], '#ff97a0', -0.44 * j);
  if (i === 2 || i === 4) {
    b.rod(V(1.41, 1.53, 1.29), V(1.41, 4.87, 1.29), 0.059, gold);
    if (i === 4) {
      b.hoop([1.41, 5.2, 1.29], 0.42, 0.067, gold);
      for (const s of [-1, 1])
        for (let k = 0; k < 3; k++) b.hoop([1.41 + s * (0.33 + 0.073 * k), 4.92 + 0.09 * k, 1.29], 0.153, 0.033, light);
    } else {
      b.block(1.41, 3.69, 1.29, 0.89, 0.089, 0.114, gold);
      b.line(
        [
          [1.41, 3.74, 1.29],
          [1.41, 5.35, 1.29],
          [1.41, 6.2, 1.29],
        ],
        0.136,
        ivory,
        0.01,
      );
    }
  }
  for (const r of [1.31, 1.36, 1.84, 2.01, 3.86, 3.94]) halo.hoop([0, 5, -1.18], r, 0.022, light);
  for (let j = 0; j < 48; j++) {
    const a = (j * TAU) / 48;
    halo.rod(
      V(2.17 * sin(a), 5 + 2.17 * cos(a), -1.21),
      V((j % 2 ? 3.72 : 3.26) * sin(a), 5 + (j % 2 ? 3.72 : 3.26) * cos(a), -1.21),
      0.019,
      gold,
    );
    halo.oval([1.63 * sin(a), 5 + 1.63 * cos(a), -1.19], [0.037, 0.133, 0.035], gold, -a);
  }
  for (let j = 0; j < 12 + i * 2; j++) {
    const a = (TAU * j) / (12 + i * 2),
      at = (r: number, z: number): Pt => [r * sin(a), 5 + r * cos(a), z];
    b.blade(at(1.91, -1.195), at(2.49, -1.243), at(2.99 + 0.25 * cos((2 + i) * a), -1.27), 0.172, trim);
    b.blade(at(1.98, -1.114), at(2.397, -1.154), at(2.86 + 0.25 * cos((2 + i) * a), -1.181), 0.081, gold);
  }
  const node = new T.Group();
  node.add(b.mesh(BuddhaCourt[i].name), halo.mesh('halo', true));
  return node;
}
export function voidTemple() {
  const root = new T.Group(),
    b = new Sculpture(),
    lit = new Sculpture();
  const sky = new T.Mesh(
    new T.SphereGeometry(91, 48, 32),
    new T.MeshBasicMaterial({ color: '#09102e', side: T.BackSide, fog: false, depthWrite: false }),
  );
  sky.renderOrder = -1;
  root.add(sky);
  b.block(0, -0.48, 0, 52, 0.96, 58, '#162442');
  for (let k = -6; k <= 6; k++)
    for (let j = -7; j <= 7; j++)
      b.block(k * 4, -0.032, j * 4, 3.962, 0.092, 3.962, (k + j) % 2 ? '#264362' : '#223958');
  for (const s of [-1, 1]) for (const x of [4, 4.25, 24, 24.33]) lit.block(s * x, 0.022, 0, 0.046, 0.02, 58, gold);
  for (const r of [3.7, 7.9, 8.1, 9.76, 18.4, 18.7, 23.7]) lit.hoop([0, 0.036, 0], r, 0.025, gold, true);
  for (let j = 0; j < 16; j++) {
    const a = (j * TAU) / 16;
    for (const s of [-1, 1])
      lit.line(
        series(16, (t) => [
          sin(a + s * 0.158 * sin(PI * t)) * (0.5 + t * 7.4),
          0.047,
          cos(a + s * 0.158 * sin(PI * t)) * (0.5 + t * 7.4),
        ]),
        0.031,
        light,
      );
  }
  for (let j = 0; j < 42; j++) {
    const a = (j * TAU) / 42,
      x = 54 * sin(a),
      z = 54 * cos(a),
      h = 15 + 14 * sin(j * 71);
    b.turned(
      x,
      -25,
      z,
      [
        [4, 0],
        [1.8, h + 22],
        [2.6, h + 23],
        [1.9, h + 25],
        [0.32, h + 32],
      ],
      '#414167',
    );
    lit.hoop([x, h, z], 2.1, 0.088, gold, true);
  }
  for (const r of [1.77, 1.91]) lit.hoop([0, 1.61, 28.4], r, 0.053, light);
  root.add(b.mesh('法界'), lit.mesh('莲华', true));
  BuddhaCourt.forEach((p, i) => {
    const n = figure(i);
    n.position.set(p.x, 0, p.z);
    n.scale.setScalar(p.size);
    n.rotation.y = -Math.sign(p.x) * 0.92;
    root.add(n);
  });
  const stars = new T.BufferGeometry();
  const xyz = Array.from({ length: 3500 }, (_, j) => {
    const r = 6 + (72 * (j % 101)) / 101;
    return [sin(j * 82) * r, 38 + 45 * cos(j * 12), cos(j * 82) * r];
  }).flat();
  stars.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  const sparks = new T.Points(
    stars,
    new T.PointsMaterial({ size: 0.121, color: light, transparent: true, opacity: 0.84, depthWrite: false }),
  );
  root.add(sparks);
  return {
    root,
    update(t: number) {
      sparks.rotation.y = t * 0.013;
      sparks.position.y = 1.3 * sin(t * 0.3);
    },
  };
}
