import * as T from 'three';
import { giantCast, giantPhase, type Tele } from '../../game/giants';
import type { Sim } from '../../game/sim';

const { sin, cos, PI } = Math,
  tau = 2 * PI;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const N = 48,
  strips = 24 * 7,
  size = strips * (N + 1) * 2;
const hues: Record<string, string> = {
  water: '#50dbff',
  ice: '#91faff',
  lava: '#ff7025',
  gold: '#ffd36b',
  rocks: '#ffa571',
};

// The simulation keeps each mark for half a second after the hit. Draw the
// entire cast from that clock, including late joins, without spawning timers.
export function giantTrails() {
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(size * 3), 3).setUsage(T.DynamicDrawUsage);
  const rgb = new T.BufferAttribute(new Float32Array(size * 4), 4).setUsage(T.DynamicDrawUsage);
  const indices = [];
  for (let i = 0; i < size; i += 2) if ((i / 2) % (N + 1) !== N) indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', rgb);
  geometry.setIndex(indices);
  geometry.setDrawRange(0, 0);
  const material = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexColors: true,
    toneMapped: false,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  const tint = new T.Color(),
    hot = new T.Color(),
    pale = new T.Color('#fff5dd');
  let cursor = 0;
  function edge(x: number, y: number, z: number, dx: number, dy: number, dz: number, opacity: number) {
    pos.setXYZ(cursor, x, y, z);
    pos.setXYZ(cursor + 1, x + dx, y + dy, z + dz);
    rgb.setXYZW(cursor, hot.r, hot.g, hot.b, opacity);
    rgb.setXYZW(cursor + 1, tint.r, tint.g, tint.b, 0.052 * opacity);
    cursor += 2;
  }
  function cast(t: Tele, y: number, fx: string, phase: number) {
    const dt = t.t - t.wind,
      k = clamp(t.t / t.wind),
      hit = clamp((dt + 0.075) / 0.52),
      fade = 1 - hit ** 1.8;
    const pulse = clamp((dt + 0.3) / 0.3) * fade,
      r = t.r;
    const level = 1 + 0.15 * (phase - 1);
    tint.set(hues[fx] ?? t.color);
    hot.copy(tint).lerp(pale, 0.29 + 0.56 * pulse);
    const x = t.x,
      z = t.z,
      a = t.yaw,
      s = sin(a),
      c = cos(a);
    const water = fx === 'water';
    if (t.shape === 'line') {
      // Twin helical filaments tighten into a hot centreline, travelling forward.
      const head = r * clamp((dt + 0.25) / 0.3);
      for (const side of [-1, 0, 1]) {
        if (!side && dt < -0.25) continue;
        for (let j = 0; j <= N; j++) {
          const u = j / N,
            d = u * r,
            wave = u * 11 - k * 7 - dt * 4;
          const trail = clamp(1 - Math.abs(d - head) / Math.max(3, r * 0.53)) * clamp((dt + 0.25) * 7);
          const width = t.r2 * side * (0.85 - 0.53 * trail) * (0.91 + 0.09 * cos(wave));
          const height = (0.14 + k * 0.25 + trail * (1.1 + 0.68 * side * sin(wave))) * level;
          edge(
            x - s * d + c * width,
            y + height,
            z - c * d - s * width,
            -c * width * 0.46,
            (side ? -0.8 : 0.81) * height,
            s * width * 0.46,
            (side ? 0.46 * k + 0.53 * trail : trail) * fade,
          );
        }
      }
    } else if (t.shape === 'cone') {
      const sweep = clamp((dt + 0.32) / 0.41);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j <= N; j++) {
          const u = j / N,
            angle = a + (2 * u - 1) * t.r2;
          const lobe = Math.exp(-((u - sweep) ** 2) * 11);
          const radius = r * (0.96 - 0.16 * i + 0.037 * sin(u * PI)) * (0.73 + 0.27 * k);
          const h = (0.28 + 0.6 * i + 1.1 * u + 0.24 * sin(u * tau)) * level;
          const dx = -sin(angle),
            dz = -cos(angle);
          edge(
            x + dx * radius,
            y + h,
            z + dz * radius,
            -dx * r * 0.24,
            -0.35,
            -dz * r * 0.24,
            Math.sin(u * PI) ** 0.45 * (0.2 * k + 0.8 * lobe * clamp((dt + 0.32) * 6)) * fade,
          );
        }
    } else {
      const inner = t.shape === 'ring' ? t.r2 : 0;
      const sweep = clamp((dt + 0.045) * 3.3);
      for (let layer = 0; layer < 3; layer++) {
        const rim = layer === 0;
        const radius = inner + (r - inner) * (rim ? 0.98 : clamp(sweep * (1 - (layer - 1) * 0.16)));
        if (!rim && sweep === 0) continue;
        for (let j = 0; j <= N; j++) {
          const u = j / N,
            angle = tau * u,
            crest = sin(angle * (water ? 7 : 12) + t.t * 5 + layer);
          const h =
            (rim ? 0.12 + k * k * 0.38 : (0.35 + 1.4 * pulse) * (1 + 0.46 * crest) * clamp(sweep * 6)) *
            (1 - 0.23 * layer) *
            level;
          const dx = sin(angle),
            dz = cos(angle);
          edge(
            x + dx * radius,
            y + 0.08 + h,
            z + dz * radius,
            -dx * h * 0.66,
            -h,
            -dz * h * 0.66,
            (0.24 * k + 0.63 * pulse) * fade,
          );
        }
      }
      if (t.shape === 'circle') {
        // Inward wisps over the impact point, followed by a plunging seal.
        for (const side of [-1, 1]) {
          for (let j = 0; j <= N; j++) {
            const u = j / N,
              angle = t.t * 3.4 + u * 4.8 + (side < 0 ? PI : 0);
            const d = r * (0.88 - 0.74 * u) * (1 - 0.43 * k);
            const h = u * u * (water ? 1.7 : 4.5) * k + u * 0.3;
            edge(
              x + sin(angle) * d,
              y + 0.15 + h,
              z + cos(angle) * d,
              0,
              0.08 + 0.51 * k,
              0,
              0.78 * k * fade * sin(PI * u),
            );
          }
        }
        if (!water && dt > -0.34) {
          for (const angle of [0, PI * 0.5])
            for (let j = 0; j <= N; j++) {
              const u = j / N,
                shaft = Math.max(0, -dt * 24) + u * 8,
                wide = (0.18 + 0.82 * pulse) * (1 + 0.19 * sin(18 * u + t.t * 4));
              edge(x, y + shaft, z, cos(angle) * wide, 0, sin(angle) * wide, clamp((dt + 0.34) * 6) * fade * (1 - u));
            }
        }
      }
    }
  }
  function update(s: Sim) {
    cursor = 0;
    for (let i = 0; i < Math.min(24, s.teles.length); i++) {
      const t = s.teles[i],
        owner = s.fighters[t.owner];
      if (
        !owner ||
        owner.hp <= 0 ||
        t.t > t.wind + 0.44 ||
        t.wind <= 0 ||
        Math.hypot(s.player.pos[0] - t.x, s.player.pos[2] - t.z) > 90
      )
        continue;
      const move = giantCast(owner);
      if (!move) continue;
      cast(t, s.floorAt(t.x, t.z) + 0.16, move.m.fx, giantPhase(owner));
    }
    mesh.visible = cursor > 0;
    geometry.setDrawRange(0, (cursor / (2 * (N + 1))) * N * 6);
    if (cursor)
      for (const attr of [pos, rgb]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, cursor * attr.itemSize);
        attr.needsUpdate = true;
      }
  }
  return {
    mesh,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
