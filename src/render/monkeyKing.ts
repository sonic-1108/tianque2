import * as T from 'three';
import { caveX } from '../game/waterCave';
import { Batch, V } from './landmarkBatch';
import { landDetail } from './landDetail';

type Point = [number, number, number];
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const gold = '#e8ae48',
  high = '#ffe59a',
  brass = '#ac6626',
  black = '#231c24',
  red = '#aa1821',
  silk = '#db372c',
  wine = '#631227',
  blue = '#164574',
  jade = '#71d6bf';
const up = V(0, 1, 0),
  unit = V(1, 1, 1),
  zero = V(0, 0, 0);
// Work in front elevation, with positive depth towards the bridge. The entire sculpture
// (including the filigree) is baked once; it doesn't add a scene node per ornament.
export function monkeyKing() {
  const b = new Batch(),
    sphere = new T.SphereGeometry(1, 20, 14),
    bead = new T.SphereGeometry(1, 8, 6);
  function oval(p: Point, size: Point, c: string, angle = 0) {
    b.put(
      Math.max(...size) < 0.17 ? bead : sphere,
      V(...p),
      V(...size),
      c,
      new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle),
    );
  }
  function dot(p: Point, r: number, c: string) {
    b.put(bead, V(...p), V(r, r, r), c);
  }
  function tube(points: Point[], r: number, c: string, tip = 1, steps = points.length * 3) {
    const path = new T.CatmullRomCurve3(points.map((p) => V(...p)));
    const sides = r > 0.1 ? 12 : 6;
    const g = new T.TubeGeometry(path, steps, r, sides),
      a = g.attributes.position;
    if (tip !== 1) {
      for (let i = 0; i <= steps; i++) {
        const center = path.getPointAt(i / steps);
        for (let j = 0; j <= sides; j++) {
          const n = i * (sides + 1) + j,
            p = V(0, 0, 0)
              .fromBufferAttribute(a, n)
              .lerp(center, (i / steps) * (1 - tip));
          a.setXYZ(n, p.x, p.y, p.z);
        }
      }
      g.computeVertexNormals();
    }
    b.put(g, zero, unit, c);
  }
  function band(a: Point, d: Point, t: number, w: number, r: number, c: string) {
    const axis = V(...d)
        .sub(V(...a))
        .normalize(),
      p = V(...a).lerp(V(...d), t);
    b.rod(p.clone().addScaledVector(axis, -w * 0.5), p.addScaledVector(axis, w * 0.5), r, c);
  }
  const sample = (count: number, fn: (u: number) => Point) =>
    Array.from({ length: count + 1 }, (_, i) => fn(i / count));
  function cloth(at: (u: number, v: number) => Point, c: string, rows = 18, cols = 32) {
    const p: number[] = [],
      idx: number[] = [],
      shade: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const k = p.length / 3;
        p.push(...at(i / cols, j / rows));
        shade.push(0.78 + 0.16 * cos((i / cols) * PI * 8) + 0.06 * sin((3 * j) / rows));
        if (i && j) idx.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('shade', new T.Float32BufferAttribute(shade, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    b.put(g, zero, unit, c);
  }
  // Brocade cape, swept past the raised elbow. Its piped hem follows each fold.
  const cape = (u: number, v: number): Point => {
    const a = 2 * u - 1;
    return [
      0.12 + 1.18 * v + (0.99 + 1.14 * v) * a + 0.32 * sin(7 * v),
      5.07 - 4.83 * v + v * (0.21 * cos(19 * u) + 1.37 * u * u),
      -0.43 - 1.16 * v + (0.18 + v * 0.27) * cos(22 * u + 3 * v) + a * a * 0.39,
    ];
  };
  cloth(cape, red, 27, 52);
  for (const v of [0.94, 0.99])
    tube(
      sample(46, (u) => cape(u, v)),
      0.033,
      gold,
    );
  for (const u of [0, 1])
    tube(
      sample(22, (v) => cape(u, v)),
      0.037,
      gold,
    );
  // Boots, greaves and bent legs.
  for (const s of [-1, 1]) {
    const front = s < 0,
      x = front ? -1.85 : 1.62,
      z = front ? 0.98 : -0.61,
      y = front ? 0 : 0.56;
    const ankle: Point = [x, y + 0.44, z],
      knee: Point = [s * 1.58, front ? 1.95 : 2.26, z + 0.37],
      hip: Point = [s * 0.49, 3.03, 0];
    tube([hip, [1.19 * s, 2.48, z + 0.23], knee], front ? 0.439 : 0.54, front ? wine : '#de8b20', 0.86);
    if (front) {
      const flap = (u: number, v: number): Point => {
        const a = (u - 0.5) * 2.64;
        return [
          -0.91 - 0.69 * v + 0.67 * sin(a),
          3.14 - 1.04 * v - 0.11 * Math.sin(PI * u),
          0.53 + 0.8 * v + 0.74 * cos(a) - 0.14 * v * v,
        ];
      };
      cloth(flap, wine, 12, 20);
      for (const u of [0.035, 0.965])
        tube(
          sample(9, (v) => flap(u, v)),
          0.033,
          gold,
        );
      for (let i = 1; i <= 5; i++) {
        tube(
          sample(14, (u) => flap(u, i / 5)),
          0.024,
          i === 5 ? high : brass,
        );
        for (let j = 1; j < 10; j++) dot(flap(j / 10, (i - 0.5) / 5), 0.047, (j + i) % 2 ? gold : black);
      }
    }
    tube([knee, [x, y + 1.04, z + 0.13], ankle], 0.39, wine, 0.7);
    oval([x + s * 0.16, y + 0.27, z + 0.18], [0.58, 0.29, 0.46], blue);
    oval([x + s * 0.16, y + 0.083, z + 0.18], [0.59, 0.092, 0.475], black);
    oval([x + s * 0.48, y + 0.34, z + 0.27], [0.26, 0.18, 0.36], gold, s * 0.43);
    for (const t of [0.1, 0.29, 0.55, 0.75, 0.89])
      band(ankle, knee, t, 0.091, t < 0.4 ? 0.379 : 0.409, t === 0.1 ? jade : gold);
    oval(knee, [0.53, 0.47, 0.49], red);
    oval([knee[0], knee[1], knee[2] + 0.375], [0.39, 0.34, 0.17], brass);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      dot([knee[0] + 0.29 * cos(a), knee[1] + 0.23 * sin(a), knee[2] + 0.495], 0.049, high);
    }
  }
  // Flared lamellar skirt. Each lappet has its own scalloped edge and rivets.
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    const panel = (u: number, v: number): Point => {
      const angle = a + (u - 0.5) * 0.66 - 0.18 * v,
        r = 0.82 + v * (0.69 + 0.32 * sin(3 * a)) + 0.12 * sin(v * PI);
      return [
        0.15 + r * sin(angle),
        3.25 - v * (1.35 + 0.67 * cos(a) + 0.22 * cos(3 * a) + 0.16 * sin(u * PI)),
        r * cos(angle) + 0.14 * v + 0.042 * cos(u * 12),
      ];
    };
    cloth(panel, i % 2 ? red : wine, 10, 10);
    tube(
      sample(10, (u) => panel(u, 0.98)),
      0.036,
      gold,
    );
    tube(
      sample(9, (v) => panel(0.018, v)),
      0.023,
      brass,
    );
    for (let j = 1; j <= 3; j++) dot(panel(j / 4, 0.89), 0.043, high);
    for (let j = 0; j < 3; j++)
      tube(
        sample(7, (u) => panel(0.21 + 0.58 * u, 0.32 + 0.17 * j + 0.073 * sin(PI * u))),
        0.022,
        gold,
      );
  }
  oval([0.02, 4.02, 0], [1.045, 1.27, 0.716], wine, -0.16);
  for (let j = 0; j < 7; j++) {
    const y = 3.37 + j * 0.195;
    for (let k = -6; k <= 6; k++) {
      const a = (k + 0.25 * (j % 2)) * 0.21;
      const scale = Math.sqrt(1 - ((y - 4.02) / 1.27) ** 2);
      const x = 0.02 - 0.155 * (y - 4.02) + scale * 1.04 * sin(a),
        z = 0.713 * scale * cos(a);
      oval([x, y, z], [0.122, 0.152, 0.055], (j + k) % 3 ? brass : gold);
      tube(
        [
          [x - 0.096, y, z + 0.022],
          [x, y - 0.121, z + 0.038],
          [x + 0.096, y, z + 0.022],
        ],
        0.019,
        high,
        1,
        5,
      );
    }
  }
  oval([0.13, 3.18, 0], [1.01, 0.25, 0.769], black);
  for (const y of [3.01, 3.33])
    tube(
      sample(21, (u) => [0.13 + 0.95 * cos(PI * u), y, 0.69 * sin(PI * u)]),
      0.039,
      gold,
    );
  function medallion(x: number, y: number, z: number, r: number) {
    oval([x, y, z], [r, r, 0.09], gold);
    oval([x, y, z + 0.04], [0.84 * r, 0.84 * r, 0.08], blue);
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      oval([x + r * 0.53 * cos(a), y + r * 0.53 * sin(a), z + 0.12], [r * 0.29, r * 0.105, 0.044], high, a);
    }
    dot([x, y, z + 0.14], r * 0.32, jade);
  }
  medallion(0.08, 3.17, 0.77, 0.318);
  medallion(-0.13, 4.18, 0.72, 0.46);
  // Staff and hands share the same axis so that the grip stays closed from the side.
  const staff = (x: number): Point => [x, 3.18 + 0.64 * x, 1.61 - 0.25 * x];
  const a = staff(-4.55),
    d = staff(3.94);
  b.rod(V(...a), V(...d), 0.093, '#912823');
  for (const s of [0, 1]) {
    band(a, d, s ? 0.883 : 0.117, 2.34, 0.103, gold);
    for (let i = 0; i < 11; i++)
      band(
        a,
        d,
        Math.abs(s - (i < 5 ? 0.004 + i * 0.013 : 0.156 + (i - 5) * 0.016)),
        i % 2 ? 0.038 : 0.072,
        0.12,
        i % 2 ? brass : high,
      );
  }
  for (const s of [-1, 1]) {
    const shoulder: Point = [s * 1.14 - 0.12, 4.62, 0],
      elbow: Point = s < 0 ? [-2.12, 3.34, 0.84] : [2.04, 4.04, 0.26],
      hand = staff(s < 0 ? -2.17 : 1.03);
    tube([shoulder, [s * 1.7, 4.34, 0.08], elbow], 0.425, red, 0.84);
    oval(shoulder, [0.785, 0.585, 0.678], black, -s * 0.38);
    for (let j = 0; j < 3; j++) {
      const x = shoulder[0],
        y = 4.41 + 0.164 * j;
      tube(
        sample(14, (u) => [
          x + 0.764 * cos(PI * u),
          y - 0.224 * s * cos(PI * u) - 0.078 * sin(PI * u),
          0.677 * sin(PI * u),
        ]),
        0.056,
        j === 1 ? red : gold,
      );
      for (let k = 1; k < 12; k++) {
        const t = (PI * k) / 12;
        dot([x + 0.759 * cos(t), y - 0.224 * s * cos(t) + 0.063, 0.67 * sin(t)], 0.052, high);
      }
    }
    oval([shoulder[0], 4.99, 0], [0.6, 0.313, 0.46], gold, -s * 0.4);
    medallion(shoulder[0], 4.67, 0.653, 0.283);
    tube(
      [
        elbow,
        V(...elbow)
          .lerp(V(...hand), 0.48)
          .toArray(),
        hand,
      ],
      0.34,
      black,
      0.59,
    );
    for (const t of [0.05, 0.17, 0.27, 0.51, 0.61, 0.74, 0.8])
      band(elbow, hand, t, 0.081, 0.38 - 0.13 * t, t === 0.8 ? jade : gold);
    oval(hand, [0.244, 0.226, 0.21], '#964725', 0.55);
    tube(
      [
        [hand[0] - 0.2, hand[1] + 0.03, hand[2]],
        [hand[0] - 0.134, hand[1] + 0.15, hand[2] + 0.16],
        [hand[0] + 0.054, hand[1] + 0.11, hand[2] + 0.204],
      ],
      0.071,
      '#be7139',
      0.82,
    );
    for (let j = -1.5; j < 2; j++) {
      const x = hand[0] + 0.087 * j,
        y = hand[1] + 0.056 * j;
      tube(
        [
          [x - 0.091, y + 0.13, hand[2] + 0.108],
          [x, y, hand[2] + 0.187],
          [x + 0.064, y - 0.103, hand[2] + 0.099],
        ],
        0.058,
        '#dd9253',
        0.83,
      );
    }
  }
  // Wind-blown scarves around the neck and behind the crown.
  for (let i = 0; i < 3; i++)
    tube(
      sample(28, (u) => [-0.28 + 0.84 * cos(u * tau), 5.1 + 0.14 * i - 0.23 * sin(tau * u), 0.66 * sin(tau * u)]),
      0.154,
      i === 1 ? red : silk,
    );
  for (let i = 0; i < 2; i++) {
    const ribbon = (u: number, v: number): Point => [
      0.12 + v * 3.04,
      5.07 + 0.4 * sin(v * 8 + i) - v * (i ? 2 : 0.07) + (0.5 - u) * (0.43 + 0.24 * sin(PI * v)),
      -0.8 + 0.41 * sin(9 * v) + 0.21 * u,
    ];
    cloth(ribbon, i ? red : silk);
    tube(
      sample(25, (v) => ribbon(0.05, v)),
      0.019,
      gold,
    );
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      tube(
        [
          [-0.28, 4.81, 0.81],
          [-0.28 + s * 0.33, 4.97 + 0.038 * i, 0.9],
          [-0.28 + s * 0.53, 4.95, 0.78],
          [-0.28, 4.81, 0.84],
        ],
        0.056,
        i === 1 ? silk : red,
      );
  }
  dot([-0.28, 4.81, 0.87], 0.161, silk);
  for (let i = 0; i < 2; i++) {
    const edge = (u: number, v: number): Point => [
      0.89 - 2.29 * v + 0.22 * sin(v * 6) + (u - 0.5) * 0.26,
      3.36 - 3 * v + 0.19 * sin(5 * v) + 0.12 * cos(4 * u),
      0.62 + 1.1 * v + 0.18 * sin(12 * v) + 0.075 * cos(8 * u),
    ];
    if (i === 0) cloth(edge, red);
    tube(
      sample(24, (v) => edge(i, v)),
      0.019,
      gold,
    );
  }
  tube(
    [
      [-0.28, 4.8, 0.75],
      [-0.58, 4.42, 0.8],
      [-0.51, 4.03, 0.91],
    ],
    0.127,
    red,
    0.05,
  );
  // Carved facial planes, dark eyelid rims, tear-shaped temples and layered cheek fur.
  const face = (x: number, y: number, z: number): Point => [
    -0.42 + 0.95 * x - 0.312 * z,
    y,
    0.09 + 0.95 * z + 0.312 * x,
  ];
  const fur = '#98532a',
    skin = '#df9056';
  oval(face(0, 5.91, 0), [0.635, 0.731, 0.578], fur);
  oval(face(0, 5.78, 0.396), [0.477, 0.502, 0.263], skin);
  for (const s of [-1, 1]) {
    oval(face(s * 0.59, 5.84, 0.033), [0.161, 0.248, 0.137], gold, -s * 0.31);
    oval(face(s * 0.605, 5.83, 0.117), [0.098, 0.147, 0.061], fur);
    for (let i = 0; i < 12; i++) {
      const y = 6.39 - 0.084 * i,
        x = 0.36 + 0.102 * sin(i * 0.34),
        z = 0.38 - 0.013 * i;
      tube(
        [face(s * x, y, z), face(s * (x + 0.127), y - 0.111, z - 0.073), face(s * (x + 0.206), y - 0.185, z - 0.265)],
        0.104,
        i % 3 ? fur : '#c88035',
        0.05,
      );
    }
    oval(face(s * 0.218, 6.05, 0.434), [0.263, 0.271, 0.167], skin, s * 0.36);
    tube(
      [face(s * 0.049, 5.985, 0.667), face(s * 0.256, 6.073, 0.617), face(s * 0.451, 6.186, 0.485)],
      0.068,
      '#59241b',
      0.22,
    );
    const eye = face(s * 0.215, 5.949, 0.625);
    oval(eye, [0.162, 0.075, 0.061], black, s * 0.23);
    oval(face(s * 0.215, 5.941, 0.641), [0.143, 0.058, 0.06], '#ffdc87', s * 0.23);
    dot(face(s * 0.19, 5.944, 0.698), 0.052, '#441918');
    dot(face(s * 0.177, 5.964, 0.743), 0.016, high);
    tube(
      [face(s * 0.32, 5.814, 0.553), face(s * 0.429, 5.726, 0.417), face(s * 0.546, 5.629, 0.22)],
      0.083,
      '#c67132',
      0.14,
    );
  }
  oval(face(0, 5.618, 0.556), [0.34, 0.245, 0.222], '#e8a264');
  oval(face(0, 5.786, 0.669), [0.152, 0.095, 0.12], '#a84b2a');
  for (const s of [-1, 1]) dot(face(s * 0.067, 5.765, 0.763), 0.028, '#4e221a');
  tube([face(-0.249, 5.578, 0.71), face(0, 5.546, 0.785), face(0.21, 5.587, 0.729)], 0.021, '#793329', 0.68);
  // Gold diadem and two barred pheasant tail feathers.
  for (const h of [6.36, 6.52])
    tube(
      sample(32, (u) => face(0.536 * cos(tau * u), h - 0.055 * sin(tau * u), 0.52 * sin(tau * u))),
      0.061,
      gold,
    );
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.395,
      h = 6.7 + 0.229 * cos(3 * a);
    tube(
      [face(0.5 * sin(a), 6.42, 0.51 * cos(a)), face(0.57 * sin(a), h, 0.56 * cos(a))],
      0.112,
      i % 2 ? brass : gold,
      0.08,
    );
    dot(face(0.52 * sin(a), 6.502, 0.535 * cos(a)), 0.057, high);
  }
  medallion(-0.578, 6.548, 0.606, 0.182);
  for (const s of [-1, 1]) {
    const curve = new T.CatmullRomCurve3(
      (s < 0
        ? [
            [-0.69, 6.56, 0.16],
            [-1.03, 8.04, -0.2],
            [-2.21, 9.05, -0.64],
            [-4.24, 8.84, -1.42],
            [-5.14, 8.47, -1.7],
          ]
        : [
            [-0.21, 6.56, 0.07],
            [1.23, 7.56, -0.3],
            [2.93, 7.07, -1.03],
            [3.28, 5.91, -1.7],
            [2.26, 4.85, -2.18],
          ]
      ).map(([x, y, z]) => V(x, y, z)),
    );
    const quill = (t: number, f: number): Point => {
      const u = curve.getTangentAt(t),
        p = curve.getPointAt(t);
      const w = (0.134 + 0.038 * sin(t * PI)) * (1 - t ** 3) * f;
      return [p.x - u.y * w, p.y + u.x * w, p.z - 0.055 * Math.abs(f)];
    };
    for (let i = 0; i < 41; i++) {
      cloth((u, v) => quill((i + v) / 41, 2 * u - 1), i % 2 ? '#fbe2a4' : '#39232a', 2, 4);
    }
    tube(
      sample(42, (u) => quill(u, 0)),
      0.026,
      gold,
      0.08,
    );
    for (let i = 0; i < 3; i++) {
      const v = 0.11 - 0.022 * i,
        p = quill(v, 0);
      p[2] += 0.063 * i;
      oval(p, [0.182 - i * 0.042, 0.43 - i * 0.113, 0.102], ['#389764', gold, blue][i], s < 0 ? 0.33 : -0.77);
    }
  }
  // A shallow relief halo is set behind the figure, clear of both plumes.
  const arc = (r: number, a: number): Point => [-0.35 + r * cos(a), 5.54 + r * sin(a), -2.18];
  for (const r of [1.58, 1.66, 1.94])
    tube(
      sample(52, (t) => arc(r, t * tau)),
      0.023,
      gold,
    );
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    tube([arc(1.66, a - 0.058), arc(i % 4 ? 1.84 : 2.04, a), arc(1.66, a + 0.058)], 0.015, i % 4 ? brass : high, 1, 4);
  }
  for (const sign of [-1, 1])
    tube([arc(1.66, 1.5 * PI + 0.49 * sign), [0.42 * sign, 3.4, -1.8], [0.33 * sign, 3.64, -0.3]], 0.051, brass);
  const geom = b.bake();
  geom.rotateY(PI);
  geom.scale(1.62, 1.62, 1.62);
  geom.translate(caveX, 1.68, 280);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, metalness: 0.24, roughness: 0.39 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.patina = { value: landDetail() };
    sh.vertexShader =
      'varying vec3 carving;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncarving=position;');
    sh.fragmentShader =
      'uniform sampler2D patina;varying vec3 carving;\n' +
      sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
 #include <emissivemap_fragment>
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float relief=texture2D(patina,carving.xy*.54+carving.z*.18).a;
 float key=max(0.,dot(wn,normalize(vec3(.48,.72,-.64))));
 float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 totalEmissiveRadiance+=diffuseColor.rgb*(.18+key*.89)*(.8+.4*relief)*vec3(1.,.86,.67)+rim*vec3(.13,.098,.052);
 `,
      );
  };
  const mesh = new T.Mesh(geom, mat);
  mesh.name = 'skytrail-monkey-king';
  return mesh;
}
