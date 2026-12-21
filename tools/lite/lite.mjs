// 先糊后清 (owner 2026-12: let people in at once, near things first, blurry first then sharp). Makes, for every body
// and prop: a light copy with its textures cut to 256 px (lo/<name>.glb, what's loaded first) and, for bodies with
// clips, a file of the clips alone (anim/<name>.glb: the 散人 borrows only shadowblade's and monk's clips, not their
// bodies). The full file stays where it was and is loaded later, nearest first, for its textures.
// Run: npm i --prefix /tmp @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions sharp meshoptimizer
//      cp tools/lite/lite.mjs /tmp && ROOT=$PWD/public node /tmp/lite.mjs        (only files newer than their copies are redone)
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, prune, meshopt, resample, weld, simplify } from '@gltf-transform/functions';
import sharp from 'sharp';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const ROOT = process.env.ROOT || path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../public');
const SIZE = +(process.env.SIZE || 256);
const newer = (a, b) => !fs.existsSync(b) || fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs;

async function lite(src, dst, mid = false) {
  const doc = await io.read(src);
  // fewer triangles (a quarter, where that keeps the shape), the clips' needless keys dropped, all packed by meshopt.
  // `mid` (mid/<name>.glb): the same light body with its textures at 1024 webp, what's swapped on close by (a fifth of
  // the full file on most bodies)
  await doc.transform(mid ? textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 85 }) : textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [SIZE, SIZE], quality: 70 }), resample(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.25, error: 0.002 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  await io.write(dst, doc);
}
async function clipsOnly(src, dst) {
  const doc = await io.read(src);
  const root = doc.getRoot();
  if (!root.listAnimations().length) return false;
  for (const n of root.listNodes()) {
    n.setMesh(null);
    n.setSkin(null);
  }
  for (const m of root.listMeshes()) m.dispose();
  for (const s of root.listSkins()) s.dispose();
  for (const m of root.listMaterials()) m.dispose();
  for (const t of root.listTextures()) t.dispose();
  await doc.transform(prune({ keepLeaves: true }), resample());
  // rotations as normalized shorts (glTF allows it for animation outputs): half the bytes, and they pack far better
  const done = new Set();
  for (const a of root.listAnimations())
    for (const c of a.listChannels()) {
      if (c.getTargetPath() !== 'rotation') continue;
      const out = c.getSampler().getOutput();
      if (!out || done.has(out) || out.getComponentType() !== 5126) continue;
      done.add(out);
      const f = out.getArray(), q = new Int16Array(f.length);
      for (let i = 0; i < f.length; i++) q[i] = Math.round(Math.max(-1, Math.min(1, f[i])) * 32767);
      out.setArray(q).setNormalized(true);
    }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  await io.write(dst, doc);
  return true;
}
let before = 0, after = 0, n = 0;
for (const dir of ['models', 'props']) {
  for (const f of fs.readdirSync(path.join(ROOT, dir))) {
    if (!f.endsWith('.glb')) continue;
    const src = path.join(ROOT, dir, f), lo = path.join(ROOT, dir, 'lo', f), an = path.join(ROOT, dir, 'anim', f), md = path.join(ROOT, dir, 'mid', f);
    try {
      if (newer(src, lo)) await lite(src, lo);
      if (newer(src, md)) await lite(src, md, true);
      if (dir === 'models' && newer(src, an)) (await clipsOnly(src, an)) || fs.rmSync(an, { force: true });
      before += fs.statSync(src).size;
      after += fs.statSync(lo).size;
      n++;
    } catch (e) {
      console.error('skip', dir, f, String(e).slice(0, 120));
    }
  }
}
console.log(`${n} files: ${(before / 1e6).toFixed(1)} MB full, ${(after / 1e6).toFixed(1)} MB light`);
