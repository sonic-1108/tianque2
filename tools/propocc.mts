// 穿模 audit (owner 2026-12): a prop's box footprint misses what sticks out of it (eaves, porches, braces, rubble) and an
// open prop (a ruin, a gate's piers) blocks only by hand-placed posts. This measures every prop in public/props as a
// grid of columns: for each 1/32 of its width, which of 32 height bands hold any of its surface. Written to
// src/game/propocc.json; world.ts turns the columns that fill a body's height into posts (`occPosts`).
// Run after adding or changing a prop: npx tsx tools/propocc.mts
import * as fs from 'fs';
import * as path from 'path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
(globalThis as any).self = globalThis;
const N = 32, BINS = 32;
const load = (file: string) =>
  new Promise<THREE.Object3D>((res, rej) => {
    const buf = fs.readFileSync(file);
    const l = new GLTFLoader();
    l.setMeshoptDecoder(MeshoptDecoder);
    l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (g) => res(g.scene), rej);
  });
const out: Record<string, { x0: number; z0: number; c: number; y0: number; y1: number; m: string }> = {};
const dir = 'public/props';
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).sort()) {
  try {
    const s = await load(path.join(dir, f));
    s.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(s);
    const ex = bb.max.x - bb.min.x, ez = bb.max.z - bb.min.z, ey = bb.max.y - bb.min.y;
    const c = Math.max(ex, ez) / N;
    const x0 = (bb.min.x + bb.max.x) / 2 - (N * c) / 2, z0 = (bb.min.z + bb.max.z) / 2 - (N * c) / 2;
    const m = new Uint32Array(N * N);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), p = new THREE.Vector3();
    const mark = (v: THREE.Vector3) => {
      const i = Math.floor((v.x - x0) / c), j = Math.floor((v.z - z0) / c);
      if (i < 0 || j < 0 || i >= N || j >= N) return;
      const k = Math.min(BINS - 1, Math.max(0, Math.floor(((v.y - bb.min.y) / ey) * BINS)));
      m[j * N + i] |= 1 << k;
    };
    const step = Math.min(c, ey / BINS) * 0.5;
    s.traverse((o: any) => {
      if (!o.isMesh) return;
      const g = o.geometry, pos = g.attributes.position, idx = g.index;
      const n = idx ? idx.count : pos.count;
      for (let t = 0; t + 2 < n; t += 3) {
        const ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
        a.fromBufferAttribute(pos, ia).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, ib).applyMatrix4(o.matrixWorld);
        d.fromBufferAttribute(pos, ic).applyMatrix4(o.matrixWorld);
        const L = Math.max(a.distanceTo(b), b.distanceTo(d), d.distanceTo(a));
        const k = Math.min(60, Math.ceil(L / step));
        for (let u = 0; u <= k; u++)
          for (let v = 0; u + v <= k; v++) {
            const wu = u / k || 0, wv = v / k || 0;
            p.copy(a).multiplyScalar(1 - wu - wv).addScaledVector(b, wu).addScaledVector(d, wv);
            mark(p);
          }
      }
    });
    const pairs: Buffer[] = [];
    m.forEach((v, i) => {
      if (!v) return;
      const b6 = Buffer.alloc(6);
      b6.writeUInt16LE(i, 0);
      b6.writeUInt32LE(v, 2);
      pairs.push(b6);
    });
    out[f] = { x0: +x0.toFixed(5), z0: +z0.toFixed(5), c: +c.toFixed(6), y0: +bb.min.y.toFixed(5), y1: +bb.max.y.toFixed(5), s: Buffer.concat(pairs).toString('base64') };
    console.log(f.padEnd(22), 'cells', m.filter((x) => x).length);
  } catch (e) {
    console.log('skip', f, String(e).slice(0, 80));
  }
}
fs.writeFileSync('src/game/propocc.json', JSON.stringify(out));
