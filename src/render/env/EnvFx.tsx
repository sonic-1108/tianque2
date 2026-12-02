// 打击和场景 (owner: blows must touch the world, deeply). Everything the sim says reached the ground (sim.envq, from
// game/impacts.ts), every thing broken (sim.breakq), every zone laid (fire, frost, poison ...), every shot that falls,
// every step in snow or mud becomes something in the place itself, chosen by what the ground is (surface.ts):
//   marks: cracks, craters, scorches that smoulder, frost, poison stains, a blade's gouge, lightning scars, footprints
//   things thrown up: dust (its colour the ground's), clods, stone chips and sparks, snow, splashes and rings on water,
//   mud after rain, splinters indoors, leaves shaken down from the trees round about, cut grass, embers
//   the grass bends away from the shock and lies flat, scorched black, frosted white, yellowed by poison (envU.ts)
//   the trees round a blow shudder; fire and thunder light the place; thunder at night lights the sky; in rain every
//   blow throws up a ring of mist
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../../game/sim';
import type { Impact, El } from '../../game/impacts';
import { colorEl } from '../../game/impacts';
import type { BreakEv } from '../../game/breakables';
import { groundHeight, TREES, WATER_Y } from '../../game/world';
import { weatherMix } from '../../game/clock';
import { WATER_FX } from '../WaterFx';
import { SEASON_U } from '../season';
import { Decals, type DecalKind } from './decals';
import { Bits, Puffs, type BitKind } from './particles';
import { pushImp, pushMark } from './envU';
import { surfaceAt, SURF_LOOK, type Surf } from './surface';
import { JUICE_VFX } from '../Juice';

/** a break's knock for the props to rock (render/Breakables.tsx reads it) */
export const BR_KNOCK = new Map<number, number>();

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const KIT_EL: Record<string, El> = { fire: 'fire', poison: 'poison', holy: 'holy', shadow: 'shadow', earth: 'earth', wood: 'wood', ice: 'ice', lightning: 'thunder', qi: 'qi', gold: 'gold', wind: 'wind', blood: 'blood', sound: 'sound', slam: 'earth', burst: 'blunt', slash: 'blade', thrust: 'blade', ring: 'qi' };
const TINT: Partial<Record<El, string>> = { fire: '#14100c', ice: '#dff1ff', thunder: '#1a1830', poison: '#55500e', shadow: '#0c0a14', holy: '#c9a24a', gold: '#b08a3a', wood: '#3a4a1c', blood: '#4a0a08', water: '#2a2520' };

export function EnvFx({ sim }: { sim: Sim }) {
  const S = useMemo(() => {
    const decals = new Decals(), puffs = new Puffs(), bits = new Bits();
    const root = new THREE.Group();
    root.add(decals.mesh, puffs.mesh, bits.group);
    const out = { decals, puffs, bits, root, n: 0, recent: [] as { x: number; z: number; el: string; t: number }[] };
    (globalThis as any).__T2_ENV = out; // for tests
    return out;
  }, []);
  const zonesSeen = useRef(new WeakSet<object>());
  const zoneT = useRef(new WeakMap<object, number>());
  const shots = useRef(new Map<number, { x: number; y: number; z: number; c: string }>());
  const steps = useRef(new Map<number, { x: number; z: number; side: number }>());
  const stepAcc = useRef(0);

  useFrame((state, dtRaw) => {
    const dt = Math.min(0.1, dtRaw);
    const t = state.clock.elapsedTime;
    const w = sim.weather;
    const wind: [number, number] = [Math.cos(w.windA) * w.wind * 3, Math.sin(w.windA) * w.wind * 3];
    const out = sim.indoor < 0;
    const light = out ? Math.max(0.12, Math.min(1, sim.clock.light * 1.2 + 0.1)) : 0.8;
    S.decals.uni.uTime.value = t;
    S.decals.uni.uLight.value = light;
    S.puffs.uni.uLight.value = light;
    const floor = (x: number, z: number) => sim.floorAt(x, z);
    const p = sim.player.pos;
    const rain = out ? Math.max(weatherMix(w, 'rain'), weatherMix(w, 'storm')) : 0;
    const vfx = JUICE_VFX.v;

    // ------------------------------------------------ helpers
    const dust = (x: number, y: number, z: number, n: number, col: string, spread: number, up: number, size: number, alpha = 0.55, life = 1.6) => {
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2, s = rnd(0.4, 1) * spread;
        S.puffs.add(x + Math.cos(a) * s * 0.3, y + rnd(0.05, 0.4), z + Math.sin(a) * s * 0.3, { size: size * rnd(0.6, 1.1), grow: size * rnd(0.6, 1.2), life: life * rnd(0.7, 1.3), alpha, color: col, vel: [Math.cos(a) * s * 2.2, up * rnd(0.4, 1), Math.sin(a) * s * 2.2], drag: 2.4, rise: 0.25 });
      }
    };
    const toss = (k: BitKind, x: number, y: number, z: number, n: number, col: string, speed: number, size: number, dir?: [number, number], life = 8, float = false) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = speed * rnd(0.4, 1.1);
        let vx = Math.cos(a) * sp * 0.6, vz = Math.sin(a) * sp * 0.6;
        if (dir) {
          vx = vx * 0.5 + dir[0] * sp;
          vz = vz * 0.5 + dir[1] * sp;
        }
        S.bits.add(k, x + rnd(-0.3, 0.3), y + rnd(0.1, 0.5), z + rnd(-0.3, 0.3), { size: size * rnd(0.5, 1.2), vel: [vx, sp * rnd(0.7, 1.3), vz], color: col, life: life * rnd(0.7, 1.3), bounce: 0.35, float });
      }
    };
    const mark = (kind: DecalKind, x: number, z: number, w: number, l: number, yaw: number, life: number, tint: string, opacity = 1, glow = 0) => S.decals.add(kind, x, z, w, l, yaw, floor, t, life, tint, opacity, glow);
    const leavesFrom = (x: number, z: number, reach: number, power: number) => {
      const sea = SEASON_U.uSeason.value;
      if (sea.w > 0.6 && w.snow < 0.3) return; // bare boughs
      let n = 0;
      for (const tr of TREES) {
        if (Math.abs(tr.x - x) > reach || Math.abs(tr.z - z) > reach || tr.kind === 2) continue;
        const d = Math.hypot(tr.x - x, tr.z - z);
        if (d > reach) continue;
        const g = groundHeight(tr.x, tr.z), h = g + 3.5 + tr.s * 3;
        const cnt = Math.round((4 + power * 8) * (1 - d / reach));
        const snowy = w.snow > 0.3 || SEASON_U.uSnowCover.value > 0.4;
        const col = snowy ? '#f4f8fc' : sea.z > 0.5 ? (Math.random() < 0.5 ? '#c2581c' : '#d9a23a') : sea.x > 0.6 && Math.random() < 0.3 ? '#f3b6c8' : '#4f7a2a';
        for (let k = 0; k < cnt; k++) S.bits.add(snowy ? 'snow' : 'leaf', tr.x + rnd(-2, 2), h + rnd(-1, 1.5), tr.z + rnd(-2, 2), { size: snowy ? rnd(0.06, 0.14) : rnd(0.07, 0.12), vel: [rnd(-1, 1), rnd(-0.5, 0.5), rnd(-1, 1)], color: col, life: 14, float: !snowy, bounce: 0 });
        if (++n > 4) break;
      }
    };
    /** samples over an impact's shape, for things thrown up all along it */
    const along = (im: Impact, n: number): [number, number][] => {
      const out2: [number, number][] = [];
      for (let k = 0; k < n; k++) {
        const u = n > 1 ? k / (n - 1) : 0.5;
        if (im.k === 'line') out2.push([im.x + ((im.x2 ?? im.x) - im.x) * u, im.z + ((im.z2 ?? im.z) - im.z) * u]);
        else if (im.k === 'arc') {
          const a = (im.yaw ?? 0) + ((u - 0.5) * 2) * (im.spread ?? 1);
          out2.push([im.x - Math.sin(a) * im.r * 0.75, im.z - Math.cos(a) * im.r * 0.75]);
        } else if (im.k === 'ring') {
          const a = u * Math.PI * 2;
          out2.push([im.x + Math.cos(a) * im.r, im.z + Math.sin(a) * im.r]);
        } else {
          const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * im.r * 0.6;
          out2.push([im.x + Math.cos(a) * d, im.z + Math.sin(a) * d]);
        }
      }
      return out2;
    };

    // ------------------------------------------------ one impact
    // the same blow again and again on one spot (a zone ticking ten times a second, a flurry): the ground is marked
    // once, the dust thins; each new blow still moves the grass
    const again = (im: Impact) => {
      const rr = Math.max(1, im.r * 0.5);
      for (const q of S.recent) if (q.el === im.el && t - q.t < 1.6 && Math.abs(q.x - im.x) < rr && Math.abs(q.z - im.z) < rr) return true;
      S.recent.push({ x: im.x, z: im.z, el: im.el, t });
      if (S.recent.length > 24) S.recent.shift();
      return false;
    };
    const react = (im: Impact) => {
      if (Math.abs(im.x - p[0]) > 90 || Math.abs(im.z - p[2]) > 90) return;
      const rep = im.src !== 'hit' && im.src !== 'melee' && im.src !== 'land' && again(im);
      const P = rep ? Math.min(im.power, 0.3) : im.power, el = im.el;
      const surf: Surf = surfaceAt(sim, im.x, im.z);
      const look = SURF_LOOK[surf];
      const g = floor(im.x, im.z);
      const onGround = !im.air && (sim.indoor >= 0 || im.y - g < 2.5);
      // the grass and trees feel it (even a swing's wind)
      const cx = im.k === 'arc' ? im.x - Math.sin(im.yaw ?? 0) * im.r * 0.5 : im.k === 'line' ? (im.x + (im.x2 ?? im.x)) / 2 : im.x;
      const cz = im.k === 'arc' ? im.z - Math.cos(im.yaw ?? 0) * im.r * 0.5 : im.k === 'line' ? (im.z + (im.z2 ?? im.z)) / 2 : im.z;
      const reach = im.k === 'line' ? Math.hypot((im.x2 ?? im.x) - im.x, (im.z2 ?? im.z) - im.z) * 0.5 + im.r : im.r + 1 + P * 2.5 * (el === 'sound' || el === 'wind' ? 2 : 1);
      if (out && (onGround || P >= 0.3)) pushImp(cx, cz, reach, t);
      if (out && P >= 0.55 && onGround) leavesFrom(cx, cz, reach + 4, P);
      if (im.src === 'melee' && im.air) {
        // a plain swing: only its wind (a little dust, a few blades of grass cut)
        if (surf === 'grass' && Math.random() < 0.5) toss('blade', cx, g, cz, 3, '#5f8a35', 2.5, 0.12, [-Math.sin(im.yaw ?? 0), -Math.cos(im.yaw ?? 0)], 4, true);
        else if (surf === 'snow') dust(cx, g, cz, 2, look.dust, 0.6, 0.6, 0.6, 0.35, 1);
        return;
      }
      // a body struck hard: a fine mist of blood off the wound (blades, claws, a berserker's blows), quickly gone
      if (im.src === 'hit' && P >= 0.45 && (el === 'blade' || el === 'blood' || el === 'blunt')) {
        const hy = im.y + 1.15;
        // (fine: a faint haze and a few drops that fall; big soft puffs read as red balls hanging in the air)
        for (let k = 0; k < 3; k++) S.puffs.add(im.x + rnd(-0.15, 0.15), hy + rnd(-0.15, 0.15), im.z + rnd(-0.15, 0.15), { size: 0.1, grow: 0.3, life: 0.35, alpha: 0.28, color: '#5a0808', vel: [rnd(-1.2, 1.2), rnd(-0.2, 0.8), rnd(-1.2, 1.2)], drag: 5, rise: -1 });
        toss('drop', im.x, hy - 0.4, im.z, 5, '#4f0606', 2.6, 0.022, undefined, 1.2);
        if (onGround && Math.random() < 0.5) mark('blood', im.x + rnd(-0.6, 0.6), im.z + rnd(-0.6, 0.6), 0.9, 0.9, Math.random() * 6.28, 25, '#4a0806', 0.7);
      }
      if (!onGround && el !== 'thunder') return;
      const n = Math.round((3 + P * 8 + im.r * 1.5) * (im.src === 'land' || im.src === 'dodge' ? 0.4 : im.src === 'hit' ? 0.6 : 1));
      const pts = along(im, Math.min(10, Math.max(1, Math.round(n / 2))));
      const yaw = im.k === 'line' ? Math.atan2((im.z2 ?? im.z) - im.z, (im.x2 ?? im.x) - im.x) : (im.yaw ?? Math.random() * 6.28);
      const len = im.k === 'line' ? Math.hypot((im.x2 ?? im.x) - im.x, (im.z2 ?? im.z) - im.z) : 0;
      const pushDir = (x: number, z: number): [number, number] => {
        const dx = x - im.x, dz = z - im.z, d = Math.hypot(dx, dz) || 1;
        return [dx / d, dz / d];
      };

      // ---- water: it splashes, no mark (unless it freezes)
      if (surf === 'water') {
        for (const [x, z] of pts.slice(0, 4)) WATER_FX.push({ x, z, n: Math.round(8 + P * 22), p: 3 + P * 6, r: Math.min(4, im.r) });
        dust(cx, WATER_Y + 0.2, cz, Math.round(2 + P * 4), '#e8f2fb', im.r * 0.6, 1.2, 1.4, 0.3, 2.2);
        // frost on water: a sheet of ice on the surface, not on the bottom
        if (el === 'ice') S.decals.add('frost', cx, cz, Math.max(2, im.r * 2.4), Math.max(2, im.r * 2.4), Math.random() * 6.28, () => WATER_Y + 0.02, t, 40, '#e8f6ff', 0.95, 2);
        if (el === 'fire') dust(cx, WATER_Y + 0.3, cz, 6, '#f1f5f9', im.r, 2.5, 1.6, 0.4, 2.8); // steam
        return;
      }

      // ---- the mark on the ground (not under every body struck: that's dust and the blood above)
      const big = P >= 1.2;
      const marks = !rep && im.src !== 'hit' && im.src !== 'kill' && im.src !== 'dodge' && im.src !== 'shot' && !(im.src === 'land' && P < 0.5);
      const markLife = 40 + P * 25;
      const sz = Math.max(1, (im.k === 'line' ? im.r * 2 : im.r * 2) * rnd(0.85, 1.15));
      const snowy = surf === 'snow';
      if (!marks) {
        // nothing laid down
      } else if (el === 'fire') {
        if (im.k === 'line') mark('scorch', cx, cz, sz * 0.9, len + sz * 0.5, yaw, markLife, TINT.fire!, 0.95, 1);
        else mark('scorch', cx, cz, sz * 1.1, sz * 1.1, Math.random() * 6.28, markLife, snowy ? '#5a5048' : TINT.fire!, 0.95, 1);
        if (surf === 'grass') pushMark(cx, cz, Math.max(1.2, reach * 0.6), t, 0);
      } else if (el === 'ice') {
        if (im.k === 'line') mark('frost', cx, cz, sz * 1.2, len + sz, yaw, markLife, TINT.ice!, 0.9, 2);
        else mark('frost', cx, cz, sz * 1.4, sz * 1.4, Math.random() * 6.28, markLife, TINT.ice!, 0.9, 2);
        if (surf === 'grass' || surf === 'dirt') pushMark(cx, cz, Math.max(1.2, reach * 0.6), t, 1);
      } else if (el === 'poison') {
        mark('stain', cx, cz, sz * 1.3, im.k === 'line' ? len + sz : sz * 1.3, yaw, markLife, TINT.poison!, 0.75);
        if (surf === 'grass') pushMark(cx, cz, Math.max(1.2, reach * 0.6), t, 2);
      } else if (el === 'thunder') {
        mark('crack', cx, cz, sz * 1.1, im.k === 'line' ? len + sz : sz * 1.1, yaw, markLife, TINT.thunder!, 0.9, 3);
        mark('scorch', cx, cz, sz * 0.6, sz * 0.6, Math.random() * 6.28, markLife, '#121016', 0.6);
      } else if (el === 'shadow') {
        mark('stain', cx, cz, sz * 1.2, im.k === 'line' ? len + sz : sz * 1.2, yaw, markLife * 0.6, TINT.shadow!, 0.6);
      } else if (el === 'holy' || el === 'gold') {
        if (P >= 0.5) mark('crack', cx, cz, sz, sz, Math.random() * 6.28, markLife * 0.7, snowy ? '#7a6a4a' : '#3a2e1a', 0.55);
      } else if (el === 'wood') {
        mark('stain', cx, cz, sz * 1.2, sz * 1.2, Math.random() * 6.28, markLife, TINT.wood!, 0.5);
      } else if (el === 'wind' || el === 'sound') {
        // no mark: wind and sound only move what's loose
      } else if (el === 'blade' || (im.k === 'line' && el !== 'earth' && el !== 'blunt')) {
        if (P >= 0.45) {
          if (im.k === 'arc') {
            // a curved furrow: three short gouges round the arc
            for (let k = -1; k <= 1; k++) {
              const a = (im.yaw ?? 0) + k * (im.spread ?? 1) * 0.55;
              const gx = im.x - Math.sin(a) * im.r * 0.7, gz = im.z - Math.cos(a) * im.r * 0.7;
              mark('gouge', gx, gz, 0.5 + P * 0.3, im.r * 0.7, -a, markLife, snowy ? '#8a9aac' : surf === 'stone' ? '#3a3834' : '#2a2016', 0.85);
            }
          } else mark('gouge', cx, cz, Math.max(0.6, im.r * 1.2), Math.max(1.5, len || im.r * 2), yaw, markLife, snowy ? '#8a9aac' : surf === 'stone' ? '#3a3834' : '#2a2016', 0.85);
          // the grass along the cut is torn down so the furrow shows
          if (surf === 'grass') for (const [x, z] of pts.slice(0, 4)) pushMark(x, z, Math.max(0.9, im.r * 1.2), t, 3);
        }
      } else if (P >= 0.45) {
        // blunt, earth, qi, blood: broken ground; a crater under the biggest
        // (torn turf and broken earth are dark soil, not black; paving cracks grey)
        const tint = snowy ? '#9fb0c2' : surf === 'stone' ? '#2a2826' : surf === 'wood' ? '#3a2a1a' : surf === 'mud' ? '#21190f' : surf === 'grass' ? '#3b2b1b' : '#33261a';
        const op = snowy ? 0.55 : surf === 'stone' ? 0.9 : 0.8;
        // one mark is never wider than real ground breaks under one blow (a crater ~5 m, a crack ~4 m, so its lines
        // stay hairline): a wider blow breaks the ground in several places round the middle instead
        const want = big ? sz * 1.5 : sz * 1.2, cap = big ? 5 : 4;
        if (big) mark('crater', cx, cz, Math.min(cap, want), Math.min(cap, want), Math.random() * 6.28, markLife * 1.3, tint, op);
        else mark(snowy ? 'stain' : 'crack', cx, cz, Math.min(cap, want), Math.min(cap, want), Math.random() * 6.28, markLife, tint, op);
        if (want > cap * 1.2 && !snowy) {
          const extra = Math.min(6, Math.round(((want / cap) ** 2 - 1) * 1.2));
          for (let k = 0; k < extra; k++) {
            const a = (k / extra) * 6.28 + rnd(-0.4, 0.4), d = want * rnd(0.22, 0.42), s2 = rnd(2.2, 3.4);
            mark('crack', cx + Math.cos(a) * d, cz + Math.sin(a) * d, s2, s2, Math.random() * 6.28, markLife * rnd(0.7, 1), tint, op * 0.85);
          }
        }
        if (el === 'blood' && (im.src === 'hit' || P >= 0.6)) mark('blood', cx + rnd(-0.5, 0.5), cz + rnd(-0.5, 0.5), 1.2, 1.2, Math.random() * 6.28, 30, '#5a0a08', 0.8);
        if (surf === 'grass') pushMark(cx, cz, Math.max(1.2, sz * 0.7), t, 3); // torn up: the broken ground shows
      }
      // ---- what's thrown up
      const dcol = el === 'fire' ? '#3a332e' : el === 'poison' ? '#6b8f2a' : el === 'ice' ? '#e6f3ff' : el === 'shadow' ? '#1c1828' : el === 'holy' || el === 'gold' ? '#e8cf8a' : look.dust;
      const dAlpha = (el === 'fire' ? 0.6 : el === 'poison' || el === 'shadow' ? 0.5 : snowy ? 0.7 : 0.42) * (im.src === 'hit' ? 0.6 : 1);
      for (const [x, z] of pts) {
        const gg = floor(x, z);
        dust(x, gg, z, Math.max(1, Math.round(n / pts.length)), dcol, 0.6 + P * 0.8, el === 'fire' ? 2.5 : 1 + P * 1.5, 0.7 + P * 0.9 + im.r * 0.1, dAlpha, el === 'fire' ? 2.6 : 1.4 + P);
      }
      // (bits: a few, small; a body struck throws up dirt only when it's hit hard)
      if (P >= 0.35 && (im.src !== 'hit' || P >= 0.5)) {
        const bit = look.bit, nb = im.src === 'hit' ? 2 : Math.round(1 + P * 5);
        for (const [x, z] of pts.slice(0, 5)) toss(bit, x, floor(x, z), z, Math.ceil(nb / Math.min(5, pts.length)), look.bits, 3 + P * 4, bit === 'snow' ? 0.09 : bit === 'drop' ? 0.04 : 0.045, im.k === 'point' || im.k === 'ring' ? pushDir(x, z) : [-Math.sin(im.yaw ?? yaw), -Math.cos(im.yaw ?? yaw)], 6);
        if (surf === 'grass' && (el === 'blade' || el === 'wind')) toss('blade', cx, g, cz, Math.round(3 + P * 6), '#5f8a35', 3, 0.13, undefined, 5, true);
        if (surf === 'stone' && (el === 'blade' || el === 'blunt' || el === 'gold') && vfx) vfx.sparkBurst(new THREE.Vector3(cx, g + 0.15, cz), Math.round(4 + P * 8), '#ffd9a0', 5, 0.05);
      }
      if (el === 'fire') {
        toss('ember', cx, g, cz, Math.round(4 + P * 10), '#ff8a2a', 2, 0.022, undefined, 1.2);
        vfx?.flash(new THREE.Vector3(cx, g + 1.2, cz), '#ff7a2a', 4 + P * 6, 1.2 + P, 10 + P * 4);
      }
      if (el === 'thunder') {
        vfx?.flash(new THREE.Vector3(cx, g + 2, cz), '#9fb4ff', 8 + P * 10, 0.35, 16);
        toss('ember', cx, g, cz, 6, '#bcd0ff', 3, 0.018, undefined, 0.6);
        if (out && sim.clock.light < 0.35 && w.flash <= 0) w.flash = 0.2; // the night sky lights up
      }
      if (el === 'ice') {
        toss('ice', cx, g, cz, Math.round(2 + P * 5), '#dff1ff', 3, 0.12, undefined, 6);
        dust(cx, g, cz, 3, '#eef7ff', im.r * 0.8, 0.4, 1.6, 0.35, 2.2);
      }
      if (el === 'poison') dust(cx, g, cz, Math.round(3 + P * 4), '#7fae3a', im.r * 0.7, 0.3, 1.8, 0.3, 3);
      // ---- rain: a ring of mist off the wet ground, and a spray
      if (rain > 0.3 && P >= 0.3) {
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          S.puffs.add(cx + Math.cos(a) * 0.4, g + 0.25, cz + Math.sin(a) * 0.4, { size: 0.8, grow: 2.2 + P * 2, life: 1.4, alpha: 0.28, color: '#e8eef4', vel: [Math.cos(a) * (3 + P * 3), 0.3, Math.sin(a) * (3 + P * 3)], drag: 2.5, rise: 0.15 });
        }
        toss('drop', cx, g, cz, Math.round(6 + P * 10), surf === 'mud' ? '#5a4632' : '#cfdbe6', 4, 0.04, undefined, 1);
      }
    };

    // ------------------------------------------------ the sim's impacts and breaks
    for (const im of sim.envq.splice(0)) {
      S.n++;
      react(im);
    }
    for (const b of sim.breakq.splice(0) as BreakEv[]) {
      if (Math.abs(b.x - p[0]) > 90 || Math.abs(b.z - p[2]) > 90) continue;
      if (b.power < 0) {
        BR_KNOCK.set(b.id, t);
        dust(b.x, b.y + 0.2, b.z, 2, '#a08463', 0.5, 0.6, 0.5, 0.35, 1);
        continue;
      }
      const dir: [number, number] = [b.dx, b.dz];
      const sp = 3 + b.power * 3;
      if (b.kind === 'jar') {
        toss('shard', b.x, b.y + 0.3, b.z, 12, '#3a2618', sp, 0.13, dir, 14);
        toss('shard', b.x, b.y + 0.6, b.z, 3, '#a8321e', sp * 0.8, 0.1, dir, 14); // the red cloth
        toss('drop', b.x, b.y + 0.4, b.z, 14, '#6b3a12', sp * 0.7, 0.05, dir, 1); // wine
        mark('stain', b.x + dir[0] * 0.5, b.z + dir[1] * 0.5, 1.6, 2.2, Math.atan2(dir[1], dir[0]), 50, '#3a2010', 0.6);
      } else if (b.kind === 'crate') {
        toss('plank', b.x, b.y + 0.4, b.z, 5, '#6e4e2c', sp, 0.38, dir, 16);
        toss('splinter', b.x, b.y + 0.4, b.z, 7, '#7a5a36', sp * 1.2, 0.05, dir, 10);
      } else if (b.kind === 'barrel') {
        toss('stave', b.x, b.y + 0.5, b.z, 7, '#5e4026', sp, 0.4, dir, 16);
        toss('plank', b.x, b.y + 0.5, b.z, 2, '#3a3a3a', sp * 0.8, 0.3, dir, 16); // the iron hoops
        toss('splinter', b.x, b.y + 0.5, b.z, 6, '#6e4e2c', sp * 1.2, 0.05, dir, 10);
      } else {
        toss('splinter', b.x, b.y + 0.3, b.z, 14, '#c9a86a', sp, 0.07, dir, 10);
        toss('clod', b.x, b.y + 0.3, b.z, 4, Math.random() < 0.5 ? '#8a9a3a' : '#c46a2a', sp * 0.6, 0.08, dir, 12); // greens, a turnip
      }
      dust(b.x, b.y + 0.2, b.z, 6, '#a89272', 0.9, 1.2, 0.8, 0.5, 1.5);
      if (b.loot === 'coins' && vfx) vfx.sparkBurst(new THREE.Vector3(b.x, b.y + 0.6, b.z), 14, '#ffd36a', 4, 0.06);
    }

    // ------------------------------------------------ zones: their mark when laid, their life while they last
    for (const zn of sim.zones) {
      if (Math.abs(zn.x - p[0]) > 90 || Math.abs(zn.z - p[2]) > 90) continue;
      const kit = (zn.data as any)?.kit;
      const el: El = (kit?.fx && KIT_EL[kit.fx]) || colorEl(zn.color, 'qi');
      if (!zonesSeen.current.has(zn)) {
        zonesSeen.current.add(zn);
        if (el === 'qi' || el === 'sound' || el === 'wind' || zn.r < 0.8) continue;
        const life = Math.min(90, zn.max + 25);
        if (kit?.line) {
          const fx = (zn.data as any).fx ?? 0, fz = (zn.data as any).fz ?? 1, L = kit.line;
          const cx = zn.x + fx * L * 0.5, cz = zn.z + fz * L * 0.5, yaw = Math.atan2(fz, fx);
          mark(el === 'fire' ? 'scorch' : el === 'ice' ? 'frost' : el === 'earth' ? 'crack' : 'stain', cx, cz, zn.r * 2.2, L, yaw, life, TINT[el] ?? '#241a10', 0.85, el === 'fire' ? 1 : el === 'ice' ? 2 : el === 'thunder' ? 3 : 0);
        } else {
          const kind: DecalKind = el === 'fire' ? 'scorch' : el === 'ice' ? 'frost' : el === 'earth' || el === 'thunder' ? 'crack' : 'stain';
          mark(kind, zn.x, zn.z, zn.r * 2.1, zn.r * 2.1, Math.random() * 6.28, life, TINT[el] ?? '#241a10', el === 'holy' || el === 'gold' ? 0.35 : 0.8, el === 'fire' ? 1 : el === 'ice' ? 2 : el === 'thunder' ? 3 : 0);
        }
        if (out) {
          const k = el === 'fire' ? 0 : el === 'ice' ? 1 : el === 'poison' ? 2 : -1;
          if (k >= 0) pushMark(zn.x, zn.z, zn.r + (kit?.line ? kit.line * 0.5 : 0), t, k as 0 | 1 | 2);
        }
      }
      // alive: fire smokes, crackles and lights; poison and frost breathe their mist
      const due = (zoneT.current.get(zn) ?? 0) - dt;
      if (due > 0) {
        zoneT.current.set(zn, due);
        continue;
      }
      zoneT.current.set(zn, 0.18);
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * zn.r;
      const x = zn.x + Math.cos(a) * d, z = zn.z + Math.sin(a) * d, g = floor(x, z);
      if (el === 'fire') {
        S.puffs.add(x, g + 0.5, z, { size: 0.8, grow: 1.6, life: 2.4, alpha: 0.45, color: '#2b2622', vel: [0, 1.2, 0], drag: 0.6, rise: 0.8 });
        toss('ember', x, g, z, 2, '#ffa040', 1.5, 0.02, undefined, 1);
        if (vfx && Math.random() < 0.3) vfx.flash(new THREE.Vector3(zn.x, g + 1, zn.z), '#ff7a2a', 3 + zn.r, 0.6, 8 + zn.r * 2);
      } else if (el === 'poison') S.puffs.add(x, g + 0.2, z, { size: 1, grow: 1.2, life: 2.6, alpha: 0.28, color: '#8dbb3c', vel: [0, 0.25, 0], drag: 1, rise: 0.05 });
      else if (el === 'ice') S.puffs.add(x, g + 0.1, z, { size: 0.9, grow: 1, life: 2.2, alpha: 0.25, color: '#eaf6ff', vel: [0, 0.1, 0], drag: 1, rise: -0.02 });
      else if (el === 'shadow') S.puffs.add(x, g + 0.2, z, { size: 1, grow: 1, life: 2, alpha: 0.35, color: '#14101e', vel: [0, 0.3, 0], drag: 1, rise: 0.1 });
    }

    // ------------------------------------------------ shots that fall: a puff where they land
    const live = new Set<number>();
    for (const pr of sim.proj) {
      const id = pr.id ?? -1;
      live.add(id);
      shots.current.set(id, { x: pr.pos[0], y: pr.pos[1], z: pr.pos[2], c: pr.color });
    }
    for (const [id, s] of shots.current)
      if (!live.has(id)) {
        shots.current.delete(id);
        const g = floor(s.x, s.z);
        if (s.y - g < 1.6) react({ k: 'point', x: s.x, y: g, z: s.z, r: 0.6, power: 0.3, el: colorEl(s.c, 'blunt'), src: 'shot', air: false });
      }

    // ------------------------------------------------ footprints in snow and mud, dust off a running stride
    stepAcc.current += dt;
    if (stepAcc.current > 0.05) {
      stepAcc.current = 0;
      for (const f of sim.fighters) {
        if (f.hp <= 0 || !f.grounded || (f as any).benched || (f as any).away || (f as any).ghost) continue;
        if (Math.abs(f.pos[0] - p[0]) > 32 || Math.abs(f.pos[2] - p[2]) > 32) continue;
        const st = steps.current.get(f.id);
        if (!st) {
          steps.current.set(f.id, { x: f.pos[0], z: f.pos[2], side: 1 });
          continue;
        }
        const d = Math.hypot(f.pos[0] - st.x, f.pos[2] - st.z);
        if (d < 0.8) continue;
        if (d > 3) {
          st.x = f.pos[0];
          st.z = f.pos[2];
          continue;
        }
        const hx = (f.pos[0] - st.x) / d, hz = (f.pos[2] - st.z) / d;
        st.x = f.pos[0];
        st.z = f.pos[2];
        st.side = -st.side;
        const surf = surfaceAt(sim, f.pos[0], f.pos[2]);
        const fx = f.pos[0] - hz * 0.13 * st.side, fz = f.pos[2] + hx * 0.13 * st.side;
        const yaw = Math.atan2(-hx, hz);
        if (surf === 'snow') {
          mark('print', fx, fz, 0.36, 0.22, yaw, 40, '#8094aa', 0.6);
          if (Math.random() < 0.4) dust(fx, floor(fx, fz), fz, 1, '#f4f8fc', 0.3, 0.4, 0.35, 0.4, 0.8);
        } else if (surf === 'mud') mark('print', fx, fz, 0.34, 0.2, yaw, 30, '#2e2216', 0.55);
        else if ((surf === 'dirt' || surf === 'grass') && f.act === 'run' && f.id === sim.player.id && Math.random() < 0.35)
          dust(fx, floor(fx, fz), fz, 1, SURF_LOOK[surf].dust, 0.3, 0.3, 0.35, 0.2, 0.9);
      }
    }

    S.puffs.update(dt, wind);
    S.bits.update(dt, floor, wind);
  });
  return <primitive object={S.root} />;
}
