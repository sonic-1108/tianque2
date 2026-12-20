// 雪岭 · 寒钟记 (owner: the snow mountain's story was one fight with 苦寒 and done). A story of its own, from the camp's
// 守山人: 苦寒 beaten awake tells of the summit's 寒钟, cast with 天阙's bell from one pour (one rings, the other answers),
// nailed silent twenty years ago by 影阁's 寒鸮 for 萧承乾, its striking log sunk in the 冰湖. You raise the log from the
// ice (影阁's men waiting there), meet 寒鸮 in the 风口 (he slips away up the mountain), pull the nails with your
// mother's and father's jade and ring the bell (it answers from 天阙), then put an end to 寒鸮 on the summit and bring
// the word down to the camp. After that anyone may ring it: the first ring of a day keeps the cold off a while.
// Progress in P.done.hz (0 none, 1..6 the steps, 99 done); its men are benched bodies made last in the Sim (makeHanzhong).
import type { Sim } from './sim';
import type { Fighter } from './types';
import { FOE_KINDS } from './foes';
import { buildingFloor, groundHeight } from './world';
import { CAMP_WARDEN, LAKE, SUMMIT_PATH, SUM_BELL, SUM_Y, inSnowBox, sumAt } from './snowmap';
import { ROOMS } from './interiors';
import { save } from './progress';
import { addTitle, earn } from './play';
import { giveGear } from './jianghu';
import { storyDone } from './endgame';

type P2 = [number, number];
const KEY = 'hz';
const pathAt = (i: number): P2 => [SUMMIT_PATH[i][0], SUMMIT_PATH[i][1]];
/** the old lamp upturned on the lake's west shore (snowRoute's stop), and the hole in the ice beside it */
const LAMP: P2 = [LAKE.x - LAKE.r * 0.82, LAKE.z + LAKE.r * 0.72];
const HOLE: P2 = [LAKE.x - LAKE.r * 0.7, LAKE.z + LAKE.r * 0.6];
/** 风口路标, and where 寒鸮 waits above it on the path */
const PASS: P2 = pathAt(32);
export const BELL: P2 = sumAt(SUM_BELL[0], SUM_BELL[1]);
const caveRoom = () => ROOMS.findIndex((r) => r.realm === 'icecave');
const caveDoor = (): P2 => {
  const r = ROOMS[caveRoom()];
  return r ? [r.door[0], r.door[1]] : [-830, -850];
};
const DIG_S = 6;
/** a ring: the log swings back and lands this long after F (the first ring pulls the nails first) */
const SWING = 1.2, FIRST = 3.0;

export interface HzState {
  hawk: number;
  men: number[];
  /** the men are out for this step (0: nobody) */
  out: number;
  /** stood on the hole this long, with nobody left to stop you */
  dig: number;
  /** when the bell is (or was last) struck, sim.time; the renderer swings the log to it */
  ringAt: number;
  /** that ring pulls the nails (the first) */
  first: boolean;
  /** what happens after the ring (step 4: the vision, then 寒鸮) */
  after: number;
  /** away from where they stand this long: they're put away */
  far: number;
}

const D = (s: Sim) => (s.progress.done ??= {}) as Record<string, number>;
export const hzStep = (s: Sim) => D(s)[KEY] ?? 0;
const setStep = (s: Sim, n: number) => {
  D(s)[KEY] = n;
  save(s.progress);
};

/** made with the world, last of all (no one else's number moves): 寒鸮 and four of 影阁's men, benched */
export function makeHanzhong(s: Sim) {
  const S = s as any, kind = FOE_KINDS[3];
  const bench = (name: string) => {
    const f = S.make('sect', kind.house, name, kind.model, 20, 0, -5000) as Fighter;
    f.hp = 0;
    const a = f as any;
    a.benched = a.pooled = true;
    a.foeKind = kind;
    return f.id;
  };
  const st: HzState = { hawk: bench('影阁 · 寒鸮'), men: [0, 1, 2, 3].map(() => bench('影阁刺客')), out: 0, dig: 0, ringAt: -99, first: false, after: 0, far: 0 };
  S.hz = st;
  // F at the bell (play.ts asks through these, so it needn't import this module)
  S.hzTouch = hzTouch;
  S.hzRing = ringBell;
  return st;
}
const HZ = (s: Sim) => (s as any).hz as HzState | undefined;

function floorY(x: number, z: number) {
  const g = groundHeight(x, z);
  return Math.max(g, buildingFloor(x, z, g + 3));
}
function callUp(s: Sim, id: number, name: string, level: number, at: P2, hpMul: number, extra: Record<string, any> = {}) {
  const f = s.fighters[id];
  const a = f as any;
  f.name = name;
  f.level = level;
  f.maxHp = Math.round((180 + level * 55) * 0.85 * hpMul);
  f.home = [at[0], at[1]];
  a.benched = false;
  a.mode = 'saga';
  a.dmgMul = extra.dmgMul ?? 1;
  Object.assign(a, extra);
  (s as any).revive(f);
  f.pos = [at[0], floorY(at[0], at[1]) + 0.05, at[1]];
  f.aggro = true; // they were waiting for you
  return f;
}
function benchAll(s: Sim) {
  const st = HZ(s);
  if (!st) return;
  for (const id of [st.hawk, ...st.men]) {
    const f = s.fighters[id];
    f.hp = 0;
    f.aggro = false;
    (f as any).benched = true;
    (f as any).mode = undefined;
  }
  st.out = 0;
}
const lvl = (s: Sim) => Math.max(24, s.progress.level + 1);
/** the men out now, standing */
const standing = (s: Sim) => {
  const st = HZ(s)!;
  return [st.hawk, ...st.men].map((i) => s.fighters[i]).filter((f) => f && !(f as any).benched && f.hp > 0);
};
function sendMen(s: Sim, n: number, spots: P2[]) {
  const st = HZ(s)!;
  for (let k = 0; k < n; k++) callUp(s, st.men[k], '影阁刺客', lvl(s), spots[k % spots.length], 1.4);
}
function sendHawk(s: Sim, at: P2, hpMul: number) {
  const st = HZ(s)!;
  const f = callUp(s, st.hawk, '影阁 · 寒鸮', lvl(s) + 3, at, hpMul, { elite: true, dmgMul: 1.2 });
  return f;
}

// ================================================================ what the HUD shows
export function hanzhongStatus(s: Sim): { title: string; stop: { at: P2; name: string; r: number }; detail: string } | null {
  const n = hzStep(s);
  if (n < 1 || n > 6) return null;
  const p = s.player.pos, inCave = s.indoor >= 0 && s.indoor === caveRoom();
  // only up here (the mountain, or the cave): elsewhere the main story's box stays
  if (!inCave && !inSnowBox(p[0], p[2])) return null;
  const st = HZ(s);
  const title = '雪岭 · 寒钟记';
  switch (n) {
    case 1:
      return { title, stop: { at: caveDoor(), name: '寒寺遗窟', r: 6 }, detail: '进冰窟打倒苦寒，他只有倒下的时候才清醒' };
    case 2: {
      const left = st?.out === 2 ? standing(s).length : 0;
      const near = Math.hypot(HOLE[0] - p[0], HOLE[1] - p[2]) < 30;
      return { title, stop: { at: HOLE, name: '冰湖 · 老灯下', r: 3 }, detail: left ? `影阁的人还剩 ${left} 个` : near ? `站在冰窟窿上凿冰 · ${Math.round(((st?.dig ?? 0) / DIG_S) * 100)}%` : '去冰湖西岸那盏倒扣的老灯，把撞木捞上来' };
    }
    case 3:
      return { title, stop: { at: PASS, name: '风口路标', r: 6 }, detail: st?.out === 3 ? '寒鸮就在风口：打到他撑不住' : '扛着撞木上山，到风口路标' };
    case 4:
      return { title, stop: { at: BELL, name: '寒钟', r: 3 }, detail: '到峰顶，站在寒钟旁按 F' };
    case 5:
      return { title, stop: { at: BELL, name: '雪岭之巅', r: 8 }, detail: st?.out === 5 ? `打倒寒鸮 · 还剩 ${standing(s).length} 人` : '寒鸮在峰顶等你' };
    case 6:
      return { title, stop: { at: CAMP_WARDEN, name: '回营找守山人', r: 6 }, detail: '把山顶的事告诉守山人' };
  }
  return null;
}

// ================================================================ the warden
export function hanzhongActions(s: Sim, folk: string): { label: string; act: () => void }[] {
  if (folk !== '雪岭 · 守山人') return [];
  const n = hzStep(s);
  if (n === 0)
    return [{ label: '雪岭主线 · 寒钟记', act: () => {
      if (hzStep(s)) return;
      setStep(s, 1);
      s.pushNote({ grand: true, title: '寒钟记 · 山顶的钟', text: '守山人往火里添了根柴：「山顶上有口钟，叫寒钟。我守了二十年山，它一声都没响过。」\n\n「二十年前那一夜，山下来了一队黑衣人，上了峰顶。第二天寒寺就塌了，知客僧苦寒疯了，坐进冰窟再没出来。」\n\n「我一直想知道，那一夜山上出了什么事。苦寒只有被人打倒的时候，才清醒那么一会儿。你去冰窟里，把他打醒。」' });
    } }];
  if (n === 6)
    return [{ label: '把山顶的事告诉守山人', act: () => finish(s) }];
  return [];
}
function finish(s: Sim) {
  if (hzStep(s) !== 6) return;
  setStep(s, 99);
  earn(s, 600);
  addTitle(s, '鸣钟人');
  giveGear(s, 'c8', '守山人把一块铜佩塞给你');
  const P = s.progress;
  s.pushNote({ grand: true, title: '寒钟记 · 归营', text: '守山人听完，半天没说话。\n\n他从怀里摸出一本巡山册，翻到最后一页。那一夜的那一行，他空了二十年。\n\n他写下四个字：寒钟复鸣。\n\n「往后谁上了峰顶，都能撞一撞那口钟。一天头一声最灵，撞完了，山上的冷就欺不了人。」\n\n你得了六百文、寒钟佩和名号「鸣钟人」。' });
  s.chron('你把寒钟的事告诉了雪岭的守山人。他在巡山册上写下：寒钟复鸣。');
  save(P);
}

// ================================================================ the bell
export function hzTouch(s: Sim) {
  const p = s.player.pos;
  const d = Math.hypot(BELL[0] - p[0], BELL[1] - p[2]);
  if (d > 2.8 || Math.abs(p[1] - SUM_Y) > 2.5 || s.indoor >= 0) return null;
  const n = hzStep(s);
  const label = n === 4 ? '以玉佩拔钉 · 挂上撞木 · 撞钟' : n >= 99 ? '撞钟' : n === 5 ? '寒鸮在峰顶' : '看看寒钟';
  return { kind: 'bell' as const, id: 0, label, d };
}
export function ringBell(s: Sim) {
  const st = HZ(s);
  if (!st) return;
  const n = hzStep(s);
  if (n !== 4 && n < 99) {
    s.toast(n === 5 ? '先对付寒鸮。' : '钟口钉着三枚黑铁镇钟钉，撞木也不见了。（雪岭营地的守山人知道这口钟的事）');
    return;
  }
  if (s.time < st.ringAt + 6) return; // still humming
  if (n === 4) {
    const B = (s.progress.bag ??= {}) as Record<string, number>;
    delete B.hz_log;
    st.first = true;
    st.ringAt = s.time + FIRST;
    st.after = 1;
    s.toast('你把玉佩按在第一枚钉子上。铁钉嗡嗡地响，一寸一寸自己退了出来……');
    s.chron('你在雪岭之巅拔出镇钟钉，撞响了二十年没响过的寒钟。', '听说雪岭的钟响了？二十年没响过的那口。');
  } else {
    st.first = false;
    st.ringAt = s.time + SWING;
    st.after = 2;
  }
  save(s.progress);
}
/** the moment the log lands */
function struck(s: Sim) {
  const st = HZ(s)!;
  const [x, z] = BELL;
  const y = SUM_Y + 2.6;
  s.vfx('sound', 'templeBell');
  s.vfx('shake', st.first ? 0.55 : 0.3);
  s.vfx('ring', [x, SUM_Y + 0.1, z], st.first ? 40 : 18, '#f6e7b0', st.first ? 2.4 : 1.6, 0.05, 0.5);
  s.vfx('ring', [x, y, z], 6, '#fff3c4', 0.8, 0.12, 0.9);
  s.vfx('dustPuff', [x, SUM_Y + 0.2, z], 30, 1.6, 4, 1.2, '#f1f5ff');
  if (st.after === 2) {
    // the first ring of a day keeps the cold off a while
    const dd = D(s);
    if (dd['hz:ring'] !== s.clock.day) {
      dd['hz:ring'] = s.clock.day;
      s.snow.warmUntil = Math.max(s.snow.warmUntil, s.worldT + 300);
      s.toast('钟声清越，压过了风：五分钟里寒气上来得慢。');
      save(s.progress);
    } else s.toast('咚……钟声滚下雪岭。');
  }
}

// ================================================================ every frame (from stepSnow)
export function stepHanzhong(s: Sim, dt: number, monkDownNow: boolean) {
  const st = HZ(s);
  if (!st) return;
  const n = hzStep(s);
  const p = s.player.pos;
  // the ring: nails first (sparks), then the log; the vision and 寒鸮 after the first
  if (st.ringAt > -50) {
    const t = s.time - st.ringAt;
    if (st.first && t < 0) {
      for (const k of [0, 1, 2]) {
        const at = -FIRST + 0.3 + k * 0.55;
        if (t - dt < at && t >= at) {
          const a = k * 2.1;
          s.vfx('sparkBurst', [BELL[0] + Math.cos(a) * 0.62, SUM_Y + 1.95, BELL[1] + Math.sin(a) * 0.62], 18, '#ffd27a', 6, 0.08);
          s.vfx('sound', 'clash');
        }
      }
    }
    if (t >= 0 && t - dt < 0) struck(s);
    if (st.after === 1 && t >= 2.4) {
      st.after = 3;
      s.pushNote({ grand: true, title: '寒钟记 · 钟声', text: storyDone(s.progress)
        ? '咚。\n\n钟声从峰顶滚下去，压过了风，压过了雪。营地的火苗矮了一截，冰湖上的冰嘎嘎作响。\n\n很远的地方，天阙上那口钟应了一声。\n\n二十年来头一回，两口钟一起响。'
        : '咚。\n\n钟声从峰顶滚下去，压过了风，压过了雪。营地的火苗矮了一截，冰湖上的冰嘎嘎作响。\n\n很远的地方，有一口钟，轻轻地应了一声。\n\n是天阙。那口被封了二十年的钟，还认得这个声音。' });
    }
    // (寒鸮 comes once the card is read: the sim runs on under it)
    if (st.after === 3 && t >= 4.2 && !s.note) {
      st.after = 0;
      setStep(s, 5);
      startSummitFight(s);
    }
    if (t > 8 && st.after === 2) st.after = 0;
  }
  if (n < 1 || n > 6) return;
  const D0 = D(s);
  // the men put away when you've left them a long while (they come back when you return)
  if (st.out) {
    const home = st.out === 2 ? HOLE : st.out === 3 ? PASS : BELL;
    st.far = Math.hypot(home[0] - p[0], home[1] - p[2]) > 160 || s.indoor >= 0 ? st.far + dt : 0;
    if (st.far > 60) benchAll(s);
  }
  if (n === 1) {
    const inCave = s.indoor >= 0 && s.indoor === caveRoom();
    if (monkDownNow || (inCave && D0.monkDay === s.clock.day)) {
      setStep(s, 2);
      s.pushNote({ grand: true, title: '寒钟记 · 苦寒', text: (monkDownNow ? '' : '他今天已经被人打倒过一回，正坐在冰上发愣。\n\n') + '苦寒盯着你腰间那块玉佩看了很久。\n\n「守阙人的玉……你是那个孩子。」\n\n「山顶那口寒钟，和天阙上的天钟，是一炉铜水浇出来的。一口响，另一口就应。二十年前萧承乾封了天钟，又派影阁的寒鸮上山，在寒钟上钉了三枚镇钟钉，把撞木扔进了冰湖。」\n\n「那三枚钉子我拔不下来。它们只认守阙人的血。」\n\n「去冰湖西岸，那盏倒扣的老灯底下，把撞木捞上来。小心，寒鸮这二十年一直守在山上。」' });
    }
    return;
  }
  if (n === 2) {
    const d = Math.hypot(HOLE[0] - p[0], HOLE[1] - p[2]);
    if (!st.out && d < 26 && s.indoor < 0) {
      st.out = 2;
      st.dig = 0;
      const a0 = Math.atan2(p[2] - HOLE[1], p[0] - HOLE[0]);
      const spots: P2[] = [0, 1, 2].map((k) => {
        const a = a0 + Math.PI + (k - 1) * 0.8;
        return [HOLE[0] + Math.cos(a) * 9, HOLE[1] + Math.sin(a) * 9];
      });
      sendMen(s, 3, spots);
      s.toast('冰面上的雪动了：影阁的刺客一直在湖边等着！');
    }
    const left = st.out === 2 ? standing(s).length : 1;
    if (st.out === 2 && !left && d < 2.6 && s.player.hp > 0 && s.indoor < 0) {
      st.dig += dt;
      if (Math.random() < dt * 6) s.vfx('sparkBurst', [HOLE[0], groundHeight(HOLE[0], HOLE[1]) + 0.1, HOLE[1]], 6, '#dff3ff', 3, 0.05);
      if (st.dig >= DIG_S) {
        benchAll(s);
        const B = (s.progress.bag ??= {}) as Record<string, number>;
        B.hz_log = 1;
        setStep(s, 3);
        s.vfx('dustPuff', [HOLE[0], groundHeight(HOLE[0], HOLE[1]) + 0.2, HOLE[1]], 26, 1.2, 3, 1, '#e9f4ff');
        s.pushNote({ grand: true, title: '寒钟记 · 冰湖', text: '冰层底下冻着一根一人多长的松木，两头包着铜。\n\n撞木上刻着一行小字：「癸未冬，守阙人与苦寒同立。」\n\n你把它扛上了肩。往峰顶去的风口，有人在等你。' });
      }
    } else st.dig = Math.max(0, st.dig - dt * 0.5);
    return;
  }
  if (n === 3) {
    const d = Math.hypot(PASS[0] - p[0], PASS[1] - p[2]);
    if (!st.out && d < 22 && s.indoor < 0) {
      st.out = 3;
      sendHawk(s, pathAt(34), 5);
      sendMen(s, 2, [pathAt(33), pathAt(35)]);
      s.toast('寒鸮：「二十年了，终于有人扛着那根木头上山。」');
    }
    const hawk = s.fighters[st.hawk];
    if (st.out === 3 && hawk && !(hawk as any).benched && hawk.hp < hawk.maxHp * 0.35) {
      s.vfx('dustPuff', [hawk.pos[0], hawk.pos[1] + 0.8, hawk.pos[2]], 40, 1.8, 4, 1.4, '#e8eef5');
      benchAll(s);
      setStep(s, 4);
      s.pushNote({ grand: true, title: '寒钟记 · 风口', text: '寒鸮挨了你几下，往后一翻，钻进了风雪里。\n\n「钟一响，天阙那边就知道了。」他的声音从上面传下来，「你以为，萧承乾会让它响吗？」\n\n他往峰顶去了。' });
    }
    return;
  }
  if (n === 5) {
    if (!st.out && Math.hypot(BELL[0] - p[0], BELL[1] - p[2]) < 30 && s.indoor < 0 && st.after === 0) startSummitFight(s);
    if (st.out === 5 && !standing(s).length) {
      st.out = 0;
      setStep(s, 6);
      s.pushNote({ grand: true, title: '寒钟记 · 寒鸮', text: '寒鸮跪在钟下，面具裂成两半，底下是一张冻得发紫的老脸。\n\n「那一夜……」他咳出一口血，「无面抱着个孩子下了山。我们都以为，他把孩子扔了。」\n\n「原来是你。」\n\n他把一块影阁腰牌塞进你手里。背面刻着二十年前上山的十二个名字，十一个已经划掉了。\n\n回营地去，告诉守山人。' });
      s.chron('你在雪岭之巅了结了影阁的寒鸮。');
    }
  }
}
function startSummitFight(s: Sim) {
  const st = HZ(s)!;
  st.out = 5;
  sendHawk(s, pathAt(39), 7);
  sendMen(s, 3, [sumAt(-3, 3.2), sumAt(2.6, 3.4), pathAt(38)]);
  s.toast('寒鸮：「钟响了。那就把撞钟的人，留在山上。」');
}
