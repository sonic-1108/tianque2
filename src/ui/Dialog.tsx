import { coast,tideEndings,tideGiants } from '../game/tideData';
import { tideStage,tideAction,tideHint } from '../game/tideStory';
import {speakRoyal,voicesOn,saveSpeech} from '../audio/royalSpeech';
import {audience,kings,sign} from '../game/celestials';
import {answer,riddle,sayings,bullLines} from '../game/royalVisit';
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
import { sagaActions } from '../game/sagas';
import { BUYERS, ITEMS, SHOPS, bag, buy, deliverVillageLetter, done, fillFishOrder, fishOrder, give, letterRecipient, nextCase, priceOf, purse, sell, startSpar, takeVillageLetter, wantOf } from '../game/play';
import { SNOW_CLOTHIER, WARD_SHOPS } from '../game/wardrobe';
import { VILLAGE_GAMES } from '../game/villagePlay';
import { teaReady } from '../game/snowTea';
import type { Sim as SimT } from '../game/sim';
import { addFriend, chat, invite, world } from '../net/world';
import { FV_TIERS, fvOf, fvTier, shortName } from '../game/folkFavor';
import { askRumor, chatPool, chatted, dirWord, farWord, giftable, greeting, setWay, tasteOf, wayList, giveGift } from '../game/folk';
import { acceptErrand, doStep, laterOf, offersOf, stepLack, stepOf, stepsAt, linesAfter, type Errand } from '../game/errands';
import { QUAN_STAKE, STORY_COST, giveTqPages, storyReady, tellStory, tqPages } from '../game/furnish';
import { Pic, facePic, itemPic } from './Codex';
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
function actionsFor(sim: SimT, name: string, changed: () => void, startGame: () => void, seller?: string) {
  const out: { label: string; icon?: string; go: () => void; hot?: boolean; off?: boolean }[] = [];
  const P = sim.progress, B = bag(P), D = done(P), c = sim.clock;
  for (const action of snowRouteActions(sim, name)) {
    out.push({ label: action.label, hot: true, go: () => (action.act(), changed()) });
  }
  // 江湖传 (sagas.ts): a story this one offers, or the word they're waiting for
  for (const action of sagaActions(sim, name)) out.push({ label: action.label, hot: true, go: () => (action.act(), changed()) });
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
    out.push({ label: `买${it.name} · ${priceOf(sim, id, seller)}文${lock}`, icon: itemPic(id), go: () => (buy(sim, id, seller), changed()), off: (it.kind === 'tool' && (B[id] ?? 0) > 0) || !!lock });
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

function AudienceDialog({sim,i,onClose}:{sim:Sim;i:number;onClose:()=>void}){
 const box=useNumberKeys();
 const [ms,setMs]=useState(Date.now),[line,setLine]=useState(0),[quiz,setQuiz]=useState(false),[reply,setReply]=useState('');
 useEffect(()=>{const id=setInterval(()=>setMs(Date.now()),500);return()=>clearInterval(id)},[]);
 const [lines]=useState(()=>i===1?bullLines(ms):sayings[i]);
 useEffect(()=>{if(i===1)sim.bullLineAt=Date.now()},[sim,i,line,quiz,reply]);
 const a=audience(ms),q=riddle(i,a.day),available=a.present[i]&&(i!==0||a.awake);
 const won=(sim.progress.done?.['royalVisit'+i]??-1)>=a.day;
 const [voiced,setVoiced]=useState(voicesOn),[caption,setCaption]=useState('');
 const cue=quiz?(reply?-1:2):reply?(won?3:-1):line;
 useEffect(()=>{
   if(available&&voiced&&cue>=0)return speakRoyal(i,cue,setCaption);
 },[available,voiced,i,cue]);

 return <div className="dialog talk-in" ref={box}>
 <div className="dialog-name">{kings[i].name}　·　{i===1?'巡山中 · 可传音作答':sign(i,ms)+'（北京时间）'}</div>
 {caption&&<div style={{color:'#ffdb93',fontSize:15,marginBottom:6}}>「{caption}」</div>}
 <div className="dialog-body">{!available?(!i&&a.present[i]?'红袍随呼吸轻轻起伏。石座旁刻着「每逢整点赴战，一刻归来。每晚八时一刻至九时会客」。':'一道流光掠过，座上已空。'):quiz?q.question+'　'+reply:reply||lines[line]}</div>
 <div className="dialog-btns numbered">
 {available&&(quiz?q.answers.map((v,n)=><button key={v} onClick={()=>{setReply(answer(sim,i,n));if(n===q.correct)setQuiz(false)}}>{v}</button>):<>
 <button onClick={()=>{setLine((line+1)%lines.length);setReply('')}}>闲谈</button>
 {!won&&<button className="hot" onClick={()=>{setReply('');setQuiz(true)}}>应答今日一问</button>}</>)}
 <button aria-pressed={voiced} onClick={()=>{saveSpeech(!voiced);setVoiced(!voiced)}}>配音{voiced?'开':'关'}</button>
 <button onClick={onClose}>告辞 (F)</button>
 </div></div>;
}

function TideDialog({sim,index,onClose}:{sim:Sim;index:number;onClose:()=>void}){
 const box=useNumberKeys(),i=Math.floor(index/2),site=coast[i],stage=tideStage(sim);
 const witness=index%2===1,step=stage-i*4,ended=stage===12;
 const hint=tideHint(sim,i);
 const final=ended?tideEndings[(sim.progress.done?.tideEnding??1)-1]:null;
 const body=sim.netGuest?site.clue:witness?(final&&i===2?final[2]:site.clue):
   step<0?'海上来的人，你还缺一件信物。'+hint:
   step===0?site.account:step===1?site.clue:step===2?tideGiants[site.key].intro:
   step===3?site.answer:site.aftermath;
 const go=(choice=0)=>{if(tideAction(sim,i,choice))onClose()};
 const canReplay=ended&&sim.tide.replay<0&&sim.giantFight<0;
 return <div className="dialog talk-in" ref={box}>
   <div className="dialog-name">{witness?site.witness:site.keeper}　·　三更还潮 第{['一','二','三'][i]}章</div>
   <div className="dialog-body">{body}</div>
   {!witness&&step===1&&<p style={{color:'#ffe394'}}>{hint}</p>}
   <div className="dialog-btns numbered">
    {!witness&&!sim.netGuest&&(canReplay?<button onClick={()=>go()}>重战 · {tideGiants[site.key].name}</button>:
      step===0?<button className="hot" onClick={()=>go()}>{['替你点灯','追上蓝火','解开钟阵'][i]}</button>:
      step===3&&i===2?tideEndings.map(([label,title],j)=><button key={title} onClick={()=>go(j)}>{label} · 得「{title}」</button>):
      step===3?<button className="hot" onClick={()=>go()}>收下信物 · 下一站{coast[i+1].name}</button>:null)}
    <button onClick={onClose}>告辞 (F)</button>
   </div>
 </div>
}

export function Dialog({ sim, onClose, onChange }: { sim: Sim; onClose: () => void; onChange: () => void }) {
  const f = sim.fighters[sim.dialog];
  const tide=sim.tide.people.indexOf(sim.dialog);
  if(tide>=0)return <TideDialog sim={sim} index={tide} onClose={onClose}/>;
  const king=sim.kingIds.indexOf(sim.dialog);
  if (king>=0) return <AudienceDialog key={king} sim={sim} i={king} onClose={onClose}/>;
  if (f && (f as any).ghost) return <PlayerDialog sim={sim} onClose={onClose} />;
  if (f && (f as any).comp) return <CompDialog sim={sim} onClose={onClose} onChange={onChange} />;
  return <VillageDialog key={sim.dialog} sim={sim} onClose={onClose} onChange={onChange} />;
}

/** the favour line under a folk's name: the tier and five hearts */
function Hearts({ sim, name }: { sim: Sim; name: string }) {
  const f = fvOf(sim.progress, name), t = fvTier(sim.progress, name);
  const n = Math.round(f / 20);
  return (
    <span className={`dialog-fv tier${t}`} title={`好感 ${Math.round(f)} / 100`}>
      {FV_TIERS[t].name} {'♥'.repeat(n)}
      {'♡'.repeat(5 - n)}
    </span>
  );
}

/** the extra things one can do with a folk beyond buying: 求签, 听书, 划拳, the 《天阙志》 pages */
function moreFor(sim: SimT, name: string, setSay: (t: string) => void, startGame: () => void) {
  const out: { label: string; go: () => void; hot?: boolean; off?: boolean }[] = [];
  const D = done(sim.progress), c = sim.clock;
  if (name === '庙中老僧 · 解签') {
    out.push({ label: D.lot === c.day ? '求签（今天求过了）' : '求一支签', off: D.lot === c.day, hot: D.lot !== c.day, go: () => setSay(drawLot(sim)) });
  }
  if (/说书先生 · 铁嘴张|说书人 · 张铁嘴/.test(name)) {
    const ok = storyReady(sim);
    out.push({ label: ok ? `听书 · ${STORY_COST}文（说的是你的事）` : '听书（下一场还没开）', hot: ok, off: !ok || purse(sim.progress) < STORY_COST, go: () => {
      const st = tellStory(sim, name);
      if (st) {
        sim.game = { kind: 'story', ...st };
        startGame();
      }
    } });
  }
  if (['醉汉', '酒客', '镖师 · 雷五', '武生 · 燕七'].includes(name)) {
    out.push({ label: `划拳 · ${QUAN_STAKE}文一局`, off: purse(sim.progress) < QUAN_STAKE, go: () => {
      sim.game = { kind: 'quan', who: name };
      startGame();
    } });
  }
  if (name === '书摊 · 老夫子' && !D.tqzhi) {
    const n = tqPages(sim);
    if (n > 0) out.push({ label: n >= 3 ? '把三页《天阙志》残页给老夫子' : `《天阙志》残页（找到 ${n} / 3）`, hot: n >= 3, off: n < 3, go: () => giveTqPages(sim) });
  }
  return out;
}
const LOTS = [
  ['上上签', '「云开月出照山河，归人自有归处。」', 'bless'],
  ['上签', '「剑断犹可续，人散亦能聚。」', 'haste'],
  ['中签', '「雪线之下，路在脚下，莫问前程。」', ''],
  ['中签', '「七星不齐，钟声未鸣，且待。」', ''],
  ['下签', '「锋芒太露，必有折损，宜守不宜攻。」', 'plaster'],
  ['上上签', '「钟鸣天阙，万里同闻。」', 'bless'],
] as const;
function drawLot(sim: SimT) {
  const P = sim.progress, D = done(P), B = bag(P);
  if (D.lot === sim.clock.day) return '今天已经求过了。一天一支，求多了就不灵了。';
  D.lot = sim.clock.day;
  const [rank, text, eff] = LOTS[Math.floor(Math.random() * LOTS.length)];
  let after = '';
  if (eff === 'bless') {
    D.incense = sim.clock.day;
    after = '老僧点点头：“好签。今天出门，财气跟着你。”（今天得的铜钱多一成半）';
  } else if (eff === 'haste') {
    B.haste = (B.haste ?? 0) + 1;
    after = '老僧从签筒底下摸出一张神行符：“这签主走，你拿着。”';
  } else if (eff === 'plaster') {
    B.plaster = (B.plaster ?? 0) + 1;
    after = '老僧叹口气，塞给你一帖金疮药：“下签不是坏事，是提醒。带着，有备无患。”';
  } else after = '老僧说：“中签最好。不上不下，自己走。”';
  save(P);
  return `你摇出一支${rank}：${text}\n\n${after}`;
}

/** a folk: talk, ask round (打听), the way (问路), a gift, their errands, and what they sell or play */
function FolkDialog({ sim, onClose, onChange }: { sim: Sim; onClose: () => void; onChange: () => void }) {
  const f = sim.fighters[sim.dialog];
  const folk = ALL_FOLK[(f as any).folk];
  const [say, setSay] = useState<string | null>(null);
  const [turn, setTurn] = useState(-1);
  const [menu, setMenu] = useState<'main' | 'gift' | 'way' | 'offer'>('main');
  const [offer, setOffer] = useState<Errand | null>(null);
  const [, bump] = useState(0);
  const box = useNumberKeys();
  const Q = sim.progress.quest;
  const name = folk.name, short = shortName(name);
  const refresh = () => {
    bump((k) => k + 1);
    onChange();
  };
  const want = wantOf(sim, name);
  // 声望: in the four lands, folk who don't know you yet greet you by your standing there
  const land = regionAt(f.pos[0], f.pos[2]);
  const repSay = land && fvTier(sim.progress, name) === 0 ? repGreeting(sim.progress, land) : null;
  const after = linesAfter(sim, folk);
  const [first] = useState(() => want?.ask ?? after[0] ?? repSay ?? greeting(sim, folk));
  const said = say ?? first;
  const news = Q.idx > FERRY_STORY_END ? VILLAGE_NEWS[name] : undefined;
  const pool = chatPool(sim, folk, after);
  const chat = () => {
    const k = (turn + 1) % pool.length;
    setTurn(k);
    setSay(pool[k]);
    chatted(sim, name);
    refresh();
  };
  const acts = actionsFor(sim, name, refresh, () => {
    sim.dialog = -1;
    onChange();
  }, name);
  const more = moreFor(sim, name, (t) => (setSay(t), refresh()), () => {
    sim.dialog = -1;
    onChange();
  });
  const steps = stepsAt(sim, name), offers = offersOf(sim, name), later = laterOf(sim, name);
  const act = (f as any).plan?.act;
  const t = tasteOf(folk), tier = fvTier(sim.progress, name);
  const gifts = giftable(sim);

  let buttons: { label: string; go: () => void; hot?: boolean; off?: boolean; icon?: string }[] = [];
  if (menu === 'gift') {
    buttons = gifts.map((g) => ({ label: `${ITEMS[g.id].name}（${g.n}）${tier >= 1 && t.like.includes(g.id) ? ' ♥' : ''}`, icon: itemPic(g.id), hot: tier >= 1 && t.like.includes(g.id), go: () => {
      setSay(giveGift(sim, folk, g.id) || '……');
      setMenu('main');
      refresh();
    } }));
    buttons.push({ label: '算了', go: () => setMenu('main') });
  } else if (menu === 'way') {
    buttons = wayList(sim, folk).map((w) => ({ label: w.label, go: () => {
      setWay(sim, w);
      const p = sim.player.pos;
      setSay(`${w.label}？往${dirWord(w.x - p[0], w.z - p[2])}走，${farWord(Math.hypot(w.x - p[0], w.z - p[2]))}就到。\n\n（小地图边上的青色箭头给你指着，大地图上也标了。）`);
      setMenu('main');
      refresh();
    } }));
    buttons.push({ label: '不问了', go: () => setMenu('main') });
  } else if (menu === 'offer' && offer) {
    buttons = [
      { label: `应下「${offer.title}」`, hot: true, go: () => {
        const why = acceptErrand(sim, offer);
        setSay(why || `太好了！${offer.steps[0].hint}。`);
        setMenu('main');
        refresh();
      } },
      { label: '改天吧', go: () => (setMenu('main'), setSay('那……你得空了再来。')) },
    ];
  } else {
    for (const e of steps) {
      const st = stepOf(sim, e)!;
      const lack = stepLack(sim, st);
      buttons.push({ label: `${st.btn ?? e.title}${lack ? `（还差${lack}）` : ''}`, hot: !lack, go: () => {
        setSay(doStep(sim, e));
        refresh();
      } });
    }
    for (const e of offers) buttons.push({ label: `人情 · ${e.title}`, hot: true, go: () => {
      setOffer(e);
      setSay(e.ask);
      setMenu('offer');
    } });
    buttons.push({ label: '闲聊', go: chat });
    buttons.push({ label: tier >= 1 ? '打听消息' : '打听消息 · 5文', go: () => (setSay(askRumor(sim, folk)), refresh()) });
    buttons.push({ label: '问路', go: () => setMenu('way') });
    if (gifts.length) buttons.push({ label: '送礼', go: () => setMenu('gift') });
    if (news) buttons.push({ label: '打听渡口', go: () => setSay(news) });
    if (folk.heal) buttons.push({ label: folk.heal, go: () => (sim.healFull(), refresh()) });
    buttons.push(...more, ...acts);
  }
  const likes = tier >= 1 ? t.like.slice(0, 3).map((id) => ITEMS[id]?.name).filter(Boolean).join('、') : '';
  return (
    <div className="dialog talk-in has-face" ref={box} key={f.id}>
      <div className="dialog-face">
        <Pic src={facePic(folk.model)} name={name} />
      </div>
      <div className="dialog-name">
        {name}
        {act && <span className="dialog-act"> · {act}</span>}
        <Hearts sim={sim} name={name} />
      </div>
      <div className="dialog-body" key={said}>
        {said}
      </div>
      <div className="dialog-btns numbered">
        {buttons.map((a, i) => (
          <button key={i} className={(a.hot ? 'hot' : '') + (a.icon ? ' with-ico' : '')} disabled={a.off} onClick={a.go}>
            {a.icon && <Pic src={a.icon} name={a.label} small />}
            {a.label}
          </button>
        ))}
        <button onClick={onClose}>离开 (F)</button>
      </div>
      <div className="dialog-purse">
        铜钱 {purse(sim.progress)} 文{likes ? ` · ${short}喜欢${likes}` : ' · 常来聊聊、送对了礼，就熟了'}
        {later && ` · 和${short}再熟一些，${short}有事想托你`}
      </div>
    </div>
  );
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
  if (f && folk) return <FolkDialog sim={sim} onClose={onClose} onChange={onChange} />;
  if (!f || !npc) return null;
  const mine = q && q.giver === role;
  let body = npc.greet;
  const buttons: { label: string; go: () => void; hot?: boolean }[] = [];
  // 人情事 that come to the village's three (石伯, 慧明, the storyteller)
  for (const e of stepsAt(sim, npc.name)) {
    const st = stepOf(sim, e)!;
    const lack = stepLack(sim, st);
    buttons.push({ label: `${st.btn ?? e.title}${lack ? `（还差${lack}）` : ''}`, hot: !lack, go: () => setSay(doStep(sim, e)) });
  }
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
  if (role === 'teller') {
    body =
      q?.goal.type === 'talk' && q.goal.npc === 'teller'
        ? '石伯让你来听天阙的事？好，听着。\n\n' + TELLER_LINES.slice(0, 3).join('\n\n') + '\n\n雷彪那封信上的印？那是天阙的金印。可盖印的人，不该还活着。'
        : line;
    const ok = storyReady(sim);
    buttons.push({ label: ok ? `听书 · ${STORY_COST}文（说的是你的事）` : '听书（下一场还没开）', hot: ok, go: () => {
      const st = tellStory(sim, npc.name);
      if (st) {
        sim.dialog = -1;
        sim.game = { kind: 'story', ...st };
      } else sim.toast(ok ? `听书要 ${STORY_COST} 文茶钱` : '说书先生喝口茶歇着呢，过几个时辰再来。');
    } });
  }
  const storyTalk = q?.goal.type === 'talk' && q.goal.npc === role;
  if (!mine && !storyTalk) {
    const lines = VILLAGE_LEADERS[npc.role];
    body = say ?? body;
    buttons.push({ label: '闲聊', go: () => {
      setSay(lines[turn % lines.length]);
      setTurn(turn + 1);
    } });
  } else if (say) body = say;
  if (role === 'elder') {
    const recipient = letterRecipient(sim);
    if (recipient) buttons.push({ label: '查看送信差事', go: () => sim.toast(`这封信要送给${recipient}。`) });
    else if (sim.progress.done?.['village-letter-delivered'] !== sim.clock.day) {
      buttons.push({ label: '接村里送信差事', go: () => takeVillageLetter(sim) });
    }
  }
  return (
    <div className="dialog talk-in has-face" ref={box}>
      <div className="dialog-face">
        <Pic src={facePic(npc.model)} name={npc.name} />
      </div>
      <div className="dialog-name">{npc.name}</div>
      <div className="dialog-body">{body}</div>
      <div className="dialog-btns numbered">
        {buttons.map((b) => (
          <button
            key={b.label}
            className={b.hot ? 'hot' : ''}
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
    <div className={'chapter note' + (n.grand ? ' grand' : '')} onClick={close}>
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
