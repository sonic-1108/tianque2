import * as T from 'three';
import { Forge, series, type Pt } from './royalFigures';

const { sin, cos, PI } = Math;

// Two quadrature poses encode a travelling wave. All gold seams share the
// membrane's deformation field so the ornaments stay sewn to the silk.
function rig(mesh: T.Mesh) {
  const g = mesh.geometry,
    base = g.attributes.position;
  g.morphTargetsRelative = true;
  for (const phase of [0, PI / 2]) {
    const pos = base.clone();
    for (let i = 0; i < base.count; i++) {
      const x = base.getX(i),
        z = base.getZ(i),
        u = Math.min(1, Math.abs(x) / 10);
      const tail = Math.max(0, -z - 3.5) / 12;
      const wave = phase - 2.2 * u + 0.19 * z;
      pos.setXYZ(
        i,
        2 * tail ** 1.4 * cos(phase - 5 * tail) - 0.032 * x * u,
        3.6 * u ** 1.63 * cos(wave) + tail * 1.25 * sin(phase - 4 * tail),
        0,
      );
    }
    (g.morphAttributes.position ??= []).push(pos);
    // Rotate the silk surface normals with the swept wings as well.
    if (mesh.material instanceof T.MeshStandardMaterial) {
      const normals = g.attributes.normal.clone();
      const posed = base.clone();
      for (let k = 0; k < base.count; k++) {
        posed.setXYZ(k, base.getX(k) + pos.getX(k), base.getY(k) + pos.getY(k), base.getZ(k) + pos.getZ(k));
      }
      const shape = new T.BufferGeometry().setAttribute('position', posed).setIndex(g.index);
      shape.computeVertexNormals();
      const n = shape.attributes.normal;
      for (let k = 0; k < n.count; k++)
        normals.setXYZ(k, n.getX(k) - normals.getX(k), n.getY(k) - normals.getY(k), n.getZ(k) - normals.getZ(k));
      (g.morphAttributes.normal ??= []).push(normals);
    }
  }
  mesh.updateMorphTargets();
  g.computeBoundingSphere();
}

export function paperRay() {
  const root = new T.Group(),
    silk = new Forge(),
    lit = new Forge();
  const brass = '#ac5725',
    gold = '#ffbc58',
    cream = '#ffe7a3',
    ink = '#382438';
  for (const side of [-1, 1]) {
    // A rounded leading edge, swept tips, scalloped trailing edge and full belly.
    function wing(u: number, v: number, bottom = false): Pt {
      const chord = 1 - u,
        fullness = sin(PI * v) * chord;
      return [
        side * (0.12 + 10.15 * u),
        0.67 * sin(PI * u * 1.5) + fullness * (bottom ? -1.14 : 0.84) + 0.11 * sin(PI * v * 7) * chord,
        4.5 - 5.65 * u ** 1.63 - (8.5 + 0.45 * sin(PI * u * 6)) * v * chord ** 0.83,
      ];
    }
    for (const belly of [true, false]) {
      for (let j = 0; j < 7; j++) {
        const patch = (u: number, v: number) => wing(u, (j + v) / 7, belly);
        silk.sheet(
          24,
          3,
          patch,
          (belly ? ['#da4521', '#f27b2e', '#b62719'] : ['#84202b', '#bb2d19', '#a21c20'])[j % 3],
        );
        if (j > 0)
          lit.line(
            series(19, (u) => patch(u, 0)),
            0.034,
            gold,
            0.25,
            19,
          );
      }
      for (const at of [0.29, 0.57, 0.81]) {
        const border = (u: number, v: number) => wing(at + 0.043 * sin(5 * PI * v) + 0.025 * u, v, belly);
        silk.sheet(2, 30, border, ink);
        lit.line(
          series(30, (v) => border(0, v)),
          0.043,
          cream,
          0.58,
          31,
        );
      }
    }
    for (const v of [0, 1])
      lit.line(
        series(27, (u) => wing(u, v)),
        0.11,
        gold,
        0.46,
        30,
      );
    for (let j = 0; j < 5; j++) {
      const [x, y, z] = wing(0.19 + j * 0.144, 1);
      silk.blade(
        [x, y, z],
        [x + side * 0.34, y - 0.18, z - 0.94],
        [x + side * 0.48, y - 0.8, z - 2.8 + j * 0.35],
        0.24,
        '#c23120',
      );
      lit.line(
        [
          [x, y, z],
          [x + side * 0.34, y - 0.18, z - 0.94],
          [x + side * 0.48, y - 0.8, z - 2.8 + j * 0.35],
        ],
        0.043,
        gold,
        0.19,
        7,
      );
    }
    silk.oval([side * 1.33, 0, 3.52], [0.81, 0.79, 0.95], brass);
    lit.oval([side * 1.51, -0.21, 4.02], [0.55, 0.53, 0.53], cream);
    silk.oval([side * 1.65, -0.27, 4.32], [0.33, 0.35, 0.38], ink);
    lit.oval([side * 1.74, -0.18, 4.64], [0.11, 0.1, 0.09], '#f3ffff');
    const horn: Pt[] = [
      [side * 1.17, -0.21, 3.46],
      [side * 2.39, -0.45, 4.9],
      [side * 2.45, 0.1, 6.17],
      [side * 1.67, 1.05, 6.82],
    ];
    silk.line(horn, 0.57, '#9d281e', 0.06, 18);
    lit.line(
      horn.map(([x, y, z]) => [x, y - (0.34 * (6.82 - z)) / 3, z] as Pt),
      0.26,
      gold,
      0.05,
      18,
    );
    for (let j = 0; j < 5; j++)
      silk.line(
        [
          [side * 0.38, -1.35, 2.1 - j * 0.56],
          [side * 1.2, -1, 1.72 - j * 0.56],
          [side * 2, -0.89, 1.73 - j * 0.5],
        ],
        0.093,
        ink,
        0.16,
        8,
      );
  }
  silk.oval([0, 0, 0.37], [2.12, 1.43, 4.45], '#bc3916');
  lit.oval([0, -0.1, 4.47], [0.59, 0.47, 0.55], gold);
  const tail = (t: number): Pt => [0.59 * sin(t * 6), -0.78 * t, -3 - 12 * t];
  silk.line(series(32, tail), 0.41, '#ac1c28', 0.08, 36);
  for (const s of [-1, 1]) {
    lit.line(
      series(32, (t) => {
        const [x, y, z] = tail(t);
        return [x + s * 0.18 * (1 - t), y - 0.32 * (1 - t), z];
      }),
      0.13,
      gold,
      0.28,
      34,
    );
    const [x, y, z] = tail(0.83);
    silk.blade([x, y, z], [x + s * 1.22, y + 1, z - 1], [x + s * 0.9, y - 1, z - 3.4], 0.37, '#f15a27');
  }
  const meshes = [silk.mesh('绛绡灯鳐'), lit.mesh('灯鳐金骨', true)];
  meshes.forEach(rig);
  root.add(...meshes);
  return {
    root,
    swim(t: number) {
      const a = t * 0.32;
      root.position.set(8 * sin(a), 13 + 1.42 * cos(t * 0.58), 6 * cos(a));
      root.rotation.set(0.17 * sin(t * 0.58), Math.atan2(8 * cos(a), -6 * sin(a)), 0.21 + 0.12 * cos(a), 'YXZ');
      for (const mesh of meshes) {
        const w = mesh.morphTargetInfluences!;
        w[0] = sin(t * 1.94);
        w[1] = -cos(t * 1.94);
      }
    },
  };
}
