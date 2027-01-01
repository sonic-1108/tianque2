import { coast } from '../game/tideData';
import { tideHint,tideSite } from '../game/tideStory';
import {seaStart,seaVisit,nearProcession} from '../game/seaVisit';
import { bullMarker } from './bullMarker';
import { bullPatrol } from '../game/bullPatrol';
import {audience,duelDuration,arena,voidDoor,kings,sign,BuddhaCourt} from '../game/celestials';
import {moves,phase} from '../game/royalVisit';
import {ascent,sites,stars,riteText,beats,beatPosition,pointer,orbitWindow,beatWindow} from '../game/lanternCourt';
// On-screen: health and inner strength, level and experience, the six-slot bar with cooldowns, the target, messages,
// a minimap. Reads the sim ten times a second.
import { hansiLine } from '../game/hansi';
import { GOLD, juggleOf } from '../game/juggle';
import { isRed, MAX_NODES, nodesOf } from '../game/bossmind';
import { lpLine } from '../game/landplay';
import { dgLine } from '../game/dungeon';
import { twLine } from '../game/twin';
import { EndBar } from './Endgame';
import { look } from '../render/Scene';
import {reel,kiteGoal,safeLine,courierPath, stations, lastStation, runTarget, runLimit, bestTime} from '../game/skytrail';
import { bells, bellMask, trail, east, pulse, hitZone, CX } from '../game/falls';
import { GATES, lit } from '../game/gates';
import { world } from '../net/world';
import { CT_POS } from '../game/court';
import { RIVALS, VLEVELS } from '../game/jianghu';
import { ERA, SEASONS, weatherName } from '../game/clock';
import { useEffect, useRef } from 'react';
import { journeyToday } from '../game/journey';
import { toggleGfxPanel } from '../render/gfx';
import type { Sim } from '../game/sim';
import { ULT_CHARGE } from '../game/sim';
import { SKILLS } from '../game/skills';
import { DENS, FOE_KINDS, bossNameOf, menNameOf } from '../game/foes';
import { giantCast, giantOf, giantOpen, giantPhase } from '../game/giants';
import { WORLD_R } from '../game/world';
import { INNER_R, ROADS } from '../game/layout';
import { OUTER_ROADS, TOWNS } from '../game/outer';
import { PLACES } from '../game/places';
import { points, ridgeX, bestKey } from '../game/odyssey';
import { ROOMS } from '../game/interiors';
import { NPCS, QUESTS, questTarget } from '../game/quests';
import { VILLAGE_GAMES } from '../game/villagePlay';
import { snowRouteStatus } from '../game/snowRoute';
import { heroOf } from '../game/heroes';
import { BAR_KEYS, spFree } from '../game/progress';
import { eventLine } from '../game/events';
import { errandLine, errandWays } from '../game/errands';
import { SAGAS, sagaWays } from '../game/sagas';
import { dirWord, freshRumors, wayOf } from '../game/folk';
import { BLESS, inLunhui } from '../game/lunhui';
import { realmName, xw, xwFor, xwFree, xwOpen } from '../game/xiuwei';
import { cam } from '../render/Scene';
import { coop, mateName, mates } from '../net/coop';
import { team } from '../render/Team';

const KEYS = BAR_KEYS;

function BellMeter({ sim, bell }: { sim: Sim; bell: number }) {
  const marker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const move = () => {
      if (marker.current) marker.current.style.left = 100 * pulse(sim, bell) + '%';
      frame = requestAnimationFrame(move);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [sim, bell]);
  return (
    <div style={{ position: 'relative', height: 8, background: '#526363', margin: '10px 0 4px' }}>
      <div
        style={{
          position: 'absolute',
          left: 50 - hitZone * 100 + '%',
          width: 200 * hitZone + '%',
          height: '100%',
          background: '#edaf47',
        }}
      />
      <div
        ref={marker}
        style={{
          position: 'absolute',
          top: -4,
          transform: 'translateX(-50%)',
          width: 6,
          height: 16,
          borderRadius: 3,
          background: 'white',
        }}
      />
    </div>
  );
}

function CelestialGuide({sim}:{sim:Sim}){
 if(sim.dialog>=0||sim.game)return null;
 const [x,,z]=sim.player.pos,room=ROOMS[sim.indoor];
 let line='';
 if(room?.theme==='void'){
 const next=BuddhaCourt.find(k=>Math.hypot(x-room.ox-k.x,z-room.oz-k.z)<k.size*3.1+4);
 line='虚空领地 · '+(next?.name??'莲华法界　沿金纹回到南侧光门可离开');
 }else if(!room){
 const site=tideSite(x,z);
 if(site>=0 && sim.giantFight<0) return <div className="talk-hint" style={{top:'12%',bottom:'auto',color:'#ffdf98',textAlign:'center',pointerEvents:'none'}}>三更还潮 · {coast[site].name}　{tideHint(sim,site)}</div>;
 const ms=Date.now(),a=audience(ms);
 const visit=seaVisit(a.duel);
 const ring=Math.hypot(x-arena.x,z-arena.z)<42;
 if(visit&&!a.fighting&&(ring||nearProcession(x,z))){
 line=visit.label+'　'+(visit.arriving?'距开战 '+Math.ceil(3600-a.duel)+' 秒':'星轮台西岸')+'　Y '+(sim.watchingDuel?'退出跟拍':'跟拍龙王');
 }else if(ring||sim.watchingDuel){
 const left=Math.ceil((a.fighting?duelDuration:3600)-a.duel);
 line=a.fighting?'真假斗法 · 第 '+(1+Math.floor(a.duel/60))+' 回　'+moves[phase(a.duel)]+'　'+Math.floor(left/60)+'分'+(left%60)+'秒　'+(sim.watchingDuel?'Y 退出观战':'Y 跟拍观战'):'星轮台 · 每整点斗法 15 分钟　距开战 '+Math.floor(left/60)+'分'+(left%60)+'秒　每小时 57 分西岸观龙';
 }else if(Math.hypot(x-voidDoor.x,z-voidDoor.z)<18)line='虚空领地 · 30 级可入　走到金色光门前按 F';
 else{
 const b=bullPatrol(ms), distance=Math.round(Math.hypot(x-b.x,z-b.z));
 const i=kings.findIndex(k=>Math.hypot(x-k.x,z-k.z)<(k===kings[0]?34:38));
 if(distance<32||i===1)line='牛魔王 · '+(b.resting?'停驻':'前往')+b.place+'　距你 '+distance+' 米 · M 查看位置';
 else if(i>=0)line=(i===0&&z<292?'绕过潭心石像，到洞底石座　':'')+sign(i,ms)+'（北京时间）';
 }
 }
 return line?<div className="talk-hint" style={{bottom:'auto',top:'15%',color:'#ffdd91',textAlign:'center',pointerEvents:'none'}}>{line}</div>:null;
}
function FallsGuide({ sim }: { sim: Sim }) {
  const [x, , z] = sim.player.pos;
  if (sim.indoor >= 0 || sim.dialog >= 0 || sim.game) return null;
  const r = sim.riteTrial,
    seals = sim.progress.done?.courtSeals ?? 0;
  if (r || (!sim.lightRun && z > 280 && z < 381 && Math.abs(x + 176) < 65)) {
    const h = r?.site === 2 ? stars[r.hits] : null;
    const width = r?.site === 0 ? beatWindow * 32 : (orbitWindow * 50) / Math.PI,
      center = r?.site === 0 ? 32 : 50;
    return (
      <div
        style={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#0c1c25df',
          padding: '12px 18px',
          border: '1px solid #ad8851',
          borderRadius: 8,
          textAlign: 'center',
          color: '#ffe3a1',
        }}
      >
        {r
          ? riteText(r)
          : sim.time - sim.finaleAt < 28
            ? '凤舞九霄 · 朝' + dirWord(-176 - x, 381 - z) + '方抬头看烟花'
            : '九霄灯阙 · 集齐三印，燃放凤凰烟花'}
        {h && (
          <div>
            {dirWord(h.x - x, h.z - z)} · {Math.round(Math.hypot(h.x - x, h.z - z))} 米
          </div>
        )}
        {!r && (
          <div style={{ fontSize: 14, marginTop: 5 }}>
            {sites.map((s, i) => (
              <span key={i} style={{ margin: '0 8px', color: seals & (1 << i) ? '#6cf6d0' : '#ffe9cc' }}>
                {seals & (1 << i) ? '✓ ' : ''}
                {s.name} {dirWord(s.x - x, s.z - z)} {Math.round(Math.hypot(s.x - x, s.z - z))}米
              </span>
            ))}
          </div>
        )}
        {r && r.site !== 2 && (
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              width: 320,
              height: 16,
              background: '#485052',
              marginTop: 10,
              borderRadius: 10,
            }}
          >
            <div
              style={{
                position: 'absolute',
                height: '100%',
                left: center - width + '%',
                width: 2 * width + '%',
                background: r.flash < 0 ? '#c44432' : '#329d8d',
              }}
            />
            {r.site === 0 &&
              beats.map((beat, i) => (
                <span
                  key={i}
                  style={{
                    position: 'absolute',
                    top: 2,
                    left: beatPosition(r.time, beat) + '%',
                    marginLeft: -6,
                    width: 12,
                    height: 12,
                    borderRadius: 9,
                    background: r.used & (1 << i) ? '#85ffae' : '#ffbf44',
                  }}
                />
              ))}
            <span
              style={{ position: 'absolute', height: '100%', width: 3, background: 'white', left: pointer(r) + '%' }}
            />
          </div>
        )}
      </div>
    );
  }
  if (sim.kite) {
    const k = sim.kite;
    return (
      <div
        style={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#10252be8',
          color: '#ffefd5',
          padding: '12px 19px',
          borderRadius: 6,
          textAlign: 'center',
          fontSize: 15,
        }}
      >
        云渡纸鸢 · 保持在青色区　{k.steady.toFixed(1)} / {kiteGoal} 秒
        <div
          style={{
            position: 'relative',
            height: 8,
            margin: '10px 0',
            background: 'linear-gradient(to right,#795847 28%,#4bb5a2 28% 72%,#795847 72%)',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: k.tension * 100 + '%',
              height: 16,
              width: 5,
              top: -4,
              background: safeLine(k.tension) ? 'white' : '#ffaf66',
            }}
          />
        </div>
        {k.pull ? '正在收线 →　按 F 放线' : '← 正在放线　按 F 收线'}
      </div>
    );
  }
  const run = sim.lightRun,
    target = runTarget(sim);
  if (run && target) {
    const elapsed = sim.time - run.start,
      left = Math.ceil(runLimit - elapsed);
    const best = bestTime(sim, run.dir);
    const dx = target.x - x,
      dz = target.z - z;
    return (
      <div
        style={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          transform: 'translateX(-50%)',
          padding: '10px 20px',
          background: '#0b2429e8',
          color: '#ffeaba',
          borderRadius: 6,
          fontSize: 16,
          textAlign: 'center',
        }}
      >
        云渡送灯　{run.dir === 1 ? run.next : lastStation - run.next} / {lastStation}　
        <span style={{ color: left <= 15 ? '#ff9371' : '#ffda77' }}>{Math.max(left, 0)} 秒</span>
        <div style={{ marginTop: 5, color: '#c4e8e0', fontSize: 14 }}>
          {target.name} · {dirWord(dx, dz)} {Math.round(Math.hypot(dx, dz))} 米
          {best ? '　最佳 ' + (best / 10).toFixed(1) + ' 秒' : ''}
        </div>
      </div>
    );
  }
  if (Math.hypot(x - reel.x, z - reel.z) < 28 && sim.player.pos[1] > 68 && !sim.touch) {
    const dx = reel.x - x,
      dz = reel.z - z;
    return (
      <div
        style={{
          position: 'absolute',
          top: '14%',
          left: '50%',
          transform: 'translateX(-50%)',
          background: '#10252be8',
          color: '#ffefd5',
          padding: '9px 16px',
          borderRadius: 6,
        }}
      >
        云渡阁 · 放纸鸢　{dirWord(dx, dz)} {Math.round(Math.hypot(dx, dz))} 米
      </div>
    );
  }
  if (Math.hypot(x - CX, z - 170) > 65 || sim.touch?.kind === 'courier') return null;
  const mask = bellMask(sim);
  const active = sim.touch?.kind === 'falls' && !(mask & (1 << sim.touch.id)) ? sim.touch.id : -1;
  return (
    <div
      style={{
        position: 'absolute',
        top: '14%',
        left: '50%',
        transform: 'translateX(-50%)',
        background: '#101e21db',
        borderRadius: 6,
        padding: '8px 14px',
        fontSize: 15,
        textAlign: 'center',
      }}
    >
      <span style={{ color: '#ffe6af' }}>听瀑谷 · {mask === 7 ? '三钟齐鸣' : '敲响三钟'}</span>
      {bells.map((b, i) => (
        <span key={i} style={{ marginLeft: 12, color: mask & (1 << i) ? '#8df6e6' : '#ffd05c' }}>
          {mask & (1 << i) ? '✓ ' : ''}
          {b.name}
        </span>
      ))}
      {active >= 0 && <BellMeter sim={sim} bell={active} />}
    </div>
  );
}

/** a 700 m window round the player, north up, over the owner's painted map; dens, roads, foes after you */
const MM_R = 350;
const mapImg = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: import.meta.env.BASE_URL + 'terrain_color.jpg' }) : null;
const worldImg = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: import.meta.env.BASE_URL + 'world_map.jpg' }) : null;
function Minimap({ sim }: { sim: Sim }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const id = setInterval(() => {
      const c = ref.current;
      if (!c) return;
      const g = c.getContext('2d')!;
      const S = c.width;
      const p = sim.player.pos;
      const sc = S / (sim.crossing ? 174 : MM_R * 2);
      const X = (x: number) => S / 2 + (x - p[0]) * sc;
      const Z = (z: number) => S / 2 + (z - p[2]) * sc;
      g.save();
      g.clearRect(0, 0, S, S);
      g.beginPath();
      g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
      g.clip();
      g.fillStyle = '#26301f';
      g.fillRect(0, 0, S, S);
      g.globalAlpha = 0.9;
      // the 4 km picture, and the owner's painted map over the old middle (where the window shows it)
      if (worldImg?.complete && worldImg.naturalWidth) {
        const k = worldImg.naturalWidth / (WORLD_R * 2);
        g.drawImage(worldImg, (p[0] - MM_R + WORLD_R) * k, (p[2] - MM_R + WORLD_R) * k, MM_R * 2 * k, MM_R * 2 * k, 0, 0, S, S);
      }
      if (mapImg?.complete && mapImg.naturalWidth) {
        const k = mapImg.naturalWidth / (INNER_R * 2);
        const x0 = Math.max(-INNER_R, p[0] - MM_R), x1 = Math.min(INNER_R, p[0] + MM_R), z0 = Math.max(-INNER_R, p[2] - MM_R), z1 = Math.min(INNER_R, p[2] + MM_R);
        if (x1 > x0 && z1 > z0) g.drawImage(mapImg, (x0 + INNER_R) * k, (z0 + INNER_R) * k, (x1 - x0) * k, (z1 - z0) * k, X(x0), Z(z0), (x1 - x0) * sc, (z1 - z0) * sc);
      }
      g.globalAlpha = 1;
      g.strokeStyle = 'rgba(240,220,170,0.75)';
      g.lineWidth = 1.5;
      for (const road of [...ROADS, ...OUTER_ROADS.map((r) => r.pts)]) {
        g.beginPath();
        road.forEach(([x, z], k) => (k ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
        g.stroke();
      }
      // the four lands' towns
      g.font = 'bold 10px serif';
      for (const t of Object.values(TOWNS)) {
        if (Math.abs(t.x - p[0]) > MM_R + 40 || Math.abs(t.z - p[2]) > MM_R + 40) continue;
        g.fillStyle = '#f1e2bd';
        g.strokeStyle = '#3a2a10';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(X(t.x), Z(t.z), 5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#fff3d6';
        g.fillText(t.name, X(t.x) - 15, Z(t.z) - 8);
      }
      for (const [i, d] of DENS.entries()) {
        if (d.boss && !d.peak && !(sim.progress.done as any)?.['bossf:' + i]) continue; // bosses: only once come upon
        if (d.peak) {
          // 天阙: a gold palace mark
          g.fillStyle = '#e8b54a';
          g.strokeStyle = '#3a2a10';
          g.lineWidth = 1.5;
          g.fillRect(X(d.x) - 6, Z(d.z) - 5, 12, 10);
          g.strokeRect(X(d.x) - 6, Z(d.z) - 5, 12, 10);
          g.fillStyle = '#3a2a10';
          g.font = 'bold 9px serif';
          g.fillText('阙', X(d.x) - 4.5, Z(d.z) + 3.5);
          continue;
        }
        g.fillStyle = d.boss ? '#111' : FOE_KINDS[d.kind].color;
        g.beginPath();
        g.arc(X(d.x), Z(d.z), d.boss ? 5 : 3.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = d.boss ? '#ff4040' : '#000';
        g.lineWidth = 1;
        g.stroke();
      }
      // waystations: a small house mark (rest there)
      g.font = 'bold 9px serif';
      const MARK: Partial<Record<string, string>> = { inn: '驿', jianzhong: '冢', tomb: '墓' };
      for (const pl of PLACES) {
        if (!MARK[pl.kind]) continue;
        g.fillStyle = '#f1e2bd';
        g.strokeStyle = '#3a2a10';
        g.lineWidth = 1;
        g.fillRect(X(pl.x) - 5, Z(pl.z) - 5, 10, 10);
        g.strokeRect(X(pl.x) - 5, Z(pl.z) - 5, 10, 10);
        g.fillStyle = '#5a2a10';
        g.fillText(MARK[pl.kind]!, X(pl.x) - 4.5, Z(pl.z) + 3.5);
      }
      if (sim.indoor < 0 && Math.abs(p[0]-CX)<420 && Math.abs(p[2]-176)<420) {
        g.save();
        g.strokeStyle = '#ffda93';
        g.lineWidth = 1.4;
        for (const path of [trail, east]) {
          g.beginPath();
          for (const [x,z] of path) g.lineTo(X(x),Z(z));
          g.stroke();
        }
        g.strokeStyle='#80dfcf';
        g.beginPath();
        for(const [x,z] of courierPath)g.lineTo(X(x),Z(z));
        g.stroke();
        g.strokeStyle='#ffb56b';
        for(const path of ascent){g.beginPath();for(const [x,z] of path)g.lineTo(X(x),Z(z));g.lineTo(X(-176),Z(335));g.stroke()}
        for(const [i,a] of sites.entries()){
          g.beginPath();g.arc(X(a.x),Z(a.z),3,0,Math.PI*2);
          g.fillStyle=(sim.progress.done?.courtSeals??0)&(1<<i)?'#66efdf':'#ffcf60';g.fill();
        }
        const next=runTarget(sim);
        for(const station of next?[next]:[stations[0],stations[lastStation]]){
          g.beginPath();g.arc(X(station.x),Z(station.z),next?5:3,0,2*Math.PI);
          g.fillStyle=next?'#ffbf44':'#90ffed';g.fill();
          g.strokeStyle='#1c3033';g.stroke();
        }
        bells.forEach(({x,z},i)=>{
          g.fillStyle = bellMask(sim)&(1<<i) ? '#87e4df':'#ffd05c';
          g.strokeStyle='#543624';
          g.beginPath();
          g.arc(X(x),Z(z),3.6,0,Math.PI*2);
          g.fill();
          g.stroke();
        });
        g.restore();
      }
      // 传送阵 (lit ones)
      for (const gt of GATES) {
        if (!lit(sim, gt)) continue;
        g.beginPath();
        g.arc(X(gt.x), Z(gt.z), 4.5, 0, Math.PI * 2);
        g.fillStyle = '#bfe8ff';
        g.fill();
        g.strokeStyle = '#0c4a6e';
        g.lineWidth = 1;
        g.stroke();
      }
      // the court
      g.fillStyle = '#c8322a';
      g.fillRect(X(CT_POS[0]) - 6, Z(CT_POS[1]) - 6, 12, 12);
      g.fillStyle = '#ffe9a8';
      g.fillText('朝', X(CT_POS[0]) - 4.5, Z(CT_POS[1]) + 3.5);
      // 江湖奇遇: a purple dot (pinned to the edge when it's off this window)
      const ev = sim.ev.cur;
      if (ev && ev.state !== 'won' && ev.state !== 'lost') {
        let ex = X(ev.x) - S / 2, ez = Z(ev.z) - S / 2;
        const el = Math.hypot(ex, ez);
        if (el > S / 2 - 8) {
          ex *= (S / 2 - 8) / el;
          ez *= (S / 2 - 8) / el;
        }
        g.fillStyle = '#a855f7';
        g.strokeStyle = '#f5f3ff';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(S / 2 + ex, S / 2 + ez, 5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      const snow = snowRouteStatus(sim);
      const qt = snow?.stop.at ?? questTarget(sim);
      if (qt) {
        // the quest target: a gold star (pinned to the edge when it's off this window)
        let qx = X(qt[0]) - S / 2, qz = Z(qt[1]) - S / 2;
        const ql = Math.hypot(qx, qz);
        if (ql > S / 2 - 8) {
          qx *= (S / 2 - 8) / ql;
          qz *= (S / 2 - 8) / ql;
        }
        g.fillStyle = snow ? '#9fe8ff' : '#ffd36a';
        g.strokeStyle = '#3a2400';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 3 : 7;
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          g.lineTo(S / 2 + qx + Math.cos(a) * r, S / 2 + qz + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.stroke();
      }
      // 人情事's next stops (a green dot) and the way someone pointed (a cyan diamond, pinned to the edge)
      if (sim.indoor < 0) {
        const pin = (x: number, z: number) => {
          let qx = X(x) - S / 2, qz = Z(z) - S / 2;
          const ql = Math.hypot(qx, qz);
          if (ql > S / 2 - 8) {
            qx *= (S / 2 - 8) / ql;
            qz *= (S / 2 - 8) / ql;
          }
          return [S / 2 + qx, S / 2 + qz];
        };
        for (const e of sagaWays(sim)) {
          const [x, y] = pin(e.x, e.z);
          g.fillStyle = '#b07cf0';
          g.strokeStyle = '#2a1240';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, y - 6);
          g.lineTo(x + 5, y);
          g.lineTo(x, y + 6);
          g.lineTo(x - 5, y);
          g.closePath();
          g.fill();
          g.stroke();
        }
        for (const e of errandWays(sim)) {
          const [x, y] = pin(e.x, e.z);
          g.fillStyle = '#7ee08a';
          g.strokeStyle = '#123a18';
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(x, y, 4.5, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }
        const w = wayOf(sim);
        if (w) {
          const [x, y] = pin(w.x, w.z);
          g.fillStyle = '#5fe1e8';
          g.strokeStyle = '#06333a';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(x, y - 7);
          g.lineTo(x + 5.5, y);
          g.lineTo(x, y + 7);
          g.lineTo(x - 5.5, y);
          g.closePath();
          g.fill();
          g.stroke();
        }
        for (const r of freshRumors(sim)) {
          if (Math.hypot(r.x - p[0], r.z - p[2]) > MM_R + r.r) continue;
          g.strokeStyle = 'rgba(255, 220, 140, 0.8)';
          g.setLineDash([3, 3]);
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(X(r.x), Z(r.z), Math.max(4, r.r * sc), 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
        }
      }
      for (const f of sim.fighters)
        if (f.team === 'sect' && f.hp > 0 && f.aggro) {
          g.fillStyle = '#ff5050';
          g.fillRect(X(f.pos[0]) - 1.5, Z(f.pos[2]) - 1.5, 3, 3);
        }
      // 队友: a green arrowhead, pinned to the rim when far (so you always see which way they are)
      if (coop.role !== 'off') {
        for (const f of mates(sim)) {
          if ((f as any).benched || (f.pos[0] > 3200 || f.pos[2] > 3200) !== sim.indoor >= 0) continue;
          let qx = X(f.pos[0]) - S / 2, qz = Z(f.pos[2]) - S / 2;
          const ql = Math.hypot(qx, qz);
          if (ql > S / 2 - 9) {
            qx *= (S / 2 - 9) / ql;
            qz *= (S / 2 - 9) / ql;
          }
          g.save();
          g.translate(S / 2 + qx, S / 2 + qz);
          g.rotate(Math.atan2(qx, -qz));
          g.fillStyle = f.hp > 0 ? '#7ee08a' : '#ff8a8a';
          g.strokeStyle = '#0b2a12';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(0, -7);
          g.lineTo(5.5, 5);
          g.lineTo(0, 2.5);
          g.lineTo(-5.5, 5);
          g.closePath();
          g.fill();
          g.stroke();
          g.restore();
        }
      }
      // others online: a blue dot, a friend gold
      {
        const fr = new Set(world.friends.map((x) => x.id));
        for (const o of world.players) {
          if (o.i === world.me?.id || o.r !== sim.indoor || Math.hypot(o.x - p[0], o.z - p[2]) > MM_R) continue;
          g.beginPath();
          g.arc(X(o.x), Z(o.z), 3.2, 0, Math.PI * 2);
          g.fillStyle = fr.has(o.i) ? '#ffd36a' : '#7fd3ff';
          g.fill();
          g.strokeStyle = '#08202e';
          g.lineWidth = 1;
          g.stroke();
        }
      }
      if (sim.indoor < 0) bullMarker(g, X, Z);
      if(sim.crossing){
        const c=sim.crossing, r=ROOMS[sim.indoor];
        g.globalAlpha=1;
        g.fillStyle=c.map==='peak'?'#214250':'#121b38';
        g.fillRect(0,0,S,S);
        if(c.map==='peak'){
          g.strokeStyle='#779993';g.lineWidth=6;g.beginPath();
          for(let i=87;i>=-87;i--)g.lineTo(X(r.ox+ridgeX(i)),Z(r.oz+i));
          g.stroke();
        }
        points(c.map).forEach(([x,z],i)=>{
          g.fillStyle=c.marks&(1<<i)?'#8eead7':i===5&&c.map==='tide'?'#ebb0ff':'#ffd47b';
          g.beginPath();g.arc(X(r.ox+x),Z(r.oz+z),3.6,0,Math.PI*2);g.fill();
        });
      }
      g.save();
      g.translate(S / 2, S / 2);
      g.rotate(-cam.yaw);
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(0, -7);
      g.lineTo(4.5, 5);
      g.lineTo(-4.5, 5);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = '#fff';
      g.font = '11px sans-serif';
      g.fillText('北', S / 2 - 5, 13);
      g.restore();
    }, 200);
    return () => clearInterval(id);
  }, [sim]);
  return (
    <>
      <canvas ref={ref} className="minimap" width={180} height={180} />
      <div className="mm-hint">{sim.crossing ? "J 重试或返回" : "M 打开大地图"}</div>
      <WorldClock sim={sim} />
      {sim.war.raid?.stage === 'on' && (
        <div className="raid-bar">
          <div className="raid-title">山贼劫村 · 第 {sim.war.raid.wave} / 3 波</div>
          <div className="raid-hp">
            <div style={{ width: `${Math.max(0, sim.war.raid.hp)}%` }} />
          </div>
          <div className="raid-sub">青石村 {Math.max(0, Math.round(sim.war.raid.hp))}% · 别让他们靠近房子</div>
        </div>
      )}
      <div className="purse">
        铜钱 {sim.progress.coins ?? 0} 文
        {sim.buffs.speed > 0 && <span className="buff"> · 疾行 {Math.ceil(sim.buffs.speed)}s</span>}
        {sim.buffs.dmg > 0 && <span className="buff"> · 利刃 {Math.ceil(sim.buffs.dmg)}s</span>}
        {sim.buffs.regen > 0 && <span className="buff"> · 回血 {Math.ceil(sim.buffs.regen)}s</span>}
        {sim.spar && <span className="buff"> · 演武第 {sim.spar.wave} 阵</span>}
        <span className="purse-keys"> · B 包袱</span>
      </div>
      <FallsGuide sim={sim} /><CelestialGuide sim={sim}/>
      {sim.touch && sim.near < 0 && sim.door === -1 && sim.dialog < 0 && !sim.game && <div className="talk-hint">F {sim.touch.label}</div>}
    </>
  );
}

function QuestTracker({ sim }: { sim: Sim }) {
  const snow = snowRouteStatus(sim);
  if (snow) {
    const [x, z] = snow.stop.at;
    const p = sim.player.pos;
    const dist = Math.round(Math.hypot(x - p[0], z - p[2]));
    return (
      <div className="quest">
        <div className="quest-title" style={{ color: '#9fe8ff' }}>{snow.title}</div>
        <div className="quest-what">{snow.stop.name} · {snow.detail}</div>
        <div className="quest-dist">{dist} 米 · 青色光柱</div>
      </div>
    );
  }
  const Q = sim.progress.quest;
  const q = QUESTS[Q.idx];
  if (!q) return null;
  const p = sim.player.pos;
  const giver = NPCS.find((n) => n.role === q.giver)!;
  const g = q.goal;
  let what = '';
  if (Q.state === 'offered') what = `回村找${giver.name}领任务`;
  else if (Q.state === 'ready') what = q.auto ? '目标已完成' : `回村找${giver.name}交付`;
  else if (g.type === 'visit') what = `去${g.place}`;
  else if (g.type === 'villageGame') what = `找${VILLAGE_GAMES[g.game].keeper}完成「${VILLAGE_GAMES[g.game].name}」`;
  else if (g.type === 'folk') what = `去找${g.name}`;
  else if (g.type === 'learn') what = '按 K 学一招';
  else if (g.type === 'talk') what = `去找${NPCS.find((n) => n.role === g.npc)!.name}`;
  else if (g.type === 'kill') what = `打倒 ${menNameOf(DENS[g.den])} ${Math.min(Q.count, g.count)} / ${g.count}`;
  else if (g.type === 'boss') what = `打倒${bossNameOf(DENS[g.den])}`;
  else if (g.type === 'level') what = `练到 ${g.level} 级（现在 ${sim.progress.level}）`;
  else if (g.type === 'raid') what = sim.war.raid ? '守住青石村！打退三波山贼' : sim.clock.hour >= 17.5 || sim.clock.hour < 5 ? '天黑了，回村守住寨门' : '天黑前回村，今晚守夜';
  else if (g.type === 'rival') what = `了结悬赏：${RIVALS.find((r) => r.id === g.id)!.name}（大地图上的“悬”）`;
  else if (g.type === 'home') what = '回村，进你的屋子';
  else if (g.type === 'hunt') what = '面朝猎物（26 米内）按 F 拉弓';
  else if (g.type === 'patrol') what = '在驿道上打散一队伪朝巡逻（大地图上的红点）';
  else if (g.type === 'post') what = '拔掉一处伪朝关卡（大地图上的“关卡”）';
  else if (g.type === 'escort') {
    const escort = sim.jh.escort, fighter = sim.fighters[sim.jh.escortId];
    const name = escort?.name ?? q.escort?.name ?? '护送对象';
    const distance = fighter ? sim.dist(sim.player, fighter) : 0;
    what = escort?.failT || (escort && fighter?.hp <= 0) ? `${name}倒下了，回接人处等他`
      : !escort || escort.waiting ? `沿金色光柱去接${name}`
      : distance > 14 ? `${name}在原地等你，沿金色光柱回去接他`
      : `跟着${name}走，护他到驿站`;
  }
  else if (g.type === 'gear') what = `去张记铁铺打造装备 ${(sim.progress.gear ?? []).length} / ${g.n}`;
  else if (g.type === 'jiao') what = '打倒覆舟河蛟（大地图上的「蛟」）';
  else if (g.type === 'giants') {
    const seals = g.keys.filter(k => sim.progress.done?.['seal:' + k]).length;
    what = '再战巨灵，取回镇魔印 ' + seals + ' / ' + g.keys.length;
  }
  else if (g.type === 'tianmo') what = '从天阙后山的裂缝下去，击败天魔本相（地图上的「魔」）';
  else if (g.type === 'tower') what = `打通天阙试炼塔第 ${g.floor} 层（大地图上的「塔」）`;
  const tgt = questTarget(sim);
  const dist = tgt ? Math.round(Math.hypot(tgt[0] - p[0], tgt[1] - p[2])) : 0;
  return (
    <div className="quest">
      <div className="quest-title">主线 · {q.title}</div>
      <div className="quest-what">{what}</div>
      {tgt && dist > 6 && dist < 2500 && ROOMS[sim.indoor]?.realm !== 'icecave' && <div className="quest-dist">距离 {dist} 米 · 跟着金色光柱走</div>}
    </div>
  );
}

/** 队友指引: each teammate in the room, which way (an arrow turned by where the camera looks) and how far, their life;
 *  click one and the way follows them */
function TeamBox({ sim }: { sim: Sim }) {
  if (coop.role === 'off') return null;
  const list = mates(sim);
  // not together yet (joining, the host away refreshing, nobody in my room): say so plainly, so nobody thinks they're
  // in one world while each runs their own
  const apartWhy = coop.role === 'guest' && !sim.netGuest ? coop.status || '正在进房主的江湖……' : coop.hostGone ? coop.status : coop.role === 'host' && !coop.peers.length ? '等队友加入……' : '';
  if (apartWhy || !list.length)
    return (
      <div className="quest team-box team-wait">
        <div className="quest-title">队伍 · 房间 {coop.room.slice(2)}</div>
        <div className="quest-what">{apartWhy || '等队友加入……'}</div>
        {coop.role === 'guest' && !sim.netGuest && <div className="quest-dist">还没进房主的江湖：现在看到的是你自己的世界</div>}
      </div>
    );
  const p = sim.player.pos;
  return (
    <div className="quest team-box">
      <div className="quest-title">队友 · 房间 {coop.room.slice(2)} · 点名字带路</div>
      {coop.duo.board && <div className="quest-what">O · {coop.duo.board.phase==='invite' ? (coop.role==='guest'?'收到双人邀请':'等待队友应邀') : '回到双人局'}</div>}
      {list.map((f) => {
        const a = f as any;
        const dx = f.pos[0] - p[0], dz = f.pos[2] - p[2], d = Math.round(Math.hypot(dx, dz));
        const theyIn = f.pos[0] > 3200 || f.pos[2] > 3200;
        const apart = theyIn !== sim.indoor >= 0;
        // the bearing on screen: up is where the camera looks
        const ang = Math.atan2(dx, -dz) + cam.yaw;
        const hp = f.maxHp ? Math.max(0, Math.min(1, f.hp / f.maxHp)) : 0;
        const on = team.follow === f.id;
        return (
          <div key={f.id} className={'team-row' + (on ? ' on' : '')} onClick={() => (team.follow = on ? -1 : f.id)} title="点一下：路标跟着他走；再点一下取消">
            <span className="team-arrow" style={{ transform: `rotate(${apart || d < 3 ? 0 : ang}rad)` }}>{a.benched ? '·' : apart ? '⌂' : d < 3 ? '●' : '▲'}</span>
            <span className="team-name">{mateName(sim, f)}</span>
            <span className="team-hp"><i style={{ width: `${hp * 100}%` }} /></span>
            <span className="team-d">{a.benched ? '不在附近' : f.hp <= 0 ? '倒下了' : apart ? (theyIn ? '在屋里' : '在外面') : `${d} 米`}</span>
          </div>
        );
      })}
    </div>
  );
}

/** 人情事 (errands.ts) and the way someone pointed (folk.ts 问路, 打听) */
function ErrandTracker({ sim }: { sim: Sim }) {
  const L = errandLine(sim), w = wayOf(sim), p = sim.player.pos;
  if (!L && !w) return null;
  const wd = w ? Math.round(Math.hypot(w.x - p[0], w.z - p[2])) : 0;
  return (
    <div className="quest er-box">
      {L && (
        <>
          <div className="quest-title">人情 · {L.title}{L.more ? ` （另有 ${L.more} 件）` : ''}</div>
          <div className="quest-what">{L.hint}</div>
        </>
      )}
      {w && sim.indoor < 0 && (
        <div className="quest-dist way-line">
          指路 · {w.label} · 往{dirWord(w.x - p[0], w.z - p[2])} {wd} 米
        </div>
      )}
    </div>
  );
}

/** 江湖传 (sagas.ts): the story you touched last that's under way, its step, how far */
function SagaTracker({ sim }: { sim: Sim }) {
  const W = sagaWays(sim);
  if (!W.length) return null;
  const last = SAGAS[(sim.progress.done as any)?.['sg:last'] ?? -1]?.title;
  const w = W.find((x) => x.title === last) ?? W[0], p = sim.player.pos;
  const d = Math.round(Math.hypot(w.x - p[0], w.z - p[2]));
  return (
    <div className="quest sg-box">
      <div className="quest-title">江湖传 · {w.title}{W.length > 1 ? `（另有 ${W.length - 1} 件）` : ''}</div>
      <div className="quest-what">{w.what}</div>
      {sim.indoor < 0 && <div className="quest-dist">往{dirWord(w.x - p[0], w.z - p[2])} {d} 米 · 紫色记号</div>}
    </div>
  );
}

/** 江湖奇遇 (events.ts): what's happening, how far, how long it waits */
function EventTracker({ sim }: { sim: Sim }) {
  const L = eventLine(sim);
  if (!L) return null;
  return (
    <div className={'quest ev-box' + (L.state === 'won' ? ' won' : L.state === 'lost' ? ' lost' : '')}>
      <div className="quest-title">{L.title}</div>
      <div className="quest-what">{L.what}</div>
      {(L.dist > 0 || L.clock) && (
        <div className="quest-dist">
          {L.dist > 0 ? `${L.dist} 米 · 紫色光柱` : ''}
          {L.dist > 0 && L.clock ? ' · ' : ''}
          {L.clock ? `还剩 ${L.clock}` : ''}
        </div>
      )}
    </div>
  );
}

/** 四方玩法 (landplay.ts): a race, the archery, the caravan, a squall at sea, the swamp's air */
function LandLine({ sim }: { sim: Sim }) {
  const L = twLine(sim) ?? dgLine(sim) ?? lpLine(sim);
  if (!L) return null;
  return (
    <div className="quest ev-box land-box">
      <div className="quest-title">{L.title}</div>
      <div className="quest-what">{L.what}</div>
      {L.bar !== undefined && (
        <div className="codex-bar">
          <i style={{ width: `${Math.round(L.bar)}%`, background: L.title === '瘴气' ? '#7fae4e' : '#5aa9d6' }} />
        </div>
      )}
      {L.extra && <div className="quest-dist">{L.extra}</div>}
    </div>
  );
}

/** 轮回秘境 (lunhui.ts): the stage, the twist, the blessings carried */
function LunhuiLine({ sim }: { sim: Sim }) {
  const run = sim.lh.run;
  if (!run || !inLunhui(sim)) return null;
  const live = run.ids.filter((id) => sim.fighters[id].hp > 0).length;
  const got = BLESS.filter((b) => run.bless[b.id]);
  return (
    <div className="quest ev-box lh-box">
      <div className="quest-title">轮回秘境 · 第 {Math.max(1, run.depth)} 层</div>
      <div className="quest-what">
        {run.state === 'fight' ? `幻影还剩 ${live} 个` : run.state === 'pick' ? '挑一样机缘' : '下一层就要来了……'}
        {run.mod ? ` · 「${run.mod.name}」${run.mod.fast && run.state === 'fight' ? ` ${Math.max(0, Math.ceil(run.mod.fast - run.stageT))} 秒` : ''}` : ''}
      </div>
      {got.length > 0 && (
        <div className="lh-bless">
          {got.map((b) => (
            <span key={b.id} title={`${b.name}：${b.desc}`}>
              {b.icon}
              {run.bless[b.id] > 1 ? <i>{run.bless[b.id]}</i> : null}
            </span>
          ))}
        </div>
      )}
      <div className="quest-dist">本轮铜钱 {run.coins} · 走出殿门结束</div>
    </div>
  );
}

const NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

function CaveMonkGuide({ sim }: { sim: Sim }) {
  if (ROOMS[sim.indoor]?.realm !== 'icecave') return null;
  const hs = hansiLine(sim);
  if (hs) return <div className={'cave-monk-guide' + (hs.hot ? ' ' + hs.hot : '')}>{hs.text}</div>;
  const monk = sim.fighters[sim.snow.monk];
  if (!monk || sim.giantFight === monk.id && monk.hp > 0) return null;
  if (monk.hp <= 0 || (monk as any).benched) {
    return <div className="cave-monk-guide">苦寒今日已败 · 游戏内过夜后回来</div>;
  }
  const dx = monk.pos[0] - sim.player.pos[0], dz = monk.pos[2] - sim.player.pos[2];
  const angle = Math.atan2(-dx, -dz) - cam.yaw;
  const direction = Math.cos(angle) < -0.45 ? '后方' : Math.abs(Math.sin(angle)) < 0.36 ? '前方' : Math.sin(angle) < 0 ? '右侧' : '左侧';
  return <div className="cave-monk-guide">苦寒在{direction} · {Math.round(Math.hypot(dx, dz))} 米</div>;
}
const cnNum = (n: number) => (n <= 10 ? NUM[n] : n < 20 ? '十' + NUM[n - 10] : NUM[Math.floor(n / 10)] + '十' + (n % 10 ? NUM[n % 10] : ''));
const dreadColor = (d: number) => (d >= 80 ? '#ff4a3a' : d >= 60 ? '#ff8a3a' : d >= 40 ? '#ffc04a' : d >= 20 ? '#e8d9a0' : '#9fd3a0');
/** the date, the watch and the weather, over the minimap */
function WorldClock({ sim }: { sim: Sim }) {
  const c = sim.clock;
  return (
    <div className="world-clock">
      <div className="wc-date">
        {ERA}{cnNum(c.year)}年 · {SEASONS[c.season]} · {c.term}
      </div>
      <div className="wc-time">
        {c.shichen}时 · {weatherName(sim.weather)}
      </div>
      {c.festival && <div className="wc-fest">今日 {c.festival.name}</div>}
      <div className="wc-dread" style={{ color: dreadColor(sim.war.dread) }}>
        伪朝声势 {Math.round(sim.war.dread)}
      </div>
      <div className="wc-dread" style={{ color: '#9fd3a0' }}>
        {VLEVELS[sim.jh.vlvl].name}
        {sim.jh.vlvl < VLEVELS.length - 1 ? ` · 兴旺 ${sim.jh.vpts}/${VLEVELS[sim.jh.vlvl + 1].at}` : ''}
      </div>
    </div>
  );
}

/** the giant whose ground you're on: its name, its life in three phases, 破绽 when it stands open */
function GiantBar({ sim }: { sim: Sim }) {
  const g = sim.fighters[sim.giantFight];
  if (!g || g.hp <= 0) return null;
  const open = giantOpen(g) > 0, ph = giantPhase(g);
  const monk = giantOf(g)?.key === 'kuhan';
  const fire = monk && ph === 3;
  const cast = giantCast(g);
  const attack = cast && cast.t < cast.m.wind ? cast.m : null;
  const tactics: Record<string, string> = {
    qj_cores: '用反色印齐击双核',
    qj_beam: '躲到柱后',
    qj_lock: '被锁者引开，队友击背',
  };
  const hint = {
    cone: ['M16 27 3 10Q16 -1 29 10Z', '绕到身后'],
    circle: ['M28 16a12 12 0 1 1-24 0a12 12 0 1 1 24 0M12 16h8M16 12v8', '离开落点'],
    ring: ['M30 16a14 14 0 1 1-28 0a14 14 0 1 1 28 0M22 16a6 6 0 1 0-12 0a6 6 0 1 0 12 0', '进内圈或远离'],
    line: ['M9 3v26M23 3v26M12 13l4-6 4 6m-8 9 4-6 4 6', '向侧面闪避'],
  };
  return (
    <div className={'giant-bar' + (open ? ' open' : '')}>
      <div className="gb-name">
        {fire ? '焚窟火僧 · 苦寒' : g.name} <span>{['', '一', '二', '三'][ph]}阶</span>
        <span className="learned">{isRed(g) ? '红血 · ' : ''}已学 {(g as any).bmN ?? nodesOf(sim, g)} / {MAX_NODES}</span>
        {open && <em>破绽 · 伤害翻倍 {giantOpen(g).toFixed(1)} 秒</em>}
      </div>
      <div className="gb-bar">
        <i style={{ width: `${(g.hp / g.maxHp) * 100}%` }} />
        <s style={{ left: monk ? '50%' : '33.3%' }} />
        <s style={{ left: monk ? '75%' : '66.6%' }} />
      </div>
      {attack && cast && (
        <div className="gb-cast">
          <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true">
            <path d={hint[attack.shape][0]} stroke="currentColor" strokeWidth="2" fill="currentColor" fillOpacity=".24" fillRule="evenodd" />
          </svg>
          <b>{attack.name}</b>
          <span>{tactics[attack.id] ?? hint[attack.shape][1]}</span>
          <strong>{(Math.ceil((attack.wind - cast.t) * 10) / 10).toFixed(1)} 秒</strong>
          <i style={{ transform: 'scaleX(' + cast.t / attack.wind + ')' }} />
        </div>
      )}
      {fire && <div className="gb-name"><span>岩浆正在蔓延 · 站上未发红的石地</span></div>}
    </div>
  );
}

/** 挑枪 · 浮空连击 (game/juggle.ts): the window running out, its gold stretch, what to press; drawn every frame */
function JuggleBar({ sim }: { sim: Sim }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const draw = () => {
      id = requestAnimationFrame(draw);
      const el = box.current, j = juggleOf(sim);
      if (!el) return;
      el.style.display = j ? 'block' : 'none';
      if (!j) return;
      const u = Math.min(1, j.t / j.win), air = j.phase === 'air';
      (el.children[0] as HTMLElement).textContent = j.n ? `${j.n} 连` : '挑起！';
      (el.children[1].children[1] as HTMLElement).style.left = `${u * 100}%`;
      (el.children[1].children[0] as HTMLElement).style.opacity = air && j.n ? '1' : '0';
      el.dataset.s = j.lock > 0 ? 'lock' : air && j.n && u >= GOLD[0] && u <= GOLD[1] ? 'gold' : u > GOLD[1] ? 'late' : '';
      (el.children[2] as HTMLElement).textContent = j.phase === 'up' ? '空格 · 跃起追上' : j.phase === 'slam' ? '砸落！' : j.n >= 3 ? '左键 · 接上　　再按挑枪 · 砸落' : '左键 · 接上（金色时最狠）';
    };
    draw();
    return () => cancelAnimationFrame(id);
  }, [sim]);
  return (
    <div ref={box} className="jug-bar" style={{ display: 'none' }}>
      <b />
      <div className="jug-t">
        <i style={{ left: `${GOLD[0] * 100}%`, width: `${(GOLD[1] - GOLD[0]) * 100}%` }} />
        <u />
      </div>
      <span />
    </div>
  );
}

/** 冰封: the prompt and how close the ice is to breaking */
function IceBar({ sim }: { sim: Sim }) {
  const fr = (sim.player as any).frozen;
  if (!fr) return null;
  return (
    <div className="ice-bar">
      <div className="ib-title">冰封！快速交替按 A、D 挣脱</div>
      <div className="ib-keys">
        <b className={fr.last < 0 ? 'on' : ''}>A</b>
        <b className={fr.last > 0 ? 'on' : ''}>D</b>
      </div>
      <div className="ib-bar">
        <i style={{ width: `${Math.min(100, (fr.got / fr.need) * 100)}%` }} />
      </div>
      <div className="ib-melt">{Math.max(0, fr.t).toFixed(1)} 秒后自己化开</div>
    </div>
  );
}

function VistaGuide({sim}:{sim:Sim}){
  const c=sim.crossing!;
  const count=points(c.map).filter((_,i)=>c.marks&(1<<i)).length;
  const best=sim.progress.done?.[bestKey(c.map)];
  return <div className="quest">
    <div className="quest-title">{c.finished?'游历完成':c.map==='peak'?'乘风过阙 '+count+'/8':'星灯入海 '+Math.min(5,count)+'/5'}</div>
    <div className="quest-what">{c.finished?'按 J 挑战纪录或返回江湖':c.map==='peak'?'沿石桥依次穿过金环。穿环加速，离桥落地加 3 秒。':count===5?'五灯齐明，回湖心紫色莲台！':'踏入五盏金莲，次序不限。留意小地图金点。'}</div>
    <div className="quest-dist">{c.time.toFixed(1)} 秒 · {best?'最佳 '+(best/100).toFixed(2)+' 秒':'首通 180 文'} · J 返回</div>
  </div>;
}

export function Hud({ sim, tick, onJournal }: { sim: Sim; tick: number; onJournal: () => void }) {
  void tick;
  if (sim.watchingDuel) {
    const a = audience(), remaining = Math.ceil((a.fighting ? duelDuration : 3600) - a.duel);
    const title = a.fighting ? '第 ' + (1+Math.floor(a.duel/60)) + ' 回　' + moves[phase(a.duel)] : seaVisit(a.duel)?.label;
    const time = a.fighting ? Math.floor(remaining/60)+'分'+remaining%60+'秒' : a.duel>=seaStart ? '距开战 '+remaining+' 秒' : '';
    return <div className="hud" style={{pointerEvents:'none',background:'linear-gradient(#060c18aa,transparent 14%,transparent 87%,#060c18bb)'}}>
      <div style={{position:'absolute',top:'3%',left:'4%',color:'#ffe6ad',fontSize:'clamp(14px,1.4vw,23px)',letterSpacing:'.15em'}}>星轮台　·　{title}</div>
      <div style={{position:'absolute',bottom:'3%',right:'4%',color:'#ffe6ad'}}>{time}　 Y 退出跟拍</div>
    </div>;
  }
  const p = sim.player;
  const P = sim.progress;
  const h = heroOf(P.hero);
  const t = sim.fighters[sim.lastTarget];
  const showT = t && t.hp > 0 && sim.dist(p, t) < 30;
  const free = spFree(P);
  const today = journeyToday(P);
  return (
    <div className={'hud' + (look.on ? ' looking' : '') + (sim.dialog >= 0 ? ' talking' : '')}>
      {sim.dialog >= 0 && (
        <>
          <div className="letterbox top" />
          <div className="letterbox bottom" />
        </>
      )}
      <GiantBar sim={sim} />
      <EndBar sim={sim} />
      <IceBar sim={sim} />
      <JuggleBar sim={sim} />
      <div className="me">
        <div className="me-name">
          {p.name} <span className="lvl">Lv {P.level}</span> <span className="cls">{h ? `${h.title}` : '散人'}</span>
          {xwOpen(P) && <span className="xw-tag" title={realmName(xw(P).pts)}>修为 {xw(P).pts}</span>}
        </div>
        <div className="bar hp">
          <i style={{ width: `${(p.hp / p.maxHp) * 100}%` }} />
          <b>
            {Math.ceil(p.hp)} / {p.maxHp}
          </b>
        </div>
        <div className="bar mp">
          <i style={{ width: `${(p.mp / p.maxMp) * 100}%` }} />
        </div>
        <div className="bar xp">
          <i className={P.level >= 30 ? 'xw' : ''} style={{ width: `${P.level >= 30 ? (xw(P).xp / xwFor(xw(P).pts)) * 100 : (P.xp / sim.xpNeed()) * 100}%` }} />
        </div>
        {free > 0 && <div className="sp-hint">有 {free} 个技能点 · 按 K 加点</div>}
        {xwOpen(P) && xwFree(P) > 0 && <div className="sp-hint xw-hint">有 {xwFree(P)} 点修为 · 按 K 运功</div>}
        {sim.fighters
          .filter((f) => (f as any).comp && !(f as any).away && P.comps?.[RIVALS[(f as any).rival]?.id]?.mode === 'follow')
          .map((f) => (
            <div key={f.id} className="ally">
              <span>{f.name.split(' · ')[1]}{f.hp <= 0 ? ' · 重伤' : ''}</span>
              <div className="bar hp ally-hp">
                <i style={{ width: `${(Math.max(0, f.hp) / f.maxHp) * 100}%` }} />
              </div>
            </div>
          ))}
      </div>
      {showT && (
        <div className={'target' + (isRed(t) ? ' red' : '')}>
          <div>
            {t.name} <span className="lvl">Lv {t.level}</span>
            {(t as any).boss && <span className="learned">{isRed(t) ? '红血 · ' : ''}已学 {(t as any).bmN ?? nodesOf(sim, t)} / {MAX_NODES}</span>}
          </div>
          <div className="bar hp">
            <i style={{ width: `${(t.hp / t.maxHp) * 100}%` }} />
          </div>
        </div>
      )}
      <div className="skillbar">
        {P.bar.map((id, i) => {
          const sk = id ? SKILLS[id] : null;
          const cd = id ? p.cds[id] ?? 0 : 0;
          const lv = id ? P.skills[id] ?? 0 : 0;
          return (
            <div key={i} className={`slot ${sk ? '' : 'empty'} ${sk && p.mp < sk.mp ? 'nomp' : ''}`} title={sk ? `${sk.name}：${sk.desc}` : '空'}>
              <span className="icon">{sk ? sk.icon : '·'}</span>
              {cd > 0 && (
                <span className="cd" style={{ height: `${Math.min(1, cd / sk!.cd) * 100}%` }}>
                  <em>{cd.toFixed(cd < 1 ? 1 : 0)}</em>
                </span>
              )}
              <span className="key">{KEYS[i]}</span>
              <span className="name">{sk ? `${sk.name}${lv ? ` ${lv}` : ''}` : '空'}</span>
            </div>
          );
        })}
      </div>
      {sim.ultCharge !== null && (
        <div className="charge">
          <i style={{ width: `${Math.min(1, sim.ultCharge / ULT_CHARGE) * 100}%` }} />
          <b>蓄力 · 按住 R</b>
        </div>
      )}
      <div className="toasts">
        {sim.toasts.map((t) => (
          <div key={t.id} className="toast" style={{ opacity: Math.min(1, t.t) }}>
            {t.text}
          </div>
        ))}
      </div>
      {p.hp <= 0 && <div className="dead">你倒下了</div>}
      <div className="hud-tr">
        {!look.on && sim.dialog < 0 && (
          <div className="hud-actions">
            <button type="button" onClick={onJournal} title="江湖志与今日目标"><kbd>J</kbd>{sim.crossing?'重试 / 返回':today.paid?'秘境 · 今日已成':'秘境 / 游历 '+today.count+'/2'}</button>
            <button type="button" onClick={toggleGfxPanel}><kbd>F9</kbd>画质</button>
            <details>
              <summary>操作</summary>
              <div className="key-guide">
                <strong>行走与交手</strong>
                <p>WASD 移动　空格 跳跃　F 互动</p>
                <p>左键 攻击　右键 / Shift 闪避</p>
                <p>1–0 技能　长按 R 大招　K 技能树</p>
                <strong>角色与江湖</strong>
                <p>B 包袱　C 衣装　G 兵器谱与赏兵</p>
                <p>O 账号、好友与组队　Enter 聊天</p>
                <p>P 同伴　X 坐骑　T 天工阙换印</p>
                <p>M 地图　N 图鉴　J 江湖志</p>
                <strong>镜头</strong>
                <p>鼠标 转向　滚轮 远近　Esc 松开鼠标</p>
                <p>V 端详　Alt + V 看自己　L 拍照</p>
                <p>F9 性能与画质</p>
              </div>
            </details>
          </div>
        )}
        <TeamBox sim={sim} />
        {sim.crossing?<VistaGuide sim={sim}/>:<QuestTracker sim={sim} />}
        <EventTracker sim={sim} />
        <ErrandTracker sim={sim} />
        <SagaTracker sim={sim} />
        <LunhuiLine sim={sim} />
        <LandLine sim={sim} />
      </div>
      {sim.near >= 0 && sim.dialog < 0 && (
        <div className="talk-hint">
          {sim.near===sim.kingIds[0]&&!audience().awake?'F 查看沉睡中的美猴王':'F 与 '+sim.fighters[sim.near].name+' 对话'}{(sim.fighters[sim.near] as any).plan?.act ? ` · ${(sim.fighters[sim.near] as any).plan.act}` : ''}
        </div>
      )}
      {sim.near < 0 && sim.dialog < 0 && sim.door >= 0 && <div className="talk-hint">F 进入 {ROOMS[sim.door].name}</div>}
      {sim.jh.arena && <div className="room-name">擂台 · 第 {sim.jh.arena.round} 阵</div>}
      {sim.near < 0 && sim.dialog < 0 && sim.door === -2 && <div className="talk-hint">{sim.indoor >= 0 && ROOMS[sim.indoor].theme === 'realm' ? 'F 离开秘境' : 'F 出门'}</div>}
      {sim.indoor >= 0 && <div className="room-name">{ROOMS[sim.indoor].name}</div>}
      <CaveMonkGuide sim={sim} />
      <div className="door-fade" style={{ opacity: Math.max(0, Math.min(1, sim.fadeT / 0.3)) }} />
      {sim.snow.cold > 1 && (
        <>
          <div className="frost" style={{ opacity: Math.min(1, sim.snow.cold / 100) }} />
          <div className={'cold-bar' + (sim.snow.cold >= 100 ? ' bite' : '')}>
            {sim.snow.cold >= 100 ? '冻僵了！快去烤火' : sim.snow.warm ? '烤火 · 寒气在退' : sim.worldT < sim.snow.warmUntil ? '寒气 · 姜汤护身' : '寒气'}
            <div className="track">
              <div className="fill" style={{ width: `${sim.snow.cold}%` }} />
            </div>
          </div>
        </>
      )}
      {look.on && (
        <div className="look-tag">
          <b>端详{look.id === p.id ? ' · 自己' : look.name ? ' · ' + look.name : ''}</b>
          <span>鼠标转动 · 滚轮远近 · V 或走动返回</span>
        </div>
      )}
      <Minimap sim={sim} />
    </div>
  );
}
