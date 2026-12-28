import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ridgeX, stars, winds, type Crossing, type Vista } from '../game/odyssey';
import { cataract, firmament, mirrorLake } from './vistaLight';
import type { GfxLevel } from './gfx';

const { sin, cos, PI, abs, pow } = Math;
const tau = PI * 2;
const roof = '#193447',
  gold = '#db9d4f',
  cedar = '#742e28',
  amber = '#ffaf52';
type Point = [number, number, number];
const v = (p: Point) => new T.Vector3(...p);
function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
function sweep(n: number, m: number, point: (u: number, w: number) => Point) {
  const geo = new T.PlaneGeometry(1, 1, n, m);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = point((i % (n + 1)) / n, Math.floor(i / (n + 1)) / m);
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}
function canopy() {
  const parts = [];
  for (let k = 0; k < 4; k++) {
    const g = sweep(16, 6, (u, v) => {
      const t = u * 2 - 1,
        r = 1 - 0.83 * v;
      return [r * t, 0.9 * v * v + 0.24 * pow(t, 4) * (1 - v), r];
    });
    g.rotateY((k * PI) / 2);
    parts.push(g);
  }
  return mergeGeometries(parts);
}
function veil() {
  const leaf = document.createElement('canvas');
  leaf.width = leaf.height = 128;
  const ctx = leaf.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.22, '#ffffff70');
  grad.addColorStop(0.72, '#ffffff0e');
  grad.addColorStop(1, '#ffffff00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(leaf);
}

export function makeVista(map: Vista, lv: GfxLevel) {
  const peak = map === 'peak',
    low = lv === 'low',
    rand = random(peak ? 601 : 117),
    range = (a: number, b: number) => a + rand() * (b - a);
  const age = { value: 0 },
    scene = new T.Group(),
    glow = veil();
  scene.add(firmament(peak, age));
  const lake = peak ? null : mirrorLake(age, lv);
  if (lake) scene.add(lake);
  const waterfall = cataract(age);
  const box = new T.BoxGeometry(),
    post = new T.CylinderGeometry(0.45, 0.5, 1, 8),
    orb = new T.SphereGeometry(0.5, 10, 7);
  const leaf = new T.IcosahedronGeometry(0.5, 0),
    eave = canopy();
  const rock = new T.DodecahedronGeometry(0.5, 0);
  const matte = new T.MeshStandardMaterial({ roughness: 0.82, side: T.DoubleSide });
  const bright = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const groups = new Map<T.BufferGeometry, Map<T.Material, { matrix: T.Matrix4; c: T.Color }[]>>();
  const temp = new T.Object3D();
  // One instanced batch per geometry/material, including the distant city.
  function put(
    g: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rz = 0,
    k = 1,
  ) {
    const mat = k > 1 ? bright : matte;
    let batch = groups.get(g);
    if (!batch) groups.set(g, (batch = new Map()));
    let a = batch.get(mat);
    if (!a) batch.set(mat, (a = []));
    temp.position.set(x, y, z);
    temp.rotation.set(0, ry, rz);
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    a.push({ matrix: temp.matrix.clone(), c: new T.Color(c).multiplyScalar(k) });
  }
  function beam(c: string, a: Point, b: Point, r: number, k = 1) {
    const from = v(a),
      to = v(b),
      delta = to.clone().sub(from);
    const mid = from.lerp(to, 0.5);
    put(post, c, mid.x, mid.y, mid.z, r, delta.length(), r, 0, 0, k);
    const mat = k > 1 ? bright : matte;
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    const batch = groups.get(post)!.get(mat)!;
    batch[batch.length - 1].matrix.compose(mid, q, temp.scale);
  }
  function tower(x: number, y: number, z: number, s: number, n: number, lit: boolean) {
    const wood = peak ? cedar : '#351932';
    put(box, '#6a7271', x, y + s * 0.3, z, 6 * s, 0.6 * s, 6 * s);
    let h = y + 0.6 * s;
    for (let i = 0; i < n; i++) {
      const w = s * (1 - (0.43 * i) / n),
        r = 3.85 * w;
      put(box, wood, x, h + 1.47 * w, z, w * 4.3, 3.02 * w, 4.3 * w);
      put(box, lit ? '#f59946' : '#e2c894', x, h + 1.46 * w, z, 4.37 * w, 1.62 * w, 4.37 * w, 0, 0, lit ? range(0.7, 1.6) : 0.95);
      for (const t of [-1, 1])
        for (const q of [-2.3, -1.14, 0, 1.14, 2.3]) {
          put(box, wood, x + t * 2.26 * w, h + 1.48 * w, z + q * w, 0.23 * w, 3 * w, 0.22 * w);
          put(box, wood, x + q * w, h + 1.48 * w, z + t * 2.26 * w, 0.22 * w, 3 * w, 0.23 * w);
        }
      for (const hh of [1.04, 1.93]) put(box, wood, x, h + hh * w, z, w * 4.42, 0.09 * w, w * 4.42);
      // Lower balcony, carved sill and overhanging lintel.
      put(box, wood, x, h + 0.15 * w, z, 5.78 * w, 0.32 * w, 5.78 * w);
      put(box, gold, x, h + 0.32 * w, z, 5.76 * w, 0.085 * w, 5.76 * w);
      put(box, wood, x, h + 2.85 * w, z, r * 1.74, 0.43 * w, r * 1.74);
      put(eave, gold, x, h + 2.96 * w, z, r * 1.02, 2.53 * w, r * 1.02);
      put(eave, roof, x, h + 3.12 * w, z, r, 2.6 * w, r);
      for (const u of [-1, 1])
        for (const t of [-1, 1]) {
          put(orb, amber, x + t * 2.79 * w, h + 2.59 * w, z + u * 2.79 * w, 0.54 * w, 0.88 * w, 0.54 * w, 0, 0, 2.3);
          beam(gold, [x + t * 2.52 * w, h + 3.39 * w, z + u * 2.52 * w], [x + t * 4.02 * w, h + 4.12 * w, z + u * 4.02 * w], 0.13 * w);
        }
      h += 4.24 * w;
    }
    put(post, gold, x, h + 1.9 * s, z, 0.23 * s, 3.5 * s, 0.23 * s);
    for (let i = 0; i < 3; i++) put(orb, gold, x, h + (1.82 + i * 0.61) * s, z, (0.8 - 0.2 * i) * s, 0.69 * s, (0.8 - 0.2 * i) * s);
  }
  function blossom(x: number, y: number, z: number, s: number, dense = false) {
    const a: Point = [x, y, z],
      trunk: Point = [x + s * 0.72, y + 3.1 * s, z];
    beam('#39232c', a, trunk, s * 0.52);
    for (let i = 0; i < 8; i++) {
      const angle = (tau * i) / 8 + rand() * 0.3,
        dx = sin(angle) * range(1.3, 4) * s,
        dz = cos(angle) * range(1.4, 3) * s;
      const b: Point = [trunk[0] + dx * 0.72, y + range(3.25, 5.15) * s, z + 0.58 * dz];
      const tip: Point = [x + dx, b[1] + 1.3 * s, z + dz];
      beam('#402332', trunk, b, 0.21 * s);
      beam('#492431', b, tip, 0.12 * s);
      const count = dense && !low ? 36 : 8;
      for (let j = 0; j < count; j++) {
        const r = range(0.56, dense ? 1.17 : 1.76) * s;
        const c = peak ? ['#ffa39d', '#ffced1', '#cb536a', '#fa8181'] : ['#fa80af', '#fac2d5', '#b64484', '#e86b9c'];
        put(
          leaf,
          c[j % 4],
          tip[0] + range(-1, 1) * s,
          tip[1] + range(-0.42, 0.7) * s,
          tip[2] + range(-0.93, 0.93) * s,
          r,
          0.68 * r,
          r,
          rand() * 3,
          rand() * 0.6,
          range(0.68, 1),
        );
      }
    }
  }

  // Striated karst pillars. Angular ridges stay aligned throughout the height.
  const cliffs: T.BufferGeometry[] = [];
  function crag(x: number, z: number, y: number, r: number, span: number, free = false) {
    const phase = rand() * tau,
      slant = range(-0.36, 0.36);
    const g = sweep(low ? 28 : 50, low ? 16 : 32, (u, t) => {
      const a = tau * u;
      const ribs = 0.98 + 0.135 * sin(a * 5 + phase) + 0.102 * sin(a * 9 + t * 2) + 0.06 * cos(a * 17 + phase);
      const rad = r * (free ? 0.17 + 1.02 * t ** 0.63 : 1.08 - 0.27 * t) * (1 - 0.34 * t ** 9) * ribs;
      const top = y + 0.078 * r * (sin(a * 3) + sin(a * 7 + phase));
      const cut = 1 + 0.046 * sin(t * 51 + phase + sin(a * 9) * 1.4) + 0.035 * sin(a * 19 - t * 16);
      return [x + sin(a) * rad * cut + slant * r * (1 - t), top - span * (1 - t), z + cos(a) * rad * cut];
    });
    const pos = g.attributes.position,
      cols = [];
    for (let k = 0; k < pos.count; k++) {
      const t = 1 - (y - pos.getY(k)) / span;
      const cliff = new T.Color(peak ? '#415962' : '#28233c');
      cliff.lerp(new T.Color(peak ? '#718447' : '#333551'), T.MathUtils.smoothstep(t, 0.89, 1));
      const shadow = peak ? new T.Color('#9ec4c8') : new T.Color('#454175');
      cliff.lerp(shadow, (1 - T.MathUtils.smoothstep(t, 0.2, 0.9)) * 0.84);
      cliff.multiplyScalar(0.69 + 0.19 * sin(2 * pos.getX(k) + 0.13 * pos.getY(k)) + rand() * 0.25);
      cols.push(...cliff.toArray());
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    cliffs.push(g);
    put(rock, peak ? '#5a7848' : '#302546', x, y - 1.38, z, r * 1.62, 4.2, r * 1.62);
  }
  for (let i = 0; i < 56; i++) {
    const a = (i * tau) / 56,
      r = range(255, 690),
      w = range(42, 138);
    const x = sin(a) * r,
      z = cos(a) * r;
    const h = range(23, peak ? 230 : 119) * (0.41 + 0.61 * Math.min(1, abs(x) / 135));
    crag(x, z, h, w, h + 137);
  }
  if (peak) {
    for (const side of [-1, 1])
      for (let i = 0; i < 11; i++) {
        const x = side * range(59, 194),
          z = 174 - i * 33;
        const r = range(14, 39),
          h = range(8, 84);
        crag(x, z, h, r, h + 123);
        if (i % 2 === 0) tower(x, h, z, range(1.2, 2.5), (i % 3) + 2, false);
        for (let j = 0; j < 4; j++) {
          const tx = x + range(-0.45, 0.45) * r;
          put(post, '#362621', tx, h + 2, z, 1, 5, 1);
          put(rock, '#184643', tx, h + 5, z, 10, 5, 8);
        }
      }
    const isles: Point[] = [
      [-35, 23, 12],
      [47, 36, -40],
      [-54, 46, -104],
      [0, 14, -170],
      [36, 15, 103],
      [-39, 34, 151],
    ];
    for (const [x, y, z] of isles) {
      const size = x === 0 ? 29 : 14;
      crag(x, z, y, size, 44, true);
      tower(x, y + 0.5, z, x === 0 ? 4.3 : 1.85, x === 0 ? 6 : 3, true);
      for (const sign of [-1, 1]) blossom(x + sign * size * 0.55, y, z + 5, 1.04);
      const spray = new T.Mesh(new T.PlaneGeometry(9, 120, 14, 2), waterfall);
      spray.position.set(x * 0.94, y - 60, z + size * 0.81);
      spray.rotation.y = -Math.sign(x) * 0.51;
      scene.add(spray);
    }
    // The bridge and the rescue check use the same curve.
    const bridge = sweep(20, 450, (u, t) => [ridgeX(88 - 176 * t) + 11 * (u - 0.5), -0.018, 88 - 176 * t]);
    const stone = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.78, color: '#b7afa1' });
    stone.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 slab; void main(){slab=uv*vec2(7.,140.);');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec2 slab; void main(){').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 block=slab; block.x+=mod(floor(slab.y),2.)*.5;
        vec2 edge=abs(fract(block)-.5);
        float grain=fract(sin(dot(floor(block),vec2(35.,67.)))*214.31);
        float veins=.03*sin(31.*slab.y+sin(8.*slab.x)+sin(11.*slab.y));
        float dust=fract(sin(dot(floor(slab*290.),vec2(55.64,65.187)))*4001.);
        diffuseColor.rgb*=.65+grain*.19+veins+.105*dust-.35*smoothstep(.486,.5,max(edge.x,edge.y));
        float inlay=abs(slab.x-3.5);
        float band=abs(inlay-2.55);
        if(band<.15) diffuseColor.rgb=mix(vec3(.05,.13,.13),vec3(.83,.51,.19),smoothstep(.105,.125,band));
        if(abs(band-.06*sin(slab.y*7.))<.015)diffuseColor.rgb=vec3(.88,.56,.21);`,
      );
    };
    const path = new T.Mesh(bridge, stone);
    path.receiveShadow = true;
    scene.add(path);
    for (const s of [-1, 1]) {
      for (let z = -88; z < 88; z += 2) {
        const x = ridgeX(z) + 5.34 * s,
          b = ridgeX(z + 2) + 5.34 * s;
        beam('#574435', [x, -0.08, z], [b, -0.08, z + 2], 0.48);
        beam(gold, [x, 0.17, z], [b, 0.17, z + 2], 0.045);
        if (z % 6 === 0) {
          put(box, '#403336', x, 0.4, z, 0.44, 0.97, 0.44);
          put(box, gold, x, 0.93, z, 0.58, 0.12, 0.58);
          put(orb, amber, x, 1.24, z, 0.44, 0.61, 0.44, 0, 0, 3);
        }
      }
      for (const z of [-71, -35, 7, 46, 74]) {
        const x = ridgeX(z) + s * 9.2;
        crag(x, z, -0.44, 4.2, 25, true);
        blossom(x, -0.2, z, 1.22, true);
      }
    }
  } else {
    for (let k = 0; k < 44; k++) {
      const a = (tau * k) / 44,
        r = range(118, 158),
        x = sin(a) * r,
        z = cos(a) * r,
        s = range(1.46, 3.47);
      crag(x, z, 1, 21, 26);
      tower(x, 1, z, s, x > 11 && x < 62 && z < 0 ? 1 : 1 + Math.floor(rand() * 3), true);
      blossom(x * 0.9, 1, z * 0.9, 2);
      if (k % 4 === 0 && !(x > 0 && z < 0)) tower(1.13 * x, 2, 1.13 * z, 3.1, 5, true);
    }
    tower(-5, 0, -96, 3.1, 6, true);
    // Paired pedestrian arches in front of the moon palace.
    for (const side of [-1, 1]) {
      const arch = (i: number): Point => [side * (10 + i * 2.8), 2 + 4.6 * sin((PI * i) / 10), -81];
      for (let i = 0; i < 10; i++) {
        const a = arch(i),
          b = arch(i + 1);
        beam('#371c31', a, b, 2.3);
        beam('#ff9141', [a[0], a[1] + 0.7, -80.16], [b[0], b[1] + 0.7, -80.16], 0.18, 1.6);
        put(post, cedar, a[0], a[1] + 1.8, -81, 0.28, 2, 0.28);
        put(orb, amber, a[0], a[1] + 2.8, -81, 0.49, 0.8, 0.49, 0, 0, 2.4);
        beam(cedar, [a[0], a[1] + 2, -81], [b[0], b[1] + 2, -81], 0.24);
      }
    }
    for (const s of [-1, 1]) {
      tower(s * 51, 0, -82, 2.12, 4, true);
      for (const z of [-54, -22, 11, 48]) {
        const x = s * 74;
        tower(x, 0, z, 2.05, 2, true);
        blossom(x - s * 6, 0.3, z, 1.85, true);
      }
    }
    for (let k = 0; k < 108; k++) {
      const x = range(-94, 94),
        y = range(6, 55),
        z = range(-85, 70);
      const w = range(0.38, 1.2);
      put(post, '#ff6937', x, y, z, w, w * 1.4, w, 0, 0.12, 2.2);
      put(orb, '#ffe8a7', x, y - w * 0.56, z, 0.75 * w, 0.4 * w, 0.75 * w, 0, 0.12, 3.6);
    }
    for (let k = 0; k < 240; k++) {
      const x = range(-76, 76),
        z = range(-82, 72),
        s = range(0.3, 0.75);
      put(box, '#763326', x, 0.091, z, s, 0.118, s, 0.42);
      put(orb, '#ff9052', x, 0.185, z, s * 0.58, s * 0.46, s * 0.58, 0, 0, 3.1);
    }
  }
  const cliffMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 });
  cliffMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 stonePos; void main(){stonePos=position; ');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 stonePos; void main(){').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 strata=vec2(stonePos.x+stonePos.z,.2*stonePos.y);
      float fault=sin(strata.x*2.+sin(strata.y*3.3+sin(strata.x*4.)));
      float fault2=sin(strata.x*8.+strata.y+cos(strata.y*7.+fault*3.));
      diffuseColor.rgb*=.93+.13*fault+.12*fault2;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.55,.56),.65*(1.-smoothstep(-32.,4.,stonePos.y)));`,
    );
  };
  const mountains = new T.Mesh(mergeGeometries(cliffs), cliffMat);
  scene.add(mountains);
  for (const [geometry, materials] of groups)
    for (const [material, batch] of materials) {
      const m = new T.InstancedMesh(geometry, material, batch.length);
      batch.forEach(({ matrix, c }, i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, c);
      });
      m.castShadow = geometry === post || geometry === leaf;
      m.receiveShadow = material === matte;
      scene.add(m);
    }
  const gates: T.Group[] = [],
    orbs: T.Mesh[] = [],
    signs: T.MeshBasicMaterial[] = [];
  const circle = new T.TorusGeometry(1, 0.022, 6, 80);
  const halo = new T.SpriteMaterial({
    map: glow,
    color: '#ffba51',
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  let signShape: T.BufferGeometry | undefined;
  (peak ? winds : stars).forEach(([x, z], i) => {
    const g = new T.Group();
    g.position.set(x, peak ? 2.08 : 0.14, z);
    scene.add(g);
    gates.push(g);
    const pigment = new T.MeshBasicMaterial({ color: !peak && i === 5 ? '#df91ff' : '#ffba4a' });
    signs.push(pigment);
    for (const size of [2.39, 2.67]) {
      const ring = new T.Mesh(circle, pigment);
      ring.scale.setScalar(size);
      if (!peak) ring.rotation.x = -PI / 2;
      g.add(ring);
    }
    if (peak) {
      for (let k = 0; k < 16; k++) {
        const a = (tau * k) / 16,
          m = new T.Mesh(leaf, pigment);
        m.position.set(sin(a) * 2.52, cos(a) * 2.52, 0);
        m.scale.set(0.12, k % 4 ? 0.3 : 0.68, 0.09);
        m.rotation.z = -a;
        g.add(m);
      }
    } else {
      for (let k = 0; k < 9; k++) {
        const a = (tau * k) / 9,
          m = new T.Mesh(leaf, pigment);
        m.position.set(sin(a) * 1.03, 0.52, cos(a) * 1.03);
        m.scale.set(0.62, 1.85, 0.64);
        m.rotation.order = 'YXZ';
        m.rotation.y = a;
        m.rotation.x = 1.08;
        g.add(m);
      }
    }
    // The whole ornament turns as one piece. Share its shape across all checkpoints.
    if (!signShape) {
      const pieces = g.children.map((o) => {
        o.updateMatrix();
        const geometry = (o as T.Mesh).geometry;
        return (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(o.matrix);
      });
      signShape = mergeGeometries(pieces);
    }
    g.clear().add(new T.Mesh(signShape, pigment));
    const sp = new T.Mesh(leaf, pigment);
    sp.scale.setScalar(peak ? 0.47 : 1.04);
    g.add(sp);
    orbs.push(sp);
    const light = new T.Sprite(halo);
    light.scale.setScalar(6);
    sp.add(light);
  });
  const threads: T.Mesh[] = [];
  if (!peak) {
    // A reflected line leads from each awakened light to the centre of the lake.
    const threadMat = new T.MeshBasicMaterial({ color: '#8affee', transparent: true, opacity: 0.78 });
    for (const [x, z] of stars.slice(0, -1)) {
      const path = new T.QuadraticBezierCurve3(
        new T.Vector3(x, 0.2, z),
        new T.Vector3(x * 0.24, 1, z * 0.72),
        new T.Vector3(0, 0.2, 0),
      );
      const beam = new T.Mesh(new T.TubeGeometry(path, 36, 0.037, 4), threadMat);
      threads.push(beam);
      scene.add(beam);
    }
  }
  const points = new T.BufferGeometry(),
    coords = new Float32Array((low ? 320 : 980) * 3);
  for (let i = 0; i < coords.length; i += 3) {
    coords[i] = range(-82, 82);
    coords[i + 1] = range(0, 74);
    coords[i + 2] = range(-95, 95);
  }
  const pos = new T.BufferAttribute(coords, 3);
  points.setAttribute('position', pos);
  const motes = new T.PointsMaterial({
    color: peak ? '#ffe4bb' : '#ffb151',
    size: peak ? 0.39 : 0.78,
    transparent: true,
    opacity: 0.94,
    map: glow,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  scene.add(new T.Points(points, motes));
  const end = new T.Group();
  end.position.set(0, peak ? 6 : 7, peak ? -81 : 0);
  scene.add(end);
  for (let i = 0; i < 12; i++) {
    const ring = new T.Mesh(circle, new T.MeshBasicMaterial({ color: i % 2 ? '#ffc573' : '#92fff2' }));
    ring.rotation.set(i * 0.07, i * 0.61, (tau * i) / 12);
    ring.scale.setScalar(5 + i * 0.52);
    end.add(ring);
  }
  function update(dt: number, run: Pick<Crossing, 'marks' | 'finished'>, x = 0, z = 0) {
    if (lake) (lake.material as T.ShaderMaterial).uniforms.walker.value.set(x, -z);
    for (let i = 0; i < threads.length; i++) threads[i].visible = !!(run.marks & (1 << i));
    age.value += dt;
    const t = age.value;
    for (let i = 0; i < gates.length; i++) {
      const done = run.marks & (1 << i);
      const active = !done && (!peak || i === 0 || run.marks & (1 << (i - 1)));
      signs[i].color
        .set(done ? '#4dffdf' : !peak && i === 5 ? '#cb86ff' : active ? '#ffb344' : '#a7d4d9')
        .multiplyScalar(active ? 2.9 : 1.3);
      if (peak) gates[i].rotation.z = t * 0.31;
      else gates[i].rotation.y = t * 0.29;
      orbs[i].position.y = (peak ? 0 : 1.85) + 0.2 * sin(2.2 * t + i);
      orbs[i].rotation.set(t * 0.7, t, 0);
      orbs[i].visible = !done;
    }
    end.visible = run.finished;
    end.rotation.y = t * 0.35;
    end.rotation.z = t * 0.19;
    for (let i = 0; i < coords.length; i += 3) {
      coords[i + 1] = (coords[i + 1] + dt * (run.finished ? 5 : 0.66)) % 74;
      coords[i] += dt * 0.56 * sin(i + t * 0.6);
    }
    pos.needsUpdate = true;
  }
  return {
    scene,
    update,
    dispose() {
      const resources = new Set<T.Material | T.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof T.InstancedMesh) o.dispose();
        if (o instanceof T.Mesh || o instanceof T.Points) {
          resources.add(o.geometry);
          resources.add(o.material);
        }
      });
      resources.forEach((o) => o.dispose());
      glow.dispose();
      halo.dispose();
      lake?.dispose();
    },
  };
}
