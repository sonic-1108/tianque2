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
export function fetchBytes(url: string, prio: () => number) {
  return queued(prio, () =>
    fetch(url).then((r) => {
      // (a server that answers a missing file with its index page counts as missing too)
      const html = /text\/html/.test(r.headers.get('content-type') ?? '');
      if (!r.ok || html) throw Object.assign(new Error(r.status + ' ' + url), { response: { status: html ? 404 : r.status } });
      return r.arrayBuffer();
    }),
  );
}

export const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'] as const;
const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((m: any) => m.isMesh && !m.userData.weapon && !m.userData.outfit && out.push(m));
  return out;
};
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
      for (const s of TEX_SLOTS) if (src[s]) mat[s] = src[s];
      mat.needsUpdate = true;
    });
    // (owner 2026-12: close up the light copy's quarter of the faces read as mosaic) the full file's own shape too:
    // the light copy was simplified from it with its skin kept, so the same bones drive it
    const sk = (m as any).isSkinnedMesh, bs = (b[i] as any).isSkinnedMesh;
    if (geo && sk === bs && (!sk || (m as any).skeleton.bones.length === (b[i] as any).skeleton.bones.length) && b[i].geometry.attributes.position) {
      m.userData.loGeo ??= m.geometry;
      m.geometry = b[i].geometry;
    }
  });
  obj.userData.sharp = true;
  return true;
}
/** back to the light textures (and shape) */
export function blur(obj: THREE.Object3D) {
  for (const m of meshes(obj)) {
    if (m.userData.loGeo) {
      m.geometry = m.userData.loGeo;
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
