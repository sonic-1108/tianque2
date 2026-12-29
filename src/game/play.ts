// What you can do in the village and at court, carried out on the sim: money, buying and selling, using things,
// gifts for folk who wish for them (委托), catching a hen, picking herbs, riding the waystation horses, the notice
// boards, the drum tower, sparring with the general's guards (演武), the morning court's counsel (朝议), and the
// results of the little games (fishing, riddles, the exam, the cases, dice, pot throwing) the UI runs.
import { advanceRite,beginRite,courtSite,sites,strike } from './lanternCourt';
import { atReel, newKite, advanceKite, startStation, stations, lastStation, withinStation, bestTime, runLimit } from './skytrail';
import { bellMask, bells, hitZone, nearBell, pulse } from './falls';
import { dgDo, dgTouch } from './dungeon';
import { twDo, twTouch } from './twin';
import { bedNear, catchGu, herbNear, HERBS, lpPlaces, nestNear, pickHerb, shellsLeft, startDive } from './landplay';
import { addRep, REP_TIERS, repTier } from './rep';
import { REGION_NAME, regionAt } from './outer';
import { kitOf } from './kit';
import { chestNear, noteFish, openChest, placed } from './explore';
import type { Sim } from './sim';
import { BUYERS, CASES, DEBATES, DISHES, EXAM_RANKS, FISH, HERB_N, ITEMS, POLICY, SHOPS, WANTS, type ItemKind, type Want } from './economy';
import { fvOff } from './folkFavor';
import { DAY_S, weatherMix } from './clock';
import { okSpot } from './animals';
import { groundHeight } from './world';
import { gainXp, playerMaxHp, save, type Progress } from './progress';
import { xwOf } from './xiuwei';
import { BOARDS, DRUM, ctWorld, CT_POS } from './court';
import { FOE_KINDS } from './foes';
import { POLICY_DREAD, shiftDread, warPrice } from './conflict';
import { fullHp, giveGear, owned } from './jianghu';
import { ashore, board, boatNear, curBreed, feed, giveMount, isMine, mountBlock, sailing, shoreNear } from './mounts';
import { repOffHere } from './rep';
import { GLOW_LOTUS, LOTUS, glowLotusNow, lotusNear, pickGlowLotus, pickLotus } from './snow';
import { GATES, GATE_R, gateAt, lit } from './gates';
import { fishMats } from './forge';

export { ITEMS, SHOPS, BUYERS, WANTS };

// ---------------------------------------------------------------- the purse and the bag
export const purse = (P: Progress) => (P.coins ??= 0);
export const bag = (P: Progress) => (P.bag ??= {});
export const done = (P: Progress) => (P.done ??= {});
export const titles = (P: Progress) => (P.titles ??= []);

const FISH_ORDERS = [
  { item: 'crucian', count: 3, pay: 34 },
  { item: 'carp', count: 2, pay: 44 },
  { item: 'crucian', count: 2, pay: 25 },
];
const LETTER_RECIPIENTS = ['铁匠 · 张大锤', '酒肆掌柜 · 杏娘', '庙祝 · 慧觉'];

export function fishOrder(s: Sim) {
  return FISH_ORDERS[s.clock.day % FISH_ORDERS.length];
}

export function fillFishOrder(s: Sim) {
  const P = s.progress, D = done(P), B = bag(P);
  const order = fishOrder(s);
  if (D['fish-order-day'] === s.clock.day || (B[order.item] ?? 0) < order.count) return;
  B[order.item] -= order.count;
  D['fish-order-day'] = s.clock.day;
  D['fish-orders'] = (D['fish-orders'] ?? 0) + 1;
  if (D['fish-orders'] === 5) addTitle(s, '河鲜常客');
  earn(s, order.pay, '胖大海收下了今天的鱼鲜。');
}

export function letterRecipient(s: Sim) {
  const sent = s.progress.done?.['village-letter-start'];
  return sent === undefined ? undefined : LETTER_RECIPIENTS[sent % LETTER_RECIPIENTS.length];
}

export function takeVillageLetter(s: Sim) {
  const D = done(s.progress);
  if (letterRecipient(s) || D['village-letter-delivered'] === s.clock.day) return;
  D['village-letter-start'] = s.clock.day;
  s.toast(`石伯托你把信送给${letterRecipient(s)}。`);
  save(s.progress);
}

export function deliverVillageLetter(s: Sim, folk: string) {
  if (letterRecipient(s) !== folk) return;
  const D = done(s.progress);
  delete D['village-letter-start'];
  D['village-letter-delivered'] = s.clock.day;
  D['village-letters'] = (D['village-letters'] ?? 0) + 1;
  if (D['village-letters'] === 5) addTitle(s, '青石信使');
  earn(s, 22, `${folk}收到了石伯的信。`);
}

export function earn(s: Sim, n: number, why?: string) {
  const P = s.progress;
  if (n > 0) n = Math.round(n * (1 + xwOf(P).coin) * (done(P).incense === s.clock.day ? 1.15 : 1)); // 修为 · 机缘; 土地庙's incense today
  P.coins = purse(P) + n;
  if (n > 0) s.text(s.player, `铜钱 +${n}`, '#ffd36a');
  if (why) s.toast(why);
  save(P);
}
export function addTitle(s: Sim, t: string) {
  const T = titles(s.progress);
  if (T.includes(t)) return;
  T.push(t);
  s.toast(`得了个名号：「${t}」`);
  s.chron(`江湖上有人叫你「${t}」了。`);
}
export function giveXp(s: Sim, n: number) {
  const P = s.progress, p = s.player;
  s.text(p, `经验 +${n}`, '#a5f3fc');
  if (gainXp(P, n) > 0) {
    p.level = P.level;
    p.maxHp = fullHp(P); // no free refill on a level
    s.toast(`升级！${P.level} 级 · 按 K 加点`);
  }
}

/** the court's counsel now standing (three days), and what it does to prices, bandits and horses */
export const policyNow = (s: Sim) => (s.policy && s.policy.until > s.worldT ? POLICY[s.policy.id] : null);
export const priceOf = (s: Sim, id: string, seller?: string) => {
  const base = ITEMS[id].price;
  // 声望 in the land and 好感 with the seller don't add up: the better one counts
  const k = (policyNow(s)?.price ?? 1) * warPrice(s) * (1 - Math.max(repOffHere(s), fvOff(s.progress, seller)));
  return Math.max(1, Math.round(base * k));
};

/** buys one: food is eaten on the spot, a service done, the rest goes in the bag (a tool only once) */
export function buy(s: Sim, id: string, seller?: string): boolean {
  const P = s.progress, it = ITEMS[id], cost = priceOf(s, id, seller);
  if ((it.kind === 'tool' && (bag(P)[id] ?? 0) > 0) || (it.kind === 'gear' && owned(P).includes(id))) {
    s.toast(`你已经有${it.name}了`);
    return false;
  }
  if (id === 'mooncake' && s.clock.festival?.name !== '中秋') return false;
  if (it.rep && repTier(P, it.rep[0]) < it.rep[1]) {
    s.toast(`${it.name}只卖给${REGION_NAME[it.rep[0]]}的朋友：要${REGION_NAME[it.rep[0]]}声望「${REP_TIERS[it.rep[1]].name}」（现在是「${REP_TIERS[repTier(P, it.rep[0])].name}」）`);
    return false;
  }
  if (it.kind === 'mount') {
    const why = mountBlock(s, id);
    if (why) {
      s.toast(why);
      return false;
    }
  }
  if (purse(P) < cost) {
    s.toast(`铜钱不够：${it.name}要 ${cost} 文，你只有 ${purse(P)} 文`);
    return false;
  }
  P.coins = purse(P) - cost;
  // trading in a land: a little standing, a few times a day
  {
    const land = regionAt(s.player.pos[0], s.player.pos[2]);
    const D = (P.done ??= {}) as Record<string, number>;
    const k = 'repbuy:' + land + ':' + s.clock.day;
    if (land && (D[k] ?? 0) < 5) {
      D[k] = (D[k] ?? 0) + 1;
      addRep(s, land, 1);
    }
  }
  if (it.kind === 'gear') giveGear(s, id, '买了一双鞋');
  else if (it.kind === 'mount') giveMount(s, id);
  else if (it.kind === 'service') {
    s.buffs.dmg = 180;
    s.toast('屠铁塔把你的兵器磨得雪亮：三分钟内伤害提高一成半');
  } else {
    // food too goes in the bag now (owner: life comes back only from what you carry, healers and moves): eat it when you need it
    bag(P)[id] = (bag(P)[id] ?? 0) + 1;
    s.toast(it.kind === 'tool' ? `买了${it.name}。${it.desc}` : it.kind === 'food' ? `买了${it.name}，包好放进包袱（B 打开，饿了伤了再吃）` : `买了${it.name}，放进包袱（B 打开）`);
  }
  save(P);
  return true;
}
/** what each food gives back, of your full life */
const FOOD_HEAL: Record<string, number> = { noodle: 0.6, mooncake: 1, feast: 1, tofu: 0.3, tea: 0.2, ginger: 0.2 };
function eat(s: Sim, id: string) {
  const it = ITEMS[id], p = s.player;
  const dish = DISHES.find((d) => d.id === id);
  if (dish) {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * dish.heal);
    if (dish.buff) s.buffs[dish.buff.k] = Math.max(s.buffs[dish.buff.k], dish.buff.t);
    if (dish.warm) {
      s.snow.warmUntil = s.worldT + dish.warm;
      s.snow.cold = 0;
    }
    s.toast(`吃了${it.name}。${dish.desc}`);
    return;
  }
  if (id === 'feast') s.buffs.regen = 180;
  if (id === 'ginger') {
    s.snow.warmUntil = s.worldT + 240;
    s.snow.cold = Math.max(0, s.snow.cold - 40);
  }
  p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (FOOD_HEAL[id] ?? 0.2));
  if (id === 'ginger') s.toast('一碗滚烫的姜汤下肚，从喉咙暖到脚底：好一阵子不怕冷。');
  else s.toast(id === 'tea' ? `喝了一壶${it.name}。说书先生正讲到：${TEA_TALES[Math.floor(Math.random() * TEA_TALES.length)]}` : `吃了${it.name}，浑身暖和。`);
}
const TEA_TALES = [
  '“那守阙人一剑西来，七家的旗子齐齐倒了一半……”',
  '“话说天阙的钟，九九八十一斤铜，敲一下，七家的人隔着三座山都听得见……”',
  '“那伪帝萧承乾，本是七家的外甥，从小在天阙长大……”',
  '“雪夜里有人把一个襁褓放在青石村口，襁褓里裹着一柄断剑……”',
];
/** uses one from the bag (what can be used) */
export function use(s: Sim, id: string): boolean {
  const P = s.progress, B = bag(P), p = s.player;
  if (!(B[id] > 0)) return false;
  (s as any).healAt = s.time; // a boss watching sees you reach for it (bossmind.ts 断药)
  switch (id) {
    case 'peach':
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15);
      s.toast('咬了一口鲜桃，甜。');
      break;
    case 'tanghulu':
      s.buffs.speed = 90;
      s.toast('又酸又甜！脚下生风，跑得快了一阵。');
      break;
    case 'fodder':
    case 'beancake':
      if (!feed(s, id)) return false;
      break;
    case 'haste':
      s.buffs.haste = 60;
      s.toast('神行符往腿上一贴，两腿生风：一分钟里跑得快四成。');
      break;
    case 'kumis':
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.4);
      s.buffs.dmg = Math.max(s.buffs.dmg, 120);
      s.toast('一大口马奶酒，酸里带甜，浑身热起来：两分钟里出手更重。');
      break;
    case 'grapewine':
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.6);
      s.buffs.regen = Math.max(s.buffs.regen, 60);
      s.toast('葡萄美酒夜光杯。气血回上来了。');
      break;
    case 'antidote': {
      const K = kitOf(p);
      (K as any).dots = ((K as any).dots ?? []).filter((d: any) => d.kind !== 'poison');
      s.buffs.zhang = 300;
      s.toast('解瘴丹一入口，苦得皱眉：身上的毒解了，五分钟里不怕瘴气。');
      break;
    }
    case 'wolfteeth':
      (s as any).wolfT = 600;
      s.toast('狼牙符挂上脖子：十分钟里少受一成伤。');
      break;
    case 'wine':
      s.buffs.regen = 60;
      s.toast('一口杏花酿下肚，气血慢慢回上来了。');
      break;
    case 'plaster':
      p.hp = p.maxHp;
      s.toast('敷上金疮药，伤口不疼了。');
      break;
    case 'book':
      giveXp(s, 60 + P.level * 12);
      s.toast('读完《江湖杂记》，长了见识。');
      break;
    case 'glowlotus': {
      const D = (P.done ??= {}) as Record<string, number>;
      D.glowMax = Math.min(5, (D.glowMax ?? 0) + 1);
      p.maxHp = fullHp(P);
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.6);
      s.snow.cold = 0;
      s.toast(D.glowMax < 5 ? `夜光雪莲化成一股凉气走遍全身：气血上限多了三分（${D.glowMax} / 5）` : '夜光雪莲化成一股凉气：气血回了不少，可上限已经长到头了。');
      break;
    }
    default:
      if (ITEMS[id]?.kind === 'food') {
        eat(s, id);
        break;
      }
      return false;
  }
  B[id]--;
  save(P);
  return true;
}
export const usable = (id: string) => ['peach', 'tanghulu', 'haste', 'fodder', 'beancake', 'wine', 'plaster', 'book', 'glowlotus', 'kumis', 'grapewine', 'antidote', 'wolfteeth'].includes(id) || ITEMS[id]?.kind === 'food';
/** sells everything of these kinds in the bag to a buyer (at half price) */
export function sell(s: Sim, kinds: ItemKind[]): number {
  const P = s.progress, B = bag(P);
  let got = 0, n = 0;
  for (const [id, k] of Object.entries(B) as [string, number][]) {
    const it = ITEMS[id];
    if (!it || !kinds.includes(it.kind) || !(k > 0) || id === 'hen') continue;
    got += Math.max(1, Math.round(it.price * 0.5)) * k;
    n += k;
    B[id] = 0;
  }
  if (n) earn(s, got, `卖了 ${n} 样，得 ${got} 文`);
  return got;
}
export const wantOf = (s: Sim, folk: string): Want | null => WANTS.find((w) => w.folk === folk && !done(s.progress)['want:' + folk]) ?? null;
/** gives a folk what they wished for */
export function give(s: Sim, w: Want): boolean {
  const P = s.progress, B = bag(P);
  if (!(B[w.item] > 0)) return false;
  B[w.item]--;
  done(P)['want:' + w.folk] = 1;
  earn(s, w.coins);
  giveXp(s, w.xp);
  s.chron(`你帮${w.folk}办成了一件事。`, `听说你帮了${w.folk.split(' · ').pop()}的忙，好人呐。`);
  if (w.title) addTitle(s, w.title);
  // the hen goes back to the flock
  if (w.item === 'hen') {
    const h = s.animals.find((a) => a.kind === 'hen' && (a as any).caught);
    if (h) {
      (h as any).caught = false;
      h.x = -14;
      h.z = 14;
      h.home = [h.x, h.z];
    }
  }
  save(P);
  return true;
}

// ---------------------------------------------------------------- things to touch on the map
export interface Herb {
  x: number;
  z: number;
  /** world time it grows back */
  back: number;
}
export function makeHerbs(): Herb[] {
  const out: Herb[] = [];
  for (let k = 0; out.length < HERB_N && k < 400; k++) {
    const a = ((k * 137.5) % 360) * (Math.PI / 180), r = 90 + ((k * 53) % 260);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (okSpot(x, z) && !out.some((h) => Math.hypot(h.x - x, h.z - z) < 40)) out.push({ x, z, back: 0 });
  }
  return out;
}
export { BOARDS, DRUM };

export type Touch = { kind: 'hen' | 'herb' | 'horse' | 'board' | 'drum' | 'dismount' | 'deed' | 'bed' | 'rack' | 'firefly' | 'hunt' | 'lotus' | 'glow' | 'gate' | 'boat' | 'ashore' | 'chest' | 'lherb' | 'gunest' | 'pearlbed' | 'dglever' | 'dgcrank' | 'dgfire' | 'dgchest' | 'dgexit' | 'furn' | 'twmirror' | 'twwinch' | 'twcore' | 'twchest' | 'twexit' | 'bell' | 'rite' | 'hansi' | 'falls' | 'courier' | 'kite' | 'riteTrial'; id: number; label: string };
export function fallsTouch(s: Sim): Touch | null {
  const site = courtSite(s);
  if (site >= 0 && !sailing(s)) {
    const p = sites[site];
    return {
      kind: 'riteTrial',
      id: site,
      label: p.name + ' · ' + (s.riteTrial ? ['击鼓', '锁定星环', '退出踏阵'][site] : p.action),
    };
  }
  if (atReel(s) && !s.game && s.dialog < 0)
    return { kind: 'kite', id: 0, label: s.kite ? (s.kite.pull ? '放线' : '收线') : '云渡阁 · 放燕子纸鸢' };
  const id = startStation(s);
  if (id >= 0 && !sailing(s)) {
    const best = bestTime(s, id === 0 ? 1 : -1);
    return {
      kind: 'courier',
      id,
      label: s.lightRun
        ? '收回灯火 · 结束送灯'
        : '云渡送灯 · 跑向' +
          stations[lastStation - id].name +
          (best ? ' · 最快 ' + (best / 10).toFixed(1) + ' 秒' : ' · 限时 ' + runLimit + ' 秒'),
    };
  }
  const bell = nearBell(s);
  if (bell < 0 || s.riding >= 0 || sailing(s) || s.player.hp <= 0) return null;
  return {
    kind: 'falls',
    id: bell,
    label: bells[bell].name + (bellMask(s) & (1 << bell) ? ' · 再听钟声' : ' · 光点进入金区时敲钟'),
  };
}

/** what's within reach to do something with (when nobody is there to talk to and no door) */
export function touchable(s: Sim): Touch | null {
  const p = s.player.pos;
  if (s.riding >= 0) return { kind: 'dismount', id: s.riding, label: s.animals[s.riding]?.kind === 'camel' ? '下骆驼' : '下马' };
  if (sailing(s)) {
    // over a pearl bed: dive from the boat
    const pb = bedNear(s);
    if (pb && !shoreNear(s)) return { kind: 'pearlbed', id: lpPlaces().beds.indexOf(pb), label: `潜水采珠（今天还剩 ${Math.max(0, shellsLeft(s, pb))} 只蚌）` };
    return { kind: 'ashore', id: 0, label: shoreNear(s) ? '上岸' : '划近岸边才能上岸' };
  }
  // 天工阙: the mirror, the winch, the core, the chest, the lift out
  const tw0 = twTouch(s);
  if (tw0) return { kind: tw0.kind, id: tw0.id, label: tw0.label };
  // 副本: levers, cranks, braziers, the chest, the rope out
  const dt0 = dgTouch(s);
  if (dt0) return { kind: dt0.kind, id: dt0.id, label: dt0.label };
  // 首领巢穴's things to call the boss out with (lairPlay.ts, installed on the sim)
  if (s.indoor >= 0) {
    const hs = (s as any).hsTouch?.(s); // 寒寺 (hansi.ts)
    if (hs) return { kind: 'hansi', id: hs.id, label: hs.label };
    const rt = (s as any).riteTouch?.(s);
    return rt ? { kind: 'rite', id: rt.id, label: rt.label } : null;
  }
  const bell = fallsTouch(s);
  if (bell) return bell;
  let best: Touch | null = null, bd = 9;
  const offer = (t: Touch, d: number, r: number) => {
    if (d < r && d < bd) {
      bd = d;
      best = t;
    }
  };
  for (const a of s.animals) {
    if ((a as any).caught) continue;
    const d = Math.hypot(a.x - p[0], a.z - p[2]);
    if (a.kind === 'hen') offer({ kind: 'hen', id: a.id, label: '抓鸡' }, d, 1.7);
    if ((a as any).away) continue;
    if (a.kind === 'horse') offer({ kind: 'horse', id: a.id, label: isMine(a) ? `骑上${curBreed(s.progress)?.name ?? '马'}` : '骑马' }, d, 2.4);
    if (a.kind === 'camel' && isMine(a)) offer({ kind: 'horse', id: a.id, label: `骑上${curBreed(s.progress)?.name ?? '骆驼'}` }, d, 2.8);
  }
  if (boatNear(s)) offer({ kind: 'boat', id: 0, label: '上船' }, 2, 9);
  // 四方玩法: herbs and gu nests in 南疆, pearl beds in 东海
  const lh = herbNear(s);
  if (lh) offer({ kind: 'lherb', id: lpPlaces().herbs.indexOf(lh), label: `采${HERBS[lh.kind]}` }, Math.hypot(lh.x - p[0], lh.z - p[2]), 2.4);
  const gn = nestNear(s);
  if (gn) offer({ kind: 'gunest', id: lpPlaces().nests.indexOf(gn), label: '捉蛊' }, Math.hypot(gn.x - p[0], gn.z - p[2]), 2.4);
  const pb = bedNear(s);
  if (pb) offer({ kind: 'pearlbed', id: lpPlaces().beds.indexOf(pb), label: `潜水采珠（今天还剩 ${Math.max(0, shellsLeft(s, pb))} 只蚌）` }, 0.5, 9);
  // 探索: a hidden chest
  const ch = chestNear(s);
  if (ch) offer({ kind: 'chest', id: placed().chests.indexOf(ch), label: '打开箱子' }, Math.hypot(ch.x - p[0], ch.z - p[2]), 2.4);
  s.herbs.forEach((h, i) => h.back <= s.worldT && offer({ kind: 'herb', id: i, label: '采血参' }, Math.hypot(h.x - p[0], h.z - p[2]), 1.8));
  BOARDS.forEach(([x, z], i) => offer({ kind: 'board', id: i, label: '看告示' }, Math.hypot(x - p[0], z - p[2]), 2.6));
  offer({ kind: 'drum', id: 0, label: '擂鼓' }, Math.hypot(DRUM[0] - p[0], DRUM[1] - p[2]), 3.2);
  // 雪岭's lotus, and the gate you stand on
  const lo = lotusNear(s);
  if (lo >= 0) offer({ kind: 'lotus', id: lo, label: '采雪莲' }, Math.hypot(LOTUS[lo][0] - p[0], LOTUS[lo][1] - p[2]), 2.2);
  const gl = glowLotusNow(s);
  if (gl >= 0) offer({ kind: 'glow', id: gl, label: '摘夜光雪莲' }, Math.hypot(GLOW_LOTUS[gl][0] - p[0], GLOW_LOTUS[gl][1] - p[2]), 2.6);
  // 雪岭之巅's 寒钟 (hanzhong.ts, installed on the sim)
  const bt = (s as any).hzTouch?.(s);
  if (bt) offer({ kind: 'bell', id: 0, label: bt.label }, bt.d, 2.8);
  const g = gateAt(s);
  if (g) offer({ kind: 'gate', id: GATES.indexOf(g), label: lit(s, g) ? '传送阵' : '传送阵（未亮）' }, Math.hypot(g.x - p[0], g.z - p[2]) * 0.5, GATE_R + 0.6);
  return best;
}
export function doTouch(s: Sim, t: Touch) {
  const P = s.progress, B = bag(P), p = s.player;
  switch (t.kind) {
    case 'riteTrial': {
      if (t.id < 0 || t.id !== courtSite(s) || sailing(s)) return;
      if (!s.riteTrial) s.riteTrial = beginRite(t.id);
      else if (s.riteTrial.site === t.id) {
        if (t.id === 2) s.riteTrial = null;
        else if (strike(s.riteTrial)) s.vfx('sound', t.id === 0 ? 'courtDrum' : 'chime');
      }
      return;
    }
    case 'kite': {
      if (!atReel(s) || s.game || s.dialog >= 0) return;
      if (s.kite) s.kite.pull = !s.kite.pull;
      else s.kite = newKite();
      return;
    }
    case 'courier': {
      if (startStation(s) !== t.id || t.id < 0 || sailing(s)) return;
      if (s.lightRun) {
        s.lightRun = null;
        return s.toast('已收灯，随时可以再出发。');
      }
      const dir = t.id === 0 ? 1 : -1;
      s.lightRun = { dir, start: s.time, next: t.id + dir };
      s.toast('沿山路依次穿过金灯，过桥后下山交灯。');
      s.vfx('sound', 'chime');
      return;
    }
    case 'falls': {
      if (t.id !== nearBell(s) || t.id<0 || fallsTouch(s)?.kind!=='falls') return;
      const mask = bellMask(s), bit = 1 << t.id;
      if (mask & bit) return s.vfx('sound', 'templeBell');
      if (Math.abs(pulse(s, t.id) - .5) > hitZone) return s.toast('没对准钟心，再等一拍。');
      const D = done(P);
      D.fallsMask = mask | bit;
      D.fallsDay = s.clock.day;
      s.vfx('sound', 'templeBell');
      if (D.fallsMask === 7) {
        const first = !D.fallsCleared;
        D.fallsCleared = (D.fallsCleared ?? 0) + 1;
        if (first) addTitle(s, '听瀑客');
        earn(s, first ? 90 : 28, '三钟齐鸣，潭上浮灯。明日可再来。');
      } else {
        s.toast(bells[t.id].name + '钟已响。小地图上金色的是未敲的钟。');
        save(P);
      }
      return;
    }
    case 'hen': {
      if (B.hen > 0) return s.toast('你怀里已经抱着一只鸡了');
      const a = s.animals[t.id];
      (a as any).caught = true;
      B.hen = 1;
      s.toast('逮住了！咯咯咯……（交给王婆婆）');
      save(P);
      return;
    }
    case 'herb': {
      s.herbs[t.id].back = s.worldT + DAY_S;
      B.herb = (B.herb ?? 0) + 1;
      s.toast('采到一株血参，红得发亮。');
      save(P);
      return;
    }
    case 'horse': {
      const a = s.animals[t.id];
      s.riding = a.id;
      (a as any).ridden = true;
      a.state = 'graze';
      p.pos = [a.x, groundHeight(a.x, a.z), a.z];
      s.toast(isMine(a) ? `骑上了${curBreed(P)?.name}。F 下来（骑着不能出招）` : '骑上了驿马。跑起来快多了，F 下马（骑马时不能出招）');
      return;
    }
    case 'boat':
      board(s);
      return;
    case 'chest':
      openChest(s, placed().chests[t.id]);
      return;
    case 'lherb':
      pickHerb(s, lpPlaces().herbs[t.id]);
      return;
    case 'gunest':
      catchGu(s, lpPlaces().nests[t.id]);
      return;
    case 'pearlbed':
      startDive(s, lpPlaces().beds[t.id]);
      return;
    case 'twmirror':
    case 'twwinch':
    case 'twcore':
    case 'twchest':
    case 'twexit':
      twDo(s, { ...t, kind: t.kind, d: 0 });
      return;
    case 'dglever':
    case 'dgcrank':
    case 'dgfire':
    case 'dgchest':
    case 'dgexit':
      dgDo(s, { ...t, kind: t.kind, d: 0 });
      return;
    case 'ashore':
      ashore(s);
      return;
    case 'dismount': {
      const a = s.animals[s.riding];
      s.riding = -1;
      (a as any).ridden = false;
      a.speed = 0;
      a.home = [a.x, a.z];
      p.pos = [a.x + Math.cos(a.yaw) * 1.4, groundHeight(a.x, a.z), a.z - Math.sin(a.yaw) * 1.4];
      s.toast(isMine(a) ? `下来了。${curBreed(P)?.name}在这儿等你（走远了它会自己回家，X 吹哨再叫）` : '下了马。驿马会在原地等你。');
      return;
    }
    case 'board':
      s.game = { kind: 'board', court: t.id === 1 };
      return;
    case 'glow':
      pickGlowLotus(s);
      save(P);
      return;
    case 'lotus':
      pickLotus(s, t.id);
      save(P);
      return;
    case 'bell':
      (s as any).hzRing?.(s);
      return;
    case 'hansi':
      (s as any).hsDo?.(s, t.id);
      return;
    case 'rite':
      (s as any).riteDo?.(s, t.id);
      save(P);
      return;
    case 'gate':
      s.game = { kind: 'gates', from: GATES[t.id].id };
      return;
    case 'drum':
      s.shake(0.35, DRUM[0], DRUM[1]);
      s.say(DRUM[0], groundHeight(DRUM[0], DRUM[1]) + 4.5, DRUM[1], '咚！咚！咚！');
      if (done(P).drum !== s.clock.day) {
        done(P).drum = s.clock.day;
        s.chron('你在永安城擂响了鼓楼的大鼓，满城的人都抬头看。');
      }
      return;
  }
}

// ---------------------------------------------------------------- the little games' results
export function catchFish(c: { season: number; night: boolean; rain: boolean }): string {
  const list = FISH.filter(([, , when]) => when(c));
  let sum = 0;
  for (const [, w] of list) sum += w;
  let r = Math.random() * sum;
  for (const [id, w] of list) if ((r -= w) <= 0) return id;
  return 'crucian';
}
export function fishNow(s: Sim) {
  return { season: s.clock.season, night: s.clock.night, rain: weatherMix(s.weather, 'rain') + weatherMix(s.weather, 'storm') > 0.4 };
}
export function landFish(s: Sim, id: string) {
  const B = bag(s.progress);
  B[id] = (B[id] ?? 0) + 1;
  fishMats(s, id);
  noteFish(s, id);
  if (id === 'goldcarp') s.chron('你在雨夜里钓起了一尾金鲤。', '听说有人钓到了金鲤！河神要显灵了。');
  save(s.progress);
}
export function riddleDone(s: Sim, right: number) {
  done(s.progress).riddle = s.clock.day;
  if (right) earn(s, right * 6, `猜中 ${right} 个灯谜，得 ${right * 6} 文`);
  if (right >= 5) addTitle(s, '灯谜状元');
}
export function examDone(s: Sim, right: number) {
  const D = done(s.progress);
  D.exam = s.clock.year;
  const rank = EXAM_RANKS[Math.min(right, EXAM_RANKS.length - 1)];
  const coins = [0, 0, 20, 40, 80, 120, 200][Math.min(right, 6)];
  if (coins) earn(s, coins);
  s.chron(right >= 2 ? `你在永安城应试，中了${rank}。` : '你在永安城应试，落第了。', right >= 4 ? `听说今年的${rank}是青石村出去的，了不得！` : undefined);
  if (right >= 4) addTitle(s, rank);
  return rank;
}
export function caseDone(s: Sim, idx: number, right: boolean) {
  if (!right) {
    s.toast('判错了，真凶逍遥法外。（明天还可以再审）');
    done(s.progress)['casefail'] = s.clock.day;
    return;
  }
  done(s.progress)['case:' + idx] = 1;
  earn(s, 60);
  giveXp(s, 100);
  s.chron(`你断明了「${CASES[idx].title}」。`, `听说你在永安城断了「${CASES[idx].title}」，比青天大老爷还青天！`);
  if (CASES.every((_, i) => done(s.progress)['case:' + i])) addTitle(s, '铁面神断');
  save(s.progress);
}
export const nextCase = (s: Sim) => CASES.findIndex((_, i) => !done(s.progress)['case:' + i]);
/** the morning court: what's asked today */
export const debateToday = (s: Sim) => DEBATES[s.clock.day % DEBATES.length];
export function debateDone(s: Sim, k: number) {
  const d = debateToday(s), o = d.options[k];
  done(s.progress).debate = s.clock.day;
  s.policy = { id: o.policy, until: s.worldT + DAY_S * 3 };
  shiftDread(s, POLICY_DREAD[o.policy] ?? 0);
  s.chron(`朝议：${o.say}。${o.note}`, o.note);
  s.toast(o.note);
  if (o.coins) earn(s, o.coins, `户部赏你 ${o.coins} 文`);
  giveXp(s, 50);
  save(s.progress);
}
export function diceRoll(s: Sim, bet: number, big: boolean) {
  const d = [1, 2, 3].map(() => 1 + Math.floor(Math.random() * 6));
  const sum = d[0] + d[1] + d[2];
  const triple = d[0] === d[1] && d[1] === d[2];
  const win = !triple && (big ? sum >= 11 : sum <= 10);
  s.progress.coins = purse(s.progress) + (win ? bet : -bet);
  save(s.progress);
  return { d, sum, triple, win };
}
export function touhuDone(s: Sim, hits: number) {
  const coins = [0, 0, 0, 15, 30, 80][hits];
  if (coins) earn(s, coins, `投壶中了 ${hits} 支，赏 ${coins} 文`);
  if (hits === 5) addTitle(s, '投壶圣手');
}

// ---------------------------------------------------------------- 演武: the general's guards spar with you
export function startSpar(s: Sim) {
  if (s.spar) return;
  s.spar = { wave: 0, t: 1.5, ids: [] };
  s.toast('霍铮：“演武三阵！点到为止，撑不住就认输（气血见底自动认输）。”');
}
const SPAR_AT = (k: number) => ctWorld(-14 + (k % 3) * 6, 32 + Math.floor(k / 3) * 4);
export function stepSpar(s: Sim, dt: number) {
  const sp = s.spar;
  if (!sp) return;
  const p = s.player;
  const kind = FOE_KINDS.find((k) => k.model === 'guard.glb') ?? FOE_KINDS[0];
  const alive = sp.ids.filter((id) => s.fighters[id].hp > 0);
  // lose: you're nearly down, or you walked off
  if (p.hp < p.maxHp * 0.15 || Math.hypot(p.pos[0] - CT_POS[0], p.pos[2] - CT_POS[1]) > 110) {
    for (const id of alive) s.fighters[id].hp = 0;
    s.toast('霍铮：“好了，到此为止。回去再练练。”');
    s.spar = null;
    return;
  }
  if (alive.length) return;
  sp.t -= dt;
  if (sp.t > 0) return;
  if (sp.wave === 3) {
    s.spar = null;
    earn(s, 60, '演武三阵全胜！霍铮赏你 60 文');
    giveXp(s, 150);
    s.chron('你在永安城演武场连胜三阵。', '听说你在演武场把禁军打得落花流水，霍将军都夸你。');
    addTitle(s, '演武魁首');
    return;
  }
  const n = [1, 2, 2][sp.wave];
  const lvl = Math.max(1, s.progress.level - 1 + sp.wave);
  sp.ids = [];
  for (let k = 0; k < n; k++) {
    const [x, z] = SPAR_AT(k);
    const f = s.sparrer(k, kind, sp.wave === 2 ? '禁军教头' : '陪练禁军', lvl + (sp.wave === 2 ? 2 : 0), x, z);
    sp.ids.push(f.id);
  }
  sp.wave++;
  sp.t = 2;
  s.toast(`第${['一', '二', '三'][sp.wave - 1]}阵！`);
}

// The stopwatch belongs to the current excursion. Only completed records persist.
export function stepLightRun(s: Sim, dt: number) {
  const rite = s.riteTrial;
  if (rite) {
    if (courtSite(s) !== rite.site || sailing(s)) s.riteTrial = null;
    else {
      const before = rite.hits;
      const result = advanceRite(rite, dt, s.player.pos[0], s.player.pos[2]);
      if (rite.hits > before) s.vfx('sound', 'chime');
      if (result !== 'playing') s.riteTrial = null;
      if (result === 'lost') s.toast('再来一次吧，回到' + sites[rite.site].name + '中央按 F。');
      if (result === 'won') {
        const d = done(s.progress),
          key = 'courtPaid' + rite.site;
        const paid = d[key] === s.clock.day;
        d[key] = s.clock.day;
        d.courtSeals = (d.courtSeals ?? 0) | (1 << rite.site);
        const all = d.courtSeals === 7;
        if (all) {
          s.finaleAt = s.time;
          addTitle(s, '九霄燃灯使');
        }
        const msg =
          sites[rite.site].name +
          '已点亮 · ' +
          (all ? '抬头看，凤舞九霄！' : '下一站 ' + sites.find((_, i) => !(d.courtSeals! & (1 << i)))!.name);
        if (!paid) earn(s, 45, msg);
        else {
          save(s.progress);
          s.toast(msg);
        }
      }
    }
  }
  if (s.kite) {
    if (!atReel(s)) s.kite = null;
    else {
      const result = advanceKite(s.kite, dt);
      if (result === 'won') {
        const D = done(s.progress);
        if (!D.kiteFlights) addTitle(s, '借风客');
        D.kiteFlights = (D.kiteFlights ?? 0) + 1;
        s.vfx('sound', 'chime');
        s.toast('纸燕乘风而起，留在云渡阁上空。');
        save(s.progress);
      }
      if (result === 'lost') s.toast(s.kite.tension <= 0 ? '线松了，按 F 再试。' : '线太紧了，按 F 再试。');
      if (result !== 'flying') s.kite = null;
    }
  }

  const run = s.lightRun;
  if (!run) return;
  const elapsed = s.time - run.start;
  const [x, , z] = s.player.pos;
  if (
    s.indoor >= 0 ||
    s.player.hp <= 0 ||
    s.riding >= 0 ||
    sailing(s) ||
    elapsed > runLimit ||
    Math.hypot(x + 160, z - 240) > 155
  ) {
    s.lightRun = null;
    s.toast(elapsed > runLimit ? '时辰已过。两座山驿都能重新出发。' : '送灯中断，可回到任一山驿重试。');
    return;
  }
  if (!withinStation(s, run.next)) return;
  s.vfx('sound', 'chime');
  if (run.next !== 0 && run.next !== lastStation) {
    run.next += run.dir;
    return;
  }
  s.lightRun = null;
  const D = done(s.progress),
    key = run.dir === 1 ? 'cloudEast' : 'cloudWest',
    record = Math.max(1, Math.round(elapsed * 10));
  const pb = !D[key] || D[key] > record;
  if (pb) D[key] = record;
  const first = !D.cloudRuns,
    paid = D.cloudDay === s.clock.day;
  D.cloudRuns = (D.cloudRuns ?? 0) + 1;
  D.cloudDay = s.clock.day;
  if (D.cloudEast && D.cloudWest) addTitle(s, '云渡传灯人');
  const msg =
    '灯抵' +
    stations[run.next].name +
    ' · ' +
    (record / 10).toFixed(1) +
    ' 秒' +
    (pb ? ' · 新纪录' : '') +
    (D.cloudEast && D.cloudWest ? '' : ' · 反向再跑可得称号');
  if (paid) {
    save(s.progress);
    s.toast(msg);
  } else earn(s, first ? 100 : 36, msg);
}
