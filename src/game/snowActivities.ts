import type { Sim } from './sim';
import { CAMP_WARDEN, LAKE, SUMMIT_PATH, padById } from './snowmap';
import { groundHeight } from './world';
import { addTitle, earn } from './play';
import { save } from './progress';

type Point = [number, number];
type Waypoint = { at: Point; name: string; r: number };
const DOWNHILL: Waypoint[] = [32, 26, 19, 11, 3].map((n, i) => ({
  at: [SUMMIT_PATH[n][0], SUMMIT_PATH[n][1]],
  name: ['风口起跑线', '上崖折弯', '石龛过弯', '下崖折弯', '栈道终点'][i],
  r: i === 0 ? 6 : 7,
}));
const SHELTERS: Waypoint[] = ['shelterW', 'shelterE'].map((id, i) => {
  const { x, z } = padById(id);
  return { at: [x, z], name: i === 0 ? '西坡避风棚' : '东坡避风棚', r: 6 };
});
const LODGE = { at: CAMP_WARDEN, name: '回营交修缮差事', r: 6 };
const TRACK_STOPS: Waypoint[] = [
  { at: [LAKE.x - 8, LAKE.z + 15], name: '冰湖南岸 · 雪印', r: 5 },
  { at: [LAKE.x + 14, LAKE.z + 7], name: '湖东风口 · 擦痕', r: 5 },
  { at: [LAKE.x + 1, LAKE.z - 17], name: '冰湖北堤 · 遗物', r: 5 },
];
const TRACK_REPORT: Waypoint = { at: CAMP_WARDEN, name: '回营判断足迹', r: 6 };
const SUSPECTS = ['离群的雪狼', '拉料的雪橇', '下山的采药人'];
const CASES = [
  {
    clues: ['两道交错的雪印，每一枚都有四趾，前端是细尖的抓痕。', '矮松的枝头沾着灰毛。树皮上没有人手扶过的痕迹。', '石后翻出昨晚埋下的肉干，只剩叼碎的草绳。'],
    solved: '守山人收起肉干，说要把食物挂高。狼叼得到吃的，明天还会来。',
  },
  {
    clues: ['雪上有两道平行的沟，宽窄始终一样。沟前还有一排深脚印。', '弯道外侧被刮出一片木屑，木屑上蹭了黑松脂。', '堤边压着一缕粗麻，断头绷得很紧，像是拉什么重东西时断的。'],
    solved: '守山人认出松脂是营地给雪橇滑板涂的，去叫人帮忙收拾掉下的木料。',
  },
  {
    clues: ['每两个靴印旁都有一个浅圆孔。走到斜坡，圆孔比靴印还深。', '雪窝里留了两根草茎，采过的地方齐着根，旁边的小苗都没动。', '石缝里卡着一片药篓的细竹篾，上面粘着一点还没冻住的泥。'],
    solved: '守山人认得这是采药人的竹篓，叫老参客留碗热汤，等人从东坡回来。',
  },
];
const RACE = 'snow-downhill-leg', TIME = 'snow-downhill-start', BEST = 'snow-downhill-best';
const WORK = 'snow-shelter-leg', DAY = 'snow-shelter-day', HOLD = 'snow-shelter-hold';
const DONE = 'snow-shelter-last-day', COUNT = 'snow-shelter-completions';
const TRACK = 'snow-track-leg', CASE = 'snow-track-case', TRACK_DAY = 'snow-track-day', TRACK_COUNT = 'snow-track-count';

export const snowActivityActive = (s: Sim) => !!(s.progress.done?.[RACE] || s.progress.done?.[WORK] || s.progress.done?.[TRACK]);
const elapsed = (s: Sim) => Math.max(0, s.worldT - (s.progress.done?.[TIME] ?? s.worldT));

export function snowActivityStatus(s: Sim) {
  const d = s.progress.done;
  const track = d?.[TRACK] ?? 0;
  if (track) return {
    title: '雪岭 · 雪地辨迹', stop: TRACK_STOPS[track - 1] ?? TRACK_REPORT,
    detail: track <= TRACK_STOPS.length ? `查看线索 ${track}/${TRACK_STOPS.length} · 到近处落地` : '按 F 找守山人，说出你的判断',
  };
  const race = d?.[RACE] ?? 0;
  if (race && DOWNHILL[race - 1]) {
    return {
      title: '雪岭 · 风口滑降', stop: DOWNHILL[race - 1],
      detail: race === 1 ? '到风口落地才开始计时' : `路标 ${race}/${DOWNHILL.length} · ${Math.floor(elapsed(s))} 秒`,
    };
  }
  const work = d?.[WORK] ?? 0;
  if (!work) return null;
  const stop = work === 1 ? SHELTERS[d![DAY] % SHELTERS.length] : LODGE;
  const time = d?.[HOLD];
  const detail = work === 1 ? (time === undefined ? '到棚边停稳，修补需要 3 秒' : `修补中 · ${Math.max(1, Math.ceil(3 - (s.worldT - time)))} 秒`) : '找守山人交差';
  return { title: '雪岭 · 补棚留火', stop, detail };
}

export function snowActivityActions(s: Sim) {
  const d = s.progress.done ??= {};
  if (d[TRACK]) {
    const abandon = { label: '放下这次辨迹', act: () => {
      delete d[TRACK];
      delete d[CASE];
      save(s.progress);
    } };
    if (d[TRACK] <= TRACK_STOPS.length) return [abandon];
    const solved = CASES[d[CASE]];
    return [
      { label: '重看三处线索', act: () => s.pushNote({ title: '雪地辨迹 · 巡记', text: solved.clues.join('\n\n') }) },
      ...SUSPECTS.map((suspect, i) => ({ label: `判断：${suspect}`, act: () => {
        if (d[TRACK] !== TRACK_STOPS.length + 1) return;
        if (i !== d[CASE]) {
          d[TRACK] = TRACK_STOPS.length;
          save(s.progress);
          s.toast('守山人觉得还有一处说不通，让你回北堤再看看遗物。');
          return;
        }
        delete d[TRACK];
        delete d[CASE];
        d[TRACK_DAY] = s.clock.day;
        d[TRACK_COUNT] = (d[TRACK_COUNT] ?? 0) + 1;
        if (d[TRACK_COUNT] === 3) addTitle(s, '踏雪识踪');
        earn(s, 75);
        s.pushNote({ title: '雪地辨迹 · 查明', text: solved.solved });
      } })),
      abandon,
    ];
  }
  if (d[RACE]) return [{ label: '取消本次滑降', act: () => {
    delete d[RACE];
    delete d[TIME];
    save(s.progress);
  } }];
  if (d[WORK] === 2) return [{ label: '交避风棚修缮差事', act: () => {
    if (d[WORK] !== 2) return;
    delete d[WORK];
    d[DONE] = s.clock.day;
    d[COUNT] = (d[COUNT] ?? 0) + 1;
    if (d[COUNT] === 3) addTitle(s, '雪岭添柴人');
    earn(s, 60, '守山人收下修缮记录：六十文。');
  } }];
  if (d[WORK]) return [{ label: '放下这趟修缮差事', act: () => {
    delete d[WORK];
    delete d[HOLD];
    save(s.progress);
  } }];
  const actions = [{
    label: d[BEST] ? `再跑风口滑降 · 最快 ${d[BEST]} 秒` : '报名风口滑降',
    act: () => {
      if (snowActivityActive(s)) return;
      d[RACE] = 1;
      save(s.progress);
      s.toast('去风口起跑线。落地开始计时，顺坡滑下，依次通过青色路标。');
    },
  }];
  if (d[DONE] !== s.clock.day) actions.push({
    label: '接营地差事 · 补棚留火',
    act: () => {
      if (snowActivityActive(s) || d[DONE] === s.clock.day) return;
      d[WORK] = 1;
      d[DAY] = s.clock.day;
      delete d[HOLD];
      save(s.progress);
      s.toast('守山人交给你一捆修棚用的木料。到避风棚后停稳三秒。');
    },
  });
  if (d[TRACK_DAY] !== s.clock.day) actions.push({
    label: '接调查差事 · 雪地辨迹',
    act: () => {
      if (snowActivityActive(s) || d[TRACK_DAY] === s.clock.day) return;
      d[TRACK] = 1;
      d[CASE] = s.clock.day % CASES.length;
      save(s.progress);
      s.toast('守山人请你去冰湖查看雪上的三处痕迹，回营后告诉他发生了什么。');
    },
  });
  return actions;
}

export function stepSnowActivity(s: Sim) {
  const d = s.progress.done;
  const active = snowActivityStatus(s);
  if (!d || !active || d[WORK] === 2 || d[TRACK] > TRACK_STOPS.length) return;
  const [x, z] = active.stop.at;
  const p = s.player;
  const nearby = s.indoor < 0 && p.hp > 0 && p.grounded && Math.hypot(p.pos[0] - x, p.pos[2] - z) <= active.stop.r &&
    Math.abs(p.pos[1] - groundHeight(x, z)) < 5;
  if (d[TRACK]) {
    if (!nearby) return;
    const clue = CASES[d[CASE]].clues[d[TRACK] - 1];
    d[TRACK]++;
    save(s.progress);
    s.pushNote({ title: active.stop.name, text: clue });
    return;
  }
  if (d[RACE]) {
    if (!nearby) return;
    if (d[RACE] === 1) {
      d[TIME] = s.worldT;
      s.toast('起跑！沿着下坡路标滑下去。');
    }
    if (d[RACE] < DOWNHILL.length) {
      d[RACE]++;
      save(s.progress);
      return;
    }
    const seconds = Math.max(1, Math.ceil(elapsed(s)));
    const best = d[BEST];
    if (!best || seconds < best) d[BEST] = seconds;
    delete d[RACE];
    delete d[TIME];
    if (!best) earn(s, 100);
    save(s.progress);
    s.toast(`风口滑降完成 · ${seconds} 秒${!best || seconds < best ? ' · 新纪录' : ''}`);
    return;
  }
  if (!nearby || Math.hypot(p.vel[0], p.vel[2]) > 0.6) {
    delete d[HOLD];
    return;
  }
  d[HOLD] ??= s.worldT;
  if (s.worldT - d[HOLD] < 3) return;
  delete d[HOLD];
  d[WORK] = 2;
  d['snow-shelter-warm:' + d[DAY] % SHELTERS.length] = s.clock.day;
  save(s.progress);
  s.toast(`${active.stop.name}修好了，今天在这里烤火会回暖更快。回营找守山人。`);
}

export function atRepairedShelter(s: Sim) {
  const p = s.player.pos;
  return SHELTERS.some(({ at }, i) => s.progress.done?.['snow-shelter-warm:' + i] === s.clock.day &&
    Math.hypot(p[0] - at[0], p[2] - at[1]) < 6);
}
