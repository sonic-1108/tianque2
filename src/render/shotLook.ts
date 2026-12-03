// How the new houses' shots look in flight (game/kit.ts sets Projectile.look): 弓手's and 机关师's arrows and bolts,
// 狂刃's thrown stone, 符师's paper talismans, 琴师's notes, 气宗's balls of qi, 剑客's crescent of sword qi.
// Each mesh points its tip down -z (Juice turns +z away from the flight, as with the old darts).
import * as THREE from 'three';
import type { ShotLook } from '../game/types';

const glowTex = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d')!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    t = new THREE.CanvasTexture(c);
    return t;
  };
})();
const glyphTex = new Map<string, THREE.Texture>();
function charTex(ch: string, paper: boolean) {
  const k = ch + paper;
  let t = glyphTex.get(k);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = paper ? 128 : 64;
  const x = c.getContext('2d')!;
  if (paper) {
    x.fillStyle = '#f3d46b';
    x.fillRect(0, 0, 64, 128);
    x.strokeStyle = '#b4231a';
    x.lineWidth = 3;
    x.strokeRect(5, 5, 54, 118);
    x.fillStyle = '#b4231a';
    x.font = '700 30px "Noto Serif SC", serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('敕', 32, 36);
    x.fillText('令', 32, 82);
    x.fillRect(30, 100, 4, 20);
  } else {
    x.fillStyle = '#fff';
    x.font = '700 54px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ch, 32, 36);
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  glyphTex.set(k, t);
  return t;
}
let noticeTexture: THREE.Texture | null = null;
function noticeTex() {
  if (noticeTexture) return noticeTexture;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#c42a22';
  x.fillRect(0, 0, 96, 128);
  x.strokeStyle = '#f6e7c8';
  x.lineWidth = 4;
  x.strokeRect(6, 6, 84, 116);
  x.fillStyle = '#f6e7c8';
  x.font = '700 50px "KaiTi","STKaiti","Noto Serif CJK SC","Noto Serif SC",serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('停', 48, 44);
  x.fillText('牌', 48, 92);
  noticeTexture = new THREE.CanvasTexture(c);
  noticeTexture.colorSpace = THREE.SRGBColorSpace;
  return noticeTexture;
}
let dotTexture: THREE.Texture | null = null;
function dotTex() {
  if (dotTexture) return dotTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d')!;
  x.fillStyle = '#1d170e';
  x.beginPath();
  x.ellipse(16, 16, 7, 10, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#1d170e';
  x.lineWidth = 1.5;
  for (const sx of [-1, 1]) for (const y of [10, 16, 22]) {
    x.beginPath();
    x.moveTo(16, y);
    x.lineTo(16 + sx * 13, y + (y < 16 ? -4 : 4));
    x.stroke();
  }
  dotTexture = new THREE.CanvasTexture(c);
  return dotTexture;
}
/** how a shot's ribbon is drawn behind it (Juice, and the scratch viewer): its half width and brightness, or none
 * for shots that are a thing in flight (a stone, a charm, a bird, a swarm) */
export function shotTrailStyle(look: ShotLook | undefined, radius: number): { w: number; boost: number } | null {
  switch (look) {
    case undefined:
      return { w: Math.max(0.05, radius * 0.16), boost: 1.1 };
    case 'arrow':
      return { w: 0.035, boost: 0.8 };
    case 'orb':
      return { w: Math.max(0.08, radius * 0.35), boost: 1 };
    case 'sword':
      return { w: 0.05, boost: 1.2 };
    default:
      return null;
  }
}
// (燕云-like: a shot is the thing itself, an arrow, a dart, a paper charm; its glow only a breath round it)
const add = (c: THREE.ColorRepresentation, o = 1) =>
  new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o * 0.7, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
function glow(color: THREE.ColorRepresentation, s: number, o = 0.9) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: o * 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.scale.setScalar(s);
  return m;
}

/** a fresh mesh for one shot; `spin` (if any) is turned by the caller each frame */
export function shotMesh(look: ShotLook, color: string, radius: number): THREE.Object3D {
  const g = new THREE.Group();
  const col = new THREE.Color(color);
  switch (look) {
    case 'arrow': {
      const wood = new THREE.MeshStandardMaterial({ color: '#7a5a36', roughness: 0.8 });
      const iron = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.8, roughness: 0.35 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 5).rotateX(Math.PI / 2), wood);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6).rotateX(-Math.PI / 2), iron);
      head.position.z = -0.55;
      g.add(shaft, head);
      const fl = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color('#ffffff'), 0.3), roughness: 0.9, side: THREE.DoubleSide });
      for (const r of [0, Math.PI / 2]) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.22), fl);
        f.rotation.set(Math.PI / 2, 0, r);
        f.position.z = 0.38;
        g.add(f);
      }
      // a faint streak behind so it reads at speed
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.4).rotateX(Math.PI / 2).translate(0, 0, 1.0), add(color, 0.45));
      g.add(streak);
      break;
    }
    case 'rock': {
      const s = Math.max(0.35, radius * 0.55);
      const geo = new THREE.DodecahedronGeometry(s, 0);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (1 + Math.sin(i * 7.1) * 0.15), pos.getY(i) * 0.85, pos.getZ(i) * (1 + Math.cos(i * 3.3) * 0.15));
      geo.computeVertexNormals();
      const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#7d6a58', roughness: 0.95, flatShading: true }));
      rock.name = 'spin';
      rock.castShadow = true;
      g.add(rock);
      break;
    }
    case 'talisman': {
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.48),
        new THREE.MeshBasicMaterial({ map: charTex('符', true), side: THREE.DoubleSide, fog: false, transparent: true }),
      );
      paper.name = 'flutter';
      g.add(paper, glow(color, 0.9, 0.7));
      break;
    }
    case 'note': {
      const ch = '♪♫♩'[Math.floor(Math.random() * 3)];
      const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: charTex(ch, false), color, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      n.scale.setScalar(0.55);
      n.name = 'bob';
      g.add(n, glow(color, 1.0, 0.6));
      break;
    }
    case 'orb': {
      const s = Math.max(0.18, radius * 0.45);
      const core = new THREE.Mesh(new THREE.SphereGeometry(s * 0.55, 12, 10), add('#ffffff', 0.95));
      const shell = new THREE.Mesh(new THREE.SphereGeometry(s, 14, 12), add(color, 0.5));
      shell.name = 'pulse';
      const tail = new THREE.Mesh(new THREE.ConeGeometry(s * 0.8, s * 5, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, s * 2.5), add(color, 0.28));
      g.add(core, shell, tail, glow(color, s * 6, 0.8));
      break;
    }
    case 'crescent': {
      // 剑气: a crescent moon of sword light standing across the flight, so the one who throws it sees it face on (it
      // used to lie flat and was seen edge on from behind), tilted like the cut that threw it; its body in the colour
      // itself under the glow so it shows in sunlight, a white-hot edge along its outside
      const R = Math.max(0.9, radius * 1.5), sh = new THREE.Shape();
      const a0 = 0.12 * Math.PI, a1 = 0.88 * Math.PI, n = 20, ri = R * 0.8, dy = -R * 0.16;
      for (let k = 0; k <= n; k++) {
        const a = a0 + ((a1 - a0) * k) / n;
        k ? sh.lineTo(Math.cos(a) * R, Math.sin(a) * R) : sh.moveTo(Math.cos(a) * R, Math.sin(a) * R);
      }
      for (let k = n; k >= 0; k--) {
        const a = a0 + ((a1 - a0) * k) / n;
        sh.lineTo(Math.cos(a) * ri, Math.sin(a) * ri + dy);
      }
      const geo = new THREE.ShapeGeometry(sh).translate(0, -R * 0.55, 0);
      const tilt = new THREE.Group();
      tilt.name = 'tilt';
      tilt.rotation.z = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.25);
      const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.9), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const lit = new THREE.Mesh(geo, add(col.clone().multiplyScalar(1.6), 0.85));
      const edge = new THREE.Mesh(new THREE.TorusGeometry(R * 0.99, 0.035, 5, 28, a1 - a0).rotateZ(a0).translate(0, -R * 0.55, 0), add('#ffffff', 0.95));
      body.renderOrder = 7;
      lit.renderOrder = 8;
      edge.renderOrder = 9;
      tilt.add(body, lit, edge);
      g.add(tilt, glow(color, R * 1.6, 0.45));
      break;
    }
    case 'sword': {
      // 御剑: a slim jian flying point first, pale steel catching the light, a breath of glow along the edge
      const steel = new THREE.MeshStandardMaterial({ color: '#dfe7ef', metalness: 0.9, roughness: 0.22, emissive: '#3a4a5a', emissiveIntensity: 0.4 });
      const dark = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.7 });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.82).translate(0, 0, -0.18), steel);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.023, 0.12, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.65), steel);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.03).translate(0, 0, 0.24), dark);
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.36), dark);
      const sheen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.9).rotateX(Math.PI / 2).translate(0, 0, -0.2), add(color, 0.35));
      g.add(blade, tip, guard, hilt, sheen);
      break;
    }
    case 'notice': {
      // 停牌: a red notice slapped through the air
      const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshBasicMaterial({ map: noticeTex(), side: THREE.DoubleSide, fog: false, transparent: true }));
      paper.name = 'flutter';
      g.add(paper);
      break;
    }
    case 'hawk': {
      // 鹰击: a hawk stooping, wings half folded, beating
      const plume = new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 0.9, side: THREE.DoubleSide });
      const pale = new THREE.MeshStandardMaterial({ color: '#d8cfc0', roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8).scale(0.8, 0.7, 2.2), plume);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6).translate(0, 0.03, -0.27), pale);
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22).rotateX(-Math.PI / 2).translate(0, 0, 0.32), plume);
      g.add(body, head, tail);
      for (const sx of [-1, 1]) {
        const wing = new THREE.Group();
        wing.name = sx < 0 ? 'wingL' : 'wingR';
        const sh = new THREE.Shape();
        sh.moveTo(0, -0.06);
        sh.lineTo(sx * 0.55, 0.12);
        sh.lineTo(sx * 0.48, 0.2);
        sh.lineTo(0, 0.14);
        const w = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), plume);
        wing.add(w);
        g.add(wing);
      }
      break;
    }
    case 'swarm': {
      // 蛊虫: a buzzing knot of black beetles
      const mat = new THREE.SpriteMaterial({ map: dotTex(), transparent: true, depthWrite: false, fog: false });
      const sw = new THREE.Group();
      sw.name = 'swarm';
      for (let k = 0; k < 14; k++) {
        const b = new THREE.Sprite(mat);
        b.scale.setScalar(0.09 + Math.random() * 0.05);
        b.userData.ph = Math.random() * 10;
        b.userData.r = 0.1 + Math.random() * 0.25;
        sw.add(b);
      }
      g.add(sw);
      break;
    }
    case 'worm': {
      // 噬魂蛊: a red worm, its segments writhing
      const flesh = new THREE.MeshStandardMaterial({ color: '#8f1a1a', roughness: 0.5, emissive: '#3a0606', emissiveIntensity: 0.6 });
      const wr = new THREE.Group();
      wr.name = 'worm';
      for (let k = 0; k < 7; k++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.05 - k * 0.004, 8, 6), flesh);
        seg.position.z = k * 0.07 - 0.2;
        wr.add(seg);
      }
      g.add(wr);
      break;
    }
  }
  return g;
}

/** a frame's motion of the mesh's own parts */
export function animateShot(o: THREE.Object3D, look: ShotLook, time: number, id: number) {
  const spin = o.getObjectByName('spin');
  if (spin) spin.rotation.set(time * 9 + id, time * 6.3, 0);
  const fl = o.getObjectByName('flutter');
  if (fl) fl.rotation.set(Math.sin(time * 20 + id) * 0.5, time * 7 + id, 0);
  const bob = o.getObjectByName('bob');
  if (bob) bob.position.y = Math.sin(time * 14 + id) * 0.12;
  const pulse = o.getObjectByName('pulse');
  if (pulse) pulse.scale.setScalar(1 + Math.sin(time * 30 + id) * 0.12);
  const wl = o.getObjectByName('wingL'), wrr = o.getObjectByName('wingR');
  if (wl && wrr) {
    const b = Math.sin(time * 24 + id) * 0.6;
    wl.rotation.z = -b;
    wrr.rotation.z = b;
  }
  const sw = o.getObjectByName('swarm');
  if (sw)
    for (const b of sw.children) {
      const p = b.userData.ph as number, r = b.userData.r as number;
      b.position.set(Math.sin(time * 13 + p) * r, Math.sin(time * 17 + p * 2) * r * 0.7, Math.cos(time * 11 + p * 3) * r * 1.4);
    }
  const wm = o.getObjectByName('worm');
  if (wm) wm.children.forEach((c, k) => (c.position.x = Math.sin(time * 16 - k * 0.9 + id) * 0.06));
  void look;
}

export function disposeShot(o: THREE.Object3D) {
  o.traverse((x: any) => {
    if (x.geometry) x.geometry.dispose();
    if (x.material) x.material.dispose(); // the shared canvas textures stay
  });
}
