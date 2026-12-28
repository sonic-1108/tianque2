// From the repository root: node --import tsx tools/tests/skin-lod.mjs
// Test the decoded bind pose against the actual GLBs. Matching bone names alone
// doesn't catch a quantized mesh stretched by the wrong inverse bind matrices.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Vector3, Box3, MeshStandardMaterial, ShaderLib } from 'three';
import { GLTFLoader, MeshoptDecoder, SkeletonUtils } from 'three-stdlib';
import { sharpen, blur, setMeshDetail } from '../../src/render/stream.ts';
import { refineHead } from '../../src/render/portrait.ts';

import { prepareEyes, shadeEyes } from '../../src/render/eyes.ts';
import { eyeLandmarks } from '../../src/render/eyeLandmarks.ts';
import { applyCharacterShading } from '../../src/render/characterShading.ts';

globalThis.self = globalThis;
const eyeFiles = new Set();
function verifyEyes(scene, path) {
  const name = path.split('/').pop();
  const geo = body(scene)?.geometry;
  if (!geo) return;
  const positions = geo.attributes.position.array.slice();
  prepareEyes(scene, name, new Box3().setFromObject(scene).getSize(new Vector3()).y);
  const orbit = geo.attributes.tqOrbit;
  if (!eyeLandmarks[name.slice(0, -4)]) {
    assert.ok(!orbit, path + ' unsupported model');
    return;
  }
  assert.deepEqual(geo.attributes.position.array, positions, path + ' changed geometry');
  assert.equal(orbit?.count, geo.attributes.position.count, path + ' missing coordinates');
  eyeFiles.add(name);
  // Both centres should land on a front-facing layer even on coarse models.
  for (const side of [-32, 32]) {
    let best = Infinity;
    const q = geo.index.array;
    for (let i = 0; i < q.length; i += 3) {
      const a = q[i],
        b = q[i + 1],
        c = q[i + 2];
      const x = orbit.getX(a) - side * 8,
        y = orbit.getY(a);
      const dx = orbit.getX(b) - side * 8 - x,
        dy = orbit.getY(b) - y;
      const ex = orbit.getX(c) - side * 8 - x,
        ey = orbit.getY(c) - y;
      const det = dx * ey - dy * ex;
      if (!det) continue;
      const u = (y * ex - x * ey) / det,
        v = (x * dy - y * dx) / det;
      if (u >= 0 && v >= 0 && u + v <= 1)
        best = Math.min(best, Math.abs((1 - u - v) * orbit.getZ(a) + u * orbit.getZ(b) + v * orbit.getZ(c)) / 8);
    }
    assert.ok(best <= 11, path + ' eye depth drift at ' + side + ': ' + best);
  }
}
for (const player of [true, false]) {
  const mat = new MeshStandardMaterial();
  applyCharacterShading(mat, player, false, { x: 0, y: 1 });
  shadeEyes(mat, player ? 'hero-jianke.glb' : 'npc-elder.glb');
  const shader = { ...ShaderLib.standard, uniforms: {} };
  mat.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('tqSkinMask') && shader.fragmentShader.includes('tqEyeAmount'));
  assert.ok(shader.vertexShader.includes('tqOrbit'));
  assert.equal(shader.fragmentShader.includes('tqEyeLeft'), player);
  assert.equal(!!shader.uniforms.tqIris, player);
}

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
  verifyEyes(scene, path);
  return scene;
}

function body(scene) {
  let mesh;
  scene?.traverse((o) => {
    if (!mesh && o.isSkinnedMesh) mesh = o;
  });
  return mesh;
}

const v = new Vector3(),
  w = new Vector3();
let tested = 0,
  worst = 0;
function check(actual, reference, label) {
  assert.ok(actual.geometry === reference.geometry, label + ' geometry did not switch');
  for (let i = 0; i < reference.geometry.attributes.position.count; i += 17) {
    reference.getVertexPosition(i, v).applyMatrix4(reference.matrixWorld);
    actual.getVertexPosition(i, w).applyMatrix4(actual.matrixWorld);
    const error = v.distanceTo(w);
    assert.ok(error < 0.002, label + ' vertex ' + i + ' drifted by ' + error);
    worst = Math.max(worst, error);
  }
}

for (const name of fs.readdirSync(root + 'lo').filter((n) => n.endsWith('.glb'))) {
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
assert.equal(eyeFiles.size, Object.keys(eyeLandmarks).length);
console.log({ tested, worst, eyes: eyeFiles.size });
