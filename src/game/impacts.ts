// 打击落地 (owner: fights had no effect on the world around them). Every blow that reaches the ground, every slam,
// sweep, beam, fire, frost, palm and landing is turned into one Impact: where, what shape, how hard, of what element.
// The sim breaks what's breakable inside it (breakables.ts) and queues it for the renderer (sim.envq), which marks the
// ground, throws up dust, debris, water, snow, bends the grass, shakes the trees and lights the place (render/env).
// Pure: read from the sim's effect calls and events, so every move, old and new, reaches the world without each move
// having to say so.
import { groundHeight } from './world';

export type El = 'blade' | 'blunt' | 'fire' | 'ice' | 'thunder' | 'poison' | 'wind' | 'water' | 'earth' | 'gold' | 'wood' | 'holy' | 'shadow' | 'qi' | 'sound' | 'blood';
export interface Impact {
  /** point (a round blow), ring (a shock spreading), arc (a sweep in front), line (a beam, a thrust, a charge) */
  k: 'point' | 'ring' | 'arc' | 'line';
  x: number;
  y: number;
  z: number;
  /** point / ring: radius; arc: reach; line: half its width */
  r: number;
  /** line: the far end */
  x2?: number;
  z2?: number;
  /** arc: facing and half-angle */
  yaw?: number;
  spread?: number;
  /** 0.2 a light touch, 0.5 a solid blow, 1 a heavy slam, 2 an ultimate */
  power: number;
  el: El;
  color?: string;
  /** what made it (an effect's name, an event's kind) */
  src: string;
  /** up in the air: no mark on the ground, but the wind of it still reaches the grass */
  air?: boolean;
  /** who (a fighter id), when it was a fighter's own swing or fall */
  who?: number;
}

/** each house's element when a sweep, beam or circle names none */
export const HOUSE_EL: Record<string, El> = {
  kuangren: 'blood', anqi: 'blade', fanyin: 'gold', yingren: 'shadow', tianzi: 'gold', jiaoyi: 'gold', dixian: 'wood',
  jianke: 'blade', qiangwang: 'blade', quanshi: 'blunt', fushi: 'thunder', qinshi: 'sound', yushou: 'blood', duzong: 'poison',
  gongshou: 'wind', shuangdao: 'blade', qizong: 'qi', jiguan: 'earth',
};
/** an element from a colour, for effects that only carry one */
export function colorEl(c: unknown, dflt: El = 'qi'): El {
  if (typeof c !== 'string' || c[0] !== '#' || c.length < 7) return dflt;
  const r = parseInt(c.slice(1, 3), 16) / 255, g = parseInt(c.slice(3, 5), 16) / 255, b = parseInt(c.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = mx - mn;
  if (s < 0.12) return l > 0.75 ? 'qi' : l < 0.3 ? 'shadow' : 'earth';
  let h = 0;
  if (mx === r) h = ((g - b) / s + 6) % 6;
  else if (mx === g) h = (b - r) / s + 2;
  else h = (r - g) / s + 4;
  h *= 60;
  if (h < 20 || h >= 345) return l < 0.35 ? 'blood' : 'fire';
  if (h < 45) return 'fire';
  if (h < 65) return 'gold';
  if (h < 160) return 'poison';
  if (h < 200) return l > 0.6 ? 'ice' : 'water';
  if (h < 235) return 'ice';
  if (h < 300) return 'thunder';
  return 'shadow';
}
const P = (v: unknown): [number, number, number] | null => (Array.isArray(v) && v.length === 3 && typeof v[0] === 'number' ? (v as [number, number, number]) : null);
const nearGround = (p: [number, number, number], tol = 0.8) => Math.abs(p[1] - groundHeight(p[0], p[2])) < tol;

/** the ground-reaching part of one of the sim's effect calls (sim.vfx), if it has one */
export function fromVfx(n: string, a: any[]): Impact | null {
  const p = P(a[0]);
  switch (n) {
    case 'groundSlam': {
      if (!p) return null;
      const sc = Math.max(0.4, +a[1] || 1);
      // a slam breaks the ground whatever its colour (the old houses' colours are side colours: the bandits' are cold,
      // which read as frost under every slam of theirs); fire or frost that comes with it has its own call
      return { k: 'point', x: p[0], y: p[1], z: p[2], r: 1.2 + sc * 2.2, power: Math.min(1.6, 0.55 + sc * 0.5), el: 'earth', color: a[2], src: n };
    }
    case 'rocks':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: 1 + (+a[1] || 8) * 0.08, power: 0.5, el: 'earth', src: n } : null;
    case 'fireColumn':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: 1.3, power: 0.6, el: 'fire', color: a[2], src: n } : null;
    case 'iceSpikes':
    case 'icicleFall':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: Math.max(1, +(n === 'icicleFall' ? a[2] : a[1]) || 1.5), power: 0.6, el: 'ice', src: n } : null;
    case 'stoneSpikes':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: Math.max(1, +a[1] || 2), power: 0.7, el: 'earth', src: n } : null;
    case 'iceRing':
      return p ? { k: 'ring', x: p[0], y: p[1], z: p[2], r: Math.max(1.5, +a[2] || 4), power: 0.7, el: 'ice', src: n } : null;
    case 'iceLine': {
      const q = P(a[1]);
      return p && q ? { k: 'line', x: p[0], y: p[1], z: p[2], x2: q[0], z2: q[2], r: Math.max(0.6, +a[2] || 1.2), power: 0.7, el: 'ice', src: n } : null;
    }
    case 'ultimateImpact':
      return p ? { k: 'point', x: p[0], y: groundHeight(p[0], p[2]), z: p[2], r: 5, power: 2, el: 'blunt', src: n } : null;
    case 'palmStrike':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: 1.4 * (+a[1] || 1), power: 0.8, el: 'gold', src: n } : null;
    case 'palmPush': {
      const d = P(a[1]);
      if (!p || !d) return null;
      const reach = +a[3] || 3;
      return { k: 'line', x: p[0], y: p[1], z: p[2], x2: p[0] + d[0] * reach * 1.6, z2: p[2] + d[2] * reach * 1.6, r: 1 * (+a[2] || 1), power: 0.6, el: 'qi', src: n, air: true };
    }
    case 'chargeWave': {
      const d = P(a[1]);
      return p && d ? { k: 'line', x: p[0], y: p[1], z: p[2], x2: p[0] + d[0] * 6, z2: p[2] + d[2] * 6, r: 1, power: 0.5, el: 'wind', color: a[2], src: n } : null;
    }
    case 'tracer': {
      const q = P(a[1]);
      return p && q ? { k: 'line', x: p[0], y: p[1], z: p[2], x2: q[0], z2: q[2], r: 0.45, power: 0.35, el: 'blade', color: a[2], src: n, air: true } : null;
    }
    case 'chain': {
      // (the shadow house's hook and chain, not lightning)
      const q = P(a[1]);
      return q ? { k: 'point', x: q[0], y: q[1], z: q[2], r: 0.6, power: 0.3, el: 'blunt', src: n, air: true } : null;
    }
    case 'bolt': {
      const q = P(a[1]);
      return q ? { k: 'point', x: q[0], y: q[1], z: q[2], r: 1.3, power: 0.75, el: 'thunder', src: n, air: !nearGround(q, 1.2) } : null;
    }
    case 'kitArc': {
      if (!p) return null;
      const r = +a[2] || 2.5, heavy = (+a[5] || 0) >= 0.3;
      return { k: 'arc', x: p[0], y: p[1], z: p[2], yaw: +a[1] || 0, r, spread: Math.min(Math.PI, +a[3] || 1), power: heavy ? 0.75 : 0.45, el: HOUSE_EL[a[7]] ?? colorEl(a[4], 'blade'), color: a[4], src: n };
    }
    case 'kitBeam': {
      const q = P(a[1]);
      if (!p || !q) return null;
      const heavy = (+a[4] || 0) >= 0.35;
      return { k: 'line', x: p[0], y: p[1], z: p[2], x2: q[0], z2: q[2], r: Math.max(0.5, (+a[2] || 1.5) * 0.5), power: heavy ? 0.8 : 0.5, el: HOUSE_EL[a[5]] ?? colorEl(a[3], 'qi'), color: a[3], src: n };
    }
    case 'kitSigil':
      return p ? { k: 'point', x: p[0], y: p[1], z: p[2], r: Math.max(1.5, +a[1] || 3), power: 0.7, el: HOUSE_EL[a[5]] ?? colorEl(a[2], 'qi'), color: a[2], src: n } : null;
    case 'ring': {
      // only a ring laid on the ground, and big enough to be a shock (the small ones are marks round a body)
      if (!p || !nearGround(p, 0.5) || (+a[1] || 0) < 1.6) return null;
      return { k: 'ring', x: p[0], y: p[1], z: p[2], r: +a[1], power: Math.min(0.9, 0.25 + (+a[1] || 0) * 0.07), el: 'qi', color: a[2], src: n }; // (a ring's colour is its house's: a shock, not an element)
    }
  }
  return null;
}
