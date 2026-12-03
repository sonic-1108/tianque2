// 鞋履 (owner: items, shoes that make you run faster). A fourth gear slot (jianghu.ts `boots`): cheap shoes from the
// village's sellers, boots 张大锤 makes from hides, each of the four lands' own pair sold in its town (riding faster
// on the steppe, wading without slowing by the sea, no sliding on 雪岭), the four lords' boots (won the first time each
// falls), and 神行太保靴 from 石伯 at the end of 第六章. Running speed from gear is capped (jianghu.ts SPD_CAP). A leaf:
// jianghu.ts makes them gear, economy.ts makes the sold ones wares.

export interface Shoe {
  id: string;
  name: string;
  desc: string;
  /** running speed (share) */
  spd: number;
  /** its price (at a seller, or 张大锤's fee) */
  coins: number;
  /** your level before it fits */
  lvl: number;
  /** who sells it (a folk's name); else 张大锤 makes it from `mats`, or it's a prize */
  seller?: string;
  mats?: Record<string, number>;
  /** won, not bought: a land's lord, or 石伯's gift */
  prize?: 'land' | 'quest';
  /** riding a horse faster (share) */
  ride?: number;
  /** 雪岭's snow neither slides you nor slows you */
  snow?: boolean;
  /** wading doesn't slow you */
  wade?: boolean;
  /** swimming as fast as running */
  swim?: boolean;
  def?: number;
  hp?: number;
  leech?: number;
}
export const SHOES: Shoe[] = [
  { id: 'b1', name: '草鞋', desc: '稻草编的，轻快，走烂了再买一双', spd: 0.05, coins: 12, lvl: 1, seller: '货郎 · 钱小二' },
  { id: 'b2', name: '千层底布鞋', desc: '一针一线纳的千层底，走远路不磨脚', spd: 0.08, hp: 0.03, coins: 45, lvl: 1, seller: '绣娘 · 阿秀' },
  { id: 'b3', name: '鹿皮快靴', desc: '鹿皮软底，蹬地有劲', spd: 0.13, def: 0.03, coins: 160, lvl: 12, mats: { hide: 6, iron: 2 } },
  { id: 'b4', name: '踏雪靴', desc: '底下钉着铁齿，雪地里不滑也不陷', spd: 0.12, snow: true, coins: 220, lvl: 14, seller: '雪岭 · 老参客' },
  // the four lands' own, sold in their towns
  { id: 'b5', name: '牧民马靴', desc: '敕勒川的牧民穿着它，马一夹就飞', spd: 0.12, ride: 0.3, coins: 260, lvl: 20, seller: '马贩 · 乌恩' },
  { id: 'b6', name: '驼绒沙靴', desc: '驼绒絮的里子，大漠里走一天脚不烫', spd: 0.16, hp: 0.05, coins: 320, lvl: 22, seller: '胡商 · 康萨保' },
  { id: 'b7', name: '涉水芒鞋', desc: '渔家下海穿的，蹚水跟走平地一样', spd: 0.12, wade: true, coins: 240, lvl: 20, seller: '渔老大 · 陈三伯' },
  { id: 'b8', name: '苗银铃鞋', desc: '鞋尖缀着银铃，蛊虫听见就躲', spd: 0.15, def: 0.05, coins: 300, lvl: 22, seller: '银匠' },
  // the four lords'
  { id: 'b9', name: '狼王追风靴', desc: '赫连铁穹的战靴，骑上马快四成', spd: 0.2, ride: 0.4, coins: 0, lvl: 1, prize: 'land' },
  { id: 'b10', name: '流沙踏影靴', desc: '拓跋烈的靴子，踩过的沙不留印', spd: 0.22, def: 0.05, coins: 0, lvl: 1, prize: 'land' },
  { id: 'b11', name: '缠丝蛊履', desc: '蛊母的鞋，伤敌时回三分血', spd: 0.2, leech: 0.03, coins: 0, lvl: 1, prize: 'land' },
  { id: 'b12', name: '踏浪靴', desc: '鲸王的靴子，在水里游得和岸上跑得一样快', spd: 0.2, swim: true, coins: 0, lvl: 1, prize: 'land' },
  { id: 'b13', name: '神行太保靴', desc: '石伯压箱底的，蹚水不慢，雪地不滑', spd: 0.26, wade: true, snow: true, coins: 0, lvl: 1, prize: 'quest' },
];
/** the lord whose fall gives each land's boots */
export const LAND_SHOE: Record<string, string> = { north: 'b9', west: 'b10', south: 'b11', east: 'b12' };
/** what a shoe does, in words (speed first) */
export function shoeLine(s: Shoe) {
  const bits = [`跑速 +${Math.round(s.spd * 100)}%`];
  if (s.ride) bits.push(`骑马快 ${Math.round(s.ride * 100)}%`);
  if (s.wade) bits.push('蹚水不慢');
  if (s.snow) bits.push('雪地不滑');
  if (s.swim) bits.push('水里不慢');
  if (s.def) bits.push(`受伤 -${Math.round(s.def * 100)}%`);
  if (s.hp) bits.push(`气血 +${Math.round(s.hp * 100)}%`);
  if (s.leech) bits.push(`吸血 ${Math.round(s.leech * 100)}%`);
  return bits.join('，');
}
