// core-wanderer.glb: the 散人's first clips (stand, run, jump, roll, the three cuts, being struck, falling), a quarter of
// shadowblade's clip file, so his body stands and fights before the rest arrives (Rig.tsx). Tracks nobody plays go too
// (every position but the hips': Rig noRootMotion; sizes that never change). Run after lite.mjs, packages as there:
//      cp tools/lite/coreanim.mjs /tmp && ROOT=$PWD/public node /tmp/coreanim.mjs
import fs from 'node:fs'; import zlib from 'node:zlib';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, meshopt } from '@gltf-transform/functions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const R = (process.env.ROOT || 'public') + '/models/anim/';
const CORE = /^(standing_relax|run|jump|dive|box_01|box_03|slash|hit_to_body_01|hit_to_stomach|defeat_02)\.\d+$/;
const dropCh = (a, c) => { a.removeChannel(c); const s = c.getSampler(); c.dispose(); if (s && !a.listChannels().some((x) => x.getSampler() === s)) { a.removeSampler(s); s.dispose(); } };
const gz = (f) => zlib.gzipSync(fs.readFileSync(f)).length;
async function slim(src, dst, only) {
  const d = await io.read(src), before = gz(src); let odd = 0;
  for (const a of d.getRoot().listAnimations()) {
    if (only && !only.test(a.getName())) { for (const c of a.listChannels()) dropCh(a, c); a.dispose(); continue; }
    for (const c of a.listChannels()) {
      const p = c.getTargetPath(), n = c.getTargetNode()?.getName() ?? '';
      if (p === 'translation' && !/hips/i.test(n)) dropCh(a, c);
      else if (p === 'scale') {
        const v = c.getSampler().getOutput().getArray(); const rest = c.getTargetNode().getScale(); let same = true;
        for (let i = 0; i < v.length; i++) if (Math.abs(v[i] - rest[i % 3]) > 0.01) { same = false; break; }
        if (same) dropCh(a, c); else odd++;
      }
    }
  }
  await d.transform(prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const out = await io.writeBinary(d);
  if (only || zlib.gzipSync(out).length < before) fs.writeFileSync(dst, out);
  console.log(dst.split('/').pop(), before, '->', gz(dst), odd ? 'moving scales kept ' + odd : '');
}
await slim(R + 'shadowblade.glb', R + 'core-wanderer.glb', CORE);
