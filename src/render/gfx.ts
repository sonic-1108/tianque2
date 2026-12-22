// 画质 and the performance numbers (owner: the Windows laptop ran it terribly). Which GPU the browser really draws with
// (WebGL's unmasked renderer: a browser with hardware acceleration off, or a managed one, draws on the CPU with
// SwiftShader and everything crawls), frames per second, the worst frame, the sim's share, draw calls, triangles,
// shader programs, hitches. A level 高 / 中 / 低, picked by hand (saved in localStorage `tq2_gfx`) or 自动: drawn on the
// CPU starts low; a long run of slow frames steps it down, a long run of fast ones back up (not past what was asked).
//   高: sharp (pixel ratio up to 1.75), 2048 sun shadows, bloom, bent air, multisampling
//   中: pixel ratio 1, 1024 shadows, bloom, no bent air, no multisampling
//   低: pixel ratio 0.75, no shadows, no post pass at all (the renderer does the tone curve itself)
import { useEffect, useState } from 'react';

export type GfxPick = 'auto' | 'high' | 'mid' | 'low';
export type GfxLevel = 'high' | 'mid' | 'low';
const KEY = 'tq2_gfx';
const load = (): GfxPick => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'high' || v === 'mid' || v === 'low' || v === 'auto' ? v : 'auto';
  } catch {
    return 'auto';
  }
};
export const GFX = {
  pick: load() as GfxPick,
  /** what 自动 settled on */
  auto: 'high' as GfxLevel,
  gpu: '',
  vendor: '',
  /** drawn on the CPU (no GPU at all) */
  soft: false,
  /** a weak built-in GPU (the laptop's own, not the graphics card) */
  igpu: false,
  fps: 0,
  ms: 0,
  worst: 0,
  sim: 0,
  calls: 0,
  tris: 0,
  programs: 0,
  hitches: 0,
  canvas: '',
  /** the panel (F9) */
  show: false,
  ups: 0,
  /** the last two minutes, a line a second (诊断: net/diag.ts sends it) */
  hist: [] as { t: number; fps: number; worst: number; sim: number; calls: number; tris: number; hitch: number; lv: string; hidden: boolean }[],
  /** the browser's own long tasks (over 50 ms on the main thread) in the last minute: count and total ms */
  longN: 0,
  longMs: 0,
};
/** the renderer, for 诊断 (Scene sets it) */
export const GLREF: { gl: any } = { gl: null };
// long tasks, as the browser counts them (Chrome / Edge): scripts, layout, garbage collection, shader compiles
const longs: { at: number; ms: number }[] = [];
try {
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) longs.push({ at: e.startTime, ms: e.duration });
  }).observe({ type: 'longtask', buffered: true } as any);
} catch {
  /* not in this browser */
}
// two kinds of listener: the level (App, Climate, Post re-render only when it changes) and the panel's numbers
const subs = new Set<() => void>();
const panelSubs = new Set<() => void>();
let lastLevel: GfxLevel | null = null;
const notify = () => {
  const lv = gfxLevel();
  if (lv !== lastLevel) {
    lastLevel = lv;
    subs.forEach((f) => f());
  }
  panelSubs.forEach((f) => f());
};
export const gfxLevel = (): GfxLevel => (GFX.pick === 'auto' ? GFX.auto : GFX.pick);
export function setGfx(p: GfxPick) {
  GFX.pick = p;
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* private window */
  }
  slow = fast = 0;
  notify();
}
export function toggleGfxPanel() {
  GFX.show = !GFX.show;
  notify();
}
/** re-render when the level changes */
export function useGfx() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  return gfxLevel();
}
/** re-render the panel (its numbers, shown or not) */
export function usePerfPanel() {
  const [, set] = useState(0);
  useEffect(() => {
    const f = () => set((n) => n + 1);
    panelSubs.add(f);
    return () => {
      panelSubs.delete(f);
    };
  }, []);
}
// (owner 2026-12: everything looked like mosaic: on a 1.65 screen 低 drew 0.45 of the real pixels and stretched them)
export const DPR: Record<GfxLevel, number | [number, number]> = { high: [1, 2], mid: [1, 1.4], low: 0.75 };
/** a graphics card of its own (not the laptop's built-in one, not the CPU): never stepped below 中 by itself */
// (a named card of its own: NVIDIA, a Radeon RX, Intel Arc, or Apple's larger chips. Safari only says "Apple GPU" and a
// base MacBook shares 8 GB with the system: it keeps the light copies and 1024 textures, so the tab isn't killed for memory)
const strong = () => !GFX.soft && !GFX.igpu && /nvidia|geforce|rtx|gtx|radeon rx|radeon pro|arc\(tm\) a|arc a\d|apple m\d+ (pro|max|ultra)/i.test(GFX.gpu);
/** a graphics card of its own: near bodies wear their full files (geometry and textures), not the light copies */
export const strongGpu = () => strong() && gfxLevel() !== 'low';
let born = 0;

/** read what the browser really draws with (once, when the canvas is made) */
export function readGpu(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    GFX.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    GFX.vendor = String(ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR));
  } catch {
    GFX.gpu = '（读不到）';
  }
  const g = GFX.gpu.toLowerCase();
  GFX.soft = /swiftshader|llvmpipe|softpipe|basic render|software|microsoft basic/.test(g);
  // the laptop's own graphics (AMD's in a Ryzen, Intel's): fine for the start screen, weak for this
  GFX.igpu = !GFX.soft && !/nvidia|geforce|rtx|gtx|radeon rx|apple m|apple gpu|arc\(tm\) a/i.test(GFX.gpu) && /radeon|intel|uhd|iris|vega/.test(g);
  if (GFX.soft) {
    GFX.auto = 'low';
    GFX.show = true;
  }
  notify();
}

// ---------------------------------------------------------------- frame stats (Scene's loop feeds them)
let acc = 0, n = 0, worst = 0, simAcc = 0, slow = 0, fast = 0;
const hitchTimes: number[] = [];
export function gfxFrame(dt: number, simMs: number, calls: number, tris: number, programs: number, canvas: string) {
  acc += dt;
  n++;
  simAcc += simMs;
  worst = Math.max(worst, dt);
  const now = performance.now();
  if (dt > 0.07) hitchTimes.push(now);
  while (hitchTimes.length && now - hitchTimes[0] > 10000) hitchTimes.shift();
  GFX.calls = calls;
  GFX.tris = tris;
  GFX.programs = programs;
  GFX.canvas = canvas;
  if (acc < 1) return;
  GFX.fps = n / acc;
  GFX.ms = (acc / n) * 1000;
  GFX.worst = worst * 1000;
  GFX.sim = simAcc / n;
  GFX.hitches = hitchTimes.length;
  while (longs.length && now - longs[0].at > 60000) longs.shift();
  GFX.longN = longs.length;
  GFX.longMs = Math.round(longs.reduce((a, b) => a + b.ms, 0));
  GFX.hist.push({ t: Math.round(now / 1000), fps: +GFX.fps.toFixed(1), worst: Math.round(GFX.worst), sim: +GFX.sim.toFixed(2), calls, tris, hitch: GFX.hitches, lv: gfxLevel(), hidden: document.hidden });
  if (GFX.hist.length > 120) GFX.hist.shift();
  acc = n = worst = simAcc = 0;
  // 自动: four slow seconds in a row step down; twenty fast ones step back up (twice at most, so it can't see-saw)
  // (the first 40 seconds and any second spent loading are not judged: boot, a jump and a new outfit stall on purpose)
  born ||= now;
  // (a window behind others or a pane not shown runs its frames once a second: that's the browser holding it back, not
  // the game being slow; the owner's laptop went to 低 like this and everything turned to mosaic)
  const throttled = GFX.fps < 2.5 && GFX.worst > 850;
  const busy = throttled || now - born < 40000 || (globalThis as any).__T2_HOLDST?.on || ((globalThis as any).__T2_STREAM?.waiting ?? 0) > 6;
  if (GFX.pick === 'auto' && !document.hidden && !busy) {
    if (GFX.fps < 33) {
      slow++;
      fast = 0;
    } else if (GFX.fps > 55) {
      fast++;
      slow = 0;
    } else slow = fast = 0;
    if (slow >= 4 && GFX.auto !== 'low' && !(strong() && GFX.auto === 'mid')) {
      GFX.auto = GFX.auto === 'high' ? 'mid' : 'low';
      slow = 0;
      notify();
    } else if (fast >= (strong() ? 8 : 20) && GFX.auto !== 'high' && !GFX.soft && (GFX.ups < 2 || strong())) {
      GFX.auto = GFX.auto === 'low' ? 'mid' : 'high';
      GFX.ups++;
      fast = 0;
      notify();
    }
  }
  diagTick?.();
  if (GFX.show) panelSubs.forEach((f) => f());
}
/** once a second (net/diag.ts watches for a bad minute through this) */
let diagTick: (() => void) | null = null;
export const onSecond = (f: () => void) => (diagTick = f);
