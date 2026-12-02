// 雷 (realistic, owner): lightning as it looks, a jagged white-blue channel with forks, struck in a few flickers
// (the path jumps between them) and gone in a quarter second, a faint afterglow of the channel lingering. Every bolt
// is thin ribbons turned to the camera, built on the CPU each frame into one dynamic geometry (one draw for all).
import * as THREE from 'three';

const MAX_BOLTS = 24;
const MAX_SEG = 72; // per bolt, main channel and forks together
interface Bolt {
  live: boolean;
  t: number;
  life: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  width: number;
  branches: number;
  color: THREE.Color;
  /** segment ends, rebuilt at each flicker */
  segA: THREE.Vector3[];
  segB: THREE.Vector3[];
  segW: number[];
  n: number;
  flick: number;
}

const VERT = /* glsl */ `
  attribute vec2 aSide;   // x: -1..1 across the ribbon, y: how bright this bolt is now
  attribute vec3 aColor;
  varying vec2 vSide;
  varying vec3 vColor;
  void main() {
    vSide = aSide;
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG = /* glsl */ `
  varying vec2 vSide;
  varying vec3 vColor;
  void main() {
    float x = abs(vSide.x);
    float core = 1.0 - smoothstep(0.0, 0.28, x);
    float glow = pow(1.0 - x, 2.0);
    float a = (core * 1.0 + glow * 0.45) * vSide.y;
    if (a < 0.004) discard;
    vec3 c = mix(vColor, vec3(1.0), core * 0.85);
    gl_FragColor = vec4(c * a * 2.2, a);
  }`;

export class Bolts {
  mesh: THREE.Mesh;
  private bolts: Bolt[] = [];
  private pos: Float32Array;
  private side: Float32Array;
  private col: Float32Array;
  private geo: THREE.BufferGeometry;
  /** where the camera is (VFXSystem keeps it current) */
  cam = new THREE.Vector3(0, 40, 0);

  constructor() {
    const quads = MAX_BOLTS * MAX_SEG;
    this.pos = new Float32Array(quads * 4 * 3);
    this.side = new Float32Array(quads * 4 * 2);
    this.col = new Float32Array(quads * 4 * 3);
    const idx = new Uint32Array(quads * 6);
    for (let q = 0; q < quads; q++) {
      const v = q * 4, i = q * 6;
      idx.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i);
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSide', new THREE.BufferAttribute(this.side, 2).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
    for (let i = 0; i < MAX_BOLTS; i++)
      this.bolts.push({ live: false, t: 0, life: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), width: 0.08, branches: 3, color: new THREE.Color(), segA: Array.from({ length: MAX_SEG }, () => new THREE.Vector3()), segB: Array.from({ length: MAX_SEG }, () => new THREE.Vector3()), segW: new Array(MAX_SEG).fill(1), n: 0, flick: 0 });
  }

  /** a stroke of lightning from `from` to `to` */
  strike(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation = '#cfe0ff', width = 0.07, life = 0.26, branches = 3) {
    const b = this.bolts.find((x) => !x.live) ?? this.bolts.reduce((a, c) => (a.t / a.life > c.t / c.life ? a : c));
    b.live = true;
    b.t = 0;
    b.life = life;
    b.from.copy(from);
    b.to.copy(to);
    b.width = width;
    b.branches = branches;
    b.color.set(color);
    b.flick = 0;
    this.build(b);
  }

  /** the channel: midpoint displacement, then forks off it */
  private build(b: Bolt) {
    b.n = 0;
    const L = b.from.distanceTo(b.to);
    const push = (a: THREE.Vector3, c: THREE.Vector3, w: number) => {
      if (b.n >= MAX_SEG) return;
      b.segA[b.n].copy(a);
      b.segB[b.n].copy(c);
      b.segW[b.n] = w;
      b.n++;
    };
    const path = (a: THREE.Vector3, c: THREE.Vector3, rough: number, depth: number): THREE.Vector3[] => {
      let pts = [a.clone(), c.clone()];
      let off = rough;
      for (let d = 0; d < depth; d++) {
        const next: THREE.Vector3[] = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const m = pts[i].clone().lerp(pts[i + 1], 0.5 + (Math.random() - 0.5) * 0.2);
          m.x += (Math.random() - 0.5) * off;
          m.y += (Math.random() - 0.5) * off * 0.6;
          m.z += (Math.random() - 0.5) * off;
          next.push(m, pts[i + 1]);
        }
        pts = next;
        off *= 0.55;
      }
      return pts;
    };
    const main = path(b.from, b.to, L * 0.22, L > 6 ? 5 : 4);
    for (let i = 0; i < main.length - 1; i++) push(main[i], main[i + 1], 1);
    for (let k = 0; k < b.branches; k++) {
      const i = 1 + Math.floor(Math.random() * Math.max(1, main.length - 3));
      const s = main[i];
      const dir = main[Math.min(main.length - 1, i + 1)].clone().sub(s).normalize();
      dir.x += (Math.random() - 0.5) * 1.6;
      dir.z += (Math.random() - 0.5) * 1.6;
      dir.normalize();
      const end = s.clone().addScaledVector(dir, L * (0.12 + Math.random() * 0.22));
      const fork = path(s, end, L * 0.08, 3);
      for (let j = 0; j < fork.length - 1; j++) push(fork[j], fork[j + 1], 0.45 * (1 - j / fork.length));
    }
  }

  update(dt: number) {
    let q = 0;
    const d = new THREE.Vector3(), toCam = new THREE.Vector3(), side = new THREE.Vector3();
    for (const b of this.bolts) {
      if (!b.live) continue;
      b.t += dt;
      const k = b.t / b.life;
      if (k >= 1) {
        b.live = false;
        continue;
      }
      // two or three flickers: the stroke, a dimmer return, sometimes a third; the path jumps between them
      const phase = k < 0.3 ? 0 : k < 0.62 ? 1 : 2;
      if (phase !== b.flick) {
        b.flick = phase;
        if (phase === 2 && Math.random() < 0.5) {
          b.t = b.life; // no third stroke this time
          continue;
        }
        this.build(b);
      }
      const local = phase === 0 ? k / 0.3 : phase === 1 ? (k - 0.3) / 0.32 : (k - 0.62) / 0.38;
      const bright = (phase === 0 ? 1 : phase === 1 ? 0.7 : 0.45) * (1 - local * 0.7);
      for (let i = 0; i < b.n && q < MAX_BOLTS * MAX_SEG; i++, q++) {
        const A = b.segA[i], B = b.segB[i];
        d.copy(B).sub(A);
        toCam.copy(this.cam).sub(A);
        side.crossVectors(d, toCam).normalize().multiplyScalar(b.width * (0.4 + b.segW[i] * 0.6) * 1.6);
        const v = q * 4;
        const P = this.pos, S = this.side, C = this.col;
        P.set([A.x - side.x, A.y - side.y, A.z - side.z, A.x + side.x, A.y + side.y, A.z + side.z, B.x - side.x, B.y - side.y, B.z - side.z, B.x + side.x, B.y + side.y, B.z + side.z], v * 3);
        const br = bright * (0.5 + b.segW[i] * 0.5);
        S.set([-1, br, 1, br, -1, br, 1, br], v * 2);
        for (let j = 0; j < 4; j++) C.set([b.color.r, b.color.g, b.color.b], (v + j) * 3);
      }
    }
    this.geo.setDrawRange(0, q * 6);
    if (q > 0) {
      (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.aSide as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
