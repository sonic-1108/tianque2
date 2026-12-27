import * as THREE from 'three';

const boneName = (b: THREE.Bone) => b.name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '');

/** Both the regular and the compact models have a head and sometimes a separate crown joint. */
export function headJoints(mesh: THREE.SkinnedMesh) {
  const names = mesh.skeleton.bones.map(boneName);
  return new THREE.Vector2(names.indexOf('head'), names.indexOf('headtopend'));
}

const checked = new WeakSet<THREE.BufferGeometry>();

/**
 * A single curved subdivision pass for coarse portrait meshes. Project each new edge midpoint towards
 * both tangent planes, leaving the nose, lips and the original silhouette landmarks in place.
 * Only shared interior edges are split, so UV islands and hard seams cannot pull apart. This runs once
 * per streamed geometry, before it is shared by all the villagers who wear that model.
 */
export function refineHead(mesh: THREE.SkinnedMesh) {
  const geo = mesh.geometry;
  if (checked.has(geo)) return;
  checked.add(geo);
  const { position, normal, skinIndex, skinWeight } = geo.attributes;
  if (!geo.index || !position || !normal || !skinIndex || !skinWeight || geo.groups.length ||
      Object.keys(geo.morphAttributes).length || position.count > 32000 || geo.userData.portrait) return;
  const joints = headJoints(mesh);
  if (joints.x < 0) return;
  const count = position.count;
  const mask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    let weight = 0;
    for (let k = 0; k < 4; k++) {
      const j = skinIndex.getComponent(i, k);
      if (j === joints.x || j === joints.y) weight += skinWeight.getComponent(i, k);
    }
    if (weight >= 0.8) mask[i] = 1;
  }
  const indices = geo.index.array;
  const key = (a: number, b: number) => Math.min(a, b) * count + Math.max(a, b);
  const edges = new Map<number, number>();
  for (let i = 0; i < indices.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[i + k], b = indices[i + (k + 1) % 3];
      if (!mask[a] || !mask[b]) continue;
      const edge = key(a, b);
      edges.set(edge, (edges.get(edge) ?? 0) + 1);
    }
  }
  const na = new THREE.Vector3(), nb = new THREE.Vector3();
  let n = count;
  for (const [edge, uses] of edges) {
    const a = Math.floor(edge / count), b = edge % count;
    // Keep the original facets at sharp creases and open boundaries.
    if (uses !== 2 || na.fromBufferAttribute(normal, a).dot(nb.fromBufferAttribute(normal, b)) < 0.65) edges.delete(edge);
    else edges.set(edge, n++);
  }
  if (n === count || n - count > 6800) return;

  // Preserving component type and normalization matters for both the quantized MeshOpt and float rigs.
  const attrs: Record<string, THREE.BufferAttribute> = {};
  for (const [name, src] of Object.entries(geo.attributes)) {
    const ArrayType = src.array.constructor as THREE.TypedArrayConstructor;
    const dst = attrs[name] = new THREE.BufferAttribute(new ArrayType(n * src.itemSize), src.itemSize, src.normalized);
    if (src instanceof THREE.BufferAttribute) dst.array.set(src.array);
    else for (let i = 0; i < count; i++) {
      for (let k = 0; k < src.itemSize; k++) dst.setComponent(i, k, src.getComponent(i, k));
    }
    if (name === 'position' || name === 'normal' || name === 'skinIndex' || name === 'skinWeight') continue;
    for (const [edge, index] of edges) {
      const a = Math.floor(edge / count), b = edge % count;
      for (let k = 0; k < src.itemSize; k++) dst.setComponent(index, k, (src.getComponent(a, k) + src.getComponent(b, k)) / 2);
    }
  }

  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), delta = new THREE.Vector3();
  const weights = new Map<number, number>();
  for (const [edge, i] of edges) {
    const a = Math.floor(edge / count), b = edge % count;
    pa.fromBufferAttribute(position, a);
    pb.fromBufferAttribute(position, b);
    na.fromBufferAttribute(normal, a).normalize();
    nb.fromBufferAttribute(normal, b).normalize();
    delta.subVectors(pb, pa);
    pa.lerp(pb, 0.5).addScaledVector(na, -0.125 * delta.dot(na)).addScaledVector(nb, 0.125 * delta.dot(nb));
    attrs.position.setXYZ(i, pa.x, pa.y, pa.z);
    na.add(nb).normalize();
    attrs.normal.setXYZ(i, na.x, na.y, na.z);
    // Joint slots are sorted by influence, so adjacent vertices need not use the same order.
    weights.clear();
    for (const v of [a, b]) {
      for (let k = 0; k < 4; k++) {
        const joint = skinIndex.getComponent(v, k);
        const w = skinWeight.getComponent(v, k);
        if (w > 0) weights.set(joint, (weights.get(joint) ?? 0) + w);
      }
    }
    const keep = [...weights].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = keep.reduce((s, p) => s + p[1], 0);
    let rest = 1;
    for (let k = keep.length - 1; k >= 0; k--) {
      attrs.skinIndex.setComponent(i, k, keep[k][0]);
      attrs.skinWeight.setComponent(i, k, k ? keep[k][1] / sum : rest);
      rest -= attrs.skinWeight.getComponent(i, k);
    }
  }

  const tris: number[] = [];
  // Rotate the three corners so one split always lies along a-b and a second along b-c.
  const split = (a: number, b: number, c: number, ab: number, bc?: number) => {
    tris.push(a, ab, c);
    if (bc === undefined) tris.push(ab, b, c);
    else tris.push(ab, b, bc, ab, bc, c);
  };
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    const ab = edges.get(key(a, b)), bc = edges.get(key(b, c)), ca = edges.get(key(c, a));
    if (ab && bc && ca) tris.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    else if (ab && !ca) split(a, b, c, ab, bc);
    else if (bc) split(b, c, a, bc, ca);
    else if (ca) split(c, a, b, ca, ab);
    else tris.push(a, b, c);
  }
  for (const [name, attr] of Object.entries(attrs)) geo.setAttribute(name, attr);
  geo.setIndex(tris);
  geo.userData.portrait = true;
}

type Joint = { bone: THREE.Object3D; base: THREE.Quaternion };

const world = new THREE.Quaternion(), offset = new THREE.Quaternion(), angles = new THREE.Euler();

/** Rotate around the body's world axes, independent of the artist's bone axes. */
function rotate(joint: Joint, facing: number, pitch: number, turn: number, roll: number) {
  const { bone, base } = joint;
  base.copy(bone.quaternion);
  bone.parent!.getWorldQuaternion(world);
  offset.setFromEuler(angles.set(0, -facing, 0)).multiply(world);
  world.setFromEuler(angles.set(pitch, turn, roll, 'YXZ')).multiply(offset);
  bone.quaternion.premultiply(offset.invert().multiply(world));
}

/** A conversation bends the upper body over planted feet. The neck follows the other speaker's
 * height and direction. Undo both offsets before evaluating the next clip, including constant tracks. */
export class PortraitPose {
  private head?: Joint;
  private chest?: Joint;
  private applied = false;
  private yaw = 0;
  private pitch = 0;
  private bow = 0;
  private weight = 0;
  private time = 0;
  private bank = 0;
  private drive = 0;
  private heading?: number;
  private fall = 0;
  private landing = 0;

  constructor(root: THREE.Object3D) {
    root.traverse((b) => {
      if (!(b instanceof THREE.Bone)) return;
      const key = boneName(b);
      if (key === 'head') this.head = { bone: b, base: b.quaternion.clone() };
      if (key === 'spine2') this.chest = { bone: b, base: b.quaternion.clone() };
    });
  }

  restore() {
    if (!this.applied) return;
    if (this.head) this.head.bone.quaternion.copy(this.head.base);
    if (this.chest) this.chest.bone.quaternion.copy(this.chest.base);
    this.applied = false;
  }

  step(dt: number, facing: number, id: number, relaxed: boolean, bow: number, yaw: number, pitch: number,
    stride = 0, vertical = 0, grounded = true) {
    if (!this.head) return;
    this.weight = THREE.MathUtils.damp(this.weight, relaxed ? 1 : 0, 10, dt);
    this.bow = THREE.MathUtils.damp(this.bow, bow, 14, dt);
    this.yaw = THREE.MathUtils.damp(this.yaw, yaw, 6, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, pitch, 6, dt);
    // Upper-body follow-through only. The root and feet stay on their authored
    // locomotion tracks and a sharp camera reversal never flips the shoulders.
    const delta = facing - (this.heading ?? facing);
    this.heading = facing;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const bank = dt > 0 ? THREE.MathUtils.clamp(turn / dt, -3.5, 3.5) * -.035 * stride : 0;
    this.bank = THREE.MathUtils.damp(this.bank, bank, 9, dt);
    this.drive = THREE.MathUtils.damp(this.drive, stride * .065, 8, dt);
    if (grounded && this.fall < -3) this.landing = Math.min(.14, -this.fall * .013);
    this.fall = grounded ? 0 : vertical;
    this.landing *= Math.exp(-dt * 10);
    if (this.weight + this.bow + Math.abs(this.bank) + this.drive + this.landing < .001) return;

    this.time += dt;
    const phase = this.time + id * 2.39996;
    const breath = Math.sin(phase * 1.64) * this.weight;
    const glance = 0.045 * Math.sin(phase * 1.2) * Math.sin(phase * 0.73);
    const forward = this.drive + this.landing;
    if (this.chest) rotate(this.chest, facing, this.bow - breath * 0.013 + forward, 0, this.bank);
    rotate(this.head, facing, (this.pitch + Math.sin(phase * 1.85) * 0.017) * this.weight + this.bow * 0.25 - forward * .55,
      (this.yaw + glance) * this.weight, Math.sin(phase * 0.83) * 0.014 * this.weight - this.bank * .65);
    this.applied = true;
  }
}
