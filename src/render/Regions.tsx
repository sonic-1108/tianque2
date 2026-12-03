// 四方 (game/regions.ts): what's made in code out in the four lands, in one build: 飞狐关's brick wall with its
// battlements, 流沙故城's broken rammed earth walls, the pens of posts and rails, the piers on posts in 望潮镇's bay,
// stone lanterns in the towns, and their campfires and braziers (live flames). The towns' buildings themselves are
// Tripo models (world.ts BUILDINGS, drawn by World.tsx's Prop).
import { useMemo } from 'react';
import * as THREE from 'three';
import { OUTER_FIRES, OUTER_LAMPS, OUTER_SOLIDS } from '../game/regions';
import { WATER_Y, groundHeight } from '../game/world';
import { Builder, Built } from './build';
import { Fires, type FireSpot } from './Fire';

const rnd = (a: number, b = 0) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function build() {
  const b = new Builder();
  OUTER_SOLIDS.forEach((w, i) => {
    if (w.hidden) return;
    const c = Math.cos(w.rot), s = Math.sin(w.rot);
    const at = (lx: number, lz: number): [number, number] => [w.x + lx * c + lz * s, w.z - lx * s + lz * c];
    const y = w.y0 ?? groundHeight(w.x, w.z);
    if (w.look === 'fence') {
      // posts at each end, two rails between
      for (const e of [-1, 1]) {
        const [px, pz] = at(0, e * w.hz);
        b.add('log', new THREE.CylinderGeometry(0.11, 0.13, w.h + 0.3, 6), px, groundHeight(px, pz) + (w.h + 0.3) / 2 - 0.15, pz);
      }
      for (const hh of [0.45, 0.95]) b.box('log', w.x, y + hh * w.h, w.z, 0.09, 0.1, w.hz * 2 + 0.1, w.rot);
      return;
    }
    if (w.look === 'deck') {
      // planks across, posts down to the bottom every 3 m
      b.box('plank', w.x, y + w.h - 0.16, w.z, w.hx * 2, 0.16, w.hz * 2, w.rot);
      for (let lz = -w.hz + 1; lz <= w.hz; lz += 3)
        for (const e of [-1, 1]) {
          const [px, pz] = at(e * (w.hx - 0.15), lz);
          const g = Math.min(groundHeight(px, pz), WATER_Y - 0.5);
          const top = y + w.h - 0.1;
          b.add('log', new THREE.CylinderGeometry(0.14, 0.16, top - g + 0.5, 7), px, (top + g) / 2, pz);
        }
      return;
    }
    // walls: rammed earth or brick, the foot sunk a little so a slope never shows a gap under it
    const foot = Math.min(y, ...[-1, 1].flatMap((e) => [-1, 1].map((f) => groundHeight(...at(e * w.hx, f * w.hz))))) - 0.5;
    b.box(w.mat, w.x, foot, w.z, w.hx * 2, y + w.h - foot, w.hz * 2, w.rot);
    if (w.look === 'wall') {
      // the walkway's parapet: merlons along both edges
      for (let lz = -w.hz + 0.6; lz < w.hz; lz += 1.6)
        for (const e of [-1, 1]) {
          const [px, pz] = at(e * (w.hx - 0.3), lz);
          b.box(w.mat, px, y + w.h, pz, 0.5, 0.9, 0.8, w.rot);
        }
    }
    if (w.look === 'ruin') {
      // fallen lumps at its foot
      for (let k = 0; k < 3; k++) {
        const [px, pz] = at((rnd(i, k) - 0.5) * 6, (rnd(k, i) - 0.5) * w.hz * 2);
        b.add('plaster', new THREE.DodecahedronGeometry(0.5 + rnd(i * 3, k) * 0.8, 0), px, groundHeight(px, pz) + 0.2, pz, rnd(i, k * 5) * 6);
      }
    }
  });
  for (const [x, z] of OUTER_LAMPS) b.lantern(x, groundHeight(x, z), z);
  // a ring of stones round each fire
  for (const [x, z] of OUTER_FIRES) {
    const y = groundHeight(x, z);
    for (let k = 0; k < 9; k++) b.add('rock', new THREE.DodecahedronGeometry(0.24, 0), x + Math.cos((k / 9) * 6.28) * 0.85, y + 0.1, z + Math.sin((k / 9) * 6.28) * 0.85);
  }
  return b.build();
}

export function Regions() {
  const parts = useMemo(build, []);
  const fires = useMemo<FireSpot[]>(() => OUTER_FIRES.map(([x, z]) => ({ x, y: groundHeight(x, z), z, s: 1.1 })), []);
  return (
    <>
      <Built parts={parts} />
      <Fires spots={fires} />
    </>
  );
}
