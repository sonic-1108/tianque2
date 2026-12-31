import { bullPatrol } from './bullPatrol';
import { audience, kings } from './celestials';
import type { Sim } from './sim';
import { done, earn, addTitle } from './play';

export const sayings = [
  ['那潭心的石猴替俺站了五百年岗。俺一睁眼，先数数小的们回齐了没有。', '六耳一向听得见我出招。今夜，俺偏要等他先动。'],
  [
    '山外说俺一口气能吹熄八百里火。你瞧这炉子，俺生了半晌才着。',
    '俺从摩云洞出来，先赏桃花，再去星轮台看那两根棍子，绕过万剑林就回家。',
  ],
  [
    '风里有你走过的路。鞋底三粒沙，两片桃花，还有水帘洞的潮气。',
    '都问我听得见多远。其实最难听清的，是自己心里那句话。',
  ],
];
// Choose once when the audience starts, even if the patrol moves on mid-conversation.
export function bullLines(ms: number) {
  const b = bullPatrol(ms);
  if (!b.resting)
    return [
      `往${b.place}去。跟得上么？俺走慢些，你可别踩着俺的披风。`,
      '当年那猴头一个筋斗就没了影。可这一路上哪棵树的桃最甜，他就没俺清楚。',
    ];
  switch (b.stop) {
    case 1:
      return [
        '嘘，手别动。你看，这片花瓣落在俺掌心，倒像一只小船。',
        '去年俺在这儿打了个喷嚏。唉，半树桃花，叫那群小猴子笑到秋天。',
      ];
    case 2:
      return audience(ms).fighting
        ? [
            '瞧那猴头的脚跟！一离地，下一棍就要从天上来了。',
            '这招俺吃过一回亏。接棍倒容易，难的是方才脚底下那座山，没了。',
          ]
        : ['听见台下那声嗡鸣没？他俩收了棍，这石头还在抖。', '等到整点，你站俺身后看。碎石子飞过来，俺替你挡着。'];
    case 3:
      return [
        '这林子里有把断剑。俺每回经过，都给它主人行个礼。',
        '那年山洪，执剑的少年守在桥头。最后一个娃娃过了桥，他才肯走。',
      ];
    default:
      return sayings[1];
  }
}
const riddles = [
  ['什么东西一声叫它，满山都答，却半步也不肯走？', '回声', '山风', '溪水'],
  ['我有一根棍，越是舞得快，地上却像多了一样东西。是什么？', '棍影', '石笋', '落日'],
  ['什么东西不碰就圆，伸手一捞，碎成了千片？', '水中月', '金箍', '蟠桃'],
  ['一生吃木头，喝水就咽气。是什么？', '炉火', '老牛', '铁锅'],
  ['我这对角从不分开。天上什么东西也像它，却会由缺变圆？', '弯月', '流星', '北斗'],
  ['炉里烧得红，锤下落繁星。哪样东西越打越结实？', '生铁', '干柴', '蒲扇'],
  ['闭上眼睛也瞒不过我，越往山里走，身后越多。是什么？', '脚步声', '落花', '山色'],
  ['无嘴却学人说话，无翅却穿林过涧。是什么？', '山响', '青藤', '云影'],
  ['听雨时，哪件东西越是空，敲起来越响？', '竹筒', '棉袄', '实心铁棒'],
];
export function riddle(i: number, day: number) {
  const [question, ...options] = riddles[i * 3 + (day % 3)];
  const correct = (i + Math.floor(day / 2)) % 3;
  return { question, answers: options.map((_, j) => options[(j + 3 - correct) % 3]), correct };
}
export function answer(s: Sim, i: number, choice: number, ms = Date.now()) {
  const a = audience(ms),
    k = i === 1 ? bullPatrol(ms) : kings[i],
    p = s.player.pos;
  if (
    !k ||
    !a.present[i] ||
    (!i && !a.awake) ||
    s.dialog !== s.kingIds[i] ||
    s.indoor >= 0 ||
    (Math.hypot(p[0] - k.x, p[2] - k.z) > 6 && !(i === 1 && s.inBullMeeting(ms)))
  )
    return '会面已结束。';
  const D = done(s.progress),
    key = 'royalVisit' + i;
  if (D[key] >= a.day) return '今日已经对过了，明日再来。';
  if (choice !== riddle(i, a.day).correct) return '再想想，谜底就藏在这山水之间。';
  D[key] = a.day;
  const title = ['水帘知己', '积雷上宾', '听风客'][i];
  addTitle(s, title);
  earn(s, 68);
  return '好眼力！收下这份见面礼。明日，再来猜一题。';
}
export const moves = ['金箍探路', '连环架棍', '六耳分影', '筋斗破阵', '双棍回旋', '踏云逐月', '惊天一击'];
export const phase = (t: number) => [8, 17, 26, 37, 48, 57, 60].findIndex((v) => t % 60 < v);
