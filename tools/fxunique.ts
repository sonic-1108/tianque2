// 一招一相 check (plain node): casts every move of the second book at a dummy and reads what it draws (effect calls,
// line styles and shapes, things thrown, bent air, shots' looks), then lists any two moves whose drawing is the same
// or nearly so. Owner's rule: every move must look its own.  npx tsx tools/fxunique.ts [--all]
import { Sim } from '../src/game/sim';
import { SKILLS } from '../src/game/skills';
import { MOVES2 } from '../src/game/moves2';
import { fresh } from '../src/game/progress';
import { groundHeight } from '../src/game/world';
(globalThis as any).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const DT = 1 / 60;
const noIn = (o: any = {}) => ({ move: [0, 0], camYaw: 0, attack: false, dodge: false, jump: false, interact: false, skills: Array(11).fill(false), ultHeld: false, ...o });
const sig = new Map<string, Set<string>>();
for (const m of MOVES2) {
  const id = m.id;
  const P = fresh();
  P.chosen = true;
  P.level = 30;
  const s = new Sim(P);
  const p = s.player;
  p.level = 30;
  const foe = s.fighters.find((f) => f.team === 'sect')!;
  for (const f of s.fighters) if (f !== p && f !== foe && f.team !== 'player') { f.hp = 0; f.respawn = 1e9; f.pos = [900, 0, 900]; (f as any).benched = true; }
  const D = Math.max(2.2, Math.min(6, m.ai * 0.75));
  p.pos = [300, groundHeight(300, 300), 300];
  foe.pos = [300, groundHeight(300, 300 - D), 300 - D];
  foe.home = [300, 300 - D];
  foe.maxHp = foe.hp = 5e5;
  foe.master = true;
  p.yaw = 0;
  P.skills[id] = 1;
  P.bar = Array(11).fill('');
  P.bar[m.ult ? 10 : 0] = id;
  const S = new Set<string>();
  for (let t = 0; t < Math.max(2.5, m.dur + 1.5); t += DT) {
    const inp: any = noIn();
    if (m.ult) { inp.ultHeld = t < 2.6; if (t < DT) inp.skills[10] = true; } else if (t < DT) inp.skills[0] = true;
    foe.aiT = 1e9;
    s.step(DT, inp);
    for (const c of s.vq.splice(0)) {
      if (c.n === 'sound' || c.n === 'shake') continue;
      if (c.n === 'stroke') S.add(`stroke:${c.a[0]}:${c.a[1]?.k}`);
      else if (c.n === 'motes') S.add(`motes:${c.a[0]}${c.a[0] === 'glyph' ? '(' + (c.a[4]?.ch ?? '') + ')' : ''}:${c.a[1]}`);
      else if (c.n === 'haze') S.add(`haze:${c.a[0]}`);
      else if (c.n === 'kitShow') S.add(`show:${c.a[0]}`);
      else S.add(c.n);
    }
    for (const pr of s.proj) if (pr.skill === id) S.add(`shot:${pr.look ?? pr.shape}`);
    s.events.length = 0;
  }
  sig.set(id, S);
}
// how alike two drawings are: shared parts over all parts (Jaccard)
const J = (a: Set<string>, b: Set<string>) => {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / (a.size + b.size - n || 1);
};
const ids = [...sig.keys()];
const house = Object.fromEntries(MOVES2.map((m) => [m.id, m.house]));
let same = 0, close = 0;
const rows: [number, string, string][] = [];
for (let i = 0; i < ids.length; i++)
  for (let j = i + 1; j < ids.length; j++) {
    const k = J(sig.get(ids[i])!, sig.get(ids[j])!);
    if (k >= 1) same++;
    if (k >= 0.75) close++;
    rows.push([k, ids[i], ids[j]]);
  }
rows.sort((a, b) => b[0] - a[0]);
console.log(`moves ${ids.length}  identical pairs ${same}  pairs at 75%+ alike ${close}`);
console.log('most alike (same house marked *):');
for (const [k, a, b] of rows.slice(0, process.argv.includes('--all') ? 60 : 15)) console.log(`  ${(k * 100).toFixed(0).padStart(3)}%  ${house[a] === house[b] ? '*' : ' '} ${a} ~ ${b}`);
const thin = ids.filter((id) => sig.get(id)!.size < 3);
console.log('drawing next to nothing:', thin.length ? thin.map((id) => `${id}(${[...sig.get(id)!].join(',')})`).join(' ') : 'none');
if (process.argv.includes('--sig')) for (const id of ids) console.log(id.padEnd(20), [...sig.get(id)!].sort().join(' '));
void SKILLS;
