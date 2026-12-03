// What a move can draw of its own (owner: every move must look its own): the shapes sent through sim.vq as
// 'stroke' (a line drawn through the air: a cut, a brush stroke, a chain, a vine, a gust) and 'motes' (things
// thrown into the air: petals, leaves, coins, paper charms, written characters, notes, feathers, shards). A leaf
// module of plain types, shared by game/looks.ts (which sends them) and render/vfx (which draws them).

export type V3 = [number, number, number];

/** how a stroke is drawn: the first nine glow (added light), the rest are things (ink, smoke, blood, iron ...) */
export type StrokeStyle =
  | 'blade' | 'gold' | 'qi' | 'wind' | 'string' | 'frost' | 'spirit' | 'jade' | 'ember'
  | 'ink' | 'smoke' | 'blood' | 'vine' | 'chain' | 'water' | 'shadow' | 'sand' | 'rope' | 'paint';
export const STROKE_STYLES: StrokeStyle[] = ['blade', 'gold', 'qi', 'wind', 'string', 'frost', 'spirit', 'jade', 'ember', 'ink', 'smoke', 'blood', 'vine', 'chain', 'water', 'shadow', 'sand', 'rope', 'paint'];
export const STROKE_GLOWS = 9;

/** the line a stroke follows (yaw as the sim's: forward is (-sin yaw, -cos yaw)) */
export type StrokePath =
  /** round a centre: half-angle sp, the plane rolled about the forward line (0 flat, PI/2 upright), radius r → r1,
   * rising y1 by the end, bowing up `lift` in the middle; dir -1 runs it the other way */
  | { k: 'arc'; c: V3; yaw: number; r: number; sp: number; roll?: number; r1?: number; y1?: number; lift?: number; dir?: number; pitch?: number }
  /** straight from a to b, waving sideways amp m (freq waves along it), or up and down with vert */
  | { k: 'line'; a: V3; b: V3; amp?: number; freq?: number; ph?: number; vert?: boolean }
  /** a corkscrew round the line a → b */
  | { k: 'helix'; a: V3; b: V3; r: number; turns: number; ph?: number }
  /** round an upright axis at c: radius r0 → r1, height h0 → h1 above c */
  | { k: 'spiral'; c: V3; r0: number; r1: number; h0: number; h1: number; turns: number; ph?: number }
  /** a flat circle (or part of one) at c */
  | { k: 'circle'; c: V3; r: number; ph?: number; part?: number }
  /** up out of the ground at a: h high, leaning (dx, dz) at the top, curling side to side */
  | { k: 'rise'; a: V3; h: number; lean?: [number, number]; curl?: number; ph?: number }
  /** a zigzag from a to b, n kinks, amp m */
  | { k: 'zig'; a: V3; b: V3; n: number; amp: number }
  /** given points (x, y, z, x, y, z ...) */
  | { k: 'pts'; p: number[] };

export interface StrokeOpts {
  /** width (m) */
  w?: number;
  /** seconds it lasts */
  life?: number;
  /** seconds its head takes to run from start to end (0: all at once) */
  sweep?: number;
  /** how much of it shows behind the head (0..1 of its length; 1 keeps all of it) */
  tail?: number;
  color?: string;
  /** seconds before it starts */
  delay?: number;
  /** width along it: 0 thin at both ends, 1 heaviest at the head (a cut), 2 a brush (heavy start, thin end), 3 even */
  taper?: number;
  /** strength (alpha) */
  a?: number;
  /** a plucked string's shake (m) */
  vib?: number;
  /** width grows by this share over its life (smoke spreading) */
  grow?: number;
  /** lies flat on the ground (its width across the ground, not turned to the camera) */
  flat?: boolean;
}

export type MoteKind =
  | 'petal' | 'lotus' | 'leaf' | 'maple' | 'bamboo' | 'feather' | 'coin' | 'bill' | 'talisman' | 'paper'
  | 'note' | 'star' | 'shard' | 'drop' | 'ash' | 'butterfly' | 'bug' | 'snow' | 'blossom' | 'fur'
  | 'gear' | 'bone' | 'ink' | 'sand' | 'puff' | 'ripple' | 'scale' | 'spark' | 'ember' | 'chip' | 'gold' | 'doll' | 'glyph';
export const MOTE_KINDS: MoteKind[] = ['petal', 'lotus', 'leaf', 'maple', 'bamboo', 'feather', 'coin', 'bill', 'talisman', 'paper', 'note', 'star', 'shard', 'drop', 'ash', 'butterfly', 'bug', 'snow', 'blossom', 'fur', 'gear', 'bone', 'ink', 'sand', 'puff', 'ripple', 'scale', 'spark', 'ember', 'chip', 'gold', 'doll'];
/** the characters a 'glyph' mote may be (drawn once into the atlas) */
export const GLYPHS = '卍佛禅令敕雷斩封赦镇风毒魂剑气罡音杀威天龙火冰定破缚静金影符诛';

/** how motes move: burst out, fan forward, fall from above, rise, swirl round, stream to a point, run out in a ring,
 * hang where they are, or stand along a line */
export type MoteMode = 'burst' | 'fan' | 'fall' | 'rise' | 'swirl' | 'stream' | 'ring' | 'hover' | 'line';
export interface MoteOpts {
  /** spawn radius (m) */
  r?: number;
  /** spawn height above the point */
  h?: number;
  /** speed (m/s) */
  v?: number;
  /** upward speed */
  vy?: number;
  /** gravity (m/s², else the kind's own) */
  g?: number;
  drag?: number;
  size?: number;
  /** size at the end (share of size) */
  end?: number;
  life?: number;
  color?: string;
  /** stream: where they go; line: the far end */
  to?: V3;
  /** fan: facing and half-angle */
  yaw?: number;
  spread?: number;
  /** swirl: turns a second */
  w?: number;
  /** glyph: which characters (from GLYPHS) */
  ch?: string;
  /** 'cam' turned to the camera, 'free' tumbling, 'flat' lying down */
  face?: 'cam' | 'free' | 'flat';
  /** added light instead of a thing */
  glow?: boolean;
  /** lies on the ground where it lands (else fades there) */
  settle?: boolean;
  /** spawn times spread over this many seconds */
  spread_t?: number;
  /** strength */
  a?: number;
}
