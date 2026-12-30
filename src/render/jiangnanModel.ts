import { craneScene } from './craneModel';
import * as T from 'three';
import { Batch, V } from './landmarkBatch';
import { roof, lamp } from './lanternCourtModel';
import { bridgeCourse, hamlet, fieldRadius, mill, gateX, riverZ } from '../game/jiangnan';
import { groundHeight } from '../game/world';
import { WATER_U, withSnow } from './season';
const { PI, sin, cos } = Math,
  wood = '#62382a',
  clay = '#e8ddbd',
  slate = '#273c44',
  gold = '#dcaa59',
  jade = '#226960';
const ball = new T.SphereGeometry(1, 12, 8);
function village(b: Batch, l: Batch) {
  for (const { x, z, s, w, n } of hamlet) {
    const h = 4 * n,
      front = z - s * 5;
    b.block(x, 0.6 + h / 2, z, 2 * w, h, 10, clay);
    b.block(x, 0.92, z, 2 * w + 0.22, 0.8, 10.2, '#80796c');
    for (let j = 0; j < n; j++) {
      const y = 2.9 + j * 4;
      b.block(x, y + 1.55, front, 2 * w + 0.5, 0.32, 0.6, wood);
      for (let i = -2; i <= 2; i++) {
        const a = x + i * w * 0.38;
        b.block(a - w * 0.18, y - 0.23, front, 0.16, 4, 0.47, wood);
        if (!i && !j) {
          b.block(x, 2.24, front, w * 0.32, 3.3, 0.31, wood);
          continue;
        }
        l.block(a, y, front, w * 0.29, 2, 0.2, '#ffac50');
        for (const k of [-1, 0, 1]) {
          b.block(a + k * w * 0.134, y, front - s * 0.14, 0.08, 2.16, 0.12, wood);
          b.block(a, y + k * 0.98, front - s * 0.14, w * 0.29, 0.1, 0.12, wood);
        }
      }
      if (j) {
        b.block(x, y - 2.12, front - s * 0.62, w * 2, 0.25, 1.55, wood);
        b.block(x, y - 1, front - s * 1.3, 2 * w, 0.15, 0.16, wood);
        for (let i = -w; i <= w; i++) b.block(x + i, y - 1.6, front - s * 1.3, 0.12, 1.24, 0.12, wood);
      }
    }
    for (const k of [-1, 1]) {
      const a = x + k * (w - 1);
      b.rod(V(a, h + 0.5, front - s * 1.1), V(a, h - 0.85, front - s * 1.1), 0.04, wood);
      lamp(b, l, a, h - 0.9, front - s * 1.1, 0.54);
    }
    roof(b, x, h + 0.7, z, w + 0.85, 6.4, 2.55);
  }
  for (const p of bridgeCourse) {
    const height = p.y - p.underside;
    b.block(p.x, p.y - height / 2, p.z, 5.2, height, 1.008, '#8b897d');
    b.block(p.x, p.y - 0.09, p.z, 5.46, 0.18, 0.98, clay);
    for (const s of [-1, 1]) {
      const x = p.x + s * 2.43;
      b.block(x, p.y + 0.48, p.z, 0.22, 1.13, 0.22, clay);
      const slope = (-(p.z - 156) * 7.4) / 256;
      b.rod(V(x, p.y + 1 - slope * 0.5, p.z - 0.51), V(x, p.y + 1 + slope * 0.5, p.z + 0.51), 0.135, clay);
      if (Math.round(p.z) % 4 === 0) lamp(b, l, x, p.y + 1.33, p.z, 0.31);
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = 220 + 27 * i,
      z = i % 2 ? 163 : 149;
    for (let j = -6; j <= 6; j++) {
      const v = j / 6;
      b.block(x + j * 0.62, -1.73 + v * v * 0.7, z, 0.67, 0.61, 2.12 - 0.92 * v * v, wood);
    }
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.43;
      b.rod(V(x - 2.1, -1 + 1.26 * cos(a), z + sin(a)), V(x + 1.2, -1 + 1.26 * cos(a), z + sin(a)), 0.26, slate);
    }
    lamp(b, l, x + 2, -0.75, z, 0.34);
  }
}
function wheel() {
  const b = new Batch();
  for (const z of [-1.2, 1.2]) {
    for (const r of [2.1, 5.87, 6.58]) b.put(new T.TorusGeometry(r, 0.19, 7, 64), V(0, 0, z), V(1, 1, 1), wood);
    for (let i = 0; i < 24; i++) {
      const a = (i * PI) / 12;
      b.rod(V(0, 0, z), V(6.6 * sin(a), 6.6 * cos(a), z), 0.103, wood);
      if (z > 0) b.rod(V(6.22 * sin(a), 6.22 * cos(a), -1.34), V(6.22 * sin(a), 6.22 * cos(a), 1.34), 0.39, '#b37339');
    }
  }
  b.rod(V(0, 0, -6), V(0, 0, 1.7), 0.62, wood);
  b.put(ball, V(0, 0, 1.68), V(0.7, 0.7, 0.19), gold);
  const obj = new T.Mesh(b.bake(), new T.MeshStandardMaterial({ vertexColors: true }));
  obj.position.set(mill.x, mill.y, mill.z);
  return obj;
}
function terraces(b: Batch, l: Batch) {
  const y = groundHeight(440, 156);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const x = 440 + i * 3.4,
        z = 156 + j * 3.4;
      b.rod(V(x, y - 0.6, z), V(x, y + 6, z), 0.27, wood);
      lamp(b, l, x, y + 4.64, z, 0.48);
    }
  roof(b, 440, y + 6, 156, 5.9, 5.9, 3.6);
  // Trace each terrace along the same warped contours as the physics grid.
  for (let step = 0; step < 6; step++)
    for (let row = 0; row < 5; row++) {
      const vertices: number[] = [],
        indices: number[] = [];
      for (let i = 0; i <= 260; i++) {
        const a = (i * 2 * PI) / 260;
        let r = 71 - step * 10 - row * 1.1;
        for (let j = 0; j < 4; j++)
          r += 71 - step * 10 - row * 1.1 - fieldRadius(440 + cos(a) * r, 156 + (sin(a) * r) / 1.04);
        const x = 440 + cos(a) * r,
          z = 156 + (sin(a) * r) / 1.04,
          h = groundHeight(x, z);
        vertices.push(x, h - 0.34, z, x + 0.16 * cos(a), h + 0.56 + 0.13 * sin(i * 11), z + 0.16 * sin(a));
        if (i && Math.abs(z - 156) > 4.8 && Math.abs(vertices[vertices.length - 10] - 156) > 4.8) {
          const k = 2 * i;
          indices.push(k - 2, k - 1, k, k, k - 1, k + 1);
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      b.put(g, V(0, 0, 0), V(1, 1, 1), ['#77862b', '#cbad33', '#eabb43', '#d6912f', '#ffe382'][row]);
    }
}
function dragonGate(b: Batch, l: Batch) {
  const x = gateX,
    z = riverZ,
    rot = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), PI / 2);
  const p = (a: number, r: number, dx = 0) => V(x + dx, 21 + r * cos(a), z + r * sin(a));
  for (const [r, w, c] of [
    [25, 3.2, slate],
    [22, 0.52, gold],
    [28, 0.46, gold],
    [21, 0.16, gold],
  ] as const)
    b.put(new T.TorusGeometry(r, w, 12, 128), V(x, 21, z), V(1, 1, 1), c, rot);
  for (let i = 0; i < 96; i++) {
    const a = (i * PI) / 48;
    if (cos(a) < -0.72) continue;
    b.rod(p(a, 22, -1), p(a, 28, -1), 0.16, gold);
    if (i % 4 === 0) l.put(ball, p(a, 25, -3.3), V(0.43, 0.87, 0.87), '#ffcc65');
  }
  // Bronze dragon relief, sweeping down from the keystone to the eastern jamb.
  const path = Array.from({ length: 90 }, (_, i) => {
    const t = i / 89;
    return p(-0.28 + t * 2.55, 27 + 3 * sin(t * 13), -6 + 4 * sin(t * 15));
  });
  const body = new T.TubeGeometry(new T.CatmullRomCurve3(path), 108, 2.25, 14);
  b.put(body, V(0, 0, 0), V(1, 1, 1), jade);
  for (let i = 1; i < 89; i++) {
    const a = path[i],
      dir = path[i + 1]
        .clone()
        .sub(path[i - 1])
        .normalize();
    const out = V(0, a.y - 21, a.z - z).normalize();
    b.rod(
      a.clone().addScaledVector(out, 1.99),
      a.clone().addScaledVector(out, 3.65).addScaledVector(dir, 1.22),
      0.36,
      gold,
    );
    if (i % 3 === 0)
      b.put(
        new T.TorusGeometry(2.24, 0.075, 5, 20),
        a,
        V(1, 1, 1),
        gold,
        new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir),
      );
  }
  const P = (u: number, v: number, w: number) => path[0].clone().add(V(u, v, w));
  b.put(ball, P(-1, 0, 0), V(4.6, 4, 4.7), jade);
  b.put(ball, P(-4.7, -1, -2), V(4.4, 1.93, 3.3), jade);
  b.put(ball, P(-4.7, -3.68, -2), V(4, 0.74, 3.1), gold);
  for (const s of [-1, 1]) {
    b.put(ball, P(-4.47, 0.84, 2.5 * s), V(0.79, 0.71, 0.85), gold);
    l.put(ball, P(-5.1, 0.84, 2.5 * s), V(0.31, 0.58, 0.53), '#fff18f');
    const horn = [P(0, 2, 3 * s), P(2, 6, 5 * s), P(6, 8, 5.7 * s), P(9, 11, 7 * s)];
    for (let i = 1; i < horn.length; i++) b.rod(horn[i - 1], horn[i], 1 - i * 0.24, gold);
    b.rod(horn[1], P(1, 10, 5 * s), 0.39, gold);
    b.rod(P(-5.4, 1.52, 1.1 * s), P(-3.5, 2.4, 4.5 * s), 0.62, gold);
    const whisker = new T.CatmullRomCurve3([
      P(-8, -1, 2 * s - 2),
      P(-12, 1, 7 * s),
      P(-10, -3, 11 * s),
      P(-5, -5, 15 * s),
      P(-1, -1, 18 * s),
    ]);
    b.put(new T.TubeGeometry(whisker, 28, 0.16, 6), V(0, 0, 0), V(1, 1, 1), gold);
  }
  l.put(ball, P(-10, -6, -3), V(1.8, 1.8, 1.8), '#ffd160');
}
export function eastScene() {
  const root = new T.Group(),
    rotor = wheel();
  const lake = craneScene();
  root.add(lake.root);
  const sections = [village, terraces, dragonGate].map((build, i) => {
    const group = new T.Group(),
      b = new Batch(),
      l = new Batch();
    build(b, l);
    const mesh = new T.Mesh(b.bake(), withSnow(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide })));
    const glow = new T.Mesh(l.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    mesh.name = 'skytrail-east';
    glow.name = 'skytrail-east-glow';
    group.add(mesh, glow);
    if (!i) group.add(rotor);
    root.add(group);
    return { group, mesh, glow };
  });
  function update(t: number, x: number, z: number, camera?: T.Camera) {
    lake.update(t, x, z, camera);
    sections.forEach(({ group, mesh, glow }, i) => {
      const d = Math.hypot(x - [283, 440, 556][i], z - 156);
      group.visible = d < 420;
      mesh.castShadow = d < 195;
      glow.material.color.setScalar(1.1 + 1.9 * (1 - WATER_U.uDay.value));
    });
    rotor.rotation.z = -t * 0.28;
  }
  return { root, update };
}
