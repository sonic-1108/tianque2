// The panels of 乡亲 and the facilities (game/folk.ts, errands.ts, furnish.ts): 下厨 at a stove, 帮工 at the loom,
// bench, desk or drawers, 划拳 in the tavern, 听书 in the teahouse, and the 人情簿 page of the codex.
import { useEffect, useRef, useState } from 'react';
import type { Sim } from '../game/sim';
import { DISHES, ITEMS } from '../game/economy';
import { bag, purse } from '../game/play';
import { save } from '../game/progress';
import { CHORES, QUAN_CALL, QUAN_STAKE, choreDone, cook, cookable, quanDone, quanThrow } from '../game/furnish';
import { ERRANDS, erDone, erState, stepOf } from '../game/errands';
import { FV_TIERS, fvAll, fvTier, shortName } from '../game/folkFavor';
import { folkByName, tasteOf } from '../game/folk';
import { Pic, facePic, itemPic } from './Codex';
import { NPCS } from '../game/quests';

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
function usePress(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const d = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'KeyF') && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        ref.current();
      }
    };
    window.addEventListener('keydown', d, true);
    return () => window.removeEventListener('keydown', d, true);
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

// ---------------------------------------------------------------- 下厨
export function Cook({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [, bump] = useState(0);
  const [msg, setMsg] = useState('');
  const B = bag(sim.progress);
  const list = cookable(sim);
  return (
    <Frame title="灶台 · 下厨" onClose={onClose}>
      <div className="game-say">{msg || '把钓来的鱼、打来的猎物、采来的药材做成菜，包好带着。打架前吃一口，比空着肚子强得多。'}</div>
      <div className="cook-list">
        {list.map(({ d, ok }) => (
          <div key={d.id} className={'cook-row' + (ok ? ' ok' : '')}>
            <Pic src={itemPic(d.id)} name={d.name} small />
            <div className="cook-text">
              <b>{d.name}</b>
              {(B[d.id] ?? 0) > 0 && <span className="cook-have"> · 包袱里 {B[d.id]}</span>}
              <div className="cook-need">
                {Object.entries(d.need).map(([id, n]) => (
                  <span key={id} className={(B[id] ?? 0) >= n ? 'have' : ''}>
                    <Pic src={itemPic(id)} name={ITEMS[id]?.name ?? id} small />
                    {ITEMS[id]?.name ?? id} {Math.min(B[id] ?? 0, n)}/{n}
                  </span>
                ))}
              </div>
              <div className="bag-desc">{d.desc}</div>
            </div>
            <button
              disabled={!ok}
              onClick={() => {
                if (cook(sim, d.id)) setMsg(`锅里滋啦一响，${d.name}出锅了。`);
                bump((k) => k + 1);
              }}
            >
              做
            </button>
          </div>
        ))}
      </div>
      <div className="game-tip">鱼找渔翁借竿钓，鹿兔用猎弓射，血参夜里在野外发红光 · 做好的菜在包袱里（B）吃</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 帮工
export function Chore({ sim, chore, onClose }: { sim: Sim; chore: string; onClose: () => void }) {
  const C = CHORES[chore];
  const st = useRef({ x: -1, v: 1.2, left: C?.strokes ?? 5, hits: 0, last: '' as '' | 'hit' | 'miss', over: false, out: '' });
  const [, setN] = useState(0);
  usePress(() => {
    const s = st.current;
    if (s.over || !C) return;
    const zone = 0.24 - (C.strokes - s.left) * 0.02;
    const hit = Math.abs(s.x) < zone;
    s.last = hit ? 'hit' : 'miss';
    if (hit) s.hits++;
    s.left--;
    s.v = (1.2 + (C.strokes - s.left) * 0.3) * Math.sign(s.v || 1);
    if (s.left === 0) {
      s.over = true;
      s.out = choreDone(sim, chore, s.hits);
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
  if (!C) return null;
  const s = st.current, zone = 0.24 - (C.strokes - s.left) * 0.02;
  return (
    <Frame title={C.title} onClose={onClose}>
      <div className="touhu-bar">
        <div className="touhu-zone" style={{ left: `${(0.5 - zone / 2) * 100}%`, width: `${zone * 100}%` }} />
        <div className="touhu-needle" style={{ left: `${(s.x + 1) * 50}%` }} />
      </div>
      <div className="game-say">{s.over ? s.out : s.last === 'hit' ? '准！' : s.last === 'miss' ? '偏了一点。' : C.how}</div>
      <div className="game-tip">
        还剩 {s.left} 下 · 准了 {s.hits} 下 · 空格或 F
      </div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 划拳
const HAND = ['✊', '☝', '✌', '🤟', '🖖', '🖐'];
export function Quan({ sim, who, onClose }: { sim: Sim; who: string; onClose: () => void }) {
  const st = useRef({ started: false, me: 0, him: 0, mine: -1, last: null as null | ReturnType<typeof quanThrow> & { mine: number; call: number }, over: false });
  const [, bump] = useState(0);
  const s = st.current;
  const short = shortName(who);
  const begin = () => {
    if (s.started) return true;
    if (purse(sim.progress) < QUAN_STAKE) return false;
    sim.progress.coins = purse(sim.progress) - QUAN_STAKE;
    save(sim.progress);
    s.started = true;
    return true;
  };
  const throwIt = (call: number) => {
    if (s.over || s.mine < 0 || !begin()) return;
    const r = quanThrow(s.mine, call);
    s.last = { ...r, mine: s.mine, call };
    if (r.win) s.him++;
    if (r.lose) s.me++;
    if (s.me >= 3 || s.him >= 3) {
      s.over = true;
      quanDone(sim, who, s.him >= 3);
    }
    s.mine = -1;
    bump((k) => k + 1);
  };
  const L = s.last;
  return (
    <Frame title={`划拳 · ${short}`} onClose={onClose}>
      <div className="quan-cups">
        <span>你喝了 {'🍶'.repeat(s.me) || '0'} 杯</span>
        <span>
          {short}喝了 {'🍶'.repeat(s.him) || '0'} 杯
        </span>
      </div>
      <div className="game-say">
        {s.over
          ? s.him >= 3
            ? `${short}一头趴在桌上：“不……不喝了，你赢了！”（赢了 ${QUAN_STAKE * 2} 文）`
            : `你喝得眼前发花，${short}拍着桌子大笑：“再练练！”（输了 ${QUAN_STAKE} 文）`
          : L
            ? `你出${HAND[L.mine]}喊「${QUAN_CALL[L.call]}」，${short}出${HAND[L.opp]}喊「${QUAN_CALL[Math.min(10, L.oppCall)]}」，一共 ${L.total}。${L.win ? `${short}喝！` : L.lose ? '你喝！' : '都没中，再来！'}`
            : `${short}：“两只手加起来几个指头，谁喊中谁赢，输的喝！三杯倒的认输。”（一局 ${QUAN_STAKE} 文，赢了得 ${QUAN_STAKE * 2} 文）`}
      </div>
      {!s.over && (
        <>
          <div className="quan-row">
            出几个指头：
            {HAND.map((h, k) => (
              <button key={k} className={s.mine === k ? 'on' : ''} onClick={() => ((s.mine = k), bump((n) => n + 1))}>
                {h} {k}
              </button>
            ))}
          </div>
          <div className="quan-row">
            喊：
            {QUAN_CALL.map((c, k) =>
              s.mine >= 0 && k >= s.mine && k <= s.mine + 5 ? (
                <button key={k} onClick={() => throwIt(k)}>
                  {c}（{k}）
                </button>
              ) : null,
            )}
            {s.mine < 0 && <span className="game-tip">先选出几个指头</span>}
          </div>
        </>
      )}
      {s.over && (
        <div className="quiz-opts">
          <button
            disabled={purse(sim.progress) < QUAN_STAKE}
            onClick={() => {
              st.current = { started: false, me: 0, him: 0, mine: -1, last: null, over: false };
              bump((k) => k + 1);
            }}
          >
            再来一局
          </button>
        </div>
      )}
      <div className="game-tip">你有 {purse(sim.progress)} 文</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 听书
export function Story({ title, lines, onClose }: { title: string; lines: string[]; onClose: () => void }) {
  return (
    <Frame title={title} onClose={onClose}>
      <div className="story-text">
        {lines.map((l, i) => (
          <p key={i} style={{ animationDelay: `${0.3 + i * 1.2}s` }}>
            {l}
          </p>
        ))}
      </div>
      <div className="game-tip">喝着茶听了一回书，气血回了两成。说到的地方记在大地图上了（M）。</div>
    </Frame>
  );
}

// ---------------------------------------------------------------- 人情簿 (a page of the codex)
const modelOf = (name: string) => folkByName(name)?.model ?? NPCS.find((n) => n.name === name)?.model ?? '';
export function PeopleBook({ sim }: { sim: Sim }) {
  const P = sim.progress;
  const st = erState(sim);
  const fv = Object.entries(fvAll(P))
    .filter(([, r]) => r.f > 0)
    .sort((a, b) => b[1].f - a[1].f);
  const doneN = ERRANDS.filter((e) => erDone(sim, e)).length;
  return (
    <>
      <div className="codex-pay">人情事办成 {doneN}/{ERRANDS.length} · 6 件得「古道热肠」，全办成得「有求必应」 · 知己 5 位「人缘极好」，15 位「四海之内皆兄弟」</div>
      <div className="cx-wall people">
        {ERRANDS.map((e) => {
          const k = st[e.id];
          const isDone = erDone(sim, e);
          const on = k !== undefined && !isDone;
          const met = (fvAll(P)[e.from]?.f ?? 0) > 0 || on || isDone;
          return (
            <div key={e.id} className={'cx-card' + (isDone ? ' got' : on ? ' on' : '')} title={on ? stepOf(sim, e)?.hint : ''}>
              <Pic src={facePic(modelOf(e.from))} name={e.from} dark={!met} />
              <b>{met ? e.title : '？？？'}</b>
              <span>{isDone ? `办成了 · ${shortName(e.from)}` : on ? stepOf(sim, e)?.hint : met ? `找${shortName(e.from)}${e.need ? `（先${FV_TIERS[e.need].name}）` : ''}` : '多跟乡亲聊聊'}</span>
            </div>
          );
        })}
      </div>
      <div className="codex-sub">乡亲 · 好感</div>
      {fv.length === 0 && <div className="game-tip">还没跟谁熟起来。天天打个招呼，送对了礼，就熟了。</div>}
      <div className="cx-wall people">
        {fv.map(([name, r]) => {
          const t = fvTier(P, name), folk = folkByName(name);
          const likes = folk && t >= 1 ? tasteOf(folk).like.slice(0, 3).map((id) => ITEMS[id]?.name).filter(Boolean).join('、') : '';
          return (
            <div key={name} className="cx-card got" title={likes ? `喜欢${likes}` : ''}>
              <Pic src={facePic(modelOf(name))} name={name} />
              <b>{shortName(name)}</b>
              <span className={`dialog-fv tier${t}`}>{FV_TIERS[t].name}</span>
              <i className="people-bar">
                <i style={{ width: `${r.f}%` }} />
              </i>
              {likes && <span>喜欢{likes}</span>}
            </div>
          );
        })}
      </div>
    </>
  );
}
export const DISH_IDS = DISHES.map((d) => d.id);
