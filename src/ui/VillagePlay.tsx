import { useEffect, useState } from 'react';
import type { Sim } from '../game/sim';
import { VILLAGE_GAMES, rewardVillageGame, villageClaimed, type VillageGame } from '../game/villagePlay';

type Finish = () => void;
const mod = (n: number, size: number) => ((n % size) + size) % size;

function Market({ day, finish }: { day: number; finish: Finish }) {
  const [answers, setAnswers] = useState<boolean[]>([]);
  const i = answers.length;
  if (i === 3) return <p role="status">{answers.filter(Boolean).length}/3 笔算对</p>;
  const apples = 2 + mod(day + i, 5), price = 3 + mod(day + i * 2, 5), cabbages = 1 + mod(day + i * 3, 4);
  const total = apples * price + cabbages * 4;
  const paid = Math.ceil((total + 1) / 10) * 10;
  const correct = paid - total;
  const options = [correct, correct + 2, correct + 4, correct + 7];
  return <>
    <p>第 {i + 1}/3 笔。客人买了 {apples} 个桃（每个 {price} 文）和 {cabbages} 棵白菜（每棵 4 文），给你 {paid} 文。要找回多少？</p>
    <div className="village-play-buttons">{options.map((_, j) => {
      const value = options[mod(j + day + i, options.length)];
      return <button key={value} onClick={() => {
        const next = [...answers, value === correct];
        setAnswers(next);
        if (next.length === 3 && next.filter(Boolean).length >= 2) finish();
      }}>{value} 文</button>;
    })}</div>
    {i > 0 && <p role="status">上一笔{answers[i - 1] ? '算对了' : '算错了'}。</p>}
  </>;
}

const NOTES = ['宫', '商', '角', '徵', '羽'];
function Music({ day, finish }: { day: number; finish: Finish }) {
  const sequence = [0, 2, 1, 4, 3].map((n) => NOTES[mod(n + day, NOTES.length)]);
  const [input, setInput] = useState<string[]>([]);
  const [show, setShow] = useState(true);
  const [error, setError] = useState(false);
  return <>
    <p>记住先生写的顺序，合上谱后依次选音。</p>
    {show ? <div className="village-play-buttons"><b>{sequence.join('　')}</b><button onClick={() => setShow(false)}>合上曲谱</button></div> :
      <div className="village-play-buttons">{NOTES.map((note) => <button disabled={error || input.length === sequence.length} key={note} onClick={() => {
        if (sequence[input.length] !== note) { setError(true); return; }
        setInput([...input, note]);
        if (input.length + 1 === sequence.length) finish();
      }}>{note}</button>)}</div>}
    <p role="status">{error ? '次序错了，看谱再试。' : `已排对 ${input.length}/${sequence.length} 音`}</p>
    {error && <button onClick={() => { setError(false); setInput([]); setShow(true); }}>重看曲谱</button>}
  </>;
}

const HERBS = [
  { name: '桂皮', watts: 4, scent: 1, price: 3 },
  { name: '陈皮', watts: 1, scent: 4, price: 2 },
  { name: '干姜', watts: 5, scent: 0, price: 4 },
  { name: '薄荷', watts: 0, scent: 5, price: 3 },
  { name: '红枣', watts: 2, scent: 2, price: 2 },
  { name: '白花', watts: 1, scent: 3, price: 1 },
];
const HERB_TARGETS = [[5, 5, 5], [6, 3, 5], [2, 7, 3]];
function Herbs({ day, finish }: { day: number; finish: Finish }) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [hint, setHint] = useState('');
  const [w, a, budget] = HERB_TARGETS[mod(day, HERB_TARGETS.length)];
  const totals = chosen.reduce(([x, y, z], n) => [x + HERBS[n].watts, y + HERBS[n].scent, z + HERBS[n].price], [0, 0, 0]);
  return <>
    <p>从药台选两样。练习配方要求暖性 {w}、香气 {a}，成本至多 {budget} 文。</p>
    <div className="village-play-options">{HERBS.map((item, i) => <label key={item.name}>
      <input type="checkbox" checked={chosen.includes(i)} disabled={chosen.length === 2 && !chosen.includes(i)} onChange={() => {
        setChosen(chosen.includes(i) ? chosen.filter((n) => i !== n) : [...chosen, i]);
        setHint('');
      }} /> {item.name}<small>暖 {item.watts} · 香 {item.scent} · {item.price} 文</small>
    </label>)}</div>
    <p>目前暖 {totals[0]} · 香 {totals[1]} · {totals[2]} 文</p>
    <button disabled={chosen.length !== 2} onClick={() => {
      if (totals[0] === w && totals[1] === a && totals[2] <= budget) { setHint('配方验过了。'); finish(); }
      else setHint('配方没对上，可以换一组。');
    }}>交给慧明</button>
    <p role="status">{hint}</p>
  </>;
}

function Smith({ day, finish }: { day: number; finish: Finish }) {
  const [t, setT] = useState(0);
  const [hits, setHits] = useState<boolean[]>([]);
  useEffect(() => {
    if (hits.length >= 5) return;
    const start = performance.now();
    let frame = 0;
    const draw = (now: number) => { setT((now - start) / 1000); frame = requestAnimationFrame(draw); };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [hits.length]);
  const sweet = 48 + mod(day + hits.length * 3, 13) - 6;
  const needle = 50 + Math.sin(t * (2.4 + hits.length * .4)) * 46;
  const score = hits.filter(Boolean).length;
  return <>
    <p>当指针进入青色区时落锤。五锤中至少打准三锤。</p>
    <div className="village-play-timing" aria-hidden="true">
      <span style={{ left: `${sweet - 9}%`, width: '18%' }} /><i style={{ left: `${needle}%` }} />
    </div>
    <button disabled={hits.length >= 5} onClick={() => {
      const good = Math.abs(needle - sweet) <= 9;
      const next = [...hits, good];
      setHits(next);
      if (next.length === 5 && score + Number(good) >= 3) finish();
    }}>落锤 · {hits.length}/5</button>
    <p role="status">打准 {score} 锤{hits.length === 5 && score < 3 ? ' · 还差一点' : ''}</p>
  </>;
}

const SHAPES = [
  [10, 12, 0, 0, 0, 3, 12, 0, 0, 0, 3, 12, 0, 0, 0, 3],
  [12, 0, 0, 0, 3, 12, 0, 0, 0, 3, 12, 0, 0, 0, 3, 10],
  [10, 10, 12, 0, 0, 0, 5, 0, 0, 0, 5, 0, 0, 0, 3, 10],
];
const drawPipe = (bits: number) => ({ 3: '└', 5: '│', 6: '┌', 9: '┘', 10: '─', 12: '┐' })[bits as 3] ?? '';
const rotate = (bits: number) => ((bits << 1) & 15) | (bits >> 3);
function connected(board: number[]) {
  let at = 0, entered = 8;
  const visited = new Set<number>();
  while (!visited.has(at)) {
    visited.add(at);
    if (!(board[at] & entered)) return false;
    const next = board[at] ^ entered;
    if (next === 2 && at === 15) return true;
    if ((next === 1 && at < 4) || (next === 2 && at % 4 === 3) || (next === 4 && at >= 12) || (next === 8 && at % 4 === 0)) return false;
    if (next === 1) { at -= 4; entered = 4; }
    else if (next === 2) { at++; entered = 8; }
    else if (next === 4) { at += 4; entered = 1; }
    else if (next === 8) { at--; entered = 2; }
    else return false;
  }
  return false;
}
function Water({ day, finish }: { day: number; finish: Finish }) {
  const shape = SHAPES[mod(day, SHAPES.length)];
  const [board, setBoard] = useState(() => shape.map((bits, n) => {
    for (let k = 0; k < mod(day + n * 3 + 1, 4); k++) bits = rotate(bits);
    return bits;
  }));
  const [hint, setHint] = useState('');
  return <>
    <p>点渠板旋转它。让水从左上角的入水口一路通到右下角的田口。</p>
    <div className="village-play-water" aria-label="水渠地图">{board.map((bits, i) =>
      <button key={i} disabled={!bits} onClick={() => {
        setBoard(board.map((b, n) => n === i ? rotate(b) : b));
        setHint('');
      }} aria-label={i === 0 ? '旋转入水口' : i === 15 ? '旋转田口' : `旋转第 ${i + 1} 格`}>{drawPipe(bits)}{i === 0 && <small>入水</small>}{i === 15 && <small>田口</small>}</button>)}</div>
    <button onClick={() => {
      if (connected(board)) { setHint('水进田了。'); finish(); }
      else setHint('水路还有断口。');
    }}>放水验渠</button>
    <p role="status">{hint}</p>
  </>;
}

export function VillagePlay({ sim, game }: { sim: Sim; game: VillageGame }) {
  const [day] = useState(() => sim.clock.day);
  const [attempt, setAttempt] = useState(0);
  const [won, setWon] = useState(false);
  const [pay, setPay] = useState(0);
  const finish = () => {
    setPay(rewardVillageGame(sim, game, day));
    setWon(true);
    if (sim.villageGameWon(game)) sim.game = null;
  };
  const opts = { day, finish };
  return <div className="village-play">
    <small>{villageClaimed(sim, game) ? '今日奖励已领，可再练习' : `今日达标奖励 ${VILLAGE_GAMES[game].reward} 文`}</small>
    <div key={attempt}>
      {game === 'market' && <Market {...opts} />}
      {game === 'music' && <Music {...opts} />}
      {game === 'herbs' && <Herbs {...opts} />}
      {game === 'smith' && <Smith {...opts} />}
      {game === 'water' && <Water {...opts} />}
    </div>
    {won && <p role="status">达标{pay > 0 && ` · 得 ${pay} 文`}</p>}
    <button className="village-play-retry" onClick={() => { setAttempt(attempt + 1); setWon(false); setPay(0); }}>重来</button>
  </div>;
}
