import { realmById, realmFloor, realmGap } from './realms';
import { ROOMS } from './interiors';
import type { Sim } from './sim';

export const KUHAN_FIRE = '#ff853a';
export const LAVA_TILE = 1.1;
const SAFE_STONES = [[-4, -25, 2.5], [3, -17, 2.3], [-4, -10, 2.3]];
const cave = () => realmById('icecave');
const key = (x: number, z: number) => `${x},${z}`;

export type LavaTile = { x: number; y: number; z: number; starts: number };
let layout: { tiles: LavaTile[]; index: Map<string, LavaTile> } | undefined;
function lavaLayout() {
  if (layout) return layout;
  const tiles: LavaTile[] = [], index = new Map<string, LavaTile>();
  const r = cave();
  if (r) {
    for (let i = -24; i <= 24; i++)
      for (let j = -30; j <= 7; j++) {
        const dx = (i + 0.5) * LAVA_TILE, dz = (j + 0.5) * LAVA_TILE;
        const x = r.ox + dx, z = r.oz + dz;
        const atExit = Math.hypot(dx - r.exit[0], dz - r.exit[1]) < 3.5;
        if (atExit || realmGap(r, x, z) < 0.7 || SAFE_STONES.some(([sx, sz, radius]) => Math.hypot(dx - sx, dz - sz) < radius)) continue;
        const seam = Math.sin(i * 1.7 + j * 0.9) * Math.cos(j * 1.4) * 1.6;
        const distance = Math.min(Math.hypot(dx + 7, dz + 23), Math.hypot(dx - 7, dz + 28) + 5, Math.hypot(dx, dz + 11) + 10);
        const starts = 1.6 + Math.max(0, distance * 1.3 + seam);
        const tile = { x, y: realmFloor(r, x, z), z, starts };
        tiles.push(tile);
        index.set(key(i, j), tile);
      }
  }
  return (layout = { tiles, index });
}

export const lavaTiles = () => lavaLayout().tiles;
export function lavaAt(x: number, z: number) {
  const r = cave();
  return r && lavaLayout().index.get(key(Math.floor((x - r.ox) / LAVA_TILE), Math.floor((z - r.oz) / LAVA_TILE)));
}

export function lavaTime(s: Sim) {
  if (s.indoor < 0 || ROOMS[s.indoor]?.realm !== 'icecave') return -1;
  const monk = s.fighters[s.snow?.monk] as any;
  return monk?.hp > 0 && !monk.benched && monk.giant?.awake && monk.giant.phase >= 3 ? (monk.giant.lavaT ?? 0) : -1;
}

export function stepKuhanLava(s: Sim, dt: number) {
  const t = lavaTime(s);
  if (t < 0) return;
  const monk = s.fighters[s.snow.monk], state = (monk as any).giant;
  state.lavaT = t + dt;
  if (Math.floor(t / 0.55) === Math.floor(state.lavaT / 0.55)) return;
  for (const f of s.fighters) {
    if ((f.team !== 'player' && f.team !== 'ally') || f.hp <= 0 || (f as any).benched || (f as any).away) continue;
    const tile = lavaAt(f.pos[0], f.pos[2]);
    if (!tile || state.lavaT < tile.starts + 0.7 || Math.abs(f.pos[1] - tile.y) > 0.65) continue;
    s.hit(monk, f, f.maxHp * 0.045, { noScale: true, color: KUHAN_FIRE });
  }
}
