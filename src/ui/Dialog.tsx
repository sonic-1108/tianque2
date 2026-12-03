// Talking to a villager (F): the elder gives and takes the story quests, the doctor heals, the storyteller gossips.
import { giveFirstGu, guList, lp, startArchery, startCaravan, startRace } from '../game/landplay';
import { regionAt } from '../game/outer';
import { repGreeting, REP_TIERS, repTier } from '../game/rep';
import { REGION_NAME } from '../game/outer';
import { useEffect, useRef, useState } from 'react';
import type { Sim } from '../game/sim';
import { NPCS, QUESTS, TELLER_LINES } from '../game/quests';
import { save } from '../game/progress';
import { lhBest, startLunhui } from '../game/lunhui';
import { ALL_FOLK } from '../game/interiors';
import { snowRouteActions } from '../game/snowRoute';
import { BUYERS, ITEMS, SHOPS, bag, buy, deliverVillageLetter, done, fillFishOrder, fishOrder, give, letterRecipient, nextCase, priceOf, purse, sell, startSpar, takeVillageLetter, wantOf } from '../game/play';
import { SNOW_CLOTHIER, WARD_SHOPS } from '../game/wardrobe';
import { VILLAGE_GAMES } from '../game/villagePlay';
import { teaReady } from '../game/snowTea';
import type { Sim as SimT } from '../game/sim';
import { addFriend, chat, invite, world } from '../net/world';
import { GIFTS, PARTY_MAX, RIVALS, arenaState, callComp, comps, giftTo, party, setMode, startArena, type Comp } from '../game/jianghu';

/** 1 to 9 press a talk's buttons in order (the mouse works too) */
function useNumberKeys() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const n = /^Digit([1-9])$/.exec(e.code)?.[1];
      if (!n) return;
      const btns = [...(box.current?.querySelectorAll('.dialog-btns button') ?? [])] as HTMLButtonElement[];
      const b = btns[+n - 1];
      if (b && !b.disabled) {
        e.preventDefault();
        e.stopPropagation();
        b.click();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, []);
  return box;
}

const VILLAGE_NEWS: Record<string, string> = {
  '铁匠 · 张大锤': '码头要换系船环。我先打了一个，让他们用最重的船试。撑得住，我再打一排。',
  '酒肆掌柜 · 杏娘': '从前船工来喝酒，湿衣裳就搭在门槛上。现在我添了根竹竿，省得每个客人都踩他们的袖子。',
  '酒客': '我替杏娘试过新造的长凳，睡一宿也没塌。她还是收了我一夜的酒钱。',
  '庙祝 · 慧觉': '渡口的人来还愿，带了两枚铜钱。我让他们留一枚，过河还得回来。',
  '货郎': '东岸最缺的不是胭脂，是补渔网的粗针。我下趟把货箱重排。',
  '樵夫 · 老周': '东岸有两棵倒树，木芯还干。我在树身刻了记号，明早去拖回来修船板。',
  '村妇 · 秀兰': '我在船上认出孩子他爹用过的扁担，顺着问了两户。有人说见过他，这回我想亲自过去。',
  '更夫': '水面太宽，一声梆子传不了多远。以后我敲两下，西岸的人回一下，我才走。',
  '灯笼匠 · 胡老爹': '我给正渡口换了灯罩，左边镂一个缺口。隔着雾瞧见那道缺，船工就认得回家的岸。',
  '窑工 · 陶三': '给渡口烧的灯座，我特意做得厚。风把灯吹歪可以扶，底座翻了就没得扶。',
  '小丫头 · 糖糖': '我在渡簿上写了自己的名。第一笔歪了，可石伯说谁都认得是我写的。',
  '放牛娃 · 二牛': '老黄牛看见船就不走了。我绕了半里路，后来才发现它只是想喝水。',
  '农妇 · 刘嫂': '渡船回来，我就能去对岸换豆种了。去年借的那一捧，我还记得是谁家的。',
  '教书先生 · 孟夫子': '今天我没让孩子背书。先教他们写名字，出门过渡的时候自己写得上。',
  '学童 · 小满': '我替不识字的老汉写了名字。他看了半晌，说他这辈子头一回坐船有名有姓。',
  '学童 · 虎子': '我会写「虎」了。下回谁要我在渡簿上画圈，我就写给他瞧。',
  '晒太阳的老秦头': '旧渡口开船时，先喊一遍人名。喊名不费多少工夫，倒是省了岸上许多人等。',
  '挑水的阿四': '正灯修好以后，夜里照到井边。我挑最后一担水时，总算看得清台阶了。',
  '渔翁 · 老钓': '现在船走正道，我就把钓位往下挪。船工省一脚舵，我省一副钩。',
};
const FERRY_STORY_END = QUESTS.findIndex((quest) => quest.title === '渡册补名');
const VILLAGE_LEADERS = {
  elder: ['你要是听见寨门哪块木板响，记得告诉我。年轻人耳朵灵，我老了。', '我给每家都留了一页账。借出去的粮好算，受过的恩情难算。'],
  doctor: ['药柜最上面那格是给小孩留的，都是能泡成甜水的药。', '雨后别急着进林子。露水干一半再去，药草认得最清楚。'],
  teller: TELLER_LINES,
};

/** what you can do with a folk besides talk: buy, sell, give what they wished for, play their game */
// (轮回秘境: lunhui.ts)
function actionsFor(sim: SimT, name: string, changed: () => void, startGame: () => void) {
  const out: { label: string; go: () => void; hot?: boolean; off?: boolean }[] = [];
  const P = sim.progress, B = bag(P), D = done(P), c = sim.clock;
  for (const action of snowRouteActions(sim, name)) {
    out.push({ label: action.label, hot: true, go: () => (action.act(), changed()) });
  }
  if (letterRecipient(sim) === name) {
    out.push({ label: '转交石伯的信 · 22文', hot: true, go: () => (deliverVillageLetter(sim, name), changed()) });
  }
  if (name === '面摊 · 胖大海' && D['fish-order-day'] !== c.day) {
    const order = fishOrder(sim);
    out.push({
      label: `鱼鲜订单 · ${ITEMS[order.item].name} ${Math.min(B[order.item] ?? 0, order.count)}/${order.count} · ${order.pay}文`,
      hot: true, off: (B[order.item] ?? 0) < order.count, go: () => (fillFishOrder(sim), changed()),
    });
  }
  for (const id of SHOPS[name] ?? []) {
    const it = ITEMS[id];
    const lock = it.rep && repTier(sim.progress, it.rep[0]) < it.rep[1] ? `（要${REGION_NAME[it.rep[0]]}${REP_TIERS[it.rep[1]].name}）` : '';
    out.push({ label: `买${it.name} · ${priceOf(sim, id)}文${lock}`, go: () => (buy(sim, id), changed()), off: (it.kind === 'tool' && (B[id] ?? 0) > 0) || !!lock });
  }
  if (name === '面摊 · 胖大海' && c.festival?.name === '中秋') out.push({ label: `买月饼 · ${priceOf(sim, 'mooncake')}文`, go: () => (buy(sim, 'mooncake'), changed()) });
  const kinds = BUYERS[name];
  if (kinds) {
    const n = Object.entries(B).filter(([id, k]) => k > 0 && id !== 'hen' && kinds.includes(ITEMS[id]?.kind)).reduce((a, [, k]) => a + k, 0);
    if (n) out.push({ label: kinds.includes('pearl') ? `卖珍珠（${n} 颗）` : kinds.includes('fish') ? `卖鱼（${n} 条）` : `卖药材（${n} 株）`, go: () => (sell(sim, kinds), changed()) });
  }
  const w = wantOf(sim, name);
  if (w && (B[w.item] ?? 0) > 0) out.push({ label: `送上${ITEMS[w.item].name}`, hot: true, go: () => (give(sim, w), changed()) });
  const play = (kind: string, extra: object = {}) => () => {
    sim.game = { kind, ...extra };
    startGame();
  };
  if (name === '渔翁 · 老钓') out.push({ label: '借竿钓鱼', go: play('fish') });
  if (name === '书摊 · 老夫子' || (name === '灯笼匠 · 胡老爹' && c.festival?.name === '元宵灯会'))
    out.push({ label: D.riddle === c.day ? '猜灯谜（今天猜过了）' : '猜灯谜', go: play('riddle'), off: D.riddle === c.day });
  if (name === '赌客 · 钱八') out.push({ label: '掷骰子', go: play('dice') });
  // 四方玩法 (landplay.ts)
  if (name === '马贩 · 乌恩') {
    out.push({ label: '赛马 · 报名 50 文', hot: true, go: () => (sim.dialog = -1, startRace(sim), changed()) });
    out.push({ label: '骑射 · 一场 30 文', go: () => (sim.dialog = -1, startArchery(sim), changed()) });
  }
  if (name === '胡商 · 康萨保' && !lp(sim)?.caravan) out.push({ label: '护送驼队（去沙州南道尽头）', hot: true, go: () => (sim.dialog = -1, startCaravan(sim), changed()) });
  if (name === '草医 · 吴婆' && !D.zhangGift)
    out.push({ label: '讨一颗解瘴丹（进瘴林用）', hot: true, go: () => ((D.zhangGift = 1), (B.antidote = (B.antidote ?? 0) + 1), sim.toast('吴婆塞给你一颗解瘴丹：“进了瘴林觉着头昏就吃，别逞强。”'), changed()) });
  if (name === '苗家姑娘 · 阿朵') {
    if (!D.guGift) out.push({ label: '要一只蛊来养', hot: true, go: () => (giveFirstGu(sim), changed()) });
    if (guList(P).length) out.push({ label: '斗蛊', hot: true, go: play('gudou') });
  }
  if (name === '茶博士') out.push({ label: '投壶', go: play('touhu') });
  if (name === '礼部主事 · 孔方') {
    const took = D.exam === c.year;
    out.push({ label: took ? '应试（今年考过了）' : '应试 · 20文', off: took || purse(P) < 20, go: () => {
      P.coins = purse(P) - 20;
      play('exam')();
    } });
  }
  if (name === '击鼓鸣冤的老汉') {
    const k = nextCase(sim);
    if (k >= 0) out.push({ label: D.casefail === c.day ? '替他击鼓（明天再来）' : '替他击鼓鸣冤', hot: true, off: D.casefail === c.day, go: play('case', { idx: k }) });
  }
  if (name === '丞相 · 魏如晦') {
    const morning = c.hour >= 6 && c.hour < 12;
    out.push({ label: D.debate === c.day ? '朝议（今日已议）' : morning ? '参与朝议' : '朝议（早朝在卯时到午时）', hot: morning && D.debate !== c.day, off: !morning || D.debate === c.day, go: play('debate') });
  }
  for (const [id, game] of Object.entries(VILLAGE_GAMES)) {
    if (game.keeper === name) out.push({ label: game.name, go: play('village-play', { village: id }) });
  }
  if (name === '雪岭 · 守山人') out.push({ label: '打开雪岭百戏', hot: true, go: play('snow-fair') });
  if (name === '铁匠 · 张大锤') out.push({ label: '打造兵器 · 兵器图谱', hot: true, go: play('forge') });
  if (WARD_SHOPS[name]) out.push({ label: name === SNOW_CLOTHIER ? '看营地新货' : '看衣裳', hot: true, go: play('ward', { shop: name }) });
  if (name === SNOW_CLOTHIER) out.push({ label: teaReady(sim) ? '试试火塘煎茶' : '火塘煎茶 · 今日已领茶', off: !teaReady(sim), go: play('snow-tea') });
  if (name === '擂台官 · 包金刚') {
    const st = arenaState(sim);
    out.push({ label: sim.jh.arena ? '打擂中……' : st === 'open' ? '上台打擂（五阵）' : st === 'done' ? '打擂（本季打过了）' : '打擂（每季第二天辰时到戌时）', hot: st === 'open', off: st !== 'open' || !!sim.jh.arena || !!sim.spar, go: () => (startArena(sim), startGame()) });
  }
  if (name === '算命的 · 刘半仙') {
    const best = lhBest(P);
    out.push({ label: sim.lh.run ? '轮回秘境（正在里面）' : `测一卦 · 入轮回秘境${best ? `（最深第 ${best} 层）` : ''}`, hot: !sim.lh.run, off: !!sim.lh.run || !!sim.war.raid || !!sim.jh.escort, go: () => (startLunhui(sim), changed()) });
  }
  if (name === '镇国大将军 · 霍铮') out.push({ label: sim.spar ? '演武中……' : '请将军指点（演武）', off: !!sim.spar, go: () => (startSpar(sim), startGame()) });
  return out;
}

/** a companion: how they are with you, what they say, where they go, a gift */
function CompDialog({ sim, onClose, onChange }: { sim: Sim; onClose: () => void; onChange: () => void }) {
  const box = useNumberKeys();
  const f = sim.fighters[sim.dialog];
  const r = RIVALS[(f as any).rival];
  const c: Comp | undefined = comps(sim.progress)[r?.id];
  if (!r || !c) return null;
  const short = r.name.split(' · ')[1];
  const B = bag(sim.progress);
  const told = c.told ?? 0;
  const said = told > 0 && r.story ? r.story[told - 1] : r.joinLine ?? r.beat;
  const mode = { follow: '跟着你', wait: '在原地等你', home: '在村里等你' }[c.mode];
  const go = (m: Comp['mode']) => () => {
    setMode(sim, f, m);
    onChange();
  };
  const gifts = GIFTS.filter((id) => (B[id] ?? 0) > 0);
  const full = party(sim).filter((w) => w.c?.mode === 'follow');
  return (
    <div className="dialog talk-in" ref={box}>
      <div className="dialog-name">
        {r.name}
        <span className="dialog-act"> · 同伴 · {mode} · 好感 {Math.round(c.aff)}</span>
      </div>
      <div className="dialog-body">{said}</div>
      <div className="dialog-btns numbered">
        {c.mode !== 'follow' && full.length < PARTY_MAX && (
          <button className="hot" onClick={go('follow')}>
            跟我走
          </button>
        )}
        {c.mode !== 'follow' &&
          full.length >= PARTY_MAX &&
          full.map((w) => (
            <button key={w.r.id} className="hot" onClick={() => (callComp(sim, r.id, w.r.id), onChange())}>
              让{w.r.name.split(' · ')[1]}回村，带{short}走
            </button>
          ))}
        {c.mode !== 'wait' && <button onClick={go('wait')}>在这儿等着</button>}
        {c.mode !== 'home' && <button onClick={go('home')}>回村里等我</button>}
        {gifts.map((id) => (
          <button key={id} disabled={c.gift === sim.clock.day} onClick={() => (giftTo(sim, f, id), onChange())}>
            送{ITEMS[id].name}
          </button>
        ))}
        <button onClick={onClose}>离开 (F)</button>
      </div>
      <div className="dialog-purse">{short}和你一起打得越多，送的礼越合心意，好感越高（30 / 60 / 100 时会跟你说心里话）</div>
    </div>
  );
}

/** someone else online (net/world.ts): greet them, befriend them, whisper, invite them into your 江湖 */
function PlayerDialog({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const box = useNumberKeys();
  const f = sim.fighters[sim.dialog], id = (f as any).other as string;
  const friend = world.friends.some((x) => x.id === id);
  const bot = world.players.find((p) => p.i === id)?.bot;
  return (
    <div className="dialog talk-in" ref={box}>
      <div className="dialog-name">
        {f.name}
        <span className="dialog-act"> · {f.level} 级 · {friend ? '你的好友' : '江湖中人'}</span>
      </div>
      <div className="dialog-body">{friend ? '老朋友，又碰上了。' : '萍水相逢，抱拳为礼。'}</div>
      <div className="dialog-btns numbered">
        <button className="hot" onClick={() => (chat('near', `向${f.name}抱拳：幸会！`), onClose())}>
          抱拳问好
        </button>
        {!bot && !friend && <button onClick={() => (addFriend(id), onClose())}>加为好友</button>}
        <button onClick={() => (window.dispatchEvent(new CustomEvent('tq-whisper', { detail: f.name })), onClose())}>私聊</button>
        {!bot && <button onClick={() => (invite(sim, id), onClose())}>邀请组队</button>}
        <button onClick={onClose}>离开 (F)</button>
      </div>
    </div>
  );
}

export function Dialog({ sim, onClose, onChange }: { sim: Sim; onClose: () => void; onChange: () => void }) {
  const f = sim.fighters[sim.dialog];
  if (f && (f as any).ghost) return <PlayerDialog sim={sim} onClose={onClose} />;
  if (f && (f as any).comp) return <CompDialog sim={sim} onClose={onClose} onChange={onChange} />;
  return <VillageDialog key={sim.dialog} sim={sim} onClose={onClose} onChange={onChange} />;
}

function VillageDialog({ sim, onClose, onChange }: { sim: Sim; onClose: () => void; onChange: () => void }) {
  const f = sim.fighters[sim.dialog];
  const role = (f as any)?.role as 'elder' | 'doctor' | 'teller' | undefined;
  const npc = NPCS.find((n) => n.role === role);
  const [line] = useState(() => TELLER_LINES[Math.floor(Math.random() * TELLER_LINES.length)]);
  const folk = f && (f as any).folk !== undefined ? ALL_FOLK[(f as any).folk] : null;
  const [say, setSay] = useState<string | null>(null);
  const [turn, setTurn] = useState(0);
  const box = useNumberKeys();
  const Q = sim.progress.quest;
  const q = QUESTS[Q.idx];
  if (f && folk) {
    const want = wantOf(sim, folk.name);
    // 声望: in the four lands the folk greet you by your standing there
    const land = regionAt(f.pos[0], f.pos[2]);
    const greet = land ? repGreeting(sim.progress, land) : null;
    const said = say ?? want?.ask ?? greet ?? folk.lines[0];
    const news = Q.idx > FERRY_STORY_END ? VILLAGE_NEWS[folk.name] : undefined;
    const nextLine = () => {
      const next = want && !say ? 0 : (turn + 1) % folk.lines.length;
      setTurn(next);
      setSay(folk.lines[next]);
    };
    const acts = actionsFor(sim, folk.name, () => onChange(), () => {
      sim.dialog = -1;
      onChange();
    });
    const act = (f as any).plan?.act;
    return (
      <div className="dialog talk-in" ref={box} key={f.id}>
        <div className="dialog-name">
          {folk.name}
          {act && <span className="dialog-act"> · {act}</span>}
        </div>
        <div className="dialog-body" key={said}>{said}</div>
        <div className="dialog-btns numbered">
          <button onClick={nextLine}>
            闲聊
          </button>
          {news && <button onClick={() => setSay(news)}>打听渡口</button>}
          {folk.heal && (
            <button
              onClick={() => {
                sim.healFull();
                onChange();
              }}
            >
              {folk.heal}
            </button>
          )}
          {acts.map((a, i) => (
            <button key={i} className={a.hot ? 'hot' : ''} disabled={a.off} onClick={a.go}>
              {a.label}
            </button>
          ))}
          <button onClick={onClose}>离开 (F)</button>
        </div>
        <div className="dialog-purse">铜钱 {purse(sim.progress)} 文</div>
      </div>
    );
  }
  if (!f || !npc) return null;
  const mine = q && q.giver === role;
  let body = npc.greet;
  const buttons: { label: string; go: () => void }[] = [];
  if (mine && Q.state === 'offered') {
    body = q.intro;
    buttons.push({ label: `接受任务：${q.title}`, go: () => {
      sim.acceptQuest();
      if (q.auto && q.goal.type === 'talk' && q.goal.npc === role) sim.talk(role);
    } });
  } else if (mine && Q.state === 'active') body = `${q.intro}\n\n（任务进行中）`;
  else if (mine && Q.state === 'ready') {
    body = q.done;
    buttons.push({ label: `交付任务（经验 +${q.xp}）`, go: () => sim.turnInQuest() });
  } else if (!q && role === 'elder') body = '粮都入仓了，领粮的册子就挂在祠堂。今晚戏台开锣，记得给更夫和阿四留个位子。';
  if (role === 'doctor') {
    if (Q.state === 'ready' && q?.goal.type === 'talk' && q.goal.npc === 'doctor')
      body =
        q.title === '玉佩'
          ? '你看这本旧医书，这一页画的就是它：天阙守阙人的信物。\n守阙人一家，二十年前那一夜全死了，只有一个婴儿下落不明。\n……石伯捡到你，也是那年冬天。'
          : '石伯让你来的？这些伤药你带着。\n你这块玉佩……我好像在哪本旧医书里见过。等我翻翻。\n以后受了伤就来，我给你治。';
    buttons.push({ label: '请慧明治伤（回满生命和内力）', go: () => sim.healFull() });
    buttons.push({ label: VILLAGE_GAMES.herbs.name, go: () => {
      sim.dialog = -1;
      sim.game = { kind: 'village-play', village: 'herbs' };
    } });
  }
  if (role === 'teller')
    body =
      q?.goal.type === 'talk' && q.goal.npc === 'teller'
        ? '石伯让你来听天阙的事？好，听着。\n\n' + TELLER_LINES.slice(0, 3).join('\n\n') + '\n\n雷彪那封信上的印？那是天阙的金印。可盖印的人，不该还活着。'
        : line;
  const storyTalk = q?.goal.type === 'talk' && q.goal.npc === role;
  if (!mine && !storyTalk) {
    const lines = VILLAGE_LEADERS[npc.role];
    body = say ?? body;
    buttons.push({ label: '闲聊', go: () => {
      setSay(lines[turn % lines.length]);
      setTurn(turn + 1);
    } });
  }
  if (role === 'elder') {
    const recipient = letterRecipient(sim);
    if (recipient) buttons.push({ label: '查看送信差事', go: () => sim.toast(`这封信要送给${recipient}。`) });
    else if (sim.progress.done?.['village-letter-delivered'] !== sim.clock.day) {
      buttons.push({ label: '接村里送信差事', go: () => takeVillageLetter(sim) });
    }
  }
  return (
    <div className="dialog talk-in" ref={box}>
      <div className="dialog-name">{npc.name}</div>
      <div className="dialog-body">{body}</div>
      <div className="dialog-btns numbered">
        {buttons.map((b) => (
          <button
            key={b.label}
            onClick={() => {
              b.go();
              onChange();
            }}
          >
            {b.label}
          </button>
        ))}
        <button onClick={onClose}>离开 (F)</button>
      </div>
    </div>
  );
}

/** a chapter's opening card is due: its first quest is up and the card hasn't been shown */
export function chapterDue(sim: Sim) {
  if ((globalThis as any).__T2_NOCARD) return false; // headless tests
  const P = sim.progress;
  const q = QUESTS[P.quest.idx];
  return !!q?.chapter && !sim.note && (P.quest.state === 'offered' || (!!q.direct && P.quest.state === 'active')) && P.chapterSeen !== P.quest.idx;
}
/** the chapter card: its name, then the narration line by line */
export function ChapterCard({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const P = sim.progress;
  const q = QUESTS[P.quest.idx];
  if (!q?.chapter) return null;
  const close = () => {
    P.chapterSeen = P.quest.idx;
    save(P);
    onClose();
  };
  return (
    <div className="chapter" onClick={close}>
      <div className="chapter-name">{q.chapter.name}</div>
      <div className="chapter-text">
        {q.chapter.text.split('\n').map((l, i) => (
          <p key={i} style={{ animationDelay: `${0.6 + i * 1.1}s` }}>
            {l}
          </p>
        ))}
      </div>
      <button className="chapter-go" style={{ animationDelay: `${0.8 + q.chapter.text.split('\n').length * 1.1}s` }}>
        继续
      </button>
    </div>
  );
}

/** a story beat that just happened out in the world (an auto quest handed itself in): its words, then 继续 */
export function NoteCard({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const n = sim.note;
  if (!n) return null;
  const close = () => {
    sim.note = sim.noteQ.shift() ?? null;
    onClose();
  };
  const lines = n.text.split('\n');
  return (
    <div className="chapter note" onClick={close}>
      <div className="chapter-name">{n.title}</div>
      <div className="chapter-text">
        {lines.map((l, i) => (
          <p key={i} style={{ animationDelay: `${0.3 + i * 0.8}s` }}>
            {l}
          </p>
        ))}
      </div>
      <button className="chapter-go" style={{ animationDelay: `${0.5 + lines.length * 0.8}s` }}>
        继续
      </button>
    </div>
  );
}
