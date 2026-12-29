import * as T from 'three';
export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

const up = V(0, 1, 0);
const box = new T.BoxGeometry(),
  post = new T.CylinderGeometry(1, 1, 1, 10),
  roll = new T.CylinderGeometry(1, 1, 1, 5, 1, true);
export class Batch {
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
