import * as T from 'three';
import { stalls } from '../game/scenicFolk';
import { groundHeight } from '../game/world';
import { Batch, V } from './landmarkBatch';
import { lamp } from './lanternCourtModel';
import { WATER_U } from './season';

const { sin, cos, PI } = Math;
const wood = '#754326',
  bamboo = '#cf9450',
  edge = '#ffce74';
function counter({ x, z, kind, side, cloth }: (typeof stalls)[number]) {
  const b = new Batch(),
    l = new Batch(),
    group = new T.Group(),
    y = groundHeight(x, z);
  const oval = new T.SphereGeometry(1, 12, 9);
  const bar = (u: number, h: number, d: number, w: number, height: number, depth: number, c: string) =>
    b.block(x + u, y + h, z + side * d, w, height, depth, c);
  const at = (u: number, h: number, d = 0) => V(x + u, y + h, z + side * d);
  const turned = (u: number, h: number, d: number, profile: number[][], c: string) =>
    b.turned(x + u, y + h, z + side * d, profile, c);
  bar(0, 0.86, 0, 2.94, 0.095, 0.96, wood);
  bar(0, 0.29, 0, 2.76, 0.07, 0.77, bamboo);
  for (let i = -5; i <= 5; i++) {
    bar(i * 0.246, 0.614, 0.449, 0.245, 0.43 + 0.066 * cos(i), 0.049, cloth);
    bar(i * 0.246, 0.45 - 0.03 * cos(i), 0.476, 0.23, 0.022, 0.014, edge);
  }
  // A peaked cloth awning with a scalloped valance. Keep the vendor's sightline open.
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) bar(1.31 * s, 0.37, d * 0.33, 0.099, 1.04, 0.099, wood);
    b.rod(at(s * 1.35, -0.11, -0.33), at(s * 1.35, 2.86, -0.33), 0.056, wood);
    b.rod(at(s * 1.35, 2.51, 0.73), at(s * 1.35, 2.86, -0.33), 0.041, bamboo);
    b.rod(at(s * 1.35, 2.51, -1.38), at(s * 1.35, 2.86, -0.33), 0.041, bamboo);
    for (const h of [1.06, 2.19, 2.76]) bar(1.35 * s, h, -0.33, 0.129, 0.066, 0.13, bamboo);
    b.rod(at(s * 1.23, 2.51, 0.51), at(s * 1.23, 2.18, 0.51), 0.012, wood);
    lamp(b, l, x + 1.23 * s, y + 2.11, z + 0.51 * side, 0.159);
    for (let i = -5; i <= 5; i++) {
      const c = i % 3 === 0 ? '#eac793' : cloth;
      b.put(
        new T.BoxGeometry(),
        at(0.302 * i, 2.7, -0.33 + s * 0.54),
        V(0.303, 0.046, 1.16),
        c,
        new T.Quaternion().setFromAxisAngle(V(1, 0, 0), side * s * 0.315),
      );
      bar(0.302 * i, 2.44, -0.33 + s * 1.07, 0.301, 0.19 + 0.056 * cos(i * 2), 0.03, c);
    }
  }
  const steam = kind === 'bao' || kind === 'rice' || kind === 'tea' || kind === 'fire';
  if (steam) {
    // Glazed kettle, cups and a charcoal stove.
    turned(
      -0.81,
      0.91,
      0,
      [
        [0.21, 0],
        [0.265, 0.16],
        [0.24, 0.2],
        [0.225, 0.205],
        [0.22, 0.13],
        [0, 0.13],
      ],
      '#502f27',
    );
    for (let j = 0; j < 8; j++)
      l.put(oval, at(-0.81 + 0.17 * sin(j * 2.4), 1.09, 0.17 * cos(j * 2.4)), V(0.064, 0.033, 0.074), '#ff8020');
    turned(
      -0.81,
      1.1,
      0,
      [
        [0.13, 0],
        [0.236, 0.062],
        [0.248, 0.194],
        [0.14, 0.243],
        [0.15, 0.267],
        [0.08, 0.292],
        [0, 0.32],
      ],
      kind === 'tea' ? '#326364' : '#403734',
    );
    b.rod(at(-0.63, 1.18), at(-0.44, 1.37), 0.047, wood);
    const handle = Array.from({ length: 14 }, (_, k) =>
      at(-0.81 + 0.238 * cos((k * PI) / 13), 1.25 + 0.388 * sin((k * PI) / 13)),
    );
    for (let k = 1; k < handle.length; k++) b.rod(handle[k - 1], handle[k], 0.018, bamboo);
    for (let i = 0; i < 3; i++)
      turned(
        -0.26 + i * 0.21,
        0.912,
        0.199,
        [
          [0.044, 0],
          [0.089, 0.11],
          [0.083, 0.12],
          [0.072, 0.069],
          [0, 0.055],
        ],
        '#aedbd3',
      );
  }
  if (kind === 'lamps') {
    for (const k of [-3, -2, 2, 3]) {
      const drop = 0.21 + 0.23 * (1 + cos(1.82 * k));
      b.rod(at(k * 0.314, 2.72), at(k * 0.314, 2.44 - drop), 0.008, edge);
      lamp(b, l, x + k * 0.314, y + 2.4 - drop, z, 0.143);
    }
  }
  if (kind === 'fish') {
    for (let i = 0; i < 6; i++) {
      const u = (i < 3 ? -1 : 1) * (0.58 + (i % 3) * 0.238),
        h = 1.768 + 0.095 * sin(i * 4);
      b.rod(at(u, 2.67), at(u, h + 0.18), 0.008, bamboo);
      b.put(oval, at(u, h), V(0.087, 0.215, 0.067), '#9faeb4');
      b.put(
        new T.ConeGeometry(0.094, 0.138, 5),
        at(u, h + 0.194),
        V(1, 1, 0.55),
        '#516878',
        new T.Quaternion().setFromAxisAngle(V(0, 0, 1), PI),
      );
      b.put(oval, at(u, h - 0.106, 0.058), V(0.014, 0.014, 0.014), '#15172a');
    }
  }
  for (const u of steam ? [0.79] : [-0.79, 0, 0.79]) {
    const high = kind === 'bao' ? 0.36 : 0.16;
    turned(
      u,
      0.911,
      0,
      [
        [0.283, 0],
        [0.335, high],
        [0.306, high],
        [0.292, high - 0.051],
        [0, high - 0.051],
      ],
      bamboo,
    );
    for (let k = 1; k < 5; k++)
      turned(
        u,
        0.91,
        0,
        [
          [0.289 + 0.013 * k, (k * high) / 5],
          [0.29 + 0.013 * k, (k * high) / 5 + 0.013],
        ],
        wood,
      );
    for (let j = 0; j < 12; j++) {
      const r = 0.068 * Math.sqrt(j),
        a = j * 2.4;
      const p = at(u + r * cos(a), 0.91 + high + 0.099 - 0.009 * j, r * sin(a));
      if (kind === 'lotus') {
        b.put(oval, p, V(0.089, 0.098, 0.089), j % 2 ? '#f98a99' : '#ffe2db');
        b.put(oval, p.clone().add(V(0.054, 0.067, 0)), V(0.076, 0.032, 0.033), '#51834b');
      } else if (kind === 'tea') {
        b.put(
          oval,
          p,
          V(0.102, 0.019, 0.046),
          j % 2 ? '#3c6c31' : '#84a243',
          new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a),
        );
      } else if (kind === 'fish') {
        b.put(
          oval,
          p,
          V(0.091, 0.048, 0.056),
          j % 2 ? '#99a8ba' : '#617d85',
          new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a),
        );
      } else
        b.put(
          oval,
          p,
          V(0.084, 0.077, 0.089),
          kind === 'bao' ? '#fff4da' : kind === 'rice' ? '#ecc06d' : kind === 'lamps' ? '#fd6833' : '#a07942',
        );
    }
  }
  const mesh = new T.Mesh(b.bake(), new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }));
  const light = new T.Mesh(l.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
  mesh.name = 'scenic-stall-' + kind;
  mesh.receiveShadow = true;
  group.add(mesh, light);
  return { group, light, x, z, y, steam, mesh };
}
export function scenicStalls() {
  const root = new T.Group(),
    stands = stalls.map(counter);
  for (const stand of stands) root.add(stand.group);
  const g = new T.BufferGeometry(),
    positions = new T.BufferAttribute(new Float32Array(stands.length * 18 * 3), 3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', positions);
  const vapor = new T.Points(
    g,
    new T.PointsMaterial({ size: 0.38, transparent: true, opacity: 0.24, color: '#f8eee5', depthWrite: false }),
  );
  vapor.frustumCulled = false;
  vapor.material.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.a*=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));',
    );
  };
  root.add(vapor);
  function update(t: number, px: number, pz: number) {
    let n = 0;
    for (const { group, light, x, z, y, steam, mesh } of stands) {
      const d = Math.hypot(x - px, z - pz);
      group.visible = d < 125;
      if (!group.visible) continue;
      mesh.castShadow = d < 52;
      light.material.color.setScalar(1.2 + 1.1 * (1 - WATER_U.uDay.value) + 0.09 * sin(t * 5 + x));
      if (!steam || d > 42) continue;
      for (let k = 0; k < 18; k++) {
        const u = (t * 0.59 + k * 0.618 + x + 250) % 1;
        positions.setXYZ(
          n++,
          x - 0.79 + u * (0.22 * sin(t * 2 + u * 5) + 0.097 * cos(k * 4)),
          y + 1.45 + u * 1.06,
          z + 0.078 * sin(k * 12 + u * 5),
        );
      }
    }
    g.setDrawRange(0, n);
    vapor.visible = n > 0;
    if (n) positions.needsUpdate = true;
  }
  return { root, update };
}
