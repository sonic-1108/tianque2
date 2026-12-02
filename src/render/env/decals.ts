// Marks on the ground (render/env): cracks under a slam, a burnt patch under fire, frost, a poison stain, a gouge
// along a blade's path, a crater, footprints in snow and mud, a little blood. Each is a small grid laid over the
// ground's own shape (so it follows the slope), all in one draw: a pool of slots, the oldest reused. A painted atlas
// (one canvas) holds the eight kinds; scorches smoulder, frost glints, lightning scars glow blue, then they fade.
import * as THREE from 'three';

export type DecalKind = 'crack' | 'scorch' | 'frost' | 'stain' | 'gouge' | 'crater' | 'print' | 'blood';
const CELLS: DecalKind[] = ['crack', 'scorch', 'frost', 'stain', 'gouge', 'crater', 'print', 'blood'];
const N = 110, G = 9; // slots, grid points a side
const VPD = G * G, IPD = (G - 1) * (G - 1) * 6;

function rnd(seed: number) {
  let a = seed;
  return () => ((a = (a * 16807) % 2147483647) / 2147483647);
}
/** the atlas: 4 x 2 cells of 256 px, white-ish shapes on transparent (the shader tints them) */
function atlas() {
  const S = 256, c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const g = c.getContext('2d')!;
  const cell = (k: number, draw: (r: () => number) => void) => {
    g.save();
    g.translate((k % 4) * S, Math.floor(k / 4) * S);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    draw(rnd(1234 + k * 77));
    g.restore();
  };
  /** cracks running out from a broken middle: each tapers from thick to a hair, jags, now and then splits */
  const crackLines = (r: () => number, n: number, len: number, w: number, from = 0.1) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.9;
      const L = len * (0.55 + r() * 0.45);
      let x = S / 2 + Math.cos(a) * S * from, y = S / 2 + Math.sin(a) * S * from;
      const steps = 7 + Math.floor(r() * 4);
      for (let k = 0; k < steps; k++) {
        a += (r() - 0.5) * 0.85;
        const st = (L / steps) * (0.6 + r() * 0.8);
        const nx = x + Math.cos(a) * st, ny = y + Math.sin(a) * st;
        g.lineWidth = Math.max(0.6, w * (1 - k / steps) ** 1.4);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
        if (r() < 0.28 && k < steps - 2) {
          // a branch splitting off, thinner and short
          let bx = nx, by = ny, b = a + (r() < 0.5 ? 1 : -1) * (0.5 + r() * 0.7);
          for (let j = 0; j < 3; j++) {
            b += (r() - 0.5) * 0.7;
            const bs = st * (0.5 + r() * 0.4);
            g.lineWidth = Math.max(0.5, w * 0.45 * (1 - j / 3) * (1 - k / steps));
            g.beginPath();
            g.moveTo(bx, by);
            bx += Math.cos(b) * bs;
            by += Math.sin(b) * bs;
            g.lineTo(bx, by);
            g.stroke();
          }
        }
        x = nx;
        y = ny;
      }
    }
  };
  /** a broken middle: an uneven dark blob, rubble round it, the soil thrown out in a faint ring */
  const brokenMiddle = (r: () => number, rad: number, rubble: number) => {
    const ring = g.createRadialGradient(S / 2, S / 2, rad * 0.8, S / 2, S / 2, rad * 2.6);
    ring.addColorStop(0, 'rgba(255,255,255,0.22)');
    ring.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = ring;
    g.fillRect(0, 0, S, S);
    g.beginPath();
    const n = 14;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, rr = rad * (0.65 + r() * 0.55);
      const x = S / 2 + Math.cos(a) * rr, y = S / 2 + Math.sin(a) * rr;
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.fill();
    for (let i = 0; i < rubble; i++) {
      const a = r() * Math.PI * 2, d = rad * (0.8 + r() * 1.8), sz = 1 + r() * 4.5;
      g.fillStyle = `rgba(255,255,255,${(0.45 + r() * 0.45).toFixed(2)})`;
      g.beginPath();
      g.ellipse(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, sz, sz * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  };
  // 0 crack: a broken middle, jagged tapering cracks running out
  cell(0, (r) => {
    brokenMiddle(r, S * 0.09, 60);
    g.strokeStyle = 'rgba(255,255,255,0.95)';
    crackLines(r, 7, S * 0.42, 5.5, 0.07);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    crackLines(r, 6, S * 0.24, 2.5, 0.05);
  });
  // 1 scorch: a burnt blot with a ragged edge, ash streaks
  cell(1, (r) => {
    for (let i = 0; i < 70; i++) {
      const a = r() * Math.PI * 2, d = r() * S * 0.3;
      const x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = S * (0.05 + r() * 0.12);
      const rg = g.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(255,255,255,0.35)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    }
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    crackLines(r, 12, S * 0.42, 3);
  });
  // 2 frost: feathered crystals from the middle
  cell(2, (r) => {
    const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.45);
    rg.addColorStop(0, 'rgba(255,255,255,0.7)');
    rg.addColorStop(0.7, 'rgba(255,255,255,0.25)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, L = S * (0.15 + r() * 0.3);
      const x0 = S / 2 + Math.cos(a) * S * 0.05, y0 = S / 2 + Math.sin(a) * S * 0.05;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L);
      for (let k = 1; k < 5; k++) {
        const px = x0 + Math.cos(a) * L * (k / 5), py = y0 + Math.sin(a) * L * (k / 5), fl = L * 0.16 * (1 - k / 6);
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a + 0.7) * fl, py + Math.sin(a + 0.7) * fl);
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(a - 0.7) * fl, py + Math.sin(a - 0.7) * fl);
      }
      g.stroke();
    }
  });
  // 3 stain: soft blotches (poison, wet earth, a shadow's mark, blown snow)
  cell(3, (r) => {
    for (let i = 0; i < 40; i++) {
      const a = r() * Math.PI * 2, d = r() * S * 0.28, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = S * (0.06 + r() * 0.13);
      const rg = g.createRadialGradient(x, y, 0, x, y, rad);
      rg.addColorStop(0, 'rgba(255,255,255,0.4)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, S, S);
    }
  });
  // 4 gouge: a blade's furrow along the cell (stretched along its length), torn edges
  cell(4, (r) => {
    for (let k = 0; k < 3; k++) {
      const y = S / 2 + (k - 1) * S * 0.12 + (r() - 0.5) * 10;
      const lg = g.createLinearGradient(0, 0, S, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.15, 'rgba(255,255,255,0.9)');
      lg.addColorStop(0.75, 'rgba(255,255,255,0.8)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = lg;
      g.lineWidth = k === 1 ? 14 : 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(S * 0.04, y);
      for (let x = 0; x <= S; x += 16) g.lineTo(x, y + (r() - 0.5) * 6);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 60; i++) g.fillRect(r() * S, S / 2 + (r() - 0.5) * S * 0.5, 2 + r() * 4, 2 + r() * 3);
  });
  // 5 crater: a wide broken hollow, a rim of rubble, cracks beyond
  cell(5, (r) => {
    brokenMiddle(r, S * 0.2, 140);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    crackLines(r, 9, S * 0.46, 5, 0.17);
  });
  // 6 print: one footprint, toe up
  cell(6, () => {
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(S / 2, S * 0.38, S * 0.13, S * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(S / 2, S * 0.7, S * 0.1, S * 0.12, 0, 0, Math.PI * 2);
    g.fill();
  });
  // 7 blood: a few drops and a smear
  cell(7, (r) => {
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2, d = Math.pow(r(), 1.6) * S * 0.38, rad = S * (0.012 + r() * 0.04) * (1 - d / (S * 0.5));
      g.beginPath();
      g.arc(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, Math.max(1.5, rad), 0, Math.PI * 2);
      g.fill();
    }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const VERT = /* glsl */ `
attribute vec2 aCell;
attribute vec4 aInfo; // born, life, glow kind (0 none, 1 embers, 2 frost glint, 3 blue scar), opacity
attribute vec3 aTint;
varying vec2 vUv;
varying vec4 vInfo;
varying vec3 vTint;
varying float vFog;
void main() {
  vUv = aCell + uv * vec2(0.25, 0.5);
  vInfo = aInfo;
  vTint = aTint;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vFog = smoothstep(240.0, 1100.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uTime;
uniform float uLight;
varying vec2 vUv;
varying vec4 vInfo;
varying vec3 vTint;
varying float vFog;
void main() {
  float age = uTime - vInfo.x;
  if (age < 0.0 || age > vInfo.y) discard;
  vec4 t = texture2D(uMap, vUv);
  float fade = (1.0 - smoothstep(vInfo.y * 0.65, vInfo.y, age)) * smoothstep(0.0, 0.08, age);
  float a = t.a * fade * vInfo.w * (1.0 - vFog);
  if (a < 0.01) discard;
  vec3 col = vTint * mix(0.7, 1.0, t.r) * (0.35 + 0.65 * uLight);
  // a scorch smoulders in its cracks, frost glints, a lightning scar glows blue, then they cool
  float g = vInfo.z;
  if (g > 0.5 && g < 1.5) col += vec3(1.0, 0.32, 0.04) * smoothstep(0.55, 1.0, t.a) * exp(-age * 0.45) * 2.2;
  else if (g > 1.5 && g < 2.5) col += vec3(0.75, 0.9, 1.0) * pow(t.a, 3.0) * (0.4 + 0.3 * sin(uTime * 3.0 + vUv.x * 40.0));
  else if (g > 2.5) col += vec3(0.45, 0.6, 1.0) * smoothstep(0.6, 1.0, t.a) * exp(-age * 0.8) * 2.5;
  gl_FragColor = vec4(col, a);
}`;

export class Decals {
  mesh: THREE.Mesh;
  private pos: Float32Array;
  private cell: Float32Array;
  private info: Float32Array;
  private tint: Float32Array;
  private next = 0;
  uni = { uMap: { value: null as THREE.Texture | null }, uTime: { value: 0 }, uLight: { value: 1 } };
  constructor() {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(N * VPD * 3);
    const uv = new Float32Array(N * VPD * 2);
    this.cell = new Float32Array(N * VPD * 2);
    this.info = new Float32Array(N * VPD * 4);
    this.tint = new Float32Array(N * VPD * 3);
    const idx = new Uint32Array(N * IPD);
    for (let d = 0; d < N; d++) {
      for (let j = 0; j < G; j++)
        for (let i = 0; i < G; i++) {
          const v = d * VPD + j * G + i;
          uv[v * 2] = i / (G - 1);
          uv[v * 2 + 1] = j / (G - 1);
          this.info[v * 4] = -999;
          this.info[v * 4 + 1] = 1;
        }
      let k = d * IPD;
      for (let j = 0; j < G - 1; j++)
        for (let i = 0; i < G - 1; i++) {
          const a = d * VPD + j * G + i, b = a + 1, c = a + G, e = c + 1;
          idx[k++] = a; idx[k++] = c; idx[k++] = b;
          idx[k++] = b; idx[k++] = c; idx[k++] = e;
        }
    }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aCell', new THREE.BufferAttribute(this.cell, 2).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aInfo', new THREE.BufferAttribute(this.info, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTint', new THREE.BufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.uni.uMap.value = atlas();
    const m = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
  /** lay one: centre, size across (and along, for a gouge), turn, the ground's height there, its look and how long */
  add(kind: DecalKind, x: number, z: number, w: number, l: number, yaw: number, floor: (x: number, z: number) => number, t: number, life: number, tint: string, opacity = 1, glow = 0) {
    const d = this.next;
    this.next = (this.next + 1) % N;
    const ci = CELLS.indexOf(kind), cu = (ci % 4) * 0.25, cv = Math.floor(ci / 4) * 0.5;
    const c = Math.cos(yaw), s = Math.sin(yaw), col = new THREE.Color(tint);
    for (let j = 0; j < G; j++)
      for (let i = 0; i < G; i++) {
        const v = d * VPD + j * G + i;
        const u = (i / (G - 1) - 0.5) * l, q = (j / (G - 1) - 0.5) * w;
        const px = x + u * c - q * s, pz = z + u * s + q * c;
        this.pos[v * 3] = px;
        this.pos[v * 3 + 1] = floor(px, pz) + 0.035;
        this.pos[v * 3 + 2] = pz;
        this.cell[v * 2] = cu;
        this.cell[v * 2 + 1] = 0.5 - cv; // (canvas rows run down, uv up)
        this.info[v * 4] = t;
        this.info[v * 4 + 1] = life;
        this.info[v * 4 + 2] = glow;
        this.info[v * 4 + 3] = opacity;
        this.tint[v * 3] = col.r;
        this.tint[v * 3 + 1] = col.g;
        this.tint[v * 3 + 2] = col.b;
      }
    const geo = this.mesh.geometry;
    for (const k of ['position', 'aCell', 'aInfo', 'aTint']) {
      const at = geo.getAttribute(k) as THREE.BufferAttribute;
      const n = at.itemSize;
      at.addUpdateRange(d * VPD * n, VPD * n);
      at.needsUpdate = true;
    }
  }
}
