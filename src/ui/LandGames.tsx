// 四方玩法's panels (game/landplay.ts): 斗蛊 with 阿朵 (pick your gu and a rival, then bite, coil or venom each round,
// reading the rival's tell) and 潜水采珠 (a breath that runs out, a needle to stop in the mark to pry each shell).
import { useEffect, useRef, useState } from 'react';
import type { Sim } from '../game/sim';
import { divePry, diveEnd, GU_FOES, GU_KINDS, GU_MOVES, guList, guRound, guStats, lp, startGudou } from '../game/landplay';
import { ITEMS } from '../game/economy';
import { done } from '../game/play';

function Box({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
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

export function Gudou({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [, setN] = useState(0);
  const bump = () => setN((k) => k + 1);
  const P = sim.progress, G = guList(P), L = lp(sim);
  const [mine, setMine] = useState(0);
  const rank = done(P)['gu:rank'] ?? 0;
  const [foe, setFoe] = useState(Math.min(rank, GU_FOES.length - 1));
  const g = L.gudou;
  const close = () => {
    L.gudou = null;
    onClose();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!L.gudou || L.gudou.over) return;
      const k = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (k >= 0) {
        guRound(sim, k);
        bump();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  if (!g)
    return (
      <Box title="斗蛊" onClose={close}>
        <div className="game-tip">咬克缠，缠克毒，毒克咬。看准对面蛊虫的动静再出手（它的样子三回里有两回是真的）。赢了你的蛊长一级。</div>
        <div className="gu-cols">
          <div>
            <h4>你的蛊</h4>
            {G.map((x, i) => {
              const st = guStats(x);
              return (
                <button key={i} className={'gu-pick' + (mine === i ? ' on' : '')} onClick={() => setMine(i)}>
                  {GU_KINDS[x.kind].name} · {x.lv} 级<span>气 {st.hp} · 力 {st.atk.toFixed(1)}</span>
                </button>
              );
            })}
          </div>
          <div>
            <h4>对手</h4>
            {GU_FOES.map((f, i) => (
              <button key={i} disabled={i > rank} className={'gu-pick' + (foe === i ? ' on' : '')} onClick={() => setFoe(i)}>
                {f.name} · {f.lv} 级<span>{i > rank ? '先赢下前一个' : i < rank ? '赢过' : '下一个'}</span>
              </button>
            ))}
          </div>
        </div>
        <button
          className="game-go"
          onClick={() => {
            startGudou(sim, foe, mine);
            bump();
          }}
        >
          开斗
        </button>
      </Box>
    );
  const me = G[g.mine], F = GU_FOES[g.foe];
  return (
    <Box title={`斗蛊 · ${F.name}`} onClose={close}>
      <div className="gu-bars">
        {[0, 1].map((k) => (
          <div key={k} className="gu-bar">
            <b>{k === 0 ? `你的${GU_KINDS[me.kind].name}` : F.name}</b>
            <div className="codex-bar">
              <i style={{ width: `${(g.hp[k] / g.max[k]) * 100}%`, background: k ? '#c0583e' : '#7fae4e' }} />
            </div>
            <em>
              {Math.ceil(g.hp[k])} / {g.max[k]}
            </em>
          </div>
        ))}
      </div>
      {!g.over && <div className="gu-tell">对面：{g.tell}……</div>}
      {!g.over ? (
        <div className="gu-moves">
          {GU_MOVES.map((m, i) => (
            <button
              key={m}
              onClick={() => {
                guRound(sim, i);
                bump();
              }}
            >
              {i + 1} · {m}
            </button>
          ))}
        </div>
      ) : (
        <div className="gu-moves">
          <button
            onClick={() => {
              L.gudou = null;
              bump();
            }}
          >
            再斗一场
          </button>
          <button onClick={close}>不斗了</button>
        </div>
      )}
      <div className="gu-log">
        {g.log.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </Box>
  );
}

export function Dive({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const L = lp(sim);
  const [, setN] = useState(0);
  const st = useRef({ x: 0, dir: 1, a: 0.4, w: 0.2, last: performance.now(), flash: '' });
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const D = lp(sim).dive;
      if (!D) return;
      const now = performance.now(), dt = Math.min(0.1, (now - st.current.last) / 1000);
      st.current.last = now;
      const S = st.current;
      S.x += S.dir * dt * (0.9 + (3 - D.left) * 0.25);
      if (S.x > 1) (S.x = 1), (S.dir = -1);
      if (S.x < 0) (S.x = 0), (S.dir = 1);
      D.breath -= dt;
      if (D.breath <= 0 || D.left <= 0) {
        diveEnd(sim);
        onClose();
        return;
      }
      setN((k) => k + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const key = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        pry();
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pry = () => {
    const D = lp(sim).dive, S = st.current;
    if (!D) return;
    const hit = S.x >= S.a && S.x <= S.a + S.w;
    divePry(sim, hit);
    S.flash = hit ? '撬开了！' : '滑了一下，费了口气';
    if (hit) {
      S.w = Math.max(0.1, S.w - 0.03);
      S.a = 0.05 + Math.random() * (0.9 - S.w);
    }
  };
  const D = L.dive;
  if (!D) return null;
  const S = st.current;
  const up = () => {
    diveEnd(sim);
    onClose();
  };
  return (
    <Box title="潜水采珠" onClose={up}>
      <div className="game-tip">在指针走进金色那段时撬（空格或点按钮）。撬偏了要费两口气。{D.max > 12 ? '含着避水珠，气长得很。' : '（东海敬重后陈三伯卖避水珠，憋气久三倍）'}</div>
      <div className="dive-breath">
        气
        <div className="codex-bar">
          <i style={{ width: `${(D.breath / D.max) * 100}%`, background: '#5aa9d6' }} />
        </div>
        还剩 {D.left} 只蚌
      </div>
      <div className="dive-gauge">
        <div className="dive-mark" style={{ left: `${S.a * 100}%`, width: `${S.w * 100}%` }} />
        <div className="dive-needle" style={{ left: `${S.x * 100}%` }} />
      </div>
      <div className="dive-flash">{S.flash}</div>
      <div className="gu-moves">
        <button onClick={pry}>撬！</button>
        <button onClick={up}>浮上去</button>
      </div>
      {D.got.length > 0 && <div className="gu-log">采到：{D.got.map((id) => ITEMS[id]?.name).join('、')}</div>}
    </Box>
  );
}
