// What the ground is where a blow lands (render/env): grass, bare earth, a road's dirt, paving, snow, water, ice, a
// wooden floor, mud after rain. It picks the dust's colour, what flies up and how the mark looks.
import type { Sim } from '../../game/sim';
import { groundHeight, ICE, pathDist, SNOW_Y, WATER_Y } from '../../game/world';
import { onGudao, TQ_POS } from '../../game/layout';
import { freezes } from '../../game/outer';
import { CT_POS } from '../../game/court';
import { ROOMS } from '../../game/interiors';
import { inSnowBox } from '../../game/snowmap';

export type Surf = 'grass' | 'dirt' | 'stone' | 'snow' | 'water' | 'ice' | 'wood' | 'mud';
export function surfaceAt(sim: Sim, x: number, z: number): Surf {
  if (sim.indoor >= 0) {
    const R = ROOMS[sim.indoor] as any;
    return R?.floor === 'plank' ? 'wood' : 'stone';
  }
  const y = groundHeight(x, z);
  if (y < WATER_Y - 0.15) return ICE.on && ICE.amt > 0.5 && freezes(x, z) ? 'ice' : 'water';
  const w = sim.weather;
  if (y > SNOW_Y - 6 || inSnowBox(x, z) || w.snow > 0.45) return 'snow';
  const pd = pathDist(x, z);
  if (Math.hypot(x, z) < 15 || Math.hypot(x - CT_POS[0], z - CT_POS[1]) < 110 || Math.hypot(x - TQ_POS[0], z - TQ_POS[1]) < 44 || onGudao(x, z, pd)) return 'stone';
  if (pd < 3.2 || y < WATER_Y + 0.8) return w.wet > 0.35 ? 'mud' : 'dirt';
  return w.wet > 0.6 ? 'mud' : 'grass';
}

/** the dust a surface throws, and its debris */
export const SURF_LOOK: Record<Surf, { dust: string; bits: string; bit: 'clod' | 'chip' | 'snow' | 'drop' | 'ice' | 'splinter' }> = {
  grass: { dust: '#7d6e55', bits: '#3e3226', bit: 'clod' },
  dirt: { dust: '#8f775a', bits: '#54402a', bit: 'clod' },
  stone: { dust: '#8c8880', bits: '#5c5a55', bit: 'chip' },
  snow: { dust: '#eef3f8', bits: '#f4f8fc', bit: 'snow' },
  water: { dust: '#dbeafe', bits: '#cfe3f1', bit: 'drop' },
  ice: { dust: '#e0f2fe', bits: '#d6ecfa', bit: 'ice' },
  wood: { dust: '#a68a64', bits: '#7a5a36', bit: 'splinter' },
  mud: { dust: '#6b5a44', bits: '#4a3b2a', bit: 'drop' },
};
