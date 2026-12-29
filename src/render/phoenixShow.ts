import * as T from 'three';
import { courtX as X } from '../game/lanternCourt';
import { V } from './landmarkBatch';
const { sin, cos, PI } = Math;
export const showDuration = 28;
export function phoenixShow() {
  // Ribbons of embers trace a bird in the round. Outer feathers trail the upstroke.
  const root = new T.Group(),
    geo = new T.BufferGeometry();
  const positions: number[] = [],
    rgb: number[] = [],
    wing: number[] = [],
    seeds: number[] = [];
  const color = new T.Color(),
    temp = V(0, 0, 0);
  function strand(control: number[][], c: string, count: number, w = 0) {
    const curve = new T.CatmullRomCurve3(control.map(([x, y, z]) => V(x, y, z)));
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      curve.getPoint(u, temp);
      positions.push(temp.x, temp.y, temp.z);
      color.set(c).multiplyScalar(0.89 + 0.41 * sin(11 * i));
      rgb.push(color.r, color.g, color.b);
      wing.push(w);
      seeds.push(i * 0.731 + rgb.length * 0.1);
    }
  }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 13; k++) {
      const a = k / 12;
      strand(
        [
          [s * 1, 1, 0],
          [s * (11 - 3 * a), 11 - 12 * a, 2],
          [s * (23 - 6 * a), 11 - 19 * a, 6 - 9 * a],
          [s * (43 - 22 * a), 25 - 37 * a, 12 - 19 * a],
        ],
        k % 3 === 0 ? '#ff5420' : k % 3 === 1 ? '#ffab27' : '#fff19c',
        78,
        1,
      );
    }
    for (let k = 0; k < 5; k++)
      strand(
        [
          [0, -1, 0],
          [s * (5 + k), -10, -3],
          [s * (8 + k * 3), -18 - k, 0],
          [s * (12 + k * 4), -16 - k * 2, 2],
          [s * (17 + k * 4), -22 - 2 * k, -2],
        ],
        k % 2 ? '#ffe681' : '#ff732e',
        66,
      );
    // Long tapered pinions and smaller golden coverts.
    for (let k = 0; k < 6; k++) {
      const h = k / 6;
      strand(
        [
          [s * 4, 1, 0],
          [s * 12, 7 - 4 * h, 2],
          [s * (19 - h * 6), 10 - h * 12, 4],
          [s * (17 - h * 6), 7 - h * 11, 3],
          [s * 8, 3 - 7 * h, 0],
        ],
        '#ffbe48',
        38,
        1,
      );
    }
    strand(
      [
        [0, -3, 0],
        [s * 5, -13, 0],
        [s * 6, -21, 0],
        [s * 3, -29, 2],
        [s * 1, -37, 1],
      ],
      '#ffc53b',
      50,
    );
  }
  // A curved neck, hooked beak and three swept crest feathers.
  for (let j = 0; j < 3; j++) {
    strand(
      [
        [-3, 13, 0],
        [0.5, 15 + j * 0.75, 0],
        [5 + j, 14 + j, 0],
        [11 - j, 16 + 2 * j, -1],
      ],
      j === 1 ? '#fff199' : '#ff752e',
      25,
    );
  }
  strand(
    [
      [-5, 11.5, 0],
      [-8, 11.3, 0],
      [-9.4, 9.3, 0],
      [-7, 10.3, 0],
      [-5, 10, 0],
    ],
    '#ffb926',
    23,
  );
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4;
    strand(
      [
        [0, -9, 0],
        [4 * cos(a), -1, 3.3 * sin(a)],
        [1 + 2 * cos(a), 5, 2 * sin(a)],
        [-2 + 1.8 * cos(a), 9, 1.8 * sin(a)],
        [-4 + 2.2 * cos(a), 11, 2 * sin(a)],
        [-4, 13, 0],
      ],
      i % 2 ? '#ff6722' : '#ffcc51',
      42,
    );
  }
  const bird = positions.length / 3;
  const shells = 9,
    sparks = 112,
    trail = 4;
  const count = bird + shells * sparks * trail;
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', tint);
  const mat = new T.ShaderMaterial({
    uniforms: { viewportScale: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexColors: true,
    vertexShader: `varying vec3 vTint;uniform float viewportScale;
 void main(){ vTint=color; vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p; gl_PointSize=viewportScale*clamp(900./max(1.,-p.z),2.,18.); }`,
    fragmentShader: `varying vec3 vTint;
 void main(){float d=length(gl_PointCoord-.5)*2.; float a=1.-smoothstep(.08,1.,d);
 gl_FragColor=vec4(vTint,a*a);
 #include <colorspace_fragment>
 }`,
  });
  const cloud = new T.Points(geo, mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 8;
  root.add(cloud);
  cloud.onBeforeRender = (renderer) => {
    mat.uniforms.viewportScale.value = Math.min(3.375, renderer.getContext().drawingBufferHeight / 640);
  };
  const palette = ['#ff6d53', '#ffc954', '#4eeee6', '#ffa7d5', '#ffe19b'].map((c) => new T.Color(c));
  function update(t: number) {
    root.visible = t >= 0 && t < showDuration;
    if (!root.visible) return;
    const spread = Math.max(0, Math.min(1, (t - 1.6) / 3)),
      fade = Math.min(1, (showDuration - t) * 0.65);
    for (let i = 0; i < bird; i++) {
      const x = positions[3 * i],
        y = positions[3 * i + 1],
        z = positions[3 * i + 2],
        a = Math.abs(x) / 43;
      const beat = sin(t * 1.72 - a * 1.5);
      pos.setXYZ(
        i,
        X + x * spread,
        136 + spread * (y + wing[i] * a * beat * 10) + sin(t) * 2,
        381 + z + wing[i] * beat * 3 + cos(t + seeds[i]) * 0.28,
      );
      const f = fade * spread * (1.42 + 0.75 * sin(9 * t + seeds[i]));
      tint.setXYZ(i, rgb[3 * i] * f, rgb[3 * i + 1] * f, rgb[3 * i + 2] * f);
    }
    let n = bird;
    for (let k = 0; k < shells; k++) {
      const age = (t + k * 0.58) % 5.22,
        cycle = Math.floor((t + k * 0.58) / 5.22);
      const tone = palette[(k + cycle) % palette.length],
        x = X + (-1) ** k * (22 + 32 * Math.abs(sin(5 * k + cycle))),
        y = 110 + 36 * Math.abs(sin(3.6 * k + cycle)),
        z = 357 + 24 * cos(4 * k + cycle);
      for (let i = 0; i < sparks; i++) {
        const h = (i * 2) / sparks - 1,
          r = Math.sqrt(1 - h * h),
          a = i * 2.39996 + k;
        for (let j = 0; j < trail; j++) {
          const u = Math.max(0, age - j * 0.055),
            v = Math.max(0, u - 1.2),
            d = (1 - Math.exp(-v * 1.3)) * (14 + 4 * sin(k));
          pos.setXYZ(
            n,
            x + d * r * cos(a),
            u < 1.2 ? 81 + ((y - 81) * u) / 1.2 : y + d * h - 2.67 * v * v,
            z + d * r * sin(a),
          );
          const f =
            fade *
            (u < 1.2 ? (i === 0 ? 3 : 0) : Math.max(0, 1 - v * 0.32) * (1.9 + 0.6 * sin(15 * u + i))) *
            (1 - j / trail);
          tint.setXYZ(n++, tone.r * f, tone.g * f, tone.b * f);
        }
      }
    }
    pos.needsUpdate = tint.needsUpdate = true;
  }
  return { root, update };
}
