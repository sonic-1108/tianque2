// Live fires: each flame is three crossed cards whose shader draws a licking teardrop of fire (noise rising through
// it, white-yellow at the heart, orange to red at the tips), plus a warm glow on the ground and a few sparks drifting
// up. One instanced draw for every fire on the map. (The den fires used to be a flat yellow cone.)
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const VERT = /* glsl */ `
attribute float aSeed;
attribute float aSize;
varying vec2 vUv;
varying float vSeed;
varying float vFog;
void main() {
  vUv = uv;
  vSeed = aSeed;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position * aSize, 1.0);
  vec4 mv = viewMatrix * wp;
  vFog = smoothstep(240.0, 900.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
varying float vFog;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
void main() {
  float t = uTime + vSeed * 17.0;
  vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
  // noise rising through the flame bends it and tears its edge
  float n = vn(vec2(p.x * 2.2 + vSeed * 9.0, p.y * 3.2 - t * 3.1)) * 0.6 + vn(vec2(p.x * 5.0, p.y * 6.0 - t * 5.3)) * 0.4;
  p.x += (n - 0.5) * 0.45 * p.y + sin(t * 2.3 + p.y * 3.0) * 0.06 * p.y;
  float w = (1.0 - p.y) * (0.55 + 0.45 * smoothstep(0.0, 0.35, p.y)); // wide low down, narrowing to a tip
  float body = 1.0 - smoothstep(w * 0.55, w, abs(p.x) + (n - 0.5) * 0.25);
  body *= 1.0 - smoothstep(0.55, 1.0, p.y + (n - 0.5) * 0.5);
  body *= smoothstep(0.0, 0.06, p.y);
  float heart = body * (1.0 - smoothstep(0.0, 0.55, abs(p.x) / max(w, 0.01) + p.y * 0.9));
  vec3 col = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.55, 0.08), smoothstep(0.1, 0.6, body));
  col = mix(col, vec3(1.0, 0.93, 0.62), heart);
  float a = body * (1.0 - vFog);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col * a * 1.6, a);
}`;

const GLOW_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vSeed;
varying float vFog;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float f = 0.85 + 0.15 * sin(uTime * 9.0 + vSeed * 30.0) * sin(uTime * 5.3 + vSeed * 11.0);
  float a = pow(max(0.0, 1.0 - d), 2.2) * 0.55 * f * (1.0 - vFog);
  if (a < 0.005) discard;
  gl_FragColor = vec4(vec3(1.0, 0.45, 0.12) * a, a);
}`;

/** three crossed cards, 1 wide and 1.5 tall, standing on y = 0 */
function flameGeo() {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(1, 1.5).translate(0, 0.75, 0);
    g.rotateY((k / 3) * Math.PI);
    parts.push(g);
  }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let base = 0;
  for (const g of parts) {
    pos.push(...(g.attributes.position.array as Float32Array));
    uv.push(...(g.attributes.uv.array as Float32Array));
    idx.push(...Array.from(g.index!.array as Uint16Array, (i) => i + base));
    base += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export interface FireSpot {
  x: number;
  y: number;
  z: number;
  /** flame height scale (1: a campfire, about 1.5 m) */
  s?: number;
}

export function Fires({ spots }: { spots: FireSpot[] }) {
  const made = useMemo(() => {
    const uTime = { value: 0 };
    const mk = (geo: THREE.BufferGeometry, frag: string, sizeOf: (s: number) => number, lift: number) => {
      const n = spots.length;
      const seeds = new Float32Array(n), sizes = new Float32Array(n);
      spots.forEach((p, i) => {
        seeds[i] = ((Math.sin(p.x * 12.9898 + p.z * 78.233) * 43758.5453) % 1 + 1) % 1;
        sizes[i] = sizeOf(p.s ?? 1);
      });
      geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
      geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(sizes, 1));
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime },
        vertexShader: VERT,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.userData.tag = 'fire'; // (穿模 audit: not a solid)
      const m = new THREE.Matrix4();
      spots.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p.x, p.y + lift, p.z)));
      im.frustumCulled = false;
      im.renderOrder = 5;
      return im;
    };
    const flames = mk(flameGeo(), FLAME_FRAG, (s) => s * 0.9, 0.05);
    const glow = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), GLOW_FRAG, (s) => s * 3.2, 0.06);
    return { uTime, flames, glow };
  }, [spots]);
  useFrame((_, dt) => {
    made.uTime.value += Math.min(dt, 0.1);
  });
  return (
    <>
      <primitive object={made.glow} />
      <primitive object={made.flames} />
    </>
  );
}
