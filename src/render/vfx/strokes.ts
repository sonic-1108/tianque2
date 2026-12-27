// 笔势 (owner: every move its own look): lines drawn through the air by a move, each in its own manner: a blade's
// white-hot edge, a brush's ink, a gust's faint streaks, a plucked string, a chain's links, a vine, a rope, smoke,
// blood, water, shadow, sand. A stroke follows a path (an arc in any plane, a line, a corkscrew, a spiral, a circle,
// a tendril rising, a zigzag, given points); its head runs along it over `sweep` seconds and only `tail` of it shows
// behind the head, so a cut flashes across and is gone while a written stroke stays. Ribbons turned to the camera (or
// lying flat on the ground), rebuilt on the CPU each frame into two dynamic geometries: one of added light, one of
// things with ordinary blending. One draw each for every stroke on screen.
import * as THREE from 'three';
import { STROKE_GLOWS, STROKE_STYLES, type StrokeOpts, type StrokePath, type StrokeStyle } from '../../game/lookTypes';

const MAX = 160;
const PTS = 72; // points of the path
const SAMP = 44; // samples of what shows
interface Stroke {
  live: boolean;
  t: number;
  style: number;
  glow: boolean;
  pts: THREE.Vector3[];
  cum: number[];
  n: number;
  len: number;
  o: Required<Pick<StrokeOpts, 'w' | 'life' | 'sweep' | 'tail' | 'delay' | 'taper' | 'a' | 'vib' | 'grow'>> & { flat: boolean };
  color: THREE.Color;
  seed: number;
}

const VERT = /* glsl */ `
  attribute vec2 aUV;   // x: 0 at the tail .. 1 at the head; y: -1..1 across
  attribute vec2 aD;    // x: metres along the whole path; y: style
  attribute vec4 aCol;
  varying vec2 vUV;
  varying vec2 vD;
  varying vec4 vCol;
  void main() {
    vUV = aUV;
    vD = aD;
    vCol = aCol;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG = (glow: boolean) => /* glsl */ `
  uniform float uTime;
  uniform float uDay;
  varying vec2 vUV;
  varying vec2 vD;
  varying vec4 vCol;
  float h1(float n) { return fract(sin(n) * 43758.5453); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
  float n2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    float u = vUV.x, v = abs(vUV.y), d = vD.x;
    int s = int(vD.y + 0.5);
    float a = 0.0;
    vec3 c = vCol.rgb;
    ${glow ? `
    float pixel = min(.25, fwidth(vUV.y) * .65);
    if (s == 0) { // blade: a white-hot edge, a breath of colour round it, streaked along the cut
      float core = 1.0 - smoothstep(.025, .18 + pixel, v);
      float echo = 1.0 - smoothstep(.01, .065 + pixel, abs(vUV.y - .42 - .08 * sin(d * 3. + uTime * 5.)));
      float halo = pow(max(0., 1. - v), 2.2) * .52;
      float sweep = smoothstep(.48, .97, u);
      a = (core + halo + echo * .28) * smoothstep(0., .5, u) * (.7 + .3 * sweep);
      c = mix(c, vec3(1.), core * (.57 + .32 * sweep));
    } else if (s == 1 || s == 7) { // gold / jade: a fine line in its colour with a soft glow, shimmering
      float core = 1.0 - smoothstep(0.0, 0.34, v);
      float halo = pow(1.0 - v, 2.0) * 0.45;
      a = (core * 0.9 + halo) * (0.85 + 0.15 * sin(d * 9.0 - uTime * 14.0)) * smoothstep(0.0, 0.4, u);
      c = mix(c, vec3(1.0, 0.97, 0.88), core * (s == 1 ? 0.3 : 0.1));
    } else if (s == 2) { // qi: a soft pale band, more air than light
      a = pow(1.0 - v * v, 1.6) * 0.34 * (0.6 + 0.4 * n2(vec2(d * 1.6 - uTime * 2.0, vUV.y * 1.5))) * smoothstep(0.0, 0.5, u);
      c = mix(c, vec3(1.0), 0.35);
    } else if (s == 3) { // wind: faint torn streaks
      float st = smoothstep(0.35, 0.85, n2(vec2(d * 1.3 - uTime * 5.0, vUV.y * 7.0)));
      a = (1.0 - v * v) * 0.26 * st * smoothstep(0.0, 0.5, u);
      c = mix(c, vec3(0.95), 0.6);
    } else if (s == 4) { // string: one taut bright thread
      float core = 1.0 - smoothstep(0.0, 0.35, v);
      a = core + pow(1.0 - v, 4.0) * 0.25;
      c = mix(c, vec3(1.0), core * 0.6);
    } else if (s == 5) { // frost: pale, cold, glinting
      float core = 1.0 - smoothstep(0.0, 0.45, v);
      // Crystal highlights stay anchored to the ice while their glints travel through it.
      float cell = floor(d * 10.);
      float flash = max(0., sin(uTime * 11. - cell * .65 + h1(cell) * 4.));
      float glint = (1. - smoothstep(.02, .18 + pixel, abs(fract(d * 10.) - .5))) * pow(flash, 6.) * (1. - v);
      a = (core * 0.55 + pow(1.0 - v, 2.0) * 0.25 + glint) * smoothstep(0.0, 0.4, u);
      c = mix(c, vec3(0.92, 0.98, 1.0), 0.5 + glint * 0.5);
    } else if (s == 6) { // spirit: a dim soul-light, wavering
      a = pow(1.0 - v, 1.8) * 0.45 * (0.55 + 0.45 * n2(vec2(d * 2.5 - uTime * 3.0, vUV.y * 2.0))) * smoothstep(0.0, 0.5, u);
    } else { // ember: a line of fire, flickering, white at the core
      float core = 1.0 - smoothstep(0.0, 0.35, v);
      float fl = n2(vec2(d * 4. - uTime * 9., vUV.y * 2.));
      float tongues = 1. - smoothstep(.07, .34 + fl * .66, v);
      a = (core * .75 + tongues * .63) * (.55 + .45 * fl) * smoothstep(.0, .42, u);
      c = mix(c, vec3(1., .53, .095), tongues * .43);
      c = mix(c, vec3(1., .91, .65), core * .75);
    }
    a *= vCol.a;
    if (a < 0.004) discard;
    // the white-hot ones burn bright; the coloured ones keep their colour (added light on a bright field goes white)
    bool hot = s == 0 || s == 4 || s == 5;
    #ifdef UNDER
    // the same shape laid under the glow with ordinary blending, so it still shows on snow or a sunlit field
    gl_FragColor = vec4((hot ? mix(vCol.rgb, c, 0.5) : vCol.rgb * 0.85) * mix(0.55, 1.0, uDay), min(1.0, a) * (hot ? 0.28 : 0.5));
    #else
    gl_FragColor = vec4(c * (hot ? 1.6 : 1.0), a * (hot ? 1.0 : 0.8));
    #endif
    ` : `
    if (s == 9) { // ink: a brush's stroke, wet at the start, breaking dry toward its end
      float dry = n2(vec2(d * 2.2, vUV.y * 11.0));
      a = (1.0 - smoothstep(0.62, 1.0, v)) * step((1.0 - u) * 0.55 + v * 0.25, dry + 0.18) * 0.92;
      c *= 0.75 + 0.25 * dry;
    } else if (s == 10) { // smoke: a soft rolling band
      a = (1.0 - v * v) * 0.42 * (0.45 + 0.55 * n2(vec2(d * 1.1 - uTime * 0.8, vUV.y * 1.8))) * smoothstep(0.0, 0.45, u);
    } else if (s == 11) { // blood: dark, wet, ragged at the edges
      float rag = n2(vec2(d * 6.0, vUV.y * 3.0));
      a = smoothstep(1.0, 0.55 + rag * 0.3, v) * 0.88 * smoothstep(0.0, 0.3, u);
      c *= 0.65 + 0.45 * (1.0 - v);
    } else if (s == 12) { // vine: a living stem, rounded, darker at its sides, ringed with nodes
      a = smoothstep(1.0, 0.78, v);
      float node = smoothstep(0.85, 1.0, sin(d * 5.0) * 0.5 + 0.5);
      c *= (0.5 + 0.5 * (1.0 - v * v)) * (1.0 - node * 0.35) * (0.85 + 0.3 * n2(vec2(d * 8.0, vUV.y * 2.0)));
    } else if (s == 13) { // chain: iron links, one seen through, the next edge on
      float L = 0.17, x = fract(d / L);
      float odd = mod(floor(d / L), 2.0);
      float ring = smoothstep(0.24, 0.08, abs(length(vec2((x - 0.5) * 2.1, vUV.y)) - 0.72));
      float bar = smoothstep(0.42, 0.28, v) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.88, x);
      a = mix(ring, bar, odd);
      float hi = pow(max(0.0, 1.0 - v), 3.0);
      c = mix(vec3(0.17, 0.18, 0.2), vec3(0.78, 0.8, 0.84), hi * 0.8) * (0.8 + c * 0.25);
    } else if (s == 14) { // water: clear, its edges foaming
      float foam = smoothstep(0.62, 0.95, v) * (0.4 + 0.6 * n2(vec2(d * 7.0 - uTime * 6.0, vUV.y * 4.0)));
      a = ((1.0 - v * v) * 0.32 + foam * 0.55) * smoothstep(0.0, 0.3, u);
      c = mix(c, vec3(0.95, 0.98, 1.0), foam);
    } else if (s == 15) { // shadow: a dark wisp
      a = pow(1.0 - v, 1.5) * 0.7 * (0.5 + 0.5 * n2(vec2(d * 2.0 - uTime * 2.0, vUV.y * 2.0))) * smoothstep(0.0, 0.4, u);
    } else if (s == 16) { // sand: a stream of grains
      float g = step(0.55, h2(vec2(floor(d * 40.0), floor(vUV.y * 6.0 + uTime * 9.0))));
      a = (1.0 - v * v) * (0.25 + 0.6 * g) * smoothstep(0.0, 0.4, u);
      c *= 0.8 + 0.3 * g;
    } else if (s == 17) { // rope: twisted hemp
      float tw = 0.5 + 0.5 * sin(d * 34.0 + vUV.y * 3.2);
      a = smoothstep(1.0, 0.7, v);
      c *= (0.55 + 0.45 * tw) * (0.7 + 0.3 * (1.0 - v));
    } else { // paint: a plain solid band in its colour (a bar of a chart, a banner, a scroll)
      a = smoothstep(1.0, 0.78, v) * (0.88 + 0.12 * n2(vec2(d * 3.0, vUV.y * 4.0)));
      c *= 0.82 + 0.18 * (1.0 - v);
    }
    c *= mix(0.4, 1.0, uDay);
    a *= vCol.a;
    if (a < 0.01) discard;
    gl_FragColor = vec4(c, a);
    `}
  }`;

class Batch {
  mesh: THREE.Mesh;
  pos: Float32Array;
  uv: Float32Array;
  d: Float32Array;
  col: Float32Array;
  geo: THREE.BufferGeometry;
  n = 0;
  max: number;
  constructor(glow: boolean, uni: Record<string, THREE.IUniform>) {
    const verts = (this.max = MAX * SAMP * 2);
    this.pos = new Float32Array(verts * 3);
    this.uv = new Float32Array(verts * 2);
    this.d = new Float32Array(verts * 2);
    this.col = new Float32Array(verts * 4);
    this.geo = new THREE.BufferGeometry();
    const dyn = (a: Float32Array, k: number) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', dyn(this.pos, 3));
    this.geo.setAttribute('aUV', dyn(this.uv, 2));
    this.geo.setAttribute('aD', dyn(this.d, 2));
    this.geo.setAttribute('aCol', dyn(this.col, 4));
    this.geo.setIndex(new THREE.BufferAttribute(new Uint32Array(verts * 3), 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.ShaderMaterial({
        uniforms: uni,
        vertexShader: VERT,
        fragmentShader: FRAG(glow),
        transparent: true,
        depthWrite: false,
        blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: glow ? false : true,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glow ? 31 : 14;
    if (glow) {
      const under = new THREE.Mesh(
        this.geo,
        new THREE.ShaderMaterial({ uniforms: uni, vertexShader: VERT, fragmentShader: FRAG(true), defines: { UNDER: 1 }, transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide }),
      );
      under.frustumCulled = false;
      under.renderOrder = 13;
      this.mesh.add(under);
    }
  }
  /** idx count written */
  ni = 0;
  begin() {
    this.n = 0;
    this.ni = 0;
  }
  vert(x: number, y: number, z: number, u: number, v: number, dist: number, style: number, r: number, g: number, b: number, a: number) {
    const i = this.n++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = v;
    this.d[i * 2] = dist;
    this.d[i * 2 + 1] = style;
    this.col[i * 4] = r;
    this.col[i * 4 + 1] = g;
    this.col[i * 4 + 2] = b;
    this.col[i * 4 + 3] = a;
    return i;
  }
  quad(i0: number) {
    const idx = this.geo.index!.array as Uint32Array;
    idx[this.ni++] = i0;
    idx[this.ni++] = i0 + 1;
    idx[this.ni++] = i0 + 2;
    idx[this.ni++] = i0 + 2;
    idx[this.ni++] = i0 + 1;
    idx[this.ni++] = i0 + 3;
  }
  end() {
    this.geo.setDrawRange(0, this.ni);
    this.mesh.visible = this.ni > 0;
    if (!this.ni) return;
    // Only upload the part touched by live strokes, not the 160-stroke reserve.
    for (const k of ['position', 'aUV', 'aD', 'aCol']) {
      const attr = this.geo.attributes[k] as THREE.BufferAttribute;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.n * attr.itemSize);
      attr.needsUpdate = true;
    }
    const idx = this.geo.index!;
    idx.clearUpdateRanges();
    idx.addUpdateRange(0, this.ni);
    idx.needsUpdate = true;
  }
}

const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tT = new THREE.Vector3(), tS = new THREE.Vector3(), tC = new THREE.Vector3(), tP = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (a: number[] | undefined, out = new THREE.Vector3()) => (a ? out.set(a[0], a[1], a[2]) : out.set(0, 0, 0));

export class Strokes {
  root = new THREE.Group();
  cam = new THREE.Vector3(0, 40, 0);
  private list: Stroke[] = [];
  private glow: Batch;
  private thing: Batch;
  private time = 0;
  readonly uni = { uTime: { value: 0 }, uDay: { value: 1 } };
  constructor() {
    this.glow = new Batch(true, this.uni);
    this.thing = new Batch(false, this.uni);
    this.root.add(this.glow.mesh, this.thing.mesh);
    for (let i = 0; i < MAX; i++)
      this.list.push({
        live: false,
        t: 0,
        style: 0,
        glow: true,
        pts: Array.from({ length: PTS }, () => new THREE.Vector3()),
        cum: new Array(PTS).fill(0),
        n: 0,
        len: 0,
        o: { w: 0.1, life: 0.3, sweep: 0.1, tail: 0.5, delay: 0, taper: 1, a: 1, vib: 0, grow: 0, flat: false },
        color: new THREE.Color(),
        seed: 0,
      });
  }

  draw(style: StrokeStyle, path: StrokePath, o: StrokeOpts = {}) {
    const s = this.list.find((x) => !x.live) ?? this.list.reduce((a, c) => (a.t / a.o.life > c.t / c.o.life ? a : c));
    const id = Math.max(0, STROKE_STYLES.indexOf(style));
    s.style = id;
    s.glow = id < STROKE_GLOWS;
    s.t = 0;
    s.seed = Math.random() * 100;
    s.o.w = o.w ?? 0.12;
    s.o.life = Math.max(0.05, o.life ?? 0.35);
    s.o.sweep = o.sweep ?? 0.1;
    s.o.tail = o.tail ?? 1;
    s.o.delay = o.delay ?? 0;
    s.o.taper = o.taper ?? (id === 0 ? 1 : id >= STROKE_GLOWS && id <= 9 ? 2 : 0);
    s.o.a = o.a ?? 1;
    s.o.vib = o.vib ?? 0;
    s.o.grow = o.grow ?? 0;
    s.o.flat = !!o.flat;
    s.color.set(o.color ?? DEFAULT_COLOR[style] ?? '#ffffff');
    s.n = buildPath(path, s.pts);
    if (s.n < 2) return;
    s.cum[0] = 0;
    for (let i = 1; i < s.n; i++) s.cum[i] = s.cum[i - 1] + s.pts[i].distanceTo(s.pts[i - 1]);
    s.len = s.cum[s.n - 1] || 1e-3;
    s.live = true;
  }

  /** where along the path (0..1 of its length) */
  private at(s: Stroke, f: number, out: THREE.Vector3, tan: THREE.Vector3, i: number) {
    const L = f * s.len;
    while (i < s.n - 1 && s.cum[i] < L) i++;
    const a = s.pts[i - 1], b = s.pts[i], seg = s.cum[i] - s.cum[i - 1] || 1e-4;
    out.copy(a).lerp(b, Math.min(1, Math.max(0, (L - s.cum[i - 1]) / seg)));
    tan.copy(b).sub(a);
    if (tan.lengthSq() < 1e-10) tan.set(1, 0, 0);
    tan.normalize();
    return i;
  }

  update(dt: number) {
    this.time += dt;
    this.uni.uTime.value = this.time;
    this.glow.begin();
    this.thing.begin();
    for (const s of this.list) {
      if (!s.live) continue;
      s.t += dt;
      const t = s.t - s.o.delay;
      if (t >= s.o.life) {
        s.live = false;
        continue;
      }
      if (t < 0) continue;
      const B = s.glow ? this.glow : this.thing;
      if (B.n + SAMP * 2 > B.max) continue;
      const k = t / s.o.life;
      // the head runs along (eased out), the tail follows `tail` behind it, and once the head is home the tail
      // closes on it; the whole fades in its last third
      const sw = s.o.sweep > 0 ? Math.min(1, t / s.o.sweep) : 1;
      const head = 1 - (1 - sw) * (1 - sw);
      let tail = s.o.tail >= 1 ? 0 : Math.max(0, head - s.o.tail);
      if (s.o.tail < 1 && sw >= 1) tail = Math.min(head - 0.02, tail + ((t - s.o.sweep) / Math.max(0.01, s.o.life - s.o.sweep)) * (head - tail));
      const fade = Math.min(1, t / 0.03) * (1 - Math.max(0, (k - 0.6) / 0.4) ** 1.5);
      const span = head - tail;
      if (span <= 0.001) continue;
      const m = Math.max(2, Math.min(SAMP, Math.ceil(span * s.n * 0.9) + 2));
      const r = s.color.r, g = s.color.g, b = s.color.b;
      const w0 = s.o.w * (1 + s.o.grow * k);
      let first = -1, segment = 1;
      for (let j = 0; j < m; j++) {
        const q = j / (m - 1); // 0 tail .. 1 head
        const f = tail + span * q;
        segment = this.at(s, f, tP, tT, segment);
        if (s.o.vib > 0) {
          // a plucked string: a standing wave dying away
          const amp = s.o.vib * Math.sin(Math.PI * f * 3) * Math.sin(this.time * 70 + s.seed) * Math.max(0, 1 - k * 1.4);
          tS.crossVectors(tT, UP);
          if (tS.lengthSq() < 1e-6) tS.set(1, 0, 0);
          tP.addScaledVector(tS.normalize(), amp);
        }
        // across: turned to the camera, or flat on the ground
        if (s.o.flat) tS.crossVectors(tT, UP);
        else tS.crossVectors(tT, tC.copy(this.cam).sub(tP));
        if (tS.lengthSq() < 1e-8) tS.set(0, 1, 0);
        const prof =
          s.o.taper === 1 ? 0.25 + 0.75 * Math.sin(Math.min(1, q * 1.15) * Math.PI * 0.5) * (q > 0.92 ? 1 - (q - 0.92) * 6 : 1)
          : s.o.taper === 2 ? Math.max(0.15, 1 - f * 0.75) * Math.min(1, f * 12 + 0.35)
          : s.o.taper === 3 ? 1
          : Math.sin(Math.PI * Math.min(1, Math.max(0, q))) * 0.85 + 0.15;
        tS.normalize().multiplyScalar(w0 * 0.5 * Math.max(0.02, prof));
        const dist = f * s.len;
        const al = s.o.a * fade;
        const i0 = B.vert(tP.x - tS.x, tP.y - tS.y, tP.z - tS.z, q, -1, dist, s.style, r, g, b, al);
        B.vert(tP.x + tS.x, tP.y + tS.y, tP.z + tS.z, q, 1, dist, s.style, r, g, b, al);
        if (first >= 0) B.quad(i0 - 2);
        first = i0;
      }
    }
    this.glow.end();
    this.thing.end();
  }
}

const DEFAULT_COLOR: Partial<Record<StrokeStyle, string>> = {
  blade: '#cfe4ff', gold: '#ffcf6a', qi: '#e8f4ff', wind: '#eef2f4', string: '#e9dcff', frost: '#cfefff', spirit: '#b79cff', jade: '#8ff0b0', ember: '#ff8a3a',
  ink: '#16120e', smoke: '#5b5650', blood: '#6e0d12', vine: '#3f5a22', chain: '#8a9099', water: '#9cc8e6', shadow: '#1b1428', sand: '#c8a874', rope: '#a88456', paint: '#c42a22',
};

/** the points of a path, at most PTS; returns how many */
function buildPath(p: StrokePath, out: THREE.Vector3[]): number {
  const N = PTS;
  switch (p.k) {
    case 'arc': {
      const c = v3(p.c, tA);
      const F = new THREE.Vector3(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
      const R = new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw));
      const roll = p.roll ?? 0;
      // pitch tips the whole plane forward / back (a cut slanting down toward the foe)
      if (p.pitch) F.applyAxisAngle(R, p.pitch);
      const S = R.clone().multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll));
      const n = 40, dir = p.dir ?? 1;
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), th = (q * 2 - 1) * p.sp * dir;
        const r = p.r + ((p.r1 ?? p.r) - p.r) * q;
        out[i].copy(c).addScaledVector(F, Math.cos(th) * r).addScaledVector(S, Math.sin(th) * r);
        out[i].y += (p.y1 ?? 0) * q + (p.lift ?? 0) * Math.sin(Math.PI * q);
      }
      return n;
    }
    case 'line': {
      const a = v3(p.a, tA), b = v3(p.b, tB);
      const d = b.clone().sub(a);
      const L = d.length();
      const side = p.vert ? UP.clone() : new THREE.Vector3().crossVectors(d, UP).normalize();
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      const n = p.amp ? Math.min(N, Math.max(8, Math.ceil(L * 3))) : 2;
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1);
        out[i].copy(a).addScaledVector(d, q);
        if (p.amp) out[i].addScaledVector(side, Math.sin(q * Math.PI * 2 * (p.freq ?? 1) + (p.ph ?? 0)) * p.amp * Math.sin(Math.PI * q));
      }
      return n;
    }
    case 'helix': {
      const a = v3(p.a, tA), b = v3(p.b, tB);
      const d = b.clone().sub(a), L = d.length() || 1, dn = d.clone().divideScalar(L);
      const s1 = new THREE.Vector3().crossVectors(dn, Math.abs(dn.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
      const s2 = new THREE.Vector3().crossVectors(dn, s1).normalize();
      const n = Math.min(N, Math.max(16, Math.ceil(p.turns * 14)));
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), th = q * p.turns * Math.PI * 2 + (p.ph ?? 0);
        const rr = p.r * Math.min(1, q * 4, (1 - q) * 4 + 0.25);
        out[i].copy(a).addScaledVector(d, q).addScaledVector(s1, Math.cos(th) * rr).addScaledVector(s2, Math.sin(th) * rr);
      }
      return n;
    }
    case 'spiral': {
      const c = v3(p.c, tA);
      const n = Math.min(N, Math.max(24, Math.ceil(p.turns * (16 + Math.max(p.r0, p.r1) * 6))));
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), th = q * p.turns * Math.PI * 2 + (p.ph ?? 0), r = p.r0 + (p.r1 - p.r0) * q;
        out[i].set(c.x + Math.cos(th) * r, c.y + p.h0 + (p.h1 - p.h0) * q, c.z + Math.sin(th) * r);
      }
      return n;
    }
    case 'circle': {
      const c = v3(p.c, tA);
      const part = p.part ?? 1, n = Math.max(8, Math.min(N, Math.ceil(48 * part) + 1));
      for (let i = 0; i < n; i++) {
        const th = (i / (n - 1)) * part * Math.PI * 2 + (p.ph ?? 0);
        out[i].set(c.x + Math.cos(th) * p.r, c.y, c.z + Math.sin(th) * p.r);
      }
      return n;
    }
    case 'rise': {
      const a = v3(p.a, tA);
      const [lx, lz] = p.lean ?? [0, 0];
      const n = 24;
      const cs = p.curl ?? 0, ph = p.ph ?? 0;
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1), e = q * q;
        out[i].set(a.x + lx * e + Math.sin(q * 7 + ph) * cs * q, a.y + p.h * q, a.z + lz * e + Math.cos(q * 6 + ph) * cs * q);
      }
      return n;
    }
    case 'zig': {
      const a = v3(p.a, tA), b = v3(p.b, tB);
      const d = b.clone().sub(a);
      const side = new THREE.Vector3().crossVectors(d, UP).normalize();
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      const n = Math.min(N, p.n + 2);
      for (let i = 0; i < n; i++) {
        const q = i / (n - 1);
        out[i].copy(a).addScaledVector(d, q);
        if (i > 0 && i < n - 1) out[i].addScaledVector(side, (i % 2 ? 1 : -1) * p.amp).y += (Math.random() - 0.5) * p.amp * 0.4;
      }
      return n;
    }
    case 'pts': {
      const n = Math.min(N, Math.floor(p.p.length / 3));
      for (let i = 0; i < n; i++) out[i].set(p.p[i * 3], p.p[i * 3 + 1], p.p[i * 3 + 2]);
      return n;
    }
  }
  return 0;
}
