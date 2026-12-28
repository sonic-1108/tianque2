// node --import tsx tools/models/export-hunter.mjs <output.glb>
// Preserve the original armature and motions. Bake our rigid attachments
// relative to the two bones and write glTF blink targets in delta space.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three-stdlib';
import { MeshoptDecoder } from 'meshoptimizer';
import { tailor, fitPortrait } from '../../src/render/cast.ts';
globalThis.self = globalThis;
const file = 'wanderer-piqiu.glb';
const source = fs.readFileSync('public/models/' + file);
const bytes = source.readUInt32LE(12);
const doc = JSON.parse(source.subarray(20, 20 + bytes).toString());
const bin = source.subarray(28 + bytes);
const data = [];
let byteLength = 0;
function append(buf) {
  const block = { buffer: 0, byteOffset: byteLength, byteLength: buf.byteLength };
  data.push(buf, Buffer.alloc((4 - (buf.byteLength % 4)) % 4));
  byteLength += buf.byteLength + ((4 - (buf.byteLength % 4)) % 4);
  return block;
}
await MeshoptDecoder.ready;
for (const view of doc.bufferViews) {
  const ext = view.extensions?.EXT_meshopt_compression;
  let b;
  if (ext) {
    b = Buffer.alloc(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(
      b,
      ext.count,
      ext.byteStride,
      bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength),
      ext.mode,
      ext.filter,
    );
    delete view.extensions;
  } else b = bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  Object.assign(view, append(b));
}
for (const key of ['extensionsUsed', 'extensionsRequired']) doc[key] = doc[key].filter((x) => x !== 'EXT_meshopt_compression');
function pack(skipImages = false) {
  doc.buffers = [{ byteLength }];
  const model = structuredClone(doc);
  if (skipImages) {
    for (const k of ['textures', 'images', 'materials']) delete model[k];
    for (const m of model.meshes) for (const p of m.primitives) delete p.material;
  }
  const header = Buffer.from(JSON.stringify(model)),
    length = Math.ceil(header.length / 4) * 4;
  const h = Buffer.alloc(28 + length, 32);
  [0x46546c67, 2, h.length + byteLength, length, 0x4e4f534a].forEach((x, i) => h.writeUInt32LE(x, i * 4));
  header.copy(h, 20);
  h.writeUInt32LE(byteLength, 20 + length);
  h.writeUInt32LE(0x004e4942, 24 + length);
  return Buffer.concat([h, ...data]);
}
async function decode() {
  const b = pack(true);
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
}
function accessor(array, itemSize, bounds = false) {
  const view = doc.bufferViews.push(append(Buffer.from(array.buffer, array.byteOffset, array.byteLength))) - 1;
  const a = {
    bufferView: view,
    componentType: array instanceof Float32Array ? 5126 : array instanceof Uint32Array ? 5125 : 5123,
    count: array.length / itemSize,
    type: ['', 'SCALAR', 'VEC2', 'VEC3', 'VEC4'][itemSize],
  };
  if (bounds) {
    const box = new T.Box3().setFromArray(array);
    a.min = box.min.toArray();
    a.max = box.max.toArray();
  }
  return doc.accessors.push(a) - 1;
}
const { scene } = await decode();
scene.updateMatrixWorld(true);
const scale = 1.8 / new T.Box3().setFromObject(scene).getSize(new T.Vector3()).y;
tailor(scene, file, scale);
fitPortrait(scene, file, scale);
const sourceImage =
  doc.images.push({
    bufferView: doc.bufferViews.push(append(fs.readFileSync('public/textures/wuxia-cast.png'))) - 1,
    mimeType: 'image/png',
  }) - 1;
const tex = doc.textures.push({ source: sourceImage }) - 1;
const labels = ['Auricle', 'Hair', 'Hairpin', 'Skin', 'Cornea'];
scene.traverse((o) => {
  if (o.isSkinnedMesh) {
    doc.meshes[0].primitives[0].indices = accessor(o.geometry.index.array, 1);
    return;
  }
  if (!o.isMesh || !o.userData.weapon) return;
  const geo = o.geometry;
  const a = geo.attributes;
  const face = o === o.parent.userData.features,
    eye = o === o.parent.userData.cornea;
  const name = o.parent.userData.features ? labels[o.parent.children.indexOf(o)] : 'Inner robe';
  const attrs = { POSITION: accessor(a.position.array, 3, true), NORMAL: accessor(a.normal.array, 3) };
  if (!eye) attrs.COLOR_0 = accessor(a.color.array, 3);
  const pbr = { roughnessFactor: eye ? 0.12 : o.material.roughness, metallicFactor: o.material.metalness ?? 0 };
  if (face) {
    const uv = a.uv.clone();
    for (let i = 0; i < uv.count; i++) {
      const w = a.flank.getZ(i);
      // Route the UV around the eye socket on the way to the cheek.
      const t = T.MathUtils.smoothstep(w, 0.62, 1);
      const side = (266 + Math.sign(a.position.getX(i)) * 141) / 1536;
      const path = T.MathUtils.lerp(uv.getX(i), side, Math.min(1, 2 * w));
      uv.setXY(
        i,
        T.MathUtils.lerp(path, a.flank.getX(i), t),
        1 - T.MathUtils.lerp(uv.getY(i), a.flank.getY(i), T.MathUtils.smoothstep(w, 0.06, 0.7)),
      );
    }
    attrs.TEXCOORD_0 = accessor(uv.array, 2);
    pbr.baseColorTexture = { index: tex };
  }
  const material = { name, pbrMetallicRoughness: pbr, doubleSided: !face };
  if (eye) {
    material.alphaMode = 'BLEND';
    pbr.baseColorFactor = [1, 1, 1, 0.026];
  }
  const primitive = { attributes: attrs, indices: accessor(geo.index.array, 1), material: doc.materials.push(material) - 1 };
  const m = { name, primitives: [primitive] };
  if (geo.morphAttributes.position?.length) {
    const delta = geo.morphAttributes.position[0].array.map((x, i) => x - a.position.array[i]);
    primitive.targets = [{ POSITION: accessor(delta, 3, true) }];
    m.weights = [0];
    m.extras = { targetNames: ['Blink'] };
  }
  let transform = new T.Matrix4(),
    b = o;
  while (!b.isBone) {
    if (b.matrixAutoUpdate) b.updateMatrix();
    transform.premultiply(b.matrix);
    b = b.parent;
  }
  const target = doc.nodes.find((n) => n.name.replace(':', '') === b.name.replace(':', ''));
  assert.ok(target);
  const child = doc.nodes.push({ name, matrix: transform.toArray(), mesh: doc.meshes.push(m) - 1 }) - 1;
  (target.children ??= []).push(child);
});
const check = await decode();
assert.equal(check.animations.length, 2);
assert.ok(check.scene.getObjectByName('Skin').morphTargetDictionary.Blink === 0);
assert.ok(check.scene.getObjectByName('Hair'));
const output = pack();
assert.equal(output.readUInt32LE(8), output.length);
fs.writeFileSync(process.argv[2], output);
console.log(
  'Exported',
  output.length,
  'bytes',
  doc.meshes.map((x) => x.name),
);
