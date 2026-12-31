import * as T from 'three';
import { Batch, V } from './landmarkBatch';
const { PI, sin, cos } = Math,
  tau = PI * 2;
export const gold = '#f7c358',
  light = '#ffebaa',
  bronze = '#915029',
  black = '#271829',
  ruby = '#cd1d22',
  ivory = '#f7e5c4';
export type Pt = [number, number, number];
const ball = new T.SphereGeometry(1, 22, 15),
  tiny = new T.SphereGeometry(1, 10, 7);
export class Sculpture extends Batch {
  oval(p: Pt, r: Pt, c: string, tilt = 0) {
    this.put(
      Math.max(...r) > 0.16 ? ball : tiny,
      V(...p),
      V(...r),
      c,
      new T.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt),
    );
  }
  line(pts: Pt[], width: number, c: string, end = 1, count = pts.length * 3) {
    const path = new T.CatmullRomCurve3(pts.map((p) => V(...p))),
      sides = width > 0.048 ? 10 : 6;
    const geo = new T.TubeGeometry(path, count, width, sides),
      a = geo.attributes.position;
    for (let j = 0; j <= count; j++) {
      const p = path.getPointAt(j / count);
      for (let k = 0; k <= sides; k++) {
        const i = j * (sides + 1) + k,
          v = V(0, 0, 0)
            .fromBufferAttribute(a, i)
            .lerp(p, (1 - end) * (j / count) ** 1.6);
        a.setXYZ(i, v.x, v.y, v.z);
      }
    }
    geo.computeVertexNormals();
    this.put(geo, V(0, 0, 0), V(1, 1, 1), c);
  }
  hoop(p: Pt, r: number, w: number, c: string, flat = false) {
    this.put(
      new T.TorusGeometry(r, w, 7, 48),
      V(...p),
      V(1, 1, 1),
      c,
      new T.Quaternion().setFromAxisAngle(V(1, 0, 0), flat ? PI / 2 : 0),
    );
  }
  mesh(name: string, glow = false) {
    const mat = glow
      ? new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
      : new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.54, metalness: 0.15 });
    if (!glow)
      mat.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
 #include <emissivemap_fragment>
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float key=.34+.48*max(0.,dot(wn,vec3(.32,.8,-.48)));
 float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 totalEmissiveRadiance+=diffuseColor.rgb*key+vec3(.16,.095,.034)*rim;
 `,
        );
      };
    const mesh = new T.Mesh(this.bake(), mat);
    mesh.name = name;
    return mesh;
  }
}
export function series(n: number, f: (t: number) => Pt) {
  return Array.from({ length: n + 1 }, (_, k) => f(k / n));
}

const brass = '#975128',
  edge = '#ffdc8b';
export type Row = [number, number, number, number?, number?]; // height, half width and depth, centre Z and X
const pt = (x: number, y: number, z: number): Pt => [x, y, z];
export class Forge extends Sculpture {
  // Hand-shaped ring cross sections; normals run across tiers, with a sharp fold at gilded edges.
  loft(rows: Row[], color: string, n = 24, warp?: (p: Pt, t: number, j: number) => void) {
    const g = new T.BufferGeometry(),
      xyz: number[] = [],
      indices: number[] = [];
    rows.forEach(([y, w, d, z = 0, x = 0], j) => {
      for (let k = 0; k < n; k++) {
        const a = (k * tau) / n,
          p = pt(x + w * sin(a), y, z + d * cos(a));
        warp?.(p, a, j);
        xyz.push(...p);
        const m = j * n + k,
          l = j * n + ((k + 1) % n);
        if (j) indices.push(m - n, l - n, m, m, l - n, l);
      }
    });
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    this.put(g, V(0, 0, 0), V(1, 1, 1), color);
  }
  sheet(cols: number, rows: number, f: (u: number, v: number) => Pt, c: string) {
    const g = new T.PlaneGeometry(1, 1, cols, rows);
    for (let j = 0; j <= rows; j++)
      for (let k = 0; k <= cols; k++) g.attributes.position.setXYZ(j * (cols + 1) + k, ...f(k / cols, j / rows));
    g.computeVertexNormals();
    this.put(g, V(0, 0, 0), V(1, 1, 1), c);
  }
  // Ridged, tapered locks, feathers and repoussé ornaments. The central ridge picks up the key light.
  blade(a: Pt, b: Pt, c: Pt, w: number, col: string, h = 0.37, steps = 7) {
    const f = (u: number, v: number): Pt => {
      const m = 1 - v,
        dx = (b[0] - a[0]) * m + (c[0] - b[0]) * v,
        dy = (b[1] - a[1]) * m + (c[1] - b[1]) * v;
      const r = w * (0.65 + 0.72 * sin(PI * v)) * (1 - v * v) + 0.0003,
        l = Math.hypot(dx, dy) || 1;
      const q = (i: number) => a[i] * m * m + 2 * m * v * b[i] + c[i] * v * v;
      return [q(0) + (r * (u * 2 - 1) * dy) / l, q(1) - (r * (u * 2 - 1) * dx) / l, q(2) + r * h * sin(PI * u)];
    };
    this.sheet(4, steps, f, col);
    this.sheet(2, steps, (u, v) => f(1 - u, v).map((x, i) => (i === 2 ? x - 2 * (x - f(0, v)[2]) : x)) as Pt, col);
  }
  gem(x: number, y: number, z: number, w: number, h: number, c: string) {
    for (const [k, col] of [
      [1.2, brass],
      [1, edge],
      [0.77, c],
    ] as const) {
      this.put(new T.OctahedronGeometry(1), V(x, y, z + 0.034 * (1.2 - k)), V(k * w, k * h, 0.027), col);
    }
  }
  piece(name: string, metal = 0.36) {
    const mesh = this.mesh(name);
    const mat = mesh.material as T.MeshStandardMaterial;
    mat.metalness = metal;
    mat.roughness = 0.4;
    // Raking studio fill for the dark cave. Keep the recesses dark and let the gold edges catch a thin rim.
    mat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
 #include <emissivemap_fragment>
 vec3 eyeDir=normalize(vViewPosition);
 float rim=pow(1.-clamp(dot(eyeDir,normal),0.,1.),3.);
 vec3 lamp=normalize(vec3(-.53,.78,.61));
 float keyLight=clamp(.52+.48*dot(normal,lamp),0.,1.);
 float specularEdge=pow(max(dot(normal,normalize(lamp+eyeDir)),0.),29.);
 totalEmissiveRadiance+=diffuseColor.rgb*(.14+.71*keyLight*keyLight)
   +vec3(.78,.53,.23)*specularEdge*metalness*.66
   +rim*vec3(.15,.117,.078)*(.22+.85*metalness);
 `,
      );
    };
    return mesh;
  }
}
