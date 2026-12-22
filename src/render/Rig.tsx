// One fighter's body: the model (Tripo + Mixamo rig), its clips, the clip for what the sim says it's doing.
// Every model shares the Mixamo skeleton, so a model without moves of its own borrows another's.
import { sailing, saddleH } from '../game/mounts';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { photo } from './photo';
import { capTextures, texCap } from './texcap';
import { strongGpu } from './gfx';
import { GLTFLoader, SkeletonUtils, MeshoptDecoder } from 'three-stdlib';
import type { Fighter } from '../game/types';
import { giantOf, giantOpen, giantPhase } from '../game/giants';
import { giantPose, GIANT_CLIPS, GIANT_SOURCES } from './giantMotion';
import { GARMENTS, outfitBody, shown, wornKey, type Slot } from '../game/wardrobe';
import { prepare, upload } from './boot';
import { blur, fetchBytes, freeTextures, HI_TIER, kick, near, sharpen, STREAM } from './stream';
import { TQ_DYE } from './characterShading';
import { dressBody, keepRest, stepOutfit } from './outfit';
TQ_DYE.a.value = new THREE.Color('#ffffff');
TQ_DYE.b.value = new THREE.Color('#000000');
import { KIT_FLY } from '../game/kit';
import type { Sim } from '../game/sim';
import { heroWeapons, weaponsFor } from './weapons';
import { dressWeapon, forgedKey } from './forgedLook';
import { sigFlare, sigHalo, sigOf, signHeld } from './weaponLook';
import { buildUmbrella, type Umbrella } from './umbrella';
import { applyGlidePose, collectLimbs, fistCentre, type Limbs } from './climbPose';
import { applyCharacterShading } from './characterShading';
import { SPEAKER_H } from './Calls';

/** Tripo's rigged townsfolk (npc-*.glb): they face +x, and carry their own idle and walk (nothing to fight with) */
const isTownsfolk = (m: string) => m.startsWith('npc-');
/** Tripo bodies for everyone who fights and isn't one of the seven houses (owner: only the houses wear the houses'
 *  looks): each fights the way a house does, borrowing that house's clips, plan and weapons; they face +x too */
export const BODY_AS: Record<string, string> = {
  'foe-bandit.glb': 'berserker.glb', 'boss-leibiao.glb': 'berserker.glb', 'giant-leibiao.glb': 'berserker.glb', 'giant-tongren.glb': 'guard.glb', 'giant-qianji.glb': 'guard.glb', 'ally-gongshu.glb': 'trader.glb', 'foe-jia-yang.glb': 'guard.glb', 'foe-jia-yin.glb': 'guard.glb', 'boss-kuhan.glb': 'monk.glb', 'boss-jianhun.glb': 'shadowblade.glb', 'giant-tianmo.glb': 'berserker.glb', 'giant-jiao.glb': 'berserker.glb', 'comp-shimeng.glb': 'berserker.glb',
  'foe-thief.glb': 'ranger.glb', 'comp-feiyan.glb': 'ranger.glb',
  'foe-monk.glb': 'monk.glb', 'comp-liaochen.glb': 'monk.glb',
  'foe-assassin.glb': 'shadowblade.glb', 'boss-wumian.glb': 'shadowblade.glb', 'comp-mohan.glb': 'shadowblade.glb', 'ally-militia.glb': 'shadowblade.glb',
  'foe-merchant.glb': 'trader.glb',
  'foe-taoist.glb': 'dixian.glb', 'boss-xuanyin.glb': 'dixian.glb',
  // the added houses' heroes
  'hero-jianke.glb': 'emperor.glb', 'hero-fushi.glb': 'emperor.glb',
  'hero-qiangwang.glb': 'berserker.glb', 'hero-shuangdao.glb': 'berserker.glb',
  'hero-quanshi.glb': 'monk.glb', 'hero-qinshi.glb': 'monk.glb', 'hero-qizong.glb': 'monk.glb',
  'hero-yushou.glb': 'dixian.glb',
  'hero-duzong.glb': 'ranger.glb', 'hero-gongshou.glb': 'ranger.glb',
  'hero-jiguan.glb': 'trader.glb',
  // 四方's outlaws and lords: the added houses' bodies' clips (bow, spear, poison, twin sabres)
  'foe-langzhang.glb': 'ranger.glb', 'boss-helian.glb': 'ranger.glb',
  'foe-mafei.glb': 'berserker.glb', 'boss-tuoba.glb': 'berserker.glb',
  'foe-gutu.glb': 'ranger.glb', 'boss-gumu.glb': 'ranger.glb',
  'foe-haikou.glb': 'berserker.glb', 'boss-jingwang.glb': 'berserker.glb',
};
// the 散人's outfits (wardrobe.ts): each a body of its own that moves, fights and holds weapons as the 散人 does
for (const g of GARMENTS) if (g.body) BODY_AS[g.body] = 'wanderer_m.glb';
/** the body a fighter shows: the player's 散人 wears his outfit's */
const bodyOf = (sim: Sim, f: Fighter) => (f.id === sim.player.id && f.model === 'wanderer_m.glb' ? outfitBody(sim.progress) ?? f.model : f.model);
/** bodies sculpted with their own weapon in hand: no house weapons on top */
/** bodies whose painted metal reads too dark in the world (no reflections to light it): less metal, more colour */
const LOOK_TUNE: Record<string, { metal: number; bright: number; rough?: number; glow?: [string, number] }> = {
  'giant-tongren.glb': { metal: 0.25, bright: 1.7, rough: 0.7 },
  'giant-qianji.glb': { metal: 0.3, bright: 1.5, rough: 0.6 },
  'boss-kuhan.glb': { metal: 0.12, bright: 1.35, rough: 0.66 },
  // 剑冢守灵: a ghost in old armour, lit cold blue from inside
  'boss-jianhun.glb': { metal: 0.3, bright: 1.25, glow: ['#5ec8ff', 0.35] },
};
const OWN_WEAPON = new Set(['giant-qianji.glb', 'foe-jia-yang.glb', 'foe-jia-yin.glb', 'giant-leibiao.glb', 'giant-tongren.glb', 'boss-jianhun.glb', 'giant-tianmo.glb', 'giant-jiao.glb']); // 铜人 fights with its bronze fists
// a borrowed house clip carries the house's own facing, so these bodies play only borrowed clips and need no turn
const facesX = (m: string) => isTownsfolk(m);
const TOWN_PLAN: Record<string, Spec> = { idle: { match: ['idle'], loop: true }, run: { match: ['walk'], loop: true } };

const BASE = import.meta.env.BASE_URL + 'models/';
/** every Mixamo body can swim: those without a swim clip of their own borrow this one's (only that clip) */
const SWIM_SRC = 'shadowblade.glb';
/** the player's blade, base and tip, for the ribbon trail (set when his model is in) */
export const swordSockets: { base: THREE.Object3D | null; tip: THREE.Object3D | null } = { base: null, tip: null };
const TARGET_H = 1.8;
const FPS = 24;
/** models whose own clips are few: fighting moves come from these */
const CLIP_SOURCE: Record<string, string[]> = {
  'wanderer_m.glb': ['shadowblade.glb', 'monk.glb'], // the monk fills in the cheers, claps and stamps the 散人 borrows
  'trader.glb': ['berserker.glb'],
  'dixian.glb': ['berserker.glb'],
  'emperor.glb': ['berserker.glb'],
  'guard.glb': ['emperor.glb', 'berserker.glb'],
};

interface Spec {
  match: string[];
  start?: number;
  end?: number;
  loop?: boolean;
  fit?: boolean; // stretch to the act's duration
  speed?: number;
}
const PLAN: Record<string, Spec> = {
  idle: { match: ['standing_relax', 'idle', 'wait'], loop: true },
  run: { match: ['run'], loop: true },
  jump: { match: ['jump'], start: 0.0, end: 0.2 },
  dodge: { match: ['dive', 'flip'], start: 0.36, end: 0.92, fit: true },
  attack_1: { match: ['box_01', 'slash'], start: 0.1, end: 0.48, fit: true },
  attack_2: { match: ['box_03', 'box_02', 'slash'], start: 0.12, end: 0.47, fit: true },
  attack_3: { match: ['slash', 'chop'], start: 0.25, end: 0.52, fit: true },
  throw: { match: ['pitch_baseball', 'shoot', 'box_01'], start: 0.3, end: 0.56, fit: true },
  hit: { match: ['hit_to_body_01', 'hit_to_side', 'hit_to_body_02'], start: 0, end: 0.75, fit: true },
  down: { match: ['hit_to_stomach', 'fall'], start: 0, end: 0.6, fit: true },
  dead: { match: ['defeat_02', 'fall', 'defeat_03'], start: 0.2, end: 0.9 },
  skill_slash: { match: ['slash', 'chop'], start: 0.2, end: 0.55, fit: true },
  skill_spin: { match: ['box_03', 'box_02', 'slash'], start: 0.15, end: 0.45, loop: true, speed: 1.8 },
  skill_dash: { match: ['run'], loop: true, speed: 2 },
  skill_throw: { match: ['pitch_baseball', 'shoot', 'box_01'], start: 0.3, end: 0.56, fit: true },
  skill_flip: { match: ['flip', 'dive'], start: 0.3, end: 0.75, fit: true },
  skill_palm: { match: ['cast_a_spell', 'box_02', 'box_01'], start: 0.3, end: 0.7, fit: true },
  skill_stomp: { match: ['angry_01', 'angry_03', 'agree'], start: 0.4, end: 0.8, fit: true },
  skill_spell: { match: ['cast_a_spell', 'cheer', 'agree'], start: 0.2, end: 0.8, loop: true, speed: 0.8 },
  skill_point: { match: ['angry_02', 'cast_a_spell', 'box_01'], start: 0.4, end: 0.85, fit: true },
  skill_raise: { match: ['cheer', 'agree', 'cast_a_spell'], start: 0, end: 0.6, fit: true },
  glide: { match: ['jump', 'fall'], start: 0.15, end: 0.25, loop: true, speed: 0.3 },
  // in deep water (sim f.swim): a breaststroke, the body flat (the clip lies it down itself); bodies without one borrow
  // shadowblade's (SWIM_SRC)
  swim: { match: ['swim'], loop: true },
  // ---- each move with the clip 天阙 1 gave it (its CharacterRig3D plans), whoever borrows it
  kr_cleave: { match: ['slash', 'chop'], start: 0.25, end: 0.52, fit: true },
  kr_spin: { match: ['box_03', 'box_02', 'slash'], start: 0.15, end: 0.45, loop: true, speed: 1.6 },
  kr_charge: { match: ['run'], loop: true, speed: 1.9 },
  kr_roar: { match: ['angry_01', 'angry_03', 'cheer'], start: 0.52, end: 0.82, fit: true },
  kr_ult_air: { match: ['jump', 'flip'], start: 0.0, end: 0.17, speed: 0.35 },
  kr_ult_slam: { match: ['slash', 'chop'], start: 0.27, end: 0.56 },
  aq_boomerang: { match: ['slash', 'chop'], start: 0.22, end: 0.42, fit: true },
  aq_pin: { match: ['pitch_baseball', 'chop', 'box_01'], start: 0.3, end: 0.54, fit: true },
  aq_flip: { match: ['flip', 'jump', 'dive'], start: 0.0, end: 0.3, fit: true },
  aq_aim: { match: ['angry_02', 'agree', 'shoot'], start: 0.0, end: 0.3, speed: 0.6 },
  aq_shot: { match: ['shoot', 'pitch_baseball', 'box_01'], start: 0.3, end: 0.56, fit: true },
  aq_rain: { match: ['box_01', 'box_03', 'pitch_baseball'], start: 0.08, end: 0.32, loop: true, speed: 2.2 },
  fy_palm: { match: ['cast_a_spell', 'box_02'], start: 0.3, end: 0.72, fit: true },
  fy_zen: { match: ['angry_01', 'angry_03'], start: 0.42, end: 0.8, fit: true },
  fy_chant: { match: ['clap', 'bow', 'agree'], start: 0.08, end: 0.85, fit: true },
  fy_bell: { match: ['angry_01', 'angry_03'], start: 0.3, end: 0.68, fit: true },
  fy_ult: { match: ['sit', 'clap', 'standing_relax'], start: 0.3, end: 0.75, loop: true, speed: 0.3 },
  yr_step: { match: ['slash', 'chop'], start: 0.28, end: 0.5, fit: true },
  yr_knives: { match: ['pitch_baseball', 'shoot'], start: 0.3, end: 0.56, fit: true },
  yr_chain: { match: ['cast_a_spell', 'agree'], start: 0.25, end: 0.6, fit: true },
  yr_ult: { match: ['slash', 'chop'], start: 0.25, end: 0.5, loop: true, speed: 2.2 },
  tz_edict: { match: ['angry_02', 'cast_a_spell'], start: 0.42, end: 0.88, fit: true },
  tz_guard: { match: ['cheer', 'agree'], start: 0.0, end: 0.6, fit: true },
  tz_seal: { match: ['angry_03', 'angry_01'], start: 0.3, end: 0.8, fit: true },
  tz_cage: { match: ['slash', 'chop'], start: 0.22, end: 0.56, fit: true },
  tz_dragon: { match: ['angry_01', 'cheer'], start: 0.3, end: 0.78, fit: true },
  jy_throw: { match: ['box_02', 'box_03', 'pitch_baseball', 'angry_02'], start: 0.12, end: 0.47, fit: true },
  jy_cash: { match: ['angry_01', 'agree'], start: 0.52, end: 0.82, fit: true },
  jy_point: { match: ['angry_02', 'angry_01'], start: 0.4, end: 0.85, fit: true },
  dx_breeze: { match: ['cheer', 'agree'], start: 0.0, end: 0.5, fit: true },
  dx_drain: { match: ['agree', 'cast_a_spell'], start: 0.0, end: 0.6, fit: true },
  dx_spring: { match: ['angry_03', 'angry_01'], start: 0.3, end: 0.8, fit: true },
  dx_fold: { match: ['run'], loop: true, speed: 1.8 },
  dx_ult: { match: ['cheer', 'agree'], start: 0.0, end: 0.6, fit: true },
  burrow: { match: ['sit', 'jump_down', 'dive'], start: 0.3, end: 0.5, loop: true, speed: 0.2 },
};

/** each house fights its own way (the old game's per-hero clip choices) */
const PLAN_BY_MODEL: Record<string, Record<string, Spec>> = {
  'ranger.glb': {
    attack_1: { match: ['box_01', 'throw', 'punch'], start: 0.08, end: 0.32, fit: true },
    attack_2: { match: ['box_03', 'box_02', 'throw'], start: 0.12, end: 0.4, fit: true },
    attack_3: { match: ['pitch_baseball', 'throw', 'slash'], start: 0.3, end: 0.54, fit: true },
    dodge: { match: ['roll', 'dodge', 'dive', 'flip'], start: 0.36, end: 0.92, fit: true },
  },
  'monk.glb': {
    attack_1: { match: ['box_01', 'punch'], start: 0.1, end: 0.48, fit: true },
    attack_2: { match: ['box_03', 'box_02', 'punch'], start: 0.12, end: 0.47, fit: true },
    attack_3: { match: ['cast_a_spell', 'box_02'], start: 0.28, end: 0.68, fit: true },
    skill_palm: { match: ['cast_a_spell', 'box_02'], start: 0.3, end: 0.72, fit: true },
    skill_spell: { match: ['clap', 'bow', 'agree'], start: 0.08, end: 0.85, loop: true, speed: 0.8 },
  },
  'shadowblade.glb': {
    attack_1: { match: ['box_01', 'slash'], start: 0.08, end: 0.4, fit: true },
    attack_2: { match: ['box_03', 'box_02', 'slash'], start: 0.12, end: 0.42, fit: true },
    attack_3: { match: ['slash', 'chop'], start: 0.25, end: 0.52, fit: true },
    burrow: { match: ['jump_down', 'dive'], start: 0.0, end: 0.35, loop: true, speed: 0.3 },
  },
  'emperor.glb': {
    skill_point: { match: ['angry_02'], start: 0.42, end: 0.88, fit: true },
    skill_raise: { match: ['cheer'], start: 0.0, end: 0.6, fit: true },
    skill_stomp: { match: ['angry_03'], start: 0.3, end: 0.8, fit: true },
  },
  'dixian.glb': {
    idle: { match: ['standing_relax', 'idle'], loop: true, speed: 0.7 },
    skill_spell: { match: ['cheer'], start: 0.0, end: 0.5, loop: true, speed: 0.7 },
    skill_stomp: { match: ['angry_03'], start: 0.3, end: 0.8, fit: true },
  },
};
const planOf = (model: string): Record<string, Spec> => {
  if (isTownsfolk(model)) return TOWN_PLAN;
  const as = BODY_AS[model] ?? model;
  return { ...PLAN, ...(PLAN_BY_MODEL[as] ?? (as === 'wanderer_m.glb' ? PLAN_BY_MODEL['shadowblade.glb'] : {})) };
};

/** flips and spins turn about the hips, not the feet */
const PIVOT = 0.95;
const loader = new GLTFLoader();
loader.setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? (MeshoptDecoder as any)() : MeshoptDecoder);
interface Loaded {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
  scale: number;
  floor: number;
}
/** is a body (a sphere round its middle) in the camera's view; the frustum is worked out once a frame */
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sp = new THREE.Sphere();
let _frT = -1;
function inView(cam: THREE.Camera, pos: number[], r: number, t: number) {
  if (_frT !== t) {
    _frT = t;
    _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    _fr.setFromProjectionMatrix(_pm);
  }
  _sp.center.set(pos[0], pos[1] + r * 0.5, pos[2]);
  _sp.radius = r;
  return _fr.intersectsSphere(_sp);
}
const cache = new Map<string, Promise<Loaded>>();
/** the 散人's first clips (tools/lite/coreanim.mjs) */
const CORE_CLIPS = 'core-wanderer.glb';
/** one try at a body file (a slow or broken line to GitHub Pages from China drops some of them) */
function loadOnce(url: string, file: string, prio: () => number): Promise<Loaded> {
  return fetchBytes(url, prio).then((buf) => new Promise<Loaded>((res, rej) =>
    loader.parse(
      buf,
      '',
      (g) => {
        g.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(g.scene);
        const h = Math.max(0.1, box.max.y - box.min.y);
        const scale = (SPEAKER_H[file] ?? TARGET_H) / h;
        g.scene.traverse((o: any) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.frustumCulled = false;
          }
        });
        // (video memory) textures down to what the quality level allows: the player's own kinds of body keep more
        capTextures(g.scene, texCap(/^(hero-|wanderer|berserker|ranger|monk|shadowblade|emperor|trader|dixian)/.test(file) ? 'me' : 'body'));
        res({ scene: g.scene, clips: g.animations ?? [], scale, floor: -box.min.y * scale });
      },
      rej,
    ),
  ));
}
const missing = (e: any) => e?.response?.status === 404;
/** a body file in one of three cuts (render/stream.ts, tools/lite): 'lo' the light copy shown first, 'hi' the full
 *  file (its textures are swapped onto the light copy when you're close), 'anim' its clips alone. Downloads wait their
 *  turn in the stream queue, nearest first; a failed one is tried again (2, 5, 10, 20 s apart), a missing light copy
 *  falls back to the full file; a file that still fails is dropped from the cache so the next body that wants it tries
 *  afresh (it used to stay a capsule for the whole session) */
type Tier = 'lo' | 'hi' | 'anim';
function loadModel(file: string, tier: Tier = 'hi', prio: () => number = () => 0): Promise<Loaded> {
  const key = tier + ':' + file;
  let p = cache.get(key);
  if (!p) {
    // 'hi' is the light body with its textures at 1024 (mid/), a fifth of the full file; the full one if there's none
    // (on a graphics card of its own 'hi' is the full file itself: its shape and its textures)
    const url = BASE + (tier === 'hi' ? (strongGpu() ? '' : 'mid/') : tier + '/') + file;
    p = (async () => {
      const waits = [2000, 5000, 10000, 20000];
      for (let k = 0; ; k++) {
        try {
          return await loadOnce(url, file, tier === 'hi' ? () => prio() + HI_TIER : prio);
        } catch (e) {
          if (missing(e)) {
            if (tier === 'anim') return { scene: new THREE.Group(), clips: [], scale: 1, floor: 0 }; // a file with no clips
            if (tier === 'lo') return loadModel(file, 'hi', prio);
            if (tier === 'hi' && url.includes('/mid/')) return loadOnce(BASE + file, file, () => prio() + HI_TIER);
          }
          if (k >= waits.length) throw e;
          console.warn('[tq2] model retry', file, k + 1);
          await new Promise((r) => setTimeout(r, waits[k]));
        }
      }
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}
/** how many bodies wear a file's full textures (freed when none do) */
const sharpUsers = new Map<string, number>();
function useSharp(file: string, by: number) {
  const n = (sharpUsers.get(file) ?? 0) + by;
  sharpUsers.set(file, n);
  if (n > 0) return;
  // nobody near wears them: free them in half a minute unless someone comes back
  setTimeout(() => {
    if ((sharpUsers.get(file) ?? 0) > 0) return;
    const p = cache.get('hi:' + file);
    if (!p) return;
    cache.delete('hi:' + file);
    p.then((m) => freeTextures(m.scene)).catch(() => {});
  }, 30000);
}

/** hips keep their height but not their travel: the sim moves the body */
function noRootMotion(c: THREE.AnimationClip) {
  const out = c.clone();
  for (const t of out.tracks) {
    const n = t.name.toLowerCase();
    if (!n.endsWith('.position')) continue;
    if (!n.includes('hips')) continue;
    const v = t.values;
    for (let i = 0; i < v.length; i += 3) {
      v[i] = v[0];
      v[i + 2] = v[2];
    }
  }
  out.tracks = out.tracks.filter((t) => !t.name.toLowerCase().endsWith('.position') || t.name.toLowerCase().includes('hips'));
  return out;
}

const CLIPS = new Map<string, ReturnType<typeof buildClips>>();
function buildClips(raw: THREE.AnimationClip[], plan: Record<string, Spec> = PLAN) {
  const clean = raw.map(noRootMotion);
  const out: Record<string, { clip: THREE.AnimationClip; spec: Spec }> = {};
  for (const [key, spec] of Object.entries(plan)) {
    let src: THREE.AnimationClip | undefined;
    for (const m of spec.match) {
      src = clean.find((c) => c.name.toLowerCase().replace(/\.\d+$/, '') === m) ?? clean.find((c) => c.name.toLowerCase().includes(m));
      if (src) break;
    }
    if (!src) continue;
    let clip = src;
    if (spec.start !== undefined && spec.end !== undefined) {
      const n = Math.round(src.duration * FPS);
      const a = Math.floor(spec.start * n);
      const b = Math.max(a + 2, Math.ceil(spec.end * n));
      clip = THREE.AnimationUtils.subclip(src, key, a, b, FPS);
    }
    out[key] = { clip, spec };
  }
  return out;
}

export function Rig({ sim, id }: { sim: Sim; id: number }) {
  const f = sim.fighters[id];
  const group = useRef<THREE.Group>(null);
  const [model, setModel] = useState<{ obj: THREE.Object3D; clips: ReturnType<typeof buildClips>; scale: number; floor: number } | null>(null);
  // the body file shown (changes when the 散人 changes his outfit)
  const [file, setFile] = useState(() => bodyOf(sim, f));
  // (speed, memory) a body on the bench (a pool's man, a ghost slot, a story's foe not yet called) loads its model the
  // first time it's called up, not at the start: most of them are never seen in a session
  const [wanted, setWanted] = useState(() => !(f as any).benched);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    let later: ReturnType<typeof setTimeout> | undefined;
    const humanGiant = !!giantOf(f) && giantOf(f)!.look !== 'beast';
    const base = BODY_AS[file] ? [...(BODY_AS[file] === 'wanderer_m.glb' ? [] : [BODY_AS[file]]), ...(CLIP_SOURCE[BODY_AS[file]] ?? [])] : CLIP_SOURCE[file] ?? [];
    // a giant borrows from the whole house library (slams, pounds, roars, throws, leaps: giantMotion.ts)
    const extra = [...new Set([...base, ...(humanGiant ? GIANT_SOURCES : [])])].filter((x) => x !== file);
    const town = isTownsfolk(file);
    // the body itself must come; the borrowed clip files are a bonus (one that never arrives no longer leaves the body a
    // capsule: it stands in with the clips it has)
    // nearest first (render/stream.ts); your own body before anything else
    const prio = () => (f.id === sim.player.id ? -1 : near(f.pos[0], f.pos[2]));
    const opt = (x: string) => loadModel(x, 'anim', prio).catch(() => null);
    // the body and every clip file it borrows are waited for (they download side by side, yours first); only the swim
    // clip gets a second and a half after them, else the body comes on without it
    // (a slow line) the 散人: his body and a small file of first clips are enough to stand in; the rest of his clips are
    // put on when they come (the second pass below), instead of over a megabyte before he's seen at all
    const quick = f.id === sim.player.id && extra.includes('shadowblade.glb') && !cache.has('anim:shadowblade.glb') ? loadModel(CORE_CLIPS, 'anim', prio).catch(() => null) : null;
    let first: THREE.Object3D | null = null, shown: Promise<unknown> = Promise.resolve();
    // (his other clip files wait behind the quick ones, still ahead of everyone else's)
    const clipFiles = quick ? extra.map((x) => quick.then(() => opt(x))) : extra.map(opt);
    const body = loadModel(file, 'lo', prio);
    const grace = Promise.all([body, ...clipFiles]).then(() => new Promise<null>((r) => setTimeout(() => r(null), 1500)));
    const put = ([m, ...rest]: (Loaded | null)[], early = false) => {
        if (!alive || !m) return;
        if (first && !early) {
          // the same body, now with all its clips
          const all = (rest.slice(0, extra.length).filter(Boolean) as Loaded[]).flatMap((x) => x.clips);
          const seen = new Set<string>(), raw = all.filter((c) => !seen.has(c.name) && !!seen.add(c.name));
          const clips = buildClips(raw, planOf(file)), obj = first;
          if (clips.idle) void shown.then(() => alive && setModel((was) => (was && was.obj === obj ? { ...was, clips } : was)));
          return;
        }
        // the page starts these beside its scripts next time (index.html)
        if (f.id === sim.player.id)
          try {
            localStorage.setItem('tq2_boot', JSON.stringify(['lo/' + file, ...(extra.includes('shadowblade.glb') ? ['anim/' + CORE_CLIPS] : extra.map((x) => 'anim/' + x))]));
          } catch {}
        const swimSrc = rest.pop() as Loaded | null;
        const got = rest as (Loaded | null)[];
        const more = got.filter((x): x is Loaded => !!x);
        const gotNames = extra.filter((_, k) => !!got[k]);
        const obj = SkeletonUtils.clone(m.scene);
        keepRest(obj); // for fitting worn pieces in the rest stance (outfit.ts)
        // own clips first, borrowed ones fill the gaps
        const own = BODY_AS[file] ? [] : m.clips;
        const raw = [...own, ...more.flatMap((x) => x.clips.filter((c) => !own.some((o) => o.name === c.name)))];
        if (swimSrc && !raw.some((c) => /^swim/i.test(c.name))) raw.push(...swimSrc.clips.filter((c) => /^swim/i.test(c.name)));
        // each body holds its own weapon(s) (the old game's builders), in the Mixamo hand frame
        const bones: Record<string, THREE.Object3D> = {};
        obj.traverse((o) => {
          const n = o.name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '');
          if ((o as any).isBone && !bones[n]) bones[n] = o;
        });
        const glow = new THREE.Color(f.team === 'player' ? '#ff3b1f' : '#7dd3fc');
        const w: ReturnType<typeof heroWeapons> & {} = heroWeapons(file) ?? weaponsFor(BODY_AS[file] ?? file, glow);
        if ((f as any).folk !== undefined) w.right = w.left = w.staff = undefined as any; // villagers go unarmed
        if (OWN_WEAPON.has(file)) w.right = w.left = w.staff = undefined as any; // the body holds its own (雷彪's bone club)
        const held: THREE.Object3D[] = [];
        if (w.right && bones.righthand) {
          w.right.rotation.set(0, 0, w.reverse ? -Math.PI / 2 : Math.PI / 2);
          w.right.position.set(0, 0.075, 0.025);
          bones.righthand.add(w.right);
          w.right.userData.hand = 'right'; // forgedLook.ts swaps a forged weapon's model in here
          held.push(w.right);
        }
        if (w.left && bones.lefthand) {
          w.left.rotation.set(Math.PI, 0, w.reverse ? Math.PI / 2 : -Math.PI / 2);
          w.left.position.set(0, 0.075, 0.025);
          bones.lefthand.add(w.left);
          w.left.userData.hand = 'left';
          held.push(w.left);
        }
        if (w.staff && bones.righthand) {
          w.staff.rotation.set(Math.PI, 0, 0);
          w.staff.position.set(0, 0.36, 0.02);
          bones.righthand.add(w.staff);
          held.push(w.staff);
        }
        // a guqin across the back
        if (w.back && (bones.spine2 || bones.spine1)) {
          w.back.rotation.set(0, 0, Math.PI * 0.3);
          w.back.position.set(0, 0.05, -0.2);
          (bones.spine2 ?? bones.spine1).add(w.back);
          held.push(w.back);
        }
        if (f.team === 'player') {
          swordSockets.base = w.base;
          swordSockets.tip = w.tip;
        }
        (obj as any).userData.held = held;
        // the steel glows in the house's colour (weaponLook.ts); Tripo weapons arrive later, so it's tried again
        const sig = sigOf(BODY_AS[file] ?? file);
        signHeld(held, sig);
        for (const ms of [800, 3000, 8000, 20000]) setTimeout(() => alive && signHeld(held, sig), ms);
        for (const h of held) h.traverse((o) => (o.userData.weapon = true));
        // the old game's character look: a soft fill from the viewer (faces never black), a coloured rim
        obj.traverse((o: any) => {
          if (!o.isMesh || !(o.material as any)?.isMeshStandardMaterial || o.userData.weapon) return;
          const mat = (o.material as THREE.MeshStandardMaterial).clone();
          mat.emissive = new THREE.Color('#000000');
          const tint = giantOf(f)?.tint;
          if (tint) mat.color.multiply(new THREE.Color(tint));
          const tune = LOOK_TUNE[file];
          if (tune) {
            mat.metalness = tune.metal;
            mat.color.multiplyScalar(tune.bright);
            mat.roughness = Math.min(mat.roughness, tune.rough ?? 1);
          }
          if (tune?.glow) {
            mat.emissive = new THREE.Color(tune.glow[0]);
            mat.emissiveIntensity = tune.glow[1];
          }
          applyCharacterShading(mat, f.team === 'player', (BODY_AS[file] ?? file) === 'monk.glb');
          o.material = mat;
          ((obj as any).userData.mats ||= []).push(mat);
        });
        ((globalThis as any).__T2_OBJ ??= {})[f.id] = obj; // headless tests read bone positions
        // (speed) a body's clips are the same for every body of its file: built once and shared (every bandit used to clone
        // and cut its whole clip library again as it came into view: a second of the main thread when a den woke)
        const ck = `${early ? 'early|' : ''}${file}|${gotNames.join(',')}|${humanGiant ? 'g' : ''}|${swimSrc ? 's' : ''}`;
        let clips = CLIPS.get(ck);
        if (!clips) CLIPS.set(ck, (clips = buildClips(raw, humanGiant ? { ...planOf(file), ...(GIANT_CLIPS as Record<string, Spec>) } : planOf(file))));
        // (hitches) textures up and shaders built before it's shown: a new body (an outfit, a den waking) used to do
        // both inside the frame that first drew it
        // a borrowed clip file that never came leaves the body without its stance: fetch it all again in 10 s
        if (!early && !clips!.idle && extra.length) later = setTimeout(() => alive && setTries((n) => n + 1), 10000);
        ((globalThis as any).__T2_CLIPS ??= {})[f.id] = Object.keys(clips!).length;
        const ready = { obj, clips: clips!, scale: m.scale, floor: m.floor };
        if (early) first = obj;
        shown = prepare(obj).then(() => alive && setModel(ready));
    };
    const everything = () => Promise.all([body, ...clipFiles, town ? Promise.resolve(null) : Promise.race([opt(SWIM_SRC), grace])]);
    (quick ? Promise.all([body, quick]).then(([m, q]) => {
      if (q?.clips.length) put([m, q, ...extra.slice(1).map(() => null), null], true);
    }).then(everything) : everything())
      .then((got) => put(got as (Loaded | null)[]))
      .catch((e) => {
        console.warn('[tq2] model', file, e);
        // try the whole body again in half a minute
        if (alive) later = setTimeout(() => alive && setTries((n) => n + 1), 30000);
      });
    return () => {
      alive = false;
      clearTimeout(later);
    };
  }, [file, f.team, wanted, tries]);

  // 先糊后清 (render/stream.ts): shown first in its light copy; close to you (or your own body) the full file's textures
  // are put on, nearest first; far off they go back to the light ones and the full ones are freed when nobody wears them
  useEffect(() => {
    if (!model) return;
    const me = () => f.id === sim.player.id;
    STREAM.ready.add(f.id);
    if (me()) {
      STREAM.playerReady = true;
      kick();
    }
    let alive = true, sharp = false, asking = false;
    const prio = () => (me() ? 50 - HI_TIER : near(f.pos[0], f.pos[2]) + 200 - HI_TIER);
    const tick = () => {
      const d = Math.hypot(f.pos[0] - STREAM.at[0], f.pos[2] - STREAM.at[1]);
      const want = me() || (!(f as any).away && !(f as any).benched && d < 35);
      if (want && !sharp && !asking) {
        asking = true;
        loadModel(file, 'hi', prio)
          .then((hi) => {
            if (!alive || sharp) return;
            upload(hi.scene); // up to the graphics card first, not inside the frame that shows it
            if (sharpen(model.obj, hi.scene, strongGpu())) {
              sharp = true;
              useSharp(file, 1);
            }
          })
          .catch(() => {})
          .finally(() => (asking = false));
      } else if (sharp && !me() && d > 90) {
        blur(model.obj);
        sharp = false;
        useSharp(file, -1);
      }
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(iv);
      STREAM.ready.delete(f.id);
      if (sharp) useSharp(file, -1);
    };
  }, [model?.obj]); // (the body: its clips may still be growing)

  const cur = useRef('idle');
  const mixer = useMemo(() => (model ? new THREE.AnimationMixer(model.obj) : null), [model]);
  const actions = useMemo(() => {
    const out: Record<string, THREE.AnimationAction> = {};
    if (!mixer || !model) return out;
    for (const [k, { clip, spec }] of Object.entries(model.clips)) {
      const a = mixer.clipAction(clip);
      a.setLoop(spec.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      a.clampWhenFinished = !spec.loop;
      out[k] = a;
    }
    actions_play(out, 'idle');
    cur.current = 'idle'; // (a new mixer starts from the stance)
    return out;
  }, [mixer, model]);
  // gliding (Patagonia 起飞): arms up on the straps of an umbrella-glider that opens over the head
  const glide = useMemo(() => {
    const umb: Umbrella = buildUmbrella();
    umb.group.visible = false;
    return { umb, limbs: null as Limbs | null, blend: 0, t: 0, a: new THREE.Vector3(), b: new THREE.Vector3(), fwd: new THREE.Vector3() };
  }, []);
  useEffect(() => {
    if (model) glide.limbs = collectLimbs(model.obj);
    const g = group.current;
    if (g) g.add(glide.umb.group);
    return () => {
      glide.umb.group.removeFromParent();
    };
  }, [model, glide]);
  const lastAct = useRef<{ act: string; anim: string; t: number }>({ act: '', anim: '', t: 0 });
  const pose = useRef<THREE.Group>(null);
  const body = useMemo(() => ({ spin: 0, lean: 0, lev: 0, lastHit: -1, jolt: 0, flash: 0, flashOn: false, openT: 0, gpId: null as object | null, yaw: 0, turn: 0, swimY: 0, swimRoll: 0, swimYaw: f.yaw, shadowKey: '' }), []);

  useFrame((state, dt) => {
    if (!wanted && !(f as any).benched) setWanted(true);
    const g = group.current;
    if (!g) return;
    const p = sim.player;
    const d = Math.hypot(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]);
    const far = d > 95;
    g.visible = !far && !(f as any).away && !(f as any).benched && !(f.team !== 'player' && f.hp <= 0 && f.actT > 3) && !(f.team === 'player' && f.run?.id === 'snipe') && !(photo.on && photo.hideMe && f.id === p.id); // the fallen fade from the field until they come back; down your own scope your body would block it
    if (!g.visible) return;
    // (speed) a body out of the camera's view is neither drawn nor animated, unless it's close enough that its shadow
    // could fall in view; and only bodies near you cast shadows (the sun's shadow covers 30 m round you, but every
    // body within 95 m used to be drawn into it, and drawn on screen even behind the camera)
    if (f.id !== p.id) {
      const gd0 = giantOf(f);
      if (d > 12 && !inView(state.camera, f.pos, gd0 ? 4 + (gd0.scale ?? 3) * 2.2 : 3, state.clock.elapsedTime)) {
        g.visible = false;
        return;
      }
      const sh = d < 36 || !!gd0;
      const key = (sh ? 'y' : 'n') + (model?.obj?.uuid ?? '');
      if (body.shadowKey !== key) {
        body.shadowKey = key;
        g.traverse((o: any) => {
          if (!o.isMesh) return;
          if (o.userData.sh0 === undefined) o.userData.sh0 = o.castShadow;
          o.castShadow = sh && o.userData.sh0;
        });
      }
    }
    // in the saddle: sat up on the horse's back
    const saddle = f.id === 0 && sim.riding >= 0 ? saddleH(sim) : (f as any).rider && !(f as any).away ? (f as any).riderH ?? 1.05 : 0;
    g.position.set(f.pos[0], f.pos[1] - (f.act === 'burrow' ? 1.3 : 0) + saddle, f.pos[2]);
    g.rotation.y = f.yaw + Math.PI;
    // what the player wears (wardrobe.ts): his outfit's body (loaded when it changes), the pieces put on when they
    // change, the cloak's cloth and the hangings' swing each frame
    if (f.id === sim.player.id || (f as any).ghost || (f as any).remote || sim.netGuest) {
      const want = bodyOf(sim, f); // (someone else online, or in your room, wears what they wear: net/world.ts, net/coop.ts set the model)
      if (want !== file) setFile(want);
      if (f.id === sim.player.id) (globalThis as any).__T2_PFILE = [file, want, !!model, tries];
    }
    // (a friend in your room, or someone online, wears their own pieces: net/coop.ts and net/world.ts set `worn`)
    const otherWorn = f.id === sim.player.id ? null : ((f as any).worn as Partial<Record<Slot, string>> | null | undefined);
    if (model?.obj && (f.id === sim.player.id || otherWorn || (model.obj as any).userData.wornKey)) {
      const key = f.id === sim.player.id ? wornKey(sim.progress) : JSON.stringify(otherWorn ?? {}), o = model.obj as any;
      if (o.userData.wornKey !== key) {
        o.userData.wornKey = key;
        dressBody(model.obj, f.id === sim.player.id ? shown(sim.progress) : otherWorn ?? {});
        // the new pieces wait out of sight until their shaders are built (boot.ts prepare)
        const fresh: THREE.Object3D[] = [];
        model.obj.traverse((x) => x.userData.outfit && x.visible && fresh.push(x));
        if (fresh.length) {
          const built = Promise.all(fresh.map((x) => prepare(x))); // (compileAsync only takes what's visible as it's called)
          for (const x of fresh) x.visible = false;
          built.then(() => {
            if (o.userData.wornKey === key) for (const x of fresh) x.visible = true;
          });
        }
      }
      stepOutfit(model.obj, dt, f.pos[1], performance.now() / 1000);
    }
    // a talk's opening: the villager bows to you, you cup your fists back (a short dip and rise)
    g.rotation.order = 'YXZ';
    let bow = 0;
    if (sim.dialog >= 0 && (f.id === sim.dialog || f.id === sim.player.id) && sim.talkT < 1.6) {
      const u = sim.talkT / 1.6, dip = Math.sin(Math.min(1, u * 1.15) * Math.PI);
      bow = dip * (f.id === sim.dialog ? 0.32 : 0.14);
    }
    g.rotation.x = bow;
    // a giant (giants.ts): drawn many times life size
    const gd = giantOf(f);
    g.scale.setScalar(gd ? gd.scale : (f as any).bodyScale ?? 1); // (天工阙's 镇光傀 stand half again as tall)
    // struck: a white flash and a jolt back (on render time, so they play through the hit-stop)
    const ha = (f as any).hitAt;
    if (ha !== undefined && ha !== body.lastHit) {
      if (body.lastHit !== -1 || f.hp < f.maxHp) {
        const heavy = !!(f as any).hitHeavy;
        body.jolt = heavy ? 1 : 0.6;
        body.flash = heavy ? 1 : 0.75;
      }
      body.lastHit = ha;
    }
    if (body.jolt > 0.005) {
      g.position.x += Math.sin(f.yaw) * 0.22 * body.jolt;
      g.position.z += Math.cos(f.yaw) * 0.22 * body.jolt;
      body.jolt *= Math.exp(-dt * 11);
    }
    const mats: THREE.MeshStandardMaterial[] | undefined = (model?.obj as any)?.userData.mats;
    if (mats && gd) {
      // a giant's skin: blood under it pulsing (or bronze, or gold), a yellow glow while it stands open
      const t = performance.now() / 1000, open = giantOpen(f) > 0, k = body.flash > 0.01 ? body.flash * body.flash * 0.6 : 0;
      const ph = giantPhase(f);
      const pulse = 0.1 + ph * 0.03 + Math.sin(t * (ph * 2 + 2)) * 0.07;
      // a giant with its own painted body (giant-*.glb) is already red: only a faint glow under the skin
      const base = new THREE.Color(gd.color).multiplyScalar(f.model.startsWith('giant-') ? pulse * 0.35 : pulse);
      if (gd.key === 'kuhan') base.set(ph === 3 ? '#ff7830' : '#8edfff').multiplyScalar(ph === 3 ? 0.44 + 0.12 * Math.sin(t * 7) : 0.2 + pulse * 0.35);
      if (open) base.lerp(new THREE.Color('#ffd84a'), 0.3 + Math.sin(t * 12) * 0.12);
      if ((f as any).red) base.lerp(new THREE.Color('#ff2a1a'), 0.35 + Math.sin(t * 6) * 0.12); // 红血
      for (const m of mats) m.emissive.setRGB(base.r + k, base.g + k, base.b + k);
      body.flash *= Math.exp(-dt * 15);
    } else if (mats && (body.flash > 0.01 || body.flashOn || (f as any).red)) {
      const k = body.flash > 0.01 ? body.flash * body.flash * 0.9 : 0;
      // 红血 (bossmind.ts): blood up under the skin, pulsing
      const r = (f as any).red && f.hp > 0 ? 0.16 + 0.1 * Math.sin(performance.now() / 160) : 0;
      for (const m of mats) m.emissive.setRGB(k + r, k * 0.95 + r * 0.08, k * 0.85 + r * 0.05);
      body.flashOn = k > 0 || r > 0;
      body.flash *= Math.exp(-dt * 15);
    }
    if (!mixer) return;
    const held: THREE.Object3D[] | undefined = (model?.obj as any)?.userData.held;
    if (held?.length && !(model!.obj as any).userData.scaled) {
      // the hand bones carry the model's own scale: undo it so a weapon is its real size
      model!.obj.updateMatrixWorld(true);
      const sv = new THREE.Vector3();
      for (const h of held) {
        h.parent?.getWorldScale(sv);
        if (sv.x > 1e-4) h.scale.setScalar(1 / sv.x);
      }
      (model!.obj as any).userData.scaled = true;
    }
    // which clip: the anim key, falling back to something close
    let key = f.anim;
    if (((f.id === 0 && (sim.riding >= 0 || sailing(sim))) || (f as any).rider) && (key === 'run' || key === 'walk')) key = 'idle';
    if (!actions[key]) key = /^(skill|kr_|aq_|fy_|yr_|tz_|jy_|dx_)/.test(key) ? 'skill_slash' : key === 'channel' ? 'skill_spell' : 'idle';
    if (!actions[key]) key = 'idle';
    // afloat: a stroke when moving, treading water (upright, low, bobbing) when still
    const swimming = !!(f as any).swim && !isTownsfolk(f.model);
    const swimSp = Math.hypot(f.vel[0], f.vel[2]);
    if (swimming && (key === 'run' || key === 'walk' || key === 'idle') && actions.swim && swimSp > 0.7) key = 'swim';
    // a giant's blows on the sim's clock, its 破绽 crouch, a heavy walk that steps as it turns (giantMotion.ts)
    const humanGiant = !!gd && gd.look !== 'beast';
    body.openT = humanGiant && giantOpen(f) > 0 ? body.openT + dt : 0;
    const gp = humanGiant ? giantPose(f, body.openT) : null;
    if (humanGiant) {
      const dy = Math.abs(((f.yaw - body.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      body.yaw = f.yaw;
      body.turn += (Math.min(2, dy / Math.max(dt, 1e-3)) - body.turn) * Math.min(1, dt * 5);
      if (gp && actions[gp.key]) key = gp.key;
      else if ((key === 'run' || key === 'walk' || (key === 'idle' && body.turn > 0.6)) && actions.g_walk) key = 'g_walk';
    }
    const restarted = f.act !== lastAct.current.act || f.anim !== lastAct.current.anim || f.actT < lastAct.current.t - 0.01 || (!!gp && gp.id !== body.gpId);
    body.gpId = gp?.id ?? null;
    lastAct.current = { act: f.act, anim: f.anim, t: f.actT };
    if (key !== cur.current || (restarted && !planOf(f.model)[key]?.loop)) {
      const next = actions[key];
      const prev = actions[cur.current];
      if (next) {
        next.reset();
        const spec = planOf(f.model)[key];
        let ts = spec?.speed ?? 1;
        if (spec?.fit && f.actDur > 0) ts = next.getClip().duration / f.actDur;
        next.setEffectiveTimeScale(ts);
        next.setEffectiveWeight(1);
        next.play();
        if (prev && prev !== next) next.crossFadeFrom(prev, key === 'dead' || key === 'hit' ? 0.06 : 0.12, false);
      }
      cur.current = key;
    }
    if (gp && key === gp.key) {
      // held on the sim's clock: the blow lands when its mark ends
      const a = actions[key];
      a.setEffectiveTimeScale(0);
      a.time = gp.u * a.getClip().duration;
    } else if (key === 'g_walk' && gd) {
      // a man's walk covers about 1.45 m a second; a giant's stride is its scale times longer
      const sp = Math.hypot(f.vel[0], f.vel[2]);
      actions.g_walk.setEffectiveTimeScale(Math.max(0.35, Math.min(1.5, sp > 0.3 ? sp / (1.45 * gd.scale) : 0.45)));
    }
    if (key === 'swim') actions.swim.setEffectiveTimeScale(Math.max(0.9, Math.min(2.8, swimSp / 1.5)));
    if (key === 'run') {
      const sp = Math.hypot(f.vel[0], f.vel[2]);
      actions.run?.setEffectiveTimeScale(isTownsfolk(f.model) ? Math.max(0.5, Math.min(1.8, sp / 1.4)) : Math.max(0.6, Math.min(1.6, sp / 6)));
    }
    // locked in ice (sim.freeze): the body holds still where the frost caught it
    mixer.update((f as any).frozen ? 0 : dt);
    // the whole-body layer 天阙 1 laid over the clips: the whirlwind's spin, somersaults, leaning into a charge,
    // the monk floating while he meditates
    const ps = pose.current;
    if (ps) {
      const rt = f.run?.t ?? 0;
      // a kit move that lifts its caster (game/kit.ts KIT_FLY): up over the first third of a second, down at the end
      const kf = f.run ? KIT_FLY[f.run.id] : undefined;
      let kUp = 0;
      if (kf) {
        const kt = rt - kf.charge, from = kf.from ?? 0.05, to = kf.to ?? kf.dur - 0.2;
        const ss = (a: number, b: number, x: number) => Math.max(0, Math.min(1, (x - a) / (b - a)));
        const e = (x: number) => x * x * (3 - 2 * x);
        kUp = e(ss(from, from + 0.35, kt)) * (1 - e(ss(to, to + 0.3, kt)));
      }
      if (f.anim === 'kr_spin') body.spin -= dt * 15;
      else if (kf?.spin && kUp > 0.05) body.spin -= dt * kf.spin * kUp;
      else body.spin += (Math.round(body.spin / (Math.PI * 2)) * Math.PI * 2 - body.spin) * Math.min(1, dt * 14);
      let flip = 0;
      if (f.anim === 'kr_ult_air') flip = -Math.min(1, rt / 0.55) * Math.PI * 2;
      else if (kf?.flip) flip = -Math.min(1, Math.max(0, rt - kf.charge - (kf.from ?? 0.05)) / 0.6) * Math.PI * 2;
      else if (f.anim === 'aq_flip') flip = Math.min(1, rt / 0.5) * Math.PI * 2;
      let lean = 0;
      if (f.anim === 'kr_charge') lean = 0.32;
      else if (f.anim === 'dx_fold') lean = 0.34;
      else if (f.act === 'hit') lean = -0.12;
      if (gp) lean = gp.lean;
      body.lean += (lean - body.lean) * Math.min(1, dt * 10);
      const lev = f.anim === 'fy_ult' ? 0.45 + Math.sin(performance.now() * 0.003) * 0.05 : kf ? kf.h * kUp + Math.sin(performance.now() * 0.004) * 0.08 * kUp : 0;
      body.lev += (lev - body.lev) * Math.min(1, dt * 6);
      // a giant: its sweep's turn, its leap's arc (in body heights of the 1.8 m model), a tremble as it strains at the top
      const gSpin = gp ? gp.spin : 0, gLift = gp ? gp.lift * TARGET_H : 0, strain = gp ? gp.strain : 0;
      ps.rotation.set(body.lean + flip - body.jolt * (gd ? 0.1 : 0.28), body.spin + gSpin, 0, 'YXZ');
      // in the water: the stroke's body raised to lie along the surface (back awash, head out), treading water sunk to the
      // shoulders; a bob, and a lean into the turns
      const now = performance.now() / 1000;
      const swimY = !swimming ? 0 : key === 'swim' ? 0.7 + Math.sin(now * 2.2 * Math.max(0.9, Math.min(2.8, swimSp / 1.5))) * 0.05 : -0.2 + Math.sin(now * 2.4 + f.id) * 0.045;
      body.swimY += (swimY - body.swimY) * Math.min(1, dt * 5);
      const dyaw = ((f.yaw - body.swimYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      body.swimYaw = f.yaw;
      body.swimRoll += ((key === 'swim' ? Math.max(-0.35, Math.min(0.35, (dyaw / Math.max(dt, 1e-3)) * 0.12)) : 0) - body.swimRoll) * Math.min(1, dt * 4);
      ps.rotation.z = body.swimRoll;
      ps.position.set((Math.random() - 0.5) * 0.025 * strain, PIVOT + body.lev + gLift + body.swimY, (Math.random() - 0.5) * 0.025 * strain);
    }
    // the glider: blend the arms up onto the straps, open the canopy above the fists
    const gliding = f.act === 'glide' && f.hp > 0;
    glide.blend += ((gliding ? 1 : 0) - glide.blend) * Math.min(1, dt * 8);
    glide.t = gliding ? glide.t + dt : 0;
    if (glide.limbs && glide.blend > 0.01) {
      const lift = Math.min(1, glide.t / 0.5);
      glide.fwd.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
      g.updateMatrixWorld(true);
      applyGlidePose(glide.limbs, glide.fwd, lift, glide.blend, performance.now() / 1000, 0.14);
      g.updateMatrixWorld(true);
      const u = glide.umb;
      u.group.visible = glide.blend > 0.15;
      fistCentre(glide.limbs, 0, glide.a);
      fistCentre(glide.limbs, 1, glide.b);
      g.worldToLocal(glide.a);
      g.worldToLocal(glide.b);
      const now = performance.now() / 1000;
      u.group.position.copy(glide.a).add(glide.b).multiplyScalar(0.5);
      u.group.position.y += 0.9;
      u.group.rotation.set(Math.sin(now * 3.6) * 0.05 * lift, 0, Math.sin(now * 2.7) * 0.06 * lift);
      // folded (a long narrow bundle) opening into the dome
      u.canopy.scale.set(THREE.MathUtils.lerp(0.1, 1, lift), THREE.MathUtils.lerp(2.4, 1, lift), THREE.MathUtils.lerp(0.1, 1, lift));
      u.shaft.scale.set(1, 1.08, 1);
    } else glide.umb.group.visible = false;
    // both hands are on the umbrella's shaft while gliding: the weapon they hold is put away (it used to poke out of the canopy)
    const stow = glide.umb.group.visible || (swimming && key === 'swim');
    if (held) for (const h of held) if (h.visible === stow) h.visible = !stow;
    // a forged weapon in the player's hand: the element's light, brighter stage by stage (forgedLook.ts)
    if (f.id === sim.player.id) {
      dressWeapon(sim, held, swordSockets.base, swordSockets.tip, performance.now() / 1000);
      // the house's own light along the blade when nothing forged outshines it (weaponLook.ts)
      sigHalo(held?.[0], swordSockets.base, swordSockets.tip, sigOf(BODY_AS[file] ?? file), performance.now() / 1000, sigFlare.v, !forgedKey(sim) && !!held?.length);
    }
  });

  return (
    <group ref={group}>
      <group ref={pose} position={[0, PIVOT, 0]}>
        {model && <primitive object={model.obj} scale={model.scale} position={[0, model.floor - PIVOT, 0]} rotation={[0, facesX(f.model) ? -Math.PI / 2 : 0, 0]} />}
      </group>
      {!model && (
        <mesh position={[0, 0.9, 0]} castShadow>
          <capsuleGeometry args={[0.35, 1.1, 4, 8]} />
          <meshStandardMaterial color={f.team === 'player' ? '#d6c7a1' : '#666'} />
        </mesh>
      )}
    </group>
  );
}

function actions_play(a: Record<string, THREE.AnimationAction>, k: string) {
  a[k]?.play();
}
