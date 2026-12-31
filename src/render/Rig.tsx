import { equipBoss } from './bossRegalia';
// One fighter's body: the model (Tripo + Mixamo rig), its clips, the clip for what the sim says it's doing.
// Every model shares the Mixamo skeleton, so a model without moves of its own borrows another's.
import { sailing, saddleH } from '../game/mounts';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { photo } from './photo';
import { capTextures, texCap } from './texcap';
import { GFX, gfxLevel, strongGpu } from './gfx';
import { ClipBlend } from './clipBlend';
import { headJoints, PortraitPose, refineHead } from './portrait';
import { GLTFLoader, SkeletonUtils, MeshoptDecoder } from 'three-stdlib';
import type { Fighter } from '../game/types';
import { giantOf, giantOpen, giantPhase } from '../game/giants';
import { giantPose, GIANT_CLIPS, GIANT_SOURCES } from './giantMotion';
import { GARMENTS, outfitBody, shown, wornKey, type Slot } from '../game/wardrobe';
import { prepare, upload } from './boot';
import { blur, fetchBytes, freeTextures, HI_TIER, kick, near, setMeshDetail, sharpen, STREAM } from './stream';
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
import { prepareEyes, shadeEyes } from './eyes';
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
        if (!url.includes('/anim/')) prepareEyes(g.scene, file, h);
        g.scene.traverse((o: any) => {
          if (o.isMesh) {
            // These textures replace the originals during streaming after shader setup.
            for (const tex of [o.material.map, o.material.normalMap, o.material.roughnessMap]) {
              if (tex) tex.anisotropy = 8;
            }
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
type SharpTier = 'hi' | 'full';
type Tier = 'lo' | SharpTier | 'anim';
function loadModel(file: string, tier: Tier = 'hi', prio: () => number = () => 0): Promise<Loaded> {
  const key = tier + ':' + file;
  let p = cache.get(key);
  if (!p) {
    // 'hi' is the light body with its textures at 1024 (mid/), a fifth of the full file; the full one if there's none
    // (on a graphics card of its own 'hi' is the full file itself: its shape and its textures)
    const url = BASE + (tier === 'full' ? '' : tier === 'hi' ? 'mid/' : tier + '/') + file;
    p = (async () => {
      const waits = [2000, 5000, 10000, 20000];
      for (let k = 0; ; k++) {
        try {
          return await loadOnce(url, file, tier === 'hi' || tier === 'full' ? () => prio() + HI_TIER : prio);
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
    const p = cache.get(file);
    if (!p) return;
    cache.delete(file);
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
  const [model, setModel] = useState<{ obj: THREE.Object3D; clips: ReturnType<typeof buildClips>; scale: number; floor: number; regalia: ReturnType<typeof equipBoss> } | null>(null);
  // the body file shown (changes when the 散人 changes his outfit)
  const [file, setFile] = useState(() => bodyOf(sim, f));
  // Start the first download 55 m before a rig can enter view. Distant towns and benched actors
  // should not queue a model, clone a skeleton or bind animation tracks while the village loads.
  const [wanted, setWanted] = useState(() => f === sim.player ||
    (!(f as any).benched && !(f as any).away && Math.hypot(f.pos[0] - sim.player.pos[0], f.pos[2] - sim.player.pos[2]) < 150));
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    let later: ReturnType<typeof setTimeout> | undefined;
    const fittings: ReturnType<typeof equipBoss>[] = [];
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
        const unarmed = (f as any).folk !== undefined || OWN_WEAPON.has(file);
        const w: NonNullable<ReturnType<typeof heroWeapons>> = unarmed
          ? { right: null, left: null, staff: null, reverse: false, base: null, tip: null }
          : heroWeapons(file, f.id === sim.player.id) ?? weaponsFor(BODY_AS[file] ?? file, glow, f.id === sim.player.id);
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
        const sig = sigOf(file) ?? sigOf(BODY_AS[file] ?? file);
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
          const joints = o.isSkinnedMesh ? headJoints(o) : new THREE.Vector2(-1, -1);
          applyCharacterShading(mat, f.team === 'player', (BODY_AS[file] ?? file) === 'monk.glb', joints);
          if (o.geometry.hasAttribute('tqOrbit')) shadeEyes(mat, file);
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
        const regalia = equipBoss(file,bones.spine2,m.scale);
        if(regalia) fittings.push(regalia);
        const ready = { obj, clips: clips!, scale: m.scale, floor: m.floor, regalia };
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
      for (const part of fittings) part?.dispose();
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
    let alive = true, sharp: SharpTier | null = null, asking = false;
    // Request full source assets for the protagonist and nearby faces in UHD.
    // Hysteresis prevents streaming the same two files on every other step.
    const tierFor = (d: number): SharpTier =>
      strongGpu() || (GFX.pick === 'uhd' && (me() || d < (sharp === 'full' ? 14 : 9))) ? 'full' : 'hi';
    // Keep the clear textures at medium distance while dropping the dense model outside portrait range.
    // Only refine shared geometry the first time it actually comes into view at this distance.
    const detail: { mesh: THREE.Mesh; high: THREE.BufferGeometry; low: THREE.BufferGeometry }[] = [];
    const selectGeometry = (d: number) => {
      for (const { mesh, high, low } of detail) {
        const near = me() || !!giantOf(f) || d < (mesh.geometry === high ? 21 : 15);
        const close = near && gfxLevel() !== 'low';
        setMeshDetail(mesh, close ? high : low);
        if (close && high !== low && mesh instanceof THREE.SkinnedMesh && !high.userData.portrait) refineHead(mesh);
      }
    };
    const prio = () => (me() ? 50 - HI_TIER : near(f.pos[0], f.pos[2]) + 200 - HI_TIER);
    const tick = () => {
      const d = Math.hypot(f.pos[0] - STREAM.at[0], f.pos[2] - STREAM.at[1]);
      if (sharp) selectGeometry(d);
      const want = me() || (!(f as any).away && !(f as any).benched && d < 35);
      const tier = tierFor(d);
      if (want && sharp !== tier && !asking) {
        asking = true;
        const cacheKey = tier + ':' + file;
        useSharp(cacheKey, 1);
        loadModel(file, tier, prio)
          .then((hi) => {
            if (!alive || tier !== tierFor(d)) return;
            upload(hi.scene); // up to the graphics card first, not inside the frame that shows it
            // Remember both meshes even on low so switching quality can upgrade an existing actor.
            if (sharpen(model.obj, hi.scene, true)) {
              detail.length = 0;
              model.obj.traverse((mesh) => {
                if (mesh instanceof THREE.Mesh && mesh.userData.loGeo) {
                  detail.push({ mesh, high: mesh.geometry, low: mesh.userData.loGeo });
                }
              });
              selectGeometry(d);
              if (sharp) useSharp(sharp + ':' + file, -1);
              sharp = tier;
            }
          })
          .catch(() => {})
          .finally(() => {
            if (sharp !== tier) useSharp(cacheKey, -1);
            asking = false;
          });
      } else if (sharp && !me() && d > 90) {
        detail.length = 0;
        blur(model.obj);
        useSharp(sharp + ':' + file, -1);
        sharp = null;
      }
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(iv);
      STREAM.ready.delete(f.id);
      if (sharp) useSharp(sharp + ':' + file, -1);
    };
  }, [model?.obj]); // (the body: its clips may still be growing)

  const cur = useRef('idle');
  const portrait = useMemo(() => model && (f.team === 'npc' || f.team === 'player') ? new PortraitPose(model.obj) : null, [model?.obj, f.team]);
  const mixer = useMemo(() => {
    if (!model) return null;
    const blend = new ClipBlend(model.obj);
    const idle = model.clips.idle;
    if (idle) {
      const action = blend.play(idle.clip, true, idle.spec.speed ?? 1, 0);
      // Even when the same body is used in a crowd, each person breathes in their own phase.
      if (id !== 0) action.time = ((id * 0.618034) % 1) * idle.clip.duration;
    }
    cur.current = idle ? 'idle' : '';
    return blend;
  }, [model?.obj, id]); // the complete clip library may arrive during a swing on this same rig
  // Hundreds of villagers and foes never fly. Build the glider and collect its arm chains on first flight.
  const glide = useMemo(() => ({
    umb: null as Umbrella | null, limbs: null as Limbs | null, blend: 0, t: 0,
    a: new THREE.Vector3(), b: new THREE.Vector3(), fwd: new THREE.Vector3(),
  }), [model?.obj]);
  useEffect(() => () => { glide.umb?.group.removeFromParent(); }, [glide]);
  const lastAct = useRef<{ act: string; anim: string; t: number }>({ act: '', anim: '', t: 0 });
  const pose = useRef<THREE.Group>(null);
  const prevTime = useRef(sim.time);
  const body = useMemo(() => ({ spin: 0, lean: 0, lev: 0, lastHit: -1, jolt: 0, flash: 0, flashOn: false, openT: 0, gpId: null as object | null, yaw: 0, turn: 0, swimY: 0, swimRoll: 0, swimYaw: f.yaw, shadowKey: '' }), []);

  useFrame((state, frameDt) => {
    // A swing, hit stop, slow motion, swimming and a frozen photograph all use the combat clock.
    const dt = (f as any).frozen ? 0 : THREE.MathUtils.clamp(sim.time - prevTime.current, 0, 0.05);
    prevTime.current = sim.time;
    const g = group.current;
    if (!g) return;
    const p = sim.player;
    const d = Math.hypot(f.pos[0] - p.pos[0], f.pos[2] - p.pos[2]);
    if (!wanted && d < 150 && !(f as any).benched && !(f as any).away) setWanted(true);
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
    g.rotation.x = 0;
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
      body.jolt *= Math.exp(-frameDt * 11);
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
      body.flash *= Math.exp(-frameDt * 15);
    } else if (mats && (body.flash > 0.01 || body.flashOn || (f as any).red)) {
      const k = body.flash > 0.01 ? body.flash * body.flash * 0.9 : 0;
      // 红血 (bossmind.ts): blood up under the skin, pulsing
      const r = (f as any).red && f.hp > 0 ? 0.16 + 0.1 * Math.sin(performance.now() / 160) : 0;
      for (const m of mats) m.emissive.setRGB(k + r, k * 0.95 + r * 0.08, k * 0.85 + r * 0.05);
      body.flashOn = k > 0 || r > 0;
      body.flash *= Math.exp(-frameDt * 15);
    }
    if (!mixer || !model) return;
    model.regalia?.tick(sim.time,gd ? giantPhase(f) : 1,!!gd && giantOpen(f)>0);
    const clips = model.clips;
    const held: THREE.Object3D[] | undefined = model.obj.userData.held;
    if (held?.length && !model.obj.userData.scaled) {
      // the hand bones carry the model's own scale: undo it so a weapon is its real size
      model.obj.updateMatrixWorld(true);
      const sv = new THREE.Vector3();
      for (const h of held) {
        h.parent?.getWorldScale(sv);
        if (sv.x > 1e-4) h.scale.setScalar(1 / sv.x);
      }
      model.obj.userData.scaled = true;
    }
    // which clip: the anim key, falling back to something close
    let key = f.anim;
    if (((f.id === 0 && (sim.riding >= 0 || sailing(sim))) || (f as any).rider) && (key === 'run' || key === 'walk')) key = 'idle';
    if (!clips[key]) key = /^(skill|kr_|aq_|fy_|yr_|tz_|jy_|dx_)/.test(key) ? 'skill_slash' : key === 'channel' ? 'skill_spell' : 'idle';
    if (!clips[key]) key = 'idle';
    // afloat: a stroke when moving, treading water (upright, low, bobbing) when still
    const swimming = !!(f as any).swim && !isTownsfolk(f.model);
    const speed = Math.hypot(f.vel[0], f.vel[2]);
    if (swimming && (key === 'run' || key === 'walk' || key === 'idle') && clips.swim && speed > 0.7) key = 'swim';
    // a giant's blows on the sim's clock, its 破绽 crouch, a heavy walk that steps as it turns (giantMotion.ts)
    const humanGiant = !!gd && gd.look !== 'beast';
    body.openT = humanGiant && giantOpen(f) > 0 ? body.openT + dt : 0;
    const gp = humanGiant ? giantPose(f, body.openT) : null;
    if (humanGiant) {
      const dy = Math.abs(((f.yaw - body.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      body.yaw = f.yaw;
      body.turn += (Math.min(2, dy / Math.max(dt, 1e-3)) - body.turn) * Math.min(1, dt * 5);
      if (gp && clips[gp.key]) key = gp.key;
      else if ((key === 'run' || key === 'walk' || (key === 'idle' && body.turn > 0.6)) && clips.g_walk) key = 'g_walk';
    }
    const restarted = f.act !== lastAct.current.act || f.anim !== lastAct.current.anim || f.actT < lastAct.current.t - 0.01 || (!!gp && gp.id !== body.gpId);
    body.gpId = gp?.id ?? null;
    lastAct.current.act = f.act;
    lastAct.current.anim = f.anim;
    lastAct.current.t = f.actT;
    portrait?.restore();
    const next = clips[key];
    if (next && (key !== cur.current || (restarted && !next.spec.loop))) {
      const { clip, spec } = next;
      const fit = spec.fit && f.actDur > 0;
      const rate = fit ? clip.duration / f.actDur : spec.speed ?? 1;
      const moving = key === 'run' || key === 'idle' || key === 'swim';
      const fade = moving ? 0.2 : key === 'dead' || key === 'hit' ? 0.055 : 0.1;
      mixer.play(clip, !!spec.loop, rate, fit ? Math.min(fade, f.actDur * 0.32) : fade);
      cur.current = key;
    }
    const action = mixer.current;
    if (gp && key === gp.key && action) {
      // held on the sim's clock: the blow lands when its mark ends
      action.setEffectiveTimeScale(0);
      action.time = gp.u * action.getClip().duration;
    } else if (key === 'g_walk' && gd) {
      // a man's walk covers about 1.45 m a second; a giant's stride is its scale times longer
      action?.setEffectiveTimeScale(Math.max(0.35, Math.min(1.5, speed > 0.3 ? speed / (1.45 * gd.scale) : 0.45)));
    }
    if (key === 'swim') action?.setEffectiveTimeScale(Math.max(0.9, Math.min(2.8, speed / 1.5)));
    if (key === 'run') {
      action?.setEffectiveTimeScale(isTownsfolk(f.model) ? Math.max(0.5, Math.min(1.8, speed / 1.4)) : Math.max(0.6, Math.min(1.6, speed / 6)));
    }
    // locked in ice (sim.freeze): the body holds still where the frost caught it
    mixer.update(dt);
    if (portrait) {
      const talking = sim.dialog >= 0 && (f.id === sim.dialog || f === p);
      const other = talking && f === p ? sim.fighters[sim.dialog] : p;
      const relaxed = key === 'idle' && !swimming && f.hp > 0 && (talking || d < 8);
      let yaw = 0, pitch = 0;
      if (relaxed && other && other !== f && (talking || d < 4.5)) {
        const dx = other.pos[0] - f.pos[0], dz = other.pos[2] - f.pos[2];
        const angle = Math.atan2(-dx, -dz) - f.yaw;
        const off = Math.atan2(Math.sin(angle), Math.cos(angle));
        if (Math.abs(off) < 1.3) {
          const attention = talking ? 1 : 1 - THREE.MathUtils.smoothstep(d, 2.4, 4.5);
          const height = (f.pos[1] - other.pos[1]) + 0.9 * ((SPEAKER_H[f.model] ?? TARGET_H) - (SPEAKER_H[other.model] ?? TARGET_H));
          yaw = THREE.MathUtils.clamp(off, -0.42, 0.42) * attention;
          pitch = THREE.MathUtils.clamp(Math.atan2(height, Math.max(0.6, Math.hypot(dx, dz))), -0.28, 0.28) * attention;
        }
      }
      const stride = key === 'run' && f.grounded && !swimming ? THREE.MathUtils.smoothstep(speed, 1.5, 7) : 0;
      portrait.step(dt, g.rotation.y, f.id, relaxed, bow, yaw, pitch, stride, f.vel[1], f.grounded || swimming);
    }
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
      body.lean = THREE.MathUtils.damp(body.lean, lean, 10, dt);
      const lev = f.anim === 'fy_ult' ? 0.45 + Math.sin(sim.time * 3) * 0.05 : kf ? kf.h * kUp + Math.sin(sim.time * 4) * 0.08 * kUp : 0;
      body.lev = THREE.MathUtils.damp(body.lev, lev, 6, dt);
      // a giant: its sweep's turn, its leap's arc (in body heights of the 1.8 m model), a tremble as it strains at the top
      const gSpin = gp ? gp.spin : 0, gLift = gp ? gp.lift * TARGET_H : 0, strain = gp ? gp.strain : 0;
      ps.rotation.set(body.lean + flip - body.jolt * (gd ? 0.1 : 0.28), body.spin + gSpin, 0, 'YXZ');
      // in the water: the stroke's body raised to lie along the surface (back awash, head out), treading water sunk to the
      // shoulders; a bob, and a lean into the turns
      const now = sim.time;
      const swimY = !swimming ? 0 : key === 'swim' && action ? 0.7 + Math.sin(action.time * Math.PI * 2 / Math.max(0.01, action.getClip().duration)) * 0.05 : -0.2 + Math.sin(now * 2.4 + f.id) * 0.045;
      body.swimY = THREE.MathUtils.damp(body.swimY, swimY, 5, dt);
      const dyaw = ((f.yaw - body.swimYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      body.swimYaw = f.yaw;
      body.swimRoll += ((key === 'swim' ? Math.max(-0.35, Math.min(0.35, (dyaw / Math.max(dt, 1e-3)) * 0.12)) : 0) - body.swimRoll) * Math.min(1, dt * 4);
      ps.rotation.z = body.swimRoll;
      ps.position.set((Math.random() - 0.5) * 0.025 * strain, PIVOT + body.lev + gLift + body.swimY, (Math.random() - 0.5) * 0.025 * strain);
    }
    // the glider: blend the arms up onto the straps, open the canopy above the fists
    const gliding = f.act === 'glide' && f.hp > 0;
    if (gliding && !glide.umb) {
      glide.umb = buildUmbrella();
      glide.limbs = collectLimbs(model.obj);
      g.add(glide.umb.group);
    }
    glide.blend = THREE.MathUtils.damp(glide.blend, gliding ? 1 : 0, 8, dt);
    glide.t = gliding ? glide.t + dt : 0;
    if (glide.umb && glide.limbs && glide.blend > 0.01) {
      const lift = Math.min(1, glide.t / 0.5);
      glide.fwd.set(-Math.sin(f.yaw), 0, -Math.cos(f.yaw));
      g.updateMatrixWorld(true);
      applyGlidePose(glide.limbs, glide.fwd, lift, glide.blend, sim.time, 0.14);
      g.updateMatrixWorld(true);
      const u = glide.umb;
      u.group.visible = glide.blend > 0.15;
      fistCentre(glide.limbs, 0, glide.a);
      fistCentre(glide.limbs, 1, glide.b);
      g.worldToLocal(glide.a);
      g.worldToLocal(glide.b);
      const now = sim.time;
      u.group.position.copy(glide.a).add(glide.b).multiplyScalar(0.5);
      u.group.position.y += 0.9;
      u.group.rotation.set(Math.sin(now * 3.6) * 0.05 * lift, 0, Math.sin(now * 2.7) * 0.06 * lift);
      // folded (a long narrow bundle) opening into the dome
      u.canopy.scale.set(THREE.MathUtils.lerp(0.1, 1, lift), THREE.MathUtils.lerp(2.4, 1, lift), THREE.MathUtils.lerp(0.1, 1, lift));
      u.shaft.scale.set(1, 1.08, 1);
    } else if (glide.umb) glide.umb.group.visible = false;
    // both hands are on the umbrella's shaft while gliding: the weapon they hold is put away (it used to poke out of the canopy)
    const stow = !!glide.umb?.group.visible || (swimming && key === 'swim');
    if (held) for (const h of held) if (h.visible === stow) h.visible = !stow;
    // a forged weapon in the player's hand: the element's light, brighter stage by stage (forgedLook.ts)
    if (f.id === sim.player.id) {
      dressWeapon(sim, held, swordSockets.base, swordSockets.tip, performance.now() / 1000);
      // the house's own light along the blade when nothing forged outshines it (weaponLook.ts)
      sigHalo(held?.[0], swordSockets.base, swordSockets.tip, sigOf(file) ?? sigOf(BODY_AS[file] ?? file), performance.now() / 1000, sigFlare.v, !forgedKey(sim) && !!held?.length);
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
