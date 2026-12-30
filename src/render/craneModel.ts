import { waterCave } from './waterCaveModel';
import * as T from 'three';
import { lotusX as X, lotusZ as Z, shoreWalk } from '../game/craneLake';
import { Batch, V } from './landmarkBatch';
import { lamp, roof } from './lanternCourtModel';
import { WATER_U, withSnow } from './season';
const { sin, cos, PI } = Math;
const pearl = '#fff0d2',
  jade = '#1c5455',
  bronze = '#915731',
  gold = '#e8aa4d',
  ink = '#19303e',
  red = '#b93622';
const p = (x: number, y: number, z: number) => V(X + x, y, Z + z);
const one = V(1, 1, 1),
  zero = V(0, 0, 0),
  sphere = new T.SphereGeometry(1, 24, 16);
function stroke(b: Batch, c: T.Vector3[], width: number, color: string) {
  b.put(new T.TubeGeometry(new T.CatmullRomCurve3(c), Math.max(10, c.length * 4), width, 8), zero, one, color);
}
// A tapered, fluted blade along a quadratic spine. Used for the lotus and overlapping flight feathers.
function blade(b: Batch, a: T.Vector3, m: T.Vector3, t: T.Vector3, w: number, side: T.Vector3, col: string) {
  const curve = new T.QuadraticBezierCurve3(a, m, t),
    v: number[] = [],
    ids: number[] = [];
  for (let j = 0; j <= 12; j++) {
    const u = j / 12,
      mid = curve.getPoint(u),
      normal = curve.getTangent(u).cross(side).normalize(),
      width = w * (0.015 + sin(PI * u) ** 0.7);
    for (let i = 0; i <= 4; i++) {
      const k = i / 2 - 1,
        q = mid
          .clone()
          .addScaledVector(side, width * k)
          .addScaledVector(normal, width * 0.32 * (1 - k * k));
      const n = v.length / 3;
      v.push(q.x, q.y, q.z);
      if (i && j) ids.push(n - 6, n - 1, n, n - 6, n, n - 5);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  b.put(g, zero, one, col);
}
function statue(b: Batch, l: Batch) {
  b.turned(
    X,
    1,
    Z,
    [
      [0, 0],
      [12, 0],
      [12, 1],
      [11, 1.3],
      [11, 2],
      [8, 2.6],
      [7, 4],
      [9, 4.6],
      [9, 5.1],
      [0, 5.1],
    ],
    jade,
  );
  for (const [r, h] of [
    [12, 1.8],
    [11, 2.8],
    [9, 5.65],
  ])
    b.put(
      new T.TorusGeometry(r, 0.18, 7, 72),
      p(0, h, 0),
      one,
      gold,
      new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI / 2),
    );
  for (let layer = 0; layer < 3; layer++)
    for (let i = 0; i < 16; i++) {
      const a = ((i + layer * 0.5) * PI) / 8,
        at = (r: number, h: number) => p(r * cos(a), h, r * sin(a));
      blade(
        b,
        at(1, 6),
        at(11 - layer, 3 + layer),
        at(14 - layer * 3, 8 + layer * 2.7),
        3.4 - layer * 0.52,
        V(-sin(a), 0, cos(a)),
        ['#b64845', '#fe8465', '#ffd39b'][layer],
      );
    }
  const ring = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), PI / 2);
  for (const r of [25.7, 27, 28.4]) {
    const g = new T.TorusGeometry(r, r === 27 ? 0.67 : 0.13, 9, 150);
    (r === 27 ? b : l).put(g, p(7, 31, 0), one, r === 27 ? gold : '#ffd681', ring);
  }
  for (let i = 0; i < 72; i++) {
    const a = (i * PI) / 36,
      at = (r: number) => p(7, 31 + cos(a) * r, sin(a) * r);
    b.rod(at(27), at(i % 6 === 0 ? 31.4 : 28.5), i % 6 === 0 ? 0.22 : 0.086, gold);
    if (!(i % 6)) l.put(sphere, at(30.1), V(0.5, 0.5, 0.5), '#ffe0a1');
  }
  // The crane balances on one leg, the trailing leg folds back into the tail.
  b.rod(p(0, 6, 0), p(0.35, 15, 0.65), 0.55, bronze);
  b.rod(p(0.35, 15, 0.65), p(0, 24, 0), 0.82, gold);
  b.rod(p(0, 22, -0.5), p(6, 17, -4), 0.66, gold);
  b.rod(p(6, 17, -4), p(12, 22, -6), 0.44, bronze);
  b.put(sphere, p(0, 25, 0), V(7.6, 5, 5.7), pearl);
  for (let i = -4; i <= 4; i++)
    blade(b, p(1, 25, 0), p(8, 23, i), p(14, 15 + Math.abs(i), i * 1.86), 1.76, V(0, 0, 1), ink);
  stroke(b, [p(-3, 26, 0), p(-6, 31, 0), p(-6, 34, 5), p(-6, 38, 7), p(-6, 44, 4)], 1.61, pearl);
  stroke(b, [p(-7.45, 32, 1), p(-7.52, 34, 5), p(-7.52, 38, 7), p(-7.4, 44, 4)], 0.56, ink);
  b.put(sphere, p(-6, 44, 3.5), V(2.13, 2.37, 3.36), pearl);
  b.put(sphere, p(-6, 45.78, 3.53), V(1.73, 0.84, 2.4), red);
  for (const s of [-1, 1]) {
    b.put(sphere, p(-6 + 1.95 * s, 44, 3.36), V(0.33, 0.76, 1.66), ink);
    l.put(sphere, p(-6 + 2.26 * s, 44.14, 2.75), V(0.16, 0.35, 0.36), '#ffe277');
    const arc = (x: number, y: number, z: number) => p(x, y, s * z);
    stroke(b, [arc(0, 27, 1), arc(-1, 30, 10), arc(1, 40, 17), arc(2, 42, 26)], 1.44, pearl);
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      const base = arc(1, 26 + 15 * u, 3 + 18 * u);
      const tip = arc(4 - 6 * u, 20 + 35 * u, 18 + 22 * u + 4 * sin(PI * u));
      const side = V(0, 0.79, -0.61 * s);
      blade(b, base, arc(1, 25 + 13 * u, 15 + 21 * u), tip, 2.36, side, i < 6 ? '#385a64' : ink);
      blade(
        b,
        base.clone().add(V(-1, 0, 0)),
        arc(-2, 25 + 15 * u, 11 + 18 * u),
        arc(-1, 22 + 27 * u, 15 + 18 * u),
        2.16,
        side,
        i % 2 ? pearl : '#e4d3af',
      );
    }
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      blade(
        b,
        arc(-2, 26 + 13 * u, 1 + 16 * u),
        arc(-4, 31 + 10 * u, 7 + 16 * u),
        arc(-3, 25 + 18 * u, 12 + 16 * u),
        1.75,
        V(0, 0.8, -0.6 * s),
        i % 2 ? '#ffdaad' : gold,
      );
    }
  }
  b.put(
    new T.ConeGeometry(1.04, 9.6, 16),
    p(-6, 43, -3.4),
    one,
    gold,
    new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -1.78),
  );
}
export function craneScene() {
  const root = new T.Group(),
    b = new Batch(),
    l = new Batch(),
    walk = new Batch();
  statue(b, l);
  for (const line of shoreWalk) {
    for (const [i, q] of line.entries()) {
      const { x, y, z } = q;
      // Shear the ends of each plank to meet its neighbours on both bends.
      if (i) {
        const a = line[i - 1];
        const plank = new T.BoxGeometry(1, 1, 1);
        const v = plank.getAttribute('position');
        for (let j = 0; j < v.count; j++) {
          const u = v.getX(j) + 0.5;
          v.setXYZ(j, a.x + u, a.y + u * (y - a.y) + 0.56 * (v.getY(j) - 0.5), a.z + u * (z - a.z) + v.getZ(j) * 5.84);
        }
        plank.computeVertexNormals();
        walk.put(plank, zero, one, i % 3 ? '#a36941' : '#955739');
      }
      for (const s of [-1, 1]) {
        const u = z + s * 2.75;
        if (!(i % 4)) {
          walk.rod(V(x, -8, u), V(x, y + 1.42, u), 0.16, red);
          lamp(walk, l, x, y + 1.6, u, 0.31);
        }
        if (i) {
          const last = line[i - 1];
          for (const h of [0.46, 1.05]) walk.rod(V(last.x, last.y + h, last.z + s * 2.75), V(x, y + h, u), 0.105, red);
        }
      }
    }
    const { x, y, z } = line[40];
    for (const i of [-1, 1])
      for (const s of [-1, 1]) {
        const q = line[40 + 2 * i],
          u = q.z + 2.76 * s;
        walk.rod(V(q.x, y, u), V(q.x, y + 5.35, u), 0.18, red);
        lamp(walk, l, q.x, y + 4.24, u, 0.46);
      }
    roof(walk, x, y + 5.3, z, 4.65, 4.3, 3.15);
  }
  // Small rafts of lotus leaves around the shallows.
  const leaf = new T.SphereGeometry(1, 9, 5);
  for (let cluster = 0; cluster < 16; cluster++) {
    const a = cluster * 2.4,
      r = cluster % 2 ? 47 : 79;
    for (let j = 0; j < 17; j++) {
      const dx = r * cos(a) + sin(j * 15) * j * 0.45,
        dz = 0.8 * r * sin(a) + cos(j * 15) * j * 0.39;
      if (Math.abs(dz) < 13) continue;
      const s = 0.58 + 0.25 * sin(3 * j);
      walk.put(leaf, p(dx, -1.91, dz), V(s, 0.11, s), j % 3 ? '#387757' : '#7d9a47');
      if (j % 6 === 0) {
        for (let k = 0; k < 7; k++) {
          const u = (k * 2 * PI) / 7;
          walk.put(leaf, p(dx + 0.21 * cos(u), -1.68, dz + 0.21 * sin(u)), V(0.165, 0.28, 0.165), '#ff90a1');
        }
        l.put(leaf, p(dx, -1.45, dz), V(0.14, 0.11, 0.14), '#ffca55');
      }
    }
  }
  const cave = waterCave();
  root.add(cave.root);
  const mat = withSnow(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.54 }));
  const monument = new T.Mesh(b.bake(), mat),
    deck = new T.Mesh(walk.bake(), mat),
    lights = new T.Mesh(l.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
  for (const m of [monument, deck, lights]) {
    m.name = 'skytrail-lake';
    root.add(m);
  }
  monument.receiveShadow = deck.receiveShadow = true;
  const petals = new T.InstancedMesh(new T.SphereGeometry(1, 6, 4), new T.MeshBasicMaterial({ color: '#ffc88b' }), 170);
  petals.boundingSphere = new T.Sphere(p(0, 0, 0), 106);
  root.add(petals);
  const M = new T.Matrix4();
  function update(t: number, x: number, z: number, camera?: T.Camera) {
    const d = Math.hypot(x - X, z - Z);
    root.visible = d < 420;
    if (!root.visible) return;
    cave.update(t, x, z, camera);
    deck.visible = d < 275;
    petals.visible = deck.castShadow = monument.castShadow = d < 185;
    lights.material.color.setScalar(1.08 + 1.55 * (1 - WATER_U.uDay.value));
    if (!petals.visible) return;
    for (let i = 0; i < petals.count; i++) {
      const a = Math.floor(i / 10) * 2.39996 + 0.15 * sin(i * 67.53) + t * 0.009,
        r = 53 + 17 * sin(i * 7.934) + 5 * cos(i * 39);
      petals.setMatrixAt(
        i,
        M.makeScale(0.29, 0.15, 0.29).setPosition(
          X + cos(a) * r,
          -1.77 + 0.08 * sin(i + t * 2),
          Z + sin(a) * (0.77 * r + 4),
        ),
      );
    }
    petals.instanceMatrix.needsUpdate = true;
  }
  return { root, update };
}
