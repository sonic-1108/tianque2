import * as T from 'three';
import { Batch, V } from './landmarkBatch';
import {
  gardens,
  terraceRails,
  ascent,
  braziers,
  courtX as X,
  courtY as Y,
  halls,
  pillars,
  stars,
  sites,
  orbitAngle,
  type Rite,
} from '../game/lanternCourt';
import { groundHeight } from '../game/world';
import { WATER_U, withSnow } from './season';
import { phoenixShow } from './phoenixShow';

const { sin, cos, PI } = Math;
const tile = '#1a505b',
  jade = '#34918f',
  red = '#a62b1b',
  dark = '#492321',
  gold = '#ebad52',
  ivory = '#dfc9a1';
const sphere = new T.SphereGeometry(1, 12, 8),
  lantern = new T.SphereGeometry(1, 10, 6);
const axis = V(1, 0, 0),
  flat = new T.Quaternion().setFromAxisAngle(axis, PI / 2);
export function roof(b: Batch, x: number, y: number, z: number, w: number, d: number, rise: number) {
  // Four sweeping tiled faces converge on a short horizontal ridge.
  const ridge = Math.max(1, w - d * 0.85);
  for (let side = 0; side < 4; side++) {
    const s = side < 2 ? 1 : -1,
      front = side % 2 === 0;
    const point = (u: number, t: number) => {
      const a = front ? u * (w * (1 - t) + ridge * t) : s * (w * (1 - t) + ridge * t);
      const c = front ? s * d * (1 - t) : u * d * (1 - t);
      return V(x + a, y + rise * (0.24 * t + 0.76 * t * t) + d * 0.185 * u ** 6 * (1 - t) ** 3, z + c);
    };
    const coords: number[] = [],
      indices: number[] = [];
    const n = front ? 32 : 16;
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= 6; j++) {
        const u = (i * 2) / n - 1,
          t = j / 6,
          k = coords.length / 3;
        const p = point(u, t);
        coords.push(p.x, p.y, p.z);
        if (i && j) indices.push(k - 8, k - 1, k, k - 8, k, k - 7);
        if (i && !j) {
          const a = point(u - 2 / n, 0);
          b.rod(a, p, 0.22, tile);
          b.rod(a.add(V(0, -0.19, 0)), p.clone().add(V(0, -0.19, 0)), 0.092, gold);
        }
        if (j && i < n && i % 2 === 0) b.rod(point(u, t - 1 / 6), p, i ? 0.062 : 0.19, i ? jade : gold);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    b.put(g, V(0, 0, 0), V(1, 1, 1), tile);
  }
  b.rod(V(x - ridge, y + rise, z), V(x + ridge, y + rise, z), 0.34, gold);
  for (const s of [-1, 1]) {
    const p = V(x + s * ridge, y + rise, z);
    b.rod(p, p.clone().add(V(s * 0.8, 0.65, 0)), 0.29, gold);
    b.rod(p.clone().add(V(s * 0.8, 0.65, 0)), p.clone().add(V(s * 0.63, 1.5, 0)), 0.17, gold);
  }
}
export function lamp(b: Batch, l: Batch, x: number, y: number, z: number, s: number) {
  l.put(lantern, V(x, y, z), V(s, 0.98 * s, s), '#ff5424');
  b.rod(V(x, y - s * 1.5, z), V(x, y + s * 1.52, z), 0.12 * s, gold);
  for (const k of [-1, 1]) b.rod(V(x, y + k * 0.82 * s, z), V(x, y + k * 0.95 * s, z), 0.56 * s, gold);
}
function palace(b: Batch, l: Batch, { x, z, w, d, h }: (typeof halls)[number]) {
  const n = w > 15 ? 10 : 6;
  for (let i = 0; i < 4; i++)
    b.block(x, Y + 0.16 + i * 0.36, z, 2 * w - i * 0.28, 0.36, 2 * d - i * 0.28, i % 2 ? ivory : '#839396');
  for (let level = 0; level < (w > 15 ? 2 : 1); level++) {
    const u = w - 1.3 - level * 4,
      v = d - 1.3 - level * 2.2,
      base = Y + 1.4 + level * (h + 1.5),
      height = level ? h * 0.62 : h;
    b.block(x, base + height / 2, z, u * 2 - 1, height, 2 * v - 1, dark);
    for (let i = 0; i <= n; i++) {
      const a = x - u + (i * 2 * u) / n;
      for (const s of [-1, 1]) {
        const f = z + s * v;
        b.rod(V(a, base, f), V(a, base + height, f), 0.38, red);
        for (const j of [0.06, 0.78, 0.91])
          b.rod(V(a, base + height * j, f), V(a, base + height * j + 0.24, f), 0.43, gold);
        b.rod(V(a, base + height - 2, f), V(a, base + height, f + s * 2.1), 0.21, jade);
        if (i === n) continue;
        const mid = a + u / n;
        l.block(mid, base + 0.45 * height, f - s * 0.42, (2 * u) / n - 0.62, height * 0.65, 0.12, '#ffa755');
        for (let k = -1; k <= 1; k++) {
          b.block(mid + (k * 0.46 * u) / n, base + 0.45 * height, f - s * 0.27, 0.1, height * 0.65, 0.1, dark);
          b.block(mid, base + (0.45 + k * 0.19) * height, f - s * 0.27, (2 * u) / n, 0.14, 0.1, red);
        }
        if (i % 2 === 0 || level) {
          b.rod(V(a, base + height, f + s * 1.8), V(a, base + height - 2.26, f + s * 1.8), 0.04, gold);
          lamp(b, l, a, base + height - 2.35, f + s * 1.8, 0.61);
        }
      }
    }
    for (let j = 0; j < 4; j++)
      b.block(
        x,
        base + height - 1.6 + 0.45 * j,
        z,
        2 * u + 1 + j * 0.56,
        0.46,
        2 * v + 1 + j * 0.56,
        [red, gold, tile, red][j],
      );
    roof(b, x, base + height + 0.43, z, u + 3.1, v + 3.1, level ? 7 : 5);
  }
}
function court(b: Batch, l: Batch, details: Batch) {
  for (const hall of halls) palace(b, l, hall);
  for (const p of gardens) {
    b.block(p.x, Y + 0.41, p.z, 4.2, 0.82, 4.2, tile);
    b.block(p.x, Y + 0.86, p.z, 4.44, 0.18, 4.44, ivory);
    b.block(p.x, Y + 0.96, p.z, 4, 0.1, 4, dark);
  }
  for (const p of terraceRails) {
    const a = V(p.x - p.hx, Y, p.z - p.hz),
      q = V(p.x + p.hx, Y, p.z + p.hz);
    const count = Math.round(a.distanceTo(q) / 3);
    for (const h of [0.22, 1.05]) b.rod(a.clone().add(V(0, h, 0)), q.clone().add(V(0, h, 0)), 0.16, ivory);
    for (let i = 0; i <= count; i++) {
      const u = a.clone().lerp(q, i / count);
      b.block(u.x, Y + 0.71, u.z, 0.44, 1.42, 0.44, ivory);
      b.put(sphere, u.clone().add(V(0, 1.55, 0)), V(0.32, 0.32, 0.32), i % 3 ? ivory : gold);
      if (i < count)
        for (let j = 1; j <= 3; j++) {
          const v = a.clone().lerp(q, (i + j / 4) / count);
          details.block(v.x, Y + 0.58, v.z, 0.15, 1, 0.15, ivory);
        }
    }
  }
  // Central double doors and the sun seal on the main hall.
  b.block(X, 86.9, 356.72, 7.16, 11, 0.52, red);
  b.block(X, 86.9, 356.38, 0.16, 11, 0.12, gold);
  b.block(X, 92.5, 356.3, 8.28, 0.55, 1.36, gold);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      for (let k = 0; k < 7; k++)
        details.put(sphere, V(X + s * (0.46 + i * 0.65), 82.4 + k * 1.47, 356.38), V(0.102, 0.102, 0.11), gold);
    b.put(new T.TorusGeometry(0.48, 0.085, 6, 28), V(X + s * 0.71, 84.6, 356.25), V(1, 1, 1), gold);
  }
  b.block(X, 101.45, 358.85, 7, 6.18, 0.4, tile);
  for (const r of [1.97, 2.56]) b.put(new T.TorusGeometry(r, 0.127, 8, 48), V(X, 101.45, 358.55), V(1, 1, 1), gold);
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8;
    details.rod(
      V(X + sin(a) * 1.08, 101.45 + cos(a) * 1.08, 358.53),
      V(X + sin(a) * 1.69, 101.45 + cos(a) * 1.69, 358.53),
      0.075,
      gold,
    );
  }
  l.put(sphere, V(X, 101.45, 358.47), V(0.92, 0.92, 0.29), '#ffd56a');

  b.block(X, Y - 0.2, 345, 102, 0.42, 64, '#908782');
  for (let i = -12; i <= 12; i++)
    for (let j = -7; j <= 7; j++)
      details.block(
        X + i * 4,
        Y + 0.022,
        344 + j * 4,
        3.965,
        0.035,
        3.965,
        ['#b1a697', '#beb4a2', '#b7ada2'][(i * i + j * j) % 3],
      );
  for (const s of [-1, 1]) {
    for (const dx of [15, 16, 24, 25, 48]) b.block(X + dx * s, Y + 0.05, 345, 0.26, 0.04, 63, dx % 2 ? gold : tile);
    for (const dx of [26, 27]) b.block(X, Y + 0.05, 342 + dx * s, 96, 0.04, 0.22, dx % 2 ? gold : tile);
  }
  for (const p of pillars) {
    b.rod(V(p.x, Y, p.z), V(p.x, Y + 12, p.z), 0.62, red);
    for (const h of [0.2, 1.4, 8, 10]) b.rod(V(p.x, Y + h - 0.17, p.z), V(p.x, Y + h + 0.18, p.z), 0.74, gold);
  }
  for (const s of [-1, 0, 1]) {
    const x = X + s * 10.5,
      h = Y + (s ? 10 : 13),
      w = s ? 4.6 : 8.7;
    b.block(x, h - 1.6, 311, w * 1.87, 2.9, 1.35, red);
    b.block(x, h - 1.45, 311, w * 1.88, 1.6, 1.43, tile);
    for (let j = -2; j <= 2; j++) l.put(sphere, V(x + j * w * 0.32, h - 1.5, 310.21), V(0.39, 0.39, 0.15), '#ffda7b');
    roof(b, x, h, 311, w, 3.45, 2.65);
    for (const k of [-1, 1]) lamp(b, l, x + w * 0.7 * k, h - 3.9, 311, 0.83);
  }
  // Strings of festival lanterns staggered along the two processional avenues.
  for (const s of [-1, 1]) {
    const knots = [
      V(X + s * 14, 89, 311),
      ...braziers.filter((p) => (p.x - X) * s > 0).map((p) => V(p.x, 87, p.z)),
      V(X + s * 18, 91, 357),
    ];
    for (let j = 1; j < knots.length; j++) {
      const at = (t: number) =>
        knots[j - 1]
          .clone()
          .lerp(knots[j], t)
          .add(V(0, -1.3 * 4 * t * (1 - t), 0));
      for (let k = 0; k < 6; k++) {
        const p = at(k / 6);
        details.rod(p, at((k + 1) / 6), 0.032, dark);
        if (k % 2) lamp(details, l, p.x, p.y - 0.61, p.z, 0.43);
      }
    }
  }
  for (const { x, z } of braziers) {
    b.rod(V(x, Y, z), V(x, Y + 7.6, z), 0.19, red);
    for (let i = 0; i < 3; i++)
      b.block(x, Y + i * 0.38 + 0.21, z, 1.45 - i * 0.28, 0.42, 1.45 - i * 0.28, i === 2 ? gold : tile);
    lamp(b, l, x, Y + 7.3, z, 0.67);
  }
  for (const line of ascent)
    for (let j = 1; j < line.length; j++) {
      const [a, c] = line[j - 1],
        [x, z] = line[j],
        len = Math.hypot(x - a, z - c);
      for (let k = 0; k < 3; k++)
        for (const s of [-1, 1]) {
          const u = a + ((x - a) * k) / 3 + (s * 3.8 * (z - c)) / len,
            v = c + ((z - c) * k) / 3 - (s * 3.8 * (x - a)) / len,
            h = groundHeight(u, v);
          b.rod(V(u, h - 0.62, v), V(u, h + 1.84, v), 0.12, red);
          lamp(b, l, u, h + 2, v, 0.4);
        }
    }
  // Three lacquered war drums, studded hides and brass hoops.
  for (const i of [-1, 0, 1]) {
    const x = -216 + i * 4.25,
      y = Y + (i ? 2.5 : 3.52),
      z = 334,
      r = i ? 1.63 : 2.45;
    for (const s of [-1, 1]) {
      b.rod(V(x + r * 0.64 * s, Y, z), V(x + r * 0.64 * s, y, z), 0.23, dark);
      b.block(x + r * 0.64 * s, Y + 0.21, z, 0.82, 0.42, 2.8, red);
    }
    const body = new T.LatheGeometry(
      [
        [-1.1, 0.96],
        [-0.84, 1],
        [0, 1.06],
        [0.84, 1],
        [1.1, 0.96],
      ].map(([h, k]) => new T.Vector2(r * k, h)),
      48,
    );
    b.put(body, V(x, y, z), V(1, 1, 1), red, flat);
    for (const s of [-1, 1]) {
      b.put(new T.CylinderGeometry(r, r, 0.11, 48), V(x, y, z + 1.135 * s), V(1, 1, 1), ivory, flat);
      for (const d of [0.3, 0.85])
        b.put(new T.TorusGeometry(r * (d < 0.5 ? 1.05 : 1), 0.05, 5, 48), V(x, y, z + s * d), V(1, 1, 1), gold);
      b.put(new T.TorusGeometry(r * 0.89, 0.105, 6, 48), V(x, y, z + s * 1.2), V(1, 1, 1), gold);
      b.put(sphere, V(x, y, z + s * 1.2), V(r * 0.41, r * 0.41, 0.05), red);
      for (let k = 0; k < 22; k++)
        details.put(
          sphere,
          V(x + r * 0.76 * sin((k * PI) / 11), y + r * 0.76 * cos((k * PI) / 11), z + s * 1.2),
          V(0.085, 0.085, 0.08),
          dark,
        );
    }
  }
  b.turned(
    -136,
    Y,
    335,
    [
      [5, 0],
      [5, 0.42],
      [4, 0.46],
      [3, 1.53],
      [3, 1.9],
      [1.8, 2.05],
      [1, 3.7],
      [0, 3.9],
    ],
    tile,
  );
  for (const r of [12.5, 13, 14.5, 14.9])
    b.put(new T.TorusGeometry(r, 0.07, 5, 96), V(X, Y + 0.1, 335), V(1, 1, 1), r < 14 ? gold : tile, flat);
  for (let i = 0; i < 72; i++) {
    const a = (i * PI) / 36,
      p = (r: number) => V(X + sin(a) * r, Y + 0.1, 335 + cos(a) * r);
    details.rod(p(13.1), p(i % 3 ? 13.65 : 14.35), 0.065, gold);
  }
  for (const [i, p] of stars.entries()) {
    const q = stars[i === 6 ? 3 : i + 1];
    b.rod(V(p.x, Y + 0.13, p.z), V(q.x, Y + 0.13, q.z), 0.11, tile);
    b.put(new T.TorusGeometry(1.42, 0.12, 6, 30), V(p.x, Y + 0.14, p.z), V(1, 1, 1), gold, flat);
  }
}

export function lanternCourt() {
  const root = new T.Group(),
    b = new Batch(),
    l = new Batch(),
    detail = new Batch();
  court(b, l, detail);
  const mat = withSnow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.69, side: T.DoubleSide }));
  const keep = new T.Mesh(b.bake(), mat),
    trim = new T.Mesh(detail.bake(), mat);
  const lights = new T.Mesh(l.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
  keep.name = 'skytrail-palace';
  trim.name = 'skytrail-carvings';
  lights.name = 'skytrail-court-lights';
  keep.receiveShadow = trim.receiveShadow = true;
  root.add(keep, trim, lights);
  const rings = Array.from({ length: 3 }, (_, i) => {
    const ring = new T.Mesh(
      new T.TorusGeometry(5.5 - i * 0.97, 0.19, 8, 80),
      new T.MeshStandardMaterial({ color: gold, metalness: 0.32, roughness: 0.32 }),
    );
    ring.position.set(-136, 87.6, 335);
    const stones = new Batch();
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6,
        r = 5.5 - i * 0.97;
      stones.put(sphere, V(sin(a) * r, cos(a) * r, 0), V(0.31, 0.31, 0.31), k === 0 ? '#faf4ac' : '#62f3e1');
    }
    const gems = new T.Mesh(stones.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
    gems.name = 'skytrail-gems';
    ring.add(gems);
    root.add(ring);
    return ring;
  });
  const sun = new T.Mesh(sphere, new T.MeshBasicMaterial({ color: '#ffb73d' }));
  sun.position.set(-136, 87.6, 335);
  root.add(sun);
  const markers = new T.InstancedMesh(sphere, new T.MeshBasicMaterial(), stars.length + sites.length);
  markers.boundingSphere = new T.Sphere(V(X, 83, 335), 58);
  root.add(markers);
  const show = phoenixShow();
  root.add(show.root);
  const m = new T.Matrix4(),
    color = new T.Color();
  function update(t: number, near: boolean, rite: Rite | null, seals: number, elapsed: number) {
    trim.visible = keep.castShadow = markers.visible = near;
    lights.material.color.setScalar(
      (1.2 + 1.6 * (1 - WATER_U.uDay.value)) * (rite?.site === 0 && rite.flash > 0 ? 1 + 3 * rite.flash : 1),
    );
    show.update(elapsed);
    rings.forEach((r, i) => {
      r.rotation.set(
        i === 1 ? 0.74 : 0,
        i === 2 ? 1.12 : 0.18 * sin(t * 0.42 + i),
        rite?.site === 1
          ? i < rite.hits
            ? 0
            : i === rite.hits
              ? -orbitAngle(rite)
              : t * 0.35 + i
          : t * (i % 2 ? 0.43 : -0.35) + i,
      );
      r.material.color.set(rite?.site === 1 && i < rite.hits ? '#5bffd6' : gold);
    });
    sun.scale.setScalar(1.4 + 0.13 * sin(t * 2));
    if (!near) return;
    let n = 0;
    function mark(x: number, y: number, z: number, w: number, h: number, c: string) {
      markers.setMatrixAt(n, m.makeScale(w, h, w).setPosition(x, y, z));
      markers.setColorAt(n++, color.set(c));
    }
    for (const [i, p] of stars.entries()) {
      const next = rite?.site === 2 && rite.hits === i,
        on = rite?.site === 2 ? rite.hits > i : seals & 4;
      mark(p.x, Y + 0.17, p.z, 1.21, 0.09, next ? '#fff584' : on ? '#49ffda' : '#427785');
      if (next) mark(p.x, Y + 1.1 + 0.3 * sin(4 * t), p.z, 0.42, 0.8, '#fff184');
    }
    for (const [i, p] of sites.entries()) {
      if (rite?.site === i) continue;
      mark(p.x, Y + 1.85 + 0.28 * sin(2 * t + i), p.z, 0.28, 0.56, seals & (1 << i) ? '#62ffe7' : '#ffce57');
    }
    markers.count = n;
    markers.instanceMatrix.needsUpdate = true;
    markers.instanceColor!.needsUpdate = true;
  }
  return { root, update };
}
