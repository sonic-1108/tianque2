// 乡亲好感: how well each folk knows you (0 to 100), saved by name in `P.fv`. A leaf (types only) so play.ts can read
// the shop discount without pulling in folk.ts.
import type { Progress } from './progress';

export interface FvRec {
  /** favour, 0 to 100 */
  f: number;
  /** the day you last chatted (the first chat of a day counts) */
  talk?: number;
  /** the day you last gave a gift (one a day) */
  gift?: number;
  /** the highest tier already rewarded */
  got?: number;
  /** the day they last told you a rumour */
  rum?: number;
  /** the day you last met (greeting slips as you pass) */
  met?: number;
}
export const FV_TIERS = [
  { name: '生人', at: 0 },
  { name: '相识', at: 10 },
  { name: '熟络', at: 30 },
  { name: '交好', at: 60 },
  { name: '知己', at: 100 },
] as const;
export const fvAll = (P: Progress) => ((P as any).fv ??= {}) as Record<string, FvRec>;
export const fvRec = (P: Progress, name: string): FvRec => (fvAll(P)[name] ??= { f: 0 });
export const fvOf = (P: Progress, name: string) => fvAll(P)[name]?.f ?? 0;
export function fvTier(P: Progress, name: string) {
  const f = fvOf(P, name);
  let t = 0;
  FV_TIERS.forEach((x, i) => f >= x.at && (t = i));
  return t;
}
/** a seller who knows you well lets the price down: 熟络 a tenth, 知己 a sixth */
export const fvOff = (P: Progress, seller?: string) => {
  if (!seller) return 0;
  const t = fvTier(P, seller);
  return t >= 4 ? 0.15 : t >= 2 ? 0.1 : 0;
};
/** how many folk are 知己 */
export const fvFriends = (P: Progress) => Object.values(fvAll(P)).filter((r) => r.f >= 100).length;
/** the short name a folk goes by (the part after the dot) */
export const shortName = (name: string) => name.split(' · ').pop()!;
