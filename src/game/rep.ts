// 声望 (owner: each land should know you): standing with each of the four lands beyond the mountains, from their
// outlaws beaten, their lords, their part of the story, their games and errands. Tiers bring their sellers' prices
// down (bought there), open their best wares (the 乌骓 and the 汗血马, the 白驼, the deep sea pearls' buyer), make the
// folk greet you by your deeds, and the fourth gives the land's own name for you.
import type { Sim } from './sim';
import type { Progress } from './progress';
import { REGION_NAME, regionAt, type Region } from './outer';
import { save } from './progress';

export const REP_TIERS = [
  { at: 0, name: '陌生' },
  { at: 60, name: '友善' },
  { at: 180, name: '敬重' },
  { at: 400, name: '崇敬' },
  { at: 800, name: '传奇' },
];
export const LANDS: Region[] = ['north', 'west', 'south', 'east'];
/** the name each land gives you at 崇敬 */
export const REP_TITLE: Record<Region, string> = { north: '草原的安达', west: '沙海知交', south: '苗岭贵客', east: '东海船老大' };
/** what a tier takes off that land's prices */
export const REP_OFF = [0, 0.05, 0.1, 0.15, 0.2];

const R = (P: Progress) => ((P as any).rep ??= {}) as Record<Region, number>;
export const rep = (P: Progress, land: Region) => R(P)[land] ?? 0;
export function repTier(P: Progress, land: Region) {
  const v = rep(P, land);
  let t = 0;
  REP_TIERS.forEach((x, i) => v >= x.at && (t = i));
  return t;
}
/** the next tier's mark (or null at the top) */
export const repNext = (P: Progress, land: Region) => REP_TIERS[repTier(P, land) + 1]?.at ?? null;
/** standing gained with a land (a toast when a tier is reached; the land's name for you at 崇敬) */
export function addRep(s: Sim, land: Region | null | undefined, n: number, why = '') {
  if (!land || n <= 0) return;
  const P = s.progress, before = repTier(P, land);
  R(P)[land] = rep(P, land) + n;
  const after = repTier(P, land);
  if (after > before) {
    s.toast(`${REGION_NAME[land]}声望：${REP_TIERS[after].name}${why ? '（' + why + '）' : ''}。那里的买卖便宜 ${Math.round(REP_OFF[after] * 100)}%`);
    // (play.ts addTitle, written out here: importing play would close a loop economy → mounts → rep → play → economy)
    const T = (P.titles ??= []);
    if (after >= 3 && !T.includes(REP_TITLE[land])) {
      T.push(REP_TITLE[land]);
      s.toast(`得了个名号：「${REP_TITLE[land]}」`);
      s.chron(`${REGION_NAME[land]}的人叫你「${REP_TITLE[land]}」了。`);
    }
  }
  save(P);
}
/** the discount where you stand (in one of the four lands, by your standing there) */
export function repOffHere(s: Sim) {
  const land = regionAt(s.player.pos[0], s.player.pos[2]);
  return land ? REP_OFF[repTier(s.progress, land)] : 0;
}
/** how the land's folk greet you, by your standing there */
export function repGreeting(P: Progress, land: Region): string | null {
  const t = repTier(P, land);
  const lines: Record<Region, string[]> = {
    north: ['', '是你啊，关里来的朋友。', '安达来了！快进帐喝碗奶茶。', '草原上的孩子都知道你的名字。', '你就是草原的英雄，敕勒川永远是你的家。'],
    west: ['', '又见面了，客人。', '月泉镇的商人都在说你的好话。', '驼铃一响，大家就知道是你回来了。', '沙海里的人，没有不认得你的。'],
    south: ['', '山那边的汉人，你又来了。', '寨子里的孩子会唱你的事了。', '你是我们银溪寨的贵客。', '鼓楼的鼓，是为你敲的。'],
    east: ['', '又来看海了？', '船老大们都夸你。', '妈祖娘娘保佑你，东海的恩人。', '整个东海的船都认得你的旗号。'],
  };
  return t > 0 ? lines[land][t] : null;
}
export { LANDS as REP_LANDS };
