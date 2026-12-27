// 兵器之光 (owner 2026-12: "remake everyone's weapon, sharp and real, each swinging with its own effect and light").
// Every house's weapon has a signature: a colour its steel and inlays glow with (the texture lit from within, so the
// engraving shines, not a flat tint), a faint halo along the blade, a few motes drifting off it, and on each cut a
// flourish of its own (the berserker's cleaver throws embers, the 影刃's dagger crackles violet, the emperor's sword
// flashes gold, the 地仙's staff sheds petals...). A forged weapon (forgedLook.ts) outshines it with its element.
import * as THREE from 'three';
import type { El } from '../game/mats';
import type { VFXSystem } from './vfx/VFXSystem';
import { flourish, mote } from './forgedLook';

export interface Sig {
  /** the light's colour */
  color: string;
  /** the element whose motes and flourish it borrows */
  el: El;
  /** how bright the steel glows (emissive from its own texture) */
  glow: number;
  /** motes a second while held, and on a cut */
  idle: number;
  burst: number;
}
const S = (color: string, el: El, glow = 0.35, idle = 3, burst = 8): Sig => ({ color, el, glow, idle, burst });
/** by the body file whose weapon it is (BODY_AS already resolved) */
export const SIG: Record<string, Sig> = {
  'wanderer_m.glb': S('#cfe9ff', 'ice', 0.3, 2, 7), // 散人: a cold white gleam, frost breath
  'berserker.glb': S('#ff5a2a', 'fire', 0.45, 4, 12), // 狂刃: blood fire, embers
  'ranger.glb': S('#2dd4bf', 'wind', 0.35, 3, 8), // 暗器: green wind
  'shadowblade.glb': S('#a78bfa', 'thunder', 0.4, 3, 9), // 影刃: violet crackle
  'emperor.glb': S('#ffd36a', 'metal', 0.5, 3, 10), // 天子: gold glints
  'guard.glb': S('#ffd36a', 'metal', 0.25, 0, 4),
  'trader.glb': S('#4ade80', 'metal', 0.35, 2, 8), // 交易员: money's green and gold
  'dixian.glb': S('#86efac', 'wood', 0.45, 3, 8), // 地仙: jade, petals
  'monk.glb': S('#f5b942', 'metal', 0.3, 2, 6),
  'hero-jianke.glb': S('#7dd3fc', 'wind', 0.45, 3, 10),
  'hero-qiangwang.glb': S('#f87171', 'fire', 0.4, 3, 10),
  'hero-fushi.glb': S('#facc15', 'thunder', 0.45, 3, 9),
  'hero-qinshi.glb': S('#c4b5fd', 'water', 0.35, 2, 7),
  'hero-yushou.glb': S('#a3e635', 'wood', 0.35, 2, 7),
  'hero-duzong.glb': S('#84cc16', 'venom', 0.45, 3, 9),
  'hero-gongshou.glb': S('#e2b67c', 'wind', 0.3, 2, 6),
  'hero-shuangdao.glb': S('#f43f5e', 'fire', 0.4, 3, 11),
  'hero-jiguan.glb': S('#d6a35c', 'metal', 0.35, 2, 8),
  'hero-qizong.glb': S('#bae6fd', 'ice', 0.3, 2, 6),
  'hero-quanshi.glb': S('#fb923c', 'earth', 0.3, 2, 8),
};
export const sigOf = (file: string): Sig | null => SIG[file] ?? null;

/** the steel glows with the signature: its own texture lit from within. Done once per material (shared by every copy
 *  of the same weapon); meshes that arrive later (Tripo props load after the body) are caught by a later call */
export function signHeld(held: THREE.Object3D[] | undefined, sig: Sig | null) {
  if (!held || !sig) return;
  const col = new THREE.Color(sig.color);
  for (const h of held)
    h.traverse((o: any) => {
      if (!o.isMesh || o.userData.halo || o.userData.fwArt) return;
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]) as any[]) {
        if (!m || m.userData.sig || !m.emissive) continue;
        m.userData.sig = true;
        if (m.map && !m.emissiveMap) m.emissiveMap = m.map;
        m.emissive.copy(col);
        m.emissiveIntensity = sig.glow;
        m.needsUpdate = true;
      }
    });
}

const defaultBase = new THREE.Vector3(0, .15, 0), defaultTip = new THREE.Vector3(0, .7, 0);
let glowTexture: THREE.Texture | null = null;
function glowTex() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.3)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}
/** a soft light along the blade, breathing; brighter for a moment after each cut */
export function sigHalo(host: THREE.Object3D | undefined, base: THREE.Object3D | null, tip: THREE.Object3D | null, sig: Sig | null, t: number, flare: number, on: boolean) {
  if (!host) return;
  let halo = host.getObjectByName('sig-halo') as THREE.Sprite | undefined;
  if (!sig || !on) {
    if (halo) halo.visible = false;
    return;
  }
  if (!halo) {
    halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.name = 'sig-halo';
    halo.userData.halo = true;
    host.add(halo);
  }
  const a = base?.position ?? defaultBase, b = tip?.position ?? defaultTip;
  halo.position.copy(a).add(b).multiplyScalar(0.5);
  const len = Math.max(0.3, a.distanceTo(b));
  const breathe = 0.85 + 0.15 * Math.sin(t * 2.4);
  halo.scale.setScalar(len * (0.9 + 0.5 * flare) * breathe);
  const m = halo.material as THREE.SpriteMaterial;
  m.color.set(sig.color);
  m.opacity = 0.12 + 0.38 * flare;
  halo.visible = true;
}

/** how bright the halo flares just after a cut (Juice sets it, Rig reads it) */
export const sigFlare = { v: 0 };
const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
let acc = 0;
/** motes drifting off the held weapon (a and b: blade base and tip in the world) */
export function sigMotes(vfx: VFXSystem, sig: Sig | null, a: THREE.Vector3, b: THREE.Vector3, dt: number) {
  if (!sig || !sig.idle) return;
  acc += dt * sig.idle;
  while (acc >= 1) {
    acc -= 1;
    mote(vfx, sig.el, vc.copy(a).lerp(b, 0.3 + Math.random() * 0.7), sig.color);
  }
}
/** a cut: the house's flourish off the blade, a spray of motes along it, a glint at the tip */
export function sigSwing(vfx: VFXSystem, sig: Sig | null, a: THREE.Vector3, b: THREE.Vector3) {
  if (!sig) return;
  va.copy(a);
  vb.copy(b);
  flourish(vfx, sig.el, va, vb, sig.color);
  for (let i = 0; i < sig.burst; i++) mote(vfx, sig.el, vc.copy(va).lerp(vb, 0.35 + Math.random() * 0.65), sig.color);
  vfx.flash(vb.clone(), sig.color, 3, 0.1, 3);
}
