// 首领巢穴 in the sim (layout in lairs.ts): each den's great boss is moved into its lair when the sim is made, and the
// way in is pointed out when you've cleared the camp outside.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { DENS } from './foes';
import { ROOMS } from './interiors';
import { LAIRS, LAIR_KIND_NAME, lairById, lairDen, lairDoor } from './lairs';

/** called last in the Sim constructor: the bosses go down into (or up onto) their lairs */
export function toLairs(s: Sim) {
  for (const L of LAIRS) {
    const di = lairDen(L), R = ROOMS.find((r) => r.lair === L.id);
    if (di < 0 || !R) continue;
    // the boss itself, and 萧承乾-like second shapes that wait with it (none here, but a giant's adds and helpers go too)
    const boss = s.fighters.find((f) => (f as any).den === di && (f as any).boss && !(f as any).benched);
    if (!boss) continue;
    const g = (boss as any).giant;
    const move = (f: Fighter, x: number, z: number) => {
      f.home = [x, z];
      f.pos = [x, 0, z];
      f.vel = [0, 0, 0];
    };
    const cx = R.ox, cz = R.oz - 4; // the arena's middle, a little past it from where you come in
    move(boss, cx, cz);
    boss.yaw = 0; // facing the way in (+z)
    (boss as any).room = R.id;
    (boss as any).lair = L.id;
    if (!g) {
      // a den boss who isn't a giant fights whoever comes into its room
      (boss as any).mode = 'tower';
      (boss as any).roomId = R.id;
    }
    // its men for the later phases and the 援手 wait in the lair too
    for (const id of [...(g?.adds ?? []), ...(g?.helpers ?? [])]) {
      const f = s.fighters[id];
      if (f) move(f, cx, cz + 6);
    }
  }
}

/** once a second or so: at a cleared camp whose boss is still alive, say where it is */
export function stepLairs(s: Sim, dt: number) {
  const st = ((s as any).lairSt ??= { t: 0, told: {} as Record<string, number> });
  st.t -= dt;
  if (st.t > 0) return;
  st.t = 1;
  if (s.indoor >= 0) {
    // the first time into a lair: its card
    const L = lairById(ROOMS[s.indoor]?.lair);
    const done = s.progress.done as any;
    if (L && !done['lair:' + L.id]) {
      done['lair:' + L.id] = 1;
      s.pushNote({ title: `${LAIR_KIND_NAME[L.kind]} · ${L.name}`, text: L.intro });
    }
    return;
  }
  const p = s.player;
  for (const L of LAIRS) {
    const di = lairDen(L), d = DENS[di];
    if (!d || Math.hypot(p.pos[0] - d.x, p.pos[2] - d.z) > 26) continue;
    const men = s.fighters.filter((f) => (f as any).den === di && !(f as any).benched && !(f as any).boss);
    const boss = s.fighters.find((f) => (f as any).den === di && (f as any).boss && (f as any).lair === L.id);
    if (!boss || boss.hp <= 0 || men.some((f) => f.hp > 0)) continue;
    if ((st.told[L.id] ?? -1e9) > s.time - 90) continue;
    st.told[L.id] = s.time;
    const door = lairDoor(L);
    const way = L.kind === 'under' ? '下去' : L.kind === 'sky' ? '上去' : '进去';
    s.toast(`寨里的人倒了，${boss.name}不在寨中：它在${L.name}（${LAIR_KIND_NAME[L.kind]}）。寨子后面的${L.gate.split(' · ')[1]}，按 F ${way}。`);
    void door;
  }
}
