// 云渡古道 · suspension bridge, mountain passes and the five-storey beacon.
import * as T from 'three';
import { Batch, V } from './landmarkBatch';
import { paperKite } from './paperKite';
import { type KiteFlight, stations, spanY, spanZ, skyBridge, tower, westBank, eastBank } from '../game/skytrail';
import { groundHeight } from '../game/world';
import { withSnow, WATER_U } from './season';

const { sin, cos, PI } = Math;
const lacquer = '#962f20',
  vermilion = '#b34a2a',
  wood = '#4d271b',
  slate = '#263f45',
  jade = '#436266',
  gold = '#cf9146',
  rope = '#866146';
const lanternProfile = [
  [0.02, -0.38],
  [0.22, -0.32],
  [0.3, -0.15],
  [0.3, 0.15],
  [0.22, 0.32],
  [0.02, 0.38],
].map(([x, y]) => new T.Vector2(x, y));
const lantern = new T.LatheGeometry(lanternProfile, 10);
function pagoda(frame: Batch, light: Batch) {
  const { x, y, z } = tower;
  const windowBox = new T.BoxGeometry();
  const octagon = (r: number, h: number) => V(x + r * sin(h), y, z + r * cos(h));
  const oct = (radius: number, base: number, h: number, c: string) =>
    frame.put(new T.CylinderGeometry(radius, radius + 0.1, h, 8), V(x, y + base + h / 2, z), V(1, 1, 1), c);
  oct(6.1, -1.2, 1.8, '#626c69');
  oct(5.95, 0.6, 0.25, '#bab09c');
  for (let level = 0; level < 5; level++) {
    const f = level * 4.95 + 0.85,
      r = 5.08 - level * 0.58,
      outer = r + 2.7,
      last = level === 4;
    oct(r, f, 4.1, wood);
    oct(r + 0.45, f, 0.25, vermilion);
    oct(r + 0.37, f + 0.27, 0.13, gold);
    const verts: number[] = [],
      idx: number[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      const loc = (rad: number, height: number, angle = a) => {
        const p = octagon(rad, angle);
        p.y += height;
        return p;
      };
      const beam = (rad: number, height: number, w: number, color: string) =>
        frame.rod(loc(rad, height), loc(rad, height, a + PI / 4), w, color);
      frame.rod(loc(r + 0.15, f), loc(r + 0.15, f + 4.2), 0.19, lacquer);
      frame.rod(loc(r + 0.15, f + 2.84), loc(r + 1.65, f + 4.16), 0.13, vermilion);
      beam(r + 0.28, f + 3.48, 0.16, vermilion);
      beam(r + 0.6, f + 3.8, 0.11, gold);
      beam(r + 0.83, f + 1.22, 0.065, lacquer);
      beam(r + 0.83, f + 0.58, 0.055, vermilion);
      const left = loc(r + 0.83, f + 0.3),
        right = loc(r + 0.83, f + 0.3, a + PI / 4);
      for (let i = 0; i < 5; i++) {
        const q = left.clone().lerp(right, i / 5);
        frame.rod(q, q.clone().add(V(0, 1, 0)), 0.047, lacquer);
      }
      const center = a + PI / 8,
        width = r * 0.55;
      const q = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), center);
      light.put(windowBox, loc(r * 0.925 + 0.022, f + 2.09, center), V(width, 1.97, 0.065), '#ffab4d', q);
      for (let i = -2; i <= 2; i++) {
        const p = loc(r * 0.925 + 0.08, f + 2.09, center).add(V(i * width * 0.23, 0, 0).applyQuaternion(q));
        frame.put(windowBox, p, V(0.064, 2, 0.075), wood, q);
      }
      for (const dh of [1.44, 2.77])
        frame.put(windowBox, loc(r * 0.925 + 0.1, f + dh, center), V(width, 0.089, 0.1), wood, q);
      // Tile courses bend up towards the hip and sweep steeply into the next floor.
      function roof(u: number, t: number) {
        const edge = outer * (1 - t) + (last ? 0.09 : r - 0.64) * t;
        const p = loc(edge, 0).lerp(loc(edge, 0, a + PI / 4), u);
        p.y = y + f + 4 + (last ? 4.85 : 1.39) * t ** 2 + 0.95 * (2 * u - 1) ** 4 * (1 - t) ** 3;
        return p;
      }
      for (let i = 0; i <= 10; i++)
        for (let j = 0; j <= 6; j++) {
          const u = i / 10,
            t = j / 6,
            p = roof(u, t),
            n = verts.length / 3;
          verts.push(p.x, p.y, p.z);
          if (i && j) idx.push(n - 8, n - 1, n, n - 8, n, n - 7);
          if (j && (i === 0 || i === 5)) frame.rod(roof(u, (j - 1) / 6), p, i ? 0.05 : 0.094, i ? jade : gold);
          if (i && !j) frame.rod(roof((i - 1) / 10, 0), p, 0.095, jade);
        }
      const corner = roof(0, 0);
      frame.rod(corner, corner.clone().add(V(0, -0.58, 0)), 0.036, gold);
      light.put(lantern, corner.clone().add(V(0, -0.8, 0)), V(0.61, 0.82, 0.61), '#ff6e26');
    }
    const tiles = new T.BufferGeometry();
    tiles.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    tiles.setIndex(idx);
    tiles.computeVertexNormals();
    frame.put(tiles, V(0, 0, 0), V(1, 1, 1), slate);
  }
  frame.turned(
    x,
    y + 29.37,
    z,
    [
      [0.68, 0],
      [0.49, 0.4],
      [0.25, 0.5],
      [0.52, 1],
      [0.17, 1.45],
      [0.25, 1.75],
      [0, 3.7],
    ],
    gold,
  );
  for (let i = 0; i < 4; i++)
    frame.turned(
      x,
      y + 30.8 + 0.33 * i,
      z,
      [
        [0.08, 0],
        [0.48 - 0.07 * i, 0.06],
        [0.08, 0.15],
      ],
      gold,
    );
}

function span(b: Batch, lamps: Batch) {
  for (const [i, { x, y, z }] of skyBridge.entries()) {
    for (let j = 0; j < 3; j++) {
      b.block(
        x + (j - 1) / 3,
        y - 0.085,
        z,
        0.315,
        0.17,
        3.86 + 0.08 * sin(i * 4 + j),
        ['#945937', '#814729', '#b0774a', '#75432f'][(i + j) % 4],
      );
    }
    if (i % 3 === 0) b.block(x, y - 0.23, z, 0.24, 0.22, 4.38, wood);
  }
  for (const sign of [-1, 1]) {
    const cable = (x: number) => V(x, spanY(x) + 1.8 + 6.1 * ((x + 160) / 34) ** 2, spanZ + sign * 1.95);
    const side = (x: number, dy: number) => V(x, spanY(x) + dy, spanZ + sign * 1.78);
    for (let i = 0; i <= 34; i++) {
      const x = -194 + i * 2;
      if (i) {
        b.rod(cable(x - 2), cable(x), 0.109, wood);
        for (const h of [-0.24, 0.4, 1.04]) b.rod(side(x - 2, h), side(x, h), h < 0 ? 0.12 : 0.059, rope);
      }
      b.rod(side(x, -0.23), side(x, 1.16), 0.068, wood);
      if (i % 2 === 1) {
        b.rod(side(x, -0.23), cable(x), 0.043, rope);
        if (i % 4 === 1) lamps.put(lantern, side(x, 1.37), V(0.65, 0.72, 0.65), '#ff8c35');
      }
    }
    for (const end of [-194, -126]) {
      const top = cable(end),
        base = side(end, -0.4);
      b.rod(base, top, 0.23, lacquer);
      b.rod(top, V(end + (end < -160 ? -7 : 7), 84.2, top.z), 0.11, wood);
      b.block(top.x, top.y, top.z, 0.75, 0.38, 0.72, gold);
      if (sign === 1) {
        b.block(end, top.y - 0.22, spanZ, 0.44, 0.38, 5.43, lacquer);
        b.block(end, top.y + 0.08, spanZ, 0.84, 0.23, 5.8, slate);
      }
    }
  }
}
function decorate(b: Batch, light: Batch) {
  for (const [id, { x, y, z, angle }] of stations.entries()) {
    if (id === 5) continue;
    const at = (u: number, h: number) => V(x + cos(angle) * u, y + h, z - sin(angle) * u);
    const big = id === 0 || id === 10;
    const base = big ? 5 : 4.4;
    for (const s of [-1, 1]) {
      b.rod(at(2.65 * s, -2), at(2.65 * s, base + 0.2), 0.175, lacquer);
      b.rod(at(2.65 * s, -1), at(2.65 * s, 0.53), 0.33, '#737871');
      b.rod(at(2.65 * s, base - 0.9), at(2.65 * s, base - 0.77), 0.21, gold);
      b.rod(at(2.65 * s, base - 1.19), at(s * 1.63, base - 0.15), 0.091, wood);
      b.rod(at(2 * s, base), at(2 * s, base - 0.68), 0.035, gold);
      light.put(lantern, at(2 * s, base - 1.02), V(1, 1.25, 1), '#ff8135');
    }
    b.rod(at(-3.42, base - 0.2), at(3.42, base - 0.2), 0.17, wood);
    for (let i = -8; i < 8; i++) {
      const beam = (k: number, h: number) => at(k * 0.45, base + h + 0.55 * (k / 8) ** 4);
      b.rod(beam(i, 0.08), beam(i + 1, 0.08), 0.215, slate);
      b.rod(beam(i, 0.29), beam(i + 1, 0.29), 0.045, gold);
    }
  }
  for (const line of [westBank, eastBank])
    for (let j = 1; j < line.length; j++) {
      const [a, c] = line[j - 1],
        [x, z] = line[j],
        d = Math.hypot(x - a, z - c);
      for (let i = 0; i < 4; i++) {
        const t = (i + 0.5) / 4,
          u = a + (x - a) * t + (2.95 * (z - c)) / d,
          v = c + (z - c) * t - (2.95 * (x - a)) / d;
        const h = groundHeight(u, v);
        b.rod(V(u, h - 0.39, v), V(u, h + 1.02, v), 0.093, wood);
        light.put(lantern, V(u, h + 1.18, v), V(0.55, 0.62, 0.55), '#ffbe58');
      }
    }
}

// Follow a meandering spring from the saddle to the lip. Sink the outer
// vertices below the ground so the bank never ends in a vertical cut.
function creek(b: Batch) {
  const pos: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const pebble = new T.IcosahedronGeometry(1, 1);
  for (let j = 0; j <= 48; j++) {
    const z = 232 + j * 0.57,
      h = 55.8 + 0.106 * Math.max(0, z - 236);
    const width = 5.1 + 1.12 * cos(j * 0.28) + 0.31 * sin(j * 0.87),
      x = -160 + 1.28 * sin(j * 0.19);
    for (let i = 0; i <= 18; i++) {
      const u = (i - 9) / 9,
        s = x + u * width,
        t = Math.abs(u);
      const n = pos.length / 3;
      pos.push(s, h - 0.62 * t ** 9 + 0.035 * sin(i * 2.3 + j), z);
      const c = new T.Color('#32747b').lerp(new T.Color('#add4bb'), t * t * 0.8);
      colors.push(c.r, c.g, c.b);
      if (j && i) indices.push(n - 20, n - 1, n, n - 20, n, n - 19);
    }
    for (const sign of [-1, 1]) {
      const a = x + sign * (width - 0.12 + 0.52 * sin(j * 8.87)),
        r = 0.51 + 0.31 * sin(j + sign);
      b.put(pebble, V(a, groundHeight(a, z) + 0.15, z), V(r, 0.21 + r * 0.46, r + 0.15), j % 2 ? '#59625b' : '#697167');
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, side: T.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.creekTime = WATER_U.uTime;
    sh.vertexShader =
      'varying vec2 bank;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbank=position.xz;');
    sh.fragmentShader =
      'uniform float creekTime;varying vec2 bank;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   float ripple=sin(2.8*bank.y+creekTime*3.4+sin(bank.x*3.5+creekTime*.7)+cos(bank.y+bank.x*1.8));
   diffuseColor.rgb+=.18*pow(max(0.,ripple),6.);
  `,
      );
  };
  const mesh = new T.Mesh(g, m);
  mesh.name = 'skytrail-creek';
  return mesh;
}

export function skyTrailScene() {
  const root = new T.Group(),
    b = new Batch(),
    glow = new Batch();
  span(b, glow);
  pagoda(b, glow);
  decorate(b, glow);
  const stream = creek(b);
  const architecture = new T.Mesh(
    b.bake(),
    withSnow(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.78 })),
  );
  architecture.name = 'skytrail';
  architecture.castShadow = architecture.receiveShadow = true;
  const lights = new T.Mesh(glow.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
  lights.name = 'skytrail-lights';
  root.add(architecture, lights);
  root.add(stream);
  const beacon = new T.Group();
  const lamp = new T.Mesh(lantern, new T.MeshBasicMaterial({ color: '#fff69d' }));
  lamp.scale.setScalar(1.75);
  const ring = new T.Mesh(new T.TorusGeometry(1.24, 0.065, 6, 40), new T.MeshBasicMaterial({ color: '#ffe377' }));
  beacon.add(lamp, ring);
  root.add(beacon);
  // Lantern ribs and the light inside share one instanced mesh.
  const paper = lantern.clone(),
    tint: number[] = [];
  for (let i = 0; i < paper.attributes.position.count; i++) {
    const h = paper.attributes.position.getY(i),
      edge = Math.abs(h) > 0.31;
    const c = new T.Color(edge ? '#91371b' : h > 0 ? '#ff9646' : '#ffdf68');
    tint.push(c.r, c.g, c.b);
  }
  paper.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  const festival = new T.InstancedMesh(paper, new T.MeshBasicMaterial({ vertexColors: true }), 46);
  festival.name = 'skytrail-lanterns';
  festival.boundingSphere = new T.Sphere(V(-160, 93, 248), 69);
  root.add(festival);
  const glowGeo = new T.BufferGeometry(),
    glowPoints = new T.Float32BufferAttribute(new Float32Array(festival.count * 3), 3).setUsage(T.DynamicDrawUsage);
  glowGeo.setAttribute('position', glowPoints);
  glowGeo.boundingSphere = festival.boundingSphere;
  const haloMaterial = new T.PointsMaterial({
    transparent: true,
    depthWrite: false,
    size: 4.5,
    blending: T.AdditiveBlending,
    color: '#ff7825',
  });
  haloMaterial.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec2 local=gl_PointCoord*2.-1.;
    diffuseColor.a*=pow(max(0.,1.-dot(local,local)),4.);
    #include <opaque_fragment>`,
    );
  };
  const halos = new T.Points(glowGeo, haloMaterial);
  root.add(halos);
  const m = new T.Matrix4();
  const kite = paperKite();
  root.add(kite.root);
  function update(t: number, next = -1, celebrate = false, near = true, flight: KiteFlight | null = null, won = false) {
    kite.root.visible = near;
    if (near) kite.update(t, flight, won);
    architecture.castShadow = near;
    const station = stations[next];
    beacon.visible = !!station;
    if (station) {
      beacon.position.set(station.x, station.y + 3 + 0.3 * sin(t * 2.2), station.z);
      beacon.rotation.y = t * 1.9;
    }
    lights.material.color.setScalar(1.25 + 1.45 * (1 - WATER_U.uDay.value));
    festival.visible = celebrate && near;
    halos.visible = festival.visible && WATER_U.uDay.value < 0.85;
    haloMaterial.opacity = (1 - WATER_U.uDay.value) * 0.62;
    festival.material.color.setScalar(1.6);
    if (festival.visible) {
      for (let i = 0; i < festival.count; i++) {
        const k = (0.032 * t + i * 0.618) % 1,
          r = 9 + (i % 17);
        const a = i * 2.3 + t * 0.052;
        const scale = Math.min(1, k * 9, (1 - k) * 8) * 1.32;
        // Rise from the spring, drift out over the valley once clear of the cables.
        const drift = T.MathUtils.smoothstep(k, 0.52, 0.82);
        const x = -160 + (6 + drift * (r - 6)) * cos(a),
          z = 239 + 4 * sin(a) - drift * (13 + 0.65 * r),
          h = 59 + k * 61;
        m.makeScale(scale, scale, scale);
        m.setPosition(x, h, z);
        festival.setMatrixAt(i, m);
        glowPoints.setXYZ(i, x, h, z);
      }
      festival.instanceMatrix.needsUpdate = true;
      glowPoints.needsUpdate = true;
    }
  }
  update(0);
  return { root, update };
}
