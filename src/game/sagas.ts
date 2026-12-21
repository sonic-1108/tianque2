// 江湖传 (owner: give me a lot more story): stories of their own across the land, each a few steps long and each from
// someone you can find: go and talk to someone, reach a place (some only at night), hold a spot a while (dig, keep
// watch, pray), fight the men waiting there (a leader may slip away hurt, to be met again). A story card at every turn,
// a reward at the end. Written as data here; the steps are run by one engine. Progress in P.done['sg:<id>'] (the step
// number from 1, 99 done). The fights' men are benched bodies made last in the Sim (makeSagas), one set per fight.
import type { Sim } from './sim';
import type { Fighter } from './types';
import { FOE_KINDS, PIRATE } from './foes';
import { WATER_Y, buildingFloor, groundHeight, inBuilding, slopeAt } from './world';
import { FISH_SPOT } from './places';
import { SPOTS } from './regions';
import { roadPoint } from './layout';
import { save } from './progress';
import { inRock } from './rocks';
import { addTitle, earn, giveXp } from './play';
import { addRep } from './rep';
import type { Region } from './outer';
import { ALL_FOLK } from './interiors';

type P2 = [number, number];
interface FoeSpec {
  /** FOE_KINDS index, or -1 for the river pirates */
  kind: number;
  name: string;
  /** a leader: an elite, tougher; with `flee` he slips away at that share of his life */
  lead?: boolean;
}
type Step =
  | { k: 'talk'; who: string; ask: string; text: string }
  | { k: 'visit'; at: () => P2; r: number; place: string; night?: boolean; text: string }
  | { k: 'stand'; at: () => P2; r: number; secs: number; place: string; doing: string; text: string }
  | { k: 'fight'; at: () => P2; place: string; foes: FoeSpec[]; flee?: number; say: string; text: string };
export interface Saga {
  id: string;
  title: string;
  /** who offers it, and what you say to take it */
  giver: string;
  offer: string;
  intro: string;
  /** only from this level */
  level?: number;
  steps: Step[];
  reward: { coins: number; xp: number; title: string; land?: Region; rep?: number };
}

const spot = (id: string): P2 => {
  const s = SPOTS[id];
  return s ? [s.x, s.z] : [0, 0];
};
const folkAt = (name: string): P2 => {
  const f = ALL_FOLK.find((x) => x.name === name);
  return f ? [f.x, f.z] : [0, 0];
};
/** open, walkable ground near (x, z): flat, dry, clear of buildings (for a fight's men to stand on) */
function open(x: number, z: number, r = 8): P2 {
  for (let k = 0; k < 48; k++) {
    const a = k * 2.4, d = k === 0 ? 0 : 2 + (k % 8) * (r / 8);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    const y = groundHeight(px, pz);
    if (y > WATER_Y + 0.4 && slopeAt(px, pz) < 0.45 && !inBuilding(px, y + 1, pz, 0.8) && !inRock(px, y + 0.3, pz, 0.6)) return [px, pz];
  }
  return [x, z];
}

export const SAGAS: Saga[] = [
  {
    id: 'qinghui',
    title: '宫墙夜行',
    giver: '长公主 · 萧清徽',
    offer: '长公主有封信要托人送',
    level: 12,
    intro: '萧清徽屏退了宫女，把一封蜡封的信塞进你手里。\n\n「宫里有人在往外卖东西。卖的是城门的钥匙，买家是影阁。」\n\n「这封信送到女冠玄素手上。别经别人的手，宫里的人，我一个也不信。」',
    steps: [
      { k: 'talk', who: '女冠 · 玄素', ask: '把长公主的信交给玄素', text: '玄素拆开信，看了一眼就笑了：「又是暗码。公主小时候跟顾翰林学的字，只有顾老解得开。」\n\n「顾老告老还乡，住在青石村。你跑一趟吧。」' },
      { k: 'talk', who: '老翰林 · 顾老', ask: '请顾老解长公主的暗码', text: '顾老戴上老花镜，对着信看了半晌，手开始发抖。\n\n「信上说……掌印太监冯保，每逢十五把城门的钥匙拓一份，交给城外的人。」\n\n「孩子，这信你带着回京，路上一定小心。冯保的耳朵，比狗还灵。」' },
      { k: 'fight', at: () => open(...roadPoint(1, 420)), place: '进京的路上', foes: [{ kind: 3, name: '冯府死士 · 鬼手刘', lead: true }, { kind: 3, name: '冯府死士' }, { kind: 3, name: '冯府死士' }], say: '鬼手刘：「信留下，人可以走。」', text: '鬼手刘倒在路边，怀里掉出一块铜牌：掌印监 · 冯。\n\n他们果然知道信在你身上。把铜牌交给镇国大将军霍铮，他是宫里唯一不怕冯保的人。' },
      { k: 'talk', who: '镇国大将军 · 霍铮', ask: '把冯府的铜牌交给霍铮', text: '霍铮捏着铜牌，指节发白。\n\n「冯保是先帝留下的老人，动他要证据。今夜十五，他的人会在城门外接头。」\n\n「我不能带兵去，一动就打草惊蛇。你去，把接头的人拿下。」' },
      { k: 'fight', at: () => open(447, 606), place: '永安城门外', foes: [{ kind: 3, name: '影阁 · 夜枭', lead: true }, { kind: 3, name: '影阁刺客' }, { kind: 4, name: '冯府家奴' }, { kind: 4, name: '冯府家奴' }], say: '夜枭：「钥匙呢？……等等，你不是冯公公的人。」', text: '夜枭临死前把一卷拓纸塞进嘴里，被你抠了出来：城门钥匙的拓样，背面盖着掌印监的私印。\n\n证据够了。回宫去见长公主。' },
      { k: 'talk', who: '长公主 · 萧清徽', ask: '把拓样交给长公主', text: '第二天一早，冯保被霍铮的人从被窝里拖了出来。\n\n萧清徽站在宫墙上，看着囚车出了城门。「他是我哥哥的人，」她轻声说，「我哥哥坐在天阙上，可这座城，我还想替百姓守住。」\n\n「谢谢你。宫里欠你一份人情。」' },
    ],
    reward: { coins: 500, xp: 1400, title: '宫墙夜行' },
  },
  {
    id: 'yuweng',
    title: '老钓的网',
    giver: '渔翁 · 老钓',
    offer: '问问老钓为什么总盯着下游',
    intro: '老钓把鱼竿插在泥里，半天才开口。\n\n「我儿子十年前被水寇拉去撑船，再没回来。他走的那天，把他的网挂在下游那棵歪脖柳上。」\n\n「前几天我看见下游有人点灯，是水寇的号灯。他们又回来了。你替我去看看，那张网还在不在。」',
    steps: [
      { k: 'visit', at: () => (FISH_SPOT ? open(FISH_SPOT[0] + 40, FISH_SPOT[1] - 30, 10) : [130, -110]), r: 8, place: '下游的歪脖柳', night: true, text: '柳树上挂着一张烂了一半的网，网角缝着一块布：「爹，等我回来。」\n\n河面上亮起三盏灯，一条船正往岸边靠。' },
      { k: 'fight', at: () => (FISH_SPOT ? open(FISH_SPOT[0] + 46, FISH_SPOT[1] - 34, 10) : [134, -114]), place: '下游的河滩', foes: [{ kind: -1, name: '水寇头目 · 浪里钻', lead: true }, { kind: -1, name: '水寇' }, { kind: -1, name: '水寇' }], say: '浪里钻：「哪来的愣头青，敢管我们的闲事？」', text: '浪里钻跪在河滩上求饶：「老钓的儿子？他、他没死！他是我们船上的舵手，上个月在芦花驿那边跑了！」' },
      { k: 'visit', at: () => open(346, -370, 10), r: 9, place: '芦花驿', text: '芦花驿的伙计说，上个月确实来过一个撑船的汉子，左手少了两根指头，在这儿帮工换饭吃。\n\n「他说要回家，又说没脸回家。前天往北边的河湾去了。」' },
      { k: 'stand', at: () => open(330, -420, 10), r: 4, secs: 6, place: '北边的河湾', doing: '在河湾喊他的名字', text: '芦苇里走出一个满脸胡子的汉子，手里攥着一根船篙，盯着你手里那张网，眼圈一下子红了。\n\n「这是……我爹的网。」' },
      { k: 'talk', who: '渔翁 · 老钓', ask: '告诉老钓他儿子的消息', text: '那天傍晚，河边多了一个钓鱼的人。\n\n老钓没说话，只是把自己最好的那根竿子递了过去。两个人并排坐着，一直坐到天黑。\n\n后来老钓逢人就说：今年的鱼，咬钩咬得特别勤。' },
    ],
    reward: { coins: 260, xp: 700, title: '渡人' },
  },
  {
    id: 'aduo',
    title: '风雨桥上的琴声',
    giver: '苗家姑娘 · 阿朵',
    offer: '阿朵好像在等什么人',
    level: 18,
    intro: '阿朵坐在寨门口，手里攥着一根断了的琴弦。\n\n「他是从中原来的乐师，在风雨桥上弹了一个月的琴，说开春就娶我。」\n\n「三天前他去瘴林采做琴的木头，就再没回来。寨子里的人都说，瘴林里的人，是回不来的。」',
    steps: [
      { k: 'talk', who: '寨老 · 龙公', ask: '向龙公打听那个乐师', text: '龙公叹了口气：「那个汉人后生，是个好孩子。可他不该进瘴林。」\n\n「血蛊门的人在林子里养蛊，最缺的就是活人。你要去，先到风雨桥上看看，他每天都在那儿弹琴。」' },
      { k: 'stand', at: () => spot('bridge'), r: 5, secs: 4, place: '风雨桥', doing: '在桥上找他留下的东西', text: '桥栏下面卡着一张琴，弦断了三根，琴腹里塞着一张纸：「阿朵，林子里有人在哭，我去看看。若我没回来，别来找我。」\n\n纸的背面，用血画着往瘴林去的路。' },
      { k: 'visit', at: () => spot('swamp'), r: 14, place: '瘴林深处', text: '瘴气里飘来断断续续的琴声，不是琴，是有人用指甲在刮木头。\n\n林子中间有一座竹笼，笼子外站着几个穿黑衣的人。（瘴气伤人：吴婆的解瘴丹能挡一阵）' },
      { k: 'fight', at: () => open(spot('swamp')[0] + 6, spot('swamp')[1] + 6, 10), place: '瘴林的竹笼', foes: [{ kind: 9, name: '血蛊门 · 养蛊人', lead: true }, { kind: 9, name: '血蛊门徒' }, { kind: 9, name: '血蛊门徒' }, { kind: 9, name: '血蛊门徒' }], say: '养蛊人：「又来一个送上门的蛊引。」', text: '竹笼里的乐师瘦得只剩一把骨头，眼睛被蛊毒熏瞎了，可他一听见你的脚步声就说：「是阿朵让你来的吧。」\n\n你把他背出了瘴林。' },
      { k: 'talk', who: '苗家姑娘 · 阿朵', ask: '把乐师带回阿朵身边', text: '阿朵扑过去，抱着他哭得说不出话。\n\n乐师摸索着找到那张断琴，用剩下的三根弦，弹了一支很短的曲子。\n\n开春的时候，风雨桥上办了一场婚事。新郎看不见，可他的琴，全寨子的人都听得见。' },
    ],
    reward: { coins: 380, xp: 1100, title: '风雨桥上客', land: 'south', rep: 40 },
  },
  {
    id: 'qinlie',
    title: '塞上烽烟',
    giver: '守关将军 · 秦烈',
    offer: '秦将军在等关外的信使',
    level: 20,
    intro: '秦烈站在关墙上，望着北边的草原。\n\n「关外的牧民每个月派信使来报一次马匪的动静。这个月的信使，晚了七天。」\n\n「我的兵不能出关。你去敖包那边问问阿木古长老，信使是不是出了事。」',
    steps: [
      { k: 'talk', who: '牧民长老 · 阿木古', ask: '向阿木古打听关里的信使', text: '阿木古的脸一下子沉了下来：「巴特尔七天前就出发了，骑的是部落里最快的马。」\n\n「要是他没到关里……那就是在狼王帐那边，被马匪截了。」' },
      { k: 'visit', at: () => open(spot('wolfcamp')[0] + 60, spot('wolfcamp')[1] + 40, 12), r: 12, place: '狼王帐东边的沙梁', text: '沙梁背风处躺着一匹死马，马鞍上插着三支马匪的箭。\n\n雪地上有拖拽的痕迹，一路往西去了。' },
      { k: 'fight', at: () => open(spot('wolfcamp')[0] + 30, spot('wolfcamp')[1] + 30, 12), place: '马匪的营地', foes: [{ kind: 8, name: '马匪头目 · 秃鹫', lead: true }, { kind: 8, name: '马匪' }, { kind: 8, name: '马匪' }, { kind: 7, name: '狼帐射手' }], flee: 0.3, say: '秃鹫：「关里的狗腿子？来得正好！」', text: '秃鹫中了你一掌，翻身上马跑了，留下一个被绑在旗杆上的年轻人。\n\n巴特尔还活着。他的靴子里藏着一封信：「马匪和关里有人勾结，下月初一，开关放马匪入关。」' },
      { k: 'stand', at: () => spot('obo'), r: 6, secs: 5, place: '敖包', doing: '陪巴特尔在敖包前祷告', text: '巴特尔在敖包上压了一块石头，绕着它走了三圈。\n\n「长生天看着呢。关里的叛徒，跑不掉。」' },
      { k: 'talk', who: '守关将军 · 秦烈', ask: '把巴特尔的信交给秦烈', text: '秦烈看完信，一言不发地走下关墙，亲手把他的副将绑了。\n\n初一那天夜里，关外果然来了一群马匪，迎接他们的是关墙上满满的弓手。\n\n「关外有你这样的朋友，」秦烈说，「这道关，我守得住。」' },
    ],
    reward: { coins: 420, xp: 1300, title: '塞上烽烟', land: 'north', rep: 40 },
  },
];

// ================================================================ state
const D = (s: Sim) => (s.progress.done ??= {}) as Record<string, number>;
export const sagaStep = (s: Sim, id: string) => D(s)['sg:' + id] ?? 0;
const setStep = (s: Sim, id: string, n: number) => {
  D(s)['sg:' + id] = n;
  D(s)['sg:last'] = SAGAS.findIndex((x) => x.id === id);
  save(s.progress);
};
interface SagaRun {
  /** the benched men of each fight step, by saga and step */
  men: Record<string, number[]>;
  /** which fight is out now (saga id:step), and how long you've been away from it */
  out: string;
  far: number;
  /** held this long at a stand step */
  held: number;
}
const RUN = (s: Sim) => (s as any).sg as SagaRun | undefined;

/** made with the world, last of all (no one else's number moves): one set of benched men per fight */
export function makeSagas(s: Sim) {
  const S = s as any;
  const run: SagaRun = { men: {}, out: '', far: 0, held: 0 };
  for (const g of SAGAS)
    g.steps.forEach((st, i) => {
      if (st.k !== 'fight') return;
      run.men[`${g.id}:${i}`] = st.foes.map((fo) => {
        const kind = fo.kind < 0 ? PIRATE : FOE_KINDS[fo.kind];
        const f = S.make('sect', kind.house, fo.name, kind.model, 20, 0, -5000) as Fighter;
        f.hp = 0;
        const a = f as any;
        a.benched = a.pooled = true;
        a.foeKind = kind;
        return f.id;
      });
    });
  S.sg = run;
}

function callOut(s: Sim, g: Saga, i: number) {
  const st = g.steps[i] as Extract<Step, { k: 'fight' }>;
  const run = RUN(s)!;
  const ids = run.men[`${g.id}:${i}`];
  const [cx, cz] = st.at();
  const L = Math.max(10, s.progress.level + 1);
  ids.forEach((id, j) => {
    const f = s.fighters[id], a = f as any, spec = st.foes[j];
    const ang = (j / ids.length) * Math.PI * 2;
    const [x, z] = open(cx + Math.cos(ang) * 4, cz + Math.sin(ang) * 4, 5);
    f.name = spec.name;
    f.level = spec.lead ? L + 3 : L;
    f.maxHp = Math.round((180 + f.level * 55) * 0.85 * (spec.lead ? 4.5 : 1.3));
    f.home = [x, z];
    a.benched = false;
    a.mode = 'saga';
    a.elite = !!spec.lead;
    a.dmgMul = spec.lead ? 1.15 : 1;
    (s as any).revive(f);
    const g0 = groundHeight(x, z);
    f.pos = [x, Math.max(g0, buildingFloor(x, z, g0 + 3)) + 0.05, z];
    f.aggro = true;
  });
  run.out = `${g.id}:${i}`;
  run.far = 0;
  s.toast(st.say);
}
function benchOut(s: Sim) {
  const run = RUN(s);
  if (!run?.out) return;
  for (const id of run.men[run.out] ?? []) {
    const f = s.fighters[id];
    f.hp = 0;
    f.aggro = false;
    (f as any).benched = true;
    (f as any).mode = undefined;
  }
  run.out = '';
}
const upNow = (s: Sim, key: string) => (RUN(s)?.men[key] ?? []).map((i) => s.fighters[i]).filter((f) => !(f as any).benched && f.hp > 0);
const isNight = (h: number) => h >= 19 || h < 5;

function advance(s: Sim, g: Saga, i: number) {
  const st = g.steps[i];
  const next = i + 2; // steps are kept from 1
  s.pushNote({ title: `${g.title} · ${i + 1}/${g.steps.length}`, text: st.text });
  if (i + 1 >= g.steps.length) {
    setStep(s, g.id, 99);
    const R = g.reward;
    earn(s, R.coins);
    giveXp(s, R.xp);
    addTitle(s, R.title);
    if (R.land) addRep(s, R.land, R.rep ?? 20, g.title);
    s.pushNote({ title: `${g.title} · 完`, text: `你得了 ${R.coins} 文${R.land ? '、当地的声望' : ''}和名号「${R.title}」。` });
    s.chron(`「${g.title}」这件事，了结了。`, `听说了吗？${g.title}那件事，是一个年轻人办成的。`);
  } else setStep(s, g.id, next);
}

// ================================================================ what the folk offer and hear
export function sagaActions(s: Sim, folk: string): { label: string; act: () => void }[] {
  const out: { label: string; act: () => void }[] = [];
  for (const g of SAGAS) {
    const n = sagaStep(s, g.id);
    if (n === 0 && g.giver === folk) {
      const lock = g.level && s.progress.level < g.level ? `（${g.level} 级以后）` : '';
      out.push({ label: `江湖传 · ${g.offer}${lock}`, act: () => {
        if (lock) return s.toast(`${g.giver.split(' · ').pop()}看了看你：「等你再历练历练。」（${g.level} 级以后）`);
        if (sagaStep(s, g.id)) return;
        setStep(s, g.id, 1);
        s.pushNote({ title: `江湖传 · ${g.title}`, text: g.intro });
      } });
      continue;
    }
    if (n < 1 || n > g.steps.length) continue;
    const st = g.steps[n - 1];
    if (st.k === 'talk' && st.who === folk) out.push({ label: st.ask, act: () => sagaStep(s, g.id) === n && advance(s, g, n - 1) });
  }
  return out;
}

/** where the current step of each story under way is (for the maps and the tracker) */
export function sagaWays(s: Sim): { x: number; z: number; label: string; title: string; what: string }[] {
  const out: { x: number; z: number; label: string; title: string; what: string }[] = [];
  for (const g of SAGAS) {
    const n = sagaStep(s, g.id);
    if (n < 1 || n > g.steps.length) continue;
    const st = g.steps[n - 1];
    const [x, z] = st.k === 'talk' ? folkAt(st.who) : st.at();
    const run = RUN(s);
    const left = st.k === 'fight' && run?.out === `${g.id}:${n - 1}` ? upNow(s, run.out).length : 0;
    const what =
      st.k === 'talk' ? `找${st.who.split(' · ').pop()}：${st.ask}`
      : st.k === 'visit' ? `去${st.place}${st.night && !isNight(s.clock.hour) ? '（夜里才看得见，戌时以后）' : ''}`
      : st.k === 'stand' ? (run && run.held > 0 ? `${st.doing} · ${Math.round((run.held / st.secs) * 100)}%` : `到${st.place}，${st.doing}`)
      : left ? `打倒${st.place}的人 · 还剩 ${left} 个` : `去${st.place}`;
    out.push({ x, z, label: st.k === 'talk' ? st.who.split(' · ').pop()! : st.place, title: g.title, what });
  }
  return out;
}

// ================================================================ every frame
export function stepSagas(s: Sim, dt: number) {
  const run = RUN(s);
  if (!run) return;
  const p = s.player.pos;
  // the men put away when you've left them long (they're back when you return)
  if (run.out) {
    const [gid, si] = run.out.split(':');
    const g = SAGAS.find((x) => x.id === gid)!, st = g.steps[+si] as Extract<Step, { k: 'fight' }>;
    const [x, z] = st.at();
    run.far = Math.hypot(x - p[0], z - p[2]) > 170 || s.indoor >= 0 ? run.far + dt : 0;
    if (run.far > 60) benchOut(s);
  }
  if (s.player.hp <= 0) return;
  let standing = false;
  for (const g of SAGAS) {
    const n = sagaStep(s, g.id);
    if (n < 1 || n > g.steps.length) continue;
    const i = n - 1, st = g.steps[i];
    if (st.k === 'talk') continue;
    const [x, z] = st.at();
    const d = s.indoor < 0 ? Math.hypot(x - p[0], z - p[2]) : Infinity;
    if (st.k === 'visit') {
      if (d < st.r && (!st.night || isNight(s.clock.hour))) advance(s, g, i);
      continue;
    }
    if (st.k === 'stand') {
      if (d < st.r) {
        standing = true;
        run.held += dt;
        if (run.held >= st.secs) {
          run.held = 0;
          advance(s, g, i);
        }
      }
      continue;
    }
    // a fight: the men come out when you're near, and it's done when they're down (or the leader runs)
    const key = `${g.id}:${i}`;
    if (run.out !== key && d < 30 && !run.out) callOut(s, g, i);
    if (run.out === key) {
      const up = upNow(s, key);
      const lead = run.men[key].map((id) => s.fighters[id]).find((f, j) => st.foes[j]?.lead);
      if (st.flee && lead && !(lead as any).benched && lead.hp > 0 && lead.hp < lead.maxHp * st.flee) {
        s.vfx('dustPuff', [lead.pos[0], lead.pos[1] + 0.8, lead.pos[2]], 30, 1.6, 4, 1.2, '#d8d0c0');
        benchOut(s);
        advance(s, g, i);
      } else if (!up.length) {
        run.out = '';
        advance(s, g, i);
      }
    }
  }
  if (!standing) run.held = Math.max(0, run.held - dt);
}
