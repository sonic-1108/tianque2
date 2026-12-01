// 修为 (owner: the game ran out at level 30): past 30 the experience you earn keeps going, into 修为. Every so much of
// it is a 修为 point, put into one of five 心法 for a small lasting gain; the points never stop coming, each a little
// dearer than the last, and every ten of them is a new 境界. A leaf module: progress.ts and the sim read it.
import type { Progress } from './progress';

export type XwStat = 'gang' | 'ti' | 'shen' | 'xi' | 'yun';
export interface XwState {
  /** 修为 experience toward the next point */
  xp: number;
  /** points earned in all */
  pts: number;
  /** where they went */
  put: Partial<Record<XwStat, number>>;
}
export const XW_STATS: { id: XwStat; name: string; icon: string; desc: (n: number) => string }[] = [
  { id: 'gang', name: '刚劲', icon: '💥', desc: (n) => `伤害 +${(n * 1.5).toFixed(1)}%` },
  { id: 'ti', name: '体魄', icon: '❤️', desc: (n) => `气血上限 +${(n * 2).toFixed(0)}%` },
  { id: 'shen', name: '身法', icon: '🍃', desc: (n) => `移动 +${Math.min(24, n * 0.8).toFixed(1)}%（最多 24%）` },
  { id: 'xi', name: '内息', icon: '🌀', desc: (n) => `内力回复 +${n * 3}%，受伤 -${Math.min(18, n * 0.6).toFixed(1)}%（最多 18%）` },
  { id: 'yun', name: '机缘', icon: '🍀', desc: (n) => `铜钱 +${n * 3}%，奇遇赏赐 +${n * 4}%` },
];
/** 修为 experience for the next point, after `pts` of them */
export const xwFor = (pts: number) => 900 + pts * 60;
/** the 境界 a number of points makes */
const REALMS = ['初窥门径', '登堂入室', '融会贯通', '炉火纯青', '出神入化', '登峰造极', '返璞归真', '天人合一'];
const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export function realmName(pts: number) {
  const k = Math.floor(pts / 10);
  if (k < REALMS.length) return `${REALMS[k]} · ${NUM[(pts % 10) + 1] || pts % 10 + 1}重`;
  return `化境 · 第${k - REALMS.length + 1}劫`;
}
export const xw = (P: Progress): XwState => ((P as any).xw ??= { xp: 0, pts: 0, put: {} });
export const xwOpen = (P: Progress) => P.level >= 30;
export const xwSpent = (P: Progress) => Object.values(xw(P).put).reduce((a, n) => a + (n ?? 0), 0);
export const xwFree = (P: Progress) => xw(P).pts - xwSpent(P);

/** what the points put in are worth now (fractions: 0.15 is 15%) */
export function xwOf(P: Progress) {
  const put = (P as any).xw?.put ?? {};
  const n = (k: XwStat) => put[k] ?? 0;
  return {
    dmg: n('gang') * 0.015,
    hp: n('ti') * 0.02,
    spd: Math.min(0.24, n('shen') * 0.008),
    mp: n('xi') * 0.03,
    def: Math.min(0.18, n('xi') * 0.006),
    coin: n('yun') * 0.03,
    luck: n('yun') * 0.04,
  };
}

/** experience past level 30: into 修为; returns the points it made (the sim tells you) */
let pending = 0;
export function addXw(P: Progress, n: number) {
  const X = xw(P);
  X.xp += n;
  let ups = 0;
  while (X.xp >= xwFor(X.pts)) {
    X.xp -= xwFor(X.pts);
    X.pts++;
    ups++;
  }
  pending += ups;
  return ups;
}
/** points made since the sim last asked (for its toast) */
export function takeXwUps() {
  const n = pending;
  pending = 0;
  return n;
}
export function putXw(P: Progress, k: XwStat) {
  if (xwFree(P) <= 0) return false;
  const X = xw(P);
  X.put[k] = (X.put[k] ?? 0) + 1;
  return true;
}
export function resetXw(P: Progress) {
  xw(P).put = {};
}
