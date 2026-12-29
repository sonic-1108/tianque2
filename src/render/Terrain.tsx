import { trailDist } from '../game/falls';
// The 2 km landscape: the ground in 125 m chunks whose detail drops with distance (rebuilt a few per frame as you
// move), coloured by height and slope with fine noise in the shader; lakes; forests of instanced trees; the sky.

import { Water, RiverLife } from './Water';
import { landDetail } from './landDetail';
import { SEASON_U, WATER_U, withSnow } from './season';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Sky, mergeVertices } from 'three-stdlib';
import { GROUND_CELL, ICE, INNER_R, SNOW_Y, VILLAGE_R, WATER_Y, WORLD_R, biomeAt, groundHeight, noise, pathDist, snowTrailDist } from '../game/world';
import { DENS, DEN_R } from '../game/foes';

import { PLACES } from '../game/places';

import { Grass, Shrubs, Trees } from './Flora';
import { worldRocks } from '../game/rocks';
export { GRASS } from './Flora';
import type { Sim } from '../game/sim';

// chunks of 128 m laid on the physics grid (world.ts, 4 m): up close a chunk's corners are the grid's own points and
// its triangles split the same way groundHeight reads them, so what you see is exactly what you stand on
const CH = 128;
const NCH = Math.ceil((WORLD_R * 2 + 200) / CH);
const ORIGIN = -WORLD_R - Math.ceil((NCH * CH - WORLD_R * 2) / 2 / GROUND_CELL) * GROUND_CELL;
const LODS = [32, 16, 8, 4]; // segments per chunk side: 4, 8, 16, 32 m
const lodFor = (d: number) => (d < 220 ? 0 : d < 480 ? 1 : d < 900 ? 2 : 3);

/** what the ground is made of here, for the shader: r = road / trampled path, g = bare dirt (village square,
 *  den grounds), b = wet shore. Everything else (grass, rock, snow) the shader works out from height, slope and noise. */
function maskAt(x: number, z: number, h: number, out: THREE.Color) {
  const pd = Math.min(pathDist(x, z), trailDist(x,z), snowTrailDist(x, z) + 1); // 雪岭山道 shows as a trodden path too
  const road = Math.min(1, Math.max(0, (4.5 - pd) / 2.5));
  let bare = 0;
  const rv = Math.hypot(x, z);
  if (rv < VILLAGE_R + 10) bare = Math.min(1, (VILLAGE_R + 10 - rv) / 10) * 0.85;
  for (const d of DENS) {
    if (Math.abs(d.x - x) > DEN_R + 8 || Math.abs(d.z - z) > DEN_R + 8) continue;
    const dd = Math.hypot(d.x - x, d.z - z);
    if (dd < DEN_R + 8) bare = Math.max(bare, Math.min(1, (DEN_R + 8 - dd) / 8));
  }
  for (const p of PLACES) {
    if (Math.abs(p.x - x) > p.pad + 6 || Math.abs(p.z - z) > p.pad + 6) continue;
    const dd = Math.hypot(p.x - x, p.z - z);
    if (dd < p.pad + 6) bare = Math.max(bare, Math.min(1, (p.pad + 6 - dd) / 8) * 0.8);
  }
  const shore = h < WATER_Y + 1.4 ? Math.min(1, (WATER_Y + 1.4 - h) / 1.2) : 0;
  out.setRGB(road, bare, shore);
}

// Only four topologies exist. Reuse the index data across chunks and LOD changes,
// but keep separate BufferAttributes so disposing one chunk cannot evict another.
const layouts = new Map<number, { indices: Uint16Array; rim: number[] }>();
function chunkLayout(segs: number) {
  const cached = layouts.get(segs);
  if (cached) return cached;
  const n = segs + 1, indices: number[] = [], rim: number[] = [];
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * n + j, b = a + n;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // One closed skirt follows the perimeter. Adjacent spans share bottom vertices.
  for (let i = 0; i < segs; i++) rim.push(i);
  for (let i = 0; i < segs; i++) rim.push(i * n + segs);
  for (let i = segs; i > 0; i--) rim.push(segs * n + i);
  for (let i = segs; i > 0; i--) rim.push(i * n);
  for (let k = 0; k < rim.length; k++) {
    const next = (k + 1) % rim.length;
    const a = rim[k], b = rim[next], a2 = n * n + k, b2 = n * n + next;
    indices.push(a, b, a2, b, b2, a2, a, a2, b, b, a2, b2);
  }
  const layout = { indices: new Uint16Array(indices), rim };
  layouts.set(segs, layout);
  return layout;
}

export function buildChunk(ci: number, cj: number, segs: number) {
  const x0 = ORIGIN + ci * CH;
  const z0 = ORIGIN + cj * CH;
  const n = segs + 1;
  const step = CH / segs;
  const { indices, rim } = chunkLayout(segs);
  const verts = n * n + rim.length;
  const pos = new Float32Array(verts * 3);
  const nor = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  const bio = new Float32Array(verts * 4);
  const shelter = new Uint8Array(verts);
  const bb: [number, number, number, number] = [0, 0, 0, 0];
  const c = new THREE.Color();
  const e = 1.5;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const x = x0 + i * step;
      const z = z0 + j * step;
      const h = groundHeight(x, z);
      const k = i * n + j;
      const offset = k * 3;
      pos[offset] = x;
      pos[offset + 1] = h;
      pos[offset + 2] = z;
      const right = groundHeight(x + e, z), left = groundHeight(x - e, z);
      const north = groundHeight(x, z - e), south = groundHeight(x, z + e);
      const hx = right - left, hz = south - north;
      // A concave bend sees less sky. Reuse the normal samples at every LOD.
      const hollow = Math.max(0, right + left + north + south - 4 * h);
      shelter[k] = Math.round(255 * hollow / (hollow + 3.5));
      const nx = -hx, ny = 2 * e, nz = -hz;
      const l = Math.hypot(nx, ny, nz);
      nor[offset] = nx / l;
      nor[offset + 1] = ny / l;
      nor[offset + 2] = nz / l;
      maskAt(x, z, h, c);
      c.toArray(col, offset);
      bio.set(biomeAt(x, z, bb), k * 4);
    }
  for (let i = 0; i < rim.length; i++) {
    const src = rim[i], dst = n * n + i;
    pos.copyWithin(dst * 3, src * 3, src * 3 + 3);
    pos[dst * 3 + 1] -= 10;
    nor.copyWithin(dst * 3, src * 3, src * 3 + 3);
    col.copyWithin(dst * 3, src * 3, src * 3 + 3);
    shelter[dst] = shelter[src];
    bio.copyWithin(dst * 4, src * 4, src * 4 + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('shelter', new THREE.BufferAttribute(shelter, 1, true));
  g.setAttribute('biome', new THREE.BufferAttribute(bio, 4));
  g.setIndex(new THREE.BufferAttribute(indices, 1));
  g.computeBoundingSphere();
  return g;
}

/** the ground: grass, dry grass, earth, rock and snow worked out per pixel from height, slope and several scales of
 *  noise (no painted map stretched over it: that read as a blotchy digital camouflage), roads and den grounds from
 *  the vertex masks. Fine detail fades with distance so far hills don't shimmer. */
export function groundMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLandDetail = { value: landDetail() };
    sh.uniforms.uSnow = { value: SNOW_Y };
    sh.uniforms.uSeason = SEASON_U.uSeason;
    sh.uniforms.uSnowCover = SEASON_U.uSnowCover;
    sh.uniforms.uWet = SEASON_U.uWet;
    sh.uniforms.uWater = { value: WATER_Y };
    sh.uniforms.uTime = WATER_U.uTime;
    sh.uniforms.uDay = WATER_U.uDay;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\nattribute vec4 biome;\nattribute float shelter;\nvarying float vShelter;\nvarying vec4 vBio;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);\nvBio = biome; vShelter = shelter;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uLandDetail;
varying float vShelter;
uniform float uSnow;
uniform float uWater;
uniform float uTime;
uniform float uDay;
uniform vec4 uSeason;
uniform float uSnowCover;
uniform float uWet;
varying vec3 vWP;
varying vec3 vWN;
varying vec4 vBio;
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ return texture2D(uLandDetail, p * 0.125).b; }`,
      )
      .replace(
        '#include <color_fragment>',
        `float dist = length(vWP - cameraPosition);
float fine = 1.0 - smoothstep(40.0, 160.0, dist);   // the close detail fades out with distance
float macro = fbm(vWP.xz * 0.0045);                  // big patches across the land
float mid = fbm(vWP.xz * 0.045);
float small = vn(vWP.xz * 0.6);
float tiny = vn(vWP.xz * 3.7);
vec3 landN = normalize(vWN);
float slope = 1.0 - clamp(landN.y, 0.0, 1.0);
// grass: two greens and a dry straw, mottled
vec3 g1 = vec3(0.150, 0.250, 0.075);
vec3 g2 = vec3(0.260, 0.350, 0.110);
vec3 dry = vec3(0.450, 0.410, 0.210);
vec3 grass = mix(g1, g2, smoothstep(0.3, 0.7, mid));
grass = mix(grass, dry, smoothstep(0.52, 0.78, macro) * 0.75 + smoothstep(40.0, 85.0, vWP.y) * 0.35);
grass *= 0.86 + 0.24 * mix(0.5, small, fine) + 0.1 * (tiny - 0.5) * fine;
// little flowers and clover in the grass up close
float spot = step(0.93, vn(vWP.xz * 1.9)) * fine * (1.0 - smoothstep(0.25, 0.4, slope));
grass = mix(grass, mix(vec3(0.85, 0.82, 0.55), vec3(0.75, 0.55, 0.75), step(0.5, h21(floor(vWP.xz * 1.9)))), spot * 0.35 * (1.0 + uSeason.x * 1.4) * (1.0 - uSeason.w));
// the seasons: fresh in spring, deep in summer, gold and russet in autumn, dun and bare in winter
vec3 gSpring = grass * vec3(1.02, 1.12, 0.86);
vec3 gSummer = grass * vec3(0.88, 1.0, 0.82);
vec3 gAutumn = mix(grass, mix(vec3(0.58, 0.44, 0.15), vec3(0.62, 0.30, 0.12), smoothstep(0.35, 0.75, mid)) * (0.8 + 0.4 * small), 0.72);
vec3 gWinter = mix(grass, vec3(0.40, 0.37, 0.27) * (0.85 + 0.3 * small), 0.78);
grass = gSpring * uSeason.x + gSummer * uSeason.y + gAutumn * uSeason.z + gWinter * uSeason.w;
// earth
vec3 earth = mix(vec3(0.360, 0.290, 0.200), vec3(0.480, 0.400, 0.290), mid);
earth *= 0.85 + 0.25 * mix(0.5, small, fine) + 0.12 * (tiny - 0.5) * fine;
// rock: grey with darker bands along the strata and lichen patches
// Blend fixed world projections, never the UVs. On the outer mountains rotating an
// absolute world position with the interpolated normal used to draw long black streaks.
vec3 axes = landN * landN;
axes *= axes;
axes /= dot(axes, vec3(1.0));
vec4 xFace = texture2D(uLandDetail, vWP.zy * vec2(0.058, 0.125));
vec4 yFace = texture2D(uLandDetail, vWP.xz * 0.125);
vec4 zFace = texture2D(uLandDetail, vWP.xy * vec2(0.058, 0.125));
vec4 relief = xFace * axes.x + yFace * axes.y + zFace * axes.z;
vec3 mineral = vec3(
  (yFace.r - 0.5) * axes.y + (zFace.r - 0.5) * axes.z,
  (xFace.g - 0.5) * axes.x + (zFace.g - 0.5) * axes.z,
  (xFace.r - 0.5) * axes.x + (yFace.g - 0.5) * axes.y);
float rmid = dot(axes, vec3(fbm(vWP.zy * 0.045), mid, fbm(vWP.xy * 0.045)));
float rsmall = relief.b;
float rtiny = relief.a;
float strata = sin(vWP.y * 1.3 + rmid * 6.0 + (vWP.x + vWP.z) * 0.05 + rsmall * 1.5) * 0.5 + 0.5;
vec3 rock = mix(vec3(0.330, 0.320, 0.300), vec3(0.520, 0.500, 0.470), rmid);
rock *= 0.82 + 0.18 * mix(0.5, strata, fine * (0.5 + 0.5 * rmid)) + 0.15 * (rsmall - 0.5) + 0.1 * (rtiny - 0.5) * fine;
rock = mix(rock, vec3(0.32, 0.38, 0.22), smoothstep(0.55, 0.75, rsmall) * 0.45 * (1.0 - smoothstep(0.5, 0.8, slope)));
rock *= 0.82 + 0.32 * rsmall + 0.25 * (rtiny - 0.5) * fine;
// snow, bluish where it faces away from the sun
vec3 snow = mix(vec3(0.80, 0.85, 0.92), vec3(0.96, 0.97, 0.99), smoothstep(-0.2, 0.6, vWN.x * 0.6 + vWN.y * 0.4));
// sand at the water
vec3 sand = mix(vec3(0.56, 0.50, 0.37), vec3(0.66, 0.60, 0.45), small);
// the lands beyond the old map (vBio: sand, lush, steppe, beach)
float bSand = vBio.x, bLush = vBio.y, bSteppe = vBio.z, bBeach = vBio.w;
if (bSand + bLush + bSteppe + bBeach > 0.003) {
  // 北境: the steppe's long grass, paler and yellower, browning in great patches
  vec3 sg = mix(vec3(0.36, 0.40, 0.16), vec3(0.50, 0.48, 0.22), smoothstep(0.3, 0.7, mid));
  sg = mix(sg, vec3(0.60, 0.53, 0.30), smoothstep(0.45, 0.75, macro) * 0.7);
  sg *= 0.88 + 0.22 * mix(0.5, small, fine) + 0.1 * (tiny - 0.5) * fine;
  vec3 sgW = mix(sg, vec3(0.55, 0.50, 0.36) * (0.85 + 0.3 * small), 0.75);
  sg = sg * (uSeason.x * vec3(0.95, 1.1, 0.85) + uSeason.y) + mix(sg, vec3(0.70, 0.55, 0.25) * (0.8 + 0.4 * small), 0.75) * uSeason.z + sgW * uSeason.w;
  grass = mix(grass, sg, bSteppe);
  // 南疆: deep wet greens, red earth, pale limestone
  vec3 lg = mix(vec3(0.075, 0.19, 0.045), vec3(0.15, 0.29, 0.07), smoothstep(0.3, 0.7, mid)) * (0.85 + 0.25 * mix(0.5, small, fine));
  grass = mix(grass, lg, bLush);
  earth = mix(earth, mix(vec3(0.46, 0.24, 0.14), vec3(0.58, 0.34, 0.20), mid) * (0.85 + 0.25 * small), bLush);
  rock = mix(rock, mix(vec3(0.56, 0.56, 0.52), vec3(0.70, 0.69, 0.64), rmid) * (0.8 + 0.2 * strata) - vec3(0.12, 0.13, 0.12) * smoothstep(0.55, 0.8, rsmall), bLush);
  // 西域: sandstone and red clay cliffs
  rock = mix(rock, mix(vec3(0.58, 0.42, 0.29), vec3(0.72, 0.56, 0.38), rmid) * (0.82 + 0.18 * strata), bSand);
}
// put it together: grass, then earth showing through, then rock on the steep, snow up high
vec3 col = grass;
float bareN = smoothstep(0.62, 0.8, mid + (small - 0.5) * 0.3) * 0.5;
col = mix(col, earth, bareN);
float rockW = smoothstep(0.30, 0.55, slope + (mid - 0.5) * 0.25);
col = mix(col, rock, rockW);
// up high: snow lies on the ledges and gentle slopes; the cliffs stay dark rock with snow caught in their gullies
// (it used to cover anything gentler than 57 degrees, and 雪岭's peaks read as smooth white cones)
float highW = smoothstep(uSnow - 12.0, uSnow + 12.0, vWP.y + (mid - 0.5) * 30.0);
// no grass up there: grey scree where it's gentle, dark wet rock where it's steep
vec3 scree = mix(rock, earth * 0.85, 0.3) * (0.85 + 0.3 * small);
col = mix(col, scree, highW * (1.0 - rockW));
col = mix(col, rock * 0.72, highW * rockW);
float snowW = highW * (1.0 - smoothstep(0.24, 0.44, slope + (mid - 0.5) * 0.16 + (rsmall - 0.5) * 0.1));
float gully = smoothstep(0.52, 0.7, fbm(vec2((vWP.x + vWP.z) * 0.07, vWP.y * 0.55)));
snowW = max(snowW, highW * gully * 0.9 * (1.0 - smoothstep(0.46, 0.75, slope)));
// a glint here and there in the snow up close
snow += vec3(0.25) * step(0.992, h21(floor(vWP.xz * 11.0))) * fine * smoothstep(0.3, 0.7, vWN.y);
col = mix(col, snow, snowW);
// paths and grounds from the masks: worn earth with a lighter middle, grass creeping in at the edges
float road = vColor.r * smoothstep(0.15, 0.55, vColor.r + (small - 0.5) * 0.5);
vec3 path = mix(earth * 1.12, vec3(0.58, 0.50, 0.38), smoothstep(0.6, 1.0, vColor.r)) * (0.9 + 0.2 * tiny);
col = mix(col, path, road * (1.0 - snowW * 0.7));
float bare = vColor.g * smoothstep(0.1, 0.5, vColor.g + (small - 0.5) * 0.4);
col = mix(col, earth * (0.95 + 0.1 * tiny), bare * 0.9);
col = mix(col, sand, vColor.b);
// desert sand: ripples across the wind, darker on the slip faces, gravel (gobi) between the dunes
if (bSand > 0.003) {
  float rip = sin(vWP.x * 2.4 + vn(vWP.xz * 0.15) * 6.0 + vWP.z * 0.35) * 0.5 + 0.5;
  vec3 ds = mix(vec3(0.70, 0.55, 0.36), vec3(0.83, 0.68, 0.46), smoothstep(0.25, 0.75, mid));
  ds *= 0.9 + 0.1 * mix(0.5, rip, fine) + 0.08 * (small - 0.5);
  ds *= 1.0 - 0.12 * smoothstep(0.15, 0.45, slope) * step(0.0, vWN.x);
  vec3 gobi = mix(vec3(0.50, 0.43, 0.33), vec3(0.62, 0.54, 0.42), small) * (0.85 + 0.3 * step(0.8, vn(vWP.xz * 2.3)) * fine);
  ds = mix(ds, gobi, smoothstep(0.55, 0.8, macro) * 0.8);
  col = mix(col, ds, bSand * (1.0 - rockW * 0.85) * (1.0 - road * 0.5));
}
// the sea's beaches: pale sand, wet and dark at the water's edge, shells and wrack up close
if (bBeach > 0.003) {
  vec3 bs = mix(vec3(0.58, 0.52, 0.40), vec3(0.68, 0.62, 0.49), small) * (0.9 + 0.1 * tiny) * (0.94 + 0.12 * mid);
  // wet and dark where the waves reach, a line of wrack along the top of the wet
  float wetB = 1.0 - smoothstep(uWater + 0.15, uWater + 0.9, vWP.y);
  bs = mix(bs, bs * 0.6, wetB);
  bs = mix(bs, vec3(0.30, 0.28, 0.20), smoothstep(0.55, 0.85, vn(vWP.xz * vec2(0.4, 2.2))) * (1.0 - smoothstep(0.0, 0.25, abs(vWP.y - uWater - 0.95))) * fine * 0.45);
  col = mix(col, bs, bBeach * (1.0 - rockW));
}
// Qingstone paving. Stagger the courses, wear away slabs at the edge of the square.
// Filter the mortar bevel by the screen footprint before the stones become subpixel.
vec2 slabUV = vWP.xz * vec2(.92,1.78) + (small-.5)*.056;
float slabAA = max(fwidth(slabUV.x),fwidth(slabUV.y));
float paved = (1.0-smoothstep(24.,32.,length(vWP.xz)+3.*(small-.5))) * (1.0-smoothstep(.17,.55,slabAA));
if(paved>0.){
  slabUV.x += .5*mod(floor(slabUV.y),2.);
  float tone=h21(floor(slabUV));
  vec2 face=fract(slabUV)-.5, edge=(.5-abs(face))*vec2(1.1,.56);
  float bevel=1.-smoothstep(.008,.045+slabAA*.32,min(edge.x,edge.y));
  vec3 slate=mix(vec3(.205,.214,.207),vec3(.425,.419,.365),tone)*(.91+.15*rsmall+.13*(tiny-.5));
  col=mix(col,mix(slate,vec3(.093,.088,.066),.73*bevel),paved);
  mineral.xz-=paved*bevel*.72*sign(face)*step(edge,edge.yx);
}
// Moss clings in shaded fractures and a darker band of silt marks the inland high-water line.
float silt=(1.-smoothstep(.2,1.15,vWP.y-uWater+.35*(small-.5)))*(1.-bBeach)*(1.-rockW);
col=mix(col,vec3(.20,.19,.13)*(.75+.5*rsmall),.63*silt);
col*=1.-rockW*.24*smoothstep(.58,.78,1.-rmid+.22*(rsmall-.5))*(1.-snowW);
// wet and dark just above the water line
col *= 1.0 - 0.35 * (1.0 - smoothstep(uWater - 0.1, uWater + 0.5, vWP.y));
// the riverbed: sand ribbed by the current, rounded stones, and the light netting over it, fading with depth
float under = 1.0 - smoothstep(uWater - 0.5, uWater - 0.05, vWP.y);
if (under > 0.0) {
  float rib = sin(vWP.x * 1.7 + vWP.z * 0.9 + vn(vWP.xz * 0.3) * 4.0) * 0.5 + 0.5;
  vec3 bed = mix(vec3(0.46, 0.41, 0.30), vec3(0.38, 0.35, 0.27), rib * 0.5 + small * 0.3);
  float stones = smoothstep(0.6, 0.68, vn(vWP.xz * 1.3 + 4.1)) * smoothstep(0.35, 0.65, vn(vWP.xz * 0.21));
  bed = mix(bed, mix(vec3(0.44, 0.43, 0.40), vec3(0.58, 0.55, 0.49), vn(vWP.xz * 5.0)) * (0.7 + 0.3 * tiny), stones);
  bed = mix(bed, vec3(0.24, 0.30, 0.18), smoothstep(0.62, 0.8, mid) * 0.5); // weed in the deeper bed
  col = mix(col, bed, under);
  vec2 cp = vWP.xz * 0.6;
  float c1 = abs(sin(cp.x * 3.1 + sin(cp.y * 2.3 + uTime * 1.1) * 1.6 + uTime * 0.7));
  float c2 = abs(sin(cp.y * 3.4 + sin(cp.x * 2.1 - uTime * 0.9) * 1.7 - uTime * 0.6));
  float caus = pow(1.0 - min(c1, c2), 7.0);
  col += vec3(0.5, 0.58, 0.42) * caus * under * (1.0 - smoothstep(0.4, 2.6, uWater - vWP.y)) * uDay * fine;
}
// rain darkens it; lying snow covers the flat ground (thinner where feet have trodden the paths)
float wetK = uWet * (1.0 - snowW);
col *= 1.0 - wetK * 0.3;
float cover = uSnowCover * (1.0 - bSand) * (1.0 - bLush * 0.85) * (1.0 - bBeach) * smoothstep(0.25, 0.7, vWN.y) * smoothstep(0.15, 0.55, uSnowCover * 1.2 + (mid - 0.5) * 0.6 + (small - 0.5) * 0.25) * (1.0 - road * 0.45);
col = mix(col, snow, clamp(cover, 0.0, 1.0));
snowW = max(snowW, cover);
// Pebbles on the track, fine grit in the grass and wind-packed snow. Puddles
// settle in hollows of the same height field that drives the lighting below.
float track = max(bare, road);
float puddle = wetK * smoothstep(0.54, 0.72, 1.0 - rsmall) * track * (1.0 - smoothstep(0.03, 0.14, slope));
float grit = (rtiny - 0.5) * (0.33 + track * 0.4) + (rsmall - 0.5) * 0.32;
col *= 1.0 + grit * fine * (1.0 - snowW * 0.72) - puddle * 0.16;
diffuseColor.rgb = col * (1.0 - .32*vShelter*(1.0-.45*snowW));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(mix(mix(0.97, 0.5, wetK), 0.19, puddle), 0.63, snowW);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
float reliefStrength = (0.48 + 0.6 * rockW + 0.24 * track) * (1.0 - 0.7 * snowW) * (1.0 - 0.94 * puddle);
vec3 landSurface = normalize(landN - (mineral - landN * dot(landN, mineral)) * reliefStrength * fine);
normal = mat3(viewMatrix) * landSurface;`,
      );
  };
  return m;
}

function Ground({ sim }: { sim: Sim }) {
  const group = useRef<THREE.Group>(null);
  const state = useMemo(() => {
    const mat = groundMaterial();
    const chunks: { mesh: THREE.Mesh; lod: number; ci: number; cj: number }[] = [];
    // every chunk of the square (the round cut left holes in the corners: 雪岭 looked out on the sky through one)
    for (let i = 0; i < NCH; i++)
      for (let j = 0; j < NCH; j++) {
        const cx = ORIGIN + (i + 0.5) * CH, cz = ORIGIN + (j + 0.5) * CH;
        const lod = lodFor(Math.hypot(cx - sim.player.pos[0], cz - sim.player.pos[2]));
        // (a headless look at one spot draws only the ground round it)
        if ((globalThis as any).__T2_LITE && Math.hypot(cx - sim.player.pos[0], cz - sim.player.pos[2]) > (globalThis as any).__T2_LITE) continue;
        const mesh = new THREE.Mesh(buildChunk(i, j, LODS[lod]), mat);
        mesh.receiveShadow = true;
        mesh.castShadow = lod <= 1;
        chunks.push({ mesh, lod, ci: i, cj: j });
      }
    return { chunks, mat, x: Infinity, z: Infinity, low: false, pending: false };
  }, [sim]);
  useEffect(() => {
    const g = group.current!;
    for (const c of state.chunks) g.add(c.mesh);
    return () => {
      for (const c of state.chunks) {
        g.remove(c.mesh);
        c.mesh.geometry.dispose();
      }
      state.mat.dispose();
    };
  }, [state]);
  useFrame(({ camera }) => {
    // re-detail the chunks whose distance band changed, nearest first, a few per frame; the ones round you at once
    // (after a 传送阵 the ground under your feet must be the fine one before you take a step)
    const p = sim.player.pos;
    const low = Math.max(Math.abs(camera.position.x), Math.abs(camera.position.z)) < INNER_R - 60 && camera.position.y < 130;
    if (!state.pending && state.low === low && Math.hypot(p[0] - state.x, p[2] - state.z) < 4) return;
    state.x = p[0];
    state.z = p[2];
    state.low = low;
    state.pending = false;
    const todo: { c: (typeof state.chunks)[number]; d: number; want: number }[] = [];
    for (const c of state.chunks) {
      const cx = ORIGIN + (c.ci + 0.5) * CH, cz = ORIGIN + (c.cj + 0.5) * CH;
      const d = Math.hypot(cx - p[0], cz - p[2]);
      // (4 km now: past the fog's end a chunk isn't drawn at all)
      // and from down in the old map the lands beyond its rim of mountains aren't seen: only the range itself
      const ce = Math.max(Math.abs(cx), Math.abs(cz));
      c.mesh.visible = d < 1750 && !(low && ce > INNER_R + 420);
      // Delay demotion slightly to avoid alternating meshes at a distance boundary.
      const want = Math.max(lodFor(d - 18), Math.min(c.lod, lodFor(d)));
      if (want !== c.lod) todo.push({ c, d, want });
    }
    if (!todo.length) return;
    todo.sort((a, b) => a.d - b.d);
    let budget = 3;
    for (const { c, d, want } of todo) {
      if (budget <= 0 && d > 160) {
        state.pending = true;
        break;
      }
      c.mesh.geometry.dispose();
      c.mesh.geometry = buildChunk(c.ci, c.cj, LODS[want]);
      c.mesh.castShadow = want <= 1;
      c.lod = want;
      budget--;
    }
  });
  return <group ref={group} />;
}

/** a deterministic hash for placements: the same field every visit */
const hash = (x: number, z: number) => {
  const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** smooth-shaded blob: an icosphere pushed in and out by noise (canopies, boulders) */
function lumpy(r: number, detail: number, amp: number, seed: number) {
  // welded first, so the noise moves shared corners together and the normals come out smooth
  const g = mergeVertices(new THREE.IcosahedronGeometry(r, detail).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 2.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.3) * Math.sin(v.z * 2.3 + seed * 0.7);
    v.multiplyScalar(1 + n * amp);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
/** boulders and stones: big ones on the hillsides and in the mountains, small ones by the paths */
function Rocks() {
  const mesh = useMemo(() => {
    // (where they lie is game/rocks.ts worldRocks: the same rocks the bodies step onto or go round)
    const spots = worldRocks();
    const bb: [number, number, number, number] = [0, 0, 0, 0];
    const geo = lumpy(1, 2, 0.3, 5).scale(1, 0.62, 1);
    const mat = withSnow(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }));
    // (speed) in 160 m cells, each its own instanced draw that the camera and the sun's shadow can skip: all 2600 used
    // to be drawn twice a frame, once on screen and once into the 60 m shadow round you
    const cells = new Map<string, typeof spots>();
    for (const r of spots) {
      const key = Math.floor(r.x / 160) + ',' + Math.floor(r.z / 160);
      let c = cells.get(key);
      if (!c) cells.set(key, (c = []));
      c.push(r);
    }
    const group = new THREE.Group();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const list of cells.values()) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      im.userData.tag = 'rock'; // (穿模 audit: not a solid)
      list.forEach((r, i) => {
        e.set(r.rx, r.ry, r.rz);
        q.setFromEuler(e);
        m.compose(new THREE.Vector3(r.x, r.y - r.s * 0.25, r.z), q, new THREE.Vector3(r.sx, r.s, r.sz));
        im.setMatrixAt(i, m);
        const g = 0.36 + hash(r.x, r.z) * 0.16;
        const [sd, lu] = biomeAt(r.x, r.z, bb);
        // sandstone in the desert, pale limestone with moss in the south
        im.setColorAt(i, new THREE.Color(g * (1 + sd * 0.45 + lu * 0.25), g * (0.97 + sd * 0.12 + lu * 0.3), g * (0.92 - sd * 0.12 + lu * 0.12)));
      });
      im.castShadow = true;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      group.add(im);
    }
    return group;
  }, []);
  // (4 km of land: a cell of stones far off is a few pixels in the haze, so it isn't drawn)
  useFrame(({ camera }) => {
    for (const im of mesh.children as THREE.InstancedMesh[]) {
      const c = im.boundingSphere!.center;
      im.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < 650 + im.boundingSphere!.radius;
    }
  });
  return <primitive object={mesh} />;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** the sky dome, for the climate to move its sun and thicken its haze */
export const SKY: { sky: Sky | null } = { sky: null };
function SkyDome() {
  const sky = useMemo(() => {
    const s = new Sky();
    s.scale.setScalar(20000);
    const u = s.material.uniforms;
    u.turbidity.value = 6;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.85;
    const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(210));
    u.sunPosition.value.copy(sun);
    SKY.sky = s;
    return s;
  }, []);
  return <primitive object={sky} />;
}

/** the landscape (ground, lakes, trees, sky) */
export function Landscape({ sim }: { sim: Sim }) {
  const cam = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    cam.far = 4000;
    cam.updateProjectionMatrix();
  }, [cam]);
  return (
    <>
      <SkyDome />
      <Ground sim={sim} />
      <Water />
      {!(globalThis as any).__T2_LITE && <RiverLife sim={sim} />}
      {!(globalThis as any).__T2_NOTREES && <Trees />}
      {!(globalThis as any).__T2_NOTREES && !(globalThis as any).__T2_LITE && <Shrubs />}
      <Rocks />
      {!(globalThis as any).__T2_LITE && <Grass sim={sim} />}
    </>
  );
}
