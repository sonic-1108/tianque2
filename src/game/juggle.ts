// 挑枪 · 浮空连击 (owner 2026-12-22: the lift should throw him up, you leap after him and cut him in the air; it must ask
// for hands and practice: he hangs stiff all the while, and no cut may come more than X seconds after the last).
//   挑枪 lands: he's up and helpless. Space within the window: you leap to him. Left button: one cut at a time.
//   Too early (the last cut still swinging): 抢拍, your hands lock a moment and the clock runs on; twice without a clean
//   cut between (or four times in one chain): 乱了, he drops. Hammering the button gets nowhere.
//   Too late (past `win`): 断了, he drops. In the gold stretch of the window: 准, half as much again, and the window
//   shrinks half as fast. Every cut shortens it, from 0.9 s to 0.36 s: by then there's a tenth of a second to hit.
//   挑枪 again in the air: the finisher, both of you down, harder the longer the chain.
// Yours only (alone or as the host); foes' and guests' lifts throw as before. Giants are too heavy to lift at all.
import { bodyR } from './giants';
import type { Sim } from './sim';
import type { Fighter, InputState } from './types';

export const JUG = 'lift_spear';
const WIN0 = 0.9, WIN_MIN = 0.36, SHRINK = 0.055, SHRINK_GOLD = 0.03;
/** a cut's own time: pressing sooner than this after the last is too early */
export const SWING = 0.24;
const LOCK = 0.16;
/** where the gold stretch lies in the window */
export const GOLD: [number, number] = [0.68, 0.88];
const HANG = 3.3; // out of reach of men on the ground
const MAX = 20, MAX_BOSS = 9;

export interface Juggle {
  tgt: number;
  phase: 'up' | 'leap' | 'air' | 'slam';
  /** cuts landed; how many in a row were in the gold */
  n: number;
  gold: number;
  /** since the last cut (or the lift) */
  t: number;
  win: number;
  lock: number;
  /** a cut on its way: lands when it reaches 0 */
  cut: number;
  good: boolean;
  floor: number;
  /** in the phase */
  pt: number;
  mult: number;
  /** pressed too early: in a row, in all */
  early: number;
  earlyAll: number;
}
const J = (s: Sim) => (s as any).jug as Juggle | null | undefined;
export const juggleOf = J;

/** 挑枪 threw him up (sim.hitCore) */
export function juggleStart(s: Sim, p: Fighter, foe: Fighter) {
  if (J(s) || foe.hp <= 0 || bodyR(foe) > 0 || s.netGuest) return;
  (s as any).jug = { tgt: foe.id, phase: 'up', n: 0, gold: 0, t: 0, win: WIN0 + 0.15, lock: 0, cut: -1, good: false, floor: s.floorAt(foe.pos[0], foe.pos[2], foe.pos[1]), pt: 0, mult: p.castMult ?? 1, early: 0, earlyAll: 0 } satisfies Juggle;
  p.vel[0] = p.vel[2] = 0;
}

function end(s: Sim, why: 'late' | 'mess' | 'hurt' | 'done' | 'dead') {
  const j = J(s);
  if (!j) return;
  (s as any).jug = null;
  const p = s.player, foe = s.fighters[j.tgt];
  if (foe && foe.hp > 0 && why !== 'done') {
    // he drops where he hangs, and lies a moment
    foe.vel = [0, -2, 0];
    foe.grounded = false;
    foe.st.stun = 0;
    s.setAct(foe, 'down', 0.8, 'down');
  }
  if (p.hp > 0 && why !== 'hurt' && !p.grounded) s.setAct(p, 'jump', 0, 'jump');
  if (j.n > 0) {
    const D = (s.progress.done ??= {}) as Record<string, number>, best = D['jug:best'] ?? 0;
    if (j.n > best) D['jug:best'] = j.n;
    s.text(p, why === 'late' ? `断了 · ${j.n} 连` : why === 'mess' ? `乱了 · ${j.n} 连` : why === 'hurt' ? `被打断 · ${j.n} 连` : `浮空 ${j.n} 连${j.n > best && best ? ' · 新纪录' : ''}`, why === 'done' || why === 'dead' ? '#ffd36a' : '#9ca3af');
  } else if (why === 'late') s.text(p, j.phase === 'up' ? '没跟上（空格跃起）' : '断了', '#9ca3af');
}

/** the player's keys while someone hangs in the air; true: they were for this */
export function juggleInput(s: Sim, f: Fighter, inp: InputState): boolean {
  const j = J(s);
  if (!j || f !== s.player) return false;
  (f as any).wish = [0, 0];
  if (inp.dodge) {
    // a roll lets go of it all
    end(s, 'done');
    drop(s, j);
    return false;
  }
  const again = inp.skills.some((on, i) => on && s.progress.bar[i] === JUG);
  if (j.phase === 'up') {
    if (inp.jump && j.pt > 0.05) {
      j.phase = 'leap';
      j.pt = 0;
      f.run = null;
      f.grounded = false;
      s.setAct(f, 'jump', 0, 'jump');
      s.emit({ k: 'jump', x: f.pos[0], y: f.pos[1], z: f.pos[2], id: f.id });
      s.vfx('dustPuff', [f.pos[0], f.pos[1] + 0.1, f.pos[2]], 14, 1.2, 3, 0.7);
    }
    return true;
  }
  if (j.phase === 'slam' || j.lock > 0 || j.phase === 'leap') return true;
  if (again) {
    j.phase = 'slam';
    j.pt = 0;
    j.cut = -1;
    s.setAct(f, 'cast', 0.55, 'attack_3');
    s.emit({ k: 'swing', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id, heavy: true });
    return true;
  }
  if (!inp.attack) return true;
  if (j.n > 0 && j.t < SWING) {
    j.lock = LOCK;
    j.gold = 0;
    j.earlyAll++;
    if (++j.early >= 2 || j.earlyAll >= 4) end(s, 'mess');
    else s.text(f, '抢拍', '#fca5a5');
    return true;
  }
  if (j.cut >= 0) return true;
  const u = j.t / j.win;
  j.good = j.n > 0 && u >= GOLD[0] && u <= GOLD[1];
  j.cut = 0.07;
  const foe = s.fighters[j.tgt];
  s.faceTo(f, foe.pos[0], foe.pos[2]);
  s.setAct(f, 'cast', SWING + 0.1, `attack_${(j.n % 3) + 1}`);
  s.emit({ k: 'swing', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id, heavy: j.good });
  return true;
}
function drop(s: Sim, j: Juggle) {
  const foe = s.fighters[j.tgt];
  if (foe?.hp > 0) {
    foe.vel = [0, -2, 0];
    foe.st.stun = 0;
    s.setAct(foe, 'down', 0.6, 'down');
  }
}

/** every frame, before the bodies move: who hangs where, the cut landing, the clock */
export function stepJuggle(s: Sim, dt: number) {
  const j = J(s);
  if (!j) return;
  const p = s.player, foe = s.fighters[j.tgt];
  if (!foe || foe.hp <= 0 || (foe as any).benched) return end(s, 'dead');
  if (p.hp <= 0 || p.act === 'hit' || p.act === 'down' || p.act === 'dead' || p.st.stun > 0 || (p as any).frozen) return end(s, 'hurt');
  p.st.armor = Math.max(p.st.armor, 0.12); // light blows and darts hurt but don't shake you off; hard ones do
  j.pt += dt;
  j.lock = Math.max(0, j.lock - dt);
  foe.st.stun = Math.max(foe.st.stun, 0.12); // stiff: he does nothing at all
  foe.run = null;
  if (foe.act !== 'down') s.setAct(foe, 'down', 99, 'down');
  foe.actDur = 99;
  if (j.phase === 'slam') {
    // both down together, the point first
    const y = j.floor;
    if (j.pt < 0.16) hover(foe, y + HANG + 0.5, dt), hover(p, y + HANG + 1.1, dt);
    else {
      foe.vel[1] = p.vel[1] = -26;
      if (foe.pos[1] <= y + 0.5 || j.pt > 0.6) {
        const [x, , z] = foe.pos, n = j.n, m = j.mult;
        end(s, 'done');
        p.vel[1] = -6;
        s.vfx('groundSlam', [x, y + 0.05, z], 2, '#ffb0a0');
        s.vfx('shake', 0.5);
        const o = { launch: 5, knock: 2, down: 1.1, heavy: true, mult: m, skill: JUG, crit: n >= 8 };
        s.hit(p, foe, 90 + 26 * n, o);
        for (const e of s.inRadius(p, x, z, 3)) if (e !== foe) s.hit(p, e, 60 + 10 * n, { ...o, crit: false });
        if (n >= 6) p.cds[JUG] = Math.min(p.cds[JUG] ?? 0, 2); // a long chain earns the next one sooner
        if (n >= 12 && !(s.progress.titles ??= []).includes('一枪挑天')) {
          s.progress.titles!.push('一枪挑天');
          s.toast('浮空十二连！得了名号「一枪挑天」。');
        }
      }
    }
    return;
  }
  j.t += dt;
  // up fast, then he hangs, sinking a little as the window runs out
  const sink = 0.55 * Math.min(1, j.t / j.win) ** 2;
  hover(foe, j.floor + HANG - sink, dt);
  foe.vel[0] = foe.vel[2] = 0;
  if (j.phase === 'leap' || j.phase === 'air') {
    // a spear's length from him, at his height
    const dx = p.pos[0] - foe.pos[0], dz = p.pos[2] - foe.pos[2], d = Math.hypot(dx, dz) || 1, R = 1.75;
    p.vel[0] = ((foe.pos[0] + (dx / d) * R - p.pos[0]) / 0.09);
    p.vel[2] = ((foe.pos[2] + (dz / d) * R - p.pos[2]) / 0.09);
    const v = Math.hypot(p.vel[0], p.vel[2]);
    if (v > 14) (p.vel[0] *= 14 / v), (p.vel[2] *= 14 / v);
    hover(p, j.floor + HANG - sink - 0.1, dt);
    p.grounded = false;
    if (j.phase === 'leap') {
      s.faceTo(p, foe.pos[0], foe.pos[2]);
      if (j.pt > 0.2) (j.phase = 'air'), (j.t = 0), (j.win = WIN0), (j.pt = 0);
    }
  }
  if (j.cut >= 0 && (j.cut -= dt) < 0) {
    const n = j.n + 1, boss = !!(foe as any).boss;
    const dealt = s.hit(p, foe, (34 + 2.4 * n) * (j.good ? 1.5 : 1), { stagger: false, mult: j.mult, skill: JUG, breakArmor: true, crit: j.good && j.gold >= 3 });
    if (J(s) !== j) return;
    if (dealt <= 0 && foe.hp > 0) {
      s.text(foe, '架住了', '#9ca3af'); // (a boss that has learned to parry)
      return end(s, 'late');
    }
    j.n = n;
    j.t = 0;
    j.gold = j.good ? j.gold + 1 : 0;
    j.early = 0;
    j.win = Math.max(WIN_MIN, j.win - (j.good ? SHRINK_GOLD : SHRINK) * (boss ? 1.6 : 1));
    const [x, y, z] = foe.pos;
    s.vfx('sparkBurst', [x, y + 1, z], j.good ? 22 : 10, j.good ? '#ffd36a' : '#ffe4e0', j.good ? 8 : 5, 0.07);
    if (j.good) s.text(foe, '准！', '#ffd36a');
    if (foe.hp <= 0) return end(s, 'dead');
    if (n >= (boss ? MAX_BOSS : MAX)) {
      // as far as arms go: down he comes by himself
      j.phase = 'slam';
      j.pt = 0;
      s.setAct(p, 'cast', 0.55, 'attack_3');
    }
  } else if (j.cut < 0 && j.t > j.win) end(s, 'late');
}
function hover(f: Fighter, y: number, dt: number) {
  f.vel[1] = Math.max(-9, Math.min(17, (y - f.pos[1]) / Math.max(dt, 0.07)));
  (f as any).held = true; // (sim.physics: no weight this frame)
  f.grounded = false;
}
