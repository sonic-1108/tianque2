// 听瀑谷. Bake the masonry, turned bronze, carved eaves and railings into one static mesh.
import * as T from 'three';
import { bells, bridge, BRIDGE_Z, CX, trail, east } from '../game/falls';
import { groundHeight, WATER_Y } from '../game/world';
import { landDetail } from './landDetail';
import { WATER_U, withSnow } from './season';

const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const { sin, cos, PI } = Math;
const up = V(0, 1, 0);
const box = new T.BoxGeometry(),
  post = new T.CylinderGeometry(1, 1, 1, 10),
  roll = new T.CylinderGeometry(1, 1, 1, 5, 1, true);
class Batch {
  pos: number[] = [];
  normals: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  put(g: T.BufferGeometry, p: T.Vector3, s: T.Vector3, col: string, q = new T.Quaternion()) {
    const base = this.pos.length / 3,
      c = new T.Color(col);
    const v = new T.Vector3(),
      a = g.attributes;
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).multiply(s).applyQuaternion(q).add(p);
      this.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(a.normal, i).divide(s).applyQuaternion(q).normalize();
      this.normals.push(v.x, v.y, v.z);
      const ao = a.shade?.getX(i) ?? 1;
      this.colors.push(c.r * ao, c.g * ao, c.b * ao);
    }
    for (let k = 0; k < (g.index?.count ?? a.position.count); k++) this.indices.push(base + (g.index?.getX(k) ?? k));
  }
  block(x: number, y: number, z: number, w: number, h: number, d: number, c: string) {
    this.put(box, V(x, y, z), V(w, h, d), c);
  }
  rod(a: T.Vector3, b: T.Vector3, r: number, c: string) {
    const dir = b.clone().sub(a);
    this.put(
      r < 0.1 ? roll : post,
      a.clone().lerp(b, 0.5),
      V(r, dir.length(), r),
      c,
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
  }
  turned(x: number, y: number, z: number, profile: number[][], col: string) {
    this.put(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        32,
      ),
      V(x, y, z),
      V(1, 1, 1),
      col,
    );
  }
  bake() {
    const g = new T.BufferGeometry();
    for (const [name, data] of [
      ['position', this.pos],
      ['color', this.colors],
      ['normal', this.normals],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}
const gold = '#dca255',
  red = '#8c3020',
  ink = '#263739',
  wood = '#502a1c',
  stone = '#8b8b7c';
function pavilion(b: Batch, x: number, z: number) {
  const y = groundHeight(x, z);
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++) {
      b.block(x + i * 0.78, y - 0.076, z + j * 0.78, 0.769, 0.26, 0.769, (i + j) % 2 ? '#848577' : '#9c9c88');
    }
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const p = x + 2 * i,
        r = z + 2 * j;
      b.rod(V(p, y, r), V(p, y + 4, r), 0.17, red);
      for (const h of [0.4, 3.25, 3.7]) b.rod(V(p, y + h, r), V(p, y + h + 0.08, r), 0.204, gold);
      b.block(p, y + 0.15, r, 0.58, 0.4, 0.58, stone);
      b.block(p, y + 3.55, r, 0.78, 0.26, 0.78, wood);
      b.block(p, y + 3.77, r, 1.12, 0.2, 1.12, red);
      b.rod(V(p, y + 3.05, r), V(p + i * 0.97, y + 4.1, r + j * 0.97), 0.095, wood);
    }
  for (const s of [-2, 2]) {
    b.block(x + s, y + 3.85, z, 0.25, 0.38, 5.6, red);
    b.block(x, y + 3.85, z + s, 5.6, 0.38, 0.25, red);
    b.block(x + s, y + 3.72, z, 0.27, 0.045, 5.63, gold);
    b.block(x, y + 3.72, z + s, 5.63, 0.045, 0.27, gold);
  }
  // Swept hip roof. Each tile roll follows its own curved section from eave to finial.
  for (let side = 0; side < 4; side++) {
    const a = (side * PI) / 2;
    function at(u: number, t: number) {
      const d = 3.32 * (1 - t) + 0.045;
      return V(
        x + d * (sin(a) + u * cos(a)),
        y + 3.98 + 2.7 * t ** 2 + 0.57 * u ** 4 * (1 - t) ** 3,
        z + d * (cos(a) - u * sin(a)),
      );
    }
    const pts: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 12 - 1;
      for (let j = 0; j <= 8; j++) {
        const p = at(u, j / 8);
        pts.push(p.x, p.y, p.z);
        const k = i * 9 + j;
        if (i && j) idx.push(k - 10, k - 1, k, k - 10, k, k - 9);
        if (j && i < 24 && i % 2 === 0) b.rod(at(u, (j - 1) / 8), p, i === 0 ? 0.09 : 0.036, i === 0 ? gold : '#45605e');
      }
      if (i) b.rod(at(u - 1 / 12, 0), at(u, 0), 0.085, ink);
    }
    const panel = new T.BufferGeometry();
    panel.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    panel.setIndex(idx);
    panel.computeVertexNormals();
    b.put(panel, V(0, 0, 0), V(1, 1, 1), ink);
  }
  b.turned(
    x,
    y + 6.65,
    z,
    [
      [0.23, 0],
      [0.2, 0.12],
      [0.09, 0.21],
      [0.16, 0.38],
      [0, 0.9],
    ],
    gold,
  );
  b.block(x, y + 3.6, z, 4.4, 0.2, 0.28, wood);
  b.rod(V(x, y + 2.7, z), V(x, y + 3.6, z), 0.065, gold);
  b.turned(
    x,
    y + 0.83,
    z,
    [
      [0.69, 0.03],
      [0.79, 0],
      [0.78, 0.12],
      [0.65, 0.25],
      [0.57, 1.51],
      [0.51, 1.7],
      [0.34, 1.84],
      [0.05, 1.89],
    ],
    '#597060',
  );
  for (const h of [0.1, 0.31, 1.33, 1.48, 1.63]) {
    const r = h < 0.15 ? 0.8 : h < 0.4 ? 0.676 : 0.61;
    b.turned(
      x,
      y + 0.83 + h,
      z,
      [
        [r - 0.07, -0.05],
        [r, 0],
        [r, 0.04],
        [r - 0.07, 0.08],
      ],
      gold,
    );
  }
  for (let j = 0; j < 18; j++) {
    const a = (j * PI) / 9;
    b.rod(
      V(x + 0.65 * sin(a), y + 1.17, z + 0.65 * cos(a)),
      V(x + 0.585 * sin(a), y + 2.15, z + 0.585 * cos(a)),
      0.019,
      '#a38950',
    );
  }
}
// Uneven courses with a sheared joint plane. Shared vertices round the chipped edges.
// Eight deterministic variants keep the outcrops cheap to bake.
function granite(seed: number) {
  const pos: number[] = [],
    idx: number[] = [],
    shades: number[] = [];
  const section = [
    [-1, 0.37],
    [-0.81, 0.93],
    [-0.19, 1],
    [0.61, 0.92],
    [0.88, 0.76],
    [1, 0.32],
  ];
  const sides = 9;
  const lean = 0.19 * sin(seed * 2.7);
  for (const [j, [y, r]] of section.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = ((i + 0.18 * sin(i * 7 + seed)) * 2 * PI) / sides;
      const radius = r * (1 + 0.15 * sin(a * 3.1 + seed) + 0.105 * sin(i * 13 + j * 8 + seed));
      const k = pos.length / 3;
      pos.push(radius * cos(a) + lean * y, y + 0.085 * r * cos(a * 2 + seed), radius * sin(a) + y * 0.12);
      shades.push(0.68 + 0.28 * (y + 1) * 0.5 + 0.09 * sin(i * 9 + seed));
      if (j > 0) {
        const next = i === sides - 1 ? k - sides + 1 : k + 1;
        idx.push(k - sides, k, next, next, next - sides, k - sides);
      }
    }
  }
  const top = pos.length / 3 - sides;
  for (let i = 1; i < sides - 1; i++) idx.push(0, i, i + 1, top, top + i + 1, top + i);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('shade', new T.Float32BufferAttribute(shades, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Follow contours on the two near-vertical scarps. Embed most of each lens
// in the cliff so its silhouette breaks up without covering the walkable shelves.
function crags(b: Batch) {
  let seed = 72;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const variants = Array.from({ length: 8 }, (_, i) => granite(i));
  const slab = (x: number, y: number, z: number, w: number, h: number, d: number, wet = false) => {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0.13 * random(), 0.45 * random() - 0.23, 0.26 * random() - 0.12));
    const colors = wet ? ['#454e4b', '#465552', '#52635e'] : ['#636862', '#646d62', '#7d8076', '#555f59', '#60645f'];
    b.put(
      variants[Math.abs(Math.floor(x * 4 + y * 7)) % variants.length],
      V(x, y, z),
      V(w, h, d),
      colors[Math.floor(random() * colors.length)],
      q,
    );
  };
  for (const side of [-1, 1]) {
    for (let line = 0; line < 32; line++) {
      const x = CX + side * (6 + line * 1.23),
        z = 205 + random() * 22;
      const bottom = groundHeight(x, z),
        top = groundHeight(x, z + 10);
      if (top < bottom + 5) continue;
      const w = 1.1 + random() * 2.4;
      for (let h = bottom + 2; h < top; h += 1 + random() * 3.1) {
        let r = z;
        while (r < z + 10 && groundHeight(x, r) < h) r += 0.35;
        slab(x, h, r, w * (0.65 + random() * 0.7), 1.5 + random() * 2.4, 1.1 + random() * 2, line < 6);
      }
    }
    // Long fissures beside the upper curtain.
    for (let i = 0; i < 13; i++) {
      const x = CX + side * (5 + i * 1.45);
      for (let j = 0; j < 8; j++) {
        const h = 20 + j * 5.1 + random() * 3;
        slab(x, h, 228 + (h - 17) / 9.5, 1.35 + random() * 1.9, 3.6 + random() * 4, 0.8 + random() * 2.4, i < 3);
      }
    }
    for (let i = 0; i < 36; i++) {
      const x = CX + side * (9 + random() * 12),
        z = 158 + random() * 50,
        h = groundHeight(x, z);
      if (h > 2.8 || h < -2.6 || Math.abs(z - BRIDGE_Z) < 3) continue;
      slab(x, h, z, 0.32 + random() * 0.62, 0.16 + random() * 0.31, 0.36 + random() * 0.64, h < 0);
    }
  }
  for (let i = 0; i < 5; i++) {
    slab(CX - 0.9 + i * 0.35, 14.3 - 4 * i, 215.7 - i * 0.9, 1.25 + i * 0.37, 4.4, 2.6 + i * 0.15, true);
  }
  for (let i = 0; i < 12; i++) {
    const x = CX + (i - 6) * 1.8;
    if (Math.abs(x - CX) > 5) slab(x, 54.9, 232, 2, 1 + random() * 2, 2.6, true);
  }
}

export function valleyStone() {
  const b = new Batch();
  for (const [i, { x, y, z, underside }] of bridge.entries()) {
    b.block(x, y - 0.48, z, 0.997, 0.91, 4, stone);
    for (let j = 0; j < 4; j++)
      b.block(x, y - 0.09, z - 1.56 + j * 1.04, 0.987, 0.18, 1.026, ['#b8b4a1', '#9e9e93', '#acab9f'][(i + 2 * j) % 3]);
    for (const side of [-1, 1]) {
      const r = z + side * 1.94;
      b.block(x, y - 0.95, r, 1, 0.28, 0.32, '#716f60');
      if (side === 1) b.block(x, (y - 0.87 + underside) / 2, z, 0.995, y - 0.87 - underside, 3.82, i % 2 ? '#737166' : '#777769');
      if (i % 3 !== 0) b.block(x, y + 0.37, r, 0.106, 0.72, 0.106, wood);
      if (i % 3 === 0 || i === 47) {
        b.block(x, y + 0.44, r, 0.24, 0.96, 0.24, stone);
        b.block(x, y + 0.94, r, 0.35, 0.13, 0.35, '#d1c5a6');
        if (i % 12 === 0 || i === 47) {
          b.block(x, y + 1.23, r, 0.28, 0.48, 0.28, '#ffbe61');
          b.block(x, y + 1.5, r, 0.53, 0.1, 0.53, ink);
          b.rod(V(x, y + 1.5, r), V(x, y + 1.69, r), 0.06, gold);
        }
        if (i > 0) {
          const last = bridge[i === 47 ? 45 : i - 3];
          for (const h of [0.35, 0.78]) b.rod(V(last.x, last.y + h, r), V(x, y + h, r), 0.068, red);
        }
      }
    }
  }
  for (const { x, z } of bells) pavilion(b, x, z);
  // Wayside stone lamps. Pairs step out of the village and follow each fork.
  for (const line of [trail, east])
    for (let i = 1; i < line.length; i++) {
      const [x0, z0] = line[i - 1],
        [x, z] = line[i],
        l = Math.hypot(x - x0, z - z0);
      const a = (x + x0) / 2 + (3 * (z - z0)) / l,
        c = (z + z0) / 2 - (3 * (x - x0)) / l;
      if (bells.some((k) => Math.hypot(k.x - a, k.z - c) < 6)) continue;
      const h = groundHeight(a, c);
      b.turned(
        a,
        h,
        c,
        [
          [0.38, -0.22],
          [0.38, 0.18],
          [0.15, 0.34],
          [0.13, 1.2],
          [0.41, 1.29],
          [0.35, 1.38],
        ],
        stone,
      );
      b.block(a, h + 1.6, c, 0.4, 0.46, 0.4, '#ffce87');
      b.turned(
        a,
        h + 1.8,
        c,
        [
          [0.6, 0],
          [0.52, 0.09],
          [0.17, 0.26],
          [0.11, 0.41],
          [0, 0.5],
        ],
        ink,
      );
    }
  // One vertex buffer, one draw. Far away only draw the buildings and
  // bridge. The terrain already forms the cliff face.
  const architecture = b.indices.length;
  crags(b);
  const geometry = b.bake();
  geometry.userData.farCount = architecture;
  return geometry;
}

// Same ballistic curve for every strand. UV.y follows flight time, so the water accelerates as it falls.
function cataracts() {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  function sheet(dx: number, z: number, y: number, drop: number, reach: number, width: number) {
    const base = pos.length / 3;
    for (let j = 0; j <= 28; j++)
      for (let i = 0; i <= 48; i++) {
        const u = i / 48,
          t = j / 28,
          s = u * 2 - 1;
        const x = CX + dx + width * s * (0.92 + 0.38 * t * t) + t * 0.32 * sin(9 * s + dx) + 0.14 * dx * t;
        pos.push(
          x,
          y - t * t * drop + 0.12 * sin(12 * s + 4 * t),
          z - reach * t * (1 + 0.11 * sin(5 * s + dx)) + 0.28 * sin(14 * s + t * 3) + 0.13 * cos(27 * s),
        );
        uv.push(u, t);
        const k = base + j * 49 + i;
        if (i && j) idx.push(k - 50, k - 49, k, k - 50, k, k - 1);
      }
  }
  sheet(-1.8, 233.4, 55.93, 39, 11, 3.48);
  sheet(2.92, 233.4, 55.93, 39, 8.7, 1.61);
  sheet(5.9, 233.4, 55.93, 39, 9.4, 0.49);
  sheet(-5.35, 217.6, 18.05, 21, 13.2, 3.68);
  sheet(4.84, 217.6, 18.05, 21, 10.8, 2.75);
  sheet(8.61, 217.6, 18.05, 21, 14.1, 0.81);
  sheet(-10.15, 217.6, 18.05, 21, 11.62, 0.61);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false });
  m.forceSinglePass = true;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { flowTime: WATER_U.uTime, daylight: WATER_U.uDay, foam: { value: landDetail() } });
    sh.vertexShader =
      'varying vec2 jet;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\njet=uv;');
    sh.fragmentShader =
      'uniform sampler2D foam;uniform float flowTime,daylight;varying vec2 jet;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
 vec2 a=vec2(jet.x*1.9+.015*sin(28.*jet.y-13.*flowTime),jet.y*.52-flowTime*.27);
 float f=texture2D(foam,a).b*.65+texture2D(foam,a*vec2(2.3,1.6)+vec2(.61,flowTime*.12)).b*.35;
 float spray=smoothstep(.57,1.,jet.y);
 float edge=smoothstep(0.,.18,min(jet.x,1.-jet.x)+.26*(f-.5));
 vec3 water=mix(vec3(.11,.39,.45),vec3(.91,1.,1.),smoothstep(.23,.68,f+spray*.13));
 diffuseColor=vec4(water*(.17+.93*daylight),edge*clamp(.23+f+spray*.1,0.,1.));
 `,
      );
  };
  const mesh = new T.Mesh(g, m);
  mesh.renderOrder = 2;
  return mesh;
}
export function valleyScene() {
  const root = new T.Group();
  const finish = new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true, roughness: 0.81 });
  finish.onBeforeCompile = (sh) => {
    sh.uniforms.patina = { value: landDetail() };
    sh.vertexShader =
      'varying vec3 pStone;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npStone=position;');
    sh.fragmentShader =
      'varying vec3 pStone;uniform sampler2D patina;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
 #include <color_fragment>
 vec2 faceUV=vec2(pStone.x+.66*pStone.z,pStone.y-.32*pStone.z);
 vec4 fleck=texture2D(patina,faceUV*vec2(.17,.36));
 float band=texture2D(patina,faceUV*vec2(.032,.13)).b;
 float cliff=smoothstep(201.,215.,pStone.z);
 diffuseColor.rgb*=1.+(.5+cliff)*(.42*(fleck.a-.5)+.68*(band-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.096,.041),cliff*.65*smoothstep(.56,.77,band+.24*(fleck.b-.5)));
 `,
      );
  };
  finish.customProgramCacheKey = () => 'falls-patina-1';
  const stonework = new T.Mesh(valleyStone(), withSnow(finish));
  stonework.castShadow = stonework.receiveShadow = true;
  root.add(stonework, cataracts());
  const shelf = new T.Mesh(new T.PlaneGeometry(23, 17), new T.MeshStandardMaterial({ color: '#48999a', roughness: 0.23 }));
  shelf.rotation.x = -PI / 2;
  shelf.position.set(CX, 17.86, 224.45);
  root.add(shelf);
  const head = new T.Mesh(new T.PlaneGeometry(13, 6), shelf.material);
  head.rotation.x = -PI / 2;
  head.position.set(CX, 55.8, 235.05);
  const drops = new Float32Array(3 * 400);
  const g = new T.BufferGeometry(),
    attr = new T.BufferAttribute(drops, 3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position', attr);
  const spray = new T.Points(
    g,
    new T.PointsMaterial({ color: '#d2f5fa', size: 0.26, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  g.boundingSphere = new T.Sphere(V(CX, 10, 213), 28);
  spray.renderOrder = 3;
  root.add(spray);
  const lantern = new T.LatheGeometry(
    [
      [0.01, -0.23],
      [0.24, -0.22],
      [0.28, 0.1],
      [0.21, 0.26],
      [0.01, 0.25],
    ].map((p) => new T.Vector2(...p)),
    8,
  );
  const lamps = new T.InstancedMesh(lantern, new T.MeshBasicMaterial({ color: '#ffca63' }), 27);
  lamps.boundingSphere = new T.Sphere(V(CX, 0, 176), 60);
  root.add(lamps);
  root.add(head);
  const hazeGeo = new T.BufferGeometry();
  const hazePos = new T.BufferAttribute(new Float32Array(48 * 3), 3).setUsage(T.DynamicDrawUsage);
  hazeGeo.setAttribute('position', hazePos);
  hazeGeo.boundingSphere = g.boundingSphere;
  const hazeMat = new T.PointsMaterial({ color: '#cbf3ff', transparent: true, size: 5, opacity: 0.24, depthWrite: false });
  hazeMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec2 mist=gl_PointCoord*2.-1.;
 diffuseColor.a*=pow(max(0.,1.-dot(mist,mist)),2.);
 #include <opaque_fragment>`,
    );
  };
  const mist = new T.Points(hazeGeo, hazeMat);
  mist.renderOrder = 4;
  root.add(mist);
  const transform = new T.Matrix4();
  function update(t: number, mask: number, near = true) {
    stonework.geometry.setDrawRange(0, near ? Infinity : stonework.geometry.userData.farCount);
    stonework.castShadow = near;
    lamps.visible = spray.visible = mist.visible = near;
    if (!near) return;
    for (let i = 0; i < hazePos.count; i++) {
      const k = (i * 0.617 + t * 0.35) % 1,
        high = i % 3 === 0;
      hazePos.setXYZ(
        i,
        CX + sin(i * 3.97) * (high ? 5 : 9) + k * sin(t + i) * 2,
        (high ? 17.85 : WATER_Y) + k * k * 3.4,
        (high ? 223 : 205) + cos(i * 4.2) - k * 3,
      );
    }
    hazePos.needsUpdate = true;
    hazeMat.opacity = 0.085 + 0.18 * WATER_U.uDay.value;
    let count = 0;
    for (const [i, b] of bells.entries())
      if (mask & (1 << i)) lamps.setMatrixAt(count++, transform.makeTranslation(b.x, groundHeight(b.x, b.z) + 3.07, b.z));
    if (mask === 7)
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4 + t * 0.065,
          r = 4 + (i % 9);
        lamps.setMatrixAt(
          count++,
          transform.makeTranslation(CX + cos(a) * r, WATER_Y + 0.28 + 0.09 * sin(2 * t + i), 191 + sin(a) * r),
        );
      }
    lamps.count = count;
    lamps.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < drops.length / 3; i++) {
      const k = (t * (0.55 + (i % 11) * 0.047) + i * 0.618) % 1,
        high = i % 3 === 0;
      attr.setXYZ(
        i,
        CX + sin(i * 72.1) * (high ? 6 : 9) + cos(i) * k * 3,
        (high ? 17.7 : WATER_Y) + k * (1 - k) * (3 + (i % 10)),
        (high ? 223 : 206) + sin(i) * 1.2 - k * (2 + (i % 6)),
      );
    }
    attr.needsUpdate = true;
  }
  return { root, update };
}
