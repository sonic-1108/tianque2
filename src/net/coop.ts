import { DuoRoom } from './duoRoom';
import {tideStage,tideMask} from '../game/tideStory';
import {coast} from '../game/tideData';
import {voidLevel} from '../game/celestials';
import { doTouch, fallsTouch, stepLightRun } from '../game/play';
// 联机 (owner: after 伪帝, play together). One player hosts: their world runs as always and is the truth. Up to three
// others join with a room code through the relay (Cloudflare, relay/): each gets one of the world's three benched
// 同伴 bodies (makeCoopSlots), walks it with their own keys (moved at once on their screen, checked by the host),
// fights with their own hero's moves (cast on the host, so every blow is the host's to count), and sees the host's
// world: every fighter, giant's warning, shot, zone and effect, a dozen times a second. Kills pay everyone near.
// Guests' own saves keep their level and gear; what they earn here is added to them.
import type { Sim } from '../game/sim';
import type { Fighter } from '../game/types';
import { GIANTS, rearmGiant } from '../game/giants';
import { heroOf } from '../game/heroes';
import { BAR_R, gainXp, save } from '../game/progress';
import { fullHp, gearOf } from '../game/jianghu';
import { clockOf } from '../game/clock';
import { openRelay, type Relay } from './relay';
import { account } from './account';
import { BREAKABLES } from '../game/breakables';
import { kitCarries, kitOf, kitWorld } from '../game/kit';
import { GATES, gateAt, lit, stepGates } from '../game/gates';
import { ROOMS, roomAt } from '../game/interiors';
import { DG, dgDo, dgTouch, pushGates } from '../game/dungeon';
import { lairFinds, riteDo, riteOf, riteTouch } from '../game/lairPlay';
import { LAIRS } from '../game/lairs';
import { twApply, twBusy, twDo, twGuestStep, twSnap, twSpd, twSwap, twTouch } from '../game/twin';
import { stepExplore } from '../game/explore';
import { doFurn, furnNear, furnTouch } from '../game/furnish';
import { stepErrands } from '../game/errands';
import { stepWay } from '../game/folk';
import { nodesOf } from '../game/bossmind';
import { saddleH } from '../game/mounts';
import { garment, outfitBody, shown } from '../game/wardrobe';
import { xwOf } from '../game/xiuwei';
import { ULT_CHARGE } from '../game/sim';
import { SKILLS } from '../game/skills';

export const COOP_SLOTS = 3;
/** made once with the world (last, so no one else's number moves): the bodies guests will walk */
export function makeCoopSlots(s: Sim) {
  (s as any).coopSlots = [];
  for (let k = 0; k < COOP_SLOTS; k++) {
    const f = (s as any).make('ally', null, '侠客', 'wanderer_m.glb', 1, 0, -5000) as Fighter;
    f.hp = 0;
    const a = f as any;
    a.benched = true;
    a.remote = true;
    (s as any).coopSlots.push(f.id);
  }
}

// ================================================================ what guests send and the host does with it
interface RemoteIn {
  mx: number;
  mz: number;
  yaw: number;
  jump?: boolean;
  dodge?: boolean;
  attack?: boolean;
  /** move ids pressed since the last message */
  cast?: string[];
}
/** the host steps a guest's body by what they last sent (in place of an ally's mind) */
export function controlRemote(s: Sim, f: Fighter) {
  const a = f as any;
  if (f.hp <= 0) return;
  const inp: RemoteIn | undefined = a.rin;
  if (!inp) return;
  a.wish = [inp.mx, inp.mz];
  if (twBusy(s, f)) {
    // 天工阙: hands full (the core, the mirror, the winch)
    inp.attack = false;
    inp.cast = [];
  }
  if (inp.dodge) (s as any).dodge(f, inp.mx, inp.mz);
  if (inp.jump) (s as any).jump(f);
  // a press is kept a moment (it crossed the net while this body was still busy: the guest saw itself free); it goes
  // off as soon as the body can (blows used to be dropped whenever the guest's press came during a swing's end)
  const now = s.time;
  if (inp.attack) a.wantAtk = now + 0.45;
  const want: { id: string; until: number }[] = (a.wantCast ?? []).filter((w: any) => w.until > now);
  for (const id of inp.cast ?? []) if (!want.some((w) => w.id === id)) want.push({ id, until: now + 0.45 });
  if (a.wantAtk > now && (s as any).free(f)) {
    f.yaw = inp.yaw;
    const t = s.nearestEnemy(f, 12, Math.cos(0.6)) ?? s.nearestEnemy(f, 3.2, -1);
    if (t) s.faceTo(f, t.pos[0], t.pos[2]);
    if ((s as any).attack(f, !!a.ranged)) a.wantAtk = 0;
  }
  a.wantCast = want.filter((w) => {
    if (!(s as any).free(f) && !(f.run && f.run.id === w.id)) return true; // still busy: keep it
    const y = f.yaw;
    f.yaw = inp.yaw;
    const t = s.nearestEnemy(f, 14, Math.cos(0.6));
    if (t) s.faceTo(f, t.pos[0], t.pos[2]);
    if (s.cast(f, w.id)) return false;
    f.yaw = y;
    return true; // (cooling down or short of 内力: tried again till the press runs out)
  });
  // pressed once, done once
  inp.jump = inp.dodge = inp.attack = false;
  inp.cast = [];
}

// ================================================================ the connection, kept here (one per page)
type Role = 'off' | 'host' | 'guest';
interface Peer {
  gid: string;
  name: string;
  slot: number;
  seen: number;
}
export const coop = {
  duo: new DuoRoom(),
  role: 'off' as Role,
  room: '',
  status: '',
  relay: null as Relay | null,
  peers: [] as Peer[],
  /** guest: my body's number in the host's world, and the host's player's stand-in in mine */
  mySlot: -1,
  gid: Math.random().toString(36).slice(2, 10),
  /** host: effects made this tick (sent with the next snapshot) */
  outV: [] as any[],
  outFx: [] as any[],
  outEv: [] as any[],
  sendT: 0,
  inT: 0,
  key: 0,
  /** guest: where the host says each body is, to ease toward */
  target: new Map<number, { x: number; y: number; z: number; yaw: number; vx: number; vz: number; at: number; cap: number }>(),
  pending: { jump: false, dodge: false, attack: false, cast: [] as string[] },
  lastSnap: 0,
  /** host: the room the host was in last tick (the party goes in and out with them) */
  hostRoom: -1,
  /** guest: what I look like as last told to the host; host: my own look as last sent */
  look: '',
  /** guest: the host's word on my own body: its sequence (a new one = it moved me), whether it's moving me now */
  ack: 0,
  meAuth: false,
  meAt: null as null | { x: number; y: number; z: number },
  lookT: 0,
  /** wall clock: the last word either way (the heartbeat keeps a sleeping tab in the room) */
  heardAt: 0,
  sentAt: 0,
  quiet: false,
  beat: 0 as any,
  who: {} as Record<string, number>,
  /** host: speech over heads and the notices of this tick, for the guests */
  outB: [] as any[],
  outT: [] as string[],
  /** guest: the host's name (for the teammate guide) */
  hostName: '',
  /** host: the last frame drawn, and the last step run from the background timer */
  frameAt: 0,
  bgAt: 0,
  /** guest: when I joined, said hello last, and when the host went away (0: here) */
  joinAt: 0,
  helloAt: 0,
  hostGone: 0,
  updating: false,
  /** guest: a short glide to where the host put me (a small move of the host's) */
  easeT: 0,
};
/** what I'm called to the others: my account's name, else my save's, else the house's */
export function myName(s: Sim) {
  const h = heroOf(s.progress.hero);
  return account.auth?.name || (s.progress as any).name || (h ? h.name : '散人');
}
/** my teammates in the room, as bodies in my world (host: the guests'; guest: the host's stand-in and the others) */
export function mates(s: Sim): Fighter[] {
  if (coop.role === 'host') return coop.peers.map((p) => s.fighters[p.slot]);
  if (coop.role === 'guest' && coop.mySlot >= 0 && s.netGuest) {
    const out = [s.fighters[coop.mySlot]];
    for (const id of ((s as any).coopSlots ?? []) as number[]) if (id !== coop.mySlot && !(s.fighters[id] as any).benched) out.push(s.fighters[id]);
    return out;
  }
  return [];
}
export const mateName = (s: Sim, f: Fighter) => (coop.role === 'guest' && f.id === coop.mySlot ? coop.hostName || '房主' : f.name.replace('（同伴）', ''));
const mapId = (id: number) => (id === 0 ? coop.mySlot : id === coop.mySlot ? 0 : id); // host's numbers ↔ mine

declare const __BUILD_TIME__: string;
/** this page's build (two sides of a room must run the same one) */
export const BUILD: string = (globalThis as any).__T2_BT_FAKE ?? (typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : 'dev');
// the room I'm in is kept for this tab: a refresh (or a new version) puts me back in it, host or guest
const SS = 'tq2_coop';
function remember() {
  try {
    sessionStorage.setItem(SS, JSON.stringify({ role: coop.role, room: coop.room, at: Date.now() }));
  } catch {
    /* no storage */
  }
}
function forget() {
  try {
    sessionStorage.removeItem(SS);
  } catch {
    /* no storage */
  }
}
const kept = (): { role: Role; room: string; at: number } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(SS) || 'null');
  } catch {
    return null;
  }
};
/** the room this tab was in before it reloaded (for the 队友 box's 重新加入) */
export const keptRoom = () => kept()?.room.slice(2) ?? '';
/** after a reload: back into the room this tab was in (the host reopens the same letters, a guest joins them) */
export function resumeCoop(s: Sim) {
  const v = kept();
  if (!v || coop.role !== 'off' || Date.now() - v.at > 30 * 60e3) return;
  if (v.role === 'host') hostRoom(s, v.room.slice(2));
  else if (v.role === 'guest') joinRoom(s, v.room.slice(2));
}
/** a newer build on the other side: reload once (not over and over if the server still hands out the old page) */
function updateSelf(s: Sim, why: string) {
  let last = 0;
  try {
    last = +(sessionStorage.getItem('tq2_upd') || 0);
  } catch {
    /* no storage */
  }
  if (Date.now() - last < 3 * 60e3) {
    s.toast(`${why}，自动更新没成功：请按 Ctrl+Shift+R 强制刷新`);
    return false;
  }
  try {
    sessionStorage.setItem('tq2_upd', String(Date.now()));
  } catch {
    /* no storage */
  }
  remember();
  s.toast(`${why}，正在自动更新（更新完回到同一个房间）`);
  setTimeout(() => location.reload(), 1500);
  return true;
}

// (owner: from the very start now, not only after 伪帝)
export const canCoop = (_s: Sim) => true;
const code = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

/** host a room: returns its code */
export function hostRoom(s: Sim, letters?: string) {
  leave(s);
  coop.role = 'host';
  coop.room = 'T2' + (letters ? letters.trim().toUpperCase() : code());
  remember();
  coop.status = '等人加入……';
  coop.peers = [];
  coop.relay = openRelay(coop.room, 'h', (m) => onHostMsg(s, m), (st) => (coop.status = st === 'open' ? `房间 ${coop.room.slice(2)} · 等人加入` : st));
  wrapHost(s);
  heartbeat(s);
  return coop.room.slice(2);
}
// closing the page says goodbye (the room used to find out only when the other side's wait ran out)
if (typeof window !== 'undefined')
  window.addEventListener('pagehide', () => {
    // (a refresh or a closed tab: soft, the guests wait a while for me to come back with the same letters)
    if (coop.role === 'host' && coop.peers.length) coop.relay?.send({ t: 'bye', soft: 1 });
    if (coop.role === 'guest' && coop.mySlot >= 0) coop.relay?.send({ t: 'bye', gid: coop.gid });
  });
/** a heartbeat both ways from a timer, which still runs (about once a second) in a tab that's hidden: a page put in
 *  the background no longer drops out of the room (its frames stop, so nothing else would be sent) */
function heartbeat(s: Sim) {
  clearInterval(coop.beat);
  coop.heardAt = coop.sentAt = Date.now();
  coop.frameAt = coop.bgAt = Date.now();
  coop.beat = setInterval(() => {
    if (!coop.relay) return;
    const now = Date.now();
    // the host's page hidden or its window covered (talking in another window): the browser stops drawing it, and its
    // world used to stop with it (the guests' world froze, and they dropped out after a few seconds). It runs on here
    // instead, the time since the last frame in small steps (a timer in the background comes about once a second)
    if (coop.role === 'host' && coop.peers.length && now - coop.frameAt > 700) {
      const gap = Math.min(3, (now - Math.max(coop.frameAt, coop.bgAt)) / 1000);
      coop.bgAt = now;
      for (let t = 0; t < gap; t += 0.05) {
        s.step(0.05, null);
        hostAfterStep(s, 0.05);
      }
      coop.frameAt = now - 701; // (still in the background)
      // nobody draws them now: what piles up for the screen is let go
      (s as any).vq.length = 0;
      s.events.length = 0;
      if ((s as any).envq) (s as any).envq.length = 0;
      if (s.breakq) s.breakq.length = 0;
    }
    // a guest not let in yet, or whose host went away (refreshing, updating): hello again every three seconds; given
    // up after a minute and a half (back to my own world)
    if (coop.role === 'guest' && (!s.netGuest || coop.hostGone)) {
      const since = (now - (coop.hostGone || coop.joinAt)) / 1000;
      if (since > 90) {
        s.toast(s.netGuest ? '房主没回来：回到自己的江湖' : '房主一直没回应（房间号对吗？他还开着房间吗？）');
        forget();
        leave(s);
        return;
      }
      if (now - coop.helloAt > 3000 && coop.relay) sendHello(s);
    }
    if (now - coop.sentAt < 1500) return;
    coop.sentAt = now;
    if (coop.role === 'host' && coop.peers.length) coop.relay.send({ t: 'hb' });
    if (coop.role === 'guest' && coop.mySlot >= 0) coop.relay.send({ t: 'in', gid: coop.gid, mx: 0, mz: 0, yaw: 0, hb: 1 });
    void s;
  }, 1000);
}
/** join a room by its four letters */
export function joinRoom(s: Sim, letters: string) {
  leave(s);
  coop.role = 'guest';
  coop.room = 'T2' + letters.trim().toUpperCase();
  coop.status = '连接中……';
  coop.joinAt = Date.now();
  coop.hostGone = 0;
  coop.mySlot = -1;
  coop.relay = openRelay(coop.room, 'g', (m) => onGuestMsg(s, m), (st) => {
    coop.status = st === 'open' ? '已连上，等房主回应……' : st;
    if (st === 'open') sendHello(s);
  });
  heartbeat(s);
}
/** the 离开 / 解散 buttons: out of the room for good (a refresh won't put me back) */
export function leaveRoom(s: Sim) {
  forget();
  leave(s);
}
export function leave(s: Sim) {
  coop.duo.clear();
  if (coop.role === 'host') {
    for (const p of coop.peers) bench(s, p.slot);
    coop.relay?.send({ t: 'bye' });
  }
  if (coop.role === 'guest') {
    coop.relay?.send({ t: 'bye', gid: coop.gid });
    s.netGuest = false;
    // the world here was the host's: start afresh from your own save
    if (coop.mySlot >= 0) {
      forget();
      setTimeout(() => location.reload(), 300);
    }
  }
  coop.relay?.close();
  clearInterval(coop.beat);
  coop.relay = null;
  coop.role = 'off';
  coop.peers = [];
  coop.mySlot = -1;
  coop.status = '';
}
const bench = (s: Sim, id: number) => {
  const f = s.fighters[id];
  f.hp = 0;
  (f as any).benched = true;
  (f as any).rin = undefined;
};

// ---------------------------------------------------------------- what a body looks like (the 散人's outfit and pieces)
const BODY_OK = /^[\w-]{1,40}\.glb$/;
/** the body file and the pieces shown (only a 散人 wears pieces; a hero's own body has none) */
export function lookOf(s: Sim) {
  const P = s.progress, base = s.player.model;
  const wanderer = base === 'wanderer_m.glb';
  return { body: wanderer ? outfitBody(P) ?? base : base, worn: wanderer ? shown(P) : null };
}
const lookKey = (l: { body: string; worn: any }) => l.body + '|' + JSON.stringify(l.worn);
/** pieces from the net: only known ids */
export function cleanWorn(w: any): Partial<Record<string, string>> | null {
  if (!w || typeof w !== 'object') return null;
  const out: Record<string, string> = {};
  for (const k of ['robe', 'hat', 'cloak', 'belt']) if (typeof w[k] === 'string' && garment(w[k])) out[k] = w[k];
  return out;
}

// ---------------------------------------------------------------- the guest's hello: who they are and how they fight
function sendHello(s: Sim) {
  const P = s.progress, h = heroOf(P.hero), look = lookOf(s);
  coop.look = lookKey(look);
  coop.helloAt = Date.now();
  coop.relay?.send({
    t: 'hello',
    gid: coop.gid,
    bt: BUILD,
    n: s.fighters.length,
    name: myName(s),
    model: s.player.model,
    body: look.body,
    worn: look.worn,
    house: s.player.sect,
    level: P.level,
    hp: fullHp(P),
    mmp: s.player.maxMp,
    mpk: 7 * (1 + gearOf(P).mp + xwOf(P).mp),
    power: s.power(s.player),
    def: gearOf(P).def,
    ranged: !!h?.ranged,
    levels: P.skills,
  });
}

// ================================================================ host
function setLook(f: Fighter, m: any) {
  const a = f as any, body = BODY_OK.test(m.body ?? '') ? m.body : BODY_OK.test(m.model ?? '') ? m.model : 'wanderer_m.glb';
  if (f.model !== body) f.model = body;
  a.worn = cleanWorn(m.worn);
  a.netDirty = true;
}
function onHostMsg(s: Sim, m: any) {
  if (m.t === 'hello') {
    // two different builds can't share a world (what's sent and how it's read have changed): the older side updates
    if (m.bt && m.bt !== BUILD) {
      if (m.bt < BUILD) return coop.relay?.send({ t: 'no', gid: m.gid, old: 'guest', why: '你的游戏版本比房主旧' });
      coop.relay?.send({ t: 'no', gid: m.gid, old: 'host', why: '房主的游戏版本旧，他在更新，稍等' });
      if (!coop.updating) coop.updating = updateSelf(s, '队友的游戏比你新');
      return;
    }
    if (m.n !== s.fighters.length) {
      s.toast(`${String(m.name ?? '有人').slice(0, 12)}想进来，但两边的游戏版本不一样：两边都按 Ctrl+Shift+R 刷新`);
      return coop.relay?.send({ t: 'no', gid: m.gid, why: '两边的游戏版本不一样：两边都按 Ctrl+Shift+R 刷新一下再试' });
    }
    if(ROOMS[s.indoor]?.theme==='void' && !(m.level>=voidLevel))return coop.relay?.send({t:'no',gid:m.gid,why:'房主位于虚空领地，需 30 级方可进入'});
    let p = coop.peers.find((x) => x.gid === m.gid);
    const fresh = !p;
    if (!p) {
      const free = ((s as any).coopSlots as number[]).find((id) => !coop.peers.some((x) => x.slot === id));
      if (free === undefined) return coop.relay?.send({ t: 'no', gid: m.gid, why: '房间满了（最多四人）' });
      p = { gid: m.gid, name: String(m.name).slice(0, 12), slot: free, seen: s.time };
      coop.peers.push(p);
    }
    p.seen = s.time;
    const f = s.fighters[p.slot], a = f as any;
    f.name = `${p.name}（同伴）`;
    setLook(f, m);
    f.sect = m.house;
    f.level = m.level;
    f.maxHp = m.hp;
    f.maxMp = Number.isFinite(m.mmp) ? m.mmp : 100;
    a.mpk = Number.isFinite(m.mpk) ? m.mpk : 7;
    a.remotePower = m.power;
    a.remoteDef = m.def;
    a.ranged = m.ranged;
    a.levels = m.levels;
    a.benched = false;
    if (fresh || f.hp <= 0) {
      // (new in the room: the guest takes its place from me first; a known one just reconnected keeps walking)
      a.gp = null;
      a.seq = (a.seq ?? 0) + 1;
    }
    if (fresh || f.hp <= 0) {
      const me = s.player;
      f.home = [me.pos[0] + 2, me.pos[2] + 2];
      (s as any).revive(f);
      s.toast(`${p.name} 加入了你的江湖`);
    }
    coop.key = 23; // the next snapshot carries everyone's body and name
    coop.relay?.send({ t: 'welcome', gid: m.gid, slot: p.slot, host: s.progress.level, hn: myName(s), wt: s.worldT });
    coop.duo.sync(coop.relay, p.gid);
    coop.status = `房间 ${coop.room.slice(2)} · ${coop.peers.length + 1} 人`;
    return;
  }
  const p = coop.peers.find((x) => x.gid === m.gid);
  if (!p) {
    // someone I let go (their tab slept, the net blinked) is still sending: ask them to say hello again
    if (m.gid && (m.t === 'in' || m.t === 'look')) {
      const w = (coop.who[m.gid] ??= 0);
      if (Date.now() - w > 2000) {
        coop.who[m.gid] = Date.now();
        coop.relay?.send({ t: 'who', gid: m.gid });
      }
    }
    return;
  }
  p.seen = s.time;
  if (m.t === 'duoMove') return coop.duo.input(s, coop.relay, p.gid, m);
  if (m.t === 'in') {
    const a = s.fighters[p.slot] as any;
    const prev: RemoteIn = a.rin ?? { mx: 0, mz: 0, yaw: 0, cast: [] };
    a.rin = { mx: m.mx, mz: m.mz, yaw: m.yaw, jump: prev.jump || m.jump, dodge: prev.dodge || m.dodge, attack: prev.attack || m.attack, cast: [...(prev.cast ?? []), ...(m.cast ?? [])].slice(0, 4) };
    // where the guest's body is: theirs to say while they walk (net/coop.ts hostAfterStep)
    if (Array.isArray(m.p) && m.p.every(Number.isFinite)) {
      a.gp = m.p;
      a.gv = Array.isArray(m.v) ? m.v : [0, 0];
      a.gy = Number.isFinite(m.by) ? m.by : undefined;
      a.gsq = m.sq;
      a.gat = Date.now();
    }
  } else if (m.t === 'look') {
    setLook(s.fighters[p.slot], m);
  } else if (m.t === 'twswap') {
    twSwap(s, s.fighters[p.slot]);
  } else if (m.t === 'use') {
    // 天工阙: the mirror, the winch, the core, by the guest's body
    const tt = twTouch(s, s.fighters[p.slot]);
    if (tt && tt.kind !== 'twexit') {
      twDo(s, tt, s.fighters[p.slot]);
      return;
    }
    // 首领巢穴: the candles, bells, spears, nests, conches and the bowl, by the guest's body
    const rt = riteTouch(s, s.fighters[p.slot]);
    if (rt) {
      riteDo(s, rt.id, s.fighters[p.slot]);
      s.toast(`${p.name}：${rt.label}`);
      return;
    }
    // F in a dungeon: the host works the lever, crank or brazier by the guest's body
    const t = dgTouch(s, s.fighters[p.slot]);
    if (t && (t.kind === 'dglever' || t.kind === 'dgcrank' || t.kind === 'dgfire')) {
      dgDo(s, t);
      s.toast(`${p.name}${t.label}`);
    }
  } else if (m.t === 'bye') {
    s.toast(`${p.name} 离开了`);
    bench(s, p.slot);
    coop.peers = coop.peers.filter((x) => x !== p);
    coop.status = `房间 ${coop.room.slice(2)} · ${coop.peers.length + 1} 人`;
  }
}
/** the host's effects are recorded as they're made, to go out with the snapshot */
function wrapHost(s: Sim) {
  const S = s as any;
  if (S.coopWrapped) return;
  S.coopWrapped = true;
  const vfx = s.vfx.bind(s), addFx = s.addFx.bind(s), emit = s.emit.bind(s);
  S.payGuests = (xp: number, coins: number, who: string) => payGuests(s, xp, coins, who);
  s.vfx = (n: string, ...a: any[]) => {
    if (coop.role === 'host' && coop.peers.length && n !== 'shake' && coop.outV.length < 400) coop.outV.push([n, a]);
    vfx(n, ...a);
  };
  s.addFx = (fx: any) => {
    if (coop.role === 'host' && coop.peers.length && coop.outFx.length < 200) coop.outFx.push(fx);
    addFx(fx);
  };
  const say = s.say.bind(s), toast = s.toast.bind(s);
  s.say = (x: number, y: number, z: number, text: string) => {
    if (coop.role === 'host' && coop.peers.length && coop.outB.length < 20) coop.outB.push([r1(x), r2(y), r1(z), text]);
    say(x, y, z, text);
  };
  s.toast = (text: string) => {
    // what happens in the world goes to the guests too (an ambush, a raid, a boss's cry); my own purse doesn't
    if (coop.role === 'host' && coop.peers.length && coop.outT.length < 6 && !/^(铜钱|经验|\+)/.test(text) && !text.includes('加入了你的江湖')) coop.outT.push(text);
    toast(text);
  };
  s.emit = (e: any) => {
    if (coop.role === 'host' && coop.peers.length && coop.outEv.length < 160 && e.k !== 'level') coop.outEv.push(e);
    emit(e);
  };
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
/** when the host moves a guest's body itself (and the guest's own copy follows): knocked down, dead, frozen, pulled,
 *  or in a move that carries it (a charge, a dash, a leap). Everything else, a light hit, a stun, a root, any move
 *  that stands still, is the guest's: with a long way between them (China to the UK and back is a quarter second
 *  or more) every hit used to drag the guest back to where the host last had it, and in a fight that never let go */
const CARRY_OLD = new Set(['earth_cleave', 'bull_charge', 'heaven_collapse', 'vajra_palm']);
const carried = (f: Fighter) => !!f.run && (CARRY_OLD.has(f.run.id) || kitCarries(f.run.id));
const hostMoves = (f: Fighter) => f.hp <= 0 || f.act === 'down' || f.act === 'burrow' || !!(f as any).frozen || !!f.pull || carried(f);
/** host, every frame: a guest's body stands where the guest says it is (it used to be walked here from their keys,
 *  slower than they walk and a round trip late, and their own copy was pulled back to it: stuck, jerking) */
function placeGuests(s: Sim, dt: number) {
  const now = Date.now();
  for (const p of coop.peers) {
    const f = s.fighters[p.slot], a = f as any;
    a.seq ??= 1;
    const auth = hostMoves(f);
    // moved here, not by them: a room the party went into, a fall climbed back, a blink, getting up again
    if (a.netLast && Math.hypot(f.pos[0] - a.netLast[0], f.pos[2] - a.netLast[1]) > 2.5) a.seq++; // (netLast is [x, z])
    // (only when the host takes over: handing back needs no word, the guest's copy is already where the host left it)
    if (auth && !a.wasAuth) a.seq++;
    a.wasAuth = auth;
    if (!auth && a.gp && a.gsq === a.seq) {
      const age = Math.min(0.2, (now - a.gat) / 1000);
      const tx = a.gp[0] + (a.gv[0] ?? 0) * age, tz = a.gp[2] + (a.gv[1] ?? 0) * age;
      if(!(f.level>=voidLevel)&&roomAt(tx,tz)?.theme==='void'){a.seq++;a.gp=null;continue;}
      const d = Math.hypot(tx - f.pos[0], tz - f.pos[2]);
      const k = d > 6 ? 1 : 1 - Math.exp(-Math.max(dt, 1 / 120) * 20);
      f.pos[0] += (tx - f.pos[0]) * k;
      f.pos[1] += (a.gp[1] - f.pos[1]) * k;
      f.pos[2] += (tz - f.pos[2]) * k;
      f.vel[0] = a.gv[0] ?? 0;
      f.vel[2] = a.gv[1] ?? 0;
      if (a.gy !== undefined && f.act !== 'attack') f.yaw = a.gy;
    }
    a.netLast = [f.pos[0], f.pos[2]];
  }
}
/** host: what a guest's own body needs from me (the sequence of my moves of it, its 内力, cooldowns, what holds it) */
function meRecord(f: Fighter) {
  const a = f as any, cd: Record<string, number> = {};
  for (const [k, v] of Object.entries(f.cds)) if (v > 0.05) cd[k] = r1(v);
  const st = f.st;
  return [a.seq ?? 1, a.wasAuth ? 1 : 0, Math.round(f.mp), Math.round(f.maxMp), cd, [r2(st.stun), r2(st.root), r2(st.slow), r2(st.daze), r2(st.silence), r2(st.kneel)]];
}
/** what shows on a body from the moves (the kit's shields, parries, auras, marks, orbiting blades) and its statuses
 *  (金钟罩, 血怒, slowed, rooted ...): drawn from these, so a guest saw none of them on anyone */
const KIT_VIS = ['absorb', 'immune', 'parry', 'thorns', 'speed', 'regen', 'focus', 'evade', 'qiBlade', 'bleedHits', 'marks', 'markT', 'cheat', 'hidden'] as const;
function shows(f: Fighter) {
  let st: Record<string, number> | 0 = 0;
  for (const [k, v] of Object.entries(f.st)) if (v > 0.02 && v < 1e6) (st ||= {})[k] = r2(v);
  const K = (f as any).kit;
  let k: Record<string, any> | 0 = 0;
  if (K) {
    for (const key of KIT_VIS) if (K[key]) (k ||= {})[key] = typeof K[key] === 'number' ? r2(K[key]) : K[key];
    if (K.seed) (k ||= {}).seed = { t: r2(K.seed.t) };
    if (K.orbit) (k ||= {}).orbit = { n: K.orbit.n, r: K.orbit.r, t: r2(K.orbit.t), a: r2(K.orbit.a) };
  }
  return st || k ? [f.id, st, k] : null;
}
/** after the host's step: a snapshot every 1/12 s */
export function hostAfterStep(s: Sim, dt: number) {
  coop.frameAt = Date.now();
  if (coop.role !== 'host' || !coop.relay) return;
  // guests who went quiet are let go
  for (const p of [...coop.peers])
    if (s.time - p.seen > 20) {
      s.toast(`${p.name} 掉线了`);
      bench(s, p.slot);
      coop.peers = coop.peers.filter((x) => x !== p);
    }
  coop.duo.tick(s, coop.relay, coop.peers);
  if (!coop.peers.length) {
    coop.outV.length = coop.outFx.length = coop.outEv.length = coop.outB.length = coop.outT.length = 0;
    if (s.guestBodies.length) s.guestBodies = [];
    return;
  }
  if (s.indoor !== coop.hostRoom) {
    const me = s.player;
    const R = s.indoor >= 0 ? ROOMS[s.indoor] : null;
    coop.peers.forEach((p, k) => {
      const g = s.fighters[p.slot];
      if (g.hp <= 0 || (R?.theme==='void' && !(g.level>=voidLevel))) return;
      // into the room with you (a step to your side) if they were by its door, or out beside you when you come out
      // (one off on their own, through a 传送阵, stays where they are)
      const byDoor = !R || !R.door || Math.hypot(g.pos[0] - R.door[0], g.pos[2] - R.door[1]) < 60;
      if ((s.indoor >= 0 && byDoor) || roomAt(g.pos[0], g.pos[2])) {
        const a = me.yaw + Math.PI / 2, off = (k + 1) * 1.3 * (k % 2 ? -1 : 1);
        g.pos = [me.pos[0] + Math.sin(a) * off, me.pos[1], me.pos[2] + Math.cos(a) * off];
        g.vel = [0, 0, 0];
        g.home = [g.pos[0], g.pos[2]];
      }
    });
    coop.hostRoom = s.indoor;
  }
  placeGuests(s, dt);
  s.guestBodies = coop.peers.map((p) => s.fighters[p.slot]).filter((f) => !(f as any).benched);
  coop.sendT -= dt;
  if (coop.sendT > 0) return;
  coop.sendT = 1 / 12;
  coop.sentAt = Date.now();
  const tick = ++coop.key;
  const key = tick % 24 === 0;
  const third = tick % 3 === 0;
  // my own look (the outfit's body and the pieces) goes out when it changes
  const myLook = lookOf(s), lk = lookKey(myLook);
  if (lk !== coop.look) {
    coop.look = lk;
    (s.player as any).netDirty = true;
  }
  // only what's near a guest is sent (what's near me alone they can't see), and not all of it every time: the
  // fight close by twelve times a second, further off and the townsfolk four times (the guest runs them on between)
  const guests = coop.peers.map((p) => s.fighters[p.slot]);
  const gd = (f: Fighter) => {
    let d = Infinity;
    for (const g of guests) d = Math.min(d, Math.hypot(g.pos[0] - f.pos[0], g.pos[2] - f.pos[2]));
    return d;
  };
  const F: any[] = [], XS: any[] = [];
  for (const f of s.fighters) {
    const a = f as any;
    if (f.id === s.kingIds[1]) continue; // guests sample the patrol directly, without network interpolation
    if (a.benched || a.away || a.ghost || (f.hp <= 0 && f.actT > 3 && f.team !== 'ally')) continue;
    const mine = f.id === s.player.id || a.remote;
    const d = mine ? 0 : gd(f);
    const folk = f.team === 'npc' || a.folk !== undefined;
    if (!mine) {
      if (a.giant ? d > 200 : folk ? d > 70 : d > 140) continue;
      if (!key && !a.netDirty && (folk || (d > 60 && !a.giant)) && !third) continue;
    }
    const row: any[] = [f.id, r1(f.pos[0]), r2(f.pos[1]), r1(f.pos[2]), r2(f.yaw), f.act, f.anim, r2(f.actT), r2(f.actDur), Math.round(f.hp), Math.round(f.maxHp), a.hitAt ?? 0, (a.hitHeavy ? 1 : 0) | (a.frozen ? 2 : 0), f.run ? [f.run.id, r2(f.run.t)] : 0];
    const g = a.giant;
    row.push(g ? [g.key, g.move ? g.move.m.id : '', g.move ? r2(g.move.t) : 0, r2(g.open), g.phase, g.awake ? 1 : 0, g.lavaT === undefined ? null : r2(g.lavaT)] : 0);
    if (key || a.netDirty) {
      if (f.id === s.player.id) row.push(myLook.body, f.name, f.team, myLook.worn);
      else row.push(f.model, f.name, f.team, a.worn ?? null);
    }
    a.netDirty = false;
    F.push(row);
    if (!folk) {
      const x = shows(f);
      if (x) XS.push(x);
    }
  }
  // the kit's pets near a guest (wolves, hawks, puppets, turrets) and the poison / bleed / burn on those sent
  const KW = kitWorld(s), sentIds = new Set(F.map((r) => r[0]));
  const pets = KW.pets.filter((p) => guests.some((g) => Math.hypot(g.pos[0] - p.x, g.pos[2] - p.z) < 140)).map((p) => ({ ...p, x: r1(p.x), y: r2(p.y), z: r1(p.z), yaw: r2(p.yaw) }));
  const dots = KW.dots.filter((d) => d.t > 0 && sentIds.has(d.tgt)).map((d) => [d.tgt, d.kind, r1(d.t)]);
  const T = s.teles.map((t) => [t.shape, r1(t.x), r1(t.z), r2(t.yaw), r1(t.r), r2(t.r2), r2(t.t), t.wind, t.color, t.owner]);
  const zones = s.zones.map((z) => ({ ...z, touched: [], data: safe(z.data) }));
  const proj = s.proj.map((p) => safe(p));
  const near = (f: Fighter) => gd(f) < 140;
  coop.relay.send({
    t: 's',
    wt: Math.round(s.worldT),
    w: { ...s.weather, amt: r2(s.weather.amt), prevAmt: r2(s.weather.prevAmt), wet: r2(s.weather.wet), snow: r2(s.weather.snow) },
    gf: s.giantFight,
    f: F,
    me: Object.fromEntries(coop.peers.map((p) => [p.slot, meRecord(s.fighters[p.slot])])),
    tide:[tideStage(s),...coast.map((_,i)=>tideMask(s,i))],
    tel: T,
    z: zones,
    p: proj,
    v: coop.outV,
    fx: coop.outFx,
    ev: coop.outEv,
    end: s.end.ch ? { ch: { ...s.end.ch } } : s.end.tower ? { tower: { floor: s.end.tower.floor, state: s.end.tower.state, ids: s.end.tower.ids } } : null,
    ...newThings(s, near, guests, key || third),
    bub: coop.outB,
    nt: coop.outT,
    xs: XS,
    pets,
    dots,
  });
  coop.outB = [];
  coop.outT = [];
  coop.outV = [];
  coop.outFx = [];
  coop.outEv = [];
}
/** the host's haul that isn't a kill (a dungeon's chest, the caravan's pay): the guests near get a share */
function payGuests(s: Sim, xp: number, coins: number, who: string) {
  if (coop.role !== 'host' || !coop.peers.length) return;
  const me = s.player;
  for (const p of coop.peers) {
    const g = s.fighters[p.slot];
    if (Math.hypot(g.pos[0] - me.pos[0], g.pos[2] - me.pos[2]) < 80) coop.relay?.send({ t: 'pay', gid: p.gid, xp, coins, who });
  }
}
/** a kill on the host pays the guests near it (their own saves) */
export function hostKill(s: Sim, def: Fighter, xp: number, coins: number) {
  if (coop.role !== 'host' || !coop.peers.length) return;
  for (const p of coop.peers) {
    const g = s.fighters[p.slot];
    if (Math.hypot(g.pos[0] - def.pos[0], g.pos[2] - def.pos[2]) < 60) coop.relay?.send({ t: 'pay', gid: p.gid, xp, coins, who: def.name });
  }
}
/** the new things a guest needs to see (2026-12): the beasts walked by hand (your mount, the herders' horses, the
 *  caravan's camels), the host on horseback or in the boat, the dungeon's run, the sandstorm, the bosses' 红血 and
 *  what they've learned */
function newThings(s: Sim, near: (f: Fighter) => boolean, guests: Fighter[], slow: boolean) {
  const gnear = (x: number, z: number, r: number) => guests.some((g) => Math.hypot(g.pos[0] - x, g.pos[2] - z) < r);
  const an: any[] = [];
  s.animals.forEach((a, i) => {
    const A = a as any;
    if (A.away) return;
    // the beasts walked by hand near me (as before), and now every beast near a guest (deer, boars, wolves, hens: they
    // used to stand still in the guest's world)
    const byHand = (A.scripted || A.mine || A.ridden) && Math.hypot(a.x - s.player.pos[0], a.z - s.player.pos[2]) < 160;
    if (!byHand && !gnear(a.x, a.z, 80)) return;
    an.push([i, r1(a.x), r2(a.y), r1(a.z), r2(a.yaw), r1(a.speed), A.coat ?? 0, a.state]);
  });
  const mt = (s as any).mt, own = (s.progress as any).mt?.boat;
  const run = DG(s).run;
  const bm: any[] = [];
  for (const f of s.fighters) if ((f as any).boss && (f as any).bm?.on && near(f)) bm.push([f.id, nodesOf(s, f), (f as any).red ? 1 : 0]);
  const W = s.war;
  // the jars and crates broken near a guest (four times a second)
  let bk: number[] | undefined;
  if (slow) {
    bk = [];
    for (const b of BREAKABLES) if (b.broken && gnear(b.x, b.z, 90)) bk.push(b.id);
  }
  return {
    an,
    rd: s.riding >= 0 ? [s.riding, saddleH(s)] : null,
    bt: own && mt ? [r1(mt.boat.x), r1(mt.boat.z), r2(mt.boat.yaw), mt.sailing ? 1 : 0, (s as any).lp?.storm ? 1 : 0] : null,
    dg: run ? { ...run, hurt: {} } : null,
    tw: twSnap(s),
    sand: r2((s as any).lp?.sand ?? 0),
    // 首领巢穴: the rite of each lair someone is in (candles lit, spears pulled ...), so guests see it as it stands
    lr: LAIRS.filter((L) => {
      const R = ROOMS.find((r) => r.lair === L.id);
      return R && [s.player, ...s.guestBodies].some((b) => roomAt(b.pos[0], b.pos[2])?.id === R.id);
    }).map((L) => {
      const st = riteOf(s, L.id);
      return [L.id, st.at.map((t) => r1(Math.min(999, s.time - t))), st.done.map((d) => (d ? 1 : 0)), r1(st.moon), st.summoned ? 1 : 0];
    }),
    bm,
    // the world's own happenings: a 奇遇 under way, the false court's patrols, checkpoints, raids and the band after me
    wev: s.ev.cur ? { ...s.ev.cur } : null,
    war: { d: r1(W.dread), po: W.posts.map((p) => [p.active ? 1 : 0, p.down]), raid: W.raid ? { ...W.raid } : null, hunt: W.hunt ? { ...W.hunt } : null, af: W.after },
    bk,
  };
}
function safe(o: any) {
  if (!o || typeof o !== 'object') return o;
  const out: any = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === 'function') continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 12) continue;
    out[k] = v;
  }
  return out;
}

// ================================================================ guest
function onGuestMsg(s: Sim, m: any) {
  if (m.gid && m.gid !== coop.gid) return; // for someone else
  coop.heardAt = Date.now();
  if (m.t === 'no' && m.old === 'guest') {
    coop.status = m.why;
    if (!coop.updating) coop.updating = updateSelf(s, m.why);
    return;
  }
  if (m.t === 'no' && m.old === 'host') {
    // the host is reloading into the new build: I keep saying hello till it's back
    coop.status = m.why;
    if (!coop.hostGone) coop.hostGone = Date.now();
    return;
  }
  if (m.t === 'no') {
    forget();
    coop.status = m.why;
    s.toast(m.why);
    coop.relay?.close();
    coop.role = 'off';
    return;
  }
  if (m.t === 'welcome') {
    const back = coop.hostGone > 0, again = s.netGuest && !back;
    coop.hostGone = 0;
    // (my slot may differ after the host came back: the old one goes back to being someone else's)
    if (coop.mySlot >= 0 && coop.mySlot !== m.slot) (s.fighters[coop.mySlot] as any).benched = true;
    coop.mySlot = m.slot;
    remember();
    coop.hostName = String(m.hn ?? '').slice(0, 16);
    s.netGuest = true;
    coop.status = `已加入房间 ${coop.room.slice(2)}`;
    s.worldT = m.wt;
    // the host's own body stands in the slot that was mine
    const stand = s.fighters[coop.mySlot] as any;
    stand.benched = false;
    stand.remote = false;
    stand.hp = 1;
    if (!again) s.toast(back ? '房主回来了，又在同一个江湖里了' : '进入了房主的江湖：怪、任务和世界都是房主的；你打到的经验和铜钱记在自己身上');
    return;
  }
  if (m.t === 'duoBoard' && m.gid === coop.gid && s.netGuest) return coop.duo.receive(s, m);
  if (m.t === 'pay') {
    const P = s.progress;
    P.coins = (P.coins ?? 0) + m.coins;
    const ups = gainXp(P, m.xp);
    s.text(s.player, `经验 +${m.xp}`, '#a5f3fc');
    if (ups > 0) {
      s.player.level = P.level;
      s.player.maxHp = fullHp(P);
      s.toast(`升级！${P.level} 级`);
    }
    save(P);
    return;
  }
  if (m.t === 'bye' && !m.gid && m.soft) {
    // the host refreshed or closed the page: wait for the same letters to come back (hello every 3 s)
    if (!coop.hostGone) coop.hostGone = Date.now();
    coop.status = '房主刷新了页面，等他回来……';
    s.toast('房主刷新了页面，等他回来……');
    return;
  }
  if (m.t === 'bye' && !m.gid) {
    s.toast('房主解散了队伍');
    forget();
    leave(s);
    return;
  }
  if (m.t === 'who') return sendHello(s); // the host lost me (my tab slept): say hello again
  if (m.t === 'hb') return;
  if (m.t === 's' && coop.mySlot >= 0) applySnap(s, m);
}

const LOCO = new Set(['idle', 'run', 'walk', 'jump']);
function applySnap(s: Sim, m: any) {
  coop.lastSnap = s.time;
  coop.quiet = false;
  if (Math.abs(s.worldT - m.wt) > 3) s.worldT = m.wt;
  // the whole weather as the host has it (only its kind and amount used to come: my own last spell lingered on, the
  // ground stayed as wet or white as mine)
  if (m.w && !Array.isArray(m.w)) Object.assign(s.weather, m.w);
  s.giantFight = m.gf >= 0 ? mapId(m.gf) : -1;
  // the host's word on my own body: a new sequence means it moved me (into a room, back up a fall, a blink, a knock)
  const rec = m.me?.[coop.mySlot];
  const me = s.player, M = me as any;
  if (rec) {
    const [seq, auth, mp, mmp, cd, st] = rec;
    coop.meAuth = !!auth;
    if (seq !== coop.ack) {
      coop.ack = seq;
      M.snapNext = true;
    }
    me.mp = mp;
    me.maxMp = mmp;
    for (const k of Object.keys(me.cds)) if (!(k in cd) && k !== 'dodge') me.cds[k] = 0;
    for (const [k, v] of Object.entries(cd)) me.cds[k] = v as number;
    [me.st.stun, me.st.root, me.st.slow, me.st.daze, me.st.silence, me.st.kneel] = st;
  }
  for (const row of m.f) {
    const id = mapId(row[0]);
    const f = s.fighters[id];
    if (!f) continue;
    const a = f as any;
    a.netSeen = s.time;
    if (row.length > 15) {
      // (my own body is mine: I know what I wear)
      if (id !== 0 && f.model !== row[15] && BODY_OK.test(row[15] ?? '')) f.model = row[15];
      if (id !== 0) a.worn = cleanWorn(row[18]);
      if (id !== 0) f.name = row[16]; // (my own name stays mine: the host calls my body "… （同伴）")
      if (id !== 0) f.team = row[17];
    }
    a.benched = false;
    a.away = false;
    if (id === 0) {
      // my own body: I walk it; the host says how hurt I am, what holds me and what my blows are doing
      f.hp = row[9];
      f.maxHp = row[10];
      coop.meAt = { x: row[1], y: row[2], z: row[3] };
      if (M.snapNext) {
        M.snapNext = false;
        // the host moved me: far (a room, a fall, a blink) is a jump there, near is a short glide there
        if (Math.hypot(f.pos[0] - row[1], f.pos[2] - row[3]) > 4) {
          f.pos = [row[1], row[2], row[3]];
          f.vel = [0, 0, 0];
        } else coop.easeT = 0.3;
      }
      const act = row[5];
      M.hostAct = act;
      if (!LOCO.has(act) && act !== 'dodge') {
        // a blow, a move, a knock, down: the host's (a roll I make myself, here and now)
        if (f.act !== act || Math.abs(f.actT - row[7]) > 0.35) {
          f.act = act;
          f.anim = row[6];
          f.actT = row[7];
          f.actDur = row[8];
          f.hitDone = true;
        }
        M.netAct = act;
      } else if (M.netAct && f.act === M.netAct) {
        // the host is done with it: so am I (it used to stay on for ever and I couldn't walk or strike)
        (s as any).setAct(f, f.grounded ? 'idle' : 'jump', 0, f.grounded ? 'idle' : 'jump');
        M.netAct = null;
      }
    } else {
      // everyone else: eased toward where the host says, run on by how they were going (rows come 4 to 12 a second)
      const was = coop.target.get(id), now = s.time;
      let vx = 0, vz = 0;
      if (was && now - was.at > 0.03 && now - was.at < 1) {
        vx = Math.max(-14, Math.min(14, (row[1] - was.x) / (now - was.at)));
        vz = Math.max(-14, Math.min(14, (row[3] - was.z) / (now - was.at)));
        if (Math.hypot(row[1] - was.x, row[3] - was.z) > 8) vx = vz = 0;
      }
      coop.target.set(id, { x: row[1], y: row[2], z: row[3], yaw: row[4], vx, vz, at: now, cap: was ? Math.min(0.4, (now - was.at) * 1.3) : 0 });
      if (Math.hypot(f.pos[0] - row[1], f.pos[2] - row[3]) > 6) f.pos = [row[1], row[2], row[3]]; // (a blink, a leap: there at once)
      f.act = row[5];
      f.anim = row[6];
      f.actT = row[7];
      f.actDur = row[8];
      f.hp = row[9];
      f.maxHp = row[10];
    }
    a.hitAt = row[11];
    a.hitHeavy = !!(row[12] & 1);
    // locked in ice on the host: shown here, and my own body can't walk out of it
    if (row[12] & 2) a.frozen ??= { t: 3, got: 0, need: 99, last: 0, at: s.time };
    else if (a.frozen) {
      a.frozen = null;
      a.thawBroke = false;
    }
    if (id !== 0 || !LOCO.has(row[5])) f.run = row[13] ? ({ data: f.run && f.run.id === row[13][0] ? f.run.data ?? {} : {}, id: row[13][0], t: row[13][1], net: true } as any) : null;
    if (row[14] && a.giant) {
      const [key, mid, mt, open, phase, awake, lavaT] = row[14];
      const def = GIANTS[key];
      const move = def?.moves.find((x) => x.id === mid);
      // Preserve the attack identity so the rig doesn't restart the clip on every snapshot.
      const prev = a.giant.move;
      if (move && prev?.m === move && mt >= (prev.netTime ?? 0)) {
        prev.t = Math.min(mt + .045, Math.max(prev.t, mt));
        prev.netTime = mt;
        prev.done = mt >= move.wind;
      } else a.giant.move = move ? { m: move, t: mt, netTime: mt, marks: [], done: mt >= move.wind } : null;
      a.giant.lavaT = lavaT ?? undefined;
      a.giant.open = open;
      a.giant.phase = phase;
      a.giant.awake = !!awake;
    }
  }
  // statuses and the kit's marks on everyone sent (cleared on those with none)
  if (m.xs) {
    const xs = new Map<number, [any, any]>(m.xs.map((r: any[]) => [mapId(r[0]), [r[1], r[2]]]));
    for (const row of m.f) {
      const id = mapId(row[0]), f = s.fighters[id];
      if (!f || f.team === 'npc' || (f as any).folk !== undefined) continue;
      const [st, kv] = xs.get(id) ?? [0, 0];
      for (const k of Object.keys(f.st) as (keyof typeof f.st)[]) {
        const v = st ? st[k] ?? 0 : 0;
        if (f.st[k] !== v && f.st[k] < 1e6) f.st[k] = v;
      }
      if (kv || (f as any).kit) {
        const K = kitOf(f) as any;
        for (const key of KIT_VIS) K[key] = kv ? kv[key] ?? 0 : 0;
        K.seed = kv && kv.seed ? { by: -1, t: kv.seed.t, dmg: 0, r: 0 } : null;
        K.orbit = kv && kv.orbit ? { ...kv.orbit, dmg: 0, every: 1, cd: 1 } : null;
      }
    }
    const KW = kitWorld(s);
    KW.pets = (m.pets ?? []).map((p: any) => ({ ...p, owner: mapId(p.owner) }));
    KW.dots = (m.dots ?? []).map(([tgt, kind, t]: any[]) => ({ src: -1, tgt: mapId(tgt), dps: 0, t, kind, acc: 0 }));
  }
  // whoever the host hasn't mentioned for a while is out of sight (or benched): hide them (rows further off come
  // only every third snapshot, so not at the first miss)
  for (const f of s.fighters) {
    const a = f as any;
    if (f.id === 0 || s.time - (a.netSeen ?? -9) < 0.7) continue;
    if (f.team !== 'npc' && a.folk === undefined) a.benched = true;
    // the herders the host has put away (landplay.ts) go too (they're 'npc', so the line above leaves them)
    if (a.scripted) a.away = true;
    coop.target.delete(f.id);
  }
  if (Array.isArray(m.tide)) s.tide.guestLights=m.tide;
  s.teles = m.tel.map((t: any[]) => ({ shape: t[0], x: t[1], z: t[2], yaw: t[3], r: t[4], r2: t[5], t: t[6], wind: t[7], color: t[8], owner: mapId(t[9]) }));
  s.zones = m.z.map((z: any) => ({ ...z, owner: mapId(z.owner) }));
  s.proj = m.p.map((p: any) => ({ ...p, owner: p.owner !== undefined ? mapId(p.owner) : p.owner }));
  for (const [n, a] of m.v) (s as any).vq.push({ n, a });
  for (const fx of m.fx) s.fx.push({ t: fx.max, ...fx, to: fx.to !== undefined ? mapId(fx.to) : fx.to, from: fx.from !== undefined ? mapId(fx.from) : fx.from });
  for (const e of m.ev) s.events.push({ ...e, id: e.id !== undefined ? mapId(e.id) : e.id, to: e.to !== undefined ? mapId(e.to) : e.to });
  // the beasts walked by hand, the host's mount and boat, the dungeon, the sandstorm, the bosses' minds
  const S = s as any;
  const shown = new Set<number>();
  for (const [i, x, y, z, yaw, speed, coat, state] of m.an ?? []) {
    const a = s.animals[i] as any;
    if (!a) continue;
    shown.add(i);
    a.away = false;
    if (state) a.state = state;
    if (coat) a.coat = coat;
    if (a.scripted || a.mine || a.ridden || Math.hypot(a.x - x, a.z - z) > 15) {
      a.x = x;
      a.y = y;
      a.z = z;
      a.yaw = yaw;
      a.speed = speed;
      a.netT = null;
    } else a.netT = { x, y, z, yaw, speed, at: s.time }; // eased there in guestStep (12 a second is a step a frame)
  }
  s.animals.forEach((a, i) => {
    const A = a as any;
    if ((A.scripted || A.mine) && !shown.has(i)) A.away = true;
  });
  const hostBody = s.fighters[coop.mySlot] as any;
  if (hostBody) {
    hostBody.rider = !!m.rd;
    hostBody.riderH = m.rd ? m.rd[1] : undefined;
  }
  S.hostBoat = m.bt ?? null;
  DG(s).run = m.dg ? { ...m.dg, room: m.dg.room } : null;
  twApply(s, m.tw ?? null, mapId);
  if (S.lp) S.lp.sand = m.sand ?? 0;
  for (const [id, ages, dn, moon, sum] of (m.lr ?? []) as [string, number[], number[], number, number][]) {
    const st = riteOf(s, id);
    st.at = ages.map((a) => s.time - a);
    st.done = dn.map((d) => !!d);
    st.moon = moon;
    st.summoned = !!sum;
  }
  const minds = new Map<number, [number, number]>((m.bm ?? []).map((r: number[]) => [mapId(r[0]), [r[1], r[2]]]));
  for (const f of s.fighters) {
    if (!(f as any).boss) continue;
    const r = minds.get(f.id);
    (f as any).red = !!r?.[1];
    (f as any).bmN = r ? r[0] : undefined;
  }
  // the world's own happenings as the host has them: a 奇遇, the false court's men on the roads, a raid, the band
  // that's after us (the scenery and the HUD read these)
  s.ev.cur = m.wev ? { ...m.wev, ids: (m.wev.ids ?? []).map(mapId) } : null;
  if (m.war) {
    const W = s.war;
    W.dread = m.war.d;
    (m.war.po ?? []).forEach(([on, down]: number[], k: number) => {
      if (!W.posts[k]) return;
      W.posts[k].active = !!on;
      W.posts[k].down = down;
    });
    W.raid = m.war.raid ? { ...m.war.raid, ids: (m.war.raid.ids ?? []).map(mapId) } : null;
    W.hunt = m.war.hunt ? { ...m.war.hunt, ids: (m.war.hunt.ids ?? []).map(mapId) } : null;
    W.after = m.war.af ?? null;
  }
  // jars and crates: broken where the host's are (pieces fly when one goes)
  if (m.bk) {
    const gone = new Set<number>(m.bk), me = s.player.pos;
    for (const b of BREAKABLES) {
      if (Math.hypot(b.x - me[0], b.z - me[2]) > 80) continue;
      const was = b.broken;
      b.broken = gone.has(b.id);
      if (b.broken && !was) {
        const a = Math.random() * Math.PI * 2;
        (s.breakq ??= []).push({ id: b.id, kind: b.kind, x: b.x, y: b.y, z: b.z, dx: Math.cos(a), dz: Math.sin(a), power: 1, loot: null });
      }
    }
  }
  for (const [x, y, z, text] of m.bub ?? []) s.say(x, y, z, text);
  for (const text of m.nt ?? []) s.toast(`〔${coop.hostName || '房主'}〕${text}`);
  s.end.ch = m.end?.ch ? { ...m.end.ch, id: mapId(m.end.ch.id) } : null;
  s.end.tower = m.end?.tower ? { ...m.end.tower, ids: m.end.tower.ids.map(mapId), t: 0, giant: -1 } : null;
}

/** a guest talks to folk and uses a house's things on its own save (favour, gifts, rumours, errands, shops, the
 *  stove, the books); the inn's bed is left out (sleeping would run my clock away from the host's) */
function guestFolk(s: Sim, interact: boolean) {
  s.syncKings();
  const S = s as any, me = s.player;
  const d = (f: Fighter) => Math.hypot(f.pos[0] - me.pos[0], f.pos[2] - me.pos[2]);
  if (s.dialog >= 0) {
    const t = s.fighters[s.dialog];
    if (!t || (t as any).away || (d(t) > 6 && !s.inBullMeeting()) || (interact && !s.game)) s.dialog = -1;
    s.near = s.dialog;
    return;
  }
  s.near = -1;
  let nd = 3.6;
  for (const f of s.fighters)
    if (f.master && !(f as any).away && !(f as any).ghost && d(f) < nd) {
      s.near = f.id;
      nd = d(f);
    }
  const fn = s.indoor >= 0 ? furnNear(s) : null;
  if (fn && fn.act !== 'inn' && fn.d < nd - 0.45) {
    s.near = -1;
    s.touch = furnTouch(s);
  }
  if (s.near < 0 && !s.touch) s.touch = fallsTouch(s);
  if (!interact || s.game || me.hp <= 0) return;
  if (s.near >= 0) {
    s.dialog = s.near;
    const t = s.fighters[s.dialog] as any;
    S.faceTo(me, t.pos[0], t.pos[2]);
    if(t.id===s.kingIds[1]) s.meetBull();
    if(!s.kingIds.includes(t.id)) s.talk(t.role, t.folk !== undefined ? t.name : undefined);
  } else if (s.touch?.kind === 'furn') doFurn(s, s.touch);
  else if (s.touch?.kind === 'falls' || s.touch?.kind==='courier' || s.touch?.kind==='riteTrial' || s.touch?.kind==='kite') doTouch(s, s.touch);
}

/** the guest's frame in place of the sim's step: my own walking at once, everyone else eased toward the host's word */
export function guestStep(s: Sim, dt: number, inp: { move: number[]; camYaw: number; attack: boolean; dodge: boolean; jump: boolean; skills: boolean[]; ultHeld: boolean; interact: boolean }) {
  const S = s as any;
  dt = Math.min(dt, 0.05);
  s.time += dt;
  S.lastDt = dt;
  s.worldT += dt;
  s.clock = clockOf(s.worldT);
  const me = s.player, M = me as any;
  S.timers(me, dt);
  // my own act runs on here (a roll, or a blow the host told me of) and ends when it's done: nothing used to end it,
  // so after one roll or one hit the body stood in it for good (couldn't walk, couldn't strike)
  me.actT += dt;
  if (me.run && !LOCO.has(me.act)) me.run.t += dt;
  if (!LOCO.has(me.act) && me.act !== 'dead') {
    const grace = me.act === M.hostAct ? 0.6 : 0; // the host still says so: wait a little for its word
    if ((me.actDur > 0 && me.actT >= me.actDur + grace) || me.actT > 6) {
      me.run = null;
      M.netAct = null;
      S.setAct(me, me.grounded ? 'idle' : 'jump', 0, me.grounded ? 'idle' : 'jump');
    }
  }
  // walk, jump, roll here and now (no blows: those go to the host)
  S.control(me, { ...inp, attack: false, skills: inp.skills.map(() => false), ultHeld: false, interact: false });
  (me as any).spdMul = twSpd(s, me); // 天工阙: slow with the core, slower round the mirror
  S.physics(me, dt);
  // while the host moves me (a knock, a move that carries me, held fast) my copy goes where it says
  if ((coop.meAuth || coop.easeT > 0) && coop.meAt) {
    coop.easeT -= dt;
    const k = 1 - Math.exp(-dt * 12), t = coop.meAt;
    me.pos[0] += (t.x - me.pos[0]) * k;
    me.pos[1] += (t.y - me.pos[1]) * k;
    me.pos[2] += (t.z - me.pos[2]) * k;
  }
  twGuestStep(s, dt, me);
  // the room I'm in (the host takes the party in and out), its gates, my own exploring (my own save)
  const R = roomAt(me.pos[0], me.pos[2]);
  s.indoor = R ? R.id : -1;
  const run = DG(s).run;
  if (run && R && R.id === run.room) pushGates(run, R, me);
  stepExplore(s, dt);
  stepLightRun(s,dt);
  // F in a dungeon: the lever, crank or brazier by me (done on the host)
  const dt0 = dgTouch(s), tw0 = twTouch(s);
  s.touch = tw0 && tw0.kind !== 'twexit' ? ({ kind: tw0.kind, id: tw0.id, label: tw0.label } as any) : dt0 && (dt0.kind === 'dglever' || dt0.kind === 'dgcrank' || dt0.kind === 'dgfire') ? ({ kind: dt0.kind, id: dt0.id, label: dt0.label } as any) : null;
  // 首领巢穴's things (the host does them by my body)
  if (!s.touch) {
    const rt = riteTouch(s);
    if (rt) s.touch = { kind: 'rite', id: rt.id, label: rt.label } as any;
  }
  // 传送阵: lit on my own save as I pass; standing on one, F opens the list and I travel on my own (my body is mine;
  // the land round me wakes for me on the host: sim watcher)
  stepGates(s);
  const gate = !s.touch && s.dialog < 0 ? gateAt(s) : null;
  if (gate) s.touch = { kind: 'gate', id: GATES.indexOf(gate), label: lit(s, gate) ? '传送阵' : '传送阵（未亮）' } as any;
  if (inp.interact && s.touch?.kind === 'gate' && !s.game) s.game = { kind: 'gates', from: GATES[s.touch.id].id } as any;
  else if (inp.interact && s.touch && s.touch.kind !== 'gate') coop.relay?.send({ t: 'use', gid: coop.gid });
  else guestFolk(s, inp.interact && !gate);
  // 首领巢穴: ways in come upon, and a lair's card the first time in (on my own save)
  if ((((s as any).lairFindT = ((s as any).lairFindT ?? 0) - dt)) <= 0) {
    (s as any).lairFindT = 0.5;
    lairFinds(s);
  }
  // my own errands' places to reach, and the way someone pointed me (errands.ts, folk.ts)
  stepErrands(s, dt);
  stepWay(s);
  // everyone else: toward where the host last said
  const k = 1 - Math.exp(-dt * 14); // (others ease to where the host has them, run on by their speed)
  for (const [id, t] of coop.target) {
    const f = s.fighters[id];
    if (!f) continue;
    const ahead = Math.min(s.time - t.at, t.cap);
    const tx = t.x + t.vx * ahead, tz = t.z + t.vz * ahead;
    f.pos[0] += (tx - f.pos[0]) * k;
    f.pos[1] += (t.y - f.pos[1]) * k;
    f.pos[2] += (tz - f.pos[2]) * k;
    let dy = t.yaw - f.yaw;
    dy = ((dy + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    f.yaw += dy * k;
    f.actT += dt;
    const cast = (f as any).giant?.move;
    if (cast) cast.t = Math.min((cast.netTime ?? cast.t) + .12, cast.t + dt);
  }
  for (const a of s.animals as any[]) {
    const t = a.netT;
    if (!t) continue;
    const ahead = Math.min(s.time - t.at, 0.15), tx = t.x + Math.sin(t.yaw) * t.speed * ahead, tz = t.z + Math.cos(t.yaw) * t.speed * ahead;
    a.x += (tx - a.x) * k;
    a.y += (t.y - a.y) * k;
    a.z += (tz - a.z) * k;
    let dy = t.yaw - a.yaw;
    dy = ((dy + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    a.yaw += dy * k;
    a.speed = t.speed;
  }
  for (const t of s.teles) t.t += dt;
  for (const fx of s.fx) fx.t -= dt;
  if (s.fx.length) s.fx = s.fx.filter((x) => x.t > 0);
  for (const t of s.toasts) t.t -= dt;
  if (s.toasts.length) s.toasts = s.toasts.filter((x) => x.t > 0);
  for (const b of s.bubbles) b.t -= dt;
  if (s.bubbles.length) s.bubbles = s.bubbles.filter((b) => b.t > 0);
  // what I pressed goes to the host (moves by their ids on my bar)
  const P = s.progress;
  if (inp.attack) coop.pending.attack = true;
  if (inp.dodge) coop.pending.dodge = true;
  if (inp.jump) coop.pending.jump = true;
  const rId = P.bar[BAR_R], ult = !!rId && !!SKILLS[rId]?.ult && (P.skills[rId] ?? 0) > 0;
  inp.skills.forEach((on, i) => {
    const id = P.bar[i];
    if (!on || !id || (P.skills[id] ?? 0) <= 0) return;
    if (i === BAR_R && ult) {
      // the ultimate is held here as at home (0.8 s, letting go or a hit throws it away) and only then sent
      if (s.ultCharge !== null) return;
      if ((me.cds[rId] ?? 0) > 0) return void s.text(me, `冷却 ${(me.cds[rId] ?? 0).toFixed(1)}s`, '#9ca3af');
      if (me.mp < SKILLS[rId].mp) return void s.text(me, '内力不足', '#60a5fa');
      s.ultCharge = 0;
      M.ultHp = me.hp;
      s.text(me, '按住 R 蓄力', '#ffd36a');
      return;
    }
    if ((me.cds[id] ?? 0) > 0) return void s.text(me, `冷却 ${(me.cds[id] ?? 0).toFixed(1)}s`, '#9ca3af');
    if (SKILLS[id] && me.mp < SKILLS[id].mp) return void s.text(me, '内力不足', '#60a5fa');
    coop.pending.cast.push(id);
  });
  if (s.ultCharge !== null) {
    if (!inp.ultHeld || me.hp < (M.ultHp ?? me.hp) || me.act === 'hit' || me.act === 'down' || me.st.stun > 0) {
      s.ultCharge = null;
      s.text(me, '蓄力中断', '#9ca3af');
    } else {
      s.ultCharge += dt;
      me.vel[0] = me.vel[2] = 0;
      if (s.ultCharge >= ULT_CHARGE) {
        s.ultCharge = null;
        coop.pending.cast.push(rId);
      }
    }
  }
  // what I wear, told again when it changes
  if ((coop.lookT -= dt) <= 0) {
    coop.lookT = 1;
    const look = lookOf(s), lk = lookKey(look);
    if (lk !== coop.look) {
      coop.look = lk;
      coop.relay?.send({ t: 'look', gid: coop.gid, body: look.body, worn: look.worn, model: s.player.model });
    }
  }
  coop.inT -= dt;
  if (coop.inT <= 0 && coop.relay) {
    coop.inT = 1 / 20;
    coop.sentAt = Date.now();
    const w = (me as any).wish ?? [0, 0];
    // where I am, how I'm going and which of the host's moves of me I've taken (so it doesn't take a stale place)
    coop.relay.send({ t: 'in', gid: coop.gid, mx: r2(w[0]), mz: r2(w[1]), yaw: r2(inp.camYaw), p: [r2(me.pos[0]), r2(me.pos[1]), r2(me.pos[2])], v: [r1(me.vel[0]), r1(me.vel[2])], by: r2(me.yaw), sq: coop.ack, ...coop.pending });
    coop.pending = { jump: false, dodge: false, attack: false, cast: [] };
  }
  // the host gone quiet (their tab asleep, or the net): wait for them, and only give up after a long while
  const silent = (Date.now() - coop.heardAt) / 1000;
  if (silent > 6 && !coop.quiet) {
    coop.quiet = true;
    s.toast('房主那边没动静了（可能切到了后台），等他回来……');
  }
  if (silent > 150) {
    s.toast('和房主断开了');
    leave(s);
  }
  void rearmGiant;
}

/** T: trade seals with the one beside you (a guest asks the host) */
export function twSwapKey(s: Sim) {
  if (coop.role === 'guest' && s.netGuest) coop.relay?.send({ t: 'twswap', gid: coop.gid });
  else twSwap(s);
}
