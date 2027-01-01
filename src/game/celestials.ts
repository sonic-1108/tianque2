import { coast } from './tideData';
// Shared by the map, physics, NPCs and WebGL scenes. Beijing time, independent of
// the accelerated in-game clock. A late spectator samples the same phase of the duel.
export const voidLevel = 30;
export const shrines = [
  { id: 'grove', name: '桃花坞', mark: '桃', x: 430, z: 250, y: 3, r: 19 },
  { id: 'den', name: '积雷山 · 摩云洞', mark: '牛', x: 520, z: 278, y: 4, r: 29 },
  { id: 'blades', name: '万剑林', mark: '剑', x: 610, z: 270, y: 5, r: 20 },
  { id: 'arena', name: '星轮台 · 真假斗法', mark: '斗', x: 540, z: 365, y: 5, r: 28 },
  { id: 'void', name: '虚空领地', mark: '佛', x: 620, z: 350, y: 6, r: 16 },
  { id: 'wind', name: '听风崖', mark: '耳', x: -780, z: 200, y: 24, r: 23 },
] as const;
export const [, den, , arena, voidDoor, wind] = shrines;
export const scenicGates = [
  ['听瀑谷', -178, 148, -160, 144],
  ['云渡古道', -103, 243, -108, 249],
  ['九霄灯阙', -167, 319, -176, 335],
  ['烟雨埠', 280, 137, 252, 137],
  ['柳溪水坊', 357, 137, 342, 137],
  ['金穗梯田', 454, 156, 440, 156],
  ['苍龙天门', 534, 160, 556, 156],
  ['鹤鸣泽', 781, 137, 781, 153],
  ['水帘洞', 777, 269, 771, 278],
  ...shrines.map(({ name, x, z, id }) => [name, x, z - (id === 'den' ? 24 : id === 'arena' ? 20 : 12), x, z] as const),
  ...coast.map(({name,x,z})=>[name,x,z-29,x,z] as const),
] as const;
const sacredSites=[...shrines,...coast];
export function sacredLand(x: number, z: number, height: number) {
  for (const p of sacredSites) {
    if (Math.abs(x - p.x) > p.r + 14 || Math.abs(z - p.z) > p.r + 14) continue;
    const t = Math.min(1, Math.max(0, (Math.hypot(x - p.x, z - p.z) - p.r) / 14));
    const beach = !('id' in p) && p !== coast[2] ? Math.min(1, Math.max(0, (z - p.z - 22) / 12)) : 0;
    const y = p.y - beach * (p.y + 4);
    return y + (height - y) * t * t * (3 - 2 * t);
  }
  return height;
}
const kingsSeat = { x: 784, z: 297.55 };
export const sacredSolids = [
  {x:coast[1].x,z:coast[1].z+22.4,hx:7.45,hz:3.42,h:12},
  ...[-1,1].flatMap(s=>[
    {x:coast[0].x+s*10.5,z:coast[0].z+22,hx:5.86,hz:.22,h:1.84},
    ...[-8,10].map(z=>({x:coast[0].x+s*22,z:coast[0].z+z,hx:3,hz:3,h:12})),
    ...Array.from({length:10},(_,j)=>{
      const w=12+.43*(9+8*Math.sin(Math.PI*(j+1)/12));
      return {x:coast[1].x+s*w*.97,z:coast[1].z-14+j*4.16+2.57,hx:.52,hz:.52,h:4};
    }),
    {x:coast[2].x+s*22,z:coast[2].z+16,hx:3,hz:3,h:24},
    {x:coast[2].x+s*10,z:coast[2].z+22,hx:1.75,hz:1.75,h:22},
  ]),
  ...[-1, 1].map((s) => ({ x: den.x + s * 14, z: den.z, hx: 3, hz: 18, h: 19 })),
  { x: den.x, z: den.z + 15, hx: 15, hz: 3, h: 19 },
  { x: den.x, z: den.z, hx: 14, hz: 17, h: 9, y0: 16, underside: 16 },
  { x: 784, z: 299.07, hx: 1.85, hz: 0.92, h: 3 },
  ...[-1, 1].flatMap((s) =>
    [wind, kingsSeat].map((p) => ({ x: p.x + s * 3.31, z: p.z + 1.47, hx: 0.29, hz: 0.29, h: 3 })),
  ),
  ...[-1, 1].map((s) => ({ x: voidDoor.x + s * 4, z: voidDoor.z, hx: 0.74, hz: 0.74, h: 9 })),
];
export const kings = [
  { name: '美猴王 · 孙悟空', ...kingsSeat, when: '每整点赴战，15 分回洞 · 每日 20:15–21:00 可拜访' },
  { name: '牛魔王', x: den.x, z: den.z + 8, when: '全天巡游 · 按 M 查看牛魔王位置' },
  { name: '六耳猕猴', x: wind.x, z: wind.z, when: '每整点赴星轮台斗法，15 分回听风崖' },
] as const;
export const duelDuration = 15 * 60;
export function audience(ms = Date.now()) {
  const local = ms + 8 * 3600000,
    day = Math.floor(local / 86400000),
    sec = (local - day * 86400000) / 1000;
  const duel = sec % 3600, fighting = duel < duelDuration;
  // The king wakes for every match. Keep the original evening visiting hour.
  const awake = fighting || (sec >= 72000 && sec < 75600);
  return { day, sec, duel, fighting, awake, present: [!fighting, true, !fighting] };
}
export function sign(i: number, ms = Date.now()) {
  const a = audience(ms);
  if (i !== 1 && a.fighting) return '正在星轮台斗法 · 本小时 15 分归来';
  if (i === 0) return a.awake ? '美猴王已醒 · 21:00 赴战' : '美猴王沉睡中 · ' + kings[0].when;
  return kings[i].when;
}
export const BuddhaCourt = [
  { x: 0, z: -15, size: 2.65, name: '如来佛' },
  { x: -15, z: -8, size: 1.36, name: '观世音菩萨' },
  { x: 15, z: -8, size: 1.36, name: '文殊菩萨' },
  { x: -15, z: 8, size: 1.24, name: '普贤菩萨' },
  { x: 15, z: 8, size: 1.24, name: '地藏菩萨' },
];
