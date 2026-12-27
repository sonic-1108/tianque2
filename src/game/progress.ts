// The player's growth, saved in this browser (the 百业 rules): level and experience, skill points, the moves learned
// and their levels, the six on the bar, and whether you are a 散人 or a hero.
//   skill points: 3, plus 2 a level
//   a hero: its own five moves, levels 1-10 (6-10 cost 2 points each); the 4th from level 10, the ultimate from 30
//   a 散人: every house's three basic moves, levels 1-5, never an ultimate; may 转职 at level 30
import { addXw } from './xiuwei';
import { MORE_LEVELS, HEROES, HIGH_LEVEL, HeroId, LOW_SKILLS, RETIRED, TRANSFER_LEVEL, ULT_LEVEL, heroOf } from './heroes';

/** the skill bar: keys 1 to 9 and 0, then R for the ultimate */
export const BAR_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'R'];
export const BAR_N = BAR_KEYS.length;
export const BAR_R = BAR_N - 1;
/** an older six-slot bar (1 to 5 and R) laid onto the wide one */
function widenBar(b: string[]) {
  const out: string[] = Array(BAR_N).fill('');
  if (b.length <= 6) {
    for (let i = 0; i < Math.min(5, b.length); i++) out[i] = b[i] ?? '';
    out[BAR_R] = b[5] ?? '';
  } else for (let i = 0; i < BAR_N; i++) out[i] = b[i] ?? '';
  return out;
}
export interface Progress {
  chosen: boolean; // picked at the start screen
  hero: HeroId | null; // null = 散人
  level: number;
  xp: number;
  skills: Record<string, number>;
  /** Points needed to preserve learned ranks when an older save first loads. */
  skillPointBonus?: number;
  bar: string[]; // 1 to 9, 0, then R ('' = empty): BAR_N slots, the last is R
  /** the main story: which quest, how far into it, and whether it's been taken / finished */
  quest: { idx: number; count: number; state: 'offered' | 'active' | 'ready' };
  /** the last chapter card shown (a quest index) */
  chapterSeen?: number;
  /** which story the quest index belongs to (the story was rewritten: older saves start it over) */
  storyV?: number;
  /** keepsakes from the story (sword: the broken sword made whole) */
  relics?: string[];
  /** 铜钱, what's in the bag, things done (gifts given, today's riddles, cases solved), names earned */
  coins?: number;
  /** Real calendar day in China, cumulative days, and the three optional activities. */
  journey?: { day: number; days: number; played: boolean; photographed: boolean; kills: number; story: boolean };
  bag?: Record<string, number>;
  done?: Record<string, number>;
  titles?: string[];
  /** gear forged (ids in jianghu.ts GEAR) and what's worn on each slot */
  gear?: string[];
  equip?: Partial<Record<'weapon' | 'armor' | 'charm' | 'boots', string>>;
  /** companions who joined you (by rival id) */
  comps?: Record<string, import('./jianghu').Comp>;
  /** how the companions with you fight: 抢攻 (go for any foe near you, the moment they see one) or 护卫 (only those
   *  who come at you) */
  partyStance?: 'charge' | 'guard';
  /** you bought the empty house in the village */
  home?: boolean;
  /** the house this save was of, when it was dropped: the start screen asks for a new one (heroes.ts RETIRED) */
  retired?: string;
  /** 修为 past level 30 (xiuwei.ts) */
  xw?: import('./xiuwei').XwState;
}
export const STORY_V = 5;

const KEY = 'tq2_progress_v2';
export const MAX_LEVEL = 30;
export const xpFor = (level: number) => 60 + level * 45;
export const stepCost = (l: number) => (l <= 5 ? 1 : 2);
export const costTo = (l: number) => {
  let c = 0;
  for (let k = 1; k <= l; k++) c += stepCost(k);
  return c;
};
/** the owner's rule: 3 at the start, 2 more each level (it had drifted to about one a level, too few for the moves'
 *  cost: a move to 10 takes 15) */
export const pointsAtLevel = (level: number) => 3 + 2 * (level - 1);
/** past 30 the points don't stop: every 修为 point (xiuwei.ts) brings one skill point too */
export const spTotal = (p: Progress) => pointsAtLevel(p.level) + (p.skillPointBonus ?? 0) + (p.level >= MAX_LEVEL ? p.xw?.pts ?? 0 : 0);
export const spUsed = (p: Progress) => Object.values(p.skills).reduce((a, l) => a + costTo(l), 0);
export const spFree = (p: Progress) => spTotal(p) - spUsed(p);
export const skillPower = (lvl: number) => (lvl <= 0 ? 0 : 0.85 + 0.04 * lvl);

export function fresh(): Progress {
  return { chosen: false, hero: null, level: 1, xp: 0, skills: {}, bar: Array(BAR_N).fill(''), quest: { idx: 0, count: 0, state: 'offered' }, storyV: STORY_V };
}
export function load(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && typeof p.level === 'number') {
      const out: Progress = { ...fresh(), ...p, quest: p.quest ?? fresh().quest, bar: widenBar(p.bar || []) };
      out.skillPointBonus ??= Math.max(0, spUsed(out) - pointsAtLevel(out.level));
      dropRetired(out);
      // story 2 saves keep their place (story 3 only added quests); anything older starts the story over
      if (out.storyV === 2) out.storyV = -2; // the sim maps the quest number (it knows the quest list)
      else if (out.storyV === 3) out.storyV = -3;
      else if (out.storyV === 4) out.storyV = -4;
      else if (out.storyV !== STORY_V) {
        out.quest = { idx: 0, count: 0, state: 'offered' };
        out.chapterSeen = undefined;
        out.storyV = STORY_V;
      }
      return out;
    }
  } catch {
    /* private window */
  }
  return fresh();
}
/** a save of a dropped house picks again (level, things and story stay); moves nobody can learn any more leave the
 *  book and the bar, their points free again */
function dropRetired(p: Progress) {
  if (p.hero && RETIRED[p.hero]) {
    p.retired = RETIRED[p.hero];
    p.hero = null;
    p.chosen = false;
  }
  const h = heroOf(p.hero), ok = (id: string) => (h ? h.tree.includes(id) || h.more.includes(id) : LOW_SKILLS.includes(id));
  p.skills = p.retired ? {} : Object.fromEntries(Object.entries(p.skills ?? {}).filter(([id]) => ok(id)));
  p.bar = p.bar.map((id) => (p.skills[id] ? id : ''));
}
export function save(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* private window: this session only */
  }
}

/** a move's level cap for this player right now (0 = can't learn it), and why not */
export function capOf(p: Progress, id: string): { cap: number; why: string } {
  const h = heroOf(p.hero);
  if (h) {
    const m = h.more.indexOf(id);
    if (m >= 0) return p.level < MORE_LEVELS[m] ? { cap: 0, why: `${MORE_LEVELS[m]} 级解锁` } : { cap: 10, why: '' };
    const k = h.tree.indexOf(id);
    if (k < 0) return { cap: 0, why: '不是本职业的招' };
    if (k === 4 && p.level < ULT_LEVEL) return { cap: 0, why: `${ULT_LEVEL} 级解锁大招` };
    if (k === 3 && p.level < HIGH_LEVEL) return { cap: 0, why: `${HIGH_LEVEL} 级解锁` };
    return { cap: 10, why: '' };
  }
  if (!LOW_SKILLS.includes(id)) return { cap: 0, why: '散人学不了' };
  return { cap: 10, why: '' };
}

export function learn(p: Progress, id: string): string | null {
  const lv = p.skills[id] ?? 0;
  const { cap, why } = capOf(p, id);
  if (!cap) return why;
  if (lv >= cap) return '已满级';
  if (spFree(p) < stepCost(lv + 1)) return '技能点不够';
  p.skills[id] = lv + 1;
  if (lv === 0) {
    const ult = heroOf(p.hero)?.tree[4] === id;
    const slot = ult ? BAR_R : p.bar.slice(0, BAR_R).indexOf('');
    if (slot >= 0 && !p.bar[slot]) p.bar[slot] = id;
  }
  save(p);
  return null;
}

export function resetSkills(p: Progress) {
  p.skills = {};
  p.bar = Array(BAR_N).fill('');
  save(p);
}

/** pick at the start, or 转职 from 散人 at 30: that hero's moves keep their points, the rest come back */
export function chooseHero(p: Progress, hero: HeroId | null): string | null {
  if (p.chosen) {
    if (p.hero) return '已经转职，不能再换';
    if (!hero) return null;
    if (p.level < TRANSFER_LEVEL) return `${TRANSFER_LEVEL} 级才能转职`;
  }
  p.chosen = true;
  delete p.retired;
  p.hero = hero;
  const h = heroOf(hero);
  if (h) {
    p.skills = Object.fromEntries(Object.entries(p.skills).filter(([id]) => h.tree.includes(id) || h.more.includes(id)));
    p.bar = p.bar.map((id) => (h.tree.includes(id) || h.more.includes(id) ? id : ''));
  }
  save(p);
  return null;
}

/** add experience; returns how many levels were gained */
export function gainXp(p: Progress, n: number) {
  let ups = 0;
  p.xp += n;
  while (p.level < MAX_LEVEL && p.xp >= xpFor(p.level)) {
    p.xp -= xpFor(p.level);
    p.level++;
    ups++;
  }
  // past 30 nothing is wasted: it goes on into 修为 (xiuwei.ts)
  if (p.level >= MAX_LEVEL) {
    if (p.xp > 0) addXw(p, p.xp);
    p.xp = 0;
  }
  return ups;
}

// owner: the life pool was too thin, and nothing heals you by itself any more (only healers, things you use, moves, food
// and medicine), so it is twice what it was
export const playerMaxHp = (level: number) => 1000 + level * 90;
export const playerPower = (level: number) => 1 + (level - 1) * 0.06;
export { HEROES };
