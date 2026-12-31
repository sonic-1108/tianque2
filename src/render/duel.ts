import * as T from 'three';
import { arena } from '../game/celestials';
import { phase } from '../game/royalVisit';
import type { monkeyKing } from './monkeyKings';
const { PI, sin, cos } = Math,
  TAU = 2 * PI;
type Actor = Pick<ReturnType<typeof monkeyKing>, 'root' | 'pose'>;
// A pure clock sample: never integrate across hidden tabs or wait for a host to start a round.
export function choreography(t: number) {
  const round = Math.floor(t / 60),
    sec = t % 60,
    k = phase(t),
    start = [0, 8, 17, 26, 37, 48, 57, 60];
  const f = (sec - start[k]) / (start[k + 1] - start[k]);
  // The later rounds accelerate combinations, change leads and alternate aerial counters.
  const beats = [2, 5, 3, 2, 4, 3, 1][k] + (k === 6 ? 0 : (round + k) % 3),
    cycle = f * beats,
    beat = Math.floor(cycle),
    u = cycle - beat;
  const lead = k === 2 ? 1 : k === 3 ? 0 : (beat + round) % 2;
  const ease = (v: number) => 0.5 - 0.5 * cos(PI * v);
  const close = ease(Math.min(1, (u / 0.52) ** 1.72)) * ease(Math.min(1, (1 - u) / 0.48));
  const strike = Math.pow(close, 2),
    recoil = sin(PI * Math.min(1, Math.max(0, (u - 0.52) / 0.34))) ** 2,
    air = sin(PI * Math.min(1, u / 0.52)) ** 2;
  const turn = [0.34, 0.58, 1.6, 0.5, 1.25, 1.9, 0.1][k];
  const angle =
    0.29 * sin(t * 0.5) +
    (PI * 2 * (round + ease(sec / 60))) / 3 +
    (round % 2 ? -1 : 1) * turn * sin(TAU * f) * sin(PI * f) ** 2;
  const range = 6.78 + sin(PI * f) ** 2 * [0.5, -1, 1, 1.1, -0.6, 1.7, 2.3][k];
  const x = cos(angle),
    z = sin(angle),
    age = ((u - 0.52) * (start[k + 1] - start[k])) / beats;
  const stride = sin(u * TAU * (k === 1 ? 2 : 4)) * sin(PI * u);
  const actors = [0, 1].map((i) => {
    const s = i === 0 ? -1 : 1,
      attack = lead === i || k === 4 || k === 6;
    const flying =
      k === 5 ||
      (k === 6 && round > 8) ||
      (k === 1 && round % 3 === 2 && !attack) ||
      (k === 3 && attack) ||
      (k === 2 && !attack);
    const jump = flying ? air : 0;
    const bank = (attack ? 1 : -0.45) * air + (attack ? -0.4 : 1) * recoil;
    const side = s * 1.56 * bank;
    const load = (attack ? 1 : 0.58) * air;
    const stagger = (attack ? 0.24 : 1) * recoil;
    const d =
      range * (1 - close) +
      close * (attack ? 3.08 : 3.5) +
      0.64 * load +
      (!attack && u > 0.52 ? 1.76 * sin((PI * (u - 0.52)) / 0.48) ** 2 : 0);
    const hit = (attack ? 1 : 0.64) * strike;
    const spin =
      k === 4 || (k === 2 && attack) || (k === 3 && attack) || k === 5 || (k === 6 && round > 8)
        ? TAU * ease(Math.min(1, u / 0.49)) * (i ? -1 : 1)
        : 0;
    return {
      px: s * x * d - z * side,
      pz: s * z * d + x * side,
      y: jump * (k === 3 ? 4.1 : k === 6 ? 5.6 : attack ? 4.7 : 2.3),
      yaw: Math.atan2(-s * x, -s * z) + 0.48 * bank,
      stride: stride * (1 - jump) * (1 - strike) + jump * 1.27 + strike * (attack ? 1.12 : -0.94),
      hit,
      jump,
      spin,
      lean: -1.02 * load + 0.47 * hit + 0.58 * stagger,
      load,
      stagger,
      attack,
    };
  });
  return { actors, age, k, angle, strike, range };
}
// A swept strip connects actual ferrule positions. Sample age, not frame count, controls length.
const add = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending };
const origin = new T.Vector3(arena.x, arena.y, arena.z);
export function trackingShot(t: number, aspect: number) {
  const { angle, actors, age, k, range } = choreography(t);
  const side = angle + 0.34 * sin(t * 0.61);
  const reach = range,
    height = Math.max(actors[0].y, actors[1].y);
  const radius = Math.max(10.9, ((reach + 3.1) * 1.81) / Math.min(1.62, aspect)) + 0.11 * height;
  const kick = age > 0 ? sin(age * 31) * Math.exp(-age * 12) * (k === 6 ? 0.48 : 0.22) : 0;
  return {
    x: arena.x + radius * sin(side),
    y: arena.y + 4.48 + 1.7 * sin(t * 0.6) + 0.25 * height + kick,
    z: arena.z - radius * cos(side),
    aim: arena.y + 4.16 + 0.45 * height,
  };
}
function staffTrail(blue: boolean) {
  const count = 22,
    rows = 6,
    geo = new T.PlaneGeometry(1, 1, rows, count - 1);
  const pos = geo.attributes.position,
    colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', colors);
  const ribbon = new T.Mesh(geo, new T.MeshBasicMaterial({ ...add, vertexColors: true }));
  ribbon.frustumCulled = false;
  const tint = blue ? '#2896ff' : '#ff4915';
  const range = [
    new T.Color(tint).multiplyScalar(0.01),
    new T.Color(tint).multiplyScalar(0.15),
    new T.Color(tint).multiplyScalar(0.4),
    new T.Color(tint).multiplyScalar(0.76),
    new T.Color(blue ? '#a0efff' : '#ffe669').multiplyScalar(1.46),
    new T.Color(tint).multiplyScalar(0.39),
    new T.Color(0),
  ];
  const history = Array.from({ length: count }, () => ({ p: new T.Vector3(), d: new T.Vector3(), t: -1 }));
  const tmp = new T.Vector3();
  let last = -1;
  function update(staff: T.Object3D, t: number, intensity: number) {
    staff.updateWorldMatrix(true, false);
    if (t <= last || t - last > 0.24) for (const frame of history) frame.t = -1;
    if (t - last >= 0.009 || t <= last) {
      history.unshift(history.pop()!);
      last = t;
    }
    const h = history[0];
    h.p.set(0, 2.26, 0).applyMatrix4(staff.matrixWorld).sub(origin);
    h.d.set(0, 1, 0).transformDirection(staff.matrixWorld);
    h.t = t;
    let size = 0;
    for (let j = 0; j < count; j++) {
      const frame = history[j],
        age = (t - frame.t) / 0.29;
      if (frame.t < 0 || age > 1) break;
      size++;
      for (let k = 0; k <= rows; k++) {
        const i = j * (rows + 1) + k,
          weight = (1 - age) ** 1.13;
        tmp.copy(frame.p).addScaledVector(frame.d, (k - 4) * 0.68 * (1 - 0.72 * age));
        const c = range[k];
        pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
        colors.setXYZ(i, c.r * weight, c.g * weight, c.b * weight);
      }
    }
    ribbon.visible = size > 1;
    geo.setDrawRange(0, Math.max(0, size - 1) * rows * 6);
    ribbon.material.opacity = intensity;
    pos.needsUpdate = colors.needsUpdate = true;
    // Lightning on the silver staff, narrow twisting fire filaments on the gold.

    return h;
  }
  return { ribbon, update };
}
function staffEnergy(blue: boolean) {
  const n = 54,
    geo = new T.PlaneGeometry(1, 1, 1, n);
  const pos = geo.attributes.position,
    mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ ...add, color: blue ? '#9beaff' : '#ffb83b' }));
  mesh.frustumCulled = false;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    p = new T.Vector3(),
    Y = new T.Vector3(0, 1, 0),
    X = new T.Vector3(1, 0, 0);
  function update(t: number, tip: T.Vector3, d: T.Vector3, power: number) {
    mesh.visible = power > 0.016;
    if (!mesh.visible) return;
    a.crossVectors(d, Math.abs(d.y) > 0.98 ? X : Y).normalize();
    b.crossVectors(d, a);
    for (let j = 0; j <= n; j++) {
      const f = j / n,
        angle = 34 * f - t * 18,
        r = (0.115 + 0.187 * power) * sin(PI * f);
      const jitter = blue ? 0.146 * sin(321 * j + Math.floor(t * 29)) : 0;
      p.copy(tip)
        .addScaledVector(d, -7.55 * f)
        .addScaledVector(a, r * cos(angle) + jitter)
        .addScaledVector(b, r * sin(angle) + jitter * 0.73);
      const w = (0.014 + 0.035 * power) * sin(PI * f);
      for (let k = 0; k < 2; k++) {
        const h = k ? w : -w;
        pos.setXYZ(2 * j + k, p.x + a.x * h, p.y + a.y * h, p.z + a.z * h);
      }
    }
    mesh.material.opacity = 0.32 + 0.65 * power;
    pos.needsUpdate = true;
  }
  return { mesh, update };
}
function shockWave(color: string, seed: number) {
  const geo = new T.PlaneGeometry(1, 1, 144, 5),
    pos = geo.attributes.position;
  const colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', colors);
  const wave = new T.Mesh(geo, new T.MeshBasicMaterial({ ...add, vertexColors: true }));
  wave.frustumCulled = false;
  const base = new T.Color(color);
  for (let j = 0; j <= 144; j++) {
    const a = (TAU * j) / 144,
      noise = 0.7 + 0.18 * sin(19 * a + seed) + 0.12 * sin(37 * a);
    for (let k = 0; k < 6; k++) {
      const h = [0, 0.06, 0.17, 0.97, 0.24, 0][k] * noise;
      const r = [0.66, 0.8, 0.942, 0.991, 1, 1.038][k] + 0.012 * sin(22 * a + seed) + 0.006 * sin(44 * a);
      const ix = k * 145 + j;
      pos.setXYZ(ix, r * cos(a), 0.035 + 0.016 * sin(a * 17 + seed) + 0.008 * sin(a * 34), r * sin(a));
      colors.setXYZ(ix, base.r * h, base.g * h, base.b * h);
    }
  }
  return wave;
}
function crescent(blue: boolean) {
  const geo = new T.PlaneGeometry(1, 1, 80, 5),
    pos = geo.attributes.position;
  const colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3);
  geo.setAttribute('color', colors);
  const tint = new T.Color(blue ? '#1984ff' : '#ff4313'),
    edge = new T.Color(blue ? '#86ffff' : '#ffe17e');
  for (let i = 0; i <= 80; i++) {
    const u = i / 80,
      env = sin(PI * u) ** 1.4,
      a = (u - 0.5) * 3.6 + (blue ? PI : 0);
    for (let j = 0; j < 6; j++) {
      const k = j * 81 + i,
        r = 1 - [0.29, 0.18, 0.069, 0.018, 0, -0.035][j] * env;
      const col = j === 3 ? edge : tint,
        intensity = [0, 0.13, 0.48, 1.21, 0.42, 0][j] * env;
      pos.setXYZ(k, cos(a) * r, sin(a) * r, 0.28 * sin(a * 2));
      colors.setXYZ(k, col.r * intensity, col.g * intensity, col.b * intensity);
    }
  }
  const arc = new T.Mesh(geo, new T.MeshBasicMaterial({ ...add, vertexColors: true }));
  arc.position.y = 4.26;
  arc.rotation.order = 'YXZ';
  return arc;
}
export function duel() {
  const root = new T.Group();
  root.position.copy(origin);
  const trails = [false, true].map((blue) => {
    const sweep = staffTrail(blue),
      charge = staffEnergy(blue);
    const ring = shockWave(blue ? '#66cfff' : '#ffaf38', blue ? 1 : 4);
    const shadow = new T.Mesh(
      new T.CircleGeometry(1.27, 36),
      new T.MeshBasicMaterial({ color: '#000310', transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -PI / 2;
    const arc = crescent(blue);
    root.add(sweep.ribbon, charge.mesh, ring, shadow, arc);
    return { sweep, charge, shadow, ring, arc };
  });
  // Two instanced draws for the entire burst, with gravity and a separate hot core.
  const sparks = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({ ...add }), 188);
  const dust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ ...add }), 74);
  sparks.frustumCulled = dust.frustumCulled = false;
  const dummy = new T.Object3D(),
    color = new T.Color(),
    zAxis = new T.Vector3(0, 0, 1),
    v = new T.Vector3();
  const flare = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ ...add, color: '#fff1c5' }));
  const light = new T.PointLight('#ffca7c', 0, 11);
  light.position.set(0, 4.26, 0);
  flare.position.copy(light.position);
  root.add(sparks, dust, flare, light);
  const rand = (j: number) => {
    const a = sin(j * 98.237 + 3.56) * 4897;
    return a - Math.floor(a);
  };
  const clash = (t: number, age: number, ultimate: boolean) => {
    const duration = ultimate ? 0.99 : 0.67,
      f = Math.min(1, Math.max(0, age / duration));
    const glow = age >= 0 ? (1 - f) ** 2 : 0;
    sparks.visible = dust.visible = flare.visible = glow > 0.0001;
    light.intensity = glow ** 3 * (ultimate ? 112 : 65);
    if (!sparks.visible) return;
    flare.scale.setScalar(0.024 + glow ** 6 * (ultimate ? 0.43 : 0.22));
    flare.material.opacity = glow;
    const event = Math.round((t - age) * 100);
    for (let j = 0; j < sparks.count; j++) {
      const a = 2.39996 * j + event,
        vel = (ultimate ? 23 : 16) * (0.12 + 0.88 * rand(j + 3));
      const speed = vel * (1 - 0.48 * f),
        vy = (rand(j + 5) - 0.41) * vel * 1.72;
      v.set(cos(a) * speed, vy - 11 * age, sin(a) * speed);
      dummy.position.set(v.x * (age + 0.037), 4.26 + (age + 0.037) * (vy - 8 * age), v.z * (age + 0.037));
      dummy.quaternion.setFromUnitVectors(zAxis, v.normalize());
      const width = (0.012 + rand(j + 17) * 0.038) * (1 - f);
      dummy.scale.set(width, width, width * (3 + rand(j + 13) * 22));
      dummy.updateMatrix();
      sparks.setMatrixAt(j, dummy.matrix);
      color.set(j % 3 === 0 ? '#8ce6ff' : j % 3 === 1 ? '#ff7824' : '#ffe386').multiplyScalar(1.7 * (1 - f));
      sparks.setColorAt(j, color);
    }
    for (let j = 0; j < dust.count; j++) {
      const a = 2.4 * j + event,
        r = (ultimate ? 13 : 8) * (1 - (1 - f) ** 2) * (0.63 + 0.37 * rand(j));
      dummy.position.set(r * cos(a), 0.16 + sin(f * PI) * rand(j + 4) * 1.83, r * sin(a));
      dummy.rotation.set(t * 3, a, t * 2);
      const size = 0.014 + 0.058 * rand(j + 5);
      dummy.scale.set(size, size * 1.7, size);
      dummy.updateMatrix();
      dust.setMatrixAt(j, dummy.matrix);
      dust.setColorAt(j, color.set(j % 2 ? '#feb340' : '#78bdff').multiplyScalar(glow));
    }
    for (const group of [sparks, dust]) {
      group.instanceMatrix.needsUpdate = true;
      if (group.instanceColor) group.instanceColor.needsUpdate = true;
    }
  };
  function update(t: number, pair: Actor[]) {
    const { actors, k, strike, age, angle } = choreography(t);
    let ready = true;
    actors.forEach(({ px, pz, y, yaw, hit, jump, spin, lean, attack, stride, load, stagger }, i) => {
      const actor = pair[i],
        { shadow, sweep, charge, ring, arc } = trails[i];
      actor.root.position.set(arena.x + px, arena.y + y, arena.z + pz);
      actor.root.rotation.y = yaw;
      actor.pose(
        t,
        0,
        hit,
        spin,
        jump,
        lean,
        0,
        stride,
        T.MathUtils.smoothstep(strike, 0.48, 0.993),
        Math.hypot(px, pz),
        0,
        load,
        stagger,
      );
      const weapon = actor.root.getObjectByName('magic-staff');
      if (!weapon) {
        ready = false;
        return;
      }
      const intensity = Math.min(
        1,
        (attack ? 0.94 : 0.54) * Math.sqrt(strike) +
          0.77 * Math.abs(sin(spin * 0.5)) +
          0.51 * jump +
          0.67 * load +
          0.32 * stagger,
      );
      const tip = sweep.update(weapon, t, intensity);
      charge.update(t, tip.p, tip.d, intensity);
      shadow.position.set(px, 0.063, pz);
      shadow.material.opacity = 0.49 / (1 + y);
      const bloom = age / (k === 6 ? 0.71 : 0.44);
      arc.visible = bloom >= 0 && bloom < 1;
      if (arc.visible) {
        arc.scale.setScalar(1.06 + (k === 6 ? 7.4 : 4.43) * (1 - (1 - bloom) ** 2));
        arc.rotation.set(0.37 * sin(k * 1.8) + 0.3, -angle, 1.03 + 1.94 * bloom + 0.48 * k);
        arc.material.opacity = (1 - bloom) ** 1.25;
      }
      const f = (age - i * 0.066) / (k === 6 ? 1.05 : 0.73);
      ring.visible = f > 0 && f < 1;
      if (ring.visible) {
        const r = 1.3 + (k === 6 ? 15 : 11) * (1 - (1 - f) ** 2);
        ring.scale.set(r, 3 + i, r);
        ring.position.y = 0.073;
        ring.material.opacity = (1 - f) ** 1.31;
      }
    });
    clash(t, ready ? age : -1, k === 6);
  }
  return { root, update };
}
