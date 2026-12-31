// A five-minute circuit shared by spectators, guests and solo players. Sample by
// wall clock, never by frame count or by the distance to the nearest player.
import { den, shrines, arena, kings } from './celestials';

const [grove, , blades] = shrines;
type Point = [number, number];
const home: Point = [kings[1].x, kings[1].z];
const peach: Point = [449, 249],
  ring: Point = [531, 346],
  swords: Point = [589, 265];
const pause = 24;

// Bake a distance table so the long bends around the cave walls don't change gait.
function leg(from: string, to: string, seconds: number, ...points: Point[]) {
  const path = [{ x: points[0][0], z: points[0][1], d: 0 }];
  for (let i = 0; i < points.length - 1; i += 3) {
    const [a, b, c, d] = points.slice(i, i + 4);
    for (let j = 1; j <= 60; j++) {
      const t = j / 60,
        u = 1 - t;
      const coord = (k: number) => u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k];
      const x = coord(0),
        z = coord(1),
        prev = path[path.length - 1];
      path.push({ x, z, d: prev.d + Math.hypot(x - prev.x, z - prev.z) });
    }
  }
  const length = path[path.length - 1].d;
  function point(dist: number) {
    const d = Math.max(0, Math.min(dist, length));
    let lo = 0,
      hi = path.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (path[mid].d < d) lo = mid;
      else hi = mid;
    }
    const a = path[lo],
      b = path[hi],
      t = (d - a.d) / (b.d - a.d);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }
  function yaw(d: number) {
    const a = point(d - 0.8),
      b = point(d + 0.8);
    return Math.atan2(b.x - a.x, b.z - a.z);
  }
  return { from, to, seconds, length, point, yaw };
}

const route = [
  leg(den.name, grove.name, 51, home, [520, 267], [518, 252], [506, 250], [494, 248], [466, 248], peach),
  leg(grove.name, arena.name, 60, peach, [449, 279], [483, 331], ring),
  leg(arena.name, blades.name, 47, ring, [547, 333], [586, 301], swords),
  leg(blades.name, den.name, 46, swords, [577, 246], [552, 244], [534, 247], [521, 249], [520, 267], home),
];
export const patrolSeconds = route.reduce((total, l) => total + pause + l.seconds, 0);
export function bullPatrol(ms = Date.now()) {
  let t = (ms / 1000) % patrolSeconds;
  let i = 0;
  while (i < route.length - 1 && t >= pause + route[i].seconds) {
    t -= pause + route[i++].seconds;
  }
  const l = route[i],
    prev = route[(i + route.length - 1) % route.length];
  const walk = Math.max(0, t - pause),
    left = l.seconds - walk;
  // Linear acceleration/deceleration for the first/last second.
  const speed = l.length / (l.seconds - 1);
  const d =
    walk < 1 ? (speed * walk * walk) / 2 : left < 1 ? l.length - (speed * left * left) / 2 : speed * (walk - 0.5);
  let yaw = l.yaw(d);
  if (t < pause) {
    // Face the doorway, the peach trees, the duel or the sword forest before moving on.
    const landmark = [den, grove, arena, blades][i],
      here = l.point(0);
    const facing = i === 0 ? Math.PI : Math.atan2(landmark.x - here.x, landmark.z - here.z);
    const leaving = t > pause - 2.5;
    const incoming = leaving ? facing : prev.yaw(prev.length);
    const delta = (leaving ? yaw : facing) - incoming;
    const f = Math.min(1, (leaving ? t - pause + 2.5 : t) / 2.5);
    yaw = incoming + Math.atan2(Math.sin(delta), Math.cos(delta)) * f * f * (3 - 2 * f);
  }
  const motion = Math.min(1, walk, left);
  const cycle = (d * Math.PI) / 1.04;
  return {
    ...l.point(d),
    yaw,
    stop: i,
    elapsed: t,
    motion,
    lift: motion * Math.cos(cycle),
    stride: ((motion * 2) / Math.PI) * Math.asin(Math.sin(cycle)),
    place: t < pause ? l.from : l.to,
    resting: t < pause,
  };
}
