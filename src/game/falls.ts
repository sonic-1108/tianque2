// 听瀑谷. Coordinates in the main world, metres. Shared by terrain, collision, navigation and art.
import {eastPath} from './jiangnan';
import { courtRoad } from './lanternCourt';
import { highTrailDist } from './skytrail';
import { nearOnLine } from './snowmap';
import { noise } from './noise';
import type { Sim } from './sim';

export const CX = -160,
  BRIDGE_Z = 176;
export const bells = [
  { x: CX, z: 144, name: '松风' },
  { x: CX - 36, z: 188, name: '石泉' },
  { x: CX + 36, z: 188, name: '飞雪' },
];
// From the south gate, fork away from the den before reaching the river.
export const trail = [
  [-16, 80, -0.8],
  [-47, 99, -0.4],
  [-74, 108, 0.7],
  [-102, 130, 1.4],
  [-138, 136, 1.2],
  [-160, 144, 1],
  [-184, 148, 0.7],
  [-193, 164, 0.35],
  [-192, 176, 0.35],
  [-196, 188, 1.6],
  [-199, 199, 3],
];
export const east = [
  [-160, 144, 1],
  [-140, 151, 0.85],
  [-128, 164, 0.35],
  [-128, 176, 0.35],
  [-124, 188, 1.6],
  [-120, 199, 3],
];
// Pines frame the rock walls. Lower trees mark the turns down by the water.
export const grove = [
  ...[
    [-251, 202],
    [-241, 200],
    [-256, 210],
    [-230, 218],
    [-251, 229],
    [-273, 223],
    [-236, 244],
    [-225, 235],
    [-256, 265],
    [-242, 277],
    [-204, 252],
    [-205, 233],
    [-179, 269],
    [-129, 282],
    [-90, 260],
    [-76, 244],
    [-83, 222],
    [-98, 209],
  ].map(([x, z]) => ({ x, z, s: 1.08, kind: 1 as const, pk: 'bamboo' as const })),
  ...[
    [-254, 239],
    [-267, 254],
    [-219, 261],
    [-211, 242],
    [-199, 230],
    [-134, 258],
    [-112, 255],
    [-101, 251],
    [-97, 239],
    [-107, 269],
    [-85, 269],
    [-66, 217],
    [-120, 221],
  ].map(([x, z]) => ({ x, z, s: 0.95, kind: 0 as const, pk: 'pine' as const })),
  ...[
    [-233, 272],
    [-218, 285],
    [-190, 263],
    [-121, 228],
    [-103, 257],
    [-94, 280],
    [-87, 239],
    [-66, 256],
    [-112, 212],
  ].map(([x, z]) => ({ x, z, s: 1.2, kind: 1 as const, pk: 'maple' as const })),
  ...[
    [-211, 156, 14],
    [-207, 166, 10],
    [-216, 182, 15],
    [-218, 193, 12],
    [-188, 207, 9],
    [-144, 213, 11],
    [-183, 224, 13],
    [-137, 235, 15],
    [-168, 243, 11],
    [-130, 205, 12],
    [-111, 182, 16],
    [-178, 156, 9],
    [-201, 149, 10],
  ].map(([x, z, h]) => ({ x, z, s: h / 9.5, kind: 0 as const, pk: 'pine' as const })),
  ...[
    [-153, 153],
    [-186, 185],
    [-117, 180],
    [-172, 141],
    [-141, 164],
    [-200, 174],
    [-126, 141],
  ].map(([x, z]) => ({ x, z, s: 1.2, kind: 1 as const, pk: 'blossom' as const })),
];
const inTrail = (x: number, z: number) => x >= -216 && x <= -8 && z >= 68 && z <= 212;
function closest(x: number, z: number) {
  const a = nearOnLine(trail, x, z),
    b = nearOnLine(east, x, z);
  return a.d < b.d ? a : b;
}
export const trailDist = (x: number, z: number) => Math.min(eastPath(x,z),courtRoad(x,z),highTrailDist(x, z), inTrail(x, z) ? closest(x, z).d : Infinity);
export const inPool = (x: number, z: number) => Math.abs(x - CX) < 32 && z > 148 && z < 220;
export const bridge = Array.from({ length: 48 }, (_, i) => {
  const t = i - 23.5;
  const y = 0.35 + 3.4 * (1 - (t / 24) ** 2);
  return { x: CX + t, y, z: BRIDGE_Z, underside: y - 1.11 - 2.8 * (Math.abs(t) / 24) ** 3 };
});
const fade = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function carveFalls(x: number, z: number, y: number) {
  if (x < -236 || x > -8 || z < 68 || z > 272) return y;
  const u = x - CX,
    w = Math.abs(u);
  if (w < 76 && z >= 116) {
    // Fluted buttresses on the two sides of a glacial bowl. Narrow head, shallow beach at the foot.
    const n = noise(x * 0.042, z * 0.036),
      r = Math.hypot(u * 0.99, (z - 189) * 0.8) + n * 3;
    const wall = fade(32, 62, r) * fade(146, 210, z) * (26 + 12 * n + 6 * noise(x * 0.11, z * 0.09));
    const shore = -5.4 + 5.75 * fade(13, 24, r);
    const ledge = 17 * fade(212, 216, z) + 38 * fade(228, 232, z);
    const floor = shore + (ledge + 0.65 - shore) * fade(212, 216, z);
    const scarp = fade(11, 32, w) * fade(195, 222, z) * (19 + 14 * n);
    const mix = (1 - fade(41, 76, w)) * fade(116, 151, z) * (1 - fade(240, 272, z));
    y += (floor + wall + scarp - y) * mix;
    if (z >= 216 && z <= 236) y += (ledge + 0.45 - y) * (1 - fade(10, 19, w));
    // Dry abutments, level with the bottom course of the bridge.
    const end = Math.hypot(w - 25, z - BRIDGE_Z);
    y += (0.35 - y) * (1 - fade(4, 9, end));
  }
  if (inTrail(x, z)) {
    const q = closest(x, z);
    y += (q.h - y) * (1 - fade(4, 11, q.d)) * fade(80, 101, z);
    for (const b of bells) y += ((b.z === 144 ? 1 : 1.6) - y) * (1 - fade(6, 10, Math.hypot(x - b.x, z - b.z)));
  }
  return y;
}

export const bellMask = (s: Sim) => (s.progress.done?.fallsDay === s.clock.day ? (s.progress.done?.fallsMask ?? 0) : 0);
export const pulse = (s: Sim, i: number) => 0.5 - 0.5 * Math.cos(s.time * (1.75 + i * 0.32) + i * 2.1 + s.clock.day);
export const hitZone = 0.19;
export function nearBell(s: Sim) {
  const [x, y, z] = s.player.pos;
  if (s.indoor >= 0 || y < -0.5 || y > 4.5 || Math.abs(x - CX) > 42 || z < 139 || z > 193) return -1;
  return bells.findIndex((b) => Math.hypot(x - b.x, z - b.z) < 4);
}
