import { Glyph } from './DuoArt';
import { coast } from '../game/tideData';
import { tideStage } from '../game/tideStory';
// The little games and panels of 玩法 (game/play.ts): the notice board, the bag, fishing, lantern riddles, the
// imperial exam, the cases at the drum, the morning court, dice and pot throwing. Space or F plays; Esc leaves.
import { duelNext, lampsLit, startDuel, startMirror, startRun } from '../game/hansi';
import { BRANCHES, MAX_NODES, NEED, nodesIn, tierOf, type BossMemo } from '../game/bossmind';
import { rep, REP_LANDS, REP_OFF, REP_TIERS, repNext, repTier } from '../game/rep';
import { REGION_NAME } from '../game/outer';
import { BOOK_NAME, BOOK_PAY, bookCount, bookList, ex, EXPLORE_PAY, explored, known, ZONE_NAME, type BookKind } from '../game/explore';
import { breed, bondOf, chooseMount, curBreed, HOOVES, mt, SADDLES } from '../game/mounts';
import { Online } from './Online';
import { Chore, Cook, PeopleBook, Quan, Story } from './Folk';
import { Pic, PicBook, bodyPic, itemPic } from './Codex';
import { folkByName } from '../game/folk';
import { Dive, Gudou } from './LandGames';
import { LunhuiPick } from './Lunhui';
import { VillagePlay } from './VillagePlay';
import { VILLAGE_GAMES, type VillageGame } from '../game/villagePlay';
import { SnowFair } from './SnowFair';
import { Party } from './Party';
import { Atlas, Seal } from './Atlas';
import { SteleBoard } from './Endgame';
import { bullPatrol } from '../game/bullPatrol';
import { arena } from '../game/celestials';
import { GATES, lit, travel } from '../game/gates';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Sim } from '../game/sim';
import { CASES, EXAM, RIDDLES, WANTS, type Quiz } from '../game/economy';
import {
  ITEMS, bag, caseDone, catchFish, debateDone, debateToday, diceRoll, done, examDone, fishNow, landFish, purse, riddleDone, titles, touhuDone, usable, use,
} from '../game/play';
import { RIVALS, SLOTS, SLOT_NAME, equipped, gearById, gearName, gearOf, owned, wear, type Slot } from '../game/jianghu';
import { MATS } from '../game/mats';
import { GARMENTS, PERK_TEXT, SLOTS as WSLOTS, SNOW_CLOTHIER, buyGarment, clothingStock, snowClothingStock, garment, hidden, owns, ward, wear as dress, type Slot as WSlot } from '../game/wardrobe';
import { save } from '../game/progress';
import { roadPoint } from '../game/layout';
import { FIRE_CHOICES, finishTea, heatTea, teaRecipe } from '../game/snowTea';
/** which way out of the village a road runs (north is -z, as on the map) */
const roadDir = (k: number) => {
  const [x, z] = roadPoint(k, 250);
  const a = ((Math.atan2(-z, x) * 180) / Math.PI + 360 + 22.5) % 360;
  return ['东', '东北', '北', '西北', '西', '西南', '南', '东南'][Math.floor(a / 45)];
};

const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
/** Space / F as the one button */
function usePress(fn: (down: boolean) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const d = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'KeyF') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        ref.current(true);
      }
    };
    const u = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyF') ref.current(false);
    };
    window.addEventListener('keydown', d, true);
    window.addEventListener('keyup', u, true);
    return () => {
      window.removeEventListener('keydown', d, true);
      window.removeEventListener('keyup', u, true);
    };
  }, []);
}
function useLoop(fn: (dt: number) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let last = performance.now(), id = 0;
    const tick = (t: number) => {
      ref.current(Math.min(0.05, (t - last) / 1000));
      last = t;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);
}

function Frame({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="game-wrap">
      <div className="game-box">
        <div className="game-title">{title}</div>
        {children}
        <button className="game-close" onClick={onClose}>
          离开 (Esc)
        </button>
      </div>
    </div>
  );
}

export function Games({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const g = sim.game;
  if (!g) return null;
  const close = () => {
    sim.game = null;
    onClose();
  };
  switch (g.kind) {
    case 'hansi':
      return <HansiPanel sim={sim} onClose={close} />;
    case 'lunhui':
      return <LunhuiPick sim={sim} onClose={close} />;
    case 'board':
      return <Board sim={sim} court={g.court} onClose={close} />;
    case 'bag':
      return <Bag sim={sim} onClose={close} />;
    case 'codex':
      return <Codex sim={sim} onClose={close} />;
    case 'gudou':
      return <Gudou sim={sim} onClose={close} />;
    case 'dive':
      return <Dive sim={sim} onClose={close} />;
    case 'forge':
      return <Atlas sim={sim} make onClose={close} />;
    case 'gear':
    case 'atlas':
      return <Atlas sim={sim} make={!!g.make} onClose={close} />;
    case 'ward':
      return <Wardrobe sim={sim} shop={g.shop} onClose={close} />;
    case 'fish':
      return <Fishing sim={sim} onClose={close} />;
    case 'village-play': {
      const game = g.village as VillageGame;
      return <Frame title={VILLAGE_GAMES[game].name} onClose={close}><VillagePlay sim={sim} game={game} /></Frame>;
    }
    case 'snow-fair':
      return <Frame title="雪岭百戏" onClose={close}><SnowFair sim={sim} /></Frame>;
    case 'snow-tea':
      return <SnowTea sim={sim} onClose={close} />;
    case 'riddle':
      return <QuizGame sim={sim} title="猜灯谜" pool={RIDDLES} n={5} onDone={(r) => riddleDone(sim, r)} result={(r) => `猜中 ${r} / 5 个`} onClose={close} />;
    case 'exam':
      return <QuizGame sim={sim} title="科举 · 礼部试" pool={EXAM} n={6} onDone={(r) => examDone(sim, r)} result={(r) => `答对 ${r} / 6 题`} onClose={close} />;
    case 'case':
      return <CaseGame sim={sim} idx={g.idx} onClose={close} />;
    case 'debate':
      return <Debate sim={sim} onClose={close} />;
    case 'dice':
      return <Dice sim={sim} onClose={close} />;
    case 'touhu':
      return <Touhu sim={sim} onClose={close} />;
    case 'gates':
      return <GateList sim={sim} from={g.from} onClose={close} />;
    case 'stele':
      return <SteleBoard sim={sim} onClose={close} />;
    case 'online':
      return <Online sim={sim} onClose={close} />;
    case 'party':
      return <Party sim={sim} onClose={close} />;
    case 'cook':
      return <Cook sim={sim} onClose={close} />;
    case 'chore':
      return <Chore sim={sim} chore={g.chore} onClose={close} />;
    case 'quan':
      return <Quan sim={sim} who={g.who} onClose={close} />;
    case 'story':
      return <Story title={g.title} lines={g.lines} onClose={close} />;
  }
  return null;
}

function SnowTea({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [day] = useState(() => sim.clock.day);
  const recipe = teaRecipe(day);
  const [run, setRun] = useState({ temp: recipe.start, results: [] as boolean[], cups: 0 });
  const step = recipe.steps[run.results.length];
  const score = run.results.filter(Boolean).length;
  const choose = (heat: number) => {
    if (!step) return;
    const { temp, good } = heatTea(run.temp, heat, step);
    const results = [...run.results, good];
    const cups = results.length === recipe.steps.length ? finishTea(sim, day, score + Number(good)) : 0;
    setRun({ temp, results, cups });
  };
  return (
    <Frame title={`火塘煎茶 · ${recipe.name}`} onClose={onClose}>
      <p className="game-note">每段选一次火候，把壶温调进茶方的范围。三段全准得三碗姜汤；调准两段得一碗。</p>
      <div className="snow-tea">
        <div className="snow-tea-heat"><span>现在的壶温</span><strong>{run.temp}°</strong><meter min={0} max={100} value={run.temp} aria-label="壶温" /></div>
        <ol className="snow-tea-steps">
          {recipe.steps.map(({ name, min, max }, i) => (
            <li key={name} className={i === run.results.length ? 'current' : ''}>
              <span>{name}</span><b>{min}–{max}°</b>
              {i < run.results.length && <small>{run.results[i] ? '火候正好' : '火候偏了'}</small>}
            </li>
          ))}
        </ol>
        {step ? (
          <div className="snow-tea-controls">{FIRE_CHOICES.map(({ label, heat }) => (
            <button type="button" key={label} onClick={() => choose(heat)}>{label}<small>{heat > 0 ? '+' : '−'}{Math.abs(heat)}°</small></button>
          ))}</div>
        ) : (
          <div className="snow-tea-result" role="status">
            <strong>{run.cups ? `姜汤 ×${run.cups} 已放进包袱` : score < 2 ? '这壶的火候偏了，可以再试。' : '这一批没能领茶，明天再来。'}</strong>
            {!run.cups && score < 2 && <button type="button" onClick={() => setRun({ temp: recipe.start, results: [], cups: 0 })}>重新煎一壶</button>}
          </div>
        )}
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 传送阵
function GateList({ sim, from, onClose }: { sim: Sim; from: string; onClose: () => void }) {
  const [filter, select] = useState('全部');
  const here = GATES.find((g) => g.id === from);
  const [bull, setBull] = useState(() => bullPatrol());
  useEffect(() => {
    const timer = setInterval(() => setBull(bullPatrol()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [msg, setMsg] = useState('');
  if (here && !lit(sim, here)) {
    return (
      <Frame title={`传送阵 · ${here.name}`} onClose={onClose}>
        <p className="game-note">阵纹黯淡。走近些，它就会亮起来。</p>
      </Frame>
    );
  }
  const stop = coast[Math.floor(tideStage(sim)/4)];
  const n = GATES.filter((g) => lit(sim, g)).length;
  const places = GATES.filter(g => filter === '全部' || (filter === '景点' ? g.area === '景点' : lit(sim,g) === (filter === '已亮')));
  return (
    <Frame title={`传送阵 · ${here?.name ?? ''}`} onClose={onClose}>
      <div className="gate-chart">
        <Glyph i={1} />
        <div><b>三更还潮</b>　{sim.netGuest ? '随房主同行' : stop ? stop.name+' · 找'+stop.keeper : '已通关 · 三地可重战'}
          <details><summary>沿途奇遇与传送规则</summary>
            灯鳐湾 → 白骨潮汐 → 归潮天阙<br/>
            星轮台每整点斗法 15 分钟。每小时 57 分到西岸按 Y 看蛟龙化形，59 分 30 秒龙王抵达。按 M 可找牛魔王。<br/>
            景点可直接前往。虚空领地入境需 30 级。走近暗阵即可点亮。
          </details>
        </div>
      </div>
      <div className="gate-tabs">
        {['全部','景点','已亮','未亮'].map(k=><button key={k} aria-pressed={k===filter} onClick={()=>{ select(k); setMsg(''); }}>{k}</button>)}
        <span>已亮 {n} / {GATES.length}</span>
      </div>
      {!places.length && <p>所有传送阵都已点亮。</p>}
      <div className="board-list gate-list" key={filter}>
        {places.sort((a,b)=>Number(b.name===stop?.name)-Number(a.name===stop?.name)||Number(b.area==='景点')-Number(a.area==='景点')).map((g) => {
          const on = lit(sim, g), me = g.id === from;
          return (
            <button
              key={g.id}
              className={'board-item gate-item' + (on ? '' : ' done') + (me ? ' here' : '')}
              disabled={!on || me}
              onClick={() => {
                const err = travel(sim, g.id);
                if (err) setMsg(err);
                else onClose();
              }}
            >
              <Glyph i={/雪|寒|冰/.test(g.name)?7:/潮|水|海|湾|溪|瀑|渡/.test(g.name)?1:
                /台|剑|冢|关/.test(g.name)?8:/寺|虚空|莲/.test(g.name)?4:g.area==='景点'?3:5} />
              <span><b>{g.name}</b>
                <small>{g.name===stop?.name?'三更还潮 · 当前章':g.name===bull.place ? (bull.resting?'牛魔王在此':'牛魔王将至') : g.name===arena.name?'整点开战':g.area}</small>
              </span>
              <span className="bi-reward">{me ? '你在这里' : on ? '前往' : '未点亮'}</span>
            </button>
          );
        })}
      </div>
      {msg && <p className="game-note warn">{msg}</p>}
    </Frame>
  );
}

// ---------------------------------------------------------------- 告示栏
function Board({ sim, court, onClose }: { sim: Sim; court: boolean; onClose: () => void }) {
  const D = done(sim.progress);
  const list = WANTS;
  return (
    <Frame title={court ? '永安城 · 告示' : '青石村 · 告示栏'} onClose={onClose}>
      <div className="board-list">
        {list.map((w) => {
          const ok = !!D['want:' + w.folk];
          return (
            <div key={w.folk} className={'board-item' + (ok ? ' done' : '')}>
              <div className="bi-head">
                <b>{w.folk}</b> <span className="bi-where">· {w.where}</span>
                <span className="bi-reward">{ok ? '已办妥' : `酬 ${w.coins} 文`}</span>
              </div>
              <div className="bi-ask">
                想要：{ITEMS[w.item].name}。{w.ask.split('（')[0]}
              </div>
            </div>
          );
        })}
      </div>
      <div className="game-title" style={{ marginTop: 14 }}>悬赏榜</div>
      <div className="board-list">
        {RIVALS.map((r) => {
          const ok = !!D['rival:' + r.id];
          return (
            <div key={r.id} className={'board-item' + (ok ? ' done' : '')}>
              <div className="bi-head">
                <b>{r.name}</b> <span className="bi-where">· {r.lvl} 级 · 出没在村子{roadDir(r.road)}边的大路上（离村 {r.r0} 到 {r.r1} 米）</span>
                <span className="bi-reward">{ok ? (r.join ? '已了结 · 成了同伴' : '已了结') : `赏 ${r.bounty} 文`}</span>
              </div>
              <div className="bi-ask">{r.crime}</div>
            </div>
          );
        })}
      </div>
      <div className="game-tip">东西在集市上买，或者自己去找；带着东西跟他们说话就能送上。悬赏犯在大地图（M）上是红色的“悬”。</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 包袱
/** the bag's 声望 line: your standing with each of the four lands */
function RepLine({ sim }: { sim: Sim }) {
  const P = sim.progress;
  if (!REP_LANDS.some((l) => rep(P, l) > 0)) return null;
  return (
    <div className="bag-rep">
      {REP_LANDS.map((l) => {
        const t = repTier(P, l), v = rep(P, l), nx = repNext(P, l);
        const lo = REP_TIERS[t].at;
        return (
          <div key={l} className="bag-rep-row" title={`那里的买卖便宜 ${Math.round(REP_OFF[t] * 100)}%`}>
            <span>{REGION_NAME[l]}</span>
            <b>{REP_TIERS[t].name}</b>
            <div className="codex-bar">
              <i style={{ width: `${nx ? Math.round(((v - lo) / (nx - lo)) * 100) : 100}%` }} />
            </div>
            <em>{nx ? `${v}/${nx}` : v}</em>
          </div>
        );
      })}
    </div>
  );
}

/** the bag's 坐骑 line: your mounts (换), their tack, how close each is to you, the boat */
function MountLine({ sim }: { sim: Sim }) {
  const [, setN] = useState(0);
  const P = sim.progress, m = mt(P);
  if (!m.have.length && !m.boat) return null;
  const cur = curBreed(P);
  return (
    <div className="bag-mounts">
      <div className="bag-mt-head">
        坐骑 · {SADDLES[m.saddle].name} · {HOOVES[m.hoof].name}
        {m.boat && ' · 渔船（望潮镇码头）'}
        <span className="bag-desc"> X 吹哨叫它来</span>
      </div>
      {m.have.map((id) => {
        const b = breed(id)!;
        return (
          <div key={id} className="bag-item">
            <div>
              <b style={{ color: b.coat === '#2a2624' ? undefined : b.coat }}>{b.name}</b>
              {cur?.id === id && ' · 骑着它'}
              <div className="bag-desc">
                {b.desc} · 亲密 {bondOf(P, id)}/100 · 快 {Math.round((b.spd - 1) * 100)}%{b.kind === 'camel' ? '（沙地更快）' : ''}
              </div>
            </div>
            {cur?.id !== id && (
              <button
                onClick={() => {
                  chooseMount(sim, id);
                  setN((k) => k + 1);
                }}
              >
                换
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- 图鉴 (explore.ts)
const BOOK_TABS: BookKind[] = ['p', 'b', 'f', 't', 'w'];
/** 首领录 (bossmind.ts): every boss you've fought, and the tree of what it has learned of you */
function BossBook({ sim }: { sim: Sim }) {
  const all = Object.entries(((sim.progress as any).bm ?? {}) as Record<string, BossMemo>).sort((a, b) => nodesIn(b[1]) - nodesIn(a[1]));
  if (!all.length) return <div className="codex-pay">还没和首领交过手。首领会看你怎么打它：你常用什么，它就学会怎么破，学会的招式一直记着。</div>;
  return (
    <div className="boss-book">
      <div className="codex-pay">首领从你身上学招：你用暗器它学闪，你打连招它学拆，你绕背它学绕，你放阵和大招它学避，你闪躲、后撤、吃药它学追。学得越多越难打，打赢给得越多。红血（三成五血以下）时更快更狠，学得也更快。</div>
      {all.map(([name, m]) => (
        <div key={name} className="boss-card">
          <div className="boss-pic">
            <Pic src={bodyPic(sim.fighters.find((f) => f.name === name)?.model ?? '')} name={name} />
          </div>
          <div className="boss-head">
            <b>{name}</b>
            <span>
              已学 {nodesIn(m)} / {MAX_NODES} · 交手 {m.fights} 次 · 你赢 {m.lost} · 它赢 {m.won}
            </span>
          </div>
          <div className="boss-tree">
            {BRANCHES.map((B) => {
              const t = tierOf(m, B.id), nx = NEED[t];
              return (
                <div key={B.id} className="boss-branch" title={`从${B.from}学来`}>
                  <em>{B.name}</em>
                  {B.nodes.map((n, i) => (
                    <i key={n.id} className={i < t ? 'got' : ''} title={`${n.name}：${n.desc}`}>
                      {i < t ? n.name : '？'}
                    </i>
                  ))}
                  <small>{nx ? `${Math.floor(m.les[B.id])} / ${nx}` : '学满'}</small>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function Codex({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [tab, setTab] = useState<BookKind | 'boss' | 'people'>('p');
  const P = sim.progress;
  const share = explored(sim);
  const next = EXPLORE_PAY.find(([at]) => !ex(P).rw['ex' + at]);
  return (
    <Frame title="图鉴" onClose={onClose}>
      <div className="codex-share">
        <div className="codex-bar">
          <i style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
        走过天下的 {Math.round(share * 1000) / 10}%{next ? ` · 到 ${next[0] * 100}% 得 ${next[1]} 文${next[2] ? `和名号「${next[2]}」` : ''}` : ' · 天下都走遍了'}
      </div>
      <nav className="codex-tabs">
        {BOOK_TABS.map((k) => {
          const [a, b] = bookCount(P, k);
          return (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
              {BOOK_NAME[k]} {a}/{b}
            </button>
          );
        })}
        <button aria-pressed={tab === 'boss'} onClick={() => setTab('boss')}>
          首领
        </button>
        <button aria-pressed={tab === 'people'} onClick={() => setTab('people')}>
          人情簿
        </button>
      </nav>
      {tab === 'boss' ? <BossBook sim={sim} /> : tab === 'people' ? <PeopleBook sim={sim} /> : <BookPage sim={sim} tab={tab} />}
    </Frame>
  );
}
function BookPage({ sim, tab }: { sim: Sim; tab: BookKind }) {
  const P = sim.progress;
  const list = bookList(tab);
  const [n, all] = bookCount(P, tab);
  const [half, full, title] = BOOK_PAY[tab];
  const E = ex(P);
  return (
    <>
      <div className="codex-pay">
        {n}/{all} · 收齐一半 {half} 文{E.rw[tab + 'half'] ? '（已得）' : ''} · 收全 {full} 文和名号「{title}」{E.rw[tab + 'all'] ? '（已得）' : ''}
      </div>
      <PicBook key={tab} sim={sim} kind={tab} />
    </>
  );
}

function Bag({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [, setN] = useState(0);
  const P = sim.progress, B = bag(P);
  const items = Object.entries(B).filter(([, n]) => n > 0);
  const T = titles(P);
  return (
    <Frame title="包袱" onClose={onClose}>
      <div className="bag-coins">铜钱 {purse(P)} 文</div>
      {T.length > 0 && <div className="bag-titles">名号：{T.map((t) => `「${t}」`).join(' ')}</div>}
      <GearLine sim={sim} />
      <div className="ward-open">
        <button onClick={() => (sim.game = { kind: 'ward' })}>衣装 · 换装备换衣裳 (C)</button>
        <button onClick={() => (sim.game = { kind: 'atlas' })}>兵器图谱 · 素材 (G)</button>
        <button onClick={() => (sim.game = { kind: 'party' })}>同伴 (P)</button>
        <button onClick={() => (sim.game = { kind: 'codex' })}>图鉴 (N)</button>
      </div>
      <MountLine sim={sim} />
      <RepLine sim={sim} />
      {items.some(([id]) => MATS[id]) && (
        <div className="bag-mats">
          {items.filter(([id]) => MATS[id]).map(([id, n]) => (
            <span key={id} className="bag-mat" title={ITEMS[id]?.desc}>
              <Seal id={id} size={22} /> {MATS[id].name} × {n}
            </span>
          ))}
        </div>
      )}
      {items.length === 0 && <div className="game-tip">包袱里空空的。去青石集逛逛吧。</div>}
      <div className="bag-list">
        {items.filter(([id]) => !MATS[id]).map(([id, n]) => (
          <div key={id} className="bag-item with-ico">
            <Pic src={itemPic(id, (nm) => folkByName(nm)?.model)} name={ITEMS[id]?.name ?? id} small />
            <div className="bag-text">
              <b>{ITEMS[id]?.name ?? id}</b> × {n}
              <div className="bag-desc">{ITEMS[id]?.desc}</div>
            </div>
            {usable(id) && (
              <button
                onClick={() => {
                  use(sim, id);
                  setN((k) => k + 1);
                }}
              >
                {id === 'book' ? '读' : id === 'plaster' ? '敷上' : '吃'}
              </button>
            )}
          </div>
        ))}
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 钓鱼
function Fishing({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  type Phase = 'wait' | 'bite' | 'reel' | 'got' | 'lost';
  const st = useRef({ phase: 'wait' as Phase, t: 2 + Math.random() * 4, fish: '', zone: 0.5, zv: 0, box: 0.3, hold: false, meter: 0.35 });
  const [, setN] = useState(0);
  const cast = () => {
    Object.assign(st.current, { phase: 'wait', t: 2 + Math.random() * 4, fish: '', meter: 0.35, box: 0.3 });
    setN((k) => k + 1);
  };
  usePress((down) => {
    const s = st.current;
    s.hold = down;
    if (!down) return;
    if (s.phase === 'bite') {
      s.fish = catchFish(fishNow(sim));
      s.phase = 'reel';
    } else if (s.phase === 'wait') {
      s.phase = 'lost';
      s.t = 0;
    } else if (s.phase === 'got' || s.phase === 'lost') cast();
  });
  useLoop((dt) => {
    const s = st.current;
    if (s.phase === 'wait' && (s.t -= dt) <= 0) {
      s.phase = 'bite';
      s.t = 0.85;
    } else if (s.phase === 'bite' && (s.t -= dt) <= 0) s.phase = 'lost';
    else if (s.phase === 'reel') {
      // the fish darts about; your float (the box) rises while you hold, sinks when you let go
      const wild = s.fish === 'goldcarp' ? 2.4 : ITEMS[s.fish].price > 15 ? 1.6 : 1;
      if (Math.random() < dt * 1.6 * wild) s.zv = (Math.random() - 0.5) * 1.6 * wild;
      s.zone = Math.max(0.08, Math.min(0.92, s.zone + s.zv * dt));
      if (s.zone <= 0.08 || s.zone >= 0.92) s.zv *= -1;
      s.box = Math.max(0, Math.min(0.78, s.box + (s.hold ? 0.9 : -0.8) * dt));
      const inside = s.zone > s.box && s.zone < s.box + 0.22;
      s.meter += (inside ? 0.32 : -0.22 * wild) * dt;
      if (s.meter >= 1) {
        s.phase = 'got';
        landFish(sim, s.fish);
      } else if (s.meter <= 0) s.phase = 'lost';
    }
    setN((k) => (k + 1) % 1000);
  });
  const s = st.current;
  const B = bag(sim.progress);
  const caught = Object.entries(B).filter(([id, n]) => ITEMS[id]?.kind === 'fish' && n > 0);
  return (
    <Frame title="借竿钓鱼" onClose={onClose}>
      <div className="fish-pond">
        <div className={'fish-float ' + s.phase} />
        {s.phase === 'reel' && (
          <div className="fish-bar">
            <div className="fish-box" style={{ bottom: `${s.box * 100}%` }} />
            <div className="fish-fish" style={{ bottom: `${s.zone * 100}%` }}>🐟</div>
            <div className="fish-meter" style={{ height: `${s.meter * 100}%` }} />
          </div>
        )}
      </div>
      <div className="game-say">
        {s.phase === 'wait' && '等鱼咬钩……（别心急，浮漂一沉再按）'}
        {s.phase === 'bite' && '浮漂一沉！快按空格！'}
        {s.phase === 'reel' && '按住空格让竹框往上，松开往下，罩住鱼，等右边的线拉满！'}
        {s.phase === 'got' && `钓上来一条${ITEMS[s.fish].name}！${ITEMS[s.fish].desc}（空格再钓一竿）`}
        {s.phase === 'lost' && '鱼跑了。（空格再钓一竿）'}
      </div>
      <div className="game-tip">
        鱼篓：{caught.length ? caught.map(([id, n]) => `${ITEMS[id].name}×${n}`).join('、') : '空的'} · 钓到的鱼可以卖给渔翁或面摊 · 雨天黄鳝多，听说雨夜里有金鲤
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- riddles and the exam
function QuizGame({ sim, title, pool, n, onDone, result, onClose }: { sim: Sim; title: string; pool: Quiz[]; n: number; onDone: (right: number) => string | void; result: (r: number) => string; onClose: () => void }) {
  const qs = useMemo(() => shuffle(pool).slice(0, n).map((q) => ({ ...q, opts: shuffle([0, 1, 2]) })), [pool, n]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const [end, setEnd] = useState<string | null>(null);
  if (end !== null)
    return (
      <Frame title={title} onClose={onClose}>
        <div className="game-say big">{result(right)}</div>
        {end && <div className="game-say">{end}</div>}
      </Frame>
    );
  const q = qs[i];
  return (
    <Frame title={`${title} · 第 ${i + 1} / ${n} 题`} onClose={onClose}>
      <div className="quiz-q">{q.q}</div>
      <div className="quiz-opts">
        {q.opts.map((k) => (
          <button
            key={k}
            className={picked === null ? '' : k === 0 ? 'right' : picked === k ? 'wrong' : 'dim'}
            disabled={picked !== null}
            onClick={() => {
              setPicked(k);
              if (k === 0) setRight((r) => r + 1);
            }}
          >
            {q.a[k]}
          </button>
        ))}
      </div>
      {picked !== null && (
        <>
          <div className="game-say">
            {picked === 0 ? '答对了！' : `不对，是“${q.a[0]}”。`}
            {q.why ?? ''}
          </div>
          <button
            className="game-next"
            onClick={() => {
              if (i + 1 >= n) {
                const total = right;
                setEnd((onDone(total) as string) || '');
              } else {
                setI(i + 1);
                setPicked(null);
              }
            }}
          >
            {i + 1 >= n ? '交卷' : '下一题'}
          </button>
        </>
      )}
      <div className="game-tip">{sim.progress.titles?.length ? `名号：${sim.progress.titles.join('、')}` : ''}</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 断案
function CaseGame({ sim, idx, onClose }: { sim: Sim; idx: number; onClose: () => void }) {
  const c = CASES[idx];
  const order = useMemo(() => shuffle([0, 1, 2]), [idx]);
  const [heard, setHeard] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Frame title={`击鼓鸣冤 · ${c.title}`} onClose={onClose}>
      {!heard ? (
        <>
          <div className="case-wrong">{c.wrong}</div>
          <button className="game-next" onClick={() => setHeard(true)}>
            升堂，传证人
          </button>
        </>
      ) : (
        <>
          <div className="case-says">
            {order.map((k) => (
              <div key={k} className={'case-say' + (pick === null ? '' : k === 0 ? ' guilty' : '')}>
                <b>{c.say[k][0]}：</b>
                {c.say[k][1]}
                {pick === null && (
                  <button
                    onClick={() => {
                      setPick(k);
                      caseDone(sim, idx, k === 0);
                    }}
                  >
                    指认他
                  </button>
                )}
              </div>
            ))}
          </div>
          {pick === null && <div className="game-tip">三个人里有一个在撒谎。仔细看他们的话，谁说了不该知道、或者自相矛盾的事？</div>}
          {pick !== null && (
            <div className="game-say">
              {pick === 0 ? `判得好！${c.tell}\n${c.verdict}` : `判错了。${c.say[0][0].split(' · ').pop()}才是真凶：${c.tell}`}
            </div>
          )}
        </>
      )}
    </Frame>
  );
}

// ---------------------------------------------------------------- 朝议
function Debate({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const d = debateToday(sim);
  const [k, setK] = useState<number | null>(null);
  return (
    <Frame title="早朝 · 朝议" onClose={onClose}>
      <div className="quiz-q">丞相：“{d.q}诸位有何良策？”（满朝文武都看着你）</div>
      <div className="quiz-opts col">
        {d.options.map((o, i) => (
          <button
            key={i}
            disabled={k !== null}
            className={k === null ? '' : k === i ? 'right' : 'dim'}
            onClick={() => {
              setK(i);
              debateDone(sim, i);
            }}
          >
            {o.say}
          </button>
        ))}
      </div>
      {k !== null && <div className="game-say">{d.options[k].note}（三天之内，天下都会感到这道旨意。）</div>}
    </Frame>
  );
}

// ---------------------------------------------------------------- 掷骰子
const PIPS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
function Dice({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [bet, setBet] = useState(10);
  const [roll, setRoll] = useState<{ d: number[]; sum: number; triple: boolean; win: boolean } | null>(null);
  const [spin, setSpin] = useState(0);
  const [, setN] = useState(0);
  useLoop(() => spin > 0 && setN((k) => (k + 1) % 1000));
  const go = (big: boolean) => {
    if (purse(sim.progress) < bet) return;
    setSpin(1);
    setRoll(null);
    setTimeout(() => {
      setRoll(diceRoll(sim, bet, big));
      setSpin(0);
    }, 800);
  };
  const faces = spin ? [0, 1, 2].map(() => PIPS[Math.floor(Math.random() * 6)]) : roll ? roll.d.map((v) => PIPS[v - 1]) : ['⚂', '⚃', '⚄'];
  return (
    <Frame title="赌坊 · 猜大小" onClose={onClose}>
      <div className="dice-row">{faces.map((f, i) => <span key={i}>{f}</span>)}</div>
      <div className="game-say">
        {roll ? `${roll.sum} 点，${roll.triple ? '豹子！庄家通吃' : roll.sum >= 11 ? '大' : '小'}。${roll.win ? `你赢了 ${bet} 文！` : `你输了 ${bet} 文。`}` : '钱八：“押大押小，买定离手！”（11 点以上为大，豹子庄家通吃）'}
      </div>
      <div className="dice-btns">
        押注：
        {[10, 30, 100].map((b) => (
          <button key={b} className={bet === b ? 'on' : ''} onClick={() => setBet(b)}>
            {b} 文
          </button>
        ))}
      </div>
      <div className="quiz-opts">
        <button disabled={!!spin || purse(sim.progress) < bet} onClick={() => go(true)}>
          押大
        </button>
        <button disabled={!!spin || purse(sim.progress) < bet} onClick={() => go(false)}>
          押小
        </button>
      </div>
      <div className="game-tip">你有 {purse(sim.progress)} 文 · 小赌怡情，大赌伤身</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 投壶
function Touhu({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const st = useRef({ x: 0, v: 1.3, arrows: 5, hits: 0, last: '' as '' | 'hit' | 'miss', over: false });
  const [, setN] = useState(0);
  usePress((down) => {
    const s = st.current;
    if (!down || s.over) return;
    const zone = 0.2 - (5 - s.arrows) * 0.025;
    const hit = Math.abs(s.x) < zone;
    s.last = hit ? 'hit' : 'miss';
    if (hit) s.hits++;
    s.arrows--;
    s.v = (1.3 + (5 - s.arrows) * 0.35) * Math.sign(s.v || 1);
    if (s.arrows === 0) {
      s.over = true;
      touhuDone(sim, s.hits);
    }
  });
  useLoop((dt) => {
    const s = st.current;
    if (!s.over) {
      s.x += s.v * dt;
      if (s.x > 1 || s.x < -1) {
        s.v *= -1;
        s.x = Math.max(-1, Math.min(1, s.x));
      }
    }
    setN((k) => (k + 1) % 1000);
  });
  const s = st.current, zone = 0.2 - (5 - s.arrows) * 0.025;
  return (
    <Frame title="茶楼 · 投壶" onClose={onClose}>
      <div className="touhu-pot">🏺</div>
      <div className="touhu-bar">
        <div className="touhu-zone" style={{ left: `${(0.5 - zone / 2) * 100}%`, width: `${zone * 100}%` }} />
        <div className="touhu-needle" style={{ left: `${(s.x + 1) * 50}%` }} />
      </div>
      <div className="game-say">
        {s.over ? `五支投完，中了 ${s.hits} 支。${s.hits >= 3 ? '好！' : ''}` : s.last === 'hit' ? '“啪”的一声，正中壶口！' : s.last === 'miss' ? '偏了，箭掉在地上。' : '指针走到中间的红框里时按空格，把箭投进壶里。'}
      </div>
      <div className="game-tip">
        剩 {s.arrows} 支 · 中 {s.hits} 支 · 中三支有赏，五支全中赏得最多
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 衣装 (C anywhere; 看衣裳 at a cloth or sundries seller)
// two pages: 衣裳 (robe, hat, cloak, belt from game/wardrobe.ts: bought at the sellers, worn here) and 装备 (the forged
// and prize gear: weapon, armour, charm). At a seller the clothes page also lists what they sell, to buy and put on.
function Wardrobe({ sim, shop, onClose }: { sim: Sim; shop?: string; onClose: () => void }) {
  const [, setN] = useState(0);
  const P = sim.progress, W = ward(P), sells = shop ? clothingStock(shop, sim.clock.day) : null;
  const slotsHere = WSLOTS.filter((sl) => !sells || GARMENTS.some((g) => g.slot === sl.id && sells.includes(g.id)));
  const [page, setPage] = useState<string>(slotsHere[0]?.id ?? 'robe');
  const bump = () => setN((k) => k + 1);
  const E = equipped(P), mine = owned(P);
  const who = (g: { sellers: string[] }) => g.sellers.map((n) => n.split(' · ')[1] ?? n).join('、');
  const put = (slot: WSlot, id: string | undefined) => (dress(P, slot, id), save(P), bump());
  const buy = (id: string) => {
    if (shop && clothingStock(shop, sim.clock.day).includes(id) && buyGarment(P, id)) save(P);
    bump();
  };
  const action = (g: (typeof GARMENTS)[number]) => {
    const has = owns(P, g.id), on = (W.worn[g.slot] ?? (g.start ? g.id : undefined)) === g.id;
    if (has) return <button disabled={on} onClick={() => put(g.slot, g.id)}>{on ? '穿着' : '穿上'}</button>;
    if (sells?.includes(g.id)) return <button disabled={purse(P) < g.price} onClick={() => buy(g.id)}>买 · {g.price} 文</button>;
    return <span className="ward-where">{g.price} 文 · 找{who(g)}</span>;
  };
  const list = (slot: WSlot) => GARMENTS.filter((g) => g.slot === slot && (!sells || sells.includes(g.id)));
  return (
    <Frame title={shop ? `${shop} · 看衣裳` : '衣装'} onClose={onClose}>
      <div className="bag-coins">铜钱 {purse(P)} 文</div>
      {shop === SNOW_CLOTHIER && <p className="bag-desc ward-lead">营地新货 · 距下批换货还有 {snowClothingStock(sim.clock.day).days} 个游戏日</p>}
      <div className="ward-tabs">
        {slotsHere.map((sl) => (
          <button key={sl.id} className={page === sl.id ? 'on' : ''} onClick={() => setPage(sl.id)}>
            {sl.name}
          </button>
        ))}
        {!shop && (
          <button className={page === 'gear' ? 'on' : ''} onClick={() => setPage('gear')}>
            装备
          </button>
        )}
      </div>
      {page === 'gear' && !shop ? (
        <>
          <GearLine sim={sim} />
          {mine.length === 0 && <div className="game-tip">还没有装备。带上铁料、兽皮、玄铁去张记铁铺找张大锤打造，打擂、挑战巨人也会得到。</div>}
          <div className="bag-list">
            {SLOTS.flatMap((sl) =>
              mine.map((id) => gearById(id)!).filter((g) => g && g.slot === sl).map((g) => {
                const on = E[g.slot] === g.id;
                return (
                  <div key={g.id} className={'bag-item' + (on ? ' worn' : '')}>
                    <div>
                      <b>
                        {gearName(P, g.id)}
                        <span className="bi-where"> · {SLOT_NAME[g.slot]}</span>
                      </b>
                      <div className="bag-desc">{g.desc}</div>
                    </div>
                    <button onClick={() => (wear(sim, g.id), bump())}>{on ? '卸下' : '穿上'}</button>
                  </div>
                );
              }),
            )}
          </div>
        </>
      ) : page === 'robe' ? (
        <>
          {!shop && <div className="bag-desc ward-lead">衣装是一整身打扮，换上就是另一副模样。没有的去找卖它的人，和他们说话点「看衣裳」。</div>}
          <div className="ward-grid">
            {list('robe').map((g) => {
              const on = (W.worn.robe ?? 'robe-ma') === g.id;
              return (
                <div key={g.id} className={'ward-card' + (on ? ' worn' : '') + (owns(P, g.id) ? '' : ' unowned')}>
                  <div className="ward-pic" style={g.pic ? undefined : { background: `linear-gradient(160deg, ${g.a}, ${g.b})` }}>
                    {g.pic && <img src={import.meta.env.BASE_URL + 'portraits/' + g.pic} alt="" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />}
                    {g.perk && <span className="ward-perk">{g.perk === 'warm' ? '暖' : '隐'}</span>}
                  </div>
                  <b>{g.name}</b>
                  <div className="bag-desc">{g.note}</div>
                  {g.perk && <div className="ward-perk-text">{PERK_TEXT[g.perk]}</div>}
                  <div className="ward-act">{action(g)}</div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="bag-list">
          {(() => {
            const sl = page as WSlot, now = garment(W.worn[sl]), why = hidden(P, sl);
            return (
              <>
                <div className="ward-head">
                  现在：{now ? now.name : '无'}
                  {now && (
                    <button className="ward-off" onClick={() => put(sl, undefined)}>
                      取下
                    </button>
                  )}
                </div>
                {why && <div className="bag-desc ward-none">{why}</div>}
                {list(sl).map((g) => (
                  <div key={g.id} className={'bag-item' + (W.worn[g.slot] === g.id ? ' worn' : '')}>
                    <div className="ward-item">
                      <span className="ward-swatch" style={{ background: `linear-gradient(135deg, ${g.a} 55%, ${g.b} 55%)` }}>
                        {!g.sellers.includes(SNOW_CLOTHIER) && <img src={import.meta.env.BASE_URL + 'portraits/ward-' + g.id + '.png'} alt="" onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />}
                      </span>
                      <div>
                        <b>{g.name}</b>
                        {g.perk && <span className="ward-perk-inline"> · {PERK_TEXT[g.perk]}</span>}
                        <div className="bag-desc">{g.note}</div>
                      </div>
                    </div>
                    {action(g)}
                  </div>
                ))}
              </>
            );
          })()}
        </div>
      )}
    </Frame>
  );
}

// ---------------------------------------------------------------- 装备 (worn in the bag; forged at 张记铁铺; changed at home or the smithy)
function GearLine({ sim }: { sim: Sim }) {
  const E = equipped(sim.progress), g = gearOf(sim.progress);
  const name = (sl: Slot) => gearName(sim.progress, E[sl]);
  const bits = [g.dmg && `伤害 +${Math.round(g.dmg * 100)}%`, g.def && `受伤 -${Math.round(g.def * 100)}%`, g.hp && `气血 +${Math.round(g.hp * 100)}%`, g.spd && `跑速 +${Math.round(g.spd * 100)}%`, g.mp && `回气 +${Math.round(g.mp * 100)}%`, g.leech && `吸血 ${Math.round(g.leech * 100)}%`].filter(Boolean);
  return (
    <div className="bag-titles">
      装备：{SLOTS.map((sl) => `${SLOT_NAME[sl]}「${name(sl)}」`).join(' ')}
      {bits.length > 0 && <div className="bag-desc">{bits.join('，')}</div>}
      <div className="bag-desc">按 C 打开衣装，随时换装备、换衣裳；按 G 看兵器图谱</div>
    </div>
  );
}

// ---------------------------------------------------------------- 寒寺 (game/hansi.ts): 苦寒 in his right mind
function HansiPanel({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const d = (sim.progress.done ?? {}) as Record<string, number>, n = lampsLit(sim), top = duelNext(sim), won = d['hs:w'] ?? 0;
  const go = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <Frame title="寒寺 · 苦寒" onClose={onClose}>
      <p className="game-note">{n < 5 ? `「灯还差 ${5 - n} 盏。铜鼎里的火没灭过，你捧过去就是。风来的时候别动。」` : '「灯亮着，就不冷。你还想练点什么？」'}</p>
      <div className="hansi-row">
        <b>续灯</b>
        <span>{n < 5 ? `已点亮 ${n} / 5` : `五盏都亮了，可以计时再续一轮，每天头一回有灯油钱${d['hs:best'] ? ` · 最快 ${d['hs:best']} 秒` : ''}`}</span>
        {n >= 5 && <button onClick={go(() => startRun(sim))}>再续一轮</button>}
      </div>
      <div className="hansi-row">
        <b>照影</b>
        <span>{n < 5 ? '点亮五盏灯以后' : `冰里走出来的你自己：用你的招，还会学你的习惯。${d['hs:heart'] ? '已得「冰心」' : '头一回打赢得心法「冰心」'}`}</span>
        {n >= 5 && <button onClick={go(() => startMirror(sim))}>到大佛前</button>}
      </div>
      <div className="hansi-row">
        <b>论武</b>
        <span>{won >= 9 ? '九重都过了' : `九重，一重比一重狠。已过 ${won} 重${top >= 4 ? '；第四重起有风，风里别乱动' : ''}`}</span>
      </div>
      <div className="hansi-tiers">
        {Array.from({ length: 9 }, (_, k) => (
          <button key={k} disabled={k + 1 > top} className={k < won ? 'won' : ''} onClick={go(() => startDuel(sim, k + 1))}>
            {'一二三四五六七八九'[k]}
          </button>
        ))}
      </div>
    </Frame>
  );
}
