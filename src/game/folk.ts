// 乡亲 (owner: the folk you can talk to were dull, each said its three lines and nothing came of it). Here: favour
// (folkFavor.ts) rising with daily talk, gifts they like and favours done, and what each tier brings (打听 for free, a
// tenth off, their heart's words, a keepsake); what they say first (by the hour, the weather, your standing, what you
// did); what they gossip; 打听 (a rumour of something you haven't found yet, marked on the big map); 问路 (a
// waypoint on the maps and the HUD); and the greeting slip a folk who knows you calls out as you pass.
import type { Sim } from './sim';
import type { Fighter } from './types';
import type { Folk } from './places';
import { PLACES, placeOf, FOLK } from './places';
import { ALL_FOLK } from './interiors';
import { FV_TIERS, fvFriends, fvRec, fvTier, shortName } from './folkFavor';
import { ITEMS, SHOPS } from './economy';
import { addTitle, bag, done, earn, purse, titles, wantOf } from './play';
import { save } from './progress';
import { worldRemark } from './life';
import { ex, placed } from './explore';
import { DENS, bossNameOf, menNameOf } from './foes';
import { RIVALS } from './jianghu';
import { GATES, lit } from './gates';
import { DUNGEONS } from './dungeonLayout';
import { EV_NAME } from './events';
import { REGION_NAME, TOWNS, regionAt } from './outer';
import { GD_ARCH_R, SNOW_CAMP, TQ_ROAD, roadFrame, roadPoint } from './layout';
import { MARKET_ROAD } from './props';
import { CT_POS } from './court';
import { TEAHOUSE } from './props';
import { HOME } from './village';
import { QUESTS, questTarget } from './quests';

// ---------------------------------------------------------------- who they are, roughly (by the body they wear)
export type FolkSort = 'kid' | 'elder' | 'scholar' | 'lady' | 'soldier' | 'worker' | 'monk' | 'healer' | 'merchant' | 'official';
const SORT_BY_MODEL: Record<string, FolkSort> = {
  'npc-girl.glb': 'kid', 'npc-boy.glb': 'kid', 'npc-kid2.glb': 'kid',
  'npc-granny.glb': 'elder', 'npc-oldman.glb': 'elder', 'npc-elder.glb': 'elder',
  'npc-scholar.glb': 'scholar',
  'npc-lady.glb': 'lady', 'npc-courtesan.glb': 'lady', 'npc-princess.glb': 'lady', 'npc-maid.glb': 'lady', 'npc-dancer.glb': 'lady', 'npc-zhunv.glb': 'lady', 'npc-miaonv.glb': 'lady',
  'npc-guard.glb': 'soldier', 'npc-palaceguard.glb': 'soldier', 'npc-general.glb': 'soldier', 'npc-swordsman.glb': 'soldier', 'npc-hunter.glb': 'soldier', 'npc-herder.glb': 'soldier',
  'npc-farmer.glb': 'worker', 'npc-peddler.glb': 'worker', 'npc-noodle.glb': 'worker', 'npc-fisherman.glb': 'worker', 'npc-butcher.glb': 'worker', 'npc-smith.glb': 'worker', 'npc-beggar.glb': 'worker', 'npc-merchantwoman.glb': 'worker', 'npc-tavern.glb': 'worker',
  'npc-monk.glb': 'monk', 'npc-novice.glb': 'monk', 'npc-nun.glb': 'monk',
  'npc-doctor.glb': 'healer', 'npc-fortune.glb': 'healer',
  'npc-hushang.glb': 'merchant',
  'npc-official.glb': 'official', 'npc-eunuch.glb': 'official',
};
export const sortOf = (folk: Folk): FolkSort => SORT_BY_MODEL[folk.model] ?? 'worker';

// ---------------------------------------------------------------- what they like
const LIKE_BY_SORT: Record<FolkSort, string[]> = {
  kid: ['tanghulu', 'firefly', 'peach', 'd_peach'],
  elder: ['tea', 'tofu', 'peach', 'wine', 'd_crucian'],
  scholar: ['book', 'tea', 'd_mandarin'],
  lady: ['rouge', 'silk', 'peach', 'd_peach'],
  soldier: ['wine', 'kumis', 'venison', 'd_venison', 'feast'],
  worker: ['noodle', 'wine', 'tofu', 'd_carp', 'd_hare'],
  monk: ['tea', 'peach', 'tofu', 'd_peach'],
  healer: ['herb', 'lotus', 'qiye', 'jinxian', 'lingzhi', 'tea'],
  merchant: ['grapewine', 'silk', 'pearl'],
  official: ['tea', 'silk', 'book', 'rouge'],
};
const HATE_BY_SORT: Partial<Record<FolkSort, string[]>> = {
  monk: ['wine', 'kumis', 'grapewine', 'venison', 'hare', 'd_venison', 'd_hare', 'd_carp', 'feast'],
  kid: ['wine', 'kumis', 'grapewine'],
};
/** a few have their own taste */
const LIKE_OWN: Record<string, string[]> = {
  '樵夫 · 老周': ['noodle', 'd_hare'],
  '更夫': ['lantern', 'wine', 'tea'],
  '小少爷': ['book', 'tanghulu'],
  '镇国大将军 · 霍铮': ['wine', 'd_venison'],
  '御医 · 钱济生': ['herb', 'lotus', 'lingzhi'],
  '渔翁 · 老钓': ['wine', 'goldcarp', 'd_mandarin'],
  '猎户 · 韩老三': ['hide', 'wine', 'd_venison'],
  '铁匠 · 张大锤': ['iron', 'xuan', 'wine'],
  '酒肆掌柜 · 杏娘': ['silk', 'rouge', 'peach'],
  '长公主 · 萧清徽': ['rouge', 'tanghulu', 'peach'],
  '宫女 · 碧桃': ['tanghulu', 'rouge'],
  '书摊 · 老夫子': ['book', 'tea'],
  '胖大海': ['grass', 'carp'],
  '面摊 · 胖大海': ['grass', 'carp', 'crucian'],
  '药农 · 孙伯': ['lotus', 'herb', 'tea'],
  '王婆婆': ['jar', 'tofu', 'peach'],
  '王老汉': ['wine', 'jar'],
  '雪岭 · 老参客': ['lotus', 'ginger', 'wine'],
  '牧民长老 · 阿木古': ['kumis', 'tea'],
  '胡商 · 康萨保': ['grapewine', 'pearl', 'silk'],
  '寨老 · 龙公': ['wine', 'tea'],
  '采珠女 · 阿蚌': ['rouge', 'silk'],
};
export function tasteOf(folk: Folk) {
  const sort = sortOf(folk);
  return { like: LIKE_OWN[folk.name] ?? LIKE_BY_SORT[sort], hate: HATE_BY_SORT[sort] ?? [] };
}
/** what can be given: anything carried that isn't a tool, a mount, gear, a story item or a hen being taken home */
export function giftable(s: Sim) {
  const B = bag(s.progress);
  return Object.entries(B)
    .filter(([id, n]) => n > 0 && ITEMS[id] && !['tool', 'mount', 'gear', 'quest', 'service', 'mat'].includes(ITEMS[id].kind) && id !== 'hen' && !id.startsWith('ks:'))
    .map(([id, n]) => ({ id, n }));
}

// ---------------------------------------------------------------- favour going up, and what each tier brings
const KS_THING: Record<FolkSort, string> = {
  kid: '一只草编的蚱蜢', elder: '一双纳好的鞋垫', scholar: '一方用旧了的砚台', lady: '一方绣着杏花的帕子', soldier: '一枚磨得发亮的铜虎符',
  worker: '一枚穿了红绳的铜钱', monk: '一串菩提子', healer: '一页手抄的药方', merchant: '一枚西域的琉璃珠', official: '一枚刻着名字的象牙笏片',
};
/** the keepsake a 知己 gives: a bag thing of its own (registered the first time it's needed) */
export function keepsakeId(name: string) {
  const id = 'ks:' + name;
  if (!ITEMS[id]) {
    const folk = ALL_FOLK.find((f) => f.name === name);
    const thing = folk ? KS_THING[sortOf(folk)] : '一件小物件';
    ITEMS[id] = { id, name: `${shortName(name)}的信物`, price: 0, kind: 'quest', desc: `${shortName(name)}送你的${thing}。知己才给的东西。` };
  }
  return id;
}
const BACK_GIFT: Record<FolkSort, [string, number]> = {
  kid: ['firefly', 1], elder: ['peach', 3], scholar: ['book', 1], lady: ['rouge', 1], soldier: ['wine', 1],
  worker: ['noodle', 1], monk: ['peach', 2], healer: ['plaster', 1], merchant: ['haste', 1], official: ['tea', 2],
};
/** their heart's words at 交好 (some have their own; the rest by who they are) */
const HEART: Record<string, string> = {
  '铁匠 · 张大锤': '我师父临死前说，天阙的剑都有名字。他打的最后一柄叫「守」，送上山那天下着雪。后来山上起了火，那柄剑……我总觉得它还在。',
  '酒肆掌柜 · 杏娘': '你小时候，石伯常抱着你来我这儿讨米汤喝。你一哭，我就给你蘸一点杏花酿，你就不哭了。这事别告诉石伯。',
  '庙祝 · 慧觉': '我年轻时是梵音寺的弟子。天阙出事那夜，师父让我下山躲着，说佛门不该卷进去。我躲了二十年。每回看见你，我都觉得该做点什么。',
  '村妇 · 秀兰': '孩子他爹走的那年，我天天站在寨门口等。后来不等了，就天天去河边洗衣裳，那里能看见北边的路。',
  '更夫': '我其实怕黑。年轻时打更，是因为别人都不肯干。打着打着，就觉得整个村子的觉都是我守着的，也就不怕了。',
  '樵夫 · 老周': '我砍柴从来不砍北坡那几棵老松。我爹说那是天阙的人种的，一棵是一个人。少了一棵，就少了一个人记着他们。',
  '渔翁 · 老钓': '我年轻时在天阙山下撑船，送过七家的人过河。有个姑娘每回都多给我一文钱，说是买个平安。那年冬天她再没来过。',
  '灯笼匠 · 胡老爹': '我师父说，灯笼不是照路的，是告诉山上的人：山下还有人等着。我一辈子扎灯笼，就扎这一个意思。',
  '书摊 · 老夫子': '我卖书卖了四十年，最好的那本从来没卖过：是我自己写的，写一个书生考不中，回乡教孩子识字。写的就是我。',
  '面摊 · 胖大海': '石伯吃了我三十年面，从来没给过钱。他说等你长大了，你来还。我一直记着账呢，哈哈，不过这账我不打算收了。',
  '糖葫芦 · 小石头': '我爹不是卖糖葫芦的，他是镖师，三年前走镖没回来。我卖糖葫芦攒钱，攒够了就去找他。',
  '老叫花': '我说我是天阙门下，没人信。那年我十二岁，在天阙看山门。火起来那夜，是守阙人把我从门洞里拎出来扔下山的。',
  '扒手 · 三只手': '我娘的腿，是伪朝的兵踩断的。我偷东西，专偷穿官靴的。……好吧，有时候也偷别人。',
  '武师 · 赵铁臂': '我当过兵，打过七家的人。那年我十九岁，一个七家的姑娘一剑挑了我的刀，没杀我，只说了一句：回家去。',
  '晒太阳的老秦头': '我想起来你像谁了。你像守阙人的夫人，笑起来眼角往下弯。她下山买过我的柴，多给了钱还说是我饶的。',
  '教书先生 · 孟夫子': '我教孩子们写的第一个字不是「人」，是「家」。人人都有个家，可有些人的家在山上，回不去了。',
  '猎户 · 韩老三': '我那两条狗，一条叫大黄，一条叫阿黑。阿黑是从天阙山上捡来的，脖子上挂着七家的铜铃。我一直没摘。',
  '织娘 · 柳三娘': '七家的旗子，七种颜色，我娘织的。最后一面是守阙人家的，素白，只绣一口钟。我娘说，那家人是替天下人守钟的。',
  '药农 · 孙伯': '雪线上的雪莲，我年轻时采过一回，是替一个受了伤的七家人采的。他好了以后上山去了，再没下来。',
  '木匠 · 鲁小斧': '村口牌坊的榫头，我爷爷特意留了一个松的。他说，等天阙的人回来，敲三下那个榫，牌坊会响。',
  '王婆婆': '我家老头子给天阙挑过水。那年守阙人添了个娃娃，是老头子挑的水给娃娃洗的第一回澡。……孩子，你今年多大了？',
  '镇国大将军 · 霍铮': '我带兵上过一回天阙，萧承乾在殿前跪了一夜，求守阙人开钟。守阙人没开。第二天就起了火。我到现在不知道，谁对谁错。',
  '长公主 · 萧清徽': '皇兄小时候背着我在御花园里跑，摔了一跤，自己磕破了头，先问我疼不疼。那样的人，怎么会变成现在这样。',
  '游侠 · 沈孤': '我等的那个人，二十年前约我在望阙台见。我去了，她没来。我就一直等。等到后来，等本身成了活着的理由。',
  '卖艺的 · 红绫': '我娘也是跳舞的，跳的就是这支绸子舞。她临走前说，跳舞的时候抬头看，总有人在看你，你就不孤单了。',
  '丞相 · 魏如晦': '老夫这辈子只求过一回人，求的是守阙人：让他把钟给圣上敲一下。他说钟一敲，天下就乱了。如今天下还是乱了。',
  '御医 · 钱济生': '宫里人人有病，我治得好的是身上的。丞相那个病，是二十年前天阙那场火落下的，烧在心里，我治不了。',
  '说书先生 · 铁嘴张': '我说了一辈子天阙七家，其实我见过他们一回：七个人骑马从茶楼门口过，最后那个回头冲我笑了笑。我说书，就为那一笑。',
  '雪岭 · 守山人': '我守山二十年，守的不是山，是山上那条路。天阙的人要回来，总得有条路走。',
  '牧民长老 · 阿木古': '草原上的人不记字，记歌。有一首老歌唱天阙的钟：钟一响，马不跑，羊不叫，天下的刀都入鞘。',
  '寨老 · 龙公': '银溪寨的女人出嫁要戴银冠，银冠上有七颗银铃。老人说，那是照着天阙七家打的。',
  '采珠女 · 阿蚌': '阿哥被抓走那天，把最大的一颗珠子塞进我手里，说：「换钱买船，别等我。」我没换，一直攥着。',
};
const HEART_BY_SORT: Record<FolkSort, string> = {
  kid: '我跟你说个秘密，你不许告诉别人：我长大了也要像你一样，一个人走很远很远的路。',
  elder: '活到我这把岁数，什么都看淡了。就是看见你们年轻人，心里还热乎。好好活着，比什么都强。',
  scholar: '书上的道理我讲得头头是道，可真遇上事，我连刀都不敢拔。你不一样。',
  lady: '这些话我没跟别人说过：有时候夜里睡不着，我就想，要是我也会武功，会去哪儿呢。',
  soldier: '当兵的不怕死，怕的是不知道为谁死。跟你说说话，心里反倒踏实了。',
  worker: '日子苦是苦，可有你这样的人在外头挡着，我们才睡得着觉。我心里记着呢。',
  monk: '出家人不打诳语：我修了半辈子的心，还不如看你出一回手明白得多。',
  healer: '医者看人，先看眼睛。你的眼睛里有事，压着很久了。哪天想说了，来找我。',
  merchant: '做买卖的，嘴上说的都是钱。可你是我在这条路上遇见的第一个，没跟我讲价的人。',
  official: '官场上说话，十句里九句是假的。今天跟你说的这一句是真的：这天下，还有救。',
};
export const heartOf = (folk: Folk) => HEART[folk.name] ?? HEART_BY_SORT[sortOf(folk)];

/** favour up (or down), and whatever a new tier brings */
export function addFavor(s: Sim, name: string, n: number) {
  const P = s.progress, r = fvRec(P, name);
  const t0 = fvTier(P, name);
  r.f = Math.max(0, Math.min(100, r.f + n));
  const t1 = fvTier(P, name);
  if (t1 > t0 && t1 > (r.got ?? 0)) {
    r.got = t1;
    tierUp(s, name, t1);
  }
  save(P);
}
function tierUp(s: Sim, name: string, t: number) {
  const P = s.progress, B = bag(P), short = shortName(name);
  const folk = ALL_FOLK.find((f) => f.name === name);
  const sort = folk ? sortOf(folk) : 'worker';
  switch (t) {
    case 1:
      s.toast(`和${short}相识了：往后找${short}打听消息，不收你的钱。`);
      return;
    case 2: {
      if (SHOPS[name]) s.toast(`${short}拿你当熟人了：往后在${short}这儿买东西，让你一成。`);
      const [id, k] = BACK_GIFT[sort];
      B[id] = (B[id] ?? 0) + k;
      s.toast(`${short}塞给你${ITEMS[id].name}${k > 1 ? ' × ' + k : ''}：“拿着，别客气。”`);
      return;
    }
    case 3:
      if (folk) s.pushNote({ title: `${short}的心里话`, text: heartOf(folk) });
      return;
    case 4: {
      const id = keepsakeId(name);
      B[id] = 1;
      earn(s, 80);
      s.pushNote({ title: `知己 · ${short}`, text: `${short}把${folk ? KS_THING[sort] : '一件小物件'}塞到你手里：“这个你留着。往后不管走多远，回青石村这边，总有个人惦记你。”\n\n（${short}的屋里或摊上，有些东西现在肯让你碰了；买东西让你一成半。）` });
      s.chron(`你和${short}成了知己。`, `${short}逢人就夸你，说你是他的知己。`);
      const n = fvFriends(P);
      if (n >= 5) addTitle(s, '人缘极好');
      if (n >= 15) addTitle(s, '四海之内皆兄弟');
      return;
    }
  }
}

// ---------------------------------------------------------------- talk
/** the first chat of the day warms them a little */
export function chatted(s: Sim, name: string) {
  const r = fvRec(s.progress, name);
  if (r.talk === s.clock.day) return;
  r.talk = s.clock.day;
  addFavor(s, name, 2);
}
const LIKED_SAY = ['哎呀，你怎么知道我喜欢这个！', '这个好，这个好！', '你有心了。', '正想着呢，你就送来了。'];
const PLAIN_SAY = ['谢谢你惦记着。', '那我就收下了。', '客气什么。'];
const HATED_SAY = ['这个……我用不上，你留着吧。', '你的心意我领了，东西就算了。'];
/** gives one of a thing: liked ones count most (once a day each folk) */
export function giveGift(s: Sim, folk: Folk, id: string): string {
  const P = s.progress, B = bag(P), r = fvRec(P, folk.name);
  if (!(B[id] > 0)) return '';
  if (r.gift === s.clock.day) return '今天已经收过你的礼了，再收就不好意思了。';
  const t = tasteOf(folk);
  const hate = t.hate.includes(id), like = t.like.includes(id);
  if (hate) return HATED_SAY[s.clock.day % HATED_SAY.length];
  B[id]--;
  r.gift = s.clock.day;
  const worth = Math.min(8, Math.round((ITEMS[id]?.price ?? 5) / 15));
  addFavor(s, folk.name, (like ? 12 : 4) + worth);
  save(P);
  return (like ? LIKED_SAY : PLAIN_SAY)[(s.clock.day + id.length) % (like ? LIKED_SAY.length : PLAIN_SAY.length)];
}

const HOUR_HELLO = (h: number) => (h < 5 ? '这么晚了' : h < 9 ? '早' : h < 12 ? '来啦' : h < 14 ? '吃了没' : h < 18 ? '来啦' : h < 21 ? '晚上好' : '这么晚了');
/** what they say when you walk up: a wish, or a greeting by how well they know you, the hour, the weather */
export function greeting(s: Sim, folk: Folk): string {
  const P = s.progress, t = fvTier(P, folk.name), short = shortName(folk.name);
  const T = titles(P), name = T.length && t >= 2 ? `「${T[T.length - 1]}」` : t >= 3 ? '老朋友' : '少侠';
  const hello = HOUR_HELLO(s.clock.hour);
  const c = s.clock;
  if (t === 0) return folk.lines[0];
  const pool = [
    `${hello}，${name}！`,
    t >= 3 ? `你可来了，${short}正念叨你呢。` : `${name}，又见面了。`,
  ];
  if (c.festival) pool.push(`${c.festival.name}好啊，${name}！`);
  const say = pool[(c.day + folk.name.length) % pool.length];
  const r = remark(s, folk);
  return r ? `${say}${r}` : say;
}
/** the world as they see it today: the weather, the season, the festival, what you did lately */
export function remark(s: Sim, folk: Folk) {
  const deeds = s.chronicle.filter((e) => e.talk).map((e) => e.talk!);
  return worldRemark(s.clock, s.weather, deeds, ((s.clock.day * 7 + folk.name.length * 13 + Math.floor(s.clock.hour)) % 97) / 97);
}
/** a few who talk about each other (the village's threads) */
const GOSSIP: Record<string, string[]> = {
  '铁匠 · 张大锤': ['杏娘的酒坛子，铁箍都是我打的。她欠我三坛酒钱，嘿，不急。', '鲁小斧那小子手巧，就是钉子总找我要。'],
  '酒肆掌柜 · 杏娘': ['阿萝唱《七家谣》的时候，你注意看醉汉，他总在偷偷抹眼泪。', '钱八又在里头赌，赢了请全店喝酒，输了就赊账。'],
  '货郎': ['钱小二那小子抢我生意！……其实我们是同乡，他哥在驿站当伙计。', '苏娘子的绸子都是柳三娘织的，转手就翻三倍。'],
  '更夫': ['赵四巡街，我打更，一个白天一个夜里，青石村就这么守着。', '老秦头说他年轻时见过天阙的人下山，我不信，他连我名字都记不住。'],
  '书摊 · 老夫子': ['顾青衫那孩子书读得好，就是命不好，考了三回没中。', '《天阙志》缺的那三页，听说散在村里几户读书人家里。'],
  '面摊 · 胖大海': ['那个三只手，常在我摊子边转悠。我知道他偷东西，可他家里还有个瘸腿的娘。', '樵夫老周每天天黑前来吃一碗面，雷打不动。'],
  '老叫花': ['八哥张那只鸟会说"天阙"？……那是我教的。不信你问它。', '庙里的慧觉，年轻时是梵音寺的和尚，你别看他现在慈眉善目。'],
  '卖艺的 · 红绫': ['那个戴斗笠的剑客又来了，站在那儿看我跳，一看就是一个时辰，也不给钱。', '我弟弟狗蛋身子弱，我跳舞挣的钱都给他抓药了。'],
  '游侠 · 沈孤': ['那个跳绸子舞的姑娘，眉眼像一个人。', '永安城的酒没有青石村的好喝，可青石村离天阙太近，我不敢多待。'],
  '宫女 · 小荷': ['我家在南边的山里，寨子里的女人都戴银冠。好多年没回去了。', '碧桃也是卖进宫的，她娘就在城外，可宫规不许她出去。'],
  '学童 · 虎子': ['赵铁臂师傅的马步扎得可稳了，我推都推不动。可他说我太小，不肯教。', '小石头也想学武，我们俩约好了一起拜师。'],
  '糖葫芦 · 小石头': ['虎子说要跟我一起拜赵师傅为师，可赵师傅只喝酒不收徒。'],
  '渔翁 · 老钓': ['河里漂下来的那面旗子，我藏在船舱底下。慧觉认得旗上的字，可我一直没敢拿给他看。'],
  '戏班班主 · 余老板': ['《守阙记》唱了二十年，大家都会背了。要是有出新戏就好了……', '茶楼的铁嘴张最会编故事，可他只肯说，不肯写。'],
  '鸟贩 · 八哥张': ['这只八哥是从老叫花手里买的，买来就会说"天阙"。'],
  '扒手 · 三只手': ['我娘的腿一到阴天就疼，慧明大师说要好药，可我哪来的钱。'],
  '灯笼匠 · 胡老爹': ['天阙古道上那些石灯，二十年没人点过了。我这把老骨头爬不上去。'],
  '木匠 · 鲁小斧': ['给石伯做的椅子就差钉子和坐面了：钉子得找张大锤，坐面要一张好皮子。'],
  '进京赶考的举子': ['盘缠不够，我打算一路给人写信挣钱，走到京城大概要一年。'],
};
/** 闲聊: their own lines, what's going on in the world, and what they say about the others */
export function chatPool(s: Sim, folk: Folk, extra: string[] = []): string[] {
  const out = [...extra, ...folk.lines];
  const r = remark(s, folk);
  if (r) out.push(r);
  if (fvTier(s.progress, folk.name) >= 1) out.push(...(GOSSIP[folk.name] ?? []));
  return out;
}

// ---------------------------------------------------------------- 打听: rumours of things not yet found
export interface Rumor {
  x: number;
  z: number;
  r: number;
  label: string;
  /** the day it was heard */
  day: number;
  kind: string;
  /** what it points at (x, z is only near it for a hidden thing) */
  tx?: number;
  tz?: number;
}
export const rumors = (s: Sim): Rumor[] => ((s.progress as any).rum ??= []);
const DIRS = ['东', '东北', '北', '西北', '西', '西南', '南', '东南'];
/** which way, as folk say it (north is -z, as on the map) */
export function dirWord(dx: number, dz: number) {
  const a = ((Math.atan2(-dz, dx) * 180) / Math.PI + 360 + 22.5) % 360;
  return DIRS[Math.floor(a / 45)];
}
export const farWord = (d: number) => (d < 120 ? '不远' : d < 400 ? '一里来地' : d < 800 ? '两三里地' : d < 1500 ? '四五里地' : '七八里地');
type RumorPick = { w: number; make: () => { text: string; x: number; z: number; r: number; label: string; tx: number; tz: number } | null; kind: string };
/** how far and which way from where you stand */
const where = (s: Sim, x: number, z: number) => {
  const p = s.player.pos;
  return `往${dirWord(x - p[0], z - p[2])}${farWord(Math.hypot(x - p[0], z - p[2]))}`;
};
function nearestOf<T extends { x: number; z: number }>(s: Sim, list: T[], ok: (t: T) => boolean, max = 1600) {
  const p = s.player.pos;
  let best: T | null = null, bd = max;
  for (const t of list) {
    if (!ok(t)) continue;
    const d = Math.hypot(t.x - p[0], t.z - p[2]);
    if (d < bd) {
      bd = d;
      best = t;
    }
  }
  return best;
}
/** what kind of news a folk hears: road folk know roads, drinkers know fights, the street knows the ground */
function newsKinds(folk: Folk): Record<string, number> {
  const n = folk.name;
  if (/伙计|行商|赶路人|镖师|驿卒|挑担|新媳妇|举子|驼夫|胡商|老板娘/.test(n)) return { gate: 3, den: 2, rival: 2, dungeon: 2, view: 1, event: 2, chest: 1 };
  if (/杏娘|酒客|醉汉|跑堂|钱八|阿萝|何掌柜|包金刚|赵四|武师|关兵|守关/.test(n)) return { den: 3, rival: 3, event: 2, dungeon: 1, chest: 1 };
  if (/铁嘴张|茶博士|听书|小少爷|张铁嘴|说书|老夫子|顾|翰林|女冠|孟夫子/.test(n)) return { wonder: 3, cave: 2, view: 2, dungeon: 1 };
  if (/叫花|三只手|糖|小石头|虎子|小满|二牛|狗蛋|孩子|小子|牧童|阿圆|娃/.test(n)) return { chest: 4, cave: 2, herb: 1 };
  if (/猎户|樵夫|守山人|老参客|渔|采珠|药农|吴婆/.test(n)) return { view: 3, cave: 3, herb: 2, chest: 2, wonder: 1 };
  return { chest: 2, den: 1, view: 1, cave: 1, gate: 1, wonder: 1, event: 1 };
}
function rumorPicks(s: Sim): Record<string, RumorPick> {
  const P = s.progress, E = ex(P), pl = placed();
  const heardAt = rumors(s).map((r) => [r.tx ?? r.x, r.tz ?? r.z]);
  const fresh = (x: number, z: number) => !heardAt.some(([a, b]) => Math.abs(a - x) < 1 && Math.abs(b - z) < 1);
  const p = s.player.pos;
  const alive = new Map<number, number>();
  for (const f of s.fighters) if (f.team === 'sect' && f.hp > 0 && (f as any).den !== undefined) alive.set((f as any).den, (alive.get((f as any).den) ?? 0) + 1);
  const jitter = (x: number, z: number, r: number) => {
    const a = ((s.clock.day * 37 + Math.floor(x)) % 360) * (Math.PI / 180), k = r * 0.45;
    return [x + Math.cos(a) * k, z + Math.sin(a) * k] as [number, number];
  };
  return {
    chest: { w: 1, kind: 'chest', make: () => {
      const c = nearestOf(s, pl.chests, (c) => !E.seen['c:' + c.id] && fresh(c.x, c.z));
      if (!c) return null;
      const [x, z] = jitter(c.x, c.z, 50);
      return { text: `听人说，${where(s, c.x, c.z)}，有人瞧见一只埋了半截的箱子，八成是哪个镖局落下的。去那片地方转转，找找看。`, x, z, r: 50, label: '传闻 · 箱子', tx: c.x, tz: c.z };
    } },
    cave: { w: 1, kind: 'cave', make: () => {
      const c = nearestOf(s, pl.caves, (c) => !E.seen['p:cave-' + c.id] && fresh(c.x, c.z));
      if (!c) return null;
      return { text: `${where(s, c.x, c.z)}的山脚下有个石洞，叫${c.name}，进去的人都说里头有东西。`, x: c.x, z: c.z, r: 30, label: `传闻 · ${c.name}`, tx: c.x, tz: c.z };
    } },
    view: { w: 1, kind: 'view', make: () => {
      const v = nearestOf(s, pl.views, (v) => !E.seen['p:view-' + v.id] && fresh(v.x, v.z));
      if (!v) return null;
      return { text: `${where(s, v.x, v.z)}有个高处，叫${v.name}。爬上去往四下一看，方圆几里地都看得清清楚楚。`, x: v.x, z: v.z, r: 30, label: `传闻 · ${v.name}`, tx: v.x, tz: v.z };
    } },
    wonder: { w: 1, kind: 'wonder', make: () => {
      const w = nearestOf(s, pl.wonders, (w) => !E.seen['w:' + w.id] && fresh(w.x, w.z), 5000);
      if (!w) return null;
      return { text: `老辈人讲过一桩奇景，叫「${w.name}」：${w.hint}才看得到。见过的人，一辈子都忘不了。`, x: w.x, z: w.z, r: w.r, label: `传闻 · ${w.name}`, tx: w.x, tz: w.z };
    } },
    den: { w: 1, kind: 'den', make: () => {
      const list = DENS.map((d, i) => ({ d, i, x: d.x, z: d.z })).filter((o) => alive.get(o.i));
      const o = nearestOf(s, list, (o) => fresh(o.x, o.z), 1400);
      if (!o) return null;
      return { text: `${where(s, o.x, o.z)}，${menNameOf(o.d)}扎了寨子，领头的叫${bossNameOf(o.d)}，听说有 ${o.d.level + 3} 级的身手。你要去，多带几帖金疮药。`, x: o.x, z: o.z, r: 40, label: `传闻 · ${menNameOf(o.d)}`, tx: o.x, tz: o.z };
    } },
    rival: { w: 1, kind: 'rival', make: () => {
      const D = done(P);
      const list = RIVALS.map((r) => {
        const [x, z] = roadPoint(r.road, (r.r0 + r.r1) / 2);
        return { r, x, z };
      }).filter((o) => !D['rival:' + o.r.id]);
      const o = nearestOf(s, list, (o) => fresh(o.x, o.z), 5000);
      if (!o) return null;
      return { text: `悬赏榜上的${o.r.name}，最近在${where(s, o.x, o.z)}那条道上来回走。${o.r.crime}。赏银 ${o.r.bounty} 文。`, x: o.x, z: o.z, r: 60, label: `传闻 · ${shortName(o.r.name)}`, tx: o.x, tz: o.z };
    } },
    event: { w: 1, kind: 'event', make: () => {
      const e = s.ev.cur;
      if (!e || e.state !== 'far') return null;
      return { text: `刚才有人慌慌张张跑过去，说${where(s, e.x, e.z)}出了事：${EV_NAME[e.kind]}。去晚了就赶不上了。`, x: e.x, z: e.z, r: 30, label: `传闻 · ${EV_NAME[e.kind]}`, tx: e.x, tz: e.z };
    } },
    dungeon: { w: 1, kind: 'dungeon', make: () => {
      const list = DUNGEONS.map((d) => ({ d, x: d.door[0], z: d.door[1] })).filter((o) => !E.seen['p:dg-' + o.d.id]);
      const o = nearestOf(s, list, (o) => fresh(o.x, o.z), 5000);
      if (!o) return null;
      return { text: `往${dirWord(o.x - p[0], o.z - p[2])}去，远着呢，有个地方叫${o.d.name}。去过的人十个回来三个，回来的都发了财。`, x: o.x, z: o.z, r: 40, label: `传闻 · ${o.d.name}`, tx: o.x, tz: o.z };
    } },
    gate: { w: 1, kind: 'gate', make: () => {
      const g = nearestOf(s, GATES, (g) => !lit(s, g) && fresh(g.x, g.z), 3000);
      if (!g) return null;
      return { text: `${where(s, g.x, g.z)}有一座传送阵，叫${g.name}，还没人去点亮过。点亮了，往后来回就快了。`, x: g.x, z: g.z, r: 20, label: `传闻 · ${g.name}`, tx: g.x, tz: g.z };
    } },
    herb: { w: 1, kind: 'herb', make: () => {
      const h = nearestOf(s, s.herbs, (h) => h.back <= s.worldT && fresh(h.x, h.z), 900);
      if (!h) return null;
      return { text: `${where(s, h.x, h.z)}的坡上长着一株血参，夜里发红光。御医钱济生收这个，价钱好。`, x: h.x, z: h.z, r: 25, label: '传闻 · 血参', tx: h.x, tz: h.z };
    } },
  };
}
const NO_NEWS = ['最近太平得很，没听说什么新鲜事。', '这两天没什么消息，你过两天再来问问。', '我知道的都跟你说了，嘿嘿。'];
/** a rumour of one of these kinds not heard yet: marked on the big map and pointed at; its words, or null */
export function tellRumor(s: Sim, kinds: Record<string, number>, salt = 0): string | null {
  const picks = rumorPicks(s);
  const order = Object.entries(kinds).sort((a, b) => b[1] - a[1] + (((s.clock.day * 13 + a[0].length * 7 + salt) % 5) - 2) * 0.4);
  for (const [k] of order) {
    const pick = picks[k]?.make();
    if (!pick) continue;
    const R = rumors(s);
    R.push({ x: pick.x, z: pick.z, r: pick.r, label: pick.label, day: s.clock.day, kind: k, tx: pick.tx, tz: pick.tz });
    while (R.length > 8) R.shift();
    setWay(s, { x: pick.x, z: pick.z, label: pick.label.replace('传闻 · ', '') });
    save(s.progress);
    return pick.text;
  }
  return null;
}
/** 打听: one rumour a day from each folk (a tip of a few coins until they know you); marked on the big map */
export function askRumor(s: Sim, folk: Folk): string {
  const P = s.progress, r = fvRec(P, folk.name);
  if (r.rum === s.clock.day) return '今天该说的都跟你说了。明天再来，兴许有新消息。';
  const free = fvTier(P, folk.name) >= 1;
  if (!free && purse(P) < 5) return '打听消息嘛……总得意思意思。（要 5 文茶钱）';
  const kinds = newsKinds(folk);
  // the folk who reformed (errands.ts) know where things are hidden
  if (done(P)['er:thief'] && folk.name === '扒手 · 三只手') kinds.chest = 9;
  if (done(P)['er:beggar'] && folk.name === '老叫花') (kinds.chest = 6), (kinds.cave = 4);
  r.rum = s.clock.day;
  const text = tellRumor(s, kinds, folk.name.length);
  if (!text) {
    save(P);
    return NO_NEWS[s.clock.day % NO_NEWS.length];
  }
  if (!free) P.coins = purse(P) - 5;
  chatted(s, folk.name);
  save(P);
  return `${free ? '' : '（你塞了 5 文茶钱）'}${text}\n\n（记在大地图上了，按 M 看；小地图上也给你指着方向。）`;
}
/** rumours older than three days fade */
export function freshRumors(s: Sim) {
  const R = rumors(s);
  const keep = R.filter((x) => s.clock.day - x.day <= 3);
  if (keep.length !== R.length) (s.progress as any).rum = keep;
  return keep;
}

// ---------------------------------------------------------------- 问路: a waypoint
export interface Way {
  x: number;
  z: number;
  label: string;
  follow?: number; // a villager can walk away while the player is en route
}
export const wayOf = (s: Sim): Way | null => (s as any).way ?? null;
export function setWay(s: Sim, w: Way | null) {
  (s as any).way = w;
}
/** the places a folk can point you to: the ones near here first */
export function wayList(s: Sim, folk: Folk): Way[] {
  const p = s.player.pos, out: Way[] = [];
  const add = (label: string, at: [number, number] | null | undefined) => at && !out.some((w) => w.label === label) && out.push({ x: at[0], z: at[1], label });
  const q = QUESTS[s.progress.quest.idx], qt = questTarget(s as any);
  if (q && qt) add(`任务 · ${q.title}`, qt);
  for (const w of (s as any).errandWays?.() ?? []) add(w.label, [w.x, w.z]);
  const land = regionAt(p[0], p[2]);
  const inner = Math.hypot(p[0], p[2]) < 1000;
  if (land) {
    const T = TOWNS[land];
    add(T.name, [T.x, T.z]);
  }
  if (inner && Math.hypot(p[0], p[2]) < 260) {
    add('张记铁铺', [placeOf('smithy').x, placeOf('smithy').z]);
    add('杏花酒肆', [placeOf('tavern').x, placeOf('tavern').z]);
    add('土地庙', [placeOf('shrine').x, placeOf('shrine').z]);
    add('清风茶楼', [TEAHOUSE.x, TEAHOUSE.z]);
    const mk = roadPoint(MARKET_ROAD, 118);
    add('青石集', mk);
    add(s.progress.home ? '你的家' : '村里的空宅', HOME.door);
    add('村长石伯', [0, -9]);
  }
  // the nearest waystation and gate
  const inn = nearestOf(s, PLACES.filter((x) => x.kind === 'inn'), () => true, 5000);
  if (inn) add(`最近的驿站 · ${inn.name}`, [inn.x, inn.z]);
  const gt = nearestOf(s, GATES, (g) => lit(s, g), 5000);
  if (gt && Math.hypot(gt.x - p[0], gt.z - p[2]) > 30) add(`最近的传送阵 · ${gt.name}`, [gt.x, gt.z]);
  add('永安城', CT_POS);
  const ar = roadFrame(TQ_ROAD, GD_ARCH_R);
  add('天阙古道', [ar.x, ar.z]);
  add('雪岭营地', [SNOW_CAMP.x, SNOW_CAMP.z]);
  if (!land) for (const [k, T] of Object.entries(TOWNS)) add(`${T.name}（${REGION_NAME[k as keyof typeof REGION_NAME]}）`, [T.x, T.z]);
  return out.slice(0, 9);
}
/** standing at it: the waypoint goes */
export function stepWay(s: Sim) {
  const w = wayOf(s), p = s.player.pos;
  if (!w) return;
  if (w.follow !== undefined) {
    const f = s.fighters[w.follow];
    if (f?.team === 'npc' && f.hp > 0 && Math.abs(f.pos[0]) < 3000 && Math.abs(f.pos[2]) < 3000) {
      w.x = f.pos[0];
      w.z = f.pos[2];
    }
  }
  if (s.indoor < 0 && Math.hypot(w.x - p[0], w.z - p[2]) < (w.follow === undefined ? 12 : 2.5)) {
    s.toast(`到了：${w.label}`);
    setWay(s, null);
  }
}

// ---------------------------------------------------------------- the greeting as you pass
const PASS_SAY: string[][] = [
  [],
  ['哟，是你。', '少侠好。', '又碰上了。'],
  ['少侠，过来坐坐？', '有空来聊两句！', '今天气色不错啊！'],
  ['你可来了！', '正念叨你呢！', '吃了没？我这儿有！'],
  ['知己！快过来！', '你来啦，我心里就踏实了。', '老朋友，有你的好东西！'],
];
const SHOP_SAY = ['客官看看？', '新到的货！', '进来瞧瞧！'];
const KID_H: Record<string, number> = { kid: 1.65, elder: 2.0 };
/** a folk who knows you (or has something for you) calls out as you pass, now and then */
export function folkNotice(s: Sim, f: Fighter, folk: Folk, d: number) {
  if (d > 6 || d < 1.2 || s.dialog >= 0 || s.player.hp <= 0) return;
  const a = f as any;
  if ((a.greetT ?? -999) > s.time) return;
  a.greetT = s.time + 90 + (f.id % 7) * 9;
  const P = s.progress, t = fvTier(P, folk.name);
  let text = '';
  const er = (s as any).errandAt?.(folk.name) as string | undefined;
  if (er) text = er;
  else if (wantOf(s, folk.name)) text = '少侠留步！想求你件事……';
  else if (t >= 1) text = PASS_SAY[t][(f.id + s.clock.day) % PASS_SAY[t].length];
  else if (SHOPS[folk.name] && Math.random() < 0.35) text = SHOP_SAY[f.id % SHOP_SAY.length];
  if (!text) return;
  const r = fvRec(P, folk.name);
  if (t >= 1 && r.met !== s.clock.day) r.met = s.clock.day;
  s.say(f.pos[0], f.pos[1] + (KID_H[sortOf(folk)] ?? 2.15), f.pos[2], text);
}

/** a folk's place in FOLK / ALL_FOLK by name (the first of that name) */
export const folkByName = (name: string) => ALL_FOLK.find((f) => f.name === name) ?? null;
export const isOutdoorFolk = (name: string) => FOLK.some((f) => f.name === name);
