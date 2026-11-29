import type { Sim } from './sim';
import { addTitle, done, earn } from './play';

export type VillageGame = 'market' | 'music' | 'herbs' | 'smith' | 'water';
export const VILLAGE_GAMES: Record<VillageGame, { name: string; keeper: string; reward: number }> = {
  market: { name: '市集算账', keeper: '菜农 · 老刘', reward: 38 },
  music: { name: '祠堂排谱', keeper: '教书先生 · 孟夫子', reward: 45 },
  herbs: { name: '药台配料', keeper: '僧医 · 慧明', reward: 48 },
  smith: { name: '铁砧打坯', keeper: '铁匠 · 张大锤', reward: 52 },
  water: { name: '水渠引流', keeper: '挑水的阿四', reward: 60 },
};
export const villageClaimed = (s: Sim, game: VillageGame) => s.progress.done?.['village-play:' + game] === s.clock.day;

export function rewardVillageGame(s: Sim, game: VillageGame, day: number) {
  if (day !== s.clock.day || villageClaimed(s, game)) return 0;
  const d = done(s.progress), amount = VILLAGE_GAMES[game].reward;
  d['village-play:' + game] = day;
  d['village-play-count'] = (d['village-play-count'] ?? 0) + 1;
  if (d['village-play-count'] === 12) addTitle(s, '青石百艺');
  earn(s, amount);
  return amount;
}
