import type { Sim } from './sim';
import { addTitle, bag, done, earn } from './play';

export type FairGame = 'ice' | 'bow' | 'pack' | 'order';
export const FAIR_GAMES: { id: FairGame; name: string; reward: number }[] = [
  { id: 'ice', name: '冰面寻路', reward: 55 },
  { id: 'bow', name: '风中射靶', reward: 65 },
  { id: 'pack', name: '雪行配重', reward: 45 },
  { id: 'order', name: '巡山委托', reward: 85 },
];

const ICE_MAPS = [
  ['S...#', '..#..', '.#..#', '...x.', '..G..'],
  ['S..#.', '.#...', '...#x', '#....', 'G.#..'],
  ['S..#.', '..x..', '.#..#', '.....', '...G.'],
];
const OPEN_MAPS = [
  ['S...#', '..#..', '.#..#', '...x.', 'G....'],
  ['S..#.', '.#...', '...#x', '.....', 'G.#..'],
  ['S..#.', '..x..', '.#..#', '.....', 'G....'],
];
const PACKS = [
  { name: '寒夜守棚', max: 9, warm: 5, supply: 3, safety: 2 },
  { name: '风口巡线', max: 8, warm: 4, supply: 2, safety: 4 },
  { name: '冰湖测路', max: 8, warm: 3, supply: 4, safety: 2 },
];
export const PACK_ITEMS = [
  { name: '羊毛毯', weight: 3, warm: 4, supply: 0, safety: 0 },
  { name: '干粮袋', weight: 2, warm: 0, supply: 3, safety: 0 },
  { name: '短冰镐', weight: 2, warm: 0, supply: 0, safety: 3 },
  { name: '应急包', weight: 3, warm: 1, supply: 2, safety: 2 },
  { name: '折叠暖壶', weight: 2, warm: 2, supply: 1, safety: 0 },
  { name: '麻绳', weight: 1, warm: 0, supply: 0, safety: 1 },
];
const ORDERS = [
  { name: '棚中伤药', items: { lotus: 1 }, note: '去雪岭高处采天山雪莲，备作巡山人的伤药。' },
  { name: '巡夜干粮', items: { crucian: 2, ginger: 1 }, note: '备两尾鲫鱼和一碗姜汤，送给夜巡的人。' },
  { name: '挡风皮帘', items: { hide: 2 }, note: '收两张兽皮缝成门帘，留给冰湖旁的避风棚。' },
];
const index = (day: number, size: number) => ((day % size) + size) % size;
export const packScenario = (day: number) => PACKS[index(day, PACKS.length)];
export const fieldOrder = (day: number) => ORDERS[index(day, ORDERS.length)];
export const iceBoard = (day: number, easy: boolean) => (easy ? OPEN_MAPS : ICE_MAPS)[index(day, ICE_MAPS.length)];
export const fairClaimed = (s: Sim, game: FairGame) => s.progress.done?.['snow-fair:' + game] === s.clock.day;

export function slideIce(board: string[], pos: number, dx: number, dz: number) {
  const n = board[0].length;
  let x = pos % n, z = Math.floor(pos / n);
  while (true) {
    const c = board[z + dz]?.[x + dx];
    if (!c || c === '#') return { pos: z * n + x, end: '' };
    x += dx; z += dz;
    if (c === 'x' || c === 'G') return { pos: z * n + x, end: c };
  }
}

export function packTotals(chosen: number[]) {
  return chosen.reduce((sum, i) => {
    const p = PACK_ITEMS[i];
    return { weight: sum.weight + p.weight, warm: sum.warm + p.warm, supply: sum.supply + p.supply, safety: sum.safety + p.safety };
  }, { weight: 0, warm: 0, supply: 0, safety: 0 });
}

export function packPasses(day: number, chosen: number[]) {
  const target = packScenario(day), have = packTotals(chosen);
  return have.weight <= target.max && have.warm >= target.warm && have.supply >= target.supply && have.safety >= target.safety;
}

export function bowPoint(t: number, arrow: number, day: number) {
  const wind = Math.sin(t * 2.1 + arrow + day % 4) * 14;
  return { wind, aim: 50 + Math.sin(t * (2.55 + arrow * 0.46) + arrow) * 38 };
}

export function bowScore(aim: number, wind: number) {
  const miss = Math.abs(50 - aim - wind);
  return miss <= 3 ? 10 : miss <= 8 ? 8 : miss <= 15 ? 5 : miss <= 23 ? 2 : 0;
}

export function finishFair(s: Sim, game: FairGame) {
  if (fairClaimed(s, game)) return 0;
  const d = done(s.progress), amount = FAIR_GAMES.find((g) => g.id === game)!.reward;
  d['snow-fair:' + game] = s.clock.day;
  d['snow-fair-count'] = (d['snow-fair-count'] ?? 0) + 1;
  if (d['snow-fair-count'] === 10) addTitle(s, '雪岭百戏客');
  earn(s, amount);
  return amount;
}

export function deliverFieldOrder(s: Sim) {
  if (fairClaimed(s, 'order')) return 0;
  const stock = bag(s.progress), order = fieldOrder(s.clock.day);
  const items = Object.entries(order.items) as [string, number][];
  if (items.some(([id, n]) => (stock[id] ?? 0) < n)) return 0;
  for (const [id, n] of items) stock[id] -= n;
  return finishFair(s, 'order');
}
