// 开局 (owner 2026-12: the Windows laptop sat on a black page and froze): the main scene isn't drawn until the models
// near you are in and their shaders are built off the main thread (KHR_parallel_shader_compile, three's compileAsync).
// Until then the boot screen of index.html stays and says what it's waiting for, and the world holds still.
// On Windows every shader goes through the D3D compiler: drawn straight away they were built one by one on the main
// thread inside the first frames, so the page hung with nothing on it.
import * as THREE from 'three';
import { gfxLevel } from './gfx';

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
    p = gl.compileAsync(obj, camera, obj === scene ? null : scene);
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
  await sleep(500);
  while (performance.now() - t0 < 20000) {
    if (BOOT.total <= BOOT.loaded && performance.now() - BOOT.last > 800) break;
    say(`载入模型 ${BOOT.loaded} / ${Math.max(BOOT.total, BOOT.loaded)}`);
    await sleep(200);
  }
  say('准备画面（编译着色器）');
  try {
    await warm(scene, 45000);
  } finally {
    clearTimeout(safe);
    bootDone();
  }
}
