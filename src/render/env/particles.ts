// What a blow throws up (render/env): soft billows of dust, smoke, mist, snow and steam (camera-facing puffs that
// swell, drift on the wind and fade), and solid bits (clods, stone chips, splinters, shards of a jar, planks, staves,
// snow lumps, ice, leaves, grass, drops of water and mud) that fly, tumble, bounce on the ground and lie a while.
import * as THREE from 'three';

// ---------------------------------------------------------------- puffs
const PUFF_N = 700;
const PV = /* glsl */ `
attribute vec4 aP; // size, alpha, rotation, softness
attribute vec3 aC;
varying vec2 vUv;
varying vec4 vP;
varying vec3 vC;
varying float vFog;
void main() {
  vUv = uv;
  vP = aP;
  vC = aC;
  vec3 c = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float cs = cos(aP.z), sn = sin(aP.z);
  vec2 q = (uv - 0.5) * aP.x;
  mv.xy += vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
  vFog = smoothstep(200.0, 900.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const PF = /* glsl */ `
uniform sampler2D uMap;
uniform float uLight;
varying vec2 vUv;
varying vec4 vP;
varying vec3 vC;
varying float vFog;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float a = t.a * vP.y * (1.0 - vFog);
  if (a < 0.004) discard;
  // lit from above: a little darker underneath
  float shade = mix(0.72, 1.05, vUv.y) * (0.3 + 0.7 * uLight);
  gl_FragColor = vec4(vC * shade * mix(0.85, 1.0, t.r), a);
}`;
function puffTex() {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  // a lumpy billow: many soft blobs, denser in the middle
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.8) * S * 0.24, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = S * (0.12 + r() * 0.16);
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    const k = 0.6 + r() * 0.4;
    rg.addColorStop(0, `rgba(${Math.round(255 * k)},${Math.round(255 * k)},${Math.round(255 * k)},0.32)`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(c);
  return t;
}
export interface PuffOpt {
  size: number;
  grow: number; // size added per second
  life: number;
  alpha: number;
  color: string;
  vel: [number, number, number];
  drag?: number; // slow-down per second (0..)
  rise?: number; // buoyancy (m/s^2)
  spin?: number;
}
export class Puffs {
  mesh: THREE.InstancedMesh;
  uni = { uMap: { value: puffTex() as THREE.Texture }, uLight: { value: 1 } };
  private p = new Float32Array(PUFF_N * 3);
  private v = new Float32Array(PUFF_N * 3);
  private a: Float32Array; // size alpha rot soft
  private c: Float32Array;
  private o = new Float32Array(PUFF_N * 8); // age, life, size0, grow, alpha0, drag, rise, spin
  private live = 0;
  private next = 0;
  private m = new THREE.Matrix4();
  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1);
    this.a = new Float32Array(PUFF_N * 4);
    this.c = new Float32Array(PUFF_N * 3);
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: PV, fragmentShader: PF, transparent: true, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, PUFF_N);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.count = 0;
    for (let i = 0; i < PUFF_N; i++) this.o[i * 8 + 1] = 0;
  }
  add(x: number, y: number, z: number, q: PuffOpt) {
    const i = this.next;
    this.next = (this.next + 1) % PUFF_N;
    this.p[i * 3] = x;
    this.p[i * 3 + 1] = y;
    this.p[i * 3 + 2] = z;
    this.v[i * 3] = q.vel[0];
    this.v[i * 3 + 1] = q.vel[1];
    this.v[i * 3 + 2] = q.vel[2];
    const o = i * 8;
    this.o[o] = 0;
    this.o[o + 1] = q.life;
    this.o[o + 2] = q.size;
    this.o[o + 3] = q.grow;
    this.o[o + 4] = q.alpha;
    this.o[o + 5] = q.drag ?? 2;
    this.o[o + 6] = q.rise ?? 0.3;
    this.o[o + 7] = q.spin ?? (Math.random() - 0.5) * 1.2;
    this.a[i * 4 + 2] = Math.random() * 6.28;
    const col = new THREE.Color(q.color);
    this.c[i * 3] = col.r;
    this.c[i * 3 + 1] = col.g;
    this.c[i * 3 + 2] = col.b;
    this.live = Math.max(this.live, i + 1);
  }
  update(dt: number, wind: [number, number]) {
    let hi = 0;
    for (let i = 0; i < this.live; i++) {
      const o = i * 8;
      if (this.o[o + 1] <= 0) {
        this.a[i * 4 + 1] = 0;
        continue;
      }
      this.o[o] += dt;
      const t = this.o[o] / this.o[o + 1];
      if (t >= 1) {
        this.o[o + 1] = 0;
        this.a[i * 4 + 1] = 0;
        continue;
      }
      hi = i + 1;
      const dr = Math.exp(-this.o[o + 5] * dt);
      this.v[i * 3] = this.v[i * 3] * dr + wind[0] * dt * 0.6;
      this.v[i * 3 + 1] = this.v[i * 3 + 1] * dr + this.o[o + 6] * dt;
      this.v[i * 3 + 2] = this.v[i * 3 + 2] * dr + wind[1] * dt * 0.6;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.a[i * 4] = this.o[o + 2] + this.o[o + 3] * this.o[o];
      // in quickly, out slowly
      this.a[i * 4 + 1] = this.o[o + 4] * Math.min(1, t * 8) * (1 - t) * (1 - t);
      this.a[i * 4 + 2] += this.o[o + 7] * dt;
    }
    for (let i = 0; i < hi; i++) this.mesh.setMatrixAt(i, this.m.makeTranslation(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]));
    this.live = hi;
    this.mesh.count = hi;
    this.mesh.instanceMatrix.needsUpdate = true;
    (this.mesh.geometry.getAttribute('aP') as THREE.BufferAttribute).needsUpdate = true;
    (this.mesh.geometry.getAttribute('aC') as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------- bits
export type BitKind = 'clod' | 'chip' | 'snow' | 'drop' | 'ice' | 'splinter' | 'shard' | 'plank' | 'stave' | 'leaf' | 'blade' | 'ember';
const BIT_N = 260;
function bitGeo(k: BitKind): THREE.BufferGeometry {
  switch (k) {
    case 'clod':
    case 'snow':
      return new THREE.IcosahedronGeometry(1, 0).scale(1, 0.7, 0.9);
    case 'chip':
      return new THREE.TetrahedronGeometry(1, 0).scale(1, 0.6, 0.8);
    case 'ice':
      return new THREE.ConeGeometry(0.5, 2.2, 4).rotateX(0.3);
    case 'drop':
      return new THREE.SphereGeometry(1, 6, 4).scale(0.8, 1.4, 0.8);
    case 'splinter':
      return new THREE.BoxGeometry(0.25, 0.25, 3);
    case 'shard': {
      // a curved piece of a jar's wall
      const g = new THREE.CylinderGeometry(1, 1, 1.2, 4, 1, true, 0, 0.9);
      return g.translate(0, 0, -1).scale(1, 1, 1);
    }
    case 'plank':
      return new THREE.BoxGeometry(2.2, 0.12, 0.55);
    case 'stave':
      return new THREE.BoxGeometry(0.5, 2.4, 0.1);
    case 'leaf':
      return new THREE.PlaneGeometry(1, 1.4);
    case 'blade':
      return new THREE.PlaneGeometry(0.2, 2);
    case 'ember':
      return new THREE.OctahedronGeometry(1, 0);
  }
}
class BitPool {
  mesh: THREE.InstancedMesh;
  p = new Float32Array(BIT_N * 3);
  v = new Float32Array(BIT_N * 3);
  r = new Float32Array(BIT_N * 3);
  w = new Float32Array(BIT_N * 3);
  o = new Float32Array(BIT_N * 5); // age, life, size, rest (s settled), bounce
  live = 0;
  next = 0;
  constructor(public kind: BitKind, mat: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(bitGeo(kind), mat, BIT_N);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.castShadow = kind === 'plank' || kind === 'stave' || kind === 'shard' || kind === 'splinter';
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BIT_N * 3), 3);
  }
}
export interface BitOpt {
  size: number;
  vel: [number, number, number];
  color: string;
  life: number; // seconds lying before it fades
  bounce?: number;
  float?: boolean; // leaves and grass: drift down
}
export class Bits {
  group = new THREE.Group();
  pools = new Map<BitKind, BitPool>();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private m = new THREE.Matrix4();
  private s = new THREE.Vector3();
  private t = new THREE.Vector3();
  private col = new THREE.Color();
  constructor() {
    const solid = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 });
    const wet = new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0, transparent: true, opacity: 0.75 });
    const glaze = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
    const leaf = new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    const ember = new THREE.MeshBasicMaterial({ toneMapped: false });
    for (const k of ['clod', 'chip', 'snow', 'drop', 'ice', 'splinter', 'shard', 'plank', 'stave', 'leaf', 'blade', 'ember'] as BitKind[]) {
      const m = k === 'drop' || k === 'ice' ? wet : k === 'shard' ? glaze : k === 'leaf' || k === 'blade' ? leaf : k === 'ember' ? ember : solid;
      const pool = new BitPool(k, m);
      this.pools.set(k, pool);
      this.group.add(pool.mesh);
    }
  }
  add(kind: BitKind, x: number, y: number, z: number, q: BitOpt) {
    const P = this.pools.get(kind)!;
    const i = P.next;
    P.next = (P.next + 1) % BIT_N;
    P.p.set([x, y, z], i * 3);
    P.v.set(q.vel, i * 3);
    P.r.set([Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3], i * 3);
    const spin = kind === 'leaf' || kind === 'blade' ? 4 : 10;
    P.w.set([(Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin], i * 3);
    P.o.set([0, q.life, q.size, 0, q.float ? -1 : q.bounce ?? 0.3], i * 5);
    P.mesh.setColorAt(i, this.col.set(q.color).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08));
    P.mesh.instanceColor!.needsUpdate = true;
    P.live = Math.max(P.live, i + 1);
  }
  update(dt: number, floor: (x: number, z: number) => number, wind: [number, number]) {
    for (const P of this.pools.values()) {
      if (!P.live) continue;
      let hi = 0;
      for (let i = 0; i < P.live; i++) {
        const o = i * 5;
        if (P.o[o + 1] <= 0) {
          P.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
          continue;
        }
        P.o[o] += dt;
        const floats = P.o[o + 4] < 0;
        const px = P.p[i * 3], py = P.p[i * 3 + 1], pz = P.p[i * 3 + 2];
        const g = floor(px, pz);
        let size = P.o[o + 2];
        if (P.o[o + 3] > 0) {
          // lying: wait, then sink away
          P.o[o + 3] += dt;
          const left = P.o[o + 1] - P.o[o + 3];
          if (left <= 0) {
            P.o[o + 1] = 0;
            P.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
            continue;
          }
          if (P.kind === 'drop' || P.kind === 'ember') {
            P.o[o + 1] = 0;
            P.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
            continue;
          }
          size *= Math.min(1, left / 1.5);
          P.p[i * 3 + 1] = g + size * 0.3;
        } else {
          if (floats) {
            // a leaf or blade of grass: slow fall, swaying, carried by the wind
            P.v[i * 3] += (wind[0] * 0.8 - P.v[i * 3]) * dt * 1.5 + Math.sin(P.o[o] * 5 + i) * dt * 2;
            P.v[i * 3 + 1] = Math.max(-1.2, P.v[i * 3 + 1] - 3 * dt);
            P.v[i * 3 + 2] += (wind[1] * 0.8 - P.v[i * 3 + 2]) * dt * 1.5 + Math.cos(P.o[o] * 4 + i) * dt * 2;
          } else {
            P.v[i * 3 + 1] -= 16 * dt;
            if (P.kind === 'ember') P.v[i * 3 + 1] += 18 * dt; // embers rise
          }
          P.p[i * 3] += P.v[i * 3] * dt;
          P.p[i * 3 + 1] += P.v[i * 3 + 1] * dt;
          P.p[i * 3 + 2] += P.v[i * 3 + 2] * dt;
          P.r[i * 3] += P.w[i * 3] * dt;
          P.r[i * 3 + 1] += P.w[i * 3 + 1] * dt;
          P.r[i * 3 + 2] += P.w[i * 3 + 2] * dt;
          if (P.kind === 'ember' && P.o[o] > 1.4) P.o[o + 3] = 1e-4;
          if (P.p[i * 3 + 1] < g + size * 0.25) {
            P.p[i * 3 + 1] = g + size * 0.25;
            const b = floats ? 0 : P.o[o + 4];
            if (!floats && Math.abs(P.v[i * 3 + 1]) > 2.2 && b > 0) {
              P.v[i * 3 + 1] = -P.v[i * 3 + 1] * b;
              P.v[i * 3] *= 0.6;
              P.v[i * 3 + 2] *= 0.6;
              P.w[i * 3] *= 0.5;
              P.w[i * 3 + 2] *= 0.5;
            } else {
              // settle: lie flat-ish where it fell
              P.o[o + 3] = 1e-4;
              P.r[i * 3] = floats || P.kind === 'plank' || P.kind === 'stave' || P.kind === 'shard' ? Math.PI / 2 * (P.kind === 'stave' ? 1 : 0) + (Math.random() - 0.5) * 0.3 : P.r[i * 3];
            }
          }
        }
        hi = i + 1;
        this.e.set(P.r[i * 3], P.r[i * 3 + 1], P.r[i * 3 + 2]);
        this.q.setFromEuler(this.e);
        P.mesh.setMatrixAt(i, this.m.compose(this.t.set(P.p[i * 3], P.p[i * 3 + 1], P.p[i * 3 + 2]), this.q, this.s.setScalar(size)));
      }
      P.live = hi;
      P.mesh.count = hi;
      P.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
