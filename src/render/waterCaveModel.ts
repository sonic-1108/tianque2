import * as T from 'three';
import { caveX as X, causeway } from '../game/waterCave';
import { Batch, V } from './landmarkBatch';
import { cataracts } from './fallsModel';
import { landDetail } from './landDetail';
import { groundHeight } from '../game/world';
import { noise } from '../game/noise';
const { cos, sin, PI } = Math;
const P = (u: number, y: number, z: number) => V(X + u, y, z);
const unit = V(1, 1, 1),
  zero = V(0, 0, 0);
function stonePath(b: Batch) {
  // Copy the actual ground grid so that the wet rock skin never bridges over the pool.
  const pos: number[] = [],
    tri: number[] = [];
  for (let z = 244; z <= 308; z += 4)
    for (let x = X - 24; x <= X + 24; x += 4) {
      const n = pos.length / 3;
      pos.push(x, groundHeight(x, z) + 0.038, z);
      if (n > 13 && n % 13) tri.push(n - 14, n - 1, n - 13, n - 13, n - 1, n);
    }
  const floor = new T.BufferGeometry();
  floor.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  floor.setIndex(tri);
  floor.computeVertexNormals();
  b.put(floor, zero, unit, '#385761');
  const disk = new T.CylinderGeometry(1, 1.02, 1, 8);
  for (let i = 0; i < 55; i++) {
    const a = (i * PI * 2) / 55,
      r = 14.15 + 0.66 * sin(3 * a) + 0.23 * cos(i * 13);
    const v = P(sin(a) * r, 1.01 + 0.031 * sin(i * 2.39), 280 + cos(a) * r);
    b.put(
      disk,
      v,
      V(1.88, 0.23, 1.35),
      i % 3 ? '#708485' : '#8c9692',
      new T.Quaternion().setFromAxisAngle(V(0, 1, 0), a + PI / 2),
    );
  }
  for (let z = 246; z < 265; z += 1.5)
    b.block(X + 0.4 * sin(z), 1.12, z, 4 + 0.34 * sin(3 * z), 0.125, 1.42, '#7d8b8a');
  const rock = new T.DodecahedronGeometry(1);
  for (let j = 0; j < 24; j++) {
    const a = j * 0.52;
    b.put(rock, P(18 * cos(a), 5 + 4 * sin(j), 300 + sin(a) * 2), V(4, 8, 4), '#31505b');
  }
}
function vault(b: Batch) {
  // The inner shell spans the terrain cut and rises into a wider grotto beyond the throat.
  const pos: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= 72; j++) {
    const z = 246 + j * 0.95,
      open = Math.min(1, Math.max(0, (z - 250) / 18));
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * PI,
        r = 12 + open * 11 + noise(j * 0.11, i * 0.24) * 2.4 + sin(11 * a + 0.15 * j) * 0.63;
      const n = pos.length / 3;
      pos.push(X + cos(a) * r, -2 + sin(a) * (r + 6), z);
      if (i && j) index.push(n - 50, n - 49, n, n - 50, n, n - 1);
    }
  }
  const shell = new T.BufferGeometry();
  shell.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();
  b.put(shell, zero, unit, '#345362');
  b.block(X, 33, 278, 46, 9, 64, '#37505a');
  const rock = new T.DodecahedronGeometry(1, 1);
  for (let k = -14; k <= 14; k++) {
    const x = k * 1.72,
      h = 11 + 5 * cos(k * 0.22) + sin(k * 2.31);
    const top = 38 + Math.max(0, Math.abs(x) - 9) * (0.66 + 0.28 * cos(k));
    b.put(
      rock,
      P(x, (h + top) / 2, 248 + sin(k)),
      V(3.5, (top - h) * 0.62, 3.3 + sin(4 * k)),
      k % 2 ? '#566965' : '#445a5a',
    );
    if (Math.abs(k) > 5) b.put(rock, P(x, 7, 244 + cos(k)), V(3, 14 + 5 * cos(k), 4), '#426261');
  }
  for (let k = 0; k < 66; k++) {
    const a = k * 2.4,
      z = 250 + ((k * 13.98) % 51),
      w = Math.min(1, (z - 248) / 23);
    const sign = k % 2 ? 1 : -1;
    b.put(rock, P(sign * (11 + w * 10), 2 + 1.7 * sin(a), z), V(2.3, 4 + 2.5 * sin(a), 3.7), '#385763');
  }
  // Jointed mineral pillars and hanging limestone needles.
  for (const sign of [-1, 1])
    for (const z of [252, 260, 270, 280, 290, 298]) {
      const x = sign * (z < 265 ? 11 : 20);
      for (let i = 0; i < 6; i++)
        b.put(rock, P(x + sin(i), 2 + i * 3.4, z + cos(i)), V(2.25, 3.5, 2.1), i % 2 ? '#295164' : '#39606a');
    }
  for (let k = 0; k < 167; k++) {
    const z = 247 + ((k * 23.495) % 60),
      a = 0.58 + ((k * 1.751) % 1.98),
      r = 12 + 11 * Math.min(1, Math.max(0, (z - 250) / 18));
    const height = 3 + 6 * (0.5 + 0.5 * sin(k * 4.64)),
      y = sin(a) * (r + 6) - 2;
    b.put(
      new T.CylinderGeometry(1.3, 0.06, height, 6),
      P(cos(a) * r, y - height * 0.5 + 1.96, z),
      unit,
      k % 3 ? '#42727b' : '#70a6a1',
    );
  }
}
function crystalTree(b: Batch, l: Batch) {
  const rock = new T.IcosahedronGeometry(1, 1);
  b.put(rock, P(0, -2.5, 280), V(4.5, 4.3, 4.4), '#1e4754');
  const branch = (points: T.Vector3[], radius: number, c: string) => {
    const curve = new T.CatmullRomCurve3(points);
    const geo = new T.TubeGeometry(curve, 18, radius, 8);
    const attr = geo.attributes.position;
    for (let i = 0; i <= 18; i++) {
      const center = curve.getPointAt(i / 18);
      for (let j = 0; j < 9; j++) {
        const n = i * 9 + j,
          p = new T.Vector3().fromBufferAttribute(attr, n).lerp(center, (0.88 * i) / 18);
        attr.setXYZ(n, p.x, p.y, p.z);
      }
    }
    geo.computeVertexNormals();
    b.put(geo, zero, unit, c);
  };
  const leaves = new T.IcosahedronGeometry(1, 0);
  const pearl = new T.SphereGeometry(1, 8, 6);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = 6.4 + 4.4 * sin(i * 3.24),
      h = 12.4 + 3.2 * cos(a);
    const at = (d: number, y: number, u = a) => P(cos(u) * d, y, 280 + sin(u) * d);
    branch(
      [at(3, 0.5), at(1, 3, a - 0.7), at(0.95, 6, a - 1.6), at(r * 0.44, h - 2.6), at(r, h, a + 0.22)],
      i % 3 ? 0.68 : 1.24,
      i % 2 ? '#dbbd84' : '#a98258',
    );
    for (let j = 0; j < 5; j++) {
      const t = a + 0.27 * j - 0.26,
        end = at(r * 0.74 + 1 + 0.65 * j, h + 2 * sin(j * 5 + i), t);
      branch([at(r * 0.44, h - 2.6), at(r * 0.62, h - 1, t), end], 0.27, '#deb878');
      for (let k = 0; k < 12; k++) {
        const a = k * 2.4 + j,
          d = Math.sqrt(k) * 0.53;
        const tip = end.clone().add(V(d * cos(a), 0.34 * cos(i + 3 * k) - 0.13 * d, d * sin(a)));
        const tint = ['#107578', '#20767d', '#4eb4ae', '#349e91', '#68ccb4'][(k + j) % 5];
        l.put(
          leaves,
          tip,
          V(0.77 + 0.28 * sin(k), 0.4, 0.68),
          tint,
          new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.32 * cos(a)),
        );
      }
      if (j % 2 === 0) {
        const low = end.clone().add(V(0, -2.7 + 1.4 * sin(i + j), 0));
        l.rod(end, low, 0.024, '#96e8e4');
        l.put(pearl, low, V(0.13, 0.28, 0.13), '#ffed91');
      }
    }
  }
  for (let i = 0; i < 36; i++) {
    const a = i * 2.4;
    const x = 13 + 4 * sin(i * 3.74),
      z = 269 + 27 * (0.5 + 0.5 * cos(a));
    for (let k = -2; k <= 2; k++) {
      const h = 1.15 + (2 + sin(i * 6.97)) * (1 - 0.28 * Math.abs(k));
      const c = P((i % 2 ? 1 : -1) * (x + 4), 1 + h / 2, z + k * 0.51);
      const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.26 * k);
      l.put(new T.CylinderGeometry(0.27, 0.43, h, 5), c, unit, k % 2 ? '#348cba' : '#67e2f6', q);
      l.put(
        new T.ConeGeometry(0.27, 0.65, 5),
        c.clone().add(V(0, h / 2 + 0.28, 0).applyQuaternion(q)),
        unit,
        '#c0fcff',
        q,
      );
    }
  }
}
export function waterCave() {
  const root = new T.Group(),
    b = new Batch(),
    l = new Batch();
  stonePath(b);
  vault(b);
  crystalTree(b, l);
  for (const [i, q] of causeway.entries()) {
    b.block(X, q.y - 0.35, q.z, 5.12, 0.7, 0.993, i % 3 ? '#627579' : '#84918c');
    if (i % 6 === 0)
      for (const s of [-1, 1]) {
        const x = X + 2.39 * s;
        b.rod(V(x, -7, q.z), V(x, q.y + 0.82, q.z), 0.23, '#445a57');
        l.block(x, q.y + 1.08, q.z, 0.52, 0.55, 0.52, '#ffd381');
        b.block(x, q.y + 1.42, q.z, 0.82, 0.15, 0.82, '#28474b');
      }
  }
  const stone = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.66 });
  stone.onBeforeCompile = (sh) => {
    sh.uniforms.grit = { value: landDetail() };
    sh.vertexShader =
      'varying vec3 grotto;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrotto=position;');
    sh.fragmentShader =
      'uniform sampler2D grit;varying vec3 grotto;\n' +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 vec2 bed=grotto.xz*.12+grotto.y*vec2(.063,.26);
 float grain=texture2D(grit,bed).b;
 diffuseColor.rgb*=.47+grain*.93+texture2D(grit,bed*.14).b*.23;
 `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
 #include <emissivemap_fragment>
 float wet=smoothstep(241.,264.,grotto.z);
 totalEmissiveRadiance+=wet*diffuseColor.rgb*vec3(.2,.38,.48);
 `,
        );
  };
  const rock = new T.Mesh(b.bake(), stone),
    glow = new T.Mesh(l.bake(), new T.MeshBasicMaterial({ vertexColors: true }));
  rock.name = 'skytrail-grotto';
  glow.name = 'skytrail-crystals';
  rock.receiveShadow = true;
  const water = cataracts(true);
  water.name = 'curtain';
  root.add(rock, glow, water);
  const mistG = new T.BufferGeometry(),
    dust = new T.BufferAttribute(new Float32Array(450 * 3), 3).setUsage(T.DynamicDrawUsage);
  mistG.setAttribute('position', dust);
  mistG.boundingSphere = new T.Sphere(P(0, 6, 263), 50);
  const mist = new T.Points(
    mistG,
    new T.PointsMaterial({
      color: '#c0f7ff',
      size: 0.29,
      opacity: 0.65,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  mist.material.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.a*=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));',
    );
  };
  mist.renderOrder = 5;
  root.add(mist);
  const blue = new T.PointLight(0x53e5ff, 96, 33, 1.5);
  blue.position.set(X, 7, 280);
  root.add(blue);
  function update(t: number, x: number, z: number) {
    const d = Math.hypot(x - X, z - 265);
    root.visible = d < 330;
    if (!root.visible) return;
    rock.castShadow = d < 170;
    mist.visible = d < 126;
    blue.intensity = d < 102 ? 105 + 14 * sin(2 * t) : 0;
    glow.material.color.setScalar(1.15 + 0.14 * sin(t * 1.8));
    water.material.opacity = 0.2 + 0.8 * T.MathUtils.smoothstep(Math.hypot(x - X, z - 240), 4, 13);
    if (!mist.visible) return;
    for (let i = 0; i < dust.count; i++) {
      const u = (i * 0.618 + t * 0.6) % 1;
      if (i < 320)
        dust.setXYZ(i, X + 12 * sin(i * 23.3) + u * cos(i), -1.9 + u * (1 - u) * 14, 238 + cos(i) * 2 - u * 4);
      else dust.setXYZ(i, X + sin(i) * 13, 2 + 5 * (1 + cos(t * 0.47 + i * 11)), 279 + 11 * cos(i * 2.2 + t * 0.13));
    }
    dust.needsUpdate = true;
  }
  return { root, update };
}
