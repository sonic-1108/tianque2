import { bullMarker } from './bullMarker';
import {avenues,stops} from '../game/jiangnan';
import {ascent} from '../game/lanternCourt';
// The whole map (M): the land, the seven roads, 青石村, every den with its level (grey once cleared), the
// waystations and story places, 天阙, where the quest wants you and where you are. Click or M / Esc to close.
import { storyDone, tianmoBeaten } from '../game/endgame';
import { TOWER, STELE, ABYSS, JIAO_POOL } from '../game/endLayout';
import { courierPath, tower } from '../game/skytrail';
import { bells } from '../game/falls';
import { GATES, lit } from '../game/gates';
import { ICE_CAVE, SNOW_CAMP, SNOW_TRAIL, SUMMIT } from '../game/snow';
import { SUMMIT_PATH } from '../game/snowmap';
import { ROOMS } from '../game/interiors';
import { ARENA_AT, GLADES, firefliesOut } from '../game/jianghu';
import { HOME } from '../game/village';
import { postAt } from '../game/conflict';
import { CT_POS } from '../game/court';
import { useEffect, useRef } from 'react';
import type { Sim } from '../game/sim';
import { DENS, FOE_KINDS, bossNameOf, menNameOf } from '../game/foes';
import { INNER_R, ROADS, WORLD_R } from '../game/layout';
import { OUTER_ROADS, TOWNS } from '../game/outer';
import { SPOTS } from '../game/regions';
import { PLACES } from '../game/places';
import { QUESTS, questTarget } from '../game/quests';
import { EV_NAME } from '../game/events';
import { snowRouteStatus } from '../game/snowRoute';
import { cam } from '../render/Scene';
import { ex, explored, FOG_N, fogBits, placed } from '../game/explore';
import { lpPlaces } from '../game/landplay';
import { DUNGEONS } from '../game/dungeonLayout';
import { LAIRS, lairDoor } from '../game/lairs';
import { errandWays } from '../game/errands';
import { sagaWays } from '../game/sagas';
import { freshRumors, wayOf } from '../game/folk';
import { TW_DOOR } from '../game/twinLayout';
import { coop, mateName, mates } from '../net/coop';

const mapImg = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: import.meta.env.BASE_URL + 'terrain_color.jpg' }) : null;
/** the whole 4 km (tools/worldmap.mts); the owner's painted map lies over its middle */
const worldImg = typeof Image !== 'undefined' ? Object.assign(new Image(), { src: import.meta.env.BASE_URL + 'world_map.jpg' }) : null;
/** the view: zoom (1 = the whole 4 km) and the point at the middle; kept while the game runs */
const VIEW = { zoom: 1.8, cx: NaN, cz: NaN };
const fogCv = typeof document !== 'undefined' ? document.createElement('canvas') : (null as any);

export function BigMap({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  useEffect(() => {
    // opens on you
    VIEW.cx = sim.player.pos[0];
    VIEW.cz = sim.player.pos[2];
    const draw = () => {
      const c = ref.current;
      if (!c) return;
      const S = Math.min(window.innerWidth, window.innerHeight) * 0.9 * (window.devicePixelRatio || 1);
      if (c.width !== Math.round(S)) c.width = c.height = Math.round(S);
      const g = c.getContext('2d')!;
      const k = (S * VIEW.zoom) / (WORLD_R * 2);
      // keep the view on the land
      const half = WORLD_R / VIEW.zoom;
      VIEW.cx = Math.max(-WORLD_R + half, Math.min(WORLD_R - half, VIEW.cx));
      VIEW.cz = Math.max(-WORLD_R + half, Math.min(WORLD_R - half, VIEW.cz));
      const X = (x: number) => S / 2 + (x - VIEW.cx) * k;
      const Z = (z: number) => S / 2 + (z - VIEW.cz) * k;
      const u = S / 900; // a unit that scales marks and text with the map
      g.clearRect(0, 0, S, S);
      g.save();
      // the land is square (雪岭 and 寒寺遗窟 sit in its north-west corner): a round map cut them off
      g.beginPath();
      g.roundRect(0, 0, S, S, S * 0.025);
      g.clip();
      g.fillStyle = '#26301f';
      g.fillRect(0, 0, S, S);
      if (worldImg?.complete && worldImg.naturalWidth) g.drawImage(worldImg, X(-WORLD_R), Z(-WORLD_R), 2 * WORLD_R * k, 2 * WORLD_R * k);
      if (mapImg?.complete && mapImg.naturalWidth) g.drawImage(mapImg, X(-INNER_R), Z(-INNER_R), 2 * INNER_R * k, 2 * INNER_R * k);
      // 鹤鸣泽 lies east of the original painted river.
      g.save();
      for(const [rx,rz,fill] of [[92,74,'#397a90'],[36,35,'#88964a']] as const){
        g.beginPath();g.ellipse(X(784),Z(156),rx*k,rz*k,0,0,Math.PI*2);
        g.fillStyle=fill;g.fill();g.strokeStyle='#e2d5ac';g.lineWidth=1.1*u;g.stroke();
      }
      g.restore();
      // 四方: the roads beyond the mountains
      g.strokeStyle = 'rgba(245,226,180,0.85)';
      g.lineWidth = 2.2 * u;
      for (const r of OUTER_ROADS) {
        g.beginPath();
        r.pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
        g.stroke();
      }
      // the rings the dens stand on, faint
      g.strokeStyle = 'rgba(255,240,200,0.12)';
      g.lineWidth = 1 * u;
      for (const r of [300, 560, 800]) {
        g.beginPath();
        g.arc(X(0), Z(0), r * k, 0, Math.PI * 2);
        g.stroke();
      }
      g.strokeStyle = 'rgba(245,226,180,0.85)';
      g.lineWidth = 2.2 * u;
      for (const road of ROADS) {
        g.beginPath();
        road.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
        g.stroke();
      }
      const label = (t: string, x: number, y: number, size: number, color = '#f6ecd2') => {
        g.font = `bold ${size * u}px serif`;
        g.textAlign = 'center';
        g.lineWidth = 3 * u;
        g.strokeStyle = 'rgba(20,14,8,0.85)';
        g.strokeText(t, x, y);
        g.fillStyle = color;
        g.fillText(t, x, y);
      };
      // 青石村
      g.fillStyle = '#f1e2bd';
      g.beginPath();
      g.arc(X(0), Z(0), 9 * u, 0, Math.PI * 2);
      g.fill();
      label('青石村', X(0), Z(0) - 14 * u, 17);
      // the four lands: their names over them, their towns
      for (const [land, at] of [['北境 · 草原', [100, -1780]], ['西域 · 大漠', [-1640, 120]], ['南疆 · 苗岭', [200, 1820]], ['东海', [1840, -80]]] as const)
        label(land, X(at[0]), Z(at[1]), 24, 'rgba(255,240,205,0.9)');
      for (const t of Object.values(TOWNS)) {
        g.fillStyle = '#f1e2bd';
        g.strokeStyle = '#3a2a10';
        g.lineWidth = 2 * u;
        g.beginPath();
        g.arc(X(t.x), Z(t.z), 8 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        label(t.name, X(t.x), Z(t.z) - 13 * u, 15);
      }
      for (const sp of Object.values(SPOTS)) label(sp.name, X(sp.x), Z(sp.z) + 4 * u, 11, '#e9dcc0');
      // the dens: a coloured dot with its level; bosses named; grey once nobody is left in it
      const alive = new Map<number, number>();
      for (const f of sim.fighters) if (f.team === 'sect' && f.hp > 0) alive.set((f as any).den, (alive.get((f as any).den) ?? 0) + 1);
      DENS.forEach((d, i) => {
        const x = X(d.x), y = Z(d.z);
        const empty = !alive.get(i);
        // a boss's camp: only once come upon (lairPlay.ts lairFinds)
        const found = !!(sim.progress.done as any)?.['bossf:' + i];
        if ((d.boss || d.peak) && !found && !d.peak) return;
        if (d.peak) {
          g.fillStyle = '#e8b54a';
          g.strokeStyle = '#3a2a10';
          g.lineWidth = 2 * u;
          g.fillRect(x - 11 * u, y - 9 * u, 22 * u, 18 * u);
          g.strokeRect(x - 11 * u, y - 9 * u, 22 * u, 18 * u);
          label('阙', x, y + 6 * u, 15, '#3a2a10');
          label(found ? `天阙 · ${bossNameOf(d)} Lv${d.level}` : '天阙', x, y - 15 * u, 15, '#ffd36a');
          return;
        }
        g.fillStyle = empty ? '#777' : d.boss ? '#111' : FOE_KINDS[d.kind].color;
        g.beginPath();
        g.arc(x, y, (d.boss ? 8 : 5.5) * u, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = d.boss ? '#ff4040' : '#000';
        g.lineWidth = 1.5 * u;
        g.stroke();
        if (d.boss) label(`${bossNameOf(d)} Lv${d.level + 3}`, x, y - 13 * u, 14, empty ? '#bbb' : '#ff8a7a');
        else label(`${menNameOf(d)} ${d.level}`, x, y - 9 * u, 11, empty ? '#aaa' : '#f6ecd2');
      });
      // waystations and the story's places
      const MARK: Partial<Record<string, string>> = { inn: '驿', jianzhong: '冢', tomb: '墓', smithy: '铁', tavern: '酒', shrine: '庙' };
      for (const pl of PLACES) {
        const m = MARK[pl.kind];
        if (!m || (pl.kind !== 'inn' && pl.kind !== 'jianzhong' && pl.kind !== 'tomb' && pl.kind !== 'smithy')) continue;
        const x = X(pl.x), y = Z(pl.z);
        g.fillStyle = '#f1e2bd';
        g.strokeStyle = '#3a2a10';
        g.lineWidth = 1.5 * u;
        g.fillRect(x - 8 * u, y - 8 * u, 16 * u, 16 * u);
        g.strokeRect(x - 8 * u, y - 8 * u, 16 * u, 16 * u);
        label(m, x, y + 5 * u, 12, '#5a2a10');
        label(pl.kind === 'jianzhong' ? `${pl.name} · 碑后断剑魂` : pl.name, x, y + 21 * u, 11);
      }
      // the 江湖 things you can go and do: your house, the hunter, the ring, fireflies on a summer night
      g.save();
      g.strokeStyle='#87f0db';g.lineWidth=1.5*u;g.beginPath();
      for(const [x,z] of courierPath)g.lineTo(X(x),Z(z));
      g.stroke();g.restore();
      g.save();g.strokeStyle='#ffb56b';g.lineWidth=1.6*u;
      for(const path of ascent){g.beginPath();for(const [x,z] of path)g.lineTo(X(x),Z(z));g.lineTo(X(-176),Z(335));g.stroke()}
      g.restore();
      g.save();g.strokeStyle='#ffe2a2';g.lineWidth=1.5*u;
      for(const route of avenues){g.beginPath();for(const [x,z] of route)g.lineTo(X(x),Z(z));g.stroke()}
      g.restore();
      const marks: [number, number, string, string][] = [
        ...stops.map(s=>[s.x,s.z,s.mark,s.name] as [number,number,string,string]),
        [-176,335,'阙','九霄灯阙 · 鼓、星、阵'],
        [tower.x,tower.z,'渡','云渡古道 · 两端送灯'],
        [bells[0].x, bells[0].z, '瀑', '听瀑谷 · 三钟'],
        [HOME.door[0], HOME.door[1], '家', sim.progress.home ? '你的家' : '空宅出售'],
        [...ROOMS.find((r) => r.theme === 'hunter')!.door, '猎', '猎户韩家'] as [number, number, string, string],
        [...ARENA_AT(), '擂', '擂台'] as [number, number, string, string],
      ];
      if (firefliesOut(sim)) for (const [gx, gz] of GLADES) marks.push([gx, gz, '萤', '萤火虫']);
      // after 伪帝: the trial tower, 巨灵碑, the river dragon's pool and 天魔窟
      if (storyDone(sim.progress)) marks.push([TOWER.x, TOWER.z, '塔', '天阙试炼塔'], [STELE.x, STELE.z, '碑', '巨灵碑'], [JIAO_POOL[0], JIAO_POOL[1], '蛟', '覆舟河蛟']);
      if (storyDone(sim.progress) || tianmoBeaten(sim.progress)) marks.push([ABYSS.x, ABYSS.z, '魔', '天魔窟']);
      // 雪岭山道: the way up on foot, dashed
      // (a dark bed under red dashes, so it shows on the snow as well as the green)
      g.save();
      // 雪岭山道 and the summit's ledge path
      const trail = () => {
        for (const line of [SNOW_TRAIL, SUMMIT_PATH]) {
          g.beginPath();
          line.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
          g.stroke();
        }
      };
      g.lineJoin = g.lineCap = 'round';
      g.strokeStyle = 'rgba(30, 16, 8, 0.75)';
      g.lineWidth = 5.5 * u;
      trail();
      g.setLineDash([8 * u, 6 * u]);
      g.strokeStyle = '#ff8a4c';
      g.lineWidth = 3 * u;
      trail();
      g.restore();
      label('雪岭山道', X(SNOW_TRAIL[4][0]) + 38 * u, Z(SNOW_TRAIL[4][1]), 12, '#ffb38a');
      // 雪岭: its camp, the summit, the ice cave
      marks.push([SNOW_CAMP.x, SNOW_CAMP.z + 14, '营', '雪岭营地'], [SUMMIT[0], SUMMIT[1], '顶', '雪岭之巅'], [ICE_CAVE.x, ICE_CAVE.z, '窟', '寒寺遗窟 · 苦寒']);
      // 传送阵: lit ones bright, the rest grey
      for (const gt of GATES) {
        if (gt.area === '景点') continue; // combined with the landmark below
        const x = X(gt.x), y = Z(gt.z), on = lit(sim, gt);
        g.beginPath();
        g.arc(x, y, 8 * u, 0, Math.PI * 2);
        g.fillStyle = on ? '#bfe8ff' : '#8a8a8a';
        g.fill();
        g.strokeStyle = on ? '#0c4a6e' : '#444';
        g.lineWidth = 1.5 * u;
        g.stroke();
        label('传', x, y + 4.5 * u, 11, on ? '#0c4a6e' : '#333');
      }
      for (const [mx, mz, m, name] of marks) {
        const x = X(mx), y = Z(mz);
        const gate=GATES.find(gt=>gt.area==='景点' && name.startsWith(gt.name));
        g.fillStyle = '#d9f2d0';
        g.strokeStyle = '#1f4a22';
        g.lineWidth = 1.5 * u;
        g.fillRect(x - 7 * u, y - 7 * u, 14 * u, 14 * u);
        g.strokeRect(x - 7 * u, y - 7 * u, 14 * u, 14 * u);
        label(m, x, y + 4.5 * u, 11, '#1f4a22');
        if(gate){
          const gx=X(gate.x),gy=Z(gate.z);
          const tx=Math.hypot(gx-x,gy-y)<16*u?x+12*u:gx;
          const ty=tx===gx?gy:y-6*u;
          g.fillStyle='#bfe8ff';g.beginPath();g.arc(tx,ty,6*u,0,Math.PI*2);g.fill();
          label('传',tx,ty+3.5*u,9,'#0c4a6e');
        }
        if(!gate || VIEW.zoom>2.1 || ['牛','佛','斗','耳','帘'].includes(m))label(name, x, y + 19 * u, 10);
      }
      // the false court's men: checkpoints (a red bar across the road) and patrols (red dots)
      sim.war.posts.forEach((po, k) => {
        if (!po.active) return;
        const [px, pz] = postAt(k);
        g.fillStyle = '#c8322a';
        g.fillRect(X(px) - 7 * u, Z(pz) - 3 * u, 14 * u, 6 * u);
        label('关卡', X(px), Z(pz) - 8 * u, 11, '#ff9a8a');
      });
      for (const pt of sim.war.patrols)
        for (const id of pt.ids) {
          const f = sim.fighters[id];
          if (f.hp <= 0) continue;
          g.fillStyle = '#ff5a4a';
          g.beginPath();
          g.arc(X(f.pos[0]), Z(f.pos[2]), 3 * u, 0, Math.PI * 2);
          g.fill();
        }
      // the wanted on the bounty board (悬), and your companions (green)
      for (const f of sim.fighters) {
        const fa = f as any;
        if (fa.rival !== undefined && f.team === 'sect' && f.hp > 0 && !fa.benched) {
          g.fillStyle = '#7a1010';
          g.strokeStyle = '#ffb0a0';
          g.lineWidth = 1.5 * u;
          g.beginPath();
          g.arc(X(f.pos[0]), Z(f.pos[2]), 7 * u, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          label('悬', X(f.pos[0]), Z(f.pos[2]) + 4.5 * u, 11, '#ffd0c0');
          label(`${f.name.split(' · ')[1]} ${f.level}`, X(f.pos[0]), Z(f.pos[2]) - 10 * u, 11, '#ffb0a0');
        }
        if (fa.comp && f.hp > 0) {
          g.fillStyle = '#5ee08a';
          g.beginPath();
          g.arc(X(f.pos[0]), Z(f.pos[2]), 3.5 * u, 0, Math.PI * 2);
          g.fill();
        }
      }
      // 永安城: the court
      {
        const x = X(CT_POS[0]), y = Z(CT_POS[1]);
        g.fillStyle = '#c8322a';
        g.strokeStyle = '#ffd36a';
        g.lineWidth = 2 * u;
        g.fillRect(x - 11 * u, y - 11 * u, 22 * u, 22 * u);
        g.strokeRect(x - 11 * u, y - 11 * u, 22 * u, 22 * u);
        label('朝', x, y + 6 * u, 15, '#ffe9a8');
        label('永安城 · 朝廷', x, y + 27 * u, 13, '#ffd36a');
      }
      // 探索 (explore.ts): the viewpoints and grottoes you've found, then the fog over what you haven't seen
      {
        const E = ex(sim.progress), PL = placed();
        for (const v of PL.views)
          if (E.seen['p:view-' + v.id]) {
            g.fillStyle = '#e8d29a';
            g.beginPath();
            g.moveTo(X(v.x), Z(v.z) - 8 * u);
            g.lineTo(X(v.x) + 7 * u, Z(v.z) + 5 * u);
            g.lineTo(X(v.x) - 7 * u, Z(v.z) + 5 * u);
            g.closePath();
            g.fill();
            if (VIEW.zoom > 2.2) label(v.name, X(v.x), Z(v.z) - 11 * u, 11, '#e8d29a');
          }
        for (const c of PL.caves)
          if (E.seen['p:cave-' + c.id]) {
            const opened = E.seen['c:cave-' + c.id];
            label('洞', X(c.x), Z(c.z) + 4 * u, 12, opened ? '#9a9280' : '#f0c870');
            if (VIEW.zoom > 2.2) label(c.name, X(c.x), Z(c.z) - 10 * u, 11, '#d8c8a0');
          }
        for (const c of PL.chests)
          if (E.seen['c:' + c.id] && c.cave === undefined) {
            g.fillStyle = '#9a8460';
            g.fillRect(X(c.x) - 3 * u, Z(c.z) - 2 * u, 6 * u, 4 * u);
          }
        // 四方玩法 (landplay.ts): where the race starts, the archery lane, the pearl beds
        {
          const LPP = lpPlaces();
          const [rx, rz] = LPP.course.flags[0];
          label('赛', X(rx), Z(rz) + 4 * u, 12, '#f0c870');
          label('射', X(LPP.lane.a[0]), Z(LPP.lane.a[1]) + 4 * u, 12, '#f0c870');
          for (const b of LPP.beds) label('珠', X(b.x), Z(b.z) + 4 * u, 11, '#cfe8ff');
          // 首领巢穴 (lairs.ts): 地 谷 天 by the camps whose great boss waits there
          for (const L of LAIRS) {
            if (!(sim.progress.done as any)?.['lairf:' + L.id]) continue; // only once come upon (owner: no pointing at bosses)
            const dr = lairDoor(L);
            label(L.kind === 'under' ? '地' : L.kind === 'sky' ? '天' : '谷', X(dr.x), Z(dr.z) + 4 * u, 13, '#ff7a5a');
          }
          for (const d of DUNGEONS) if (ex(sim.progress).seen['p:dg-' + d.id]) label(d.id === 'tomb' ? '墓' : d.id === 'wreck' ? '船' : '窟', X(d.door[0]), Z(d.door[1]) + 4 * u, 13, '#ff9b7a');
        }
        // the fog: a soft cut-out of the cells not yet seen
        const N = FOG_N, bits = fogBits(sim);
        fogCv.width = fogCv.height = N;
        const fg = fogCv.getContext('2d')!;
        const img = fg.createImageData(N, N);
        for (let k = 0; k < N * N; k++) {
          img.data[k * 4] = 38;
          img.data[k * 4 + 1] = 40;
          img.data[k * 4 + 2] = 34;
          img.data[k * 4 + 3] = bits[k] ? 0 : 246;
        }
        fg.putImageData(img, 0, 0);
        g.imageSmoothingEnabled = true;
        g.drawImage(fogCv, X(-WORLD_R), Z(-WORLD_R), 2 * WORLD_R * k, 2 * WORLD_R * k);
      }
      // 双人副本 天工阙: over the fog, always (it used to sit under it where the north wasn't explored yet)
      {
        const x = X(TW_DOOR[0]), y = Z(TW_DOOR[1]);
        g.fillStyle = '#7a4a12';
        g.strokeStyle = '#ffd38a';
        g.lineWidth = 2 * u;
        g.beginPath();
        g.arc(x, y, 10 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        label('阙', x, y + 5.5 * u, 13, '#fff1d0');
        label('天工阙 · 双人副本', x, y - 14 * u, 13, '#ffd38a');
      }
      // 江湖奇遇 (events.ts): a purple 奇 where it's happening (the treasure's circle drawn round it)
      const ev = sim.ev.cur;
      if (ev && ev.state !== 'won' && ev.state !== 'lost') {
        const x = X(ev.x), y = Z(ev.z);
        if (ev.kind === 'treasure') {
          g.strokeStyle = 'rgba(216, 180, 254, 0.8)';
          g.setLineDash([4 * u, 3 * u]);
          g.lineWidth = 1.5 * u;
          g.beginPath();
          g.arc(x, y, Math.max(8 * u, X(ev.x + 22) - x), 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);
        }
        g.fillStyle = '#6d28d9';
        g.strokeStyle = '#e9d5ff';
        g.lineWidth = 1.5 * u;
        g.beginPath();
        g.arc(x, y, 8 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        label('奇', x, y + 5 * u, 12, '#f5f3ff');
        label(`奇遇 · ${EV_NAME[ev.kind]}`, x, y - 12 * u, 12, '#e9d5ff');
      }
      // the quest's goal
      // 打听 (folk.ts): a dashed circle where the rumour points; 人情事's next stops; the way someone pointed
      for (const r of freshRumors(sim)) {
        const x = X(r.x), y = Z(r.z);
        g.strokeStyle = 'rgba(255, 214, 130, 0.9)';
        g.lineWidth = 1.6 * u;
        g.setLineDash([5 * u, 4 * u]);
        g.beginPath();
        g.arc(x, y, Math.max(9 * u, r.r * (X(1) - X(0))), 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        label('闻', x, y + 4 * u, 12, '#ffe0a0');
        label(r.label, x, y - 14 * u, 11, '#ffe0a0');
      }
      // 江湖传 (sagas.ts): where each story under way goes next
      for (const e of sagaWays(sim)) {
        const x = X(e.x), y = Z(e.z);
        g.fillStyle = '#6b3fa0';
        g.strokeStyle = '#efe0ff';
        g.lineWidth = 1.5 * u;
        g.beginPath();
        g.arc(x, y, 8 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        label('传', x, y + 4 * u, 12, '#f3e8ff');
        label(`${e.title} · ${e.label}`, x, y - 14 * u, 11, '#e9d5ff');
      }
      for (const e of errandWays(sim)) {
        const x = X(e.x), y = Z(e.z);
        g.fillStyle = '#2f7a3a';
        g.strokeStyle = '#d8f5d0';
        g.lineWidth = 1.5 * u;
        g.beginPath();
        g.arc(x, y, 8 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        label('人', x, y + 4 * u, 11, '#eaffea');
        label(e.label, x, y - 13 * u, 11, '#bff0c0');
      }
      {
        const w = wayOf(sim);
        if (w) {
          const x = X(w.x), y = Z(w.z);
          g.fillStyle = '#5fe1e8';
          g.strokeStyle = '#06333a';
          g.lineWidth = 1.5 * u;
          g.beginPath();
          g.moveTo(x, y - 11 * u);
          g.lineTo(x + 8 * u, y);
          g.lineTo(x, y + 11 * u);
          g.lineTo(x - 8 * u, y);
          g.closePath();
          g.fill();
          g.stroke();
          label(`指路 · ${w.label}`, x, y + 24 * u, 12, '#9ff3f7');
        }
      }
      const qt = questTarget(sim);
      const q = QUESTS[sim.progress.quest.idx];
      if (qt) {
        const x = X(qt[0]), y = Z(qt[1]);
        g.fillStyle = '#ffd36a';
        g.strokeStyle = '#5a3a00';
        g.lineWidth = 1.5 * u;
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = (i % 2 ? 5 : 12) * u;
          g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.stroke();
        if (q) label(q.title, x, y + 26 * u, 14, '#ffd36a');
      }
      const snow = snowRouteStatus(sim);
      if (snow) {
        const x = X(snow.stop.at[0]), y = Z(snow.stop.at[1]);
        g.fillStyle = '#9fe8ff';
        g.beginPath();
        g.moveTo(x, y - 10 * u);
        g.lineTo(x + 8 * u, y);
        g.lineTo(x, y + 10 * u);
        g.lineTo(x - 8 * u, y);
        g.closePath();
        g.fill();
        label(snow.stop.name, x, y - 16 * u, 13, '#9fe8ff');
      }
      // 队友: green, with their names (in a room, where its door is: not drawn)
      if (coop.role !== 'off')
        for (const f of mates(sim)) {
          if ((f as any).benched || f.pos[0] > 3200 || f.pos[2] > 3200) continue;
          const x = X(f.pos[0]), y = Z(f.pos[2]);
          g.fillStyle = f.hp > 0 ? '#7ee08a' : '#ff8a8a';
          g.strokeStyle = '#0b2a12';
          g.lineWidth = 2 * u;
          g.beginPath();
          g.arc(x, y, 7 * u, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          label(`队友 ${mateName(sim, f)}`, x, y - 14 * u, 13, '#b8ffc4');
        }
      bullMarker(g, X, Z, u);
      // you: an arrow the way the camera looks
      const p = sim.player.pos;
      const px = X(p[0]), py = Z(p[2]);
      const a = -cam.yaw; // forward on the map is (-sin yaw, -cos yaw)
      g.save();
      g.translate(px, py);
      g.rotate(a);
      g.fillStyle = '#7fd4ff';
      g.strokeStyle = '#08202c';
      g.lineWidth = 2 * u;
      g.beginPath();
      g.moveTo(0, -13 * u);
      g.lineTo(8 * u, 9 * u);
      g.lineTo(0, 4 * u);
      g.lineTo(-8 * u, 9 * u);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
      g.restore();
      // north, and how much of the land you've seen
      label('北', S / 2, 26 * u, 18, '#ffd36a');
      g.textAlign = 'left';
      {
        g.font = `bold ${15 * u}px serif`;
        g.textAlign = 'left';
        g.lineWidth = 3 * u;
        g.strokeStyle = 'rgba(20,14,8,0.85)';
        const t = `探索 ${Math.round(explored(sim) * 1000) / 10}% · N 图鉴`;
        g.strokeText(t, 14 * u, 26 * u);
        g.fillStyle = '#f0d48a';
        g.fillText(t, 14 * u, 26 * u);
      }
    };
    draw();
    const id = setInterval(draw, 250);
    window.addEventListener('resize', draw);
    // the wheel zooms (toward where the pointer is), dragging moves the view
    const c = ref.current!;
    const scale = () => (Math.min(window.innerWidth, window.innerHeight) * 0.9 * VIEW.zoom) / (WORLD_R * 2);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect(), k0 = scale();
      const wx = VIEW.cx + (e.clientX - r.left - r.width / 2) / k0, wz = VIEW.cz + (e.clientY - r.top - r.height / 2) / k0;
      VIEW.zoom = Math.max(1, Math.min(6, VIEW.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
      const k1 = scale();
      VIEW.cx = wx - (e.clientX - r.left - r.width / 2) / k1;
      VIEW.cz = wz - (e.clientY - r.top - r.height / 2) / k1;
      draw();
    };
    const onDown = (e: PointerEvent) => (drag.current = { x: e.clientX, y: e.clientY, moved: false });
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const k0 = scale();
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 3) d.moved = true;
      VIEW.cx -= (e.clientX - d.x) / k0;
      VIEW.cz -= (e.clientY - d.y) / k0;
      d.x = e.clientX;
      d.y = e.clientY;
      draw();
    };
    const onUp = () => setTimeout(() => (drag.current = null), 0);
    c.addEventListener('wheel', onWheel, { passive: false });
    c.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      clearInterval(id);
      window.removeEventListener('resize', draw);
      c.removeEventListener('wheel', onWheel);
      c.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [sim]);
  return (
    <div className="bigmap" onClick={() => !drag.current?.moved && onClose()}>
      <canvas ref={ref} onClick={(e) => drag.current?.moved && e.stopPropagation()} />
      <div className="bigmap-hint">滚轮缩放 · 拖动平移 · M 或 Esc 关闭 · 金星是当前任务 · 灰点是已清空的寨子 · 雾里是还没去过的地方</div>
    </div>
  );
}
