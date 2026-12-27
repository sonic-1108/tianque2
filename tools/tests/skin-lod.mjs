// From the repository root: node --import tsx tools/tests/skin-lod.mjs
// Test the decoded bind pose against the actual GLBs. Matching bone names alone
// doesn't catch a quantized mesh stretched by the wrong inverse bind matrices.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Vector3 } from 'three';
import { GLTFLoader, MeshoptDecoder, SkeletonUtils } from 'three-stdlib';
import { sharpen, blur, setMeshDetail } from '../../src/render/stream.ts';
import { refineHead } from '../../src/render/portrait.ts';

globalThis.self = globalThis;
const loader = new GLTFLoader().setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? MeshoptDecoder() : MeshoptDecoder);
const root = 'public/models/';

async function read(path) {
  // Strip image references for Node. Leave the packed vertex buffers intact.
  const src = fs.readFileSync(root + path);
  const size = src.readUInt32LE(12);
  const json = JSON.parse(src.subarray(20, 20 + size).toString());
  if (!json.skins?.length) return;
  for (const key of ['images', 'textures', 'materials', 'animations']) delete json[key];
  for (const mesh of json.meshes) for (const part of mesh.primitives) delete part.material;
  const header = Buffer.from(JSON.stringify(json));
  const padded = Math.ceil(header.length / 4) * 4;
  const data = Buffer.alloc(src.length - size + padded, 32);
  src.copy(data, 0, 0, 20);
  header.copy(data, 20);
  src.copy(data, 20 + padded, 20 + size);
  data.writeUInt32LE(padded, 12);
  data.writeUInt32LE(data.length, 8);
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '');
  scene.updateMatrixWorld(true);
  return scene;
}

function body(scene) {
  let mesh;
  scene?.traverse(o => { if (!mesh && o.isSkinnedMesh) mesh = o; });
  return mesh;
}

const v = new Vector3(), w = new Vector3();
let tested = 0, worst = 0;
function check(actual, reference, label) {
  assert.ok(actual.geometry === reference.geometry, label + ' geometry did not switch');
  for (let i = 0; i < reference.geometry.attributes.position.count; i += 17) {
    reference.getVertexPosition(i, v).applyMatrix4(reference.matrixWorld);
    actual.getVertexPosition(i, w).applyMatrix4(actual.matrixWorld);
    const error = v.distanceTo(w);
    assert.ok(error < .002, label + ' vertex ' + i + ' drifted by ' + error);
    worst = Math.max(worst, error);
  }
}

for (const name of fs.readdirSync(root + 'lo').filter(n => n.endsWith('.glb'))) {
  const low = await read('lo/' + name);
  const base = body(low);
  if (!base) continue;
  const actor = SkeletonUtils.clone(low);
  actor.updateMatrixWorld(true);
  const mesh = body(actor);
  for (const path of [name, 'mid/' + name]) {
    if (!fs.existsSync(root + path)) continue;
    const full = await read(path);
    const target = body(full);
    if (!target || target.skeleton.bones.length !== base.skeleton.bones.length) continue;
    sharpen(actor, full, true);
    check(mesh, target, path);
    refineHead(mesh);
    check(mesh, target, path + ' portrait');
    setMeshDetail(mesh, base.geometry);
    check(mesh, base, path + ' distant');
    setMeshDetail(mesh, target.geometry);
    check(mesh, target, path + ' close');
    blur(actor);
    check(mesh, base, path + ' unload');
    tested++;
  }
}
assert.ok(tested > 0, 'No skinned models tested');
console.log({ tested, worst });
