// 诊断 (owner: the Windows laptop is very laggy; "look at it from the back end"): what this browser draws with and how
// it has been running, sent to the hub so it can be read there (`/api/diag/get`, read by the repo's `diag` workflow).
// Only technical numbers: the GPU's name, frame times, draw counts, memory, the window, the browser; no name, no save.
// Sent when the player presses 发送诊断 (F9 panel), and once by itself in a session that runs badly for a minute.
import { API } from './account';
import { GFX, GLREF, gfxLevel } from '../render/gfx';
import { BUILD } from './coop';

export const diag = { code: '', sending: false, auto: false, err: '' };

function snapshot(sim: any, why: string) {
  const gl = GLREF.gl;
  const ctx = gl?.getContext?.();
  const cap = gl?.capabilities ?? {};
  const ext = (n: string) => !!ctx?.getExtension?.(n);
  const mem = (performance as any).memory;
  const nav: any = navigator;
  const p = sim?.player?.pos;
  return {
    why,
    build: BUILD,
    at: new Date().toISOString(),
    gpu: GFX.gpu,
    vendor: GFX.vendor,
    soft: GFX.soft,
    igpu: GFX.igpu,
    pick: GFX.pick,
    level: gfxLevel(),
    fps: +GFX.fps.toFixed(1),
    ms: +GFX.ms.toFixed(1),
    worst: Math.round(GFX.worst),
    sim: +GFX.sim.toFixed(2),
    calls: GFX.calls,
    tris: GFX.tris,
    programs: GFX.programs,
    hitches: GFX.hitches,
    longN: GFX.longN,
    longMs: GFX.longMs,
    canvas: GFX.canvas,
    textures: gl?.info?.memory?.textures ?? -1,
    geometries: gl?.info?.memory?.geometries ?? -1,
    webgl2: !!cap.isWebGL2,
    maxTex: cap.maxTextureSize ?? 0,
    parallelCompile: ext('KHR_parallel_shader_compile'),
    shaderCheck: gl?.debug?.checkShaderErrors,
    heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : -1,
    heapLimitMB: mem ? Math.round(mem.jsHeapSizeLimit / 1048576) : -1,
    cores: nav.hardwareConcurrency ?? -1,
    deviceMemGB: nav.deviceMemory ?? -1,
    dpr: window.devicePixelRatio,
    screen: `${screen.width}x${screen.height}`,
    window: `${innerWidth}x${innerHeight}`,
    ua: nav.userAgent,
    platform: nav.userAgentData?.platform ?? nav.platform ?? '',
    where: p ? [Math.round(p[0]), Math.round(p[2])] : null,
    indoor: sim?.indoor ?? -1,
    bodies: sim?.fighters?.filter?.((f: any) => !f.benched && f.hp > 0).length ?? -1,
    hist: GFX.hist.slice(-120),
  };
}
export async function sendDiag(sim: any, why = 'button') {
  if (diag.sending) return diag.code;
  diag.sending = true;
  diag.err = '';
  try {
    const r = await fetch(`${API}/api/diag/put`, { method: 'POST', body: JSON.stringify({ d: snapshot(sim, why) }) });
    const j = await r.json();
    if (j.code) diag.code = j.code;
    else diag.err = j.error ?? '没发出去';
  } catch {
    diag.err = '连不上服务器';
  }
  diag.sending = false;
  return diag.code;
}
/** a session that runs badly for a minute sends one report by itself (once) */
let bad = 0;
export function watchDiag(sim: any) {
  if (diag.auto || document.hidden) return;
  if (GFX.fps < 2.5 && GFX.worst > 850) { /* held back by the browser (window not shown): not our slowness */ } else if (GFX.fps > 0 && (GFX.fps < 22 || GFX.hitches >= 6)) bad++;
  else bad = Math.max(0, bad - 2);
  if (bad >= 60) {
    diag.auto = true;
    void sendDiag(sim, 'auto: slow a minute');
  }
}
