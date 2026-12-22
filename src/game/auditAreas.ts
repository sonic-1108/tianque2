// (test hook, 穿模 audit: scratch /tmp/t/clip.cjs) the places where things stand, to sample for drawn things that
// nothing solid backs: [x, z, radius, name]
import { DENS } from './foes';
import { PLACES } from './places';
import { TOWNS } from './outer';
import { CT_POS } from './court';
import { TQ_POS, SNOW_CAMP } from './layout';
import { SUMMIT_TOP } from './snowmap';
import { OUTER_PIECES } from './regions';
import { GATES } from './gates';
import { ROOMS } from './interiors';
import { LAIRS, lairDoor } from './lairs';

export function auditAreas(): [number, number, number, string][] {
  const out: [number, number, number, string][] = [[0, 0, 175, 'village']];
  DENS.forEach((d, i) => !d.peak && out.push([d.x, d.z, 22, 'den' + i]));
  PLACES.forEach((p, i) => out.push([p.x, p.z, 26, 'place' + i + ':' + p.kind]));
  for (const [k, t] of Object.entries(TOWNS)) out.push([t.x, t.z, t.pad, 'town:' + k]);
  out.push([CT_POS[0], CT_POS[1], 130, 'court'], [TQ_POS[0], TQ_POS[1], 50, 'tianque'], [SNOW_CAMP.x, SNOW_CAMP.z, 50, 'snowcamp'], [SUMMIT_TOP[0], SUMMIT_TOP[1], 30, 'summit']);
  OUTER_PIECES.forEach((p, i) => out.push([p.x, p.z, 14, 'outer' + i + ':' + p.file]));
  GATES.forEach((g: any) => out.push([g.x, g.z, 10, 'gate:' + g.id]));
  // 首领巢穴: each lair's arena (a room: its floor is 0) and its way in on the land
  for (const r of ROOMS) if (r.lair) out.push([r.ox, r.oz, (LAIRS.find((l) => l.id === r.lair)?.R ?? 20) + 1, 'lair:' + r.lair]);
  for (const L of LAIRS) { const d = lairDoor(L); out.push([d.x, d.z, 12, 'lairdoor:' + L.id]); }
  return out;
}
(globalThis as any).__T2_AREAS = auditAreas;
// (and what the audit needs in the page)
import { WATER_Y } from './world';
(globalThis as any).__T2_WATERY = WATER_Y;
