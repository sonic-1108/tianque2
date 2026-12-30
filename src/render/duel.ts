import * as T from 'three';
import { arena } from '../game/celestials';
import { phase } from '../game/royalVisit';
import { royal } from './royalFigures';
const { PI, sin, cos } = Math,
  TAU = 2 * PI;
type Actor = ReturnType<typeof royal>;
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
  const close = ease(Math.min(1, u / 0.52)) * ease(Math.min(1, (1 - u) / 0.48));
  const strike = Math.pow(close, 2),
    sweep = sin(TAU * u),
    air = sin(PI * Math.min(1, u / 0.52)) ** 2;
  const turn = [0.34, 0.58, 1.6, 0.5, 1.25, 1.9, 0.1][k];
  const angle =
    0.29 * sin(t * 0.5) +
    (PI * 2 * (round + ease(sec / 60))) / 3 +
    (round % 2 ? -1 : 1) * turn * sin(TAU * f) * sin(PI * f) ** 2;
  const range = 4.1 + sin(PI * f) ** 2 * [0.5, -1, 1, 1.1, -0.6, 1.7, 2.3][k];
  const x = cos(angle),
    z = sin(angle),
    pulse = (u - 0.52) * [2, 1.45, 1.85, 2.1, 1.6, 2, 1.05][k];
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
    const d =
      range * (1 - close) +
      close * (attack ? 1.48 : 1.75) +
      (!attack && u > 0.52 ? 1.05 * sin((PI * (u - 0.52)) / 0.48) ** 2 : 0);
    const hit = (attack ? 1 : 0.64) * strike;
    const spin =
      k === 4 || (k === 2 && attack) || (k === 3 && attack) || k === 5 || (k === 6 && round > 8)
        ? TAU * ease(Math.min(1, u / 0.49)) * (i ? -1 : 1)
        : 0;
    return {
      px: s * x * d,
      pz: s * z * d,
      y: jump * (k === 3 ? 4.1 : k === 6 ? 4.6 : 2.4),
      yaw: Math.atan2(-s * x, -s * z),
      stride: stride * (1 - jump) + jump * 0.8,
      hit,
      jump,
      spin,
      lean: sweep * (attack ? 0.93 : -0.34),
      attack,
    };
  });
  return { actors, pulse, k, angle, strike };
}
function light(geo: T.BufferGeometry, color: string) {
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
    }),
  );
}
export function duel() {
  const root = new T.Group();
  root.position.set(arena.x, arena.y, arena.z);
  const trails = ['#ffb134', '#52cfff'].map((color, i) => {
    const arc = light(new T.TorusGeometry(1.78, 0.068, 7, 42, 3.75), color),
      edge = light(new T.TorusGeometry(1.91, 0.018, 6, 42, 3.5), '#ffffff');
    const ring = light(new T.TorusGeometry(1, 0.016, 6, 64), color);
    arc.add(edge);
    root.add(arc, ring);
    const comet = light(new T.IcosahedronGeometry(1, 1), color);
    const seal = light(new T.TorusGeometry(1, 0.024, 8, 72), color);
    root.add(comet, seal);
    const echoes = [-1, 1].map((s) => {
      const ghost = light(new T.CylinderGeometry(0.044, 0.044, 3.4, 8), color);
      root.add(ghost);
      return { ghost, s };
    });
    return { arc, edge, ring, echoes, comet, seal };
  });
  const shadows = [0, 1].map(() => {
    const disc = new T.Mesh(
      new T.CircleGeometry(0.71, 32),
      new T.MeshBasicMaterial({ color: '#000310', transparent: true, depthWrite: false }),
    );
    disc.rotation.x = -PI / 2;
    root.add(disc);
    return disc;
  });
  const burst = light(new T.IcosahedronGeometry(1, 1), '#fff4be');
  root.add(burst);
  const sparks = Array.from({ length: 32 }, (_, j) => {
    const beam = light(new T.OctahedronGeometry(), j % 2 ? '#9be8ff' : '#ffcb5c');
    root.add(beam);
    return beam;
  });
  function update(t: number, pair: Actor[]) {
    const { actors, pulse, k, angle, strike } = choreography(t);
    const v = Math.min(1, Math.max(0, pulse * 2.25)),
      flash = pulse < 0 ? 0 : 1 - v;
    actors.forEach(({ px, pz, y, yaw, hit, jump, spin, lean, attack, stride }, i) => {
      const a = pair[i],
        { arc, edge, ring, echoes, comet, seal } = trails[i];
      shadows[i].position.set(px, 0.038, pz);
      shadows[i].material.opacity = 0.56 / (1 + y);
      a.root.position.set(arena.x + px, arena.y + y, arena.z + pz);
      a.root.rotation.y = yaw;
      a.pose(t, 0, hit, spin, jump, lean, 0, stride);
      arc.position.set(px, 1.68 + y, pz);
      arc.rotation.set(i ? -0.5 : 0.5, yaw + PI / 2 + lean, hit * 2.5 + spin, 'YXZ');
      arc.material.opacity = edge.material.opacity = (attack ? 0.93 : 0.42) * Math.sqrt(strike);
      // The final exchange sends two charged seals toward the point of impact.
      const power = k === 6 ? Math.max(0, 1 - Math.abs(pulse) * 2.4) : 0;
      comet.visible = seal.visible = power > 0;
      if (power > 0) {
        const advance = Math.min(1, power * 1.06);
        comet.position.set(px * (1 - advance), 1.95 + y * (1 - advance), pz * (1 - advance));
        comet.scale.setScalar(0.73 * power);
        comet.material.opacity = power;
        seal.position.set(px * 0.7, 2 + y, pz * 0.7);
        seal.rotation.set(0, yaw, spin);
        seal.scale.setScalar(0.1 + power * 2.18);
        seal.material.opacity = power;
      }
      ring.position.set(0, 0.09 + i * 0.045, 0);
      ring.rotation.set(PI / 2, 0, 0);
      ring.scale.setScalar(0.1 + v * (k === 6 ? 13 : i ? 7 : 5));
      ring.material.opacity = flash;
      for (const { ghost, s } of echoes) {
        ghost.visible = ((k === 2 && i === 1) || k === 5) && strike > 0.002;
        ghost.position.set(px - s * 2 * sin(angle), y + 2, pz + s * 2 * cos(angle));
        ghost.rotation.set(hit + spin + s * 0.48, yaw, lean, 'YXZ');
        ghost.material.opacity = Math.sqrt(strike) * 0.84;
      }
    });
    burst.position.y = 1.95;
    burst.scale.setScalar(0.001 + flash ** 3 * (k === 6 ? 2.25 : 0.85));
    burst.material.opacity = flash;
    sparks.forEach((p, j) => {
      const a = j * 2.4,
        r = (0.2 + v * (k === 6 ? 9 : 4)) * (0.65 + 0.3 * sin(j * 17));
      p.position.set(r * cos(a), 1.94 + r * (sin(7 * j) + 0.3) - v * v, r * sin(a));
      p.lookAt(arena.x, arena.y + 1.94, arena.z);
      p.scale.set(0.04, 0.04, 0.4 + v * 0.35);
      p.material.opacity = flash;
      p.visible = flash > 0;
    });
  }
  return { root, update };
}
