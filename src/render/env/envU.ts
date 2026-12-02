// The blows the grass and the trees feel (render/env): the last few impacts as uniforms (where, how far the shock
// spreads, when), and the marks left on the grass for a while (scorched, frosted, poisoned, trampled). The grass
// bends away from a blow as its shock ring runs out and lies flat where it struck; trees within reach shudder and
// sway back; scorched grass goes black and short, frosted white, poisoned yellow. Flora.tsx reads these.
import * as THREE from 'three';

export const N_IMP = 8;
export const N_MARK = 12;
export const ENV_U = {
  /** x, z, reach (m), born (FLORA_U.uTime's clock); born < 0: none */
  uImp: { value: Array.from({ length: N_IMP }, () => new THREE.Vector4(0, 0, 0, -99)) },
  /** x, z, radius, born */
  uMark: { value: Array.from({ length: N_MARK }, () => new THREE.Vector4(0, 0, 0, -999)) },
  /** 0 scorched, 1 frosted, 2 poisoned, 3 trampled */
  uMarkK: { value: Array.from({ length: N_MARK }, () => 0) },
};
let ii = 0, mi = 0;
export function pushImp(x: number, z: number, reach: number, t: number) {
  ENV_U.uImp.value[ii].set(x, z, reach, t);
  ii = (ii + 1) % N_IMP;
}
export function pushMark(x: number, z: number, r: number, t: number, k: 0 | 1 | 2 | 3) {
  // a mark close to one already there freshens it instead of taking another slot
  for (let j = 0; j < N_MARK; j++) {
    const m = ENV_U.uMark.value[j];
    if (ENV_U.uMarkK.value[j] === k && Math.hypot(m.x - x, m.y - z) < Math.max(m.z, r) * 0.6 && t - m.w < 40) {
      m.z = Math.max(m.z, r);
      m.w = t;
      return;
    }
  }
  ENV_U.uMark.value[mi].set(x, z, r, t);
  ENV_U.uMarkK.value[mi] = k;
  mi = (mi + 1) % N_MARK;
}

/** grass: bends away from fresh blows, lies flat under them; marks shorten and stain it (sets vEnv: burn, frost, poison) */
export const GRASS_ENV_V = /* glsl */ `
for (int i = 0; i < ${N_IMP}; i++) {
  vec4 im = uImp[i];
  float age = uTime - im.w;
  if (age < 0.0 || age > 2.6) continue;
  vec2 dv = tqW.xz - im.xy;
  float d = length(dv);
  float R = min(im.z, age * 16.0);
  float band = (1.0 - smoothstep(0.0, 2.2, abs(d - R))) * exp(-age * 1.6) * step(d, im.z + 2.0);
  float core = (1.0 - smoothstep(im.z * 0.3, im.z * 0.65, d)) * exp(-age * 1.1);
  float k = max(band, core) * tqH2;
  tqOff += normalize(dv + 1e-4) * k * 0.75;
  tqW.y -= k * 0.3;
}
vEnv = vec3(0.0);
for (int j = 0; j < ${N_MARK}; j++) {
  vec4 mk = uMark[j];
  float age = uTime - mk.w;
  if (age < 0.0 || age > 60.0) continue;
  float inside = (1.0 - smoothstep(mk.z * 0.55, mk.z, distance(tqW.xz, mk.xy))) * (1.0 - smoothstep(40.0, 60.0, age));
  if (inside <= 0.0) continue;
  float kk = uMarkK[j];
  float drop = kk < 0.5 ? 0.8 : kk < 2.5 ? 0.25 : 0.88;
  tqW.y = mix(tqW.y, tqIp.y + (tqW.y - tqIp.y) * (1.0 - drop), inside);
  if (kk < 0.5) vEnv.x = max(vEnv.x, inside * (age < 5.0 ? 2.0 - age / 5.0 : 1.0));
  else if (kk < 1.5) vEnv.y = max(vEnv.y, inside);
  else if (kk < 2.5) vEnv.z = max(vEnv.z, inside);
  else tqOff += normalize(tqW.xz - mk.xy + 1e-4) * inside * 0.25 * tqH2;
}`;
/** grass colour under the marks (vEnv.x above 1: still smouldering) */
export const GRASS_ENV_F = /* glsl */ `
float tqBurn = min(1.0, vEnv.x);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.05, 0.045) * (0.6 + vH), tqBurn * 0.92);
diffuseColor.rgb += vec3(1.0, 0.35, 0.05) * max(0.0, vEnv.x - 1.0) * smoothstep(0.6, 1.0, vH) * 2.0;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.93, 1.0), vEnv.y * 0.85);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.2) * (0.5 + vH * 0.6), vEnv.z * 0.75);`;

/** trees: within reach of a fresh blow they shudder and sway back (instance origin tqIp, wind weight aWind) */
export const TREE_ENV_V = /* glsl */ `
for (int i = 0; i < ${N_IMP}; i++) {
  vec4 im = uImp[i];
  float age = uTime - im.w;
  if (age < 0.0 || age > 3.0) continue;
  float range = 3.0 + im.z * 1.4;
  float d = distance(tqIp.xz, im.xy);
  if (d > range) continue;
  float amp = (1.0 - d / range) * exp(-age * 2.4) * min(1.2, im.z * 0.22) * aWind * aWind;
  vec2 away = normalize(tqIp.xz - im.xy + 1e-3);
  transformed.x += (sin(age * 21.0 + tqPh * 7.0) * 0.55 + away.x * 0.6) * amp;
  transformed.z += (cos(age * 17.0 + tqPh * 5.0) * 0.45 + away.y * 0.6) * amp;
}`;
