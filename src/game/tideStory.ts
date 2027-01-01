import type { Sim } from './sim';
import type { Fighter } from './types';
import { coast, tideGiants, tideEndings } from './tideData';
import { rearmGiant } from './giants';
import { save } from './progress';
import { done, earn, addTitle } from './play';

// Four checkpoints per stop: witness, trial, battle, return. The host owns the story in a party.
export const tideStage = (s: Sim) => s.progress.done?.tideChapter ?? 0;
export const tideSite = (x: number, z: number) => coast.findIndex((c) => Math.hypot(x - c.x, z - c.z) < 45);
export function tideRun() {
  return {
    guestLights: [] as number[],
    people: [] as number[],
    bosses: [] as number[],
    contact: -1,
    deadline: 0,
    relay: 0,
    replay: -1,
  };
}
export function tideMask(s: Sim, i: number) {
  if (i === 1) return (1 << s.tide.relay) - 1;
  return s.progress.done?.['tideLights' + i] ?? (i === 2 ? 3 : 0);
}
export function flip(mask: number, j: number) {
  return mask ^ (15 ^ (1 << (j + 2) % 4));
}
export function tideHint(s: Sim, i: number) {
  const c = coast[i],
    stage = tideStage(s),
    run = s.tide;
  if (s.netGuest) return '随房主探访三境，协助击退守关首领';
  if (run.replay === i || stage === i * 4 + 2) return '前往阵心挑战' + tideGiants[c.key].name;
  if (stage >= 12) return '三更还潮 · ' + tideEndings[(s.progress.done?.tideEnding ?? 1) - 1][1] + '　可找守灯人重战';
  if (stage < i * 4 || stage >= i * 4 + 4) return '下一站 · ' + coast[Math.floor(stage / 4)].name + '　可从传送阵前往';
  if (stage % 4 !== 1) return (stage % 4 === 3 ? '回到北边入口找' : '入口处找') + c.keeper + '　按 F 对话';
  const mask = tideMask(s, i);
  if (i === 0) return '按东、西、北依次踩入灯圈　' + [0, 1, 0, 2][mask] + ' / 3';
  if (i === 1)
    return (
      '追逐蓝火　' +
      run.relay +
      ' / 4　' +
      (run.deadline ? Math.max(0, Math.ceil(run.deadline - s.time)) + ' 秒' : '踩亮壹号灯开始计时')
    );
  // Every switch flips its own bit and its two neighbours. This matrix is its own inverse mod 2.
  const missing = 15 ^ mask;
  const next = c.pads.findIndex(
    (_, j) => !!(((missing >> (j + 2) % 4) & 1) ^ ((missing ^ (missing >> 1) ^ (missing >> 2) ^ (missing >> 3)) & 1)),
  );
  return '踩灯翻转自身与左右邻灯，点亮四盏　可试「' + c.signs[next] + '」';
}
function summon(s: Sim, i: number) {
  const f = s.fighters[s.tide.bosses[i]],
    c = coast[i];
  rearmGiant(s, f, { home: [c.x, c.z] });
  f.aggro = false;
  s.vfx('ring', [c.x, c.y + 0.15, c.z], 9, c.color, 0.95, 0.22, 1);
  s.toast(f.name + '应召现身！');
}
export function tideAction(s: Sim, i: number, choice = 0) {
  const d = done(s.progress),
    stage = tideStage(s),
    c = coast[i],
    run = s.tide;
  if (s.netGuest || !c || s.dialog !== run.people[i * 2] || s.player.hp <= 0) return false;
  if (stage === 12) {
    if (run.replay >= 0 || s.giantFight >= 0) return false;
    run.replay = i;
    summon(s, i);
    return true;
  }
  if (stage === i * 4) {
    d.tideChapter = stage + 1;
    run.contact = -1;
    s.chron('三更还潮 · ' + c.name + '。' + c.account);
    s.toast(tideHint(s, i));
  } else if (stage === i * 4 + 3) {
    if (i === 2 && !tideEndings[choice]) return false;
    d.tideChapter = stage + 1;
    if (i === 2) {
      d.tideEnding = choice + 1;
      const [, title, text] = tideEndings[choice];
      addTitle(s, title);
      s.chron(text);
      s.pushNote({ title: '三更还潮 · ' + title, text });
    } else {
      s.chron(c.answer);
      s.toast('下一站 · ' + coast[i + 1].name + '，可直接传送');
    }
    earn(s, [180, 300, 550][i]);
  } else return false;
  save(s.progress);
  return true;
}
export function tideDefeated(s: Sim, f: Fighter) {
  const i = s.tide.bosses.indexOf(f.id);
  if (i < 0) return;
  f.respawn = undefined;
  s.teles = s.teles.filter((t) => t.owner !== f.id);
  if (s.giantFight === f.id) s.giantFight = -1;
  if (s.tide.replay === i) {
    s.tide.replay = -1;
    return;
  }
  if (tideStage(s) !== 4 * i + 2) return;
  done(s.progress).tideChapter = 4 * i + 3;
  save(s.progress);
  s.toast(tideHint(s, i));
}
export function stepTide(s: Sim) {
  if (s.netGuest) return;
  const stage = tideStage(s),
    r = s.tide;
  if (r.replay >= 0) {
    const b = s.fighters[r.bosses[r.replay]];
    if (s.dist(b, s.player) > 65 && s.player.hp > 0) {
      b.hp = 0;
      b.aggro = false;
      Object.assign(b, { benched: true });
      if (s.giantFight === b.id) s.giantFight = -1;
      s.teles = s.teles.filter((t) => t.owner !== b.id);
      r.replay = -1;
    }
  }
  if (stage % 4 !== 1) return;
  const i = Math.floor(stage / 4),
    c = coast[i],
    p = s.player,
    [x, , z] = p.pos;
  if (r.deadline && s.time >= r.deadline) {
    r.deadline = r.relay = 0;
    s.toast('蓝火熄了，回壹号灯再试。');
  }
  if (s.indoor >= 0 || p.hp <= 0 || s.dialog >= 0 || !p.grounded || Math.hypot(x - c.x, z - c.z) > 18) {
    r.contact = -1;
    return;
  }
  const j = c.pads.findIndex(([dx, dz]) => Math.hypot(x - c.x - dx, z - c.z - dz) < 2);
  if (j === r.contact) return;
  r.contact = j;
  if (j < 0) return;
  let mask = tideMask(s, i);
  if (i === 0) {
    const expected = mask === 0 ? 0 : mask === 1 ? 1 : 2;
    if (expected === j) mask |= 1 << j;
    else {
      mask = j === 0 ? 1 : 0;
      s.toast('灯序错了 · 东、西、北');
    }
  } else if (i === 1) {
    if (j !== r.relay) return;
    if (r.relay === 0) r.deadline = s.time + 18;
    r.relay++;
    mask = (1 << r.relay) - 1;
  } else mask = flip(mask, j);
  s.vfx('ring', [x, c.y + 0.19, z], 2.5, c.color, 1, 0.14, 0.63);
  if (i !== 1) done(s.progress)['tideLights' + i] = mask;
  if (mask === (1 << c.pads.length) - 1) {
    r.deadline = r.relay = 0;
    done(s.progress).tideChapter = stage + 1;
    summon(s, i);
  }
  if (i !== 1 || tideStage(s) !== stage) save(s.progress);
}
