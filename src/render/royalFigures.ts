import * as T from 'three';
import { Batch, V } from './landmarkBatch';
const { PI, sin, cos } = Math,
  TAU = PI * 2;
export const gold = '#f7c358',
  light = '#ffebaa',
  bronze = '#915029',
  black = '#271829',
  ruby = '#cd1d22',
  ivory = '#f7e5c4';
export type Pt = [number, number, number];
const ball = new T.SphereGeometry(1, 22, 15),
  tiny = new T.SphereGeometry(1, 10, 7);
export class Sculpture extends Batch {
  oval(p: Pt, r: Pt, c: string, tilt = 0) {
    this.put(
      Math.max(...r) > 0.16 ? ball : tiny,
      V(...p),
      V(...r),
      c,
      new T.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt),
    );
  }
  line(pts: Pt[], width: number, c: string, end = 1, count = pts.length * 3) {
    const path = new T.CatmullRomCurve3(pts.map((p) => V(...p))),
      sides = width > 0.048 ? 10 : 6;
    const geo = new T.TubeGeometry(path, count, width, sides),
      a = geo.attributes.position;
    for (let j = 0; j <= count; j++) {
      const p = path.getPointAt(j / count);
      for (let k = 0; k <= sides; k++) {
        const i = j * (sides + 1) + k,
          v = V(0, 0, 0)
            .fromBufferAttribute(a, i)
            .lerp(p, (1 - end) * (j / count) ** 1.6);
        a.setXYZ(i, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    this.put(geo, V(0, 0, 0), V(1, 1, 1), c);
  }
  hoop(p: Pt, r: number, w: number, c: string, flat = false) {
    this.put(
      new T.TorusGeometry(r, w, 7, 48),
      V(...p),
      V(1, 1, 1),
      c,
      new T.Quaternion().setFromAxisAngle(V(1, 0, 0), flat ? PI / 2 : 0),
    );
  }
  mesh(name: string, glow = false) {
    const mat = glow
      ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
      : new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.54, metalness: 0.15 });
    if (!glow)
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
 #include <emissivemap_fragment>
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float key=.34+.48*max(0.,dot(wn,vec3(.32,.8,-.48)));
 float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 totalEmissiveRadiance+=diffuseColor.rgb*key+vec3(.16,.095,.034)*rim;
 `,
        );
      };
    const mesh = new T.Mesh(this.bake(), mat);
    mesh.name = name;
    return mesh;
  }
}
export function series(n: number, f: (t: number) => Pt) {
  return Array.from({ length: n + 1 }, (_, k) => f(k / n));
}
function headModel(six: boolean, bull: boolean) {
  const b = new Sculpture(),
    eye = new Sculpture(),
    lid = new Sculpture(),
    crest = new Sculpture();
  const hair = bull ? '#37242a' : six ? '#eef5ff' : '#c68034',
    skin = bull ? '#844727' : six ? '#d19575' : '#dd9162',
    shade = bull ? '#1f171a' : six ? '#99b5cc' : '#875026';
  b.oval([0, 0, 0], [0.304, 0.336, 0.266], hair);
  b.oval([0, -0.035, 0.117], [0.238, 0.28, 0.181], skin);
  for (const s of [-1, 1]) {
    for (let k = 0; k < (six ? 3 : 1); k++) {
      const y = six ? 0.221 - k * 0.165 : 0;
      const x = s * (six ? 0.402 + (k === 1 ? 0.092 : 0.024) : 0.293);
      const tilt = s * (six ? 0.74 - 0.46 * k : 0.4);
      b.oval([x, y, 0], [six ? 0.203 : 0.088, six ? 0.067 : 0.104, 0.049], six ? gold : hair, tilt);
      b.oval([x, y, 0.025], [six ? 0.176 : 0.067, six ? 0.05 : 0.085, 0.036], six ? '#933a29' : '#af5240', tilt);
      b.oval([x, y, 0.049], [six ? 0.115 : 0.047, 0.031, 0.016], six ? '#ffdf90' : '#ed996f', tilt);
    }
    for (let i = 0; i < 14; i++) {
      const y = 0.229 - 0.034 * i,
        x = 0.157 + 0.063 * sin(i * 0.24);
      b.line(
        [
          [s * x, y, 0.169],
          [s * (x + 0.061), y - 0.042, 0.13],
          [s * (x + 0.125), y - 0.106, 0.016],
        ],
        0.048,
        i % 3 ? hair : shade,
        0.03,
        6,
      );
    }
    b.oval([s * 0.094, 0.048, 0.226], [0.133, 0.119, 0.071], skin, s * 0.25);
    b.line(
      [
        [s * 0.012, 0.054, 0.301],
        [s * 0.103, 0.115, 0.293],
        [s * 0.239, 0.14, 0.212],
      ],
      0.032,
      shade,
      0.08,
    );
    eye.oval([s * 0.101, 0.031, 0.29], [0.079, 0.034, 0.019], black, 0.22 * s);
    eye.oval([s * 0.1, 0.03, 0.293], [0.069, 0.026, 0.021], six ? '#ffba2a' : ivory, 0.22 * s);
    eye.oval([s * 0.093, 0.03, 0.308], [0.026, 0.028, 0.014], bull ? '#ce3214' : '#53231d');
    eye.oval([s * 0.093, 0.03, 0.317], [0.016, 0.021, 0.009], black);
    eye.oval([s * 0.087, 0.042, 0.324], [0.006, 0.006, 0.004], light);
    lid.line(
      [
        [s * 0.035, 0.033, 0.294],
        [s * 0.091, 0.018, 0.306],
        [s * 0.166, 0.044, 0.292],
      ],
      0.009,
      black,
      0.5,
    );
    for (let k = 0; k < 10; k++) {
      const x = s * (0.012 + 0.024 * k);
      b.line(
        [
          [x, 0.135 + 0.01 * k, 0.24 - 0.007 * k],
          [x * 1.16, 0.296, 0.13],
          [x * 1.22, 0.343 + 0.071 * sin(k * 0.71), -0.11],
        ],
        0.042,
        k % 3 ? hair : shade,
        0.03,
      );
    }
  }
  b.oval([0, -0.128, 0.225], [bull ? 0.202 : 0.159, 0.127, 0.114], skin);
  b.oval([0, -0.054, 0.305], [bull ? 0.131 : 0.073, bull ? 0.079 : 0.048, 0.064], bull ? '#522827' : '#b76444');
  for (const s of [-1, 1])
    b.oval([s * (bull ? 0.064 : 0.029), -0.067, 0.358], [bull ? 0.031 : 0.013, 0.012, 0.009], black);
  b.line(
    [
      [-0.113, -0.16, 0.303],
      [0, -0.171, 0.34],
      [0.112, -0.154, 0.304],
    ],
    0.008,
    '#71302a',
    0.48,
  );
  if (bull) {
    b.hoop([0, -0.123, 0.367], 0.073, 0.016, gold);
    for (const s of [-1, 1]) {
      const path: Pt[] = [
        [0.18 * s, 0.14, -0.06],
        [0.46 * s, 0.116, -0.07],
        [0.724 * s, 0.21, -0.055],
        [0.748 * s, 0.43, -0.01],
        [0.537 * s, 0.75, 0.018],
      ];
      b.line(path, 0.178, '#594844', 0.014, 30);
      b.line([path[0], path[1], [s * 0.59, 0.147, -0.068]], 0.181, '#ccb28a', 0.83, 15);
      for (const n of [0.39, 0.52, 0.565])
        b.rod(V(s * n, 0.127, -0.067), V(s * (n + 0.036), 0.129, -0.067), n > 0.5 ? 0.17 : 0.189, gold);
      b.line(
        [
          [s * 0.235, 0.03, 0.09],
          [s * 0.293, -0.266, 0.142],
          [s * 0.31, -0.54, 0.32],
        ],
        0.066,
        shade,
        0.5,
      );
      for (let i = 0; i < 3; i++) b.oval([s * 0.3, -0.29 - i * 0.063, 0.167 + i * 0.045], [0.065, 0.038, 0.065], gold);
    }
  } else {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.28;
      b.line(
        [
          [0.284 * sin(a), 0.203, 0.26 * cos(a)],
          [0.32 * sin(a), 0.276 + 0.066 * cos(3 * a), 0.25 * cos(a)],
        ],
        0.036,
        gold,
        0.06,
      );
    }
    b.oval([0, 0.221, 0.275], [0.038, 0.057, 0.021], six ? '#2ec6ff' : ruby);
    if (!six) {
      crest.turned(
        0,
        0.26,
        0,
        [
          [0.15, 0],
          [0.128, 0.096],
          [0.173, 0.164],
          [0, 0.275],
        ],
        bronze,
      );
      for (const h of [0.305, 0.36, 0.427]) crest.hoop([0, h, 0], 0.154, 0.019, gold, true);
      crest.oval([0, 0.47, 0], [0.096, 0.116, 0.096], ruby);
      for (const s of [-1, 1]) {
        const curve = new T.CatmullRomCurve3([
          V(0.104 * s, 0.401, 0),
          V(0.26 * s, 0.829, -0.16),
          V(0.55 * s, 1.01, -0.61),
          V(0.8 * s, 0.86, -1.17),
        ]);
        for (let i = 0; i < 26; i++) {
          const p = curve.getPointAt(i / 26),
            q = curve.getPointAt((i + 1) / 26);
          crest.rod(p, q, 0.039 * (1 - 0.8 * (i / 26) ** 4), i % 2 ? gold : '#673520');
        }
      }
    } else
      for (let i = -5; i <= 5; i++)
        crest.line(
          [
            [0.035 * i, 0.171, 0.15],
            [0.048 * i, 0.344, 0.051],
            [0.073 * i, 0.59 - 0.04 * Math.abs(i), -0.24],
          ],
          0.071,
          i % 2 ? hair : '#c7ddee',
          0.01,
        );
  }
  const root = new T.Group(),
    open = eye.mesh('open-eyes'),
    closed = lid.mesh('closed-eyes');
  root.add(b.mesh(six ? 'six-ears' : bull ? 'bull-horns' : 'golden-mane'), open, closed);
  if (!bull) root.add(crest.mesh('crown'));
  return {
    root,
    blink(on: boolean) {
      closed.visible = on;
      open.visible = !on;
    },
  };
}

export function royal(i: number) {
  const six = i === 2,
    bull = i === 1,
    c = six ? '#1b57aa' : bull ? '#754024' : ruby,
    trim = six ? '#9deaff' : gold;
  const root = new T.Group(),
    hips = new T.Group(),
    chest = new T.Group(),
    head = headModel(six, bull);
  root.add(hips);
  hips.add(chest);
  chest.add(head.root);
  head.root.position.set(0, bull ? 1.12 : 1.21, 0.058);
  const b = new Sculpture(),
    cape = new Sculpture();
  b.oval([0, 0.944, 0], [0.197, 0.257, 0.19], bull ? c : six ? '#c7ddee' : '#b16b38');
  b.oval([0, 0.442, 0], [0.375, 0.485, 0.226], bull ? c : bronze);
  for (const s of [-1, 1]) {
    b.oval([s * 0.218, 0.667, 0.089], [0.276, 0.209, 0.191], bull ? '#9b532e' : c, -s * 0.166);
    b.oval([s * 0.473, 0.726, 0], [0.24, 0.174, 0.266], bull ? ivory : c, s * 0.2);
    for (let k = 0; k < 10; k++) {
      const a = (PI * k) / 9;
      if (bull)
        b.line(
          [
            [s * (0.253 + 0.037 * k), 0.818, 0.046],
            [s * (0.35 + 0.04 * k), 0.728, 0.119],
            [s * (0.386 + 0.046 * k), 0.59, 0.15],
          ],
          0.084,
          k % 2 ? ivory : '#ae987f',
          0.03,
        );
      else {
        const x = s * (0.47 + 0.22 * cos(a)),
          z = 0.258 * sin(a);
        b.oval([x, 0.691, z], [0.032, 0.043, 0.032], gold);
        b.line(
          [
            [x, 0.77, z],
            [1.09 * x, six ? 0.82 : 0.893, z * 0.84],
            [1.19 * x, six ? 0.846 : 0.93, z * 0.76],
          ],
          0.038,
          gold,
          0.05,
        );
      }
    }
    for (let k = 0; k < 3; k++)
      b.oval(
        [s * 0.107, 0.48 - k * 0.102, 0.199],
        [0.13, 0.083, 0.06],
        bull ? '#894626' : six ? '#274882' : '#b33428',
        s * 0.21,
      );
    if (!bull)
      for (let j = 0; j < 3; j++) {
        const x = s * (0.255 + 0.069 * j);
        b.line(
          [
            [x, 0.215, 0.01],
            [x * 1.17, -0.132, 0.07],
            [x * 1.31, -0.315 + 0.025 * j, 0.155],
          ],
          0.074,
          j % 2 ? bronze : c,
          0.74,
        );
      }
  }
  for (let j = 0; j < 20; j++) {
    const a = (j * TAU) / 20;
    b.oval(
      [0.345 * cos(a), 0.831 - 0.167 * sin(a), 0.274 * sin(a)],
      [0.048, 0.048, 0.048],
      j % 2 ? gold : bull ? '#341c12' : trim,
    );
    b.oval([0.331 * cos(a), 0.136, 0.233 * sin(a)], [0.077, 0.084, 0.053], j % 2 ? black : bronze);
  }
  b.oval([0, 0.136, 0.26], [0.129, 0.119, 0.04], gold);
  b.oval([0, 0.136, 0.3], [0.072, 0.077, 0.03], c);
  if (!bull) {
    for (let i = 0; i < 3; i++) b.hoop([0, 0.83 + 0.036 * i, 0], 0.267, 0.052, c, true);
    b.line(
      [
        [0, 0.834, 0.324],
        [0.16, 0.766, 0.33],
        [0.28, 0.819, 0.268],
        [0, 0.834, 0.324],
        [-0.213, 0.806, 0.32],
        [-0.09, 0.737, 0.34],
        [0, 0.834, 0.324],
      ],
      0.036,
      c,
    );
  }
  if (!bull) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const y = 0.615 - 0.118 * k;
        b.line(
          [
            [0.015 * s, y, 0.29],
            [s * 0.166, y - 0.041, 0.267],
            [s * (0.33 - 0.012 * k), y + 0.04, 0.169],
          ],
          0.016,
          gold,
          0.7,
        );
      }
      b.line(
        [
          [s * 0.01, 0.635, 0.301],
          [s * 0.149, 0.7, 0.308],
          [s * 0.31, 0.779, 0.26],
        ],
        0.021,
        gold,
        0.9,
      );
    }
    b.oval([0, 0.646, 0.32], [0.067, 0.099, 0.037], gold);
    b.oval([0, 0.646, 0.356], [0.045, 0.066, 0.014], six ? '#22c2ff' : ruby);
  }
  chest.add(b.mesh('regalia'));
  // Pleated mantle, double hem and a separate pivot below the shoulder line.
  const cloth = (u: number, v: number): Pt => [
    (u - 0.5) * (1.17 + 0.71 * v),
    -v * (1.55 + 0.071 * cos(u * 27)),
    -0.13 - 0.64 * v + (0.076 + 0.086 * v) * cos(PI * 12 * u) + 0.18 * (2 * u - 1) ** 2,
  ];
  const g = new T.PlaneGeometry(1, 1, 48, 21);
  for (let j = 0; j <= 21; j++)
    for (let k = 0; k <= 48; k++) g.attributes.position.setXYZ(j * 49 + k, ...cloth(k / 48, j / 21));
  g.computeVertexNormals();
  cape.put(g, V(0, 0, 0), V(1, 1, 1), bull ? '#512329' : c);
  for (const u of [0, 1])
    cape.line(
      series(21, (v) => cloth(u, v)),
      0.026,
      gold,
    );
  for (const v of [0.93, 1])
    cape.line(
      series(48, (u) => cloth(u, v)),
      0.024,
      gold,
    );
  const mantle = cape.mesh('brocade');
  chest.add(mantle);
  mantle.position.y = 0.794;
  const limbs = [-1, 1].map((s) => {
    const thigh = new T.Group(),
      shin = new T.Group(),
      foot = new T.Group(),
      arm = new T.Group(),
      fore = new T.Group();
    hips.add(thigh);
    thigh.add(shin);
    shin.add(foot);
    chest.add(arm);
    arm.add(fore);
    thigh.position.x = s * 0.21;
    shin.position.y = foot.position.y = -0.54;
    arm.position.set(s * 0.465, 0.654, 0);
    fore.position.y = -0.395;
    for (const [node, len, r, col] of [
      [thigh, 0.54, 0.171, bull ? black : c],
      [shin, 0.54, 0.128, black],
      [arm, 0.395, bull ? 0.213 : 0.129, c],
      [fore, 0.395, bull ? 0.154 : 0.114, bull ? '#49282a' : bronze],
    ] as const) {
      const piece = new Sculpture();
      piece.oval([0, -len * 0.47, 0], [r, len * 0.71, r], col);
      for (const f of [0.21, 0.68, 0.77])
        piece.rod(V(0, -f * len, 0), V(0, -f * len - 0.031, 0), r * (f === 0.77 ? 0.948 : 1.015), gold);
      if (node === fore) {
        piece.oval([0, -len, 0.018], [0.099, 0.107, 0.092], bull ? '#90512d' : '#c98354');
        for (let k = 0; k < 4; k++)
          piece.oval([0, -len + 0.061 - k * 0.04, 0.078], [0.081, 0.025, 0.037], bull ? '#925336' : '#d49559');
      }
      node.add(piece.mesh('joint'));
    }
    const boot = new Sculpture();
    boot.oval([0, 0, 0.071], [0.142, 0.12, 0.228], black);
    boot.oval([0, -0.055, 0.088], [0.149, 0.067, 0.232], bronze);
    boot.oval([0, 0.047, 0.216], [0.122, 0.082, 0.095], trim);
    foot.add(boot.mesh('boot'));
    return { s, thigh, shin, foot, arm, fore };
  });
  const pole = new Sculpture();
  const grip = new T.Group();
  if (!bull) {
    pole.rod(V(0, -1.02, 0), V(0, 2, 0), 0.046, c);
    for (const y of [-1.02, 1.36]) {
      pole.rod(V(0, y, 0), V(0, y + 0.64, 0), 0.054, trim);
      for (let j = 0; j < 8; j++)
        pole.rod(V(0, y + 0.083 * j, 0), V(0, y + 0.083 * j + 0.033, 0), 0.062, j % 2 ? bronze : light);
    }
    grip.position.set(0, -0.4, 0.034);
    grip.add(pole.mesh('magic-staff'));
    limbs[0].fore.add(grip);
  }
  root.scale.setScalar(bull ? 1.65 : 1.12);
  const parent = new T.Quaternion();
  function pose(t: number, sleep: number, hit = 0, spin = 0, jump = 0, lean = 0, look = 0, stride = 0, step = 0) {
    const breath = 0.016 * sin(2.15 * t),
      squat = 0.2 + 0.214 * hit + 0.44 * jump,
      a = squat + (1.42 - squat) * sleep;
    const knee = 0.18 * (1 - sleep) + 0.21 * hit;
    hips.position.set(0, 0.123 + 0.54 * (cos(a) + cos(knee)), 0.22 - 0.54 * (sin(a) - sin(knee)));
    if (bull) hips.position.y -= 0.052 * stride * stride;
    chest.rotation.set(breath + 0.092 * sleep + 0.22 * hit, lean, 0.035 * sin(2 * t));
    head.root.rotation.set(0.296 * sleep + breath - 0.07 * hit, look - 0.49 * lean, 0.14 * sleep);
    head.blink(sleep > 0.38 || t % 4.26 < 0.105);
    mantle.rotation.x = 0.08 + 0.12 * sin(t * 2) + 0.41 * jump + 0.27 * sleep;
    for (const { s, thigh, shin, foot, arm, fore } of limbs) {
      const lift = Math.max(0, s * stride),
        swing = 0.29 * s * stride;
      if (bull) {
        // Solve both links to keep the stance boot planted and level as the other passes.
        const down = hips.position.y - 0.123 - 0.115 * Math.max(0, s * step) ** 2;
        const forward = 0.52 / root.scale.x * s * stride + 0.01;
        const angle = -Math.atan2(forward, down);
        const bend = Math.acos(Math.min(1, Math.hypot(down, forward) / 1.08));
        thigh.rotation.x = angle - bend;
        shin.rotation.x = 2 * bend;
        foot.rotation.x = -angle - bend;
      } else {
        thigh.rotation.x = -a - swing - 0.28 * lift;
        shin.rotation.x = a + knee + 0.67 * lift;
        foot.rotation.x = -knee + swing - 0.39 * lift;
      }
      arm.rotation.set(
        bull ? -0.86 + 0.28*swing : s < 0 ? -0.53 - 1.07 * hit - 0.33 * sin(spin * 0.5) ** 2 : -0.32 + 0.55 * hit + swing * 1.1,
        0,
        s * (bull ? 0.5 : 0.14 + 0.17 * hit),
        'ZXY',
      );
      fore.rotation.set(
        bull ? -1.02 : s < 0 ? -1.53 + 0.96 * hit + 0.48 * sleep : -0.41 - 0.69 * sleep,
        0,
        bull ? -s * 1.64 : 0,
        'XZY',
      );
    }
    if (!bull) {
      // Cancel the inherited arm rotation about the grip, so staff and fingers never separate.
      parent.copy(chest.quaternion).multiply(limbs[0].arm.quaternion).multiply(limbs[0].fore.quaternion).invert();
      grip.quaternion
        .setFromEuler(new T.Euler(hit * 1.43 + spin, lean, 0.1 + 0.28 * sleep - 0.46 * hit))
        .premultiply(parent);
    }
  }
  return { root, pose };
}
