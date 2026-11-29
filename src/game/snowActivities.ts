import type { Sim } from './sim';
import { CAMP_WARDEN, SUMMIT_PATH, padById } from './snowmap';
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
const RACE = 'snow-downhill-leg', TIME = 'snow-downhill-start', BEST = 'snow-downhill-best';
const WORK = 'snow-shelter-leg', DAY = 'snow-shelter-day', HOLD = 'snow-shelter-hold';
const DONE = 'snow-shelter-last-day', COUNT = 'snow-shelter-completions';

export const snowActivityActive = (s: Sim) => !!(s.progress.done?.[RACE] || s.progress.done?.[WORK]);
const elapsed = (s: Sim) => Math.max(0, s.worldT - (s.progress.done?.[TIME] ?? s.worldT));

export function snowActivityStatus(s: Sim) {
  const d = s.progress.done;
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
  return actions;
}

export function stepSnowActivity(s: Sim) {
  const d = s.progress.done;
  const active = snowActivityStatus(s);
  if (!d || !active || d[WORK] === 2) return;
  const [x, z] = active.stop.at;
  const p = s.player;
  const nearby = s.indoor < 0 && p.hp > 0 && p.grounded && Math.hypot(p.pos[0] - x, p.pos[2] - z) <= active.stop.r &&
    Math.abs(p.pos[1] - groundHeight(x, z)) < 5;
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
