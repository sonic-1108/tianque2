import type { Sim } from './sim';
import { addTitle, bag, done } from './play';
import { save } from './progress';

export const FIRE_CHOICES = [
  { label: '移开炉边', heat: -12 },
  { label: '小火', heat: 13 },
  { label: '中火', heat: 24 },
  { label: '旺火', heat: 35 },
];

const RECIPES = [
  { name: '松火姜汤', start: 34, steps: [
    { name: '温水醒姜', min: 55, max: 61 },
    { name: '添水慢煎', min: 66, max: 74 },
    { name: '离火收味', min: 53, max: 61 },
  ] },
  { name: '雪梨姜汤', start: 48, steps: [
    { name: '旺火煮梨', min: 80, max: 86 },
    { name: '离炉下姜', min: 68, max: 75 },
    { name: '回炉收汤', min: 80, max: 88 },
  ] },
  { name: '烤枣姜汤', start: 28, steps: [
    { name: '小火煨枣', min: 38, max: 46 },
    { name: '中火煮姜', min: 62, max: 68 },
    { name: '小火收甜', min: 74, max: 82 },
  ] },
];

export const teaRecipe = (day: number) => RECIPES[day % RECIPES.length];
export const teaReady = (s: Sim) => s.progress.done?.['snow-tea-day'] !== s.clock.day;

export function heatTea(temp: number, heat: number, step: { min: number; max: number }) {
  const next = Math.min(100, Math.max(0, temp + heat));
  return { temp: next, good: next >= step.min && next <= step.max };
}

export function finishTea(s: Sim, day: number, score: number) {
  if (day !== s.clock.day || !teaReady(s) || score < 2) return 0;
  const d = done(s.progress), b = bag(s.progress);
  const cups = score === 3 ? 3 : 1;
  d['snow-tea-day'] = day;
  if (score === 3) {
    d['snow-tea-perfect'] = (d['snow-tea-perfect'] ?? 0) + 1;
    if (d['snow-tea-perfect'] === 3) addTitle(s, '雪炉掌火');
  }
  b.ginger = (b.ginger ?? 0) + cups;
  save(s.progress);
  return cups;
}
