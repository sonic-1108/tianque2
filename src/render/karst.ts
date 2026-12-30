import * as T from 'three';
import { caveX as X } from '../game/waterCave';
import { Batch, V } from './landmarkBatch';
import { landDetail } from './landDetail';
import { WATER_U } from './season';
const { sin, cos, PI } = Math;
const P = (u: number, y: number, z: number) => V(X + u, y, z);

// A lobed cross-section, with broken ledges rather than a stack of separate boulders.
function fluted(profile: number[], seed: number, sides: number, flutes: number) {
  const p: number[] = [],
    idx: number[] = [],
    shade: number[] = [];
  for (let j = 0; j < profile.length; j++) {
    const t = j / (profile.length - 1);
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * i) / sides,
        groove = sin(a * flutes + 0.9 * sin(3 * a + seed) + t * 1.2);
      const r =
        profile[j] * (1 + 0.09 * groove + 0.064 * sin(seed + 2 * a + 5 * t) + 0.053 * cos(7 * a + seed + j * 2.4));
      p.push(r * cos(a) + 0.075 * sin(t * 6 + seed), t + 0.012 * r * sin(a * 3 + seed), r * sin(a));
      shade.push(0.8 + 0.15 * groove + 0.09 * sin(2.5 * j + seed));
      const k = p.length / 3 - 1,
        n = k + 1 - (i === sides - 1 ? sides : 0);
      if (j) idx.push(k - sides, k, n, n, n - sides, k - sides);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('shade', new T.Float32BufferAttribute(shade, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function pine(b: Batch, u: number, y: number, z: number, s: number) {
  const at = (x: number, h: number, d: number) => P(u - Math.sign(u) * s * x, y + h * s, z + d * s);
  const limb = [at(0, -1, 0), at(0.3, 1, 0), at(2.1, 2.3, -0.3), at(2.5, 4, -0.1), at(4.2, 5.1, 0)];
  const pad = new T.IcosahedronGeometry(1, 0);
  for (let i = 1; i < 5; i++) {
    b.rod(limb[i - 1], limb[i], s * (0.41 - 0.067 * i), '#372c25');
    for (let j = 0; j < 3; j++) {
      const a = i * 5 + j * 2.1 + u,
        r = 4.3 - 0.8 * i;
      const end = limb[i].clone().add(V(s * r * cos(a), s * (0.68 + 0.4 * sin(i + j)), s * r * sin(a)));
      const mid = limb[i].clone().lerp(end, 0.64);
      mid.y -= 0.46 * s;
      b.rod(limb[i], mid, 0.12 * s, '#493229');
      b.rod(mid, end, 0.069 * s, '#352a25');
      for (let k = 0; k < 6; k++) {
        const c = end.clone().add(V(s * cos(2.4 * k), s * (0.6 - 0.135 * k), s * sin(2.4 * k)));
        b.put(pad, c, V(s * 1.45, s * 0.44, s * 0.95), ['#547353', '#355842', '#203f35'][k >> 1]);
      }
    }
  }
}
export function gorge(b: Batch, root: T.Group) {
  const cliffs = Array.from({ length: 5 }, (_, i) =>
    fluted([1.15, 1, 0.84, 0.94, 0.87, 0.82, 0.93, 0.9, 0.72, 0.82, 0.54, 0], i, 19, 7),
  );
  for (const sign of [-1, 1]) {
    const high = sign < 0 ? 53 : 46;
    for (let i = 0; i < 13; i++) {
      const u = sign * (12 + 2.28 * i),
        h = i < 5 ? high - 1 + 1.4 * sin(i) : high + 8 * sin(i * 0.91) + 7 * cos(i * 2.35);
      const z = i < 5 ? 246 : 239 - 1.5 * (i - 5) + 3 * sin(i);
      b.put(cliffs[i % 5], P(u, -6, z), V(6, h + 10, 6), i % 2 ? '#35484c' : '#475858');
      if (i === 6 || i === 9 || i === 12) pine(b, u, h - 2, z - 1, 0.88 + 0.25 * cos(i));
    }
    for (let k = 0; k < 15; k++) {
      const u = sign * (26 + 10 * (0.5 + 0.5 * cos(k * 2.4))),
        h = 9 + 13 * (1 + sin(k * 5.1));
      b.put(cliffs[k % 5], P(u, -6, 219 + k * 1.2), V(5, h + 6, 5), '#354647');
      if (k === 2 || k === 11) pine(b, u, h - 3, 219 + k * 1.2, 1.2);
    }
    pine(b, sign * 10, 31, 246, 1.07);
  }
  // Staggered ridges soften the silhouette of the roof above the central curtain.
  for (let k = -5; k <= 5; k++) {
    const h = 11 + 4 * sin(2.77 * k) + 3 * cos(k);
    b.put(cliffs[Math.abs(k) % 5], P(k * 2.14, 22, 254 + sin(k)), V(5.3, h + 4, 5), '#32484d');
  }
  b.put(cliffs[1], P(20.9, -6, 222.8), V(5.2, 26, 4.3), '#394a4b');
  // A weathered inscription faces the approaching causeway.
  b.put(cliffs[3], P(21, -7, 223), V(5.4, 28, 4), '#415152');
  pine(b, 21, 18, 223, 1.05);
  b.block(X + 21, 10, 220, 4.35, 13, 3.95, '#9d9b7b');
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.font = 'bold 206px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...'水帘洞'].forEach((s, i) => {
    ctx.fillStyle = '#ffedb0';
    ctx.fillText(s, 130, 143 + i * 227, 234);
    ctx.fillStyle = '#112327';
    ctx.fillText(s, 127, 140 + i * 227, 234);
  });
  ctx.fillStyle = '#b53b22';
  ctx.fillRect(34, 682, 37, 48);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const text = new T.Mesh(
    new T.PlaneGeometry(4.3, 12.85),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  text.rotation.y = PI;
  text.position.copy(P(21, 10, 217.97));
  root.add(text);
}
// The shallow mirror lies flush with the trail. Arch ribs and rain stay outside the camera's near path.
export function rainCourt(b: Batch, l: Batch, root: T.Group) {
  for (const s of [-1, 1]) {
    const x = X + 7.6 * s;
    for (const z of [249.6, 255.5, 261.4]) {
      b.block(x + 0.24 * s, 5, z, 0.4, 9, 5.88, '#26323b');
      for (let i = -13; i <= 13; i++) {
        const u = i * 0.179,
          h = 5.1 + Math.sqrt(6.15 - u * u);
        b.block(x, 1 + h / 2, z + u, 0.22, h, 0.17, '#683617');
        l.block(x - 0.12 * s, 1 + h / 2, z + u, 0.048, h, 0.039, i % 3 ? '#ce6d26' : '#f4a13b');
        l.block(x - 0.13 * s, 1.43, z + u, 0.049, 0.78, 0.06, '#ffb84e');
      }
      for (const radius of [2.48, 2.68]) {
        const pt = (a: number) => V(x - 0.19 * s, 6.1 + radius * sin(a), z + radius * cos(a));
        for (let i = 0; i < 22; i++) b.rod(pt((i * PI) / 22), pt(((i + 1) * PI) / 22), 0.108, '#d09444');
        for (const d of [-1, 1]) b.rod(V(x - 0.19 * s, 1, z + d * radius), pt(d === 1 ? 0 : PI), 0.11, '#d09444');
      }
      l.block(x - 0.34 * s, 1.15, z, 0.18, 0.12, 5, '#ffce62');
    }
    l.block(X + s * 3.86, 1.082, 255.5, 0.065, 0.049, 11.6, '#ffbc53');
    l.block(X, 1.082, 255.5 + 5.8 * s, 7.76, 0.049, 0.065, '#ffbc53');
  }
  // A recessed, luminous opening overhead.
  b.block(X, 12.93, 255.5, 7.88, 0.44, 10.54, '#4a4233');
  l.block(X, 12.69, 255.5, 7.42, 0.05, 10.11, '#dcf8ff');
  const mat = new T.MeshBasicMaterial({ color: 0x324958 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { field: { value: landDetail() }, clockTime: WATER_U.uTime });
    sh.vertexShader =
      'varying vec2 pool;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npool=position.xy;');
    sh.fragmentShader =
      'varying vec2 pool; uniform sampler2D field;uniform float clockTime;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
 vec2 j=texture2D(field,pool*.13+clockTime*.034).rg-.5;
 vec2 q=pool+j*.28;
 float glow=exp(-.095*dot(q,q));
 vec2 tile=fract(q*1.73)-.5;
 float ripple=fract(length(tile)*2.6-clockTime*1.65+dot(floor(q*1.73),vec2(.28,.43)));
 float bars=pow(abs(sin(q.y*17.55)),5.)*smoothstep(1.9,3.9,abs(q.x));
 diffuseColor.rgb+=vec3(.53,.23,.046)*bars+vec3(.45,.77,.9)*glow*(.42+1.6*abs(j.r)+smoothstep(.91,1.,ripple)*.34);
 `,
      );
  };
  const mirror = new T.Mesh(new T.PlaneGeometry(7.72, 11.6), mat);
  mirror.rotation.x = -PI / 2;
  mirror.position.copy(P(0, 1.078, 255.5));
  root.add(mirror);
  const line: number[] = [],
    tint: number[] = [],
    drops: number[] = [];
  for (let i = 0; i < 950; i++) {
    const x = 3.6 * sin(123 * i) * Math.sqrt((i + 0.5) / 950),
      z = 4.95 * cos(123 * i) * Math.sqrt((i + 0.5) / 950);
    const h = i % 4 ? 1.6 + 0.86 * sin(i) : 9.8;
    const y = 1.1 + (11.5 - h) * (0.5 + 0.5 * sin(i * 17.82));
    line.push(X + x, y, 255.5 + z, X + x, y + h, 255.5 + z);
    drops.push(y, h, 0, y, h, 1);
    tint.push(0.08, 0.13, 0.18, 0.92, 1, 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(line, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  g.setAttribute('drop', new T.Float32BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    g,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  rain.material.onBeforeCompile = (sh) => {
    sh.uniforms.clockTime = WATER_U.uTime;
    sh.vertexShader =
      'attribute vec3 drop;uniform float clockTime;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 float y=mod(drop.x-clockTime*8.,11.5+drop.y);
 transformed.y=1.1+clamp(y-(1.-drop.z)*drop.y,0.,11.5);
 `,
      );
  };
  rain.renderOrder = 4;
  root.add(rain);
  return { rain, mirror };
}

export function limestone(b: Batch) {
  const stone = fluted([1, 0.94, 0.76, 0.72, 0.66, 0.54, 0.41, 0.36, 0.24, 0.25, 0.13, 0.025, 0], 0.9, 15, 6);
  // Rounded curtains descend between the pool and the rear gallery.
  for (let k = -11; k <= 11; k++) {
    const u = k * 1.54,
      z = 299 + 0.5 * cos(k) + (Math.abs(k)<=2?3.5:0);
    const c = ['#3a668e', '#478ea4', '#576498', '#367579'][Math.abs(k) % 4];
    b.put(
      stone,
      P(u, 29, z),
      V(2.21, 19 + 4 * cos(k * 1.62), 2.3),
      c,
      new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI),
    );
    b.put(stone, P(u, 0.61, z), V(1.59, 5.8 + 3.2 * sin(3.42 * k), 1.44), c);
  }
  const tint = ['#327ecb', '#b956e5', '#f391ba', '#ffda97', '#78ddcd', '#48afd8'];
  for (const s of [-1, 1])
    for (let k = 0; k < 15; k++) {
      const z = 266 + k * 2.27,
        u = s * (18.32 + 0.42 * cos(k * 4.9)),
        c = tint[(Math.floor(k / 2) + (s < 0 ? 1 : 0)) % tint.length];
      for (let j = 0; j < 6; j++) {
        const x = u + 0.94 * sin(j * 2.4),
          d = z + 1.16 * cos(j * 2.4),
          h = 7.3 + 5.6 * sin(k * 2.4 + j);
        const w = j ? 0.59 : 1.39;
        b.put(stone, P(x, 0.77, d), V(w, h, w), c);
        b.put(stone, P(x, 23, d), V(w, 12 + 4 * cos(k + j), w), c, new T.Quaternion().setFromAxisAngle(V(1, 0, 0), PI));
      }
    }
}
export function sprayCloud() {
  const g = new T.BufferGeometry(),
    p: number[] = [];
  for (const s of [-1, 1])
    for (let k = 0; k < 74; k++) {
      p.push(X + s * (17 + 8 * cos(k * 4.86)), -1.6 + 1.24 * (1 + sin(k * 2.4)), 225 + 2.8 * sin(k));
    }
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  const m = new T.PointsMaterial({ color: '#d2f4f9', size: 11, transparent: true, depthWrite: false, opacity: 0.23 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.clockTime = WATER_U.uTime;
    sh.vertexShader =
      'uniform float clockTime;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.xy+=vec2(1.6*sin(position.z*12.+clockTime*.54),.98*cos(position.x*8.+clockTime*.89));',
      );
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.a*=pow(1.-smoothstep(.0,.5,length(gl_PointCoord-.5)),2.);',
    );
  };
  const cloud = new T.Points(g, m);
  cloud.renderOrder = 3;
  return cloud;
}
