// 寒寺 (owner 2026-12-22: the ice cave is beautiful and beating 苦寒 was the end of it). Once he has fallen the first time
// he sits on his ice in his right mind for the rest of the day, and the temple opens up:
//  续灯  five stone lotus lamps through the hall. Take fire from the bronze ding and carry it over in your hands; every
//        few seconds the cave breathes: move while the wind blows and the flame is gone. Ice men climb out of the
//        floor after the second and the fourth. Each lamp gives back one page of the night the temple froze. Lit once
//        they stay lit; after that the round can be run again against the clock (paid once a day).
//  照影  before the frozen Buddha your own shadow steps out of the ice: your body, your weapon, your moves, and (as a
//        boss, bossmind.ts) it learns how you fight. The first win gives 冰心: the cold rises slower, ice breaks sooner.
//  论武  苦寒 in earnest, nine 重, each harder and quicker; from the fourth the wind blows through the fight as well.
// Progress in P.done: hs (0 none, 1 met, lamps lit as bits in hs:l), hs:heart, hs:w (best 重), hs:best, hs:day / hs:mday.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { FOE_KINDS, type FoeKind } from './foes';
import { ROOMS } from './interiors';
import { realmById, realmOpen } from './realms';
import { rearmGiant } from './giants';
import { heroOf } from './heroes';
import { SKILLS } from './skills';
import { outfitBody } from './wardrobe';
import { addTitle, earn } from './play';
import { giveMats } from './forge';
import { matId } from './mats';
import { save } from './progress';

type P2 = [number, number];
const CAVE = realmById('icecave');
const open = (x: number, z: number): P2 => (CAVE ? realmOpen(CAVE, x, z) : [0, 0]);
/** the bronze ding (seen in the splat), and where you stand at it */
export const DING: P2 = CAVE ? [CAVE.ox - 1.3, CAVE.oz - 12.2] : [0, 0];
export const LAMPS: P2[] = [open(9.8, -5.6), open(-10.4, -15), open(7.4, -28.4), open(-14.2, -25), open(-2, -29.6)];
export const ICE_SEAT: P2 = open(3.4, -19);
const BUDDHA: P2 = open(0, -28);
const caveRoom = () => ROOMS.findIndex((r) => r.realm === 'icecave');
const inCave = (s: Sim) => s.indoor >= 0 && s.indoor === caveRoom();
/** the wind: every so often a warning, then the blow */
const WARN = 1.1, BLOW = 1.0;

export interface HansiState {
  monk: number; // 苦寒 in his right mind (nobody to fight)
  men: number[];
  shade: number;
  /** fire in your hands; how long yet */
  fire: number;
  wind: number; // counts down to the blow's end; > BLOW: the warning
  next: number;
  /** a timed round: started at, lamps lit so far */
  run: { t: number; lit: number } | null;
  duel: number; // the 重 being fought (0: none)
  mirror: boolean;
  /** shown lit in the hall now (bits) */
  lit: number;
  after: number;
}
const D = (s: Sim) => (s.progress.done ??= {}) as Record<string, number>;
export const HS = (s: Sim) => (s as any).hansi as HansiState | undefined;
const bits = (n: number) => [0, 1, 2, 3, 4].filter((k) => n & (1 << k)).length;
export const lampsLit = (s: Sim) => bits(D(s)['hs:l'] ?? 0);

/** made with the world, after everyone else (no number moves) */
export function makeHansi(s: Sim) {
  const S = s as any, foe = FOE_KINDS[2];
  const bench = (name: string, model: string, kind: FoeKind) => {
    const f = S.make('sect', kind.house, name, model, 20, 0, -5000) as Fighter;
    f.hp = 0;
    Object.assign(f as any, { benched: true, pooled: true, foeKind: kind });
    return f.id;
  };
  const m = S.make('npc', null, '苦寒', 'boss-kuhan.glb', 30, ICE_SEAT[0], ICE_SEAT[1]) as Fighter;
  Object.assign(m as any, { away: true, scripted: true });
  m.st.invuln = 1e9;
  m.pos[1] = s.floorAt(ICE_SEAT[0], ICE_SEAT[1]);
  const st: HansiState = {
    monk: m.id, men: [0, 1, 2].map(() => bench('冰傀', foe.model, foe)), shade: bench('冰中影', 'wanderer_m.glb', FOE_KINDS[3]),
    fire: 0, wind: 0, next: 4, run: null, duel: 0, mirror: false, lit: 0, after: 0,
  };
  S.hansi = st;
  S.hsTouch = hansiTouch;
  S.hsDo = hansiDo;
}

const PAGES = [
  ['第一盏 · 知客', '灯芯噼啪一响，冰里浮出一张年轻的脸。\n\n「我是知客僧，管的是给人开门。那天夜里雪大，有人敲门，我就开了。」\n\n「师父说，寺门是给冷的人开的，不问来路。我到现在也不觉得开错了。」'],
  ['第二盏 · 火头', '一股粥香。\n\n「灶上那锅粥，是给后山巡夜人留的。黑衣人进来的时候，粥刚开。」\n\n「我拿烧火棍挡了三个。没挡住第四个。你替我看看，粥糊了没有？」'],
  ['第三盏 · 钟头', '铜器嗡的一声，很远，又很近。\n\n「我管钟。他们要钉钟，我抱着撞木不放手。」\n\n「后来手冻在了木头上，掰都掰不开。苦寒师兄背着我和那根木头，一起往湖里跳。」'],
  ['第四盏 · 住持', '一个很老、很稳的声音。\n\n「我把满寺的人都叫进大殿，关上门，请佛祖把这山的冷，都收到这一间殿里来。」\n\n「外头的雪停了，村子没有埋。殿里的人，也就都留下了。这笔账，不亏。」'],
  ['第五盏 · 苦寒', '第五盏灯亮的时候，没有声音。\n\n你回头，苦寒站在你身后，手伸在火上，烤了很久。\n\n「那晚我不在殿里。我从湖里爬上来，门已经冻住了。」\n\n「二十年，我坐在这儿，不是疯了。是没脸去点这几盏灯。」'],
];

// ---------------------------------------------------------------- what F does in here
export function hansiTouch(s: Sim): { id: number; label: string; d: number } | null {
  const st = HS(s);
  if (!st || !CAVE || !inCave(s) || !(D(s).hs > 0) || s.player.hp <= 0 || st.duel || st.mirror) return null;
  const p = s.player.pos, near = (a: P2) => Math.hypot(a[0] - p[0], a[1] - p[2]);
  const out: { id: number; label: string; d: number }[] = [];
  if (st.fire <= 0 && standing(s) === 0 && (st.run || lampsLit(s) < 5)) out.push({ id: 10, label: '从铜鼎里取火', d: near(DING) - 0.8 });
  if (st.fire > 0) LAMPS.forEach((l, k) => !(st.lit & (1 << k)) && out.push({ id: k, label: '点灯', d: near(l) }));
  if (!(s.fighters[st.monk] as any).away) out.push({ id: 11, label: '与苦寒说话', d: near(ICE_SEAT) });
  out.sort((a, b) => a.d - b.d);
  return out[0] && out[0].d < 2.6 ? out[0] : null;
}
export function hansiDo(s: Sim, id: number) {
  const st = HS(s);
  if (!st) return;
  if (id === 11) return void (s.game = { kind: 'hansi' });
  if (id === 10) {
    st.fire = 26;
    st.next = Math.min(st.next, 1.4);
    s.vfx('fireColumn', [DING[0], s.player.pos[1] + 0.9, DING[1]], 0.5, 0.8);
    s.toast('火捧在手里了。风一来就站住，用身子护着它；一动，火就灭。');
    return;
  }
  if (st.fire <= 0 || id < 0 || id > 4 || st.lit & (1 << id)) return;
  st.fire = 0;
  st.lit |= 1 << id;
  const [x, z] = LAMPS[id], y = s.floorAt(x, z);
  s.vfx('ring', [x, y + 0.1, z], 5, '#ffc27a', 1.1, 0.12, 0.8);
  s.vfx('sound', 'templeBell');
  if (st.run) {
    st.run.lit++;
    if (st.run.lit >= 5) return endRun(s);
  } else {
    D(s)['hs:l'] = (D(s)['hs:l'] ?? 0) | (1 << id);
    const n = lampsLit(s);
    s.pushNote({ grand: true, title: PAGES[n - 1][0], text: PAGES[n - 1][1] });
    if (n === 5) {
      earn(s, 260);
      giveMats(s, [[matId('ice', 1), 2]]);
      addTitle(s, '续灯人');
      s.chron('你在寒寺的冰窟里，把灭了二十年的五盏灯一盏一盏点了起来。', '听说寒寺的灯又亮了，从雪线底下都看得见冰里的光。');
      s.toast('五盏灯都亮了。冰封的大佛前，冰面里好像站着一个人……（找苦寒：照影）');
    }
    save(s.progress);
    if (n === 2 || n === 4) st.after = n === 2 ? 2 : 3;
    return;
  }
  if (st.run.lit === 2 || st.run.lit === 4) sendMen(s, 2);
}
function endRun(s: Sim) {
  const st = HS(s)!, t = Math.max(1, Math.round(s.time - st.run!.t)), d = D(s), best = d['hs:best'] ?? 0;
  st.run = null;
  benchMen(s);
  if (!best || t < best) d['hs:best'] = t;
  const first = d['hs:day'] !== s.clock.day;
  if (first) {
    d['hs:day'] = s.clock.day;
    earn(s, t <= 60 ? 180 : t <= 90 ? 130 : 90);
    giveMats(s, [[matId('ice', 0), t <= 60 ? 4 : 2]]);
  }
  s.toast(`五盏灯续完 · ${t} 秒${!best || t < best ? ' · 新纪录' : `（最快 ${best} 秒）`}${first ? '' : ' · 今天的灯油钱领过了'}`);
  save(s.progress);
}

// ---------------------------------------------------------------- the men of ice, the shadow, the bouts
const standing = (s: Sim) => HS(s)!.men.filter((i) => !(s.fighters[i] as any).benched && s.fighters[i].hp > 0).length;
function callUp(s: Sim, id: number, o: { name: string; level: number; hp: number; at: P2 } & Record<string, any>) {
  const f = s.fighters[id], a = f as any, { name, level, hp, at, ...rest } = o;
  f.name = name;
  f.level = level;
  f.maxHp = Math.round(hp);
  f.home = [...at];
  a.benched = a.dormant = false;
  a.mode = 'tower'; // fights whoever is in its room
  a.roomId = caveRoom();
  Object.assign(a, rest);
  (s as any).revive(f);
  f.pos = [at[0], s.floorAt(at[0], at[1]) + 0.02, at[1]];
  f.aggro = true;
  s.vfx('sparkBurst', [at[0], f.pos[1] + 0.8, at[1]], 30, '#dff6ff', 6, 0.12, 'up', 1.2);
  s.vfx('dustPuff', [at[0], f.pos[1] + 0.2, at[1]], 20, 1.2, 3, 1, '#e2f2ff');
  return f;
}
const bench = (f: Fighter) => {
  f.hp = 0;
  f.respawn = undefined;
  f.aggro = false;
  (f as any).benched = true;
};
function benchMen(s: Sim) {
  for (const i of HS(s)!.men) bench(s.fighters[i]);
}
function sendMen(s: Sim, n: number) {
  const st = HS(s)!, lvl = Math.max(20, s.progress.level), p = s.player.pos;
  for (let k = 0; k < n; k++) {
    const a = s.time * 3 + (k / n) * Math.PI * 2;
    callUp(s, st.men[k], { name: '冰傀', level: lvl, hp: (180 + lvl * 55) * 0.8, at: open(p[0] - CAVE!.ox + Math.cos(a) * 5, p[2] - CAVE!.oz + Math.sin(a) * 5) });
  }
  s.toast('地上的冰裂开了：冰傀爬了出来！打倒它们才能再取火。');
}
/** the panel's three doors */
export function startRun(s: Sim) {
  const st = HS(s)!;
  if (st.run || lampsLit(s) < 5) return;
  benchMen(s);
  st.lit = 0;
  st.fire = 0;
  st.run = { t: s.time, lit: 0 };
  s.toast('五盏灯灭了。从铜鼎取火，一盏一盏续上，越快越好！');
}
export function startMirror(s: Sim) {
  const st = HS(s)!, P = s.progress, h = heroOf(P.hero);
  if (st.mirror || lampsLit(s) < 5) return;
  const lvl = Math.max(24, P.level), f = s.fighters[st.shade];
  const mine = P.bar.filter((id) => id && SKILLS[id] && !SKILLS[id].ult && (P.skills[id] ?? 0) > 0).slice(0, 5);
  const model = h ? h.model : outfitBody(P) ?? 'wanderer_m.glb';
  const kind: FoeKind = { name: '冰中影', model, house: (h?.house ?? 'yingren') as FoeKind['house'], ranged: !!h?.ranged, color: '#9fdcff', skills: mine.length ? mine : ['shadow_step', 'fan_knives'] };
  f.model = model;
  callUp(s, st.shade, { name: '冰中影', level: lvl, hp: (180 + lvl * 55) * 7, at: BUDDHA, foeKind: kind, boss: true, elite: true, dmgMul: 1.15 });
  st.mirror = true;
  s.toast('冰面里那个人抬起头，走了出来。他拿的是你的兵器。');
}
export const duelNext = (s: Sim) => Math.min(9, (D(s)['hs:w'] ?? 0) + 1);
export function startDuel(s: Sim, n: number) {
  const st = HS(s)!, m = s.fighters[s.snow.monk];
  if (st.duel || !m || n < 1 || n > duelNext(s)) return;
  const room = caveRoom();
  rearmGiant(s, m, { hpMul: 0.8 + 0.22 * n, dmgMul: 0.95 + 0.09 * n, cdMul: Math.max(0.55, 1 - 0.05 * n), home: open(-1, -18), room });
  (m as any).bmBase = undefined; // (bossmind.ts takes this 重's life as his own)
  (m as any).giant.awake = true;
  m.aggro = true;
  D(s).monkDay = s.clock.day; // (his own morning is over: he's fighting because you asked)
  st.duel = n;
  s.toast(`论武第${'一二三四五六七八九'[n - 1]}重：苦寒站了起来。${n >= 4 ? '洞里的风也跟着他动了。' : ''}`);
}
function endDuel(s: Sim, won: boolean) {
  const st = HS(s)!, n = st.duel, d = D(s), m = s.fighters[s.snow.monk];
  st.duel = 0;
  bench(m);
  (m as any).bmBase = undefined; // tomorrow he starts from his own life again
  s.teles = s.teles.filter((t) => t.owner !== m.id);
  if (!won) return;
  if (n > (d['hs:w'] ?? 0)) {
    d['hs:w'] = n;
    earn(s, 80 + 60 * n);
    giveMats(s, [[matId('ice', n >= 7 ? 2 : 1), n >= 7 ? 1 : 1 + Math.floor(n / 3)]]);
    if (n === 3) addTitle(s, '寒寺知客');
    if (n === 6) addTitle(s, '冰火同炉');
    if (n === 9) addTitle(s, '苦寒同参');
    s.pushNote({ title: `论武 · 第${'一二三四五六七八九'[n - 1]}重`, text: n === 9 ? '苦寒收了掌，合十，深深一礼。\n\n「二十年，贫僧头一回觉得这殿里不冷。」\n\n「往后这山上的门，你替我开。」' : ['「好。再来，贫僧要认真些了。」', '苦寒喘着白气笑了：「你这一下，像当年守阙的那个人。」', '「冷不是敌人。你越怕它，它越快。」'][n % 3] });
    s.chron(`你在寒寺与苦寒论武，过了第${'一二三四五六七八九'[n - 1]}重。`);
  } else {
    earn(s, 40);
    s.toast(`第${'一二三四五六七八九'[n - 1]}重又过了一遍。`);
  }
  save(s.progress);
}

// ---------------------------------------------------------------- every frame (snow.ts stepSnow)
export function stepHansi(s: Sim, dt: number) {
  const st = HS(s);
  if (!st || !CAVE) return;
  const d = D(s), p = s.player, monk = s.fighters[s.snow.monk], sane = s.fighters[st.monk] as any;
  const here = inCave(s);
  if (!d.hs && d.monkBeat && d.monkDay === s.clock.day && here && !s.note) {
    d.hs = 1;
    s.pushNote({ title: '寒寺 · 续灯', text: '苦寒没有走。他坐回那块冰上，眼睛是清的。\n\n「醒这一回，能到天黑。」他看着殿里五座石莲灯，灯芯都冻白了。\n\n「你要是不急着下山，陪贫僧把它们点起来？」\n\n（去铜鼎取火，把五盏灯点亮。也可以走近苦寒，按 F 说话）' });
    save(s.progress);
  }
  if (!st.run) st.lit = d['hs:l'] ?? 0;
  // he sits there in his right mind whenever the mad one isn't about
  sane.away = !(d.hs > 0 && here && ((monk as any).benched || monk.hp <= 0) && !st.duel);
  if (!here || p.hp <= 0) {
    // left, or fell: it all lies down again
    if (st.duel && (!here || p.hp <= 0)) endDuel(s, false);
    if (st.mirror) (st.mirror = false), bench(s.fighters[st.shade]);
    if (st.run) (st.run = null), s.toast('续灯断了，灯又都亮回原样。');
    if (standing(s)) benchMen(s);
    st.fire = st.wind = st.after = 0;
    return;
  }
  if (st.after && !s.note) sendMen(s, st.after), (st.after = 0);
  if (st.duel && monk.hp <= 0) endDuel(s, true);
  if (st.mirror && s.fighters[st.shade].hp <= 0) {
    st.mirror = false;
    bench(s.fighters[st.shade]);
    if (!d['hs:heart']) {
      d['hs:heart'] = 1;
      s.pushNote({ grand: true, title: '寒寺 · 照影', text: '影子碎成一地冰碴，每一片里都映着你自己。\n\n苦寒在后头说：「打赢自己的人，心里就有一块化不掉的冰。拿它当镜子，别拿它当墙。」\n\n你得了心法「冰心」：山上的寒气涨得慢四成，被冰封时更快挣脱。' });
      s.chron('你在寒寺的大佛前，打赢了冰里走出来的自己。');
    }
    if (d['hs:mday'] !== s.clock.day) {
      d['hs:mday'] = s.clock.day;
      earn(s, 150);
      giveMats(s, [[matId('ice', 1), 1]]);
    }
    save(s.progress);
  }
  // the cave breathes
  const windy = st.fire > 0 || st.duel >= 4;
  if (st.wind > 0) {
    const was = st.wind;
    st.wind -= dt;
    if (was > BLOW && st.wind <= BLOW) s.vfx('shake', 0.18);
    if (st.wind <= BLOW) {
      const [fx, fz] = [0.35, 0.94]; // from the Buddha toward the mouth
      if (Math.random() < dt * 40) s.vfx('dustPuff', [p.pos[0] - fx * 5 + (Math.random() - 0.5) * 9, p.pos[1] + 0.4 + Math.random() * 1.6, p.pos[2] - fz * 5], 3, 0.5, 7, 0.6, '#eaf6ff');
      if (st.wind < BLOW - 0.15 && Math.hypot(p.vel[0], p.vel[2]) > 1.2) {
        if (st.fire > 0) {
          st.fire = 0;
          s.text(p, '火灭了', '#9fdcff');
          s.vfx('dustPuff', [p.pos[0], p.pos[1] + 1.3, p.pos[2]], 8, 0.3, 1, 0.9, '#8a94a0');
        } else if (st.duel && p.st.invuln <= 0) p.st.slow = Math.max(p.st.slow, 1.2);
      }
    }
    if (st.wind <= 0) st.next = 2.6 + Math.random() * 2.2 + (st.duel ? 4 : 0);
  } else if (windy && (st.next -= dt) <= 0) {
    st.wind = WARN + BLOW;
    s.text(p, '风来了，站住！', '#bfe8ff');
  }
  if (st.fire > 0) {
    st.fire -= dt;
    if (st.fire <= 0) s.text(p, '火烧尽了', '#9ca3af');
    else if (p.act === 'hit' || p.act === 'down' || p.act === 'dodge' || p.act === 'attack' || p.act === 'cast') {
      st.fire = 0;
      s.text(p, '火灭了', '#9fdcff');
    }
  }
}
/** a line for the HUD while you're in there */
export function hansiLine(s: Sim): { text: string; hot?: 'warn' | 'blow' } | null {
  const st = HS(s);
  if (!st || !inCave(s) || !(D(s).hs > 0)) return null;
  const hot = st.wind > BLOW ? 'warn' : st.wind > 0 ? 'blow' : undefined;
  if (st.duel) return { text: hot ? '风来了，别动' : `论武 · 第${'一二三四五六七八九'[st.duel - 1]}重`, hot };
  if (st.mirror) return { text: '照影 · 打赢你自己' };
  const n = st.run ? st.run.lit : lampsLit(s), clock = st.run ? ` · ${Math.floor(s.time - st.run.t)} 秒` : '';
  if (st.fire > 0) return { text: hot === 'blow' ? '护住火，别动！' : hot ? '风来了，站住！' : `捧着火去点灯 ${n}/5 · 火还能烧 ${Math.ceil(st.fire)} 秒${clock}`, hot };
  if (standing(s)) return { text: `打倒冰傀 · 还剩 ${standing(s)}${clock}` };
  if (st.run || n < 5) return { text: `续灯 ${n}/5 · 去铜鼎取火${clock}` };
  return (s.fighters[st.monk] as any).away ? null : { text: '找苦寒说话：照影 · 论武 · 再续一轮灯' };
}
