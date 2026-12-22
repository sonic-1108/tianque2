// 探索 (game/explore.ts) on the land: the hidden chests (their lids lift once opened, a glint over the shut ones when
// you're close), the 望景 cairns with their pennants, the 秘洞 mouths (a rock arch, the dark behind), and the 奇景 when
// it's their hour (flowers on the steppe, the aurora, golden poplar leaves, stars in the spring, butterflies, fireflies,
// the glowing sea, the glory round your shadow on 雪岭's summit).
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { lumpGeo } from './rockShape';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { ex, placed, wonderNow, type Chest, type Wonder } from '../game/explore';
import { groundHeight, WATER_Y } from '../game/world';
import { Builder, Built } from './build';
import { WATER_U } from './season';

const hash = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const rock = (b: Builder, x: number, y: number, z: number, sx: number, sy: number, sz: number, seed: number) => {
  const g = lumpGeo(seed, 2);
  g.scale(sx, sy, sz);
  g.rotateX(seed * 2.1);
  g.rotateZ(seed * 1.3);
  b.add('rock', g, x, y, z, seed * 6.28);
};
/** the cairns and the grotto mouths: built once, merged */
function buildMarks() {
  const b = new Builder();
  const { views, caves } = placed();
  for (const v of views) {
    const y = groundHeight(v.x, v.z);
    // a cairn of flat stones, a pole with a pennant and a string of prayer cloths to a stake
    for (let k = 0; k < 5; k++) {
      const s = 1.5 - k * 0.24;
      b.box('rock', v.x + (hash(k, v.x) - 0.5) * 0.15, y - 0.1 + k * 0.32, v.z + (hash(v.z, k) - 0.5) * 0.15, s, 0.34, s * 0.9, hash(k, v.z) * 3);
    }
    b.col('wood', v.x, y + 1.4, v.z, 0.05, 3.6, 6);
    b.box('red', v.x + 0.36, y + 4.1, v.z, 0.7, 0.5, 0.03);
    for (let k = 0; k < 6; k++) {
      const t = (k + 0.5) / 6, sx = v.x + t * 3.2, sz = v.z + t * 1.6;
      const colors = ['cloth', 'red', 'silk', 'gold', 'white', 'silk2'] as const;
      b.box(colors[k], sx, y + 4.4 - t * 3.6 - Math.sin(t * Math.PI) * 0.4 - 0.3, sz, 0.28, 0.36, 0.02, -0.46);
    }
    b.col('wood', v.x + 3.4, y - 0.2, v.z + 1.7, 0.04, 1.1, 5);
  }
  for (const c of caves) {
    const fx = Math.sin(c.rot), fz = Math.cos(c.rot), rx = Math.cos(c.rot), rz = -Math.sin(c.rot);
    const y0 = groundHeight(c.x, c.z);
    const at = (f: number, r: number) => [c.x + fx * f + rx * r, c.z + fz * f + rz * r] as const;
    // the arch over the mouth
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI;
      const [x, z] = at(0.2, Math.cos(a) * 2.5);
      rock(b, x, y0 + Math.sin(a) * 2.6 + 0.3, z, 0.9 + hash(k, c.x) * 0.5, 0.8 + hash(c.z, k) * 0.4, 0.9, hash(k, c.z));
    }
    // the hill it's cut in: a roof of rock running back, walls either side
    for (let k = 0; k < 10; k++) {
      const f = -0.8 - (k % 5) * 0.9, r = (k < 5 ? -1 : 1) * (1.6 + hash(k, 3) * 0.8);
      const [x, z] = at(f, r);
      rock(b, x, groundHeight(x, z) + 1.2, z, 1.4, 1.8, 1.4, hash(k, c.x + 1));
      const [x2, z2] = at(f - 0.4, r * 0.3);
      rock(b, x2, Math.max(groundHeight(x2, z2), y0) + 3.2 + hash(k) * 0.6, z2, 2.2, 1.1, 1.6, hash(c.z, k + 7));
    }
    // the dark inside (behind where the chest sits)
    const [dx, dz] = at(-2.6, 0);
    b.box('dark', dx, y0 - 0.2, dz, 4.2, 3.0, 1.6, c.rot);
  }
  return b.build();
}
/** one chest: body and a lid on a hinge at the back */
function ChestBox({ c, sim }: { c: Chest; sim: Sim }) {
  const g = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const glint = useRef<THREE.Sprite>(null);
  const y = useMemo(() => groundHeight(c.x, c.z), [c]);
  const rot = useMemo(() => (c.cave !== undefined ? placed().caves[c.cave].rot : hash(c.x, c.z) * 6.28), [c]);
  useFrame(({ camera, clock }) => {
    if (!g.current) return;
    const d = Math.hypot(camera.position.x - c.x, camera.position.z - c.z);
    g.current.visible = d < 140 && sim.indoor < 0;
    if (!g.current.visible) return;
    const open = !!ex(sim.progress).seen['c:' + c.id];
    if (lid.current) lid.current.rotation.x += ((open ? -1.9 : 0) - lid.current.rotation.x) * 0.1;
    if (glint.current) {
      glint.current.visible = !open && d < 28;
      const t = clock.elapsedTime + c.x;
      glint.current.scale.setScalar(0.5 + Math.max(0, Math.sin(t * 2.2)) * 0.9);
      (glint.current.material as THREE.SpriteMaterial).opacity = 0.35 + Math.max(0, Math.sin(t * 2.2)) * 0.6;
    }
  });
  return (
    <group ref={g} position={[c.x, y, c.z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.27, 0]} castShadow>
        <boxGeometry args={[0.9, 0.5, 0.58]} />
        <meshStandardMaterial color="#6b4423" roughness={0.85} />
      </mesh>
      {[-0.32, 0.32].map((x) => (
        <mesh key={x} position={[x, 0.27, 0]}>
          <boxGeometry args={[0.07, 0.52, 0.6]} />
          <meshStandardMaterial color="#8a6a32" metalness={0.6} roughness={0.45} />
        </mesh>
      ))}
      <group ref={lid} position={[0, 0.52, -0.29]}>
        <mesh position={[0, 0.07, 0.29]} castShadow>
          <boxGeometry args={[0.92, 0.14, 0.6]} />
          <meshStandardMaterial color="#5a381c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.03, 0.6]}>
          <boxGeometry args={[0.14, 0.16, 0.03]} />
          <meshStandardMaterial color="#b08a3a" metalness={0.7} roughness={0.4} />
        </mesh>
      </group>
      <sprite ref={glint} position={[0, 0.95, 0]} material={GLINT} />
    </group>
  );
}
const GLINT = (() => {
  if (typeof document === 'undefined') return null as any;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,250,220,1)');
  r.addColorStop(0.15, 'rgba(255,230,150,0.8)');
  r.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,250,230,0.9)';
  g.fillRect(30, 4, 4, 56);
  g.fillRect(4, 30, 56, 4);
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
})();

// ---------------------------------------------------------------- 奇景
const MODE: Record<Wonder['look'], number> = { flowers: 0, aurora: -1, goldleaves: 2, starwater: 3, butterflies: 4, fireflies: 5, glowsea: 6, sunrise: -1, glory: -1, lanterns: -1 };
const VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSeed;
uniform float uTime, uMode, uSize, uFade;
varying vec3 vColor;
varying float vA;
void main() {
  vec3 p = position;
  float s = aSeed * 6.2832, t = uTime;
  vA = 1.0;
  if (uMode == 2.0) { // leaves falling, drifting and spinning
    float H = 9.0;
    float f = fract(aSeed * 7.3 + t * (0.05 + aSeed * 0.04));
    p.y += H * (1.0 - f);
    p.x += sin(t * 0.7 + s) * 1.2 + f * 3.0;
    p.z += cos(t * 0.6 + s * 1.3) * 1.2;
    vA = smoothstep(0.0, 0.1, f) * smoothstep(1.0, 0.85, f);
  } else if (uMode == 3.0) { // stars in the water: twinkling
    vA = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(t * (1.5 + aSeed * 3.0) + s * 5.0), 4.0);
  } else if (uMode == 4.0) { // butterflies: loops round where they were made, bobbing
    float r = 1.0 + aSeed * 2.5;
    p.x += cos(t * (0.4 + aSeed * 0.5) + s) * r;
    p.z += sin(t * (0.5 + aSeed * 0.4) + s * 1.7) * r;
    p.y += sin(t * 2.1 + s) * 0.5 + 0.6;
    vA = 0.6 + 0.4 * abs(sin(t * 18.0 + s * 9.0)); // wings beating
  } else if (uMode == 5.0) { // fireflies: drift and blink
    p.x += sin(t * 0.3 + s) * 2.0;
    p.z += cos(t * 0.27 + s * 1.9) * 2.0;
    p.y += sin(t * 0.5 + s * 3.0) * 0.8;
    vA = smoothstep(0.2, 1.0, 0.5 + 0.5 * sin(t * (0.8 + aSeed) + s * 4.0));
  } else if (uMode == 6.0) { // the glowing sea: waves of light running in to the shore
    vA = pow(0.5 + 0.5 * sin(p.x * 0.35 + p.z * 0.12 - t * 1.6 + aSeed * 2.0), 3.0);
    p.y += sin(t * 1.3 + p.x * 0.2) * 0.06;
  }
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * (0.6 + aSeed * 0.8) * 320.0 / -mv.z, 1.0, 48.0);
  vA *= uFade;
}`;
const FRAG = /* glsl */ `
uniform float uMode;
varying vec3 vColor;
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float d = length(q);
  if (uMode == 0.0 || uMode == 2.0 || uMode == 4.0) {
    // petals and leaves: a solid round shape, a darker heart for flowers
    if (d > 0.5) discard;
    vec3 c = uMode == 0.0 ? mix(vColor, vColor * 0.45, smoothstep(0.18, 0.0, d)) : vColor;
    gl_FragColor = vec4(c, vA);
  } else {
    float a = exp(-d * d * 22.0) * vA;
    gl_FragColor = vec4(vColor * (1.0 + exp(-d * d * 120.0)), a);
  }
}`;
function points(w: Wonder) {
  const m = MODE[w.look];
  const n = m === 0 ? 6000 : m === 2 ? 900 : m === 3 ? 700 : m === 4 ? 260 : m === 5 ? 700 : 2600;
  const pos: number[] = [], col: number[] = [], seed: number[] = [];
  const pal: Record<number, string[]> = {
    0: ['#f2c94c', '#f2994a', '#bb6bd9', '#9b51e0', '#ffffff', '#eb5757', '#f6e7a1'],
    2: ['#f2c14e', '#e8a33d', '#f7d774', '#d98e2b'],
    3: ['#dfe9ff', '#ffffff', '#c7d6ff'],
    4: ['#ffd166', '#ef476f', '#ffffff', '#7bdff2', '#f78c6b'],
    5: ['#c6ff7a', '#e9ff9a', '#a6f05a'],
    6: ['#4fc3ff', '#7ae7ff', '#2f8cff'],
  };
  const c = new THREE.Color();
  for (let k = 0, tries = 0; k < n && tries < n * 30; tries++) {
    const a = hash(tries, 1) * Math.PI * 2, r = Math.sqrt(hash(tries, 2)) * w.r;
    const x = w.x + Math.cos(a) * r, z = w.z + Math.sin(a) * r;
    const g = groundHeight(x, z);
    let y = g;
    if (m === 0 || m === 4) { if (g < WATER_Y + 0.3) continue; y = g + (m === 0 ? 0.18 : 0); }
    else if (m === 2) { if (g < WATER_Y) continue; y = g + 0.2; }
    else if (m === 3) { if (g > WATER_Y - 0.3) continue; y = WATER_Y + 0.04; }
    else if (m === 5) { y = Math.max(g, WATER_Y) + 0.4 + hash(tries, 3) * 2.2; }
    else if (m === 6) { if (g > WATER_Y - 0.15 || g < WATER_Y - 3.5) continue; y = WATER_Y + 0.05; }
    pos.push(x, y, z);
    c.set(pal[m][Math.floor(hash(tries, 4) * pal[m].length)]);
    col.push(c.r, c.g, c.b);
    seed.push(hash(tries, 5));
    k++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(w.x, groundHeight(w.x, w.z), w.z), w.r + 20);
  const glow = m === 3 || m === 5 || m === 6;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { uTime: { value: 0 }, uMode: { value: m }, uSize: { value: m === 0 ? 0.32 : m === 4 ? 0.22 : m === 2 ? 0.2 : m === 6 ? 0.9 : 0.35 }, uFade: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  return new THREE.Points(geo, mat);
}
const AURORA_V = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += sin(p.x * 0.012 + uTime * 0.15) * 40.0 + sin(p.x * 0.031 - uTime * 0.23) * 14.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const AURORA_F = /* glsl */ `
uniform float uTime, uFade;
varying vec2 vUv;
void main() {
  float rays = 0.55 + 0.45 * sin(vUv.x * 90.0 + uTime * 0.6 + sin(vUv.x * 13.0 + uTime * 0.3) * 3.0);
  float h = vUv.y;
  float a = smoothstep(0.0, 0.18, h) * smoothstep(1.0, 0.35, h) * rays;
  a *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  vec3 c = mix(vec3(0.15, 1.0, 0.55), vec3(0.6, 0.3, 1.0), smoothstep(0.45, 1.0, h));
  gl_FragColor = vec4(c, a * 0.55 * uFade);
}`;
function Aurora({ w, fade }: { w: Wonder; fade: { v: number } }) {
  const u = useMemo(() => ({ uTime: { value: 0 }, uFade: { value: 0 } }), []);
  const y = useMemo(() => groundHeight(w.x, w.z), [w]);
  useFrame(({ clock }) => {
    u.uTime.value = clock.elapsedTime;
    u.uFade.value = fade.v;
  });
  return (
    <group position={[w.x, y + 150, w.z - 260]}>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[k * 60 - 60, k * 25, k * -70]} rotation={[0, k * 0.25 - 0.25, 0]} frustumCulled={false}>
          <planeGeometry args={[700, 160, 120, 1]} />
          <shaderMaterial vertexShader={AURORA_V} fragmentShader={AURORA_F} uniforms={u} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} fog={false} />
        </mesh>
      ))}
    </group>
  );
}
/** the glory on 雪岭: a ring of colours round your shadow on the cloud below, away from the sun */
function Glory({ fade }: { fade: { v: number } }) {
  const ref = useRef<THREE.Sprite>(null);
  const mat = useMemo(() => {
    if (typeof document === 'undefined') return null as any;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d')!;
    const r = g.createRadialGradient(128, 128, 40, 128, 128, 128);
    r.addColorStop(0, 'rgba(255,255,240,0.0)');
    r.addColorStop(0.35, 'rgba(255,255,230,0.35)');
    r.addColorStop(0.5, 'rgba(120,90,255,0.45)');
    r.addColorStop(0.6, 'rgba(60,170,255,0.45)');
    r.addColorStop(0.7, 'rgba(80,255,140,0.4)');
    r.addColorStop(0.8, 'rgba(255,240,80,0.4)');
    r.addColorStop(0.9, 'rgba(255,110,60,0.35)');
    r.addColorStop(1, 'rgba(255,60,60,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  }, []);
  useFrame(({ camera }) => {
    const s = ref.current;
    if (!s) return;
    const d = WATER_U.uSunDir.value;
    // opposite the sun, a little below the eye
    s.position.set(camera.position.x - d.x * 90, camera.position.y - 18, camera.position.z - d.z * 90);
    s.scale.setScalar(46);
    mat.opacity = fade.v;
  });
  return <sprite ref={ref} material={mat} />;
}
function WonderFx({ w, sim }: { w: Wonder; sim: Sim }) {
  const [obj, setObj] = useState<THREE.Points | null>(null);
  const [on, setOn] = useState(false);
  const fade = useMemo(() => ({ v: 0 }), []);
  useFrame(({ camera, clock }, dt) => {
    const near = sim.indoor < 0 && Math.hypot(camera.position.x - w.x, camera.position.z - w.z) < w.r + 220 && wonderNow(sim, w);
    fade.v = Math.max(0, Math.min(1, fade.v + (near ? dt : -dt) * 0.5));
    const show = fade.v > 0.001;
    if (show !== on) setOn(show);
    if (show && !obj && MODE[w.look] >= 0) setObj(points(w));
    if (obj) {
      obj.visible = show;
      const m = obj.material as THREE.ShaderMaterial;
      m.uniforms.uTime.value = clock.elapsedTime;
      m.uniforms.uFade.value = fade.v;
    }
  });
  return (
    <>
      {obj && <primitive object={obj} />}
      {on && w.look === 'aurora' && <Aurora w={w} fade={fade} />}
      {on && w.look === 'glory' && <Glory fade={fade} />}
    </>
  );
}

export function ExploreThings({ sim }: { sim: Sim }) {
  const marks = useMemo(buildMarks, []);
  const P = useMemo(() => placed(), []);
  return (
    <>
      <Built parts={marks} />
      {P.chests.map((c) => (
        <ChestBox key={c.id} c={c} sim={sim} />
      ))}
      {P.wonders.map((w) => (
        <WonderFx key={w.id} w={w} sim={sim} />
      ))}
    </>
  );
}
