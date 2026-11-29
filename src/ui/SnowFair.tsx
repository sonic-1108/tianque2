import { useEffect, useState } from 'react';
import { save } from '../game/progress';
import type { Sim } from '../game/sim';
import { ITEMS, bag } from '../game/play';
import { FAIR_GAMES, PACK_ITEMS, bowPoint, bowScore, deliverFieldOrder, fairClaimed, fieldOrder, finishFair, iceBoard, packPasses, packScenario, packTotals, slideIce, type FairGame } from '../game/snowFair';

type Award = () => number;
const DIRECTIONS = [['↑', '北', 0, -1], ['←', '西', -1, 0], ['↓', '南', 0, 1], ['→', '东', 1, 0]] as const;

function IcePath({ sim, award }: { sim: Sim; award: Award }) {
  const [easy, setEasy] = useState(false);
  const [pos, setPos] = useState(0);
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState('');
  const map = iceBoard(sim.clock.day, easy);
  const move = (dx: number, dz: number) => {
    if (result) return;
    const next = slideIce(map, pos, dx, dz);
    if (next.pos === pos) return;
    setPos(next.pos);
    setMoves(moves + 1);
    if (next.end === 'x') setResult('撞上薄冰了，重走一次。');
    if (next.end === 'G') {
      const pay = easy ? 0 : award();
      setResult(`到达对岸 · ${moves + 1} 步${pay ? ` · 得 ${pay} 文` : ''}`);
    }
  };
  const reset = () => { setPos(0); setMoves(0); setResult(''); };
  return <>
    <p>选一个方向就会一路滑到岸边或石墙。避开裂冰，滑到旗子处。{easy && '练习路线不计算奖励。'}</p>
    <div className="snow-fair-grid" aria-label="冰面地图">
      {map.join('').split('').map((c, i) => <span key={i} className={c === '#' ? 'wall' : c === 'x' ? 'crack' : c === 'G' ? 'goal' : ''} aria-label={i === pos ? '你的位置' : c === '#' ? '石墙' : c === 'x' ? '裂冰' : c === 'G' ? '终点' : '冰面'}>
        {i === pos ? '●' : c === '#' ? '石' : c === 'x' ? '裂' : c === 'G' ? '旗' : ''}
      </span>)}
    </div>
    <div className="snow-fair-buttons">
      {DIRECTIONS.map(([arrow, name, x, z]) => <button key={name} onClick={() => move(x, z)} disabled={!!result}>{arrow} {name}</button>)}
      <button onClick={reset}>重走</button>
      <button onClick={() => { setEasy(!easy); reset(); }}>{easy ? '切回巡山路线' : '换练习路线'}</button>
    </div>
    <div role="status">{result || `已滑 ${moves} 步`}</div>
  </>;
}

function WindBow({ sim, award }: { sim: Sim; award: Award }) {
  const [arrows, setArrows] = useState<number[]>([]);
  const [t, setTime] = useState(0);
  const [result, setResult] = useState('');
  const { aim, wind } = bowPoint(t, arrows.length, sim.clock.day);
  const landing = Math.min(100, Math.max(0, aim + wind));
  const total = arrows.reduce((a, b) => a + b, 0);
  useEffect(() => {
    if (arrows.length >= 5) return;
    const start = performance.now();
    let id = 0;
    const draw = (now: number) => { setTime((now - start) / 1000); id = requestAnimationFrame(draw); };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [arrows.length]);
  const shoot = () => {
    if (arrows.length >= 5) return;
    const score = bowScore(aim, wind);
    setArrows([...arrows, score]);
    if (arrows.length === 4) {
      const best = sim.progress.done?.['snow-bow-best'] ?? 0;
      const nextTotal = total + score;
      if (nextTotal > best) {
        (sim.progress.done ??= {})['snow-bow-best'] = nextTotal;
        save(sim.progress);
      }
      const pay = nextTotal >= 30 ? award() : 0;
      setResult(`${nextTotal} 环${nextTotal > best ? ' · 新纪录' : ''}${pay ? ` · 得 ${pay} 文` : ''}`);
    }
  };
  return <>
    <p>风会把箭吹离准星。亮点是预计落点，接近靶心时放箭。五箭合计 30 环达标。</p>
    <div className="snow-fair-target" aria-hidden="true"><span style={{ left: `${aim}%` }} /><b style={{ left: `${landing}%` }}>●</b></div>
    <div className="snow-fair-buttons">
      <button disabled={arrows.length === 5} onClick={shoot}>放箭 · {arrows.length}/5</button>
      {arrows.length === 5 && <button onClick={() => { setArrows([]); setResult(''); }}>再来五箭</button>}
    </div>
    <div role="status">{result || `当前 ${total} 环 · 最好 ${sim.progress.done?.['snow-bow-best'] ?? 0} 环`}</div>
  </>;
}

function Pack({ sim, award }: { sim: Sim; award: Award }) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [result, setResult] = useState('');
  const target = packScenario(sim.clock.day), totals = packTotals(chosen);
  return <>
    <p>{target.name}。在重量上限内，凑足保暖、干粮和安全用品。</p>
    <div className="snow-fair-packing">
      {PACK_ITEMS.map((item, i) => <label key={item.name}>
        <input type="checkbox" checked={chosen.includes(i)} onChange={() => {
          setResult('');
          setChosen(chosen.includes(i) ? chosen.filter((j) => j !== i) : [...chosen, i]);
        }} />
        <strong>{item.name}</strong><small>{item.weight} 重{item.warm ? ` · 暖 +${item.warm}` : ''}{item.supply ? ` · 粮 +${item.supply}` : ''}{item.safety ? ` · 安全 +${item.safety}` : ''}</small>
      </label>)}
    </div>
    <div className="snow-fair-balance">负重 {totals.weight}/{target.max} · 保暖 {totals.warm}/{target.warm} · 干粮 {totals.supply}/{target.supply} · 安全 {totals.safety}/{target.safety}</div>
    <div className="snow-fair-buttons"><button onClick={() => {
      if (!packPasses(sim.clock.day, chosen)) { setResult('还没配齐，看看哪项低了或负重超了。'); return; }
      const pay = award();
      setResult(pay ? `配重合格 · 得 ${pay} 文` : '配重合格');
    }}>检查行囊</button></div>
    <div role="status">{result}</div>
  </>;
}

function Order({ sim, update }: { sim: Sim; update: () => void }) {
  const [result, setResult] = useState('');
  const order = fieldOrder(sim.clock.day), inv = bag(sim.progress);
  const need = Object.entries(order.items) as [string, number][];
  const claimed = fairClaimed(sim, 'order');
  return <>
    <p><strong>{order.name}</strong> · {order.note}</p>
    <div className="snow-fair-balance">{need.map(([id, count]) => `${ITEMS[id].name} ${inv[id] ?? 0}/${count}`).join(' · ')}</div>
    <div className="snow-fair-buttons"><button disabled={claimed || need.some(([id, count]) => (inv[id] ?? 0) < count)} onClick={() => {
      const pay = deliverFieldOrder(sim);
      if (pay) { setResult(`委托交付 · 得 ${pay} 文`); update(); }
    }}>{claimed ? '今日已交付' : '交给守山人'}</button></div>
    <div role="status">{result}</div>
  </>;
}

export function SnowFair({ sim }: { sim: Sim }) {
  const [game, setGame] = useState<FairGame>('ice');
  const [, setN] = useState(0);
  const update = () => setN((n) => n + 1);
  const award = () => {
    const amount = finishFair(sim, game);
    update();
    return amount;
  };
  return <div className="snow-fair">
    <nav className="snow-fair-buttons" aria-label="雪岭玩法">
      {FAIR_GAMES.map(({ id, name }) => <button key={id} aria-pressed={game === id} onClick={() => setGame(id)}>{name}</button>)}
    </nav>
    <div className="snow-fair-pane" key={game + sim.clock.day}>
      <small>{fairClaimed(sim, game) ? '今日奖励已领' : `今日达标奖励 ${FAIR_GAMES.find((g) => g.id === game)!.reward} 文`}</small>
      {game === 'ice' && <IcePath sim={sim} award={award} />}
      {game === 'bow' && <WindBow sim={sim} award={award} />}
      {game === 'pack' && <Pack sim={sim} award={award} />}
      {game === 'order' && <Order sim={sim} update={update} />}
    </div>
  </div>;
}
