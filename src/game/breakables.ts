// 可打碎的东西 (owner: fights should touch the world): wine jars, crates, barrels and baskets stand about the bandit
// dens, the market, the tavern, the smithy and the inns. Any blow that reaches them (impacts.ts: swings, slams, beams,
// fire, a body thrown into them) breaks them: they fly apart (render/Breakables.tsx, render/env), some spill coins, a
// 血参, iron. They're back a few minutes later once you're away. Unbroken, they stand in your way like anything solid.
// Placed by a seeded hand so every player's world (and a 联机 guest's) has them in the same places.
import { scavWeapon } from './forge';
import type { Sim } from './sim';
import type { Impact } from './impacts';
import { DENS, DEN_R } from './foes';
import { groundHeight, inBuilding, pathDist, slopeAt, WATER_Y } from './world';
import { PLACES } from './places';
import { roadFrame } from './layout';
import { MARKET_FROM, MARKET_ROAD, MARKET_TO } from './props';
import { bag, earn } from './play';

export type BrKind = 'jar' | 'crate' | 'barrel' | 'basket';
export interface Breakable {
  id: number;
  kind: BrKind;
  x: number;
  z: number;
  y: number;
  yaw: number;
  /** a stack's second one sits on top of the first */
  top?: boolean;
  hp: number;
  broken: boolean;
  /** when it comes back (the sim's clock) */
  backAt: number;
  /** a den's: better things inside */
  den?: boolean;
}
export const BR_R: Record<BrKind, number> = { jar: 0.34, crate: 0.5, barrel: 0.42, basket: 0.36 };
export const BR_H: Record<BrKind, number> = { jar: 0.78, crate: 0.9, barrel: 1.05, basket: 0.55 };
const BR_HP: Record<BrKind, number> = { jar: 1, crate: 2, barrel: 2.2, basket: 0.8 };

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const BREAKABLES: Breakable[] = (() => {
  const out: Breakable[] = [];
  const R = rng(1108);
  const free = (x: number, z: number, r: number) => {
    const y = groundHeight(x, z);
    if (y < WATER_Y + 0.4 || slopeAt(x, z) > 0.35) return false;
    if (inBuilding(x, y + 0.4, z, r + 0.25) || inBuilding(x, y + 1.2, z, r + 0.25)) return false;
    return out.every((b) => Math.hypot(b.x - x, b.z - z) > BR_R[b.kind] + r + 0.15 || b.top);
  };
  const put = (kind: BrKind, x: number, z: number, den = false) => {
    if (!free(x, z, BR_R[kind])) return null;
    const b: Breakable = { id: out.length, kind, x, z, y: groundHeight(x, z), yaw: R() * Math.PI * 2, hp: BR_HP[kind], broken: false, backAt: 0, den };
    out.push(b);
    return b;
  };
  /** a little heap: a few things together round a point, sometimes a crate on a crate */
  const cluster = (x: number, z: number, kinds: BrKind[], den = false) => {
    let n = 0;
    for (let k = 0; k < kinds.length * 3 && n < kinds.length; k++) {
      const a = R() * Math.PI * 2, d = n === 0 ? 0 : 0.8 + R() * 0.9;
      const b = put(kinds[n], x + Math.cos(a) * d, z + Math.sin(a) * d, den);
      if (!b) continue;
      n++;
      if (b.kind === 'crate' && R() < 0.35) out.push({ ...b, id: out.length, top: true, yaw: b.yaw + (R() - 0.5) * 0.6, y: b.y + BR_H.crate, hp: BR_HP.crate });
    }
  };
  const pick = <T,>(xs: T[]) => xs[Math.floor(R() * xs.length)];
  // the dens: stores of plunder round the camp (not by the fire, not in the gate)
  for (const d of DENS) {
    if ((d as any).peak) continue;
    for (let c = 0; c < 3; c++) {
      for (let tries = 0; tries < 8; tries++) {
        const a = R() * Math.PI * 2, r = DEN_R * (0.45 + R() * 0.3);
        const x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r;
        if (Math.hypot(x - (d.x + 2.5), z - d.z) < 4) continue;
        const before = out.length;
        cluster(x, z, [pick<BrKind>(['crate', 'barrel', 'jar']), pick<BrKind>(['crate', 'jar', 'basket']), pick<BrKind>(['barrel', 'jar'])], true);
        if (out.length > before) break;
      }
    }
  }
  // 青石集: baskets and jars by the stalls, both sides of the street
  for (let r = MARKET_FROM + 4; r < MARKET_TO - 2; r += 9 + R() * 5)
    for (const s of [-1, 1]) {
      if (R() < 0.35) continue;
      const f = roadFrame(MARKET_ROAD, r);
      const off = 5.4 + R() * 1.2;
      cluster(f.x + s * f.uz * off, f.z - s * f.ux * off, [pick<BrKind>(['basket', 'jar']), pick<BrKind>(['basket', 'crate'])]);
    }
  // the tavern's wine jars, the smithy's barrels and crates, the inns' yards
  for (const p of PLACES) {
    const kinds: BrKind[][] | null =
      p.kind === 'tavern' ? [['jar', 'jar', 'jar'], ['jar', 'jar'], ['barrel', 'jar']]
      : p.kind === 'smithy' ? [['barrel', 'crate'], ['crate', 'barrel']]
      : p.kind === 'inn' ? [['crate', 'barrel'], ['jar', 'basket'], ['barrel', 'jar']]
      : null;
    if (!kinds) continue;
    for (const ks of kinds)
      for (let tries = 0; tries < 10; tries++) {
        const a = R() * Math.PI * 2, r = (p.kind === 'inn' ? 11 : 7.5) + R() * 3;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (pathDist(x, z) < 2.5) continue;
        const before = out.length;
        cluster(x, z, ks);
        if (out.length > before) break;
      }
  }
  return out;
})();

// a coarse grid, so pushing and breaking look only at what's near
const CELL = 8;
const GRID = new Map<string, Breakable[]>();
for (const b of BREAKABLES) {
  const k = Math.floor(b.x / CELL) + ',' + Math.floor(b.z / CELL);
  let l = GRID.get(k);
  if (!l) GRID.set(k, (l = []));
  l.push(b);
}
function near(x: number, z: number, r: number, f: (b: Breakable) => void) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) GRID.get(i + ',' + j)?.forEach(f);
}

/** keep a body out of what's still standing (the top of a stack is carried by the one below) */
export function pushOutOfBreakables(p: [number, number, number], r = 0.35) {
  near(p[0], p[2], 1.5, (b) => {
    if (b.broken || b.top) return;
    if (p[1] > b.y + BR_H[b.kind] * (b.kind === 'crate' && hasTop(b) ? 2 : 1) - 0.25) return; // standing on it
    const dx = p[0] - b.x, dz = p[2] - b.z, d = Math.hypot(dx, dz), m = BR_R[b.kind] + r;
    if (d < m && d > 1e-4) {
      p[0] = b.x + (dx / d) * m;
      p[2] = b.z + (dz / d) * m;
    }
  });
}
const hasTop = (b: Breakable) => BREAKABLES[b.id + 1]?.top && BREAKABLES[b.id + 1].x === b.x;

/** what an impact reaches, and how hard (a line's middle, an arc's front) */
function reach(im: Impact, b: Breakable) {
  const rr = BR_R[b.kind];
  if (Math.abs(b.y + 0.4 - im.y) > 3 && !im.air) return false;
  const dx = b.x - im.x, dz = b.z - im.z, d = Math.hypot(dx, dz);
  if (im.k === 'point' || im.k === 'ring') return d < im.r + rr;
  if (im.k === 'arc') {
    if (d > im.r + rr) return false;
    if (d < 0.9) return true;
    const fx = -Math.sin(im.yaw ?? 0), fz = -Math.cos(im.yaw ?? 0);
    return (dx * fx + dz * fz) / d > Math.cos(Math.min(Math.PI, (im.spread ?? 1) + 0.2));
  }
  const ex = (im.x2 ?? im.x) - im.x, ez = (im.z2 ?? im.z) - im.z, L2 = ex * ex + ez * ez || 1;
  const u = Math.max(0, Math.min(1, (dx * ex + dz * ez) / L2));
  return Math.hypot(b.x - (im.x + ex * u), b.z - (im.z + ez * u)) < im.r + rr;
}

/** the sim's breaks for the renderer: what broke, where, which way it was hit */
export interface BreakEv {
  id: number;
  kind: BrKind;
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  power: number;
  loot: string | null;
}
export function smash(s: Sim, im: Impact) {
  if (im.power < 0.2) return;
  const rad = im.k === 'line' ? Math.hypot((im.x2 ?? im.x) - im.x, (im.z2 ?? im.z) - im.z) + im.r : im.r;
  const cx = im.k === 'line' ? (im.x + (im.x2 ?? im.x)) / 2 : im.x, cz = im.k === 'line' ? (im.z + (im.z2 ?? im.z)) / 2 : im.z;
  near(cx, cz, rad + 1, (b) => {
    if (b.broken || !reach(im, b)) return;
    b.hp -= im.power * 3 * (im.el === 'fire' || im.el === 'thunder' ? 1.5 : 1);
    if (b.hp > 0) {
      (s.breakq ??= []).push({ id: b.id, kind: b.kind, x: b.x, y: b.y, z: b.z, dx: 0, dz: 0, power: -1, loot: null }); // a knock: it rocks
      return;
    }
    breakIt(s, b, im);
    // what stood on it comes down with it
    const up = BREAKABLES[b.id + 1];
    if (!b.top && up?.top && up.x === b.x && !up.broken) breakIt(s, up, im);
  });
}
function breakIt(s: Sim, b: Breakable, im: Impact) {
  b.broken = true;
  b.backAt = s.time + 180 + Math.random() * 120;
  let dx = b.x - im.x, dz = b.z - im.z;
  if (im.k === 'arc' || im.k === 'line') {
    dx = -Math.sin(im.yaw ?? Math.atan2(-((im.x2 ?? im.x) - im.x), -((im.z2 ?? im.z) - im.z)));
    dz = -Math.cos(im.yaw ?? Math.atan2(-((im.x2 ?? im.x) - im.x), -((im.z2 ?? im.z) - im.z)));
  }
  const dl = Math.hypot(dx, dz) || 1;
  // what was inside (only when you broke it: a raider's stray blow spills nothing for you)
  let loot: string | null = null;
  const mine = im.who === undefined || im.who === s.player.id || s.fighters[im.who]?.team === 'player' || s.fighters[im.who]?.team === 'ally';
  if (mine) {
    const r = Math.random(), good = b.den ? 1.6 : 1;
    if (b.kind === 'jar' && r < 0.32 * good) loot = 'coins';
    else if (b.kind === 'crate' && r < 0.22 * good) loot = 'iron';
    else if (b.kind === 'barrel' && r < 0.25 * good) loot = 'coins';
    else if (b.kind === 'basket' && r < 0.14 * good) loot = 'herb';
    // 拾荒: once in a while a weapon in the straw (forge.ts)
    if (b.kind !== 'basket' && Math.random() < 0.025 * good) scavWeapon(s, 0);
    if (loot === 'coins') {
      const n = Math.round((3 + Math.random() * 9) * (b.den ? 1.6 : 1));
      earn(s, n);
    } else if (loot === 'iron' || loot === 'herb') {
      const B = bag(s.progress);
      B[loot] = (B[loot] ?? 0) + 1;
      s.addFx({ kind: 'text', x: b.x, y: b.y + 1.4, z: b.z, max: 1.1, r: 0.8, color: loot === 'herb' ? '#fca5a5' : '#cbd5e1', text: loot === 'herb' ? '血参 +1' : '铁料 +1' });
    }
  }
  (s.breakq ??= []).push({ id: b.id, kind: b.kind, x: b.x, y: b.y, z: b.z, dx: dx / dl, dz: dz / dl, power: im.power, loot });
}

/** they come back while nobody's looking */
let tick = 0;
export function stepBreakables(s: Sim, dt: number) {
  if ((tick += dt) < 2) return;
  tick = 0;
  const p = s.player.pos;
  for (const b of BREAKABLES)
    if (b.broken && s.time > b.backAt && Math.hypot(b.x - p[0], b.z - p[2]) > 55) {
      b.broken = false;
      b.hp = BR_HP[b.kind];
    }
}

/** a dart, arrow or stone flying into a jar or crate: it breaks (or rocks), and the shot stops there */
export function shotBreaks(s: Sim, x: number, y: number, z: number, who: number) {
  let hit: Breakable | null = null;
  near(x, z, 1, (b) => {
    if (hit || b.broken) return;
    if (y < b.y - 0.1 || y > b.y + BR_H[b.kind] + 0.1) return;
    if (Math.hypot(b.x - x, b.z - z) < BR_R[b.kind] + 0.15) hit = b;
  });
  if (!hit) return false;
  const b = hit as Breakable;
  smash(s, { k: 'point', x: b.x, y: b.y + 0.4, z: b.z, r: 0.2, power: 0.45, el: 'blunt', src: 'shot', who });
  return true;
}
