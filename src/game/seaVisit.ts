// The guest follows the same wall clock as the duel. No save, combat spawn or host authority needed.
import { arena, duelDuration } from './celestials';
import { groundHeight, WATER_Y } from './world';

export const seaLead = 180;
export const seaStart = 3600 - seaLead;
const returnTime = 60;

// Map the longer approach onto the existing route. Keep the return leg at its original pace.
function approach(elapsed: number) {
  if (elapsed < 7) return elapsed;
  if (elapsed < 31) return 7 + ((elapsed - 7) * 7) / 24;
  if (elapsed < 45) return 14 + ((elapsed - 31) * 10) / 14;
  if (elapsed >= 150) return 54 + Math.min(6, elapsed - 150);
  // Three 25-second stretches with two 15-second stops to survey the river and the arena.
  const leg = Math.floor((elapsed - 45) / 40);
  const s = Math.min(25, elapsed - 45 - leg * 40);
  const progress = (s < 1 ? 0.5 * s * s : s > 24 ? 24 - 0.5 * (25 - s) ** 2 : s - 0.5) / 24;
  return 24 + 10 * (leg + progress);
}
const { sin, cos, PI } = Math;
export function ease(t: number, a: number, b: number) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
export function waveHeight(x: number) {
  return WATER_Y + 0.15 + 5.38 * ease(x, 461, 472.5);
}
export function seaVisit(second: number) {
  const arriving = second >= seaStart,
    leaving = !arriving && second >= duelDuration;
  if (leaving && second >= duelDuration + returnTime) return null;
  const t = arriving ? second - 3600 : second;
  const elapsed = t + seaLead;
  const u = arriving ? approach(elapsed) : leaving ? returnTime - (t - duelDuration) : returnTime;
  const stop = (start: number) => ease(elapsed, start - 1, start + 1) * (1 - ease(elapsed, start + 14, start + 16));
  const survey = arriving ? stop(70) - stop(110) : 0;
  const walk = Math.max(0, Math.min(30, u - 24));
  const speed = Math.min(1, walk, 30 - walk) * (1 - Math.abs(survey));
  const distance = ((walk < 1 ? 0.5 * walk * walk : walk > 29 ? 29 - 0.5 * (30 - walk) ** 2 : walk - 0.5) * 62) / 29;
  const x = 462 + distance - 10 * (1 - ease(u, 3, 18));
  const z = 356 + 9 * ease(x, 506, 524);
  const y = Math.max(groundHeight(x, z), waveHeight(x) - 6 * ease(x, 472.5, 477));
  const slope = (9 / 18) * 6 * Math.max(0, (x - 506) / 18) * Math.max(0, (524 - x) / 18);
  const yaw = PI / 2 - Math.atan(slope) + 0.49 * survey + (leaving ? PI * (ease(u, 19, 23) - ease(u, 54, 58)) : 0);
  const dragon = ease(u, 2, 5) * (1 - ease(u, 15, 19));
  const man = ease(u, 17.5, 21.5);
  const label = leaving
    ? u > 22
      ? '龙王辞擂'
      : '蛟龙归水'
    : u < 14
      ? '覆海蛟龙 · 破水'
      : u < 24
        ? '龙王化形'
        : u < 54
          ? Math.abs(survey) > 0.9
            ? '龙王巡视'
            : '龙王赴擂'
          : arriving
            ? '龙王候战'
            : '龙王观战';
  return { x, y, z, yaw, t, u, speed, survey, distance, dragon, man, leaving, arriving, label };
}
export type SeaVisit = NonNullable<ReturnType<typeof seaVisit>>;
export function nearProcession(x: number, z: number) {
  return Math.hypot(x - Math.max(452, Math.min(arena.x, x)), z - 360) < 27;
}
// Look back from the bank, then drift alongside the procession and pull out to the ring.
export function processionShot(v: SeaVisit, aspect: number) {
  const { x, y, z, u } = v,
    reveal = ease(u, 13, 22),
    wide = ease(u, 49, 59);
  const range = (18 - 10.1 * reveal + 7 * wide) * Math.max(1, 1.26 / aspect);
  // Stay on the river side of the bluff until he climbs it. Pass outside the western posts.
  const a = 2.74 + 0.15 * sin(u * 0.37) - 1.77 * ease(u, 24, 35) - 0.58 * ease(u, 35, 46) - 0.92 * ease(u, 46, 55);
  const cx = Math.min(466 + 40 * ease(u, 25, 34) + 68 * ease(u, 34, 47), x + range * sin(a)),
    cz = z - range * cos(a);
  return {
    x: cx,
    y: Math.max(
      groundHeight(cx, cz) + 2.1,
      y + 7.9 - 5.1 * reveal + 5 * wide + 3.25 * ease(u, 22, 27) * (1 - ease(u, 28, 35)),
    ),
    z: cz,
    tx: x + wide * 8,
    ty: y + 3.9 - 1.69 * reveal + wide * 0.75,
    tz: z,
  };
}
