import { bullPatrol } from '../game/bullPatrol';
import { groundHeight } from '../game/world';
import { monkeyKing } from './monkeyKings';
import * as T from 'three';
import { arena, audience, kings, shrines } from '../game/celestials';
import { bullKing } from './bullKing';
import { Sculpture, series, gold, bronze, light, ruby, black, ivory } from './royalFigures';
import { V } from './landmarkBatch';
import { duel } from './duel';
const { sin, cos, PI } = Math,
  TAU = 2 * PI,
  stone = '#384253',
  jade = '#17646d';
const rock = new T.DodecahedronGeometry(1, 0);
function site(id: string) {
  const b = new Sculpture(),
    lit = new Sculpture();
  const post = (x: number, z: number, h: number, r: number, c = stone) => {
    b.turned(
      x,
      0,
      z,
      [
        [r * 1.45, 0],
        [r * 1.45, 0.33],
        [r, 0.61],
        [r, h - 0.46],
        [r * 1.28, h - 0.3],
        [r * 1.28, h],
        [0.001, h],
      ],
      c,
    );
    for (const y of [0.49, h - 0.55, h - 0.22]) b.hoop([x, y, z], r * 1.09, 0.06, gold, true);
    lit.oval([x, h + 0.26, z], [r * 0.6, 0.47, r * 0.6], id === 'den' ? '#ff782b' : light);
  };
  if (id === 'throne' || id === 'wind') {
    const wind = id === 'wind',
      base = wind ? '#123345' : '#321720';
    // Low stepped plinth; leave open space around the crown and ears.
    for (let j = 0; j < 3; j++) {
      b.block(0, 0.076 * j - 0.09, 0, 5.5 - 0.31 * j, 0.085, 3.3 - 0.23 * j, stone);
      b.block(0, 0.076 * j - 0.083, -1.65 + 0.115 * j, 5.53 - 0.31 * j, 0.024, 0.052, gold);
    }
    if (!wind) {
      b.block(0, 0.698, 1.378, 3.51, 1.378, 1.49, base);
      b.block(0, 1.32, 1.378, 3.66, 0.195, 1.57, bronze);
      b.block(0, 2.08, 2.1, 3.41, 3.62, 0.52, base);
      for (const s of [-1, 1]) {
        post(s * 1.71, 1.94, 3.64, 0.205, bronze);
        b.block(s * 1.59, 1.72, 1.26, 0.31, 0.58, 1.63, base);
        b.block(s * 1.59, 2.01, 1.26, 0.35, 0.072, 1.67, gold);
      }
    }
    for (const s of [-1, 1]) {
      post(s * 3.31, 1.47, wind ? 2.51 : 2.87, 0.214, base);
      for (let j = 0; j < 3; j++)
        b.line(
          [
            [s * (3.2 + 0.3 * j), 0, 2.2],
            [s * (3.7 + 0.27 * j), 1.77, 2.53],
            [s * (3.61 + 0.61 * j), 4.62 - 0.69 * j, 2.85],
          ],
          0.223,
          stone,
          0.02,
        );
    }
  }
  if (id === 'den') {
    const scale = 2,
      back = 10.55;
    const c = '#631f1a';
    b.block(0, 1.14 * scale, back, 2.2 * scale, 2.3 * scale, 0.54, black);
    b.block(0, 1.24 * scale, back - 0.27, 1.92 * scale, 1.89 * scale, 0.14, c);

    for (const s of [-1, 1]) {
      post(s * 1.15 * scale, back - 0.1, 2.8 * scale, 0.17 * scale, bronze);
      b.line(
        [
          [s * 1.2 * scale, 2.4 * scale, back],
          [s * 1.58 * scale, 2.84 * scale, back],
          [s * 1.72 * scale, 3.51 * scale, back],
        ],
        0.19 * scale,
        gold,
        0.03,
      );
    }
    for (const r of [0.89, 1.04, 1.37]) lit.hoop([0, 2.34 * scale, back - 0.402], scale * r, 0.026, light);
    for (let j = 0; j < 24; j++) {
      const a = (TAU * j) / 24,
        r = 1.2 * scale;
      b.oval(
        [r * sin(a), 2.34 * scale + r * cos(a), back - 0.39],
        [0.072 * scale, 0.17 * scale, 0.076],
        j % 2 ? gold : ivory,
        -a,
      );
    }
  }
  if (id === 'den') {
    b.block(0, -0.08, 0, 23, 0.2, 34, stone);
    for (let j = -5; j <= 5; j++) b.block(j * 2, 0.026, 0, 0.04, 0.034, 34, black);
    for (const s of [-1, 1]) {
      b.block(14 * s, 9, 0, 5.7, 18, 35, black);
      for (let j = 0; j < 19; j++) {
        const z = j * 1.91 - 17,
          h = 14 + 3 * cos(j * 31);
        b.put(rock, V(s * 14.6, h * 0.46, z), V(4, h * 0.79, 3.3), j % 2 ? '#47333a' : '#322731');
        lit.line(
          [
            [s * 10.98, 0.04, z],
            [s * 9, 0.04, z + 0.7],
            [s * (8 + sin(j)), 0.04, z + 1.17],
            [s * 8.6, 0.04, z + 1.9],
          ],
          0.102,
          '#ff5a18',
        );
      }
      for (let j = 0; j < 4; j++) post(s * 7, -13 + j * 7, 5, 0.76, bronze);
      b.line(
        [
          [s * 9, 7, -18],
          [s * 6, 8, -18],
          [s * 4, 10, -18],
          [s * 4.7, 13.2, -18],
        ],
        1.15,
        ivory,
        0.02,
      );
      b.line(
        series(20, (t) => [s * 7, 8 - 2.6 * sin(PI * t), -15 + t * 24]),
        0.075,
        gold,
      );
      for (let j = 0; j < 12; j++)
        lit.hoop([s * 7, 7.65 - 2.6 * sin((PI * j) / 12), -15 + j * 2], 0.31, 0.05, '#ff9932');
    }
    b.block(0, 9, 15, 31, 18, 6, black);
    b.block(0, 16, 0, 31, 8, 34, black);
    for (let j = 0; j < 44; j++) {
      const x = (j % 9) * 4 - 16,
        z = Math.floor(j / 9) * 8 - 15;
      b.put(rock, V(x, 17 + 2 * cos(j * 13), z), V(6, 6 + 4 * sin(j * 21), 7), j % 2 ? '#4a3635' : '#3a3038');
    }
    for (let j = 0; j < 15; j++) b.put(rock, V(j * 2 - 14, 8, 14), V(2.7, 14, 2), stone);
    for (const r of [3.1, 3.45]) lit.hoop([0, 0.05, 7], r, 0.04, '#ff7a2c', true);
  }
  if (id === 'arena' || id === 'void') {
    const gate = id === 'void';
    if (!gate) {
      b.put(new T.CylinderGeometry(13, 13, 0.22, 96), V(0, -0.095, 0), V(1, 1, 1), '#263752');
      for (const r of [1.4, 4, 4.2, 9.5, 11.9, 12.15, 12.9]) lit.hoop([0, 0.044, 0], r, 0.021, gold, true);
      for (let j = 0; j < 48; j++) {
        const a = (j * TAU) / 48;
        b.rod(
          V(10 * sin(a), 0.03, 10 * cos(a)),
          V(11.5 * sin(a), 0.03, 11.5 * cos(a)),
          j % 3 ? 0.048 : 0.093,
          j % 2 ? bronze : gold,
        );
        if (j % 6 === 3) post(14 * sin(a), 14 * cos(a), 6.4, 0.49, j % 12 === 3 ? jade : ruby);
      }
    } else {
      for (const s of [-1, 1]) post(s * 4, 0, 8.5, 0.57, jade);
      for (const r of [3.25, 3.5, 3.98]) lit.hoop([0, 3.29, 0], r, 0.061, light);
      for (let j = 0; j < 32; j++) {
        const a = (TAU * j) / 32;
        b.oval([3.73 * sin(a), 3.29 + 3.73 * cos(a), 0], [0.15, 0.48, 0.21], j % 2 ? gold : jade, -a);
      }
    }
  }
  if (id === 'grove' || id === 'wind') {
    const pink = id === 'grove';
    for (const s of [-1, 1])
      for (let k = 0; k < (pink ? 7 : 2); k++) {
        // Leave a sightline across the eastern clearing where the patrol stops.
        const easternGrove = pink && s === 1;
        const x =
            easternGrove && k === 3 ? 4.5 : s * ((pink ? 7.5 : 8.8) + (k % 2) * (easternGrove ? 3 : 5) + sin(k * 13)),
          z = pink ? k * 4 - 12 : k * 6 - 1;
        b.line(
          [
            [x, 0, z],
            [x + s, 2, z],
            [x, 4, z],
            [x - s, 5.6, z + 1],
          ],
          0.47,
          black,
          0.14,
        );
        for (let j = 0; j < 5; j++) {
          const a = (j * TAU) / 5 + k,
            tx = x + 3 * sin(a),
            tz = z + 3 * cos(a),
            h = 4.55 + sin(k * 5 + j) + (easternGrove && tx > 9 ? 2.65 : 0);
          b.line(
            [
              [x + s * 0.7, 2.4, z],
              [x + 1.8 * sin(a), h - 0.8, z + cos(a)],
              [tx, h, tz],
            ],
            0.21,
            bronze,
            0.14,
          );
          for (let m = 0; m < 8; m++)
            b.put(
              rock,
              V(tx + 1.34 * cos(m * 2.4), h + 0.47 * sin(m), tz + sin(m * 2.4)),
              V(1.37, 0.97, 1.27),
              pink ? ['#d44f78', '#ff94a3', '#ffced0', '#ffb4c2'][m % 4] : m % 2 ? jade : '#164441',
            );
          if (j % 2 === 0) {
            b.rod(V(tx, h, tz), V(tx, h - 2, tz), 0.026, gold);
            lit.oval([tx, h - 2, tz], [0.14, 0.38, 0.14], pink ? ruby : light);
          }
        }
      }
    if (pink) {
      for (const s of [-1, 1]) for (const d of [-1, 1]) post(s * 2.6, 9 + d * 2.6, 4.3, 0.22, ruby);
      b.turned(
        0,
        4.25,
        9,
        [
          [0.01, 0],
          [5, 0],
          [4.9, 0.23],
          [2, 0.99],
          [0.61, 2],
          [0.08, 3.3],
        ],
        jade,
      );
      for (const r of [4.93, 4.7]) b.hoop([0, 4.51, 9], r, 0.078, gold, true);
    }
  }
  if (id === 'blades') {
    for (let j = 0; j < 45; j++) {
      const a = j * 2.4,
        r = 5 + (j % 13),
        x = j === 0 ? 0 : r * sin(a),
        z = j === 0 ? 6 : r * cos(a);
      if (z < 2 && Math.abs(x) < 3) continue;
      const h = j === 0 ? 21 : 3 + (j % 9) * 0.97,
        w = 0.049 * h;
      b.put(rock, V(x, 0.16, z), V(2 * w + 1, 2 * w, 2 * w + 1), stone);
      b.block(x, h * 0.4, z, 1.6 * w, h * 0.81, 0.37 * w, ivory);
      b.block(x, h * 0.4, z, 0.39 * w, h * 0.8, 0.44 * w, jade);
      b.block(x, h * 0.8, z, 5 * w, 0.55 * w, w, gold);
      b.rod(V(x, h * 0.8, z), V(x, h, z), w * 0.37, black);
      lit.oval([x, h, z], [w * 0.52, w * 0.55, w * 0.52], light);
      for (const s of [-1, 1])
        b.line(
          [
            [x, h * 0.8, z],
            [x + s * 2.5 * w, h * 0.806, z],
            [x + s * 3 * w, h * 0.76, z],
          ],
          w * 0.34,
          bronze,
          0.08,
        );
    }
  }
  const node = new T.Group();
  node.name = id;
  node.add(b.mesh(id), lit.mesh(id + '-light', true));
  return node;
}
export function celestialScene() {
  const root = new T.Group();
  const places = [...shrines, { id: 'throne', x: kings[0].x, y: 1, z: kings[0].z }].map((p) => {
    const node = site(p.id);
    node.position.set(p.x, p.y, p.z);
    root.add(node);
    return node;
  });
  const pair = [monkeyKing(false), monkeyKing(true)],
    bull = bullKing();
  const actors = [pair[0], bull, pair[1]];
  for (const actor of actors) root.add(actor.root);
  const showers = places.map((place, i) => {
    const pts = new T.BufferGeometry(),
      xyz = Array.from({ length: 160 }, (_, j) => [
        sin(17 * j) * (2 + (j % 10)),
        j % 9,
        cos(17 * j) * (2 + (j % 10)),
      ]).flat();
    const pos = new T.Float32BufferAttribute(xyz, 3);
    pts.setAttribute('position', pos);
    const mist = new T.Points(
      pts,
      new T.PointsMaterial({
        size: i === 0 ? 0.113 : 0.058,
        color: ['#ffb4d8', '#ff7b19', light, light, gold, '#89deff', gold][i],
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    place.add(mist);
    return { pos, xyz };
  });
  const fight = duel();
  root.add(fight.root);
  function update(t: number, x: number, z: number, ms = Date.now(), bullLineAt = 0) {
    for (const obj of places)
      obj.visible = Math.hypot(obj.position.x - x, obj.position.z - z) < (obj.name === 'throne' ? 75 : 180);
    showers.forEach(({ pos, xyz }, i) => {
      if (!places[i].visible) return;
      for (let j = 0; j < pos.count; j++) {
        const h = (xyz[j * 3 + 1] + t * (0.4 + 0.073 * (j % 7))) % 9;
        pos.setXYZ(j, xyz[j * 3] + 0.63 * sin(t + j), i === 0 ? 9 - h : h, xyz[j * 3 + 2] + 0.47 * cos(t * 1.4 + j));
      }
      pos.needsUpdate = true;
    });
    const a = audience(ms);
    const b = bullPatrol(ms);
    bull.root.visible = Math.hypot(x - b.x, z - b.z) < 155;
    if (bull.root.visible) {
      bull.root.position.set(b.x, groundHeight(b.x, b.z), b.z);
      bull.patrol(b, ms, x, z, bullLineAt, a.fighting);
    }
    const distance = Math.hypot(x - arena.x, z - arena.z);
    fight.root.visible = a.fighting && distance < 130;
    pair.forEach(({ root, pose, request }, index) => {
      const i = index * 2,
        k = kings[i],
        d = Math.hypot(x - k.x, z - k.z);
      if (distance < 155 || d < 150) request();
      root.visible = a.fighting ? fight.root.visible : d < 80;
      if (!root.visible || a.fighting) return;
      root.position.set(k.x, i === 0 ? 1.107 : 24.107, k.z);
      root.rotation.y = PI;
      const sleep = i === 0 ? 1 - T.MathUtils.smoothstep(Math.min(a.sec - 72000, 75600 - a.sec), 0, 2) : 0;
      const angle = Math.atan2(k.x - x, k.z - z);
      const near =
        (1 - sleep) * (1 - T.MathUtils.smoothstep(d, 3, 10)) * T.MathUtils.smoothstep(cos(angle), -0.45, 0.3);
      const look = near * T.MathUtils.clamp(angle, -0.72, 0.72) + 0.05 * sin(t * 0.76);
      pose(t, sleep, 0, 0, 0, 0, look, 0.17 * sin(0.87 * t), 0, 0, near);
    });
    if (fight.root.visible) fight.update(a.duel, pair);
  }
  return { root, update, actors, fight };
}
