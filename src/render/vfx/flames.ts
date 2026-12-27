// 火 (realistic, owner): fire from a blow or a fire move burns as fire, licking flames (the den fires' shader:
// three crossed cards, noise rising through a teardrop, white-yellow heart, orange to red tips) that flare up fast,
// burn a moment and die down, with smoke above. One instanced draw for every flame of every move.
import * as THREE from 'three';

const N = 96;
const VERT = /* glsl */ `
attribute float aSeed;
attribute vec3 aSize; // x: width, y: height, z: how alive it is (0..1)
varying vec2 vUv;
varying float vSeed;
varying float vLive;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vLive = aSize.z;
  vec3 p = position;
  p.xz *= aSize.x;
  p.y *= aSize.y;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
}`;
const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
varying float vLive;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
void main() {
  if (vLive <= 0.0) discard;
  float t = uTime + vSeed * 17.0;
  vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  float n = vn(vec2(p.x * 2.2 + vSeed * 9.0, p.y * 3.2 - t * 3.6)) * 0.6 + vn(vec2(p.x * 5.0, p.y * 6.0 - t * 6.1)) * 0.4;
  p.x += (n - 0.5) * 0.5 * p.y + sin(t * 2.7 + p.y * 3.0) * 0.07 * p.y;
  float w = max(.001, (1.0 - p.y) * (.76 + .17 * smoothstep(.0, .35, p.y)));
  float body = 1.0 - smoothstep(w * 0.5, w, abs(p.x) + (n - 0.5) * 0.28);
  // dying down: the flame's top tears away first
  body *= 1.0 - smoothstep(0.4 + 0.2 * vLive, 1.0, p.y + (n - 0.5) * 0.55);
  body *= smoothstep(0.0, 0.06, p.y);
  float heart = body * (1.0 - smoothstep(0.0, 0.55, abs(p.x) / max(w, 0.01) + p.y * 0.9));
  // Crossed sheets can stack dozens of times in a fissure. Ordinary
  // alpha keeps a molten centre without overflowing the HDR colour buffer.
  float heat = clamp((1. - p.y) * body + .36 * (n - .5), 0., 1.);
  vec3 col = mix(vec3(.91, .044, .007), vec3(1.26, .36, .025), heat);
  col = mix(col, vec3(1.52, .93, .32), smoothstep(.04, .87, heart));
  float a = body * vLive * (.26 + .14 * heat);
  if (a < .005) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

function flameGeo() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((k / 3) * Math.PI);
    const base = pos.length / 3;
    pos.push(...(g.attributes.position.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    idx.push(...Array.from(g.index!.array as Uint16Array, (i) => i + base));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class Flames {
  mesh: THREE.InstancedMesh;
  private uTime = { value: 0 };
  private size: THREE.InstancedBufferAttribute;
  private t = new Float32Array(N);
  private life = new Float32Array(N);
  private w = new Float32Array(N);
  private h = new Float32Array(N);
  private cursor = 0;
  /** smoke for a burning flame (VFXSystem wires its dust puffs here) */
  smoke: ((x: number, y: number, z: number, h: number) => void) | null = null;
  private smokeT = new Float32Array(N);
  private at: THREE.Vector3[] = [];

  constructor() {
    const geo = flameGeo();
    const seeds = new Float32Array(N);
    for (let i = 0; i < N; i++) seeds[i] = Math.random();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.size.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aSize', this.size);
    const mat = new THREE.ShaderMaterial({ uniforms: { uTime: this.uTime }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide, toneMapped: false });
    mat.forceSinglePass = true;
    this.mesh = new THREE.InstancedMesh(geo, mat, N);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    const m = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      this.mesh.setMatrixAt(i, m.identity());
      this.at.push(new THREE.Vector3());
    }
  }

  /** a flame of height h (m) burning for `life` seconds at p (on the ground) */
  burn(p: THREE.Vector3, h: number, life = 0.9, w = h * 0.6) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % N;
    this.t[i] = 0;
    this.life[i] = life;
    this.w[i] = w;
    this.h[i] = h;
    this.smokeT[i] = .28 + Math.random() * .24;
    this.at[i].copy(p);
    this.mesh.setMatrixAt(i, M.makeRotationY(Math.random() * 6.28).setPosition(p.x, p.y + 0.02, p.z));
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  update(dt: number) {
    this.uTime.value += dt;
    const S = this.size.array as Float32Array;
    let any = false;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) {
        if (S[i * 3 + 2] !== 0) {
          S[i * 3 + 2] = 0;
          any = true;
        }
        continue;
      }
      this.t[i] += dt;
      const k = this.t[i] / this.life[i];
      if (k >= 1) {
        this.life[i] = 0;
        S[i * 3 + 2] = 0;
        any = true;
        continue;
      }
      // flares up in a tenth of the life, burns, dies down
      const live = k < 0.12 ? k / 0.12 : 1 - Math.pow((k - 0.12) / 0.88, 1.6);
      const grow = k < 0.12 ? 0.5 + (k / 0.12) * 0.6 : 1.1 - (k - 0.12) * 0.5;
      S[i * 3] = this.w[i] * (0.8 + grow * 0.25);
      S[i * 3 + 1] = this.h[i] * grow;
      S[i * 3 + 2] = live;
      any = true;
      this.smokeT[i] -= dt;
      if (this.smokeT[i] <= 0 && this.smoke) {
        this.smokeT[i] = .55;
        const a = this.at[i];
        this.smoke(a.x, a.y + this.h[i] * grow * 0.8, a.z, this.h[i]);
      }
    }
    if (any) this.size.needsUpdate = true;
  }
}
const M = new THREE.Matrix4();
