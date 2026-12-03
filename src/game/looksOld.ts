// 一招一相 for the old seven houses' hand-made moves (skills.ts): they keep their own effects; the ones that showed
// next to nothing (a ring, a flash) get a touch of their own at the press (sim.cast calls `cast`).
import { look } from './looks';

look('boomerang', {
  // 回旋镖: the throw whirls a ring of wind off the arm
  cast: (c) => c.later(0.12, () => c.cut({ r: 1.2, sp: 2.6, style: 'wind', w: 0.4, h: 1.3, life: 0.45, sweep: 0.15, tail: 0.7 })),
});
look('pin_dart', {
  // 定身镖: a glint at the fingers and a needle of light down the throw
  cast: (c) =>
    c.later(0.1, () => {
      c.motes('star', 'hover', c.at(0.6, 0.2, 1.3), 1, { size: 0.3, life: 0.14, color: '#ccfff4' });
      c.thrust(8, { style: 'string', w: 0.02, h: 1.3, side: 0.2, life: 0.16, sweep: 0.05, color: '#ccfff4', a: 0.8 });
    }),
});
look('swallow_flip', {
  // 燕返: a swallow's flip: dark feathers shaken off and a curl of wind over the head
  cast(c) {
    c.motes('feather', 'burst', c.at(0, 0, 1.2), 10, { v: 3, vy: 1, color: '#3a3a44', size: 0.12 });
    c.stroke('wind', { k: 'arc', c: c.at(-0.6, 0, 1.2), yaw: c.yaw, r: 1.3, sp: 1.5, roll: Math.PI / 2, dir: -1 }, { w: 0.4, life: 0.45, sweep: 0.2, tail: 0.6 });
  },
});
look('fan_knives', {
  // 飞刀: five glints flicked off the fingers one after another, fanning out
  cast: (c) => {
    for (let k = 0; k < 5; k++) c.later(0.14 + k * 0.05, () => c.motes('star', 'hover', c.at(0.6, (k - 2) * 0.12, 1.3), 1, { size: 0.2, life: 0.12, color: '#e0f2fe' }));
  },
});
look('rolex_throw', {
  // 甩劳力士: a flash of gold off the watch as it leaves the wrist
  cast(c) {
    c.motes('star', 'hover', c.at(0.6, 0.2, 1.35), 1, { size: 0.35, life: 0.2, color: '#ffe08a' });
    c.motes('gold', 'fan', c.at(0.5, 0.2, 1.3), 6, { yaw: c.yaw, spread: 0.6, v: 2, vy: 1 });
  },
});
look('short_sell', {
  // 做空: a red line chart crashing down over the one you short
  cast(c) {
    const t = c.s.nearestEnemy(c.f, 16);
    if (!t) return;
    const [x, y, z] = [t.pos[0], t.pos[1], t.pos[2]];
    const rx = c.rx, rz = c.rz;
    c.stroke('paint', { k: 'zig', a: [x - rx * 0.6, y + 3.4, z - rz * 0.6], b: [x + rx * 0.6, y + 1.9, z + rz * 0.6], n: 6, amp: 0.15 }, { w: 0.07, life: 1.6, sweep: 0.35, tail: 1, taper: 3, color: '#d62828' });
    c.motes('bill', 'fall', [x, y, z], 8, { r: 0.8, h: 3, life: 2 });
  },
});
look('make_it_rain', {
  // 撒钱: banknotes actually come down over the patch, fluttering, and lie there
  cast(c) {
    const p = c.ga(3.5, 0, 0);
    c.motes('bill', 'fall', p, 40, { r: 4, h: 4.5, life: 4, spread_t: 0.6 });
    c.motes('coin', 'fall', p, 12, { r: 3.5, h: 4, life: 3, spread_t: 0.6 });
  },
});
