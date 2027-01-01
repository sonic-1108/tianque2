import { CoastBatch, seaGrain, saltWeather } from './tideSurface';
import { paperRay } from './tideRay';
import * as T from 'three';
import { coast } from '../game/tideData';
import { Forge, series, type Pt } from './royalFigures';
import { V } from './landmarkBatch';

const { sin, cos, PI } = Math,
  tau = 2 * PI;
const ochre = '#bd7640',
  gold = '#ffcf75',
  tile = '#122e40',
  red = '#862826',
  ivory = '#dbc595';
const lantern = new T.SphereGeometry(1, 8, 5),
  rock = new T.DodecahedronGeometry(1),
  crystal = new T.OctahedronGeometry();
function roof(b: Forge, l: Forge, x: number, y: number, z: number, r: number) {
  for (let j = 0; j < 6; j++) {
    const pt = (u: number, v: number): Pt => {
      const a = (tau * (j + u)) / 6,
        d = r * (1 - 0.92 * v);
      return [x + d * sin(a), y + r * (0.61 * v * v + 0.21 * (2 * u - 1) ** 4 * (1 - v)), z + d * cos(a)];
    };
    b.sheet(
      16,
      6,
      (u, v) => {
        const p = pt(u, v);
        p[1] += 0.074 * cos(u * 8 * PI) ** 2;
        return p;
      },
      j % 2 ? tile : '#234354',
    );
    b.sheet(
      12,
      1,
      (u, v) => {
        const p = pt(u, 0);
        p[1] -= 0.22 * v;
        return p;
      },
      '#3a1d23',
    );
    l.line(
      series(12, (u) => pt(u, 0)),
      0.063,
      gold,
      1,
      14,
    );
    b.line(
      series(7, (v) => pt(0, v)),
      0.11,
      ochre,
      1,
      9,
    );
    const [px, py, pz] = pt(0, 0);
    b.rod(V(px, py, pz), V(px, py - 1.45, pz), 0.029, red);
    l.put(lantern, V(px, py - 0.84, pz), V(0.28, 0.46, 0.28), '#ff8435');
  }
}
function tower(b: Forge, l: Forge, x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const r = 4.9 - 0.44 * i,
      y = 4.7 * i;
    b.block(x, y + 1.9, z, r * 1.12, 4.9, r * 1.12, red);
    l.block(x, y + 2.52, z, r * 1.14, 1.53, r * 1.14, '#eda355');
    for (const dy of [1.48, 2.87, 3.41]) b.block(x, y + dy, z, r * 1.21, 0.115, r * 1.21, tile);
    b.block(x, y + 0.76, z, r * 1.4, 0.32, r * 1.4, tile);
    b.block(x, y + 0.54, z, r * 1.33, 0.17, r * 1.33, ochre);
    for (const a of [-1, 1])
      for (const d of [-1, 1]) {
        b.block(x + a * r * 0.59, y + 2.3, z + d * r * 0.59, 0.32, 3.84, 0.32, red);
        b.block(x + a * r * 0.59, y + 3.85, z + d * r * 0.59, 0.61, 0.26, 0.61, ochre);
      }
    for (const a of [-1, 1])
      for (let k = -3; k <= 3; k++) {
        b.block(x + a * r * 0.58, y + 2.3, z + k * r * 0.18, 0.102, 2, 0.125, tile);
        b.block(x + k * r * 0.18, y + 2.3, z + a * r * 0.58, 0.125, 2, 0.102, tile);
      }
    roof(b, l, x, y + 4.05, z, r);
    if (i === n - 1) {
      b.turned(
        x,
        y + 4,
        z,
        [
          [r * 0.21, r * 0.46],
          [r * 0.14, r * 0.67],
          [r * 0.07, r * 0.74],
          [0.02, r * 0.97],
        ],
        ochre,
      );
      l.put(lantern, V(x, y + 4 + r * 0.77, z), V(0.21, 0.29, 0.21), gold);
    }
  }
}
function ribs(b: Forge, l: Forge) {
  const patina = '#827762',
    marrow = '#433e40',
    aqua = '#56ddd9';
  for (let j = 0; j < 10; j++) {
    const z = j * 4.16 - 14,
      h = 9 + 8 * sin((PI * (j + 1)) / 12),
      w = 12 + 0.43 * h;
    b.loft(
      [
        [h - 1.4, 0.8, 1.5, z],
        [h - 0.8, 1.95, 2.3, z],
        [h + 0.5, 2.25, 2.42, z],
        [h + 1.8, 1.58, 2.23, z],
        [h + 3, 0.66, 1.55, z - 0.5],
        [h + 5, 0.1, 0.14, z - 1.2],
      ],
      ivory,
      14,
    );
    b.blade([0, h, z], [0, h - 1, z - 0.38], [0, h - 2.6, z - 1.3], 0.52, '#bba888');
    for (const s of [-1, 1]) {
      const rib = (u: number, v: number): Pt => {
        const a = u * tau,
          angle = v * 1.91,
          r =
            (1.24 - 0.84 * v + 0.53 * Math.exp(-((v - 0.12) ** 2) * 195)) *
            (1 + 0.074 * cos(a * 3 + 0.8) + 0.026 * sin(37 * v));
        return [
          s * (w * sin(angle) + r * sin(angle) * cos(a)),
          h * cos(v * 1.65) + r * cos(angle) * cos(a),
          z + v * 2.7 + 1.36 * r * sin(a) + 0.22 * sin(j * 3 + v * 8),
        ];
      };
      b.sheet(14, 32, rib, j % 3 === 1 ? '#ccba95' : ivory);
      // Longitudinal growth lines inside the curve, worn away near the feet.
      for (const k of [0, 1]) {
        b.sheet(1, 23, (u, v) => rib(0.589 + k * 0.064 + 0.009 * u + 0.012 * sin(v * 7 + j), v * 0.79 + 0.07), patina);
      }
      b.blade([s * 1.6, h + 0.5, z], [s * 4, h + 1, z - 0.46], [s * 5, h + 4.2, z - 1.3], 0.69, '#b5a486');
      if (j % 2 === 0) {
        const [x, y, d] = rib(0.54, 0.46);
        for (const side of [-1, 1]) b.rod(V(x + side * 1.52, y + 0.74, d), V(x, y - 2, d), 0.058, patina);
        b.turned(
          x,
          y - 2,
          d,
          [
            [0.1, 0],
            [0.59, -0.59],
            [0.5, -0.89],
            [0.28, -1],
          ],
          marrow,
        );
        l.put(crystal, V(x, y - 3.4, d), V(0.45, 1.13, 0.45), aqua);
        for (const a of [-1, 1])
          b.blade([x + a * 0.5, y - 2.68, d], [x + a * 0.64, y - 3.45, d], [x + a * 0.23, y - 4.75, d], 0.09, ochre);
      }
    }
  }
  // Fossilised sea beast. The lower jaw sits outside the play space.
  const bone = '#c8b797';
  b.loft(
    [
      [6, 3.4, 1.5, 22],
      [7, 6, 3.3, 23],
      [9.8, 8.5, 4.3, 24],
      [12.4, 7.4, 4.1, 24],
      [14, 4, 3.4, 24],
      [14.8, 0.1, 0.1, 24],
    ],
    bone,
    32,
  );
  for (const s of [-1, 1]) {
    b.line(
      [
        [s * 6, 9, 24],
        [s * 11, 11, 25],
        [s * 15, 16, 28],
        [s * 14.3, 22, 32],
      ],
      2.16,
      bone,
      0.024,
      28,
    );
    b.line(
      [
        [s * 10, 11, 25],
        [s * 10, 15, 25],
        [s * 8, 18.5, 27],
      ],
      1.32,
      ivory,
      0.03,
      18,
    );
    b.blade([s * 6, 9, 23], [s * 11, 9.4, 22], [s * 16, 14, 24], 1.88, ivory);
    b.oval([s * 4.94, 9, 20.94], [2.63, 2.17, 1.3], marrow, s * 0.44);
    b.oval([s * 4.93, 9, 20.34], [2.26, 1.68, 1.14], '#122133', s * 0.44);
    l.oval([s * 4.93, 9, 19.41], [0.87, 0.44, 0.37], aqua, s * 0.44);
    b.oval([s * 4.93, 9, 19.07], [0.105, 0.47, 0.06], tile);
    b.line(
      [
        [s * 1.7, 9, 19.6],
        [s * 4.5, 10.6, 19.4],
        [s * 7.7, 12.1, 21],
        [s * 10, 12.8, 24],
      ],
      1.19,
      ivory,
      0.27,
      22,
    );
    b.line(
      [
        [s * 3.85, 7, 19.9],
        [s * 7, 8.25, 21],
        [s * 8.7, 9.5, 22],
        [s * 11, 9.6, 23],
      ],
      0.69,
      ivory,
      0.28,
      18,
    );
    b.line(
      [
        [s * 7.57, 9.25, 23],
        [s * 9, 5.4, 23],
        [s * 6.53, 1.43, 21.64],
        [s * 3, 0.72, 20],
        [0, 0.86, 19.68],
      ],
      1.39,
      bone,
      0.61,
      28,
    );
    b.line(
      [
        [s * 7.5, 8, 22],
        [s * 5, 6.4, 20.6],
        [s * 2.77, 5.97, 19.53],
        [s * 0.16, 6.4, 19.44],
      ],
      1.21,
      ivory,
      0.78,
      23,
    );
    for (let k = 0; k < 9; k++) {
      const x = 0.41 + 0.81 * k,
        d = 19.47 + 0.054 * x * x,
        len = k === 5 ? 3.32 : 1.16 + 0.56 * cos(2.84 * k + s);
      b.line(
        [
          [s * x, 6.21, d],
          [s * (x + 0.08), 5.36, d - 0.28],
          [s * (x - 0.25), 5.64 - len, d - 0.47],
        ],
        k === 5 ? 0.6 : 0.36,
        '#efe1be',
        0.025,
        9,
      );
      if (k !== 5)
        b.line(
          [
            [s * x, 1 + 0.027 * x * x, d + 0.24],
            [s * (x - 0.19), 2 + 0.027 * x * x + 0.54 * sin(k * 13 + s), d - 0.2],
          ],
          0.29,
          ivory,
          0.02,
          6,
        );
    }
    b.oval([s * 1.62, 7.61, 19.41], [0.58, 1.06, 0.39], marrow, s * 0.48);
    b.blade([s * 1.3, 8.8, 19.6], [s * 2, 13, 20], [s * 5.3, 16.7, 22], 1.34, ivory);
  }
  b.loft(
    [
      [6.7, 0.14, 0.21, 19.35],
      [9, 1.93, 1.94, 20.4],
      [12, 2.66, 2.1, 21.2],
      [15, 0.96, 0.88, 22],
      [18, 0.04, 0.06, 22.6],
    ],
    ivory,
    18,
  );
  b.oval([0, 6.31, 19.45], [1.26, 1.03, 1], ivory);
  b.oval([0, 0.82, 19.71], [1.62, 0.91, 0.92], bone);
  b.gem(0, 11.5, 18.73, 0.76, 1.68, '#24bfb9');
  l.put(crystal, V(0, 11.5, 18.51), V(0.47, 1.1, 0.29), aqua);
  b.oval([0, 4.4, 24], [7.9, 4.8, 1.8], '#102332');
  for (let j = 0; j < 47; j++) {
    const a = j * 2.4,
      r = Math.sqrt(j / 47),
      size = 0.04 + 0.083 * (1 - r);
    l.put(crystal, V(5.17 * r * sin(a), 3.7 + 1.89 * r * cos(a), 21.4), V(size, size * 1.7, size), aqua);
  }
}
function bell(b: Forge, l: Forge) {
  const enamel = '#166468',
    bronze = '#764428',
    rim = '#e7ac56',
    plum = '#391629';
  for (const s of [-1, 1]) {
    tower(b, l, s * 22, 16, 5);
    const x = s * 10;
    b.turned(
      x,
      0,
      22,
      [
        [2, -1],
        [2, 2],
        [1.3, 3],
        [1.3, 21],
        [2, 22],
      ],
      red,
    );
    b.turned(
      x,
      0,
      22,
      [
        [2.24, 0],
        [2.24, 0.61],
        [1.97, 0.94],
        [1.96, 2.31],
        [1.5, 2.72],
        [1.49, 4.51],
        [1.23, 4.74],
      ],
      tile,
    );
    for (const y of [1.1, 2.25, 4.28, 15.2, 17, 18.35, 20])
      b.hoop([x, y, 22], y < 3 ? 1.99 : y < 5 ? 1.53 : 1.34, 0.123, rim, true);
    for (let k = 0; k < 3; k++) {
      const y = 17.8 + k * 0.95;
      b.block(x, y, 22, 4 + k * 2, 0.82, 4.3 + k * 1.7, k === 1 ? enamel : plum);
      for (const a of [-1, 1]) b.block(x + a * (2 + k), y, 22, 0.46, 1.25, 4.5 + k * 1.8, rim);
    }
    b.line(
      series(34, (t) => [x + 1.53 * sin(t * PI * 4), 4.42 + t * 10.8, 22 + 1.53 * cos(t * PI * 4)]),
      0.22,
      rim,
      0.45,
      48,
    );
    for (let k = 0; k < 2; k++) {
      const x = s * (13 + k * 1.78);
      const panel = (u: number, v: number): Pt => [
        x + 1.47 * (u - 0.5) + s * v * 0.54,
        18.65 - v * (13 - k * 2 - Math.abs(u - 0.5) * 2.32),
        20.1 + 0.43 * sin(7 * v + u * 2 + k),
      ];
      b.sheet(6, 15, panel, k ? enamel : '#912633');
      for (const side of [0.065, 0.935])
        b.line(
          series(13, (v) => panel(side, v)),
          0.048,
          rim,
          1,
          16,
        );
      for (let j = 0; j < 4; j++) {
        const [xx, y, z] = panel(0.5, 0.19 + 0.16 * j);
        l.put(crystal, V(xx, y, z), V(0.36, 0.64, 0.23), gold);
      }
    }
  }
  for (const [y, w, d, col] of [
    [20, 28, 3.6, plum],
    [20.5, 31, 4.5, red],
    [21.13, 32, 7, enamel],
    [21.62, 33, 9.3, rim],
  ] as const)
    b.block(0, y, 22, w, 0.66, d, col);
  // Swept ridgelines above the bracket sets. The second tier frames the finials.
  for (const level of [0, 1]) {
    const y = 21.75 + level * 3.51;
    for (const s of [-1, 1]) {
      function slope(u: number, v: number): Pt {
        const w = 18.9 - 4.8 * level;
        return [
          (2 * u - 1) * (w - 6 * v),
          y + 4.28 * v * v + 2.33 * (2 * u - 1) ** 6 * (1 - v * 0.65),
          22 + s * (8 - level * 2) * (1 - v),
        ];
      }
      b.sheet(42, 10, slope, tile);
      for (let j = 0; j <= 36; j++) {
        const u = j / 36;
        b.line(
          series(6, (v) => slope(u, v)),
          j % 36 === 0 ? 0.24 : 0.073,
          j % 36 === 0 ? rim : '#316267',
          1,
          7,
        );
      }
      b.line(
        series(40, (u) => slope(u, 0)),
        0.19,
        rim,
        1,
        40,
      );
      const [x, yy, z] = slope(1, 0);
      for (const side of [-1, 1]) {
        b.line(
          [
            [side * x, yy, z],
            [side * (x + 1.26), yy + 0.7, z],
            [side * (x + 1.64), yy + 2.12, z],
          ],
          0.32,
          rim,
          0.05,
          11,
        );
        b.rod(V(x * side, yy, z), V(x * side, yy - 4, z), 0.046, plum);
        l.put(lantern, V(x * side, yy - 1.88, z), V(0.55, 0.94, 0.55), '#ff8a38');
      }
    }
    if (!level) b.block(0, y + 1.65, 22, 22, 3.86, 0.85, red);
    b.line(
      series(18, (t) => [(2 * t - 1) * (12.9 - 4.8 * level), y + 4.28 + 0.815 * (2 * t - 1) ** 6, 22]),
      0.31,
      rim,
      1,
      18,
    );
  }
  // Cast bronze body with a hollow mouth, a scalloped lip and repoussé lotus panels.
  const profile = [
    [5.58, 6.07],
    [6.34, 6.1],
    [6.47, 6.38],
    [6.34, 6.84],
    [5.9, 7.26],
    [5.15, 8.44],
    [4.91, 10],
    [4.78, 14.42],
    [4.48, 15.7],
    [3.6, 16.68],
    [1.7, 17.31],
    [0.24, 17.5],
  ];
  b.loft(
    profile.map(([r, y]) => [y, r, r, 22]),
    bronze,
    96,
    (p, a, j) => {
      if (j < 6) p[1] += (1 - j / 6) * 0.43 * cos(a * 8);
    },
  );
  b.turned(
    0,
    0,
    22,
    [
      [5.64, 6.36],
      [4.46, 10],
      [4.31, 14.8],
      [0, 16],
    ],
    plum,
  );
  b.turned(
    0,
    0,
    22,
    [
      [0.5, 4.05],
      [0.98, 4.5],
      [1.16, 5.14],
      [0.88, 5.85],
      [0.48, 6.2],
      [0.46, 16.55],
    ],
    rim,
  );
  for (const [r, y] of [
    [5.1, 9.24],
    [4.98, 10],
    [4.88, 14.25],
    [4.79, 14.81],
    [4.57, 15.73],
    [3.65, 16.7],
  ])
    b.hoop([0, y, 22], r, 0.149, rim, true);
  b.turned(
    0,
    0,
    22,
    [
      [5.11, 9.26],
      [5.04, 9.98],
    ],
    enamel,
  );
  b.hoop([0, 18, 22], 1.72, 0.53, rim);
  b.hoop([0, 18, 22], 1.08, 0.18, bronze);
  for (let j = 0; j < 24; j++) {
    const a = (j * tau) / 24;
    const at = (r: number, y: number, d = 0): Pt => [r * sin(a + d), y, 22 + r * cos(a + d)];
    // Sample the bell profile, including the lip undulations. Sink the
    // petal margins into the bronze so that oblique views show no gaps.
    const petal = (u: number, v: number): Pt => {
      const d = (u - 0.5) * 0.255 * (0.68 + 0.32 * sin(PI * v)) * (1 - v ** 5);
      const t = 4 + 1.5 * v,
        row = Math.floor(t),
        blend = t - row;
      const [r, h] = profile[row],
        [r1, h1] = profile[row + 1];
      const relief = 0.23 * sin(PI * u) * sin(PI * v) ** 0.42;
      return at(r + (r1 - r) * blend - 0.025 + relief, h + (h1 - h) * blend + (1 - t / 6) * 0.43 * cos(8 * (a + d)), d);
    };
    b.sheet(8, 12, petal, j % 2 ? enamel : rim);
    b.sheet(
      2,
      9,
      (u, v) => {
        const [x, y, z] = petal(0.45 + u * 0.1, 0.16 + v * 0.67);
        return [x + 0.025 * sin(a), y, z + 0.025 * cos(a)];
      },
      j % 2 ? rim : bronze,
    );
    const pt = at(5.13, 9.6);
    b.put(lantern, V(...pt), V(0.18, 0.18, 0.18), gold);
    if (!(j % 2)) {
      const leaf = (u: number, v: number): Pt =>
        at(
          4.88 - 0.13 * v + 0.34 * sin(PI * u) * sin(PI * v) ** 0.45,
          10 + 4.23 * v,
          (u - 0.5) * 0.489 * (0.2 + 0.77 * sin(PI * v)),
        );
      b.sheet(6, 9, leaf, enamel);
      for (const k of [0, 1])
        b.line(
          series(11, (v) => leaf(k, v)),
          0.085,
          rim,
          1,
          11,
        );
      const setting = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a);
      b.put(crystal, V(...at(5.08, 12.14)), V(0.72, 1.61, 0.36), rim, setting);
      l.put(crystal, V(...at(5.23, 12.14)), V(0.46, 1.19, 0.32), gold, setting);
    }
  }
  b.line(
    series(128, (u) => [6.47 * sin(tau * u), 6.42 + 0.31 * cos(8 * tau * u), 22 + 6.47 * cos(tau * u)]),
    0.14,
    rim,
    1,
    130,
  );
  for (let j = 0; j < 2; j++) l.hoop([0, 12, 28], 10.3 + j * 0.51, 0.074, j ? '#ffcc60' : '#e296ff');
}
// Staggered masonry follows the rings of the dial. Keep the joints dark but
// level with the surrounding terrain so even grazing camera angles stay clean.
function paving(b: Forge, l: Forge, i: number) {
  const palette = [
    ['#703d30', '#884d34', '#85412c', '#63302a', '#ebac56'],
    ['#194457', '#204953', '#255160', '#183749', '#58dbd2'],
    ['#453653', '#3f3549', '#50445e', '#39314b', '#e7bb76'],
  ][i];
  b.turned(
    0,
    0,
    0,
    [
      [16.24, -0.52],
      [16.24, 0.022],
      [0, 0.022],
    ],
    '#14182a',
  );
  const polar = (d: number, r: number, y = 0.059): Pt => [sin(d) * r, y, cos(d) * r];
  for (let band = 0; band < 8; band++) {
    const inner = band * 2 + 0.06,
      count = (band + 1) * 5;
    for (let k = 0; k < count; k++) {
      const start = (tau * (k + 0.33 * (band % 2))) / count;
      const slab = (u: number, v: number): Pt => {
        const r = inner + v * 1.934;
        return polar(start + u * (tau / count - 0.054 / (r + 0.5)), r, 0.048);
      };
      b.sheet(6, 1, slab, palette[(k * 31 + band * 37 + Math.floor(k / 3)) % 4]);
      if (band === 7) {
        b.sheet(
          3,
          1,
          (u, v) => polar(start + ((0.055 + u * 0.89) * tau) / count, 14.26 + v * 1.46, 0.054),
          i === 0 ? '#4c2825' : tile,
        );
        b.sheet(
          5,
          2,
          (u, v) => polar(start + ((0.5 + (v - 0.5) * 0.76 * sin(PI * u)) * tau) / count, 14.36 + u * 1.32),
          palette[4],
        );
      }
    }
  }
  for (const [r, w] of [
    [4, 0.12],
    [4.38, 0.05],
    [13.98, 0.08],
    [16, 0.16],
  ]) {
    l.sheet(128, 1, (u, v) => polar(u * tau, r + v * w, 0.07), palette[4]);
  }
  // Three inlaid centrepieces: rolling waves, a compass rose, and a lotus seal.
  const n = [3, 8, 16][i];
  for (let j = 0; j < n; j++) {
    const a = (tau * j) / n;
    const motif = (u: number, v: number): Pt => {
      if (i === 0) return polar(a + u * 2.51, 0.38 + u * 3.31 + 0.69 * sin(u * PI) * v, 0.081);
      if (i === 1) return polar(a + (v - 0.5) * 0.79 * (1 - u), 0.74 + u * (j % 2 ? 1.5 : 3.05), 0.081);
      return polar(a + (v - 0.5) * 0.36 * sin(PI * u), 0.56 + u * 3.23, 0.081);
    };
    b.sheet(18, 2, motif, palette[4]);
    b.sheet(18, 1, (u, v) => motif(u, 0.28 + v * 0.32), tile);
  }
  // Approach tiles lead to the keeper. The combat floor is left open.
  for (let j = 0; j < 9; j++)
    for (let k = -2; k <= 2; k++) {
      const x = k * 1.71,
        z = -16.75 - j * 1.42;
      b.block(x, -0.11, z, 1.68, 0.32, 1.38, palette[(k + j + 3) % 4]);
      if (Math.abs(k) === 2) b.block(x, -0.036, z, 0.11, 0.19, 1.37, ochre);
    }
}
function shore(b: Forge, l: Forge, i: number) {
  for (const side of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const a = 0.35 + j * 0.116 + 0.06 * sin(j * 17),
        r = 32 + 2.4 * sin(j * 11);
      const x = side * r * sin(a),
        z = r * cos(a);
      const height = (i === 1 ? 8 : i === 2 ? 10 : 4) * (0.44 + 0.55 * sin(j * 4.8) ** 2);
      const y = -1 - Math.max(0, z - 22) * 0.68;
      const color = ['#455250', '#263847', '#3c3951'][i];
      for (let k = 0; k < 3; k++) {
        b.put(
          rock,
          V(x + 1.6 * (k - 1), y + k * 0.58, z + 1.35 * sin(k + j)),
          V(3.3 - k * 0.37, height * (1 - k * 0.18), 3.65 - k * 0.62),
          k === 1 ? '#57616a' : color,
          new T.Quaternion().setFromEuler(new T.Euler(0.12 * sin(j), 0.8 * k, 0.19 * cos(j * 2))),
        );
      }
      if (i === 1 && j % 3 === 0) {
        for (let k = -1; k < 2; k++)
          l.put(
            crystal,
            V(x + k, y + height - 0.3, z),
            V(0.26, 1.32 + 0.83 * cos(j * 2 + k), 0.34),
            '#58d1ce',
            new T.Quaternion().setFromAxisAngle(V(0, 0, 1), k * 0.45),
          );
      }
    }
    if (i === 0) {
      // Open water between two lantern piers and their upturned boat prows.
      for (let j = 0; j < 6; j++) {
        const x = side * (4.9 + j * 2.25);
        b.turned(
          x,
          0,
          22,
          [
            [0.25, -3],
            [0.25, 2.61],
            [0.36, 2.76],
            [0.31, 2.94],
            [0, 2.95],
          ],
          tile,
        );
        l.put(lantern, V(x, 3.45, 22), V(0.38, 0.56, 0.38), j % 2 ? '#ff9734' : '#ffdb82');
        if (j) b.rod(V(x, 1.73, 22), V(x - side * 2.25, 1.73, 22), 0.087, ochre);
      }
      for (let k = 0; k < 10; k++) {
        const x = side * (5 + k * 1.16);
        b.block(x, -0.48, 21.83, 1.14, 1.05, 4.34, k % 2 ? '#633b2b' : '#855336');
      }
      // A flotilla of wish lanterns behind the ray.
      for (let k = 0; k < 34; k++) {
        const x = side * (0.6 + 16 * (0.5 + 0.5 * cos(k * 17.74))),
          y = 3.7 + 13.6 * (0.5 + 0.5 * sin(k * 1.85)),
          z = 25 + 6 * cos(k * 4);
        const r = 0.17 + 0.25 * (0.5 + 0.5 * cos(k * 9.51));
        l.put(lantern, V(x, y, z), V(r, 1.34 * r, r), k % 3 ? '#ffaf46' : '#fc6034');
        b.rod(V(x, y - r, z), V(x, y - 1.84 * r, z), r * 0.55, red);
      }
    }
  }
}

function sceneAt(i: number, grain: T.DataTexture) {
  const c = coast[i],
    root = new T.Group(),
    b = new CoastBatch(),
    l = new CoastBatch();
  root.position.set(c.x, c.y, c.z);
  root.name = c.name;
  const ray = i === 0 ? paperRay() : null;
  if (ray) {
    root.add(ray.root);
    for (const s of [-1, 1]) {
      tower(b, l, s * 22, -8, 2);
      tower(b, l, s * 22, 10, 3);
      for (let k = 0; k < 3; k++) {
        const z = -14 + 14 * k;
        const rope = (u: number): Pt => [s * (17 + sin(PI * u) * 3), 9 - 2 * sin(u * PI), z + u * 14];
        b.line(series(18, rope), 0.055, ochre);
        for (let j = 0; j < 8; j++) {
          const [x, y, z] = rope((j + 0.5) / 8);
          l.put(lantern, V(x, y - 0.6, z), V(0.48, 0.66, 0.48), j % 2 ? '#ff592b' : gold);
        }
      }
    }
  } else if (i === 1) ribs(b, l);
  else bell(b, l);
  shore(b, l, i);
  paving(b, l, i);
  const signs: T.Sprite[] = [];
  function medallion(text: string, parent: T.Group, height: number) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.fillStyle = '#142232e6';
    g.strokeStyle = '#ffdf91';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(64, 64, 58, 0, tau);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff1bc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 78px "Songti SC","SimSun",serif';
    g.fillText(text, 64, 67);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const mark = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, fog: false }));
    mark.position.y = height;
    mark.scale.setScalar(1.7);
    parent.add(mark);
    signs.push(mark);
    return mark;
  }
  const keeper = medallion('!', root, 3.6);
  if (keeper) {
    keeper.position.z = -21;
    keeper.scale.setScalar(1.03);
  }
  const lamps = c.pads.map(([x, z], k) => {
    const pad = new T.Group();
    pad.position.set(x, 0.12, z);
    const hoop = new T.Mesh(new T.TorusGeometry(1.92, 0.11, 6, 42), new T.MeshBasicMaterial());
    hoop.rotation.x = PI / 2;
    const flame = new T.OctahedronGeometry(0.53, 1);
    const vertices = flame.attributes.position;
    for (let j = 0; j < vertices.count; j++) {
      const h = vertices.getY(j),
        radius = 0.82 - h * 0.95;
      vertices.setXYZ(j, vertices.getX(j) * radius + 0.46 * h * h, h, vertices.getZ(j) * radius);
    }
    const fire = new T.Mesh(flame, hoop.material);
    fire.scale.y = 1.7;
    pad.add(hoop, fire);
    root.add(pad);
    return { pad, fire, k, label: medallion(c.signs[k], pad, 4.95) };
  });
  const scenery = b.mesh(c.name + '景');
  saltWeather(scenery, grain);
  const lampsMesh = l.mesh(c.name + '灯火', true);
  const layers = [scenery, lampsMesh];
  root.add(...layers);
  let detailed = true;
  function update(t: number, x: number, z: number, stage: number, mask: number) {
    const distance = Math.hypot(x - c.x, z - c.z);
    root.visible = distance < 158;
    if (!root.visible) return;
    if (detailed ? distance > 71 : distance < 64) {
      detailed = !detailed;
      for (const { geometry: g } of layers) g.setDrawRange(0, detailed ? Infinity : g.userData.farCount);
    }
    if (ray) {
      ray.root.visible = distance < 97;
      if (ray.root.visible) ray.swim(t);
    }
    const active = stage === 4 * i + 1;
    if (keeper) {
      keeper.visible = detailed && (stage === 4 * i || stage === 4 * i + 3);
      keeper.position.y = 3.55 + 0.1 * sin(t * 2);
    }
    for (const { pad, fire, k, label } of lamps) {
      if (label) label.visible = active;
      pad.visible = detailed && stage <= 4 * i + 1;
      const on = !!(mask & (1 << k)),
        next = i === 1 && mask === (1 << k) - 1;
      fire.material.color.set(active ? (next ? '#fff2a8' : on ? c.color : '#778498') : '#75624d');
      fire.visible = active;
      fire.rotation.y = t * 1.45 + k;
      fire.position.y = (on ? 2.8 : next ? 2.2 : 1.03) + 0.21 * sin(t * 2.8 + k);
      fire.scale.setScalar(on || next ? 1.25 : 0.5);
      fire.scale.y *= 1.66;
    }
  }
  return {
    root,
    update,
    dispose() {
      for (const sprite of signs) sprite.material.map?.dispose();
    },
  };
}
export function tideCoast() {
  const grain = seaGrain();
  const sites = coast.map((_, i) => sceneAt(i, grain));
  const root = new T.Group();
  root.add(...sites.map((s) => s.root));
  return {
    root,
    sites,
    dispose() {
      grain.dispose();
      sites.forEach((site) => site.dispose());
    },
  };
}
