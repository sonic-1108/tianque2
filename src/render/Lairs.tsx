// 首领巢穴 drawn (game/lairs.ts): the lair you're in, and each lair's way in out on the land.
// 地下: a cavern (lumpy rock walls closing to a vault, stalactites, torches; 血傀窟's blood pool and bones, 鲸骨海窟's
// sea water round the floor and a whale's ribs arching over). 山谷: a gorge open to the sky (cliffs sixty metres high:
// 寒月谷 icy with ice spikes and a frozen pond, 黑风峡 red rock with dead poplars and spears in the sand, 瘴母谷 green
// with vines, poison pools and a low mist). 天上: a stone terrace on a floating rock above a sea of cloud (苍狼鹰台
// prayer flags and an obo; 悬空铜台 bronze, turning gears, chains up into the sky).
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import type { Room } from '../game/interiors';
import { LAIRS, RITES, lairById, lairDoor, lairDoorAt, lairDoorParts, type Lair } from '../game/lairs';
import { BELL_GLYPH, bellOrder, riteOf } from '../game/lairPlay';
import { groundHeight } from '../game/world';
import { Builder, Built } from './build';
import { Sky } from 'three-stdlib';
import { SKY } from './Terrain';

const hash = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const nz = (x: number, y: number) => Math.sin(x * 1.7 + Math.sin(y * 0.9) * 2) * 0.5 + Math.sin(x * 0.6 - y * 1.3) * 0.35 + Math.sin(x * 3.1 + y * 2.2) * 0.15;

/** a rough ring of rock round the arena: radius R0 at the foot, leaning in by `lean` per metre up, `top` closes it to a
 *  vault (a cave), else it stays open to the sky (a gorge). Faces inward. */
function cliff(R0: number, h: number, lean: number, seed: number, vault: boolean, tint?: { rock: string; top: string }) {
  const NA = 160, NY = vault ? 30 : 26;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= NY; j++) {
    const t = j / NY, y = t * h;
    for (let i = 0; i <= NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const n = nz(a * 6 + seed, t * 5) * 3.2 + nz(a * 17 + seed * 2, t * 11) * 1.1 + nz(a * 41 + seed, t * 23) * 0.45;
      let r = R0 + 1.5 + n - y * lean;
      let yy = y;
      if (vault) {
        // the walls bend over into a vault above two thirds of the height
        const k = Math.max(0, (t - 0.55) / 0.45);
        if (k > 0) {
          r = (R0 + 1.5 + n) * Math.cos(k * Math.PI * 0.5) * (1 - 0.1 * k) + n * 0.3;
          yy = h * 0.55 + Math.sin(k * Math.PI * 0.5) * h * 0.45 + nz(a * 9, t * 7) * 1.5 * k;
        }
      }
      pos.push(Math.cos(a) * r, yy, Math.sin(a) * r);
      uv.push((a * R0) / 9, yy / 9);
    }
  }
  const row = NA + 1;
  for (let j = 0; j < NY; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * row + i, b = a + 1, c = a + row, e = c + 1;
      idx.push(a, b, c, b, e, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals(); // smooth across the faces (the rock's grain comes from its skin)
  const ng = g.toNonIndexed();
  if (tint) {
    const P = ng.attributes.position, N = ng.attributes.normal, col: number[] = [];
    const base = new THREE.Color(tint.rock), top = new THREE.Color(tint.top), dark = new THREE.Color(tint.rock).multiplyScalar(0.55), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i), up = N.getY(i);
      // bands of rock (strata), a darker foot, and whatever lies on the ledges (facing up: snow, sand, moss)
      const band = 0.5 + 0.5 * Math.sin(y * 0.55 + Math.sin(Math.atan2(P.getZ(i), P.getX(i)) * 7) * 1.5);
      c.copy(base).lerp(dark, 0.45 * band + (y < 3 ? 0.3 : 0));
      // (faces inward: a ledge's normal points up and inward)
      if (up > 0.25) c.lerp(top, Math.min(1, (up - 0.25) * 2.2));
      col.push(c.r, c.g, c.b);
    }
    ng.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  return ng;
}
/** the floating island under a sky terrace: a lumpy cone of rock hanging down */
function island(R: number, depth: number, seed: number) {
  const g = new THREE.ConeGeometry(R, depth, 40, 10, true);
  g.rotateX(Math.PI);
  g.translate(0, -depth / 2 - 0.6, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + nz(a * 5 + seed, y * 0.2) * 0.18;
    p.setXYZ(i, x * k, Math.min(-0.7, y + nz(a * 9, y * 0.4) * 1.2), z * k);
  }
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return ng;
}
let cloudTex: THREE.Texture | null = null;
function clouds() {
  if (cloudTex) return cloudTex;
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 1024, 1024);
  bg.addColorStop(0, '#8ea4bc');
  bg.addColorStop(1, '#a3b4c6');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 1024);
  // heaps of cloud: a shadowed body, then a sunlit top a little up and to one side
  for (const [n, rr, shade, al] of [[260, 90, 170, 0.35], [700, 46, 232, 0.42], [900, 22, 250, 0.5]] as const)
    for (let k = 0; k < n; k++) {
      const x = hash(k, rr) * 1024, y = hash(k, rr + 1) * 1024, r = rr * (0.5 + hash(k, rr + 2)), l = shade + hash(k, 3) * 12;
      for (const [ox, oy] of [[0, 0], [1024, 0], [-1024, 0], [0, 1024], [0, -1024]]) {
        const gr = g.createRadialGradient(x + ox - r * 0.2, y + oy - r * 0.25, 0, x + ox, y + oy, r);
        gr.addColorStop(0, `rgba(${l},${l},${Math.min(255, l + 6)},${al})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  cloudTex = new THREE.CanvasTexture(c);
  cloudTex.wrapS = cloudTex.wrapT = THREE.RepeatWrapping;
  cloudTex.repeat.set(5, 5);
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  return cloudTex;
}

let rockTex: THREE.Texture | null = null;
/** a grey rock face: grain, cracks, pale and dark flecks (multiplied into the vertex colours; also its bump) */
function rockSkin() {
  if (rockTex) return rockTex;
  const N = 512, c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x / N) * Math.PI * 2, v = (y / N) * Math.PI * 2;
      // tileable: every term is periodic over the square
      const n = Math.sin(u * 3 + Math.sin(v * 2) * 1.5) * 0.22 + Math.sin(v * 5 + Math.sin(u * 4) * 1.2) * 0.16 + Math.sin(u * 13 + v * 7) * 0.07 + Math.sin(u * 29 - v * 23) * 0.05 + (hash(x, y) - 0.5) * 0.16;
      const l = Math.max(0, Math.min(255, 186 + n * 160));
      const i = (y * N + x) * 4;
      img.data[i] = l;
      img.data[i + 1] = l * 0.98;
      img.data[i + 2] = l * 0.95;
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  // cracks
  g.strokeStyle = 'rgba(40,34,30,0.55)';
  for (let k = 0; k < 70; k++) {
    let x = hash(k, 5) * N, y = hash(k, 6) * N;
    g.lineWidth = 0.6 + hash(k, 7) * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 7; j++) {
      x += (hash(k, j + 10) - 0.5) * 50;
      y += 8 + hash(k, j + 20) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  rockTex = new THREE.CanvasTexture(c);
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping;
  rockTex.colorSpace = THREE.SRGBColorSpace;
  rockTex.anisotropy = 8;
  return rockTex;
}

const LOOK: Record<Lair['look'], { rock: string; floor: string; light: string; amb: number; top: string }> = {
  blood: { top: '#5a2a22', rock: '#4e3e38', floor: '#3e3028', light: '#ff8a5a', amb: 0.35 },
  sea: { top: '#3a6a6a', rock: '#3c4a4e', floor: '#4a5658', light: '#7ad8ff', amb: 0.45 },
  snow: { top: '#f2f6fa', rock: '#8f9eae', floor: '#e8eef4', light: '#cfe4ff', amb: 1 },
  sand: { top: '#d8a066', rock: '#9a5238', floor: '#c98d5a', light: '#ffc48a', amb: 1 },
  miasma: { top: '#4a7a2a', rock: '#3a4a30', floor: '#33402a', light: '#9cff6a', amb: 0.7 },
  steppe: { top: '#7a9a4a', rock: '#7a7468', floor: '#b9b2a2', light: '#fff2d8', amb: 1 },
  bronze: { top: '#8a7a5a', rock: '#6c645a', floor: '#7a6330', light: '#ffd38a', amb: 1 },
};

function buildLair(L: Lair) {
  const b = new Builder();
  const { R } = L;
  const rock = (x: number, y: number, z: number, s: number, seed: number) => {
    // a boulder: a rounded lump with dents and ledges, not a twelve-sided die
    const g = new THREE.IcosahedronGeometry(1, 3);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const vx = P.getX(i), vy = P.getY(i), vz = P.getZ(i);
      const k = 1 + nz(vx * 2.1 + seed, vz * 2.3 + vy) * 0.16 + nz(vx * 5.3 - vy * 4.1 + seed, vz * 4.7) * 0.06;
      P.setXYZ(i, vx * k, Math.max(-0.35, vy) * k, vz * k);
    }
    g.computeVertexNormals();
    g.scale(s * (0.8 + hash(seed) * 0.5), s * (0.6 + hash(seed, 1) * 0.5), s * (0.8 + hash(seed, 2) * 0.5));
    b.add('rock', g, x, y, z, hash(seed, 3) * 6.28);
  };
  // boulders heaped along the foot of the walls (outside the arena's ring, so nobody walks into them)
  if (L.kind !== 'sky') for (let k = 0; k < 70; k++) {
    // (their inner side stays outside the ring of walls: nobody walks into a boulder)
    const sz = 1.2 + hash(k, 3) * 1.8, a = (k / 70) * Math.PI * 2 + hash(k) * 0.08, r = R + 0.9 + sz * 1.25 + hash(k, 1) * 1.5;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.12) continue; // the way in (+z)
    rock(Math.cos(a) * r, hash(k, 2) * 0.8, Math.sin(a) * r, sz, k + L.R);
  }
  if (L.look === 'blood') {
    // bones in heaps, broken weapons, iron cages hung from the vault, torches on posts
    for (let k = 0; k < 40; k++) {
      const a = hash(k, 7) * 6.28, r = 8 + hash(k, 8) * (R - 12);
      b.box('white', Math.cos(a) * r, 0, Math.sin(a) * r, 0.12, 0.12, 0.5 + hash(k, 9) * 0.6, hash(k, 10) * 3);
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.2, r = R - 3;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.7) continue; // not in the camera's way in
      b.box('wood', Math.cos(a) * r, 0, Math.sin(a) * r, 0.25, 3, 0.25);
      b.add('flame', new THREE.SphereGeometry(0.28, 8, 6), Math.cos(a) * r, 3.25, Math.sin(a) * r);
    }
    for (let k = 0; k < 5; k++) {
      const x = -14 + k * 7, z = -16 + hash(k, 3) * 6, y = 12 + hash(k, 4) * 4;
      b.box('dark', x, y, z, 1.4, 1.8, 1.4);
      b.box('log', x, y + 1.8, z, 0.06, 14, 0.06);
    }
  }
  if (L.look === 'sea') {
    // the whale: a spine across the vault and its ribs arching down to either side
    for (let k = 0; k < 13; k++) {
      const z = -R * 0.8 + k * ((R * 1.6) / 12);
      const sp = new THREE.BoxGeometry(1.4, 1.2, 1.4);
      b.add('white', sp, 0, 17.5 - Math.abs(z) * 0.08, z);
      const rib = new THREE.TorusGeometry(R * 0.72 - Math.abs(z) * 0.18, 0.45, 6, 24, Math.PI);
      b.add('white', rib, 0, 0, z, 0);
    }
    // its skull at the far end, and the jaw bones
    b.add('white', new THREE.SphereGeometry(3.4, 10, 8), 0, 3, -R + 4);
    for (const s of [-1, 1]) b.box('white', s * 3, 0, -R + 9, 0.7, 0.7, 9, s * 0.2);
    // torches on driftwood, nets, a wrecked boat's ribs
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.5, r = R - 3;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.7) continue; // not in the camera's way in
      b.box('wood', Math.cos(a) * r, 0, Math.sin(a) * r, 0.25, 2.8, 0.25);
      b.add('flame', new THREE.SphereGeometry(0.26, 8, 6), Math.cos(a) * r, 3, Math.sin(a) * r);
    }
    for (let k = 0; k < 7; k++) b.box('plank', -R * 0.6 + k * 1.2, 0, R * 0.45, 0.25, 1.4 + Math.sin(k) * 0.6, 3.2, 0.3);
  }
  if (L.look === 'snow') {
    // the frozen pond is a separate mesh; here, ice-crusted boulders and a broken shrine to the moon
    for (let k = 0; k < 18; k++) {
      const a = hash(k, 21) * 6.28, r = R * 0.5 + hash(k, 22) * R * 0.42;
      rock(Math.cos(a) * r, 0, Math.sin(a) * r, 0.5 + hash(k, 23) * 0.8, k * 3);
    }
    b.box('stone', 0, 0, -R + 5, 4, 0.6, 2.4);
    b.box('stone', 0, 0.6, -R + 5, 1.4, 3.2, 0.8);
  }
  if (L.look === 'sand') {
    // dead poplars, spears driven into the sand, a fallen banner
    for (let k = 0; k < 9; k++) {
      const a = hash(k, 31) * 6.28, r = R * 0.45 + hash(k, 32) * R * 0.45;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      b.col('log', x, 0, z, 0.3, 4 + hash(k, 33) * 3, 7);
      b.box('log', x + 0.6, 3 + hash(k, 34) * 2, z, 2.4, 0.18, 0.18, hash(k, 35) * 3);
    }
    b.box('silk', 6, 0.05, -8, 3, 0.04, 2, 0.6);
  }
  if (L.look === 'miasma') {
    // vines down the walls (thin and many), rotten logs, the gu-mother's altar of skulls at the far side
    for (let k = 0; k < 90; k++) {
      const a = (k / 90) * Math.PI * 2, r = R + 1.2 + hash(k, 51) * 1.5, hh = 8 + hash(k, 52) * 22;
      b.box('leaf', Math.cos(a) * r, 40 - hh, Math.sin(a) * r, 0.12, hh, 0.12);
    }
    for (let k = 0; k < 8; k++) {
      const a = hash(k, 61) * 6.28, r = R * 0.35 + hash(k, 62) * R * 0.5;
      b.box('log', Math.cos(a) * r, 0, Math.sin(a) * r, 0.6, 0.6, 4 + hash(k, 63) * 3, hash(k, 64) * 3);
    }
    b.box('stone', 0, 0, -R + 4, 5, 1, 3);
    for (let k = 0; k < 7; k++) b.add('white', new THREE.SphereGeometry(0.3, 6, 5), -1.8 + k * 0.6, 1.2, -R + 4);
  }
  if (L.kind === 'sky') {
    // the terrace: a round slab, its rim, a balustrade of posts and rails with the way in at +z
    const bronze = L.look === 'bronze';
    b.col(bronze ? 'bronze' : 'stone', 0, -1.2, 0, R + 1.5, 1.2, 48);
    b.col(bronze ? 'gold' : 'step', 0, -0.02, 0, R - 1, 0.04, 48);
    const n = 40;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.09) continue; // the way in
      const x = Math.cos(a) * (R + 0.8), z = Math.sin(a) * (R + 0.8);
      b.box(bronze ? 'bronze' : 'stone', x, 0, z, 0.32, 1.1, 0.32);
      const a2 = ((k + 0.5) / n) * Math.PI * 2, L2 = (2 * Math.PI * (R + 0.8)) / n;
      b.box(bronze ? 'bronze' : 'stone', Math.cos(a2) * (R + 0.8), 0.85, Math.sin(a2) * (R + 0.8), 0.16, 0.12, L2, -a2);
    }
    if (bronze) {
      // gears let into the floor, chains up into the sky from four great posts
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4, r = R - 3;
        b.col('bronze', Math.cos(a) * r, 0, Math.sin(a) * r, 1.1, 6, 12);
        b.box('gold', Math.cos(a) * r, 6, Math.sin(a) * r, 2.6, 0.5, 2.6);
        for (let j = 0; j < 60; j++) b.box('dark', Math.cos(a) * r, 6.5 + j * 0.9, Math.sin(a) * r, j % 2 ? 0.12 : 0.5, 0.7, j % 2 ? 0.5 : 0.12);
      }
    } else {
      // the obo of stones at the back, prayer flags strung from it to poles round the rim
      for (let k = 0; k < 5; k++) b.col('rock', 0, k * 0.9, -R + 5, 3.2 - k * 0.6, 0.9, 10);
      b.col('wood', 0, 4.5, -R + 5, 0.12, 5, 6);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + 0.3, x = Math.cos(a) * (R + 1.6), z = Math.sin(a) * (R + 1.6);
        b.col('wood', x, 0, z, 0.1, 5.5, 6);
      }
    }
  }
  return b.build();
}

/** the prayer flags of 苍狼鹰台: strings from the obo's pole to the rim's, little squares of five colours */
function Flags({ R }: { R: number }) {
  const g = useMemo(() => {
    const pos: number[] = [], col: number[] = [];
    const C = ['#2e62c8', '#f0f0e8', '#c8302a', '#2a8a3a', '#e8c030'].map((c) => new THREE.Color(c));
    const top = new THREE.Vector3(0, 9.5, -R + 5);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.3, end = new THREE.Vector3(Math.cos(a) * (R + 1.6), 5.4, Math.sin(a) * (R + 1.6));
      const n = Math.floor(top.distanceTo(end) / 0.9);
      for (let j = 1; j < n; j++) {
        const t = j / n, p = top.clone().lerp(end, t);
        p.y -= Math.sin(t * Math.PI) * 1.2;
        const c = C[j % 5];
        const q = [[-0.3, 0], [0.3, 0], [0.3, -0.5], [-0.3, 0], [0.3, -0.5], [-0.3, -0.5]];
        const dx = end.x - top.x, dz = end.z - top.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
        for (const [s, h] of q) {
          pos.push(p.x + ux * s, p.y + h, p.z + uz * s);
          col.push(c.r, c.g, c.b);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return geo;
  }, [R]);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.9} />
    </mesh>
  );
}

function glyphTex(text: string, w = 256, h = 128, bg = '#3a2a18', fg = '#f0d08a') {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.floor(h * 0.62)}px TQKai, "KaiTi", "STKaiti", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** the things a lair's boss is called out with, drawn as they stand (lit, struck, pulled, burned) */
function RiteThings({ L, sim }: { L: Lair; sim: Sim }) {
  const rite = RITES[L.id];
  const flames = useRef<(THREE.Object3D | null)[]>([]);
  const gone = useRef<(THREE.Object3D | null)[]>([]);
  const glow = useRef<THREE.Mesh>(null);
  const plaque = useRef<THREE.MeshBasicMaterial>(null);
  const bellTex = useMemo(() => (rite.kind === 'gongs' ? BELL_GLYPH.map((g) => glyphTex(g, 128, 128, '#b08a3a', '#3a2008')) : []), [rite.kind]);
  const lastDay = useRef(-1);
  useFrame(() => {
    const st = riteOf(sim, L.id), t = sim.time;
    if (rite.kind === 'candles' || rite.kind === 'conch')
      flames.current.forEach((o, k) => o && (o.visible = !st.summoned && t - st.at[k] < (rite.kind === 'candles' ? 25 : 30)));
    if (rite.kind === 'spears' || rite.kind === 'nests')
      gone.current.forEach((o, k) => {
        if (!o) return;
        if (rite.kind === 'spears') o.visible = !st.done[k];
        else o.scale.setScalar(st.done[k] ? 0.55 : 1);
      });
    if (glow.current) (glow.current.material as THREE.MeshBasicMaterial).opacity = st.summoned ? 0 : Math.max(0, Math.min(1, st.moon / 8)) * 0.8;
    if (rite.kind === 'gongs' && plaque.current && sim.clock.day !== lastDay.current) {
      lastDay.current = sim.clock.day;
      const o = bellOrder(sim.clock.day);
      plaque.current.map?.dispose();
      plaque.current.map = glyphTex(o.map((k) => BELL_GLYPH[k]).join(' '), 384, 128, '#4a3a22', '#f6d890');
      plaque.current.needsUpdate = true;
    }
  });
  const P = rite.pts;
  if (rite.kind === 'candles')
    return (
      <>
        {P.map(([x, z], k) => (
          <group key={k} position={[x, 0, z]}>
            <mesh position={[0, 0.7, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.24, 1.4, 10]} />
              <meshStandardMaterial color="#e8dcc4" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <cylinderGeometry args={[0.45, 0.5, 0.12, 12]} />
              <meshStandardMaterial color="#3a2a22" roughness={0.9} />
            </mesh>
            <group ref={(o) => (flames.current[k] = o)} visible={false}>
              <mesh position={[0, 1.6, 0]}>
                <sphereGeometry args={[0.16, 10, 8]} />
                <meshBasicMaterial color="#ff4a20" />
              </mesh>
              <pointLight position={[0, 1.8, 0]} color="#ff3a1a" intensity={14} distance={9} decay={1.6} />
            </group>
          </group>
        ))}
      </>
    );
  if (rite.kind === 'moon')
    return (
      <mesh ref={glow} rotation={[-Math.PI / 2, 0, 0]} position={[P[0][0], 0.06, P[0][1]]}>
        <ringGeometry args={[4.2, 5, 48]} />
        <meshBasicMaterial color="#dff0ff" transparent opacity={0} depthWrite={false} />
      </mesh>
    );
  if (rite.kind === 'gongs')
    return (
      <>
        {P.slice(0, 3).map(([x, z], k) => (
          <group key={k} position={[x, 0, z]} rotation={[0, Math.atan2(x, z), 0]}>
            {[-1.1, 1.1].map((sx) => (
              <mesh key={sx} position={[sx, 1.6, 0]} castShadow>
                <boxGeometry args={[0.22, 3.2, 0.22]} />
                <meshStandardMaterial color="#5a3a22" roughness={0.8} />
              </mesh>
            ))}
            <mesh position={[0, 3.2, 0]} castShadow>
              <boxGeometry args={[2.7, 0.24, 0.3]} />
              <meshStandardMaterial color="#5a3a22" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.8, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.85, 0.85, 0.12, 32]} />
              <meshStandardMaterial color="#b08a3a" roughness={0.35} metalness={0.85} />
            </mesh>
            <mesh position={[0, 1.8, 0.07]}>
              <planeGeometry args={[0.9, 0.9]} />
              <meshBasicMaterial map={bellTex[k]} transparent opacity={0.9} />
            </mesh>
          </group>
        ))}
        <group position={[P[3][0], 0, P[3][1]]}>
          <mesh position={[0, 0.9, 0]} castShadow>
            <boxGeometry args={[1.6, 1.8, 0.3]} />
            <meshStandardMaterial color="#7a6330" roughness={0.4} metalness={0.7} />
          </mesh>
          <mesh position={[0, 1.15, -0.16]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.4, 0.48]} />
            <meshBasicMaterial ref={plaque} />
          </mesh>
        </group>
      </>
    );
  if (rite.kind === 'offer')
    return (
      <mesh position={[P[0][0], 0.95, P[0][1] - 1.4]}>
        <cylinderGeometry args={[0.38, 0.22, 0.22, 20, 1, true]} />
        <meshStandardMaterial color="#dcdcd8" roughness={0.2} metalness={0.9} side={THREE.DoubleSide} />
      </mesh>
    );
  if (rite.kind === 'spears')
    return (
      <>
        {P.map(([x, z], k) => (
          <group key={k} ref={(o) => (gone.current[k] = o)} position={[x, 0, z]} rotation={[0.18 * Math.sin(k * 2.3), k, 0.15 * Math.cos(k * 1.7)]}>
            <mesh position={[0, 1.3, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.05, 2.6, 6]} />
              <meshStandardMaterial color="#4a3020" roughness={0.9} />
            </mesh>
            <mesh position={[0, 2.75, 0]} castShadow>
              <coneGeometry args={[0.09, 0.4, 6]} />
              <meshStandardMaterial color="#6a5a48" roughness={0.6} metalness={0.5} />
            </mesh>
            <mesh position={[0, 2.45, 0]}>
              <sphereGeometry args={[0.13, 6, 5]} />
              <meshStandardMaterial color="#6a1a12" roughness={1} />
            </mesh>
          </group>
        ))}
      </>
    );
  if (rite.kind === 'nests')
    return (
      <>
        {P.map(([x, z], k) => (
          <group key={k} ref={(o) => (gone.current[k] = o)} position={[x, 0, z]}>
            <mesh position={[0, 0.9, 0]} scale={[1, 1.3, 1]} castShadow>
              <sphereGeometry args={[0.9, 14, 10]} />
              <meshStandardMaterial color="#5a4a2a" roughness={1} />
            </mesh>
            <mesh position={[0, 1.2, 0.82]}>
              <circleGeometry args={[0.22, 12]} />
              <meshBasicMaterial color="#0c0a04" />
            </mesh>
          </group>
        ))}
      </>
    );
  // conches on the shore
  return (
    <>
      {P.map(([x, z], k) => (
        <group key={k} position={[x, 0, z]} rotation={[0, k * 2, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <dodecahedronGeometry args={[0.7, 0]} />
            <meshStandardMaterial color="#4a5658" roughness={1} />
          </mesh>
          <mesh position={[0, 0.95, 0]} rotation={[0, 0, Math.PI / 2.4]} castShadow>
            <coneGeometry args={[0.32, 1.1, 14, 1]} />
            <meshStandardMaterial color="#e8c8b8" roughness={0.35} />
          </mesh>
          <group ref={(o) => (flames.current[k] = o)} visible={false}>
            <pointLight position={[0, 1.6, 0]} color="#8ae0ff" intensity={10} distance={8} decay={1.6} />
          </group>
        </group>
      ))}
    </>
  );
}

/** the lair you're in */
export function LairScene({ room, sim }: { room: Room; sim: Sim }) {
  const L = lairById(room.lair)!;
  const parts = useMemo(() => buildLair(L), [L]);
  const look = LOOK[L.look];
  const wall = useMemo(() => {
    if (L.kind === 'sky') return null;
    const g = cliff(L.R + 4.8, L.kind === 'under' ? room.h - 2 : 62, L.kind === 'under' ? 0 : -0.06, L.R + L.id.length, L.kind === 'under', { rock: look.rock, top: look.top });
    return g;
  }, [L, room.h, look]);
  const rockMat = useMemo(() => new THREE.MeshStandardMaterial({ color: look.rock, roughness: 1, flatShading: true, side: THREE.DoubleSide }), [look.rock]);
  const wallMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: rockSkin(), bumpMap: rockSkin(), bumpScale: 2.5, roughness: 0.92, side: THREE.DoubleSide }), []);
  const floorTex = useMemo(() => {
    const t = rockSkin().clone();
    t.needsUpdate = true;
    t.repeat.set(L.R / 5, L.R / 5);
    return t;
  }, [L]);
  const isle = useMemo(() => (L.kind === 'sky' ? island(L.R + 1.5, 46, L.R) : null), [L]);
  const sea = useRef<THREE.Mesh>(null);
  const pool = useRef<THREE.Mesh>(null);
  const gears = useRef<THREE.Group>(null);
  const mist = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (sea.current) ((sea.current.material as THREE.MeshBasicMaterial).map as THREE.Texture).offset.set(t * 0.004, t * 0.0025);
    if (pool.current) (pool.current.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55 + Math.sin(t * 1.3) * 0.15;
    if (gears.current) gears.current.children.forEach((g, k) => (g.rotation.y = t * (k % 2 ? -0.25 : 0.18) * (1 + k * 0.1)));
    if (mist.current) mist.current.rotation.z = t * 0.01;
  });
  void sim;
  const R = L.R;
  // open to the sky (gorges, the clouds): a sky of its own wearing the land's sky material, which Climate keeps moving
  const sky = useMemo(() => {
    if (L.kind === 'under' || !SKY.sky) return null;
    const k = new Sky();
    k.scale.setScalar(20000);
    k.material = SKY.sky.material;
    return k;
  }, [L]);
  return (
    <group position={[room.ox, 0, room.oz]}>
      <Built parts={parts} />
      <RiteThings L={L} sim={sim} />
      {sky && <primitive object={sky} />}
      {/* the floor */}
      {L.kind !== 'sky' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[R + 8, 64]} />
          <meshStandardMaterial color={look.floor} map={floorTex} bumpMap={floorTex} bumpScale={1.2} roughness={L.look === 'snow' ? 0.6 : 1} />
        </mesh>
      )}
      {wall && <mesh geometry={wall} material={wallMat} receiveShadow castShadow={L.kind === "under"} />}
      {L.kind === 'under' &&
        // stalactites from the vault
        Array.from({ length: 60 }, (_, k) => {
          const a = hash(k, 71) * 6.28, r = hash(k, 72) * R * 0.85, len = 1.5 + hash(k, 73) * 5;
          const y = (room.h - 2) * (0.62 + 0.36 * Math.cos(((r / R) * Math.PI) / 2)) - len / 2;
          return (
            <mesh key={k} position={[Math.cos(a) * r, y, Math.sin(a) * r]} rotation={[Math.PI, 0, 0]} material={rockMat}>
              <coneGeometry args={[0.3 + hash(k, 74) * 0.6, len, 6]} />
            </mesh>
          );
        })}
      {L.look === 'blood' && (
        <mesh ref={pool} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -R * 0.55]}>
          <circleGeometry args={[9, 40]} />
          <meshStandardMaterial color="#5a0a08" emissive="#8a1008" emissiveIntensity={0.6} roughness={0.15} metalness={0.2} />
        </mesh>
      )}
      {L.look === 'sea' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[R - 2.5, R + 8, 64]} />
          <meshStandardMaterial color="#1c5a66" emissive="#0c3a48" emissiveIntensity={0.5} roughness={0.08} metalness={0.3} transparent opacity={0.9} />
        </mesh>
      )}
      {L.look === 'snow' && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[R * 0.3, 0.03, -R * 0.35]}>
            <circleGeometry args={[8, 40]} />
            <meshStandardMaterial color="#a9d4ee" roughness={0.05} metalness={0.4} />
          </mesh>
          {Array.from({ length: 44 }, (_, k) => {
            const a = hash(k, 81) * 6.28, r = R + 1.4 + hash(k, 82) * 2.5, h = 2 + hash(k, 83) * 7; // outside the ring
            return (
              <mesh key={k} position={[Math.cos(a) * r, h / 2, Math.sin(a) * r]} rotation={[(hash(k, 84) - 0.5) * 0.5, 0, (hash(k, 85) - 0.5) * 0.5]}>
                <coneGeometry args={[0.4 + hash(k, 86) * 0.8, h, 5]} />
                <meshStandardMaterial color="#cfeaff" emissive="#4a7aa8" emissiveIntensity={0.25} roughness={0.1} transparent opacity={0.85} />
              </mesh>
            );
          })}
        </>
      )}
      {L.look === 'miasma' && (
        <>
          {[[-12, 8], [14, -6], [-6, -14], [9, 12]].map(([x, z], k) => (
            <mesh key={k} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, z]}>
              <circleGeometry args={[2.5 + k * 0.6, 28]} />
              <meshStandardMaterial color="#3a6a12" emissive="#5aa020" emissiveIntensity={0.7} roughness={0.2} />
            </mesh>
          ))}
          <mesh ref={mist} rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.2, 0]}>
            <circleGeometry args={[R + 6, 48]} />
            <meshBasicMaterial color="#8fcf6a" transparent opacity={0.13} depthWrite={false} />
          </mesh>
        </>
      )}
      {L.kind === 'sky' && (
        <>
          {isle && <mesh geometry={isle} material={rockMat} />}
          <mesh ref={sea} rotation={[-Math.PI / 2, 0, 0]} position={[0, -70, 0]}>
            <planeGeometry args={[3000, 3000]} />
            <meshBasicMaterial map={clouds()} color="#b9c6d4" />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0.7]} position={[0, -34, 0]} scale={[0.55, 0.55, 1]}>
            <planeGeometry args={[3000, 3000]} />
            <meshBasicMaterial map={clouds()} transparent opacity={0.3} depthWrite={false} />
          </mesh>
          {/* other rocks drifting in the clouds */}
          {[[-120, -30, -90, 14], [140, -42, -40, 20], [60, -20, 150, 10], [-90, -50, 130, 18]].map(([x, y, z, s], k) => (
            <mesh key={k} position={[x, y, z]} material={rockMat} geometry={island(s, s * 2.2, k + 3)} />
          ))}
          {L.look === 'steppe' && <Flags R={R} />}
          {L.look === 'bronze' && (
            <group ref={gears}>
              {[[0, 0, 7], [-13, 10, 4], [12, -11, 5], [15, 12, 3.5]].map(([x, z, r], k) => (
                <mesh key={k} position={[x, 0.08, z]}>
                  <cylinderGeometry args={[r, r, 0.16, 24]} />
                  <meshStandardMaterial color="#9a7a3a" roughness={0.45} metalness={0.7} />
                </mesh>
              ))}
            </group>
          )}
        </>
      )}
      {/* light: torches and the lair's own glow (caves), the day outside does the rest in gorges and the sky */}
      <ambientLight intensity={look.amb * 0.4} color={look.light} />
      {L.kind === 'under' &&
        [0, 1, 2, 3].map((k) => {
          const a = (k / 4) * Math.PI * 2 + 0.6;
          return <pointLight key={k} position={[Math.cos(a) * R * 0.6, 6, Math.sin(a) * R * 0.6]} color={look.light} intensity={35} distance={R * 1.4} decay={1.3} />;
        })}
      {L.kind === 'under' && <pointLight position={[0, room.h - 6, 0]} color="#ffe2c8" intensity={40} distance={room.h * 2} decay={1.2} />}
      {L.look === 'miasma' && <pointLight position={[0, 6, 0]} color={look.light} intensity={30} distance={R * 2} decay={1.2} />}
    </group>
  );
}

/** each lair's way in on the land: a cave mouth in a heap of rock, a cleft between two crags, a lift and a pillar */
export function LairDoors() {
  const rockMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#6f6a62', roughness: 1, flatShading: true }), []);
  const list = useMemo(
    () =>
      LAIRS.map((L) => {
        const d = lairDoor(L);
        const y = groundHeight(d.x, d.z);
        const pieces = lairDoorParts(L).map((p) => {
          const [x, z] = lairDoorAt(L, p.x, p.z);
          return { x, z, y: groundHeight(x, z), r: p.r, h: p.h };
        });
        return { L, d, y, pieces };
      }),
    [],
  );
  return (
    <>
      {list.map(({ L, d, y, pieces }) => (
        <group key={L.id}>
          {pieces.map((p, k) =>
            L.kind === 'sky' && k > 0 ? (
              <mesh key={k} position={[p.x, p.y + p.h / 2, p.z]}>
                <cylinderGeometry args={[p.r, p.r, p.h, 8]} />
                <meshStandardMaterial color={L.look === 'bronze' ? '#7a6330' : '#5e4430'} roughness={0.6} metalness={L.look === 'bronze' ? 0.6 : 0} />
              </mesh>
            ) : (
              <mesh key={k} position={[p.x, p.y + p.h * 0.45, p.z]} material={rockMat} scale={[p.r * 1.15, p.h * 0.55, p.r * 1.15]} rotation={[0, k * 1.3, 0]}>
                {L.kind === 'sky' ? <cylinderGeometry args={[0.9, 1, 1.8, 8]} /> : <dodecahedronGeometry args={[1, 0]} />}
              </mesh>
            ),
          )}
          {/* the dark of the way in, set back between the pieces, facing out */}
          {L.kind === 'under' && (
            <mesh position={[d.x - Math.sin(d.yaw) * 2.6, y + 1.4, d.z - Math.cos(d.yaw) * 2.6]} rotation={[0, d.yaw, 0]}>
              <circleGeometry args={[1.8, 16]} />
              <meshBasicMaterial color="#050404" />
            </mesh>
          )}
          {L.kind === 'sky' && (
            <>
              {/* the lift's cage roof and the chain from the pillar's top up into a cloud */}
              <mesh position={[d.x, y + 4.1, d.z]}>
                <boxGeometry args={[5, 0.3, 3]} />
                <meshStandardMaterial color={L.look === 'bronze' ? '#7a6330' : '#5e4430'} roughness={0.6} metalness={L.look === 'bronze' ? 0.6 : 0} />
              </mesh>
              <mesh position={[d.x, y + 60, d.z]}>
                <cylinderGeometry args={[0.12, 0.12, 70, 6]} />
                <meshStandardMaterial color="#2a241c" />
              </mesh>
              <mesh position={[d.x, y + 96, d.z]}>
                <sphereGeometry args={[14, 16, 10]} />
                <meshStandardMaterial color="#f2f4f8" transparent opacity={0.85} roughness={1} />
              </mesh>
            </>
          )}
          <pointLight position={[d.x, y + 2.2, d.z]} color={L.look === 'blood' ? '#ff4a2a' : L.look === 'miasma' ? '#8cff5a' : L.look === 'sea' ? '#6ad0ff' : '#ffd38a'} intensity={8} distance={12} decay={1.6} />
        </group>
      ))}
    </>
  );
}
