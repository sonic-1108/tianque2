// 开局 (owner 2026-12: the Windows laptop sat on a black page and froze): the main scene isn't drawn until the models
// near you are in and their shaders are built off the main thread (KHR_parallel_shader_compile, three's compileAsync).
// Until then the boot screen of index.html stays and says what it's waiting for, and the world holds still.
// On Windows every shader goes through the D3D compiler: drawn straight away they were built one by one on the main
// thread inside the first frames, so the page hung with nothing on it.
import * as THREE from 'three';
import { gfxLevel } from './gfx';
import { STREAM } from './stream';

export const BOOT = { ready: false, loaded: 0, total: 0, last: 0 };
/** the renderer, scene and camera (set by FirstLight) */
export const WARM: { gl: THREE.WebGLRenderer | null; scene: THREE.Scene | null; camera: THREE.Camera | null } = { gl: null, scene: null, camera: null };

// every loader in the game uses three's default manager: count what is coming
const M = THREE.DefaultLoadingManager;
M.onStart = (_u, loaded, total) => {
  BOOT.loaded = loaded;
  BOOT.total = total;
  BOOT.last = performance.now();
};
M.onProgress = (_u, loaded, total) => {
  BOOT.loaded = loaded;
  BOOT.total = total;
  BOOT.last = performance.now();
};

const say = (s: string) => ((globalThis as any).__bootMsg = s);
const el = () => document.getElementById('boot');
/** the start screen hides the boot screen (it comes back while the world is made ready) */
export function bootHide() {
  const e = el();
  if (e) e.style.display = 'none';
}
/** the world is ready: the boot screen goes for good */
export function bootDone() {
  BOOT.ready = true;
  el()?.remove();
}

let lin: THREE.WebGLRenderTarget | null = null;
/** build obj's shaders the way the next frames will draw it: with the post pass on, the scene is drawn into a linear
 *  buffer, and a program built for the screen (sRGB out) would be another program, built again at the first draw */
export function warm(obj: THREE.Object3D, cap = 8000): Promise<void> {
  const { gl, scene, camera } = WARM;
  if (!gl || !scene || !camera || typeof (gl as any).compileAsync !== 'function') return Promise.resolve();
  const prev = gl.getRenderTarget();
  let p: Promise<unknown>;
  try {
    if (gfxLevel() !== 'low') {
      lin ??= new THREE.WebGLRenderTarget(4, 4);
      gl.setRenderTarget(lin);
    }
    // three's compileAsync, minus its crash: a material that got no program (an invisible part, a stubbed draw) made
    // its readiness check throw inside a timer, every time, and the promise never settled
    const mats: Set<THREE.Material> = (gl as any).compile(obj, camera, obj === scene ? null : scene);
    p = new Promise<void>((res) => {
      const check = () => {
        try {
          for (const m of mats) {
            const prog = (gl as any).properties.get(m)?.currentProgram;
            if (!prog || prog.isReady()) mats.delete(m);
          }
        } catch {
          mats.clear();
        }
        if (!mats.size) res();
        else setTimeout(check, 10);
      };
      check();
    });
  } catch {
    return Promise.resolve();
  } finally {
    gl.setRenderTarget(prev);
  }
  return Promise.race([p.then(() => undefined, () => undefined), new Promise<void>((r) => setTimeout(r, cap))]);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** the first light: wait for the models near you (20 s at most), build every shader in the scene, then draw */
export async function firstLight(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  WARM.gl = gl;
  WARM.scene = scene;
  WARM.camera = camera;
  // headless tests (and anyone who asks) skip the wait
  if (BOOT.ready || (navigator as any).webdriver || (globalThis as any).__T2_NOBOOT) return bootDone();
  const e = el();
  if (e && e.style.display === 'none') {
    e.style.display = 'flex';
    (globalThis as any).__bootT0 = Date.now(); // the seconds count from here, not from the start screen
  }
  const safe = setTimeout(bootDone, 75000); // whatever happens, never keep the world hidden longer
  const t0 = performance.now();
  await sleep(300);
  // (owner: let people in at once) only your own body is waited for, in its light copy (render/stream.ts); everything
  // else streams in behind, nearest first, blurry first. 12 s at most even for that
  while (performance.now() - t0 < 12000 && !STREAM.playerReady) {
    say(`载入你的角色……（排队 ${STREAM.running + STREAM.waiting} 个文件）`);
    await sleep(150);
  }
  say('准备画面');
  try {
    await warm(scene, 8000);
  } finally {
    clearTimeout(safe);
    bootDone();
  }
}

// ---------------------------------------------------------------- arriving somewhere new, a new body or outfit
// (owner: a 传送阵 and changing clothes both hitched.) Something new on screen used to build its shaders and upload its
// textures inside the frame that first drew it, on the main thread. Now the new thing is made ready first: its
// textures uploaded, its shaders built through compileAsync; a jump to a far place holds the screen black (the world
// still) until what's around you has loaded and is built, a few seconds at most.
export const HOLD = { on: false, t0: 0 };
const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'specularMap'] as const;
/** upload every texture under obj now (not inside the frame that first draws it) */
export function upload(obj: THREE.Object3D) {
  const gl = WARM.gl;
  if (!gl) return;
  const seen = new Set<THREE.Texture>();
  obj.traverse((o: any) => {
    const mats: any[] = !o.material ? [] : Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats)
      for (const k of TEX_SLOTS) {
        const t = m[k] as THREE.Texture | undefined;
        if (!t || seen.has(t)) continue;
        seen.add(t);
        try {
          gl.initTexture(t);
        } catch {}
      }
  });
}
/** make obj ready to be drawn: textures up, shaders built (cap ms at most) */
export async function prepare(obj: THREE.Object3D, cap = 4000) {
  if (!BOOT.ready || !WARM.gl) return;
  upload(obj);
  await warm(obj, cap);
}
/** after a jump (a gate, a door): hold the world black until what's near has loaded and its shaders are built */
export async function arrive() {
  if (HOLD.on || !BOOT.ready || !WARM.scene || ((navigator as any).webdriver && !(globalThis as any).__T2_HOLDTEST)) return;
  HOLD.on = true;
  HOLD.t0 = performance.now();
  try {
    await sleep(300); // the camera moves there and the places near it start loading
    // the bodies in sight where you've landed (within 40 m) in their light copies, 4.5 s at most; the rest streams in
    const t0 = performance.now();
    while (performance.now() - t0 < 4500) {
      const S = (globalThis as any).__T2, p = S?.player?.pos;
      if (!S || !p) break;
      const left = S.fighters.filter((f: any) => !f.benched && !f.away && !f.ghost && Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]) < 40 && !STREAM.ready.has(f.id)).length;
      if (!left) break;
      await sleep(100);
    }
    await warm(WARM.scene, 4000);
  } finally {
    HOLD.on = false;
  }
}
(globalThis as any).__T2_HOLDST = HOLD;
(globalThis as any).__T2_WARM = WARM;
(globalThis as any).__T2_THREE = THREE;
