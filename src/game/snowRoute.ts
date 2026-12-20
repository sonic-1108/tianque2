import type { Sim } from './sim';
import { CAMP_FIRE, CAMP_WARDEN, CAVE, LAKE, NICHE, STUPAS, SUMMIT_PATH, SUMMIT_TOP, inFrame } from './snowmap';
import { groundHeight } from './world';
import { save } from './progress';
import { addTitle, earn } from './play';
import { snowActivityActions, snowActivityActive, snowActivityStatus, stepSnowActivity } from './snowActivities';
import { hanzhongActions, hanzhongStatus } from './hanzhong';

type Point = [number, number];
type Stop = { at: Point; name: string; r: number; line: string };
const pathAt = (i: number): Point => [SUMMIT_PATH[i][0], SUMMIT_PATH[i][1]];

const CLIMB: Stop[] = [
  { at: pathAt(2), name: '栈道起点', r: 7, line: '第一块路标上系着一截断绳。风从脚下往上吹，绳头一直朝着山顶。' },
  { at: NICHE, name: '半山石龛', r: 6, line: '石龛背风，灰里藏着松脂。巡山人每回都在这儿给下一班留一把干柴。' },
  { at: pathAt(32), name: '风口路标', r: 6, line: '风口的木牌几乎倒了。你把它扶正，让箭头重新朝向峰顶。' },
  { at: SUMMIT_TOP, name: '雪岭峰顶', r: 7, line: '界碑背面刻着两行名字。下面还有一处空白，正够你记下那位巡山人的名字。' },
];
const STOPS: Stop[] = [
  { at: CAMP_FIRE, name: '营地火塘', r: 7, line: '火塘边压着一张旧巡山图。冰湖那晚结了新冰，有人绕湖抄了近路。' },
  { at: [LAKE.x - LAKE.r * 0.82, LAKE.z + LAKE.r * 0.72], name: '冰湖旧灯', r: 7, line: '岸边有一盏倒扣的灯。灯下压着巡山人的字条：别从湖心过去，去寒寺看石塔上的刻痕。' },
  { at: inFrame(CAVE, STUPAS[4][0] + 2, STUPAS[4][1]), name: '寒寺石塔', r: 4, line: '石塔背风处刻了四处记号。最后一处在峰顶，旧巡山道从那边绕下来。' },
  ...CLIMB,
];
const RETURN: Stop = { at: CAMP_WARDEN, name: '回营找守山人', r: 6, line: '' };
const STAGE = 'snow-route-step', TRIAL = 'snow-route-trial-step', START = 'snow-route-trial-start', BEST = 'snow-route-trial-best';

export function snowRouteStatus(s: Sim) {
  const activity = snowActivityStatus(s);
  if (activity) return activity;
  // 寒钟记 first (the mountain's own story), then the patrol
  const saga = hanzhongStatus(s);
  if (saga) return saga;
  const d = s.progress.done;
  const stage = d?.[STAGE] ?? 0;
  const trial = d?.[TRIAL] ?? 0;
  if (trial > 0) {
    const stop = CLIMB[trial - 1];
    if (stop) return { title: '雪岭计时巡山', stop, detail: `路标 ${trial}/${CLIMB.length} · ${Math.floor(s.worldT - d![START])} 秒` };
  }
  if (stage > 0 && stage <= STOPS.length + 1) {
    const stop = STOPS[stage - 1] ?? RETURN;
    const detail = stage === 1 ? '在火边把寒气降到 20 以下，或喝一碗姜汤。'
      : stage === 3 ? '到窟口侧面的石塔辨认刻痕，或进冰窟打倒苦寒取旧图。'
      : stage >= 4 && stage <= STOPS.length ? `登山路标 ${stage - 3}/${CLIMB.length} · 到路标附近落地`
      : '跟着青色路标走';
    return { title: '雪岭 · 寒灯巡记', stop, detail };
  }
  return null;
}

export function snowRouteActions(s: Sim, folk: string): { label: string; act: () => void }[] {
  if (folk !== '雪岭 · 守山人') return [];
  if (snowActivityActive(s)) return snowActivityActions(s);
  const saga = hanzhongActions(s, folk);
  const route = patrolActions(s);
  return [...saga, ...(s.progress.done?.[TRIAL] ? route : [...route, ...snowActivityActions(s)])];
}

function patrolActions(s: Sim): { label: string; act: () => void }[] {
  const d = s.progress.done;
  const stage = d?.[STAGE] ?? 0;
  if (!stage) return [{ label: '接雪岭支线 · 寒灯巡记', act: () => {
    const state = (s.progress.done ??= {});
    if (state[STAGE]) return;
    state[STAGE] = 1;
    const bag = (s.progress.bag ??= {});
    bag.ginger = (bag.ginger ?? 0) + 1;
    save(s.progress);
    s.pushNote({ title: '寒灯巡记', text: '守山人把一只空灯架递给你：“上回巡山的人把灯留在冰湖，自己再没回营。先到火边暖一暖。等你到了湖边，看看他是不是给下一班留了话。”\n他往你包里塞了一碗姜汤（按 B 打开包袱）。' });
  } }];
  if (stage === STOPS.length + 1) return [{ label: '交还巡山记录', act: () => {
    const state = s.progress.done!;
    if (state[STAGE] !== STOPS.length + 1) return;
    state[STAGE]++;
    addTitle(s, '雪岭巡灯人');
    const bag = (s.progress.bag ??= {});
    bag.xuan = (bag.xuan ?? 0) + 2;
    earn(s, 240);
    s.pushNote({ title: '寒灯巡记 · 归营', text: '守山人把记录夹进巡山册，又添了一行：“石龛有火，冰湖有灯。往后谁先到，谁替后来的人添一把柴。”\n获得 240 文、两块玄铁和名号「雪岭巡灯人」。营地现可接计时巡山。' });
  } }];
  if (stage <= STOPS.length) return [];
  if (d?.[TRIAL]) return [{ label: '取消这次计时巡山', act: () => {
    delete s.progress.done![TRIAL];
    delete s.progress.done![START];
    save(s.progress);
  } }];
  const best = d?.[BEST];
  return [{ label: best ? `再跑计时巡山 · 最快 ${best} 秒` : '开始计时巡山', act: () => {
    const state = (s.progress.done ??= {});
    if (state[TRIAL]) return;
    state[TRIAL] = 1;
    state[START] = s.worldT;
    save(s.progress);
    s.toast('计时开始。按顺序踏过栈道、石龛、风口和峰顶。');
  } }];
}

function reached(s: Sim, stop: Stop) {
  const [x, z] = stop.at;
  const p = s.player;
  return s.indoor < 0 && p.grounded && Math.hypot(p.pos[0] - x, p.pos[2] - z) <= stop.r &&
    Math.abs(p.pos[1] - groundHeight(x, z)) < 6;
}

export function stepSnowRoute(s: Sim, monkBeatenHere: boolean) {
  if (snowActivityActive(s)) {
    stepSnowActivity(s);
    return;
  }
  const d = s.progress.done;
  if (!d || s.player.hp <= 0) return;
  const stage = d[STAGE] ?? 0;
  const trial = d[TRIAL] ?? 0;
  if (trial > 0) {
    const stop = CLIMB[trial - 1];
    if (!stop || !reached(s, stop)) return;
    if (trial < CLIMB.length) {
      d[TRIAL]++;
      save(s.progress);
      s.toast(`经过${stop.name} · ${trial}/${CLIMB.length}`);
      return;
    }
    const elapsed = Math.max(1, Math.ceil(s.worldT - d[START]));
    const best = d[BEST] ?? 0;
    if (!best || elapsed < best) d[BEST] = elapsed;
    delete d[TRIAL];
    delete d[START];
    if (!best) earn(s, 80);
    save(s.progress);
    s.toast(`计时巡山完成 · ${elapsed} 秒${!best || elapsed < best ? ' · 新纪录' : ''}`);
    return;
  }
  const stop = STOPS[stage - 1];
  if (!stop) return;
  const fromMonk = stage === 3 && monkBeatenHere;
  if (!fromMonk && !reached(s, stop)) return;
  if (stage === 1 && s.snow.cold > 20 && s.snow.warmUntil <= s.worldT) return;
  d[STAGE]++;
  save(s.progress);
  s.pushNote({ title: stop.name, text: fromMonk ? '苦寒从经卷里抽出一张旧图。图背面是巡山人亲手写的四处路标，他把这条路交给了你。' : stop.line });
}
