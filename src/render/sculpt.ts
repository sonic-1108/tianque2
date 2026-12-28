// Portraits in millimetres in the character's own bind frame. +Z looks forward.
// The cheek, eyelid, mouth and hair surfaces share landmarks rather than a face decal.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
type Cast = {
  kind: 'jade' | 'lotus' | 'pine' | 'iron' | 'snow';
  ink: string;
  cloth: string;
  stone: string;
  skin: string;
  variant: number;
};
const casts = new Map<string, Cast>();
function cast(files: string, kind: Cast['kind'], ink: string, cloth: string, stone: string, skin: string) {
  for (const f of files.split(' ')) casts.set(f, { kind, ink, cloth, stone, skin, variant: casts.size % 5 });
}
cast('wanderer_m', 'jade', '#16172b', '#123d4c', '#4fe7cd', '#f5c2a4');
cast('hero-jianke', 'snow', '#171928', '#254461', '#7bddfc', '#ffd1b9');
cast('hero-qiangwang comp-shimeng', 'iron', '#241a20', '#772631', '#ff8251', '#d69a78');
cast('hero-qinshi npc-lady npc-princess', 'lotus', '#231932', '#583754', '#f6adc8', '#ffceb9');
cast('npc-maid npc-zhunv comp-feiyan', 'lotus', '#13182a', '#1a575d', '#57e4c8', '#fac0ac');
cast('npc-dancer npc-tavern npc-merchantwoman', 'lotus', '#28161d', '#8c253e', '#ffc262', '#f6b295');
cast('npc-elder npc-oldman npc-doctor', 'pine', '#c9c6c0', '#353a49', '#88d7ae', '#d6a17e');
cast('npc-swordsman npc-scholar comp-mohan', 'jade', '#1b1d2b', '#30435d', '#84b9fd', '#eab598');
cast('npc-smith npc-hunter npc-farmer npc-peddler', 'iron', '#2b2021', '#39344a', '#efab46', '#c08868');
cast('wanderer-huqi', 'jade', '#16172b', '#1c3451', '#92d8fe', '#f5c2a4');
cast('wanderer-piqiu', 'jade', '#201924', '#543024', '#a5eee2', '#efb598');
cast('hero-yushou', 'lotus', '#221a1c', '#59332a', '#f9c268', '#f5ba96');
export function design(file: string) {
  const id = file.replace(/\.glb$/, '');
  if (/^wanderer-(baiyi|daopao|feiyu|hongyi|jinpao|jinzhuang|lanshan|moyi|qingjia|qingshan|yinjia)$/.test(id))
    return casts.get('wanderer_m');
  return casts.get(id);
}
const { sin, cos, exp, PI, pow, abs } = Math;
const tau = 2 * PI;
const vec = (p: Point) => new T.Vector3(...p);
const paint = (s: string) => new T.Color(s);
const smooth = (x: number, a: number, b: number) => T.MathUtils.smoothstep(x, a, b);
const bell = (v: number) => exp(-v * v);
const gold = '#efbd67',
  light = '#ffedbc';
type Colour = string | ((u: number, v: number, p: Point) => T.Color);
class Surface {
  constructor(private readonly coarse = false) {}
  pieces: T.BufferGeometry[] = [];
  grid(n: number, m: number, point: (u: number, v: number) => Point, c: Colour, flip = false) {
    if (this.coarse) {
      n = Math.max(3, Math.round(n * 0.23));
      m = Math.max(2, Math.round(m * 0.26));
    }
    const xyz: number[] = [],
      coords: number[] = [],
      rgb: number[] = [],
      idx: number[] = [];
    const solid = typeof c === 'string' ? paint(c) : null;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          v = j / m,
          p = point(u, v);
        xyz.push(...p);
        coords.push(u, v);
        const k = solid ?? (c as Exclude<Colour, string>)(u, v, p);
        rgb.push(k.r, k.g, k.b);
        if (i < n && j < m) {
          const a = j * (n + 1) + i,
            b = a + 1,
            d = a + n + 1,
            e = d + 1;
          if (flip) idx.push(a, d, b, b, d, e);
          else idx.push(a, b, d, b, e, d);
        }
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.pieces.push(g);
  }
  oval([x, y, z]: Point, [w, h, d]: Point, c: Colour, n = 14) {
    this.grid(
      n,
      Math.max(6, n >> 1),
      (u, v) => {
        const a = u * tau,
          b = PI * (v - 0.5);
        return [x + w * sin(a) * cos(b), y + h * sin(b), z + d * cos(a) * cos(b)];
      },
      c,
    );
  }
  line(pts: Point[], r: number | ((t: number) => number), c: Colour, n = 12, m = 6, flat = 1) {
    const curve = new T.CatmullRomCurve3(pts.map(vec));
    const frames = curve.computeFrenetFrames(n, false);
    const P = curve.getSpacedPoints(n);
    this.grid(
      m,
      n,
      (u, v) => {
        const i = Math.round(v * n),
          a = u * tau,
          width = typeof r === 'number' ? r : r(v);
        return P[i]
          .clone()
          .addScaledVector(frames.normals[i], width * cos(a))
          .addScaledVector(frames.binormals[i], width * sin(a) * flat)
          .toArray();
      },
      c,
    );
  }
  finish() {
    const geo = mergeGeometries(this.pieces);
    this.pieces.length = 0;
    return geo;
  }
}

// A single texture is shared by all the skins. Only retire a GLB head after
// the full atlas has decoded successfully, including after an offline reload.
const clearEye = new T.MeshPhongMaterial({
  transparent: true,
  opacity: 0.029,
  depthWrite: false,
  specular: 0x999187,
  shininess: 82,
  blending: T.AdditiveBlending,
});
const skinFinish = new T.MeshStandardMaterial({ roughness: 0.57, metalness: 0, vertexColors: true });
skinFinish.onBeforeCompile = (shader) => {
  // Sample an undistorted patch of the same complexion around the side plane.
  // Blending in the fragment shader keeps the brow and stubble on the face.
  shader.vertexShader = shader.vertexShader.replace(
    'void main() {',
    'attribute vec3 flank;varying vec3 sideTone; void main(){sideTone=flank;',
  );
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 sideTone; void main(){').replace(
    '#include <map_fragment>',
    `#include <map_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(map,sideTone.xy).rgb,sideTone.z);`,
  );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
   float softness=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
   outgoingLight=outgoingLight*.86+diffuseColor.rgb*(.22+.075*softness)+vec3(.046,.018,.01)*pow(1.-softness,2.);
   #include <opaque_fragment>`,
  );
};
skinFinish.customProgramCacheKey = () => 'wuxia-skin-1';
let loading: Promise<boolean> | undefined;
export function portraitReady() {
  return (loading ??= new Promise<boolean>((resolve) => {
    const watchdog = setTimeout(() => resolve(false), 14000);
    new T.TextureLoader().load(
      import.meta.env.BASE_URL + 'textures/wuxia-cast.png',
      (map) => {
        clearTimeout(watchdog);
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 8;
        skinFinish.map = map;
        skinFinish.needsUpdate = true;
        resolve(true);
      },
      undefined,
      () => {
        clearTimeout(watchdog);
        resolve(false);
      },
    );
  }));
}
// Atlas registration in source pixels: centre line, pupil height, nose base,
// lip seam, chin and half-distance between pupils. The wrap stays on skin
// through the jaw turn, and folds into the hair behind the temple.
const landmarks = [
  [266, 190, 309, 363, 470, 75],
  [260, 186, 309, 367, 471, 75],
  [265, 205, 319, 373, 470, 75],
  [271, 187, 311, 370, 488, 78],
  [265, 188, 309, 369, 499, 76],
  [265, 205, 318, 369, 477, 74],
];
function unwrap(geo: T.BufferGeometry, tile: number, eyeX: number, eyeY: number, width: number) {
  const [cx, ey, nose, mouth, chin, spacing] = landmarks[tile];
  const { position: p, uv, color } = geo.attributes;
  const shut = p.clone();
  const flank = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  geo.setAttribute('flank', flank);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / width,
      y = p.getY(i),
      z = p.getZ(i);
    const t = Math.abs(x);
    const col = tile % 3,
      row = Math.floor(tile / 3);
    const ty =
      y < -7
        ? mouth + ((chin - mouth) * (-7 - y)) / 42
        : y < 14
          ? mouth + ((nose - mouth) * (y + 7)) / 21
          : y < eyeY
            ? nose + ((ey - nose) * (y - 14)) / (eyeY - 14)
            : ey - (y - eyeY) * 2.38;
    const extent = 146 - 51 * smooth(-y, 4, 42) - 20 * smooth(y, 54, 106);
    const dx = ((x * spacing) / eyeX) * (1 - 0.096 * smooth(t, 46, 71));
    const ax = Math.abs(dx);
    const px = cx + Math.sign(x) * (ax < extent - 24 ? ax : extent - 24 + 24 * Math.tanh((ax - extent + 24) / 24));
    const near = smooth(z, 9, 45);
    // Turn the UVs up before reaching the photographed jaw shadow.
    const limit = chin - 13 - (px - cx) ** 2 * 0.0059;
    const sampleY = ty < limit - 32 ? ty : limit - 32 + 32 * Math.tanh((ty - limit + 32) / 32);
    const py = Math.max(13, sampleY);
    const side = smooth(t, 49, 73) * smooth(y, 5, 49);
    const texY = py + side * 14 * bell((y - eyeY) / 18);
    const rim = (1 - smooth(z, 19, 57)) * 0.24;
    uv.setXY(i, (col * 512 + px) / 1536, 1 - (row * 512 + texY) / 1024);
    const sideWeight = Math.max(
      1 - smooth(z, 27, 67),
      smooth(t, 48, 63) * smooth(y, 15, 56),
      0.78 * smooth(t, 33, 58) * smooth(-y, 5, 31),
    );
    const patch = tile === 3 ? 103 : 97;
    flank.setXYZ(
      i,
      (col * 512 + cx + (x > 0 ? 1 : -1) * (patch + 18 * sin(z * 0.072))) / 1536,
      1 - (row * 512 + nose - 42 + 19 * sin(y * 0.08) + 4 * cos(z * 0.125)) / 1024,
      sideWeight,
    );
    const tint = (0.87 + 0.18 * near - 0.14 * smooth(y, 94, 120) - rim) * (1 - 0.27 * smooth(-y, 26, 50));
    color.setXYZ(i, tint, tint, tint);
    const gap = y - eyeY - (t - eyeX) * 0.08;
    const weight = (1 - smooth(abs(gap), 4, 10)) * (1 - smooth(abs(t - eyeX), 10, 17)) * near;
    shut.setY(i, y - (gap + 2) * 0.96 * weight);
  }
  geo.morphAttributes.position = [shut];
}
const materials = [0.71, 0.61, 0.28, 0.87].map((roughness, i) => {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness, metalness: i === 2 ? 0.4 : 0.02 });
  // Soft light reflected by the sky. Keep the painted occlusion in the ear, orbit and hair roots.
  mat.onBeforeCompile = (shader) => {
    if (i === 3) {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 warp;void main(){warp=uv;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec2 warp;void main(){').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 t=warp*vec2(2400.,1110.);
        float weave=sin(t.x+sin(11.*warp.y)*8.)*sin(t.y);
        float motif = warp.y+.021*sin(12.566*warp.x+1.5)+.012*sin(25.1327*warp.x);
        float stripe = abs(motif-.39);
        float emblem = abs(length(vec2((fract(warp.x*22.)-.5)*.56,stripe*4.))-.125);
        float thread = 1.-smoothstep(.002,.006+fwidth(stripe),abs(stripe-.045));
        float gold = .23*thread + .14*(1.-smoothstep(.011,.025+fwidth(emblem),emblem));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.4+vec3(.31,.171,.058),gold);
        diffuseColor.rgb *= .94+.13*weave*(1.-smoothstep(.3,2.5,fwidth(t.x)))+.12*sin(32.*warp.x+14.*warp.y);
      `,
      );
    }
    if (i === 1) {
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 fibres; void main(){fibres=uv;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec2 fibres; void main(){').replace(
        '#include <color_fragment>',
        `#include <color_fragment>
          float comb= fibres.x*1040. + 1.85*sin(12.*fibres.y+55.*fibres.x)+1.1*sin(fibres.x*173.);
          float threads=sin(comb)*.21+.21*cos(1.74*comb);
          diffuseColor.rgb*=.84+threads*(1.-smoothstep(1.,5.,fwidth(comb)))+.1*cos(51.*fibres.x+fibres.y*5.);`,
      );
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float facing = clamp(dot(normal, normalize(vViewPosition)),0.,1.);
      vec3 albedo = diffuseColor.rgb;
      outgoingLight = outgoingLight * .91 + albedo * (.13 + .16*facing)
        + pow(1.-facing,3.) * vec3(.22,.29,.37) * (.095 + albedo);
      #include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => 'tq-silk-' + i;
  return mat;
});
const closeups = new Map<Cast, T.BufferGeometry[]>(),
  silhouettes = new Map<Cast, T.BufferGeometry[]>();
function sculpt(d: Cast, coarse: boolean) {
  const cache = coarse ? silhouettes : closeups;
  const cached = cache.get(d);
  if (cached) return cached;
  const skin = new Surface(coarse),
    hair = new Surface(coarse),
    metal = new Surface(coarse),
    silk = new Surface(coarse);
  const hood = d === casts.get('wanderer-piqiu');
  const lady = d.kind === 'lotus',
    old = d.kind === 'pine',
    strong = d.kind === 'iron',
    white = d.kind === 'snow';
  const id = d.variant;
  const tile = old ? 4 : strong ? 3 : white ? 1 : lady ? (d.cloth === '#583754' ? 2 : 5) : 0;
  const width = (strong ? 1.07 : lady ? 0.955 : 1) + (id - 2) * 0.012;
  const jaw = strong ? 9 : old ? 5 : lady ? (tile === 5 ? 0.5 : -3) : white ? -1 : 3;
  // y, half width, front, back. Cubic interpolants keep the jaw tangent smooth at the chin.
  const rings = [
    [-49, 2, 69, 66],
    [-45, 20, 84, 39],
    [-32, 37 + jaw, 91, -5],
    [-13, 52 + jaw, 92, -42],
    [7, 62 + jaw, 93, -65],
    [32, 73, 93, -84],
    [54, 75, 93, -89],
    [73, 76, 96, -91],
    [108, 76, 93, -87],
    [137, 66, 75, -72],
    [158, 44, 52, -54],
    [170, 4, 7, -5],
  ];
  function profile(y: number, k: number) {
    let i = 0;
    while (i < rings.length - 2 && rings[i + 1][0] < y) i++;
    const a = rings[i],
      b = rings[i + 1],
      l = rings[Math.max(0, i - 1)],
      r = rings[Math.min(rings.length - 1, i + 2)];
    const h = b[0] - a[0],
      t = (y - a[0]) / h,
      mt = 1 - t;
    return (
      a[k] * mt * mt * (1 + 2 * t) +
      b[k] * t * t * (3 - 2 * t) +
      t * mt * h * ((mt * (b[k] - l[k])) / (b[0] - l[0]) - (t * (r[k] - a[k])) / (r[0] - a[0]))
    );
  }

  const eyeX = 30.4 + id * 0.29,
    eyeY = (lady ? 53 : 57) + (id - 2) * 0.7;
  function relief(x: number, y: number) {
    const a = abs(x);
    // Nasal dorsum, alar rims, recessed nares, columella and philtrum.
    const bridge = (15.5 * bell((y - 38) / 28) + 15 * bell((y - 21) / 9.3)) * bell(x / (8.5 + 3.7 * bell((y - 17) / 8)));
    const nostrils =
      10 * bell((a - 11.6) / 5.4) * bell((y - 16.8) / 6.2) -
      4.1 * bell((a - 8.8) / 3.1) * bell((y - 14.5) / 2.3) +
      3.7 * bell(x / 3.8) * bell((y - 13) / 4.6);
    const ridge = 1.65 * bell((a - 3.8) / 2.2) * bell((y - 6) / 5.3);
    const dx = (a - eyeX * width) / 15.7,
      dy = y - eyeY - dx * 1.5;
    const arch = Math.max(0, 1 - dx * dx);
    const eyelids =
      (2.4 * bell((dy - 4.4 * arch) / 2.1) + 1.5 * bell((dy + 4.1 * arch) / 2.5) - 1.25 * bell((dy - 7.6 * arch) / 1.85)) * arch;
    const orbit = -11.4 * bell(dx * 0.83) * bell((dy - 1.2) / 14.8) + (8.4 * bell(dx * 1.19) * bell(dy / 7.7) + eyelids);
    const seam = y + 7 - (1.3 + 0.7 * sin(x * 0.09)) * bell((a - 22) / 5);
    const lips =
      bell(x / 21.4) *
        (5.3 * bell((seam - 3.3 - 0.95 * bell((a - 5.4) / 2.8)) / 3.8) + 5.7 * bell((seam + 3.7) / 4.4) - 1.8 * bell(seam / 1.1)) -
      2.8 * bell((a - 24) / 4.2) * bell(seam / 4.1);
    const cheek =
      (strong ? 5.8 : lady ? 3.9 : 4.6) * bell((a - 40) / 22) * bell((y - 32) / 15) -
      (lady ? 1.7 : 4.4) * bell((a - 48) / 15) * bell((y - 1) / 19);
    const brow = (lady ? 3.2 : 5.25) * bell((a - 28) / 23) * bell((y - eyeY - 15) / 8.5);
    return (
      (bridge + nostrils + ridge) * (lady ? 0.79 : strong ? 1.03 : 0.94) +
      orbit +
      lips +
      cheek +
      brow -
      3.1 * bell(x / 17) * bell((y + 18) / 5) +
      4.3 * bell(x / 20) * bell((y + 32) / 10)
    );
  }
  function front(x: number, y: number) {
    const a = profile(y, 1) * width;
    const f = profile(y, 2),
      b = profile(y, 3);
    return (
      (f + b) / 2 +
      ((f - b) / 2) * pow(Math.max(0, 1 - (x / a) ** 2), 0.43) +
      relief(x, y) +
      (x < 0 ? -0.72 : 0.56) * bell((abs(x) - 35) / 19) * bell((y - 59) / 23)
    );
  }
  skin.grid(
    194,
    185,
    (u, v) => {
      const y = -49 + 219 * v,
        a = (u - 0.5) * (tau - 2.68 * (1 - Math.pow(2 * u - 1, 2))),
        x = profile(y, 1) * width * sin(a);
      const f = profile(y, 2),
        b = profile(y, 3);
      // Recess the scalp beneath the hair at the temples and crown.
      const inset = smooth(y, 76, 121) * (0.055 + 0.115 * sin(a) ** 2);
      const z = cos(a) > 0 ? front(x, y) : (f + b) / 2 + ((f - b) / 2) * cos(a);
      return [x * (1 - inset), y, z * (1 - inset)];
    },

    '#ffffff',
  );
  let features = skin.pieces.pop()!;
  unwrap(features, tile, eyeX, eyeY, width);
  // Corneal surfaces share the blink motion of the upper and lower lid.
  // The iris remains underneath the clear layer and picks up a moving glint.
  const eye = new Surface(coarse);
  for (const side of [-1, 1]) {
    eye.grid(
      28,
      12,
      (u, v) => {
        const t = 2 * u - 1,
          arch = 1 - t * t;
        const x = side * (eyeX * width + 14.2 * t),
          y = eyeY + 1.45 * t + arch * (-3.95 + 8.05 * v);
        return [x, y, front(x, y) + 0.17 + arch * sin(PI * v) * 1.05];
      },
      '#ffffff',
      side < 0,
    );
  }
  const cornea = eye.finish();
  unwrap(cornea, tile, eyeX, eyeY, width);

  for (const s of [-1, 1]) {
    const outer = paint(d.skin).multiplyScalar(0.47);
    skin.grid(
      28,
      11,
      (u, v) => {
        const a = u * tau,
          r = sin((v * PI) / 2);
        return [
          s * (74 * width + 11 * r * cos(a) + 4 * v),
          35 + 24 * r * sin(a),
          8 + 6 * r * sin(a) + 5 * bell((v - 0.78) / 0.16) - 4 * cos(a),
        ];
      },
      (u, v) => outer.clone().multiplyScalar(0.4 + 0.65 * bell((v - 0.78) / 0.25)),
      s > 0,
    );
    skin.line(
      [
        [s * 76 * width, 24, 9],
        [s * 80 * width, 35, 12],
        [s * 79 * width, 49, 18],
        [s * 74 * width, 51, 19],
      ],
      (t) => 0.6 + 1.45 * sin(PI * t),
      () => outer,
      14,
      6,
    );
    skin.oval([s * 75 * width, 16, 6], [5, 7, 5], () => outer);
    if (lady || white) {
      metal.line(
        [
          [s * 79, 20, 11],
          [s * 83, 0, 12],
          [s * 81, -17, 15],
        ],
        1.2,
        gold,
      );
      for (const y of [16, -3, -18]) metal.oval([s * 81, y, 14], [3, y === -18 ? 8 : 3, 3], y === -18 ? d.stone : light);
    }
  }

  const shade = paint(old ? '#a2a0ab' : d.ink),
    glint = paint(old ? '#f1ece0' : white ? '#68758f' : '#39313b');
  const strands = (u: number, v: number) => shade.clone().lerp(glint, 0.04 + 0.06 * cos(u * 42) ** 2 + 0.18 * bell((v - 0.52) / 0.18));
  const silver = (u: number, v: number) =>
    paint('#65748d').lerp(paint('#e2dece'), 0.23 + 0.35 * bell((v - 0.4) / 0.2) + 0.12 * cos(u * 32));
  const hairline = (a: number) =>
    (lady ? 1.024 : 1.077) + 0.94 * (1 - cos(a)) + 0.056 * bell((a + 0.045) / 0.19) + 0.009 * sin(11 * a) + 0.006 * cos(23 * a);
  // Combed cap and asymmetric loose locks. The hairline meets the exposed
  // temple below the widest point of the skull, without covering the brows.
  hair.grid(
    132,
    48,
    (u, v) => {
      const a = (u - 0.5) * tau;
      const b = 1.568 - v * hairline(a);
      const wave = sin(a * 27 + v * 4) * 0.68 + cos(a * 41 - v * 3) * 0.65;
      return [(89 * width + wave) * sin(a) * cos(b), 61 + (122 + wave) * sin(b), -6 + (121 + wave) * cos(a) * cos(b)];
    },
    strands,
    true,
  );
  for (const s of [-1, 1]) {
    const part = white ? 22 : lady ? 5 : -14;
    if (!coarse)
      for (let i = 0; i < 48; i++) {
        const a = s * (i + 0.37) * 0.021,
          b = 1.568 - hairline(a);
        const point = (a: number, b: number, r: number): Point => [
          (89 * width + r) * sin(a) * cos(b),
          61 + (122 + r) * sin(b),
          -6 + (121 + r) * cos(a) * cos(b),
        ];
        hair.line(
          [
            point(a, b - 0.021 - 0.016 * sin(i * 7.8), -1.25),
            point(a + 0.023 * s, b - 0.009, 0),
            point(a + 0.065 * s, b + 0.06, 1),
            point(a + 0.14 * s, b + 0.27, 0),
          ],
          (t) => 0.04 + 0.37 * sin(t * PI),
          strands,
          7,
          3,
        );
      }
    if (hood) {
      // Soft curved sideburns beneath the fox-fur brim.
      for (let j = 0; j < (coarse ? 4 : 14); j++) {
        const a = j / 14;
        hair.line(
          [
            [s * 54, 105, 61],
            [s * (63 + 6 * a), 81, 64 - 24 * a],
            [s * (69 + 7 * a), 51, 51 - 29 * a],
            [s * (68 + 5 * a), 18 + 9 * sin(j * 2), 40 - 27 * a],
            [s * (65 + 5 * a), 1 + 13 * sin(j * 3.7), 43 - 27 * a],
          ],
          (v) => 0.08 + (j % 4 === 0 ? 4.8 : 1.24) * pow(1 - v, 0.75),
          strands,
          18,
          6,
          0.48,
        );
      }
      continue;
    }
    for (let k = 0; k < (coarse ? 4 : 12); k++) {
      const t = k / (coarse ? 4 : 12);
      const loose = s === (white ? -1 : 1) && !strong && !old;
      const pts: Point[] = [
        [part, 156 + 12 * t, 69 - t * 31],
        [s * (31 + t * 14), 131 + 22 * t, 89 - t * 19],
        [s * (63 + 9 * t), 104 + 24 * t, 76 - 22 * t],
        [s * (72 + 14 * t), 68 + 13 * t, 45 - 26 * t],
        [s * (70 + 8 * t), loose ? 29 - 26 * t + sin(k * 7) * 19 : 50 - 24 * t + cos(k * 3) * 13, 39 - 28 * t + sin(k * 2.1) * 7],
      ];
      hair.line(pts, (v) => 0.12 + (1 - v) ** 0.65 * (k < 3 ? 6 : 2.65), strands, 24, 6, 0.6);
    }
    if (lady || white) {
      for (let i = 0; i < (coarse ? 2 : 6); i++) {
        const t = i / 5;
        const pts: Point[] = [
          [s * (70 + 7 * t), 95, 17],
          [s * (85 + 9 * t), 31, 28 - 34 * t],
          [s * (84 + 8 * t), -34, 58 - 44 * t],
          [s * (104 + 14 * t + 4 * sin(i * 3.2)), -113, 102 - 20 * t],
          [s * (88 + 12 * t + 9 * sin(i * 2.4)), -225 + 24 * sin(i * 3.6 + s), 163 - t * 27],
        ];
        hair.line(pts, (u) => 0.05 + (1 - u) ** 0.71 * (i === 0 ? 10 : 3.3), white && i < 2 ? silver : strands, 23, 7, 0.65);
      }
    }
  }
  if (!strong && !old && !hood) {
    const side = white ? -1 : 1;
    for (let i = 0; i < (coarse ? 2 : 9); i++) {
      const s = side,
        t = i / 9;
      hair.line(
        [
          [-s * 15, 151, 71],
          [s * (13 + 17 * t), 124 + 7 * t, 103 - 4 * t],
          [s * (40 + 12 * t), 105 + 8 * t, 95 - 6 * t],
          [s * (55 + 7 * t), 83 + t * 8, 86 - 4 * t],
          [s * (52 + 9 * t), 53 + t * 29, 87 - 4 * t],
        ],
        (u) => 0.12 + (i < 2 ? 3 : 1.15) * (1 - u) ** 0.76,
        white ? silver : strands,
        26,
        7,
        0.47,
      );
    }
  }
  const bun = hood ? 116 : strong ? 142 : lady ? 151 : old ? 174 : 194 + id * 2;
  // Shoulder-length locks join the surviving lengths of the original hairstyles.
  // Wide inner sections provide volume, separated tapered ribbons catch the rim.
  if (lady || white) {
    for (const side of [-1, 1]) {
      for (let n = 0; n < (coarse ? 4 : 11); n++) {
        const t = n / (coarse ? 4 : 11);
        const length = 244 + 41 * sin(n * 2.7 + side);
        const width = n < 4 ? 19 : 6;
        const line: Point[] = [
          [side * (31 + 19 * t), 120, -69],
          [side * (58 + 23 * t), 38, -56 - 22 * t],
          [side * (70 + 17 * t), -32, -63 - 18 * t],
          [side * (96 + 13 * t), -100, -103 - 9 * t],
          [side * (88 + 22 * t), -166, -137],
          [side * (71 + 30 * t), -length, -169 - 12 * t],
        ];
        hair.line(line, (q) => 0.06 + width * (0.65 + 0.5 * sin(q * PI)) * (1 - smooth(q, 0.54, 1)), strands, 22, 8, 0.81);
      }
    }
  }
  if (!hood && !lady && !old) {
    // Carved binding around a tied knot instead of a spherical cap.
    for (let j = 0; j < (coarse ? 4 : 14); j++) {
      const phase = (j * tau) / (coarse ? 4 : 14);
      const line: Point[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = phase + i * 0.138,
          v = i * 0.1;
        const rad = 13 + 26 * sin(v * PI) ** 0.76;
        line.push([rad * sin(a), bun - 30 + v * 66, -44 + rad * cos(a)]);
      }
      hair.line(line, (q) => 0.4 + 5.6 * sin(q * PI) ** 0.6, strands, 16, 6, 0.8);
    }
    metal.grid(
      48,
      8,
      (u, v) => [(32 + 7 * v) * sin(tau * u), bun - 28 + 14 * v + 1.4 * sin(tau * u * 5), -44 + (34 + 8 * v) * cos(tau * u)],
      (u, v) =>
        paint(v < 0.14 || v > 0.86 ? '#ae8754' : strong ? '#6a2920' : '#27343a').multiplyScalar(0.79 + 0.19 * sin(u * tau * 11)),
    );
  }
  hair.oval([0, bun, -44], [40, 36, 43], strands, 26);
  for (const y of [bun - 25, bun - 15]) metal.oval([0, y, -42], [42, 3, 44], gold, 26);
  metal.line(
    [
      [-86, bun - 6, -52],
      [0, bun, -41],
      [86, bun + 7, -32],
    ],
    1.45,
    gold,
  );
  for (const s of [-1, 1]) {
    metal.oval([s * 85, bun + s * 7, -40 + s * 9], [4, 4, 4], d.stone);
    if (white) {
      for (let i = 0; i < 4; i++) {
        const pts: Point[] = [
          [s * 14, bun - 21, -7],
          [s * (25 + 6 * i), bun - 4, 0],
          [s * (32 + 10 * i), bun + 28 - i * 10, 8],
        ];
        metal.line(pts, (t) => 0.2 + sin(PI * t) * 2.4, i % 2 ? gold : light, 8);
      }
    }
  }
  if (lady) {
    metal.oval([0, 89, 98], [1.8, 4, 2.3], '#cd3647');
    for (const s of [-1, 1]) hair.oval([s * 66, 139, -56], [33, 36, 40], strands, 18);
  }
  if (lady) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const x = s * (80 + k * 9),
          y = 131 + k * 15,
          z = 26 - k * 8;
        for (let i = 0; i < 6; i++)
          metal.oval([x + 8 * sin((i * PI) / 3), y + 8 * cos((i * PI) / 3), z], [5.3, 6, 4], k === 1 ? d.stone : light);
        metal.oval([x, y, z + 4], [5.1, 5.1, 4], gold);
      }
      metal.line(
        [
          [s * 92, 132, 38],
          [s * 101, 101, 50],
          [s * 104, 34, 46],
        ],
        1,
        gold,
      );
      for (let k = 0; k < 6; k++) metal.oval([s * 104, 33 + k * 9, 46], [2.6, 3, 3], light);
      metal.oval([s * 104, 20, 46], [4, 11, 4], d.stone);
    }
  }
  // The jaw overhangs a neck that widens at the clavicles. The front tendons
  // travel diagonally from the ear to the sternum, under the edge of the robe.
  skin.grid(
    64,
    32,
    (u, v) => {
      const a = tau * u,
        muscle = bell((abs(Math.atan2(sin(a), cos(a))) - 0.21 - v * 0.96) / 0.19);
      const r = (lady ? 41 : 49) + 25 * (1 - v) ** 3 + 3.4 * muscle + 3 * sin(v * PI * 2);
      const clavicle = sin(a) * sin(a) * 16 * (1 - v) ** 3;
      return [
        sin(a) * r,
        -151 + 177 * v - clavicle,
        cos(a) * (r + 3) + 5 - (hood ? 68 : 22) * (1 - v) + 3 * bell((v - 0.495) / 0.075) * bell(sin(a) / 0.23),
      ];
    },
    (u, v) => paint(d.skin).multiplyScalar(0.12 + 0.25 * bell((v - 0.33) / 0.23) + 0.015 * sin(u * 29)),
  );
  const neck = skin.pieces.pop()!;
  // Keep the neck in the same lighting pass as the face and darken under the jaw.
  const nv = neck.attributes.position;
  const collarUV = new T.BufferAttribute(new Float32Array(nv.count * 3), 3);
  const [cx, , nose] = landmarks[tile];
  for (let i = 0; i < nv.count; i++) {
    const x = nv.getX(i),
      y = nv.getY(i),
      z = nv.getZ(i);
    const u = ((tile % 3) * 512 + cx + 99 + 0.46 * x + 0.08 * z) / 1536;
    const v = 1 - (Math.floor(tile / 3) * 512 + nose - 42 - 0.45 * (y + 67)) / 1024;
    neck.attributes.uv.setXY(i, u, v);
    collarUV.setXYZ(i, u, v, 0);
    const occlusion = 0.23 + 0.41 * bell((y + 78) / 31) - 0.09 * bell((y + 41) / 14) + 0.035 * sin(x * 0.21);
    neck.attributes.color.setXYZ(i, occlusion, occlusion * 0.94, occlusion * 0.88);
  }
  neck.setAttribute('flank', collarUV);
  neck.morphAttributes.position = [nv.clone() as T.BufferAttribute];
  features = mergeGeometries([features, neck]);
  // A rolled, bias-cut inner lapel dipping into the original V neck.
  // The outer fold tucks back under the garment instead of ending in a hard rim.
  const robe = d === casts.get('wanderer_m'),
    guard = old || strong;
  const trim = hood ? '#82492c' : old ? '#4e453c' : robe ? '#7b6a54' : d === casts.get('hero-yushou') ? '#4b3024' : d.cloth;
  const material = paint(trim);
  const weave = (u: number, v: number) => {
    const a = tau * u;
    const w = 25.1 * v + 1.3 * sin(2 * a + 1.5 * v) + 0.86 * sin(a - 2 * v) + 0.34 * sin(5 * a + v);
    return sin(w) + 0.38 * sin(w * 2.35 + 0.65 * sin(3 * a + v)) + 0.16 * sin(44 * v + 7 * a);
  };
  if (hood) {
    // The hunter's coat already has a fur collar. Only close the opening
    // below it with the two overlapping folds of the dark inner shirt.
    silk.grid(
      64,
      18,
      (u, v) => {
        const a = u * tau,
          seam = sin(a + 0.25 + v * 0.62);
        const r = 27 + 84 * sin(PI * v * 0.72);
        return [r * sin(a), -25 - 122 * v - 38 * pow(Math.max(0, cos(a)), 5) + 10 * seam, r * cos(a) - 24 + 7 * bell(seam / 0.12)];
      },
      (u, v) => paint('#342519').multiplyScalar(0.46 + 0.55 * v + 0.15 * sin(23 * u + v * 15)),
      true,
    );
  } else
    silk.grid(
      96,
      42,
      (u, v) => {
        const a = tau * u,
          c = cos(a),
          s = sin(a),
          front = Math.max(0, c);
        const crease = weave(u, v);
        const arc = sin(PI * v),
          roll = sin(Math.PI * Math.min(1, v * 2.6));
        const fullness = (guard ? 1.1 : lady ? 0.9 : 1) * (hood ? 0.9 : 1);
        const r = 29 + (86 * arc + 8 * v + 7.1 * crease * arc + 10 * roll) * fullness;
        const fall = sin(a * 2 + 0.3 + v * 2.1) * 12 + sin(a - v * 4) * 5;
        return [
          s * r,
          -35 - 154 * v - arc * (23 + front ** 3 * (robe ? 61 : 37)) + fall - 12 * c,
          c * (r + arc * (robe ? 43 : 18)) + front * 10 * arc - 2,
        ];
      },
      (u, v) => {
        const p = 0.95 + 0.38 * weave(u, v) + 0.06 * sin(4 * tau * u + v * 15);
        return material.clone().multiplyScalar((0.38 + 0.76 * sin(v * PI)) * p);
      },
      true,
    );
  // Backing under the original raised collar. It follows the upper chest,
  // so turning the head cannot pull a gap open through to the background.
  if (hood || strong || old || d === casts.get('hero-yushou')) {
    const felt = paint(hood ? '#674125' : strong ? '#40191a' : old ? '#292122' : '#3b271c');
    silk.grid(
      76,
      24,
      (u, v) => {
        const a = (u - 0.5) * 4.2;
        const spread = sin(PI * v),
          s = sin(a),
          c = cos(a);
        const rad = (hood ? 121 : old ? 139 : 153) + 18 * spread + 3 * sin(12 * a + v * 4);
        return [s * rad, -10 - v * 149 + 27 * c - 24 * (1 - c) * v, -58 - c * 58 - 9 * spread + 6 * sin(4 * a) * sin(8 * v)];
      },
      (u, v) => felt.clone().multiplyScalar(0.38 + 0.52 * v + 0.08 * sin(69 * u + 14 * v)),
    );
    for (const s of [-1, 1]) {
      silk.oval(
        [s * (hood ? 73 : 91), -78, -39],
        [hood ? 60 : 74, 82, 47],
        (u, v) => felt.clone().multiplyScalar(0.5 + 0.18 * sin(52 * u + 3 * v)),
        24,
      );
    }
  }
  const parts = [skin.finish(), hair.finish(), metal.finish(), silk.finish(), features, cornea];
  const result = coarse ? [mergeGeometries(parts.slice(0, 3)), parts[3], features] : parts;
  cache.set(d, result);
  return result;
}
export function portraitMesh(d: Cast, mantle = false, coarse = false) {
  const group = new T.Group();
  sculpt(d, coarse).forEach((geo, i) => {
    if ((coarse ? i === 1 : i === 3) !== mantle) return;
    const isFace = i === (coarse ? 2 : 4);
    const part = new T.Mesh(geo, isFace ? skinFinish : i === 5 ? clearEye : materials[mantle ? 3 : i]);
    if (isFace) group.userData.features = part;
    if (i === 5) group.userData.cornea = part;
    part.userData.weapon = true;
    part.castShadow = !coarse && i < 4;
    group.add(part);
  });
  return group;
}
