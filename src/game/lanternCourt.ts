// 九霄灯阙. All positions are on the same four metre terrain grid as the old mountain paths.
import { nearOnLine } from './snowmap';
import type { Sim } from './sim';

export const courtX = -176,
  courtY = 80;
export const ascent = [
  [
    [-212, 274, 65],
    [-220, 288, 70],
    [-204, 302, 76],
    [-176, 308, 80],
  ],
  [
    [-101, 285, 62],
    [-120, 295, 68],
    [-144, 302, 76],
    [-176, 308, 80],
  ],
];
export const sites = [
  { x: -216, z: 329, name: '惊雷台', action: '击鼓迎灯' },
  { x: -136, z: 329, name: '观星台', action: '校准浑仪' },
  { x: courtX, z: 335, name: '七星坛', action: '踏亮北斗' },
];
export const stars = [
  [8, -8],
  [4, -5],
  [2, 0],
  [-2, 3],
  [-8, 2],
  [-9, 8],
  [-3, 9],
].map(([x, z], i) => ({
  x: courtX + x,
  z: 335 + z,
  name: ['摇光', '开阳', '玉衡', '天权', '天玑', '天璇', '天枢'][i],
}));
export const halls = [
  { x: courtX, z: 366, w: 22, d: 10, h: 14 },
  ...[-216, -136].map((x) => ({ x, z: 354, w: 10, d: 7, h: 8 })),
];
export const pillars = [-14, -7, 7, 14].map((dx) => ({ x: courtX + dx, z: 311 }));
export const braziers = [-1, 1].flatMap((s) => [318, 328, 338, 348].map((z) => ({ x: courtX + s * 18, z })));
export const gardens = [-1, 1].flatMap((s) =>
  [
    [-45, 319],
    [-29, 343],
    [-29, 364],
  ].map(([u, z]) => ({ x: courtX + u * s, z })),
);
export const terraceRails = [-1, 1].flatMap((s) => [
  { x: courtX + 50 * s, z: 345, hx: 0.19, hz: 30 },
  { x: courtX + 35 * s, z: 315, hx: 15, hz: 0.19 },
]);
export const festivalSolids = [
  ...terraceRails.map((p) => ({ ...p, h: 1.26 })),
  ...gardens.map((p) => ({ ...p, hx: 2.1, hz: 2.1, h: 1.2 })),
  ...halls.map((a) => ({ x: a.x, z: a.z, hx: a.w, hz: a.d, h: a.h * 2 })),
  ...pillars.map((p) => ({ ...p, hx: 0.65, hz: 0.65, h: 12 })),
  ...braziers.map((p) => ({ ...p, hx: 0.68, hz: 0.68, h: 7.6 })),
  { x: -216, z: 334, hx: 6, hz: 1.6, h: 7 },
  { x: -136, z: 335, hx: 5.6, hz: 5.6, h: 13 },
];
function terrace(x: number, z: number) {
  const d = Math.max(Math.abs(x - courtX) - 51, Math.abs(z - 345) - 33);
  return Math.min(d, Math.hypot(x - courtX, z - 312) - 19);
}
const nearby = (x: number, z: number) => z > 270 && z < 406 && x > -260 && x < -79;
export function courtRoad(x: number, z: number) {
  if (!nearby(x, z)) return Infinity;
  return Math.min(terrace(x, z), nearOnLine(ascent[x < courtX ? 0 : 1], x, z).d);
}
const mix = (d: number) => {
  const u = Math.min(1, Math.max(0, d));
  return u * u * (3 - 2 * u);
};
export function carveCourt(x: number, z: number, y: number) {
  if (!nearby(x, z)) return y;
  const p = nearOnLine(ascent[x < courtX ? 0 : 1], x, z);
  y += (p.h - y) * (1 - mix((p.d - 5) / 13)) * mix((z - (x < courtX ? 274 : 285)) / 7);
  return y + (courtY - y) * (1 - mix((terrace(x, z) - 1) / 19));
}
export const beats = [1.6, 2.45, 3.3, 4.65, 5.3, 5.95, 6.8, 7.65];
export const beatWindow = 0.21;
export const stepLimit = 28;
export type Rite = { site: number; time: number; hits: number; used: number; flash: number };
export function beginRite(site: number): Rite {
  return { site, time: 0, hits: 0, used: 0, flash: 0 };
}
export function orbitAngle(r: Rite) {
  const a = r.time * (1.32 + 0.36 * r.hits) + 1.3 + 1.65 * r.hits;
  return Math.atan2(Math.sin(a), Math.cos(a)) * (r.hits === 1 ? -1 : 1);
}
export const orbitWindow = 0.48;
export function strike(r: Rite) {
  let ok = false;
  if (r.flash !== 0) return false;
  if (r.site === 0) {
    const i = beats.findIndex((t) => Math.abs(r.time - t) <= beatWindow);
    ok = i >= 0 && !(r.used & (1 << i));
    if (ok) r.used |= 1 << i;
  } else if (r.site === 1) ok = Math.abs(orbitAngle(r)) <= orbitWindow;
  else return false;
  if (ok) r.hits++;
  else if (r.site === 1) r.time += 0.45;
  r.flash = ok ? 0.32 : -0.22;
  return ok;
}
export function advanceRite(r: Rite, dt: number, x: number, z: number) {
  r.time += dt;
  r.flash = Math.sign(r.flash) * Math.max(0, Math.abs(r.flash) - dt);
  if (r.site === 2 && r.time > stepLimit) return 'lost';
  if (r.site === 2 && r.hits < stars.length) {
    const next = stars[r.hits];
    if (Math.hypot(next.x - x, next.z - z) < 1.95) {
      r.hits++;
      r.flash = 0.4;
    }
  }
  if (r.site === 0) return r.time < 8.05 ? 'playing' : r.hits >= 6 ? 'won' : 'lost';
  if (r.hits >= (r.site === 1 ? 3 : stars.length)) return 'won';
  return r.time > (r.site === 1 ? 24 : stepLimit) ? 'lost' : 'playing';
}
export function riteText(r: Rite) {
  if (r.site === 0) return '金点到线按 F · 八拍中六拍　' + r.hits + ' / 8';
  if (r.site === 1) return '指针进入青色区按 F　' + r.hits + ' / 3　' + Math.ceil(24 - r.time) + ' 秒';
  return '踏亮 ' + (stars[r.hits]?.name ?? '北斗') + '　' + r.hits + ' / 7　' + Math.ceil(stepLimit - r.time) + ' 秒';
}
export function courtSite(s: Sim) {
  if (s.indoor >= 0 || s.player.hp <= 0 || s.riding >= 0 || s.lightRun || s.game || s.dialog >= 0) return -1;
  const [x, y, z] = s.player.pos;
  if (Math.abs(y - courtY) > 3 || z < 310 || z > 352) return -1;
  return sites.findIndex((p, i) => Math.hypot(p.x - x, p.z - z) < (i === 2 ? (s.riteTrial?.site === 2 ? 16 : 5) : 5.5));
}
export function beatPosition(time: number, beat: number) {
  return 32 + (beat - time) * 32;
}
export function pointer(r: Rite) {
  return r.site === 0 ? 32 : 50 + (orbitAngle(r) * 50) / Math.PI;
}
