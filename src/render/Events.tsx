// 江湖奇遇 on the land (game/events.ts): a tall purple pillar of light where it's happening (seen from far off), and
// its things: the merchant's cart and spilled crates, the falling star and its glowing crater, the treasure's circle
// and, once dug, the open chest.
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { groundHeight } from '../game/world';
import { fit } from '../game/props';
import { Prop } from './World';
import { Fires } from './Fire';

const PILLAR_V = /* glsl */ `
varying float vH;
varying vec3 vN;
varying vec3 vV;
void main() {
  vH = uv.y;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const PILLAR_F = /* glsl */ `
uniform float uTime;
uniform float uFade;
varying float vH;
varying vec3 vN;
varying vec3 vV;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.5);
  float band = 0.75 + 0.25 * sin(vH * 40.0 - uTime * 3.0);
  float a = (0.25 + 0.75 * rim) * (1.0 - smoothstep(0.15, 1.0, vH)) * band * uFade;
  gl_FragColor = vec4(vec3(0.72, 0.45, 1.0) * a, a);
}`;

export function Events({ sim }: { sim: Sim }) {
  const [key, setKey] = useState('');
  const S = useMemo(() => {
    const uni = { uTime: { value: 0 }, uFade: { value: 0 } };
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.4, 110, 20, 1, true).translate(0, 55, 0),
      new THREE.ShaderMaterial({ uniforms: uni, vertexShader: PILLAR_V, fragmentShader: PILLAR_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    pillar.frustumCulled = false;
    pillar.visible = false;
    // the treasure's circle: a thin ring of light on the ground
    const ring = new THREE.Mesh(new THREE.RingGeometry(21.6, 22, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.55, depthWrite: false }));
    ring.visible = false;
    // the falling star
    const star = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.2, 18, 10, 1, true).translate(0, -9, 0), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    star.visible = false;
    star.frustumCulled = false;
    // the meteor's iron: a dark lump glowing in its cracks, in a scorched hollow
    const iron = new THREE.Group();
    const lump = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 1), new THREE.MeshStandardMaterial({ color: '#2b211c', emissive: '#ff5a1a', emissiveIntensity: 1.4, roughness: 0.8 }));
    lump.position.y = 0.4;
    lump.castShadow = true;
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(5.5, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1c1612', roughness: 1, transparent: true, opacity: 0.85, depthWrite: false }));
    scorch.position.y = 0.06;
    iron.add(lump, scorch);
    iron.visible = false;
    // the dug-up chest
    const chest = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: '#6b3d1f', roughness: 0.8 }), brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.6, roughness: 0.4 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), wood);
    box.position.y = 0.3;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.7), wood);
    lid.position.set(0, 0.85, -0.3);
    lid.rotation.x = -1.1;
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.74), brass);
    band.position.y = 0.45;
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.55), new THREE.MeshBasicMaterial({ color: '#ffe08a' }));
    glow.position.y = 0.58;
    chest.add(box, lid, band, glow);
    chest.visible = false;
    return { uni, pillar, ring, star, iron, lump, chest, fell: -1 };
  }, []);
  const lastEv = useRef<object | null>(null);

  useFrame((_, dt) => {
    const ev = sim.ev.cur;
    S.uni.uTime.value += dt;
    const k = ev ? `${ev.kind}:${ev.at}:${ev.state === 'won' ? 'won' : 'on'}` : '';
    if (k !== key) setKey(k);
    if (ev !== lastEv.current) {
      lastEv.current = ev;
      S.fell = -1;
    }
    const out = sim.indoor < 0;
    if (!ev || !out) {
      S.pillar.visible = S.ring.visible = S.star.visible = S.iron.visible = S.chest.visible = false;
      return;
    }
    const y = groundHeight(ev.x, ev.z);
    const ended = ev.state === 'won' || ev.state === 'lost';
    const fade = ended ? Math.max(0, 1 - (ev.endT ?? 0) / 3) : 1;
    S.uni.uFade.value = fade;
    S.pillar.visible = fade > 0;
    S.pillar.position.set(ev.x, y, ev.z);
    // the treasure's circle while it's still being looked for
    S.ring.visible = ev.kind === 'treasure' && !ended;
    S.ring.position.set(ev.x, y + 0.15, ev.z);
    // the falling star: a streak from the sky in the first two seconds
    const age = sim.time - ev.at;
    if (ev.kind === 'meteor') {
      const T = 2.2;
      if (age < T) {
        const u = age / T;
        const from = new THREE.Vector3(ev.x + 160, y + 260, ev.z - 90), to = new THREE.Vector3(ev.x, y, ev.z);
        S.star.visible = true;
        S.star.position.lerpVectors(from, to, u * u);
        S.star.lookAt(from);
        S.star.rotateX(Math.PI / 2);
      } else {
        S.star.visible = false;
        if (S.fell < 0) {
          S.fell = sim.time;
          sim.addFx({ kind: 'ring', x: ev.x, y: y + 0.2, z: ev.z, max: 0.9, r: 8, color: '#ffb46b' });
        }
      }
      S.iron.visible = age >= T && !(ev.state === 'won');
      S.iron.position.set(ev.x, y, ev.z);
      (S.lump.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + 0.4 * Math.sin(sim.time * 3.1);
    } else {
      S.star.visible = false;
      S.iron.visible = false;
    }
    S.chest.visible = ev.kind === 'treasure' && ev.prog >= 1;
    if (S.chest.visible && ev.hx !== undefined) S.chest.position.set(ev.hx, groundHeight(ev.hx, ev.hz!), ev.hz!);
  });

  const ev = sim.ev.cur;
  const cart = ev && ev.kind === 'caravan' ? fit('v-cart.glb', 4.2) : null;
  return (
    <>
      <primitive object={S.pillar} />
      <primitive object={S.ring} />
      <primitive object={S.star} />
      <primitive object={S.iron} />
      <primitive object={S.chest} />
      {ev && key && cart && <Prop key={key} file="v-cart.glb" x={ev.x + 1.5} z={ev.z - 1} rot={0.6} scale={cart.scale} turn={cart.turn} lift={cart.lift} />}
      {ev && key && ev.kind === 'meteor' && ev.state !== 'won' && <Fires key={key} spots={[{ x: ev.x, y: groundHeight(ev.x, ev.z) + 0.6, z: ev.z, s: 0.8 }]} />}
    </>
  );
}
