// 流式加载 (owner 2026-12: "let people in at once, at least their own body; what's in sight first; far places can wait;
// on a jump load where you're going; free what you left; blurry first, sharper after"). One queue for every model
// download: a few at a time (a slow line from China does better with four than with fifty at once), always the one
// nearest to you next (worked out when it's picked, so after a jump the new place goes first). Bodies and props come
// first as light copies (tools/lite: textures 256 px, a quarter of the triangles, packed); the full files follow for
// what's close, their textures swapped in; far away they go back to the light ones and the full textures are freed.
import * as THREE from 'three';

export const STREAM = {
  /** where you are (Scene sets it every frame) */
  at: [0, 0] as [number, number],
  /** fighters whose body is on screen (Rig) */
  ready: new Set<number>(),
  playerReady: false,
  /** downloads running and waiting (for the boot screen's line) */
  running: 0,
  waiting: 0,
};
/** downloads that stalled and were dropped (tried again by the caller) */
export const STATS = { stalls: 0 };
(globalThis as any).__T2_STREAMST = STATS;
export const LO_TIER = 0, HI_TIER = 100000;
/** a priority from a spot: how far it is from you (lower goes first) */
export const near = (x: number, z: number, tier = LO_TIER) => tier + Math.hypot(x - STREAM.at[0], z - STREAM.at[1]);

type Job = { run: () => Promise<unknown>; prio: () => number; done: (v: any) => void; fail: (e: any) => void };
const jobs: Job[] = [];
const MAX = 4;
const T0 = performance.now();
/** your own body's files (prio below 0) never wait for a slot; until your body is on screen (20 s at most) nothing
 *  else starts, so the whole line is yours (on a slow line four others already going used to hold it up for a minute) */
function pump() {
  while (jobs.length) {
    let k = 0, best = Infinity;
    for (let i = 0; i < jobs.length; i++) {
      const p = jobs[i].prio();
      if (p < best) (best = p), (k = i);
    }
    const mine = best < 0;
    if (!mine && (STREAM.running >= MAX || (!STREAM.playerReady && performance.now() - T0 < 20000))) {
      if (!STREAM.playerReady) setTimeout(pump, 500);
      break;
    }
    const j = jobs.splice(k, 1)[0];
    STREAM.running++;
    j.run()
      .then(j.done, j.fail)
      .finally(() => {
        STREAM.running--;
        STREAM.waiting = jobs.length;
        pump();
      });
  }
  STREAM.waiting = jobs.length;
}
/** start what may start now (the player's body just came on) */
export const kick = () => pump();
/** run a download when its turn comes (prio read again each time a slot frees) */
export function queued<T>(prio: () => number, run: () => Promise<T>): Promise<T> {
  return new Promise<T>((done, fail) => {
    jobs.push({ run, prio, done, fail });
    pump();
  });
}

/** the bytes of a file, when its turn comes (only the download waits in line; reading it happens after) */
/** read a response's body, giving up when no bytes come for `idle` ms (a slow line from China leaves bodies hanging
 *  mid-download for good: the headers come, then nothing, and the queue's four slots stayed held for ever) */
async function readBody(r: Response, ac: AbortController, idle: number, first: number) {
  if (!r.body || !(r.body as any).getReader) return r.arrayBuffer();
  const rd = r.body.getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    let tm: any;
    const wait = n ? idle : first; // (on a line from China the first bytes of a body take 10 s or more to come)
    const step = await Promise.race([
      rd.read(),
      new Promise<null>((res) => (tm = setTimeout(() => res(null), wait))),
    ]);
    clearTimeout(tm);
    if (!step) {
      ac.abort();
      throw new Error('stalled');
    }
    if (step.done) break;
    parts.push(step.value);
    n += step.value.length;
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) out.set(p, o), (o += p.length);
  return out.buffer;
}

async function fetchOnce(url: string) {
  const ac = new AbortController();
  // (no answer at all in 40 s counts as stalled too)
  const tm = setTimeout(() => ac.abort(), 40000);
  try {
    const r = await fetch(url, { signal: ac.signal });
    clearTimeout(tm);
    // (a server that answers a missing file with its index page counts as missing too)
    const html = /text\/html/.test(r.headers.get('content-type') ?? '');
    if (!r.ok || html) throw Object.assign(new Error(r.status + ' ' + url), { response: { status: html ? 404 : r.status } });
    return await readBody(r, ac, 25000, 45000);
  } finally {
    clearTimeout(tm);
  }
}
/** the bytes of a file, when its turn comes; a stalled or dropped download is started again (three tries) */
export function fetchBytes(url: string, prio: () => number) {
  return queued(prio, async () => {
    for (let k = 0; ; k++) {
      try {
        return await fetchOnce(url);
      } catch (e: any) {
        if (e?.response || k >= 2) throw e;
        STATS.stalls++;
        console.warn('[tq2] download stalled, again', url.split('/').slice(-2).join('/'));
        await new Promise((r) => setTimeout(r, 1000 + k * 2000));
      }
    }
  });
}

export const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const;
const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((m: any) => m.isMesh && !m.userData.weapon && !m.userData.outfit && out.push(m));
  return out;
};
// MeshOpt quantizes positions into a different local coordinate frame. Its
// inverse bind matrices include that decode. Swapping just the vertex buffer
// stretches the neck and limbs even when every joint has the same name.
type SkinFrame = { inverse: THREE.Matrix4[]; bind: THREE.Matrix4 };
const frames = new WeakMap<THREE.SkinnedMesh, { low: SkinFrame; high: SkinFrame }>();
function frameOf(mesh: THREE.SkinnedMesh): SkinFrame {
  return { inverse: mesh.skeleton.boneInverses, bind: mesh.bindMatrix.clone() };
}
export function setMeshDetail(mesh: THREE.Mesh, geometry: THREE.BufferGeometry) {
  if (mesh.geometry === geometry) return;
  mesh.geometry = geometry;
  if (!(mesh instanceof THREE.SkinnedMesh)) return;
  const pair = frames.get(mesh);
  if (!pair) return;
  const source = geometry === mesh.userData.loGeo ? pair.low : pair.high;
  // Each cloned actor owns its skeleton. Keep its live animated joints and
  // bone texture, change only the immutable data used to decode this mesh.
  mesh.skeleton.boneInverses = source.inverse;
  mesh.bindMatrix.copy(source.bind);
  // Three initializes both bounds to null and computes them lazily.
  Object.assign(mesh, { boundingBox: null, boundingSphere: null });
  mesh.updateMatrixWorld(true);
}
/** put the full file's textures on a light copy's materials (mesh by mesh, in the same order); the light ones are kept
 *  so they can go back. Returns false when the two don't match */
export function sharpen(obj: THREE.Object3D, full: THREE.Object3D, geo = false) {
  const a = meshes(obj), b = meshes(full);
  if (!a.length || a.length !== b.length) return false;
  a.forEach((m, i) => {
    const ma = (Array.isArray(m.material) ? m.material : [m.material]) as any[];
    const mb = (Array.isArray(b[i].material) ? b[i].material : [b[i].material]) as any[];
    ma.forEach((mat, j) => {
      const src = mb[j] ?? mb[0];
      if (!src) return;
      mat.userData.lo ??= Object.fromEntries(TEX_SLOTS.map((s) => [s, mat[s] ?? null]));
      for (const s of TEX_SLOTS) mat[s] = src[s] ?? mat.userData.lo[s];
      mat.needsUpdate = true;
    });
    const src = b[i];
    if (!geo || !src.geometry.attributes.position) return;
    if (m instanceof THREE.SkinnedMesh && src instanceof THREE.SkinnedMesh) {
      const joints = m.skeleton.bones;
      if (joints.length !== src.skeleton.bones.length || joints.some((bone, j) => bone.name !== src.skeleton.bones[j].name)) return;
      frames.set(m, { low: frames.get(m)?.low ?? frameOf(m), high: frameOf(src) });
    } else if (m instanceof THREE.SkinnedMesh || src instanceof THREE.SkinnedMesh) return;
    m.userData.loGeo ??= m.geometry;
    setMeshDetail(m, src.geometry);
  });
  obj.userData.sharp = true;
  return true;
}
/** back to the light textures (and shape) */
export function blur(obj: THREE.Object3D) {
  for (const m of meshes(obj)) {
    if (m.userData.loGeo) {
      setMeshDetail(m, m.userData.loGeo);
      if (m instanceof THREE.SkinnedMesh) frames.delete(m);
      m.userData.loGeo = undefined;
    }
    for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as any[]) {
      const lo = mat.userData.lo;
      if (!lo) continue;
      for (const s of TEX_SLOTS) mat[s] = lo[s];
      mat.needsUpdate = true;
    }
  }
  obj.userData.sharp = false;
}
/** free a full file's textures from the graphics card */
export function freeTextures(root: THREE.Object3D) {
  root.traverse((o: any) => {
    if (!o.isMesh) return;
    o.geometry?.dispose?.();
    for (const mat of (Array.isArray(o.material) ? o.material : [o.material]) as any[]) for (const s of TEX_SLOTS) mat?.[s]?.dispose?.();
  });
}
(globalThis as any).__T2_STREAM = STREAM;
