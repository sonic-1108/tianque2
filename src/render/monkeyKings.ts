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
  const hair = six ? ['#303845', '#77808b', '#c6ccd5', '#eff3f2'] : ['#5a2413', '#a95c20', '#e4a342', '#ffe192'];
  const skin = new T.Color(six ? '#bd8270' : '#e39877'),
    rouge = new T.Color('#b83339'),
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
    const mouth = (six ? 0.071 : 0.075) * gauss((u / 0.107) ** 2, (y + 0.113) / 0.074);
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
      const hairline = six ? 0.092 : 0.124 - 0.047 * gauss(x / 0.043, 0);
      const mask = blend(u, line - 0.015, line + 0.034) + blend(y, hairline, hairline + 0.08) + blend(-y, 0.158, 0.214);
      C.copy(skin).multiplyScalar(
        (0.99 + rand() * 0.104) * (1 - 0.78 * socket - 0.24 * fold - 0.24 * gauss(x / 0.103, (y + 0.128) / 0.017)),
      );
      if (!six && r > 0) {
        const blush = gauss((u - 0.097) / 0.048, (y + 0.007) / 0.054) + 0.42 * gauss(x / 0.052, (y + 0.05) / 0.026);
        C.lerp(rouge, 0.55 * blush);
      }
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
    const mouth = (u: number) =>
      -0.117 - (six ? 0.007 : -0.001) * (u / 0.086) ** 2 + (six ? 0.002 : 0.0012) * cos(u * 89);
    b.line(
      series(16, (t) => at(t * 0.085 - (six ? 0 : 0.001), mouth(t * 0.085), 0.002)),
      0.0044,
      '#411d19',
      0.13,
    );
    b.line(
      series(12, (t) => at(t * 0.068 - (six ? 0 : 0.001), mouth(t * 0.068) - 0.009, 0.002)),
      0.0048,
      '#b87059',
      0.2,
    );
    b.oval(at(0.025, -0.047, 0.001), [0.012, 0.0065, 0.005], '#291616', s * 0.34);
    const shape = (u: number, v: number) => {
      const x = (six ? 0.033 : 0.036) + u * (six ? 0.093 : 0.084),
        y = 0.001 + (six ? 0.226 : 0.169) * x + (v - 0.5) * (six ? 0.029 : 0.031) * pow(Math.max(0, sin(PI * u)), 0.73);
      return at(x, y, 0.003 + 0.017 * sin(PI * u) * sin(PI * v));
    };
    eyes.sheet(20, 9, shape, six ? '#845f46' : '#bf8060');
    const iris = shape(six ? 0.46 : 0.43, six ? 0.5 : 0.54);
    eyes.oval(iris, [six ? 0.015 : 0.017, six ? 0.014 : 0.015, 0.006], dark);
    eyes.oval([iris[0], iris[1], iris[2] + 0.002], [0.012, 0.012, 0.005], six ? '#9f4a14' : '#814319');
    eyes.oval([iris[0], iris[1], iris[2] + 0.005], [six ? 0.006 : 0.0075, six ? 0.008 : 0.009, 0.004], dark);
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
    if (!six) {
      // Short copper filaments under the cheek and at the corners of the muzzle.
      for (let k = 0; k < 55; k++) {
        const u = 0.085 + (0.035 * (k % 11)) / 10,
          y = -0.12 + 0.011 * Math.floor(k / 11) + 0.004 * sin(k * 3.1);
        strand(at(u, y), at(u + 0.004, y - 0.008, 0.003), at(u + 0.011, y - 0.019, 0.003), 0.00087, 0.4);
      }
    }
    for (let k = 0; k < 68; k++) {
      const x = 0.021 + 0.097 * rand(),
        y = (six ? 0.033 : 0.039) + x * (six ? 0.33 : 0.174) + rand() * 0.017;
      b.line(
        series(4, (t) => at(x + 0.037 * t, y + (six ? 0.02 : 0.009) * t, 0.005 + 0.003 * sin(PI * t))),
        0.0016,
        six ? hair[k % 3 === 0 ? 1 : 0] : k % 4 ? '#4d1b12' : '#783c18',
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
      const len = (six ? 0.088 : 0.041) * (0.6 + 0.72 * rand()),
        slope = -1.37 + 1.77 * t + 0.32 * rand();
      const X = s * x;
      strand(
        [X, y, z],
        [X + s * len * 0.81, y + len * (slope - 0.15), z + 0.019 + rand() * 0.029],
        [X + s * len * (0.54 + rand() * 0.45), y + 1.33 * len * slope, z - len * (0.41 + rand())],
        0.0012 + (six ? 0.0047 : 0.0027) * rand(),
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
        (six ? 0.004 : 0.0022) + 0.002 * rand(),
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
        [x * s * 1.53, y - (six ? 0.033 : 0.018) - rand() * (six ? 0.038 : 0.021), z - 0.071],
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
      '#a7091d',
    );
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      b.line(
        [
          [0.126 * sin(a), 0.28, 0.126 * cos(a)],
          [0.148 * sin(a), 0.365, 0.148 * cos(a)],
          [0.062 * sin(a), 0.42, 0.062 * cos(a)],
          [0, 0.47, 0],
        ],
        0.006,
        gold,
      );
      b.oval([0.145 * sin(a), 0.366, 0.145 * cos(a)], [0.021, 0.027, 0.021], i % 2 ? edge : '#bc1226');
    }
    b.oval([0, 0.474, 0], [0.042, 0.042, 0.042], gold);
    b.oval([0, 0.526, 0], [0.044, 0.05, 0.044], '#c61325');
    for (let k = 0; k < 4; k++) b.hoop([0, 0.244 + k * 0.044, 0], 0.127, 0.009, edge, true);
    b.gem(0, 0.314, 0.197, 0.043, 0.072, '#af1421');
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
    update(t: number, sleep: number, jump: number, court: boolean) {
      closed.visible = sleep > 0.4 || t % 5.3 < 0.086;
      open.visible = !closed.visible;
      crests.forEach((n, j) => {
        n.visible = six || !court;
        n.rotation.x = -0.046 * sin(t * 2.32 + j * 0.46) - 0.19 * jump;
        n.rotation.z = 0.042 * sin(t * 1.62 + j * 0.38);
      });
    },
  };
}
function mantle(six: boolean) {
  const cloth = six ? '#132134' : '#ac1022',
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
// Opera-cut split robe. Anchor each panel to the actual joints, so a raised
// knee can pass in front of the waist instead of stretching a skirt across it.
function pilgrimCostume() {
  const root = new T.Group(),
    sash = new Forge(),
    shoulders = new Forge();
  const red = '#b51327',
    wine = '#771122',
    saffron = '#eb9732',
    thread = '#ffd575';
  function braid(b: Forge, y: number, w: number, d: number, z = 0, thickness = 0.007, c = thread) {
    b.line(
      series(41, (t) => [w * sin(t * tau), y, z + d * cos(t * tau)]),
      thickness,
      c,
      1,
      50,
    );
  }
  function scroll(b: Forge, x: number, y: number, z: number, s: number, r: number) {
    b.line(
      series(24, (t) => {
        const a = 2.61 * PI * t,
          radius = r * (1 - 0.87 * t);
        return [x + s * radius * sin(a), y + radius * cos(a), z - 0.003 * sin(a)];
      }),
      r * 0.104,
      thread,
      0.36,
      32,
    );
  }
  sash.loft(
    [
      [-0.21, 0.297, 0.217],
      [-0.16, 0.358, 0.282],
      [-0.06, 0.378, 0.303],
      [0.06, 0.36, 0.287],
      [0.13, 0.332, 0.276],
    ],
    wine,
    42,
  );
  for (let j = 0; j < 4; j++) {
    const y = -0.104 + 0.049 * j;
    sash.loft(
      [
        [y, 0.364, 0.301],
        [y + 0.034, 0.39, 0.31],
        [y + 0.064, 0.363, 0.302],
      ],
      j % 2 ? red : '#9a1322',
      48,
      (p, a) => (p[1] += 0.026 * sin(2 * a + j * 0.38)),
    );
  }
  sash.loft(
    [
      [-0.048, 0.38, 0.32],
      [0.053, 0.38, 0.32],
    ],
    '#41121b',
    40,
  );
  for (const y of [-0.05, 0.054]) braid(sash, y, 0.379, 0.322, 0, 0.009, gold);
  for (const s of sides) {
    for (let j = 1; j <= 5; j++) {
      const a = j * 0.289;
      sash.oval([s * 0.382 * sin(a), 0, 0.322 * cos(a)], [0.018, 0.021, 0.017], thread);
    }
    scroll(sash, s * 0.065, 0, 0.338, s, 0.05);
  }
  sash.hoop([0, 0, 0.333], 0.077, 0.014, gold);
  sash.gem(0, 0, 0.336, 0.051, 0.072, '#229385');
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const a = s * (0.27 + j * 0.27);
      const x = 0.358 * sin(a),
        z = 0.285 * cos(a);
      sash.blade(
        [x, -0.074, z],
        [x * 1.06, -0.17, z * 1.09],
        [x * 1.06, -0.26 + 0.023 * j, z * 1.08],
        0.052,
        j % 2 ? '#971225' : '#6b1421',
      );
      sash.line(
        [
          [x, -0.116, z + 0.017],
          [x * 1.06, -0.17, z * 1.09 + 0.011],
          [x * 1.06, -0.26 + 0.023 * j, z * 1.08],
        ],
        0.005,
        gold,
        0.26,
      );
    }
  }
  const belt = sash.piece('vermilion knot');
  root.add(belt);
  // Brocade shoulder cape with a scalloped edge, individual cords and gold embroidery.
  const fall = (t: number, u: number): Pt => {
    const a = t * tau,
      r = 0.182 + 0.503 * u;
    return [
      sin(a) * r,
      0.061 - u * u * (0.363 - 0.036 * cos(a) ** 2) - 0.028 * u ** 3 * cos(12 * a),
      cos(a) * (0.178 + 0.311 * u) - 0.022 * u,
    ];
  };
  shoulders.sheet(120, 15, fall, red);
  for (const u of [0.26, 0.34, 0.845, 0.958, 0.998])
    shoulders.line(
      series(121, (t) => fall(t, u)),
      u === 0.958 ? 0.017 : 0.007,
      u === 0.958 ? gold : edge,
      1,
      150,
    );
  for (let j = 0; j < 12; j++) {
    const a = j / 12;
    for (const s of sides) {
      const pattern = (t: number): Pt => {
        const f = t * PI * 2.32;
        const p = fall(a + s * (0.018 + 0.018 * (1 - t) * sin(f)), 0.647 + 0.19 * (1 - t) * cos(f));
        p[1] += 0.012;
        p[2] += 0.008 * cos(a * tau);
        return p;
      };
      shoulders.line(series(24, pattern), 0.0075, thread, 0.25, 28);
    }
    const [x, y, z] = fall(a, 0.59);
    shoulders.oval([x, y + 0.01, z], [0.018, 0.014, 0.019], gold);
    const e = fall(a, 1);
    shoulders.oval([e[0], e[1] - 0.032, e[2]], [0.022, 0.043, 0.019], thread);
  }
  shoulders.gem(0, -0.128, 0.422, 0.052, 0.085, '#9d0b24');
  const capelet = shoulders.piece('cloud embroidered capelet', 0.23);
  root.add(capelet);
  const legs = sides.map((s) => {
    const pants = new Forge(),
      shin = new Forge(),
      shoe = new Forge();
    const pleat = (p: Pt, a: number, j: number) => {
      const fold = 0.041 * sin(9 * a + 0.32 * j) + 0.014 * cos(17 * a - 0.57 * j);
      p[0] *= 1 + fold;
      p[2] *= 1 + fold;
      p[1] += 0.016 * cos(3 * a + 0.44 * j);
    };
    pants.loft(
      [
        [-0.85, 0.012, 0.01],
        [-0.814, 0.114, 0.109],
        [-0.775, 0.173, 0.161],
        [-0.703, 0.196, 0.187],
        [-0.63, 0.216, 0.193],
        [-0.586, 0.203, 0.197],
        [-0.542, 0.218, 0.225],
        [-0.46, 0.214, 0.224],
        [-0.39, 0.215, 0.23],
        [-0.24, 0.199, 0.208],
        [-0.12, 0.201, 0.204],
        [0.019, 0.197, 0.181],
        [0.119, 0.172, 0.128],
        [0.164, 0.01, 0.01],
      ],
      red,
      48,
      pleat,
    );
    // A narrow panel along the outside seam leaves the knee clear.
    const panel = (u: number, v: number): Pt => {
      const a = s * (0.99 + 0.56 * (2 * u - 1) + 0.11 * sin(v * PI));
      const r = 0.221 + 0.023 * v + 0.006 * cos(u * PI * 6) + 0.018 * sin(v * PI);
      return [r * sin(a), 0.083 - 0.796 * v + 0.077 * v ** 3 * (2 * u - 1) ** 2, r * cos(a)];
    };
    pants.sheet(20, 23, panel, wine);
    for (const u of [0, 0.08, 0.92, 1])
      pants.line(
        series(26, (v) => panel(u, v)),
        0.0065,
        u === 0 || u === 1 ? gold : thread,
      );
    for (const v of [0.91, 0.981])
      pants.line(
        series(24, (u) => panel(u, v)),
        0.008,
        thread,
      );
    for (let i = 0; i < 3; i++)
      for (const d of sides)
        pants.line(
          series(20, (t) => {
            const f = t * PI * 2.39,
              p = panel(0.5 + d * (0.166 + 0.163 * (1 - t) * sin(f)), 0.232 + i * 0.232 + 0.118 * (1 - t) * cos(f));
            p[0] += 0.009 * s;
            return p;
          }),
          0.008,
          thread,
          0.29,
          25,
        );
    shin.loft(
      [
        [-0.51, 0.084, 0.093],
        [-0.466, 0.131, 0.123],
        [-0.422, 0.165, 0.148],
        [-0.375, 0.149, 0.136],
        [-0.341, 0.169, 0.152],
        [-0.238, 0.186, 0.168],
        [-0.173, 0.163, 0.155],
        [-0.092, 0.18, 0.158],
        [0.045, 0.158, 0.169],
        [0.119, 0.04, 0.051],
      ],
      '#a60f27',
      44,
      pleat,
    );
    shin.loft(
      [
        [-0.709, 0.103, 0.098],
        [-0.613, 0.104, 0.104],
        [-0.46, 0.127, 0.123],
        [-0.385, 0.149, 0.14],
        [-0.36, 0.156, 0.16],
      ],
      '#721728',
      36,
    );
    for (const [y, r] of [
      [-0.36, 0.164],
      [-0.39, 0.16],
      [-0.488, 0.134],
      [-0.596, 0.114],
      [-0.619, 0.112],
    ])
      braid(shin, y, r, r, 0, 0.009, gold);
    for (const d of sides) scroll(shin, d * 0.047, -0.538, 0.119, d, 0.045);
    shoe.loft(
      [
        [-0.228, 0.091, 0.253, 0.082],
        [-0.209, 0.119, 0.281, 0.084],
        [-0.163, 0.124, 0.287, 0.084],
        [-0.131, 0.117, 0.28, 0.084],
      ],
      '#341b1a',
      44,
    );
    shoe.loft(
      [
        [-0.161, 0.125, 0.284, 0.084],
        [-0.127, 0.123, 0.287, 0.085],
        [-0.071, 0.115, 0.253, 0.071],
        [-0.027, 0.113, 0.17, 0.024],
        [0.045, 0.109, 0.117],
        [0.089, 0.103, 0.098],
      ],
      saffron,
      44,
    );
    shoe.loft(
      [
        [-0.134, 0.129, 0.254, 0.09],
        [-0.062, 0.114, 0.241, 0.071],
        [0.025, 0.116, 0.135, 0.013],
        [0.068, 0.114, 0.122],
      ],
      wine,
    );
    for (const d of sides) {
      for (let i = 0; i < 3; i++) {
        const z = 0.075 + 0.062 * i;
        shoe.line(
          [
            [d * 0.116, -0.041 - 0.013 * i, z - 0.062],
            [d * 0.121, -0.095, z],
            [d * 0.117, -0.121, z + 0.048],
          ],
          0.008,
          thread,
          0.36,
        );
      }
    }
    braid(shoe, -0.16, 0.126, 0.286, 0.084, 0.012, edge);
    shoe.line(
      [
        [0, -0.11, 0.314],
        [0, -0.089, 0.35],
        [0, -0.052, 0.375],
        [0, -0.036, 0.351],
      ],
      0.035,
      gold,
      0.19,
    );
    for (const d of sides)
      shoe.line(
        [
          [d * 0.038, 0.056, 0.105],
          [d * 0.065, -0.04, 0.143],
          [d * 0.055, -0.091, 0.263],
          [0, -0.088, 0.342],
        ],
        0.01,
        thread,
        0.21,
      );
    // Tonal damask folded into the silk, without adding a texture fetch.
    for (const cloth of [pants, shin]) {
      for (let i = 0; i < cloth.pos.length; i += 3) {
        if (cloth.colors[i + 1] > 0.05) continue;
        const u = Math.atan2(cloth.pos[i], cloth.pos[i + 2]),
          y = cloth.pos[i + 1];
        const k = 0.91 + 0.072 * sin(24 * u + 5 * y) + 0.062 * cos(12 * u + 21 * y) * cos(39 * y);
        for (let j = i; j < i + 3; j++) cloth.colors[j] *= k;
      }
    }
    const thigh = pants.piece('split silk robe', 0.09),
      calf = shin.piece('gilded gaiter', 0.13),
      foot = shoe.piece('cloud boot', 0.25);
    // The cave plinth gets little directional light. Keep the planted sole readable.
    if (s < 0) {
      const patch = new T.RingGeometry(0, 1, 36, 6);
      const rgba = [];
      const p = patch.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const r = Math.hypot(p.getX(i), p.getY(i));
        rgba.push(0.024, 0.019, 0.026, 0.78 * (1 - T.MathUtils.smoothstep(r, 0.42, 1)));
      }
      patch.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
      const shadow = new T.Mesh(
        patch,
        new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
      );
      shadow.name = 'planted sole';
      shadow.rotation.x = -PI / 2;
      shadow.scale.set(0.256, 0.46, 1);
      shadow.position.set(0, -0.228, 0.071);
      foot.add(shadow);
    }
    root.add(thigh, calf, foot);
    return { thigh, calf, foot };
  });
  const down = V(0, -1, 0),
    axis = V(0, 0, 0);
  function dress(i: number, hip: T.Vector3, knee: T.Vector3, ankle: T.Vector3, toe: T.Vector3) {
    const { thigh, calf, foot } = legs[i];
    thigh.position.copy(hip);
    thigh.quaternion.setFromUnitVectors(down, axis.subVectors(knee, hip).normalize());
    calf.position.copy(knee);
    calf.quaternion.setFromUnitVectors(down, axis.subVectors(ankle, knee).normalize());
    foot.position.copy(ankle);
    axis.subVectors(toe, ankle);
    foot.rotation.y = Math.atan2(axis.x, axis.z);
  }
  return { root, dress, belt, capelet, sole: legs[0].foot.children[0] };
}

const staffPitch = -1.11,
  staffRoll = 0.233,
  identity = new T.Quaternion();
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
    if (!six && Math.min(heights[a], heights[b], heights[c]) < 0.504) continue;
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
  const robes = six ? null : pilgrimCostume();
  if (robes) rig.add(robes.root);
  const joints = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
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
        tip,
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
  const handRest = hand.quaternion.clone(),
    knuckles = V(0, 0, 0),
    target = V(0, 0, 0);
  const pinky = bone('RightHandPinky1'),
    thumb = bone('RightHandThumb3');
  const height = Math.min(...limbs.map((l) => l.foot.node.getWorldPosition(v).y));
  const wrist = V(0, 0, 0),
    collar = V(0, 0, 0);
  // Solve in actor space. The hip lowering follows actual femur lengths, including the different builds.
  function pose(t: number, sleep: number, hit: number, jump: number, lean: number, stride: number, perch: number) {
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
        if (perch > 0) {
          const L = T.MathUtils.lerp,
            raised = s > 0;
          thigh.aim(
            L(s * 0.218, raised ? -0.081 : 0.126, perch),
            L(-cos(a), raised ? 0.31 + 0.025 * sin(t * 1.8) : -1, perch),
            L(sin(a) + s * 0.09, raised ? 1 : 0.036, perch),
          );
          shin.aim(
            L(s * 0.079, raised ? -0.82 : 0.131, perch),
            L(-cos(k), raised ? -0.89 : -1, perch),
            L(-sin(k), raised ? 0.15 : -0.045, perch),
          );
          foot.aim(L(s * 0.195, raised ? -0.98 : -0.12, perch), -0.58, L(1, raised ? 0.28 : 1, perch));
        } else {
          thigh.aim(s * (0.218 + 0.14 * sleep), -cos(a), sin(a) + s * (six ? 0.185 : 0.09) * (1 - sleep));
          shin.aim(s * 0.079, -cos(k), -sin(k));
          foot.aim(s * 0.195, -0.58, 1);
        }
        if (robes)
          robes.dress(
            s < 0 ? 0 : 1,
            thigh.node.getWorldPosition(joints[0]),
            shin.node.getWorldPosition(joints[1]),
            foot.node.getWorldPosition(joints[2]),
            foot.tip.getWorldPosition(joints[3]),
          );
        bottom = Math.min(bottom, foot.node.getWorldPosition(v).y);
        if (perch > 0) {
          const L = T.MathUtils.lerp;
          if (s < 0) {
            arm.aim(L(-0.565, -0.568, perch), L(-0.933, -1.09 + 0.067 * sin(t * 1.8), perch), L(0.19, 0.72, perch));
            fore.aim(L(-0.183, 0.033, perch), L(0.37, 0.51 + 0.046 * sin(t * 1.8), perch), 0.946);
          } else {
            arm.aim(L(0.451, -0.05, perch), L(-0.952, -0.693, perch), L(0.05, 0.99, perch));
            fore.aim(L(0.016, -1, perch), L(-0.96, 0.255, perch), L(0.37, 0.367, perch));
          }
        } else if (s < 0) {
          arm.aim(-0.565 + 0.397 * hit, -0.933 + 0.371 * hit, 0.19 + 0.89 * hit);
          fore.aim(-0.183 + 0.32 * hit, 0.37 - 0.692 * hit - 0.51 * sleep + (six ? -0.37 : 0), 0.946);
        } else {
          arm.aim(0.451, -0.952, 0.05 + 0.29 * sleep - 0.41 * hit);
          fore.aim(0.016 - 0.67 * sleep, -0.96 + 0.82 * sleep, 0.37 + 0.48 * sleep + 0.16 * stride);
        }
      }
      if (robes) {
        robes.sole.visible = perch > 0.99;
        hip.getWorldPosition(robes.belt.position);
        robes.belt.position.y += 0.086;
        neck.getWorldPosition(robes.capelet.position);
        robes.capelet.rotation.set(0.23 * hit + 0.14 * sleep + breath, yaw, breath);
      }
      rig.position.y = height - bottom;
      neck.getWorldPosition(collar);
      hand.quaternion.copy(handRest);
      hand.getWorldPosition(wrist).lerp(index.getWorldPosition(v), 0.87);
      if (perch > 0) {
        // Roll the wrist with the staff. Keep the shaft inside the grip, between thumb and knuckles.
        knuckles.subVectors(index.getWorldPosition(joints[0]), pinky.getWorldPosition(joints[1])).normalize();
        target.set(0, 1, 0).applyEuler(e.set(staffPitch, 0, staffRoll));
        hand.parent!.getWorldQuaternion(inv).invert();
        q.setFromUnitVectors(knuckles.applyQuaternion(inv), target.applyQuaternion(inv));
        hand.quaternion.premultiply(q.slerp(identity, 1 - perch));
        knuckles.copy(index.getWorldPosition(joints[0])).lerp(pinky.getWorldPosition(joints[1]), 0.5);
        wrist.lerp(knuckles.lerp(thumb.getWorldPosition(v), 0.47), perch);
      }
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
    const court = !six && reach === 0;
    const perch = court ? T.MathUtils.smoothstep(1 - sleep, 0, 0.99) : 0;
    const { wrist, collar, yaw } = skin.pose(t, sleep, hit, jump, lean, stride, perch);
    wrap.position.copy(collar);
    wrap.rotation.y = yaw;
    face.head.position.copy(collar);
    face.head.position.y += 0.208;
    face.head.position.z += 0.067;
    face.head.rotation.set(
      0.123 - 0.084 * perch + 0.271 * sleep + 0.01 * sin(t * 1.5),
      look + 0.37 * yaw,
      0.116 * sleep,
    );
    face.update(t, sleep, jump, court);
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
    if (perch > 0) grip.quaternion.slerp(aim.setFromEuler(e.set(staffPitch, 0, staffRoll)), perch);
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
    staff.position.y =
      reach === 0 ? T.MathUtils.lerp(travel, 0.43, perch) : vertical > 0 ? Math.max(0, travel) : Math.min(0, travel);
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
