// 云渡古道. Both directions share a single survey, including the individual planks.
// The fall separates the banks, so the trail distance never paints a road BELOW the bridge.
import { nearOnLine } from './snowmap';
import type { Sim } from './sim';

export const westBank = [
  [-199, 199, 3],
  [-222, 202, 9],
  [-244, 211, 17],
  [-266, 229, 29],
  [-260, 248, 39],
  [-236, 263, 52],
  [-212, 274, 65],
  [-196, 260, 78],
  [-196, 248, 84],
];
export const eastBank = [
  [-120, 199, 3],
  [-100, 201, 10],
  [-79, 209, 17],
  [-68, 232, 28],
  [-85, 252, 39],
  [-76, 275, 51],
  [-101, 285, 62],
  [-122, 267, 76],
  [-124, 248, 84],
];
export const tower = { x: -110, z: 238, y: 84 };
export const spanZ = 248;
export const spanY = (x: number) => 78 + 6 * ((x + 160) / 36) ** 2;
export const skyBridge = Array.from({ length: 72 }, (_, i) => {
  const x = -195.5 + i,
    y = spanY(x);
  return { x, y, z: spanZ, underside: y - 0.34 };
});
export const inHighlands = (x: number, z: number) => x >= -288 && x <= -52 && z >= 192 && z <= 308;
function bank(x: number, z: number) {
  return nearOnLine(x < -160 ? westBank : eastBank, x, z);
}
export function highTrailDist(x: number, z: number) {
  if (!inHighlands(x, z)) return Infinity;
  const d = bank(x, z).d;
  return Math.min(d, Math.hypot(x - tower.x, z - tower.z) - 6);
}
const fade = (a: number, b: number, d: number) => {
  const u = Math.max(0, Math.min(1, (d - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export function carveSkyTrail(x: number, z: number, y: number) {
  if (!inHighlands(x, z)) return y;
  const u = Math.abs(x + 160),
    v = Math.abs(z - spanZ);
  // Clear the underside, keep the spring feeding the waterfall, and form rock anchorages.
  if (u < 48 && v < 20) {
    const gorge = 56.6 + 0.2 * (z - 248) + 27.4 * fade(10, 36, u);
    y += (gorge - y) * (1 - fade(36, 48, u)) * (1 - fade(5, 16, v));
  }
  const q = bank(x, z);
  const w = (1 - fade(5.5, 15, q.d)) * fade(192, 196, z);
  y += (q.h - y) * w;
  const platform = Math.hypot(x - tower.x, z - tower.z);
  y += (tower.y - y) * (1 - fade(10, 18, platform));
  const anchor = Math.hypot(u - 36, z - spanZ);
  y += (84 - y) * (1 - fade(4, 9, anchor));
  // Run the land away from the first suspended plank, even at the two bends.
  if (u < 36 && v < 6) y = Math.min(y, 84 - (36 - u) * 0.79 + (v <= 2 ? 0 : (v - 2) * 1.1));
  // A channel down to the lip, shallow enough to step out of.
  if (u < 14 && z >= 236 && z <= 267) {
    const spring = 55.45 + 0.106 * (z - 236);
    y += (spring - y) * (1 - fade(5, 13, u)) * (1 - fade(256, 267, z));
  }
  return y;
}

export const courierPath = [...westBank, [-160, 248, 78], ...eastBank.slice().reverse()];
const gates: [number, string][] = [
  [0, '石泉驿'],
  [2, '竹影坡'],
  [4, '回风岬'],
  [6, '望云台'],
  [8, '西索门'],
  [9, '云中渡'],
  [10, '东索门'],
  [12, '雁回岭'],
  [14, '茶山口'],
  [16, '流霞坡'],
  [18, '飞雪驿'],
];
export const stations = gates.map(([k, name]) => {
  const [x, z, y] = courierPath[k];
  const a = courierPath[Math.max(0, k - 1)],
    b = courierPath[Math.min(k + 1, courierPath.length - 1)];
  const angle =
    k === 8 ? Math.PI * 0.75 : k === 10 ? Math.PI * 0.25 : k === 9 ? Math.PI / 2 : Math.atan2(b[0] - a[0], b[1] - a[1]);
  return { x, z, y, name, angle };
});
export const lastStation = stations.length - 1;
export type LightRun = { dir: 1 | -1; next: number; start: number };
export const runTarget = (s: Sim) => (s.lightRun ? stations[s.lightRun.next] : null);
export const bestTime = (s: Sim, dir: number) => s.progress.done?.[dir === 1 ? 'cloudEast' : 'cloudWest'];
export const runLimit = 100;
export function withinStation(s: Sim, i: number) {
  const [x, y, z] = s.player.pos,
    b = stations[i];
  return b && Math.abs(y - b.y) < 3.4 && Math.hypot(x - b.x, z - b.z) < 4;
}
export function startStation(s: Sim) {
  if (s.indoor >= 0 || s.player.hp <= 0 || s.riding >= 0 || s.game || s.dialog >= 0) return -1;
  return withinStation(s, 0) ? 0 : withinStation(s, lastStation) ? lastStation : -1;
}

// The reel beside the tower. The same gusts and line physics drive the viewer and game.
export const reel = { x: -119, y: 84, z: 240 };
export type KiteFlight = { tension: number; pull: boolean; steady: number; time: number };
export const newKite = (): KiteFlight => ({ tension: 0.46, pull: true, steady: 0, time: 0 });
export const kiteGoal = 6;
export const safeLine = (value: number) => value >= 0.28 && value <= 0.72;
export function advanceKite(k: KiteFlight, dt: number) {
  k.time += dt;
  const gust = 0.092 * Math.sin(k.time * 2.3) + 0.055 * Math.sin(k.time * 4.1);
  k.tension += dt * ((k.pull ? 0.29 : -0.29) + gust);
  if (safeLine(k.tension)) k.steady += dt;
  if (k.tension <= 0 || k.tension >= 1) return 'lost';
  return k.steady >= kiteGoal ? 'won' : 'flying';
}
export function atReel(s: Sim) {
  const [x, y, z] = s.player.pos;
  return (
    !s.lightRun &&
    s.indoor < 0 &&
    s.player.hp > 0 &&
    s.riding < 0 &&
    Math.abs(y - reel.y) < 3 &&
    Math.hypot(x - reel.x, z - reel.z) < 4.3
  );
}
