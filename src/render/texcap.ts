// 显存 (owner: the laptop stutters): the Tripo models carry big textures (42 files at 2048 x 3 maps, 155 at 1024; all of
// them decoded would be about 5 GB of video memory, and on a laptop's built-in graphics that memory is the computer's
// own). Each model's textures are scaled down once as it loads, to a size the quality level allows: what's uploaded is
// a quarter or a sixteenth as big, uploads stall the frame less, and memory stops running out.
import * as THREE from 'three';
import { GFX, gfxLevel, strongGpu } from './gfx';

/** the largest side a texture keeps: your own body gets more than everyone else's, props and beasts less */
export function texCap(kind: 'me' | 'body' | 'prop') {
  const lv = gfxLevel();
  if (kind === 'me' && GFX.pick === 'uhd') return 4096;
  if (kind === 'body' && GFX.pick === 'uhd') return 2048;
  if (kind === 'me') return lv === 'low' ? 1024 : 2048;
  if (kind === 'body') return strongGpu() ? 2048 : lv === 'low' ? 512 : 1024;
  return strongGpu() ? 2048 : lv === 'high' ? 1024 : 512;
}
const done = new WeakSet<THREE.Texture>();
const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'specularMap'] as const;
/** scale every texture under root down to at most `cap` on its long side (normal and the other maps to half that) */
export function capTextures(root: THREE.Object3D, cap: number) {
  if (typeof document === 'undefined') return;
  root.traverse((o: any) => {
    const mats: THREE.Material[] = !o.material ? [] : Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats as any[])
      for (const slot of SLOTS) {
        const t: THREE.Texture | undefined = m[slot];
        if (!t || done.has(t)) continue;
        done.add(t);
        const img: any = t.image;
        const w = img?.width ?? 0, h = img?.height ?? 0;
        const c = slot === 'map' || slot === 'emissiveMap' ? cap : Math.max(256, cap / 2);
        if (!w || !h || Math.max(w, h) <= c) continue;
        const k = c / Math.max(w, h);
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * k));
        cv.height = Math.max(1, Math.round(h * k));
        const x = cv.getContext('2d');
        if (!x) continue;
        x.imageSmoothingQuality = 'high';
        try {
          x.drawImage(img, 0, 0, cv.width, cv.height);
        } catch {
          continue;
        }
        t.image = cv;
        t.needsUpdate = true;
      }
  });
}
