// 水战 on the water: rings spread from anyone wading or swimming as they move, a burst of spray when someone in the
// water is struck or lands, bigger for a giant. Pooled meshes on the water's surface (world.ts WATER_Y).
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { WATER_Y, groundHeight } from '../game/world';
import { bodyR, giantOf, type Tele } from '../game/giants';
import { WATER_U } from './season';

const RINGS = 24, DROPS = 180;
/** spray asked for from elsewhere (the river dragon breaking the surface): where, how many drops, how hard, a ring */
export const WATER_FX: { x: number; z: number; n: number; p: number; r?: number }[] = [];
type Spray = { x: number; z: number; n: number; power: number; due: number; yaw?: number; radius: number };

export function WaterFx({ sim }: { sim: Sim }) {
  const S = useMemo(() => {
    const root = new THREE.Group();
    // a ripple, not a drawn circle: a soft band, brightest a little inside its edge, fading out both ways
    const ringGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const rtex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.72, 'rgba(255,255,255,0)');
      g.addColorStop(0.86, 'rgba(255,255,255,0.75)');
      g.addColorStop(0.92, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    const rings = Array.from({ length: RINGS }, () => {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: rtex, color: '#e8f6ff', transparent: true, opacity: 0, depthWrite: false, fog: true }));
      m.visible = false;
      m.renderOrder = 3;
      root.add(m);
      return { m, t: 0, max: 1, r0: 0.3, r1: 1.6 };
    });
    const drops = Array.from({ length: DROPS }, () => ({
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 0, t: 0, crest: 0,
    }));
    const geo = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const style = new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', positions);
    geo.setAttribute('spray', style);
    geo.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 500 }, daylight: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec3 spray;
        uniform float scale;
        varying vec3 vSpray;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vSpray = spray;
          gl_PointSize = clamp(spray.x * scale / max(1.0, -mv.z), 1.0, 43.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float daylight;
        varying vec3 vSpray;
        void main() {
          vec2 uv = (gl_PointCoord - 0.5) * vec2(2.3, 1.9);
          float r = length(uv);
          if (r > 1.0) discard;
          float edge = 1.0 - smoothstep(0.37, 1.0, r);
          float highlight = 1.0 - smoothstep(0.0, 0.65, length(uv - vec2(-0.15, -0.22)));
          vec3 foam = mix(vec3(0.17, 0.58, 0.65), vec3(0.82, 1.0, 0.98), highlight);
          float light = mix(daylight, max(0.45, daylight), vSpray.z);
          gl_FragColor = vec4(foam * light, edge * vSpray.y);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    root.add(points);
    return {
      root, rings, drops, points, positions, style, nextDrop: 0, last: new Map<number, { ripple: number; hit: number }>(), clock: 0,
      serpentMarks: new Map<string, { landed: boolean; nextCurl: number; seen: number }>(), sprays: [] as Spray[],
    };
  }, []);

  const ring = (x: number, z: number, r0: number, r1: number, life: number) => {
    const it = S.rings.find((r) => r.t <= 0) ?? S.rings.reduce((a, b) => (a.t < b.t ? a : b));
    it.m.position.set(x, WATER_Y + 0.03, z);
    it.t = it.max = life;
    it.r0 = r0;
    it.r1 = r1;
    it.m.visible = true;
  };
  const splash = (x: number, z: number, n: number, power: number, yaw?: number) => {
    for (let k = 0; k < n; k++) {
      const d = S.drops[S.nextDrop];
      S.nextDrop = (S.nextDrop + 1) % DROPS;
      const a = yaw === undefined ? Math.random() * Math.PI * 2 : yaw + (Math.random() - 0.5) * 1.2;
      const out = (0.6 + Math.random()) * power * (yaw === undefined ? 1 : 2.4);
      d.pos.set(x + Math.cos(a) * 0.3 * power, WATER_Y + 0.1, z + Math.sin(a) * 0.3 * power);
      d.vel.set(Math.cos(a) * out, (2.5 + Math.random() * 3.5) * power, Math.sin(a) * out);
      d.size = (0.12 + Math.random() * 0.24) * Math.sqrt(power);
      d.t = 0.5 + Math.random() * 0.52;
      d.crest = power >= 1.3 ? 1 : 0;
    }
  };

  const serpentSplash = (t: Tele, inward: boolean) => {
    // Co-op replaces the telegraph objects each snapshot, so key by the mark's fixed footprint.
    const key = `${t.owner}:${t.shape}:${t.x}:${t.z}:${t.yaw}:${t.r}:${t.r2}`;
    let mark = S.serpentMarks.get(key);
    if (!mark) S.serpentMarks.set(key, (mark = { landed: false, nextCurl: 0, seen: S.clock }));
    mark.seen = S.clock;
    const schedule = (x: number, z: number, n: number, power: number, radius: number, delay = 0, yaw?: number) => {
      if (S.sprays.length >= 100 || groundHeight(x, z) > WATER_Y - 0.12) return;
      S.sprays.push({ x, z, n, power, radius, due: S.clock + delay, yaw });
    };
    if (t.t < t.wind) {
      if (t.shape === 'ring' && t.t >= mark.nextCurl) {
        mark.nextCurl = t.t + 0.1;
        const progress = t.t / t.wind;
        const radius = inward ? t.r + (t.r2 - t.r) * progress : t.r2 + (t.r - t.r2) * progress;
        for (let i = 0; i < 3; i++) {
          const a = t.t * 7 + i * Math.PI * 2 / 3;
          schedule(t.x + Math.cos(a) * radius, t.z + Math.sin(a) * radius, 3, 0.6 + progress, 1.5, 0, a + Math.PI / 2);
        }
      }
      return;
    }
    if (mark.landed) return;
    mark.landed = true;
    if (t.shape === 'line' || t.shape === 'cone') {
      const heading = -t.yaw - Math.PI / 2;
      const steps = t.shape === 'line' ? 5 : 3;
      for (let i = 1; i <= steps; i++) {
        const d = t.r * i / steps;
        const spread = t.shape === 'cone' ? Math.sin(t.r2) * d * 0.45 : t.r2 * 0.55;
        for (const side of [-1, 1]) {
          const x = t.x + Math.cos(heading) * d - Math.sin(heading) * spread * side;
          const z = t.z + Math.sin(heading) * d + Math.cos(heading) * spread * side;
          schedule(x, z, 5, 1.35, 2.8, (i - 1) * 0.035, heading);
        }
      }
    } else if (t.shape === 'ring' || t.r >= 9) {
      const radius = t.shape === 'ring' ? t.r2 + (t.r - t.r2) * 0.62 : t.r * 0.8;
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        schedule(t.x + Math.cos(a) * radius, t.z + Math.sin(a) * radius, 7, 1.65, 3.1, i * 0.017, a);
      }
      if (t.shape === 'circle') schedule(t.x, t.z, 12, 1.2, t.r + 2);
      else ring(t.x, t.z, t.r2, t.r + 1, 1.1);
    } else {
      const breach = t.r >= 5;
      schedule(t.x, t.z, breach ? 40 : 11, breach ? 2.65 : 1.3, t.r + 2);
      if (breach) schedule(t.x, t.z, 12, 1.1, t.r + 4, 0.16);
    }
  };

  useFrame((state, dt) => {
    S.clock += dt;
    const cam = state.camera.position;
    for (const f of sim.fighters) {
      const a = f as any;
      if (a.benched || a.away || f.hp <= 0) continue;
      if (Math.hypot(f.pos[0] - cam.x, f.pos[2] - cam.z) > 70) continue;
      const g = groundHeight(f.pos[0], f.pos[2]);
      if (g > WATER_Y - 0.25 || f.pos[1] > WATER_Y + 0.4) continue; // dry, or up out of it
      const big = bodyR(f);
      let L = S.last.get(f.id);
      if (!L) S.last.set(f.id, (L = { ripple: 0, hit: a.hitAt ?? 0 }));
      const sp = Math.hypot(f.vel[0], f.vel[2]);
      // rings as it moves (and slowly even standing: the water laps at it)
      if (S.clock - L.ripple > (sp > 0.5 ? 0.28 : 1.1)) {
        L.ripple = S.clock;
        const r = big > 0 ? big * 0.9 : 0.35;
        ring(f.pos[0], f.pos[2], r, r + (sp > 0.5 ? 1.6 : 0.8) + big * 0.6, sp > 0.5 ? 1.1 : 1.6);
        if (sp > 2) splash(f.pos[0] - f.vel[0] * 0.05, f.pos[2] - f.vel[2] * 0.05, big > 0 ? 6 : 2, big > 0 ? 1.6 : 0.5);
      }
      // struck in the water: spray
      if ((a.hitAt ?? 0) !== L.hit) {
        L.hit = a.hitAt ?? 0;
        splash(f.pos[0], f.pos[2], big > 0 ? 18 : a.hitHeavy ? 12 : 7, big > 0 ? 2.2 : a.hitHeavy ? 1.2 : 0.8);
        ring(f.pos[0], f.pos[2], 0.4, 2.6 + big, 0.9);
      }
    }
    // a giant's blow landing in the water throws a wall of it up
    for (const t of sim.teles)
      if (giantOf(sim.fighters[t.owner])?.look === 'serpent') {
        if (sim.indoor < 0 && Math.hypot(t.x - cam.x, t.z - cam.z) < 90) {
          const move = (sim.fighters[t.owner] as any).giant?.move?.m;
          serpentSplash(t, move?.id === 'whirl');
        }
      } else if (t.t >= t.wind && t.t - dt < t.wind && groundHeight(t.x, t.z) < WATER_Y - 0.3) {
        splash(t.x, t.z, 24, t.shape === 'circle' ? 1.6 + t.r * 0.1 : 1.4);
        ring(t.x, t.z, 0.5, t.r + 2, 1.4);
      }
    if (sim.indoor >= 0) S.sprays.length = 0;
    for (const [key, mark] of S.serpentMarks)
      if (S.clock - mark.seen > 0.4) S.serpentMarks.delete(key);
    for (let i = S.sprays.length - 1; i >= 0; i--) {
      const e = S.sprays[i];
      if (e.due > S.clock) continue;
      splash(e.x, e.z, e.n, e.power, e.yaw);
      if (e.yaw === undefined) ring(e.x, e.z, 0.35, e.radius, 1.25);
      S.sprays.splice(i, 1);
    }
    // white water by day, a dim grey under the moon (these are unlit: they must not glow at night)
    const lum = 0.16 + 0.84 * Math.min(1, Math.max(0, WATER_U.uDay.value));
    for (let e = WATER_FX.shift(); e; e = WATER_FX.shift()) {
      splash(e.x, e.z, e.n, e.p);
      if (e.r) ring(e.x, e.z, 0.5, e.r, 1.3);
    }
    for (const r of S.rings)
      if (r.t > 0) {
        r.t -= dt;
        const u = 1 - r.t / r.max, rr = r.r0 + (r.r1 - r.r0) * (1 - (1 - u) * (1 - u));
        r.m.scale.set(rr, 1, rr);
        (r.m.material as THREE.MeshBasicMaterial).color.setRGB(0.66 * lum, 0.94 * lum, lum);
        (r.m.material as THREE.MeshBasicMaterial).opacity = 0.52 * (1 - u) * Math.min(1, u * 6);
        if (r.t <= 0) r.m.visible = false;
      }
    let drawn = 0;
    for (const d of S.drops) {
      if (d.t <= 0) continue;
      d.t -= dt;
      d.vel.y -= 9.8 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.t <= 0 || d.pos.y < WATER_Y - 0.1) {
        d.t = 0;
        continue;
      }
      S.positions.setXYZ(drawn, d.pos.x, d.pos.y, d.pos.z);
      S.style.setXYZ(drawn++, d.size, Math.min(0.9, d.t * 1.6), d.crest);
    }
    S.points.geometry.setDrawRange(0, drawn);
    if (drawn > 0) {
      S.positions.needsUpdate = S.style.needsUpdate = true;
      S.points.material.uniforms.scale.value = state.size.height * state.gl.getPixelRatio();
      S.points.material.uniforms.daylight.value = lum;
    }
  });
  return <primitive object={S.root} />;
}
