import * as T from 'three';
import { BuddhaCourt } from '../game/celestials';
import { Sculpture, series, gold, light, bronze, black, ivory, ruby } from './royalFigures';
import { V } from './landmarkBatch';
const { sin, cos, PI } = Math,
  TAU = 2 * PI;
function figure(i: number) {
  const main = i === 0,
    skin = main ? '#efb05b' : '#f1bc83',
    robe = ['#be5a1b', ivory, '#087672', '#4485b3', ruby][i];
  const b = new Sculpture(),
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
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24;
    b.oval([2.28 * sin(a), 0.83, 2.28 * cos(a)], [0.375, 0.46, 0.38], j % 2 ? gold : '#e99046');
    b.oval([2.5 * sin(a), 1.06, 2.5 * cos(a)], [0.155, 0.29, 0.164], light);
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
  b.oval([0, 5, 0], [0.705, 0.941, 0.696], skin);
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
        0.696 - 0.221 * t * t - 0.04 * t,
      ]),
      0.033,
      hair,
      0.22,
    );
    b.line(
      series(12, (t) => [
        s * (0.101 + 0.385 * t),
        5.005 - 0.051 * sin(PI * t) + 0.031 * t,
        0.699 - 0.176 * t * t - 0.044 * t,
      ]),
      0.024,
      black,
      0.48,
    );
  }
  b.oval([0, 4.93, 0.662], [0.088, 0.211, 0.089], skin);
  b.oval([0, 4.79, 0.672], [0.119, 0.073, 0.087], skin);
  b.oval([0, 5.263, 0.673], [0.037, 0.041, 0.038], light);
  b.line(
    series(18, (t) => [0.38 * t - 0.19, 4.555 + 0.044 * cos(TAU * t), 0.627 - 0.058 * cos(TAU * t)]),
    0.032,
    '#a4492a',
  );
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
