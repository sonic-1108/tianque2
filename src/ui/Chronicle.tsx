// The optional daily outing shares the world chronicle, above its dated entries.
import type { Sim } from '../game/sim';
import { dateOf } from '../game/life';
import { weatherName } from '../game/clock';
import { journeyToday, JOURNEY_PAY } from '../game/journey';
import { VILLAGE_GAMES } from '../game/villagePlay';
import { placed } from '../game/explore';
import { goalPos, questTarget } from '../game/quests';
import { DENS, menNameOf } from '../game/foes';
import { setWay, type Way } from '../game/folk';
import { bestKey, depart, retry } from '../game/odyssey';
import './journey.css';

export function Chronicle({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const list = [...sim.chronicle].reverse();
  const today = journeyToday(sim.progress);
  const game = VILLAGE_GAMES[today.game];
  const keeper = sim.fighters.find(f => f.team === 'npc' && f.name === game.keeper && f.hp > 0);
  const home = goalPos({ type: 'villageGame', game: today.game });
  const site = placed().sites.find(s => s.id === today.site);
  const quest = sim.quest(), at = quest && questTarget(sim);
  const den = DENS[0];
  const route = (way: Way) => {
    setWay(sim, way);
    sim.toast(`已标记「${way.label}」 · ${sim.indoor >= 0 ? '出门后' : ''}看小地图指路`);
    onClose();
  };
  const tasks = [
    {
      title: game.name, done: today.played,
      hint: `找${game.keeper}，按 F 对话，选「${game.name}」并达标。`,
      way: home && { label: game.keeper, x: keeper?.pos[0] ?? home[0], z: keeper?.pos[2] ?? home[1], follow: keeper?.id },
      button: '找人',
    },
    {
      title: `${site?.name ?? '村中'}留影`, done: today.photographed,
      hint: '在户外按 L，核对画面上方地名后按空格拍照。拍过也算。',
      way: site && { label: site.name, x: site.x, z: site.z },
      button: '去拍照',
    },
    {
      title: '江湖历练', done: today.fought,
      hint: sim.netGuest ? '回到自己的江湖后，完成一段主线或击败 3 名敌人。' :
        `${quest ? '完成主线「' + quest.title + '」，或' : ''}击败 3 名敌人（${today.kills}/3）。切磋不计。`,
      way: sim.netGuest ? null : at ? { label: quest.title, x: at[0], z: at[1] } : { label: menNameOf(den) + '营地', x: den.x, z: den.z },
      button: at ? '跟主线' : '去营地',
    },
  ];
  return (
    <div className="chron" onClick={onClose}>
      <div className="chron-book journey-book" role="dialog" aria-label="江湖志" onClick={(e) => e.stopPropagation()}>
        <button className="journey-close" aria-label="关闭江湖志" onClick={onClose}>×</button>
        <h2>江湖志</h2>
        <div className="odyssey-links">
          {sim.crossing ? <>
            <button onClick={()=>{retry(sim);onClose();}}>重走此境 <small>重新计时</small></button>
            <button onClick={()=>{sim.leaveRoom();onClose();}}>归返江湖 <small>回到出发处</small></button>
          </> : (['peak','tide'] as const).map(id=>{
            const best=sim.progress.done?.[bestKey(id)];
            return <button key={id} onClick={()=>{if(depart(sim,id))onClose();}}>
              {id==='peak'?'天衡云阙':'镜月灯洲'} <span>›</span>
              <small>{id==='peak'?'穿越八道风门':'唤醒五盏莲灯'} · {best?(best/100).toFixed(2)+' 秒':'首通 180 文'}</small>
            </button>;
          })}
        </div>
        {!sim.crossing && <p className="odyssey-note">单人秘境 · 在户外下马、下船后点选出发，按 J 可随时返回。</p>}
        <section aria-label="今日游历">
          <header className="journey-head">
            <h3>今日游历</h3>
            <span>{today.paid ? `${JOURNEY_PAY} 文已入账` : `任做两项得 ${JOURNEY_PAY} 文 · ${today.count}/2`}</span>
          </header>
          {tasks.map(({ title, hint, done, way, button }, i) => (
            <div className={'journey-task' + (done ? ' complete' : '')} key={title}>
              <span aria-hidden="true">{done ? '✓' : '壹贰叁'[i]}</span>
              <div><b>{title}</b>{!done && <p>{hint}</p>}</div>
              {done ? <strong>已完成</strong> : way && <button onClick={() => route(way)}>{button}</button>}
            </div>
          ))}
          <p className="journey-note">累计游历 {today.days} 天，间断也保留。每天北京时间零点更新。</p>
        </section>
        <div className="chron-now">
          今 · {dateOf(sim.clock)} · {sim.clock.shichen}时 · {weatherName(sim.weather)}
        </div>
        {list.length === 0 && <div className="chron-row">尚无记载。</div>}
        {list.map((e, i) => (
          <div key={i} className="chron-row">
            <div className="chron-d">{e.d}</div>
            <div>{e.text}</div>
          </div>
        ))}
        <div className="chron-hint">J 或 Esc 关闭</div>
      </div>
    </div>
  );
}
