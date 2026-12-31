// Festival dressing: strings of red lanterns (on cords from ropes between posts) over the market street and round the village square for 春节, 元宵 and
// 中秋 (glowing at night), and fireworks over the village on the nights of 春节 and 元宵.
import { newYearSky } from './newYearSky';
import { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { roadFrame } from '../game/layout';
import { MARKET_FROM, MARKET_ROAD, MARKET_TO } from '../game/props';
import { groundHeight } from '../game/world';

const LANTERN_FESTS = new Set(['春节', '元宵灯会', '中秋']);
const FIRE_FESTS = new Set(['春节', '元宵灯会']);
const BURSTS = 7, PER = 90;

export function Festive({ sim }: { sim: Sim }) {
  // Visible throughout the outdoor world, independent of game calendar, party and quality.
  const greeting = useMemo(newYearSky, []);
  useEffect(() => () => greeting.dispose(), [greeting]);
  useFrame(({ camera }) => {
    if (sim.indoor < 0) greeting.update(camera as THREE.PerspectiveCamera, Date.now());
  });
  const lan = useMemo(() => {
    // Every lantern hangs on a short cord from a sagging rope, and the ropes run between lacquered posts (they used to
    // float in the air). Ropes, cords and posts are one unit cylinder, instanced and stretched between two points.
    const spots: [number, number, number][] = [];
    const segs: { a: THREE.Vector3; b: THREE.Vector3; r: number; post: boolean }[] = [];
    const seg = (a: THREE.Vector3, b: THREE.Vector3, r: number, post = false) => segs.push({ a, b, r, post });
    const POST_H = 4.7;
    /** a run of lanterns along a path: pt(t) for t in [0, 1] gives x, z; lanterns at the given ts; posts at the ends */
    const run = (pt: (t: number) => [number, number], ts: number[], top: number, sag: number, lanY: (t: number, g: number) => number) => {
      const N = 10;
      const ropeY = (t: number) => {
        const [x, z] = pt(t);
        return groundHeight(x, z) + top - sag * Math.sin(Math.PI * t);
      };
      for (let i = 0; i < N; i++) {
        const [x0, z0] = pt(i / N), [x1, z1] = pt((i + 1) / N);
        seg(new THREE.Vector3(x0, ropeY(i / N), z0), new THREE.Vector3(x1, ropeY((i + 1) / N), z1), 0.014);
      }
      for (const t of ts) {
        const [x, z] = pt(t), g = groundHeight(x, z), y = lanY(t, g);
        spots.push([x, y, z]);
        seg(new THREE.Vector3(x, y + 0.24, z), new THREE.Vector3(x, ropeY(t), z), 0.008);
      }
    };
    const postAt = (x: number, z: number) => {
      const g = groundHeight(x, z);
      seg(new THREE.Vector3(x, g - 0.2, z), new THREE.Vector3(x, g + POST_H, z), 0.075, true);
    };
    // over the market street, both sides: a lantern every 4 m, a post every 16 m
    for (const s of [-1, 1]) {
      const at = (r: number): [number, number] => {
        const f = roadFrame(MARKET_ROAD, r);
        return [f.x + s * f.uz * 4.2, f.z - s * f.ux * 4.2];
      };
      for (let r0 = MARKET_FROM - 6; r0 < MARKET_TO + 6; r0 += 16) {
        const r1 = r0 + 16;
        postAt(...at(r0));
        if (r1 >= MARKET_TO + 6) postAt(...at(r1));
        run((t) => at(r0 + t * 16), [2, 6, 10, 14].map((d) => d / 16), 4.5, 0.35, (t, g) => g + 3.6 + Math.sin((r0 + t * 16) * 0.8) * 0.15);
      }
    }
    // round the village square: six posts on the ring, six lanterns between each pair
    for (let j = 0; j < 6; j++) {
      const a0 = (j / 6) * Math.PI * 2, a1 = ((j + 1) / 6) * Math.PI * 2;
      postAt(Math.cos(a0) * 12, Math.sin(a0) * 12);
      const pt = (t: number): [number, number] => {
        const a = a0 + (a1 - a0) * t;
        return [Math.cos(a) * 12, Math.sin(a) * 12];
      };
      run(pt, [0.5, 1.5, 2.5, 3.5, 4.5, 5.5].map((k) => k / 6), 4.35, 0.4, (_, g) => g + 3.4);
    }
    // a paper lantern: bellied, with flat gold-capped ends
    const prof = [[0.0, -0.24], [0.1, -0.24], [0.1, -0.21], [0.19, -0.15], [0.23, 0], [0.19, 0.15], [0.1, 0.21], [0.1, 0.24], [0, 0.24]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(prof, 12);
    const mat = new THREE.MeshStandardMaterial({ color: '#d4261c', emissive: '#ff4a1a', emissiveIntensity: 0.4, roughness: 0.6 });
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    im.userData.tag = 'festive'; // (穿模 audit: not a solid)
    const m = new THREE.Matrix4();
    spots.forEach((p, i) => im.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])));
    im.frustumCulled = false;
    im.visible = false;
    // the rigging: ropes and cords dark hemp, posts red lacquer
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
    const rig = new THREE.Group();
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), d = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const post of [false, true]) {
      const list = segs.filter((g) => g.post === post);
      const mesh = new THREE.InstancedMesh(cyl, new THREE.MeshStandardMaterial({ color: post ? '#7a2116' : '#3b2a1c', roughness: post ? 0.55 : 0.95, side: THREE.DoubleSide }), list.length);
      mesh.userData.tag = 'festive'; // (穿模 audit: not a solid)
      list.forEach((g, i) => {
        d.subVectors(g.b, g.a);
        const len = d.length();
        q.setFromUnitVectors(up, d.normalize());
        mid.addVectors(g.a, g.b).multiplyScalar(0.5);
        mesh.setMatrixAt(i, m.compose(mid, q, sc.set(g.r, len, g.r)));
      });
      mesh.castShadow = post;
      mesh.frustumCulled = false;
      rig.add(mesh);
    }
    rig.visible = false;
    return { im, mat, rig };
  }, []);
  const fw = useMemo(() => {
    const n = BURSTS * PER;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    pts.visible = false;
    const bursts = Array.from({ length: BURSTS }, (_, b) => ({ t: -b * 0.7, c: [0, 0, 0] as number[], vel: new Float32Array(PER * 3), o: [0, 0, 0] }));
    return { pts, pos, col, bursts, g };
  }, []);
  const tmp = useRef(new THREE.Color());
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.05);
    const c = sim.clock, out = sim.indoor < 0;
    const fest = c.festival?.name ?? '';
    lan.im.visible = lan.rig.visible = out && LANTERN_FESTS.has(fest);
    lan.mat.emissiveIntensity = c.night ? 2.2 : 0.4;
    const p = sim.player.pos;
    const on = out && FIRE_FESTS.has(fest) && c.night && Math.hypot(p[0], p[2]) < 400;
    fw.pts.visible = on;
    if (!on) return;
    for (let b = 0; b < BURSTS; b++) {
      const B = fw.bursts[b];
      B.t += dt;
      if (B.t > 2.6) {
        // a new shell bursts somewhere over the village
        B.t = 0;
        B.o = [(Math.random() - 0.5) * 90, 45 + Math.random() * 30, (Math.random() - 0.5) * 90];
        tmp.current.setHSL(Math.random(), 0.9, 0.6);
        B.c = [tmp.current.r, tmp.current.g, tmp.current.b];
        for (let i = 0; i < PER; i++) {
          const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), v = 13 + Math.random() * 4;
          B.vel.set([Math.cos(th) * s * v, u * v, Math.sin(th) * s * v], i * 3);
        }
      }
      const t = Math.max(0, B.t), fade = B.t < 0 ? 0 : Math.max(0, 1 - t / 2.4);
      for (let i = 0; i < PER; i++) {
        const k = (b * PER + i) * 3, drag = (1 - Math.exp(-t * 1.6)) / 1.6;
        fw.pos[k] = B.o[0] + B.vel[i * 3] * drag;
        fw.pos[k + 1] = B.o[1] + B.vel[i * 3 + 1] * drag - 2.5 * t * t;
        fw.pos[k + 2] = B.o[2] + B.vel[i * 3 + 2] * drag;
        fw.col[k] = B.c[0] * fade;
        fw.col[k + 1] = B.c[1] * fade;
        fw.col[k + 2] = B.c[2] * fade;
      }
    }
    fw.g.attributes.position.needsUpdate = true;
    fw.g.attributes.color.needsUpdate = true;
  });
  return (
    <>
      <primitive object={greeting.root} />
      <primitive object={lan.im} />
      <primitive object={lan.rig} />
      <primitive object={fw.pts} />
    </>
  );
}
