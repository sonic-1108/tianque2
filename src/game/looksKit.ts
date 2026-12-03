// 一招一相: the look of every move of the second book (moves2.ts), each drawn in its own shapes so no two read alike
// (owner: 燕云十六声's restraint, but every move different). Per house the shared thread is the material (剑客 pale
// steel, 符师 paper and cinnabar, 琴师 strings and notes, 毒宗 venom and insects ...); within a house each move has
// its own silhouette: a cleave falls, a thrust drills, a sweep runs low, a stance swirls, a zone lies its own way.
import { look, type LookCtx } from './looks';
import type { Fighter } from './types';
import type { V3 } from './lookTypes';

const PI = Math.PI;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- shared little pieces
/** three claw rakes across a point (御兽, 猛虎) */
function claws(c: LookCtx, at: V3, yaw: number, size: number, style: 'blade' | 'blood' = 'blade', color?: string, life = 0.5) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  for (let i = -1; i <= 1; i++) {
    const o: V3 = [at[0] + rx * i * size * 0.22, at[1] + i * 0.05, at[2] + rz * i * size * 0.22];
    c.stroke(style, { k: 'line', a: [o[0] - rx * 0.1, o[1] + size * 0.5, o[2] - rz * 0.1], b: [o[0] + rx * 0.1, o[1] - size * 0.5, o[2] + rz * 0.1], amp: 0.06, freq: 0.5 }, { w: 0.07 * size + 0.03, color, life, sweep: 0.06, tail: 0.9, delay: (i + 1) * 0.02 });
  }
}
/** a ring of air and dust where something lands */
function landPuff(c: LookCtx, x: number, z: number, r: number, power = 1) {
  const g = c.gon(x, z, 0.05);
  c.vfx('dustPuff', g, Math.round(8 + r * 4), r * 0.6, 2 + power, 0.7 + r * 0.1);
  c.haze('ring', g, r * 1.6, 0.45, power * 0.8);
}
/** a spot struck from above: a mark of light pressing down */
function hoof(c: LookCtx, x: number, z: number) {
  const g = c.gon(x, z, 0.05);
  c.vfx('dustPuff', g, 4, 0.3, 1.6, 0.6);
  c.motes('chip', 'burst', g, 4, { v: 3, vy: 2.5 });
}
/** a lotus print on the ground: petals laid in a rosette */
function lotusPrint(c: LookCtx, x: number, z: number, r = 0.7, life = 6) {
  const g = c.gon(x, z, 0.03);
  c.motes('lotus', 'hover', g, 8, { r, face: 'flat', size: 0.32, life, vy: 0, settle: false, g: 0 });
  c.stroke('gold', { k: 'circle', c: g, r: r * 0.9 }, { w: 0.05, life: life * 0.5, sweep: 0.25, tail: 1, flat: true, a: 0.35, color: '#ffe3a0' });
}

// ================================================================== 狂刃 (blood-red rage, iron, stone)
look('sunder', {
  // 破甲重劈: the blades come down overhead in one upright fall; the ground splits ahead and armour plates fly
  cast: (c) => c.vfx('dustPuff', c.ga(0, 0, 0.05), 5, 0.4, 1.2, 0.6),
  act(c) {
    c.cut({ r: 2.4, sp: 1.15, roll: 1.15, dir: -1, d: 0.5, h: 1.5, w: 0.24, color: '#ffc0a8', sweep: 0.08, life: 0.4, tail: 0.75 });
    const [x, , z] = c.at(2.2);
    c.later(0.06, () => {
      c.slam(x, z, 0.9, { cracks: 3 });
      c.cracks(x, z, 1, 3.6, { yaw: c.yaw, spread: 0.12, w: 0.11 });
      c.haze('sphere', c.gon(x, z, 0.6), 2.2, 0.4, 1.2);
    });
  },
  hit: (c, o) => c.motes('scale', 'burst', c.on(o, 1.2), 10, { v: 4.5, vy: 2, color: '#b9bec6', glow: false }),
});
look('battle_will', {
  // 战意: rage made visible, red breath coiling up the body, the air above it shimmering
  act(c) {
    for (const ph of [0, PI]) c.stroke('spirit', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.65, r1: 0.45, h0: 0.1, h1: 2.3, turns: 1.6, ph }, { w: 0.22, color: '#ff4a2a', life: 1.4, sweep: 0.5, tail: 0.6 });
    c.motes('ember', 'rise', c.ga(0, 0, 0.3), 26, { r: 0.6, vy: 1.6, color: '#ff6a3a', life: 1.6 });
    c.haze('heat', c.ga(0, 0, 0), 0.8, 2.6, 1.6, 1.2);
    c.vfx('dustPuff', c.ga(0, 0, 0.05), 10, 0.9, 2.2, 0.8);
  },
});
look('drag_slash', {
  // 拖刀斩: the blade's tip scrapes the ground the whole way, a line of sparks and a glowing gouge, then one rising cut
  tick(c, t) {
    if (t > 0.5) return;
    const d = c.f.run!.data as any;
    const tip = c.ga(-0.6, 0.55, 0.05);
    if (d.lx !== undefined) c.stroke('ember', { k: 'line', a: [d.lx, d.ly, d.lz], b: tip }, { w: 0.09, life: 1.1, sweep: 0, tail: 1, flat: true, taper: 3, color: '#ff7a30' });
    d.lx = tip[0];
    d.ly = tip[1];
    d.lz = tip[2];
    c.motes('spark', 'fan', tip, 5, { yaw: c.yaw + PI, spread: 0.7, v: 7, vy: 2.5, color: '#ffb060' });
    if (Math.random() < 0.4) c.vfx('dustPuff', tip, 2, 0.2, 1.2, 0.4);
  },
  dashHit: (c, o) => c.vfx('sparkBurst', c.on(o), 10, '#ffb060', 6, 0.05),
  hit: (c, o) => c.motes('spark', 'burst', c.on(o, 1.2), 12, { v: 7, vy: 2, color: '#ffc080' }),
  act(c, a) {
    if (a.k !== 'hit') return;
    c.cut({ r: 2.6, sp: 1.2, roll: PI / 2 - 0.35, dir: 1, d: 0.3, h: 1.0, w: 0.26, color: '#ffd0b0', sweep: 0.1, life: 0.42 });
    c.motes('spark', 'fan', c.at(1.2, 0, 0.4), 18, { yaw: c.yaw, spread: 0.5, v: 8, vy: 6, color: '#ffb060' });
    c.haze('arc', c.at(0, 0, 1.2), c.yaw, 2.8, 0.8, 0.3, 1, PI / 2);
  },
});
look('guillotine', {
  // 断头台: a red 斩 hangs over the one in front, then a straight blade of light drops like the guillotine's
  cast: (c) => c.motes('glyph', 'hover', c.at(2.2, 0, 2.6), 1, { ch: '斩', size: 0.9, color: '#c81e1e', life: 0.6, vy: 0, a: 0.75 }),
  act(c) {
    const top = c.at(2, 0, 3.8), bot = c.ga(2, 0, 0);
    c.stroke('blade', { k: 'line', a: top, b: bot }, { w: 0.5, color: '#ffd8cc', life: 0.45, sweep: 0.05, tail: 0.85, taper: 1 });
    c.stroke('blood', { k: 'line', a: c.at(2, -0.6, 0.02), b: c.at(2, 0.6, 0.02) }, { w: 0.18, life: 1.6, sweep: 0.06, tail: 1, flat: true, taper: 3, delay: 0.05, a: 0.8 });
    c.haze('tube', top, bot, 0.8, 0.3, 1.3);
    c.later(0.05, () => c.slam(bot[0], bot[2], 0.5, { cracks: 0 }));
  },
  hit(c, o) {
    const low = o.hp < o.maxHp * 0.3;
    c.motes('drop', 'fan', c.on(o, 1.5), low ? 34 : 16, { yaw: c.yaw, spread: 0.9, v: low ? 5 : 3.5, vy: 2.5, color: '#6e0a10', size: 0.06 });
    c.stroke('blood', { k: 'arc', c: c.on(o, 1.4), yaw: c.yaw, r: 0.5, sp: 1, roll: 0.3 }, { w: 0.16, life: 0.6, sweep: 0.05, tail: 0.8 });
    if (low) c.vfx('flash', c.on(o, 1.4), '#ff3a2a', 6, 0.15, 6);
  },
});
look('boulder_toss', {
  // 碎石: the ground is torn open at the feet and a slab heaved out; where it lands, stone bursts apart
  act(c, a) {
    if (a.k === 'hit') {
      c.cracks(c.x, c.z, 5, 1.3, { from: 0.6 });
      c.motes('chip', 'burst', c.ga(0.8, 0, 0.1), 16, { v: 4, vy: 4 });
      c.vfx('rocks', c.ga(0.8, 0, 0.1), 6, 5, 0.1);
      c.vfx('dustPuff', c.ga(0.8, 0, 0.05), 10, 0.8, 2, 0.8);
    } else c.motes('chip', 'fan', c.at(0.8, 0, 1.6), 8, { yaw: c.yaw, spread: 0.3, v: 5, vy: 1.5 });
  },
  hit(c, o) {
    c.motes('chip', 'burst', c.on(o, 1), 22, { v: 6, vy: 3 });
    c.vfx('rocks', c.on(o, 0.6), 8, 6, 0.12);
    c.vfx('dustPuff', c.on(o, 0.3), 14, 1.4, 2.8, 1);
    c.haze('sphere', c.on(o, 1), 2.6, 0.4, 1.1);
  },
});

// ================================================================== 暗器 (steel and smoke)
look('caltrops', {
  // 铁蒺藜: a fistful of iron caltrops scattered over the ground, lying there glinting until someone steps on one
  act(c, a, i, r) {
    const x = r.x!, z = r.z!;
    for (let k = 0; k < 3; k++) c.motes('shard', 'fan', c.at(0.6, 0, 1.2), 9, { yaw: c.yaw + (k - 1) * 0.25, spread: 0.35, v: 6.5, vy: 2, color: '#6b7078', glow: false, face: 'free', settle: true, life: 9.5, size: 0.09, g: 9.8 });
    c.later(0.5, () => c.vfx('dustPuff', c.gon(x, z), 6, 2, 0.8, 0.5));
  },
  zone(c, z) {
    if (Math.random() < 0.35) c.motes('star', 'hover', c.gon(z.x + rnd(-2, 2), z.z + rnd(-2, 2), 0.08), 1, { size: 0.12, life: 0.3, color: '#dfe6ee' });
  },
  hit: (c, o) => c.motes('drop', 'burst', c.on(o, 0.2), 8, { v: 2, vy: 1.5, color: '#7a0a10' }),
});
look('sleeve_burst', {
  // 袖箭连发: six clicks from the sleeve, each a bright pinprick at the wrist and a hair of light down the line
  act(c) {
    for (let k = 0; k < 6; k++)
      c.later(0.1 + k * 0.08, () => {
        c.motes('star', 'hover', c.at(0.6, 0.25, 1.25), 1, { size: 0.14, life: 0.12, color: '#bff7ee' });
        c.thrust(9, { style: 'string', w: 0.02, h: 1.25, side: 0.25, life: 0.15, sweep: 0.05, tail: 0.5, color: '#bff7ee', a: 0.8 });
      });
  },
  hit: (c, o) => c.vfx('sparkBurst', c.on(o, 1.2), 5, '#e0fff8', 5, 0.04),
});
look('smoke_bomb', {
  // 烟遁: a dull pop and a thick grey cloud rolling out low, curling up; nothing bright at all
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    const g = c.gon(r.x!, r.z!, 0.3);
    c.vfx('flash', g, '#fff5e0', 4, 0.08, 5);
    c.motes('puff', 'burst', g, 36, { v: 4, vy: 0.6, size: 1.3, end: 2.4, life: 3.2, color: '#8d8c88', a: 0.9 });
    c.motes('puff', 'rise', g, 14, { r: 1.4, vy: 0.8, size: 1.6, end: 2, life: 3.6, color: '#a3a29e', a: 0.7 });
    for (let k = 0; k < 4; k++) c.stroke('smoke', { k: 'rise', a: c.gon(r.x! + rnd(-1.5, 1.5), r.z! + rnd(-1.5, 1.5)), h: rnd(2, 3), curl: 0.6, ph: k }, { w: 1.1, life: 3, sweep: 0.8, tail: 1, grow: 1, color: '#77756f' });
  },
  zone(c, z) {
    c.motes('puff', 'hover', c.gon(z.x, z.z, 0.6), 5, { r: z.r * 1.4, size: 1.4, end: 1.8, life: 1.6, color: '#8d8c88', a: 0.65 });
  },
});
look('split_dart', {
  // 子母镖: one heavy spinning dart; when it strikes, a ring of little darts flashes out of it like a flower opening
  act: (c) => c.motes('star', 'hover', c.at(0.7, 0, 1.25), 1, { size: 0.3, life: 0.15, color: '#bff7ee' }),
  hit(c, o) {
    c.motes('spark', 'ring', c.on(o, 1.1), 12, { r: 0.4, v: 9, color: '#ccfff4', life: 0.3 });
    c.vfx('flash', c.on(o, 1.1), '#d7fff7', 5, 0.1, 6);
    c.vfx('ring', c.on(o, 1.1), 1.2, '#9ff5e4', 0.25, 0.05, 0);
  },
});
look('seven_stars', {
  // 七星镖: seven darts orbiting like the Dipper, each a glint with a faint thread of light behind it
  act(c) {
    c.motes('star', 'ring', c.at(0, 0, 1.1), 7, { r: 0.3, v: 4, life: 0.4, color: '#ccfff4' });
  },
  orbit(c, pts) {
    if ((c.s.time * 30) % 2 > 1) return;
    for (const p of pts) c.motes('star', 'hover', p, 1, { size: 0.16, life: 0.12, color: '#d8fff6', vy: 0 });
    c.stroke('string', { k: 'pts', p: pts.flatMap((p) => p).concat(pts[0]) }, { w: 0.015, life: 0.08, sweep: 0, tail: 1, taper: 3, a: 0.35, color: '#a7f3e4' });
  },
});

// ================================================================== 梵音 (gold, lotus, sound of the chant)
look('lion_roar', {
  // 狮子吼: no light at all: the roar is the air itself, rings of it driven forward, dust and leaves torn along
  act(c) {
    for (let k = 0; k < 4; k++)
      c.later(k * 0.07, () => {
        c.haze('arc', c.at(0, 0, 1.4), c.yaw, 2 + k * 1.8, 0.8, 0.35, 1.2);
        c.motes('ripple', 'hover', c.at(1.2 + k * 1.5, 0, 1.4), 1, { size: 1.2 + k * 0.6, life: 0.35, color: '#fff1c8', a: 0.22 });
      });
    c.motes('puff', 'fan', c.ga(1, 0, 0.3), 16, { yaw: c.yaw, spread: 0.6, v: 9, vy: 0.4, size: 0.8, end: 2, life: 1.2, color: '#b9ab92', a: 0.7 });
    c.motes('leaf', 'fan', c.ga(1.5, 0, 0.4), 14, { yaw: c.yaw, spread: 0.6, v: 10, vy: 2 });
  },
});
look('flower_finger', {
  // 拈花指: a flick of the fingers, a few plum petals let go, and a single point of gold flies true
  act(c) {
    c.motes('blossom', 'fan', c.at(0.6, 0.2, 1.4), 6, { yaw: c.yaw, spread: 0.6, v: 1.5, vy: 0.5 });
    c.motes('star', 'hover', c.at(0.6, 0.2, 1.4), 1, { size: 0.3, life: 0.2, color: '#ffe08a' });
  },
  hit(c, o) {
    c.motes('blossom', 'burst', c.on(o, 1.3), 14, { v: 2.5, vy: 1 });
    c.motes('star', 'hover', c.on(o, 1.3), 1, { size: 0.5, life: 0.3, color: '#ffe08a' });
  },
});
look('great_mercy', {
  // 大慈悲: lotus petals rising round you and your friends, a 佛 in soft gold above, a halo of gold at the feet
  act(c, a, i, r) {
    if (a.k === 'self') {
      c.motes('glyph', 'hover', c.at(0, 0, 2.8), 1, { ch: '佛', size: 0.85, life: 1.5, color: '#ffd27a', a: 0.6, vy: 0.2 });
      c.stroke('gold', { k: 'circle', c: c.ga(0, 0, 0.04), r: 1.4 }, { w: 0.06, life: 1.4, sweep: 0.4, tail: 1, flat: true, a: 0.6 });
    }
    for (const o of r.list ?? [c.f]) c.motes('lotus', 'swirl', c.on(o, 0.1), 12, { r: 0.9, w: 0.35, vy: 0.8, life: 1.8, size: 0.16 });
  },
});
look('dharma_step', {
  // 达摩踏江: you glide as on water, each touch of the foot leaving a lotus print that stays a while
  tick(c, t) {
    if (t < 0.55 && Math.random() < 0.3) c.motes('drop', 'burst', c.ga(0, 0, 0.1), 3, { v: 1.5, vy: 1.5, color: '#cfe7f5' });
  },
  act(c, a, i, r) {
    lotusPrint(c, r.x!, r.z!, 0.6, 6);
    c.vfx('ring', c.gon(r.x!, r.z!, 0.04), 1.2, '#f5e6c8', 0.6, 0.04, 0);
  },
  zone() {},
});
look('buddha_light', {
  // 佛光普照: shafts of soft gold light standing round you as you walk, motes drifting up through them
  aura: { sigil: 'lotus', disc: 0.6 },
  act(c) {
    c.stroke('gold', { k: 'circle', c: c.ga(0, 0, 0.04), r: 6 }, { w: 0.08, life: 1.2, sweep: 0.5, tail: 1, flat: true, a: 0.5 });
    c.motes('star', 'rise', c.ga(0, 0, 0.2), 14, { r: 5, vy: 0.9, life: 2, color: '#ffe3a0', size: 0.12 });
  },
  zone(c, z) {
    for (let k = 0; k < 2; k++) {
      const a = rnd(0, 2 * PI), d = rnd(1, z.r);
      const x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d;
      c.stroke('qi', { k: 'line', a: c.gon(x, zz, 0), b: c.gon(x, zz, 3.4) }, { w: 0.6, life: 1.1, sweep: 0.3, tail: 1, taper: 0, a: 0.7, color: '#ffd98a' });
    }
    c.motes('star', 'rise', c.gon(z.x, z.z, 0.2), 3, { r: z.r, vy: 0.7, life: 1.6, color: '#ffe3a0', size: 0.1 });
  },
});

// ================================================================== 影刃 (shadow)
look('decoy', {
  // 影分身: a smoke-dark copy of you stays standing where you were, wavering, and two seconds later it tears apart
  act(c, a, i, r) {
    if (a.k === 'blink') {
      const f = r.from!;
      for (let k = 0; k < 5; k++) c.stroke('shadow', { k: 'rise', a: [f[0] + rnd(-0.2, 0.2), c.g(f[0], f[2]), f[2] + rnd(-0.2, 0.2)], h: 1.75, curl: 0.12, ph: k * 1.3 }, { w: 0.42, life: 2.1, sweep: 0.15, tail: 1, taper: 0, a: 0.75 });
      c.motes('puff', 'burst', [f[0], f[1] + 0.8, f[2]], 10, { v: 2, size: 0.7, end: 1.6, life: 1, color: '#2a2238', a: 0.8 });
      c.stroke('shadow', { k: 'line', a: [f[0], f[1] + 1, f[2]], b: c.at(0, 0, 1) }, { w: 0.5, life: 0.4, sweep: 0.08, tail: 0.6 });
    }
  },
  fall(c, x, z) {
    const g = c.gon(x, z, 1);
    c.motes('ash', 'burst', g, 30, { v: 6, vy: 2, color: '#3a2f4a' });
    for (let k = 0; k < 8; k++) {
      const an = (k / 8) * 2 * PI;
      c.stroke('shadow', { k: 'line', a: g, b: [x + Math.cos(an) * 3, g[1] + rnd(-0.6, 0.8), z + Math.sin(an) * 3], amp: 0.2 }, { w: 0.35, life: 0.5, sweep: 0.12, tail: 0.6 });
    }
    c.haze('sphere', g, 3, 0.4, 1.2);
    c.vfx('flash', g, '#a78bfa', 4, 0.12, 7);
  },
});
look('backstab', {
  // 背刺: you are a streak of shadow to their back, then one short thrust of steel out through their chest
  act(c, a, i, r) {
    if (a.k === 'blink') {
      const f = r.from!;
      c.stroke('shadow', { k: 'line', a: [f[0], f[1] + 1, f[2]], b: c.at(0, 0, 1), amp: 0.3, freq: 0.5 }, { w: 0.6, life: 0.45, sweep: 0.06, tail: 0.7 });
      c.motes('puff', 'burst', [f[0], f[1] + 0.9, f[2]], 8, { v: 1.5, size: 0.6, end: 1.4, life: 0.8, color: '#251d33' });
    } else {
      c.thrust(2.6, { w: 0.07, h: 1.2, life: 0.22, sweep: 0.04, color: '#d6e9ff' });
      c.haze('tube', c.at(0.3, 0, 1.2), c.at(2.6, 0, 1.2), 0.3, 0.25, 0.8);
    }
  },
  hit(c, o) {
    c.motes('drop', 'fan', c.on(o, 1.2), 22, { yaw: c.yaw, spread: 0.35, v: 5, vy: 1, color: '#6e0a10', size: 0.06 });
  },
});
look('shadow_bind', {
  // 影缚: a flung shadow-knife; where it bites, black tendrils climb out of the ground round the legs
  act: (c) => c.stroke('shadow', { k: 'line', a: c.at(0.5, 0, 1.2), b: c.at(3, 0, 1.2) }, { w: 0.3, life: 0.3, sweep: 0.08, tail: 0.5 }),
  hit(c, o) {
    for (let k = 0; k < 5; k++) {
      const an = (k / 5) * 2 * PI;
      c.stroke('shadow', { k: 'rise', a: c.gon(o.pos[0] + Math.cos(an) * 0.45, o.pos[2] + Math.sin(an) * 0.45), h: 1.5, lean: [-Math.cos(an) * 0.4, -Math.sin(an) * 0.4], curl: 0.25, ph: an }, { w: 0.12, life: 1.6, sweep: 0.3, tail: 1, taper: 2, a: 0.9 });
    }
    c.motes('puff', 'rise', c.on(o, 0.1), 6, { r: 0.5, vy: 0.4, size: 0.5, end: 1.4, life: 1.4, color: '#1d1628' });
  },
});
look('nightfall', {
  // 夜幕: a pall of darkness spreading round you, black mist low on the ground, thin dark wisps rising
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    c.motes('puff', 'ring', c.gon(r.x!, r.z!, 0.4), 26, { r: 1, v: 3.5, size: 2, end: 3.2, life: 3, color: '#1a1626', a: 0.26 });
    c.stroke('shadow', { k: 'circle', c: c.gon(r.x!, r.z!, 0.05), r: 6 }, { w: 0.5, life: 6, sweep: 0.5, tail: 1, flat: true, a: 0.5 });
  },
  zone(c, z) {
    c.motes('puff', 'hover', c.gon(z.x, z.z, 0.5), 5, { r: z.r * 1.6, size: 2.2, end: 2.8, life: 1.8, color: '#1a1626', a: 0.22 });
    c.stroke('shadow', { k: 'rise', a: c.gon(z.x + rnd(-4, 4), z.z + rnd(-4, 4)), h: rnd(1.5, 3), curl: 0.4, ph: rnd(0, 6) }, { w: 0.5, life: 1.4, sweep: 0.5, tail: 1, a: 0.6 });
  },
});
look('shadow_seed', {
  // 影爆: a dark seed sinks into them, a slow violet coil turning round their chest; then it bursts out of them
  act(c, a, i, r) {
    const t = r.t;
    if (!t) return;
    c.stroke('spirit', { k: 'line', a: c.at(0.5, 0, 1.3), b: c.on(t, 1.2) }, { w: 0.06, life: 0.25, sweep: 0.08, tail: 0.6, color: '#a78bfa' });
    c.stroke('spirit', { k: 'spiral', c: c.on(t, 0.4), r0: 0.55, r1: 0.35, h0: 0, h1: 1.5, turns: 2, ph: rnd(0, 6) }, { w: 0.08, life: 2.5, sweep: 0.4, tail: 1, color: '#8b5cf6', a: 0.8 });
    c.motes('glyph', 'hover', c.on(t, 2.3), 1, { ch: '影', size: 0.5, life: 2.4, color: '#a78bfa', a: 0.55, vy: 0 });
  },
  burst(c, on) {
    const p = c.on(on, 1.1);
    c.motes('ash', 'burst', p, 36, { v: 7, vy: 2, color: '#2a2040' });
    c.motes('puff', 'burst', p, 12, { v: 4, size: 0.8, end: 2, life: 1, color: '#1d1628' });
    c.haze('sphere', p, 3.4, 0.45, 1.4);
    c.vfx('flash', p, '#a78bfa', 6, 0.14, 8);
    for (let k = 0; k < 6; k++) {
      const an = (k / 6) * 2 * PI;
      c.stroke('shadow', { k: 'line', a: p, b: [p[0] + Math.cos(an) * 3, p[1] + rnd(-0.8, 1), p[2] + Math.sin(an) * 3], amp: 0.25 }, { w: 0.3, life: 0.5, sweep: 0.1, tail: 0.6 });
    }
  },
});

// ================================================================== 天子 (gold, cinnabar, edicts)
look('enfeoff', {
  // 册封: an edict unrolled in a band of gold before you, a 封 over it, gold leaf drifting down on everyone it names
  act(c, a, i, r) {
    c.stroke('paint', { k: 'line', a: c.at(0.8, -0.9, 1.5), b: c.at(0.8, 0.9, 1.5) }, { w: 0.42, life: 1.3, sweep: 0.3, tail: 1, taper: 3, a: 0.9, color: '#e8c25a' });
    c.stroke('gold', { k: 'line', a: c.at(0.79, -0.92, 1.5), b: c.at(0.79, 0.92, 1.5) }, { w: 0.5, life: 1.3, sweep: 0.3, tail: 1, taper: 3, a: 0.25 });
    c.motes('glyph', 'hover', c.at(0.8, 0, 2.3), 1, { ch: '封', size: 0.7, life: 1.4, color: '#ffd36a', a: 0.7, vy: 0.15 });
    for (const o of r.list ?? []) c.motes('gold', 'fall', c.on(o, 0), 10, { r: 0.7, h: 2.6, life: 2 });
  },
});
look('execute_order', {
  // 斩立决: a cinnabar brush stroke drawn along the ground, then the sentence: blades of light falling all down it
  cast: (c) => c.motes('glyph', 'hover', c.at(1.2, 0, 2.6), 1, { ch: '斩', size: 1, life: 1.2, color: '#d91c1c', a: 0.8, vy: 0 }),
  act(c, a) {
    if (a.k === 'zone') {
      c.stroke('ink', { k: 'line', a: c.ga(0.6, 0, 0.04), b: c.ga(12, 0, 0.04) }, { w: 0.42, life: 1.4, sweep: 0.3, tail: 1, flat: true, color: '#a01212', taper: 2 });
      return;
    }
    for (let k = 0; k < 7; k++) {
      const d = 1.5 + k * 1.6;
      c.later(k * 0.025, () => {
        c.stroke('blade', { k: 'line', a: c.at(d, 0, 3.2), b: c.ga(d, 0, 0) }, { w: 0.16, life: 0.3, sweep: 0.05, tail: 0.7, color: '#ffe0d0' });
        c.motes('chip', 'burst', c.ga(d, 0, 0.1), 3, { v: 3, vy: 2 });
      });
    }
    c.haze('tube', c.at(0.5, 0, 0.6), c.at(12, 0, 0.6), 0.9, 0.35, 1.2);
  },
  zone() {},
  hit: (c, o) => c.motes('drop', 'burst', c.on(o, 1.3), 18, { v: 3, vy: 2, color: '#6e0a10' }),
});
look('royal_charge', {
  // 御驾亲征: hoofbeats, pairs of them pounding dust out of the road, and a ribbon of gold banners streaming behind
  tick(c, t) {
    if (t > 0.7) return;
    const d = c.f.run!.data as any;
    if ((d.hb ?? 0) <= t) {
      d.hb = t + 0.09;
      hoof(c, c.x + c.rx * 0.35 * (d.side = -(d.side ?? 1)), c.z + c.rz * 0.35 * d.side);
    }
    const tail = c.at(-0.8, 0, 1.6);
    if (d.gx !== undefined) c.stroke('gold', { k: 'line', a: [d.gx, d.gy, d.gz], b: tail }, { w: 0.5, life: 0.6, sweep: 0, tail: 1, taper: 3, a: 0.3 });
    d.gx = tail[0];
    d.gy = tail[1];
    d.gz = tail[2];
  },
  act: (c) => c.motes('glyph', 'hover', c.at(1, 0, 2.4), 1, { ch: '威', size: 0.7, life: 0.8, color: '#ffd36a', a: 0.65 }),
  dashHit(c, o) {
    c.motes('gold', 'burst', c.on(o, 1), 10, { v: 4, vy: 3 });
    c.vfx('dustPuff', c.on(o, 0.1), 8, 0.7, 2.5, 0.8);
  },
});
look('pardon', {
  // 免死金牌: a gold plaque held up, 赦 bright on it, a slow ring of light round the waist
  act(c) {
    c.motes('glyph', 'hover', c.at(0.6, 0, 1.6), 1, { ch: '赦', size: 0.6, life: 1.6, color: '#ffd36a', a: 0.85, vy: 0 });
    c.stroke('gold', { k: 'circle', c: c.at(0, 0, 1.0), r: 0.8 }, { w: 0.05, life: 1.6, sweep: 0.5, tail: 1, a: 0.6 });
    c.motes('star', 'swirl', c.at(0, 0, 0.6), 8, { r: 0.8, w: 0.5, vy: 0.4, color: '#ffe3a0', size: 0.12 });
  },
  revive(c) {
    c.motes('glyph', 'rise', c.at(0, 0, 2), 1, { ch: '赦', size: 1.2, life: 1.6, color: '#ffd36a', vy: 0.5 });
    c.motes('gold', 'burst', c.at(0, 0, 1.2), 30, { v: 5, vy: 3 });
    c.stroke('gold', { k: 'spiral', c: c.ga(0, 0, 0), r0: 1.6, r1: 0.4, h0: 0, h1: 2.6, turns: 2 }, { w: 0.12, life: 1.2, sweep: 0.4, tail: 0.6 });
    c.vfx('flash', c.at(0, 0, 1.2), '#ffe3a0', 8, 0.25, 10);
  },
});
look('tribute', {
  // 万国来朝: gold threads reach out to every foe and haul them in, coins and gold leaf streaming toward you
  act(c, a, i, r) {
    if (a.k !== 'pull') return;
    for (const o of r.list ?? []) {
      c.stroke('gold', { k: 'line', a: c.on(o, 1.1), b: c.at(0, 0, 1.2), amp: 0.3, freq: 1.5 }, { w: 0.05, life: 0.6, sweep: 0.15, tail: 0.7 });
      c.motes('coin', 'stream', c.on(o, 1), 6, { to: c.at(0, 0, 1.2), v: 3, h: 0.5 });
    }
    c.motes('gold', 'swirl', c.ga(0, 0, 0.2), 20, { r: 4, w: -0.6, vy: 0.4, life: 1.2 });
    c.motes('glyph', 'hover', c.at(0, 0, 2.6), 1, { ch: '威', size: 0.8, life: 1.2, color: '#ffd36a', a: 0.7 });
  },
  hit: (c, o) => c.motes('gold', 'burst', c.on(o, 1.2), 6, { v: 2, vy: 1 }),
});

// ================================================================== 交易员 (money, charts, paper)
look('leverage', {
  // 加杠杆: a green line chart shooting up beside you, banknotes fluttering off it
  act(c) {
    c.stroke('jade', { k: 'zig', a: c.at(0.4, -0.7, 0.4), b: c.at(0.4, 0.7, 2.6), n: 7, amp: 0.18 }, { w: 0.09, life: 1.3, sweep: 0.35, tail: 1, color: '#3ee07a' });
    for (let k = 0; k < 5; k++) c.stroke('paint', { k: 'line', a: c.at(0.45, -0.6 + k * 0.3, 0.5 + k * 0.42), b: c.at(0.45, -0.6 + k * 0.3, 0.95 + k * 0.42) }, { w: 0.12, life: 1.2, sweep: 0.1, tail: 1, taper: 3, color: '#1f9d4c', delay: k * 0.06 });
    c.motes('bill', 'burst', c.at(0.4, 0.6, 2.4), 8, { v: 2, vy: 1.5 });
    c.vfx('flash', c.at(0.4, 0, 1.6), '#7ef0a0', 3, 0.15, 5);
  },
});
look('halt_trading', {
  // 停牌: a red notice slapped onto them, 封 across it, paper scraps tumbling
  act: (c) => c.motes('paper', 'fan', c.at(0.6, 0, 1.3), 4, { yaw: c.yaw, spread: 0.4, v: 2, color: '#f6c6c6' }),
  hit(c, o) {
    c.motes('glyph', 'hover', c.on(o, 1.6), 1, { ch: '封', size: 0.7, life: 2.4, color: '#ef4444', a: 0.85, vy: 0, glow: false });
    c.motes('paper', 'burst', c.on(o, 1.3), 10, { v: 2.5, vy: 1.5, color: '#f3b0b0' });
  },
});
look('cash_out', {
  // 套现: coins pour in from all round, banknotes drift down, gathered into you
  act(c) {
    for (let k = 0; k < 6; k++) {
      const an = (k / 6) * 2 * PI;
      c.motes('coin', 'stream', [c.x + Math.cos(an) * 3, c.y + rnd(0.3, 2), c.z + Math.sin(an) * 3], 4, { to: c.at(0, 0, 1.1), v: 2, h: 0.6 });
    }
    c.motes('bill', 'fall', c.ga(0, 0, 0), 12, { r: 1.5, h: 2.8, life: 2.4 });
    c.stroke('jade', { k: 'circle', c: c.ga(0, 0, 0.04), r: 1.2 }, { w: 0.05, life: 1, sweep: 0.3, tail: 1, flat: true, a: 0.5, color: '#5cf08a' });
  },
});
look('harvest', {
  // 割韭菜: the case swung low and flat like a sickle, a field of green blades cut and flying, coins jumping out
  act(c) {
    c.cut({ r: 3.8, sp: 1.45, h: 0.55, w: 0.16, color: '#e6ffe8', dir: -1, sweep: 0.12, life: 0.4, tail: 0.6 });
    c.motes('bamboo', 'fan', c.ga(2.2, 0, 0.3), 26, { yaw: c.yaw - 0.4, spread: 1.1, v: 5, vy: 2.5, size: 0.11 });
    c.haze('arc', c.at(0, 0, 0.6), c.yaw, 3.8, 1.45, 0.3, 0.9);
  },
  hit: (c, o) => c.motes('coin', 'burst', c.on(o, 1.2), 7, { v: 3, vy: 3.5 }),
});
look('bear_market', {
  // 熊市: green candlesticks drop through the field one after another, banknotes falling like leaves
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    c.stroke('jade', { k: 'circle', c: c.gon(r.x!, r.z!, 0.04), r: 6 }, { w: 0.06, life: 1.4, sweep: 0.5, tail: 1, flat: true, a: 0.4, color: '#22c55e' });
    c.motes('bill', 'fall', c.gon(r.x!, r.z!, 0), 20, { r: 5.5, h: 4, life: 3.2 });
  },
  zone(c, z) {
    for (let k = 0; k < 3; k++) {
      const x = z.x + rnd(-z.r, z.r) * 0.8, zz = z.z + rnd(-z.r, z.r) * 0.8, h = rnd(1.2, 2.6);
      c.stroke('paint', { k: 'line', a: c.gon(x, zz, h + 1.5), b: c.gon(x, zz, h - 0.2) }, { w: 0.24, life: 0.9, sweep: 0.25, tail: 1, taper: 3, a: 0.8, color: '#1f9d4c', delay: k * 0.12 });
      c.stroke('paint', { k: 'line', a: c.gon(x, zz, h + 2.2), b: c.gon(x, zz, h - 0.8) }, { w: 0.035, life: 0.9, sweep: 0.25, tail: 1, taper: 3, a: 0.8, color: '#1f9d4c', delay: k * 0.12 });
    }
    c.motes('bill', 'fall', c.gon(z.x, z.z, 0), 3, { r: z.r, h: 3.5, life: 2.6 });
  },
});

// ================================================================== 地仙 (roots, stone, the living earth)
look('vine_bind', {
  // 藤缚: vines burst from the ground all down the line and coil, leaves shaken off them
  act(c, a) {
    if (a.k === 'hit') {
      for (let k = 0; k < 9; k++) {
        const d = 1 + k * 1.1;
        c.later(k * 0.03, () => {
          for (const sd of [-0.5, 0.5]) c.stroke('vine', { k: 'rise', a: c.ga(d, sd + rnd(-0.2, 0.2), -0.05), h: rnd(0.9, 1.6), lean: [rnd(-0.4, 0.4), rnd(-0.4, 0.4)], curl: 0.25, ph: rnd(0, 6) }, { w: 0.11, life: 1.4, sweep: 0.2, tail: 1, taper: 2 });
          c.motes('chip', 'burst', c.ga(d, 0, 0.1), 2, { v: 2, vy: 2 });
        });
      }
      c.motes('leaf', 'fan', c.ga(3, 0, 1), 14, { yaw: c.yaw, spread: 0.3, v: 4, vy: 1.5 });
    }
  },
  zone: (c, z) => c.motes('leaf', 'hover', c.gon(z.x + z.data.fx * rnd(0, 10), z.z + z.data.fz * rnd(0, 10), 1), 1, { r: 0.6, life: 1.2 }),
  hit(c, o) {
    for (let k = 0; k < 3; k++) c.stroke('vine', { k: 'spiral', c: c.on(o, 0), r0: 0.5, r1: 0.35, h0: 0.05, h1: 1.2, turns: 1.4, ph: k * 2.1 }, { w: 0.08, life: 2, sweep: 0.3, tail: 1, taper: 2 });
  },
});
look('rockfall', {
  // 落石: pebbles patter down first on the spot, a dark shadow spreading; then the boulder: a crater and stone flying
  act(c, a, i, r) {
    for (const [x, z] of r.spots ?? []) {
      c.motes('puff', 'hover', c.gon(x, z, 0.06), 1, { face: 'flat', size: 2.4, end: 2.6, life: 1, color: '#16120e', a: 0.55, vy: 0, g: 0, r: 0 });
      c.motes('chip', 'fall', c.gon(x, z, 0), 10, { r: 2.4, h: 5, life: 1.2, g: 9.8 });
    }
  },
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.05);
    c.slam(x, z, 1.4, { cracks: 0 });
    c.vfx('rocks', g, 16, 8, 0.16);
    c.vfx('stoneSpikes', g, r * 0.7, 10, 1.1, 1.2);
    c.motes('chip', 'burst', c.gon(x, z, 0.3), 26, { v: 7, vy: 4 });
    c.cracks(x, z, 7, r * 1.1);
    c.haze('ring', g, r * 2, 0.5, 1.4);
    c.shake(0.5);
  },
});
look('earthquake', {
  // 地龙翻身: three heaves of the ground: cracks racing out all round, slabs jutting up, a ring of dust rolling away
  act(c, a, i, r, k) {
    const g = c.ga(0, 0, 0.05);
    c.cracks(c.x, c.z, 7, 4 + k, { from: 0.6 });
    c.vfx('stoneSpikes', g, 2.5 + k * 1.5, 6, 0.45, 0.9);
    c.motes('puff', 'ring', g, 22, { r: 1, v: 6 + k, size: 1, end: 2.2, life: 1.3, color: '#9a8a74', a: 0.8 });
    c.motes('chip', 'burst', c.ga(0, 0, 0.2), 14, { r: 3, v: 3, vy: 5 });
    c.haze('ring', g, 7, 0.55, 1.4);
    c.shake(0.45);
  },
});
look('element_swap', {
  // 五行遁: you both go into the ground in a spout of sand and come up in each other's place along an arc of it
  act(c, a, i, r) {
    if (a.k !== 'blink' || !r.from) return;
    const A = r.from, B = c.at(0, 0, 0);
    for (const p of [A, B]) {
      c.motes('sand', 'burst', [p[0], p[1] + 0.4, p[2]], 20, { v: 3.5, vy: 3 });
      c.stroke('sand', { k: 'spiral', c: [p[0], c.g(p[0], p[2]), p[2]], r0: 0.7, r1: 0.2, h0: 0, h1: 2, turns: 1.5 }, { w: 0.4, life: 0.8, sweep: 0.3, tail: 0.6 });
    }
    c.stroke('sand', { k: 'line', a: [A[0], A[1] + 0.5, A[2]], b: [B[0], B[1] + 0.5, B[2]], amp: 2, freq: 0.5, vert: true }, { w: 0.3, life: 0.6, sweep: 0.2, tail: 0.6 });
  },
});
look('lingzhi', {
  // 灵芝护脉: green spores drifting up from the ground round you, a slow jade coil, a few leaves turning
  act(c) {
    c.motes('ember', 'rise', c.ga(0, 0, 0.1), 30, { r: 1.4, vy: 0.7, color: '#a7f3a0', life: 2.4 });
    c.stroke('jade', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.9, r1: 0.6, h0: 0.1, h1: 2, turns: 1.2 }, { w: 0.07, life: 1.6, sweep: 0.6, tail: 0.7, color: '#86efac' });
    c.motes('leaf', 'swirl', c.ga(0, 0, 0.3), 8, { r: 1, w: 0.3, vy: 0.4, life: 1.8 });
  },
});

// ================================================================== 剑客 (pale steel, clean lines)
look('cloud_thrust', {
  // 流云剑: one long hair of steel light forward, cloud-mist streaming along it and a thin gust coiling round it
  act(c) {
    c.thrust(4.6, { w: 0.07, h: 1.2, life: 0.3, color: '#e6f3ff' });
    c.stroke('wind', { k: 'helix', a: c.at(0.4, 0, 1.2), b: c.at(4.4, 0, 1.2), r: 0.35, turns: 2 }, { w: 0.3, life: 0.5, sweep: 0.12, tail: 0.6 });
    c.motes('puff', 'line', c.at(0.8, 0, 1.2), 8, { to: c.at(4.4, 0, 1.2), r: 0.2, size: 0.5, end: 1.6, life: 0.9, color: '#eef5fb', a: 0.6 });
    c.haze('tube', c.at(0.3, 0, 1.2), c.at(4.6, 0, 1.2), 0.5, 0.3, 0.9);
  },
  hit: (c, o) => c.motes('spark', 'fan', c.on(o, 1.2), 6, { yaw: c.yaw, spread: 0.25, v: 6, color: '#e6f3ff' }),
});
look('sword_qi', {
  // 剑气斩: the sword drawn across and its crescent flies; a thin cut of light marks where it left the blade
  act(c) {
    c.cut({ r: 1.6, sp: 0.9, w: 0.08, color: '#d6ecff', dir: -1, h: 1.2, life: 0.25 });
    c.haze('arc', c.at(0, 0, 1.2), c.yaw, 2, 0.9, 0.3, 0.8);
  },
  hit: (c, o) => c.vfx('slashMark', c.on(o, 1.2), '#e8f4ff', 1, 0.14),
});
look('willow_parry', {
  // 回风拂柳: willow leaves turning round you in a slow breeze; a blow caught: the leaves scatter and one clean riposte
  act(c) {
    c.motes('leaf', 'swirl', c.ga(0, 0, 0.3), 16, { r: 1.1, w: 0.7, vy: 0.6, life: 1, size: 0.1 });
    c.stroke('wind', { k: 'circle', c: c.at(0, 0, 1.1), r: 1 }, { w: 0.3, life: 0.8, sweep: 0.4, tail: 0.5 });
  },
  parry(c, att) {
    c.motes('leaf', 'burst', c.at(0, 0, 1.2), 20, { v: 5, vy: 1 });
    c.later(0.05, () => c.cut({ r: 1.8, sp: 1.0, roll: -0.5, dir: -1, h: 1.2, w: 0.1, color: '#f2f8ff', life: 0.3 }));
    c.vfx('sparkBurst', c.on(att, 1.3), 12, '#e0f2fe', 6, 0.05);
    c.vfx('sound', 'parry');
  },
});
look('flying_sword', {
  // 御剑: two fingers raised, a sword-sign drawn in the air, and the swords answer
  act(c) {
    c.stroke('blade', { k: 'line', a: c.at(0.3, 0.3, 1.0), b: c.at(0.3, 0.3, 2.1) }, { w: 0.05, life: 0.4, sweep: 0.08, tail: 0.8, color: '#d6ecff' });
    c.motes('star', 'hover', c.at(0.3, 0.3, 2.1), 1, { size: 0.25, life: 0.3, color: '#e6f3ff' });
  },
  hit: (c, o) => c.vfx('slashMark', c.on(o, 1.2), '#e8f4ff', 0.8, 0.12),
});
look('ten_thousand_swords', {
  // 万剑归宗 (its wheel of swords drawn by ShowFX): in the field, swords of light stab down out of the sky
  zone(c, z) {
    for (let k = 0; k < 3; k++) {
      const a = rnd(0, 2 * PI), d = Math.sqrt(Math.random()) * z.r * 0.9;
      const x = z.x + Math.cos(a) * d, zz = z.z + Math.sin(a) * d;
      c.stroke('blade', { k: 'line', a: c.gon(x + 0.3, zz + 0.3, 5), b: c.gon(x, zz, 0) }, { w: 0.07, life: 0.2, sweep: 0.06, tail: 0.5, color: '#d6ecff', delay: k * 0.03 });
      c.later(0.06 + k * 0.03, () => c.motes('chip', 'burst', c.gon(x, zz, 0.05), 2, { v: 2, vy: 2 }));
    }
  },
  act(c, a, i, r) {
    if (a.k === 'zone') c.stroke('blade', { k: 'circle', c: c.gon(r.x!, r.z!, 0.05), r: 7 }, { w: 0.05, life: 2.2, sweep: 0.5, tail: 1, flat: true, a: 0.35 });
  },
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0);
    c.stroke('blade', { k: 'line', a: c.gon(x, z, 9), b: g }, { w: 0.5, life: 0.5, sweep: 0.08, tail: 0.9, color: '#eef6ff' });
    c.vfx('stoneSpikes', g, r * 0.8, 12, 1.2, 1.2);
    c.cracks(x, z, 8, r * 1.2);
    c.haze('ring', g, r * 2.2, 0.55, 1.5);
    c.haze('sphere', c.gon(x, z, 1), 3, 0.4, 1.2);
    c.vfx('flash', c.gon(x, z, 1.5), '#e8f4ff', 30, 0.2, 14);
    c.shake(0.6);
  },
});
look('throat_seal', {
  // 一剑封喉: one precise point at the throat: a needle of light and a single glint where it stops
  act(c) {
    c.thrust(2.4, { w: 0.035, h: 1.5, life: 0.2, sweep: 0.04, color: '#ffffff' });
    c.motes('star', 'hover', c.at(2.4, 0, 1.5), 1, { size: 0.35, life: 0.18, color: '#ffffff' });
  },
  hit: (c, o) => c.motes('drop', 'fan', c.on(o, 1.5), 6, { yaw: c.yaw, spread: 0.2, v: 2, color: '#7a0a10', size: 0.04 }),
});
look('snow_step', {
  // 踏雪无痕: a trail of snowflakes behind you through the air; where the sword point touches down, frost blooms
  tick(c, t) {
    if (!c.f.grounded) c.motes('snow', 'hover', c.at(0, 0, rnd(0.4, 1.6)), 2, { r: 0.3, life: 1, size: 0.06 });
  },
  land(c) {
    const g = c.ga(0, 0, 0.04);
    c.motes('snow', 'ring', g, 22, { r: 0.4, v: 3, vy: 0.6, life: 1.2 });
    c.stroke('frost', { k: 'circle', c: g, r: 1.2 }, { w: 0.08, life: 1.2, sweep: 0.2, tail: 1, flat: true, a: 0.7 });
  },
  act(c, a) {
    if (a.k === 'hit') {
      c.vfx('iceSpikes', c.ga(0, 0, 0), 2.6, 8, 0.6, 0.9);
      c.haze('ring', c.ga(0, 0, 0.1), 3, 0.4, 0.8);
    }
  },
});
look('sword_array', {
  // 剑阵: a ring of upright swords of light standing round you, faint; whoever crosses it is cut
  aura: { sigil: 'sword' },
  act(c, a, i, r) {
    c.stroke('blade', { k: 'circle', c: c.gon(r.x!, r.z!, 0.05), r: 4.5 }, { w: 0.04, life: 7, sweep: 0.4, tail: 1, flat: true, a: 0.35 });
  },
  zone(c, z) {
    for (let k = 0; k < 12; k++) {
      const an = (k / 12) * 2 * PI + z.age * 0.3;
      const x = z.x + Math.cos(an) * z.r, zz = z.z + Math.sin(an) * z.r;
      c.stroke('blade', { k: 'line', a: c.gon(x, zz, 0.1), b: c.gon(x, zz, 1.5) }, { w: 0.05, life: 0.62, sweep: 0, tail: 1, taper: 1, a: 0.45, color: '#d6ecff' });
    }
  },
  hit: (c, o) => c.cut({ r: 0.9, sp: 0.8, roll: 0.9, w: 0.06, life: 0.2, color: '#e6f3ff', d: 0, side: 0, yaw: c.yawTo(o.pos[0], o.pos[2]) }),
});
look('iaido', {
  // 拔剑式: stillness, then one razor line eight metres long; the cut shows on them a breath after you pass
  act(c, a, i, r) {
    if (a.k === 'blink') {
      const f = r.from!;
      c.stroke('wind', { k: 'line', a: [f[0], f[1] + 1, f[2]], b: c.at(0, 0, 1) }, { w: 0.9, life: 0.4, sweep: 0.03, tail: 0.6 });
      return;
    }
    c.thrust(8.4, { w: 0.05, h: 1.15, life: 0.45, sweep: 0.03, tail: 1, color: '#ffffff' });
    c.haze('tube', c.at(0.3, 0, 1.15), c.at(8.4, 0, 1.15), 0.5, 0.35, 1.3);
  },
  hit(c, o) {
    c.later(0.18, () => {
      c.stroke('blade', { k: 'line', a: c.on(o, 1.6), b: c.on(o, 0.6), amp: 0.05 }, { w: 0.06, life: 0.3, sweep: 0.04, tail: 1, color: '#ffffff' });
      c.motes('drop', 'burst', c.on(o, 1.1), 14, { v: 3, vy: 2, color: '#6e0a10' });
    });
  },
});
look('heart_sword', {
  // 心剑: a ring of pale light circling at your chest, 剑 glimmering above for a moment
  act(c) {
    c.motes('glyph', 'hover', c.at(0, 0, 2.5), 1, { ch: '剑', size: 0.6, life: 1, color: '#bfe8ff', a: 0.6 });
    for (const roll of [0.35, -0.35]) c.stroke('blade', { k: 'pts', p: tiltRing(c.at(0, 0, 1.2), 0.9, roll, c.yaw) }, { w: 0.04, life: 1.2, sweep: 0.5, tail: 0.5, color: '#d6ecff' });
  },
});

/** a ring tilted about the facing: points for a 'pts' stroke */
function tiltRing(c0: V3, r: number, roll: number, yaw: number, n = 40): number[] {
  const out: number[] = [];
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * PI, u = Math.cos(a) * r, v = Math.sin(a) * r;
    // u along the right, v along the forward, tipped by roll about the forward line
    out.push(c0[0] + rx * u * Math.cos(roll) + fx * v, c0[1] + u * Math.sin(roll), c0[2] + rz * u * Math.cos(roll) + fz * v);
  }
  return out;
}

// ================================================================== 枪王 (the spear: reach, drill, sweep)
look('dragon_thrust', {
  // 毒龙出洞: the spear drills straight out, a corkscrew of wind round it, dust blown flat down the line
  act(c) {
    c.thrust(5.8, { w: 0.08, h: 1.15, life: 0.3, color: '#ffe0e0' });
    c.stroke('wind', { k: 'helix', a: c.at(0.5, 0, 1.15), b: c.at(5.8, 0, 1.15), r: 0.45, turns: 3.5 }, { w: 0.2, life: 0.45, sweep: 0.1, tail: 0.7 });
    c.haze('tube', c.at(0.4, 0, 1.15), c.at(6, 0, 1.15), 0.7, 0.35, 1.3);
    c.motes('puff', 'fan', c.ga(1.5, 0, 0.2), 8, { yaw: c.yaw, spread: 0.2, v: 7, size: 0.6, end: 1.6, life: 0.8, color: '#b9ab92', a: 0.6 });
  },
  hit: (c, o) => c.haze('sphere', c.on(o, 1.15), 1.6, 0.3, 1),
});
look('sweep_army', {
  // 横扫千军: the spear swung round low, three quarters of a circle, grass and dust thrown out along its path
  act(c) {
    c.cut({ r: 4.2, sp: 2.2, h: 0.65, w: 0.14, color: '#ffe2e2', dir: -1, sweep: 0.16, life: 0.45, tail: 0.55 });
    for (let k = 0; k < 7; k++) {
      const an = c.yaw + (-1 + k / 3) * 2.0;
      const x = c.x - Math.sin(an) * 3.6, z = c.z - Math.cos(an) * 3.6;
      c.later(k * 0.02, () => c.motes('leaf', 'fan', c.gon(x, z, 0.3), 3, { yaw: an - PI / 2, spread: 0.4, v: 5, vy: 2 }));
    }
    c.haze('ring', c.ga(0, 0, 0.6), 4.5, 0.4, 0.9);
    c.vfx('dustPuff', c.ga(0, 0, 0.05), 14, 2.6, 2.5, 0.8);
  },
});
look('lift_spear', {
  // 挑枪: one upward flick of the point, a rising arc, clods of earth flung up after it
  act(c) {
    c.cut({ r: 2.6, sp: 1.0, roll: 1.2, dir: 1, d: 0.3, h: 1.0, w: 0.12, color: '#ffe0e0', life: 0.35 });
    c.motes('chip', 'fan', c.ga(2, 0, 0.1), 12, { yaw: c.yaw, spread: 0.4, v: 2, vy: 7 });
    c.haze('arc', c.at(0, 0, 1), c.yaw, 2.6, 1, 0.3, 0.9, PI / 2);
  },
});
look('hundred_birds', {
  // 百鸟朝凤: a dozen thrusts, each a thin line at a new angle, and with them a flock of feathers bursting forward
  act(c, a, i, r, k) {
    const side = rnd(-0.6, 0.6), dh = rnd(-0.45, 0.45);
    c.stroke('blade', { k: 'line', a: c.at(0.5, side * 0.3, 1.15), b: c.at(4.9, side * 1.7, 1.15 + dh * 2) }, { w: 0.1, life: 0.2, sweep: 0.04, tail: 0.7, color: '#ffe8e8' });
    c.motes('feather', 'fan', c.at(3.6, side * 1.3, 1.2 + dh), 5, { yaw: c.yaw + side * 0.4, spread: 0.6, v: 5, vy: 0.8, size: 0.2, color: k % 3 ? '#fbf7f0' : '#e9d2c8' });
    c.haze('tube', c.at(0.5, 0, 1.15), c.at(4.6, side * 1.5, 1.15 + dh * 2), 0.35, 0.2, 0.7);
  },
});
look('overlord_spear', {
  // 霸王枪 (its silver dragon drawn by ShowFX): the spear driven into the earth: a pillar of light down it, the
  // ground split all round, and the three shocks running out
  keep: ['delay'],
  act(c, a) {
    if (a.k !== 'hit') return;
    const g = c.ga(0.6, 0, 0);
    c.stroke('blade', { k: 'line', a: c.at(0.6, 0, 4.5), b: g }, { w: 0.3, life: 0.5, sweep: 0.05, tail: 0.9, color: '#ffe8e8' });
    c.cracks(g[0], g[2], 10, 5.5);
    c.vfx('stoneSpikes', g, 4, 14, 1.3, 1.2);
    c.slam(g[0], g[2], 1.6, { cracks: 0 });
    c.haze('ring', g, 8, 0.6, 1.6);
    c.motes('chip', 'burst', c.ga(0.6, 0, 0.3), 30, { v: 8, vy: 5 });
  },
});
look('turn_back_spear', {
  // 回马枪: a skid back through the dust, then a half-turn of wind and the spear straight through
  tick(c, t) {
    if (t < 0.3 && c.f.grounded) c.vfx('dustPuff', c.ga(0, 0, 0.05), 2, 0.3, 1, 0.5);
  },
  land(c) {
    c.vfx('dustPuff', c.ga(0, 0, 0.05), 8, 0.8, 1.6, 0.6);
  },
  act(c) {
    c.cut({ r: 1.4, sp: PI / 2, style: 'wind', w: 0.5, h: 1, dir: -1, life: 0.4, sweep: 0.1, yaw: c.yaw + PI / 2 });
    c.later(0.06, () => {
      c.thrust(6.4, { w: 0.09, h: 1.15, life: 0.3, color: '#ffe0e0' });
      c.haze('tube', c.at(0.4, 0, 1.15), c.at(6.4, 0, 1.15), 0.6, 0.3, 1.2);
    });
  },
});
look('spear_forest', {
  // 枪林: three waves of iron spear points punching up out of the ground in staggered rows
  act(c, a, i, r, k) {
    for (let j = 0; j < 9; j++) {
      const d = 1.2 + j * 0.95, sd = rnd(-0.8, 0.8);
      c.later(j * 0.025, () => {
        const g = c.ga(d, sd, -0.1);
        c.stroke('blade', { k: 'line', a: g, b: [g[0] + rnd(-0.15, 0.15), g[1] + rnd(1.1, 1.7), g[2] + rnd(-0.15, 0.15)] }, { w: 0.06, life: 0.4, sweep: 0.05, tail: 1, taper: 1, color: '#e6e8ee' });
        c.motes('chip', 'burst', c.ga(d, sd, 0.05), 3, { v: 2.5, vy: 3 });
      });
    }
    c.vfx('dustPuff', c.ga(5, 0, 0.05), 10, 2.5, 1.5, 0.7);
  },
});
look('pole_vault', {
  // 撑杆跳: the butt planted with a spray of earth, a long arc through the air, and a full circle swept on landing
  cast: (c) => c.motes('chip', 'burst', c.ga(1.4, 0, 0.1), 10, { v: 3, vy: 3 }),
  tick(c) {
    if (!c.f.grounded) c.motes('puff', 'hover', c.at(0, 0, 0.8), 1, { size: 0.4, end: 1.5, life: 0.5, color: '#efefef', a: 0.3 });
  },
  land: (c) => landPuff(c, c.x, c.z, 1.6),
  act(c) {
    c.cut({ r: 2.8, sp: PI, h: 0.6, w: 0.12, color: '#ffe2e2', dir: -1, sweep: 0.14, life: 0.4, tail: 0.6 });
    c.haze('ring', c.ga(0, 0, 0.6), 3, 0.35, 0.9);
  },
});
look('snow_twirl', {
  // 雪花盖顶: the spear spun flat over your head, a disc of light up there and snowflakes falling from it
  zone(c, z) {
    for (const ph of [0, PI]) c.stroke('blade', { k: 'circle', c: c.on(c.f, 2.3), r: 1.4, ph: z.age * 12 + ph, part: 0.45 }, { w: 0.08, life: 0.28, sweep: 0.06, tail: 1, color: '#f4f6fa' });
    c.motes('snow', 'fall', c.on(c.f, 1.9), 6, { r: 1.5, h: 0.2, life: 1.2 });
    c.haze('ring', c.on(c.f, 2.3), 1.6, 0.3, 0.6, [0, 1, 0]);
  },
  act(c, a) {
    if (a.k === 'zone') c.motes('snow', 'burst', c.at(0, 0, 2.3), 16, { v: 3, vy: 0.5, life: 1.4 });
  },
});
look('mountain_plant', {
  // 镇岳: the spear stood upright in the ground like a mountain; 镇 over it, and a low ring of wind turning round you
  act(c, a) {
    if (a.k === 'self') {
      c.motes('glyph', 'hover', c.at(0, 0, 2.8), 1, { ch: '镇', size: 0.8, life: 1.4, color: '#fca5a5', a: 0.6 });
      c.stroke('blade', { k: 'line', a: c.ga(0.5, 0.4, -0.2), b: c.at(0.5, 0.4, 2.4) }, { w: 0.06, life: 4, sweep: 0.1, tail: 1, taper: 3, a: 0.4, color: '#ffe0e0' });
      c.cracks(c.x, c.z, 6, 1.6, { from: 0.5 });
      c.vfx('dustPuff', c.ga(0, 0, 0.05), 12, 1.6, 1.5, 0.8);
    }
  },
  zone(c, z) {
    c.stroke('wind', { k: 'circle', c: c.gon(z.x, z.z, 0.4), r: 3, ph: z.age * 3, part: 0.6 }, { w: 0.35, life: 0.6, sweep: 0.25, tail: 0.6 });
    c.motes('leaf', 'swirl', c.gon(z.x, z.z, 0.3), 2, { r: 3, w: 0.8, vy: 0.2, life: 0.8 });
  },
});

// ================================================================== 拳师 (fists: air pops, dust, force)
look('chain_punch', {
  // 连环拳: left, right, left: each fist a short pop of air at alternating heights; the last one blows dust out
  act(c, a, i, r, k) {
    const side = (k % 2 ? 0.25 : -0.25) * (i < 0 ? 1 : 0), h = 1.15 + (k % 3) * 0.12 - 0.1;
    const fist = c.at(1.4, side, h);
    c.stroke('qi', { k: 'line', a: c.at(0.5, side, h), b: fist }, { w: 0.18, life: 0.14, sweep: 0.03, tail: 0.6, a: 0.8 });
    c.haze('sphere', fist, i < 0 ? 0.8 : 1.8, 0.22, i < 0 ? 0.7 : 1.2);
    if (i >= 0) {
      c.haze('tube', c.at(0.5, 0, 1.2), c.at(3.4, 0, 1.2), 0.6, 0.3, 1);
      c.motes('puff', 'fan', c.ga(1.2, 0, 0.3), 8, { yaw: c.yaw, spread: 0.3, v: 6, size: 0.6, end: 1.6, life: 0.8, color: '#b9ab92', a: 0.6 });
    }
  },
});
look('crushing_fist', {
  // 崩拳: one step and the fist goes through: a ring of air bursting off the knuckles, dust blasted forward
  act(c) {
    const fist = c.at(1.3, 0, 1.2);
    c.haze('ring', fist, 1.6, 0.35, 1.4, [c.fx, 0, c.fz]);
    c.haze('tube', c.at(0.5, 0, 1.2), c.at(4, 0, 1.2), 0.8, 0.3, 1.3);
    c.motes('ripple', 'hover', fist, 1, { size: 1.2, life: 0.25, color: '#fff1dc', a: 0.5 });
    c.motes('puff', 'fan', c.ga(1.5, 0, 0.3), 14, { yaw: c.yaw, spread: 0.35, v: 9, size: 0.7, end: 2, life: 1, color: '#b9ab92', a: 0.7 });
  },
  hit: (c, o) => c.vfx('dustPuff', c.on(o, 1), 10, 0.5, 4, 0.7),
});
look('grapple_throw', {
  // 擒拿: seized and thrown over the shoulder in an arc of wind; they land hard behind you in a burst of earth
  act(c, a, i, r) {
    const t = r.t;
    if (!t) return;
    c.stroke('wind', { k: 'arc', c: c.at(0, 0, 1.4), yaw: c.yaw, r: 1.6, sp: 1.5, roll: PI / 2, dir: 1, pitch: 0 }, { w: 0.5, life: 0.45, sweep: 0.15, tail: 0.6 });
    c.later(0.12, () => {
      c.slam(t.pos[0], t.pos[2], 0.7, { cracks: 0 });
      c.motes('chip', 'burst', c.on(t, 0.1), 12, { v: 4, vy: 3 });
      c.cracks(t.pos[0], t.pos[2], 4, 1.4);
      c.haze('ring', c.on(t, 0.1), 2.4, 0.4, 1);
    });
  },
});
look('whirl_kick', {
  // 旋风腿: a spinning leap wrapped in a spiral of wind; two kicks ring out flat round you, one high, one low
  tick(c, t) {
    if (!c.f.grounded && ((c.f.run!.data as any).wt ?? 0) <= t) {
      (c.f.run!.data as any).wt = t + 0.08;
      c.stroke('wind', { k: 'spiral', c: c.at(0, 0, 0.2), r0: 1.1, r1: 0.6, h0: 0, h1: 1.8, turns: 1, ph: t * 20 }, { w: 0.3, life: 0.3, sweep: 0.08, tail: 0.6 });
    }
  },
  act(c, a, i) {
    c.cut({ r: 2.4, sp: PI, h: i === 0 ? 1.6 : 0.8, w: 0.3, style: 'qi', dir: -1, sweep: 0.1, life: 0.35, tail: 0.5, color: '#ffe6cc' });
    c.haze('ring', c.at(0, 0, i === 0 ? 1.6 : 0.8), 2.6, 0.35, 1, [0, 1, 0]);
  },
  land: (c) => landPuff(c, c.x, c.z, 1.4),
});
look('hundred_crack', {
  // 天罡百裂拳 (its flurry and great fist drawn by ShowFX): every blow a pop of bent air at a new spot in front
  act(c, a, i, r, k) {
    if (a.k !== 'hit') return;
    if (i < 0) {
      c.haze('sphere', c.at(1.4, rnd(-0.5, 0.5), rnd(0.9, 1.6)), 0.9, 0.18, 0.8);
      if (k % 2) c.motes('ripple', 'hover', c.at(1.5, rnd(-0.4, 0.4), rnd(1, 1.5)), 1, { size: 0.6, life: 0.15, color: '#fff1dc', a: 0.35 });
    } else {
      c.haze('sphere', c.at(1.6, 0, 1.3), 3, 0.4, 1.6);
      c.haze('tube', c.at(0.5, 0, 1.3), c.at(6, 0, 2.6), 1.2, 0.4, 1.5);
      c.motes('puff', 'fan', c.ga(1.5, 0, 0.3), 18, { yaw: c.yaw, spread: 0.4, v: 10, size: 0.8, end: 2.2, life: 1.2, color: '#b9ab92', a: 0.7 });
    }
  },
  keep: ['rush'],
});
look('stomp', {
  // 震脚: one foot driven down: the ground cracks star-wise round it, chips leap and a ring of dust runs out
  act(c) {
    const g = c.ga(0, 0, 0.05);
    c.cracks(c.x, c.z, 8, 2.6, { from: 0.25 });
    c.motes('chip', 'burst', c.ga(0, 0, 0.1), 16, { r: 1.4, v: 2, vy: 4.5 });
    c.motes('leaf', 'rise', c.ga(0, 0, 0.05), 18, { r: 3.4, vy: 3.5, life: 1.6 });
    c.motes('puff', 'ring', g, 18, { r: 0.6, v: 5, size: 0.7, end: 1.8, life: 1, color: '#a89a82', a: 0.75 });
    c.haze('ring', g, 4, 0.45, 1.3);
    c.shake(0.35);
  },
});
look('taiji_absorb', {
  // 太极卸力: a taiji turning round you, two curves of pale qi chasing each other; let go, it bursts out as wind
  act(c) {
    const p = c.at(0, 0, 1.0);
    for (const ph of [0, PI]) c.stroke('qi', { k: 'circle', c: p, r: 1.2, ph, part: 0.5 }, { w: 0.14, life: 2, sweep: 0.3, tail: 1, color: ph ? '#f5efe4' : '#9fb4c8' });
    c.stroke('qi', { k: 'pts', p: sCurve(p, 1.2) }, { w: 0.1, life: 2, sweep: 0.3, tail: 1, color: '#e8eef4' });
    c.motes('ember', 'swirl', c.ga(0, 0, 0.6), 10, { r: 1.2, w: 0.5, vy: 0.1, life: 2, color: '#f4e6c8' });
  },
  release(c, n) {
    const g = c.ga(0, 0, 0.5);
    c.haze('ring', g, 5, 0.5, 1 + Math.min(1, n / 200));
    c.haze('sphere', c.at(0, 0, 1), 3, 0.4, 1.2);
    c.motes('puff', 'ring', c.ga(0, 0, 0.2), 20, { r: 0.6, v: 7, size: 0.7, end: 2, life: 1, color: '#c8bca6', a: 0.6 });
    c.motes('leaf', 'ring', c.ga(0, 0, 0.6), 14, { r: 0.6, v: 9, vy: 1 });
  },
});
function sCurve(c0: V3, r: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, a = t * PI;
    // half a small circle one way, half the other: the line between yin and yang
    const x = t < 0.5 ? Math.cos(a * 2) * r * 0.5 + r * 0.5 : -Math.cos((t - 0.5) * 2 * PI) * r * 0.5 - r * 0.5;
    const z = t < 0.5 ? Math.sin(a * 2) * r * 0.5 : -Math.sin((t - 0.5) * 2 * PI) * r * 0.5;
    out.push(c0[0] + x, c0[1], c0[2] + z);
  }
  return out;
}
look('inch_punch', {
  // 寸劲: almost nothing to see at the fist, a tiny shiver of air; then it all comes out the far side of them
  act(c) {
    c.haze('sphere', c.at(1, 0, 1.2), 0.5, 0.15, 1.4);
  },
  hit(c, o) {
    c.later(0.04, () => {
      const p = c.on(o, 1.2), back: V3 = [p[0] + c.fx * 1.2, p[1], p[2] + c.fz * 1.2];
      c.haze('tube', p, [p[0] + c.fx * 4, p[1], p[2] + c.fz * 4], 1, 0.35, 1.6);
      c.motes('puff', 'fan', back, 14, { yaw: c.yaw, spread: 0.3, v: 9, size: 0.6, end: 2, life: 0.9, color: '#c8bca6', a: 0.7 });
      c.motes('ripple', 'hover', p, 1, { size: 1.6, life: 0.3, color: '#fff1dc', a: 0.5 });
    });
  },
});
look('tiger_pounce', {
  // 猛虎下山: a bound at them and a blow like a tiger's paw: three raking claw marks and the ground thumped flat
  act(c, a, i, r) {
    if (a.k === 'rush' && r.from) {
      c.stroke('wind', { k: 'line', a: [r.from[0], r.from[1] + 1, r.from[2]], b: c.at(0, 0, 1), amp: 0.6, freq: 0.5, vert: true }, { w: 0.7, life: 0.4, sweep: 0.1, tail: 0.5 });
      return;
    }
    claws(c, c.at(1.4, 0, 1.2), c.yaw, 1.4, 'blade', '#ffd8b0', 0.4);
    const g = c.ga(1.6, 0, 0.05);
    c.slam(g[0], g[2], 0.8, { cracks: 0 });
    c.cracks(g[0], g[2], 4, 1.6);
    c.haze('ring', g, 3, 0.4, 1.1);
  },
});
look('drunken_fist', {
  // 醉拳: a swig thrown back, wine spraying in an amber arc, and a lurching swirl of air round you
  act(c) {
    c.motes('drop', 'fan', c.at(0.2, 0, 1.7), 20, { yaw: c.yaw + PI, spread: 0.4, v: 2.5, vy: 3.5, color: '#d9a64a', size: 0.06 });
    c.stroke('wind', { k: 'spiral', c: c.ga(0, 0, 0), r0: 1.2, r1: 0.7, h0: 0.2, h1: 1.8, turns: 1.3, ph: rnd(0, 6) }, { w: 0.4, life: 0.8, sweep: 0.3, tail: 0.6 });
    c.motes('ember', 'swirl', c.ga(0, 0, 0.5), 8, { r: 1, w: -0.4, vy: 0.3, color: '#f3c98a', life: 1.2 });
  },
});

// ================================================================== 符师 (paper, cinnabar, thunder)
look('seal_talisman', {
  // 镇邪符: the charm slaps on and burns to ash; a red 镇 lingers on them
  act: (c) => c.motes('ash', 'fan', c.at(0.5, 0, 1.3), 4, { yaw: c.yaw, spread: 0.5, v: 1 }),
  hit(c, o) {
    c.motes('glyph', 'hover', c.on(o, 1.5), 1, { ch: '镇', size: 0.5, life: 1.6, color: '#d41c1c', a: 0.8, glow: false, vy: 0 });
    c.motes('ash', 'burst', c.on(o, 1.3), 12, { v: 1.5, vy: 1 });
    c.motes('ember', 'burst', c.on(o, 1.3), 8, { v: 2, color: '#ffb347' });
  },
});
look('thunder_talisman', {
  // 天雷符: the charm flares in your fingers and is gone; a 雷 opens on the ground over them; then the bolt
  act(c, a, i, r) {
    c.motes('talisman', 'hover', c.at(0.6, 0.2, 1.5), 1, { size: 0.3, life: 0.4, g: 0 });
    c.motes('ember', 'rise', c.at(0.6, 0.2, 1.5), 10, { r: 0.1, vy: 1, color: '#ffc266', life: 0.6 });
    for (const [x, z] of r.spots ?? []) {
      c.motes('glyph', 'hover', c.gon(x, z, 0.06), 1, { ch: '雷', face: 'flat', size: 2.6, life: 0.65, color: '#ffe08a', a: 0.5, vy: 0 });
      c.stroke('gold', { k: 'circle', c: c.gon(x, z, 0.05), r: 2.2 }, { w: 0.05, life: 0.6, sweep: 0.2, tail: 1, flat: true, a: 0.6 });
    }
  },
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.1);
    c.vfx('bolt', [x + rnd(-2, 2), g[1] + 18, z + rnd(-2, 2)], g, '#dbe7ff', 0.1, 0.3, 4);
    c.vfx('sparkBurst', g, 18, '#e6f0ff', 7, 0.06);
    c.haze('sphere', c.gon(x, z, 1), r * 1.4, 0.35, 1.2);
    c.cracks(x, z, 5, r);
    c.vfx('sound', 'slam');
  },
});
look('paper_double', {
  // 纸人替身: a paper figure left standing in your place, a charm on its chest; you go in a flurry of paper; it
  // catches fire and bursts
  act(c, a, i, r) {
    if (a.k === 'delay') {
      for (const [x, z] of r.spots ?? []) c.motes('doll', 'hover', c.gon(x, z, 0.85), 1, { size: 1.75, life: 3.05, vy: 0, g: 0, r: 0 });
    } else if (a.k === 'blink' && r.from) {
      c.motes('paper', 'burst', [r.from[0], r.from[1] + 1, r.from[2]], 14, { v: 3, vy: 1 });
      c.stroke('qi', { k: 'line', a: [r.from[0], r.from[1] + 1, r.from[2]], b: c.at(0, 0, 1) }, { w: 0.4, life: 0.3, sweep: 0.08, tail: 0.5, color: '#f4efe2' });
    }
  },
  fall(c, x, z) {
    const g = c.gon(x, z, 1);
    c.vfx('fireColumn', c.gon(x, z, 0), 2.2, '#ff7a2a');
    c.motes('paper', 'burst', g, 16, { v: 5, vy: 2, color: '#e8b070' });
    c.motes('ash', 'burst', g, 20, { v: 4, vy: 2 });
    c.motes('ember', 'burst', g, 16, { v: 4, color: '#ff9a40' });
    c.haze('sphere', g, 3, 0.4, 1.1);
  },
});
look('bagua_array', {
  // 八卦阵: the eight trigrams laid round the circle in gold bars, the circle itself, mist moving low inside
  aura: { sigil: 'bagua', wall: 0.6 },
  act(c, a, i, r) {
    const x = r.x!, z = r.z!;
    for (let k = 0; k < 8; k++) {
      const an = (k / 8) * 2 * PI, tx = -Math.sin(an), tz = Math.cos(an);
      for (let b = 0; b < 3; b++) {
        const rr = 4.1 - b * 0.28, cx = x + Math.cos(an) * rr, cz = z + Math.sin(an) * rr;
        const broken = (k >> b) & 1, L = 0.55;
        const seg = (u0: number, u1: number) => c.stroke('gold', { k: 'line', a: c.gon(cx + tx * u0, cz + tz * u0, 0.05), b: c.gon(cx + tx * u1, cz + tz * u1, 0.05) }, { w: 0.13, life: 6, sweep: 0.3, tail: 1, flat: true, taper: 3, a: 0.55, delay: k * 0.04 });
        if (broken) {
          seg(-L, -0.08);
          seg(0.08, L);
        } else seg(-L, L);
      }
    }
    c.stroke('gold', { k: 'circle', c: c.gon(x, z, 0.05), r: 5 }, { w: 0.06, life: 6, sweep: 0.4, tail: 1, flat: true, a: 0.45 });
  },
  zone(c, z) {
    c.motes('puff', 'hover', c.gon(z.x, z.z, 0.3), 2, { r: z.r * 1.4, size: 1.2, end: 1.5, life: 1.4, color: '#e9e2c8', a: 0.35 });
  },
});
look('five_thunders', {
  // 五雷正法 (its circle drawn by ShowFX): a bolt on each, 雷 flashing over them as it strikes
  strike(c, o) {
    const g = c.on(o, 0.05);
    c.vfx('bolt', [g[0] + rnd(-1.5, 1.5), g[1] + 20, g[2] + rnd(-1.5, 1.5)], g, '#dbe7ff', 0.13, 0.3, 5);
    c.motes('glyph', 'hover', c.on(o, 2.6), 1, { ch: '雷', size: 0.8, life: 0.5, color: '#ffe08a', a: 0.8 });
    c.vfx('sparkBurst', g, 20, '#e6f0ff', 8, 0.06);
    c.cracks(o.pos[0], o.pos[2], 5, 2);
    c.vfx('sound', 'slam');
  },
});
look('chain_lightning', {
  // 引雷: a bolt leaping sideways from one to the next, each a hair thinner, sparks where it touches
  act: (c) => c.motes('talisman', 'hover', c.at(0.6, 0.2, 1.5), 1, { size: 0.28, life: 0.3, g: 0 }),
  jump(c, a, b, k) {
    c.vfx('bolt', c.on(a, 1.3), c.on(b, 1.2), '#e2ecff', 0.06 - k * 0.008, 0.24, 2);
    c.motes('spark', 'burst', c.on(b, 1.2), 10, { v: 6, color: '#e6f0ff' });
  },
});
look('fire_talisman', {
  // 火符: three charms flung and blazing up in a fan of fire, their ash drifting after
  act(c) {
    c.motes('talisman', 'fan', c.at(0.6, 0, 1.4), 3, { yaw: c.yaw, spread: 0.4, v: 6, vy: 0.5, life: 0.3, g: 0 });
    for (let k = -1; k <= 1; k++) {
      const an = c.yaw + k * 0.42;
      c.later(0.08, () => {
        for (let j = 0; j < 3; j++) {
          const d = 1.6 + j * 1.3, x = c.x - Math.sin(an) * d, z = c.z - Math.cos(an) * d;
          c.vfx('fireColumn', c.gon(x, z, 0), 1 + j * 0.3, '#ff7a2a');
        }
      });
    }
    c.cut({ r: 4.5, sp: 0.9, style: 'ember', w: 0.35, h: 0.8, dir: -1, life: 0.5, sweep: 0.15 });
    c.motes('ash', 'fan', c.at(1, 0, 1.2), 14, { yaw: c.yaw, spread: 0.6, v: 4, vy: 1 });
    c.haze('heat', c.ga(3, 0, 0), 2.5, 2, 1.2, 1);
  },
  hit: (c, o) => c.motes('ember', 'burst', c.on(o, 1), 8, { v: 2, color: '#ff9a40' }),
});
look('talisman_wall', {
  // 符墙: a row of charms hanging in the air across your front, strung on a thread of gold
  act(c) {
    for (let row = 0; row < 3; row++) {
      const h = 0.7 + row * 0.75;
      c.stroke('gold', { k: 'line', a: c.at(3, -4, h + 0.25), b: c.at(3, 4, h + 0.25), amp: 0.08, freq: 3, vert: true }, { w: 0.025, life: 6, sweep: 0.3, tail: 1, taper: 3, a: 0.5 });
      for (let k = 0; k < 9; k++) c.motes('talisman', 'hover', c.at(3, -3.8 + k * 0.95 + rnd(-0.1, 0.1), h), 1, { size: 0.32, life: 6, vy: 0, g: 0, r: 0 });
    }
  },
  zone(c, z) {
    if (Math.random() < 0.5) c.motes('ember', 'rise', c.gon(z.x, z.z, 1.4), 2, { r: 3.5, vy: 0.4, color: '#ffd36a', life: 0.8 });
  },
});
look('exorcise', {
  // 驱邪: the bronze bell shaken: rings of sound in gold, black flecks of whatever was on you thrown off
  act(c) {
    for (let k = 0; k < 3; k++) c.later(k * 0.1, () => c.motes('ripple', 'hover', c.at(0, 0, 1.2), 1, { size: 1.1 + k * 0.5, life: 0.35, color: '#ffe08a', a: 0.45 }));
    c.motes('ash', 'burst', c.at(0, 0, 1.1), 22, { v: 4, vy: 1, color: '#1c1a1a' });
    c.stroke('gold', { k: 'circle', c: c.ga(0, 0, 0.04), r: 1.3 }, { w: 0.05, life: 0.8, sweep: 0.2, tail: 1, flat: true, a: 0.6 });
  },
});
look('soul_bell', {
  // 招魂铃: a dull bell-note; grey soul-threads reach for everyone near and draw them in, 魂 hanging above
  act(c, a, i, r) {
    if (a.k === 'pull') {
      for (const o of r.list ?? []) c.stroke('spirit', { k: 'line', a: c.on(o, 1.2), b: c.at(0, 0, 1.3), amp: 0.4, freq: 2 }, { w: 0.1, life: 0.6, sweep: 0.15, tail: 0.7, color: '#b8c2d8' });
      c.motes('glyph', 'hover', c.at(0, 0, 2.8), 1, { ch: '魂', size: 0.8, life: 1, color: '#c7d2fe', a: 0.6 });
    } else {
      c.motes('ripple', 'hover', c.at(0, 0, 1.2), 2, { size: 2, life: 0.45, color: '#c7d2fe', a: 0.35, spread_t: 0.2 });
      c.haze('ring', c.ga(0, 0, 0.5), 6, 0.5, 0.9);
    }
  },
});

// ================================================================== 琴师 (strings and notes)
look('note_gong', {
  // 宫音: three strings plucked, their shiver visible for an instant, and three notes fly
  act(c) {
    for (let k = 0; k < 3; k++) c.stroke('string', { k: 'line', a: c.at(0.5, -0.45, 1.0 + k * 0.12), b: c.at(0.5, 0.45, 1.05 + k * 0.12) }, { w: 0.015, life: 0.4, sweep: 0, vib: 0.03, taper: 3 });
  },
  hit: (c, o) => c.motes('ripple', 'hover', c.on(o, 1.2), 1, { size: 1, life: 0.3, color: '#ddd6fe', a: 0.6 }),
});
look('string_blade', {
  // 弦刃: five strings shot out like thin wire across the cone, quivering as they cut
  act(c) {
    for (let k = 0; k < 5; k++) {
      const an = c.yaw + (k - 2) * 0.22;
      c.stroke('string', { k: 'line', a: c.at(0.5, 0, 1.15), b: [c.x - Math.sin(an) * 5.2, c.y + 1.1 + rnd(-0.2, 0.2), c.z - Math.cos(an) * 5.2] }, { w: 0.018, life: 0.35, sweep: 0.06, vib: 0.06, taper: 3, delay: Math.abs(k - 2) * 0.02 });
    }
  },
  hit: (c, o) => c.vfx('slashMark', c.on(o, 1.2), '#ddd6fe', 0.7, 0.12),
});
look('calm_song', {
  // 清心曲: soft notes rising round you as you go, slow lilac ripples spreading on the air
  aura: { sigil: 'qin' },
  act: (c) => c.motes('note', 'rise', c.ga(0, 0, 0.6), 8, { r: 2, vy: 0.6, life: 2, size: 0.2, color: '#ddd6fe' }),
  zone(c, z) {
    c.motes('note', 'rise', c.gon(z.x, z.z, 0.8), 2, { r: 3, vy: 0.5, life: 1.8, size: 0.18, color: '#ddd6fe' });
    c.vfx('ring', c.gon(z.x, z.z, 0.05), 2.5, '#ddd6fe', 1.2, 0.03, 0);
  },
});
look('mountain_water', {
  // 高山流水: water's own sound: each phrase a clear wave rolling forward over the ground, spray at its crest
  act(c, a, i, r, k) {
    const rr = 2.5 + (k % 3) * 2.2;
    c.stroke('water', { k: 'arc', c: c.ga(0, 0, 0.35), yaw: c.yaw, r: rr, sp: 0.8, lift: 0.3 }, { w: 0.5, life: 0.6, sweep: 0.2, tail: 0.8, a: 0.9 });
    c.motes('drop', 'fan', c.ga(rr, 0, 0.6), 6, { yaw: c.yaw, spread: 0.8, v: 2, vy: 2, color: '#d6ecff' });
    if (k % 2 === 0) c.motes('note', 'fan', c.at(0.6, 0, 1.3), 1, { yaw: c.yaw, spread: 0.6, v: 3, size: 0.2, color: '#ddd6fe' });
  },
});
look('guangling', {
  // 广陵散 (its domes drawn by ShowFX): each note a string-ring at waist height; the last snaps them all outward
  act(c, a, i, r, k) {
    if (i < 0) {
      c.stroke('string', { k: 'circle', c: c.ga(0, 0, 1.0 + (k % 3) * 0.3), r: 4 + (k % 4) * 1.6 }, { w: 0.03, life: 0.5, sweep: 0.1, tail: 1, vib: 0.1, color: '#ddd6fe' });
      c.haze('ring', c.ga(0, 0, 0.8), 10, 0.45, 0.8);
    } else {
      for (let j = 0; j < 16; j++) {
        const an = (j / 16) * 2 * PI;
        c.stroke('string', { k: 'line', a: c.at(0, 0, 1.2), b: [c.x + Math.cos(an) * 10, c.y + 1.2 + rnd(-0.5, 0.8), c.z + Math.sin(an) * 10] }, { w: 0.025, life: 0.4, sweep: 0.08, vib: 0.15, taper: 3, tail: 0.6 });
      }
      c.haze('sphere', c.at(0, 0, 1.2), 6, 0.5, 1.6);
      c.motes('note', 'burst', c.at(0, 0, 1.4), 16, { v: 6, size: 0.25, color: '#ddd6fe' });
    }
  },
});
look('ambush_tune', {
  // 十面埋伏: one sweep across the strings, a ring of light, and eight blades of sound out every way
  act(c) {
    c.stroke('string', { k: 'circle', c: c.at(0, 0, 1.1), r: 1.4 }, { w: 0.03, life: 0.45, sweep: 0.1, tail: 1, vib: 0.06 });
    for (let k = 0; k < 8; k++) {
      const an = (k / 8) * 2 * PI;
      c.stroke('blade', { k: 'line', a: [c.x + Math.cos(an) * 1.4, c.y + 1.1, c.z + Math.sin(an) * 1.4], b: [c.x + Math.cos(an) * 3.4, c.y + 1.1, c.z + Math.sin(an) * 3.4] }, { w: 0.05, life: 0.2, sweep: 0.05, tail: 0.5, color: '#e9e3ff' });
    }
  },
  hit: (c, o) => c.motes('ripple', 'hover', c.on(o, 1.2), 1, { size: 0.9, life: 0.3, color: '#c4b5fd', a: 0.6 }),
});
look('soul_charm', {
  // 摄魂: a wavering lilac melody-line to them; it coils round their head with notes circling
  act: (c) => c.stroke('spirit', { k: 'line', a: c.at(0.5, 0, 1.4), b: c.at(9, 0, 1.4), amp: 0.25, freq: 3 }, { w: 0.07, life: 0.5, sweep: 0.2, tail: 0.6, color: '#e879f9' }),
  hit(c, o) {
    c.stroke('spirit', { k: 'spiral', c: c.on(o, 1.6), r0: 0.5, r1: 0.4, h0: 0, h1: 0.4, turns: 3 }, { w: 0.05, life: 2.4, sweep: 0.5, tail: 1, color: '#e879f9', a: 0.8 });
    c.motes('note', 'swirl', c.on(o, 1.9), 4, { r: 0.55, w: 0.6, vy: 0, life: 2.4, size: 0.16, color: '#f0abfc' });
  },
});
look('three_folds', {
  // 阳关三叠: three string-rings, each wider, plucked one after another at waist height
  act(c, a, i) {
    const r = [4, 6, 8][i] ?? 4;
    c.stroke('string', { k: 'circle', c: c.ga(0, 0, 1.0), r }, { w: 0.035, life: 0.55, sweep: 0.12, tail: 1, vib: 0.12 });
    c.haze('ring', c.ga(0, 0, 0.8), r, 0.45, 0.6 + i * 0.3);
    c.motes('note', 'ring', c.at(0, 0, 1.2), 6 + i * 2, { r: 0.5, v: r * 1.6, vy: 0.3, life: 0.6, size: 0.18, color: '#ddd6fe' });
  },
});
look('broken_string', {
  // 断弦: one string snaps and whips out ten metres, lashing as it goes; the cut it leaves bleeds
  act(c) {
    c.stroke('string', { k: 'line', a: c.at(0.4, 0, 1.15), b: c.at(10.4, 0, 1.15), amp: 0.35, freq: 3 }, { w: 0.03, life: 0.4, sweep: 0.08, vib: 0.2, taper: 1, tail: 0.7, color: '#f5f0ff' });
    c.haze('tube', c.at(0.4, 0, 1.15), c.at(10, 0, 1.15), 0.35, 0.25, 0.8);
  },
  hit(c, o) {
    c.motes('drop', 'burst', c.on(o, 1.2), 12, { v: 3, vy: 1.5, color: '#7a0a10' });
    c.vfx('slashMark', c.on(o, 1.2), '#f5f0ff', 0.8, 0.12);
  },
});
look('lullaby', {
  // 安魂: a slow lilac haze settling, notes drifting down; over each sleeper a little 静 and a few glints
  act(c) {
    c.stroke('qi', { k: 'spiral', c: c.ga(0, 0, 0), r0: 5.5, r1: 1, h0: 2.2, h1: 0.4, turns: 1.2 }, { w: 0.6, life: 1.2, sweep: 0.5, tail: 0.7, color: '#d8ccff', a: 0.7 });
    c.motes('note', 'fall', c.ga(0, 0, 0), 12, { r: 5, h: 2.6, life: 2, size: 0.18, color: '#ddd6fe', g: 0.6 });
  },
  hit(c, o) {
    c.motes('glyph', 'hover', c.on(o, 2.3), 1, { ch: '静', size: 0.45, life: 2.4, color: '#ddd6fe', a: 0.6, vy: 0.05 });
    c.motes('star', 'swirl', c.on(o, 2), 3, { r: 0.35, w: 0.4, vy: 0, life: 2.4, size: 0.1, color: '#ede9fe' });
  },
});

// ================================================================== 御兽师 (fur, feather, bone, claw)
look('wolf_call', {
  // 狼啸: the howl shakes the air; where the wolf lopes out of nowhere, a scuff of fur and dust
  act(c, a, i, r) {
    c.haze('ring', c.at(0, 0, 1.6), 3, 0.5, 0.8);
    c.motes('ripple', 'hover', c.at(0.4, 0, 1.6), 2, { size: 1.4, life: 0.45, color: '#e5e7eb', a: 0.3, spread_t: 0.2 });
    for (const p of r.pets ?? []) {
      c.motes('fur', 'burst', [p.x, p.y + 0.5, p.z], 12, { v: 2, vy: 1.5 });
      c.vfx('dustPuff', [p.x, p.y + 0.05, p.z], 8, 0.6, 1.5, 0.7);
    }
  },
});
look('hawk_dive', {
  // 鹰击: the hawk stoops on them: feathers scattered from the strike and three bloody talon rakes
  act: (c) => c.motes('feather', 'fan', c.at(0.5, 0, 1.6), 3, { yaw: c.yaw, spread: 0.6, v: 2, vy: 1 }),
  hit(c, o) {
    c.motes('feather', 'burst', c.on(o, 1.5), 14, { v: 3, vy: 1.5, color: '#e8e2d6' });
    claws(c, c.on(o, 1.3), c.yaw, 0.7, 'blood', undefined, 0.8);
  },
});
look('bone_strike', {
  // 兽骨杖击: the wolf-skull staff brought down, bone-pale; splinters of bone and earth where it lands
  act(c) {
    c.cut({ r: 2.2, sp: 1.0, roll: 1.15, dir: -1, d: 0.4, h: 1.4, w: 0.2, color: '#efe4cc', style: 'qi', life: 0.35 });
    const g = c.ga(2.2, 0, 0.1);
    c.motes('bone', 'burst', g, 8, { v: 3, vy: 3 });
    c.vfx('dustPuff', g, 8, 0.6, 2, 0.7);
    c.haze('sphere', g, 1.6, 0.3, 1);
  },
});
look('wolf_pack', {
  // 群狼: the pack answers from far off: three trails of dust racing in over the ground, each ending in a wolf
  act(c, a, i, r) {
    c.haze('ring', c.at(0, 0, 1.6), 5, 0.6, 1);
    for (const p of r.pets ?? []) {
      const an = Math.atan2(p.z - c.z, p.x - c.x) + rnd(-0.3, 0.3), fx = c.x + Math.cos(an) * 12, fz = c.z + Math.sin(an) * 12;
      c.stroke('smoke', { k: 'line', a: c.gon(fx, fz, 0.3), b: [p.x, p.y + 0.3, p.z], amp: 0.6, freq: 1.5 }, { w: 0.9, life: 1.2, sweep: 0.35, tail: 0.7, grow: 0.8, color: '#9a8c76' });
      for (let k = 0; k < 4; k++) c.later(k * 0.08, () => c.motes('chip', 'burst', c.gon(fx + (p.x - fx) * (k / 4), fz + (p.z - fz) * (k / 4), 0.1), 3, { v: 2, vy: 2 }));
      c.later(0.35, () => c.motes('fur', 'burst', [p.x, p.y + 0.5, p.z], 8, { v: 2.5, vy: 1.5 }));
    }
  },
});
look('stampede', {
  // 百兽奔腾 (its herd drawn by ShowFX): a wall of dust and flying earth down the whole lane
  act(c, a) {
    if (a.k === 'hit') for (let k = 0; k < 4; k++) hoof(c, c.x + c.fx * rnd(2, 14) + c.rx * rnd(-2.4, 2.4), c.z + c.fz * rnd(2, 14) + c.rz * rnd(-2.4, 2.4));
  },
  zone(c, z) {
    const d = rnd(1, 14);
    c.motes('puff', 'hover', c.gon(z.x + z.data.fx * d, z.z + z.data.fz * d, 0.4), 2, { r: 2.4, size: 1.2, end: 2, life: 1.4, color: '#a08a6a', a: 0.6 });
  },
});
look('wild_instinct', {
  // 野性: hackles up: claw-rakes torn in the air before you, fur bristling off, heat rising
  act(c, a) {
    if (a.k !== 'self') return;
    claws(c, c.at(1, -0.3, 1.3), c.yaw, 1, 'blood', '#a31b2a', 0.6);
    c.later(0.1, () => claws(c, c.at(1, 0.3, 1.3), c.yaw, 1, 'blood', '#a31b2a', 0.6));
    c.motes('fur', 'burst', c.at(0, 0, 1.3), 14, { v: 2.5, vy: 1 });
    c.haze('heat', c.ga(0, 0, 0), 0.7, 2.4, 1.2, 1);
  },
});
look('rend', {
  // 撕咬: a red mark leaps onto each of your beasts: three bloody rakes in the air over them
  act(c, a, i, r) {
    for (const p of r.pets ?? []) claws(c, [p.x, p.y + 1.1, p.z], c.yaw, 0.7, 'blood', '#b3121f', 0.7);
  },
});
look('bear_might', {
  // 熊罴之力: the staff swung with a bear's weight: a heavy brown arc, a bear's three great claw-swipes, dust blown out
  act(c) {
    c.cut({ r: 3.2, sp: 1.3, roll: 0.35, dir: -1, h: 1.1, w: 0.3, color: '#d9b892', style: 'qi', life: 0.4, sweep: 0.14 });
    claws(c, c.at(2, 0, 1.2), c.yaw, 1.6, 'blade', '#f0d8b8', 0.35);
    c.motes('puff', 'fan', c.ga(1.6, 0, 0.3), 14, { yaw: c.yaw, spread: 0.7, v: 6, size: 0.8, end: 2, life: 1, color: '#a8957a', a: 0.7 });
    c.haze('arc', c.at(0, 0, 1.1), c.yaw, 3.2, 1.3, 0.35, 1.2);
  },
});
look('hawk_eye', {
  // 鹰眼: the hawk thrown up off your arm in a burst of feathers, wind spiralling up after it
  act(c) {
    c.motes('feather', 'burst', c.at(0.3, 0.3, 1.7), 12, { v: 2, vy: 3 });
    c.stroke('wind', { k: 'spiral', c: c.at(0.3, 0.3, 1.6), r0: 0.4, r1: 1.4, h0: 0, h1: 4, turns: 1.6 }, { w: 0.3, life: 0.8, sweep: 0.4, tail: 0.6 });
  },
});
look('deer_blessing', {
  // 唤鹿: blossom and young leaves whirl up where the spirit deer steps out, a soft jade ring under it
  act(c, a, i, r) {
    for (const p of r.pets ?? []) {
      c.motes('blossom', 'swirl', [p.x, p.y + 0.2, p.z], 10, { r: 1, w: 0.4, vy: 0.6, life: 1.8 });
      c.motes('leaf', 'swirl', [p.x, p.y + 0.2, p.z], 8, { r: 1.2, w: -0.3, vy: 0.5, life: 1.8 });
      c.stroke('jade', { k: 'circle', c: [p.x, p.y + 0.04, p.z], r: 1 }, { w: 0.05, life: 1.4, sweep: 0.3, tail: 1, flat: true, a: 0.5, color: '#bbf7d0' });
    }
  },
});

// ================================================================== 毒宗 (venom, insects, rot)
look('viper_stab', {
  // 蛇信刺: a quick stab that forks at the end like a snake's tongue; venom beads spray off
  act(c) {
    const tip = c.at(2.1, 0, 1.15);
    c.stroke('jade', { k: 'line', a: c.at(0.5, 0, 1.15), b: tip }, { w: 0.05, life: 0.22, sweep: 0.04, tail: 0.8, color: '#bef264' });
    for (const s of [-1, 1]) c.stroke('jade', { k: 'line', a: tip, b: c.at(2.6, s * 0.22, 1.15 + s * 0.06) }, { w: 0.03, life: 0.2, sweep: 0.03, delay: 0.04, tail: 1, color: '#bef264' });
  },
  hit: (c, o) => c.motes('drop', 'burst', c.on(o, 1.2), 10, { v: 2.5, vy: 1.5, color: '#6f9a1f' }),
});
look('poison_fog', {
  // 毒雾: a murky green-grey fog that rolls out heavy and low and hangs
  aura: { wall: 0.5 },
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    const g = c.gon(r.x!, r.z!, 0.3);
    c.motes('puff', 'burst', g, 30, { v: 3.5, vy: 0.2, size: 1.4, end: 2.4, life: 3, color: '#5d6e3c', a: 0.75 });
  },
  zone(c, z) {
    c.motes('puff', 'hover', c.gon(z.x, z.z, 0.4), 4, { r: z.r * 1.5, size: 1.5, end: 2.2, life: 1.8, color: '#55683a', a: 0.55 });
    if (Math.random() < 0.4) c.motes('bug', 'hover', c.gon(z.x, z.z, 0.8), 2, { r: z.r, life: 1.2 });
  },
});
look('gu_swarm', {
  // 蛊虫: black beetles boil out of your sleeve and pour after the shots
  act: (c) => c.motes('bug', 'fan', c.at(0.6, 0, 1.2), 24, { yaw: c.yaw, spread: 0.7, v: 4, vy: 0.5, life: 1 }),
  hit: (c, o) => c.motes('bug', 'swirl', c.on(o, 0.6), 14, { r: 0.5, w: 1.2, vy: 0.4, life: 1.4 }),
});
look('venom_burst', {
  // 万毒噬心: 毒 over your open palm; in everyone you poisoned it all comes out at once in a green burst
  cast: (c) => c.motes('glyph', 'hover', c.at(0.6, 0, 1.8), 1, { ch: '毒', size: 0.6, life: 0.8, color: '#a3e635', a: 0.7 }),
  act(c, a, i, r) {
    for (const o of r.list ?? []) {
      c.motes('drop', 'burst', c.on(o, 1.2), 22, { v: 4, vy: 2.5, color: '#5f8a18' });
      c.motes('puff', 'burst', c.on(o, 1), 8, { v: 2, size: 0.8, end: 1.8, life: 1.2, color: '#5d6e3c', a: 0.7 });
      c.stroke('jade', { k: 'spiral', c: c.on(o, 0), r0: 0.6, r1: 0.2, h0: 0, h1: 2.4, turns: 2 }, { w: 0.08, life: 0.7, sweep: 0.25, tail: 0.6, color: '#a3e635' });
    }
  },
});
look('five_venoms', {
  // 五毒天罗 (its venom dragon drawn by ShowFX): a great spider web laid over the ground, threads glistening green
  aura: { wall: 0.5 },
  act(c, a, i, r) {
    const x = r.x!, z = r.z!;
    for (let k = 0; k < 12; k++) {
      const an = (k / 12) * 2 * PI;
      c.stroke('string', { k: 'line', a: c.gon(x, z, 0.05), b: c.gon(x + Math.cos(an) * 9, z + Math.sin(an) * 9, 0.05) }, { w: 0.035, life: 7, sweep: 0.3, tail: 1, flat: true, taper: 3, a: 0.55, color: '#bef264' });
    }
    for (let k = 1; k <= 5; k++) c.stroke('string', { k: 'circle', c: c.gon(x, z, 0.05), r: k * 1.75, ph: k * 0.3 }, { w: 0.03, life: 7, sweep: 0.4, tail: 1, flat: true, a: 0.45, color: '#bef264', delay: 0.1 * k });
  },
  zone(c, z) {
    c.motes('puff', 'hover', c.gon(z.x, z.z, 0.3), 2, { r: z.r * 1.2, size: 1.2, end: 1.8, life: 1.4, color: '#4d6a2a', a: 0.4 });
  },
});
look('butterfly_step', {
  // 蝶影: you flit back and a cloud of pale-green butterflies and their dust stays where you were
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    const g = c.gon(r.x!, r.z!, 1);
    c.motes('butterfly', 'burst', g, 16, { v: 1.5, color: '#d9f99d', life: 2.6 });
    c.motes('puff', 'burst', g, 10, { v: 2, size: 0.8, end: 1.6, life: 1.8, color: '#9ec46a', a: 0.5 });
  },
  zone: (c, z) => c.motes('butterfly', 'hover', c.gon(z.x, z.z, 1), 1, { r: z.r, life: 1.4, color: '#d9f99d' }),
});
look('antidote', {
  // 解毒丹: dark venom sweated out and spattered off, then a clean jade light coiling up
  act(c) {
    c.motes('drop', 'burst', c.at(0, 0, 1.2), 16, { v: 3, vy: 1.5, color: '#3c5a12' });
    c.stroke('jade', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.7, r1: 0.5, h0: 0, h1: 2.2, turns: 1.5 }, { w: 0.06, life: 1.2, sweep: 0.45, tail: 0.6, color: '#d9f99d' });
    c.motes('star', 'rise', c.ga(0, 0, 0.3), 10, { r: 0.6, vy: 1, life: 1.2, color: '#ecfccb', size: 0.1 });
  },
});
look('soul_gu', {
  // 噬魂蛊: a red worm burrows in, and a thread of their life runs back to you while it feeds
  act(c, a) {
    if (a.k !== 'shot') return;
    c.motes('bug', 'fan', c.at(0.5, 0, 1.2), 4, { yaw: c.yaw, spread: 0.3, v: 2, color: '#b91c1c' });
  },
  hit(c, o, a) {
    if (a && a.k === 'shot') {
      c.motes('drop', 'burst', c.on(o, 1.2), 8, { v: 2, color: '#6e0a10' });
      c.stroke('blood', { k: 'line', a: c.on(o, 1.2), b: c.at(0, 0, 1.2), amp: 0.3, freq: 2 }, { w: 0.06, life: 1.6, sweep: 0.3, tail: 1, a: 0.7 });
    }
  },
});
look('toxic_blood', {
  // 毒血: your blood turns dark: it beads and drips off you, a sickly haze clinging
  act(c) {
    c.motes('drop', 'rise', c.at(0, 0, 0.6), 18, { r: 0.4, vy: 0.3, color: '#3f5a14', life: 1.4, g: 4 });
    c.motes('puff', 'rise', c.ga(0, 0, 0.2), 6, { r: 0.6, vy: 0.4, size: 0.8, end: 1.6, life: 1.6, color: '#4d6a2a', a: 0.45 });
    c.stroke('blood', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.55, r1: 0.45, h0: 0.2, h1: 1.8, turns: 1.2 }, { w: 0.06, life: 1.2, sweep: 0.4, tail: 0.6, color: '#3f5a14' });
  },
});
look('bone_rot', {
  // 腐骨: a fistful of grey-green powder thrown wide, settling like ash
  act(c) {
    c.motes('sand', 'fan', c.at(0.6, 0, 1.3), 30, { yaw: c.yaw, spread: 0.8, v: 5, vy: 1, color: '#9aa36a', life: 1.2 });
    c.motes('puff', 'fan', c.at(0.8, 0, 1.2), 10, { yaw: c.yaw, spread: 0.7, v: 4, size: 0.8, end: 2, life: 1.4, color: '#8a9460', a: 0.55 });
  },
  hit: (c, o) => c.motes('ash', 'rise', c.on(o, 0.5), 8, { r: 0.4, vy: 0.3, color: '#7d8458' }),
});

// ================================================================== 弓手 (the bow: string, fletching, wind)
look('piercing_arrow', {
  // 穿杨箭: the string snaps; a long wind-cut follows the arrow; whoever it goes through sheds willow leaves
  act(c) {
    c.motes('ripple', 'hover', c.at(0.5, 0, 1.3), 1, { size: 0.5, life: 0.15, color: '#f5e6cc', a: 0.6 });
    c.stroke('wind', { k: 'line', a: c.at(0.5, 0, 1.3), b: c.at(20, 0, 1.3) }, { w: 0.25, life: 0.35, sweep: 0.3, tail: 0.4 });
  },
  hit: (c, o) => c.motes('leaf', 'fan', c.on(o, 1.3), 8, { yaw: c.yaw, spread: 0.6, v: 4, vy: 1 }),
});
look('triple_shot', {
  // 三连珠: three quick glints off the arrowheads at the bow, one after another
  act(c) {
    for (let k = 0; k < 3; k++) c.later(k * 0.14, () => c.motes('star', 'hover', c.at(0.6, 0, 1.35), 1, { size: 0.22, life: 0.12, color: '#fff1d6' }));
  },
  hit: (c, o) => c.vfx('sparkBurst', c.on(o, 1.2), 5, '#f5d0a9', 4, 0.04),
});
look('retreat_shot', {
  // 后撤射: a backward spring trailing dust, a half-circle of wind as you turn in the air, the arrow loosed
  cast: (c) => c.vfx('dustPuff', c.ga(0, 0, 0.05), 8, 0.6, 1.5, 0.6),
  act(c) {
    c.stroke('wind', { k: 'arc', c: c.at(0, 0, 1.1), yaw: c.yaw, r: 1, sp: PI / 2, roll: PI / 2, dir: -1 }, { w: 0.4, life: 0.35, sweep: 0.1, tail: 0.6 });
  },
  land: (c) => c.vfx('dustPuff', c.ga(0, 0, 0.05), 8, 0.8, 1.5, 0.6),
  hit: (c, o) => c.motes('puff', 'burst', c.on(o, 0.6), 4, { v: 1.5, size: 0.5, end: 1.3, life: 0.8, color: '#b9ab92', a: 0.5 }),
});
look('full_draw', {
  // 蓄力满弓: the air shimmers round the drawn bow; loosed, the arrow tears a tunnel in the air and the ground under it
  act(c) {
    c.haze('tube', c.at(0.6, 0, 1.3), c.at(30, 0, 1.3), 1.4, 0.45, 1.6);
    c.stroke('wind', { k: 'helix', a: c.at(0.6, 0, 1.3), b: c.at(24, 0, 1.3), r: 0.5, turns: 6 }, { w: 0.25, life: 0.5, sweep: 0.25, tail: 0.6 });
    c.stroke('blade', { k: 'line', a: c.at(0.6, 0, 1.3), b: c.at(30, 0, 1.3) }, { w: 0.06, life: 0.3, sweep: 0.25, tail: 0.5, color: '#fff3d0' });
    for (let k = 0; k < 6; k++) c.later(k * 0.04, () => c.vfx('dustPuff', c.ga(2 + k * 4, 0, 0.05), 5, 0.6, 2, 0.6));
    c.haze('ring', c.at(0.8, 0, 1.3), 1.8, 0.35, 1.2, [c.fx, 0, c.fz]);
  },
  tick(c, t) {
    if (t < 0.02) c.haze('heat', c.at(0.5, 0, 0.8), 0.6, 1.2, 0.3, 0.8);
  },
});
look('sunset_arrow', {
  // 落日箭 (its meteor drawn by ShowFX): a ring of glowing ground marks where it will fall; it comes down in a
  // crater of fire, the flames standing round it and black smoke rolling up
  act(c, a, i, r) {
    for (const [x, z] of r.spots ?? []) c.stroke('ember', { k: 'circle', c: c.gon(x, z, 0.06), r: 6 }, { w: 0.1, life: 1.15, sweep: 0.4, tail: 1, flat: true, a: 0.55 });
  },
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.1);
    c.vfx('fireColumn', g, 3.4, '#ff8a3a');
    for (let k = 0; k < 7; k++) {
      const an = (k / 7) * 2 * PI + rnd(0, 0.4), d = rnd(1.8, r * 0.8);
      c.later(k * 0.03, () => c.vfx('fireColumn', c.gon(x + Math.cos(an) * d, z + Math.sin(an) * d, 0), rnd(1.2, 2.2), '#ff7a2a'));
    }
    c.motes('puff', 'rise', g, 18, { r: 2.5, vy: 1.6, size: 1.6, end: 3, life: 3, color: '#2e2a26', a: 0.8 });
    c.motes('ember', 'burst', c.gon(x, z, 0.5), 30, { v: 6, vy: 3, color: '#ff9a40' });
    c.cracks(x, z, 9, r);
    c.haze('sphere', c.gon(x, z, 1.2), r * 0.9, 0.45, 1.6);
    c.haze('heat', g, r * 0.7, 3.5, 3, 1.3);
    c.shake(0.6);
  },
});
look('scatter_shot', {
  // 散射: seven arrows fanned out, seven thin wind lines spread like a hand's fingers
  act(c) {
    for (let k = 0; k < 7; k++) {
      const an = c.yaw + (k - 3) * 0.175;
      c.stroke('wind', { k: 'line', a: c.at(0.6, 0, 1.3), b: [c.x - Math.sin(an) * 12, c.y + 1.3, c.z - Math.cos(an) * 12] }, { w: 0.16, life: 0.3, sweep: 0.22, tail: 0.4, a: 0.8 });
    }
  },
  hit: (c, o) => c.vfx('sparkBurst', c.on(o, 1.2), 4, '#f5d0a9', 4, 0.04),
});
look('explosive_arrow', {
  // 爆裂箭: a fizzing fuse of sparks at the bow; where it strikes, a black-powder blast: flame, smoke, earth
  act: (c) => c.motes('spark', 'burst', c.at(0.6, 0, 1.3), 10, { v: 3, color: '#ffb060' }),
  hit(c, o) {
    const p = c.on(o, 0.8);
    c.vfx('fireColumn', c.on(o, 0), 1.8, '#ff7a2a');
    c.motes('puff', 'burst', p, 16, { v: 4, vy: 1, size: 1, end: 2.4, life: 1.6, color: '#3d3833', a: 0.8 });
    c.motes('chip', 'burst', c.on(o, 0.2), 12, { v: 5, vy: 4 });
    c.haze('sphere', p, 3, 0.4, 1.4);
    c.vfx('flash', p, '#ffb060', 8, 0.12, 8);
  },
});
look('focus', {
  // 凝神: everything narrows: motes of light drawn in toward your eyes, a thin gold ring closing
  act(c) {
    c.motes('star', 'stream', c.at(0, 0, 1.6), 14, { to: c.at(0.2, 0, 1.65), r: 3, v: 1, color: '#fff1c2', size: 0.08 });
    c.stroke('gold', { k: 'circle', c: c.at(0, 0, 1.6), r: 0.6 }, { w: 0.03, life: 0.6, sweep: 0.2, tail: 1, a: 0.6 });
  },
});
look('snare_arrow', {
  // 绊马索: a rope pays out behind the arrow; it snaps round their legs in coils
  act: (c) => c.stroke('rope', { k: 'line', a: c.at(0.5, 0, 1.3), b: c.at(12, 0, 1.1), amp: 0.25, freq: 2 }, { w: 0.05, life: 0.5, sweep: 0.3, tail: 0.8, taper: 3 }),
  hit(c, o) {
    c.stroke('rope', { k: 'spiral', c: c.on(o, 0), r0: 0.45, r1: 0.35, h0: 0.1, h1: 0.6, turns: 3 }, { w: 0.05, life: 1.6, sweep: 0.2, tail: 1, taper: 3 });
    c.vfx('dustPuff', c.on(o, 0.05), 6, 0.5, 1.2, 0.6);
  },
});
look('whistle_arrow', {
  // 鸣镝: you can see the shriek: rings of sound shed down the arrow's whole path, a big one where it hits
  act(c) {
    for (let k = 0; k < 6; k++) c.later(k * 0.04, () => c.motes('ripple', 'hover', c.at(1 + k * 1.8, 0, 1.3), 1, { size: 0.5 + k * 0.05, life: 0.35, color: '#fef3c7', a: 0.5 }));
  },
  hit(c, o) {
    c.motes('ripple', 'hover', c.on(o, 1.6), 3, { size: 1.4, life: 0.45, color: '#fef3c7', a: 0.6, spread_t: 0.2 });
    c.haze('sphere', c.on(o, 1.6), 1.2, 0.3, 0.8);
  },
});

// ================================================================== 双刀客 (twin blades, crimson, never still)
look('twin_dragon', {
  // 双龙斩: two blades crossing: an X of light, one stroke from each side
  act(c, a, i) {
    c.cut({ r: 2.6, sp: 0.95, roll: i ? -0.75 : 0.75, dir: i ? -1 : 1, h: 1.2, w: 0.1, color: i ? '#ffd6dc' : '#ffffff', life: 0.35, tail: 0.75 });
  },
  hit: (c, o) => c.motes('drop', 'fan', c.on(o, 1.2), 6, { yaw: c.yaw, spread: 0.5, v: 3, color: '#7a0a10', size: 0.05 }),
});
look('blade_dance', {
  // 刀舞: a dance of short diagonal cuts, never twice the same angle, a few red petals of blood in the air
  act(c, a, i, r, k) {
    const roll = ((k * 2.3) % 2.4) - 1.2, dir = k % 2 ? 1 : -1;
    c.cut({ r: 2.1, sp: 0.8, roll, dir, h: 1.15 + Math.sin(k) * 0.2, w: 0.07, color: k % 2 ? '#ffe3e8' : '#ffffff', life: 0.25, sweep: 0.06, tail: 0.6 });
  },
  hit: (c, o) => c.motes('drop', 'burst', c.on(o, 1.2), 4, { v: 2, color: '#7a0a10', size: 0.05 }),
});
look('turn_slash', {
  // 回身斩: you pass through them as one straight cut along the dash, turn, and two flat cuts come back
  tick(c, t) {
    if (t > 0.3) return;
    const d = c.f.run!.data as any;
    const p = c.at(0, 0, 1.1);
    if (d.px !== undefined) c.stroke('blade', { k: 'line', a: [d.px, d.py, d.pz], b: p }, { w: 0.06, life: 0.3, sweep: 0, tail: 1, taper: 3, color: '#ffe3e8', a: 0.7 });
    d.px = p[0];
    d.py = p[1];
    d.pz = p[2];
  },
  dashHit: (c, o) => c.motes('drop', 'fan', c.on(o, 1.2), 8, { yaw: c.yaw + PI / 2, spread: 0.4, v: 3, color: '#7a0a10', size: 0.05 }),
  act(c, a, i) {
    if (a.k !== 'hit') return;
    c.cut({ r: 2.8, sp: 1.1, h: i === 2 ? 1.25 : 0.95, dir: i === 2 ? -1 : 1, w: 0.1, color: '#ffffff', life: 0.3 });
  },
});
look('bleed_edge', {
  // 血刃: the edges wet with blood: it runs down the blades and drips, a red sheen along them
  act(c) {
    for (const s of [-0.35, 0.35]) {
      c.stroke('blood', { k: 'line', a: c.at(0.4, s, 1.5), b: c.at(0.7, s, 0.7) }, { w: 0.05, life: 1.2, sweep: 0.4, tail: 1, taper: 2 });
      c.motes('drop', 'rise', c.at(0.6, s, 0.8), 6, { r: 0.05, vy: 0.1, g: 9.8, color: '#7a0a10', size: 0.05, life: 0.9, spread_t: 0.8 });
    }
  },
});
look('asura_prison', {
  // 修罗刀狱 (its storm drawn by ShowFX): the cage is cuts of light flickering everywhere round you; the last two
  // blades fall in an X
  zone(c, z) {
    for (let k = 0; k < 3; k++) {
      const an = rnd(0, 2 * PI), d = rnd(1.5, z.r);
      c.stroke('blade', { k: 'arc', c: c.gon(z.x + Math.cos(an) * d, z.z + Math.sin(an) * d, 1.1), yaw: rnd(0, 2 * PI), r: rnd(0.8, 1.4), sp: 0.8, roll: rnd(-1.2, 1.2) }, { w: 0.06, life: 0.18, sweep: 0.05, tail: 0.6, color: k ? '#ffe3e8' : '#ffffff' });
    }
  },
  act(c, a, i) {
    if (a.k === 'zone') c.stroke('blood', { k: 'circle', c: c.ga(0, 0, 0.05), r: 6 }, { w: 0.07, life: 2.3, sweep: 0.4, tail: 1, flat: true, a: 0.45 });
    else if (a.k === 'hit' && i >= 0) {
      for (const roll of [0.8, -0.8]) c.cut({ r: 4, sp: 1.1, roll, dir: roll > 0 ? 1 : -1, h: 1.3, w: 0.22, color: '#fff0f2', life: 0.45 });
      c.haze('sphere', c.at(0, 0, 1.2), 4.5, 0.45, 1.5);
      c.cracks(c.x, c.z, 4, 4, { from: 0.5 });
    }
  },
  keep: [],
  hit: (c, o) => c.motes('drop', 'burst', c.on(o, 1.2), 5, { v: 2.5, color: '#7a0a10', size: 0.05 }),
});
look('gale_blade', {
  // 狂风刀: a spinning leap; on landing the twin blades whip up a small whirlwind, leaves and dust spinning up in it
  tick(c, t) {
    if (!c.f.grounded && Math.random() < 0.5) c.motes('leaf', 'hover', c.at(0, 0, 0.8), 1, { r: 0.6, life: 0.8 });
  },
  act(c) {
    for (let k = 0; k < 2; k++) c.stroke('blade', { k: 'spiral', c: c.ga(0, 0, 0), r0: 1.2 + k * 0.5, r1: 2.6 + k * 0.4, h0: 0.3, h1: 2.2, turns: 1.2, ph: k * PI }, { w: 0.08, life: 0.45, sweep: 0.2, tail: 0.5, color: k ? '#ffe3e8' : '#ffffff' });
    c.stroke('wind', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.6, r1: 2, h0: 0.1, h1: 2.6, turns: 1.4 }, { w: 0.35, life: 0.8, sweep: 0.3, tail: 0.6 });
    c.motes('leaf', 'swirl', c.ga(0, 0, 0.2), 20, { r: 2, w: 1.2, vy: 2, life: 1.2 });
    c.motes('puff', 'swirl', c.ga(0, 0, 0.2), 10, { r: 1.6, w: 1, vy: 1, size: 0.6, end: 1.6, life: 1, color: '#b9ab92', a: 0.5 });
    c.haze('ring', c.ga(0, 0, 0.5), 3.4, 0.4, 1);
  },
  land: () => {},
});
look('pommel_bash', {
  // 刀背砸: no edge to it: a dull thud of air at the head, and little stars turning round it afterwards
  act(c) {
    c.haze('sphere', c.at(1.4, 0, 1.6), 1.2, 0.25, 1.1);
  },
  hit(c, o) {
    c.motes('star', 'swirl', c.on(o, 2.05), 5, { r: 0.35, w: 0.8, vy: 0, life: 1.5, size: 0.1, color: '#fff7d6' });
    c.vfx('dustPuff', c.on(o, 1.6), 3, 0.2, 1, 0.4);
  },
});
look('iron_cutter', {
  // 斩铁: the two blades close like shears from both sides; iron sparks and cut plates fly
  act(c) {
    c.cut({ r: 2.8, sp: 0.85, dir: 1, h: 1.2, w: 0.14, color: '#ffffff', life: 0.3, sweep: 0.07, tail: 0.6 });
    c.cut({ r: 2.8, sp: 0.85, dir: -1, h: 1.25, w: 0.14, color: '#ffe3e8', life: 0.3, sweep: 0.07, tail: 0.6 });
    c.motes('spark', 'burst', c.at(2.2, 0, 1.2), 16, { v: 7, color: '#ffe0b0' });
  },
  hit(c, o) {
    c.motes('scale', 'burst', c.on(o, 1.2), 8, { v: 4, vy: 2, color: '#c0c4cc', glow: false });
    c.vfx('sparkBurst', c.on(o, 1.2), 14, '#ffe0b0', 7, 0.05);
  },
});
look('gust_step', {
  // 疾风步: wind gathers round your legs in quick streaks and leaves skitter away from your feet
  act(c) {
    for (const ph of [0, PI]) c.stroke('wind', { k: 'spiral', c: c.ga(0, 0, 0), r0: 0.6, r1: 0.4, h0: 0.05, h1: 0.9, turns: 1.5, ph }, { w: 0.25, life: 0.5, sweep: 0.2, tail: 0.6 });
    c.motes('leaf', 'ring', c.ga(0, 0, 0.1), 10, { r: 0.3, v: 4, vy: 0.8 });
  },
});
look('sheathe_draw', {
  // 双刀归鞘: a held breath, then both blades out at once in a full circle round you, one each way
  act(c) {
    c.cut({ r: 3.5, sp: PI, dir: 1, h: 1.1, w: 0.1, color: '#ffffff', sweep: 0.1, life: 0.35, tail: 0.5 });
    c.cut({ r: 3.3, sp: PI, dir: -1, h: 1.25, w: 0.1, color: '#ffe3e8', sweep: 0.1, life: 0.35, tail: 0.5, yaw: c.yaw + PI });
    c.haze('ring', c.at(0, 0, 1.1), 3.8, 0.35, 1.2, [0, 1, 0]);
  },
  hit(c, o) {
    c.later(0.12, () => c.motes('drop', 'burst', c.on(o, 1.2), 10, { v: 2.5, color: '#7a0a10', size: 0.05 }));
  },
});

// ================================================================== 气宗 (qi: the air itself)
look('qi_bolt', {
  // 气弹: a ball of pressed air from the palm; it bursts on them as a clap that ripples out
  act: (c) => c.haze('sphere', c.at(0.8, 0, 1.2), 0.7, 0.2, 1),
  hit(c, o) {
    c.haze('sphere', c.on(o, 1.2), 2.2, 0.35, 1.3);
    c.motes('ripple', 'hover', c.on(o, 1.2), 1, { size: 1.4, life: 0.3, color: '#f0f9ff', a: 0.55 });
  },
});
look('qi_wave', {
  // 气浪: three pale rings of qi one after another out from you, leaves and dust blown flat away
  act(c) {
    for (let k = 0; k < 3; k++)
      c.later(k * 0.07, () => {
        c.stroke('qi', { k: 'circle', c: c.ga(0, 0, 0.4 + k * 0.25), r: 2 + k * 2 }, { w: 0.35, life: 0.35, sweep: 0.08, tail: 1, a: 0.6 });
        c.haze('ring', c.ga(0, 0, 0.5), 2 + k * 2.2, 0.35, 1.1);
      });
    c.motes('leaf', 'ring', c.ga(0, 0, 0.3), 16, { r: 0.5, v: 9, vy: 1 });
    c.motes('puff', 'ring', c.ga(0, 0, 0.2), 16, { r: 0.5, v: 7, size: 0.6, end: 1.8, life: 0.9, color: '#cfc6b4', a: 0.55 });
  },
});
look('levitate', {
  // 凌空: the air pressed down under you, a turning disc of qi at your feet and dust pushed out in a ring
  act(c, a) {
    if (a.k !== 'self') return;
    c.motes('puff', 'ring', c.ga(0, 0, 0.1), 18, { r: 0.4, v: 4, size: 0.6, end: 1.8, life: 1, color: '#d8d0c0', a: 0.55 });
    c.haze('ring', c.ga(0, 0, 0.2), 2.5, 0.5, 1);
  },
  tick(c, t) {
    const d = c.f.run!.data as any;
    if ((d.lv ?? 0) <= t) {
      d.lv = t + 0.25;
      c.stroke('qi', { k: 'circle', c: c.at(0, 0, -0.05), r: 0.7, ph: t * 4, part: 0.7 }, { w: 0.18, life: 0.4, sweep: 0.15, tail: 0.6, a: 0.7 });
      c.haze('sphere', c.at(0, 0, -0.1), 0.8, 0.3, 0.6);
    }
  },
});
look('qi_beam', {
  // 气贯长虹: a column of pressed air from both palms: you see it as the world bending along a line, a pale core in it
  act(c, a, i, r, k) {
    c.haze('tube', c.at(0.5, 0, 1.2), c.at(14, 0, 1.2), 1, 0.2, 1.1);
    if (k % 2 === 0) c.stroke('qi', { k: 'line', a: c.at(0.6, 0, 1.2), b: c.at(14, 0, 1.2) }, { w: 0.45, life: 0.32, sweep: 0.05, tail: 1, taper: 3, a: 0.5 });
    if (k % 3 === 0) c.stroke('wind', { k: 'helix', a: c.at(0.6, 0, 1.2), b: c.at(13, 0, 1.2), r: 0.6, turns: 4, ph: k }, { w: 0.2, life: 0.3, sweep: 0.08, tail: 0.6 });
  },
});
look('heaven_earth', {
  // 天地无极 (its azure dragon drawn by ShowFX): where it lands, the ground pressed flat in a wide disc of force
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.1);
    c.haze('ring', g, r * 1.8, 0.6, 1.8);
    c.haze('sphere', c.gon(x, z, 1.5), r * 0.8, 0.5, 1.6);
    c.motes('puff', 'ring', g, 28, { r: 1, v: 9, size: 1, end: 2.4, life: 1.4, color: '#cfc6b4', a: 0.7 });
    c.cracks(x, z, 10, r * 0.8);
    c.vfx('stoneSpikes', g, r * 0.6, 12, 1, 1.1);
    c.shake(0.7);
  },
});
look('qi_barrier', {
  // 护体真气: a shell of pale qi round you, three rings of it at different tilts like a globe's
  act(c) {
    const p = c.at(0, 0, 1.0);
    c.stroke('qi', { k: 'circle', c: p, r: 1.25 }, { w: 0.1, life: 1.6, sweep: 0.3, tail: 1, a: 0.6 });
    c.stroke('qi', { k: 'pts', p: tiltRing(p, 1.25, PI / 2, c.yaw) }, { w: 0.1, life: 1.6, sweep: 0.3, tail: 1, a: 0.6, delay: 0.08 });
    c.stroke('qi', { k: 'pts', p: tiltRing(p, 1.25, PI / 2, c.yaw + PI / 2) }, { w: 0.1, life: 1.6, sweep: 0.3, tail: 1, a: 0.6, delay: 0.16 });
    c.haze('sphere', p, 1.4, 0.6, 0.6);
  },
});
look('remote_point', {
  // 隔空点穴: a single needle of light from the fingertip, too quick to follow; a pinprick glint on them
  act(c) {
    c.thrust(10, { style: 'string', w: 0.012, h: 1.5, life: 0.18, sweep: 0.03, tail: 0.8, color: '#f0f9ff' });
  },
  hit(c, o) {
    c.motes('star', 'hover', c.on(o, 1.4), 1, { size: 0.3, life: 0.4, color: '#f0f9ff' });
    c.motes('ripple', 'hover', c.on(o, 1.4), 1, { size: 0.4, life: 0.25, color: '#e0f2fe', a: 0.5 });
  },
});
look('star_absorb', {
  // 吸星: points of light pulled out of everyone round you, streaming in on spiralling threads
  act(c, a, i, r) {
    for (const o of r.list ?? []) {
      c.motes('star', 'stream', c.on(o, 1.2), 10, { to: c.at(0, 0, 1.2), v: 2, h: 0.4, size: 0.1, color: '#93c5fd' });
      c.stroke('spirit', { k: 'line', a: c.on(o, 1.2), b: c.at(0, 0, 1.2), amp: 0.5, freq: 1.5 }, { w: 0.05, life: 0.6, sweep: 0.2, tail: 0.6, color: '#93c5fd' });
    }
    c.stroke('qi', { k: 'spiral', c: c.ga(0, 0, 0.5), r0: 7, r1: 0.5, h0: 0.5, h1: 1, turns: 1.5 }, { w: 0.3, life: 0.7, sweep: 0.4, tail: 0.6, a: 0.6 });
  },
});
look('qi_vortex', {
  // 气旋: a turning knot of air: spirals of wind round its middle, leaves and dust drawn round and in
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    c.motes('leaf', 'swirl', c.gon(r.x!, r.z!, 0.2), 20, { r: 4, w: 0.9, vy: 0.5, life: 2 });
  },
  zone(c, z) {
    c.stroke('wind', { k: 'spiral', c: c.gon(z.x, z.z, 0), r0: z.r, r1: 0.6, h0: 0.2, h1: 2.4, turns: 1.4, ph: z.age * 5 }, { w: 0.4, life: 0.6, sweep: 0.3, tail: 0.6 });
    c.motes('puff', 'swirl', c.gon(z.x, z.z, 0.2), 3, { r: z.r * 0.8, w: 0.9, vy: 0.4, size: 0.6, end: 1.4, life: 0.9, color: '#cfc6b4', a: 0.45 });
    c.haze('ring', c.gon(z.x, z.z, 0.5), z.r, 0.4, 0.6);
  },
});
look('circulation', {
  // 周天: sitting still while points of light run the great circuit round you, gathering in at the end
  tick(c, t) {
    if (t > 1.9) return;
    const a = t * 5;
    for (const ph of [0, PI]) c.motes('star', 'hover', [c.x + Math.cos(a + ph) * 0.9, c.y + 1.1 + Math.sin(a * 0.5 + ph) * 0.5, c.z + Math.sin(a + ph) * 0.9], 1, { size: 0.12, life: 0.35, color: '#e0f2fe', vy: 0 });
  },
  act(c) {
    c.motes('star', 'stream', c.at(0, 0, 1.1), 16, { to: c.at(0, 0, 1.1), r: 1.6, v: 1, color: '#e0f2fe', size: 0.1 });
    c.haze('sphere', c.at(0, 0, 1.1), 1.6, 0.4, 0.8);
  },
});

// ================================================================== 机关师 (brass, gears, black powder)
look('repeater', {
  // 连弩: five clacks of the mechanism, a spark and a puff from the crossbow each time
  act(c) {
    for (let k = 0; k < 5; k++)
      c.later(k * 0.09, () => {
        c.motes('spark', 'fan', c.at(0.7, 0, 1.25), 3, { yaw: c.yaw, spread: 0.6, v: 3, color: '#ffd9a0' });
        c.motes('puff', 'hover', c.at(0.6, 0, 1.25), 1, { size: 0.3, end: 1.4, life: 0.4, color: '#d8d0c0', a: 0.4 });
      });
    c.motes('gear', 'burst', c.at(0.4, 0.2, 1.2), 2, { v: 1.5, vy: 1, size: 0.06 });
  },
});
look('puppet', {
  // 木人桩: the wooden man unfolds with a clatter of splinters and little gears, hung for a moment on its strings
  act(c, a, i, r) {
    for (const p of r.pets ?? []) {
      for (const sd of [-0.25, 0, 0.25]) c.stroke('string', { k: 'line', a: [p.x + sd, p.y + 4, p.z], b: [p.x + sd, p.y + 1.2, p.z] }, { w: 0.012, life: 0.9, sweep: 0.15, tail: 1, taper: 3, a: 0.6, color: '#f1e6cf' });
      c.motes('chip', 'burst', [p.x, p.y + 0.6, p.z], 10, { v: 3, vy: 2, color: '#a87a4a' });
      c.motes('gear', 'burst', [p.x, p.y + 0.8, p.z], 5, { v: 2, vy: 2 });
      c.vfx('dustPuff', [p.x, p.y + 0.05, p.z], 8, 0.6, 1.2, 0.6);
    }
  },
});
look('land_mine', {
  // 地雷: dug in with a scuff of earth, a fuse-spark blinking on it; trodden on, a gout of earth and black smoke
  act(c, a, i, r) {
    const g = c.gon(r.x!, r.z!, 0.05);
    c.motes('chip', 'burst', g, 8, { v: 1.5, vy: 2 });
    c.vfx('dustPuff', g, 5, 0.3, 1, 0.5);
  },
  zone: (c, z) => c.motes('star', 'hover', c.gon(z.x, z.z, 0.1), 1, { size: 0.12, life: 0.15, color: '#ffb060' }),
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.1);
    c.vfx('fireColumn', g, 2.4, '#ff7a2a');
    c.motes('chip', 'burst', c.gon(x, z, 0.3), 26, { v: 6, vy: 7 });
    c.motes('puff', 'rise', g, 14, { r: 1, vy: 1.5, size: 1.2, end: 2.6, life: 2, color: '#35302b', a: 0.8 });
    c.vfx('rocks', g, 10, 7, 0.12);
    c.haze('sphere', c.gon(x, z, 0.8), r * 1.2, 0.4, 1.4);
    c.vfx('flash', c.gon(x, z, 1), '#ffb060', 10, 0.12, 9);
    c.shake(0.4);
  },
});
look('turret', {
  // 连弩塔: the tower clacks together out of planks and gears, its posts shooting up out of the ground
  act(c, a, i, r) {
    for (const p of r.pets ?? []) {
      for (let k = 0; k < 4; k++) {
        const an = (k / 4) * 2 * PI + 0.4;
        c.stroke('paint', { k: 'line', a: [p.x + Math.cos(an) * 0.5, p.y, p.z + Math.sin(an) * 0.5], b: [p.x + Math.cos(an) * 0.3, p.y + 2.2, p.z + Math.sin(an) * 0.3] }, { w: 0.09, life: 0.7, sweep: 0.2, tail: 1, taper: 3, color: '#7a5a36', delay: k * 0.04 });
      }
      c.motes('chip', 'burst', [p.x, p.y + 0.8, p.z], 12, { v: 3, vy: 2.5, color: '#a87a4a' });
      c.motes('gear', 'burst', [p.x, p.y + 1, p.z], 6, { v: 2.5, vy: 2 });
      c.vfx('dustPuff', [p.x, p.y + 0.05, p.z], 10, 0.8, 1.2, 0.7);
    }
  },
});
look('kite_bombing', {
  // 木鸢轰炸 (its kites drawn by ShowFX): each bomb a gout of flame and black smoke
  aura: { strip: true },
  zone() {},
  fall(c, x, z) {
    const g = c.gon(x, z, 0.1);
    c.vfx('fireColumn', g, 2, '#ff7a2a');
    c.motes('puff', 'rise', g, 8, { r: 0.8, vy: 1.4, size: 1.1, end: 2.4, life: 1.8, color: '#35302b', a: 0.75 });
    c.motes('chip', 'burst', c.gon(x, z, 0.3), 10, { v: 5, vy: 5 });
    c.haze('sphere', c.gon(x, z, 0.8), 3, 0.35, 1.2);
  },
});
look('grapple_line', {
  // 钩索: a chain shot out from the wrist, the hook biting, and you hauled along it
  act(c, a, i, r) {
    if (!r.from) return;
    const A: V3 = [r.from[0], r.from[1] + 1.2, r.from[2]], B = c.at(0.8, 0, 1.2);
    c.stroke('chain', { k: 'line', a: A, b: B }, { w: 0.1, life: 0.45, sweep: 0.06, tail: 1, taper: 3 });
    c.vfx('sparkBurst', B, 8, '#ffd9a0', 4, 0.04);
    c.vfx('dustPuff', c.ga(0, 0, 0.05), 8, 0.6, 1.5, 0.6);
  },
});
look('thunder_bomb', {
  // 霹雳弹: a lit bomb lobbed in a smoking arc, its fuse spitting where it lands; then a white crack of a blast
  act(c, a, i, r) {
    for (const [x, z] of r.spots ?? []) {
      c.stroke('smoke', { k: 'line', a: c.at(0.6, 0, 1.4), b: c.gon(x, z, 0.2), amp: 2.2, freq: 0.5, vert: true }, { w: 0.18, life: 1, sweep: 0.4, tail: 1, grow: 1.5 });
      c.later(0.4, () => c.motes('spark', 'burst', c.gon(x, z, 0.2), 10, { v: 3, vy: 3, color: '#ffd080' }));
    }
  },
  fall(c, x, z, r) {
    const g = c.gon(x, z, 0.6);
    c.vfx('flash', g, '#ffffff', 26, 0.12, 12);
    c.motes('ripple', 'hover', g, 2, { size: 3, life: 0.35, color: '#ffffff', a: 0.6 });
    c.motes('puff', 'burst', g, 18, { v: 5, size: 1, end: 2.4, life: 1.6, color: '#4a453f', a: 0.8 });
    c.motes('chip', 'burst', c.gon(x, z, 0.2), 14, { v: 6, vy: 4 });
    c.haze('sphere', g, r * 1.6, 0.4, 1.6);
    c.vfx('sound', 'slam');
  },
});
look('gear_shield', {
  // 机关盾: brass gears wheeling round the circle's rim, the rim itself a thin brass ring
  aura: { sigil: 'gear', wall: 0.8 },
  act(c, a, i, r) {
    if (a.k !== 'zone') return;
    c.stroke('gold', { k: 'circle', c: c.gon(r.x!, r.z!, 0.05), r: 3.5 }, { w: 0.06, life: 6, sweep: 0.4, tail: 1, flat: true, a: 0.45, color: '#e7c08a' });
  },
  zone(c, z) {
    c.motes('gear', 'swirl', c.gon(z.x, z.z, 0.8), 3, { r: z.r, w: 0.4, vy: 0.1, life: 0.9, size: 0.14, g: 0 });
  },
});
look('repair', {
  // 修理: sparks off a wrench, a few spare gears turning in the air, a brass ring
  act(c, a) {
    if (a.k !== 'self') return;
    c.motes('spark', 'burst', c.at(0.6, 0.2, 1.1), 14, { v: 3, color: '#ffd9a0' });
    c.motes('gear', 'hover', c.at(0.4, 0, 1.5), 3, { r: 0.6, life: 1.2, size: 0.1, g: 0 });
    c.stroke('gold', { k: 'circle', c: c.ga(0, 0, 0.04), r: 1 }, { w: 0.05, life: 1, sweep: 0.3, tail: 1, flat: true, a: 0.5, color: '#e7c08a' });
  },
});
look('overload', {
  // 超载: crackling lines of fire run over every engine, and each one blows apart in gears and flame
  act(c, a, i, r) {
    for (const p of r.pets ?? []) {
      const g: V3 = [p.x, p.y + 0.8, p.z];
      c.stroke('ember', { k: 'zig', a: c.at(0, 0, 1.1), b: g, n: 8, amp: 0.3 }, { w: 0.05, life: 0.3, sweep: 0.08, tail: 0.8 });
      c.vfx('fireColumn', [p.x, p.y, p.z], 2.2, '#ff7a2a');
      c.motes('gear', 'burst', g, 10, { v: 6, vy: 4 });
      c.motes('chip', 'burst', g, 12, { v: 5, vy: 4, color: '#a87a4a' });
      c.haze('sphere', g, 3, 0.4, 1.4);
    }
  },
});

/** (kept for looks that want a foe's position as a plain triple) */
export const posOf = (o: Fighter): V3 => [o.pos[0], o.pos[1], o.pos[2]];
