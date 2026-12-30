import { GLTFLoader, MeshoptDecoder, type GLTF } from 'three-stdlib';
// Local axes: +Z faces the viewer. All embossed trim and silk are geometry, including the two profiles of the face.
import * as T from 'three';
import { Sculpture, series, type Pt } from './royalFigures';
import { V } from './landmarkBatch';
const { sin, cos, PI, pow, abs } = Math,
  tau = 2 * PI;
const dark = '#151019',
  shadow = '#362026',
  brass = '#975128',
  gold = '#d69740',
  edge = '#ffdc8b',
  silk = '#8b0d18';
const sides = [-1, 1];
type Row = [number, number, number, number?, number?]; // height, half width and depth, centre Z and X
const pt = (x: number, y: number, z: number): Pt => [x, y, z];
class Forge extends Sculpture {
  // Hand-shaped ring cross sections; normals run across tiers, with a sharp fold at gilded edges.
  loft(rows: Row[], color: string, n = 24, warp?: (p: Pt, t: number, j: number) => void) {
    const g = new T.BufferGeometry(),
      xyz: number[] = [],
      indices: number[] = [];
    rows.forEach(([y, w, d, z = 0, x = 0], j) => {
      for (let k = 0; k < n; k++) {
        const a = (k * tau) / n,
          p = pt(x + w * sin(a), y, z + d * cos(a));
        warp?.(p, a, j);
        xyz.push(...p);
        const m = j * n + k,
          l = j * n + ((k + 1) % n);
        if (j) indices.push(m - n, l - n, m, m, l - n, l);
      }
    });
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.put(g, V(0, 0, 0), V(1, 1, 1), color);
  }
  sheet(cols: number, rows: number, f: (u: number, v: number) => Pt, c: string) {
    const g = new T.PlaneGeometry(1, 1, cols, rows);
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) g.attributes.position.setXYZ(j * (cols + 1) + k, ...f(k / cols, j / rows));
    g.computeVertexNormals();
    this.put(g, V(0, 0, 0), V(1, 1, 1), c);
  }
  // Ridged, tapered locks, feathers and repoussé ornaments. The central ridge picks up the key light.
  blade(a: Pt, b: Pt, c: Pt, w: number, col: string, h = 0.37, steps = 7) {
    const f = (u: number, v: number): Pt => {
      const m = 1 - v,
        dx = (b[0] - a[0]) * m + (c[0] - b[0]) * v,
        dy = (b[1] - a[1]) * m + (c[1] - b[1]) * v;
      const r = w * (0.65 + 0.72 * sin(PI * v)) * (1 - v * v) + 0.0003,
        l = Math.hypot(dx, dy) || 1;
      const q = (i: number) => a[i] * m * m + 2 * m * v * b[i] + c[i] * v * v;
      return [q(0) + (r * (u * 2 - 1) * dy) / l, q(1) - (r * (u * 2 - 1) * dx) / l, q(2) + r * h * sin(PI * u)];
    };
    this.sheet(4, steps, f, col);
    this.sheet(2, steps, (u, v) => f(1 - u, v).map((x, i) => (i === 2 ? x - 2 * (x - f(0, v)[2]) : x)) as Pt, col);
  }
  gem(x: number, y: number, z: number, w: number, h: number, c: string) {
    for (const [k, col] of [
      [1.2, brass],
      [1, edge],
      [0.77, c],
    ] as const) {
      this.put(new T.OctahedronGeometry(1), V(x, y, z + 0.034 * (1.2 - k)), V(k * w, k * h, 0.027), col);
    }
  }
  piece(name: string, metal = 0.36) {
    const mesh = this.mesh(name);
    const mat = mesh.material as T.MeshStandardMaterial;
    mat.metalness = metal;
    mat.roughness = 0.4;
    // Raking studio fill for the dark cave. Keep the recesses dark and let the gold edges catch a thin rim.
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
 #include <emissivemap_fragment>
 vec3 eyeDir=normalize(vViewPosition);
 float rim=pow(1.-clamp(dot(eyeDir,normal),0.,1.),3.);
 vec3 lamp=normalize(vec3(-.53,.78,.61));
 float keyLight=clamp(.52+.48*dot(normal,lamp),0.,1.);
 float specularEdge=pow(max(dot(normal,normalize(lamp+eyeDir)),0.),29.);
 totalEmissiveRadiance+=diffuseColor.rgb*(.14+.71*keyLight*keyLight)
   +vec3(.78,.53,.23)*specularEdge*metalness*.66
   +rim*vec3(.15,.117,.078)*(.22+.85*metalness);
 `,
      );
    };
    return mesh;
  }
}
// A continuous brow, muzzle and jaw. Hair roots and eyelids sample the same skin.
function simian(six: boolean) {
  const head = new T.Group(),
    b = new Forge(),
    eyes = new Forge(),
    lid = new Forge(),
    fur = new Forge();
  const hair = six ? ['#303845', '#77808b', '#c6ccd5', '#eff3f2'] : ['#2c190e', '#624026', '#a26a31', '#deaa60'];
  const skin = new T.Color(six ? '#bd8270' : '#a45940'),
    roots = new T.Color(hair[1]),
    tip = new T.Color(hair[3]);
  const gauss = (x: number, y: number) => Math.exp(-x * x - y * y),
    blend = T.MathUtils.smoothstep;
  const radius = (y: number) =>
    0.201 *
    Math.sqrt(Math.max(0.00001, 1 - ((y - 0.029) / 0.255) ** 2)) *
    (0.842 + 0.158 * blend(y, -0.122, 0.025)) *
    (six ? 0.95 : 1);
  function surface(x: number, y: number) {
    const u = abs(x),
      w = radius(y),
      r = Math.sqrt(Math.max(0, 1 - (u / w) ** 2)),
      eye = (u - 0.079) / 0.057;
    const brow = 0.047 * gauss(eye, (y - 0.052 - 0.31 * u) / 0.032);
    const socket = 0.029 * gauss(eye, (y - 0.005 - 0.24 * u) / 0.029);
    const nose = 0.066 * gauss(u / 0.034, (y + 0.009) / 0.089) + 0.055 * gauss(u / 0.053, (y + 0.041) / 0.025);
    const mouth = (six ? 0.071 : 0.089) * gauss((u / 0.107) ** 2, (y + 0.113) / 0.074);
    const cheek = 0.026 * gauss((u - 0.105) / 0.045, (y + 0.024) / 0.034);
    return (
      r * (0.184 + 0.021 * blend(y, -0.01, 0.09) + brow - socket + nose + mouth + cheek) +
      0.095 * blend(-y, 0.056, 0.204)
    );
  }
  const nx = 152,
    ny = 139,
    face = new T.PlaneGeometry(1, 1, nx, ny),
    colors = [];
  const C = new T.Color();
  let seed = six ? 441 : 310;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const a = tau * (i / nx - 0.5),
        y = 0.029 + 0.2549 * cos((PI * j) / ny),
        x = radius(y) * sin(a),
        u = abs(x),
        r = cos(a);
      const z = r >= 0 ? surface(x, y) : 0.201 * r * sin((PI * j) / ny) + 0.095 * blend(-y, 0.056, 0.204);
      const socket = gauss((u - 0.079) / 0.057, (y - 0.005 - 0.24 * u) / 0.035),
        fold = gauss((u - 0.059 + 0.53 * (y + 0.048)) / 0.008, (y + 0.088) / 0.044);
      const line = 0.123 - 0.034 * gauss((y + 0.143) / 0.064, 0) + 0.021 * sin(y * 23 + 1.4);
      const mask = blend(u, line - 0.015, line + 0.034) + blend(y, 0.092, 0.172) + blend(-y, 0.158, 0.214);
      C.copy(skin).multiplyScalar(
        (0.99 + rand() * 0.104) * (1 - 0.78 * socket - 0.24 * fold - 0.24 * gauss(x / 0.103, (y + 0.128) / 0.017)),
      );
      C.lerp(roots, r < 0 ? 1 : Math.min(1, mask));
      colors.push(C.r, C.g, C.b);
      face.attributes.position.setXYZ(j * (nx + 1) + i, x, y, z + 0.00065 * rand());
    }
  face.computeVertexNormals();
  b.put(face, V(0, 0, 0), V(1, 1, 1), 'white');
  b.colors = colors;
  function strand(start: Pt, mid: Pt, end: Pt, w: number, shade: number) {
    const c = C.copy(roots).lerp(tip, shade * shade),
      base = fur.pos.length / 3;
    const dx = end[0] - start[0],
      dy = end[1] - start[1],
      l = Math.hypot(dx, dy) || 1;
    for (let j = 0; j <= 4; j++) {
      const t = j / 4,
        m = 1 - t,
        h = w * (1 - t * t),
        tint = 0.33 + 0.76 * t;
      for (const d of sides) {
        fur.pos.push(
          start[0] * m * m + 2 * m * t * mid[0] + t * t * end[0] + (d * h * dy) / l,
          start[1] * m * m + 2 * m * t * mid[1] + t * t * end[1] - (d * h * dx) / l,
          start[2] * m * m + 2 * m * t * mid[2] + t * t * end[2] + d * h * 0.41,
        );
        fur.normals.push(start[0] * 2, dy * 1.4, 1);
        fur.colors.push(c.r * tint, c.g * tint, c.b * tint);
      }
      const a = base + 2 * j;
      if (j) fur.indices.push(a - 2, a - 1, a, a - 1, a + 1, a);
    }
  }
  for (const s of sides) {
    const at = (u: number, y: number, z = 0.001): Pt => [s * u, y, surface(u, y) + z];
    const mouth = (u: number) => -0.117 - 0.007 * (u / 0.086) ** 2 + 0.002 * cos(u * 89);
    b.line(
      series(16, (t) => at(t * 0.085, mouth(t * 0.085), 0.002)),
      0.0044,
      '#411d19',
      0.13,
    );
    b.line(
      series(12, (t) => at(t * 0.068, mouth(t * 0.068) - 0.009, 0.002)),
      0.0048,
      '#b87059',
      0.2,
    );
    b.oval(at(0.025, -0.047, 0.001), [0.012, 0.0065, 0.005], '#291616', s * 0.34);
    const shape = (u: number, v: number) => {
      const x = 0.033 + u * 0.093,
        y = 0.001 + 0.226 * x + (v - 0.5) * 0.029 * pow(Math.max(0, sin(PI * u)), 0.73);
      return at(x, y, 0.003 + 0.017 * sin(PI * u) * sin(PI * v));
    };
    eyes.sheet(20, 9, shape, '#845f46');
    const iris = shape(0.46, 0.5);
    eyes.oval(iris, [0.015, 0.014, 0.006], dark);
    eyes.oval([iris[0], iris[1], iris[2] + 0.002], [0.012, 0.012, 0.005], six ? '#9f4a14' : '#773b0d');
    eyes.oval([iris[0], iris[1], iris[2] + 0.005], [0.006, 0.008, 0.004], dark);
    eyes.oval([iris[0] - 0.004, iris[1] + 0.004, iris[2] + 0.009], [0.0024, 0.0024, 0.0015], '#ffedbc');
    for (const v of [0, 1])
      eyes.line(
        series(16, (t) => shape(t, v)),
        v ? 0.0048 : 0.003,
        '#351e1b',
        0.34,
      );
    lid.line(
      series(16, (t) => shape(t, 0)),
      0.004,
      '#381811',
      0.22,
    );
    for (let k = 0; k < 68; k++) {
      const x = 0.021 + 0.097 * rand(),
        y = 0.033 + x * 0.33 + rand() * 0.017;
      b.line(
        series(4, (t) => at(x + 0.037 * t, y + 0.02 * t, 0.005 + 0.003 * sin(PI * t))),
        0.0016,
        hair[k % 3 === 0 ? 1 : 0],
        0.06,
        4,
      );
    }
    for (let k = 0; k < (six ? 3 : 1); k++) {
      const y = six ? 0.177 - k * 0.124 : 0.006,
        tilt = s * (six ? 0.65 - 0.421 * k : 0.33),
        x = s * (six ? 0.268 + (k === 1 ? 0.037 : 0) : 0.209);
      const ear = (u: number, v: number): Pt => {
        const a = u * tau,
          d = (six ? 0.136 : 0.066) * sin(a) * v,
          h = (six ? 0.057 : 0.078) * cos(a) * v * (1 - 0.38 * sin(a) * s);
        return [
          x + d * cos(tilt) - h * sin(tilt),
          y + h * cos(tilt) + d * sin(tilt),
          0.017 + 0.045 * gauss((v - 0.81) / 0.16, 0) - 0.021 * abs(d / 0.136),
        ];
      };
      b.sheet(34, 14, ear, six ? '#a86853' : '#92432a');
      b.line(
        series(28, (u) => ear(u, 0.79)),
        0.008,
        six ? '#e4b188' : '#c57a4a',
        0.91,
        32,
      );
      b.line(
        series(18, (u) => ear(u * 0.72, 0.41)),
        0.006,
        '#6b3028',
        0.16,
      );
      if (six) b.hoop([x + s * 0.032, y - 0.045, 0.034], 0.021, 0.003, gold);
    }
    for (let j = 0; j < 1610; j++) {
      const y = -0.206 + rand() * 0.453,
        t = blend(y, -0.18, 0.13),
        a = 0.67 + rand() * 2.47,
        x = radius(y) * sin(a);
      const z = cos(a) < 0 ? 0.178 * cos(a) : surface(x, y);
      const len = (six ? 0.088 : 0.068) * (0.6 + 0.72 * rand()),
        slope = -1.37 + 1.77 * t + 0.32 * rand();
      const X = s * x;
      strand(
        [X, y, z],
        [X + s * len * 0.81, y + len * (slope - 0.15), z + 0.019 + rand() * 0.029],
        [X + s * len * (0.54 + rand() * 0.45), y + 1.33 * len * slope, z - len * (0.41 + rand())],
        0.0012 + 0.0047 * rand(),
        rand(),
      );
    }
    for (let j = 0; j < 430; j++) {
      const x = rand() * 0.127,
        y = 0.11 + rand() * 0.109,
        z = surface(x, y);
      strand(
        [x * s, y, z],
        [s * x * 1.5, y + 0.139, z + 0.017],
        [s * x * (six ? 1.83 : 1.23), y + (six ? 0.257 : 0.159) * (0.56 + rand() * 0.61), z - 0.239],
        0.004 + 0.002 * rand(),
        rand(),
      );
    }
    for (let j = 0; j < 337; j++) {
      const x = rand() * 0.094,
        y = -0.156 - rand() * 0.05;
      if (radius(y) < x) continue;
      const z = surface(x, y);
      strand(
        [x * s, y, z],
        [x * s * 1.25, y - 0.059, z + 0.021],
        [x * s * 1.53, y - (six ? 0.033 : 0.058) - rand() * 0.038, z - 0.071],
        0.002 + rand() * 0.003,
        rand() * 0.76,
      );
    }
    for (const j of [0, 1])
      b.line(
        [
          [0, 0.106 + j * 0.021, 0.213],
          [s * 0.1, 0.126 + j * 0.021, 0.185],
          [s * 0.184, 0.151 + j * 0.017, 0.129],
          [s * 0.219, 0.216 + j * 0.02, -0.032],
        ],
        j ? 0.006 : 0.013,
        j ? edge : gold,
        0.21,
      );
    b.line(
      [
        [s * 0.015, 0.123, 0.218],
        [s * 0.067, 0.204, 0.202],
        [s * 0.123, 0.18, 0.183],
        [s * 0.083, 0.159, 0.194],
      ],
      0.009,
      gold,
      0.43,
    );
  }
  b.gem(0, 0.146, 0.221, 0.024, 0.055, six ? '#00ceff' : '#a91c13');
  b.loft(
    [
      [-0.37, 0.113, 0.113, -0.056],
      [-0.15, 0.139, 0.134, -0.03],
      [-0.11, 0.164, 0.158, -0.03],
    ],
    hair[0],
  );
  if (!six) {
    b.turned(
      0,
      0.193,
      0,
      [
        [0.144, 0],
        [0.121, 0.096],
        [0.143, 0.172],
        [0.079, 0.204],
        [0.009, 0.28],
      ],
      brass,
    );
    for (let k = 0; k < 4; k++) b.hoop([0, 0.244 + k * 0.044, 0], 0.127, 0.009, edge, true);
    b.gem(0, 0.314, 0.159, 0.043, 0.072, '#af1421');
    for (let k = -4; k <= 4; k++)
      b.blade(
        [0.032 * k, 0.183, 0.193 - 0.022 * abs(k)],
        [0.043 * k, 0.29, 0.179 - 0.02 * abs(k)],
        [0.05 * k, 0.409 - 0.037 * abs(k), 0.075],
        0.022,
        k % 2 ? gold : brass,
      );
  }
  head.add(fur.piece('layered mane', 0.04));
  const crests = sides.map((s) => {
    const crest = new Forge();
    if (!six) {
      // Long pheasant plumes with a gilded rachis and alternating barbs.
      const plume = (t: number, u = 0): Pt => [
        s * (0.074 + 1.43 * pow(t, 1.35)),
        0.398 + 1.076 * sin(PI * 0.93 * t) - 0.94 * t * t + u * 0.077 * sin(PI * t),
        -0.031 - 1.09 * t - u * 0.04,
      ];
      crest.line(
        series(34, (t) => plume(t)),
        0.018,
        gold,
        0.12,
        38,
      );
      for (let j = 0; j < 54; j++)
        for (const d of sides) {
          const a = j / 56;
          crest.sheet(
            3,
            2,
            (u, v) => plume(a + 0.019 * u + 0.031 * v, v * d),
            j % 4 < 2 ? '#381722' : j % 4 === 2 ? '#be6226' : edge,
          );
        }
    } else
      for (let j = 0; j < 7; j++)
        crest.blade(
          [s * 0.09, 0.22, 0.025],
          [s * (0.096 + 0.017 * j), 0.348 + 0.024 * j, 0.07],
          [s * (0.37 - 0.048 * j), 0.351 + 0.045 * j, -0.339],
          0.046,
          hair[(j % 2) + 2],
          0.82,
        );
    const n = crest.piece('wind-swept crest');
    head.add(n);
    return n;
  });
  const open = eyes.piece('amber eyes', 0.08),
    closed = lid.piece('resting eyes', 0.08);
  head.add(b.piece(six ? 'six-ears' : 'golden-mane', 0.18), open, closed);
  return {
    head,
    update(t: number, sleep: number, jump: number) {
      closed.visible = sleep > 0.4 || t % 5.3 < 0.086;
      open.visible = !closed.visible;
      crests.forEach((n, j) => {
        n.rotation.x = -0.046 * sin(t * 2.32 + j * 0.46) - 0.19 * jump;
        n.rotation.z = 0.042 * sin(t * 1.62 + j * 0.38);
      });
    },
  };
}
function mantle(six: boolean) {
  const cloth = six ? '#132134' : '#670912',
    lining = six ? '#080f29' : '#480812';
  const cape = new Forge();
  const hem = (u: number, v: number): Pt => {
    const q = 2 * u - 1;
    return [
      q * (0.47 + 1.04 * pow(v, 1.45)) + 0.28 * v * v,
      -v * (2.17 - 0.39 * q * q + 0.072 * sin(32 * u)),
      -0.12 - v * (0.75 + 0.21 * cos(q * PI)) + (0.05 + 0.094 * v) * cos(u * PI * 16) + 0.26 * q * q,
    ];
  };
  cape.sheet(64, 28, hem, cloth);
  for (const v of [0.89, 0.95, 0.995])
    cape.line(
      series(80, (u) => hem(u, v)),
      v === 0.95 ? 0.021 : 0.009,
      v === 0.95 ? brass : edge,
    );
  for (const u of [0, 0.028, 0.972, 1])
    cape.line(
      series(21, (v) => hem(u, v)),
      0.019,
      u === 0 || u === 1 ? gold : lining,
    );
  for (let i = 0; i < 16; i++) {
    const u = i / 16;
    cape.line([hem(u, 0.91), hem(u + 0.032, 0.83), hem(u + 0.0625, 0.91)], 0.009, gold, 0.35);
  }
  const root = new T.Group();
  root.add(cape.piece('brocade mantle', 0.11));
  root.scale.x = six ? 0.53 : 0.82;
  const streamers = sides.map((s) => {
    const b = new Forge();
    const wave = (u: number, v: number): Pt => [
      s * (0.153 + 1.84 * v),
      0.01 + (0.23 + 0.081 * s) * sin(v * 6.3 + s * 0.5) + (0.19 + 0.19 * s) * v + (u - 0.5) * (0.22 - 0.146 * v),
      -0.112 - 0.9 * v + 0.34 * sin(7 * v) + (u - 0.5) * 0.074,
    ];
    b.sheet(4, 38, wave, six ? '#2286ba' : '#cb261e');
    for (const u of [0, 1])
      b.line(
        series(34, (v) => wave(u, v)),
        0.009,
        edge,
        0.4,
      );
    const n = b.piece('flying sash', 0.12);
    root.add(n);
    n.visible = !six;
    return n;
  });
  return {
    root,
    update(t: number, jump: number, sleep: number) {
      root.rotation.x = 0.073 * sin(t * 1.94) + 0.46 * jump + 0.18 * sleep;
      root.scale.y = (1 - 0.31 * sleep) * (six ? 0.67 : 1);
      streamers.forEach((n, j) => {
        n.visible = jump > 0.04;
        n.scale.setScalar(jump);
        n.rotation.z = 0.11 * sin(t * 1.9 + j * 2);
        n.rotation.y = 0.17 * cos(t * 1.66 + j);
      });
    },
  };
}
function weapon(six: boolean) {
  const b = new Forge(),
    c = six ? '#06285c' : '#660c12',
    enamel = six ? '#69dfff' : '#ffcf65';
  b.turned(
    0,
    0,
    0,
    [
      [0.062, -1.47],
      [0.059, 2.24],
    ],
    c,
  );
  for (const [y, s] of [
    [-1.48, 1],
    [2.26, -1],
  ]) {
    const rows: Row[] = [
      [0, 0.003, 0.003],
      [0.028, 0.083, 0.083],
      [0.084, 0.086, 0.086],
      [0.12, 0.068, 0.068],
      [0.54, 0.069, 0.069],
      [0.58, 0.084, 0.084],
      [0.631, 0.077, 0.077],
      [0.694, 0.058, 0.058],
    ];
    b.loft(
      rows.map(([h, r, d]) => [y + s * h, r, d] as Row).sort((a, b) => a[0] - b[0]),
      gold,
    );
    for (const h of [0.063, 0.128, 0.532, 0.607, 0.717, 0.768])
      b.hoop([0, y + s * h, 0], h < 0.1 ? 0.084 : h > 0.69 ? 0.062 : 0.073, 0.01, h > 0.65 ? enamel : brass, true);
    for (let j = 0; j < 5; j++)
      b.line(
        series(12, (u) => [
          0.07 * sin((j * tau) / 5 + u * 3),
          y + s * (0.132 + 0.396 * u),
          0.07 * cos((j * tau) / 5 + u * 3),
        ]),
        0.009,
        j % 2 ? edge : brass,
      );
  }
  return b.piece('magic-staff', 0.55);
}

export function armourLoader() {
  return new GLTFLoader().setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? MeshoptDecoder() : MeshoptDecoder);
}
export const armourFiles = ['hero-qiangwang', 'wanderer-yinjia'];
function bindArmour(g: Pick<GLTF, 'scene' | 'animations'>, six: boolean) {
  const body = g.scene,
    mesh = body.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh;
  const geo = mesh.geometry,
    idx = geo.index!,
    p = geo.attributes.position;
  // Crop the bind mesh inside the standing collar, retaining its original UVs, normal map and weights.
  body.updateMatrixWorld(true);
  const bindPos = new T.Vector3(),
    heights = new Float32Array(p.count);
  for (let j = 0; j < p.count; j++) heights[j] = mesh.getVertexPosition(j, bindPos).applyMatrix4(mesh.matrixWorld).y;
  const triangles = [];
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2);
    if (Math.max(heights[a], heights[b], heights[c]) < (six ? 0.817 : 0.802)) triangles.push(a, b, c);
  }
  geo.setIndex(triangles);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const mat = mesh.material as T.MeshStandardMaterial;
  mat.side = T.DoubleSide;
  mat.color.setRGB(1.32, 1.21, 1.08);
  for (const tex of [mat.map, mat.normalMap, mat.roughnessMap]) if (tex) tex.anisotropy = 8;
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
 #include <map_fragment>
 vec3 base=diffuseColor.rgb;
 float steel=1.-smoothstep(.04,.31,(max(max(base.r,base.g),base.b)-min(min(base.r,base.g),base.b))/(base.r+.08));
 diffuseColor.rgb*=mix(vec3(1.),${six ? 'vec3(.81,1.10,1.28)' : 'vec3(2.22,1.51,.63)'},steel);
 `,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
 #include <emissivemap_fragment>
 vec3 N=normalize(normal);
 float wrap=.24+.62*max(dot(N,normalize(vec3(-.54,.71,.55))),0.);
 totalEmissiveRadiance+=diffuseColor.rgb*wrap+vec3(.12,.096,.069)*pow(1.-max(0.,dot(N,normalize(vViewPosition))),4.);
 `,
      );
  };
  mat.customProgramCacheKey = () => (six ? 'moon-silk' : 'ember-gold');
  const rig = new T.Group();
  rig.add(body);
  const mixer = new T.AnimationMixer(body);
  mixer.clipAction(g.animations[0]).play();
  mixer.setTime(0.672);
  body.rotation.y = -PI / 2;
  body.scale.setScalar(six ? 3.16 : 3.28);
  const bone = (name: string) => body.getObjectByName('mixamorig' + name)!;
  const hip = bone('Hips'),
    chest = bone('Spine1'),
    neck = bone('Neck'),
    v = V(0, 0, 0);
  hip.getWorldPosition(v);
  body.position.set(-v.x, 0, -v.z);
  const chestRest = chest.quaternion.clone(),
    chestParent = chest.parent!.getWorldQuaternion(new T.Quaternion());
  const inv = new T.Quaternion(),
    q = new T.Quaternion(),
    e = new T.Euler();
  const limbs = sides.map((s) => {
    const side = s < 0 ? 'Right' : 'Left';
    function joint(name: string, next: string) {
      const node = bone(side + name),
        tip = bone(side + next);
      const axis = tip
        .getWorldPosition(V(0, 0, 0))
        .sub(node.getWorldPosition(v))
        .normalize();
      const rest = node.getWorldQuaternion(new T.Quaternion());
      return {
        node,
        aim(x: number, y: number, z: number) {
          node.parent!.getWorldQuaternion(inv).invert();
          node.quaternion
            .copy(inv)
            .multiply(q.setFromUnitVectors(axis, v.set(x, y, z).normalize()))
            .multiply(rest);
        },
      };
    }
    return {
      s,
      thigh: joint('UpLeg', 'Leg'),
      shin: joint('Leg', 'Foot'),
      foot: joint('Foot', 'ToeBase'),
      arm: joint('Arm', 'ForeArm'),
      fore: joint('ForeArm', 'Hand'),
    };
  });
  const hand = bone('RightHand'),
    index = bone('RightHandIndex1');
  const height = Math.min(...limbs.map((l) => l.foot.node.getWorldPosition(v).y));
  const wrist = V(0, 0, 0),
    collar = V(0, 0, 0);
  // Solve in actor space. The hip lowering follows actual femur lengths, including the different builds.
  function pose(t: number, sleep: number, hit: number, jump: number, lean: number, stride: number) {
    const parent = rig.parent;
    rig.parent = null;
    try {
      const yaw = lean + (six ? 0.245 : -0.17) * (1 - hit) * (1 - sleep),
        breath = sin(t * 1.8) * 0.016;
      chest.quaternion
        .copy(inv.copy(chestParent).invert())
        .multiply(q.setFromEuler(e.set(0.23 * hit + 0.14 * sleep + breath, yaw, breath)))
        .multiply(chestParent)
        .multiply(chestRest);
      rig.position.y = 0;
      let bottom = Infinity;
      for (const { s, arm, fore, thigh, shin, foot } of limbs) {
        const a = 0.19 + 0.34 * hit + 1.28 * sleep + 0.41 * jump + 0.36 * s * stride;
        const k = 0.156 + 0.18 * hit + 0.26 * jump - 0.14 * sleep - 0.22 * s * stride;
        thigh.aim(s * (0.218 + 0.14 * sleep), -cos(a), sin(a) + s * (six ? 0.185 : 0.09) * (1 - sleep));
        shin.aim(s * 0.079, -cos(k), -sin(k));
        foot.aim(s * 0.195, -0.58, 1);
        bottom = Math.min(bottom, foot.node.getWorldPosition(v).y);
        if (s < 0) {
          arm.aim(-0.565 + 0.397 * hit, -0.933 + 0.371 * hit, 0.19 + 0.89 * hit);
          fore.aim(-0.183 + 0.32 * hit, 0.37 - 0.692 * hit - 0.51 * sleep + (six ? -0.37 : 0), 0.946);
        } else {
          arm.aim(0.451, -0.952, 0.05 + 0.29 * sleep - 0.41 * hit);
          fore.aim(0.016 - 0.67 * sleep, -0.96 + 0.82 * sleep, 0.37 + 0.48 * sleep + 0.16 * stride);
        }
      }
      rig.position.y = height - bottom;
      neck.getWorldPosition(collar);
      hand.getWorldPosition(wrist).lerp(index.getWorldPosition(v), 0.87);
      return { wrist, collar, yaw };
    } finally {
      rig.parent = parent;
    }
  }
  return { rig, pose };
}
export function monkeyKing(six: boolean) {
  const root = new T.Group(),
    face = simian(six),
    cape = mantle(six),
    grip = new T.Group(),
    staff = weapon(six);
  root.scale.setScalar(2.04);
  face.head.scale.setScalar(six ? 0.846 : 0.885);
  staff.scale.set(0.656, 1, 0.656);
  grip.add(staff);
  const neck = new Forge();
  for (let j = 0; j < 5; j++)
    neck.loft(
      [
        [-0.137 + 0.039 * j, 0.185, 0.153],
        [-0.087 + 0.039 * j, 0.218, 0.2],
        [-0.036 + 0.039 * j, 0.174, 0.174],
      ],
      six ? (j % 2 ? '#122442' : '#182e51') : j % 2 ? '#57121b' : '#8e1a22',
      36,
      (p, a) => (p[1] += 0.044 * sin(a * 2 + j * 0.63)),
    );
  const wrap = neck.piece('woven collar', 0.06);

  const dir = V(0, 0, 0),
    aim = new T.Quaternion(),
    up = V(0, 1, 0),
    e = new T.Euler();
  let skin: ReturnType<typeof bindArmour> | undefined,
    pending = false,
    retry = 0,
    closed = false;
  function install(g: Pick<GLTF, 'scene' | 'animations'>) {
    skin = bindArmour(g, six);
    if (closed) {
      dispose();
      return;
    }
    root.add(skin.rig, face.head, cape.root, grip, wrap);
  }
  function request() {
    if (typeof document === 'undefined' || pending || skin || closed || performance.now() < retry) return;
    pending = true;
    const file = armourFiles[+six];
    const src = (globalThis as any).__royalPreview?.[file] ?? import.meta.env.BASE_URL + 'models/' + file + '.glb';
    armourLoader()
      .loadAsync(src)
      .then(install)
      .catch((err) => {
        pending = false;
        retry = performance.now() + 3500;
        console.warn(file, err);
      });
  }
  function dispose() {
    closed = true;
    skin?.rig.traverse((o) => {
      if (o instanceof T.Mesh) {
        const m = o.material;
        for (const tex of new Set([m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap])) tex?.dispose();
        m.dispose();
        o.geometry.dispose();
      }
    });
  }
  function pose(
    t: number,
    sleep: number,
    hit = 0,
    spin = 0,
    jump = 0,
    lean = 0,
    look = 0,
    stride = 0,
    contact = 0,
    reach = 0,
  ) {
    if (!skin) {
      request();
      return;
    }
    const { wrist, collar, yaw } = skin.pose(t, sleep, hit, jump, lean, stride);
    wrap.position.copy(collar);
    wrap.rotation.y = yaw;
    face.head.position.copy(collar);
    face.head.position.y += 0.208;
    face.head.position.z += 0.067;
    face.head.rotation.set(0.123 + 0.271 * sleep + 0.01 * sin(t * 1.5), look + 0.37 * yaw, 0.116 * sleep);
    face.update(t, sleep, jump);
    cape.root.position.copy(collar);
    cape.root.position.z -= 0.109;
    cape.root.rotation.y = yaw;
    cape.update(t, jump, sleep);
    grip.position.copy(wrist);
    grip.quaternion.setFromEuler(
      e.set(
        (six ? -0.17 : 0.045) * (1 - hit) + hit * 1.33 + spin,
        lean,
        (six ? 0.129 : -0.084) * (1 - hit) + 0.21 * sleep - 0.77 * hit,
      ),
    );
    if (contact > 0) {
      dir
        .set(0, 4.26 / root.scale.y, reach / root.scale.z)
        .sub(wrist)
        .normalize();
      grip.quaternion.slerp(aim.setFromUnitVectors(up, dir), contact);
    }
    const vertical = dir.copy(up).applyQuaternion(grip.quaternion).y;
    const travel =
      vertical > 0.01
        ? 1.48 - (wrist.y - 0.012) / vertical
        : vertical < -0.01
          ? (wrist.y - 0.012) / -vertical - 2.26
          : 0;
    staff.position.y = reach === 0 ? travel : vertical > 0 ? Math.max(0, travel) : Math.min(0, travel);
  }
  return {
    root,
    pose,
    request,
    install,
    dispose,
    activate() {
      closed = false;
    },
  };
}
