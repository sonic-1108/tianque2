import { MonkFX } from './MonkFX';
import { KitFX, lookOf } from './KitFX';
import { Bolts } from './bolts';
import { Flames } from './flames';
import { ShowFX } from './ShowFX';
import { EmperorFX } from './EmperorFX';
import * as THREE from 'three';
import { HAZE } from './haze';
import { SLOT_IDS } from './constants';
import { iceSpikeGeometry } from '../iceHeap';
import { Strokes } from './strokes';
import { Motes } from './motes';
import { WATER_U } from '../season';
import type { MoteKind, MoteMode, MoteOpts, StrokeOpts, StrokePath, StrokeStyle } from '../../game/lookTypes';

/**
 * 天阙 VFX System
 * Imperative, pooled effects. Nothing here touches React state, so effects
 * never trigger re-renders. Every effect is layered (core flash + glow +
 * sparks + dust + decal + light) and sized relative to a 1.8m character.
 */

const UP = new THREE.Vector3(0, 1, 0);
const ZAXIS = new THREE.Vector3(0, 0, 1);
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpV3 = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();
const origin = new THREE.Vector3();

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

const NOISE_GLSL = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x),
               mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
  }
  float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
`;

// ------------------------------------------------------------------
// Point particles (sparks / embers use additive, dust / smoke normal)
// ------------------------------------------------------------------
/** where particles land (Juice points it at the sim's floor: the real ground, a room's floor); they used to bounce
 * on the world's y = 0, under the hills and above the valleys */
export const PARTICLE_FLOOR: {
  at: (x: number, z: number) => number;
  /** the colour of lumps knocked out of the ground here, and of its dust */
  soil?: (x: number, z: number) => string;
  dust?: (x: number, z: number) => string;
  /** a mark on the ground (render/env) in place of the old flat glowing decal */
  mark?: (x: number, y: number, z: number, size: number) => void;
  /** any blow on the ground from an effect drawn here (render/env reads it like the sim's own) */
  hit?: (x: number, y: number, z: number, r: number, power: number, el: string) => void;
} = { at: () => 0.02 };
/** a billow of dust or smoke for the dust pool (it used to be a round dot) */
let billowTex: THREE.Texture | null = null;
function billow() {
  if (billowTex) return billowTex;
  const S = 64, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = Math.pow(r(), 0.8) * S * 0.22, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d, rad = S * (0.14 + r() * 0.16);
    const rg = g.createRadialGradient(x, y, 0, x, y, rad);
    const k = Math.round(170 + r() * 85);
    rg.addColorStop(0, `rgba(${k},${k},${k},0.42)`);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, S, S);
  }
  billowTex = new THREE.CanvasTexture(c);
  return billowTex;
}
/** sparks as streaks along their flight (they were round dots): each a quad stretched in screen space from where it
 * is back along its velocity, white-hot at the head and cooling to its colour; they bounce on the real ground */
class StreakPool {
  points: THREE.InstancedMesh;
  private max: number;
  private p: Float32Array;
  private v: Float32Array;
  private c: Float32Array;
  private d: Float32Array; // size, alpha, heat
  private life: Float32Array;
  private maxLife: Float32Array;
  private baseSize: Float32Array;
  private drag: Float32Array;
  private grav: Float32Array;
  private cursor = 0;
  active = 0;
  private uni = { uScale: { value: 600 } };
  constructor(max: number) {
    this.max = max;
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.c = new Float32Array(max * 3);
    this.d = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aP', new THREE.InstancedBufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aV', new THREE.InstancedBufferAttribute(this.v, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aC', new THREE.InstancedBufferAttribute(this.c, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aD', new THREE.InstancedBufferAttribute(this.d, 3).setUsage(THREE.DynamicDrawUsage));
    geo.instanceCount = max;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uni,
      vertexShader: /* glsl */ `
        attribute vec3 aP; attribute vec3 aV; attribute vec3 aC; attribute vec3 aD;
        varying vec3 vC; varying float vA; varying vec2 vQ; varying float vHeat;
        void main(){
          vC = aC; vA = aD.y; vHeat = aD.z; vQ = position.xy;
          vec4 head = viewMatrix * vec4(aP, 1.0);
          // the tail: where it was a moment ago (longer the faster), at least a dot's length
          vec3 back = aP - aV * 0.035;
          vec4 tail = viewMatrix * vec4(back, 1.0);
          vec2 dir = head.xy - tail.xy;
          float len = length(dir);
          // thin: a spark is a hot line, not a flake (a wide streak read as a white paper triangle up close)
          float w = aD.x * 0.24;
          if (len < w * 4.0) { dir = len > 1e-5 ? dir / len * w * 4.0 : vec2(w * 4.0, 0.0); tail.xy = head.xy - dir; len = w * 4.0; }
          vec2 side = normalize(vec2(-dir.y, dir.x)) * w;
          vec4 mv = mix(tail, head, position.x);
          mv.xy += side * position.y * mix(0.35, 1.0, position.x);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA; varying vec2 vQ; varying float vHeat;
        void main(){
          float across = 1.0 - abs(vQ.y);
          float a = smoothstep(0.0, 0.7, across) * smoothstep(0.0, 0.35, vQ.x) * vA;
          if (a < 0.004) discard;
          vec3 col = mix(vC, vec3(1.0, 0.97, 0.88), clamp(vHeat * (0.4 + 0.6 * vQ.x), 0.0, 1.0));
          gl_FragColor = vec4(col * 1.6, a);
        }`,
    });
    this.points = new THREE.InstancedMesh(geo as unknown as THREE.BufferGeometry, mat, max);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
  }
  emit(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, size: number, life: number, opts: { drag?: number; gravity?: number; grow?: number } = {}) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.p.set([p.x, p.y, p.z], i * 3);
    this.v.set([v.x, v.y, v.z], i * 3);
    tmpC.set(color);
    this.c.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    this.life[i] = this.maxLife[i] = life;
    this.baseSize[i] = size;
    this.drag[i] = opts.drag ?? 3.0;
    this.grav[i] = opts.gravity ?? 9.0;
  }
  update(dt: number) {
    let active = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        this.d[i * 3 + 1] = 0;
        continue;
      }
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      const k = Math.exp(-this.drag[i] * dt);
      this.v[i * 3] *= k;
      this.v[i * 3 + 1] = this.v[i * 3 + 1] * k - this.grav[i] * dt;
      this.v[i * 3 + 2] *= k;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      const fl = PARTICLE_FLOOR.at(this.p[i * 3], this.p[i * 3 + 2]) + 0.02;
      if (this.p[i * 3 + 1] < fl) {
        this.p[i * 3 + 1] = fl;
        this.v[i * 3 + 1] *= -0.35;
        this.v[i * 3] *= 0.6;
        this.v[i * 3 + 2] *= 0.6;
      }
      this.d[i * 3] = this.baseSize[i] * (0.4 + 0.6 * t);
      this.d[i * 3 + 1] = Math.min(1, t * 1.8);
      this.d[i * 3 + 2] = t * t;
      active++;
    }
    this.active = active;
    const geo = this.points.geometry;
    for (const n of ['aP', 'aV', 'aD']) (geo.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
    (geo.getAttribute('aC') as THREE.BufferAttribute).needsUpdate = true;
  }
  setScale(px: number) {
    this.uni.uScale.value = px;
  }
}
class PointPool {
  points: THREE.Points;
  private max: number;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private baseSize: Float32Array;
  private drag: Float32Array;
  private grav: Float32Array;
  private grow: Float32Array;
  private cursor = 0;
  active = 0;

  constructor(max: number, additive: boolean) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.grow = new Float32Array(max);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexColors: true,
      uniforms: { uScale: { value: 600 }, uSoft: { value: additive ? 2.2 : 1.4 }, uMap: { value: additive ? null : billow() } },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aAlpha;
        varying vec3 vColor; varying float vAlpha; varying float vRot;
        uniform float uScale;
        void main(){
          vColor = color; vAlpha = aAlpha;
          vRot = fract(sin(dot(position.xz, vec2(12.9898, 78.233)) * 0.001 + float(gl_VertexID) * 1.618) * 43758.5) * 6.2832;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: additive
        ? /* glsl */ `
        varying vec3 vColor; varying float vAlpha; uniform float uSoft;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(clamp(1.0 - d, 0.0, 1.0), uSoft) * vAlpha;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vColor, a);
        }`
        : /* glsl */ `
        varying vec3 vColor; varying float vAlpha; varying float vRot; uniform sampler2D uMap;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          vec4 t = texture2D(uMap, vec2(q.x * c - q.y * s, q.x * s + q.y * c) + 0.5);
          float a = t.a * vAlpha * 1.6;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vColor * mix(0.75, 1.05, t.r) * mix(1.05, 0.8, gl_PointCoord.y), a);
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 20 : 15;
  }

  emit(
    p: THREE.Vector3,
    v: THREE.Vector3,
    color: THREE.ColorRepresentation,
    size: number,
    life: number,
    opts: { drag?: number; gravity?: number; grow?: number } = {}
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = p.x;
    this.pos[i * 3 + 1] = p.y;
    this.pos[i * 3 + 2] = p.z;
    this.vel[i * 3] = v.x;
    this.vel[i * 3 + 1] = v.y;
    this.vel[i * 3 + 2] = v.z;
    tmpC.set(color);
    this.col[i * 3] = tmpC.r;
    this.col[i * 3 + 1] = tmpC.g;
    this.col[i * 3 + 2] = tmpC.b;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.baseSize[i] = size;
    this.drag[i] = opts.drag ?? 3.0;
    this.grav[i] = opts.gravity ?? 9.0;
    this.grow[i] = opts.grow ?? 0;
  }

  update(dt: number) {
    let active = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]); // 1 -> 0
      const k = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= k;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * k - this.grav[i] * dt;
      this.vel[i * 3 + 2] *= k;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const fl = PARTICLE_FLOOR.at(this.pos[i * 3], this.pos[i * 3 + 2]) + 0.02;
      if (this.pos[i * 3 + 1] < fl) {
        this.pos[i * 3 + 1] = fl;
        this.vel[i * 3 + 1] *= -0.3;
        this.vel[i * 3] *= 0.7;
        this.vel[i * 3 + 2] *= 0.7;
      }
      const g = this.grow[i];
      this.size[i] = this.baseSize[i] * (g > 0 ? 1 + (1 - t) * g : 0.35 + 0.65 * t);
      this.alpha[i] = g > 0 ? t * t : Math.min(1, t * 1.6);
      active++;
    }
    this.active = active;
    const geo = this.points.geometry;
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }

  setScale(px: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = px;
  }
}

// ------------------------------------------------------------------
// Ground shockwave / glow disc (soft ring drawn in a shader)
// ------------------------------------------------------------------
const ringMaterialTemplate = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: {
    uColor: { value: new THREE.Color('#ff6a2a') },
    uProgress: { value: 0 },
    uOpacity: { value: 1 },
    uWidth: { value: 0.12 },
    uFill: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform vec3 uColor; uniform float uProgress; uniform float uOpacity; uniform float uWidth; uniform float uFill; uniform float uTime;
    ${NOISE_GLSL}
    void main(){
      vec2 c = vUv - 0.5; float r = length(c) * 2.0; float ang = atan(c.y, c.x);
      float edge = uProgress;
      float ring = smoothstep(edge - uWidth, edge, r) * (1.0 - smoothstep(edge, edge + uWidth * 0.35, r));
      // (燕云-like: the shock is mostly bent air (vfx/haze.ts) and dust; what's drawn is a faint broken crest, pale,
      // only touched by the house's colour)
      float streak = smoothstep(0.32, 0.78, fbm(vec2(ang * 3.0, r * 4.0 - uTime * 2.0))) * 0.85 + 0.15;
      float fill = uFill * (1.0 - smoothstep(0.0, edge, r)) * 0.2;
      float a = (ring * streak + fill) * uOpacity * 0.55;
      if (a < 0.003) discard;
      vec3 col = mix(mix(uColor, vec3(0.93, 0.91, 0.87), 0.55), vec3(1.0, 0.97, 0.92), ring * 0.4);
      gl_FragColor = vec4(col, a);
    }`,
});

interface RingFx {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  life: number;
  maxLife: number;
  radius: number;
  active: boolean;
}

// ------------------------------------------------------------------
// Crater / scorch decal (canvas texture, generated once)
// ------------------------------------------------------------------
function makeCrackTextures() {
  const S = 512;
  const scorch = document.createElement('canvas');
  scorch.width = scorch.height = S;
  const g = scorch.getContext('2d')!;
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grd.addColorStop(0, 'rgba(10,6,4,0.95)');
  grd.addColorStop(0.45, 'rgba(20,10,6,0.75)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);

  const glow = document.createElement('canvas');
  glow.width = glow.height = S;
  const h = glow.getContext('2d')!;
  h.lineCap = 'round';
  const drawCracks = (ctx: CanvasRenderingContext2D, color: string, width: number, seed: number) => {
    let s = seed;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    ctx.strokeStyle = color;
    for (let k = 0; k < 11; k++) {
      let ang = (k / 11) * Math.PI * 2 + rnd() * 0.4;
      let x = S / 2, y = S / 2;
      let w = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const steps = 7 + Math.floor(rnd() * 5);
      for (let j = 0; j < steps; j++) {
        ang += (rnd() - 0.5) * 0.9;
        const len = 16 + rnd() * 22;
        x += Math.cos(ang) * len;
        y += Math.sin(ang) * len;
        ctx.lineWidth = w;
        ctx.lineTo(x, y);
        w *= 0.82;
      }
      ctx.stroke();
    }
  };
  h.shadowColor = '#ff6a00';
  h.shadowBlur = 18;
  drawCracks(h, '#ffb347', 7, 7);
  drawCracks(g, 'rgba(0,0,0,0.9)', 9, 7);
  const t1 = new THREE.CanvasTexture(scorch);
  const t2 = new THREE.CanvasTexture(glow);
  t1.colorSpace = THREE.SRGBColorSpace;
  t2.colorSpace = THREE.SRGBColorSpace;
  return { scorch: t1, glow: t2 };
}

interface DecalFx {
  group: THREE.Group;
  scorchMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  active: boolean;
}

// ------------------------------------------------------------------
// Rock debris (instanced, lit)
// ------------------------------------------------------------------
class DebrisPool {
  mesh: THREE.InstancedMesh;
  private max: number;
  private pos: THREE.Vector3[] = [];
  private vel: THREE.Vector3[] = [];
  private rot: THREE.Euler[] = [];
  private spin: THREE.Vector3[] = [];
  private scale: number[] = [];
  private flat: number[] = [];
  private life: number[] = [];
  private full: number[] = [];
  private cursor = 0;
  active = 0;

  constructor(max: number) {
    this.max = max;
    // a broken lump of earth or stone: a rounded body knocked out of shape, a flat-ish fracture face
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pa = geo.attributes.position as THREE.BufferAttribute;
    const seen = new Map<string, number>();
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
      let k = seen.get(key);
      if (k === undefined) {
        k = 0.72 + (Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453 % 1 + 1) % 1 * 0.42;
        if (y < -0.35) k *= 0.62; // the fracture face
        seen.set(key, k);
      }
      pa.setXYZ(i, x * k, y * k, z * k);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.97, metalness: 0, flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < max; i++) {
      this.pos.push(new THREE.Vector3());
      this.vel.push(new THREE.Vector3());
      this.rot.push(new THREE.Euler());
      this.spin.push(new THREE.Vector3());
      this.scale.push(0);
      this.flat.push(0.7);
      this.life.push(0);
      this.full.push(1);
      this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0));
      this.mesh.setColorAt(i, tmpC.set('#5c5650'));
    }
  }

  emit(p: THREE.Vector3, v: THREE.Vector3, size: number, life = 3.2) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i].copy(p);
    this.vel[i].copy(v);
    this.rot[i].set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.spin[i].set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
    this.scale[i] = size;
    this.flat[i] = 0.45 + Math.random() * 0.45;
    this.life[i] = this.full[i] = life * (0.8 + Math.random() * 0.4);
    // the ground's own stuff (soil where it's earth, grey where it's paved, white where it's snow), each a shade apart
    tmpC.set(PARTICLE_FLOOR.soil ? PARTICLE_FLOOR.soil(p.x, p.z) : '#5c5650').multiplyScalar(0.75 + Math.random() * 0.45);
    this.mesh.setColorAt(i, tmpC);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number) {
    let active = 0;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const v = this.vel[i];
      v.y -= 22 * dt;
      this.pos[i].addScaledVector(v, dt);
      const sc = this.scale[i];
      // the last part of its life it settles into the ground rather than shrinking in the air
      const sink = Math.max(0, 1 - this.life[i] / 0.9) * sc * 1.3;
      const fl = PARTICLE_FLOOR.at(this.pos[i].x, this.pos[i].z) + sc * this.flat[i] * 0.55 - sink;
      if (this.pos[i].y < fl) {
        this.pos[i].y = fl;
        v.y *= v.y < -3 ? -0.3 : 0;
        v.x *= 0.55;
        v.z *= 0.55;
        this.spin[i].multiplyScalar(v.y === 0 ? 0.2 : 0.55);
      }
      this.rot[i].x += this.spin[i].x * dt;
      this.rot[i].y += this.spin[i].y * dt;
      this.rot[i].z += this.spin[i].z * dt;
      const s = this.life[i] > 0 ? sc * Math.min(1, (this.full[i] - this.life[i]) * 30 + 0.3) : 0;
      tmpQ.setFromEuler(this.rot[i]);
      tmpS.set(s, s * this.flat[i], s * (0.8 + this.flat[i] * 0.3));
      tmpM.compose(this.pos[i], tmpQ, tmpS);
      this.mesh.setMatrixAt(i, tmpM);
      active++;
    }
    this.active = active;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------
// Weapon ribbon trail (sampled from blade base & tip each frame)
// ------------------------------------------------------------------
export class RibbonTrail {
  mesh: THREE.Mesh;
  private samples: { base: THREE.Vector3; tip: THREE.Vector3; age: number }[] = [];
  private maxSamples: number;
  private lifetime: number;
  private positions: Float32Array;
  private ages: Float32Array;
  private sides: Float32Array;
  private mat: THREE.ShaderMaterial;
  /** a normal-blended body under the glow, so the ribbon reads on a bright day (additive alone washes out) */
  under: THREE.Mesh;
  emitting = false;

  /** sym: a shot's ribbon, brightest along its middle (a blade's is brightest at the tip) */
  constructor(color: THREE.ColorRepresentation, maxSamples = 26, lifetime = 0.2, sym = false) {
    this.maxSamples = maxSamples;
    this.lifetime = lifetime;
    const n = maxSamples * 2;
    this.positions = new Float32Array(n * 3);
    this.ages = new Float32Array(n);
    this.sides = new Float32Array(n);
    for (let i = 0; i < maxSamples; i++) {
      this.sides[i * 2] = 0;
      this.sides[i * 2 + 1] = 1;
    }
    const idx: number[] = [];
    for (let i = 0; i < maxSamples - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAge', new THREE.BufferAttribute(this.ages, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSide', new THREE.BufferAttribute(this.sides, 1));
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uBoost: { value: 1 }, uBody: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aAge; attribute float aSide; varying float vAge; varying float vSide;
        void main(){ vAge = aAge; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        varying float vAge; varying float vSide; uniform vec3 uColor; uniform float uTime; uniform float uBoost; uniform float uBody;
        ${NOISE_GLSL}
        void main(){
          float fade = clamp(1.0 - vAge, 0.0, 1.0);
          ${sym ? 'float s = 1.0 - abs(vSide * 2.0 - 1.0);' : 'float s = vSide;'}
          // (燕云-like: the edge's path near the tip is what shows, thin and pale hot; toward the root only a blur)
          float edge = smoothstep(${sym ? '0.0, 0.35' : '0.4, 0.85'}, s);           // fade toward the blade root (a shot: toward both sides)
          float core = smoothstep(0.8, 1.0, s);            // hot edge near the tip (a shot: its middle)
          // (realistic, owner) streaks along the swing, like air torn by the edge, breaking up as it fades
          float wisp = 0.65 + 0.35 * noise(vec2(vAge * 9.0 - uTime * 3.0, vSide * 6.0));
          float streak = 0.55 + 0.45 * sin(vSide * 58.0 + noise(vec2(vAge * 3.0, vSide * 9.0)) * 5.0);
          wisp *= mix(1.0, streak, 0.55 * (0.4 + 0.6 * vAge));
          float a = fade * fade * edge * wisp * 0.95;
          if (uBody > 0.0) {
            // the body: the house colour itself, deeper, laid under the glow; it lingers a little less
            float b = fade * edge * (0.55 + 0.45 * wisp) * uBody;
            if (b < 0.004) discard;
            gl_FragColor = vec4(mix(uColor, vec3(0.5), 0.35) * 0.7, b);
            return;
          }
          vec3 col = mix(mix(uColor, vec3(0.88, 0.87, 0.85), 0.35), vec3(1.0, 0.97, 0.9), core * fade);
          if (a < 0.004) discard;
          gl_FragColor = vec4(col * uBoost, a);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
    const body = this.mat.clone();
    body.uniforms = { ...this.mat.uniforms, uBody: { value: 0.18 } };
    body.blending = THREE.NormalBlending;
    this.under = new THREE.Mesh(geo, body);
    this.under.frustumCulled = false;
    this.under.renderOrder = 24;
  }

  setColor(c: THREE.ColorRepresentation, boost = 1) {
    (this.mat.uniforms.uColor.value as THREE.Color).set(c);
    this.mat.uniforms.uBoost.value = boost;
  }

  update(dt: number, base: THREE.Vector3 | null, tip: THREE.Vector3 | null, time: number) {
    this.mat.uniforms.uTime.value = time;
    for (const s of this.samples) s.age += dt;
    while (this.samples.length && this.samples[this.samples.length - 1].age > this.lifetime) this.samples.pop();

    if (this.emitting && base && tip) {
      const last = this.samples[0];
      // Insert sub-samples so fast swings stay smooth
      if (last && last.tip.distanceTo(tip) > 0.18) {
        const steps = Math.min(4, Math.floor(last.tip.distanceTo(tip) / 0.18));
        for (let k = 1; k <= steps; k++) {
          const f = k / (steps + 1);
          this.samples.unshift({
            base: new THREE.Vector3().lerpVectors(last.base, base, f),
            tip: new THREE.Vector3().lerpVectors(last.tip, tip, f),
            age: dt * (1 - f),
          });
        }
      }
      this.samples.unshift({ base: base.clone(), tip: tip.clone(), age: 0 });
      if (this.samples.length > this.maxSamples) this.samples.length = this.maxSamples;
    }

    const n = this.samples.length;
    for (let i = 0; i < n; i++) {
      const s = this.samples[i];
      this.positions.set([s.base.x, s.base.y, s.base.z], i * 6);
      this.positions.set([s.tip.x, s.tip.y, s.tip.z], i * 6 + 3);
      const a = s.age / this.lifetime;
      this.ages[i * 2] = a;
      this.ages[i * 2 + 1] = a;
    }
    const geo = this.mesh.geometry;
    geo.setDrawRange(0, n > 1 ? (n - 1) * 6 : 0);
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (geo.attributes.aAge as THREE.BufferAttribute).needsUpdate = true;
  }

  get count() {
    return this.samples.length;
  }
}

// ------------------------------------------------------------------
// Whirlwind vortex (noise flow shader on open cylinders)
// ------------------------------------------------------------------
function makeVortex() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#ff3b1f') } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
      ${NOISE_GLSL}
      void main(){
        // (燕云-like: the spin shows as thin blade paths whipping round and a little dust in the wind, not a red
        // smear; the air round it bends (haze rings while it turns))
        float flow = fbm(vec2(vUv.x * 10.0 - uTime * 9.0, vUv.y * 2.5 + uTime * 0.6));
        float streak = smoothstep(0.66, 0.74, flow) * (1.0 - smoothstep(0.74, 0.86, flow));
        float dust = smoothstep(0.5, 0.9, fbm(vec2(vUv.x * 5.0 - uTime * 5.0, vUv.y * 1.5))) * 0.18;
        float vfade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
        float a = max(streak * 0.9, dust) * vfade * uOpacity;
        if (a < 0.004) discard;
        vec3 col = mix(mix(uColor, vec3(0.85, 0.82, 0.78), 0.65), vec3(1.0, 0.96, 0.9), streak * 0.7);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const group = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.2, 1.8, 48, 1, true), mat);
  outer.position.y = 0.95;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.9, 1.3, 48, 1, true), mat);
  inner.position.y = 0.9;
  inner.rotation.y = 1.3;
  group.add(outer, inner);
  group.visible = false;
  return { group, mat, outer, inner };
}

// ------------------------------------------------------------------
// Vertical light pillar (blood rage roar / ultimate)
// ------------------------------------------------------------------
function makePillar() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#ff2a1a') } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
      ${NOISE_GLSL}
      void main(){
        // (pressed down: a rising heat of blood-qi, streaky and faint, not a red tube of light)
        float n = fbm(vec2(vUv.x * 8.0, vUv.y * 3.0 - uTime * 4.0));
        float vfade = pow(max(1.0 - vUv.y, 0.0), 2.2) * smoothstep(0.0, 0.05, vUv.y);
        float a = smoothstep(0.45, 0.85, n) * vfade * uOpacity * 0.45;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.9, 0.7), n * 0.4), a);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 5, 32, 1, true), mat);
  mesh.position.y = 2.5;
  const group = new THREE.Group();
  group.add(mesh);
  group.visible = false;
  return { group, mat };
}

// ------------------------------------------------------------------
// Floating damage numbers (canvas sprites, pooled)
// ------------------------------------------------------------------
interface DmgFx {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  life: number;
  maxLife: number;
  vel: THREE.Vector3;
  baseScale: number;
  active: boolean;
}

interface FlashLight {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  peak: number;
}

function makeStreakTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createLinearGradient(0, 0, 256, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.5, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(0, 32);
  g.quadraticCurveTo(128, 18, 256, 32);
  g.quadraticCurveTo(128, 40, 0, 32);
  g.fill();
  const v = g.createRadialGradient(128, 32, 0, 128, 32, 120);
  v.addColorStop(0, 'rgba(255,255,255,0.5)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface MarkFx {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  scale: number;
  active: boolean;
  /** how slim the streak is (the white core rides thin inside the coloured cut) */
  thin: number;
}

interface MeteorFx {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  dur: number;
  arc: number;
  active: boolean;
  onImpact?: () => void;
}

export class VFXSystem {
  root = new THREE.Group();
  /** the kit's sweeps, strips and circles (KitFX.ts) */
  kit = new KitFX();
  /** the new houses' great moments (ShowFX.ts) */
  show: ShowFX;
  private meteors: MeteorFx[] = [];
  /** 寒冰: crystal spikes that burst up out of the ground under an ice blow, and icicles falling onto their marks */
  private iceGeo = iceSpikeGeometry();
  private spikes: { m: THREE.Mesh; t: number; life: number; h: number; w: number; base: number; active: boolean }[] = [];
  private icicles: { m: THREE.Mesh; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; r: number; active: boolean }[] = [];
  private projPools: Record<string, THREE.Object3D[]> = {};
  private marks: MarkFx[] = [];
  private timers: { t: number; fn: () => void }[] = [];
  private sparks = new StreakPool(900);
  private dust = new PointPool(400, false);
  private debris = new DebrisPool(160);
  private rings: RingFx[] = [];
  private decals: DecalFx[] = [];
  private dmg: DmgFx[] = [];
  /** 抽象: wide speech lines (death lines, quips): a long sentence doesn't fit a damage number */
  private quips: DmgFx[] = [];
  private lights: FlashLight[] = [];
  private crackTex = makeCrackTextures();
  // one whirlwind + one rage pillar per fighter slot (0 = player, 1 = opponent)
  private slots = SLOT_IDS.map(() => ({ vortex: makeVortex(), pillar: makePillar(), vLife: 0, vMax: 0, pLife: 0, pMax: 0 }));
  private time = 0;
  trails: RibbonTrail[] = [];

  monk!: MonkFX;
  emperor!: EmperorFX;
  /** 锁链钩: up to two chains in flight, each a run of iron links ending in a hook */
  private chains = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(() => {
    const LINKS = 70;
    const link = new THREE.TorusGeometry(0.055, 0.016, 6, 10);
    const iron = new THREE.MeshStandardMaterial({ color: '#9aa1aa', metalness: 0.85, roughness: 0.35, emissive: '#1b2430', emissiveIntensity: 0.6 });
    const links = new THREE.InstancedMesh(link, iron, LINKS);
    links.frustumCulled = false;
    links.count = 0;
    const hook = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 8), iron);
    hook.visible = false;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshBasicMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    hook.add(glow);
    return { links, hook, from: new THREE.Vector3(), to: new THREE.Vector3(), life: 0, max: 1, LINKS };
  });

  /** 穿云狙: a bright streak along the shot that fades fast */
  private tracers = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false;
    return { m, life: 0 };
  });
  bolts = new Bolts();
  flames = new Flames();
  /** lines a move draws through the air, and things it throws (vfx/strokes.ts, vfx/motes.ts) */
  strokes = new Strokes();
  motesFx = new Motes();
  stroke(style: StrokeStyle, path: StrokePath, opts?: StrokeOpts) {
    this.strokes.draw(style, path, opts);
  }
  motes(kind: MoteKind, mode: MoteMode, at: THREE.Vector3, n: number, opts?: MoteOpts) {
    this.motesFx.emit(kind, mode, at, n, opts);
  }
  /** the air bending (vfx/haze.ts) for a move that asks for it by name (an arc's yaw as the sim's) */
  haze(kind: 'sphere' | 'ring' | 'arc' | 'tube' | 'heat', ...a: any[]) {
    if (kind === 'sphere') HAZE.sphere(a[0], a[1], a[2], a[3], a[4]);
    else if (kind === 'ring') HAZE.ring(a[0], a[1], a[2], a[3], a[4], a[5]);
    else if (kind === 'arc') HAZE.arc(a[0], (a[1] ?? 0) + Math.PI, a[2], a[3], a[4], a[5], a[6]);
    else if (kind === 'tube') HAZE.tube(a[0], a[1], a[2], a[3], a[4]);
    else HAZE.heat(a[0], a[1], a[2], a[3], a[4]);
  }
  /** lightning from `from` to `to` (vfx/bolts.ts): jagged, forked, struck in flickers */
  bolt(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation = '#cfe0ff', width = 0.07, life = 0.26, branches = 3) {
    this.bolts.strike(from, to, color, width, life, branches);
    // the channel lights everything round it for a blink, and the air cracks where it lands
    this.flash(tmpV3.copy(to).setY(to.y + 1.5), '#dfe8ff', 22, 0.12, 14);
    HAZE.sphere(to, 1.4, 0.25, 0.9);
  }
  tracer(from: THREE.Vector3, to: THREE.Vector3, color: THREE.ColorRepresentation = '#fff3c4') {
    const t = this.tracers.find((x) => x.life <= 0) ?? this.tracers[0];
    const len = from.distanceTo(to);
    t.m.position.copy(from).add(to).multiplyScalar(0.5);
    t.m.scale.set(1, len, 1);
    t.m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    (t.m.material as THREE.MeshBasicMaterial).color.set(color);
    t.m.visible = true;
    t.life = 0.3;
  }
  constructor() {
    this.root.name = 'VFXSystem';
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(this.iceGeo, new THREE.MeshStandardMaterial({ color: '#d4e8f2', emissive: '#5aa9d6', emissiveIntensity: 0.16, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.84, flatShading: true }) /* (clear ice catching the sky, not a lamp) */);
      m.visible = false;
      m.renderOrder = 6;
      this.root.add(m);
      this.spikes.push({ m, t: 0, life: 1, h: 1, w: 0.2, base: 0, active: false });
    }
    const icicleGeo = new THREE.ConeGeometry(0.22, 1.8, 6, 1).rotateX(Math.PI);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(icicleGeo, new THREE.MeshStandardMaterial({ color: '#dceef6', emissive: '#5aa9d6', emissiveIntensity: 0.18, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.86, flatShading: true }));
      m.visible = false;
      this.root.add(m);
      this.icicles.push({ m, t: 0, dur: 0.4, from: new THREE.Vector3(), to: new THREE.Vector3(), r: 1, active: false });
    }
    this.root.add(this.kit.root);
    this.root.add(this.bolts.mesh);
    this.root.add(this.flames.mesh);
    this.root.add(this.strokes.root, this.motesFx.root);
    this.motesFx.floor = (x, z) => PARTICLE_FLOOR.at(x, z);
    // a burning flame trails smoke: dark, soft, rising
    this.flames.smoke = (x, y, z, h) => this.dustPuff(tmpV3.set(x, y, z), 1, 0.15 * h, 0.5, 0.5 + h * 0.35, '#67625c');
    this.show = new ShowFX(this);
    this.root.add(this.show.root);
    for (const t of this.tracers) this.root.add(t.m);
    this.monk = new MonkFX(this.root);
    this.emperor = new EmperorFX(this.root);
    this.emperor.embers = (p, n, c) => this.embers(p, n, c, 0.25, 1.5, 0.08);
    this.emperor.clouds = (p) => this.dustPuff(p, 2, 0.35, 0.5, 1.1, '#fff0c8'); // 祥云 trailing the dragon
    this.root.add(this.sparks.points, this.dust.points, this.debris.mesh);
    for (const ch of this.chains) this.root.add(ch.links, ch.hook);
    for (const sl of this.slots) this.root.add(sl.vortex.group, sl.pillar.group);

    const plane = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 36; i++) {
      const mat = ringMaterialTemplate.clone();
      const mesh = new THREE.Mesh(plane, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 12;
      // the same ring with ordinary blending under the glow (sharing its uniforms), so a shockwave still shows on
      // snow or a sunlit field, where added light all but vanishes
      const under = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms: mat.uniforms, blending: THREE.NormalBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: ringMaterialTemplate.vertexShader, fragmentShader: ringMaterialTemplate.fragmentShader.replace('gl_FragColor = vec4(col, a);', 'gl_FragColor = vec4(mix(uColor, col, 0.4), a * 0.3);') }));
      under.renderOrder = 11;
      under.position.z = -0.005;
      mesh.add(under);
      this.root.add(mesh);
      this.rings.push({ mesh, mat, life: 0, maxLife: 1, radius: 1, active: false });
    }

    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group();
      const scorchMat = new THREE.MeshBasicMaterial({ map: this.crackTex.scorch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const glowMat = new THREE.MeshBasicMaterial({ map: this.crackTex.glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 });
      const a = new THREE.Mesh(plane, scorchMat);
      const b = new THREE.Mesh(plane, glowMat);
      a.rotation.x = b.rotation.x = -Math.PI / 2;
      a.position.y = 0.012;
      b.position.y = 0.014;
      a.renderOrder = 5;
      b.renderOrder = 6;
      group.add(a, b);
      group.visible = false;
      this.root.add(group);
      this.decals.push({ group, scorchMat, glowMat, life: 0, maxLife: 1, active: false });
    }

    for (let i = 0; i < 16; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 40;
      this.root.add(sprite);
      this.dmg.push({ sprite, canvas, tex, life: 0, maxLife: 1, vel: new THREE.Vector3(), baseScale: 1, active: false });
    }
    for (let i = 0; i < 6; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 128;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 41;
      this.root.add(sprite);
      this.quips.push({ sprite, canvas, tex, life: 0, maxLife: 1, vel: new THREE.Vector3(), baseScale: 1, active: false });
    }

    const meteorGeo = new THREE.IcosahedronGeometry(0.55, 1);
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(meteorGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.2, 0.25), toneMapped: false }));
      mesh.visible = false;
      this.root.add(mesh);
      this.meteors.push({ mesh, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 1, arc: 0, active: false });
    }

    // ---- projectile meshes (暗器) ----
    // Ancient forged iron: 脱手镖 with a diamond-section blade, bronze collar, iron ring and red silk tassel.
    const iron = new THREE.MeshStandardMaterial({ color: '#9aa1aa', metalness: 0.85, roughness: 0.32 });
    const bronze = new THREE.MeshStandardMaterial({ color: '#8c6a3c', metalness: 0.85, roughness: 0.38 });
    const wrap = new THREE.MeshStandardMaterial({ color: '#2b2622', metalness: 0.1, roughness: 0.9 });
    const tailTex = (() => {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 128;
      const g = c.getContext('2d')!;
      const grd = g.createLinearGradient(0, 0, 0, 128);
      grd.addColorStop(0, 'rgba(255,255,255,0.9)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 16, 128);
      return new THREE.CanvasTexture(c);
    })();
    // 柳叶镖 blade: leaf outline extruded with a deep bevel, which gives a lens cross-section
    // (thick spine, knife-sharp edges) that catches a bright rim of light
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0.3); // tip
    leaf.bezierCurveTo(0.024, 0.22, 0.05, 0.1, 0.04, 0.0);
    leaf.bezierCurveTo(0.034, -0.04, 0.018, -0.055, 0.013, -0.06);
    leaf.lineTo(-0.014, -0.06);
    leaf.bezierCurveTo(-0.018, -0.055, -0.034, -0.04, -0.04, 0.0);
    leaf.bezierCurveTo(-0.05, 0.1, -0.024, 0.22, 0, 0.3);
    const bladeGeo = new THREE.ExtrudeGeometry(leaf, { depth: 0.002, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 3, curveSegments: 18 });
    bladeGeo.translate(0, 0, -0.001);
    bladeGeo.rotateX(-Math.PI / 2); // shape +Y (tip) -> -Z
    bladeGeo.computeVertexNormals();
    // blood groove down the middle of each face
    const grooveGeo = new THREE.BoxGeometry(0.006, 0.0025, 0.2);
    // collar + cord-wrapped grip + pommel ring
    const collarGeo = new THREE.LatheGeometry(
      [new THREE.Vector2(0.0, -0.012), new THREE.Vector2(0.02, -0.012), new THREE.Vector2(0.024, -0.004), new THREE.Vector2(0.024, 0.004), new THREE.Vector2(0.017, 0.012), new THREE.Vector2(0.0, 0.012)],
      12
    );
    collarGeo.rotateX(Math.PI / 2);
    collarGeo.translate(0, 0, 0.072);
    const cordGeo = new THREE.TorusGeometry(0.0125, 0.0045, 5, 10);
    const ringGeo = new THREE.TorusGeometry(0.024, 0.0055, 6, 16);
    ringGeo.rotateY(Math.PI / 2);
    ringGeo.translate(0, 0, 0.19);
    // 红缨: a bundle of thin silk strands
    const strandGeo = new THREE.PlaneGeometry(0.009, 1);
    strandGeo.translate(0, 0.5, 0);
    strandGeo.rotateX(Math.PI / 2); // runs backward along +Z
    const tailGeo = new THREE.PlaneGeometry(0.025, 0.7);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.translate(0, 0, 0.5);
    const cordMat = new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 0.95 });
    const makeDart = (scale: number) => {
      const g = new THREE.Group();
      const bladeMat = new THREE.MeshStandardMaterial({ color: '#b4bac2', metalness: 0.95, roughness: 0.36, envMapIntensity: 1.8 });
      const blade = new THREE.Mesh(bladeGeo, bladeMat);
      const grooveMat = new THREE.MeshStandardMaterial({ color: '#25282c', metalness: 0.8, roughness: 0.6 });
      const gTop = new THREE.Mesh(grooveGeo, grooveMat);
      gTop.position.set(0, 0.0115, -0.06);
      const gBot = gTop.clone();
      gBot.position.y = -0.0115;
      const collar = new THREE.Mesh(collarGeo, bronze);
      const cords = [0, 1, 2, 3, 4].map((k) => {
        const c = new THREE.Mesh(cordGeo, cordMat);
        c.position.z = 0.092 + k * 0.017;
        return c;
      });
      const ring = new THREE.Mesh(ringGeo, iron);
      const silkMat = new THREE.MeshStandardMaterial({ color: '#b3121b', roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide, emissive: new THREE.Color('#4a0306'), emissiveIntensity: 0.7 });
      const tassel = new THREE.Group();
      tassel.name = 'tassel';
      tassel.position.z = 0.2;
      for (let k = 0; k < 14; k++) {
        const st = new THREE.Mesh(strandGeo, silkMat);
        const a = (k / 14) * Math.PI * 2;
        const spread = 0.12 + (k % 3) * 0.07;
        st.rotation.set(Math.sin(a) * spread, Math.cos(a) * spread, a);
        st.scale.set(1, 1, 0.16 + ((k * 7) % 5) * 0.025); // uneven strand lengths
        tassel.add(st);
      }
      const tailMat = new THREE.MeshBasicMaterial({ map: tailTex, color: '#2dd4bf', transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const t1 = new THREE.Mesh(tailGeo, tailMat);
      const t2 = new THREE.Mesh(tailGeo, tailMat);
      t2.rotation.z = Math.PI / 2;
      g.add(blade, gTop, gBot, collar, ...cords, ring, tassel, t1, t2);
      g.userData.tail = tailMat;
      g.userData.silk = silkMat;
      g.userData.blade = bladeMat;
      g.userData.baseScale = scale;
      g.scale.setScalar(scale);
      g.visible = false;
      this.root.add(g);
      return g;
    };
    this.projPools.dart = Array.from({ length: 90 }, () => makeDart(2.0));
    this.projPools.pin = Array.from({ length: 3 }, () => makeDart(3.0));

    // 回旋镖: dark forged iron chevron with a bronze hub
    const cres = new THREE.Shape();
    cres.moveTo(-0.62, -0.2);
    cres.quadraticCurveTo(-0.3, 0.12, 0, 0.26);
    cres.quadraticCurveTo(0.3, 0.12, 0.62, -0.2);
    cres.lineTo(0.52, -0.27);
    cres.quadraticCurveTo(0.26, 0.0, 0, 0.1);
    cres.quadraticCurveTo(-0.26, 0.0, -0.52, -0.27);
    cres.closePath();
    const boomGeo = new THREE.ExtrudeGeometry(cres, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 24 });
    boomGeo.translate(0, -0.02, -0.015);
    boomGeo.rotateX(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16);
    hubGeo.translate(0, 0, 0.18); // sits on the apex of the V
    this.projPools.boomerang = Array.from({ length: 3 }, () => {
      const g = new THREE.Group();
      const spin = new THREE.Group();
      spin.name = 'spin';
      const m = new THREE.Mesh(boomGeo, iron.clone());
      const hub = new THREE.Mesh(hubGeo, bronze);
      const blurMat = new THREE.MeshBasicMaterial({ color: '#2dd4bf', transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const blur = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.66, 40), blurMat); // spin blur disc
      blur.rotation.x = -Math.PI / 2;
      spin.add(m, hub, blur);
      g.add(spin);
      g.userData.tail = blurMat;
      g.visible = false;
      this.root.add(g);
      return g;
    });

    const streak = makeStreakTexture();
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({ map: streak, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 30;
      this.root.add(sprite);
      this.marks.push({ sprite, life: 0, maxLife: 1, scale: 1, active: false, thin: 1 });
    }

    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight('#ffb070', 0, 9, 2);
      this.root.add(light);
      this.lights.push({ light, life: 0, maxLife: 1, peak: 0 });
    }
  }

  createTrail(color: THREE.ColorRepresentation, opts: { sym?: boolean; lifetime?: number; samples?: number } = {}) {
    const t = new RibbonTrail(color, opts.samples ?? 26, opts.lifetime ?? 0.2, opts.sym);
    this.trails.push(t);
    this.root.add(t.under, t.mesh);
    return t;
  }

  setViewportHeight(px: number) {
    this.sparks.setScale(px * 0.9);
    this.dust.setScale(px * 0.9);
  }

  // ---------------- projectiles ----------------
  /** Borrow a projectile mesh ('dart' | 'pin' | 'boomerang'); returns null if the pool is empty */
  /** Borrow a projectile mesh. trail = thrower colour; variant tints the silk / blade. */
  takeProjectile(kind: 'dart' | 'pin' | 'boomerang', trail?: THREE.ColorRepresentation, variant: 'normal' | 'gold' | 'poison' = 'normal'): THREE.Object3D | null {
    const pool = this.projPools[kind];
    const o = pool.find((x) => !x.visible);
    if (!o) return null;
    o.visible = true;
    o.scale.setScalar(1); // a pooled dart may have been enlarged last time
    const u = o.userData;
    if (trail !== undefined && u.tail) (u.tail as THREE.MeshBasicMaterial).color.set(variant === 'gold' ? '#fbbf24' : variant === 'poison' ? '#4ade80' : trail);
    if (u.silk) {
      const silk = u.silk as THREE.MeshStandardMaterial;
      silk.color.set(variant === 'gold' ? '#d4a017' : '#b3121b');
      silk.emissive.set(variant === 'gold' ? '#6b4b00' : '#5a0508');
    }
    if (u.blade) {
      const b = u.blade as THREE.MeshStandardMaterial;
      if (variant === 'poison') {
        b.color.set('#8fa596');
        b.emissive.set('#0f5a25');
        b.emissiveIntensity = 0.35;
      } else if (variant === 'gold') {
        b.color.set('#b08a3a');
        b.emissive.set('#5a3d00');
        b.emissiveIntensity = 0.5;
      } else {
        b.color.set('#b4bac2');
        b.emissive.set('#000000');
        b.emissiveIntensity = 0;
      }
    }
    if (u.baseScale) o.scale.setScalar(u.baseScale);
    return o;
  }

  releaseProjectile(o: THREE.Object3D | null) {
    if (o) o.visible = false;
  }

  /** Small sparkle trail behind a flying dart */
  dartTrail(pos: THREE.Vector3, color: THREE.ColorRepresentation) {
    tmpV.set((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
    this.sparks.emit(pos, tmpV, color, 0.06, 0.18, { drag: 6, gravity: 0 });
  }

  // ---------------- scheduling ----------------
  later(delay: number, fn: () => void) {
    this.timers.push({ t: delay, fn });
  }

  /** Burning boulder flying on an arc from `from` to `to`, calling onImpact when it lands */
  meteor(from: THREE.Vector3, to: THREE.Vector3, dur: number, arc: number, onImpact?: () => void, scale = 1) {
    const m = this.meteors.find((x) => !x.active);
    if (!m) {
      onImpact?.();
      return;
    }
    m.active = true;
    m.from.copy(from);
    m.to.copy(to);
    m.t = 0;
    m.dur = dur;
    m.arc = arc;
    m.onImpact = onImpact;
    m.mesh.scale.setScalar(scale);
    m.mesh.visible = true;
  }

  // ---------------- primitives ----------------
  /** Bright crossing blade streak at the point of impact */
  slashMark(pos: THREE.Vector3, color: THREE.ColorRepresentation, scale = 1, life = 0.16) {
    const rot = Math.random() * Math.PI, cross = scale >= 1.4;
    for (let k = 0; k < (cross ? 3 : 2); k++) {
      const m = this.marks.find((x) => !x.active) || this.marks.reduce((a, b) => (a.life < b.life ? a : b));
      m.active = true;
      m.life = life * (k === 1 ? 0.8 : 1);
      m.maxLife = m.life;
      m.scale = scale * (k === 0 ? 1 : k === 1 ? 0.8 : 0.75);
      m.thin = k === 1 ? 0.45 : 1;
      m.sprite.visible = true;
      m.sprite.position.copy(pos);
      const mat = m.sprite.material as THREE.SpriteMaterial;
      if (k === 1) mat.color.set('#ffffff');
      else mat.color.set(color).lerp(tmpC.set('#e8e4dc'), 0.45).multiplyScalar(1.15); // (a pale cut, the house only a tint)
      mat.rotation = rot + (k === 2 ? 1.25 : 0);
    }
  }

  /** Upward eruption of fire at a point (used along fissures and around the ultimate crater) */
  fireColumn(posIn: THREE.Vector3, height = 1.6, color: THREE.ColorRepresentation = '#ff5a1a') {
    const pos = posIn.clone();
    // (realistic: it burns, a few licking flames that flare and die down with smoke over them, a handful of sparks
    // thrown up; it used to be a fountain of orange dots)
    const nF = 2 + Math.round(Math.min(3, height));
    for (let i = 0; i < nF; i++) {
      const a = Math.random() * 6.28, d = i === 0 ? 0 : 0.25 + Math.random() * 0.35;
      this.flames.burn(tmpV2.set(pos.x + Math.cos(a) * d, pos.y, pos.z + Math.sin(a) * d), height * (i === 0 ? 0.95 : 0.5 + Math.random() * 0.35), 0.75 + Math.random() * 0.5);
    }
    for (let i = 0; i < 6; i++) {
      tmpV.set((Math.random() - 0.5) * 1.2, height * (2 + Math.random() * 3), (Math.random() - 0.5) * 1.2);
      tmpV2.set(pos.x + (Math.random() - 0.5) * 0.4, pos.y + 0.3, pos.z + (Math.random() - 0.5) * 0.4);
      this.sparks.emit(tmpV2, tmpV, Math.random() < 0.4 ? '#ffe1a0' : '#ff8a2a', 0.05, 0.5 + Math.random() * 0.4, { drag: 2.5, gravity: 3 });
    }
    this.dustPuff(pos, 3, 0.3, 1.5, 0.6, '#5a4a40');
    this.flash(new THREE.Vector3(pos.x, pos.y + 0.8, pos.z), color, 10, 0.2, 5);
    HAZE.heat(pos, 0.8, height * 2 + 1.2, 1.4, 1);
  }

  /** Spiral of sparks thrown off a spinning body */
  spiral(posIn: THREE.Vector3, radius: number, phase: number, color: THREE.ColorRepresentation) {
    const pos = posIn.clone();
    for (let k = 0; k < 3; k++) {
      const a = phase + (k / 3) * Math.PI * 2;
      tmpV2.set(pos.x + Math.cos(a) * radius, pos.y + 0.9 + (Math.random() - 0.5) * 0.4, pos.z + Math.sin(a) * radius);
      tmpV.set(-Math.sin(a) * 7 + Math.cos(a) * 2, 0.6 + Math.random(), Math.cos(a) * 7 + Math.sin(a) * 2);
      this.sparks.emit(tmpV2, tmpV, Math.random() < 0.3 ? '#fff1c9' : color, 0.09, 0.3, { drag: 3, gravity: 4 });
    }
  }

  /** Cone of air being shoved forward during a charge */
  chargeWave(posIn: THREE.Vector3, dir: THREE.Vector3, color: THREE.ColorRepresentation) {
    const pos = posIn.clone();
    HAZE.tube(tmpV2.copy(pos).setY(pos.y + 1), tmpV3.copy(pos).setY(pos.y + 1).addScaledVector(dir, 4), 1.1, 0.3, 0.8);
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    for (let i = 0; i < 4; i++) {
      const s = (Math.random() - 0.5) * 1.6;
      tmpV2.copy(pos).addScaledVector(dir, 0.9).addScaledVector(side, s);
      tmpV2.y = 0.4 + Math.random() * 1.3;
      tmpV.copy(dir).multiplyScalar(4 + Math.random() * 3).addScaledVector(side, s * 4);
      this.sparks.emit(tmpV2, tmpV, i % 2 ? '#ffe0b8' : color, 0.07, 0.22, { drag: 5, gravity: 0 });
    }
  }

  /** a ring of shock spreading on the ground; with `facing` it stands up across that direction instead (a thrust's
   * sonic rings, seen face on from behind the one who throws it) */
  ring(pos: THREE.Vector3, radius: number, color: THREE.ColorRepresentation, life = 0.45, width = 0.14, fill = 0, facing?: THREE.Vector3) {
    const r = this.rings.find((x) => !x.active) || this.rings.reduce((a, b) => (a.life < b.life ? a : b));
    r.active = true;
    r.life = life;
    r.maxLife = life;
    r.radius = radius;
    r.mesh.visible = true;
    if (facing && facing.lengthSq() > 1e-6) r.mesh.quaternion.setFromUnitVectors(ZAXIS, tmpV.copy(facing).normalize());
    else r.mesh.rotation.set(-Math.PI / 2, 0, 0);
    r.mesh.position.set(pos.x, pos.y + 0.03, pos.z);
    r.mesh.scale.set(radius * 2, radius * 2, 1);
    // and the air itself bends with it
    if (radius >= 0.8) HAZE.ring(tmpV2.set(pos.x, pos.y + (facing ? 0 : 0.15), pos.z), radius * 1.05, life * 1.15, Math.min(1.3, 0.45 + radius * 0.12), facing && facing.lengthSq() > 1e-6 ? facing : undefined);
    r.mat.uniforms.uColor.value.set(color);
    r.mat.uniforms.uWidth.value = width;
    r.mat.uniforms.uFill.value = fill;
  }

  flash(pos: THREE.Vector3, color: THREE.ColorRepresentation, intensity: number, life = 0.18, distance = 8) {
    const l = this.lights.find((x) => x.life <= 0) || this.lights.reduce((a, b) => (a.life < b.life ? a : b));
    l.light.position.copy(pos);
    // (realistic: a blow lights the place a moment, it doesn't floodlight it; the old houses' flashes ran up to 140
    // and painted everything their colour. Softer, capped, a little toward plain firelight-white)
    l.light.color.set(color).lerp(tmpC.set('#fff1dc'), 0.3);
    l.light.distance = distance;
    l.life = life;
    l.maxLife = life;
    l.peak = Math.min(70, intensity * 0.6);
  }

  hit(x: number, y: number, z: number, r: number, power: number, el: string) {
    PARTICLE_FLOOR.hit?.(x, y, z, r, power, el);
  }

  decal(pos: THREE.Vector3, size: number, life = 2.2) {
    // the ground's own marks (render/env) take it when they're there: they follow the slope and the ground's kind
    if (PARTICLE_FLOOR.mark) {
      PARTICLE_FLOOR.mark(pos.x, pos.y, pos.z, size);
      return;
    }
    const d = this.decals.find((x) => !x.active) || this.decals.reduce((a, b) => (a.life < b.life ? a : b));
    d.active = true;
    d.life = life;
    d.maxLife = life;
    d.group.visible = true;
    d.group.position.set(pos.x, pos.y, pos.z);
    d.group.rotation.y = Math.random() * Math.PI * 2;
    d.group.scale.set(size, 1, size);
  }

  sparkBurst(posIn: THREE.Vector3, count: number, color: THREE.ColorRepresentation, speed = 7, size = 0.09, dir?: THREE.Vector3, spread = 1) {
    const pos = origin.copy(posIn);
    count = Math.round(count * 1.3);
    for (let i = 0; i < count; i++) {
      tmpV.set(Math.random() - 0.5, Math.random() * 0.8 - 0.1, Math.random() - 0.5).normalize();
      if (dir) tmpV.multiplyScalar(spread).add(dir).normalize();
      tmpV.multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      const hot = Math.random() < 0.35;
      this.sparks.emit(pos, tmpV, hot ? '#fff3d6' : color, size * 1.3 * (0.6 + Math.random() * 0.9), 0.26 + Math.random() * 0.34, { drag: 4.5, gravity: 10 });
    }
  }

  /** fine grains peeling off and drifting away on the wind (being eaten by the 飞虫沙暴) */
  grains(posIn: THREE.Vector3, count: number, color: THREE.ColorRepresentation, wind: THREE.Vector3, radius = 0.3, size = 0.05) {
    const pos = origin.copy(posIn);
    for (let i = 0; i < count; i++) {
      tmpV2.set(pos.x + (Math.random() - 0.5) * radius * 2, pos.y + (Math.random() - 0.5) * 0.12, pos.z + (Math.random() - 0.5) * radius * 2);
      tmpV.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5).multiplyScalar(0.8).addScaledVector(wind, 0.5 + Math.random() * 0.8);
      tmpV.y += 0.3 + Math.random() * 0.7;
      this.sparks.emit(tmpV2, tmpV, color, size * (0.6 + Math.random() * 0.9), 1.0 + Math.random() * 1.4, { drag: 0.5, gravity: -0.25 });
    }
  }

  /** one spike of ice bursting up at (x, y, z), leaning out from (cx, cz) */
  private spike(x: number, y: number, z: number, h: number, w: number, lean: number, cx: number, cz: number, life: number, stone = false) {
    const s = this.spikes.find((q) => !q.active) ?? this.spikes.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    // the pool is shared: ice by default, rough stone for 土's spikes (forge.ts 不周)
    const mat = s.m.material as THREE.MeshStandardMaterial;
    if (!!(s as any).stone !== stone) {
      (s as any).stone = stone;
      mat.color.set(stone ? '#8a6a48' : '#e6f8ff');
      mat.emissive.set(stone ? '#3a2410' : '#6cc8ff');
      mat.emissiveIntensity = stone ? 0.35 : 0.6;
      mat.roughness = stone ? 0.95 : 0.05;
    }
    s.active = true;
    s.t = 0;
    s.life = life;
    s.h = h;
    s.w = w;
    s.base = y;
    s.m.visible = true;
    s.m.position.set(x, y - 0.05, z);
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) || 1;
    // lean out from the middle (about the level axis at right angles to the way out), a little twist of its own
    s.m.quaternion.setFromAxisAngle(tmpV.set(dz / d, 0, -dx / d), lean).multiply(tmpQ.setFromAxisAngle(UP, Math.random() * 6));
    s.m.scale.set(w, 0.01, w);
    (s.m.material as THREE.MeshStandardMaterial).opacity = 0.9;
  }
  /** ice erupting over a disc (radius r): a ring of tall spikes leaning out at the rim, a crowd of short ones inside */
  iceSpikes(pos: THREE.Vector3, r: number, n = 12, h = 1.2, life = 1.1) {
    const rim = Math.ceil(n * 0.55);
    for (let k = 0; k < n; k++) {
      const onRim = k < rim, a = onRim ? (k / rim) * Math.PI * 2 + Math.random() * 0.3 : Math.random() * Math.PI * 2;
      const d = onRim ? r * (0.85 + Math.random() * 0.15) : r * Math.sqrt(Math.random()) * 0.8;
      this.spike(pos.x + Math.cos(a) * d, pos.y, pos.z + Math.sin(a) * d, h * (onRim ? 0.9 + Math.random() * 0.5 : 0.5 + Math.random() * 0.4), (0.16 + Math.random() * 0.12) * Math.max(1, h * 0.7), onRim ? 0.35 + Math.random() * 0.35 : Math.random() * 0.4, pos.x, pos.z, life * (0.85 + Math.random() * 0.3));
    }
    this.sparkBurst(tmpV2.set(pos.x, pos.y + 0.4, pos.z), Math.round(10 + r * 4), '#e8f8ff', 5 + r, 0.12, UP, 1.2);
    this.dustPuff(tmpV2.set(pos.x, pos.y + 0.2, pos.z), Math.round(6 + r * 2), r * 0.6, 2.4, 0.9, '#eaf6ff');
  }
  /** stone erupting in a ring (土 五阶 不周): tall leaning rocks round the rim, a few inside, dust and flying grit */
  stoneSpikes(pos: THREE.Vector3, r: number, n = 14, h = 1.5, life = 1.1) {
    const rim = Math.ceil(n * 0.7);
    for (let k = 0; k < n; k++) {
      const onRim = k < rim, a = onRim ? (k / rim) * Math.PI * 2 + Math.random() * 0.25 : Math.random() * Math.PI * 2;
      const d = onRim ? r * (0.8 + Math.random() * 0.2) : r * Math.sqrt(Math.random()) * 0.6;
      this.spike(pos.x + Math.cos(a) * d, pos.y, pos.z + Math.sin(a) * d, h * (onRim ? 0.85 + Math.random() * 0.5 : 0.5 + Math.random() * 0.3), (0.22 + Math.random() * 0.14) * Math.max(1, h * 0.7), onRim ? 0.3 + Math.random() * 0.3 : Math.random() * 0.3, pos.x, pos.z, life * (0.85 + Math.random() * 0.3), true);
    }
    this.rocks(tmpV2.set(pos.x, pos.y + 0.2, pos.z), Math.round(10 + r * 3), 8, 0.14);
    this.dustPuff(tmpV2.set(pos.x, pos.y + 0.2, pos.z), Math.round(10 + r * 3), r * 0.7, 3, 1.1, '#b8956a');
    this.ring(tmpV2.set(pos.x, pos.y + 0.05, pos.z), r, '#d19a5b', 0.6, 0.2, 0.25);
  }
  /** ice erupting over a ring between r0 and r1 (the eye inside left clear) */
  iceRing(pos: THREE.Vector3, r0: number, r1: number, n = 24, h = 1.3, life = 1.2) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.2, d = r0 + (r1 - r0) * (0.15 + Math.random() * 0.8);
      this.spike(pos.x + Math.cos(a) * d, pos.y, pos.z + Math.sin(a) * d, h * (0.6 + Math.random() * 0.7), 0.18 + Math.random() * 0.14, 0.2 + Math.random() * 0.5, pos.x, pos.z, life * (0.85 + Math.random() * 0.3));
    }
    this.ring(tmpV2.set(pos.x, pos.y + 0.05, pos.z), r1, '#dff6ff', 0.7, 0.2, 0.3);
  }
  /** ice erupting along a strip from → to, half width w, the spikes growing one after another away from the start */
  iceLine(from: THREE.Vector3, to: THREE.Vector3, w = 1.2, n = 14, h = 1.3, life = 1.1) {
    const L = from.distanceTo(to), dx = (to.x - from.x) / (L || 1), dz = (to.z - from.z) / (L || 1);
    for (let k = 0; k < n; k++) {
      const u = (k + Math.random() * 0.6) / n, side = (Math.random() * 2 - 1) * w;
      const x = from.x + dx * u * L - dz * side, z = from.z + dz * u * L + dx * side, y = from.y + (to.y - from.y) * u;
      const at = { x, y, z };
      this.later(u * 0.18, () => this.spike(at.x, at.y, at.z, h * (0.6 + Math.random() * 0.7), 0.17 + Math.random() * 0.12, 0.25 + Math.random() * 0.4, at.x + dz * side * 2, at.z - dx * side * 2, life * (0.85 + Math.random() * 0.3)));
    }
  }
  /** an icicle falling from high over the mark, landing in `dur` seconds and shattering into spikes and frost */
  icicleFall(pos: THREE.Vector3, dur = 0.4, r = 1.5) {
    const c = this.icicles.find((q) => !q.active) ?? this.icicles[0];
    c.active = true;
    c.t = 0;
    c.dur = dur;
    c.r = r;
    c.to.copy(pos);
    c.from.set(pos.x + (Math.random() - 0.5) * 2, pos.y + 13, pos.z + (Math.random() - 0.5) * 2);
    c.m.visible = true;
    c.m.scale.setScalar(Math.max(0.8, r * 0.6));
    c.m.position.copy(c.from);
  }

  /** motes drawn in from all round onto a point (a move gathering its strength): each starts on a shell `radius` out
   * and arrives in `travel` seconds, brightening as it comes */
  gather(posIn: THREE.Vector3, count: number, color: THREE.ColorRepresentation, radius = 1.6, travel = 0.4, size = 0.09) {
    const pos = origin.copy(posIn);
    for (let i = 0; i < count; i++) {
      tmpV.set(Math.random() * 2 - 1, Math.random() * 1.4 - 0.5, Math.random() * 2 - 1).normalize();
      const r = radius * (0.7 + Math.random() * 0.5), tt = travel * (0.8 + Math.random() * 0.4);
      tmpV2.copy(pos).addScaledVector(tmpV, r);
      tmpV.multiplyScalar(-r / tt);
      this.sparks.emit(tmpV2, tmpV, Math.random() < 0.3 ? '#fffbeb' : color, size * (0.7 + Math.random() * 0.8), tt * 1.05, { drag: 0, gravity: 0 });
    }
  }

  embers(posIn: THREE.Vector3, count: number, color: THREE.ColorRepresentation, radius = 0.6, rise = 2.5, size = 0.07) {
    const pos = origin.copy(posIn);
    for (let i = 0; i < count; i++) {
      tmpV2.set(pos.x + (Math.random() - 0.5) * radius * 2, pos.y + Math.random() * 0.4, pos.z + (Math.random() - 0.5) * radius * 2);
      tmpV.set((Math.random() - 0.5) * 0.6, rise * (0.5 + Math.random()), (Math.random() - 0.5) * 0.6);
      this.sparks.emit(tmpV2, tmpV, color, size * (0.6 + Math.random()), 0.6 + Math.random() * 0.6, { drag: 1.5, gravity: -0.6 });
    }
  }

  dustPuff(posIn: THREE.Vector3, count: number, radius = 0.5, speed = 2.5, size = 0.7, colorIn?: THREE.ColorRepresentation) {
    const pos = origin.copy(posIn);
    // (no colour given: the ground's own dust where it is, else a plain earth grey)
    const color = colorIn ?? PARTICLE_FLOOR.dust?.(pos.x, pos.z) ?? '#8e887c';
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      // (at the ground under the puff: it used to rise from the world's y = 0, under the hills, floating over the hollows)
      tmpV2.set(pos.x + Math.cos(a) * radius * Math.random(), pos.y + 0.15 + Math.random() * 0.25, pos.z + Math.sin(a) * radius * Math.random());
      tmpV.set(Math.cos(a) * speed * (0.5 + Math.random()), 0.4 + Math.random() * 1.2, Math.sin(a) * speed * (0.5 + Math.random()));
      this.dust.emit(tmpV2, tmpV, color, size * (0.6 + Math.random() * 0.8), 0.7 + Math.random() * 0.6, { drag: 2.8, gravity: -0.3, grow: 1.6 });
    }
  }

  rocks(posIn: THREE.Vector3, count: number, power = 7, size = 0.12) {
    const pos = origin.copy(posIn);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      tmpV.set(Math.cos(a) * power * (0.3 + Math.random() * 0.6), power * (0.6 + Math.random() * 0.7), Math.sin(a) * power * (0.3 + Math.random() * 0.6));
      tmpV2.set(pos.x + Math.cos(a) * 0.3, pos.y + 0.2, pos.z + Math.sin(a) * 0.3);
      this.debris.emit(tmpV2, tmpV, size * (0.35 + Math.random() ** 2 * 0.95));
    }
  }

  /** 拍照: numbers and speech off the picture (and back after) */
  labels(on: boolean) {
    for (const d of this.dmg) d.sprite.visible = on && d.active;
    for (const d of this.quips) d.sprite.visible = on && d.active;
  }
  damageNumber(pos: THREE.Vector3, value: number | string, crit: boolean, color = '#ffffff') {
    const d = this.dmg.find((x) => !x.active) || this.dmg.reduce((a, b) => (a.life < b.life ? a : b));
    const ctx = d.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 96);
    ctx.font = `900 ${crit ? 64 : 52}px "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(20,6,2,0.9)';
    const txt = String(value);
    ctx.strokeText(txt, 128, 50);
    const grd = ctx.createLinearGradient(0, 20, 0, 80);
    if (crit) {
      grd.addColorStop(0, '#fff7c2');
      grd.addColorStop(1, '#ff9a1f');
    } else {
      grd.addColorStop(0, '#ffffff');
      grd.addColorStop(1, color);
    }
    ctx.fillStyle = grd;
    ctx.fillText(txt, 128, 50);
    d.tex.needsUpdate = true;
    d.active = true;
    d.life = crit ? 1.0 : 0.8;
    d.maxLife = d.life;
    d.baseScale = crit ? 0.5 : 0.38;
    d.sprite.visible = true;
    d.sprite.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y, pos.z + (Math.random() - 0.5) * 0.5);
    d.vel.set((Math.random() - 0.5) * 0.6, crit ? 2.4 : 2.0, (Math.random() - 0.5) * 0.6);
  }

  /** a line of speech over someone's head (big = a death line: bigger, longer) */
  quip(pos: THREE.Vector3, text: string, color = '#fff3c4', big = false) {
    const d = this.quips.find((x) => !x.active) || this.quips.reduce((a, b) => (a.life < b.life ? a : b));
    const ctx = d.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 128);
    let size = 64;
    ctx.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    const w = ctx.measureText(text).width;
    if (w > 980) {
      size = Math.floor((size * 980) / w);
      ctx.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(20,6,2,0.92)';
    ctx.strokeText(text, 512, 64);
    ctx.fillStyle = color;
    ctx.fillText(text, 512, 64);
    d.tex.needsUpdate = true;
    d.active = true;
    d.life = big ? 3.2 : 2.2;
    d.maxLife = d.life;
    d.baseScale = big ? 0.75 : 0.55;
    d.sprite.visible = true;
    d.sprite.position.copy(pos);
    d.vel.set(0, big ? 0.6 : 0.45, 0);
  }

  // ---------------- continuous effects ----------------
  setVortex(on: boolean, duration = 1.6, slot = 0) {
    const sl = this.slots[slot];
    if (on) {
      sl.vLife = duration;
      sl.vMax = duration;
      sl.vortex.group.visible = true;
      for (let k = 0; k < Math.min(12, duration / 0.22); k++)
        this.later(k * 0.22, () => {
          if (sl.vLife > 0) HAZE.ring(tmpV2.copy(sl.vortex.group.position).setY(sl.vortex.group.position.y + 0.6), 2.6, 0.32, 0.8);
        });
    } else {
      sl.vLife = Math.min(sl.vLife, 0.15);
    }
  }

  pillarAt(duration: number, color: THREE.ColorRepresentation, slot = 0) {
    const sl = this.slots[slot];
    sl.pLife = duration;
    sl.pMax = duration;
    sl.pillar.mat.uniforms.uColor.value.set(color);
    sl.pillar.group.visible = true;
  }

  // ---------------- 梵音 ----------------
  palmStrike(pos: THREE.Vector3, scale = 1, fall = 0.35) {
    this.monk.palmStrike(pos, scale, fall);
    const at = pos.clone();
    this.later(fall, () => {
      HAZE.ring(at, 4.5 * scale, 0.6, 1.3);
      HAZE.sphere(at.clone().setY(at.y + 0.5), 2 * scale, 0.35, 1.2);
    });
  }
  palmPush(from: THREE.Vector3, dir: THREE.Vector3, scale = 1, reach = 3) {
    this.monk.palmPush(from, dir, scale, reach);
    HAZE.tube(from, tmpV2.copy(from).addScaledVector(dir, reach * 1.5), 1.1 * scale, 0.35, 1.2);
  }
  buddha(pos: THREE.Vector3, dur: number) {
    this.monk.buddha(pos, dur);
  }
  bell(dur: number, slot = 0) {
    this.monk.bell(slot, dur);
  }
  bellHit(slot = 0) {
    this.monk.bellHit(slot);
  }
  zenField(pos: THREE.Vector3, radius: number, dur: number, slot = 0) {
    this.monk.zenField(slot, pos, radius, dur);
  }

  glyph(idx: number, from: THREE.Vector3, vel: THREE.Vector3, targetSlot: number) {
    this.monk.glyph(idx, from, vel, targetSlot);
  }
  followFighter(slot: number, p: THREE.Vector3) {
    this.monk.follow(slot, p);
    const sl = this.slots[slot];
    sl.vortex.group.position.set(p.x, p.y, p.z);
    sl.pillar.group.position.set(p.x, p.y - 1, p.z);
  }

  followPlayer(p: THREE.Vector3) {
    this.followFighter(0, p);
  }

  // ---------------- composite skill effects ----------------
  hitImpact(posIn: THREE.Vector3, dir: THREE.Vector3, heavy: boolean, color: THREE.ColorRepresentation = '#ff4a1c', lite = false) {
    const pos = posIn.clone();
    if (lite) {
      // the move draws its own mark on them (game/looksKit.ts): only the bend of the air and a few sparks here
      this.sparkBurst(pos, heavy ? 8 : 4, '#ffd9a0', heavy ? 7 : 5, 0.07, dir, 0.9);
      this.flash(pos, '#ffd6a8', heavy ? 10 : 5, 0.08, 4);
      HAZE.sphere(pos, heavy ? 1.4 : 0.85, heavy ? 0.3 : 0.2, heavy ? 1 : 0.7);
      return;
    }
    // (燕云-like: a blow shows as a burst of bent air where it lands and a few hot sparks off the steel; the old
    // coloured hoops round his feet are gone)
    this.sparkBurst(pos, heavy ? 16 : 8, Math.random() < 0.5 ? '#ffd9a0' : color, heavy ? 9 : 6.5, heavy ? 0.1 : 0.08, dir, 0.9);
    this.flash(pos, heavy ? '#ffd6a8' : '#ffc79a', heavy ? 18 : 8, heavy ? 0.12 : 0.08, 5);
    HAZE.sphere(pos, heavy ? 1.6 : 0.95, heavy ? 0.32 : 0.22, heavy ? 1.2 : 0.8);
    if (heavy) HAZE.ring(tmpV2.set(pos.x, pos.y - 1.0, pos.z), 2.2, 0.4, 0.8);
    // the cut itself: a bright streak across the point struck, and on a heavy blow the dust kicked up round his feet
    this.slashMark(pos, color, heavy ? 1.5 : 1.0, heavy ? 0.18 : 0.13);
    if (heavy) this.dustPuff(new THREE.Vector3(pos.x, pos.y - 1.0, pos.z), 10, 0.6, 2.8, 0.75);
  }

  groundSlam(posIn: THREE.Vector3, scale: number, color: THREE.ColorRepresentation = '#ff4a1c') {
    const pos = posIn.clone();
    // (realistic: the ground breaks and throws up its own earth; the marks, dust and lumps by the ground's kind are
    // render/env's, from the same call. Here only the force: the qi ring, a dust-coloured shock, a few sparks, a
    // short pale flash, no orange glow over a dirt slam)
    this.ring(pos, 2.4 * scale, color, 0.45, 0.16, 0.6);
    this.ring(pos, 3.4 * scale, '#e6d9bd', 0.65, 0.06);
    HAZE.sphere(tmpV2.set(pos.x, pos.y + 0.6, pos.z), 2.2 * Math.sqrt(scale), 0.4, 1.3);
    HAZE.ring(pos, 5 * scale, 0.7, 1.2);
    this.rocks(pos, Math.round(14 * scale), 6.5 * Math.sqrt(scale), 0.11 * Math.sqrt(scale));
    this.dustPuff(pos, Math.round(14 * scale), 1.0 * scale, 3.6 * scale, 0.8, PARTICLE_FLOOR.dust ? PARTICLE_FLOOR.dust(pos.x, pos.z) : '#9a8a78');
    this.sparkBurst(new THREE.Vector3(pos.x, pos.y + 0.3, pos.z), Math.round(10 * scale), color, 8, 0.07, UP, 1.4);
    this.flash(tmpV.set(pos.x, pos.y + 1.2, pos.z), '#ffe8cc', 14 * scale, 0.16, 8 * scale);
  }

  ultimateImpact(posIn: THREE.Vector3) {
    const pos = posIn.clone();
    this.ring(pos, 2.0, '#ffffff', 0.25, 0.25, 1.0);
    this.ring(pos, 5.5, '#ff6a1c', 0.6, 0.12, 0.5);
    this.ring(pos, 7.5, '#ffb347', 0.9, 0.06);
    this.rocks(pos, 40, 10, 0.16);
    this.dustPuff(pos, 60, 2.2, 6.5, 1.2);
    this.sparkBurst(new THREE.Vector3(pos.x, pos.y + 0.4, pos.z), 110, '#ff6a1c', 13, 0.14, UP, 1.6);
    this.embers(pos, 50, '#ff8c3a', 2.5, 4, 0.08);
    this.flash(tmpV.set(pos.x, pos.y + 2, pos.z), '#ffd2a0', 120, 0.45, 18);
    this.flash(tmpV.set(pos.x, pos.y + 0.5, pos.z), '#ff5a1a', 60, 0.8, 14);
    HAZE.sphere(tmpV.set(pos.x, pos.y + 1, pos.z), 5, 0.6, 1.6);
    HAZE.ring(pos, 11, 1.0, 1.5);
    this.later(0.14, () => this.ring(pos, 9.5, '#ffd08a', 0.8, 0.05));
    this.later(0.22, () => {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        this.fireColumn(new THREE.Vector3(pos.x + Math.cos(a) * 3.6, pos.y, pos.z + Math.sin(a) * 3.6), 2.0);
      }
    });
  }

  // ---------------- tick ----------------
  /** 锁链钩: a chain shoots out from `from` to `to` and reels back in over `life` seconds */
  chain(from: THREE.Vector3, to: THREE.Vector3, life = 0.55) {
    const ch = this.chains.find((c) => c.life <= 0) ?? this.chains[0];
    ch.from.copy(from);
    ch.to.copy(to);
    ch.life = ch.max = life;
  }
  private updateChains(dt: number) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const q2 = new THREE.Quaternion();
    const dir = new THREE.Vector3();
    const p = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    for (const ch of this.chains) {
      if (ch.life <= 0) {
        ch.links.count = 0;
        ch.hook.visible = false;
        continue;
      }
      ch.life -= dt;
      const u = 1 - Math.max(0, ch.life) / ch.max;
      // out fast (first 35%), a beat at full stretch, then reeled in
      const reach = u < 0.35 ? 1 - Math.pow(1 - u / 0.35, 3) : u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
      dir.copy(ch.to).sub(ch.from);
      const full = dir.length();
      dir.normalize();
      const len = full * reach;
      const n = Math.min(ch.LINKS, Math.floor(len / 0.085));
      q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
      for (let k = 0; k < n; k++) {
        p.copy(ch.from).addScaledVector(dir, k * 0.085);
        p.y += Math.sin((k / Math.max(1, n)) * Math.PI) * 0.12 * (1 - reach); // a little slack while it flies
        q2.setFromAxisAngle(dir, k % 2 ? Math.PI / 2 : 0).multiply(q);
        m.compose(p, q2, one);
        ch.links.setMatrixAt(k, m);
      }
      ch.links.count = n;
      ch.links.instanceMatrix.needsUpdate = true;
      ch.hook.visible = reach > 0.02;
      ch.hook.position.copy(ch.from).addScaledVector(dir, len);
      ch.hook.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    }
  }

  kitArc(pos: THREE.Vector3, yaw: number, r: number, spread: number, color: THREE.ColorRepresentation, life?: number, tilt?: number, house?: string) {
    this.kit.arc(pos, yaw, r, spread, color, life, tilt, house);
    HAZE.arc(pos, yaw + Math.PI, r * 1.05, spread, Math.max(0.22, (life ?? 0.3) * 1.1), r > 3 ? 1.3 : 1, tilt ?? 0);
    // along the cut's rim, the house's own matter flies off (sparks, petals, smoke, coins, leaves...)
    const n = Math.round(4 + r * 2.2);
    for (let k = 0; k < n; k++) {
      const a = yaw + (Math.random() * 2 - 1) * spread;
      const d = r * (0.75 + Math.random() * 0.3);
      tmpV2.set(pos.x - Math.sin(a) * d, pos.y + (Math.random() - 0.3) * 0.4, pos.z - Math.cos(a) * d);
      tmpV.set(-Math.sin(a), 0.25, -Math.cos(a));
      this.accent(house, tmpV2, tmpV, color, 1);
    }
  }
  kitBeam(from: THREE.Vector3, to: THREE.Vector3, w: number, color: THREE.ColorRepresentation, life?: number, house?: string) {
    this.kit.beam(from, to, w, color, life, house);
    if (lookOf(house).beam === 'lightning') this.bolt(from, to, '#d6e4ff', Math.max(0.05, w * 0.06), 0.24, 2);
    HAZE.tube(from, to, Math.max(0.5, w * 0.8), Math.max(0.25, (life ?? 0.3) * 1.2), 1);
    const L = from.distanceTo(to), n = Math.min(16, Math.round(3 + L * 0.8));
    tmpV.copy(to).sub(from).normalize();
    const dir = tmpV.clone();
    // a thrust runs away from the camera, so its strip is seen nearly end on: rings standing across the line, thrown
    // one after another outward, are what shows it from behind
    for (let k = 0; k < 3; k++) {
      const at = from.clone().lerp(to, 0.22 + k * 0.3);
      this.later(k * 0.04, () => this.ring(at, Math.max(0.7, w * 0.6) * (1 + k * 0.15), color, 0.3, 0.09, 0, dir)); // (thin crests; the air does the rest)
    }
    for (let k = 0; k < n; k++) {
      tmpV2.copy(from).lerp(to, Math.random());
      this.accent(house, tmpV2, dir, color, 0.8);
    }
  }
  kitSigil(pos: THREE.Vector3, r: number, color: THREE.ColorRepresentation, life?: number, spin?: number, house?: string) {
    this.kit.sigil(pos, r, color, life, spin, house);
    HAZE.ring(pos, r * 1.1, 0.6, 0.7);
    const n = Math.round(6 + r * 3);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, d = r * Math.sqrt(Math.random());
      tmpV2.set(pos.x + Math.cos(a) * d, pos.y + 0.1, pos.z + Math.sin(a) * d);
      this.accent(house, tmpV2, UP, color, 0.9);
    }
  }
  /** one fleck of a house's matter at p, thrown along dir: what makes a 狂刃 cut throw stone chips and a 琴师 note
   * scatter cyan motes, a 毒宗 cloud drip green, a 交易员 swing flick gold coins */
  private accent(house: string | undefined, p: THREE.Vector3, dir: THREE.Vector3, color: THREE.ColorRepresentation, k: number) {
    const rnd = (a: number) => (Math.random() * 2 - 1) * a;
    const v = tmpV3.set(dir.x * 3 + rnd(1.2), dir.y * 3 + 1 + Math.random() * 1.5, dir.z * 3 + rnd(1.2)).multiplyScalar(k);
    switch (house) {
      case 'kuangren': // stone chips and red embers
        this.sparks.emit(p, v.multiplyScalar(1.4), Math.random() < 0.5 ? '#ff5a1f' : '#ffb347', 0.15, 0.45, { drag: 2.5, gravity: 14 });
        break;
      case 'fanyin': // golden motes rising like petals
        this.sparks.emit(p, v.set(rnd(0.6), 1.2 + Math.random(), rnd(0.6)), Math.random() < 0.5 ? '#ffe9a3' : '#f6c453', 0.17, 0.9, { drag: 1.5, gravity: -0.5 });
        break;
      case 'yingren': // violet shadow wisps that hang and fade
      case 'shuangdao':
        this.sparks.emit(p, v.multiplyScalar(0.5), house === 'yingren' ? '#a78bfa' : '#f87171', 0.22, 0.6, { drag: 4, gravity: -0.4 });
        break;
      case 'tianzi': // gold sparks and a little imperial red
        this.sparks.emit(p, v.multiplyScalar(1.3), Math.random() < 0.7 ? '#ffd76a' : '#ff5a5a', 0.14, 0.5, { drag: 3, gravity: 6 });
        break;
      case 'jiaoyi': // flicked coins: gold, falling
        this.sparks.emit(p, v.set(rnd(2), 3 + Math.random() * 2, rnd(2)), '#ffd24a', 0.2, 0.8, { drag: 1, gravity: 12 });
        break;
      case 'dixian': // leaves drifting down
        this.sparks.emit(p, v.set(rnd(1.5), 1 + Math.random(), rnd(1.5)), Math.random() < 0.6 ? '#86efac' : '#facc15', 0.2, 1.1, { drag: 2.2, gravity: 1.2 });
        break;
      case 'jianke': // white glints of sword light, fast
        this.sparks.emit(p, v.multiplyScalar(2), Math.random() < 0.6 ? '#ffffff' : '#bfe3ff', 0.12, 0.3, { drag: 5, gravity: 0 });
        break;
      case 'qiangwang': // long streaks along the thrust
        this.sparks.emit(p, v.set(dir.x * 9 + rnd(0.6), 0.3, dir.z * 9 + rnd(0.6)), '#fde68a', 0.13, 0.28, { drag: 6, gravity: 0 });
        break;
      case 'quanshi': // dust kicked up by the blow
        this.sparks.emit(p, v.multiplyScalar(0.8), '#e7d3b0', 0.3, 0.6, { drag: 3.5, gravity: 1 });
        break;
      case 'fushi': // burning paper flecks, yellow and red
        this.sparks.emit(p, v.set(rnd(1.4), 1.5 + Math.random() * 1.5, rnd(1.4)), Math.random() < 0.6 ? '#fde047' : '#ef4444', 0.18, 0.9, { drag: 2, gravity: -0.6 });
        break;
      case 'qinshi': // cyan motes on the sound wave
        this.sparks.emit(p, v.multiplyScalar(0.9), Math.random() < 0.5 ? '#67e8f9' : '#e0f2fe', 0.16, 0.7, { drag: 3, gravity: -0.3 });
        break;
      case 'yushou': // fur and dust from the claws
        this.sparks.emit(p, v.multiplyScalar(1.1), Math.random() < 0.5 ? '#d6b48a' : '#fca5a5', 0.16, 0.45, { drag: 3, gravity: 8 });
        break;
      case 'duzong': // green venom dripping
        this.sparks.emit(p, v.set(rnd(0.8), 0.6 + Math.random(), rnd(0.8)), Math.random() < 0.6 ? '#4ade80' : '#a3e635', 0.19, 0.9, { drag: 2, gravity: 5 });
        break;
      case 'gongshou':
      case 'anqi': // bright sparks off the point
        this.sparks.emit(p, v.multiplyScalar(1.6), Math.random() < 0.5 ? '#fff7d6' : color, 0.12, 0.3, { drag: 5, gravity: 4 });
        break;
      case 'qizong': // soft blue qi puffs
        this.sparks.emit(p, v.multiplyScalar(0.6), Math.random() < 0.5 ? '#93c5fd' : '#e0f2fe', 0.3, 0.8, { drag: 3, gravity: -0.6 });
        break;
      case 'jiguan': // hot metal sparks
        this.sparks.emit(p, v.multiplyScalar(1.8), Math.random() < 0.6 ? '#fdba74' : '#fff7ed', 0.11, 0.4, { drag: 3, gravity: 14 });
        break;
      default:
        this.sparks.emit(p, v, color, 0.14, 0.45, { drag: 3, gravity: 4 });
    }
  }

  update(dt: number) {
    this.time += dt;
    this.kit.update(dt);
    this.bolts.cam.copy(this.kit.cam);
    this.bolts.update(dt);
    this.strokes.cam.copy(this.kit.cam);
    this.strokes.uni.uDay.value = WATER_U.uDay.value;
    this.strokes.update(dt);
    this.motesFx.update(dt);
    this.flames.update(dt);
    this.show.update(dt, this.time);
    for (const t of this.tracers)
      if (t.life > 0) {
        t.life -= dt;
        (t.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t.life / 0.3);
        t.m.scale.x = t.m.scale.z = 1 + (0.3 - t.life) * 4;
        if (t.life <= 0) t.m.visible = false;
      }
    this.monk.update(dt);
    this.emperor.update(dt, this.time);
    this.updateChains(dt);
    if (this.timers.length) {
      const due: (() => void)[] = [];
      this.timers = this.timers.filter((x) => {
        x.t -= dt;
        if (x.t <= 0) {
          due.push(x.fn);
          return false;
        }
        return true;
      });
      due.forEach((f) => f());
    }
    for (const s of this.spikes) {
      if (!s.active) continue;
      s.t += dt;
      // shoots up in a tenth of a second, stands, then sinks back into the ground going clear
      const up = Math.min(1, s.t / 0.1), e = 1 - (1 - up) * (1 - up) * (1 - up);
      const end = Math.max(0, (s.t - (s.life - 0.35)) / 0.35);
      s.m.scale.set(s.w, Math.max(0.01, s.h * e * (1 - end * 0.5)), s.w);
      s.m.position.y = s.base - 0.05 - end * s.h * 0.6;
      (s.m.material as THREE.MeshStandardMaterial).opacity = 0.9 * (1 - end);
      if (s.t >= s.life) {
        s.active = false;
        s.m.visible = false;
      }
    }
    for (const c of this.icicles) {
      if (!c.active) continue;
      c.t += dt;
      const u = Math.min(1, c.t / c.dur);
      c.m.position.lerpVectors(c.from, c.to, u * u).setY(c.from.y + (c.to.y - c.from.y) * u * u + 0.9 * Math.max(0.8, c.r * 0.6));
      if (u >= 1) {
        c.active = false;
        c.m.visible = false;
        this.iceSpikes(c.to, Math.max(0.8, c.r * 0.7), 7, 0.9);
        this.sparkBurst(tmpV2.set(c.to.x, c.to.y + 0.5, c.to.z), 22, '#f0fbff', 7, 0.12, UP, 1.4);
      }
    }
    for (const m of this.meteors) {
      if (!m.active) continue;
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      m.mesh.position.lerpVectors(m.from, m.to, k);
      m.mesh.position.y += Math.sin(k * Math.PI) * m.arc;
      m.mesh.rotation.x += dt * 7;
      m.mesh.rotation.z += dt * 5;
      // fiery trail
      tmpV.set((Math.random() - 0.5) * 1.5, Math.random() * 1.5, (Math.random() - 0.5) * 1.5);
      this.sparks.emit(m.mesh.position, tmpV, Math.random() < 0.4 ? '#ffe2a8' : '#ff5a14', 0.45 * m.mesh.scale.x, 0.5, { drag: 1.5, gravity: -1 });
      this.dust.emit(m.mesh.position, tmpV.set(0, 0.5, 0), '#2b1f1a', 1.4 * m.mesh.scale.x, 1.2, { drag: 1, gravity: -0.5, grow: 2 });
      if (k >= 1) {
        m.active = false;
        m.mesh.visible = false;
        m.onImpact?.();
      }
    }
    for (const m of this.marks) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.life <= 0) {
        m.active = false;
        m.sprite.visible = false;
        continue;
      }
      const t = 1 - m.life / m.maxLife;
      const w = m.scale * (1.2 + 1.4 * easeOutCubic(Math.min(1, t * 3)));
      m.sprite.scale.set(w * 1.6, w * 0.32 * (1 - t * 0.6) * (m.thin ?? 1), 1);
      (m.sprite.material as THREE.SpriteMaterial).opacity = 1 - t * t;
    }
    this.sparks.update(dt);
    this.dust.update(dt);
    this.debris.update(dt);

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.mat.uniforms.uProgress.value = 0.08 + 0.85 * easeOutQuart(t);
      r.mat.uniforms.uOpacity.value = 1 - t * t;
      r.mat.uniforms.uTime.value = this.time;
    }

    for (const d of this.decals) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.group.visible = false;
        continue;
      }
      const t = 1 - d.life / d.maxLife;
      d.scorchMat.opacity = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
      d.glowMat.opacity = Math.max(0, 1 - t * 1.8) * (0.85 + 0.15 * Math.sin(this.time * 30));
      const grow = 0.6 + 0.4 * easeOutCubic(Math.min(1, t * 6));
      d.group.children.forEach((c) => c.scale.setScalar(grow));
    }

    for (const d of this.quips) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.sprite.visible = false;
        continue;
      }
      const t = 1 - d.life / d.maxLife;
      d.sprite.position.addScaledVector(d.vel, dt);
      const s = d.baseScale * (t < 0.08 ? 0.6 + (t / 0.08) * 0.4 : 1);
      d.sprite.scale.set(s * 8, s, 1);
      (d.sprite.material as THREE.SpriteMaterial).opacity = t > 0.8 ? 1 - (t - 0.8) / 0.2 : 1;
    }
    for (const d of this.dmg) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        d.sprite.visible = false;
        continue;
      }
      const t = 1 - d.life / d.maxLife;
      d.vel.y -= 3.2 * dt;
      d.sprite.position.addScaledVector(d.vel, dt);
      const pop = t < 0.12 ? 1 + (1 - t / 0.12) * 0.6 : 1;
      const s = d.baseScale * pop;
      d.sprite.scale.set(s * 2.6, s, 1);
      (d.sprite.material as THREE.SpriteMaterial).opacity = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
    }

    for (const l of this.lights) {
      if (l.life <= 0) {
        l.light.intensity = 0;
        continue;
      }
      l.life -= dt;
      const t = Math.max(0, l.life / l.maxLife);
      l.light.intensity = l.peak * t * t;
    }

    for (const sl of this.slots) {
      if (sl.vLife > 0) {
        sl.vLife -= dt;
        const t = 1 - sl.vLife / Math.max(0.001, sl.vMax);
        sl.vortex.mat.uniforms.uOpacity.value = 0.85 * Math.min(1, t * 8) * Math.min(1, sl.vLife / 0.2);
        sl.vortex.mat.uniforms.uTime.value = this.time;
        sl.vortex.outer.rotation.y -= dt * 11;
        sl.vortex.inner.rotation.y -= dt * 15;
        if (sl.vLife <= 0) sl.vortex.group.visible = false;
      }
      if (sl.pLife > 0) {
        sl.pLife -= dt;
        const t = 1 - sl.pLife / Math.max(0.001, sl.pMax);
        sl.pillar.mat.uniforms.uOpacity.value = Math.min(1, t * 8) * Math.min(1, sl.pLife / 0.35) * 0.9;
        sl.pillar.mat.uniforms.uTime.value = this.time;
        const g = 0.6 + 0.4 * easeOutCubic(Math.min(1, t * 4));
        sl.pillar.group.scale.set(g, 1, g);
        if (sl.pLife <= 0) sl.pillar.group.visible = false;
      }
    }

    for (const tr of this.trails) {
      // trails are advanced by their owner (needs blade positions)
      void tr;
    }
  }

  get activeCount() {
    let n = this.sparks.active + this.dust.active + this.debris.active;
    for (const r of this.rings) if (r.active) n++;
    for (const d of this.decals) if (d.active) n++;
    for (const d of this.dmg) if (d.active) n++;
    for (const m of this.marks) if (m.active) n++;
    for (const m of this.meteors) if (m.active) n++;
    for (const t of this.trails) n += t.count > 0 ? 1 : 0;
    for (const sl of this.slots) n += (sl.vLife > 0 ? 1 : 0) + (sl.pLife > 0 ? 1 : 0);
    return n;
  }

  dispose() {
    this.root.traverse((o: any) => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material) {
        const m = Array.isArray(o.material) ? o.material : [o.material];
        m.forEach((x: any) => {
          x.map?.dispose?.();
          x.dispose?.();
        });
      }
    });
  }
}
