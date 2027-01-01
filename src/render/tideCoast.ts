import * as T from 'three';
import { coast } from '../game/tideData';
import { Forge, series, type Pt } from './royalFigures';
import { V } from './landmarkBatch';

const { sin, cos, PI } = Math,
  tau = 2 * PI;
const ochre = '#bd7640',
  gold = '#ffcf75',
  tile = '#122e40',
  red = '#862826',
  ivory = '#dbc595';
const lantern = new T.SphereGeometry(1, 10, 7),
  rock = new T.DodecahedronGeometry(1);
function roof(b: Forge, l: Forge, x: number, y: number, z: number, r: number) {
  for (let j = 0; j < 6; j++) {
    const pt = (u: number, v: number): Pt => {
      const a = (tau * (j + u)) / 6,
        d = r * (1 - 0.92 * v);
      return [x + d * sin(a), y + r * (0.61 * v * v + 0.21 * (2 * u - 1) ** 4 * (1 - v)), z + d * cos(a)];
    };
    b.sheet(10, 6, pt, j % 2 ? tile : '#234354');
    l.line(
      series(12, (u) => pt(u, 0)),
      0.063,
      gold,
      1,
      14,
    );
    b.line(
      series(7, (v) => pt(0, v)),
      0.11,
      ochre,
      1,
      9,
    );
    const [px, py, pz] = pt(0, 0);
    b.rod(V(px, py, pz), V(px, py - 1.45, pz), 0.029, red);
    l.put(lantern, V(px, py - 0.84, pz), V(0.28, 0.46, 0.28), '#ff8435');
  }
}
function tower(b: Forge, l: Forge, x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const r = 4.9 - 0.44 * i,
      y = 4.7 * i;
    b.block(x, y + 1.9, z, r * 1.12, 4.9, r * 1.12, red);
    l.block(x, y + 2.52, z, r * 1.14, 1.63, r * 1.14, '#ffba5e');
    for (const a of [-1, 1])
      for (let k = -2; k <= 2; k++) {
        b.block(x + a * r * 0.58, y + 2.3, z + k * r * 0.28, 0.23, 4.9, 0.22, tile);
        b.block(x + k * r * 0.28, y + 2.3, z + a * r * 0.58, 0.22, 4.9, 0.23, tile);
      }
    roof(b, l, x, y + 4.05, z, r);
  }
}
function paperRay() {
  const ray = new T.Group(),
    b = new Forge(),
    l = new Forge();
  for (const side of [-1, 1]) {
    const p = (u: number, v: number): Pt => [
      side * (0.42 + 9 * u),
      1.1 * sin(u * 5) - 0.81 * sin(PI * v) * (1 - u),
      -3 + u * 5.6 + v * (1 - u) ** 1.34 * 8,
    ];
    b.sheet(24, 14, p, '#ad2629');
    for (let i = 0; i <= 7; i++)
      l.line(
        series(21, (u) => p(u, i / 7)),
        i === 0 || i === 7 ? 0.108 : 0.049,
        i % 2 ? '#ffaa30' : '#ffe596',
        0.4,
        24,
      );
    for (let j = 0; j < 3; j++) {
      const x = 0.17 + 0.19 * j;
      l.line(
        series(20, (v) => p(x + 0.036 * sin(PI * v * 5), v)),
        0.062,
        '#ffdf8e',
        1,
        22,
      );
    }
    l.oval([side * 0.6, 0, 3.1], [0.33, 0.34, 0.39], gold);
    b.line(
      [
        [side * 0.47, 0, 3],
        [side * 1.9, -0.45, 4.3],
        [side * 1.62, 0.32, 5.6],
      ],
      0.36,
      red,
      0.025,
    );
  }
  b.oval([0, 0, 0], [0.89, 1, 4.2], '#d44120');
  l.line(
    series(30, (u) => [1.34 * sin(u * 7), -1.7 * u, -3 - u * 12]),
    0.24,
    gold,
    0.06,
  );
  ray.add(b.mesh('灯鳐'), l.mesh('灯骨', true));
  return ray;
}
function ribs(b: Forge, l: Forge) {
  // The spine spans the clearing. The ribs open along the walking lane.
  for (let j = 0; j < 10; j++) {
    const z = j * 4.16 - 14,
      h = 9 + 8 * sin((PI * (j + 1)) / 12),
      w = 12 + 0.43 * h;
    b.put(rock, V(0, h + 1, z), V(1.56, 1.78, 2.52), ivory);
    for (const s of [-1, 1]) {
      const p = (u: number): Pt => [s * w * sin(u * 1.91), h * cos(u * 1.65), z + u * 2.7];
      b.line(series(11, p), 1.08, ivory, 0.19, 23);
      l.line(
        series(11, (u) => {
          const [x, y, z] = p(u);
          return [x, y, z - (1 - 0.81 * u) * 1.055];
        }),
        0.057,
        '#83fff6',
        0.39,
        15,
      );
      b.line(
        [
          [0, h + 0.3, z],
          [s * 3, h + 2, z],
          [s * 5, h + 5, z - 0.8],
        ],
        0.67,
        '#b2aa96',
        0.04,
      );
      if (j % 2 === 0) {
        const [xx, yy, zz] = p(0.46);
        b.rod(V(xx, yy, zz), V(xx, yy - 4, zz), 0.052, tile);
        l.put(new T.OctahedronGeometry(0.71), V(xx, yy - 4, zz), V(0.66, 1.88, 0.66), '#4afde4');
      }
    }
  }
  for (const s of [-1, 1]) {
    b.line(
      [
        [s * 2, 11, 24],
        [s * 9, 8, 26],
        [s * 10, 3, 23],
        [s * 2, 0.7, 21],
      ],
      2.1,
      ivory,
      0.35,
    );
    b.line(
      [
        [s * 8, 6, 26],
        [s * 15, 10, 27],
        [s * 18, 17, 31],
      ],
      1.81,
      ivory,
      0.04,
    );
    l.oval([s * 6.26, 9, 24], [1.26, 1.48, 1.52], '#47ede1');
  }
}
function bell(b: Forge, l: Forge) {
  for (const s of [-1, 1]) {
    tower(b, l, s * 22, 16, 5);
    b.turned(
      s * 10,
      0,
      22,
      [
        [2, -1],
        [2, 2],
        [1.3, 3],
        [1.3, 21],
        [2, 22],
      ],
      red,
    );
    for (const y of [2, 4, 18, 20]) b.hoop([s * 10, y, 22], 1.52, 0.17, gold, true);
  }
  b.block(0, 21, 22, 28, 1.8, 3.6, tile);
  roof(b, l, 0, 22, 22, 16);
  b.turned(
    0,
    0,
    22,
    [
      [5.9, 6],
      [6, 6.61],
      [5.3, 7.2],
      [4.3, 10],
      [4, 15],
      [3.2, 16.4],
      [1.1, 17.4],
      [0.99, 21],
    ],
    '#6b4935',
  );
  for (const y of [6.3, 7.15, 10, 14.6, 15.2]) {
    l.hoop([0, y, 22], y < 7 ? 6 : y < 8 ? 5.44 : y === 10 ? 4.36 : 4.09, 0.103, gold, true);
  }
  for (let i = 0; i < 16; i++) {
    const a = (tau * i) / 16;
    l.line(
      series(16, (u) => {
        const k = a + 0.155 * sin(tau * u);
        return [4.3 * sin(k), 10 + 4.65 * u, 22 + 4.3 * cos(k)];
      }),
      0.066,
      '#ffd583',
      1,
      18,
    );
  }
  b.oval([0, 5.1, 22], [1.03, 1.76, 1.03], gold);
  for (let j = 0; j < 3; j++) l.hoop([0, 12, 25], 10.1 + j * 0.41, 0.068, j === 1 ? '#ffcc60' : '#e296ff');
}
function sceneAt(i: number) {
  const c = coast[i],
    root = new T.Group(),
    b = new Forge(),
    l = new Forge();
  root.position.set(c.x, c.y, c.z);
  root.name = c.name;
  const ray = i === 0 ? paperRay() : null;
  if (ray) {
    root.add(ray);
    for (const s of [-1, 1]) {
      tower(b, l, s * 22, -8, 2);
      tower(b, l, s * 22, 10, 3);
      for (let k = 0; k < 3; k++) {
        const z = -14 + 14 * k;
        const rope = (u: number): Pt => [s * (17 + sin(PI * u) * 3), 9 - 2 * sin(u * PI), z + u * 14];
        b.line(series(18, rope), 0.055, ochre);
        for (let j = 0; j < 8; j++) {
          const [x, y, z] = rope((j + 0.5) / 8);
          l.put(lantern, V(x, y - 0.6, z), V(0.48, 0.66, 0.48), j % 2 ? '#ff592b' : gold);
        }
      }
    }
  } else if (i === 1) ribs(b, l);
  else bell(b, l);
  // Broken coastal stacks and a fan of coloured crystal blades along the water.
  for (let j = 0; j < 33; j++) {
    const a = (j - 16) * 0.119,
      r = 31 + 3 * sin(j * 11),
      h = 3 + 4 * sin(j * 3.98) ** 2;
    const x = r * sin(a),
      z = r * cos(a);
    b.put(rock, V(x, -3, z), V(3.4, h + 2, 3.7), j % 2 ? '#33495a' : '#495462');
    for (let k = -1; k < 2; k++)
      l.put(
        new T.OctahedronGeometry(),
        V(x + k, h - 1, z),
        V(0.31, 1.62 + 0.8 * cos(j * 2 + k), 0.38),
        c.color,
        new T.Quaternion().setFromAxisAngle(V(0, 0, 1), k * 0.45),
      );
  }
  const slate = i === 0 ? '#5a3028' : i === 1 ? '#19404e' : '#34254a';
  b.turned(
    0,
    0,
    0,
    [
      [16.2, -0.47],
      [16.2, 0.025],
      [0.001, 0.025],
    ],
    slate,
  );
  for (const r of [3.9, 4.31, 13.7, 14.2, 16]) l.hoop([0, 0.052, 0], r, 0.042, c.color, true);
  for (let j = 0; j < 32; j++) {
    const a = (tau * j) / 32;
    for (const s of [-1, 1])
      l.sheet(
        16,
        1,
        (u, v) => {
          const r = 14.4 + 1.48 * u,
            d = a + s * (0.076 * sin(u * PI) + v * 0.004);
          return [r * sin(d), 0.068, r * cos(d)];
        },
        gold,
      );
    b.sheet(
      2,
      1,
      (u, v) => {
        const r = 4.5 + v * 9.1,
          d = a + (u - 0.5) * 0.004;
        return [r * sin(d), 0.038, r * cos(d)];
      },
      ochre,
    );
  }
  const signs: T.Sprite[] = [];
  function medallion(text: string, parent: T.Group, height: number) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.fillStyle = '#142232e6';
    g.strokeStyle = '#ffdf91';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(64, 64, 58, 0, tau);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff1bc';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 78px "Songti SC","SimSun",serif';
    g.fillText(text, 64, 67);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const mark = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, fog: false }));
    mark.position.y = height;
    mark.scale.setScalar(1.7);
    parent.add(mark);
    signs.push(mark);
    return mark;
  }
  const keeper = medallion('!', root, 3.6);
  if (keeper) {
    keeper.position.z = -21;
    keeper.scale.setScalar(1.03);
  }
  const lamps = c.pads.map(([x, z], k) => {
    const pad = new T.Group();
    pad.position.set(x, 0.12, z);
    const hoop = new T.Mesh(new T.TorusGeometry(1.92, 0.11, 6, 42), new T.MeshBasicMaterial());
    hoop.rotation.x = PI / 2;
    const fire = new T.Mesh(new T.OctahedronGeometry(0.53), hoop.material);
    fire.scale.y = 1.7;
    pad.add(hoop, fire);
    root.add(pad);
    return { pad, fire, k, label: medallion(c.signs[k], pad, 4.95) };
  });
  root.add(b.mesh(c.name + '景'), l.mesh(c.name + '灯火', true));
  function update(t: number, x: number, z: number, stage: number, mask: number) {
    root.visible = Math.hypot(x - c.x, z - c.z) < 158;
    if (!root.visible) return;
    if (ray) {
      ray.position.set(8 * sin(t * 0.25), 12.2 + 1.84 * cos(t * 0.58), 7 * cos(t * 0.25));
      ray.rotation.set(0.11 * sin(t * 0.76), -t * 0.25 - PI / 2, 0.21 * cos(t * 0.71));
    }
    const active = stage === 4 * i + 1;
    if (keeper) {
      keeper.visible = stage === 4 * i || stage === 4 * i + 3;
      keeper.position.y = 3.55 + 0.1 * sin(t * 2);
    }
    for (const { pad, fire, k, label } of lamps) {
      if (label) label.visible = active;
      pad.visible = stage <= 4 * i + 1;
      const on = !!(mask & (1 << k)),
        next = i === 1 && mask === (1 << k) - 1;
      fire.material.color.set(active ? (next ? '#fff2a8' : on ? c.color : '#778498') : '#75624d');
      fire.visible = active;
      fire.rotation.y = t * 1.45 + k;
      fire.position.y = (on ? 2.8 : next ? 2.2 : 1.03) + 0.21 * sin(t * 2.8 + k);
      fire.scale.setScalar(on || next ? 1.25 : 0.5);
      fire.scale.y *= 1.66;
    }
  }
  return {
    root,
    update,
    dispose() {
      for (const sprite of signs) sprite.material.map?.dispose();
    },
  };
}
export function tideCoast() {
  const sites = coast.map((_, i) => sceneAt(i));
  const root = new T.Group();
  root.add(...sites.map((s) => s.root));
  return { root, sites };
}
