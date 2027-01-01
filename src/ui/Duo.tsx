import { Cover, Glyph, Tactical } from './DuoArt';
import { useState } from 'react';
import { coop, myName } from '../net/coop';
import { bonus, paidToday } from '../net/duoRoom';
import { games, modes, faces, blades, legal, type Board, type Seat, type Mode } from '../game/duo';
import type { Sim } from '../game/sim';
import './duo.css';

function Mountains() {
  return (
    <svg className="duo-art" viewBox="0 0 560 100" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <circle fill="#f3dba0" cx="450" cy="40" r="28" />
      <path fill="#78988a" d="M270 100L360 44l12 5 42-26 18 18 19 14 30-9 36-13 50 46V100Z" />
      <path fill="#38635e" d="M182 100L329 55l38 11 34-15 46 19 38-11 55-36 28 9v70Z" />
      <path fill="#122e32" d="M239 100l122-28 43 13 42-6 64-29 54 29v22Z" />
      <path stroke="#ffe2a4" fill="none" d="M374 19q8 1 9 5q3-5 10-6m-32 13q6 0 8 4q2-5 7-5" />
      <g transform="translate(500,55)" fill="#172f31">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(0 ${-i * 9}) scale(${1 - i * 0.14})`}>
            <path d="M-16-12 Q-10-9 0-17 Q10-9 16-12L10-8H7V2H-7V-8H-10Z" />
            <path stroke="#e6b570" strokeWidth="2" d="M-4-7v4m4-4v4m4-4v4" />
          </g>
        ))}
      </g>
    </svg>
  );
}
function Boat({ b }: { b: Board }) {
  const dx = (n: number) => 46 + n * 92;
  return (
    <div className="duo-water">
      <svg viewBox="0 0 460 134" role="img" aria-label={`船在第 ${b.boat + 1} 道，安全水道在第 ${b.gate + 1} 道`}>
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i} transform={`translate(${dx(i)} 0)`}>
            {i < 4 && <path stroke="#a1d7cc" opacity=".4" strokeDasharray="3 6" d="M46 3V128" />}
            {i === b.gate ? (
              <g fill="#ffdb85">
                <path d="M-25 12h3v33h-3zm47 0h3v33h-3Z" />
                <text y="34">渡口</text>
              </g>
            ) : (
              <g>
                <path fill="#132c35" stroke="#75948c" d="M-32 40L-16 19l7 4L2 9l16 22 6-4 9 13Z" />
                <path fill="#537373" d="M-32 40L-16 19l-6 14 13-10L2 9l-3 14-11 17Z" />
              </g>
            )}
            <path
              fill="none"
              stroke="#92d7cb"
              opacity=".56"
              d="M-29 46q8-3 15 0t15 0t15 0t15 0m-53 9h25m-31 35h20m28-16h13"
            />
            <text y="127" fill="#cee7d9">
              {i + 1}
            </text>
          </g>
        ))}
        <g className="duo-boat" style={{ transform: `translate(${dx(b.boat)}px, 88px)` }}>
          <path d="M-30 0Q0 8 30 0L19 12H-19Z" fill="#a84929" stroke="#f8d08c" strokeWidth="2" />
          <path fill="#fff1bb" d="M-3-29L-19-3H-3Zm4-4Q18-18 17-4H1Z" />
          <path d="M-1-34V4" stroke="#e2ad60" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}
function report(b: Board, me: Seat) {
  if (b.mode === 'dragon') return b.result === 'pass' ? '双剑镇潮，恶蛟归海！' : '阵法已破，再试一局';
  if (b.result === 'pass') return b.mode === 'boat' ? '平安靠岸，八道礁尽过！' : '十六灯影，悉数归匣！';
  if (b.result === 'lose') return b.mode === 'boat' ? '船身破损，渡潮失败' : '灯会散场，尚有未合的灯影';
  if (b.result === 'draw') return '平分秋色';
  return b.result === me ? '你赢了这一场' : '对方技高一筹';
}
export function Duo({ sim, party, redraw }: { sim: Sim; party: () => void; redraw: () => void }) {
  const [preview, choose] = useState<Mode>('dragon');
  const [selected, pick] = useState('');
  const { duo, peers, role, relay } = coop,
    b = duo.board,
    host = role === 'host',
    me = host ? 0 : 1;
  const peer = peers.find((p) => p.gid === selected) ?? peers[0];
  function invite(mode: Mode) {
    if (!host || !peer) return;
    duo.invite(sim, relay, mode, peer.gid, [myName(sim), peer.name]);
    redraw();
  }
  if (!b)
    return (
      <div className="duo">
        <div className="duo-head">
          <Mountains />
          <strong>双人江湖</strong>
          <span>两人一桌　·　无需前置任务</span>
        </div>
        <div className="online-row">
          {role === 'off' ? (
            <button className="hot" onClick={party}>
              开房间 / 输入房间号
            </button>
          ) : (
            <>
              <b>房间 {coop.room.slice(2)}</b>
              {host && peer ? (
                <label>
                  邀谁{' '}
                  <select value={peer.gid} onChange={(e) => pick(e.target.value)}>
                    {peers.map((p, i) => (
                      <option key={p.gid} value={p.gid}>
                        {i + 1} · {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span>{host ? '把房间号告诉朋友，等对方加入' : sim.netGuest ? '等待房主邀请' : coop.status}</span>
              )}
              <button onClick={party}>组队管理</button>
            </>
          )}
        </div>
        <div className="duo-gallery">
          {modes.map((m) => (
            <button key={m} onClick={() => choose(m)} aria-pressed={preview === m}>
              <Cover mode={m} />
              <em>{games[m].type}</em>
              <strong>{games[m].name}</strong>
              <small>{paidToday(sim, m) ? '今日已领' : '◈ ' + bonus}</small>
            </button>
          ))}
        </div>
        <div className="duo-intro">
          <div>
            <b>{games[preview].summary}</b>
            <br />
            <small>
              {sim.progress.done?.['duoWon_' + preview] ? '◆ 已获' : '胜得'}「{games[preview].title}」
            </small>
          </div>
          {host && peer ? (
            <button onClick={() => invite(preview)}>邀战</button>
          ) : role === 'off' ? (
            <button onClick={party}>去组队</button>
          ) : (
            <small>{host ? '等队友加入' : '由房主邀战'}</small>
          )}
        </div>
        <details className="duo-info">
          <summary>玩法与奖励</summary>
          <p>{games[preview].rules}</p>
          <p>协作通关或打完对决，每项每天奖励 {bonus} 文，北京时间零点刷新。五项都赢过可得「五绝同游」。</p>
          <p>联机时外面仍会发生战斗，请在安全处入座。</p>
        </details>
      </div>
    );
  const mode = games[b.mode],
    other = 1 - me,
    ended = b.phase === 'end',
    waiting = b.phase === 'invite';
  const move = (n: number) => {
    duo.move(sim, relay, coop.gid, b, n);
    redraw();
  };
  const remaining = Math.max(0, Math.ceil((duo.until - Date.now()) / 1000));
  const rematch = () => {
    const partner = peers.find((p) => p.gid === duo.table?.gid);
    move(-2);
    if (partner) duo.invite(sim, relay, b.mode, partner.gid, [myName(sim), partner.name]);
    redraw();
  };
  const order = b.lead === me;
  const myTurn =
    b.mode === 'four' ? order : b.picks[me] === -1 && (b.mode !== 'pairs' || order || b.picks[other] !== -1);
  const roleName = (seat: Seat) =>
    b.mode === 'four'
      ? seat === 0
        ? '● 黑棋'
        : '○ 白棋'
      : b.mode === 'boat'
        ? seat === b.lead
          ? '舵手'
          : '桨手'
        : b.mode === 'pairs'
          ? seat === b.lead
            ? '先翻'
            : '后翻'
          : '';
  const labels = b.mode === 'sword' ? blades : order ? ['向左', '直行', '向右'] : ['收桨 · 0', '轻划 · 1', '全力 · 2'];
  return (
    <div className="duo">
      <div className="duo-head">
        <Mountains />
        <strong>{mode.name}</strong>
        <span>
          {mode.type}　·　{waiting ? '邀约' : ended ? '终局' : '第 ' + b.round + ' 回'}　·　{remaining} 秒
          {waiting ? '可应邀' : ended ? '后收桌' : '无操作收桌'}
        </span>
      </div>
      <div className="duo-names">
        {([0, 1] as const).map((i) => (
          <div key={i}>
            <b>
              {b.names[i]}
              {i === me ? '（你）' : ''}
            </b>{' '}
            {b.mode === 'sword' ? (
              <>
                气血 {b.hp[i]} · 气 {b.qi[i]}
              </>
            ) : (
              roleName(i)
            )}
            {b.mode === 'sword' && <meter min="0" max="9" value={b.hp[i]} />}
            {!waiting && !ended && b.picks[i] !== -1 && <small> ✓ 已选</small>}
          </div>
        ))}
      </div>
      {waiting ? (
        <>
          <Cover mode={b.mode} />
          <p>{mode.story}</p>
        </>
      ) : (
        <>
          {(b.mode === 'four' || b.mode === 'dragon') && <Tactical b={b} me={me} move={move} />}
          {b.mode === 'sword' && (
            <div className="duo-spar">
              <Cover mode="sword" key={b.round} hit={b.last.length > 0} />
              {b.last.map((n, i) => (
                <span key={i}>
                  <Glyph i={8 + n} />
                  {blades[n]}
                </span>
              ))}
            </div>
          )}
          {b.mode === 'boat' && (
            <>
              <Boat b={b} />
              <div className="duo-status">
                船身 {b.hp[0]} / 3　
                {ended ? (
                  '已收桨'
                ) : (
                  <>
                    第 {b.round} / 8 关　潮流 {['← 左移一格', '平潮', '右移一格 →'][b.current + 1]}
                  </>
                )}
              </div>
              {!ended && (
                <div>
                  船在 {b.boat + 1} 道，目标 {b.gate + 1} 道。
                  {b.picks[b.lead] !== -1 ? '舵手已选' + ['向左', '直行', '向右'][b.picks[b.lead]] : ''}{' '}
                  {b.picks[1 - b.lead] !== -1 ? '桨手已选 ' + b.picks[1 - b.lead] + ' 格' : ''}
                </div>
              )}
            </>
          )}
          {b.mode === 'pairs' && (
            <>
              <div className="duo-grid">
                {b.cards.map((v, k) => (
                  <button
                    key={k}
                    disabled={!legal(b, me, k)}
                    className={v < 0 ? '' : b.last.includes(k) || b.picks.includes(k) ? 'flipped' : 'paired'}
                    onClick={() => move(k)}
                    aria-label={`第${k + 1}张 ${faces[v] ?? '未翻'}`}
                  >
                    <span className="duo-face" key={v}>
                      {v < 0 ? (
                        <>
                          <i>✧</i>
                          <small>{k + 1}</small>
                        </>
                      ) : (
                        <Glyph i={v} />
                      )}
                    </span>
                  </button>
                ))}
              </div>
              <div>
                灯影 {b.matches} / 8 对　轮次 {b.round} / 16
              </div>
            </>
          )}
          {b.log && (
            <div aria-live="polite" className="duo-log">
              {b.log}
            </div>
          )}
          {!ended && (
            <div className="duo-status">
              {myTurn
                ? b.mode === 'four'
                  ? '轮到你落子'
                  : b.mode === 'dragon'
                    ? '选剑夹击 · 避开红雷 · 绿莲回血'
                    : b.mode === 'pairs'
                      ? '轮到你翻牌'
                      : b.mode === 'boat'
                        ? '你来' + (order ? '选方向' : '决定划几格')
                        : '选好招式后自动锁定'
                : b.mode === 'sword'
                  ? '已锁定「' + blades[b.picks[me]] + '」，等对方出招'
                  : '等搭档行动…'}
            </div>
          )}
          {(b.mode === 'boat' || b.mode === 'sword') && !ended && (
            <div className="online-row">
              {labels.map((name, j) => (
                <button
                  key={j}
                  className={b.picks[me] === j ? 'hot' : ''}
                  disabled={!legal(b, me, j)}
                  onClick={() => move(j)}
                >
                  <Glyph i={b.mode === 'sword' ? 8 + j : order ? 12 + j : 1} />
                  {name}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {ended ? (
        <>
          <strong className="duo-status">{report(b, me)}</strong>
          <p>{duo.receipt}</p>
        </>
      ) : (
        <details className="duo-info" open={waiting}>
          <summary>怎么玩</summary>
          <p>{mode.rules}</p>
        </details>
      )}
      <div className="online-row">
        {waiting &&
          (host ? (
            <b>等待对方应邀</b>
          ) : (
            <button className="hot" onClick={() => move(-1)}>
              应邀入局
            </button>
          ))}
        {ended && host && (
          <button className="hot" onClick={rematch}>
            再邀一局
          </button>
        )}
        <button onClick={() => move(-2)}>{waiting ? (host ? '撤回邀请' : '婉拒') : ended ? '收桌' : '退出本局'}</button>
      </div>
      {!ended && <small>按 Esc 暂时收起，按 O 回到桌前。</small>}
    </div>
  );
}
