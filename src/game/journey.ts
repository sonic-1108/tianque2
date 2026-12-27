// 今日游历 uses the real calendar (UTC+8), independent of the accelerated world clock.
// Everything needed for a payout lives in the same save as the purse.
import { save, type Progress } from './progress';
import type { Sim } from './sim';
import type { VillageGame } from './villagePlay';

const games: VillageGame[] = ['market', 'music', 'herbs', 'smith', 'water'];
const sites = ['village', 'market', 'pl-土地庙', 'pl-张记铁铺', 'pl-杏花酒肆'];
export const JOURNEY_PAY = 60;

/** Safe for the HUD to call even before a character has a journey record. */
export function journeyToday(p: Progress, now = Date.now()) {
  const old = p.journey;
  // Moving the clock backwards must not make a previously paid day available again.
  const day = Math.max(old?.day ?? 0, Math.floor((now + 8 * 3600000) / 86400000));
  const today = old?.day === day ? old : undefined;
  const played = !!today?.played, photographed = !!today?.photographed;
  const kills = today?.kills ?? 0, story = !!today?.story;
  const fought = story || kills >= 3;
  const count = Number(played) + Number(photographed) + Number(fought);
  return {
    day, count, paid: count >= 2, days: old?.days ?? 0,
    game: games[day % games.length], site: sites[(day * 2 + Math.floor(day / games.length)) % sites.length],
    played, photographed, kills, story, fought,
  };
}

type Visit = { game: VillageGame } | { photo: string } | 'kill' | 'story';
export function journeyVisit(s: Sim, visit: Visit, now = Date.now()) {
  const p = s.progress, prev = journeyToday(p, now);
  const { day, days, played, photographed, kills, story } = prev;
  const next = { day, days, played, photographed, kills, story };
  if (visit === 'kill' || visit === 'story') {
    if (prev.fought) return;
    if (visit === 'kill') next.kills++;
    else next.story = true;
  } else if ('game' in visit) {
    if (played || visit.game !== prev.game) return;
    next.played = true;
  } else {
    if (photographed || visit.photo !== prev.site) return;
    next.photographed = true;
  }
  p.journey = next;
  const today = journeyToday(p, now);
  if (!prev.paid && today.paid) {
    next.days++;
    p.coins = (p.coins ?? 0) + JOURNEY_PAY;
    s.toast(`今日游历达成 · 铜钱 +${JOURNEY_PAY} 文`);
    s.chron(`今日游历得了 ${JOURNEY_PAY} 文盘缠，累计游历 ${next.days} 天。`);
  } else if (!today.paid && prev.count < today.count) {
    s.toast('今日游历 · 已成一项，按 J 选下一站');
  }
  // Sim.kill and Sim.turnInQuest already save at the end of the same action.
  if (typeof visit === 'object') save(p);
}
