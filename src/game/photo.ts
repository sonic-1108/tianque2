// 拍照 · 打卡 (owner: people will come to 雪岭之巅 to 打卡; give the game a camera): what a picture is of (the place
// you're at: a room, a site of the 图鉴, else the land), the line under it (the date by the world's calendar), and the
// 打卡 book: the first picture taken at each site is kept (P.done['card:<site id>'] = the day), paid, and counted
// toward titles. Pure logic: the camera and the picture itself are render/photo.ts and ui/PhotoMode.tsx.
import type { Sim } from './sim';
import { ROOMS } from './interiors';
import { ZONE_NAME, placed, zoneAt } from './explore';
import { ERA, SEASONS } from './clock';
import { addTitle, earn } from './play';
import { save } from './progress';
import { journeyVisit } from './journey';

export interface PhotoPlace {
  /** the site's id when this is a 打卡 spot */
  id: string | null;
  name: string;
  /** a second line: the land it's in, or what's special here */
  sub: string;
}
const SUBS: Record<string, string> = { summit: '一览众山小', tianque: '天阙在上', court: '永安城', village: '青石村口' };

/** the place a picture taken now is of */
export function photoPlace(s: Sim): PhotoPlace {
  const p = s.player.pos;
  if (s.indoor >= 0) {
    const r = ROOMS[s.indoor];
    if (r?.vista) return { id: null, name: r.name, sub: r.vista === 'peak' ? '流云渡八门' : '五灯照一月' };
    return { id: null, name: r?.name ?? '屋里', sub: ZONE_NAME[zoneAt(r?.door[0] ?? 0, r?.door[1] ?? 0)] };
  }
  let best: (ReturnType<typeof placed>['sites'][number]) | null = null, bd = Infinity;
  for (const site of placed().sites) {
    const d = Math.hypot(site.x - p[0], site.z - p[2]);
    const r = Math.max(site.r, site.kind === 'view' || site.kind === 'cave' ? 12 : 16);
    // the nearest one you're in (a town inside its walls counts, but a place inside it wins: a smaller ring)
    if (d < r && d / r < bd) {
      bd = d / r;
      best = site;
    }
  }
  if (best) return { id: best.id, name: best.name, sub: SUBS[best.id] ?? ZONE_NAME[best.zone] };
  return { id: null, name: ZONE_NAME[zoneAt(p[0], p[2])] + ' · 野外', sub: '江湖路远' };
}

const NUM = '〇一二三四五六七八九';
/** 3 → 三, 12 → 十二, 21 → 二十一 */
export function hanNum(n: number) {
  if (n < 10) return NUM[n];
  if (n < 20) return '十' + (n % 10 ? NUM[n % 10] : '');
  return NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : '');
}
/** the date line: 承乾三年 · 春 · 雨水 · 巳时 (and the festival, if it's one) */
export function photoDate(s: Sim) {
  const c = s.clock;
  return [`${ERA}${hanNum(c.year)}年`, SEASONS[c.season], c.festival?.name ?? c.term, `${c.shichen}时`].join(' · ');
}

const TITLES: [number, string][] = [[3, '到此一游'], [10, '踏遍青山'], [25, '丹青行客'], [45, '江湖画卷']];
const card = (id: string) => 'card:' + id;
export function cardsDone(s: Sim) {
  const D = s.progress.done ?? {};
  return placed().sites.filter((x) => D[card(x.id)] !== undefined).length;
}
/** a picture was taken here: the first at a site is its 打卡 (a little money, and titles as they add up) */
export function checkIn(s: Sim, at: PhotoPlace) {
  if (!at.id) return null;
  journeyVisit(s, { photo: at.id });
  const D = (s.progress.done ??= {}) as Record<string, number>;
  if (D[card(at.id)] !== undefined) return { first: false, n: cardsDone(s) };
  D[card(at.id)] = s.clock.day;
  const n = cardsDone(s);
  earn(s, 20);
  for (const [k, t] of TITLES) if (n === k) addTitle(s, t);
  s.chron(`你在${at.name}留了一张影。`);
  save(s.progress);
  return { first: true, n };
}
export const cardTotal = () => placed().sites.length;
