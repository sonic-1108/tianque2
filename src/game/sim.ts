import { tideRun,tideStage,stepTide,tideDefeated } from './tideStory';
import { coast,tideGiants } from './tideData';
// The whole game world, stepped once per frame: the player, the bandits in their dens, projectiles, zones on
// the ground and the little effects the renderer draws. Pure logic: no React, no three.js.
import './auditAreas';
import { denDetour } from './props';
import { stepLairs, toLairs } from './lairPlay';
import { addRep } from './rep';
import { stepExplore } from './explore';
import { makeLandPlay, stepLandPlay } from './landplay';
import { makeDungeons, stepDungeon } from './dungeon';
import { makeTwin, stepTwin, twFilter, twRespawn, twSpd, twTaken, twThink, twWish, twinFloor, TW } from './twin';
import { twDown } from './twinBoss';
import { bmBeaten, bmDealt, bmTaken, bmThink, bmTick, bmWon } from './bossmind';
import { freezes, regionAt } from './outer';
import { bullPatrol } from './bullPatrol';
import { audience,kings,voidLevel } from './celestials';
import { locals } from './scenicFolk';
import { REGION_FOLK } from './regions';
import { LAND_SHOE } from './shoes';
import { beginCrossing, stepCrossing, type Crossing } from './odyssey';
import { ashore, makeMounts, mountWades, rideMul, sailBlocked, sailFloor, sailing, stepMounts } from './mounts';
import { makeSnow, snowSpeed, stepSnow, type SnowState } from './snow';
import { makeHanzhong } from './hanzhong';
import { makeSagas, stepSagas } from './sagas';
import type {LightRun,KiteFlight} from './skytrail';
import { gateAt, stepGates } from './gates';
import { ROAD_N, roadPoint } from './layout';
import { makeAnimals, stepAnimals, type Animal } from './animals';
import { CT_POS } from './court';
import { makePools, newWar, raidOn, marketShut, shiftDread, stepWar, type War } from './conflict';
import type { VillageGame } from './villagePlay';
import { journeyVisit } from './journey';
import { stepLightRun, addTitle, bag, doTouch, earn, makeHerbs, policyNow, stepSpar, touchable, type Herb, type Touch } from './play';
import { folkNotice, stepWay } from './folk';
import { errandAt, errandPlan, errandWays, stepErrands } from './errands';
import { doFurn, furnNear, furnTouch } from './furnish';
import { alignShared, clockOf, newWeather, SHARED, sharedNow, stepWeather, SEASONS, type ClockInfo, type Weather } from './clock';
import { dateOf, hauntsFor, planFor, type Entry, type Plan } from './life';
import type { Folk } from './places';
import type { Fighter, Fx, InputState, Projectile, SectId, Status, Team, Zone } from './types';
import { DENS, DEN_R, FOE_KINDS, TQ_DEN, bossNameOf, menNameOf } from './foes';
import { ICE, MAX_SLOPE, VILLAGE_R, VILLAGE_SPAWN, WATER_Y, buildingFloor, clampWorld, groundHeight, pushOutOfBuildings, pushOutOfTrees } from './world';
import { settleWeapons, wpnDodge, wpnHit, wpnKill, wpnPre, wpnStep, wpnSwing, wpnSwingK } from './forge';
import { JH_TOUCH, giveGear, allyDown, allyPower, compPerk, wear, startEscort, endEscort, allyThink, allyUp, doJhTouch, dropFrom, fullHp, gearOf, jhTouch, levelFor, makeArenaPool, makeJianghu, newJH, rivalBeaten, stepArena, stepRivals, stepSeasons, warm, addVillagePts, type JH } from './jianghu';

/** what a body stands on: the ground, or the lake's surface (wading / swimming) */
/** what a body stands on: the ground (or the river's bed), or, given its feet's height, a roof, a terrace or a step it's on */
const NO_CELL: number[] = [];
const floorAt = (x: number, z: number, y?: number) => {
  const room = roomAt(x, z);
  if (room) {
    const R = roomRealm(room);
    if (R) return realmFloor(R, x, z); // a 秘境: the floor its splats show
    if (room.theme === 'twin') return Math.max(twinFloor(room, x, z), y === undefined ? -Infinity : buildingFloor(x, z, y)); // 天工阙: its pit and chasm drop away
    return Math.max(ROOM_Y, y === undefined ? -Infinity : buildingFloor(x, z, y)); // in a room: its floor, or the bench you're on
  }
  return Math.max(groundHeight(x, z), ICE.on && freezes(x, z) ? WATER_Y : WATER_Y - 1.1, y === undefined ? -Infinity : Math.max(buildingFloor(x, z, y), rockTop(x, z, y)));
};
/** no way out but up a slope too steep to walk, whichever way you turn */
function boxedIn(x: number, z: number, g: number) {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    if (floorAt(x + Math.cos(a) * 1.5, z + Math.sin(a) * 1.5) - g <= MAX_SLOPE * 1.5) return false;
  }
  return true;
}
import { BAR_KEYS, BAR_R, Progress, STORY_V, gainXp, load, playerMaxHp, pointsAtLevel, playerPower, save, skillPower, xpFor } from './progress';
import { WANDERER, heroOf } from './heroes';
import { SKILLS } from './skills';
import './moves2';
import { makeHansi } from './hansi';
import { JUG, juggleInput, juggleStart, stepJuggle } from './juggle';
import { houseCol, kitAfter, kitGuard, kitHidden, kitSpeed, kitStep, kitSwing } from './kit';
import { LOOKS, LookCtx } from './looks';
import { NPCS, QUESTS, fromStory, type NpcRole } from './quests';
import { controlRemote, hostKill, makeCoopSlots } from '../net/coop';
import { makeGhosts } from '../net/world';
import { fromVfx, type Impact } from './impacts';
import { pushOutOfBreakables, shotBreaks, smash, stepBreakables, type BreakEv } from './breakables';
import { pushOutOfRocks, rockTop } from './rocks';
import { eventPlayerDown, makeEvents, newEvents, stepEvents } from './events';
import { endLunhui, lhKill, lhMods, makeLunhui, newLunhui, stepLunhui } from './lunhui';
import { realmName, takeXwUps, xw, xwOf } from './xiuwei';
import { END_TOUCH, doEndTouch, endTouch, makeEndgame, newEnd, onEndKill, onPlayerDown, roomOpen, startTower, endTower, stepEndgame, towerBest } from './endgame';
import { ALL_FOLK, ROOMS, ROOM_Y, roomAt, roomSpawn, roomExit, roomRealm } from './interiors';
import { pushOutOfRealm, realmFloor, realmGap } from './realms';
import { hasPerk } from './wardrobe';
import { GIANT_OF_RING, avatarCheck, makeAvatar, bodyH, bodyR, giantRespawn, giantTakes, giantThink, helperThink, makeGiant, pushFromGiants, stepTeles, type Tele } from './giants';

/** an ultimate goes off only after R is held this long (the owner's rule); letting go or a hit throws it away */
export const ULT_CHARGE = 0.8;

export const PLAYER = 0;
const GRAVITY = 24;
const RUN = 6.8;
const NPC_RUN = 5.0;
/** basic attack chain: duration, strike moment, damage */
const CHAIN = [
  { dur: 0.42, at: 0.17, dmg: 30 },
  { dur: 0.42, at: 0.17, dmg: 34 },
  { dur: 0.62, at: 0.3, dmg: 52 },
];
const MELEE_RANGE = 2.5;

export interface SimEvent {
  k: 'hit' | 'kill' | 'swing' | 'cast' | 'dodge' | 'jump' | 'land' | 'throw' | 'zone' | 'level' | 'step';
  x: number;
  y: number;
  z: number;
  id?: number; // who
  to?: number; // whom (hits)
  n?: number; // damage
  heavy?: boolean;
  crit?: boolean;
  color?: string;
  skill?: string;
}

export interface HitOpts {
  knock?: number; // push away (m/s)
  down?: number; // knocked down this long (with or without a launch)
  dur?: number; // a stagger this long (default 0.3, 0.45 with a knock)
  flinch?: boolean; // a twitch: interrupts nothing that has armour, staggers 0.2 s
  crit?: boolean; // shown as a critical (big gold number)
  heavy?: boolean; // the heavy hit effect and hit-stop
  ranged?: boolean; // from afar: 金钟罩 doesn't throw it back
  breakArmor?: boolean; // goes through 霸体 and 金钟罩's poise
  silence?: number;
  bury?: number; // 钉地斩: nailed into the ground
  reflected?: boolean;
  skill?: string; // the move it came from (a shot's, after its thrower has moved on): the hit event carries it
  launch?: number; // up into the air and down
  stun?: number;
  root?: number;
  kneel?: number;
  slow?: number;
  daze?: number;
  mult?: number; // the move's level (defaults to the caster's current castMult; basic attacks pass 1)
  stagger?: boolean; // default true
  color?: string;
  fromX?: number; // push away from this point instead of the attacker
  fromZ?: number;
  noScale?: boolean; // a fixed amount (drain)
  noProc?: boolean; // a forged weapon's own shot: sets off no more weapon effects (forge.ts)
  wcrit?: boolean; // a 金 weapon's crit (forge.ts wpnPre)
}

const noStatus = (): Status => ({ slow: 0, root: 0, stun: 0, kneel: 0, daze: 0, crit: 0, invuln: 0, armor: 0, buffAtk: 0, rage: 0, shield: 0, weak: 0, silence: 0, protect: 0, wardT: 0, exhaust: 0 });

/** 血怒: basic attacks play this much faster, hit this much harder, legs this much quicker (天阙 1's numbers) */
export const RAGE = { t: 5, dmg: 1.2, lifesteal: 0.12, speed: 1.4, move: 1.15 };

/** an effect for the renderer: a VFXSystem call by name with plain arguments ([x,y,z] arrays become vectors) */
export interface VCmd {
  n: string;
  a: any[];
}

export class Sim {
  crossing: Crossing | null = null;
  /** how near a foe must come to see you (1, or less in 夜行衣 by night) */
  seenK = 1;
  fighters: Fighter[] = [];
  /** red marks on the ground where a giant's blow is coming (giants.ts) */
  teles: Tele[] = [];
  /** the giant whose ground you're on (-1: none) */
  giantFight = -1;
  proj: Projectile[] = [];
  zones: Zone[] = [];
  fx: Fx[] = [];
  time = 0;
  progress: Progress;
  toasts: { text: string; t: number; id: number }[] = [];
  lastTarget = -1;
  /** what happened this frame, for sound, effects and the camera (the renderer empties it) */
  events: SimEvent[] = [];
  /** a moment's freeze when the player lands a blow (seconds) */
  hitstop = 0;
  /** seconds of slow motion left (a kill by the player); the camera loop reads it */
  slowmo = 0;
  emit(e: SimEvent) {
    if (this.events.length < 200) this.events.push(e);
    // the ground feels it (impacts.ts): a body struck, thrown down, rolling, landing hard
    if (e.k === 'hit' || e.k === 'land' || e.k === 'dodge' || e.k === 'kill') {
      const g = groundHeight(e.x, e.z), f = e.to !== undefined ? this.fighters[e.to] : e.id !== undefined ? this.fighters[e.id] : null;
      const fy = f ? f.pos[1] : e.y, air = fy - g > 2.2;
      if (e.k === 'hit') this.impact({ k: 'point', x: e.x, y: fy, z: e.z, r: e.heavy ? 1.3 : 0.7, power: (e.heavy ? 0.55 : 0.28) + (e.crit ? 0.15 : 0), el: 'blunt', color: e.color, src: 'hit', who: e.id, air }); // (a hit's colour is its house's, not an element: a pale blue cut would frost the ground)
      else if (e.k === 'land') this.impact({ k: 'point', x: e.x, y: e.y, z: e.z, r: e.heavy ? 1.6 : 0.5, power: e.heavy ? 0.7 : 0.15, el: 'blunt', src: 'land', who: e.id });
      else if (e.k === 'dodge') this.impact({ k: 'point', x: e.x, y: e.y, z: e.z, r: 0.8, power: 0.15, el: 'wind', src: 'dodge', who: e.id, yaw: f?.yaw });
      else this.impact({ k: 'point', x: e.x, y: fy, z: e.z, r: 1, power: 0.3, el: 'blunt', src: 'kill', who: e.to, air });
    }
  }
  /** what reaches the ground (impacts.ts): breaks what's breakable, and goes to the renderer near the player */
  envq: Impact[] = [];
  breakq: BreakEv[] = [];
  impact(im: Impact) {
    const p = this.fighters[PLAYER];
    if (p && Math.abs(im.x - p.pos[0]) < 140 && Math.abs(im.z - p.pos[2]) < 140 && this.envq.length < 200) this.envq.push(im);
    smash(this, im);
  }
  /** effect commands for the renderer (the old game's vfx.* calls, made from the sim) */
  vq: VCmd[] = [];
  vfx(n: string, ...a: any[]) {
    if (this.vq.length < 400) this.vq.push({ n, a });
    const im = fromVfx(n, a);
    if (im) this.impact(im);
  }
  /** a camera shake for whoever sees it: amount, and where (only felt near the player) */
  shake(amount: number, x: number, z: number) {
    const p = this.fighters[PLAYER];
    if (!p) return;
    const d = Math.hypot(p.pos[0] - x, p.pos[2] - z);
    if (d < 30) this.vfx('shake', amount * Math.max(0, 1 - d / 30));
  }
  /** something to do a moment from now (sim time): a delayed blow, a column of fire */
  private soon: { t: number; fn: () => void }[] = [];
  later(t: number, fn: () => void) {
    this.soon.push({ t, fn });
  }
  private projSeq = 0;
  /** the villager the player stands next to (F talks), and the one being talked to */
  tide = tideRun();
  watchingDuel = false;
  kingIds:number[]=[];
  // Let a player finish the riddle by voice at the meeting point without
  // stopping the shared patrol for everyone else.
  private bullMeeting?: { x:number; z:number; time:number };
  meetBull(now=Date.now()) {
    const {x,z}=bullPatrol(now);
    this.bullMeeting={x,z,time:now};
  }
  inBullMeeting(now=Date.now()) {
    const m=this.bullMeeting, p=this.player.pos;
    return this.dialog===this.kingIds[1] && !!m && now>=m.time && now-m.time<60000 &&
      this.indoor<0 && Math.hypot(p[0]-m.x,p[2]-m.z)<=6;
  }
  syncKings(now=Date.now()){
    const {present}=audience(now);
    this.kingIds.forEach((id,i)=>{(this.fighters[id] as any).away=!present[i];});
    const bull=this.fighters[this.kingIds[1]];
    if (bull) {
      const {x,z,yaw}=bullPatrol(now);
      bull.pos[0]=x; bull.pos[1]=groundHeight(x,z); bull.pos[2]=z;
      bull.yaw=yaw+Math.PI;
    }
  }
  near = -1;
  /** the door the player stands at: a room id (outside its door), -2 (at a room's way out) or -1 */
  door = -1;
  /** the room the player is in, and where they stood outside before going in */
  indoor = -1;
  /** the beasts on the map (animals.ts) */
  animals: Animal[] = makeAnimals();
  /** the world's clock (game seconds since it began) and its weather, kept between visits */
  worldT = 0;
  weather: Weather = newWeather();
  clock: ClockInfo = clockOf(0);
  private worldSaveT = 0;
  /** 江湖志: what happened and when (the year turning, festivals, first snow, what the player did) */
  chronicle: Entry[] = [];
  /** what the chronicle has already written (so a visit doesn't write the same festival twice) */
  private marks = { season: -1, fest: -1, snowY: -1, stormD: -1, quest: -1 };
  private boarSeen = false;
  private goreAt = -9;
  /** 玩法 (play.ts): short boosts (seconds left), the little game on screen, the court's counsel standing, the sparring
   *  bouts, the horse you're on, the herbs in the wild, what's in reach to touch, words floating over things */
  buffs = { speed: 0, dmg: 0, regen: 0, haste: 0, zhang: 0 };
  /** whom you last struck and who last struck you (and when): companions go for them first */
  pTgt = -1;
  pTgtT = -99;
  pFoe = -1;
  pFoeT = -99;
  game: any = null;
  /** after 伪帝: 巨人挑战, the trial tower (endgame.ts) */
  end = newEnd();
  /** 江湖奇遇 (events.ts) and 轮回秘境 (lunhui.ts) */
  ev = newEvents();
  lh = newLunhui();
  /** 联机 as a guest: the world here is the host's, drawn from their snapshots; no blow lands here (net/coop.ts) */
  netGuest = false;
  policy: { id: string; until: number } | null = null;
  spar: { wave: number; t: number; ids: number[] } | null = null;
  riding = -1;
  herbs: Herb[] = makeHerbs();
  /** 雪岭: the cold, the lotus, the ice cave's monk (snow.ts) */
  snow!: SnowState;
  wolfSeen = false;
  gateT = 0;
  lightRun: LightRun | null = null;
  riteTrial: import('./lanternCourt').Rite | null = null;
  finaleAt = -Infinity;
  kite: KiteFlight | null = null;
  touch: Touch | null = null;
  bubbles: { x: number; y: number; z: number; text: string; t: number }[] = [];
  private sparPool: Fighter[] = [];
  /** 伪朝声势, its patrols and checkpoints, the night raids (conflict.ts) */
  war: War = newWar();
  /** 江湖: the village's growth, the ring, the glades (jianghu.ts) */
  jh: JH = newJH();
  /** this step's companions and militia on their feet (bandits pick among them and you) */
  allyList: Fighter[] = [];
  /** 联机: the guests' bodies here on the host (net/coop.ts keeps it), so the land wakes round a guest as round you */
  guestBodies: Fighter[] = [];
  /** whose eyes a foe goes by: you, or a guest standing nearer to it (alone, far off, a guest used to walk through a
   *  sleeping land: dens that never stirred, folk frozen, beasts stock still) */
  watcher(f: Fighter): Fighter {
    const p = this.player;
    if (!this.guestBodies.length) return p;
    let best = p, bd = p.hp > 0 ? this.dist(f, p) : Infinity;
    for (const g of this.guestBodies) {
      if (g.hp <= 0 || (g as any).benched) continue;
      const d = this.dist(f, g);
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    return best;
  }
  /** how near the nearest of you and the guests is to a spot */
  /** bodies by metre square for the push between bodies (reused every frame) */
  pushCells = new Map<number, number[]>();
  /** far from everyone (150 m), at rest, minding its own: not moved this frame (and it doesn't push or get pushed).
   *  Not: you, a guest, a companion, anyone chasing or chased, in a move, airborne, a giant, a story's or event's man. */
  markDormant() {
    for (const f of this.fighters) {
      const a = f as any;
      a.dormant =
        f.id !== PLAYER && !a.remote && !a.ghost && !a.benched && f.team !== 'ally' && !a.giant && !a.mode && f.hp > 0 && !f.aggro && f.grounded && !f.run &&
        (f.act === 'idle' || f.act === 'run') && f.st.stun <= 0 && f.st.root <= 0 && !a.frozen &&
        this.watchDist(f.pos[0], f.pos[2]) > 150;
      if (a.dormant) f.vel[0] = f.vel[2] = 0;
    }
  }
  watchDist(x: number, z: number): number {
    let d = Math.hypot(this.player.pos[0] - x, this.player.pos[2] - z);
    for (const g of this.guestBodies) if (!(g as any).benched) d = Math.min(d, Math.hypot(g.pos[0] - x, g.pos[2] - z));
    return d;
  }
  /** the room a body is in (yours is `indoor`; a guest's is where its body stands) */
  roomOf(b: Fighter): number {
    return b === this.player ? this.indoor : (roomAt(b.pos[0], b.pos[2])?.id ?? -1);
  }
  /** the camera turns to this yaw on the next frame (going through a door), then it's cleared */
  camSnap: number | null = null;
  /** a short fade the UI plays when the player goes through a door */
  fadeT = 0;
  /** go in at the door you stand at, or out of the room you're in */
  useDoor() {
    if (this.door >= 0) {
      this.enterRoom(this.door);
      return;
    } else if (this.door === -2 && this.indoor >= 0) {
      this.leaveRoom();
      return;
    }
  }
  /** straight to a spot out on the land (a challenge's edge), with a fade */
  teleport(x: number, z: number) {
    if (this.indoor >= 0) this.leaveRoom();
    const p = this.player;
    p.pos = [x, groundHeight(x, z) + 0.1, z];
    p.vel = [0, 0, 0];
    p.grounded = true;
    this.fadeT = 1.1;
  }
  /** into a room by its number (its door, or a challenge in 天魔窟) */
  enterRoom(id: number) {
    const p = this.player;
    {
      const r = ROOMS[id];
      if (!r) return;
      if (r.theme==='void' && !(this.progress.level>=voidLevel)) {
        this.toast('虚空领地需达到 30 级方可进入。');return;
      }
      if (r.vista && !beginCrossing(this,r)) return;
      if (r.theme === 'home' && !this.progress.home) {
        this.toast('门锁着。门口的木牌上写着：空宅出售，三百文。');
        return;
      }
      if (!roomOpen(this, r)) {
        this.toast(r.theme === 'trial' ? '塔门紧闭，门上刻着：「天阙钟鸣之日，此门方开。」' : '石缝里吹出一股阴风，深不见底。还不是下去的时候。');
        return;
      }
      if (this.indoor >= 0) this.leaveRoom();
      const [x, z] = roomSpawn(r);
      const R = roomRealm(r);
      p.pos = [x, R ? realmFloor(R, x, z) : ROOM_Y, z];
      p.yaw = R ? R.spawnYaw : 0; // facing into the room (-z)
      this.indoor = r.id;
      this.camSnap = p.yaw;
      this.toast(r.name);
      if (R?.card && !(this.progress.done as any)['realm:' + R.id]) {
        (this.progress.done as any)['realm:' + R.id] = 1;
        this.pushNote({ title: `秘境 · ${R.name}`, text: R.intro });
      }
      if (r.theme === 'trial') startTower(this);
    }
    p.vel = [0, 0, 0];
    p.grounded = true;
    this.fadeT = 0.45;
    this.door = -1;
    (this as any).arrive = true;
  }
  /** out of the room you're in, onto its doorstep facing away from the door */
  leaveRoom() {
    if (this.indoor < 0) return;
    const p = this.player, r = ROOMS[this.indoor];
    if (r.theme === 'trial' && this.end.tower) endTower(this, 'left');
    const fx = Math.sin(r.doorYaw), fz = Math.cos(r.doorYaw); // the way out of the door
    const x = r.door[0] + fx * 0.8, z = r.door[1] + fz * 0.8;
    const back = r.vista && this.crossing;
    p.pos = back ? back.origin : [x, groundHeight(x, z), z];
    p.yaw = back ? back.yaw : Math.atan2(-fx, -fz);
    this.crossing = null;
    this.camSnap = p.yaw;
    this.indoor = -1;
    p.vel = [0, 0, 0];
    p.grounded = true;
    this.fadeT = 0.45;
    this.door = -1;
    (this as any).arrive = true;
  }
  dialog = -1;
  /** seconds since this talk began, and with whom (the talk scene: render/Scene camera, Rig bow, Hud bars) */
  talkT = 0;
  bullLineAt = 0;
  talkWith = -1;
  /** the player holding R for an ultimate: seconds held (null = not charging) */
  ultCharge: number | null = null;
  private toastId = 0;
  private nextId = 0;

  constructor(progress?: Progress) {
    this.progress = progress ?? load();
    // 人情事 (errands.ts) as folk.ts sees them, without the two importing each other
    (this as any).errandWays = () => errandWays(this);
    (this as any).errandAt = (name: string) => errandAt(this, name);
    try {
      const w = JSON.parse(localStorage.getItem('tq2_world_v1') ?? 'null');
      if (w && typeof w.t === 'number' && isFinite(w.t)) {
        this.worldT = w.t;
        if (w.w?.kind) this.weather = { ...newWeather(), ...w.w };
        if (Array.isArray(w.c)) this.chronicle = w.c;
        if (w.m) this.marks = { ...this.marks, ...w.m };
        if (w.p?.id) this.policy = w.p;
        if (w.war) {
          const W = this.war;
          if (typeof w.war.d === 'number') W.dread = w.war.v2 ? w.war.d : Math.max(w.war.d, 30);
          W.after = w.war.a ?? null;
          W.lastTier = w.war.lt ?? 0;
          W.raidDay = w.war.rd ?? -1;
          (w.war.pd ?? []).forEach((d: number, k: number) => W.posts[k] && (W.posts[k].down = d));
        }
        if (w.jh) {
          this.jh.vpts = w.jh.v ?? 0;
          this.jh.vlvl = levelFor(this.jh.vpts);
          this.jh.glades = w.jh.g ?? [];
        }
      }
    } catch {}
    this.clock = clockOf(this.worldT);
    settleWeapons(this.progress); // forge.ts: tiers, and a weapon of your own kind for everyone
    if (this.progress.storyV === -2 || this.progress.storyV === -3 || this.progress.storyV === -4) {
      // an older story's save: the same quests with new ones slotted in between
      const from = -this.progress.storyV as 2 | 3 | 4;
      const Q = this.progress.quest;
      this.progress.quest = { ...Q, idx: fromStory(Q.idx, from) };
      if (this.progress.chapterSeen !== undefined) this.progress.chapterSeen = fromStory(this.progress.chapterSeen, from);
      this.progress.storyV = STORY_V;
    }
    // a quest the story no longer asks for (story 5 dropped most den clearing): move on past it
    while (QUESTS[this.progress.quest.idx]?.skip) this.progress.quest = { idx: this.progress.quest.idx + 1, count: 0, state: 'offered' };
    const h = heroOf(this.progress.hero);
    const p = this.make('player', null, h ? h.name : WANDERER.name, h ? h.model : WANDERER.model, this.progress.level, VILLAGE_SPAWN[0], VILLAGE_SPAWN[1]);
    p.maxHp = p.hp = fullHp(this.progress);
    for (const n of NPCS) {
      const f = this.make('npc', null, n.name, n.model, 30, n.x, n.z);
      f.master = true;
      f.st.invuln = 1e9;
      (f as any).role = n.role;
      f.yaw = Math.atan2(n.x, n.z);
    }
    // the folk of the village and the waystations
    const localStart = ALL_FOLK.length - locals.length;
    const regionStart = localStart - REGION_FOLK.length;
    const spawnFolk = (n: (typeof ALL_FOLK)[number], i: number) => {
      const f = this.make('npc', null, n.name, n.model, 10, n.x, n.z);
      f.master = true;
      f.st.invuln = 1e9;
      (f as any).folk = i;
      f.home = [n.x, n.z];
      f.yaw = Math.atan2(n.x, n.z);
    };
    ALL_FOLK.slice(0, regionStart).forEach(spawnFolk);
    DENS.forEach((d, di) => {
      if (d.land) return; // the four lands' dens are made last (below)
      this.makeDen(d, di);
    });
    // the general's sparring guards (演武): made now, benched until called
    const gk = FOE_KINDS.find((k) => k.model === 'guard.glb') ?? FOE_KINDS[0];
    for (let k = 0; k < 3; k++) {
      const f = this.make('sect', gk.house, '陪练禁军', gk.model, 1, CT_POS[0], CT_POS[1] - 60);
      f.hp = 0;
      (f as any).benched = true;
      (f as any).spar = true;
      (f as any).foeKind = gk;
      this.sparPool.push(f);
    }
    makePools(this);
    makeJianghu(this);
    this.snow = makeSnow(this);
    makeArenaPool(this);
    // the ring bosses made giants (giants.ts), with their men and their helpers made last so no one else's number moves
    for (const f of [...this.fighters]) {
      const d = DENS[(f as any).den];
      if (!(f as any).boss || !d) continue;
      const key = GIANT_OF_RING[d.ring];
      if (key) makeGiant(this, f, key);
      if ((f as any).den === TQ_DEN) makeAvatar(this, f);
    }
    // after 伪帝: the trial tower's men, 天魔本相 in its cave, 二周目's stronger outlaws (last: no one else's number moves)
    makeEndgame(this);
    // 联机: the bodies guests will walk (net/coop.ts), last of all
    makeCoopSlots(this);
    makeGhosts(this); // the others online, walking here (net/world.ts)
    // 江湖奇遇's men and 轮回秘境's phantoms (events.ts, lunhui.ts): after everyone else, so no one's number moves
    makeEvents(this);
    makeLunhui(this);
    // 四方 (outer.ts, regions.ts): the four lands' folk and dens, last of all so no one else's number moves
    REGION_FOLK.forEach((n, k) => spawnFolk(n, regionStart + k));
    DENS.forEach((d, di) => d.land && this.makeDen(d, di));
    // 坐骑 (mounts.ts): my horse and my camel, benched at their stables until whistled; the boat
    (this as any).mt = makeMounts(this);
    // 四方玩法 (landplay.ts): the herders and their horses, the caravan's camels, the 马匪 for its ambushes
    makeLandPlay(this);
    // 副本 (dungeon.ts): each dungeon's men, benched in its room
    makeDungeons(this);
    // 双人副本 天工阙 (twin.ts): its automatons, 公输灵 and the colossus, benched in its hall
    makeTwin(this);
    // 雪岭 · 寒钟记 (hanzhong.ts): 寒鸮 and 影阁's men, benched till the story calls them
    makeHanzhong(this);
    // 江湖传 (sagas.ts): each story's men, one set per fight, benched
    makeSagas(this);
    // 首领巢穴 (lairPlay.ts): the great bosses go down into their caves, along their gorges, up into the clouds
    toLairs(this);
    makeHansi(this); // 寒寺 (hansi.ts), last of all
    // Append only, preserving existing multiplayer fighter and saved folk indices.
    locals.forEach((n, k) => spawnFolk(n, localStart + k));
    this.kingIds=kings.map((k,i)=>{
      const f=this.make('npc',null,k.name,'celestial-'+i,30,k.x,k.z);
      f.master=true; f.st.invuln=1e9;f.home=[k.x,k.z];
      return f.id;
    });
    this.syncKings();
    // Append the coast cast after the old roster, keeping save and co-op indices stable.
    coast.forEach((site,i)=>{
      for(const side of [0,1]){
        const x=site.x+(side?6:0),z=site.z-21;
        const npc=this.make('npc',null,side?site.witness:site.keeper,side?site.extra:site.model,10,x,z);
        npc.master=true;npc.st.invuln=1e9;npc.home=[x,z];this.tide.people.push(npc.id);
      }
      const def=tideGiants[site.key], level=Math.max([5,12,20][i],this.progress.level);
      const boss=this.make('sect',null,def.name,def.model!,level,site.x,site.z);
      boss.home=[site.x,site.z];
      Object.assign(boss,{boss:true,foeKind:FOE_KINDS[[3,10,6][i]]});
      makeGiant(this,boss,site.key);this.tide.bosses.push(boss.id);
      if(tideStage(this)!==i*4+2){boss.hp=0;Object.assign(boss,{benched:true});}
    });
    // an escort under way when the game was closed starts again from its start
    const q0 = this.quest();
    if (q0 && this.progress.quest.state === 'active') {
      if (q0.escort) startEscort(this, q0.escort);
      if (q0.start === 'raid' && this.progress.quest.count === 0) this.scheduleQuestRaid();
    }
  }
  /** a den's men and its boss (DENS[di]) */
  makeDen(d: (typeof DENS)[number], di: number) {
    const kind = FOE_KINDS[d.kind];
    const n = d.count + (d.boss ? 1 : 0);
    for (let k = 0; k < n; k++) {
      const boss = d.boss && k === n - 1;
      const a = (k / n) * Math.PI * 2;
      const r = boss ? 0 : 6;
      const f = this.make('sect', kind.house, boss ? bossNameOf(d) : menNameOf(d), boss ? (d.bossModel ?? kind.bossModel ?? kind.model) : kind.model, d.level + (boss ? (d.ring === 0 ? 1 : 3) : k % 3), d.x + Math.cos(a) * r, d.z + Math.sin(a) * r);
      f.home = [f.pos[0], f.pos[2]];
      (f as any).den = di;
      if (!boss) f.maxHp = f.hp = Math.round(f.maxHp * 0.85); // the men go down quicker
      if (boss) {
        (f as any).boss = true;
        // 雷彪, the first boss, is gentler: a couple of levels and a third less life than the later ones
        f.maxHp = f.hp = Math.round(f.maxHp * (d.ring === 0 ? 2.2 : 3));
      }
    }
  }
  /** calls one of the sparring guards onto the floor */
  sparrer(k: number, _kind: unknown, name: string, level: number, x: number, z: number) {
    const f = this.sparPool[k];
    f.name = name;
    f.level = level;
    f.maxHp = Math.round((180 + level * 55) * 0.65);
    f.home = [x, z];
    (f as any).benched = false;
    this.revive(f);
    f.aggro = true;
    return f;
  }
  /** words floating over a spot for a moment */
  say(x: number, y: number, z: number, text: string) {
    this.bubbles.push({ x, y, z, text, t: 1.8 });
  }

  /** which move set a foe fights with */
  kindOf(f: Fighter): (typeof FOE_KINDS)[number] | null {
    const d = DENS[(f as any).den];
    return d ? FOE_KINDS[d.kind] : ((f as any).foeKind ?? null);
  }

  private make(team: Team, sect: SectId | null, name: string, model: string, level: number, x: number, z: number): Fighter {
    const f: Fighter = {
      id: this.nextId++,
      name,
      team,
      sect,
      model,
      level,
      pos: [x, groundHeight(x, z), z],
      vel: [0, 0, 0],
      yaw: 0,
      grounded: true,
      hp: 0,
      maxHp: team === 'player' ? playerMaxHp(level) : 180 + level * 55,
      mp: 100,
      maxMp: 100,
      act: 'idle',
      actT: 0,
      actDur: 0,
      anim: 'idle',
      combo: 0,
      hitDone: false,
      cds: {},
      st: noStatus(),
      run: null,
      aiT: Math.random() * 2,
    };
    f.hp = f.maxHp;
    this.fighters.push(f);
    return f;
  }

  get player() {
    return this.fighters[PLAYER];
  }
  /** what a body stands on here (terrain, a roof, a room's floor, a 秘境's splat floor) */
  floorAt(x: number, z: number, y?: number) {
    return floorAt(x, z, y);
  }

  // ------------------------------------------------------------------ helpers the skills use
  fwd(f: Fighter): [number, number] {
    return [-Math.sin(f.yaw), -Math.cos(f.yaw)];
  }
  isEnemy(a: Fighter, b: Fighter) {
    if (a === b || b.hp <= 0 || b.team === 'npc' || a.team === 'npc') return false;
    const side = (t: Fighter['team']) => (t === 'ally' ? 'player' : t);
    return side(a.team) !== side(b.team);
  }
  enemiesOf(f: Fighter) {
    return this.fighters.filter((o) => this.isEnemy(f, o));
  }
  dist(a: Fighter, b: Fighter) {
    return Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]);
  }
  /** nearest enemy within range, optionally only in front (cos of the half-angle) */
  nearestEnemy(f: Fighter, range: number, cone = -2): Fighter | null {
    const [fx, fz] = this.fwd(f);
    let best: Fighter | null = null;
    let bd = range;
    for (const o of this.enemiesOf(f)) {
      if (Math.abs(o.pos[1] - f.pos[1]) > 6) continue;
      const dx = o.pos[0] - f.pos[0];
      const dz = o.pos[2] - f.pos[2];
      const d0 = Math.hypot(dx, dz), d = d0 - bodyR(o); // a giant is reached at its girth, not its middle
      if (d > bd) continue;
      if (cone > -2 && d0 > 0.5 + bodyR(o) && (dx * fx + dz * fz) / d0 < cone) continue;
      best = o;
      bd = d;
    }
    return best;
  }
  /** enemies in a cone in front (range, cos half-angle) */
  inCone(f: Fighter, range: number, cone: number) {
    const [fx, fz] = this.fwd(f);
    return this.enemiesOf(f).filter((o) => {
      const dx = o.pos[0] - f.pos[0];
      const dz = o.pos[2] - f.pos[2];
      const d = Math.hypot(dx, dz), R = bodyR(o);
      // a giant: its girth counts, and it's in the arc if any of its breadth is
      const cosR = R > 0 && d > R ? Math.cos(Math.max(0, Math.acos(Math.max(-1, Math.min(1, cone))) + Math.asin(Math.min(1, R / d)))) : cone;
      return d - R <= range && Math.abs(o.pos[1] - f.pos[1]) < 3 + bodyH(o) - 2.1 && (d < 0.6 + R || (dx * fx + dz * fz) / d >= cosR);
    });
  }
  inRadius(f: Fighter, x: number, z: number, r: number) {
    return this.enemiesOf(f).filter((o) => Math.hypot(o.pos[0] - x, o.pos[2] - z) <= r + 0.4 + bodyR(o));
  }
  faceTo(f: Fighter, x: number, z: number) {
    f.yaw = Math.atan2(-(x - f.pos[0]), -(z - f.pos[2]));
  }
  power(f: Fighter) {
    if ((f as any).remote) return (f as any).remotePower ?? 1; // a guest's body hits as hard as they do at home
    if (f.team === 'player') return playerPower(f.level) * (this.progress.relics?.includes('sword') ? 1.1 : 1) * (1 + gearOf(this.progress).dmg) * (1 + xwOf(this.progress).dmg) * (f.id === PLAYER ? lhMods(this)?.dmg ?? 1 : 1);
    if (f.team === 'ally') return allyPower(this, f);
    return (0.25 + f.level * 0.04) * ((f as any).boss || (f as any).elite ? 1 : 0.82) * ((f as any).dmgMul ?? 1); // the men hit softer than their bosses (a few at once is the danger); the tower and 二周目 scale them
  }
  setAct(f: Fighter, act: Fighter['act'], dur: number, anim?: string) {
    f.act = act;
    f.actT = 0;
    f.actDur = dur;
    f.anim = anim ?? act;
    f.hitDone = false;
  }
  addFx(fx: Omit<Fx, 't'> & { t?: number }) {
    this.fx.push({ t: fx.max, ...fx } as Fx);
  }
  text(f: Fighter, text: string, color = '#ffffff') {
    this.addFx({ kind: 'text', x: f.pos[0], y: f.pos[1] + 2.3, z: f.pos[2], max: 0.9, r: 1, color, text });
  }
  toast(text: string) {
    this.toasts.push({ text, t: 3.5, id: this.toastId++ });
    if (this.toasts.length > 4) this.toasts.shift();
  }
  shoot(f: Fighter, p: Partial<Projectile> & { speed: number; yaw?: number; life: number; dmg: number; dir?: [number, number, number] }) {
    const yaw = p.yaw ?? f.yaw;
    const dir = p.dir ?? [-Math.sin(yaw), 0, -Math.cos(yaw)];
    const pr: Projectile = {
      owner: f.id,
      skill: p.skill ?? '',
      pos: p.pos ?? [f.pos[0] - Math.sin(yaw) * 0.6, f.pos[1] + 1.2, f.pos[2] - Math.cos(yaw) * 0.6],
      vel: [dir[0] * p.speed, dir[1] * p.speed, dir[2] * p.speed],
      life: p.life,
      radius: p.radius ?? 0.5,
      dmg: p.dmg,
      color: p.color ?? '#ffffff',
      shape: p.shape ?? 'dart',
      hit: [],
      pierce: p.pierce ?? false,
      homing: p.homing,
      target: p.target,
      onHit: p.onHit,
      mult: f.castMult ?? 1,
      knock: p.knock,
      hitDur: p.hitDur,
      root: p.root,
      noStop: p.noStop,
      delay: p.delay,
      glyph: p.glyph,
      look: p.look,
      path: p.path,
      age: 0,
      id: this.projSeq++,
    };
    this.proj.push(pr);
    return pr;
  }
  /** from the thrower's hand to the enemy's chest when they're roughly in front, else straight ahead (天阙 1's aimDir) */
  aimDir(f: Fighter, from: [number, number, number], t: Fighter | null, spread = 0): [number, number, number] {
    const [fx, fz] = this.fwd(f);
    let dx = fx, dy = -0.02, dz = fz;
    if (t && t.hp > 0) {
      const tx = t.pos[0] - f.pos[0], tz = t.pos[2] - f.pos[2];
      const d = Math.hypot(tx, tz);
      if (d < 24 && (fx * tx + fz * tz) / Math.max(0.001, d) > 0.8) {
        dx = t.pos[0] - from[0];
        dy = t.pos[1] + 1.05 - from[1];
        dz = t.pos[2] - from[2];
      }
    }
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    if (spread) {
      const c = Math.cos(spread), s = Math.sin(spread);
      const x = dx * c + dz * s;
      const z = -dx * s + dz * c;
      dx = x;
      dz = z;
    }
    return [dx, dy, dz];
  }
  /** where a thrown thing leaves the hand */
  hand(f: Fighter): [number, number, number] {
    const [fx, fz] = this.fwd(f);
    const rx = Math.cos(f.yaw), rz = -Math.sin(f.yaw);
    return [f.pos[0] + fx * 0.45 + rx * 0.18, f.pos[1] + 1.35, f.pos[2] + fz * 0.45 + rz * 0.18];
  }
  zone(f: Fighter, skill: string, x: number, z: number, r: number, t: number, color: string) {
    const zn: Zone = { owner: f.id, skill, x, y: groundHeight(x, z), z, r, t, max: t, color, touched: [], age: 0, data: {} };
    this.zones.push(zn);
    return zn;
  }
  /** 冰封 (天狼's frost): locked in ice, no moving or striking; the player breaks out by working A and D back and
   * forth (each change of side a knock at the ice), anyone else (and the player, if they wait) thaws when it melts */
  freeze(f: Fighter, secs: number) {
    if (f.hp <= 0 || f.st.invuln > 0 || (f as any).frozen || bodyR(f) > 0) return;
    (f as any).frozen = { t: f.id === PLAYER ? secs : Math.min(secs, 3), got: 0, need: f.id === PLAYER ? ((this.progress.done as any)?.['hs:heart'] ? 7 : 12) : 1, last: 0, at: this.time };
    f.run = null;
    f.vel[0] = f.vel[2] = 0;
    this.vfx('sparkBurst', [f.pos[0], f.pos[1] + 1, f.pos[2]], 26, '#dff6ff', 5, 0.12, 'up', 1.1);
    this.vfx('ring', [f.pos[0], f.pos[1] + 0.06, f.pos[2]], 2.2, '#9fe0ff', 0.6, 0.2, 0.7);
    this.emit({ k: 'freeze', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id } as any);
    if (f.id === PLAYER) this.toast('被冰封了！快速交替按 A、D 挣脱');
  }
  thaw(f: Fighter, broke: boolean) {
    const fr = (f as any).frozen;
    if (!fr) return;
    (f as any).frozen = null;
    (f as any).thawAt = this.time;
    (f as any).thawBroke = broke;
    this.vfx('sparkBurst', [f.pos[0], f.pos[1] + 1, f.pos[2]], broke ? 44 : 20, '#e8f8ff', broke ? 8 : 3, 0.14, 'up', 1.4);
    this.emit({ k: 'thaw', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id } as any);
    if (broke) {
      f.st.invuln = Math.max(f.st.invuln, 0.5);
      if (f.id === PLAYER) this.text(f, '破冰！', '#bfe8ff');
    }
  }
  heal(f: Fighter, n: number) {
    if (f.hp <= 0) return;
    const h = Math.min(f.maxHp - f.hp, n);
    if (h <= 0) return;
    f.hp += h;
    this.text(f, `+${Math.round(h)}`, '#4ade80');
  }

  /** a blow lands. Returns the damage done (0 when it couldn't land). A blow of the player's (not a fixed amount, not a
   * weapon's own shot) goes past the forged weapon first and sets off its element after (forge.ts) */
  hit(att: Fighter, def: Fighter, base: number, o: HitOpts = {}): number {
    if (att.id === PLAYER && def.team === 'sect') {
      this.pTgt = def.id;
      this.pTgtT = this.time;
    } else if (def.id === PLAYER && att.team === 'sect') {
      this.pFoe = att.id;
      this.pFoeT = this.time;
    }
    const mine = att.id === PLAYER && !o.noScale && !o.noProc && !this.netGuest;
    if (!mine) return this.hitCore(att, def, base, o);
    const pre = wpnPre(this, att, def, o);
    const done = this.hitCore(att, def, base * pre.mult, pre.o);
    if (done > 0) wpnHit(this, att, def, done, pre.o);
    return done;
  }
  private hitCore(att: Fighter, def: Fighter, base: number, o: HitOpts = {}): number {
    if (this.netGuest) return 0; // a guest's world only shows what the host decides
    if (def.hp <= 0 || def.st.invuln > 0 || def.act === 'burrow' || !this.isEnemy(att, def)) return 0;
    let dmg = o.noScale ? base : base * this.power(att) * (o.mult ?? att.castMult ?? 1);
    let crit = !!o.crit;
    if (!o.noScale && att.st.crit > 0) {
      dmg *= 2;
      crit = true;
      att.st.crit = 0;
    }
    if (!o.noScale) {
      if (att.st.buffAtk > 0) dmg *= 1.1;
      if (def.st.buffAtk > 0) dmg *= 0.9;
      if (att.st.rage > 0) dmg *= RAGE.dmg;
      if (att.st.weak > 0) dmg *= 0.8;
      if (def.st.weak > 0) dmg *= 1.25;
      if (att.id === PLAYER && this.buffs.dmg > 0) dmg *= 1.15;
      const pf = policyNow(this)?.foes;
      if (pf && att.team === 'sect' && !(att as any).spar) dmg *= pf;
      if (pf && def.team === 'sect' && !(def as any).spar) dmg /= pf;
      if ((att as any).spar) dmg *= 0.55; // sparring: they pull their blows
      if ((att as any).boss) dmg *= bmDealt(this, att); // what it has learned of you, and 红血
      // each companion's own way (jianghu.ts COMP_PERK): 莫寒's first blow from the shadows, 韩烈 shielding you, ...
      const cp = compPerk(this, att, def, o);
      dmg *= cp.k;
      if (cp.crit) crit = true;
    }
    if (def.st.shield > 0) dmg *= 0.35;
    if (def.id === PLAYER && !o.noScale) dmg *= (1 - gearOf(this.progress).def) * (1 - xwOf(this.progress).def) * (lhMods(this)?.taken ?? 1) * ((this as any).wolfT > 0 ? 0.9 : 1);
    if ((def as any).remote && !o.noScale) dmg *= 1 - ((def as any).remoteDef ?? 0);
    // 鹤羽护 soaks what it can
    if ((def.ward ?? 0) > 0 && def.st.wardT > 0) {
      const soak = Math.min(def.ward!, dmg);
      def.ward = def.ward! - soak;
      dmg -= soak;
      if (soak > 0) this.vfx('embers', [def.pos[0], def.pos[1] + 1.2, def.pos[2]], 8, '#f8fafc', 0.6, 0.8, 0.07);
      if (dmg <= 0) {
        this.text(def, '鹤羽护', '#f8fafc');
        return 0;
      }
    }
    // the kit's guards: parry, absorb, evasion, thorns
    if (!o.noScale || o.stagger === false) {
      dmg = kitGuard(this, att, def, dmg);
      if (dmg <= 0) return 0;
    }
    // a boss's own guards and what it learns from the blow (bossmind.ts)
    if ((def as any).boss && (att.team === 'player' || att.team === 'ally')) {
      const r = bmTaken(this, att, def, dmg, o);
      if (r.dmg <= 0) return 0;
      dmg = r.dmg;
      o = r.o;
    }
    // 天工阙: the seals and shields, the shield bearers' fronts, 阴阳合击, the colossus' armour and cores
    if ((def as any).tw) {
      dmg = twTaken(this, att, def, dmg, o);
      if (dmg <= 0) return 0;
    }
    if ((def as any).giant) dmg = giantTakes(def, dmg);
    dmg = Math.max(1, Math.round(dmg));
    // 萧承乾 never falls as a man: at half his life he becomes the avatar
    if ((def as any).avatar !== undefined) dmg = Math.min(dmg, Math.max(0, def.hp - 1));
    def.hp = Math.max(0, def.hp - dmg);
    if ((def as any).avatar !== undefined) avatarCheck(this, def);
    if ((def as any).benched) return dmg;
    if (def.hp <= 0) kitAfter(this, def);
    if (att.st.rage > 0 && att.hp > 0) att.hp = Math.min(att.maxHp, att.hp + dmg * RAGE.lifesteal);
    if (att.id === PLAYER && att.hp > 0) {
      const lee = gearOf(this.progress).leech + (lhMods(this)?.leech ?? 0);
      if (lee > 0) att.hp = Math.min(att.maxHp, att.hp + dmg * lee);
    }
    if (att.id === PLAYER) this.lastTarget = def.id;
    const heavy = !!(o.heavy || o.launch || o.down || (o.knock ?? 0) >= 6 || crit || dmg > def.maxHp * 0.12);
    this.emit({ k: 'hit', x: def.pos[0], y: def.pos[1] + 1.1, z: def.pos[2], id: att.id, to: def.id, n: dmg, heavy, crit, color: o.color, skill: o.skill ?? att.run?.id });
    if ((att.id === PLAYER || def.id === PLAYER) && !o.noScale) this.hitstop = Math.max(this.hitstop, heavy ? 0.12 : 0.07);
    // for the renderer: the body flashes and jolts back the way the blow came
    (def as any).hitAt = this.time;
    (def as any).hitHeavy = heavy;
    this.text(def, crit ? `暴击 ${dmg}` : `${dmg}`, crit ? '#ffcf3a' : def.id === PLAYER ? '#ff6b6b' : o.color ?? '#ffffff');
    if (def.team === 'sect') def.aggro = true;
    // 金钟罩: whoever strikes it up close takes three tenths back
    if (def.st.shield > 0 && !o.ranged && !o.reflected && !o.noScale && this.dist(att, def) < 3.5 && att.hp > 0) {
      this.hit(def, att, dmg * 0.3, { noScale: true, reflected: true, ranged: true, stagger: false, color: '#fde68a' });
      this.vfx('bellHit', this.slotOf(def));
    }
    // statuses (人间不渡 keeps you on your feet)
    const prot = def.st.protect > 0;
    if (o.root) def.st.root = Math.max(def.st.root, o.root);
    if (o.kneel) def.st.kneel = Math.max(def.st.kneel, o.kneel);
    if (o.slow) def.st.slow = Math.max(def.st.slow, o.slow);
    if (o.daze) def.st.daze = Math.max(def.st.daze, o.daze);
    if (o.stun && !prot) def.st.stun = Math.max(def.st.stun, o.stun);
    if (o.silence) def.st.silence = Math.max(def.st.silence, o.silence);
    const ax = o.fromX ?? att.pos[0];
    const az = o.fromZ ?? att.pos[2];
    const dx = def.pos[0] - ax;
    const dz = def.pos[2] - az;
    const d = Math.hypot(dx, dz) || 1;
    if (def.hp <= 0) {
      if (att.id === PLAYER) {
        this.hitstop = Math.max(this.hitstop, (def as any).boss ? 0.3 : 0.16);
        this.slowmo = Math.max(this.slowmo, (def as any).boss ? 1.2 : 0.35);
      }
      this.kill(att, def, dx / d, dz / d);
      return dmg;
    }
    if ((def as any).giant) return dmg; // a giant never reels
    // a boss stands his ground against light blows: only heavy ones (finishers, crits, big moves) stagger him
    // (雷彪, the first, still reels from anything)
    if ((def as any).boss && DENS[(def as any).den]?.ring > 0 && !heavy && !o.launch && !o.down && !o.stun) {
      if (def.act === 'idle' || def.act === 'run') this.setAct(def, 'hit', 0.12, 'hit');
      return dmg;
    }
    const armored = !o.breakArmor && (def.st.armor > 0 || def.st.shield > 0 || def.act === 'glide');
    if (armored) return dmg;
    const stop = () => {
      if (!(def.run && SKILLS[def.run.id]?.parallel)) def.run = null;
      if (def.id === PLAYER) this.ultCharge = null;
    };
    if ((o.launch || o.down || o.bury) && !prot) {
      stop();
      if (o.launch) {
        def.vel[1] = o.launch;
        def.grounded = false;
        if (att.id === PLAYER && att.run?.id === JUG) (this as any).lifted = [...((this as any).lifted ?? []), def.id];
      }
      def.vel[0] = (dx / d) * (o.knock ?? (o.launch ? 3 : 0));
      def.vel[2] = (dz / d) * (o.knock ?? (o.launch ? 3 : 0));
      this.setAct(def, 'down', (o.down ?? o.bury ?? 0.9) + (o.launch ? 0.3 : 0), o.bury ? 'hit' : 'down');
      if (o.bury) def.st.root = Math.max(def.st.root, o.bury);
    } else if (o.knock && o.stagger !== false) {
      stop();
      def.vel[0] = (dx / d) * o.knock;
      def.vel[2] = (dz / d) * o.knock;
      this.setAct(def, 'hit', o.dur ?? 0.45, 'hit');
    } else if (o.flinch) {
      if (def.act === 'idle' || def.act === 'run' || def.act === 'attack') this.setAct(def, 'hit', 0.2, 'hit');
    } else if (o.stagger !== false) {
      stop();
      this.setAct(def, 'hit', o.dur ?? 0.3, 'hit');
    }
    return dmg;
  }
  /** a boar's tusks: a heavy shove and a bruise (never the last of your life) */
  private gore(a: Animal) {
    const p = this.player;
    const wolf = a.kind === 'wolf';
    if (p.st.invuln > 0 || p.act === 'dodge' || p.hp <= 1 || this.time - this.goreAt < (wolf ? 0.9 : 2)) return;
    this.goreAt = this.time;
    const att = { id: -7, team: 'sect', name: wolf ? '雪狼' : '野猪', pos: [a.x, a.y, a.z], hp: 1, maxHp: 1, st: { rage: 0, crit: 0, buffAtk: 0, weak: 0 } } as unknown as Fighter;
    const dmg = Math.min(p.hp - 1, Math.round(p.maxHp * (wolf ? 0.05 : 0.09)));
    this.hit(att, p, dmg, wolf ? { noScale: true, knock: 3, dur: 0.25 } : { noScale: true, knock: 10, heavy: true, dur: 0.5 });
    if (wolf) {
      if (!this.wolfSeen) {
        this.toast('雪狼！它们成群扑上来：一头一头打，别被围住。');
        this.wolfSeen = true;
      }
      return;
    }
    this.shake(0.5, a.x, a.z);
    if (!this.boarSeen) {
      this.toast('野猪发了疯，一头撞了上来！');
      this.boarSeen = true;
    }
  }
  /** the effect slot a fighter's per-body effects use (vortex, bell, pillar) */
  slotOf(f: Fighter) {
    return f.id === PLAYER ? 0 : 1 + (f.id % 11);
  }

  private kill(att: Fighter, def: Fighter, nx: number, nz: number) {
    def.run = null;
    this.emit({ k: 'kill', x: def.pos[0], y: def.pos[1] + 1, z: def.pos[2], id: att.id, to: def.id });
    def.vel = [nx * 6, 7, nz * 6];
    def.grounded = false;
    this.setAct(def, 'dead', 0, 'dead');
    if (def.id === PLAYER) {
      def.respawn = 4;
      if ((att as any).boss) bmWon(this, att);
      const inTower = !!this.end.tower;
      onPlayerDown(this);
      if (this.lh.run) endLunhui(this, 'down');
      eventPlayerDown(this);
      const tw = twRespawn(this, def);
      if (tw) twDown(this, def); // 天工阙: a lamp of life goes out
      const at = inTower ? null : tw ?? giantRespawn(this);
      (def as any).giantRes = at;
      this.toast(at ? `你被${att.name}打倒了 · 4 秒后在战场边上站起来，它的伤还在` : `你被${att.name}打倒了 · 4 秒后回到村子`);
      return;
    }
    if ((def as any).remote) {
      // a guest's body gets up beside you a few seconds later (in 天工阙, at the start of the stretch, a lamp out)
      def.respawn = 6;
      const tw = twRespawn(this, def);
      if (tw) twDown(this, def);
      def.home = tw ?? [this.player.pos[0] + 2, this.player.pos[2] + 2];
      return;
    }
    if ((def as any).twPartner) {
      // 公输灵 patches herself up and is back in a few seconds
      def.respawn = 8;
      def.home = twRespawn(this, def) ?? def.home;
      this.toast('公输灵倒下了：「机关还能修……给我几息！」');
      return;
    }
    if (def.team === 'ally') {
      def.aggro = false;
      allyDown(this, def);
      return;
    }
    def.respawn = (def as any).boss ? 60 : 25;
    if ((def as any).boss && (att.id === PLAYER || att.team === 'ally')) bmBeaten(this, def);
    if ((def as any).spar || (def as any).pooled || (def as any).arena) def.respawn = undefined;
    def.aggro = false;
    tideDefeated(this,def);
    if (att.id === PLAYER || att.team === 'ally') {
      const P = this.progress;
      this.questKill(def);
      if (def.team === 'sect' && !(def as any).spar && !(def as any).arena) journeyVisit(this, 'kill');
      if ((def as any).boss) {
        this.chron(`你击败了${def.name}。`, `听说${def.name}栽在一个年轻人手里了，是你吧？`);
        shiftDread(this, -15);
        if (DENS[(def as any).den]?.ring !== undefined) addVillagePts(this, 4);
        // 四方: each land's lord leaves his boots the first time he falls
        const land = DENS[(def as any).den]?.land;
        if (land) giveGear(this, LAND_SHOE[land], `${def.name.split(' · ')[1] ?? def.name}留下了一双靴子`);
      }
      if ((def as any).rival !== undefined) rivalBeaten(this, def);
      // 声望: the four lands remember who rid them of their outlaws
      {
        const land = DENS[(def as any).den]?.land;
        if (land) addRep(this, land, (def as any).boss ? 60 : (def as any).elite ? 6 : 2, (def as any).boss ? `击败${def.name}` : '');
      }
      onEndKill(this, def);
      lhKill(this, def);
      wpnKill(this, att, def);
      if (!(def as any).spar && !(def as any).arena) dropFrom(this, def);
      for (const a of this.allyList) if ((a as any).comp) warm(this, a, 1);
      // a foe far below you is worth little
      const gap = Math.max(0, P.level - def.level - 3);
      const xp = Math.max(3, Math.round((18 + def.level * 10) * ((def as any).boss ? 5 : (def as any).elite ? 3 : 1) * Math.pow(0.75, gap)));
      this.text(this.player, `经验 +${xp}`, '#a5f3fc');
      if (!(def as any).spar && !(def as any).arena && (def as any).rival === undefined) earn(this, (def as any).boss ? 60 : 2 + Math.floor(def.level / 3));
      hostKill(this, def, xp, (def as any).boss ? 60 : 2 + Math.floor(def.level / 3));
      const ups = gainXp(P, xp);
      if (ups > 0) {
        const p = this.player;
        p.level = P.level;
        p.maxHp = fullHp(P); // a bigger pool, but no free refill
        this.toast(`升级！${P.level} 级 · 技能点 +${pointsAtLevel(P.level) - pointsAtLevel(P.level - ups)}，按 K 加点`);
        this.emit({ k: 'level', x: p.pos[0], y: p.pos[1], z: p.pos[2], id: PLAYER });
        if (P.level % 5 === 0) this.chron(`你的功夫练到了 ${P.level} 级。`);
        if (P.level === 30) this.toast(P.hero ? '30 级：大招解锁了，按 K 学' : '30 级：可以转职了，按 K 打开技能树');
        if (P.level === 10 && P.hero) this.toast('10 级：第四招解锁了');
        this.addFx({ kind: 'ring', x: p.pos[0], y: p.pos[1] + 0.1, z: p.pos[2], max: 0.8, r: 4, color: '#ffe08a' });
      }
      save(P);
    }
  }

  /** put a learned move on a slot (or clear the slot with '') */
  setSlot(slot: number, id: string) {
    const P = this.progress;
    if (id && !(P.skills[id] > 0)) return;
    const was = id ? P.bar.indexOf(id) : -1;
    if (was >= 0) P.bar[was] = P.bar[slot];
    P.bar[slot] = id;
    save(P);
  }

  // ------------------------------------------------------------------ the story
  quest() {
    return QUESTS[this.progress.quest.idx] ?? null;
  }
  private questKill(def: Fighter) {
    const Q = this.progress.quest;
    const q = this.quest();
    if (!q || Q.state !== 'active') return;
    const den = (def as any).den;
    if (q.goal.type === 'kill' && den === q.goal.den) {
      Q.count++;
      this.toast(`${q.title}：${Math.min(Q.count, q.goal.count)} / ${q.goal.count}`);
    }
    if (q.goal.type === 'boss' && den === q.goal.den && (def as any).boss) Q.count = 1;
    // 镇魔四印: each giant beaten again drops its seal
    const gk = (def as any).giant?.key;
    if (q.goal.type === 'giants' && gk && q.goal.keys.includes(gk)) {
      const D = (this.progress.done ??= {}) as Record<string, number>;
      if (!D['seal:' + gk]) {
        D['seal:' + gk] = 1;
        const n = q.goal.keys.filter((k) => D['seal:' + k]).length;
        this.toast(`${def.name}倒下，落下一道镇魔印 · ${n} / ${q.goal.keys.length}`);
      }
    }
  }
  /** goals that are states of the world (learned a move, a level), and finished counts */
  private questCheck() {
    const Q = this.progress.quest;
    const q = this.quest();
    if (!q || Q.state !== 'active') return;
    const g = q.goal;
    const P = this.progress;
    const done =
      (g.type === 'learn' && Object.values(P.skills).some((l) => l > 0)) ||
      (g.type === 'level' && P.level >= g.level) ||
      (g.type === 'kill' && Q.count >= g.count) ||
      (g.type === 'boss' && Q.count >= 1) ||
      (g.type === 'visit' && Math.hypot(this.player.pos[0] - g.at[0], this.player.pos[2] - g.at[1]) < g.r) ||
      ((g.type === 'raid' || g.type === 'patrol' || g.type === 'post' || g.type === 'escort') && Q.count >= 1) ||
      (g.type === 'rival' && !!P.done?.['rival:' + g.id]) ||
      (g.type === 'home' && this.indoor >= 0 && ROOMS[this.indoor].theme === 'home') ||
      (g.type === 'hunt' && !!P.done?.hunt) ||
      (g.type === 'gear' && (P.gear ?? []).length >= g.n) ||
      (g.type === 'giants' && g.keys.every((k) => !!P.done?.['seal:' + k])) ||
      (g.type === 'tianmo' && !!P.done?.['tianmo']) ||
      (g.type === 'jiao' && !!P.done?.['jiao']) ||
      (g.type === 'tower' && towerBest(P) >= g.floor);
    if (done) {
      Q.state = 'ready';
      if (q.auto) return this.turnInQuest();
      this.toast(`任务完成：${q.title} · 回村找${NPCS.find((n) => n.role === q.giver)!.name}交付`);
      this.emit({ k: 'level', x: this.player.pos[0], y: this.player.pos[1], z: this.player.pos[2], id: PLAYER });
      save(P);
    }
  }
  /** the player talks to a villager: quest offers, turn-ins and talk goals happen here */
  talk(role: NpcRole | undefined, folk?: string) {
    const Q = this.progress.quest;
    const q = this.quest();
    if (!q || Q.state !== 'active') return;
    if ((q.goal.type === 'talk' && q.goal.npc === role) || (q.goal.type === 'folk' && folk && q.goal.name === folk)) {
      Q.state = 'ready';
      save(this.progress);
      if (q.auto) {
        this.dialog = -1;
        this.turnInQuest();
      }
    }
  }
  /** a story card to show (an auto quest just handed itself in); the UI clears it */
  note: { title: string; text: string; grand?: boolean } | null = null;
  /** cards waiting their turn behind the one showing */
  noteQ: { title: string; text: string; grand?: boolean }[] = [];
  /** (grand: the title in the brush hand, larger: 雪岭之巅, 寒钟记) */
  pushNote(n: { title: string; text: string; grand?: boolean }) {
    if (this.note) this.noteQ.push(n);
    else this.note = n;
  }
  villageGameWon(game: VillageGame) {
    journeyVisit(this, { game });
    const goal = this.quest()?.goal;
    if (this.progress.quest.state !== 'active' || goal?.type !== 'villageGame' || goal.game !== game) return false;
    this.progress.quest.state = 'ready';
    this.turnInQuest();
    return true;
  }
  /** something a quest waits for happened (a raid held) */
  questEvent(kind: 'raid' | 'patrol' | 'post' | 'escort') {
    const Q = this.progress.quest, q = this.quest();
    if (q && Q.state === 'active' && q.goal.type === kind) Q.count++;
  }
  /** what taking a quest does at once */
  private questStart(q: (typeof QUESTS)[number]) {
    const P = this.progress;
    if (q.start === 'home' && !P.home) P.home = true;
    if (q.start === 'bow') bag(P).bow = Math.max(1, bag(P).bow ?? 0);
    if (q.escort) startEscort(this, q.escort);
    if (q.start === 'raid') this.scheduleQuestRaid();
    if (q.v4 && q.direct && q.intro) this.pushNote({ title: `新任务 · ${q.title}`, text: q.intro });
  }
  private scheduleQuestRaid() {
    const { day, hour } = this.clock;
    this.war.force = hour < 21 && this.war.raidDay !== day ? day : day + 1;
  }
  acceptQuest() {
    const Q = this.progress.quest;
    if (Q.state !== 'offered' || !this.quest()) return;
    Q.state = 'active';
    Q.count = 0;
    this.toast(`接受任务：${this.quest()!.title}`);
    this.questStart(this.quest()!);
    save(this.progress);
    this.questCheck();
  }
  turnInQuest() {
    const Q = this.progress.quest;
    const q = this.quest();
    if (!q || Q.state !== 'ready') return;
    const P = this.progress;
    const ups = gainXp(P, q.xp);
    this.text(this.player, `经验 +${q.xp}`, '#a5f3fc');
    if (q.v7) addRep(this, regionAt(this.player.pos[0], this.player.pos[2]), 25, q.title);
    earn(this, 20);
    if (ups > 0) {
      const p = this.player;
      p.level = P.level;
      p.maxHp = fullHp(P);
      p.hp = p.maxHp;
      this.toast(`升级！${P.level} 级 · 技能点 +${pointsAtLevel(P.level) - pointsAtLevel(P.level - ups)}，按 K 加点`);
    }
    this.emit({ k: 'level', x: this.player.pos[0], y: this.player.pos[1], z: this.player.pos[2], id: PLAYER });
    if (q.auto && q.quiet) this.toast(`${q.title} · ${q.done}`);
    else if (q.auto) this.pushNote({ title: q.goal.type === 'folk' ? q.goal.name : q.title, text: q.done });
    if (q.gear && !(P.gear ?? []).includes(q.gear)) {
      P.gear = [...(P.gear ?? []), q.gear];
      wear(this, q.gear);
    }
    if (q.relic === 'sword' && !(P.relics ?? []).includes('sword')) {
      P.relics = [...(P.relics ?? []), 'sword'];
      this.toast('断剑重铸 · 伤害 +10%');
    }
    let ni = Q.idx + 1;
    while (QUESTS[ni]?.skip) ni++;
    P.quest = { idx: ni, count: 0, state: 'offered' };
    const next = QUESTS[P.quest.idx];
    if (next?.direct) {
      P.quest.state = 'active';
      this.toast(`新任务：${next.title}${next.quiet || !next.v4 ? ' · ' + next.intro : ''}`);
      this.questStart(next);
    }
    if (q.titleReward) addTitle(this, q.titleReward);
    journeyVisit(this, 'story');
    save(P);
    if (next?.direct) this.questCheck();
  }
  healFull() {
    const p = this.player;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
  }

  /** the player picked a hero (or 转职'd): new body, new name */
  refreshPlayer() {
    const h = heroOf(this.progress.hero);
    const p = this.player;
    p.name = h ? h.name : WANDERER.name;
    p.model = h ? h.model : WANDERER.model;
  }

  // ------------------------------------------------------------------ actions
  free(f: Fighter) {
    if (f.hp <= 0 || f.st.stun > 0 || f.st.daze > 0 || f.st.exhaust > 0 || (f as any).frozen) return false;
    if (f.act === 'idle' || f.act === 'run' || f.act === 'jump') return true;
    // the end of a swing can be cut into
    return f.act === 'attack' && f.hitDone && f.actT > f.actDur * 0.6;
  }

  attack(f: Fighter, ranged = false) {
    if (!this.free(f) || f.st.kneel > 0) return false;
    if (f.act === 'attack') f.combo = (f.combo + 1) % 3;
    else f.combo = 0;
    const slow = f.team === 'sect' ? 1.5 : 1; // disciples wind up slower: time to see it coming
    const ws = f.id === PLAYER ? wpnSwingK(this) : 1; // a 风 weapon swings quicker
    this.setAct(f, 'attack', (CHAIN[f.combo].dur * slow * ws) / (f.st.rage > 0 ? RAGE.speed : 1), ranged ? 'throw' : `attack_${f.combo + 1}`);
    this.emit({ k: 'swing', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id, heavy: f.combo === 2 });
    kitSwing(this, f);
    if (!(f.run && SKILLS[f.run.id]?.parallel)) f.run = ranged ? { id: '_throw', t: 0, data: {} } : null;
    if (f.id === PLAYER && !ranged) {
      // a swing steps in to the foe in front (within 4.5 m): no more swinging at air a step short
      const t = this.nearestEnemy(f, 4.5, Math.cos(0.9));
      if (t) {
        const d = this.dist(f, t);
        this.faceTo(f, t.pos[0], t.pos[2]);
        const [fx, fz] = this.fwd(f);
        const go = Math.max(0, d - 1.4) / 0.12;
        f.vel[0] = fx * Math.min(go, 22);
        f.vel[2] = fz * Math.min(go, 22);
        (f as any).lunge = 0.12;
      }
    }
    return true;
  }

  dodge(f: Fighter, dx: number, dz: number) {
    if (f.hp <= 0 || f.st.stun > 0 || f.st.root > 0 || (f.cds.dodge ?? 0) > 0) return false;
    // a roll cuts out of most moves (not the ones that must play out: 暴雨梨花, 万佛朝宗, 千影杀)
    const cutting = (f.act === 'cast' || f.act === 'channel') && !(f.run && SKILLS[f.run.id]?.noCancel);
    if (!(this.free(f) || f.act === 'attack' || (f.act === 'hit' && f.actT > 0.12) || cutting)) return false;
    if (f.run && SKILLS[f.run.id]?.parallel) {
      // a beam or a tether stays on
    } else if (f.run && SKILLS[f.run.id]?.again && f.act === 'burrow') return false;
    f.st.armor = 0;
    const l = Math.hypot(dx, dz);
    if (l < 0.1) {
      const [fx, fz] = this.fwd(f);
      dx = -fx;
      dz = -fz;
    } else {
      dx /= l;
      dz /= l;
      f.yaw = Math.atan2(-dx, -dz);
    }
    f.run = null;
    if (f.id === PLAYER) this.ultCharge = null;
    if (f.id === PLAYER) wpnDodge(this, f);
    this.setAct(f, 'dodge', 0.42, 'dodge');
    f.vel[0] = dx * 12;
    f.vel[2] = dz * 12;
    f.st.invuln = Math.max(f.st.invuln, 0.32);
    f.cds.dodge = 0.75;
    this.emit({ k: 'dodge', x: f.pos[0], y: f.pos[1], z: f.pos[2], id: f.id });
    return true;
  }

  jump(f: Fighter) {
    if (!f.grounded || !this.free(f) || f.st.root > 0) return false;
    f.vel[1] = 8.5;
    f.grounded = false;
    this.setAct(f, 'jump', 0, 'jump');
    this.emit({ k: 'jump', x: f.pos[0], y: f.pos[1], z: f.pos[2], id: f.id });
    return true;
  }

  cast(f: Fighter, id: string): boolean {
    const sk = SKILLS[id];
    if (!sk) return false;
    // a running skill may take a second press (burrow out, fold the vest)
    if (f.run && f.run.id === id && sk.again) return sk.again(this, f);
    if (!this.free(f) || f.st.kneel > 0) return false;
    if (f.st.silence > 0) {
      if (f.id === PLAYER) this.text(f, '封印中', '#fbbf24');
      return false;
    }
    if ((f.cds[id] ?? 0) > 0) {
      if (f.id === PLAYER) this.text(f, `冷却 ${(f.cds[id] ?? 0).toFixed(1)}s`, '#9ca3af');
      return false;
    }
    if (f.mp < sk.mp) {
      if (f.id === PLAYER) this.text(f, '内力不足', '#60a5fa');
      return false;
    }
    if (sk.ground && !f.grounded) {
      if (f.id === PLAYER) this.text(f, '落地才能施展', '#9ca3af');
      return false;
    }
    // the player's moves hit by their level; foes by a flat share
    f.castMult = f.id === PLAYER ? skillPower(this.progress.skills[id] ?? 1) : (f as any).remote ? skillPower((f as any).levels?.[id] ?? 1) : 1; // (a guest's body: by the guest's own levels)
    if (!sk.cast(this, f)) return false;
    // an old move with a look of its own (game/looksOld.ts): drawn at the press (the kit's moves draw theirs)
    if (!sk.kit && LOOKS[id]?.cast) LOOKS[id].cast!(new LookCtx(this, f, null, houseCol(f, sk.sect)));
    if (!sk.payOnFire) {
      f.mp -= sk.mp;
      f.cds[id] = sk.cd;
    }
    this.emit({ k: 'cast', x: f.pos[0], y: f.pos[1] + 1, z: f.pos[2], id: f.id, skill: id });
    return true;
  }

  // ------------------------------------------------------------------ the frame
  step(dt: number, input: InputState | null) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.syncKings();
    (this as any).lastDt = dt;
    // 夜行衣 by night: foes must come closer before they see you
    this.seenK = this.clock.night && hasPerk(this.progress, 'dark') ? 0.6 : 1;
    // 模拟分级 (the world model's rule: work only where someone can see): a body on the bench does nothing at all; one far
    // from everyone, at rest and minding its own business, doesn't move (`dormant`, worked out once a frame)
    this.markDormant();
    for (const f of this.fighters) if (!(f as any).benched) this.timers(f, dt);
    if (this.soon.length) {
      const due = this.soon.filter((x) => (x.t -= dt) <= 0);
      if (due.length) {
        this.soon = this.soon.filter((x) => x.t > 0);
        for (const x of due) x.fn();
      }
    }
    if (input) this.control(this.player, input);
    this.allyList = this.fighters.filter((f) => f.team === 'ally' && f.hp > 0 && !(f as any).away);
    kitStep(this, dt);
    stepJuggle(this, dt);
    if (!this.netGuest) wpnStep(this, dt);
    for (const f of this.fighters) if (f.team !== 'player' && !(f as any).benched) this.think(f, dt);
    for (const f of this.fighters) if (!(f as any).benched && !(f as any).dormant) this.physics(f, dt);
    // bodies don't stand inside each other (only bodies in the same or a neighbouring metre square are compared: a grid
    // of them each frame; every pair of the 545 used to be looked at)
    const F = this.fighters;
    const cells = this.pushCells;
    cells.clear();
    const ck = (i: number, j: number) => i * 65536 + j;
    for (let i = 0; i < F.length; i++) {
      const a = F[i];
      if (a.hp <= 0 || (a as any).away || (a as any).ghost || (a as any).benched || (a as any).dormant) continue;
      const k = ck(Math.floor(a.pos[0]), Math.floor(a.pos[2]));
      const l = cells.get(k);
      if (l) l.push(i);
      else cells.set(k, [i]);
    }
    for (let i = 0; i < F.length; i++) {
      const a = F[i];
      if (a.hp <= 0 || a.act === 'burrow' || a.st.invuln > 0) continue; // a roll or a blink goes through bodies
      if ((a as any).away || (a as any).ghost || (a as any).benched || (a as any).dormant) continue;
      const ci = Math.floor(a.pos[0]), cj = Math.floor(a.pos[2]);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const j of cells.get(ck(ci + di, cj + dj)) ?? NO_CELL) {
        if (j <= i) continue;
        const b = F[j];
        if (b.hp <= 0 || b.act === 'burrow' || (b.st.invuln > 0 && !b.master) || (b as any).away || (b as any).ghost) continue;
        const dx = b.pos[0] - a.pos[0];
        if (dx > 0.9 || dx < -0.9) continue;
        const dz = b.pos[2] - a.pos[2];
        if (dz > 0.9 || dz < -0.9 || Math.abs(b.pos[1] - a.pos[1]) > 1.5) continue;
        const d = Math.hypot(dx, dz);
        if (d >= 0.9 || d < 1e-4) continue;
        const push = (0.9 - d) / 2;
        const ka = a.master ? 0 : b.master ? 2 : 1; // a villager stands his ground
        const kb = b.master ? 0 : a.master ? 2 : 1;
        a.pos[0] -= (dx / d) * push * ka;
        a.pos[2] -= (dz / d) * push * ka;
        b.pos[0] += (dx / d) * push * kb;
        b.pos[2] += (dz / d) * push * kb;
        // shoved up a slope: onto the ground there, never left inside it
        if (a.grounded) a.pos[1] = Math.max(a.pos[1], floorAt(a.pos[0], a.pos[2], a.pos[1]));
        if (b.grounded) b.pos[1] = Math.max(b.pos[1], floorAt(b.pos[0], b.pos[2], b.pos[1]));
      }
    }
    pushFromGiants(this);
    stepTeles(this, dt);
    for (const f of this.fighters) if (!(f as any).benched) this.acts(f, dt);
    this.projectiles(dt);
    this.zoneStep(dt);
    // 玩法: boosts run out, the horse carries you, the bouts go on, what's in reach
    {
      const pl = this.player, B = this.buffs;
      for (const k of ['speed', 'dmg', 'regen', 'haste', 'zhang'] as const) if (B[k] > 0) B[k] = Math.max(0, B[k] - dt);
      if ((this as any).wolfT > 0) (this as any).wolfT -= dt;
      if (B.regen > 0 && pl.hp > 0) pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.012 * dt);
      const G = gearOf(this.progress);
      const ride = this.riding >= 0 ? rideMul(this, this.animals[this.riding]) * (policyNow(this)?.ride ?? 1) * (1 + G.ride) : sailing(this) ? 1.75 : 1;
      // (a 糖葫芦 and a 神行符 don't add up: the stronger one counts; sure-footed boots on 雪岭 never slow)
      const boost = Math.max(B.speed > 0 ? 1.25 : 1, B.haste > 0 ? 1.4 : 1);
      (pl as any).spdMul = boost * ride * (this.crossing?.flow ? 1.55 : 1) * (1 + G.spd) * (1 + xwOf(this.progress).spd) * (lhMods(this)?.spd ?? 1) * kitSpeed(pl) * twSpd(this, pl) * (this.riding >= 0 ? 1 : G.snow ? Math.max(1, snowSpeed(this, pl)) : snowSpeed(this, pl));
      if (this.riding >= 0) {
        const a = this.animals[this.riding];
        const sp = Math.hypot(pl.vel[0], pl.vel[2]);
        a.x = pl.pos[0];
        a.z = pl.pos[2];
        a.y = groundHeight(a.x, a.z);
        a.speed = sp;
        if (sp > 0.4) a.yaw = Math.atan2(pl.vel[0], pl.vel[2]);
        a.state = 'graze';
        a.t = 99;
        if (pl.hp <= 0 || this.indoor >= 0) {
          (a as any).ridden = false;
          this.riding = -1;
        }
      }
      stepMounts(this, dt);
      stepExplore(this, dt);
      stepLightRun(this,dt);
      stepLandPlay(this, dt, input);
      stepDungeon(this, dt);
      stepTwin(this, dt);
      stepSpar(this, dt);
      stepArena(this, dt);
      stepRivals(this, dt);
      stepSeasons(this, dt);
      stepEndgame(this, dt);
      stepEvents(this, dt);
      stepBreakables(this, dt);
      stepLunhui(this, dt);
      stepErrands(this, dt);
      stepWay(this);
      {
        // 修为 past level 30 (xiuwei.ts): a point made
        const xu = takeXwUps();
        if (xu > 0) {
          const P = this.progress, p = this.player;
          this.toast(`修为 +${xu} · ${realmName(xw(P).pts)} · 技能点也 +${xu}，按 K 运功、加点`);
          this.emit({ k: 'level', x: p.pos[0], y: p.pos[1], z: p.pos[2], id: PLAYER });
          if (xw(P).pts % 10 === 0) this.chron(`你的修为到了「${realmName(xw(P).pts)}」。`);
        }
      }
      this.touch = (this.near < 0 || (this.fighters[this.near] as any).comp) && this.door === -1 && this.dialog < 0 ? (touchable(this) ?? jhTouch(this) ?? furnTouch(this) ?? (endTouch(this) as any)) : null;
      for (const b of this.bubbles) b.t -= dt;
      if (this.bubbles.length) this.bubbles = this.bubbles.filter((b) => b.t > 0);
    }
    // the world turns: the hour, the season, the weather
    this.worldT += dt;
    // 大江湖: online, the hour and season follow the clock everyone shares (a 联机 guest follows its host instead)
    const shared = SHARED.on && !this.netGuest ? sharedNow() : undefined;
    if (shared !== undefined) this.worldT = alignShared(this.worldT, shared);
    this.clock = clockOf(this.worldT);
    stepWeather(this.weather, dt, this.clock, shared);
    this.writeChronicle();
    stepWar(this, dt);
    if ((this.worldSaveT -= dt) <= 0) {
      this.worldSaveT = 10;
      try {
        localStorage.setItem('tq2_world_v1', JSON.stringify({ t: this.worldT, w: this.weather, c: this.chronicle.slice(-200), m: this.marks, p: this.policy, war: { v2: 1, d: this.war.dread, a: this.war.after, lt: this.war.lastTier, rd: this.war.raidDay, pd: this.war.posts.map((p) => p.down) }, jh: { v: this.jh.vpts, g: this.jh.glades } }));
      } catch {}
    }
    {
      const pl = this.player;
      stepAnimals(this.animals, dt, { px: pl.pos[0], pz: pl.pos[2], here: pl.hp > 0 && this.indoor < 0, loud: pl.act === 'attack' || !!pl.run, gore: (a) => this.gore(a), far: this.guestBodies.length ? (x, z) => this.watchDist(x, z) : undefined });
    }
    stepSnow(this, dt);
    stepTide(this);
    stepSagas(this, dt); // 江湖传
    stepLairs(this, dt); // 首领巢穴
    if ((this.gateT -= dt) <= 0) {
      this.gateT = 0.4;
      stepGates(this);
    }
    for (const x of this.fx) x.t -= dt;
    this.fx = this.fx.filter((x) => x.t > 0);
    for (const t of this.toasts) t.t -= dt;
    if (this.fadeT > 0) this.fadeT -= dt;
    // the villager the player stands next to
    const pl = this.player;
    this.near = -1;
    let nearD = Infinity;
    for (const f of this.fighters)
      if ((f.master || (f as any).ghost) && !(f as any).away && pl.hp > 0 && this.dist(f, pl) < 3.6 && this.dist(f, pl) < nearD) {
        this.near = f.id;
        nearD = this.dist(f, pl);
      }
    // a talk holds while you stay by them (a stroller doesn't walk off mid-sentence; someone else coming near doesn't cut in)
    if (this.dialog >= 0) {
      const t = this.fighters[this.dialog];
      if (!t || t.hp <= 0 || (t as any).away || (this.dist(t, pl) > 6 && !this.inBullMeeting())) this.dialog = -1;
      else this.near = this.dialog;
    }
    // indoors, a thing to do that's clearly nearer than the person (the loom beside the weaver) takes F (furnish.ts)
    if (this.dialog < 0 && this.near >= 0 && this.indoor >= 0) {
      const fn = furnNear(this);
      if (fn && fn.d < nearD - 0.45) this.near = -1;
    }
    // standing on a 传送阵, F is the gate's, however many folk crowd round it (step off the ring to talk to them)
    if (this.dialog < 0 && pl.hp > 0 && gateAt(this)) this.near = -1;
    this.talkT = this.dialog >= 0 ? (this.dialog === this.talkWith ? this.talkT + dt : 0) : 0;
    this.talkWith = this.dialog;
    // a door the player stands at: a room's way in (outside) or its way out (inside)
    this.door = -1;
    if (pl.hp > 0) {
      const inside = roomAt(pl.pos[0], pl.pos[2]);
      this.indoor = inside ? inside.id : -1;
      if (inside) {
        const [ex, ez] = roomExit(inside);
        const dd = Math.hypot(pl.pos[0] - ex, pl.pos[2] - ez);
        if (dd < 1.7 && dd < nearD) this.door = -2;
      } else
        for (const r of ROOMS) {
          if (r.vista) continue;
          if (r.theme === 'home' && !this.progress.home) continue; // locked: the sale board takes F
          const dd = Math.hypot(pl.pos[0] - r.door[0], pl.pos[2] - r.door[1]);
          if (dd < 2.2 && dd < nearD) this.door = r.id;
        }
      // whichever is closer, a door or a person, is what F does
      if (this.door !== -1) this.near = -1;
      // a companion at your elbow only takes F when nothing else here does
      if (this.near < 0 && this.door === -1 && !this.touch)
        for (const f of this.allyList) if ((f as any).comp && this.dist(f, pl) < 2.6 && this.dist(f, pl) < nearD) {
          this.near = f.id;
          nearD = this.dist(f, pl);
        }
    }
    if (this.crossing) stepCrossing(this,dt);
    this.questCheck();
    this.toasts = this.toasts.filter((t) => t.t > 0);
  }

  private timers(f: Fighter, dt: number) {
    const s = f.st;
    const fr = (f as any).frozen;
    if (fr) {
      fr.t -= dt;
      f.vel[0] = f.vel[2] = 0;
      if (fr.t <= 0 || f.hp <= 0) this.thaw(f, false);
    }
    // 金钟罩 breaks: half a second to catch breath
    if (s.shield > 0 && s.shield <= dt && f.hp > 0) {
      s.exhaust = 0.5;
      this.text(f, '气竭', '#a3a3a3');
    }
    // 做空: the price slides and the health with it; six tenths of it is the trader's profit
    if (s.weak > 0 && f.hp > 1) {
      const by = this.fighters[(f as any).shortBy ?? -1];
      const d = Math.min(f.hp - 1, f.maxHp * 0.025 * dt);
      f.hp -= d;
      (f as any).shortAcc = ((f as any).shortAcc ?? 0) + d;
      if (by && by.hp > 0) by.hp = Math.min(by.maxHp, by.hp + d * 0.6);
      if ((f as any).shortAcc >= Math.max(12, f.maxHp * 0.03)) {
        this.addFx({ kind: 'text', x: f.pos[0], y: f.pos[1] + 2.1, z: f.pos[2], max: 0.8, r: 1, color: '#ff3b3b', text: `▼${Math.round((f as any).shortAcc)}` });
        if (by) this.addFx({ kind: 'text', x: by.pos[0], y: by.pos[1] + 2.1, z: by.pos[2], max: 0.8, r: 1, color: '#4ade80', text: `+${Math.round((f as any).shortAcc * 0.6)}` });
        (f as any).shortAcc = 0;
      }
    }
    for (const k of Object.keys(s) as (keyof Status)[]) if (s[k] > 0) s[k] = Math.max(0, s[k] - dt);
    for (const k of Object.keys(f.cds)) f.cds[k] = Math.max(0, f.cds[k] - dt);
    if (s.wardT <= 0) f.ward = 0;
    if (f.hp > 0) f.mp = Math.min(f.maxMp, f.mp + dt * (f.team === 'player' ? 7 * (1 + gearOf(this.progress).mp + xwOf(this.progress).mp) * (lhMods(this)?.mp ?? 1) : (f as any).mpk ?? 5)); // (a guest's body comes back at the guest's own rate: net/coop.ts)
    // (no healing up out of a fight: owner, life comes back only from healers, things you use, moves, food and medicine)
    if (f.hp > 0 && f.act === 'dead') this.setAct(f, 'idle', 0, 'idle'); // never alive and lying dead
    if (f.respawn !== undefined && f.hp <= 0) {
      f.respawn -= dt;
      if (f.respawn <= 0) this.revive(f);
    }
  }

  private revive(f: Fighter) {
    f.respawn = undefined;
    f.hp = f.maxHp;
    f.mp = f.maxMp;
    f.st = noStatus();
    f.run = null;
    f.cds = {};
    const [x, z] = (f.id === PLAYER && (f as any).giantRes) || f.home || VILLAGE_SPAWN;
    if (f.id === PLAYER) (f as any).giantRes = null;
    f.pos = [x, floorAt(x, z), z]; // (a room's floor for those who live in one: the tower, 天魔窟)
    f.vel = [0, 0, 0];
    this.setAct(f, 'idle', 0, 'idle');
    // a giant gets up as it first stood: asleep, its first phase, nothing half thrown
    const gs = (f as any).giant;
    if (gs) Object.assign(gs, { phase: 1, move: null, open: 0, awake: false, cd: 2 });
    if (f.id === PLAYER) f.st.invuln = 2;
    if (f.team === 'ally') allyUp(this, f);
  }

  /** the player's keys */
  private control(f: Fighter, inp: InputState) {
    if (f.hp <= 0) return;
    const fr = (f as any).frozen;
    if (fr) {
      // locked in ice: A and D in turn knock it loose
      (f as any).wish = [0, 0];
      const side = Math.sign(inp.move[0]);
      if (side !== 0 && side !== fr.last) {
        fr.last = side;
        fr.got++;
        (f as any).iceKnock = this.time;
        this.vfx('sparkBurst', [f.pos[0] + side * 0.4, f.pos[1] + 1 + Math.random() * 0.6, f.pos[2]], 8, '#e8f8ff', 4, 0.08, undefined, 1);
        if (fr.got >= fr.need) this.thaw(f, true);
      }
      return;
    }
    if (this.riding >= 0 || sailing(this)) inp = { ...inp, attack: false, dodge: false, jump: false, ultHeld: false, skills: inp.skills.map(() => false) };
    if (juggleInput(this, f, inp)) return; // 挑枪: someone hangs in the air (juggle.ts)
    if (TW(this).run) inp = twFilter(this, f, inp); // 天工阙: the core in your arms, the mirror, the winch
    const cy = inp.camYaw;
    const fx = -Math.sin(cy);
    const fz = -Math.cos(cy);
    const rx = Math.cos(cy);
    const rz = -Math.sin(cy);
    let mx = rx * inp.move[0] + fx * inp.move[1];
    let mz = rz * inp.move[0] + fz * inp.move[1];
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }
    (f as any).wish = this.ultCharge !== null ? [0, 0] : [mx, mz];
    if (TW(this).run) twWish(this, f);
    if (inp.interact && this.riding >= 0) doTouch(this, { kind: 'dismount', id: this.riding, label: '' });
    else if (inp.interact && sailing(this)) {
      if (this.door >= 0) {
        (this as any).mt.sailing = false; // the boat waits where you left it
        this.useDoor();
      } else if (this.touch?.kind === 'pearlbed') doTouch(this, this.touch);
      else ashore(this);
    }
    else if (inp.interact && this.near < 0 && this.door !== -1 && this.dialog < 0) this.useDoor();
    else if (inp.interact && this.near < 0 && this.touch && this.dialog < 0 && !this.game) {
      if (this.touch.kind === 'furn') doFurn(this, this.touch);
      else if (JH_TOUCH.includes(this.touch.kind)) doJhTouch(this, this.touch);
      else if (END_TOUCH.includes(this.touch.kind)) doEndTouch(this, this.touch);
      else doTouch(this, this.touch);
    }
    else if (inp.interact && this.near >= 0) {
      this.dialog = this.dialog >= 0 ? -1 : this.near;
      if (this.dialog >= 0) {
        const t = this.fighters[this.dialog] as any;
        // the two of you turn to each other
        this.faceTo(t, this.player.pos[0], this.player.pos[2]);
        this.faceTo(this.player, t.pos[0], t.pos[2]);
        if (t.id===this.kingIds[1]) this.meetBull();
        if (!this.kingIds.includes(t.id)) this.talk(t.role, t.folk !== undefined ? t.name : undefined);
      }
    }
    if (inp.dodge) this.dodge(f, mx, mz);
    if (inp.jump) this.jump(f);
    const aim = () => {
      // face where the camera looks, or the enemy nearest that line
      f.yaw = cy;
      // (or, with nobody on that line, whoever is right beside you: a foe at your elbow gets cut, not the air)
      const t = this.nearestEnemy(f, 12, Math.cos(0.6)) ?? this.nearestEnemy(f, 3.2, -1);
      if (t) this.faceTo(f, t.pos[0], t.pos[2]);
    };
    const running = f.run ? SKILLS[f.run.id] : null;
    if (running?.aim) f.yaw = cy; // 穿云狙: the scope turns with the camera
    if (inp.attack && running?.fire) running.fire(this, f);
    else if (inp.attack && this.free(f) && this.ultCharge === null) {
      const y = f.yaw;
      aim();
      if (!this.attack(f, !!heroOf(this.progress.hero)?.ranged)) f.yaw = y;
    }
    // R holds an ultimate: rooted while it charges; letting go or being hit throws it away (nothing spent)
    const rId = this.progress.bar[BAR_R];
    const isUlt = !!rId && !!SKILLS[rId]?.ult;
    if (this.ultCharge !== null) {
      const hpWas = (this as any).ultHp ?? f.hp;
      if (!inp.ultHeld || f.hp < hpWas || f.act === 'hit' || f.act === 'down' || f.st.stun > 0) {
        this.ultCharge = null;
        this.text(f, '蓄力中断', '#9ca3af');
      } else {
        this.ultCharge += (this as any).lastDt ?? 0.016;
        f.vel[0] = f.vel[2] = 0;
        if (this.ultCharge >= ULT_CHARGE) {
          this.ultCharge = null;
          f.yaw = cy;
          const t = this.nearestEnemy(f, 14, Math.cos(0.6));
          if (t) this.faceTo(f, t.pos[0], t.pos[2]);
          this.cast(f, rId);
        }
      }
    }
    inp.skills.forEach((on, i) => {
      if (!on) return;
      if (i === BAR_R && isUlt) {
        const sk = SKILLS[rId];
        if (this.ultCharge !== null || !this.free(f)) return;
        if ((f.cds[rId] ?? 0) > 0) return void this.text(f, `冷却 ${(f.cds[rId] ?? 0).toFixed(1)}s`, '#9ca3af');
        if (f.mp < sk.mp) return void this.text(f, '内力不足', '#60a5fa');
        this.ultCharge = 0;
        (this as any).ultHp = f.hp;
        this.text(f, '按住 R 蓄力', '#ffd36a');
        return;
      }
      const id = this.progress.bar[i];
      if (!id) {
        this.text(f, `${BAR_KEYS[i]} 键没放技能`, '#9ca3af');
        return;
      }
      const y = f.yaw;
      if (this.free(f)) aim();
      if (!this.cast(f, id)) f.yaw = y;
    });
  }

  /** writes the year into the chronicle as it happens */
  chron(text: string, talk?: string) {
    this.chronicle.push({ d: dateOf(this.clock), text, talk });
    if (this.chronicle.length > 240) this.chronicle.splice(0, this.chronicle.length - 200);
  }
  private writeChronicle() {
    const c = this.clock, m = this.marks, w = this.weather;
    const NOTE = ['草长莺飞，杏花开满了青石村。', '日头毒起来，蝉叫了一整天。', '山上的叶子一夜之间红了。', '北风起，雪线往山下压。'];
    if (c.season !== m.season) {
      if (m.season >= 0 || !this.chronicle.length) this.chron(`${SEASONS[c.season]}天到了。${NOTE[c.season]}`);
      m.season = c.season;
    }
    if (c.festival && m.fest !== c.day) {
      m.fest = c.day;
      this.chron(`${c.festival.name}。${c.festival.note}`);
      this.toast(`今日 ${c.festival.name}：${c.festival.note}`);
    }
    if (w.kind === 'snow' && w.amt > 0.5 && m.snowY !== c.year) {
      m.snowY = c.year;
      this.chron('今冬第一场雪落下来了。', '下雪了。听说每年头一场雪，那个戴面具的客人就会来杏花酒肆。');
    }
    if (w.kind === 'storm' && w.amt > 0.5 && m.stormD !== c.day) {
      m.stormD = c.day;
      this.chron('雷雨大作，河水涨了。');
    }
    const qi = this.progress.quest.idx;
    if (qi !== m.quest) {
      const ch = QUESTS[qi]?.chapter;
      if (ch && m.quest >= 0) this.chron(`【${ch.name}】`);
      m.quest = qi;
    }
  }
  /** wander round a spot: walk to a point near it, stand a while, pick another */
  private stroll(f: Fighter, base: [number, number], radius: number, dt: number) {
    const a = f as any;
    if (!a.goal || (a.wait ?? 0) > 0 || Math.hypot(a.goal[0] - base[0], a.goal[1] - base[1]) > radius + 0.5) {
      a.wait = (a.wait ?? 0) - dt;
      if (a.wait <= 0 || !a.goal || Math.hypot(a.goal[0] - base[0], a.goal[1] - base[1]) > radius + 0.5) {
        const r = Math.random() * radius, t = Math.random() * Math.PI * 2;
        a.goal = [base[0] + Math.cos(t) * r, base[1] + Math.sin(t) * r];
        a.wait = 0;
      }
      if (a.wait > 0) return;
    }
    const dx = a.goal[0] - f.pos[0], dz = a.goal[1] - f.pos[2];
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      a.wait = 2 + Math.random() * 5;
      return;
    }
    a.wish = [(dx / d) * 0.3, (dz / d) * 0.3];
  }
  /** a folk's day: where the hour, the weather and the festival want them (life.ts), and getting there */
  private live(f: Fighter, folk: Folk, dt: number) {
    const a = f as any, p = this.player;
    if ((a.planT = (a.planT ?? 0) - dt) <= 0) {
      a.planT = 0.8 + Math.random() * 0.6;
      a.plan = planFor(folk, (a.haunts ??= hauntsFor(folk)), this.clock, this.weather, { alarm: raidOn(this) && Math.hypot(f.pos[0], f.pos[2]) < 220, shut: marketShut(this) });
      // what you did for them bends their day (errands.ts: the boys at their training, the thief at the noodle stall)
      if (!raidOn(this)) a.plan = errandPlan(this, folk, a.plan) ?? a.plan;
    }
    const pl: Plan = a.plan;
    let dx = pl.at[0] - f.pos[0], dz = pl.at[1] - f.pos[2];
    const d = Math.hypot(dx, dz);
    // into or out of the village ring the way goes by a road (the houses' backs face outward, their doors the square)
    {
      const rin = Math.hypot(f.pos[0], f.pos[2]), rto = Math.hypot(pl.at[0], pl.at[1]);
      const IN = 25;
      if ((rin > IN) !== (rto > IN) && d > 3) {
        const outside: [number, number] = rto > IN ? pl.at : [f.pos[0], f.pos[2]];
        let kb = 0, bd = Infinity;
        for (let k = 0; k < ROAD_N; k++) {
          const q = roadPoint(k, 32);
          const e = Math.hypot(q[0] - outside[0], q[1] - outside[1]);
          if (e < bd) {
            bd = e;
            kb = k;
          }
        }
        const gapOut = roadPoint(kb, 32), gapIn = roadPoint(kb, 9);
        let via: [number, number] | null = null;
        if (rin > IN) via = rin > 30 && Math.hypot(gapOut[0] - f.pos[0], gapOut[1] - f.pos[2]) > 4 ? gapOut : rin > 11 ? gapIn : null;
        else via = rin < 12 && Math.hypot(gapIn[0] - f.pos[0], gapIn[1] - f.pos[2]) > 3 ? gapIn : gapOut;
        if (via) {
          dx = via[0] - f.pos[0];
          dz = via[1] - f.pos[2];
        }
      }
    }
    // nobody near enough to see: they're simply where the day says
    if ((this.indoor >= 0 && !this.guestBodies.length) || this.watchDist(f.pos[0], f.pos[2]) > 150) {
      if (d > Math.max(2, pl.roam + 1)) {
        f.pos = [pl.at[0], floorAt(pl.at[0], pl.at[1]), pl.at[1]];
        f.vel = [0, 0, 0];
        a.goal = null;
      }
      a.away = pl.away;
      return;
    }
    if (d > Math.max(1.4, pl.roam + 0.5)) {
      // on the way there; a step aside when something stands in the way
      a.away = false;
      // a trip that goes on too long has met a house it can't get round: when you're not right there, they're simply there
      a.tripT = (a.tripT ?? 0) + dt;
      if (a.tripT > 50 && this.dist(f, p) > 25) {
        f.pos = [pl.at[0], floorAt(pl.at[0], pl.at[1]), pl.at[1]];
        f.vel = [0, 0, 0];
        a.tripT = 0;
        return;
      }
      a.stuckT = (a.stuckT ?? 0) + dt;
      if (a.stuckT > 2.2) {
        const moved = a.stuckAt ? Math.hypot(f.pos[0] - a.stuckAt[0], f.pos[2] - a.stuckAt[1]) : 9;
        a.stuckAt = [f.pos[0], f.pos[2]];
        a.stuckT = 0;
        if (moved < 0.6) {
          a.sideT = 1.4;
          a.side = Math.random() < 0.5 ? 1 : -1;
        }
      }
      const dv = Math.hypot(dx, dz) || 1;
      let ux = dx / dv, uz = dz / dv;
      if ((a.sideT ?? 0) > 0) {
        a.sideT -= dt;
        const s = a.side;
        [ux, uz] = [ux * 0.3 - uz * s, uz * 0.3 + ux * s];
      }
      // they run when raiders are in the village
      const pace = pl.act === '躲在家里' ? 0.95 : 0.45;
      a.wish = [ux * pace, uz * pace];
      return;
    }
    a.tripT = 0;
    if (pl.away) {
      a.away = true;
      return;
    }
    a.away = false;
    if (pl.roam > 0.9) this.stroll(f, pl.at, pl.roam, dt);
  }

  /** disciples and masters */
  private think(f: Fighter, dt: number) {
    if ((f as any).ghost || (f as any).scripted) return; // someone else online: net/world.ts walks them (scripted: landplay.ts does)
    if ((f as any).frozen) {
      (f as any).wish = [0, 0];
      return;
    }
    if ((f as any).remote) {
      controlRemote(this, f);
      twWish(this, f); // the mirror's holder walks only round it, the winch's stands (twin.ts)
      return;
    }
    // 天工阙 (twin.ts): 公输灵, the 镇光傀 and the colossus have minds of their own there
    if ((f as any).tw && twThink(this, f, dt)) return;
    if ((f as any).helper !== undefined) return helperThink(this, f, dt);
    if (f.team === 'ally') return allyThink(this, f, dt);
    // 首领心智 (bossmind.ts): 红血, and what it has learned of you; giants too
    if ((f as any).boss && f.hp > 0) bmTick(this, f, dt);
    if ((f as any).giant) return giantThink(this, f, dt);
    if (f.hp <= 0) return;
    const p = this.player;
    // 夜幕: they've lost you
    if (kitHidden(p) > 0 && !f.master && f.aggro && this.dist(f, p) > 2.5) {
      f.aggro = false;
      (f as any).wish = [0, 0];
      return;
    }
    if (f.master) {
      const a = f as any;
      a.wish = [0, 0];
      const folk = a.folk !== undefined ? ALL_FOLK[a.folk] : null;
      // folk who only come once the village has grown
      if (folk?.vlvl && this.jh.vlvl < folk.vlvl) {
        a.away = true;
        return;
      }
      // those who keep their own hours go about their day (life.ts); the hidden ones are at home
      if (folk?.life) {
        this.live(f, folk, dt);
        if (a.away) return;
      }
      // one who knows you calls out as you pass (folk.ts)
      if (folk) folkNotice(this, f, folk, this.dist(f, p));
      const talking = p.hp > 0 && this.dist(f, p) < (folk?.walk || folk?.life ? 4 : 10);
      if (talking || this.fighters[this.dialog] === f) {
        a.wish = [0, 0];
        this.faceTo(f, p.pos[0], p.pos[2]);
        return;
      }
      if (folk?.life) return;
      // a stroller: walks to a spot near home, stands a while, picks another
      if (folk?.walk && f.home) this.stroll(f, f.home, folk.walk, dt);
      return;
    }
    // 奇遇's old master (events.ts): stands, watches you, never fights and can't be hurt
    if ((f as any).still) {
      (f as any).wish = [0, 0];
      f.aggro = false;
      f.st.invuln = 1;
      if (this.dist(f, p) < 14) this.faceTo(f, p.pos[0], p.pos[2]);
      return;
    }
    // (a body called up from a bench with no ground of its own keeps where it stands: this used to throw and stop the game)
    const home = (f.home ??= [f.pos[0], f.pos[2]]);
    const fromHome = Math.hypot(f.pos[0] - home[0], f.pos[2] - home[1]);
    // (they go by the nearest of you and any 联机 guest: `w`, in room `wIn`)
    const w = this.watcher(f), wIn = this.roomOf(w);
    const d = this.dist(f, w);
    const pFromHome = Math.hypot(w.pos[0] - home[0], w.pos[2] - home[1]);
    // they give up when you leave their ground, and never follow you into the village
    const pInVillage = Math.hypot(w.pos[0], w.pos[2]) < VILLAGE_R + 10;
    const mode = (f as any).mode;
    const k = this.seenK;
    if (mode === 'raid') f.aggro = w.hp > 0 && wIn < 0 && d < 22;
    else if (mode === 'hunt') f.aggro = w.hp > 0 && wIn < 0 && d < 160;
    else if (mode === 'tower') f.aggro = w.hp > 0 && wIn === (f as any).roomId;
    else if (mode === 'rival') {
      if (w.hp <= 0 || pInVillage || wIn >= 0 || d > 42) f.aggro = false;
      else if (d < 13 * k) f.aggro = true;
    } else if (mode) {
      if (w.hp <= 0 || pFromHome > 60 || wIn >= 0) f.aggro = false;
      else if (d < 24 * k) f.aggro = true;
    } else if (w.hp <= 0 || pInVillage || pFromHome > DEN_R + 28 || fromHome > 38) f.aggro = false;
    else if (d < 15 * k && pFromHome < DEN_R + 16) f.aggro = true;
    let wx = 0;
    let wz = 0;
    if (f.st.daze > 0) {
      const t = this.time * 1.3 + f.id;
      (f as any).wish = [Math.sin(t) * 0.5, Math.cos(t * 0.7) * 0.5];
      return;
    }
    if (!f.aggro) {
      if (fromHome > 1.5) {
        wx = (home[0] - f.pos[0]) / fromHome;
        wz = (home[1] - f.pos[2]) / fromHome;
      } else if (!(f as any).mode) f.hp = Math.min(f.maxHp, f.hp + f.maxHp * 0.2 * dt); // back home: patched up
      (f as any).wish = [wx, wz];
      // raiders fall on the militia and companions holding the village even with you away
      if (mode === 'raid') for (const al of this.allyList) if (this.dist(f, al) < 16) f.aggro = true;
      if (!f.aggro) return;
    }
    // whom to go for: you, or a companion who's nearer
    let tg = w;
    {
      // in a room you're out of their reach; a splat room (秘境) is a place of its own, and whoever is in it can come for you
      const fightRoom = wIn >= 0 && (ROOMS[wIn].realm || (f as any).roomId === wIn);
      let bd = f.aggro && (w.hp <= 0 || (wIn >= 0 && !fightRoom)) ? Infinity : d;
      for (const al of this.allyList) {
        const da = this.dist(f, al);
        if (da < bd - 1.5) {
          bd = da;
          tg = al;
        }
      }
      if (bd === Infinity) {
        f.aggro = false;
        return;
      }
      // one set on someone (天工阙: whoever carries the core) goes for them
      const fo = (f as any).focus;
      if (fo !== undefined && fo >= 0) {
        const o = this.fighters[fo];
        if (o && o.hp > 0 && this.dist(f, o) < 40) tg = o;
      }
    }
    const s = this.kindOf(f)!;
    const d2 = this.dist(f, tg);
    const dx = (tg.pos[0] - f.pos[0]) / (d2 || 1);
    const dz = (tg.pos[2] - f.pos[2]) / (d2 || 1);
    const keep = s.ranged ? 8 : 1.6;
    if (d2 > keep + (s.ranged ? 3 : 0.3)) {
      wx = dx;
      wz = dz;
    } else if (s.ranged && d2 < 4) {
      // up close a thrower stands and fights (backing off made them impossible to catch)
      wx = wz = 0;
    } else {
      // circle a little so they don't stack
      wx = -dz * 0.35 * Math.sin(f.id);
      wz = dx * 0.35 * Math.sin(f.id);
    }
    (f as any).wish = [wx, wz];
    if ((f as any).boss) bmThink(this, f, tg, d2, dt);
    f.aiT = (f.aiT ?? 0) - dt;
    if (!this.free(f) || (f.aiT ?? 0) > 0) return;
    this.faceTo(f, tg.pos[0], tg.pos[2]);
    // a move of their house now and then (the ones their level allows)
    const usable = s.skills.filter((id, k) => f.level >= 1 + k * 4 && (f.cds[id] ?? 0) <= 0 && f.mp >= SKILLS[id].mp && d2 <= SKILLS[id].aiRange);
    if (usable.length && Math.random() < 0.35) {
      const id = usable[Math.floor(Math.random() * usable.length)];
      if (this.cast(f, id)) {
        f.aiT = 1.6 + Math.random() * 1.2;
        return;
      }
    }
    if (s.ranged ? d2 < 16 : d2 < MELEE_RANGE + 0.4) {
      this.attack(f, s.ranged && d2 > 3);
      f.aiT = s.ranged ? 1.4 + Math.random() : 0.9 + Math.random() * 0.8;
    }
  }

  private physics(f: Fighter, dt: number) {
    if ((f as any).ghost || (f as any).scripted || f.id===this.kingIds[1]) return;
    const wish: [number, number] = (f as any).wish ?? [0, 0];
    // swimming (owner: in deep water you swim, not walk): out of your depth and afloat; the body glides on (slow to
    // start, slow to stop, slow to turn); Rig lays the body flat in a stroke, or treads water when still
    const gh = f.pos[0] > 3200 && roomAt(f.pos[0], f.pos[2]) ? ROOM_Y : groundHeight(f.pos[0], f.pos[2]);
    const iced = ICE.on && freezes(f.pos[0], f.pos[2]);
    const deck = f.id === PLAYER ? sailFloor(this) : null;
    // Depth below a bridge only affects bodies whose feet actually reach the water.
    const wading = deck === null && !iced && gh < WATER_Y - 0.5 && f.pos[1] < WATER_Y;
    const swim = wading && gh < WATER_Y - 1.2 && f.pos[1] < WATER_Y - 0.9 && f.hp > 0 && bodyR(f) === 0;
    (f as any).swim = swim ? 1 : 0;
    const canWalk = f.hp > 0 && f.st.root <= 0 && f.st.stun <= 0 && f.st.kneel <= 0 && (f.act === 'idle' || f.act === 'run' || f.act === 'jump' || (f.act === 'attack' && f.team === 'player' && f.actT > f.actDur * 0.7));
    // (a move the host is running on a guest's own body: the host carries it; here it only shows, net/coop.ts)
    const sk = f.run && !SKILLS[f.run.id]?.parallel && !(f.run as any).net ? SKILLS[f.run.id] : null;
    if ((f as any).lunge > 0) (f as any).lunge -= dt;
    // (dens are walled now) a body inside a den's palisade heading out, or outside heading in, goes round by a gate
    // (kept as a short route: it walks the route through, whatever its wishes on the way, for 10 s at most)
    if (f.id !== PLAYER && !(f as any).remote && !(globalThis as any).__NODEN && Math.hypot(wish[0], wish[1]) > 0.1) {
      const a = f as any;
      if (!a.denWay) {
        const pts = denDetour(f.pos[0], f.pos[2], wish[0], wish[1]);
        if (pts) a.denWay = { pts, k: 0, t: 10 };
      }
      const W = a.denWay;
      if (W) {
        W.t -= dt;
        let [tx, tz] = W.pts[W.k];
        if (Math.hypot(tx - f.pos[0], tz - f.pos[2]) < 1.3 && ++W.k < W.pts.length) [tx, tz] = W.pts[W.k];
        if (W.k >= W.pts.length || W.t <= 0) a.denWay = null;
        else {
          const sp = Math.max(0.6, Math.hypot(wish[0], wish[1])), l = Math.hypot(tx - f.pos[0], tz - f.pos[2]) || 1;
          wish[0] = ((tx - f.pos[0]) / l) * sp;
          wish[1] = ((tz - f.pos[2]) / l) * sp;
        }
      }
    }
    // a bandit walking into a tree trunk (or another bandit) steps round it instead of pushing on for ever
    if (f.team === 'sect' && Math.hypot(wish[0], wish[1]) > 0.3 && f.grounded && (f.act === 'run' || f.act === 'idle')) {
      // (how far it really went since the last frame: pushed back out of a tent or a wall, the velocity still reads fast)
      const lp = ((f as any).lastP ??= [f.pos[0], f.pos[2]]);
      const sp = dt > 0 ? Math.hypot(f.pos[0] - lp[0], f.pos[2] - lp[1]) / dt : 0;
      lp[0] = f.pos[0];
      lp[1] = f.pos[2];
      (f as any).blockT = sp < 1 ? ((f as any).blockT ?? 0) + dt : 0;
      if ((f as any).blockT > 0.4) (f as any).sideT = 0.8;
    }
    if ((f as any).sideT > 0) {
      (f as any).sideT -= dt;
      const sgn = f.id % 2 ? 1 : -1;
      wish[0] = wish[0] * 0.3 - wish[1] * sgn;
      wish[1] = wish[1] * 0.3 + wish[0] * sgn;
    }
    if (sk?.move) sk.move(this, f, wish, dt);
    else if (canWalk) {
      // companions keep up with you (they used to trot at a bandit's pace and arrive when the fight was over)
      let spd = (f.team === 'player' ? RUN : (f as any).comp ? RUN * ((f as any).dash ?? 1) : NPC_RUN) * (f.st.slow > 0 ? 0.5 : 1) * (f.st.daze > 0 ? 0.5 : 1) * (f.st.rage > 0 ? RAGE.move : 1) * (f.st.weak > 0 ? 0.8 : 1) * ((f as any).spdMul ?? 1) * (wading && !(f as any).waterborne && !(f.id === PLAYER && (gearOf(this.progress).swim || (!swim && (gearOf(this.progress).wade || mountWades(this))))) ? (swim ? 0.62 : 0.55) : 1); // wading slows you, swimming a little less (水寇 and the 蛟珠's wearer go as fast in water)
      if (!f.aggro && f.team === 'sect' && Math.hypot(f.pos[0] - (f.home?.[0] ?? 0), f.pos[2] - (f.home?.[1] ?? 0)) < 6) spd *= 0.6; // strolling about at home
      const k = swim ? 2.6 : f.grounded ? 14 : 4;
      const tx = wish[0] * spd;
      const tz = wish[1] * spd;
      f.vel[0] += (tx - f.vel[0]) * Math.min(1, k * dt);
      f.vel[2] += (tz - f.vel[2]) * Math.min(1, k * dt);
      const moving = Math.hypot(wish[0], wish[1]) > 0.1;
      if (moving && f.act !== 'attack') f.yaw = turn(f.yaw, Math.atan2(-wish[0], -wish[1]), dt * (swim ? 5 : 12));
      if (f.grounded && f.act !== 'attack') {
        if (moving && f.act === 'idle') this.setAct(f, 'run', 0, 'run');
        else if (!moving && f.act === 'run') this.setAct(f, 'idle', 0, 'idle');
      }
    } else if (f.grounded && !((f as any).lunge > 0) && f.act !== 'dodge' && f.act !== 'dead' && f.act !== 'down' && !(f.act === 'hit' && f.actT < 0.15)) {
      f.vel[0] *= Math.max(0, 1 - 10 * dt);
      f.vel[2] *= Math.max(0, 1 - 10 * dt);
    }
    if (f.act === 'dodge' || f.act === 'dead' || f.act === 'down' || f.act === 'hit') {
      const k = f.grounded ? 5 : 0.5;
      f.vel[0] *= Math.max(0, 1 - k * dt);
      f.vel[2] *= Math.max(0, 1 - k * dt);
    }
    (f as any).spdMul = 1; // zones set it again for the next frame
    // 锁链钩: dragged in to the chain's end
    if (f.pull) {
      f.pull.t -= dt;
      const k = Math.min(1, dt / Math.max(dt, f.pull.t + dt));
      f.vel[0] = ((f.pull.x - f.pos[0]) * k) / dt;
      f.vel[2] = ((f.pull.z - f.pos[2]) * k) / dt;
      if (f.pull.t <= 0 || f.hp <= 0) {
        f.pull = undefined;
        f.vel[0] = f.vel[2] = 0;
      }
    }
    // gravity
    const floating = (sk?.float && sk.float(this, f)) || (f as any).held;
    (f as any).held = false;
    if (!floating) f.vel[1] -= GRAVITY * dt;
    if (sk?.fallCap !== undefined) f.vel[1] = Math.max(f.vel[1], -sk.fallCap);
    const ox = f.pos[0], oz = f.pos[2];
    const og = floorAt(ox, oz);
    f.pos[0] += f.vel[0] * dt;
    f.pos[1] += f.vel[1] * dt;
    f.pos[2] += f.vel[2] * dt;
    if (f.team === 'player' || f.act !== 'dead') {
      pushOutOfTrees(f.pos);
      pushOutOfRocks(f.pos);
      pushOutOfBuildings(f.pos);
      pushOutOfBreakables(f.pos);
      const R = roomRealm(roomAt(f.pos[0], f.pos[2]));
      if (R) {
        pushOutOfRealm(R, f.pos);
        // still deep in the rock (a hard knock at a low frame rate): back where it was
        if (realmGap(R, f.pos[0], f.pos[2]) < -0.3 && realmGap(R, ox, oz) > realmGap(R, f.pos[0], f.pos[2])) {
          f.pos[0] = ox;
          f.pos[2] = oz;
          f.vel[0] = f.vel[2] = 0;
        }
      }
    }
    // nobody leaves a room by walking (or being knocked) out of it: a door takes you out. A body knocked past a 秘境's
    // edge used to fall out of the room onto the world's rim, and the player was lost (人消失了)
    const wasIn = roomAt(ox, oz);
    if (wasIn && roomAt(f.pos[0], f.pos[2]) !== wasIn) {
      f.pos[0] = ox;
      f.pos[2] = oz;
      f.vel[0] = f.vel[2] = 0;
    }
    if (!roomAt(f.pos[0], f.pos[2])) clampWorld(f.pos);
    // a boat stops at the shore (F there to step out)
    if (deck !== null && sailBlocked(f.pos[0], f.pos[2])) {
      f.pos[0] = ox;
      f.pos[2] = oz;
      f.vel[0] = f.vel[2] = 0;
    }
    // too steep to walk up: slide along the slope if one way is easier, otherwise stop (mountains are walls)
    if (f.grounded && deck === null && groundHeight(ox, oz) > WATER_Y - 0.5) {
      // (out of the water you can always climb the bank)
      const steep = (x: number, z: number) => {
        const step = Math.hypot(x - ox, z - oz);
        const rise = floorAt(x, z) - og;
        if (!(step > 1e-4 && rise > 0.05 && rise / step > MAX_SLOPE)) return false;
        // built steps over a steep slope carry you up it (雪岭之巅's 天梯): the step-up rule decides there, not the slope
        return !(buildingFloor(x, z, f.pos[1]) >= groundHeight(x, z) - 0.05);
      };
      if (steep(f.pos[0], f.pos[2])) {
        if (!steep(f.pos[0], oz)) {
          f.pos[2] = oz;
          f.vel[2] = 0;
        } else if (!steep(ox, f.pos[2])) {
          f.pos[0] = ox;
          f.vel[0] = 0;
        } else if (((f as any).boxedT = ((f as any).boxedT ?? 0) + dt) > 0.8 && boxedIn(ox, oz, og)) {
          // steep on every side (a hollow among crags): after a moment you scramble out, slowly
          f.pos[0] = ox + (f.pos[0] - ox) * 0.45;
          f.pos[2] = oz + (f.pos[2] - oz) * 0.45;
        } else {
          f.pos[0] = ox;
          f.pos[2] = oz;
          f.vel[0] = f.vel[2] = 0;
        }
      } else (f as any).boxedT = 0;
    }
    const g = deck ?? floorAt(f.pos[0], f.pos[2], f.pos[1]);
    if (f.pos[1] <= g) {
      f.pos[1] = g;
      const vy = f.vel[1];
      if (f.vel[1] < 0) f.vel[1] = 0;
      if (!f.grounded) {
        f.grounded = true;
        if (f.id === PLAYER || vy < -12) this.emit({ k: 'land', x: f.pos[0], y: f.pos[1], z: f.pos[2], id: f.id, heavy: vy < -12 });
        if (f.act === 'jump') this.setAct(f, 'idle', 0, 'idle');
        if (f.run && !(f.run as any).net && SKILLS[f.run.id]?.land) SKILLS[f.run.id].land!(this, f);
      }
    } else if (f.pos[1] > g + 0.25) f.grounded = false;
    else if (f.vel[1] <= 0) f.pos[1] = g; // stick to slopes walking downhill
    if (!Number.isFinite(f.pos[0] + f.pos[1] + f.pos[2])) {
      const [x, z] = f.home ?? VILLAGE_SPAWN;
      f.pos = [x, groundHeight(x, z), z];
      f.vel = [0, 0, 0];
    }
  }

  private acts(f: Fighter, dt: number) {
    if ((f as any).ghost || (f as any).scripted) return; // their blows land in their own world, not here
    f.actT += dt;
    if (f.act === 'attack') {
      const c = CHAIN[f.combo];
      const slow = ((f.team === 'sect' ? 1.5 : 1) * (f.id === PLAYER ? wpnSwingK(this) : 1)) / (f.st.rage > 0 ? RAGE.speed : 1);
      if (!f.hitDone && f.actT >= c.at * slow) {
        f.hitDone = true;
        if (f.run?.id === '_throw') {
          f.run = null;
          // a bandit throws at you; a companion at whom it's fighting (it used to turn and throw at you too, missing
          // every foe)
          const t = f.id === PLAYER ? null : f.team === 'ally' ? this.fighters[(f as any).tgt ?? -1] : this.player;
          if (t && t.hp > 0) this.faceTo(f, t.pos[0], t.pos[2]);
          const pr = this.shoot(f, { speed: 22, life: 0.9, dmg: c.dmg * 0.8, color: this.kindOf(f)?.color ?? heroOf(this.progress.hero)?.color ?? '#fff', shape: 'dart', radius: 0.45 });
          pr.mult = 1;
        } else {
          const [fx, fz] = this.fwd(f);
          const side = f.team === 'player' || (f as any).comp; // companions hit with your weight (push, launch on the third)
          if (side) {
            f.vel[0] += fx * 3;
            f.vel[2] += fz * 3;
          }
          for (const o of this.inCone(f, MELEE_RANGE, 0.25)) this.hit(f, o, c.dmg, f.combo === 2 ? { knock: 8, heavy: true, dur: 0.55, mult: 1 } : side ? { knock: 2.2, dur: 0.3, mult: 1 } : { mult: 1 });
          // the blade's wind: through the grass, into whatever stands in front (a jar, a crate); the third cuts the ground
          this.impact({ k: 'arc', x: f.pos[0], y: f.pos[1], z: f.pos[2], yaw: f.yaw, r: MELEE_RANGE + 0.4, spread: 1.3, power: f.combo === 2 ? 0.6 : 0.35, el: 'blade', src: 'melee', who: f.id, air: f.combo !== 2 });
          if (f.id === PLAYER) wpnSwing(this, f, f.combo);
          this.addFx({ kind: 'slash', x: f.pos[0] + fx * 1.2, y: f.pos[1] + 1.1, z: f.pos[2] + fz * 1.2, max: 0.18, r: 1.4, color: f.team === 'player' ? '#e8f4ff' : this.kindOf(f)?.color ?? '#fff', yaw: f.yaw });
        }
      }
    }
    if (f.run) {
      const sk = SKILLS[f.run.id];
      f.run.t += dt;
      if (sk?.tick && f.hp > 0) sk.tick(this, f, dt);
    }
    // 挑枪 threw someone up: the nearest of them is the one to follow
    if (f.id === PLAYER && (this as any).lifted) {
      const up = ((this as any).lifted as number[]).map((i) => this.fighters[i]).filter((o) => o.hp > 0).sort((a, b) => this.dist(f, a) - this.dist(f, b));
      (this as any).lifted = null;
      if (up[0]) juggleStart(this, f, up[0]);
    }
    if (f.actDur > 0 && f.actT >= f.actDur && f.act !== 'dead') {
      if (f.run && f.run.id !== '_throw' && SKILLS[f.run.id]?.tick && !SKILLS[f.run.id].parallel && f.act !== 'hit' && f.act !== 'down') return; // the skill ends itself
      f.run = f.run && (f.act === 'hit' || f.act === 'down') ? null : f.run;
      if (f.run?.id === '_throw') f.run = null;
      this.setAct(f, f.grounded ? 'idle' : 'jump', 0, f.grounded ? 'idle' : 'jump');
    }
  }

  private projectiles(dt: number) {
    for (const pr of this.proj) {
      pr.life -= dt;
      pr.age = (pr.age ?? 0) + dt;
      const owner = this.fighters[pr.owner];
      if (!owner) {
        pr.life = 0;
        continue;
      }
      // stuck in the ground: lies there a while, harmless
      if (pr.stuck !== undefined) {
        pr.stuck -= dt;
        if (pr.stuck <= 0) pr.life = 0;
        else pr.life = Math.max(pr.life, 0.01);
        continue;
      }
      // held a beat in the hand (the Rolex comes off the wrist first)
      if ((pr.delay ?? 0) > 0) {
        pr.delay! -= dt;
        const sp = Math.hypot(pr.vel[0], pr.vel[1], pr.vel[2]) || 1;
        pr.pos = [owner.pos[0] + (pr.vel[0] / sp) * 0.6, owner.pos[1] + 1.35, owner.pos[2] + (pr.vel[2] / sp) * 0.6];
        pr.life += dt;
        continue;
      }
      for (let sub = 0; sub < 2 && pr.life > 0; sub++) this.projSub(pr, owner, dt / 2);
      // into a jar or a crate (breakables.ts): it breaks, the shot stops
      if (pr.life > 0 && pr.stuck === undefined && !pr.pierce && (owner.team === 'player' || owner.team === 'ally') && shotBreaks(this, pr.pos[0], pr.pos[1], pr.pos[2], owner.id)) pr.life = 0;
    }
    this.proj = this.proj.filter((p) => p.life > 0);
  }

  /** half a frame of one projectile: move it, then see whom it reached */
  private projSub(pr: Projectile, owner: Fighter, h: number) {
    if (pr.path) {
      // 回旋镖: a loop out to the right, round the target, back on the left; the way home bends to the thrower
      const P = pr.path;
      P.u += h / P.T;
      if (P.u >= 1 || owner.hp <= 0) return void (pr.life = 0);
      const th = P.u * Math.PI * 2;
      const hk = Math.max(0, P.u - 0.5) * 2;
      const px = pr.pos[0], py = pr.pos[1], pz = pr.pos[2];
      pr.pos[0] = P.ox + P.fx * (P.L / 2) * (1 - Math.cos(th)) + P.sx * (P.W / 2) * Math.sin(th) + (owner.pos[0] - P.ox) * hk;
      pr.pos[2] = P.oz + P.fz * (P.L / 2) * (1 - Math.cos(th)) + P.sz * (P.W / 2) * Math.sin(th) + (owner.pos[2] - P.oz) * hk;
      const baseY = P.u < 0.5 ? P.y0 : owner.pos[1] + 1.2;
      pr.pos[1] = baseY + (P.ty - baseY) * Math.sin(P.u * Math.PI);
      pr.vel = [(pr.pos[0] - px) / h, (pr.pos[1] - py) / h, (pr.pos[2] - pz) / h];
      P.back = P.u >= 0.5;
      if (P.u > 0.04 && pr.pos[1] < groundHeight(pr.pos[0], pr.pos[2]) - 0.1) {
        this.vfx('sparkBurst', [...pr.pos], 12, '#e5e7eb', 4, 0.05);
        return void (pr.life = 0);
      }
      if (P.back && P.u > 0.85 && Math.hypot(pr.pos[0] - owner.pos[0], pr.pos[1] - owner.pos[1] - 1.2, pr.pos[2] - owner.pos[2]) < 1) return void (pr.life = 0);
    } else if (pr.shape === 'glyph') {
      // 六字真言: drift out of the fan, then hunt harder and harder
      const t = pr.target !== undefined ? this.fighters[pr.target] : null;
      const age = pr.age ?? 0;
      if (!t || t.hp <= 0) {
        pr.pos[0] += pr.vel[0] * h;
        pr.pos[1] += pr.vel[1] * h;
        pr.pos[2] += pr.vel[2] * h;
        pr.vel = pr.vel.map((v) => v * 0.985) as [number, number, number];
        if (age > 1.1) {
          this.vfx('sparkBurst', [...pr.pos], 6, '#ffe9a8', 2, 0.04);
          pr.life = 0;
        }
        return;
      }
      const tx = t.pos[0], ty = t.pos[1] + 1.15, tz = t.pos[2];
      glyphSteer(pr.pos, pr.vel, tx, ty, tz, age, h);
      if (age > 2.4) return void (pr.life = 0);
      if (Math.hypot(pr.pos[0] - tx, pr.pos[1] - ty, pr.pos[2] - tz) > 0.75) return;
      pr.life = 0;
      if (t.st.invuln > 0 || t.act === 'dodge') return void this.text(t, '闪', '#e5e7eb');
      // the kit's homing shots (talismans, notes, qi, the thrown stone) hit for their own damage and riders
      if ((pr as any).kit) {
        const done = this.hit(owner, t, pr.dmg, { knock: pr.knock ?? 3, dur: pr.hitDur ?? 0.3, ranged: true, heavy: true, mult: pr.mult ?? 1, color: pr.color, fromX: pr.pos[0] - pr.vel[0], fromZ: pr.pos[2] - pr.vel[2], skill: pr.skill });
        if (done && SKILLS[pr.skill]?.projHit) SKILLS[pr.skill].projHit!(this, owner, t, pr);
        this.vfx('sparkBurst', [tx, ty, tz], 14, pr.color, 6, 0.06);
        return;
      }
      const last = pr.glyph === 5;
      const done = last
        ? this.hit(owner, t, 90, { knock: 5, dur: 0.5, breakArmor: true, ranged: true, crit: true, heavy: true, mult: pr.mult, color: '#fbbf24' })
        : this.hit(owner, t, 32, { knock: 1, flinch: true, ranged: true, mult: pr.mult, color: '#ffe9a8' });
      if (last) {
        if (done && t.hp > 0) {
          t.st.silence = Math.max(t.st.silence, 2.2);
          this.addFx({ kind: 'text', x: t.pos[0], y: t.pos[1] + 2.6, z: t.pos[2], max: 1, r: 2, color: '#fbbf24', text: '封印' });
          this.vfx('ring', [t.pos[0], t.pos[1] + 0.05, t.pos[2]], 1.6, '#fbbf24', 0.5, 0.14, 0.4);
        }
        this.vfx('flash', [tx, ty, tz], '#ffd36a', 50, 0.2, 9);
        this.vfx('sparkBurst', [tx, ty, tz], 30, '#ffe9a8', 9, 0.08, 'up', 1.4);
        this.vfx('sound', 'gong');
      } else this.vfx('sparkBurst', [tx, ty, tz], 8, '#ffe9a8', 5, 0.05);
      return;
    } else {
      // homing: a thrown knife curves in on its mark, a Rolex on whoever is near it
      let t: Fighter | null = null;
      if (pr.shape === 'watch') {
        let bd = 12;
        for (const o of this.enemiesOf(owner)) {
          const d = Math.hypot(o.pos[0] - pr.pos[0], o.pos[2] - pr.pos[2]);
          if (d < bd) {
            bd = d;
            t = o;
          }
        }
      } else if (pr.homing && pr.target !== undefined) t = this.fighters[pr.target] ?? null;
      if (pr.homing && t && t.hp > 0) {
        const sp = Math.hypot(pr.vel[0], pr.vel[1], pr.vel[2]);
        let wx = t.pos[0] - pr.pos[0], wy = t.pos[1] + 1.1 - pr.pos[1], wz = t.pos[2] - pr.pos[2];
        const wl = Math.hypot(wx, wy, wz) || 1;
        const k = Math.min(1, pr.shape === 'watch' ? pr.homing * h : (pr.homing * h) / 2);
        let vx = pr.vel[0] / sp + (wx / wl - pr.vel[0] / sp) * k;
        let vy = pr.vel[1] / sp + (wy / wl - pr.vel[1] / sp) * k;
        let vz = pr.vel[2] / sp + (wz / wl - pr.vel[2] / sp) * k;
        const vl = Math.hypot(vx, vy, vz) || 1;
        pr.vel = [(vx / vl) * sp, (vy / vl) * sp, (vz / vl) * sp];
      }
      pr.pos[0] += pr.vel[0] * h;
      pr.pos[1] += pr.vel[1] * h;
      pr.pos[2] += pr.vel[2] * h;
      // into the ground: a dart or a knife sticks there a while; a watch just drops
      const gy = groundHeight(pr.pos[0], pr.pos[2]);
      if (pr.pos[1] < gy + 0.02) {
        if (pr.shape === 'watch') return void (pr.life = 0);
        pr.pos[1] = Math.max(pr.pos[1], gy - 0.25);
        pr.stuck = pr.noStop ? 1.0 : 2.5;
        this.vfx('dustPuff', [pr.pos[0], gy + 0.05, pr.pos[2]], 2, 0.1, 0.8, 0.25);
        return;
      }
    }
    // whom it reached
    const rad = pr.path ? 0.9 : pr.shape === 'watch' ? 0.85 : 0.55;
    const P = pr.path;
    const seen = P ? (P.back ? ((pr as any).hitB ??= []) : pr.hit) : pr.hit;
    for (const o of this.enemiesOf(owner)) {
      if (seen.includes(o.id)) continue;
      if (Math.hypot(o.pos[0] - pr.pos[0], o.pos[2] - pr.pos[2]) > rad + 0.2 + bodyR(o)) continue;
      if (pr.pos[1] < o.pos[1] - 0.2 || pr.pos[1] > o.pos[1] + bodyH(o)) continue;
      if (o.act === 'burrow') continue;
      seen.push(o.id);
      if (o.st.invuln > 0) {
        // through the roll: flies on
        this.text(o, '闪', '#e5e7eb');
        continue;
      }
      const opts: HitOpts = {
        color: pr.color,
        fromX: pr.pos[0] - pr.vel[0],
        fromZ: pr.pos[2] - pr.vel[2],
        mult: pr.mult ?? 1,
        ranged: true,
        knock: pr.knock ?? 1.2,
        dur: pr.hitDur ?? 0.22,
        heavy: pr.shape !== 'dart' && pr.shape !== 'knife',
        crit: pr.shape === 'watch',
      };
      if ((pr as any).wpn) opts.noProc = true;
      opts.skill = pr.skill;
      if (pr.noStop) opts.stagger = false;
      else if (pr.onHit !== 'stagger' && (pr.shape === 'dart' || pr.shape === 'knife')) opts.flinch = true;
      if (pr.noStop || opts.flinch) opts.knock = pr.noStop ? 0 : opts.knock;
      const done = this.hit(owner, o, pr.dmg, opts);
      if (done && pr.root && o.hp > 0) {
        o.st.root = Math.max(o.st.root, pr.root);
        this.vfx('ring', [o.pos[0], o.pos[1] + 0.05, o.pos[2]], 1.3, '#5eead4', 0.5, 0.12, 0.4);
        this.addFx({ kind: 'text', x: o.pos[0], y: o.pos[1] + 2.4, z: o.pos[2], max: 0.9, r: 2, color: '#5eead4', text: '定身' });
      }
      if (done && pr.shape === 'watch') {
        this.vfx('sparkBurst', [...pr.pos], 18, '#ffd36a', 3, 0.06, 'up', 0.7);
        this.addFx({ kind: 'text', x: o.pos[0], y: o.pos[1] + 2.6, z: o.pos[2], max: 0.9, r: 2, color: '#ffd36a', text: 'Rolex!' });
      }
      if (done && SKILLS[pr.skill]?.projHit) SKILLS[pr.skill].projHit!(this, owner, o, pr);
      if (!pr.pierce && !P) return void (pr.life = 0);
    }
  }

  private zoneStep(dt: number) {
    for (const z of this.zones) {
      z.t -= dt;
      z.age += dt;
      const sk = SKILLS[z.skill];
      const owner = this.fighters[z.owner];
      // a fallen caster's zones do nothing (a heal zone used to bring the dead back to life without a respawn)
      if (sk?.zoneTick && owner && owner.hp > 0) sk.zoneTick(this, owner, z, dt);
    }
    this.zones = this.zones.filter((z) => z.t > 0);
  }

  /** for the HUD */
  xpNeed() {
    return xpFor(this.progress.level);
  }
}

/** 六字真言's homing (the old game's glyphSteer, on plain numbers): drift out of the fan, then hunt harder and harder */
export function glyphSteer(pos: number[], vel: number[], tx: number, ty: number, tz: number, age: number, dt: number) {
  let wx = tx - pos[0], wy = ty - pos[1], wz = tz - pos[2];
  const d = Math.hypot(wx, wy, wz);
  if (age > 0.18 && d > 1e-3) {
    const speed = Math.min(26, 11 + (age - 0.18) * 34);
    wx *= speed / d;
    wy *= speed / d;
    wz *= speed / d;
    const k = 1 - Math.exp(-dt * (4 + age * 10));
    vel[0] += (wx - vel[0]) * k;
    vel[1] += (wy - vel[1]) * k;
    vel[2] += (wz - vel[2]) * k;
  } else {
    const k = Math.exp(-dt * 2.5);
    vel[0] *= k;
    vel[1] *= k;
    vel[2] *= k;
  }
  pos[0] += vel[0] * dt;
  pos[1] += vel[1] * dt;
  pos[2] += vel[2] * dt;
}

/** turn angle a toward b by at most step */
export function turn(a: number, b: number, step: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-step, Math.min(step, d));
}

// (test hook, 穿模 audit) would a body standing at (x, z) on the ground be pushed by anything solid?
(globalThis as any).__T2_SOLID = (x: number, z: number) => {
  const y = groundHeight(x, z);
  const p: [number, number, number] = [x, y + 0.05, z];
  pushOutOfTrees(p);
  pushOutOfRocks(p);
  pushOutOfBuildings(p);
  pushOutOfBreakables(p);
  return Math.hypot(p[0] - x, p[2] - z) > 0.05 || buildingFloor(x, z, y + 0.05) > y + 0.3;
};
