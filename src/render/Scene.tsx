import {seaVisit,nearProcession,processionShot} from '../game/seaVisit';
import { arena, audience, kings } from '../game/celestials';
import { trackingShot } from './duel';
import { Hansi } from './Hansi';
import { KuhanLava } from './KuhanLava';
// The 3D view: steps the sim every frame, puts the camera over the player's shoulder, draws the world and everyone in it.
import { coop, guestStep, hostAfterStep } from '../net/coop';
import { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLREF, gfxFrame, useGfx } from './gfx';
import { arrive, BOOT, firstLight, HOLD, warm } from './boot';
import { STREAM } from './stream';
import { compose, keepSnap, photo } from './photo';
import { useFrame, useThree } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { groundHeight, inBuilding } from '../game/world';
import { inRock } from '../game/rocks';
import { ROOMS, ROOM_Y, roomRealm } from '../game/interiors';
import { realmFloor, realmGap } from '../game/realms';
import { giantOf } from '../game/giants';
import { GiantBeasts } from './GiantBeasts';
import { GiantSerpent } from './GiantSerpent';
import { Thrush } from './Thrush';
import { stepWorld } from '../net/world';
import { outfitBody } from '../game/wardrobe';
import { Others } from './Others';
import { Team } from './Team';
import { readInput, takeMouse, took, heldKey, ui } from '../input';
import { World } from './World';
import { Rig } from './Rig';
import { HouseFx } from './HouseFx';
import { EnvFx } from './env/EnvFx';
import { Breakables } from './Breakables';
import { Juice, juice } from './Juice';
import { Post } from './Post';

export const cam = { yaw: 0, pitch: 0.22, dist: 4.2 };
(globalThis as any).__T2_CAM = cam;
/** 端详 (V): the camera comes round to the face of whoever is nearest in front (or your own) */
/** the talk two-shot's state (its blend, who, which shoulder) */
export const talkCam = { blend: 0, id: -1, side: 1, a: new THREE.Vector3(), b: new THREE.Vector3() };
export const look = { on: false, id: -1, yaw: 0, pitch: 0.05, dist: 0.85, blend: 0, head: new THREE.Vector3(), name: '' };
(globalThis as any).__T2_LOOK = look;
const heads = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
const tops = new WeakMap<THREE.Object3D, THREE.Object3D | null>();
let followHeading = 0;
const tmpTop = new THREE.Vector3();
const viewTarget = new THREE.Vector3(), viewEye = new THREE.Vector3(), talkMid = new THREE.Vector3();
const boomGoal = new THREE.Vector3();
/** where a body's head is: its head bone if the rig has one, else a guess from its height */
function headOf(sim: Sim, id: number, out: THREE.Vector3) {
  const f = sim.fighters[id];
  const king = sim.kingIds.indexOf(id);
  if (king >= 0) {
    const height = king === 1 ? 3.79 : king === 0 && !audience().awake ? 4.35 : king === 0 ? 5.73 : 5.62;
    return out.set(f.pos[0], f.pos[1] + height, f.pos[2]);
  }
  const obj = (globalThis as any).__T2_OBJ?.[id] as THREE.Object3D | undefined;
  let b = obj && heads.get(obj);
  if (obj && (b === undefined || (b && !b.parent))) {
    b = null;
    obj.traverse((o) => {
      if (!b && (o as any).isBone && /head/i.test(o.name) && !/top|end|neck/i.test(o.name)) b = o;
    });
    heads.set(obj, b);
    // the crown (a rig's HeadTop_End): the eyes are about a third of the way up from the head bone to it
    let t: THREE.Object3D | null = null;
    (b as THREE.Object3D | null)?.traverse((o) => {
      if (!t && o !== b && /top|end/i.test(o.name)) t = o;
    });
    tops.set(obj, t);
  }
  if (b) {
    b.getWorldPosition(out);
    const t = obj && tops.get(obj);
    if (t) {
      t.getWorldPosition(tmpTop);
      out.lerp(tmpTop, 0.35);
    } else out.y += 0.06;
    return out;
  }
  return out.set(f.pos[0], f.pos[1] + 1.62, f.pos[2]);
}
/** the nearest body in front of you worth looking at: folk, companions, foes; else yourself */
function pickLook(sim: Sim) {
  const p = sim.player, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
  let best = -1, bestD = 7.5;
  for (const f of sim.fighters) {
    if (f === p || f.hp <= 0 || (f as any).away || (f as any).benched) continue;
    const dx = f.pos[0] - p.pos[0], dz = f.pos[2] - p.pos[2], d = Math.hypot(dx, dz);
    if (d > 7.5 || (dx * fx + dz * fz) / (d || 1) < -0.1) continue;
    const score = d - (dx * fx + dz * fz) / (d || 1) * 1.5;
    if (score < bestD) (bestD = score), (best = f.id);
  }
  return best < 0 ? p.id : best;
}

/** 拍照 (L): a free camera round a point you move about (WASD, Q / E), never into the ground or out of the room */
function photoCamera(sim: Sim, camera: THREE.PerspectiveCamera, dt: number) {
  const p = sim.player.pos, P = photo;
  if (!P.init) {
    P.init = true;
    P.focus.set(p[0], p[1] + 1.35, p[2]);
    P.yaw = cam.yaw;
    P.pitch = Math.max(-0.3, Math.min(0.9, cam.pitch));
    P.dist = Math.max(2.2, cam.dist);
  }
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), sp = 4 * dt;
  const mx = (heldKey('KeyD') ? 1 : 0) - (heldKey('KeyA') ? 1 : 0), mz = (heldKey('KeyW') ? 1 : 0) - (heldKey('KeyS') ? 1 : 0);
  P.focus.x += (fx * mz + -fz * mx) * sp;
  P.focus.z += (fz * mz + fx * mx) * sp;
  P.focus.y += ((heldKey('KeyE') ? 1 : 0) - (heldKey('KeyQ') ? 1 : 0)) * sp * 0.7;
  // within reach of where you stand
  const dx = P.focus.x - p[0], dz = P.focus.z - p[2], dd = Math.hypot(dx, dz), R = 25;
  if (dd > R) {
    P.focus.x = p[0] + (dx / dd) * R;
    P.focus.z = p[2] + (dz / dd) * R;
  }
  const room = sim.indoor >= 0 ? ROOMS[sim.indoor] : null;
  const realm = roomRealm(room);
  const floor = (x: number, z: number) => (realm ? realmFloor(realm, x, z) : room ? ROOM_Y : groundHeight(x, z));
  P.focus.y = Math.min(p[1] + 15, Math.max(floor(P.focus.x, P.focus.z) + 0.3, P.focus.y));
  const c = new THREE.Vector3(
    P.focus.x + Math.sin(P.yaw) * Math.cos(P.pitch) * P.dist,
    P.focus.y + Math.sin(P.pitch) * P.dist,
    P.focus.z + Math.cos(P.yaw) * Math.cos(P.pitch) * P.dist,
  );
  if (room) {
    c.y = Math.min(Math.max(c.y, ROOM_Y + 0.3), ROOM_Y + room.h - 0.3);
    c.x = Math.min(Math.max(c.x, room.ox - room.w / 2 + 0.3), room.ox + room.w / 2 - 0.3);
    c.z = Math.min(Math.max(c.z, room.oz - room.d / 2 + 0.3), room.oz + room.d / 2 - 0.3);
  }
  // (the camera never goes into the ground: the hillside a step behind it counts too)
  c.y = Math.max(c.y, floor(c.x, c.z) + 0.35);
  camera.position.copy(c);
  camera.lookAt(P.focus);
  if (Math.abs(camera.fov - P.fov) > 0.01) {
    camera.fov = P.fov;
    camera.updateProjectionMatrix();
  }
}

/** takes the picture the frame it's asked for, just after the frame is drawn (and draws it itself at 低, no post pass) */
function PhotoCapture() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const lv = useGfx();
  useFrame(() => {
    if (lv === 'low') gl.render(scene, camera);
    if (!photo.want) return;
    photo.want = false;
    const cv = gl.domElement;
    try {
      const out = compose(cv, cv.width, cv.height);
      keepSnap(out);
      out.toBlob((b) => {
        if (!b) return;
        if (photo.last) URL.revokeObjectURL(photo.last.url);
        photo.last = { url: URL.createObjectURL(b), w: out.width, h: out.height, name: photo.caption.name };
      }, 'image/png');
    } catch (e) {
      console.warn('photo', e);
    }
  }, 2);
  return null;
}

/** (hitches) shaders compiled ahead, in the background where the browser can: a material's first appearance used to
 *  stall the frame while its program compiled (slow on Windows, where the browser turns GL into Direct3D) */
function Warmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    // the first light: models near you in, every shader built, then the world is drawn (render/boot.ts)
    void firstLight(gl, scene, camera);
    // later models: built ahead again now and then (the right way for the post pass: a linear target)
    const go = () => void warm(scene, 20000);
    const ts = [15000, 45000, 90000, 180000].map((t) => setTimeout(go, t));
    return () => ts.forEach(clearTimeout);
  }, [gl, scene, camera]);
  return null;
}

/** the sim's time last frame (the F9 panel shows it) */
let simMs = 0;
function Loop({ sim }: { sim: Sim }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const gl = useThree((s) => s.gl);
  const smooth = useRef(new THREE.Vector3());
  const init = useRef(false);
  const scope = useRef(0);
  const lift = useRef(0);
  const frameKing = useRef(0);
  useFrame((_, dt) => {
    // last frame's draw calls and triangles, every pass together (headless tests read them)
    gl.info.autoReset = false;
    GLREF.gl = gl;
    (globalThis as any).__T2_INFO = { calls: gl.info.render.calls, tris: gl.info.render.triangles };
    const info = gl.info.render;
    const cv = gl.domElement;
    gfxFrame(dt, simMs, info.calls, info.triangles, (gl.info as any).programs?.length ?? 0, `${cv.width}×${cv.height} @${gl.getPixelRatio().toFixed(2)}`);
    gl.info.reset();
    if (sim.camSnap !== null) {
      if (sim.crossing) cam.pitch = sim.crossing.map === 'peak' ? 0.05 : -0.025;
      cam.yaw = sim.camSnap; // through a door: look the way you're walking
      sim.camSnap = null;
      init.current = false;
    }
    const m = takeMouse();
    const watchKey = took('KeyY');
    const [px, , pz] = sim.player.pos;
    const inRing=Math.hypot(px-arena.x,pz-arena.z)<42;
    const event = sim.indoor<0 && (inRing||nearProcession(px,pz)) ? audience() : null;
    const visit=event && seaVisit(event.duel);
    const follow=visit&&(visit.arriving||visit.leaving||inRing||sim.watchingDuel);
    if (!follow || sim.dialog >= 0 || sim.game || ui.open || sim.player.hp <= 0 || look.on ||
        ['KeyW','KeyA','KeyS','KeyD','Space'].some(heldKey)) sim.watchingDuel = false;
    else if (watchKey) sim.watchingDuel = !sim.watchingDuel;
    // V: look at a face, and V again (or a step) to come back
    if (took('KeyV') && !ui.open) {
      if (look.on) look.on = false;
      else {
        look.id = heldKey('AltLeft') || heldKey('AltRight') ? sim.player.id : pickLook(sim);
        const t = sim.fighters[look.id];
        look.on = true;
        // start in front of the face, a little to one side
        followHeading = t.yaw;
        const giantKing = look.id === sim.kingIds[0] || look.id === sim.kingIds[2];
        look.yaw = giantKing ? -.18 : t.yaw + 0.28;
        look.pitch = 0.04;
        look.dist = giantKing ? 3.6 : look.id === sim.player.id ? 0.95 : 0.85;
        look.name = (t as any).name ?? '';
      }
    }
    if (look.on && (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some(heldKey) || !sim.fighters[look.id] || sim.fighters[look.id].hp <= 0)) look.on = false;
    if (look.on) {
      // Follow a pedestrian's turn without discarding the viewer's orbit angle.
      const giantKing = look.id === sim.kingIds[0] || look.id === sim.kingIds[2];
      const turn = giantKing ? 0 : sim.fighters[look.id].yaw - followHeading;
      const follow = Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 7));
      followHeading += follow;
      look.yaw += follow - m.dx * .004;
      look.pitch = Math.max(-0.5, Math.min(0.8, look.pitch + m.dy * 0.003));
      look.dist = Math.max(giantKing ? 1.74 : 0.45, Math.min(giantKing ? 10 : 2.4, look.dist + m.wheel * 0.0012));
    } else {
      cam.yaw -= m.dx * 0.0025;
      cam.pitch = Math.max(-0.35, Math.min(1.2, cam.pitch + m.dy * 0.0025));
      cam.dist = Math.max(1.4, Math.min(14, cam.dist + m.wheel * 0.004));
    }
    look.blend += ((look.on ? 1 : 0) - look.blend) * (1 - Math.exp(-5.5 * dt));
    const turbo = (globalThis as any).__T2_TURBO ?? 1;
    // hit-stop: the world all but freezes for a few hundredths when the player's blow lands
    let sdt = dt;
    if (sim.hitstop > 0) {
      sim.hitstop -= dt;
      sdt = dt * 0.05;
    } else if (sim.slowmo > 0) {
      // a kill: the world runs slow for a moment, easing back to full speed
      sim.slowmo -= dt;
      sdt = dt * (0.3 + 0.7 * (1 - Math.min(1, sim.slowmo / 0.35)) ** 2);
    }
    const t0 = performance.now();
    // 拍照: alone, the world holds still for the picture; in a party it runs on (you stand still in it)
    STREAM.at = [sim.player.pos[0], sim.player.pos[2]]; // render/stream.ts loads nearest first
    // a jump to a far place (a gate, a door): the world holds still behind the black until it's ready (boot.ts arrive)
    if ((sim as any).arrive) {
      (sim as any).arrive = false;
      arrive();
    }
    if (HOLD.on) sim.fadeT = Math.max(sim.fadeT, 0.45);
    if ((photo.on && coop.role === 'off') || !BOOT.ready || (HOLD.on && coop.role === 'off')) {
      /* frozen */
    } else if (coop.role === 'guest' && sim.netGuest) guestStep(sim, sdt, readInput(cam.yaw));
    else {
      for (let k = 0; k < turbo; k++) sim.step(sdt, readInput(cam.yaw));
      hostAfterStep(sim, sdt);
    }
    simMs = performance.now() - t0;
    if (photo.on) {
      photoCamera(sim, camera, dt);
      return;
    }
    // the big 江湖: say where I am, walk the others here (net/world.ts)
    stepWorld(sim, dt, sim.player.model === 'wanderer_m.glb' ? outfitBody(sim.progress) ?? sim.player.model : sim.player.model);
    // camera: over the right shoulder, the player in the left third; wheeled in close it comes up to the head
    const p = sim.player.pos;
    const near = Math.max(0, Math.min(1, (2.6 - cam.dist) / 1.2));
    const sh = 0.65 - near * 0.2;
    const tx = p[0] + Math.cos(cam.yaw) * sh;
    const tz = p[2] - Math.sin(cam.yaw) * sh;
    // Pull back only while facing a king. Preserve the player's manual pitch and zoom.
    let weight = 0;
    for (const i of [0,2]) {
      const dx = kings[i].x - p[0], dz = kings[i].z - p[2], d = Math.hypot(dx,dz);
      if (d > 15 || d < .1 || audience().fighting) continue;
      const facing = -(Math.sin(cam.yaw)*dx + Math.cos(cam.yaw)*dz)/d;
      weight = (1-THREE.MathUtils.smoothstep(d,6,15))*THREE.MathUtils.smoothstep(facing,.51,.92);
    }
    frameKing.current += (weight-frameKing.current)*(1-Math.exp(-dt*5));
    const framing = frameKing.current;
    const distance = cam.dist + framing * 3.28, pitch = cam.pitch - framing * .34;
    const ty = p[1] + 1.58 + near * 0.06 + framing * 1.67;
    const want = boomGoal.set(
      tx + Math.sin(cam.yaw) * Math.cos(pitch) * distance,
      ty + Math.sin(pitch) * distance,
      tz + Math.cos(cam.yaw) * Math.cos(pitch) * distance,
    );
    if (!init.current) {
      smooth.current.copy(want);
      init.current = true;
    }
    smooth.current.lerp(want, 1 - Math.exp(-20 * dt));
    const c = smooth.current.clone();
    // a wall between the camera and the player: come in along the boom until it's clear
    const room = sim.indoor >= 0 ? ROOMS[sim.indoor] : null;
    const realm = roomRealm(room);
    // in a 秘境 the walls are its splats: the boom stops short of them and of the vault
    const inRealmWall = (x: number, y: number, z: number) =>
      !!realm && (realmGap(realm, x, z) < 0.12 || y > realmFloor(realm, x, z) + realm.grid.ceil * realm.scale - 0.4);
    // the land between you and the camera: a rise behind you lifts the camera over it (on a mountain slope it used to
    // sink into the hill and the player vanished behind the ground); what's left in the way brings the boom in
    if (!room) {
      let need = 0;
      for (let k = 3; k <= 12; k++) {
        const t = k / 12;
        const x = tx + (c.x - tx) * t, y = ty + (c.y - ty) * t, z = tz + (c.z - tz) * t;
        const under = groundHeight(x, z) + 0.55 - y;
        if (under > 0) need = Math.max(need, under / t);
      }
      need = Math.min(need, 7);
      lift.current = need > lift.current ? need : lift.current + (need - lift.current) * Math.min(1, dt * 3);
      c.y += lift.current;
    } else lift.current = 0;
    const inGround = (x: number, y: number, z: number) => !room && y < groundHeight(x, z) + 0.25;
    // (finer steps, and right up to the shoulder when a wall is just behind you: it used to stop at 15% of the boom,
    // which with your back to a fence or a hut left the camera inside the planks)
    for (let k = 1; k <= 24; k++) {
      const t = k / 24;
      const x = tx + (c.x - tx) * t, y = ty + (c.y - ty) * t, z = tz + (c.z - tz) * t;
      if (inBuilding(x, y, z, 0.3) || inRock(x, y, z, 0.2) || inRealmWall(x, y, z) || inGround(x, y, z)) {
        const back = Math.max(0.04, (k - 1.5) / 24);
        c.set(tx + (c.x - tx) * back, ty + (c.y - ty) * back, tz + (c.z - tz) * back);
        break;
      }
    }
    if (realm) c.y = Math.max(c.y, realmFloor(realm, c.x, c.z) + 0.4);
    else if (room) {
      // in a room: the camera stays under the beams and inside the walls
      c.y = Math.min(Math.max(c.y, ROOM_Y + 0.4), ROOM_Y + room.h - 0.5);
      c.x = Math.min(Math.max(c.x, room.ox - room.w / 2 + 0.35), room.ox + room.w / 2 - 0.35);
      c.z = Math.min(Math.max(c.z, room.oz - room.d / 2 + 0.35), room.oz + room.d / 2 - 0.35);
    } else c.y = Math.max(c.y, groundHeight(c.x, c.z) + 0.5);
    camera.position.copy(c);
    camera.lookAt(tx, ty, tz);
    if (juice.push > 0.001) {
      camera.position.x += juice.px * juice.push;
      camera.position.z += juice.pz * juice.push;
    }
    if (juice.trauma > 0.001) {
      const t = performance.now() * 0.045;
      const k = juice.trauma * juice.trauma * 0.35;
      camera.position.x += Math.sin(t * 1.3) * k;
      camera.position.y += Math.cos(t * 1.7) * k;
      camera.rotation.z += Math.sin(t * 1.1) * k * 0.08;
    }
    // 穿云狙: down the scope, the view closes in
    const scoped = sim.player.run?.id === 'snipe';
    scope.current += ((scoped ? 1 : 0) - scope.current) * Math.min(1, dt * 10);
    if (scope.current > 0.01) {
      const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
      const eye = viewEye.set(p[0] + fx * 0.25, p[1] + 1.62, p[2] + fz * 0.25);
      camera.position.lerp(eye, scope.current);
      camera.lookAt(eye.x + fx * 20, eye.y - Math.sin(cam.pitch - 0.25) * 6, eye.z + fz * 20);
    }
    // 端详: round to the face, close, a narrow lens; blended so it glides in and out
    if (look.blend > 0.002 && sim.fighters[look.id]) {
      const h = headOf(sim, look.id, look.head);
      const eye = viewEye.set(
        h.x + Math.sin(look.yaw) * Math.cos(look.pitch) * look.dist * -1,
        h.y + Math.sin(look.pitch) * look.dist,
        h.z + Math.cos(look.yaw) * Math.cos(look.pitch) * look.dist * -1,
      );
      const k = look.blend * look.blend * (3 - 2 * look.blend);
      camera.position.lerp(eye, k);
      const at = viewTarget.set(tx, ty, tz).lerp(h, k);
      camera.lookAt(at);
    }
    // talking (F by a villager): a two-shot that glides in from beside the pair, the one speaking over your shoulder,
    // both heads in frame; it eases out when the talk ends
    const talking = sim.fighters[sim.dialog];
    const voiceOnly = talking && sim.dialog === sim.kingIds[1] && Math.hypot(talking.pos[0]-p[0], talking.pos[2]-p[2]) > 6;
    const tk = talking && !voiceOnly && !look.on ? 1 : 0;
    talkCam.blend += (tk - talkCam.blend) * (1 - Math.exp(-dt * (tk ? 3 : 4.5)));
    if (talkCam.blend > 0.002) {
      if (tk && talkCam.id !== sim.dialog) {
        talkCam.id = sim.dialog;
        const me = sim.player.pos, them = sim.fighters[sim.dialog].pos;
        talkCam.side = (them[0] - me[0]) * Math.cos(cam.yaw) - (them[2] - me[2]) * Math.sin(cam.yaw) < 0 ? -1 : 1;
      }
      const o = sim.fighters[talkCam.id];
      if (o) {
        const me = headOf(sim, sim.player.id, talkCam.a), them = headOf(sim, talkCam.id, talkCam.b);
        const mid = talkMid.copy(me).lerp(them, 0.55);
        const dx = them.x - me.x, dz = them.z - me.z, L = Math.hypot(dx, dz) || 1;
        // from behind your shoulder, off to the side, a little above the eyes
        const side = talkCam.side;
        const eye = viewEye.set(
          me.x - (dx / L) * 1.6 + (-dz / L) * side * 1.25,
          Math.max(me.y, them.y) + 0.25,
          me.z - (dz / L) * 1.6 + (dx / L) * side * 1.25,
        );
        const k0 = talkCam.blend, k = k0 * k0 * (3 - 2 * k0);
        // a slow push in over the first seconds
        eye.lerp(mid, Math.min(0.18, sim.talkT * 0.06) * k);
        if (o.id === sim.kingIds[0] || o.id === sim.kingIds[2]) {
          eye.set(them.x + side * 1.7, them.y - 1.4, them.z - 5.52);
          mid.copy(them).y -= .5;
        }
        camera.position.lerp(eye, k);
        camera.lookAt(viewTarget.set(tx, ty, tz).lerp(mid, k));
      }
    } else if (!tk) talkCam.id = -1;
    // Side-on tracking keeps both staves in frame even when the duel circles the stage.
    if (sim.watchingDuel && visit && !event?.fighting) {
      const shot=processionShot(visit,camera.aspect);
      camera.position.set(shot.x,shot.y,shot.z);
      camera.lookAt(shot.tx,shot.ty,shot.tz);
    } else if (sim.watchingDuel && event?.fighting) {
      const shot = trackingShot(event.duel, camera.aspect);
      camera.position.set(shot.x, shot.y, shot.z);
      camera.lookAt(arena.x, shot.aim, arena.z);
    }
    const fov = 62 + juice.kick - scope.current * 40 - look.blend * 30 - talkCam.blend * 22;
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, -1);
  return null;
}

// The HUD ticks ten times a second. A rig follows its actor in useFrame and
// needs new props only if the simulation replaces that actor or its team/model.
const Actor = memo(({ sim, id }: { sim: Sim; id: number; actor: Sim['fighters'][number]; team: string }) => <Rig sim={sim} id={id} />);

export function Scene({ sim, version }: { sim: Sim; version: number }) {
  const bystanders = useRef<THREE.Group>(null);
  useFrame(() => { if (bystanders.current) bystanders.current.visible = !sim.watchingDuel; });
  void version; // bumps when the player's body changes (a hero picked)
  return (
    <>
      <Loop sim={sim} />
      <World sim={sim} />
      <KuhanLava sim={sim} />
      <Hansi sim={sim} />
      <group ref={bystanders}>
      {sim.fighters.filter((f) => !sim.kingIds.includes(f.id) && giantOf(f)?.look !== 'beast' && giantOf(f)?.look !== 'serpent').map((f) => (
        <Actor key={`${f.id}:${f.model}`} sim={sim} id={f.id} actor={f} team={f.team} />
      ))}
      <GiantBeasts sim={sim} />
      <GiantSerpent sim={sim} />
      {/* after the bodies: it sits on your shoulder bone as this frame's pose has it */}
      <Thrush sim={sim} />
      <Others sim={sim} />
      <Team sim={sim} />
      </group>
      <HouseFx sim={sim} />
      <Juice sim={sim} />
      {/* blows on the world: marks, dust, debris, grass, trees, light (render/env) */}
      <EnvFx sim={sim} />
      <Breakables sim={sim} />
      <Post sim={sim} />
      <PhotoCapture />
      <Warmup />
    </>
  );
}
