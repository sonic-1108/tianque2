// 人情事 (owner: link everything up; the folk had threads in what they said that went nowhere). Short chains of
// favours that send you from one folk to another, through the village, the market, the inns, the court and the four
// lands: carry a word, fetch a thing, go somewhere at night. Each ends with a card, favour with everyone in it, and
// often a change you can see (the boys training at dawn, the troupe's new play, the thief washing bowls).
import type { Sim } from './sim';
import type { Folk } from './places';
import type { Plan } from './life';
import type { Region } from './outer';
import { PLACES, FOLK } from './places';
import { ITEMS } from './economy';
import { addTitle, bag, done, earn, giveXp, purse } from './play';
import { save } from './progress';
import { addRep } from './rep';
import { fvTier, shortName } from './folkFavor';
import { addFavor } from './folk';
import { GD_ARCH_R, TQ_ROAD, roadFrame } from './layout';
import { SPOTS } from './regions';
import { TEAHOUSE } from './props';

// ---------------------------------------------------------------- the things carried along the way
const ER_ITEMS: Record<string, [string, string]> = {
  er_purse: ['钱大的钱袋', '钱大攒的钱，托你带给弟弟钱小二'],
  er_silver: ['沈孤的银子', '一锭银子，替狗蛋抓药用'],
  er_medicine: ['狗蛋的药', '钱御医开的一个月的药'],
  er_letter: ['小荷的家书', '宫女小荷写给银溪寨家里的信'],
  er_bangle: ['苗家银镯', '小荷阿娘留给她的银镯'],
  er_jar: ['杏娘的陈酿', '封了二十年的一坛杏花酿，给石伯的'],
  er_lamp: ['引火灯笼', '胡老爹的灯笼，夜里去古道口点石灯'],
  er_flag: ['七家旧旗', '老钓从河里捞起的旗子，素白的底，绣一口钟'],
  er_banner: ['守阙人家的旗', '柳三娘补好的旗子，老钓说该是你的'],
  er_salve: ['膏药', '慧明的膏药，治三只手娘的腿'],
  er_nails: ['一包铁钉', '张大锤给石伯的椅子打的钉子'],
  er_hide: ['鹿皮', '韩老三送的坐面皮子'],
  er_chair: ['新椅子', '鲁小斧给石伯做的椅子'],
  er_script: ['戏本', '铁嘴张写的新戏《青石夜守》'],
  er_hada: ['哈达', '阿木古托你系在敖包上的'],
  er_sutra: ['贝叶经', '西行僧埋在故城佛塔下的经页'],
  er_hammer: ['银匠锤', '张大锤给银溪寨银匠打的锤子'],
  er_candy: ['麦芽糖', '买菜的婆婆给女儿碧桃的'],
};
for (const [id, [name, desc]] of Object.entries(ER_ITEMS)) ITEMS[id] = { id, name, price: 0, kind: 'quest', desc };

// ---------------------------------------------------------------- the chains
export interface ErStep {
  /** talk to them (a folk's or the village's three NPCs' full name) */
  who?: string;
  /** go there (and at night) */
  visit?: { at: () => [number, number] | null; r: number; night?: boolean; name: string };
  /** hand over these */
  give?: [string, number][];
  /** coins handed over */
  pay?: number;
  /** what they hand you */
  gain?: [string, number][];
  /** the talk's button */
  btn?: string;
  /** what's said (or seen) when it's done */
  say: string;
  /** what to do now (the HUD and the book) */
  hint: string;
}
export interface Errand {
  id: string;
  title: string;
  /** who asks */
  from: string;
  /** how well they must know you first (folkFavor tier) */
  need?: number;
  ask: string;
  /** what they hand you when you take it on */
  start?: [string, number][];
  steps: ErStep[];
  end: { title: string; text: string };
  reward: { coins: number; xp: number; fv: Record<string, number>; items?: Record<string, number>; rep?: [Region, number]; title?: string; flag?: string };
}
const INNS = PLACES.filter((p) => p.kind === 'inn');
const BRO_INN = INNS.find((p) => p.road === 2) ?? INNS[0];
const BRO = (BRO_INN?.name ?? '歇马驿') + '伙计';
const spot = (k: string) => () => (SPOTS[k] ? ([SPOTS[k].x, SPOTS[k].z] as [number, number]) : null);
const ELDER = '村长 · 石伯', DOCTOR = '僧医 · 慧明';

export const ERRANDS: Errand[] = [
  {
    id: 'bro', title: '捎口信', from: '货郎 · 钱小二',
    ask: `我哥钱大在${BRO_INN?.name ?? '驿站'}当伙计，三年没回家了。娘前些日子病了一场，好了，可天天念叨他。你要是路过，替我捎句话：娘好着呢，过年回来吃饺子。`,
    steps: [
      { who: BRO, btn: '替钱小二捎口信', gain: [['er_purse', 1]], hint: `去${BRO_INN?.name ?? '驿站'}找伙计（钱小二的哥哥），捎个口信`, say: '（他愣了半天）……娘病了？好了就好，好了就好。\n\n你替我把这个带给小二，是我攒的一点钱，让他给娘抓药。别说是我给的，就说是你借他的。' },
      { who: '货郎 · 钱小二', btn: '把钱大的钱袋交给他', give: [['er_purse', 1]], hint: '把钱大的钱袋带回去给钱小二', say: '这钱袋是我娘给我哥缝的……他还说是你借我的？这个傻子。' },
    ],
    end: { title: '兄弟', text: '钱小二捧着钱袋看了很久，最后说：“过年我去驿站找他，拖也要把他拖回来吃饺子。”\n\n往后钱小二的货，你拿什么都便宜。' },
    reward: { coins: 60, xp: 150, items: { haste: 2 }, fv: { '货郎 · 钱小二': 25, [BRO]: 15 } },
  },
  {
    id: 'wushi', title: '拜师', from: '学童 · 虎子',
    ask: '赵铁臂师傅不肯收我，说我太小。可小石头也想学，我们两个一起，他总该收了吧？你帮我们去求求他，他最听大侠的话了！',
    steps: [
      { who: '武师 · 赵铁臂', btn: '带着杏花酿替孩子们求情', give: [['wine', 1]], hint: '去求武师赵铁臂收徒（他爱喝杏花酿，带一坛去）', say: '（他接过酒，喝了一大口）……两个小崽子，倒是有股子倔劲。行，叫他们明天卯时来，马步扎不满一炷香，别怪我把他们轰回去。' },
      { who: '糖葫芦 · 小石头', btn: '告诉小石头好消息', hint: '去青石集告诉卖糖葫芦的小石头', say: '真的？赵师傅答应了？！我、我这就去跟我娘说，明天早上的糖葫芦让我娘去卖！' },
      { who: '学童 · 虎子', btn: '告诉虎子好消息', hint: '回去告诉虎子', say: '太好了！我要第一个到！不对，我要比赵师傅先到！' },
    ],
    end: { title: '拜师', text: '第二天天刚亮，两个孩子就站在了村里的空地上，赵铁臂叉着腰看他们扎马步。\n\n往后每天早上（卯时到辰时），都能看见他们跟着武师练拳。' },
    reward: { coins: 40, xp: 160, fv: { '学童 · 虎子': 25, '糖葫芦 · 小石头': 20, '武师 · 赵铁臂': 15 }, flag: 'wushi' },
  },
  {
    id: 'hongling', title: '故人之女', from: '卖艺的 · 红绫',
    ask: '那个戴斗笠的剑客，天天来看我跳舞，一看就是一个时辰，一文钱不给。我又怕他又烦他。你会武功，替我去问问他，到底想干什么？',
    steps: [
      { who: '游侠 · 沈孤', btn: '替红绫问他来意', gain: [['er_silver', 1]], hint: '去城外关厢问问游侠沈孤，到底想干什么', say: '……她娘叫素娥，是我师妹。二十年前我们约在望阙台见，她没来。后来我才知道，她嫁到了京城，生了一儿一女，那年冬天病死了。我不敢认她的孩子。\n\n（他掏出一锭银子）她弟弟身子弱，你替我去宫里找钱御医，开最好的药。别说是我。' },
      { who: '御医 · 钱济生', btn: '用沈孤的银子给狗蛋抓药', give: [['er_silver', 1]], gain: [['er_medicine', 1]], hint: '去永安城宫中找御医钱济生，给狗蛋抓药', say: '那孩子的病我知道，是胎里带的弱症，要慢慢养。这一剂吃一个月，以后每个月来抓一回。银子够吃一年了。' },
      { who: '顽童 · 狗蛋', btn: '把药交给狗蛋', give: [['er_medicine', 1]], hint: '把药送给城外的狗蛋', say: '给我的？……苦不苦啊？不苦我就吃。你跟我姐说，我以后不让她给我买药了。' },
      { who: '卖艺的 · 红绫', btn: '告诉红绫实情', hint: '回去告诉红绫，那剑客是谁', say: '素娥……是我娘的名字。（她低着头站了很久）原来他一直在看的，是我娘。\n\n下回他来，我给他跳一支完整的。' },
    ],
    end: { title: '故人之女', text: '那天傍晚，红绫在关厢里跳了一支完整的绸子舞。沈孤还是站在老地方。这一回，他摘下了斗笠。' },
    reward: { coins: 120, xp: 260, fv: { '卖艺的 · 红绫': 25, '游侠 · 沈孤': 25, '顽童 · 狗蛋': 15, '御医 · 钱济生': 10 }, title: '侠骨柔肠' },
  },
  {
    id: 'bird', title: '八哥学舌', from: '鸟贩 · 八哥张',
    ask: '这只八哥只会说两个字：天阙。我买它的时候它就会了。卖给我的是集尾的老叫花，你帮我问问，他从哪儿学来的？',
    steps: [
      { who: '老叫花', btn: '问他八哥的来历', hint: '去集尾问老叫花，八哥的话是谁教的', say: '那是我教的。我说我是天阙门下，没人信……你信？那你去庙里问慧觉和尚：二十年前天阙看山门的孩子叫什么。他知道。' },
      { who: '庙祝 · 慧觉', btn: '问天阙看山门的孩子', hint: '去土地庙问庙祝慧觉，天阙看山门的孩子叫什么', say: '看山门的孩子？叫阿九。火起来那夜，是守阙人把他从门洞里扔下山的，摔断了一条腿。我以为他早死了……他还活着？' },
      { who: '老叫花', btn: '告诉他慧觉还记得阿九', hint: '回去告诉老叫花，慧觉还记得他', say: '（他半天没说话）……二十年没人叫过我阿九了。守阙人扔我下山的时候说：活下去，记着这座山。我记着呢，记着呢。\n\n往后你要找什么埋着的东西，来问我。这些年我讨饭，什么犄角旮旯没钻过。' },
      { who: '鸟贩 · 八哥张', btn: '告诉八哥张八哥的来历', hint: '回去告诉八哥张', say: '原来是这样……那这只鸟我不卖了，留着。它喊一声天阙，就有人记着一回。' },
    ],
    end: { title: '阿九', text: '老叫花阿九从此常在茶楼门口听书，听到天阙那段就跟着哼。\n\n往后找他打听，他会告诉你哪里埋着东西。' },
    reward: { coins: 60, xp: 220, fv: { '老叫花': 30, '鸟贩 · 八哥张': 15, '庙祝 · 慧觉': 15 }, flag: 'beggar' },
  },
  {
    id: 'xiaohe', title: '家书', from: '宫女 · 小荷',
    ask: '我家在南边的银溪寨，八岁那年被卖进宫，十年没回去了。我写了一封信……可宫里的信出不去。你能替我送到寨子里吗？交给寨老龙公就行，他认得我阿爹。',
    start: [['er_letter', 1]],
    steps: [
      { who: '寨老 · 龙公', btn: '把小荷的家书交给他', give: [['er_letter', 1]], gain: [['er_bangle', 1]], hint: '把小荷的家书送到南疆银溪寨，交给寨老龙公', say: '小荷？阿荷！（他把信贴在胸口）她阿爹前年走了，走前还念着她。她阿娘还在。\n\n这只银镯是她阿娘给她留的，戴上它，蛊虫不敢近身。你替我们带给她。' },
      { who: '宫女 · 小荷', btn: '把银镯交给小荷', give: [['er_bangle', 1]], hint: '把银镯带回永安城给宫女小荷', say: '这是阿娘的镯子……（她哭了）阿爹不在了？……谢谢你。等我出了宫，就回寨子里去。' },
    ],
    end: { title: '家书', text: '小荷把银镯戴在手腕上，藏在袖子里。碧桃说，那天夜里她听见小荷在被窝里哼一支听不懂的山歌。' },
    reward: { coins: 100, xp: 260, fv: { '宫女 · 小荷': 30, '寨老 · 龙公': 20 }, rep: ['south', 30] },
  },
  {
    id: 'oldwine', title: '一坛酒', from: '酒肆掌柜 · 杏娘', need: 1,
    ask: '石伯欠我一坛酒，欠了二十年。不是他赊的，是他打赌输的：赌你能不能长大成人。你如今这样，这坛酒我得请他喝。你替我送去？',
    start: [['er_jar', 1]],
    steps: [
      { who: ELDER, btn: '把杏娘的陈酿送给石伯', give: [['er_jar', 1]], hint: '把杏娘的陈酿送给村长石伯', say: '这坛酒……她还记着。（他拍开泥封，倒了一碗）那年冬天我把你抱回来，杏娘说这娃娃活不过开春，我说活得过，赌一坛酒。\n\n你爹娘成亲那天，喝的也是杏花酿。你娘酒量好，把七家的人都喝倒了。' },
      { who: '酒肆掌柜 · 杏娘', btn: '告诉杏娘石伯喝了', hint: '回去告诉杏娘', say: '他喝了？哭了没有？……我就知道。那老头子嘴硬心软。' },
    ],
    end: { title: '一坛酒', text: '那天夜里，石伯和杏娘在酒肆里对坐，喝光了那一坛。你在门外听见石伯说：“这孩子像她娘。”' },
    reward: { coins: 50, xp: 180, items: { wine: 2 }, fv: { '酒肆掌柜 · 杏娘': 25 } },
  },
  {
    id: 'lamps', title: '古道灯', from: '灯笼匠 · 胡老爹',
    ask: '天阙古道上那排石灯，是我师父点的。二十年没人点了。你夜里去一趟，替我把古道口的灯点上？带上这盏引火的灯笼。',
    start: [['er_lamp', 1]],
    steps: [
      { visit: { at: () => { const f = roadFrame(TQ_ROAD, GD_ARCH_R); return [f.x, f.z]; }, r: 18, night: true, name: '天阙古道口' }, give: [['er_lamp', 1]], hint: '夜里去天阙古道口，把石灯点上', say: '你举着胡老爹的灯笼，把古道口的石灯一盏一盏点亮。火光顺着台阶往山上去，一直亮到看不见的地方。\n\n山上，好像有什么动了一下。' },
      { who: '灯笼匠 · 胡老爹', btn: '告诉胡老爹灯点上了', hint: '回去告诉灯笼匠胡老爹', say: '点上了？……（他眯着眼往北看了半天）看见了，看见了。师父，有人替你点上了。' },
    ],
    end: { title: '点灯人', text: '从那天起，胡老爹每扎一盏灯笼，都在灯骨上刻一道。他说要刻满一百道，再去古道上点一回。' },
    reward: { coins: 70, xp: 220, fv: { '灯笼匠 · 胡老爹': 30 }, title: '点灯人' },
  },
  {
    id: 'banner', title: '七家旧旗', from: '渔翁 · 老钓', need: 1,
    ask: '前些年河里漂下来一面旗子，我捞起来藏在船底。上头绣着东西，我不识字。你替我拿去给庙里的慧觉看看？他认得。',
    start: [['er_flag', 1]],
    steps: [
      { who: '庙祝 · 慧觉', btn: '请慧觉认这面旗', hint: '把旧旗拿去土地庙给庙祝慧觉看', say: '（他的手在抖）这是七家的旗……素白的底，绣一口钟：是守阙人家的。旗角烂了，得找柳三娘补，她娘当年织的就是这面。' },
      { who: '织娘 · 柳三娘', btn: '带着绸缎请柳三娘补旗', give: [['silk', 1]], hint: '带一匹绸缎去村里柳家，请织娘柳三娘补旗（绸缎在苏娘子那儿买）', say: '是我娘的针脚……（她摸着旗角）我照原样补，用你带来的绸子。补好了，比新的还结实。' },
      { who: '渔翁 · 老钓', btn: '把补好的旗子拿给老钓', give: [['er_flag', 1]], hint: '把补好的旗子拿回河边给渔翁老钓', say: '补好了？……我不要了。这旗子该是你的。你是守阙人家的孩子，对吧？我早看出来了，你站在船头的样子，像你爹。' },
    ],
    end: { title: '守阙人家的旗', text: '老钓把旗子叠好，塞回你怀里。素白的底，一口钟，针脚新旧相间。\n\n（这面旗收在你的包袱里。）' },
    reward: { coins: 80, xp: 260, items: { er_banner: 1 }, fv: { '渔翁 · 老钓': 30, '庙祝 · 慧觉': 15, '织娘 · 柳三娘': 20 }, title: '七家旧旗' },
  },
  {
    id: 'thief', title: '洗手', from: '扒手 · 三只手', need: 1,
    ask: '我娘的腿一到阴天就疼得睡不着。慧明大师说有一种膏药能治，可要三十文……你、你能替我买一帖吗？我一定还！',
    steps: [
      { who: DOCTOR, btn: '替三只手的娘买膏药（30 文）', pay: 30, gain: [['er_salve', 1]], hint: '去村里找僧医慧明，替三只手的娘买膏药（30 文）', say: '三只手那孩子？我知道他娘。这膏药我本来就想送去，你出了钱，那我再添一帖。告诉他：偷东西的手，也能干活。' },
      { who: '扒手 · 三只手', btn: '把膏药交给三只手', give: [['er_salve', 1]], hint: '把膏药送给集上的三只手', say: '……你真买了？（他把膏药揣进怀里，低着头）我、我以后不偷了。胖大海说缺个洗碗的，一天十文。我去。' },
    ],
    end: { title: '洗手', text: '三只手真的去了胖大海的面摊洗碗。他说，偷东西的那些年，集上哪里埋着什么、谁家藏着什么，他都知道。\n\n往后找他打听，他会告诉你哪里有箱子。' },
    reward: { coins: 30, xp: 180, fv: { '扒手 · 三只手': 30, '面摊 · 胖大海': 10 }, flag: 'thief' },
  },
  {
    id: 'scholar', title: '惜才', from: '进京赶考的举子',
    ask: '离京城还有八百里，我的盘缠只够一半。不敢求你给，能借我三十文吗？等我中了，加倍还你。',
    steps: [
      { who: '进京赶考的举子', btn: '借他三十文', pay: 30, hint: '借给进京赶考的举子三十文', say: '（他深深作了一揖）在下程砚。今科礼部主事孔方大人是我同乡，你若去京城，替我跟他说一声：程砚在路上，一定赶到。' },
      { who: '礼部主事 · 孔方', btn: '替程砚给孔方带话', hint: '去永安城找礼部主事孔方，替举子程砚带话', say: '程砚？那孩子文章写得好，就是穷。他肯来就好。你替他借了盘缠？……好，这份人情我替他记着。下回你来应试，我透你一道题：一更天是戌时。' },
    ],
    end: { title: '惜才', text: '孔方提笔在考生名册上添了「程砚」两个字。\n\n后来听说，程砚中了今科的探花，托人往青石村捎了六十文钱。' },
    reward: { coins: 90, xp: 200, fv: { '礼部主事 · 孔方': 25, '进京赶考的举子': 20 }, title: '惜才' },
  },
  {
    id: 'chair', title: '一把椅子', from: '木匠 · 鲁小斧',
    ask: '给石伯做的椅子就差两样：钉子和坐面。钉子要张大锤打，他要三块铁料；坐面要一张好皮子，韩老三那儿有。你帮我跑一趟？',
    steps: [
      { who: '铁匠 · 张大锤', btn: '拿铁料请张大锤打钉子', give: [['iron', 3]], gain: [['er_nails', 1]], hint: '带三块铁料去张记铁铺，请张大锤打钉子（铁料从山贼身上搜）', say: '给石伯打椅子钉？那我得打得结实点，石伯那身子骨，坐塌了可不行。拿去，一共十二颗。' },
      { who: '猎户 · 韩老三', btn: '拿一坛杏花酿换张皮子', give: [['wine', 1]], gain: [['er_hide', 1]], hint: '带一坛杏花酿去村里韩家，跟猎户韩老三换张皮子', say: '给石伯做椅子？那用我这张鹿皮，软和。酒我收下了，皮子算我送的。' },
      { who: '木匠 · 鲁小斧', btn: '把钉子和鹿皮交给鲁小斧', give: [['er_nails', 1], ['er_hide', 1]], gain: [['er_chair', 1]], hint: '把钉子和鹿皮带回去给木匠鲁小斧', say: '齐了！你等着，一炷香的工夫。……好了！你替我抬去给石伯，我这手上全是胶。' },
      { who: ELDER, btn: '把新椅子抬给石伯', give: [['er_chair', 1]], hint: '把新椅子抬去给村长石伯', say: '给我的？……我那把旧椅子是你爹做的，坐了二十年，扶手都磨亮了。（他坐上去，摇了摇）结实。这一把，我也坐二十年。' },
    ],
    end: { title: '一把椅子', text: '石伯把旧椅子搬进了里屋，说要留着。新椅子摆在门口，他天天坐在上头晒太阳。' },
    reward: { coins: 80, xp: 240, fv: { '木匠 · 鲁小斧': 30, '铁匠 · 张大锤': 15, '猎户 · 韩老三': 15 } },
  },
  {
    id: 'play', title: '新戏', from: '戏班班主 · 余老板',
    ask: '《守阙记》唱了二十年，台下都会背了。我想排一出新戏，就唱咱们青石村的少侠，唱你！可得有人写戏本。茶楼的铁嘴张最会编，你去请他？',
    steps: [
      { who: '说书先生 · 铁嘴张', btn: '请铁嘴张写戏本', gain: [['er_script', 1]], hint: '去清风茶楼请说书先生铁嘴张写戏本', say: '写你？好啊！可我得知道你的事。……（你讲了一遍）行了！我给你写一出《青石夜守》。你先拿去给小桃红瞧瞧，她嗓子亮，得她来唱。' },
      { who: '花旦 · 小桃红', btn: '请小桃红看戏本', hint: '把戏本给戏台边的花旦小桃红看看', say: '（她翻了几页）这一段写你守寨门，我唱。这一段写你上天阙……这个太高了，我唱不上去，让燕七翻跟头吧。' },
      { who: '戏班班主 · 余老板', btn: '把戏本交给余老板', give: [['er_script', 1]], hint: '把戏本交给戏班班主余老板', say: '好戏！好戏！今晚就排，明天开锣！' },
    ],
    end: { title: '青石夜守', text: '戏班改唱《青石夜守》了。戏台边上，余老板扯着嗓子吆喝，台下挤满了人。\n\n唱到守寨门那段，有人回头看你。' },
    reward: { coins: 60, xp: 220, fv: { '戏班班主 · 余老板': 25, '说书先生 · 铁嘴张': 20, '花旦 · 小桃红': 15 }, flag: 'play' },
  },
  {
    id: 'obo', title: '敖包', from: '牧民长老 · 阿木古',
    ask: '敖包上的经幡，被狼帐的人扯断了，祖先看不见回家的路。你替我去敖包添一块石头，系一条新的哈达。',
    start: [['er_hada', 1]],
    steps: [
      { visit: { at: spot('obo'), r: 20, name: '敖包' }, give: [['er_hada', 1]], hint: '去敕勒川北边的敖包添一块石头，系上哈达', say: '你在敖包上添了一块石头，系上洁白的哈达。风一吹，哈达飘起来，远处的马群抬起头看你。' },
      { who: '牧童', btn: '告诉牧童敖包修好了', hint: '回敕勒川告诉牧童', say: '真的？那狼就不敢来了！阿爷说，敖包立着，祖先就看着我们。' },
      { who: '牧民长老 · 阿木古', btn: '告诉阿木古', hint: '回去告诉牧民长老阿木古', say: '好，好。草原的朋友，你帮祖先找到了回家的路。往后敕勒川的毡房，都是你的家。' },
    ],
    end: { title: '敖包', text: '那天夜里，敕勒川的毡房里唱起了长调。阿木古说，这首歌，是唱给帮祖先回家的人的。' },
    reward: { coins: 80, xp: 260, fv: { '牧民长老 · 阿木古': 30, '牧童': 20 }, rep: ['north', 40] },
  },
  {
    id: 'sutra', title: '贝叶经', from: '西行僧',
    ask: '贫僧在流沙故城的佛塔下埋过一页经，是从西天带来的。那时马匪追得紧，没来得及取。施主若去故城，替贫僧取回来？',
    steps: [
      { visit: { at: spot('deadcity'), r: 24, name: '流沙故城' }, gain: [['er_sutra', 1]], hint: '去流沙故城的佛塔下，替西行僧取回经页', say: '你在佛塔下的沙里摸到一只油布包，里头是一页贝叶经，字迹已经淡了。' },
      { who: '西行僧', btn: '把经页交给西行僧', give: [['er_sutra', 1]], hint: '把经页带回月泉镇给西行僧', say: '阿弥陀佛。贫僧走了三年，就为这一页。施主，这一句贫僧念给你听：一切有为法，如梦幻泡影。' },
    ],
    end: { title: '贝叶经', text: '西行僧把经页贴身收好，说明天就动身往西。走之前，他在月泉镇的客栈墙上，写下了你的名字。' },
    reward: { coins: 80, xp: 240, fv: { '西行僧': 30 }, rep: ['west', 40] },
  },
  {
    id: 'beacon', title: '望海楼的烽火', from: '妈祖庙庙祝',
    ask: '望海楼上的烽火二十年没点了。点起来，沿海的渔船都能看见，知道岸上有人等他们。施主夜里去一趟？',
    steps: [
      { visit: { at: spot('tower'), r: 18, night: true, name: '望海楼' }, hint: '夜里去望海楼点起烽火', say: '你爬上望海楼，点燃了烽火。火光冲上夜空，过了很久，海上远远地亮起一点、两点、三点渔火。' },
      { who: '渔家小子', btn: '告诉渔家小子', hint: '回望潮镇告诉渔家小子', say: '我看见了！我看见了！好多船都亮灯了！我阿爹说，那是在说：我们还活着！' },
      { who: '妈祖庙庙祝', btn: '告诉庙祝烽火点上了', hint: '回妈祖庙告诉庙祝', say: '娘妈保佑。施主，你点的不是一把火，是一镇人的盼头。' },
    ],
    end: { title: '望海楼的烽火', text: '那以后，望潮镇的渔船夜里出海，总要回头看一眼望海楼。烽火灭了，他们就自己点上。' },
    reward: { coins: 80, xp: 260, fv: { '妈祖庙庙祝': 30, '渔家小子': 20 }, rep: ['east', 40] },
  },
  {
    id: 'hammer', title: '银匠锤', from: '银匠',
    ask: '我打银子的锤子裂了。苗家的锤子要用玄铁打，山外有个铁匠叫张大锤，听说手艺好。你能替我求一把吗？',
    steps: [
      { who: '铁匠 · 张大锤', btn: '拿玄铁请张大锤打银匠锤', give: [['xuan', 1]], gain: [['er_hammer', 1]], hint: '带一块玄铁去青石村张记铁铺，请张大锤打一把银匠锤（玄铁从头目和悬赏犯身上得）', say: '苗家的银匠锤？锤头要小，锤面要亮，敲银子不能留印子。我年轻时打过一把。拿去，告诉那位银匠，用坏了再来。' },
      { who: '银匠', btn: '把新锤交给银匠', give: [['er_hammer', 1]], hint: '把锤子带回银溪寨给银匠', say: '（他敲了几下）好锤！比我师父那把还好。山外的铁匠，山里的银匠，往后是一家了。' },
    ],
    end: { title: '银匠锤', text: '银匠用新锤打的第一件东西，是一枚小小的银铃。他托你带话给张大锤：等他闺女出嫁，银冠上的七颗铃，有一颗是他打的。' },
    reward: { coins: 80, xp: 240, fv: { '银匠': 30, '铁匠 · 张大锤': 15 }, rep: ['south', 40] },
  },
  {
    id: 'bitao', title: '麦芽糖', from: '宫女 · 碧桃',
    ask: '我娘在青石集上卖菜……不，是买菜，她每天都去。宫规不许我出去，你能替我看看她吗？告诉她我在宫里吃得饱。',
    steps: [
      { who: '买菜的婆婆', btn: '替碧桃给婆婆带话', gain: [['er_candy', 1]], hint: '去青石集找买菜的婆婆，替碧桃带话', say: '碧桃？我家碧桃！（她把菜篮子都扔了）她吃得饱？瘦了没有？……你替我把这个带给她，是她小时候最爱吃的糖。' },
      { who: '宫女 · 碧桃', btn: '把娘的糖交给碧桃', give: [['er_candy', 1]], hint: '把婆婆的麦芽糖带回宫里给碧桃', say: '是麦芽糖……我娘做的。（她把糖含在嘴里，半天没说话）谢谢你。' },
    ],
    end: { title: '麦芽糖', text: '后来碧桃托你捎回去一只绣了一半的荷包。婆婆说，绣得歪歪扭扭的，跟她小时候一个样。' },
    reward: { coins: 60, xp: 180, fv: { '宫女 · 碧桃': 30, '买菜的婆婆': 20 } },
  },
  {
    id: 'bell', title: '钟声', from: '更夫',
    ask: '半夜我常听见北边有钟声，可天阙早没人了。我跟谁说谁笑话我。你见识广，替我去问问懂行的人？听说永安城里有个女冠，什么都知道。',
    steps: [
      { who: '女冠 · 玄素', btn: '问她天阙的钟声', hint: '去永安城找女冠玄素，问问北边的钟声', say: '钟声？天阙的钟二十年没响过，可钟还在。风大的夜里，钟身自己会嗡嗡地响，不是敲的。告诉那位更夫：他没听错，那钟在等人去敲。' },
      { who: '更夫', btn: '告诉更夫钟声的来历', hint: '回村里告诉更夫', say: '在等人去敲……（他看了你半天）那就是在等你吧。我打了一辈子更，没想到最后是我在等钟声。' },
    ],
    end: { title: '钟声', text: '那以后，更夫打更到三更，总要往北边站一会儿。他说他在听，听哪天钟声变了，就知道是你敲的。' },
    reward: { coins: 50, xp: 200, fv: { '更夫': 25, '女冠 · 玄素': 15 } },
  },
];
export const errandById = (id: string) => ERRANDS.find((e) => e.id === id);

// ---------------------------------------------------------------- where each stands (saved in `P.er`: id → next step, or DONE)
const DONE = 99;
export const MAX_ACTIVE = 3;
export const erState = (s: Sim) => ((s.progress as any).er ??= {}) as Record<string, number>;
export const erDone = (s: Sim, e: Errand) => erState(s)[e.id] === DONE;
export const erActive = (s: Sim) => ERRANDS.filter((e) => {
  const k = erState(s)[e.id];
  return k !== undefined && k !== DONE;
});
export const stepOf = (s: Sim, e: Errand) => e.steps[erState(s)[e.id]];
/** what this folk can ask of you now */
export function offersOf(s: Sim, name: string) {
  const st = erState(s);
  return ERRANDS.filter((e) => e.from === name && st[e.id] === undefined && fvTier(s.progress, name) >= (e.need ?? 0));
}
/** a folk who would ask once they know you better */
export const laterOf = (s: Sim, name: string) => ERRANDS.find((e) => e.from === name && erState(s)[e.id] === undefined && fvTier(s.progress, name) < (e.need ?? 0));
/** the steps that want this folk now */
export const stepsAt = (s: Sim, name: string) => erActive(s).filter((e) => stepOf(s, e)?.who === name);

const have = (s: Sim, give?: [string, number][]) => (give ?? []).every(([id, n]) => (bag(s.progress)[id] ?? 0) >= n);
/** what's missing to do this step, or '' */
export function stepLack(s: Sim, st: ErStep) {
  const miss = (st.give ?? []).filter(([id, n]) => (bag(s.progress)[id] ?? 0) < n).map(([id, n]) => `${ITEMS[id]?.name ?? id}${n > 1 ? ' × ' + n : ''}`);
  if (st.pay && purse(s.progress) < st.pay) miss.push(`${st.pay} 文`);
  return miss.join('、');
}
export function acceptErrand(s: Sim, e: Errand): string {
  if (erActive(s).length >= MAX_ACTIVE) return `你手上已经揽了 ${MAX_ACTIVE} 件人情事了，先办完一件再说吧。`;
  erState(s)[e.id] = 0;
  const B = bag(s.progress);
  for (const [id, n] of e.start ?? []) B[id] = (B[id] ?? 0) + n;
  (s.progress as any).erLast = e.id;
  s.toast(`揽下人情事「${e.title}」：${e.steps[0].hint}`);
  save(s.progress);
  return '';
}
/** does the step now (hands things over, takes what you're given); returns what's said, or why not */
export function doStep(s: Sim, e: Errand): string {
  const st = stepOf(s, e);
  if (!st) return '';
  if (!have(s, st.give) || (st.pay && purse(s.progress) < st.pay)) return `还差：${stepLack(s, st)}`;
  const P = s.progress, B = bag(P);
  for (const [id, n] of st.give ?? []) B[id] -= n;
  if (st.pay) P.coins = purse(P) - st.pay;
  for (const [id, n] of st.gain ?? []) {
    B[id] = (B[id] ?? 0) + n;
    s.toast(`得了${ITEMS[id]?.name ?? id}`);
  }
  if (st.who) addFavor(s, st.who, 4);
  const k = erState(s)[e.id] + 1;
  (P as any).erLast = e.id;
  if (k >= e.steps.length) finish(s, e);
  else {
    erState(s)[e.id] = k;
    s.toast(`人情事「${e.title}」：${e.steps[k].hint}`);
  }
  save(P);
  return st.say;
}
function finish(s: Sim, e: Errand) {
  const P = s.progress, B = bag(P), R = e.reward;
  erState(s)[e.id] = DONE;
  earn(s, R.coins);
  giveXp(s, R.xp + P.level * 6);
  for (const [id, n] of Object.entries(R.items ?? {})) B[id] = (B[id] ?? 0) + n;
  for (const [name, n] of Object.entries(R.fv)) addFavor(s, name, n);
  if (R.rep) addRep(s, R.rep[0], R.rep[1]);
  if (R.flag) done(P)['er:' + R.flag] = 1;
  if (R.title) addTitle(s, R.title);
  s.pushNote({ title: `人情 · ${e.end.title}`, text: e.end.text });
  s.chron(`你替${shortName(e.from)}办成了「${e.title}」。`, `听说你帮${shortName(e.from)}办了件「${e.title}」的事，有情有义。`);
  const n = ERRANDS.filter((x) => erDone(s, x)).length;
  if (n >= 6) addTitle(s, '古道热肠');
  if (n >= ERRANDS.length) addTitle(s, '有求必应');
}
/** where you go: visit steps done by standing there (some only at night) */
let visitT = 0;
export function stepErrands(s: Sim, dt: number) {
  if ((visitT -= dt) > 0) return;
  visitT = 0.5;
  const p = s.player.pos;
  for (const e of erActive(s)) {
    const st = stepOf(s, e);
    if (!st?.visit || s.indoor >= 0) continue;
    const at = st.visit.at();
    if (!at || Math.hypot(at[0] - p[0], at[1] - p[2]) > st.visit.r) continue;
    if (st.visit.night && !s.clock.night) {
      if (!(s as any).erNightSaid) {
        (s as any).erNightSaid = true;
        s.toast(`到了${st.visit.name}。这事要等天黑了才办得成。`);
      }
      continue;
    }
    (s as any).erNightSaid = false;
    const text = doStep(s, e);
    if (text && !text.startsWith('还差')) s.pushNote({ title: `${e.title} · ${st.visit.name}`, text });
  }
}
/** where a folk is now (their body: they keep their own hours) */
function folkPos(s: Sim, name: string): [number, number] | null {
  const f = s.fighters.find((x) => x.master && x.name === name);
  return f ? [f.pos[0], f.pos[2]] : null;
}
/** the next stop of each errand under way: for the maps and 问路 */
export function errandWays(s: Sim) {
  const out: { x: number; z: number; label: string; title: string }[] = [];
  for (const e of erActive(s)) {
    const st = stepOf(s, e);
    const at = st?.visit ? st.visit.at() : st?.who ? folkPos(s, st.who) : null;
    if (at) out.push({ x: at[0], z: at[1], label: `人情 · ${e.title}`, title: e.title });
  }
  return out;
}
/** the line on the HUD: the errand last touched */
export function errandLine(s: Sim) {
  const act = erActive(s);
  if (!act.length) return null;
  const last = act.find((e) => e.id === (s.progress as any).erLast) ?? act[act.length - 1];
  const st = stepOf(s, last);
  return st ? { title: last.title, hint: st.hint, more: act.length - 1 } : null;
}
/** what a folk calls out as you pass, when an errand wants them (folk.ts folkNotice) */
export function errandAt(s: Sim, name: string): string | undefined {
  if (stepsAt(s, name).length) return '你来啦！那件事怎么样了？';
  if (offersOf(s, name).length) return '少侠，有件事想托你……';
  return undefined;
}

// ---------------------------------------------------------------- what changes in the world once they're done
const FOLK_AT = (name: string) => FOLK.find((f) => f.name === name);
/** a folk's day bent by what you did (sim live() asks this after life.ts planFor) */
export function errandPlan(s: Sim, folk: Folk, plan: Plan): Plan | null {
  const D = done(s.progress), h = s.clock.hour;
  const wet = plan.act.includes('躲') || plan.act.includes('避雨');
  if (wet) return null;
  if (D['er:wushi'] && h >= 6 && h < 9 && (folk.name === '学童 · 虎子' || folk.name === '糖葫芦 · 小石头')) {
    const t = FOLK_AT('武师 · 赵铁臂');
    if (t) return { at: [t.x + (folk.name === '学童 · 虎子' ? 1.6 : -1.6), t.z + 1.8], roam: 0, away: false, act: '跟武师扎马步', cry: true };
  }
  if (D['er:thief'] && folk.name === '扒手 · 三只手' && h >= 8 && h < 20) {
    const t = FOLK_AT('面摊 · 胖大海');
    if (t) return { at: [t.x + 1.3, t.z + 0.6], roam: 0, away: false, act: '在面摊洗碗', cry: true };
  }
  if (D['er:beggar'] && folk.name === '老叫花' && h >= 9 && h < 18) {
    const T = TEAHOUSE;
    return { at: [T.x + Math.sin(T.rot) * 6 + Math.cos(T.rot) * 2.5, T.z + Math.cos(T.rot) * 6 - Math.sin(T.rot) * 2.5], roam: 0.6, away: false, act: '在茶楼门口听书', cry: true };
  }
  return null;
}
const CRY_AFTER: Record<string, [string, string[]]> = {
  '学童 · 虎子': ['wushi', ['嘿！哈！', '马步扎稳了！']],
  '糖葫芦 · 小石头': ['wushi', ['一！二！三！', '师傅看我！']],
  '扒手 · 三只手': ['thief', ['碗来咯，让一让！', '热汤面，加个蛋！']],
  '老叫花': ['beggar', ['天阙……天阙……', '那一夜的火啊……']],
  '戏班班主 · 余老板': ['play', ['新戏《青石夜守》，今晚开锣！', '唱的就是咱们村的少侠！']],
  '花旦 · 小桃红': ['play', ['♪ 寨门一闭天下静 ♪', '♪ 少年提刀守青石 ♪']],
  '武生 · 燕七': ['play', ['看我翻一个上天阙！', '嘿！']],
};
/** a folk's cries once what you did changed them (render/Calls.tsx) */
export function cryOf(s: Sim, folk: Folk): string[] | undefined {
  const c = CRY_AFTER[folk.name];
  return c && done(s.progress)['er:' + c[0]] ? c[1] : folk.cry;
}
const LINES_AFTER: Record<string, [string, string[]]> = {
  '扒手 · 三只手': ['thief', ['我在胖大海那儿洗碗，一天十文，干净钱。', '我娘的腿好多了，阴天也能睡着了。']],
  '老叫花': ['beggar', ['我叫阿九。……二十年了，总算又有人这么叫我。', '茶楼的书说到天阙那段，铁嘴张总说错一个地方：山门是朝东开的，不是朝南。']],
  '学童 · 虎子': ['wushi', ['赵师傅说我马步扎得比小石头稳！', '等我学成了，跟你一起去打山贼！']],
  '糖葫芦 · 小石头': ['wushi', ['早上练拳，下午卖糖葫芦，晚上我还要背口诀！']],
  '武师 · 赵铁臂': ['wushi', ['那两个小崽子，倒是比我当年还肯吃苦。']],
  '戏班班主 · 余老板': ['play', ['《青石夜守》一开锣，场场爆满！', '你什么时候上台演你自己？哈哈。']],
  '鸟贩 · 八哥张': ['bird', []],
};
/** what a folk says first once what you did changed them */
export function linesAfter(s: Sim, folk: Folk): string[] {
  const c = LINES_AFTER[folk.name];
  return c && done(s.progress)['er:' + c[0]] ? c[1] : [];
}
