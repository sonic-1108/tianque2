import { vocalLevel } from '../audio/royalSpeech';
import { choreography } from './duel';
import { arena } from '../game/celestials';
import * as T from 'three';
import { Forge, series, type Pt } from './royalFigures';
import { V } from './landmarkBatch';
import type { bullPatrol } from '../game/bullPatrol';

const { sin, cos, PI, abs } = Math,
  tau = PI * 2,
  sides = [-1, 1];
const gold = '#c58a42',
  edge = '#ffda8d',
  copper = '#84492b',
  hide = '#824832',
  iron = '#302732',
  mane = '#20181c',
  red = '#741c21';
const { smoothstep, lerp, clamp } = T.MathUtils;
const pulse = (t: number, a: number, b: number, r = 0.65) => smoothstep(t, a, a + r) * (1 - smoothstep(t, b - r, b));

// Vary the diameter along the horn and carry its ridged surface around the bend.
function horn(b: Forge, s: number) {
  const spine = new T.CatmullRomCurve3([
    V(s * 0.178, 0.115, -0.05),
    V(s * 0.409, 0.083, -0.055),
    V(s * 0.672, 0.134, -0.08),
    V(s * 0.767, 0.285, -0.076),
    V(s * 0.698, 0.45, -0.022),
    V(s * 0.565, 0.62, 0.042),
  ]);
  const frames = spine.computeFrenetFrames(84, false);
  const shade = [
    '#72533d',
    '#b8a17e',
    '#d2bb97',
    '#967559',
    '#79533c',
    '#574032',
    '#3e2b25',
    '#2b2121',
    '#211b1c',
    '#151419',
  ];
  for (let i = 0; i < 84; i++) {
    const band = [12, 13, 16, 17, 29, 30, 32].includes(i);
    const point = (u: number, v: number): Pt => {
      const j = i + v,
        t = j / 84,
        a = tau * u;
      const r =
        0.166 * (1 - t ** 1.56) ** 1.16 * (1 + 0.022 * sin(7 * a + t) + 0.014 * cos(120 * t)) + (band ? 0.008 : 0);
      return spine
        .getPointAt(t)
        .addScaledVector(frames.normals[j], r * cos(a))
        .addScaledVector(frames.binormals[j], r * sin(a))
        .toArray();
    };
    b.sheet(32, 1, point, band ? (i % 2 ? gold : edge) : shade[Math.floor((i * 10) / 84)]);
    if (band)
      b.line(
        series(33, (u) => point(u, 0)),
        0.0065,
        gold,
        1,
        36,
      );
  }
}

function bullHead() {
  const root = new T.Group(),
    skull = new Forge(),
    horns = new Forge(),
    whiskers = new Forge(),
    eye = new Forge(),
    chin = new Forge(),
    ring = new Forge();
  root.name = 'bull gaze';
  const gauss = (x: number, y: number) => Math.exp(-x * x - y * y);
  // The bridge, sockets and cheekbones are sculpted on the same surface as the muzzle.
  const width = (y: number) =>
    0.231 * Math.sqrt(Math.max(0.001, 1 - ((y - 0.025) / 0.307) ** 2)) * (1 - 0.17 * smoothstep(-y, 0.01, 0.18));
  function front(x: number, y: number) {
    const u = abs(x),
      a = (u - 0.092) / 0.065;
    const depth =
      0.227 +
      0.064 * gauss(a, (y - 0.067 - 0.36 * u) / 0.035) -
      0.035 * gauss(a, (y - 0.027 - 0.22 * u) / 0.023) +
      0.058 * gauss((u - 0.132) / 0.052, (y + 0.017) / 0.05) +
      0.087 * gauss(u / 0.05, (y + 0.012) / 0.089);
    return Math.sqrt(Math.max(0, 1 - (u / width(y)) ** 2)) * depth + 0.092 * smoothstep(-y, -0.04, 0.137);
  }
  skull.sheet(
    112,
    84,
    (u, v) => {
      const y = 0.025 + 0.3068 * cos(v * PI),
        a = tau * (u - 0.5),
        x = width(y) * sin(a);
      return [x, y, cos(a) >= 0 ? front(x, y) : 0.235 * sin(v * PI) * cos(a) + 0.092 * smoothstep(-y, -0.04, 0.137)];
    },
    hide,
  );
  const c = new T.Color(),
    shadow = new T.Color('#28191a');
  for (let j = 0; j < skull.pos.length; j += 3) {
    const x = abs(skull.pos[j]),
      y = skull.pos[j + 1],
      z = skull.pos[j + 2];
    const socket = gauss((x - 0.094) / 0.069, (y - 0.036 - 0.164 * x) / 0.047);
    c.set(hide).lerp(shadow, Math.max(socket * 0.94, smoothstep(y, 0.125, 0.232), 1 - smoothstep(z, 0.045, 0.155)));
    c.multiplyScalar(0.95 + 0.065 * sin(j * 98.8));
    skull.colors[j] = c.r;
    skull.colors[j + 1] = c.g;
    skull.colors[j + 2] = c.b;
  }
  skull.loft(
    [
      [-0.173, 0.051, 0.038, 0.311],
      [-0.14, 0.13, 0.071, 0.307],
      [-0.105, 0.146, 0.082, 0.308],
      [-0.061, 0.139, 0.076, 0.303],
      [-0.023, 0.076, 0.044, 0.291],
      [0.006, 0.046, 0.027, 0.266],
    ],
    '#482829',
    52,
  );
  // Lay the iris and catchlight into the convex cornea. Both close together under the lids.
  // A swept central lock closes the part between the two banks of hair.
  for (let k = -12; k <= 12; k++) {
    const x = 0.006 * k;
    whiskers.line(
      [
        [x, 0.173 + abs(x) * 0.38, 0.238 - 1.6 * x * x],
        [x, 0.274, 0.269 - 2 * x * x],
        [x + 0.022, 0.351 + 0.013 * sin(3 * k), 0.161],
        [x + 0.049, 0.33, -0.16],
      ],
      0.014,
      [mane, '#352125', '#27191b'][abs(k) % 3],
      0.27,
    );
  }
  const gazePoints: { i: number; u: number; v: number; s: number }[] = [];
  const sclera = new T.Color('#b27b54'),
    amber = new T.Color('#ec9b38'),
    black = new T.Color('#180f16');
  for (const s of sides) {
    horn(horns, s);
    skull.oval([s * 0.082, -0.099, 0.377], [0.04, 0.023, 0.011], '#170f16', s * 0.39);
    skull.line(
      [
        [s * 0.042, -0.097, 0.388],
        [s * 0.086, -0.069, 0.383],
        [s * 0.126, -0.085, 0.357],
      ],
      0.009,
      '#895242',
      0.24,
    );
    const at = (x: number, y: number, d = 0): Pt => [s * x, y, front(x, y) + d];
    const lens = (u: number, v: number): Pt => {
      const x = 0.043 + 0.105 * u,
        y = 0.031 + 0.026 * u + (v - 0.52) * 0.041 * sin(PI * u) ** 0.71;
      return [s * x, y, 0.252 - 0.068 * u + 0.013 * sin(PI * u) * sin(PI * v)];
    };
    const first = eye.pos.length / 3;
    eye.sheet(42, 16, lens, '#cc9161');
    for (let j = 0; j <= 16; j++)
      for (let i = 0; i <= 42; i++) gazePoints.push({ i: first + 43 * j + i, u: i / 42, v: j / 16, s });
    for (const v of [0, 1])
      eye.line(
        series(24, (t) => lens(t, v)),
        v ? 0.006 : 0.003,
        '#23151a',
        0.42,
      );
    skull.line(
      series(16, (t) => at(0.056 + 0.103 * t, 0.014 + 0.018 * t - 0.011 * sin(t * PI), 0.002)),
      0.004,
      '#5e3027',
      0.24,
    );
    for (let k = 0; k < 24; k++) {
      const x = 0.025 + 0.0037 * k,
        y = 0.07 + 0.38 * x + 0.008 * sin(k * 9);
      whiskers.blade(
        at(x, y, 0.004),
        at(x + 0.022, y + 0.012, 0.009),
        at(x + 0.064, y + 0.021, 0.003),
        0.006,
        k % 3 ? mane : '#482624',
      );
    }
    for (let j = 0; j < 4; j++) {
      const y = 0.156 + 0.016 * j;
      skull.line([at(0.013, y), at(0.054, y + 0.004), at(0.101, y + 0.015)], 0.0028, '#482324', 0.1);
    }
    // Swept ears below the horns, with hinged brass drops.
    skull.blade(
      [s * 0.179, -0.057, 0.021],
      [s * 0.327, -0.115, 0.084],
      [s * 0.446, -0.04, 0.023],
      0.068,
      '#392427',
      0.51,
    );
    skull.blade([s * 0.22, -0.051, 0.052], [s * 0.333, -0.112, 0.118], [s * 0.41, -0.06, 0.063], 0.035, '#a05741');
    horns.hoop([s * 0.34, -0.158, 0.064], 0.039, 0.007, gold);
    for (let k = 0; k < 59; k++) {
      const u = k / 59,
        x = 0.001 + 0.193 * u,
        y = 0.171 + 0.034 * sin(5 * u);
      whiskers.blade(
        [s * x, y, 0.229 - 0.088 * u],
        [s * (x * 1.32 + 0.009), 0.436 + 0.043 * sin(k * 13), 0.225 - 0.08 * u],
        [s * x * 1.46, 0.299 + 0.055 * sin(k * 7), -0.23],
        0.022,
        [mane, '#382427', '#24191a', '#53312a'][k % 4],
      );
    }
    for (let k = 0; k < 69; k++) {
      const y = 0.143 - (0.35 * k) / 69,
        x = 0.173 + 0.036 * sin(k * 0.059);
      whiskers.blade(
        [s * x, y, 0.122],
        [s * (x + 0.09), y - 0.077, 0.148],
        [s * (x + 0.069 + 0.047 * sin(k * 5)), y - 0.174 - 0.044 * cos(k), 0.021],
        0.017,
        [mane, '#342122', '#502c23'][k % 3],
      );
    }
    for (let k = 0; k < 32; k++) {
      const a = k / 32;
      whiskers.line(
        [
          [s * (0.009 + a * 0.175), 0.169, 0.218 - 0.079 * a],
          [s * (0.011 + 0.189 * a), 0.312 + 0.022 * cos(k), 0.158],
          [s * (0.027 + a * 0.19), 0.362 + 0.022 * sin(k), 0.029],
          [s * (0.08 + 0.171 * a), 0.261, -0.213],
        ],
        0.0042,
        k % 3 ? '#422720' : '#6c4130',
        0.1,
        11,
      );
    }
    chin.line(
      [
        [s * 0.137, -0.168, 0.246],
        [s * 0.145, -0.148, 0.31],
        [s * 0.14, -0.127, 0.331],
      ],
      0.018,
      '#eac592',
      0.08,
    );
  }
  chin.loft(
    [
      [-0.302, 0.06, 0.068, 0.128],
      [-0.243, 0.139, 0.121, 0.191],
      [-0.194, 0.163, 0.112, 0.218],
      [-0.167, 0.145, 0.096, 0.236],
    ],
    '#623126',
    40,
  );
  chin.line(
    [
      [-0.135, -0.165, 0.259],
      [0, -0.182, 0.351],
      [0.135, -0.165, 0.259],
    ],
    0.012,
    '#21131a',
  );
  for (let i = -22; i <= 22; i++) {
    const x = 0.006 * i;
    chin.blade(
      [x, -0.203, 0.329 - 4 * x * x],
      [x * 1.06, -0.295, 0.313 - 3 * x * x],
      [x * 0.83, -0.407 + 0.07 * abs(x / 0.13) + 0.028 * sin(i * 7), 0.209],
      0.011,
      [mane, '#412723', '#2c1c1b'][abs(i) % 3],
    );
  }
  ring.hoop([0, -0.065, 0], 0.073, 0.0125, gold);
  ring.hoop([0, -0.065, 0.004], 0.08, 0.003, edge);
  const hoop = ring.piece('swinging nose ring', 0.61),
    jaw = chin.piece('bull jaw', 0.09);
  hoop.position.set(0, -0.115, 0.395);
  const whites = eye.piece('bull eyes', 0.03),
    tint = whites.geometry.attributes.color;
  let lastLook = Infinity;
  root.add(
    skull.piece('bull muzzle', 0.09),
    horns.piece('bull-horns', 0.42),
    whiskers.piece('swept mane', 0.04),
    hoop,
    jaw,
    whites,
  );
  function expression(t: number, look: number, speech: number, exhale: number, stride: number) {
    const blink = Math.max(pulse(t % 7.3, 2.11, 2.32, 0.09), pulse(t % 11.7, 5.77, 5.94, 0.077));
    const aperture = 1 - 0.96 * blink;
    whites.scale.y = aperture;
    whites.position.y = 0.044 * (1 - aperture);
    if (abs(lastLook - look) > 0.03) {
      for (const { i, u, v, s } of gazePoints) {
        const dx = s * (u - 0.455) - 0.106 * look,
          dy = (v - 0.51) * 0.394;
        const r = dx * dx + dy * dy;
        c.copy(sclera).lerp(black, 1 - smoothstep(r, 0.037, 0.042));
        if (r < 0.029)
          c.lerp(amber, smoothstep(r, 0.005, 0.011) * (1 - smoothstep(r, 0.019, 0.029)) * (1.15 - v * 0.77));
        if ((dx + 0.048) ** 2 + (dy - 0.067) ** 2 < 0.0011) c.set('#fff3ce');
        tint.setXYZ(i, c.r, c.g, c.b);
      }
      tint.needsUpdate = true;
      lastLook = look;
    }
    jaw.position.y = -0.026 * speech - 0.011 * exhale;
    jaw.rotation.x = 0.076 * speech;
    hoop.rotation.set(-0.08 + 0.14 * stride + 0.22 * exhale, 0.08 * look, 0.066 * sin(t * 2.35));
  }
  return { root, expression };
}

function regalia() {
  const b = new Forge(),
    cape = new Forge(),
    fur = new Forge();
  b.loft(
    [
      [-0.14, 0.27, 0.174],
      [0.11, 0.315, 0.208],
      [0.188, 0.31, 0.21],
      [0.36, 0.338, 0.215],
      [0.52, 0.398, 0.23],
      [0.655, 0.487, 0.24],
      [0.746, 0.514, 0.228],
      [0.826, 0.423, 0.201],
      [0.897, 0.228, 0.158],
      [1.05, 0.146, 0.151],
    ],
    hide,
    76,
  );
  b.loft(
    [
      [-0.116, 0.378, 0.257],
      [0.034, 0.364, 0.247],
      [0.114, 0.335, 0.237],
      [0.153, 0.305, 0.219],
    ],
    '#51221e',
    40,
  );
  for (const s of sides) {
    b.oval([s * 0.212, 0.653, 0.121], [0.243, 0.178, 0.169], '#915437', -s * 0.083);
    for (let i = 0; i < 3; i++) b.oval([s * 0.098, 0.468 - i * 0.099, 0.183], [0.11, 0.081, 0.054], hide, s * 0.17);
    for (let k = 0; k < 150; k++) {
      const a = k * 2.4,
        x = 0.26 + (0.355 * (k % 26)) / 26,
        y = 0.822 + 0.055 * cos(a) - 0.06 * x,
        z = 0.246 * sin(a);
      fur.blade(
        [s * x, y + 0.059, z],
        [s * (x + 0.097), y + 0.079, z * 1.32],
        [s * (x + 0.159 + 0.098 * sin(k * 6)), y - 0.144 - 0.094 * cos(k * 24), z * 1.28 + 0.035],
        0.042,
        ['#c6a67c', '#93755b', '#ead8b6', '#715545'][k % 4],
      );
    }
    for (let j = 0; j < 4; j++) {
      const a = 0.44 + j * 0.369;
      const panel = (u: number, v: number): Pt => {
        const rad = a + (u - 0.5) * 0.386,
          r = 0.355 + v * 0.174 + 0.009 * cos(u * 17);
        return [s * r * sin(rad), 0.075 - v * (0.46 - 0.081 * j) + 0.046 * v * v * abs(u - 0.5), 0.72 * r * cos(rad)];
      };
      b.sheet(10, 10, panel, j % 2 ? '#362531' : '#48242a');
      for (const u of [0.045, 0.955])
        b.line(
          series(9, (v) => panel(u, v)),
          0.0075,
          copper,
        );
      for (const v of [0.82, 0.9])
        b.line(
          series(10, (u) => panel(u, v)),
          0.009,
          gold,
        );
    }
    for (let k = 0; k <= 7; k++) {
      const u = k / 7;
      b.oval(
        [s * (0.036 + 0.272 * u), 0.559 + 0.294 * u, 0.315 - 0.091 * u * u],
        [0.034, 0.041, 0.033],
        k % 3 ? '#3b221d' : gold,
      );
    }
  }
  b.gem(0, 0.542, 0.32, 0.059, 0.091, '#267169');
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    b.oval([0.351 * sin(a), 0.069, 0.25 * cos(a)], [0.044, 0.05, 0.033], i % 2 ? copper : iron);
  }
  b.hoop([0, 0.065, 0.263], 0.106, 0.018, gold);
  b.gem(0, 0.064, 0.268, 0.077, 0.093, '#a12919');
  const fold = (u: number, v: number): Pt => [
    (u - 0.5) * (1.26 + 0.73 * v),
    -v * (1.686 + 0.075 * cos(u * 27)),
    -0.149 - 0.621 * v + (0.056 + 0.081 * v) * cos(12 * PI * u) + 0.11 * (2 * u - 1) ** 2,
  ];
  cape.sheet(60, 24, fold, red);
  for (const u of [0, 0.025, 0.975, 1])
    cape.line(
      series(26, (v) => fold(u, v)),
      0.011,
      gold,
    );
  for (const v of [0.905, 0.961, 1])
    cape.line(
      series(83, (u) => fold(u, v)),
      0.012,
      gold,
    );
  const mantle = cape.piece('oxblood cloak', 0.09);
  mantle.position.y = 0.794;
  const chest = new T.Group();
  chest.name = 'bull chest';
  chest.add(b.piece('demon regalia', 0.16), fur.piece('wolf pelt', 0.03), mantle);
  return { chest, mantle };
}

function limb(s: number, hips: T.Group, chest: T.Group) {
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
  thigh.position.x = s * 0.212;
  shin.position.y = foot.position.y = -0.54;
  arm.position.set(s * 0.498, 0.677, 0);
  fore.position.y = -0.447;
  fore.name = s < 0 ? 'right bracer' : 'left bracer';
  for (const [node, l, r, c] of [
    [thigh, 0.54, 0.181, '#381c26'],
    [shin, 0.54, 0.128, iron],
    [arm, 0.447, 0.177, hide],
    [fore, 0.399, 0.143, '#352631'],
  ] as const) {
    const b = new Forge();
    b.loft(
      [
        [-1.13 * l, 0.45 * r, 0.48 * r],
        [-l, 0.766 * r, 0.79 * r],
        [-0.78 * l, 0.79 * r, 0.88 * r],
        [-0.48 * l, r, 1.07 * r],
        [-0.27 * l, 1.039 * r, 1.1 * r],
        [-0.036 * l, 0.96 * r, 0.99 * r],
        [0.159 * l, 0.7 * r, 0.76 * r],
        [0.268 * l, 0.26 * r, 0.255 * r],
      ],
      c,
      32,
    );
    if (node === arm) {
      b.oval([0, -0.22, 0.071], [0.141, 0.188, 0.136], '#905032');
      for (const y of [-0.146, -0.17]) b.hoop([0, y, 0.012], 0.194, 0.011, gold, true);
    } else {
      for (const [u, k] of [
        [0.22, 1.066],
        [0.283, 1.074],
        [0.758, 0.89],
        [0.844, 0.859],
      ])
        b.hoop([0, -u * l, 0], r * k, 0.011, u < 0.24 || u > 0.8 ? gold : copper, true);
      for (let j = -2; j <= 2; j++) {
        const a = 0.548 * j;
        b.line(
          [
            [1.04 * r * sin(a), -0.28 * l, 1.1 * r * cos(a)],
            [r * sin(a), -0.49 * l, 1.07 * r * cos(a)],
            [0.828 * r * sin(a), -0.76 * l, 0.89 * r * cos(a)],
          ],
          0.008,
          j === 0 ? gold : copper,
        );
      }
    }
    if (node === fore) {
      b.oval([0, -l - 0.043, 0.021], [0.106, 0.123, 0.109], hide);
      for (let k = 0; k < 4; k++) {
        const z = 0.095 - 0.046 * k;
        b.oval([-s * 0.022, -l - 0.102, z], [0.085, 0.063, 0.031], hide);
        b.oval([s * 0.033, -l - 0.097, z], [0.06, 0.042, 0.03], '#a06143');
      }
      b.oval([-s * 0.08, -l - 0.019, 0.077], [0.049, 0.085, 0.055], hide, -s * 0.49);
      b.gem(0, -0.203, 0.162, 0.047, 0.069, '#b42e18');
    }
    node.add(b.piece('leather and bronze', node === arm ? 0.11 : 0.26));
  }
  const boot = new Forge();
  boot.loft(
    [
      [-0.122, 0.135, 0.219, 0.078],
      [-0.079, 0.149, 0.251, 0.08],
      [-0.015, 0.143, 0.24, 0.069],
      [0.033, 0.133, 0.215, 0.06],
      [0.115, 0.114, 0.125],
      [0.172, 0.104, 0.106],
    ],
    iron,
    32,
  );
  boot.loft(
    [
      [-0.123, 0.134, 0.229, 0.078],
      [-0.098, 0.15, 0.247, 0.08],
      [-0.072, 0.151, 0.253, 0.08],
    ],
    copper,
  );
  for (const s of sides)
    boot.line(
      [
        [s * 0.115, 0.064, 0.072],
        [s * 0.101, 0.035, 0.215],
        [0, -0.003, 0.311],
      ],
      0.014,
      gold,
    );
  foot.add(boot.piece('boot'));
  return { s, thigh, shin, foot, arm, fore };
}

export function bullKing() {
  const root = new T.Group(),
    hips = new T.Group(),
    head = bullHead(),
    { chest, mantle } = regalia();
  root.scale.setScalar(1.65);
  root.add(hips);
  hips.add(chest);
  chest.add(head.root);
  head.root.position.set(0, 1.136, 0.079);
  const limbs = sides.map((s) => limb(s, hips, chest));
  const bloom = new Forge();
  for (let k = 0; k < 5; k++) {
    const a = (k * tau) / 5;
    bloom.oval([0.032 * sin(a), 0.032 * cos(a), 0], [0.023, 0.036, 0.013], k % 2 ? '#ff8f9d' : '#ffd3ca', -a);
  }
  bloom.oval([0, 0, 0.01], [0.017, 0.017, 0.012], edge);
  const blossom = bloom.piece('peach blossom');
  limbs[1].fore.add(blossom);
  let last = -1,
    gaze = 0,
    attention = 0,
    reply = 0,
    spoken = 0;
  function patrol(b: ReturnType<typeof bullPatrol>, ms: number, x: number, z: number, lineAt: number, duel: boolean) {
    const t = ms / 1000,
      dt = last < 0 || t < last || t - last > 1 ? 1 : Math.min(0.12, t - last);
    last = t;
    const dx = x - b.x,
      dz = z - b.z,
      dist = Math.hypot(dx, dz);
    const bearing = Math.atan2(dx, dz) - b.yaw;
    // Fade at the rear instead of flipping the neck as someone walks behind him.
    const nearby = (1 - smoothstep(dist, 3, 9)) * smoothstep(dist, 0.15, 0.68) * smoothstep(cos(bearing), -0.72, 0.1);
    const aim = clamp(Math.atan2(sin(bearing), cos(bearing)), -1.18, 1.18);
    gaze = lerp(gaze, aim * nearby, 1 - Math.exp(-dt * 5.7));
    attention = lerp(attention, nearby, 1 - Math.exp(-dt * 4.4));
    const speaking = lineAt > 0 && dist < 6;
    reply = lerp(reply, +speaking, 1 - Math.exp(-dt * 6));
    spoken = speaking ? Math.max(0, (ms - lineAt) / 1000) : 0;
    const { stride, lift, elapsed: u, stop } = b;
    const idle = pulse(u, 2.2, 21.9, 1.2),
      free = idle * (1 - attention);
    const watch = stop === 2 && duel ? free : 0;
    let track = 0,
      tilt = 0,
      flinch = 0;
    if (watch) {
      const {
        actors: [sun],
        strike,
      } = choreography((ms % 3600000) / 1000);
      const vx = arena.x + sun.px - b.x,
        vz = arena.z + sun.pz - b.z;
      track = watch * clamp(Math.atan2(vx, vz) - b.yaw, -0.65, 0.65);
      tilt = watch * Math.atan2(arena.y + sun.y + 3.5 - root.position.y - 3.8, Math.hypot(vx, vz));
      flinch = watch * strike;
    }
    const nod = reply * pulse(spoken, 0.15, 1.25, 0.45);
    const snort = stop === 0 ? free * pulse(u, 6, 8.2) : 0;
    const reach = stop === 1 ? free * pulse(u, 4.5, 10, 1.3) : 0;
    blossom.visible = reach > 0.1;
    if (blossom.visible) {
      const drift = 1 - pulse(u, 4.5, 9.2, 1.5);
      blossom.position.set(-0.09 + 0.21 * drift, -0.49 - 0.155 * drift, 0.155 + 0.48 * drift);
      blossom.rotation.set(-0.37 + drift * 3, 0.36 + drift * 5, u * 0.52);
      blossom.scale.setScalar(reach);
    }
    const salute = stop === 3 ? free * pulse(u, 6.7, 11.6, 1.1) : 0;
    const breath = sin(t * 1.85) + 0.32 * sin(t * 2.8);
    const shift = 0.044 * lift + 0.038 * sin(u * 0.51) * idle;
    root.rotation.y = b.yaw;
    hips.position.set(shift, 1.176 - 0.052 * stride * stride - 0.015 * idle, 0.037);
    const turn = 0.15 * stride + 0.32 * gaze + 0.08 * free * sin(u * 0.75);
    chest.rotation.set(
      0.033 + 0.016 * breath + 0.067 * b.motion + 0.091 * nod + 0.094 * snort - 0.045 * flinch,
      turn,
      -0.055 * lift - 0.029 * idle * sin(u * 0.51),
    );
    chest.scale.y = 1 + 0.011 * breath + 0.025 * snort;
    const scan =
      track + (free - watch) * (0.297 * sin(u * 0.61) + 0.108 * sin(u * 1.51)) + 0.075 * b.motion * sin(t * 0.91);
    head.root.rotation.set(
      0.059 +
        0.27 * attention +
        0.139 * nod +
        0.32 * reach -
        tilt -
        0.09 * flinch -
        0.12 * snort +
        0.025 * sin(t * 2.09),
      0.68 * gaze + scan * (1 - reach) + 0.36 * reach - 0.114 * stride,
      0.042 * idle * sin(t * 0.82) - 0.06 * reach,
    );
    const speech = vocalLevel(1) || reply * (1 - smoothstep(spoken, 3.4, 4)) * (0.5 + 0.26 * sin(17 * t) + 0.23 * sin(25 * t));
    head.expression(t, clamp(gaze + scan * 1.65 * (1 - reach) + 0.52 * reach, -1, 1), speech, snort, stride);
    mantle.rotation.set(0.054 + 0.124 * b.motion + 0.035 * sin(2.45 * t), -0.45 * turn, 0.047 * sin(t * 1.4));
    for (const { s, thigh, shin, foot, arm, fore } of limbs) {
      // The hip shifts across the planted leg. Compensate its lateral motion
      // before solving the knee, so neither boot skates as the weight transfers.
      const down = hips.position.y - 0.123 - 0.12 * Math.max(0, s * lift) ** 2;
      const forward = (0.52 / root.scale.x) * s * stride + 0.01 + 0.049 * s * idle;
      const length = Math.hypot(down, shift);
      const roll = Math.atan2(-shift, down),
        angle = -Math.atan2(forward, length);
      const bend = Math.acos(Math.min(1, Math.hypot(length, forward) / 1.08));
      thigh.rotation.set(angle - bend, 0, roll, 'ZXY');
      shin.rotation.x = 2 * bend;
      foot.rotation.set(-angle - bend, 0, -roll, 'XYZ');
      const swing = 0.458 * s * stride;
      const high = s === 1 ? reach : 0,
        oath = s === -1 ? salute : 0;
      const gesture = s === 1 ? reply * (0.38 + 0.36 * pulse(spoken, 0, 3.6, 0.7) + 0.14 * sin(2.55 * spoken)) : 0;
      const brace = stop === 0 ? free * pulse(u, 9.4, 18, 1.35) : watch;
      arm.rotation.set(
        0.102 +
          swing -
          0.031 * breath -
          (s > 0 ? 0.97 : 0.47) * brace -
          0.12 * flinch -
          1.12 * high -
          0.71 * oath -
          0.785 * gesture,
        0,
        s * (0.181 + 0.139 * brace + 0.244 * high + 0.06 * sin(0.8 * t + s)),
        'ZXY',
      );
      fore.rotation.set(
        -0.388 -
          0.109 * s * stride -
          0.14 * idle -
          (s > 0 ? 0.69 : 0.26) * brace -
          0.573 * high -
          0.73 * oath -
          0.88 * gesture,
        0,
        -s * (0.136 + (s > 0 ? 1.08 : 0.57) * brace + 1.144 * oath + 0.115 * gesture),
        'XZY',
      );
    }
  }
  return { root, patrol };
}
