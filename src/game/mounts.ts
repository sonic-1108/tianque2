// 坐骑 (owner: the map is 4 km now, a horse of your own; a camel in the desert, a boat at sea). Bought from 马贩 · 乌恩
// at 敕勒川 (four horses, the best two only for friends of the steppe: 声望) and 胡商 · 康萨保 at 月泉镇 (two camels: slow
// on grass, the quickest thing on sand). You ride the one you chose (bag, 换坐骑); X whistles it to you from anywhere
// (it runs in from behind); it waits where you got down and goes home to its stable when you're far. Tack: a saddle
// (speed) and shoes for its hooves (wading, snow, sand). Fodder and bean cake bring it closer (亲密, up to +10% speed).
// The boat: bought from 渔老大 · 陈三伯, moored at 望潮镇's pier; F by it to sail (fast, over the sea only), F near
// land to step ashore; it stays where you leave it.
import type { Sim } from './sim';
import type { Progress } from './progress';
import type { Animal } from './animals';
import { okSpot } from './animals';
import { biomeAt, groundHeight, WATER_Y } from './world';
import { coastX, regionAt, TOWNS, type Region } from './outer';
import { save } from './progress';
import { repTier, REP_TIERS } from './rep';

export interface Breed {
  id: string;
  name: string;
  kind: 'horse' | 'camel';
  /** speed when ridden (times a run) */
  spd: number;
  price: number;
  /** the land whose standing it needs (and its tier) */
  land: Region;
  rep: number;
  /** its coat (the model is tinted) */
  coat: string;
  desc: string;
}
export const BREEDS: Breed[] = [
  { id: 'qingcong', name: '青骢马', kind: 'horse', spd: 2.35, price: 400, land: 'north', rep: 0, coat: '#9aa0a6', desc: '青白相间，性子温顺，走得稳' },
  { id: 'zaohong', name: '枣红马', kind: 'horse', spd: 2.55, price: 900, land: 'north', rep: 1, coat: '#a0522d', desc: '一身枣红，跑起来像一团火' },
  { id: 'wuzhui', name: '乌骓', kind: 'horse', spd: 2.75, price: 1800, land: 'north', rep: 2, coat: '#2a2624', desc: '通体乌黑，只有四蹄雪白，日行八百' },
  { id: 'hanxue', name: '汗血宝马', kind: 'horse', spd: 2.95, price: 3600, land: 'north', rep: 3, coat: '#c8763a', desc: '从西边来的天马，出汗如血，草原上只此一匹' },
  { id: 'tuo', name: '双峰驼', kind: 'camel', spd: 2.0, price: 500, land: 'west', rep: 0, coat: '#c9a57a', desc: '能驮能走，沙地里比马快得多' },
  { id: 'baituo', name: '白驼', kind: 'camel', spd: 2.25, price: 1600, land: 'west', rep: 2, coat: '#e8e0d0', desc: '少见的白骆驼，沙海里跑起来像风' },
];
export const SADDLES = [
  { name: '粗布鞍', spd: 0, price: 0 },
  { name: '皮鞍', spd: 0.06, price: 150 },
  { name: '银鞍', spd: 0.12, price: 520 },
  { name: '金鞍', spd: 0.18, price: 1300 },
];
export const HOOVES = [
  { name: '光蹄', spd: 0, price: 0, desc: '' },
  { name: '铁蹄掌', spd: 0.04, price: 120, desc: '蹚水不慢' },
  { name: '踏雪蹄铁', spd: 0.08, price: 420, desc: '蹚水、踏雪、过沙都不慢' },
];
export const BOAT_PRICE = 600;
/** where the boat lies until you sail it (the end of 望潮镇's first pier) */
export function boatHome(): [number, number] {
  const z = TOWNS.east.z + 18;
  return [coastX(z) - 8 + 52 + 3, z - 3.5];
}

export interface MountSave {
  have: string[];
  cur?: string;
  saddle: number;
  hoof: number;
  bond: Record<string, number>;
  boat?: boolean;
}
export const mt = (P: Progress): MountSave => ((P as any).mt ??= { have: [], saddle: 0, hoof: 0, bond: {} });
export const breed = (id?: string) => BREEDS.find((b) => b.id === id);
export const curBreed = (P: Progress) => breed(mt(P).cur ?? mt(P).have[0]);
export const bondOf = (P: Progress, id?: string) => (id ? mt(P).bond[id] ?? 0 : 0);

// ---------------------------------------------------------------- the sim's side
export interface MountState {
  /** my horse's and my camel's places in sim.animals (made last) */
  horse: number;
  camel: number;
  /** running in to you after a whistle */
  coming: boolean;
  /** at sea */
  sailing: boolean;
  boat: { x: number; z: number; yaw: number };
}
/** my two mounts, benched (away) until whistled: appended to the beasts last so no one else's number moves */
export function makeMounts(s: Sim): MountState {
  const add = (kind: 'horse' | 'camel') => {
    const a: Animal = { id: s.animals.length, kind, x: 0, y: -999, z: 0, yaw: 0, speed: 0, home: [0, 0], herd: -1, state: 'graze', t: 99, goal: [0, 0], say: '', sayT: 0, cool: 0 };
    (a as any).mine = true;
    (a as any).away = true;
    s.animals.push(a);
    return a.id;
  };
  const [bx, bz] = boatHome();
  return { horse: add('horse'), camel: add('camel'), coming: false, sailing: false, boat: { x: bx, z: bz, yaw: Math.PI / 2 } };
}
const M = (s: Sim) => (s as any).mt as MountState;
/** the one you ride now (its beast), or null */
export function myMount(s: Sim): Animal | null {
  const b = curBreed(s.progress);
  if (!b) return null;
  return s.animals[b.kind === 'horse' ? M(s).horse : M(s).camel];
}
export const isMine = (a: Animal) => !!(a as any).mine;
/** riding speed (times a run) for what you're on */
export function rideMul(s: Sim, a: Animal) {
  if (!isMine(a)) return 2.3;
  const P = s.progress, b = curBreed(P)!, m = mt(P);
  const sand = biomeAt(a.x, a.z)[0];
  // camels own the sand; horses labour in it (unless shod for it)
  const ground = b.kind === 'camel' ? 1 + sand * 0.4 : 1 - sand * (m.hoof >= 2 ? 0 : 0.18);
  return b.spd * ground * (1 + SADDLES[m.saddle].spd + HOOVES[m.hoof].spd + Math.min(100, bondOf(P, b.id)) * 0.001);
}
/** how high you sit on it */
export const saddleH = (s: Sim) => (s.riding >= 0 && s.animals[s.riding]?.kind === 'camel' ? 1.75 : 1.05);
/** wading on it: shod hooves don't slow */
export const mountWades = (s: Sim) => s.riding >= 0 && isMine(s.animals[s.riding]) && mt(s.progress).hoof >= 1;

/** X: your mount comes to you (from behind, at a run) */
export function whistle(s: Sim) {
  const P = s.progress, b = curBreed(P), p = s.player;
  if (!b) return s.toast('你还没有自己的坐骑（敕勒川的马贩乌恩卖马，月泉镇的胡商康萨保卖骆驼）');
  if (s.indoor >= 0 || M(s).sailing) return s.toast('这里叫不来坐骑');
  if (s.riding >= 0) return;
  const a = myMount(s)!;
  // the other one goes back to its stable
  const other = s.animals[b.kind === 'horse' ? M(s).camel : M(s).horse];
  (other as any).away = true;
  const far = (a as any).away || Math.hypot(a.x - p.pos[0], a.z - p.pos[2]) > 60;
  if (far) {
    // it comes running from behind you
    const [fx, fz] = s.fwd(p);
    let x = p.pos[0] - fx * 32, z = p.pos[2] - fz * 32;
    for (let k = 0; k < 12 && !okSpot(x, z, true) && !okSpot(x, z); k++) {
      const t = (k / 12) * Math.PI * 2;
      x = p.pos[0] + Math.cos(t) * 28;
      z = p.pos[2] + Math.sin(t) * 28;
    }
    a.x = x;
    a.z = z;
    a.y = groundHeight(x, z);
  }
  (a as any).away = false;
  (a as any).coat = b.coat;
  M(s).coming = true;
  a.say = '嘶——';
  a.sayT = 1.4;
  s.toast(`你吹了一声口哨，${b.name}${far ? '从远处跑来了' : '朝你跑过来'}（F 骑上）`);
}
/** a frame: the whistled one runs in; one left far behind goes home; the boat rides under you */
export function stepMounts(s: Sim, dt: number) {
  const st = M(s), p = s.player, P = s.progress;
  const b = curBreed(P);
  if (b) {
    const a = myMount(s)!;
    (a as any).coat = b.coat;
    if (!(a as any).away && s.riding !== a.id) {
      const d = Math.hypot(p.pos[0] - a.x, p.pos[2] - a.z);
      if (st.coming && d > 3.2) {
        const sp = Math.min(13, 4 + d * 0.5);
        const ux = (p.pos[0] - a.x) / d, uz = (p.pos[2] - a.z) / d;
        a.x += ux * sp * dt;
        a.z += uz * sp * dt;
        a.y = groundHeight(a.x, a.z);
        a.yaw = Math.atan2(ux, uz);
        a.speed = sp;
      } else {
        if (st.coming) {
          st.coming = false;
          a.home = [a.x, a.z];
        }
        a.speed = 0;
        a.state = 'graze';
      }
      // left far behind: home to its stable
      if (d > 320) (a as any).away = true;
    }
  }
  // the boat: under you at sea (fallen, gone indoors or carried off by a gate: you're off it, it stays)
  if (st.sailing && (p.hp <= 0 || s.indoor >= 0 || Math.hypot(st.boat.x - p.pos[0], st.boat.z - p.pos[2]) > 6)) st.sailing = false;
  else if (!st.sailing && mt(P).boat && Math.hypot(st.boat.x - p.pos[0], st.boat.z - p.pos[2]) > 700) {
    // left far away: the fishermen tow it back to the pier
    const [bx, bz] = boatHome();
    st.boat.x = bx;
    st.boat.z = bz;
    st.boat.yaw = Math.PI / 2;
  }
  if (st.sailing) {
    // whatever shoved you (a blow, a crowd) never runs the boat aground: back to where she last floated
    if (sailBlocked(p.pos[0], p.pos[2])) {
      p.pos[0] = st.boat.x;
      p.pos[2] = st.boat.z;
    }
    st.boat.x = p.pos[0];
    st.boat.z = p.pos[2];
    if (Math.hypot(p.vel[0], p.vel[2]) > 0.3) st.boat.yaw = p.yaw;
  }
}
/** the boat's within reach (to board it) */
export const boatNear = (s: Sim) => !!mt(s.progress).boat && !M(s).sailing && s.indoor < 0 && Math.hypot(M(s).boat.x - s.player.pos[0], M(s).boat.z - s.player.pos[2]) < 5.5;
/** dry land to step onto, near the boat (null: none) */
export function shoreNear(s: Sim): [number, number] | null {
  const p = s.player.pos;
  for (let r = 2; r <= 6; r += 1.5)
    for (let k = 0; k < 16; k++) {
      const t = (k / 16) * Math.PI * 2, x = p[0] + Math.cos(t) * r, z = p[2] + Math.sin(t) * r;
      if (groundHeight(x, z) > WATER_Y + 0.15) return [x, z];
    }
  return null;
}
export function board(s: Sim) {
  const st = M(s), p = s.player;
  st.sailing = true;
  p.pos = [st.boat.x, WATER_Y + 0.55, st.boat.z];
  p.vel = [0, 0, 0];
  p.yaw = st.boat.yaw;
  s.toast('上了船。WASD 划船，只能在水上走；靠近岸边按 F 上岸');
}
export function ashore(s: Sim) {
  const st = M(s), at = shoreNear(s);
  if (!at) return s.toast('离岸太远了，靠近些再上岸');
  st.sailing = false;
  st.boat.x = s.player.pos[0];
  st.boat.z = s.player.pos[2];
  s.player.pos = [at[0], groundHeight(at[0], at[1]), at[1]];
  s.player.vel = [0, 0, 0];
  s.toast('上了岸。船就停在这儿');
}
/** at sea the deck is your floor, and land stops the boat */
export function sailFloor(s: Sim) {
  return M(s)?.sailing ? WATER_Y + 0.55 : null;
}
export function sailBlocked(x: number, z: number) {
  return groundHeight(x, z) > WATER_Y - 0.75;
}
export const sailing = (s: Sim) => !!M(s)?.sailing;

// ---------------------------------------------------------------- buying (the wares are `m:<breed>`, `saddle:<n>`, `hoof:<n>`, `boat`)
export function mountWare(id: string): { name: string; price: number; desc: string } | null {
  if (id.startsWith('m:')) {
    const b = breed(id.slice(2));
    return b ? { name: b.name, price: b.price, desc: `${b.desc}${b.rep ? `（要${REP_TIERS[b.rep].name}的声望）` : ''}` } : null;
  }
  if (id.startsWith('saddle:')) {
    const t = SADDLES[+id.slice(7)];
    return t ? { name: t.name, price: t.price, desc: `坐骑快 ${Math.round(t.spd * 100)}%` } : null;
  }
  if (id.startsWith('hoof:')) {
    const t = HOOVES[+id.slice(5)];
    return t ? { name: t.name, price: t.price, desc: `坐骑快 ${Math.round(t.spd * 100)}%，${t.desc}` } : null;
  }
  if (id === 'boat') return { name: '渔船', price: BOAT_PRICE, desc: '一条带帆的小渔船，停在望潮镇码头，能出海去岛上' };
  return null;
}
/** can it be bought (null: yes; else why not) */
export function mountBlock(s: Sim, id: string): string | null {
  const P = s.progress, m = mt(P);
  if (id.startsWith('m:')) {
    const b = breed(id.slice(2))!;
    if (m.have.includes(b.id)) return `你已经有${b.name}了`;
    if (repTier(P, b.land) < b.rep) return `${b.name}只卖给${REP_TIERS[b.rep].name}的朋友（你的声望还不够）`;
  }
  if (id.startsWith('saddle:') && m.saddle >= +id.slice(7)) return '你的鞍已经不比这个差了';
  if (id.startsWith('hoof:') && m.hoof >= +id.slice(5)) return '你的蹄铁已经不比这个差了';
  if ((id.startsWith('saddle:') || id.startsWith('hoof:')) && !m.have.length) return '你还没有坐骑';
  if (id === 'boat' && m.boat) return '你已经有船了';
  return null;
}
/** paid for: give it */
export function giveMount(s: Sim, id: string) {
  const P = s.progress, m = mt(P);
  if (id.startsWith('m:')) {
    const b = breed(id.slice(2))!;
    m.have.push(b.id);
    m.cur = b.id;
    s.toast(`${b.name}是你的了！按 X 吹哨它就会跑来，F 骑上。包袱里能换坐骑`);
    whistle(s);
  } else if (id.startsWith('saddle:')) {
    m.saddle = +id.slice(7);
    s.toast(`换上了${SADDLES[m.saddle].name}`);
  } else if (id.startsWith('hoof:')) {
    m.hoof = +id.slice(5);
    s.toast(`钉上了${HOOVES[m.hoof].name}`);
  } else if (id === 'boat') {
    m.boat = true;
    s.toast('渔船是你的了，就停在码头尽头。走过去按 F 上船');
  }
  save(P);
}
/** fodder: your mount, near you, eats it */
export function feed(s: Sim, how: 'fodder' | 'beancake') {
  const P = s.progress, b = curBreed(P), a = myMount(s);
  if (!b || !a || (a as any).away || Math.hypot(a.x - s.player.pos[0], a.z - s.player.pos[2]) > 8) {
    s.toast(b ? `${b.name}不在身边（X 吹哨叫它来）` : '你还没有坐骑');
    return false;
  }
  const n = how === 'fodder' ? 5 : 12;
  mt(P).bond[b.id] = Math.min(100, bondOf(P, b.id) + n);
  a.say = '♪';
  a.sayT = 1.2;
  s.toast(`${b.name}吃得很香（亲密 ${bondOf(P, b.id)}/100，越亲跑得越快）`);
  save(P);
  return true;
}
/** in the bag: ride another one of yours */
export function chooseMount(s: Sim, id: string) {
  const P = s.progress, m = mt(P);
  if (!m.have.includes(id) || s.riding >= 0) return;
  const old = myMount(s);
  if (old) (old as any).away = true;
  m.cur = id;
  save(P);
  s.toast(`换成了${breed(id)!.name}（X 吹哨叫它来）`);
}
export const landOf = (s: Sim) => regionAt(s.player.pos[0], s.player.pos[2]);
