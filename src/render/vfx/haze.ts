// 气浪 (owner's style: 写实武侠 like 燕云十六声): inner force shown as the air itself bending, not as coloured light.
// Shells drawn into a small offscreen map each frame (sphere: a blast in the air; torus: a shock running along the
// ground; arc: a sword's qi; tube: a palm's push or a thrust; heat: shimmer over fire), each writing how far the
// picture behind it should be pushed on screen (its view-space normal's xy at the rim, so every shell bends the
// world outward from its middle). Post.tsx's HazeEffect then shifts the finished frame by that map. Additive, so
// overlapping waves sum; cleared every frame; a few dozen pooled meshes, half resolution: cheap.
import * as THREE from 'three';

type Kind = 'sphere' | 'torus' | 'arc' | 'tube' | 'heat';
interface Shell {
  kind: Kind;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  t: number;
  life: number;
  r0: number;
  r1: number;
  /** tube / heat: length along its axis */
  len: number;
  power: number;
  live: boolean;
}

const VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec2 vUv;
  varying vec4 vClip;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
    vClip = gl_Position;
  }`;
const FRAG = /* glsl */ `
  uniform float uStr;
  uniform float uT;
  uniform float uArc;
  uniform float uHeat;
  varying vec3 vN;
  varying vec3 vV;
  varying vec2 vUv;
  varying vec4 vClip;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    // an arc keeps only its sweep, thinning to nothing at both ends
    float ends = 1.0;
    if (uArc > 0.0) {
      float a = (vUv.x - 0.5) * 6.2831853;
      if (abs(a) > uArc) discard;
      ends = smoothstep(uArc, uArc * 0.55, abs(a));
    }
    vec2 sp = vClip.xy / vClip.w;
    vec2 o;
    if (uHeat > 0.0) {
      // shimmer: the air over a fire wobbles upward
      float n1 = vnoise(sp * 22.0 + vec2(0.0, -uT * 3.5)) - 0.5;
      float n2 = vnoise(sp * 22.0 + vec2(17.0, -uT * 3.1)) - 0.5;
      float side = 1.0 - abs(vN.z) * 0.6;
      o = vec2(n1, n2) * side * smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    } else {
      // a wave: strongest along the rim, pushing outward from its middle, broken a little so it reads as air
      float rim = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), 1.4);
      float wob = 0.75 + 0.5 * vnoise(sp * 18.0 + uT * 2.0);
      o = normalize(vN.xy + 1e-4) * rim * wob;
    }
    gl_FragColor = vec4(o * uStr * ends, 0.0, 1.0);
  }`;

class Haze {
  scene = new THREE.Scene();
  rt: THREE.WebGLRenderTarget | null = null;
  private shells: Shell[] = [];
  private geo: Record<Kind, THREE.BufferGeometry>;
  private clock = 0;
  /** turned down to nothing when a scratch viewer or a test wants a clean frame */
  gain = 1;
  active = 0;

  constructor() {
    this.geo = {
      sphere: new THREE.SphereGeometry(1, 24, 16),
      torus: new THREE.TorusGeometry(1, 0.16, 10, 64).rotateX(-Math.PI / 2),
      // its u runs round the ring: a sweep keeps |angle| < uArc about +x, then the mesh is turned to the yaw
      arc: new THREE.TorusGeometry(1, 0.11, 8, 64).rotateX(-Math.PI / 2).rotateY(Math.PI),
      tube: new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      heat: new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0),
    };
    const make = (kind: Kind, n: number) => {
      for (let i = 0; i < n; i++) {
        const mat = new THREE.ShaderMaterial({
          uniforms: { uStr: { value: 0 }, uT: { value: 0 }, uArc: { value: 0 }, uHeat: { value: kind === 'heat' ? 1 : 0 } },
          vertexShader: VERT,
          fragmentShader: FRAG,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        });
        const mesh = new THREE.Mesh(this.geo[kind], mat);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.shells.push({ kind, mesh, mat, t: 0, life: 1, r0: 0, r1: 1, len: 1, power: 0, live: false });
      }
    };
    make('sphere', 12);
    make('torus', 16);
    make('arc', 12);
    make('tube', 10);
    make('heat', 8);
  }

  private take(kind: Kind): Shell | null {
    let best: Shell | null = null;
    for (const s of this.shells) {
      if (s.kind !== kind) continue;
      if (!s.live) return s;
      if (!best || s.t / s.life > best.t / best.life) best = s;
    }
    return best;
  }
  private start(s: Shell, life: number, r0: number, r1: number, power: number) {
    s.live = true;
    s.t = 0;
    s.life = Math.max(0.05, life);
    s.r0 = r0;
    s.r1 = r1;
    s.power = power;
    s.mesh.visible = true;
    s.mesh.rotation.set(0, 0, 0);
    s.mat.uniforms.uArc.value = 0;
  }

  /** a blast in the air: a ball of bent air swelling from r0 to r1 */
  sphere(p: THREE.Vector3, r1: number, life = 0.45, power = 1, r0 = 0.2) {
    const s = this.take('sphere');
    if (!s) return;
    this.start(s, life, r0, r1, power);
    s.mesh.position.copy(p);
  }
  /** a shock running out along the ground (or facing `normal`) */
  ring(p: THREE.Vector3, r1: number, life = 0.5, power = 1, normal?: THREE.Vector3, r0 = 0.3) {
    const s = this.take('torus');
    if (!s) return;
    this.start(s, life, r0, r1, power);
    s.mesh.position.copy(p);
    if (normal) s.mesh.quaternion.setFromUnitVectors(UP, tmp.copy(normal).normalize());
  }
  /** a sword's qi: a sweep of bent air (yaw like the sim's: 0 faces +z), tilted about its own facing */
  arc(p: THREE.Vector3, yaw: number, r: number, spread: number, life = 0.28, power = 1, tilt = 0) {
    const s = this.take('arc');
    if (!s) return;
    this.start(s, life, r * 0.55, r, power);
    s.mesh.position.copy(p);
    // the torus's sweep sits about +x; the sim's facing is (sin yaw, cos yaw)
    s.mesh.rotation.set(0, yaw - Math.PI / 2, 0);
    s.mesh.rotateX(tilt);
    s.mat.uniforms.uArc.value = Math.min(Math.PI, Math.max(0.2, spread));
  }
  /** a push of air from `from` to `to` (a palm, a thrust, a charge), widening as it goes */
  tube(from: THREE.Vector3, to: THREE.Vector3, w: number, life = 0.35, power = 1) {
    const s = this.take('tube');
    if (!s) return;
    const len = tmp.copy(to).sub(from).length();
    if (len < 0.05) return;
    this.start(s, life, w * 0.35, w, power);
    s.len = len;
    s.mesh.position.copy(from);
    s.mesh.lookAt(to);
  }
  /** heat over a fire: wobbling air rising */
  heat(p: THREE.Vector3, r: number, h: number, life = 1.2, power = 1) {
    const s = this.take('heat');
    if (!s) return;
    this.start(s, life, r, r, power);
    s.len = h;
    s.mesh.position.copy(p);
  }

  update(dt: number) {
    this.clock += dt;
    let n = 0;
    for (const s of this.shells) {
      if (!s.live) continue;
      s.t += dt;
      const k = s.t / s.life;
      if (k >= 1) {
        s.live = false;
        s.mesh.visible = false;
        continue;
      }
      n++;
      // waves run out fast and ease (a shock), and fade as they go; heat swells in and out
      const run = 1 - (1 - k) * (1 - k) * (1 - k);
      const r = s.r0 + (s.r1 - s.r0) * run;
      let str = 0;
      switch (s.kind) {
        case 'sphere':
          s.mesh.scale.setScalar(r);
          str = 0.014 * (1 - k) * (1 - k);
          break;
        case 'torus': {
          // the tube thickens as it spreads, so the band of bent air stays wide enough to see
          const th = 0.6 + run * 1.4;
          s.mesh.scale.set(r, th * Math.max(0.6, r * 0.18), r);
          str = 0.013 * (1 - k) * (1 - k);
          break;
        }
        case 'arc': {
          s.mesh.scale.set(r, 1 + run * 0.6, r);
          str = 0.012 * (1 - k) * (k < 0.15 ? k / 0.15 : 1);
          break;
        }
        case 'tube':
          s.mesh.scale.set(r, r, s.len * (0.35 + run * 0.65));
          str = 0.011 * (1 - k) * (1 - k);
          break;
        case 'heat':
          s.mesh.scale.set(s.r1, s.len, s.r1);
          str = 0.004 * Math.sin(Math.PI * k);
          break;
      }
      s.mat.uniforms.uStr.value = str * s.power * this.gain;
      s.mat.uniforms.uT.value = this.clock;
    }
    this.active = n;
  }

  /** draws the map; returns false when nothing is bending (the effect then reads an empty map) */
  render(gl: THREE.WebGLRenderer, camera: THREE.Camera, w: number, h: number) {
    // Post samples only while uOn is set. Do not clear a full render target
    // every frame in quiet scenes. The very first call still creates a texture.
    if (!this.active && this.rt) return false;
    const ratio = Math.min(.5, 1280 / Math.max(1, w, h));
    const W = Math.max(64, Math.round(w * ratio)), H = Math.max(64, Math.round(h * ratio));
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
    } else if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H);
    const was = gl.getRenderTarget(), wasAuto = gl.autoClear;
    gl.getClearColor(keepC);
    const keepA = gl.getClearAlpha();
    gl.setRenderTarget(this.rt);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, false, false);
    if (this.active > 0) gl.render(this.scene, camera);
    gl.setRenderTarget(was);
    gl.setClearColor(keepC, keepA);
    gl.autoClear = wasAuto;
    return this.active > 0;
  }
}
const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3();
const keepC = new THREE.Color();

export const HAZE = new Haze();
(globalThis as any).__T2_HAZE = HAZE;
