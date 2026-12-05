// 家什和设施 (owner: the houses and the facilities were dull: furniture you could only look at). What F does with the
// things in a room: read the shelves (three lost pages of 《天阙志》 among the lore), cook at a stove (fish, game and
// herbs into dishes that help in a fight), take a bed at a waystation, burn incense at the shrine, sit on the dragon
// throne, lend a hand at the loom, the bench, the desk and the drawers for a little pay, open an owner's chest once
// you're their 知己, feed the hens, taste the tavern's new brew. And the two games of the facilities: 划拳 in the
// tavern, 听书 in the teahouse (the storyteller tells your own deeds back to you).
import type { Sim } from './sim';
import type { Touch } from './play';
import { ROOMS, FURN, roomExit, type Room, type Furn } from './interiors';
import { DISHES, ITEMS } from './economy';
import { addTitle, bag, done, earn, giveXp, purse } from './play';
import { save } from './progress';
import { DAY_S } from './clock';
import { sleep } from './jianghu';
import { raidDueTonight } from './conflict';
import { fvTier, shortName } from './folkFavor';
import { addFavor, chatted, tellRumor } from './folk';
import { TELLER_LINES } from './quests';

// ---------------------------------------------------------------- who keeps each room
const OWNER: Partial<Record<Room['theme'], string>> = {
  hunter: '猎户 · 韩老三', weaver: '织娘 · 柳三娘', herbalist: '药农 · 孙伯', carpenter: '木匠 · 鲁小斧', scholar: '书生 · 顾青衫', elders: '王婆婆', tavern: '酒肆掌柜 · 杏娘',
};

// ---------------------------------------------------------------- the books on the shelves
export interface Book {
  title: string;
  text: string;
  /** one of the three lost pages of 《天阙志》 */
  page?: number;
}
const BOOKS: Record<string, Book> = {
  'scholar:0': { page: 1, title: '《天阙志》残页 · 其一', text: '……七家者，剑、刀、拳、暗器、梵音、影、商也。百年前会于西北雪山之巅，筑阙以藏天下兵书，铸钟以止天下兵戈。钟鸣则七家出，钟寂则七家隐。守阙之职，七家轮替，后专属一姓，曰「守阙人」……\n\n（页脚有人用小字批注：「此页从县志里撕下，藏于此。顾。」）' },
  'scholar:1': { title: '《七家谱》', text: '剑家姓楚，刀家姓雷，拳家姓石，暗器家姓燕，梵音家无姓，影家不留名，商家姓钱。七家联姻者众，守阙人之妻，出于燕家。\n\n（书页里夹着一片干了的杏花。）' },
  'scholar:2': { title: '顾青衫的落第文章', text: '题曰：「论天下何以不安」。通篇只写了一句：「钟不鸣，人不还。」考官朱批：文不对题，黜。\n\n（文章背后，顾青衫又写：「可这就是答案。」）' },
  'throne:0': { page: 2, title: '《天阙志》残页 · 其二', text: '……承乾元年冬，钟将鸣。萧氏承乾跪于阙前，求守阙人开钟，以钟声号令天下。守阙人曰：钟非号令之器，乃止戈之器，鸣钟以兴兵，与毁钟何异？不许。是夜，阙中火起……\n\n（这一页夹在《承乾实录》的稿子里，翰林学士苏文的字迹。）' },
  'teahouse:0': { title: '话本《守阙记》', text: '第一回：雪夜奔山。守阙人之妻燕氏，怀抱婴孩，雪夜下山，身后火光冲天。行至青石村口，力竭，将孩子放在一户人家门前，回身上山，再没下来。\n\n（话本的空白处，有个孩子歪歪扭扭写着：后来呢？）' },
  'home:0': { title: '你的江湖', text: '' },
  'throne:desk': { title: '压在案头的奏折', text: '「臣魏如晦泣血再奏：天阙索童男童女，三县百姓藏子于山，饿死者十之二三。请圣上下阙还朝……」\n\n奏折上没有朱批。底下压着另外十几本，都是同一个名字。' },
};
export const TQ_PAGE_KEYS = ['scholar:0', 'throne:0', 'elder:box'];
BOOKS['elder:box'] = { page: 3, title: '《天阙志》残页 · 其三', text: '……燕氏携子下山，守阙人独守钟楼。火及钟楼，守阙人以身覆钟，钟终不鸣。七家闻火，各自奔救，至则阙已焚。七家相疑，以为互为内应，遂散。\n\n是夜，青石村石某拾一婴于门前，襁褓中有半块玉佩，一柄断剑。\n\n（这一页夹在石伯的旧书箱底下，纸已经发黄。）' };
const bookKey = (R: Room, f: Furn) => {
  if (R.theme === 'throne' && f.k === 'desk') return 'throne:desk';
  const shelves = R.furn.filter((x) => x.k === 'shelf');
  return `${R.theme}:${shelves.indexOf(f)}`;
};
export const tqPages = (s: Sim) => TQ_PAGE_KEYS.filter((k) => done(s.progress)['book:' + k]).length;
/** 书摊老夫子 takes the three pages (Dialog's action) */
export function giveTqPages(s: Sim) {
  const D = done(s.progress);
  if (D.tqzhi || tqPages(s) < 3) return;
  D.tqzhi = 1;
  earn(s, 150);
  giveXp(s, 300 + s.progress.level * 10);
  addFavor(s, '书摊 · 老夫子', 30);
  addTitle(s, '补全天阙志');
  s.pushNote({ title: '《天阙志》补全了', text: '老夫子把三页抄本和他那本残书对在一起，手抖得翻不动页。\n\n“缺的就是这三页……原来是这样，原来是这样。”他摘下眼镜擦了半天，“七家不是被谁打散的，是互相疑心散的。那孩子……石某拾的那个孩子……”\n\n他抬头看着你，没有再说下去。' });
  s.chron('你替书摊老夫子补全了《天阙志》。', '听说那本缺了页的《天阙志》，让你给补全了？');
}

// ---------------------------------------------------------------- what's within reach indoors
export interface FurnAct {
  act: string;
  label: string;
  /** off: shown but can't be done now */
  off?: boolean;
}
function actionFor(s: Sim, R: Room, f: Furn): FurnAct | null {
  const D = done(s.progress), day = s.clock.day;
  const owner = OWNER[R.theme];
  switch (f.k) {
    case 'shelf': {
      if (R.theme === 'weaver') return { act: 'cloth', label: '看看架上的绸缎' };
      const k = bookKey(R, f);
      if (!BOOKS[k]) return null;
      return { act: 'book', label: D['book:' + k] ? '翻书架（读过了）' : '翻书架' };
    }
    case 'desk':
      if (R.theme === 'scholar') return { act: 'chore:desk', label: D['chore:desk'] === day ? '帮顾青衫抄书（今天抄过了）' : '帮顾青衫抄书', off: D['chore:desk'] === day };
      if (R.theme === 'throne') return { act: 'book', label: D['book:throne:desk'] ? '看案头的奏折（看过了）' : '看案头的奏折' };
      return null;
    case 'stove':
      return { act: 'cook', label: '下厨' };
    case 'bed':
      if (R.theme !== 'inn') return null;
      return { act: 'inn', label: s.clock.hour >= 18 || s.clock.hour < 6 ? `住一宿 · ${INN_NIGHT} 文` : `歇一歇 · ${INN_DAY} 文` };
    case 'altar':
      if (R.theme !== 'shrine') return null;
      return { act: 'incense', label: D.incense === day ? '上香（今天上过了）' : `上一炷香 · ${INCENSE} 文`, off: D.incense === day };
    case 'statue':
      return R.theme === 'shrine' ? { act: 'bow', label: '拜一拜土地爷' } : null;
    case 'throne':
      return { act: 'throne', label: '坐上龙椅' };
    case 'loom':
      return { act: 'chore:loom', label: D['chore:loom'] === day ? '帮柳三娘织布（今天织过了）' : '帮柳三娘织布', off: D['chore:loom'] === day };
    case 'workbench':
      return { act: 'chore:bench', label: D['chore:bench'] === day ? '帮鲁小斧刨木头（今天刨过了）' : '帮鲁小斧刨木头', off: D['chore:bench'] === day };
    case 'drawers':
      return { act: 'chore:drawers', label: D['chore:drawers'] === day ? '帮孙伯抓药（今天抓过了）' : '帮孙伯抓药', off: D['chore:drawers'] === day };
    case 'chest': {
      if (!owner || R.theme === 'tavern') return null;
      if (D['chest:' + R.theme]) return { act: 'chest', label: '箱子（已经看过了）', off: true };
      return { act: 'chest', label: fvTier(s.progress, owner) >= 4 ? `打开${shortName(owner)}的箱子` : `${shortName(owner)}家的箱子` };
    }
    case 'coop':
      return { act: 'hens', label: D.hens === day ? '喂鸡（今天喂过了）' : '帮王婆婆喂鸡', off: D.hens === day };
    case 'jars':
      if (R.theme === 'tavern') return { act: 'brew', label: D.brew === day ? '尝新酿（今天尝过了）' : '尝一口新酿', off: D.brew === day };
      return null;
    case 'pelts':
    case 'rack':
      return R.theme === 'hunter' ? { act: 'hunter', label: '看看猎具' } : null;
  }
  return null;
}
export const INN_NIGHT = 12, INN_DAY = 6, INCENSE = 3;
/** the nearest thing to do in this room, and how far it is (a person closer than it takes F instead) */
export function furnNear(s: Sim): (FurnAct & { d: number; room: number; fi: number }) | null {
  if (s.indoor < 0 || s.riding >= 0) return null;
  const R = ROOMS[s.indoor];
  if (!R) return null;
  const p = s.player.pos;
  // 石伯's house is a splat (realms.ts): his old book box is anywhere inside, away from the door
  if (R.realm) {
    if (R.theme !== 'elder') return null;
    const [ex, ez] = roomExit(R);
    if (Math.hypot(p[0] - ex, p[2] - ez) < 2.4) return null;
    const D = done(s.progress);
    return { act: 'book', label: D['book:elder:box'] ? '翻看石伯的旧书箱（看过了）' : '翻看石伯的旧书箱', d: 1.4, room: R.id, fi: -1 };
  }
  let best: (FurnAct & { d: number; room: number; fi: number }) | null = null;
  R.furn.forEach((f, fi) => {
    const [hx, hz] = FURN[f.k];
    const c = Math.cos(f.ry ?? 0), sn = Math.sin(f.ry ?? 0);
    const dx0 = p[0] - (R.ox + f.x), dz0 = p[2] - (R.oz + f.z);
    // into the piece's own frame (it's turned by ry about y)
    const lx = dx0 * c - dz0 * sn, lz = dx0 * sn + dz0 * c;
    const d = Math.hypot(Math.max(0, Math.abs(lx) - hx), Math.max(0, Math.abs(lz) - hz));
    if (d > 1.1 || (best && d >= best.d)) return;
    const a = actionFor(s, R, f);
    if (a) best = { ...a, d, room: R.id, fi };
  });
  return best;
}
/** as a touch for the sim's F */
export function furnTouch(s: Sim): Touch | null {
  const n = furnNear(s);
  return n ? ({ kind: 'furn', id: n.room * 1000 + (n.fi + 1), label: n.label } as Touch) : null;
}

// ---------------------------------------------------------------- doing it
const say = (s: Sim, text: string) => s.toast(text);
function nearFolk(s: Sim, names: RegExp, text: string) {
  for (const f of s.fighters)
    if (f.master && names.test(f.name) && !(f as any).away && Math.hypot(f.pos[0] - s.player.pos[0], f.pos[2] - s.player.pos[2]) < 16) s.say(f.pos[0], f.pos[1] + 2.2, f.pos[2], text);
}
export function doFurn(s: Sim, t: Touch) {
  const n = furnNear(s);
  if (!n || n.room * 1000 + (n.fi + 1) !== t.id) return;
  if (n.off) return say(s, n.label);
  const R = ROOMS[n.room], f = n.fi >= 0 ? R.furn[n.fi] : null;
  const P = s.progress, B = bag(P), D = done(P), day = s.clock.day;
  const owner = OWNER[R.theme];
  switch (n.act) {
    case 'book': {
      const k = f ? bookKey(R, f) : 'elder:box';
      const b = BOOKS[k];
      if (!b) return;
      let text = b.text;
      if (k === 'home:0') text = homeBook(s);
      if (!D['book:' + k]) {
        D['book:' + k] = 1;
        if (k !== 'home:0') giveXp(s, 40 + P.level * 5);
        if (b.page) {
          const got = tqPages(s);
          text += `\n\n（《天阙志》的残页，你已经找到 ${got} / 3 页。${got >= 3 ? '凑齐了！拿去给青石集的书摊老夫子看看。' : '老夫子说过，缺的三页散在几户读书人家里。'}）`;
        }
        save(P);
      }
      s.pushNote({ title: b.title, text });
      return;
    }
    case 'cloth':
      return say(s, '一匹一匹的绸子，青的、赭的、月白的。柳三娘说最好的那匹要留给你做衣裳，等你成了亲再说。');
    case 'cook':
      s.game = { kind: 'cook' };
      return;
    case 'inn': {
      const night = s.clock.hour >= 18 || s.clock.hour < 6;
      // a raid on the village tonight: the keeper won't take your money, you'll be woken and sent off at nine
      const cost = raidDueTonight(s) ? 0 : night ? INN_NIGHT : INN_DAY;
      if (purse(P) < cost) return say(s, `住店要 ${cost} 文，你的钱不够。`);
      P.coins = purse(P) - cost;
      nearFolk(s, /伙计/, night ? '客官早些歇着！' : '客官歇会儿！');
      sleep(s);
      save(P);
      return;
    }
    case 'incense':
      if (purse(P) < INCENSE) return say(s, '香钱不够。');
      P.coins = purse(P) - INCENSE;
      D.incense = day;
      addFavor(s, '庙祝 · 慧觉', 2);
      s.say(s.player.pos[0], s.player.pos[1] + 2.4, s.player.pos[2], '土地爷保佑');
      say(s, '一炷香插进香炉，青烟直直地往上走。土地爷保佑：今天得的铜钱多一成半。');
      save(P);
      return;
    case 'bow':
      return say(s, ['土地爷笑眯眯的，好像知道你要说什么。', '你拜了三拜。庙外的风忽然停了一下。', '土地爷的脚边放着几枚铜钱，是村里孩子供的。'][day % 3]);
    case 'throne': {
      nearFolk(s, /禁军/, '大胆！');
      nearFolk(s, /冯保/, '放肆！那是你坐的地方吗！');
      nearFolk(s, /魏如晦/, '……罢了，罢了。');
      if (!D.throne) {
        D.throne = 1;
        addTitle(s, '坐过龙椅');
        s.chron('你在金銮殿上坐了一回龙椅。', '听说你在金銮殿上坐了龙椅？胆子比天还大！');
      }
      say(s, '你在龙椅上坐了一会儿。龙椅又冷又硬，一点也不舒服。从这儿看下去，大殿空空荡荡的。');
      save(P);
      return;
    }
    case 'chore:desk':
    case 'chore:loom':
    case 'chore:bench':
    case 'chore:drawers':
      s.game = { kind: 'chore', chore: n.act.slice(6) };
      return;
    case 'chest': {
      if (!owner) return;
      if (fvTier(P, owner) < 4) return say(s, `这是${shortName(owner)}家的箱子，别乱翻。（和${shortName(owner)}成了知己，也许肯让你看看）`);
      D['chest:' + R.theme] = 1;
      const C = CHESTS[R.theme];
      if (C) {
        for (const [id, k] of Object.entries(C.items)) B[id] = (B[id] ?? 0) + k;
        earn(s, C.coins);
        s.pushNote({ title: `${shortName(owner)}的箱子`, text: C.text });
      }
      save(P);
      return;
    }
    case 'hens':
      D.hens = day;
      addFavor(s, '王婆婆', 3);
      nearFolk(s, /王婆婆/, '好孩子，好孩子！');
      say(s, '你撒了一把谷子，芦花鸡们扑棱着翅膀抢。王婆婆在灶边笑得合不拢嘴。');
      save(P);
      return;
    case 'brew':
      D.brew = day;
      s.buffs.regen = Math.max(s.buffs.regen, 60);
      nearFolk(s, /小六子/, '客官，这可是掌柜的今年头一坛！');
      say(s, '你偷偷舀了一勺今年的新酿：甜里带辣，一路暖到肚子里，一分钟里慢慢回血。');
      save(P);
      return;
    case 'hunter':
      return say(s, B.bow ? '弓、叉、套索、兽夹，挂得整整齐齐。韩老三说，好猎人从不打怀崽的母鹿。' : '墙上挂着几张弓。韩老三卖猎弓，五十文一张：有了弓，对着三十步内的鹿兔按 F 就能射猎，秋天收获加倍。');
  }
}
const CHESTS: Partial<Record<Room['theme'], { coins: number; items: Record<string, number>; text: string }>> = {
  hunter: { coins: 60, items: { hide: 4, venison: 2 }, text: '箱子里是一张完整的雪狼皮，还有一只七家的铜铃，系在狗项圈上。\n\n韩老三说：“铃留着，是阿黑的。皮子和肉你拿去。”' },
  weaver: { coins: 60, items: { silk: 2 }, text: '箱底压着一面没织完的旗，素白的底，只起了一口钟的轮廓。\n\n柳三娘说：“我娘织到这儿，天阙就烧了。这两匹绸子你拿去，旗……等你上了天阙，我再织完它。”' },
  herbalist: { coins: 60, items: { herb: 2, plaster: 2 }, text: '箱子里是一束干了的雪莲，用红绳扎着，旁边是一张字条：「还你的花。楚」。\n\n孙伯说：“那年我替他采的。他上山前把花还给我了。血参和膏药你带着，路上用。”' },
  carpenter: { coins: 80, items: { haste: 2 }, text: '箱子里是一套小小的木剑木刀，七件，每件刻着一个姓。\n\n鲁小斧说：“我爷爷给七家的孩子做的，一直没送出去。你拿着神行符吧，木剑……留给以后村里的孩子。”' },
  scholar: { coins: 100, items: { book: 2 }, text: '箱子里是顾青衫三次落第的文章，每一篇都只写了一句：「钟不鸣，人不还。」\n\n他红着脸说：“别看了别看了。这两本杂记送你，比我的文章好看。”' },
  elders: { coins: 60, items: { tofu: 2, peach: 4 }, text: '箱子里是一件小小的红肚兜，针脚细密，绣着一口钟。\n\n王婆婆摸着肚兜说：“那年守阙人家添了娃娃，我绣的。没来得及送上山……孩子，你穿不下了，婆婆给你留着。”' },
};
/** 你的江湖: the home shelf writes up your own story so far */
function homeBook(s: Sim) {
  const P = s.progress, D = done(P);
  const T = P.titles ?? [];
  const fv = Object.values(((P as any).fv ?? {}) as Record<string, { f: number }>);
  const er = Object.values(((P as any).er ?? {}) as Record<string, number>).filter((k) => k === 99).length;
  return [
    `你 ${P.level} 级，身上有 ${purse(P)} 文。`,
    T.length ? `江湖上的人叫你：${T.slice(-6).map((t) => `「${t}」`).join('')}${T.length > 6 ? ` 等 ${T.length} 个名号` : ''}。` : '江湖上还没人叫得出你的名号。',
    `认识的乡亲 ${fv.filter((r) => r.f >= 10).length} 位，知己 ${fv.filter((r) => r.f >= 100).length} 位；办成的人情事 ${er} 件。`,
    D.tqzhi ? '《天阙志》补全了。' : `《天阙志》的残页，找到 ${tqPages(s)} / 3 页。`,
    '（按 J 看江湖志，N 看图鉴里的人情簿。）',
  ].join('\n');
}

// ---------------------------------------------------------------- 下厨
export function cookable(s: Sim) {
  const B = bag(s.progress);
  return DISHES.map((d) => ({ d, ok: Object.entries(d.need).every(([id, n]) => (B[id] ?? 0) >= n) }));
}
export function cook(s: Sim, id: string) {
  const d = DISHES.find((x) => x.id === id);
  const B = bag(s.progress);
  if (!d || !Object.entries(d.need).every(([k, n]) => (B[k] ?? 0) >= n)) return false;
  for (const [k, n] of Object.entries(d.need)) B[k] -= n;
  B[d.id] = (B[d.id] ?? 0) + 1;
  const D = done(s.progress);
  D.cooked = (D.cooked ?? 0) + 1;
  if (D.cooked === 10) addTitle(s, '灶上好手');
  if (D.cooked === 40) addTitle(s, '江湖厨神');
  s.toast(`做好了${d.name}，包好放进包袱（B 打开，打架前吃）`);
  save(s.progress);
  return true;
}

// ---------------------------------------------------------------- 帮工: a hand at the loom, the bench, the desk, the drawers
export const CHORES: Record<string, { title: string; who: string; how: string; strokes: number; pay: (s: Sim, hits: number) => string }> = {
  loom: {
    title: '帮柳三娘织布', who: '织娘 · 柳三娘', how: '梭子走到中间的红框里按空格，穿一道纬线。五道里穿准三道，就织成一寸好布。', strokes: 5,
    pay: (s, h) => {
      if (h >= 3) {
        bag(s.progress).silk = (bag(s.progress).silk ?? 0) + 1;
        return '柳三娘摸了摸布面：“匀！这一匹算你的。”（得了一匹绸缎）';
      }
      earn(s, 10);
      return '布面有几处松了。柳三娘笑着说：“头回织成这样不错了。”塞给你十文。';
    },
  },
  bench: {
    title: '帮鲁小斧刨木头', who: '木匠 · 鲁小斧', how: '刨子走到红框里按空格，推一刨。五刨里刨平三刨，就是一块好板子。', strokes: 5,
    pay: (s, h) => {
      earn(s, h >= 3 ? 30 : 12);
      return h >= 3 ? '鲁小斧拿板子对着光看了看：“平！比我徒弟强。”给了你三十文。' : '板子刨得坑坑洼洼的。鲁小斧还是给了你十二文：“刨花倒是挺好看。”';
    },
  },
  desk: {
    title: '帮顾青衫抄书', who: '书生 · 顾青衫', how: '笔锋走到红框里按空格，落一笔。五笔里落准三笔，这一页就算抄好。', strokes: 5,
    pay: (s, h) => {
      earn(s, h >= 3 ? 35 : 10);
      if (h >= 3) giveXp(s, 30);
      return h >= 3 ? '顾青衫看了看你抄的字：“字如其人，有骨头。”给了你三十五文，还跟你讲了讲书里的道理。' : '墨洇了好几处。顾青衫叹了口气：“我重抄吧。”还是塞了你十文。';
    },
  },
  drawers: {
    title: '帮孙伯抓药', who: '药农 · 孙伯', how: '秤杆平到红框里按空格，抓一味药。五味里抓准三味，这一副药就配成了。', strokes: 5,
    pay: (s, h) => {
      if (h >= 3) {
        bag(s.progress).plaster = (bag(s.progress).plaster ?? 0) + 1;
        return '孙伯把药包好：“分毫不差。这帖金疮药你拿着。”（得了一帖金疮药）';
      }
      earn(s, 10);
      return '有两味抓多了。孙伯摇摇头又倒回去：“多了是毒，少了没用。”还是给了你十文。';
    },
  },
};
export function choreDone(s: Sim, key: string, hits: number) {
  const C = CHORES[key];
  if (!C) return '';
  const D = done(s.progress);
  if (D['chore:' + key] === s.clock.day) return '今天已经帮过了。';
  D['chore:' + key] = s.clock.day;
  addFavor(s, C.who, h3(hits));
  const out = C.pay(s, hits);
  save(s.progress);
  return out;
}
const h3 = (hits: number) => (hits >= 3 ? 5 : 2);

// ---------------------------------------------------------------- 听书: your own deeds told back
export const STORY_COST = 4;
export const storyReady = (s: Sim) => s.worldT - (done(s.progress).storyAt ?? -1e9) > DAY_S / 4;
const told = (t: string) => t.replace(/你的/g, '那少侠的').replace(/你/g, '少侠');
/** the tale: a few of what you did lately in the storyteller's words, and at the end a hint of something unfound */
export function tellStory(s: Sim, teller: string): { title: string; lines: string[] } | null {
  const P = s.progress, D = done(P);
  if (!storyReady(s) || purse(P) < STORY_COST) return null;
  P.coins = purse(P) - STORY_COST;
  D.storyAt = s.worldT;
  D.storyN = (D.storyN ?? 0) + 1;
  const deeds = s.chronicle.filter((e) => e.talk).slice(-4);
  const p = s.player;
  p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.2);
  addFavor(s, teller, 3);
  chatted(s, teller);
  const lines = [`啪！列位看官，今日说一段《青石少侠传》第${D.storyN}回。`];
  if (deeds.length) {
    lines.push('话说青石村有一位少侠，来历不明，身手不凡。');
    for (const e of deeds) lines.push(`${e.d}，${told(e.text)}`);
    lines.push('列位，这些可都是真事，小老儿亲耳听来的！');
  } else {
    lines.push(...TELLER_LINES.slice(0, 3));
    lines.push('……今天就说到这儿。等那位少侠闯出些名堂，小老儿再给他编一段！');
  }
  const hint = tellRumor(s, { chest: 2, cave: 2, view: 2, wonder: 2, den: 1 });
  lines.push(hint ? `欲知后事如何？听说……${hint}` : '欲知后事如何，且听下回分解！');
  save(P);
  return { title: `听书 · 第${D.storyN}回`, lines };
}

// ---------------------------------------------------------------- 划拳
export const QUAN_CALL = ['全无', '一定恭喜', '哥俩好', '三星照', '四喜财', '五魁首', '六六顺', '七个巧', '八匹马', '快喝酒', '满堂红'];
export const QUAN_STAKE = 10;
/** one throw: both show fingers and call a total; whoever calls right alone makes the other drink */
export function quanThrow(mine: number, call: number) {
  const opp = Math.floor(Math.random() * 6);
  // the drunk calls his own fingers plus a guess at yours (a little worse than chance when he's had a few)
  const oppCall = opp + Math.floor(Math.random() * 6);
  const total = mine + opp;
  const me = call === total, him = oppCall === total;
  return { opp, oppCall, total, win: me && !him, lose: him && !me };
}
export function quanDone(s: Sim, who: string, won: boolean) {
  const P = s.progress, D = done(P);
  if (won) {
    earn(s, QUAN_STAKE * 2);
    D.quanWins = (D.quanWins ?? 0) + 1;
    if (D.quanWins === 5) addTitle(s, '酒中豪杰');
  }
  addFavor(s, who, won ? 2 : 4);
  save(P);
}
export const ITEM_NAME = (id: string) => ITEMS[id]?.name ?? id;
