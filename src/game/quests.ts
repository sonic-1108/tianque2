// The main story: the village elder sends you out den by den, nearest first, back to him every few dens, out to the
// last boss at the far edge. Built from the den layout, so it always matches the map.
import { DENS, FOE_KINDS, bossNameOf, menNameOf } from './foes';
import { FOLK, PLACES, placeOf } from './places';
import { GD_PAV, roadPoint } from './layout';
import { HOME } from './village';
import { RIVALS, roadPath, type EscortSpec } from './jianghu';
import { VILLAGE_GAMES, type VillageGame } from './villagePlay';
import { ABYSS, JIAO_POOL, TOWER } from './endLayout';
import { REGION_FOLK, SPOTS } from './regions';

export type Goal =
  | { type: 'villageGame'; game: VillageGame }
  | { type: 'learn' } // learn a first move (K)
  | { type: 'talk'; npc: NpcRole } // go and talk to someone
  | { type: 'kill'; den: number; count: number } // beat this many at a den
  | { type: 'boss'; den: number } // beat the den's boss
  | { type: 'level'; level: number }
  | { type: 'visit'; at: [number, number]; r: number; place: string } // go there
  | { type: 'folk'; name: string } // talk to one of the folk (FOLK, by name)
  // story 4 (jianghu.ts): each new thing in the world met through the story
  | { type: 'raid' } // hold the village through a raid (counted when one is won)
  | { type: 'rival'; id: string } // beat one of the wanted (RIVALS id)
  | { type: 'home' } // step into your house
  | { type: 'hunt' } // bring down game with the bow
  | { type: 'gear'; n: number } // own this many forged pieces
  // story 5: fewer dens, more kinds of thing to do
  | { type: 'patrol' } // rout a patrol of the false court
  | { type: 'post' } // raze a checkpoint
  | { type: 'escort' } // bring someone safely along a road (Quest.escort)
  // 后传 (endgame.ts): after 伪帝
  | { type: 'giants'; keys: string[] } // beat each of these giants again (镇魔四印)
  | { type: 'tianmo' } // beat 天魔本相 in 天魔窟
  | { type: 'jiao' }
  | { type: 'tower'; floor: number };

export type NpcRole = 'elder' | 'doctor' | 'teller';

export interface Quest {
  title: string;
  giver: NpcRole; // who gives it (and takes it back)
  intro: string; // what they say when they give it
  done: string; // what they say when you bring it back
  goal: Goal;
  xp: number;
  /** the first quest of a chapter: its title and the narration shown on the chapter card */
  chapter?: { name: string; text: string };
  /** starts as soon as the one before is handed in (nobody to fetch it from) */
  direct?: boolean;
  /** hands itself in the moment it's done; `done` shows as a story card (folk: what they tell you) */
  auto?: boolean;
  /** a keepsake the quest gives (sword: the broken sword made whole, +10% damage) */
  relic?: 'sword';
  /** added in story 3 (older saves' quest numbers skip these) */
  v3?: boolean;
  /** added in story 4 */
  v4?: boolean;
  /** auto quests: hand in with a toast, not a story card (the den-clearing ones) */
  quiet?: boolean;
  /** what starting it does: give the house's key, a hunting bow, bring the raiders tonight */
  start?: 'home' | 'bow' | 'raid';
  /** a forged piece it gives when handed in (jianghu.ts GEAR id) */
  gear?: string;
  /** added in story 5 */
  v5?: boolean;
  /** 后传, added after the story ended (older story numbers skip these) */
  v6?: boolean;
  /** 第六章 · 四方 (the lands beyond the mountains) */
  v7?: boolean;
  /** story 5 no longer asks for it (most den clearing): the line steps over it, numbers stay put */
  skip?: boolean;
  /** who to bring where (goal 'escort') */
  escort?: EscortSpec;
  titleReward?: string;
}

export const NPCS: { role: NpcRole; name: string; model: string; x: number; z: number; greet: string }[] = [
  { role: 'elder', name: '村长 · 石伯', model: 'npc-elder.glb', x: 0, z: -9, greet: '天冷了，山上的火光一夜比一夜多。' },
  { role: 'doctor', name: '僧医 · 慧明', model: 'npc-monk.glb', x: 9, z: 4, greet: '受伤了就来找我，药钱先欠着。' },
  { role: 'teller', name: '说书人', model: 'npc-oldman.glb', x: -9, z: 4, greet: '客官，听段江湖事？' },
];

/** what the elder says about each kind of outlaw, ring by ring (the story moves on as you go further out) */
const KIND_LINES: string[][] = [
  ['那伙山贼抢了李家的粮，还烧了草垛', '那伙山贼使的刀法大开大合，像是狂刃门的路数', '那帮山贼是狂刃门叛出来的老手，一刀能劈开石头'],
  ['有个女飞贼在路上放冷镖，商队都不敢走了', '那伙女飞贼的针上淬了麻药，是暗器门的手法', '暗器门的叛徒聚在那儿，百步之外取人眼睛'],
  ['来了几个野和尚，化缘化到抢的地步', '那伙野和尚掌力很重，梵音寺的功夫没学全就下了山', '那几个和尚念的是梵音寺的六字真言，一开口人就站不稳'],
  ['夜里有刺客摸进村子，偷了刘家的牛', '那伙刺客会遁地，是影刃的身法', '影刃的刺客在那儿扎了根，专替人杀人'],
  ['有伙人穿着金甲，自称"奉旨收粮"', '那伙伪朝禁军喊着"奉天承运"，像是真有人给他们封了官', '那儿驻着伪朝的兵，列阵如军，盔甲在山口晃眼'],
  ['有个奸商拿假银票换了全村的鸡', '那伙奸商撒钱买命，钱上沾着毒粉', '那帮人做的是买空卖空的大买卖，交易所的人都怕他们'],
  ['林子里来了个妖道，说能点石成金', '那伙妖道吸人精气，地仙门的禁术', '妖道们在那儿布了阵，草木都枯了'],
];

const byLevel = DENS.map((d, i) => ({ d, i })).filter(({ d }) => !d.land).sort((a, b) => a.d.level - b.d.level); // (the four lands have their own chapter, at the end)

export const QUESTS: Quest[] = (() => {
  const q: Quest[] = [];
  // ---------------- 序章 · 青石村
  q.push({
    title: '晨钟',
    giver: 'elder',
    chapter: {
      name: '序章 · 青石村',
      text: '百年前，七家在西北雪山之巅筑起天阙，歃血为盟，守护江湖。\n二十年前的一个雪夜，天阙的钟声断了，七家从此各奔东西。\n那年冬天，青石村的石伯在村口捡到一个襁褓，里面裹着一柄断剑和一块刻着"阙"字的玉佩。\n那个孩子，就是你。',
    },
    intro: '醒了？昨夜北边山上又有火光。你从小跟着我练剑，可还没正经学过一招。按 K 打开技能树，用技能点学一招防身，学会了回来找我。',
    done: '好，有几分样子了。剑是断的，人不能软。',
    goal: { type: 'learn' },
    xp: 60,
  });
  q.push({
    title: '僧医的药',
    giver: 'elder',
    intro: '出去之前，先去找僧医慧明要些伤药。把你那块玉佩也给他看看，他读的经书多，杂书也多。',
    done: '慧明说那玉佩他在书里见过？……先别想了，眼前的事要紧。',
    goal: { type: 'talk', npc: 'doctor' },
    xp: 40,
  });
  q.push({
    title: '张大锤的刀',
    giver: 'elder',
    direct: true,
    auto: true,
    v4: true,
    gear: 'w1',
    intro: '空着手可不行。出村往张记铁铺走一趟，铁匠张大锤欠我一个人情，让他给你打把刀。',
    done: '石伯让你来的？早给你备着了。\n（他从炉边拎出一把刀，刀背上还留着锤印。）\n精铁刀，不算好，够你砍山贼。往后打来铁料、兽皮，碰上玄铁更好，都拿来，我给你打更好的家伙。\n\n（得到 精铁刀，已经佩上。以后在铁铺跟他说话就能打造装备。）',
    goal: { type: 'folk', name: '铁匠 · 张大锤' },
    xp: 60,
  });
  // ---------------- the dens, ring by ring
  const CH = [
    { name: '第一章 · 山雨欲来', text: '这一年，七条官道上的贼人忽然多了起来。\n他们抢粮、放火、劫商队，像是有人在背后催着。\n石伯把断剑交还给你：「去吧，先把村子周围清干净。」' },
    { name: '第二章 · 七家散落', text: '雷彪身上那封信，印着一个金色的"阙"字：\n「奉天阙敕令，收七家散众，听候调遣。」\n天阙沉寂了二十年，如今却在招兵买马。越往外走，你越发现，那些贼人使的都是七家的功夫。' },
    { name: '第三章 · 雪线之下', text: '玄阴真人死前笑着说：「天阙上坐着的，是皇帝。」\n慧明翻出一本旧医书，书里画着你那块玉佩：天阙守阙人的信物。\n守阙人一家，二十年前那一夜，全死了。\n只有一个婴儿，不知所踪。' },
  ];
  const BOSS_DONE = [
    '雷彪缩回了人形，倒在血池里，怀里有一封信，封口是一道血手印：「奉天阙敕令，赐血傀术，炼七路人马为天兵。」\n血衣使者……伪帝的人。孩子，这不是山贼的事了。他们要把整个江湖都炼成那样的东西。',
    '天狼倒下，化成一堆雪。玄阴真人临死前说，天阙上坐着皇帝，是皇帝让他去揭天阙的封印的。\n天阙从来不是谁的宫殿，那是七家共守的地方。封着的东西，不止这一头狼。',
    '铜人倒下的时候，胸口那枚机关铜印裂成了两半，背面刻着「萧」字。\n无面收了刀，看了你很久：「二十年前那一夜，我抱着一个婴儿下了山。」\n……孩子，你过来，有些事我该告诉你了。',
  ];
  const BOSS_INTRO = [
    (dir: string, d: (typeof DENS)[number]) => `${dir}那伙山贼的头子雷彪不对劲了。前天夜里一个穿血衣的人进了他的寨子，第二天寨里的人说，雷彪长得比寨门还高，眼睛是红的。\n他现在叫血傀，三层楼那么高。看清地上的红圈再躲，等他砸完露出破绽再打。去的时候会有几个江湖朋友帮你（${d.level + 3} 级）。`,
    (dir: string, d: (typeof DENS)[number]) => `${dir}的林子里住着个玄阴真人，中环的贼人都给他上供。猎户说这几天夜里林子里有狼嚎，比打雷还响，雪地上的爪印有磨盘那么大。\n玄阴真人揭了天阙的一道封印，放出来的东西叫啸月天狼（${d.level + 3} 级）。会有朋友帮你。`,
    (dir: string, d: (typeof DENS)[number]) => `${dir}是影阁之主无面的寨子。听说二十年前那一夜，他就在天阙上。\n可前几天有人看见，伪帝把天阙机关一脉的镇阙铜人运进了他的寨子，五层楼高，是来灭口的（${d.level + 3} 级）。去吧，看清了再动手。`,
  ];
  let ring = -1;
  let inRing = 0;
  for (const { d, i } of byLevel) {
    if (d.peak) continue;
    if (d.ring !== ring) {
      ring = d.ring;
      inRing = 0;
      if (ring === 2) q.push({ title: '登峰造极', giver: 'elder', intro: '最外一圈的贼人都是七家的叛徒，个个是狠角色。先把自己练到 18 级再去，别急着送命。', done: '你出剑的样子，越来越像一个人了。', goal: { type: 'level', level: 18 }, xp: 300 });
    }
    const kind = FOE_KINDS[d.kind];
    const dir = dirName(d.x, d.z);
    const chapter = inRing === 0 ? CH[ring] : undefined;
    inRing++;
    const extras: Quest[] = [];
    if (ring === 0 && inRing === 1)
      extras.push({
        title: '守夜',
        giver: 'elder',
        v4: true,
        start: 'raid',
        intro: '不好！你打掉的那伙人放出话来，今晚就来烧村。天黑前回村，守住寨门，别让他们靠近房子。（天黑以后山贼分三波杀来，打退最后一波就算赢。）',
        done: '守住了……守住了！二十年了，青石村头一回没让人欺负了去。\n村里人都说，有你在，往后日子能过了。（村子会跟着你一点点兴旺起来。）',
        goal: { type: 'raid' },
        xp: 220,
      });
    if (ring === 0 && inRing === 2)
      extras.push({
        title: '柴房里的人',
        giver: 'elder',
        direct: true,
        auto: true,
        v5: true,
        intro: '寨子的柴房里关着一个人，手脚都捆着，是秀兰的丈夫周大！他腿上有伤，跑不快。护着他走官道回村，路上怕是有人截。',
        done: '周大一进寨门就瘫坐在地上，抱着秀兰哭了。\n他说寨子里的人提起过“上面”，抢来的东西都往西北送。',
        escort: { name: '周大', model: 'npc-farmer.glb', path: roadPath(d.road, d.r, 34, [d.x, d.z]), hello: '恩人！快，带我回村……我腿伤了，你走慢些。' },
        goal: { type: 'escort' },
        xp: 260,
      });
    if (ring === 0 && inRing === 2)
      extras.push({ title: '报个平安', giver: 'elder', direct: true, auto: true, v3: true, intro: '你从寨子的柴房里放出一个人，是秀兰的丈夫周大。回村跟秀兰说一声。', done: '他回来了？……谢谢你，谢谢你。\n他说在寨子里听那些贼人讲，抢来的粮食不分，全往西北山里送，说是孝敬"上面"的。\n上面是谁，他们自己也不知道。', goal: { type: 'folk', name: '村妇 · 秀兰' }, xp: 80 });
    if (ring === 0 && inRing === 2)
      extras.push({
        title: '断刀客',
        giver: 'elder',
        v4: true,
        intro: `周大说，寨子里的人都怕一个叫石猛的断刀客。他原是黑风寨的二当家，叛出来以后伪朝出了悬赏。${rivalWhere('shimeng')}。他知道雷彪的老窝，去会会他。（打赢他，他会服你。）`,
        done: '石猛跟着你？……也好，多一把刀。\n他说雷彪的寨子在哪儿，有几道岗，他都画给你了。这人眼神不坏，你多跟他说说话。',
        goal: { type: 'rival', id: 'shimeng' },
        xp: 240,
      });
    if (ring === 0 && inRing === 2)
      extras.push({
        title: '冲散巡逻',
        giver: 'elder',
        direct: true,
        auto: true,
        v5: true,
        intro: '石猛说，伪朝的巡逻队沿着驿道一路搜过来，见了带刀的就抓，抓去天阙当苦力。驿道上碰见他们（大地图上的红点），把那一队人打散。',
        done: '巡逻队长扔下腰牌就跑了。腰牌背面刻着：“天阙敕令 · 青石一带 · 搜守阙人余孽”。\n……他们在找的，是你。',
        goal: { type: 'patrol' },
        xp: 280,
      });
    if (ring === 1 && inRing === 2) {
      extras.push({
        title: '燕子镖',
        giver: 'elder',
        v4: true,
        intro: `伪朝悬赏一个劫税银的女飞贼，叫柳飞燕。石猛说她爹是燕家的镖师，那年给天阙押过贡品，再没回来。${rivalWhere('liufeiyan')}。她也许知道天阙那一夜的事。`,
        done: '燕家的丫头……她爹押的那趟贡品，送到天阙山门的那天夜里，钟就停了。\n她说她这些年劫的税银，箱子上都烙着同一个"阙"字。',
        goal: { type: 'rival', id: 'liufeiyan' },
        xp: 320,
      });
      extras.push({
        title: '劫税银',
        giver: 'elder',
        direct: true,
        auto: true,
        v5: true,
        intro: '柳飞燕说：伪朝在驿道上设了关卡，过路的一律抽三成，抽来的银子全往天阙送。一个人劫不动，咱俩一起去，把关卡拔了。（大地图上的“关卡”）',
        done: '关卡的箱子撬开了，满满的税银，箱盖上都烙着“阙”字。\n柳飞燕抓起一把：“这些，都是七条官道上的人的血汗。”她把银子分给了过路的人，一文没留。',
        goal: { type: 'post' },
        xp: 380,
      });
      extras.push({
        title: '护送药材',
        giver: 'elder',
        direct: true,
        auto: true,
        v5: true,
        intro: `伪朝封了路，慧明的药材压在驿站运不进来。货郎周小乙敢走这一趟，你护着他从寨门出去，送到${dirName(...roadPoint(5, 300))}的驿站。`,
        done: '周小乙把药材卸在驿站门口，腿还在抖：“大侠，下回您再走这条路，我请您喝酒！”',
        escort: { name: '货郎 · 周小乙', model: 'npc-peddler.glb', path: roadPath(5, 40, innR(5) - 6, undefined, innAt(5)), hello: '走吧走吧，趁天亮！路上要是有人截，您可得护着我。' },
        goal: { type: 'escort' },
        xp: 360,
      });
      extras.push({
        title: '秋猎',
        giver: 'elder',
        direct: true,
        v4: true,
        start: 'bow',
        intro: '外头越来越凶，光靠一把刀不够。猎户韩老三送你一张猎弓：面朝猎物，二十六步之内按 F 拉弓。打一头鹿或者野猪，皮子拿去让张大锤给你做甲。秋天山里的猎物最肥。',
        done: '韩老三说你的箭法不赖。兽皮留着，去铁铺做身鹿皮甲。',
        goal: { type: 'hunt' },
        xp: 200,
      });
    }
    if (ring === 1 && inRing === 3)
      extras.push({ title: '百炼', giver: 'elder', direct: true, auto: true, v4: true, intro: '张大锤托人带话：中环的贼人身上有铁料，头目身上有玄铁。凑够了料去找他，再打一件。（身上有两件打造的装备就算成。）', done: '张大锤摸着新打的家伙，乐得合不拢嘴：“这手艺，搁二十年前，够给天阙供货了。”', goal: { type: 'gear', n: 2 }, xp: 260 });
    if (ring === 2 && inRing === 1)
      extras.push({
        title: '七家遗孤',
        giver: 'elder',
        direct: true,
        auto: true,
        v5: true,
        intro: '那伙人寨子里押着个少年，是七家里燕家的后人，叫燕小六，伪朝要拿他上天阙“认罪”。把他带出来，送去最近的驿站藏着。',
        done: '燕小六在驿站的马厩里躲下了。他说：“我爹说过，守阙人的孩子要是还活着，天阙的钟就还有人敲。”',
        escort: { name: '燕小六', model: 'npc-novice.glb', path: [...roadPath(d.road, d.r, innR(d.road) + 6, [d.x, d.z], innAt(d.road))], hello: '你……你是来救我的？我跟你走！' },
        goal: { type: 'escort' },
        xp: 600,
      });
    if (ring === 2 && inRing === 1)
      extras.push({
        title: '游方僧',
        giver: 'elder',
        v4: true,
        intro: `慧明说有个游方僧叫了尘，出家前在天阙山下行医，因为给逃兵治伤被伪朝通缉。${rivalWhere('liaochen')}。他也许见过你娘。`,
        done: '了尘说，二十年前那个雪夜，他给一个抱着婴儿的女人包扎过伤口。\n女人求他别问名字，只说了一句："孩子戴着玉，玉上有字。"\n……孩子，你娘是活着下的山。',
        goal: { type: 'rival', id: 'liaochen' },
        xp: 420,
      });
    if (ring === 1 && inRing === 1) {
      const jz = placeOf('jianzhong');
      extras.push({
        title: '断剑冢',
        giver: 'elder',
        v3: true,
        auto: true,
        intro: `${dirName(jz.x, jz.z)}的荒原上有片古战场，人叫断剑冢。二十年前天阙出事那一夜，七家在那儿死了很多人，剑都插在地上没人收。你那柄断剑，说不定另一半就在那儿。`,
        done: '断剑冢里插着上千柄剑，大半已经锈穿。\n你在一块断碑下找到半截剑身，剑脊上七道纹，和你那半截严丝合缝。\n碑上刻着几个字，被人用刀刮过，只剩一个"守"字。',
        goal: { type: 'visit', at: [jz.x, jz.z], r: 9, place: '断剑冢' },
        xp: 260,
      });
      extras.push({ title: '断剑重铸', giver: 'elder', direct: true, auto: true, relic: 'sword', v3: true, intro: '两截剑都在你手上了。村外铁铺的张大锤，他师父那一辈给天阙打过剑。', done: '这……这是天阙的剑！剑脊七道纹，七家各一道。我师父的师父打的，我只在图上见过。\n（叮，叮，叮。炉火烧了一夜。）\n接好了。剑是好剑，就是认主，你拿着它，比拿别的剑快三分。', goal: { type: 'folk', name: '铁匠 · 张大锤' }, xp: 200 });
    }
    if (ring === 2 && inRing === 1)
      extras.push({ title: '面具客', giver: 'elder', v3: true, auto: true, intro: '杏花酒肆的杏娘说，每年冬天有个戴面具的客人。你去问问她。', done: '那个戴面具的？每年头一场雪他就来，喝一碗杏花酿，不说话，往北走。\n有一年他喝多了，盯着村口看了半天，说了一句："那孩子该长大了。"\n我问他哪个孩子，他把碗一扣就走了。', goal: { type: 'folk', name: '酒肆掌柜 · 杏娘' }, xp: 160 });
    if (d.boss && ring === 2)
      q.push({
        title: '夜行客',
        giver: 'elder',
        v4: true,
        intro: `影阁出了个叛徒，叫莫寒，是无面的亲传弟子。${rivalWhere('mohan')}。要找无面，先找他。`,
        done: '莫寒说，无面每年头一场雪都要下山一趟，去一个没有名字的坟前站一夜。\n他还说，当年师父让他去杀的那个人，就是你。',
        goal: { type: 'rival', id: 'mohan' },
        xp: 520,
      });
    if (d.boss) {
      q.push({
        title: `擒贼擒王 · ${bossNameOf(d)}`,
        giver: 'elder',
        intro: BOSS_INTRO[ring](dir, d),
        done: BOSS_DONE[ring],
        goal: { type: 'boss', den: i },
        xp: 200 + d.level * 30,
      });
      if (ring === 0) q.push({ title: '天阙旧事', giver: 'elder', intro: '天阙的事，说书人比我清楚。去听他讲讲。', done: '他讲的那些，有一半是真的。剩下一半，等你自己去看。', goal: { type: 'talk', npc: 'teller' }, xp: 80 });
      if (ring === 0)
        q.push({
          title: '安家',
          giver: 'elder',
          direct: true,
          auto: true,
          v4: true,
          start: 'home',
          intro: '村东北那间空屋，二十年前一个过路的女人托我留着，说"给那孩子"。如今你长大了，钥匙给你。进去看看吧。',
          done: '屋里落满了灰。床底下有个木匣，里面是一件小孩的棉袄，襟上绣着一个"阙"字。\n这是你的家。\n\n（床可以睡到天亮，兵器架上换装备；不跟着你的同伴会在院子里等你。）',
          goal: { type: 'home' },
          xp: 120,
        });
      if (ring === 1) q.push({ title: '玉佩', giver: 'elder', intro: '慧明说他查到了那块玉佩的来历，让你过去一趟。', done: '……守阙人的信物。我早该想到的。', goal: { type: 'talk', npc: 'doctor' }, xp: 120 });
      if (ring === 1)
        q.push({
          title: '进京',
          giver: 'elder',
          direct: true,
          auto: true,
          v4: true,
          intro: '玉佩的事，京里也许有人知道。顺着官道去永安城，城里每季第二天开擂台，天下的武人都去。找擂台官包金刚，打听打听天阙的风声。',
          done: '包金刚压低了嗓子：“京里都在传，天阙上那位要七家的人上山朝拜，不去的，就是反贼。”\n“你要是有本事，就上我的擂台，五阵连胜，名字能传遍七条官道。”\n\n（擂台每季第二天辰时到戌时开，赢了有名号和金丝软甲。）',
          goal: { type: 'folk', name: '擂台官 · 包金刚' },
          xp: 260,
        });
    } else {
      q.push({
        title: `清剿${menNameOf(d)}`,
        giver: 'elder',
        chapter,
        intro: `${dir}${KIND_LINES[d.kind][ring]}（${d.level} 级）。去打倒他们 ${d.count} 个人。`,
        direct: inRing > 1 ? true : undefined,
        auto: inRing > 1 ? true : undefined,
        quiet: inRing > 1 ? true : undefined,
        skip: inRing > (ring === 2 ? 1 : 2) ? true : undefined,
        done: ring === 0 ? '干得漂亮。' : ring === 1 ? '又是七家的功夫……这些人原本都是名门弟子。' : '好。离天阙越来越近了。',
        goal: { type: 'kill', den: i, count: d.count },
        xp: 60 + d.level * 18,
      });
      if (ring === 0 && inRing === 2) q[q.length - 1].done = '干得漂亮。寨子里还关着人？快，先把人带回来。';
    }
    q.push(...extras);
  }
  // ---------------- 终章 · 天阙
  const tq = DENS.findIndex((d) => d.peak);
  q.push({
    title: '身世',
    giver: 'elder',
    chapter: {
      name: '终章 · 天阙',
      text: '二十年前，天子一脉的萧承乾想独占天阙，在一个雪夜杀了守阙人满门。\n影阁的无面奉命斩草除根，却在最后一刻抱着婴儿下了山，把他留在一个小村的村口。\n萧承乾自立为帝，封了天阙的钟。\n如今他要用七家的叛徒，把整个江湖收进他的天阙。',
    },
    intro: '你是守阙人的孩子。这些年我没说，是怕你去送死。可你已经不是当年那个孩子了。去练到 28 级，然后上天阙，把钟敲响。',
    done: '去吧。路在西北，沿着官道一直走，走到雪线下的那座山。山道只有一条。',
    goal: { type: 'level', level: 28 },
    xp: 400,
  });
  q.push({
    title: '逃营校尉',
    giver: 'elder',
    direct: true,
    v4: true,
    intro: `天阙的山门有金甲卫守着。伪朝的逃将韩烈认得上山的路，${rivalWhere('hanlie')}。先把他找着。`,
    done: '韩烈说，那一夜他就守在山门下，奉命不许任何人下山。\n他放走了一个抱孩子的女人。\n“我数过台阶，三千级。这一回，我陪你走上去。”',
    goal: { type: 'rival', id: 'hanlie' },
    xp: 600,
  });
  const tomb = placeOf('tomb');
  q.push({
    title: '守阙人之墓',
    giver: 'elder',
    direct: true,
    auto: true,
    v3: true,
    intro: '无面临死前说，那一夜之后，他回去把守阙人夫妇葬在了古道山脚下，就在牌坊不远处。上山之前，去给你爹娘磕个头。',
    done: '一座孤坟，没有名字，只有一块素碑，碑前的石台上却很干净，有人年年来扫。\n碑后插着一柄木剑，是给孩子玩的。\n你跪下，磕了三个头。山风很大，雪线就在头顶。',
    goal: { type: 'visit', at: [tomb.x, tomb.z], r: 7, place: '守阙人之墓' },
    xp: 300,
  });
  q.push({
    title: '望阙台',
    giver: 'elder',
    direct: true,
    auto: true,
    v3: true,
    intro: '沿着古道往上走，半山腰的望阙台上能看清天阙的山门。',
    done: '从望阙台望上去，钟楼顶上那颗金珠在雪里发亮。\n山门前站着金甲卫，旗子上的"阙"字是新绣的。\n你想起石伯的话：剑是断的，人不能软。现在剑也不断了。',
    goal: { type: 'visit', at: [GD_PAV[0], GD_PAV[1]], r: 9, place: '望阙台' },
    xp: 200,
  });
  q.push({
    title: '天阙钟鸣',
    giver: 'elder',
    direct: true,
    auto: true,
    intro: '山门就在上面。萧承乾在大殿前等着，金甲卫守着山门。',
    done: '萧承乾倒在大殿的台阶上，金冠滚进了雪里。\n你走上钟楼，抓住那根二十年没人碰过的钟杵。\n咚。\n钟声顺着七条官道传下去，青石村的人都抬起了头。',
    goal: { type: 'boss', den: tq },
    xp: 2000,
  });
  q.push({
    title: '回村',
    giver: 'elder',
    direct: true,
    v3: true,
    chapter: {
      name: '尾声 · 钟鸣',
      text: '天阙的钟响了三天三夜。\n散落各地的七家弟子，有的扔下了刀，有的上了山。\n没有人再坐在天阙上。钟楼的门开着，谁都能去敲。\n石伯在村口等你，像二十年前那个雪夜一样。',
    },
    intro: '回青石村去，石伯在等你。',
    done: '回来了。我听见钟声的时候，就在这儿站着。\n你爹娘要是知道，会高兴的。',
    goal: { type: 'talk', npc: 'elder' },
    xp: 300,
  });
  // 后传 · 天魔劫 (owner: after 伪帝 there was nothing left): what 萧承乾 drew his 法相 from is loose under 天阙
  q.push({
    title: '后传 · 余震',
    giver: 'elder',
    direct: true,
    auto: true,
    v6: true,
    chapter: {
      name: '后传 · 天魔劫',
      text: '钟响后的第七个夜里，青石村的井水泛起了黑沫。\n天阙那边地动山摇，山门后头的石台裂开一道缝，往外冒着紫黑色的烟。\n萧承乾的法相是从哪儿借来的力气？没人问过。现在，那东西自己醒了。',
    },
    intro: '天阙后山裂了道口子，夜夜往外冒黑烟。你去看看，别往下走。',
    done: '石台后头的裂缝像一张嘴，往外吐着带紫光的烟。\n裂缝边上散着七块碎掉的石碑，碑上刻着同一个字：镇。\n你往下望了一眼，黑暗里有什么东西也在往上望。',
    goal: { type: 'visit', at: [ABYSS.x, ABYSS.z], r: 12, place: '天阙后山的裂缝' },
    xp: 400,
  });
  q.push({
    title: '问僧',
    giver: 'doctor',
    direct: true,
    auto: true,
    v6: true,
    intro: '镇魔的碑？这得问慧明。他年轻时在天阙的寺里待过。',
    done: '天魔。阿弥陀佛……守阙人当年把它镇在天阙底下，用了七块碑、四道印。\n萧承乾挖开了一道缝，借它的力气化出法相。雷彪的血傀术、那头天狼、会动的铜人，都是从这道缝里漏出来的东西喂大的。\n要重新镇住它，得把四道印找回来：印就在它们身上。再打倒它们一次，印自然会落下来。',
    goal: { type: 'talk', npc: 'doctor' },
    xp: 300,
  });
  q.push({
    title: '镇魔四印',
    giver: 'doctor',
    direct: true,
    auto: true,
    v6: true,
    intro: '血傀雷彪、啸月天狼、镇阙铜人、天魔法相。它们又站起来了，比以前更凶。一个一个去，把印带回来。打不过就叫上帮手，也可以去巨灵碑先练练。',
    done: '四道印都在了。印上的字还是热的。\n下面的事，我陪你一起去。',
    goal: { type: 'giants', keys: ['leibiao', 'tianlang', 'tongren', 'fadi'] },
    xp: 2400,
  });
  q.push({
    title: '下天魔窟',
    giver: 'doctor',
    direct: true,
    auto: true,
    v6: true,
    intro: '带着四道印，从天阙后山的裂缝下去（大地图上标着「魔」）。它在最底下。记住：别贪刀，看地上的圈。',
    done: '天魔本相散成一地黑灰，四道印压在灰上，慢慢沉进石头里。\n裂缝合上的时候，你听见很远的地方，天阙的钟自己响了一声。',
    goal: { type: 'tianmo' },
    xp: 5000,
  });
  q.push({
    title: '后传 · 尾声',
    giver: 'elder',
    direct: true,
    v6: true,
    chapter: {
      name: '后传 · 尾声',
      text: '天阙底下又安静了。\n慧明在裂缝合上的地方种了一棵松。\n江湖上开始有人叫你「镇魔者」。也有人说，天阙试炼塔顶上那盏灯，是给你留的。',
    },
    intro: '回村吧，石伯又在村口等你了。',
    done: '又回来了。这回，该歇歇了吧？……我就知道你歇不住。',
    goal: { type: 'talk', npc: 'elder' },
    xp: 600,
  });
  q.push({ title: '散人之道', giver: 'elder', intro: '你学过七家的招，一家都不属于。到了三十级，按 K 可以转职，学一家的大招。也可以一直做个散人。路怎么走，你自己定。', done: '青石村记住你了。天阙的钟，往后由你来敲。', goal: { type: 'level', level: 30 }, xp: 500 });
  q.push({
    title: '东河来信',
    giver: 'elder',
    auto: true,
    chapter: {
      name: '续章 · 河灯照夜',
      text: '天魔窟封住以后，东河停了三天渡船。\n第四天，有个船工走到青石村，带来一封被河水泡透的信。信上还看得清的，只有「试炼塔」三个字。',
    },
    intro: '船工说，有人从试炼塔运来一块旧镇石，半路翻了船。慧明正在查石上的来历，你去问问他。',
    done: '镇石出自试炼塔。河蛟在水底盘着，不清了河道，船工没法把石头捞起来。',
    goal: { type: 'talk', npc: 'doctor' },
    xp: 500,
  });
  q.push({
    title: '清渡口',
    giver: 'doctor',
    direct: true,
    auto: true,
    intro: '去大地图上标着「蛟」的水潭，打倒覆舟河蛟。已经除掉它的话，船工就可以直接下水。',
    done: '船工从水下捞起了镇石。慧明擦去淤泥，认出背面刻的是东河老渡口的印记，便请大家把镇石送回旧址。隔天，渡船就重新开航了。',
    goal: { type: 'jiao' },
    xp: 2600,
  });
  q.push({
    title: '塔上寻印',
    skip: true,
    giver: 'doctor',
    direct: true,
    auto: true,
    intro: '去天阙试炼塔，打通第十层，让塔门记下你的战绩。以前打通过，第十层的刻记也算数。',
    done: '第十层的刻记和镇石背面的旧印对上了：这块石头原是护住东河渡口的，战乱时才被搬上了塔。慧明让船工把它送回旧址。',
    goal: { type: 'tower', floor: 10 },
    xp: 3800,
  });
  q.push({
    title: '渡口复航',
    giver: 'elder',
    direct: true,
    auto: true,
    intro: '东河重新开渡了。回青石村找石伯，告诉他船工带回来的消息。',
    done: '石伯把第一张渡船票夹进了村里的账簿。入夜以后，东河两岸又能看见对岸的灯了。',
    goal: { type: 'talk', npc: 'elder' },
    xp: 900,
  });
  q.push({
    title: '空船回渡',
    giver: 'elder',
    auto: true,
    v6: true,
    chapter: {
      name: '续章 · 夜渡无名',
      text: '复航后的第三夜，一条空船顺水漂回青石村。船上没有血，只有半截烧焦的灯芯。\n石伯翻开账簿。末班船载了七个人，渡簿上却只记了六个名字。',
    },
    intro: '昨晚是更夫值夜。去问问他，船回来以前，河上到底亮了几盏灯。',
    done: '更夫把梆子翻过来，背面记着两道刻痕：“正渡口亮了一盏，下游也亮了一盏。船头原是朝着正渡口的，瞧见第二盏，才转了舵。”',
    goal: { type: 'folk', name: '更夫' },
    xp: 550,
  });
  q.push({
    title: '灯钩上的旧号',
    giver: 'elder',
    direct: true,
    auto: true,
    v6: true,
    intro: '更夫在假灯下捡到一截铁钩。去张记铁铺，让张大锤看看钩上的旧号。',
    done: '张大锤把灯钩按在砧上：“这是伪朝水卡的号。开船的人看见这盏灯，就得靠岸交税。水卡拆了，拿灯收钱的那拨人可没散。”',
    goal: { type: 'folk', name: '铁匠 · 张大锤' },
    xp: 600,
  });
  q.push({
    title: '第七个名字',
    giver: 'elder',
    direct: true,
    auto: true,
    v6: true,
    intro: '杏娘替末班船的人备过干粮。去酒肆找她，打听渡簿上漏了谁。',
    done: '杏娘从围裙里掏出一张欠条：“船工周渡没买票，自然没人记他的名字。他把客人领下了船，又趁乱把证词带回来了。人就躲在寨门外，等你送他去驿站。”',
    goal: { type: 'folk', name: '酒肆掌柜 · 杏娘' },
    xp: 700,
  });
  q.push({
    title: '护送船工',
    giver: 'elder',
    direct: true,
    auto: true,
    v6: true,
    intro: `到寨门外接周渡，把他和证词护送到${dirName(...roadPoint(5, 300))}的驿站。认得这条路的人也认得他的脸，别让他落单。`,
    escort: {
      name: '船工 · 周渡', model: 'npc-farmer.glb',
      path: roadPath(5, 40, innR(5) - 6, undefined, innAt(5)),
      hello: '他们认得我的船灯，这一路我都不敢点火。证词在怀里，劳你走慢半步。',
    },
    done: '驿站收下了证词，请周渡在册上画押。他握着笔想了一会儿，一笔一画写了自己的名字：“船上那六个，我也记得。”',
    goal: { type: 'escort' },
    xp: 2200,
  });
  q.push({
    title: '渡册补名',
    giver: 'elder',
    direct: true,
    auto: true,
    v6: true,
    intro: '回青石村找石伯。渡口还缺一条规矩，也缺一个名字。',
    done: '石伯补写了周渡的名字，又在渡册首页添了一行：乘客、船工、小孩，一人一名。更夫往后巡河，正灯每晚都由两个人一起验。\n杏娘提着两碗热酒来，放在你和周渡面前：“这回人齐了。”',
    goal: { type: 'talk', npc: 'elder' },
    xp: 1200,
  });
  const villageStep = (title: string, intro: string, done: string, goal: Goal, extra: Partial<Quest> = {}): Quest =>
    ({ title, intro, done, goal, giver: 'elder', direct: true, auto: true, v6: true, xp: 750, ...extra });
  const folk = (name: string): Goal => ({ type: 'folk', name });
  const elder: Goal = { type: 'talk', npc: 'elder' };
  const game = (id: VillageGame): Goal => ({ type: 'villageGame', game: id });
  const shrine = placeOf('shrine');
  const northGate = roadPoint(2, 36);

  q.push(
    villageStep('井绳上的白霜', '回青石村，找石伯看看谁家先发现井水发浑。', '石伯把一根新井绳递给你。绳子才下过一回井，晾干就结了白壳。他让你找每天打第一桶水的人。', elder, {
      direct: false,
      chapter: { name: '续章 · 青石断水', text: '渡册补齐的第二天，青石村的早饭没人能煮。井水一打上来就是白的，连平日最早开门的磨坊也关了门。' },
    }),
    villageStep('第一桶水', '到井边找挑水的阿四。', '阿四说井坏前，田渠倒灌过一次。昨晚他把闸门关了，泥水退下去才露出几块摆反的渠板。', folk('挑水的阿四')),
    villageStep('让清水过田', '和阿四对话，玩一局「水渠引流」，让水从入口通到田口。', '最后一道渠板转正，积水顺着田埂流开。阿四在闸窝里摸出一截涂红的楔子，削得很齐，不像田里用的木头。', game('water')),
    villageStep('磨盘底下', '去磨坊请大石辨认红楔。', '大石往磨盘底下指了指：“那是给戏台搭棚用的红木楔。送木料的人拿着村里的铁牌，我就把堆料的地方借给了他。”', folk('磨工 · 大石')),
    villageStep('净井的方子', '找慧明玩「药台配料」，试出能压住井中异味的配方。', '慧明把配好的药草交给阿四，叮嘱这几桶水先用来洗井壁。井边终于有人肯排队了，可谁借走了村里的铁牌？', game('herbs')),
    villageStep('收据上的两笔钱', '回村找石伯，他翻出了铁牌的旧簿。', '铁牌只该借给送粮人。旧簿上却在同一个时辰，记了两笔一模一样的车钱。', elder, {
      direct: false,
      chapter: { name: '续章 · 一车两账', text: '井水清了，村口的粮车却断了。石伯从箱底翻出一本收据，里面夹着半张从来没人认领的粮票。' },
    }),
    villageStep('老刘清账', '找菜农老刘完成「市集算账」，替他核一遍散客的找零。', '老刘把零散的账一笔笔对上，缺的只剩整车的运费。两份收据里，一份盖的是村印，另一份只描了村印的外框。', game('market')),
    villageStep('秀兰留的票', '去问秀兰，半张粮票从哪来的。', '秀兰留下的是去年赈粮的票。她把另外半张交给了庙祝作证，免得赈粮再被卖回给领粮的人。', folk('村妇 · 秀兰')),
    villageStep('土地庙的粮堆', '沿光柱去土地庙查看存粮的地方。', '庙外屋檐下全是麻袋压过的印子，堆得整整齐齐。泥里有一道窄车辙，旁边还有一行鞋印在反复丈量距离。', { type: 'visit', at: [shrine.x, shrine.z], r: 10, place: '土地庙外' }),
    villageStep('铁牌返炉', '找张大锤完成「铁砧打坯」，补做一批带新印记的铁牌。', '新铁牌敲上了三道短记，每道由一个看粮的人亲手打下。张大锤收起假收据：“谁还拿旧牌来领粮，先让他留下姓名。”', game('smith')),
    villageStep('更梆少一响', '回去问石伯，今晚村口为什么少了一班人。', '石伯说更夫拿了旧铁牌去做记号，想知道谁来收走它。他答应二更回来，到现在寨门还开着。', elder, {
      direct: false,
      chapter: { name: '续章 · 青石守夜', text: '新铁牌还没凉透，杏花酒肆收到一张订席的纸条。上头写着：二更留门，给收旧牌的人热一壶酒。' },
    }),
    villageStep('二更的暗号', '找孟夫子完成「祠堂排谱」，把五声暗号记下来。', '孟夫子请学童挨家挨户教会这段调子：“听见前两声就关窗，听全了五声再出来。今晚先让孩子们待在祠堂。”', game('music')),
    villageStep('寨门布防', '去找武师赵铁臂商量怎么守住寨门。', '赵铁臂把街心让出来，让挑水的人把桶都移到屋檐下：“他们要烧粮。路上打，屋前救火，别追进山里。”', folk('武师 · 赵铁臂')),
    villageStep('三波试门', '今晚留在青石村，守住寨门，打退三波来袭的山贼。', '最后一伙人退走时落下一袋旧铁牌。每块背面都刻着一个赈粮点，青石村只是其中一处。', { type: 'raid' }, { start: 'raid', xp: 2000 }),
    villageStep('燕七带话', '去戏台找在寨墙上望风的燕七。', '燕七说更夫还活着，在杏娘的酒肆里养伤。他记住了领头人的口音，还认出给那人开门的粮车夫。', folk('武生 · 燕七')),
    villageStep('车夫的供词', '回村找石伯，领下送证词的差事。', '车夫愿意出面，说出谁教他拿假牌。他只求有人陪他走这一程，让他在驿站当面把话说完。', elder, {
      direct: false,
      chapter: { name: '续章 · 还粮于民', text: '天亮后，戏台下摆了两张长凳。一张给被欠粮的人坐，一张空着，留给肯说实话的人。' },
    }),
    villageStep('酒肆最后一桌', '去酒肆找杏娘拿账本，问清楚接车夫的地方。', '杏娘把欠粮的户数记在账本末页，系好布套：“他在村外官道等你。别让这本账先到，人却没到。”', folk('酒肆掌柜 · 杏娘')),
    villageStep('押账出村', '沿金色光柱接粮车夫，护送他和账本到驿站。', '车夫按下手印，驿卒一页页念给他听。他改正了一处日期，才把自己记得的藏粮地也写进册里。', { type: 'escort' }, {
      xp: 2400,
      escort: { name: '粮车夫 · 何顺', model: 'npc-farmer.glb', path: roadPath(2, 48, innR(2) - 6, undefined, innAt(2)), hello: '欠粮的账都在这儿。我走得动，你在旁边就好。' },
    }),
    villageStep('第一辆归村粮车', '回到光柱标记的村口官道，迎接驿站送回的第一批粮。', '粮袋在寨门口逐一过秤。秀兰认出自家的袋口针脚，先分给了没带票就来的那几个孩子。', { type: 'visit', at: northGate, r: 9, place: '村口官道' }),
    villageStep('青石开仓', '回青石村找石伯，把账本交还给村里。', '石伯把新册挂在祠堂门内，谁来领、领多少，都能自己对上一遍。晚上戏台开锣，头一排空着三个位置，给打更的、挑水的和赶车的。', elder, { xp: 2000, titleReward: '青石护粮人' }),
  );
  // ---------------- 第六章 · 四方 (owner: the map was too small; outer.ts / regions.ts): through the four passes
  {
    const den = (land: string, boss: boolean) => DENS.findIndex((d) => d.land === land && d.boss === boss);
    const lv = (land: string) => DENS[den(land, true)].level + 3;
    const at = (k: string): Goal => ({ type: 'visit', at: [SPOTS[k].x, SPOTS[k].z], r: SPOTS[k].r, place: SPOTS[k].name });
    const step = (title: string, intro: string, done: string, goal: Goal, extra: Partial<Quest> = {}): Quest => ({ title, intro, done, goal, giver: 'elder', direct: true, auto: true, v7: true, xp: 1400, ...extra });
    q.push(
      step('出飞狐关', '村里来了四封信，都是从山外来的：北边飞狐关的秦将军，西边月泉镇的胡商，南边银溪寨的寨老，东边望潮镇的渔家，都在求援。山外的路我也没走过，地图上画了四条出山的路（按 M 看大地图，滚轮能缩放）。先往北走，出飞狐关。', '飞狐关的城门开了一条缝。守关的秦将军打量了你半天：“青石村来的？石伯的信我收到了。关外的牧民被狼帐的人欺负得活不下去，你去敕勒川找阿木古长老。”', at('pass'), {
        direct: false,
        chapter: { name: '第六章 · 四方', text: '天阙的钟声响过之后，伪朝的余党和七家的散兵，都逃到了群山之外。\n北边是草原，西边是大漠，南边是苗岭，东边是海。\n山那边的人，也在等一个翻过山来的人。' },
      }),
      step('敕勒川', '出了关一直往北，草原上的毡帐就是敕勒川。去找牧民长老阿木古。', '阿木古给你倒了一碗马奶酒：“狼帐的人自称草原上的狼，可狼不会抢孩子的羊。他们的头子叫赫连铁穹，原是伪朝的边将，天阙倒了，他就带着兵跑到草原上称王。”\n“先把东边路上那伙狼帐武士打散，让我们的马能出圈。”', { type: 'folk', name: '牧民长老 · 阿木古' }),
      step('驱狼', '敕勒川东边的路上有一伙狼帐武士，箭射得又准又远。打倒其中三个。', '狼帐的人丢下弓往西跑了。牧民们牵着马出了圈，草原上又有了马蹄声。马贩乌恩说，圈里的马你随便骑。', { type: 'kill', den: den('north', false), count: 3 }),
      step('敖包', '阿木古说出征之前要去敖包添一块石头。敖包在敕勒川北边的坡上。', '你绕着敖包走了三圈，添了一块石头。风吹着彩旗，像是有人在说话。阿木古远远地朝你点了点头。', at('obo')),
      step('狼王帐', `狼主赫连铁穹的大帐在西边雪山脚下（${lv('north')} 级）。他射得一手好箭，别站着让他射。`, '赫连铁穹倒在帐前，手里还攥着一面旧军旗，上面绣着一个“萧”字。伪朝的余党，果然都逃到了山外。\n阿木古把那面旗交给你：“带回去给你们的长老看。草原的人，记住你了。”', { type: 'boss', den: den('north', true) }, { xp: 3200, titleReward: '草原之友' }),
      step('西域道上', '往西走，出了山就是大漠。西域道边上有烽燧，看见烽燧就不会迷路。', '烽燧上的柴堆早就没人点了。往西看，沙丘一层叠一层，远处有一汪弯弯的绿水，那就是月泉镇。', at('beacon')),
      step('月泉镇', '去月泉镇找胡商康萨保。', '康萨保摸着大胡子叹气：“我的驼队从西边来，带着香料和琉璃……马匪的头子叫拓跋烈，一杆长枪挑翻过一整支商队。他们躲在北边的流沙故城里，说是在找古国的宝藏。”\n“先帮我把西域道上那伙马匪赶走吧。”', { type: 'folk', name: '胡商 · 康萨保' }),
      step('劫道的马匪', '西域道上的马匪专劫驼队，打倒其中三个。', '马匪丢下抢来的货跑了。康萨保的伙计赶着骆驼把货一包包驮回来，连说“好汉”。', { type: 'kill', den: den('west', false), count: 3 }),
      step('月泉', '金娘说月泉的水千年不干，去泉边看看，歇歇脚。', '你在泉边洗了把脸，水是甜的。几株胡杨站在沙坡上，叶子金黄。康萨保说，等商路通了，他要在泉边盖一座客栈。', at('crescent')),
      step('流沙故城', `拓跋烈就在流沙故城的佛塔下（${lv('west')} 级）。他的回马枪最毒，追他的时候小心。`, '拓跋烈倒在佛塔下，怀里揣着一张羊皮地图。画的不是宝藏，是天阙。伪朝的人还没死心。\n康萨保把地图收好，又塞给你一袋葡萄干：“月泉镇的商人，都记得你。”', { type: 'boss', den: den('west', true) }, { xp: 3200, titleReward: '大漠驼铃' }),
      step('南下苗岭', '往南走，出了山就是苗岭。银溪寨的寨老在等你。', '龙公的手在发抖：“血蛊门的人在上游下了蛊，喝了银溪水的孩子都病了。他们的蛊母乌桑住在瘴林深处。”\n他叫来孙女阿朵：“她认得路。”', { type: 'folk', name: '寨老 · 龙公' }),
      step('阿朵', '去找苗家姑娘阿朵。', '阿朵把一只银镯子套在你手腕上：“血蛊门的人怕银子。西边路上有一伙血蛊门徒在给蛊母采毒虫，先把他们赶走。”', { type: 'folk', name: '苗家姑娘 · 阿朵' }),
      step('血蛊门徒', '苗岭西道上的血蛊门徒会放毒雾和蛊虫，打倒其中三个。', '门徒们的竹筒摔了一地，里面的毒虫爬出来就死了。阿朵说：“是你镯子上的银气。”', { type: 'kill', den: den('south', false), count: 3 }),
      step('风雨桥', '阿朵在银溪寨南边的风雨桥上等你。', '阿朵靠在桥栏上：“过了桥就是瘴林。林子里的雾有毒，走快些，别在水里久留。”她把一包草药塞给你，是吴婆配的。', at('bridge')),
      step('蛊神坛', `蛊母乌桑在瘴林深处的蛊神坛（${lv('south')} 级）。她的蛊会一层层叠上来，别跟她耗。`, '蛊母倒在蛊神坛前，坛上的陶罐一个个裂开，爬出来的虫子一见光就化成了水。\n过了几天，银溪的水慢慢清了。鼓楼的鼓响了一夜，阿朵唱了一夜的歌。', { type: 'boss', den: den('south', true) }, { xp: 3200, titleReward: '苗岭银铃' }),
      step('东出望潮', '往东走，一直走到海边。望潮镇的采珠女阿蚌在码头等你。', '阿蚌的眼睛红红的：“我阿哥被鲸王的人抓走了。鲸王叫邓沧澜，原来是伪朝的水师统领，占了北边的鲸背岬，不许渔船出海。”', { type: 'folk', name: '采珠女 · 阿蚌' }),
      step('海寇', '海道北边有一伙海寇守着路，打倒其中三个。', '海寇们跳进海里游走了。陈三伯说：“二十年了，头一回有人敢跟他们动手。”', { type: 'kill', den: den('east', false), count: 3 }),
      step('望海楼', '陈三伯说，望海岬上的望海楼二十年没点过烽火。去点起来，海上的渔船就知道能回家了。', '你在望海楼上点起了烽火。火光照得很远，海上的渔船一条接一条地亮起了灯，往望潮镇回来。', at('tower')),
      step('鲸背岬', `鲸王邓沧澜在北边的鲸背岬上（${lv('east')} 级）。双刀快，招招带血，别贪刀。`, '鲸王倒了。鲸背岬的牢里关着二十几个渔民，阿蚌的阿哥也在里面，兄妹俩抱在一起哭了很久。\n妈祖庙的钟响了，望潮镇的船又出海了。', { type: 'boss', den: den('east', true) }, { xp: 3200, titleReward: '东海潮生' }),
      step('四方归来', '回青石村，把山外的事告诉石伯。', '石伯把你带回来的东西摆在桌上：一面狼帐的旧旗，一张羊皮地图，一只银镯，一枚鲸王的铜印。\n“伪朝的人散到了四方，可四方的人，也都记住了你。”他笑了：“这天下，比我们想的大。”\n他又从箱底翻出一双旧靴子，拍了拍灰：“这是你爹当年走四方穿的，神行太保靴。往后的路更远，穿上吧。”\n\n（得到 神行太保靴：跑速 +26%，蹚水不慢，雪地不滑，已经穿上。）', { type: 'talk', npc: 'elder' }, { direct: false, auto: false, xp: 4000, titleReward: '四方行者', gear: 'b13' }),
    );
  }
  // fewer dens to clear, so each story step pays more
  for (const x of q) x.xp = Math.round(x.xp * 1.6);
  return q;
})();

function innAt(road: number): [number, number] {
  const p = PLACES.find((pl) => pl.kind === 'inn' && pl.road === road)!;
  return [p.x, p.z];
}
function innR(road: number) {
  return Math.hypot(...innAt(road));
}

function dirName(x: number, z: number) {
  const a = Math.atan2(-z, x); // east 0, north +90
  const names = ['东边', '东北边', '北边', '西北边', '西边', '西南边', '南边', '东南边'];
  return names[(Math.round(a / (Math.PI / 4)) + 8) % 8];
}

/** where the current goal is on the map (null = in the village / anywhere) */
export function goalPos(g: Goal): [number, number] | null {
  if (g.type === 'kill' || g.type === 'boss') return [DENS[g.den].x, DENS[g.den].z];
  if (g.type === 'talk') {
    const n = NPCS.find((x) => x.role === g.npc)!;
    return [n.x, n.z];
  }
  if (g.type === 'visit') return g.at;
  if (g.type === 'villageGame' && g.game === 'herbs') return goalPos({ type: 'talk', npc: 'doctor' });
  if (g.type === 'folk' || g.type === 'villageGame') {
    const name = g.type === 'folk' ? g.name : VILLAGE_GAMES[g.game].keeper;
    const f = FOLK.find((x) => x.name === name) ?? REGION_FOLK.find((x) => x.name === name);
    return f ? [f.x, f.z] : null;
  }
  if (g.type === 'rival') {
    const r = RIVALS.find((x) => x.id === g.id)!;
    return roadPoint(r.road, (r.r0 + r.r1) / 2);
  }
  if (g.type === 'raid') return [0, 0];
  if (g.type === 'home') return HOME.door;
  if (g.type === 'post') return roadPoint(2, 330);
  if (g.type === 'escort') return null; // questTarget follows the escortee
  if (g.type === 'gear') {
    const sm = placeOf('smithy');
    return [sm.x, sm.z];
  }
  if (g.type === 'tianmo') return [ABYSS.x, ABYSS.z];
  if (g.type === 'jiao') return JIAO_POOL;
  if (g.type === 'tower') return [TOWER.x, TOWER.z];
  return null;
}
/** "he walks the road out to the north, 180 to 290 steps out" */
function rivalWhere(id: string) {
  const r = RIVALS.find((x) => x.id === id)!;
  const [x, z] = roadPoint(r.road, (r.r0 + r.r1) / 2);
  return `听说常在村子${dirName(x, z)}的官道上来回走，离村 ${r.r0} 到 ${r.r1} 步，大地图上标着红色的“悬”`;
}

export const TELLER_LINES = [
  '天阙？那是七家一起修的。山门朝东，钟楼在最高处，钟一响，七条官道上都听得见。',
  '七家：狂刃、暗器、梵音、影刃、天子、交易、地仙。当年谁也不服谁，可钟一响，全都上山。',
  '二十年前那一夜，雪下得很大。第二天，天阙的钟就再也没响过。',
  '西边是雪山，越往深处贼人越凶，没到二十级别去送命。',
  '东边是河，过河要蹚水，水里走得慢，被追着打可别往河里跑。',
  '每圈山贼窝都有个头目，头目窝的旗子是黑的。',
  '路边有凉亭，迷路了就找凉亭，顺着路回村。',
  '听说有个散人学全了七家的招，三十级转了职，大招一出天地变色。',
  '打不过就闪避，Shift 一滚，刀剑近不了身。',
];

/** where the player should go right now: the goal, or back to whoever gives / takes the quest */
export function questTarget(sim: { progress: { quest: { idx: number; state: string } }; jh?: any; fighters?: any[] }): [number, number] | null {
  const Q = sim.progress.quest;
  const q = QUESTS[Q.idx];
  if (!q) return null;
  if (Q.state !== 'active' && !(q.direct && Q.state === 'ready')) {
    const n = NPCS.find((x) => x.role === q.giver)!;
    return [n.x, n.z];
  }
  // Follow a walking villager rather than the spot where they first appeared.
  const goal = q.goal;
  if (goal.type === 'folk' || goal.type === 'villageGame') {
    const name = goal.type === 'folk' ? goal.name : VILLAGE_GAMES[goal.game].keeper;
    const actor = sim.fighters?.find(f => f.team === 'npc' && f.name === name && f.hp > 0 && !f.away && !f.benched);
    if (actor && actor.pos[0] < 3000 && actor.pos[2] < 3000) return [actor.pos[0], actor.pos[2]];
  }
  // 镇魔四印: the nearest giant not yet beaten again
  if (q.goal.type === 'giants' && sim.fighters) {
    const P = sim.progress as any;
    const me = sim.fighters[0]?.pos;
    let best: [number, number] | null = null, bd = Infinity;
    for (const f of sim.fighters) {
      const k = f.giant?.key;
      if (!k || !(q.goal as any).keys.includes(k) || P.done?.['seal:' + k]) continue;
      const [x, z] = f.giant.denHome ?? f.home ?? [f.pos[0], f.pos[2]];
      const d = Math.hypot(x - (me?.[0] ?? 0), z - (me?.[2] ?? 0));
      if (d < bd) (bd = d), (best = [x, z]);
    }
    return best;
  }
  if (q.goal.type === 'escort') {
    const escort = sim.jh?.escort;
    const fighter = escort ? sim.fighters?.[sim.jh.escortId] : undefined;
    if (escort?.failT > 0 || !fighter || fighter.hp <= 0) return q.escort?.path[0] ?? null;
    return [fighter.pos[0], fighter.pos[2]];
  }
  return goalPos(q.goal);
}

/** an older story's quest number in this one (story 2 had none of the v3 or v4 quests, story 3 none of the v4) */
export function fromStory(idx: number, from: 2 | 3 | 4) {
  let k = -1;
  for (let i = 0; i < QUESTS.length; i++) {
    if (QUESTS[i].v7 || QUESTS[i].v6 || QUESTS[i].v5 || (from <= 3 && QUESTS[i].v4) || (from === 2 && QUESTS[i].v3)) continue;
    if (++k === idx) return i;
  }
  return QUESTS.findIndex((q) => q.title === '东河来信');
}
