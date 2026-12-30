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
] as const;
export function sacredLand(x: number, z: number, height: number) {
  for (const p of shrines) {
    if (Math.abs(x - p.x) > p.r + 14 || Math.abs(z - p.z) > p.r + 14) continue;
    const t = Math.min(1, Math.max(0, (Math.hypot(x - p.x, z - p.z) - p.r) / 14));
    return p.y + (height - p.y) * t * t * (3 - 2 * t);
  }
  return height;
}
const kingsSeat = { x: 784, z: 297.55 };
export const sacredSolids = [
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
  { name: '美猴王', x: 784, z: 297.55, when: '每日 20:00–21:00 苏醒，20:30 离洞赴战，20:45 归来' },
  { name: '牛魔王', x: den.x, z: den.z + 8, when: '每日 12:00–13:00、21:00–22:00 会客' },
  { name: '六耳猕猴', x: wind.x, z: wind.z, when: '每日 20:30–20:45 赴星轮台斗法' },
] as const;
export function audience(ms = Date.now()) {
  const local = ms + 8 * 3600000,
    day = Math.floor(local / 86400000),
    sec = (local - day * 86400000) / 1000;
  const duel = sec - 73800,
    fighting = duel >= 0 && duel < 900;
  const awake = sec >= 72000 && sec < 75600;
  const bull = (sec >= 43200 && sec < 46800) || (sec >= 75600 && sec < 79200);
  return { day, sec, duel, fighting, awake, bull, present: [!fighting, bull, !fighting] };
}
export function sign(i: number, ms = Date.now()) {
  const a = audience(ms);
  if (i !== 1 && a.fighting) return '正在星轮台斗法 · 20:45 归来';
  if (i === 1) return a.bull ? '牛魔王正在会客' : '牛魔王外出 · ' + kings[1].when;
  if (i === 0)
    return a.awake ? '美猴王已醒 · ' + (a.duel < 0 ? '20:30 赴战' : '21:00 入睡') : '美猴王沉睡中 · 20:00 苏醒';
  return kings[2].when;
}
export const BuddhaCourt = [
  { x: 0, z: -15, size: 2.65, name: '如来佛' },
  { x: -15, z: -8, size: 1.36, name: '观世音菩萨' },
  { x: 15, z: -8, size: 1.36, name: '文殊菩萨' },
  { x: -15, z: 8, size: 1.24, name: '普贤菩萨' },
  { x: 15, z: 8, size: 1.24, name: '地藏菩萨' },
];
