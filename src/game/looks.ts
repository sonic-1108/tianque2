// 一招一相 (owner: every move must look its own, not its house's sweep and circle again and again). A move may carry a
// Look: hooks the kit calls as the move plays (its cast, each action, each foe struck, its zone's ticks, its delayed
// blows, every frame while it runs) which draw it in its own shapes (lines through the air, things thrown up, the
// effect system's own calls, bent air). Where a Look draws an action, the house's generic sweep / strip / circle for
// it is left out (the world still feels the blow: kit.ts sends the impact). Pure: everything goes out through
// sim.vfx, so coop guests and the env pipeline see the same. The looks themselves are in looksKit.ts.
import type { Fighter, Zone } from './types';
import type { Sim } from './sim';
import type { Act, MoveSpec, Pet, ZoneAct } from './kit';
import { groundHeight } from './world';
import type { MoteKind, MoteMode, MoteOpts, StrokeOpts, StrokePath, StrokeStyle, V3 } from './lookTypes';

export interface ActRes {
  /** foes struck */
  list?: Fighter[];
  /** where (a zone, a delayed blow, a trap, a hit's centre) */
  x?: number;
  z?: number;
  /** a blink's start */
  from?: V3;
  /** the one aimed at */
  t?: Fighter | null;
  pets?: Pet[];
  /** delayed blows' spots */
  spots?: [number, number][];
}
export interface Look {
  /** at the press, in place of the house's circle and sparks */
  cast?(c: LookCtx): void;
  /** an action has run (res says what it did); its generic drawing was left out */
  act?(c: LookCtx, a: Act, i: number, res: ActRes, k: number): void;
  /** kinds of action this look leaves to the house's generic drawing */
  keep?: Act['k'][];
  /** each foe struck by this move (also by its shots); return false to keep the house's impact as well */
  hit?(c: LookCtx, o: Fighter, a: Act | null): void | boolean;
  /** this move's zone, each time it ticks */
  zone?(c: LookCtx, z: Zone, a: ZoneAct): void;
  /** a delayed blow landing (k: which of several) */
  fall?(c: LookCtx, x: number, z: number, r: number, k: number): void;
  /** every frame while the move runs (t from the start, after any charge) */
  tick?(c: LookCtx, t: number, dt: number): void;
  /** a dash's cut on someone it passes */
  dashHit?(c: LookCtx, o: Fighter): void;
  /** a leap or hop coming down */
  land?(c: LookCtx): void;
  /** a chain's jump from one to the next */
  jump?(c: LookCtx, a: Fighter, b: Fighter, k: number): void;
  /** strikes from above on each one (五雷正法) */
  strike?(c: LookCtx, o: Fighter, k: number): void;
  /** kept states going off: an orbit's blades each frame, a parry, an absorbed force let out, a seed bursting */
  orbit?(c: LookCtx, pts: V3[]): void;
  parry?(c: LookCtx, att: Fighter): void;
  release?(c: LookCtx, n: number): void;
  burst?(c: LookCtx, on: Fighter): void;
  revive?(c: LookCtx): void;
  /** the world's element where the look takes the sweep's place (else the house's) */
  el?: string;
  /** how render/KitAuras draws this move's standing zone under what the look draws: the house's lit disc (strength),
   * a circle (a sigil style, or none), a faint wall at its rim (strength), particles rising from it, a lit strip for a
   * line. A move with a look draws none of these unless it says so here: its zone shows by its own matter. */
  aura?: { disc?: number; sigil?: string | false; wall?: number; rise?: boolean; strip?: boolean };
}
export const LOOKS: Record<string, Look> = {};
export const look = (id: string, l: Look) => void (LOOKS[id] = l);

const gh = groundHeight;
/** what a look draws with: where the caster stands and faces, points round them, and the calls that draw */
export class LookCtx {
  fx: number;
  fz: number;
  constructor(public s: Sim, public f: Fighter, public m: MoveSpec | null, public color: string) {
    [this.fx, this.fz] = s.fwd(f);
  }
  get x() {
    return this.f.pos[0];
  }
  get y() {
    return this.f.pos[1];
  }
  get z() {
    return this.f.pos[2];
  }
  /** the facing as the sim counts it (forward is (-sin, -cos)) */
  get yaw() {
    return Math.atan2(-this.fx, -this.fz);
  }
  get rx() {
    return -this.fz;
  }
  get rz() {
    return this.fx;
  }
  g(x: number, z: number) {
    return gh(x, z);
  }
  /** d ahead, side to the right, h above the caster's feet */
  at(d = 0, side = 0, h = 1.1): V3 {
    return [this.x + this.fx * d + this.rx * side, this.y + h, this.z + this.fz * d + this.rz * side];
  }
  /** the same, h above the ground there */
  ga(d = 0, side = 0, h = 0.02): V3 {
    const x = this.x + this.fx * d + this.rx * side, z = this.z + this.fz * d + this.rz * side;
    return [x, gh(x, z) + h, z];
  }
  on(o: Fighter, h = 1.1): V3 {
    return [o.pos[0], o.pos[1] + h, o.pos[2]];
  }
  gon(x: number, z: number, h = 0.02): V3 {
    return [x, gh(x, z) + h, z];
  }
  yawTo(x: number, z: number) {
    return Math.atan2(-(x - this.x), -(z - this.z));
  }
  stroke(style: StrokeStyle, path: StrokePath, o?: StrokeOpts) {
    this.s.vfx('stroke', style, path, o);
  }
  motes(kind: MoteKind, mode: MoteMode, at: V3, n: number, o?: MoteOpts) {
    this.s.vfx('motes', kind, mode, at, n, o);
  }
  vfx(name: string, ...a: any[]) {
    this.s.vfx(name, ...a);
  }
  haze(kind: 'sphere' | 'ring' | 'arc' | 'tube' | 'heat', ...a: any[]) {
    this.s.vfx('haze', kind, ...a);
  }
  later(t: number, fn: () => void) {
    this.s.later(t, fn);
  }
  shake(a: number) {
    this.s.shake(a, this.x, this.z);
  }
  /** a cut through the air round the caster: r reach, sp half-angle, roll the plane (0 flat .. PI/2 upright), dir which
   * way it runs, h its height, d how far ahead its centre sits */
  cut(o: { r: number; sp: number; roll?: number; dir?: number; h?: number; d?: number; side?: number; w?: number; color?: string; style?: StrokeStyle; life?: number; sweep?: number; tail?: number; delay?: number; pitch?: number; lift?: number; yaw?: number; r1?: number; y1?: number; a?: number }) {
    this.stroke(o.style ?? 'blade', { k: 'arc', c: this.at(o.d ?? 0, o.side ?? 0, o.h ?? 1.1), yaw: o.yaw ?? this.yaw, r: o.r, sp: o.sp, roll: o.roll ?? 0, dir: o.dir ?? 1, pitch: o.pitch, lift: o.lift, r1: o.r1, y1: o.y1 }, { w: o.w ?? 0.12, color: o.color, life: o.life ?? 0.32, sweep: o.sweep ?? 0.09, tail: o.tail ?? 0.55, delay: o.delay, a: o.a });
  }
  /** a straight line from the hand forward */
  thrust(len: number, o: { style?: StrokeStyle; w?: number; color?: string; h?: number; from?: number; side?: number; life?: number; sweep?: number; tail?: number; delay?: number; a?: number; dy?: number } = {}) {
    const h = o.h ?? 1.15;
    this.stroke(o.style ?? 'blade', { k: 'line', a: this.at(o.from ?? 0.4, o.side ?? 0, h), b: this.at(len, o.side ?? 0, h + (o.dy ?? 0)) }, { w: o.w ?? 0.08, color: o.color, life: o.life ?? 0.28, sweep: o.sweep ?? 0.06, tail: o.tail ?? 0.6, delay: o.delay, a: o.a, taper: 1 });
  }
  /** a heavy blow into the ground (no rings of light: stone, dust, cracks, bent air), and the world feels it */
  slam(x: number, z: number, scale = 1, o: { cracks?: number; dust?: string; el?: string } = {}) {
    const g = this.gon(x, z, 0.05);
    this.vfx('rocks', g, Math.round(6 + scale * 6), 4 + scale * 3, 0.08 + scale * 0.04);
    this.vfx('dustPuff', g, Math.round(8 + scale * 8), 0.5 + scale * 0.6, 2 + scale, 0.7 + scale * 0.25, o.dust);
    this.motes('chip', 'burst', this.gon(x, z, 0.15), Math.round(6 + scale * 8), { v: 3 + scale * 2, vy: 3 + scale * 1.5 });
    if (o.cracks !== 0) this.cracks(x, z, o.cracks ?? Math.round(3 + scale * 3), 1 + scale * 1.4);
    this.haze('ring', g, 1.5 + scale * 2, 0.45, 0.8 + scale * 0.4);
    this.s.impact({ k: 'point', x, y: g[1], z, r: 1 + scale * 1.6, power: Math.min(1.6, 0.5 + scale * 0.5), el: (o.el ?? 'earth') as any, src: 'look' });
  }
  /** cracks running out over the ground from a point: n of them, len long */
  cracks(x: number, z: number, n: number, len: number, o: { color?: string; w?: number; life?: number; from?: number; yaw?: number; spread?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const a = o.yaw !== undefined ? o.yaw + (Math.random() - 0.5) * 2 * (o.spread ?? 0.5) : (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const L = len * (0.6 + Math.random() * 0.5), r0 = o.from ?? 0.3;
      const ax = x - Math.sin(a) * r0, az = z - Math.cos(a) * r0, bx = x - Math.sin(a) * L, bz = z - Math.cos(a) * L;
      this.stroke('ink', { k: 'zig', a: [ax, gh(ax, az) + 0.04, az], b: [bx, gh(bx, bz) + 0.04, bz], n: 4 + Math.floor(L * 1.5), amp: 0.12 + L * 0.03 }, { w: o.w ?? 0.07, color: o.color ?? '#231c14', life: o.life ?? 2.2, sweep: 0.08, tail: 1, flat: true, taper: 2, a: 0.8 });
    }
  }
}
