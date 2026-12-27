// F9: 性能 (render/gfx.ts). What the browser draws with, how fast, how much; 画质 自动 / 高 / 中 / 低. A browser drawing on
// the CPU (hardware acceleration off, often in a browser managed by an organisation) says so in red, with what to do.
import { useState } from 'react';
import { GFX, gfxLevel, setGfx, toggleGfxPanel, usePerfPanel, type GfxPick } from '../render/gfx';
import { diag, sendDiag } from '../net/diag';

const NAME: Record<string, string> = { auto: '自动', uhd: '4K', high: '高', mid: '中', low: '低' };
export function Perf({ sim }: { sim: any }) {
  usePerfPanel();
  const [, setT] = useState(0);
  const usePerfTick = () => setT((n) => n + 1);
  if (!GFX.show) return null;
  const lv = gfxLevel();
  const fpsCol = GFX.fps >= 50 ? '#86efac' : GFX.fps >= 30 ? '#fde68a' : '#fca5a5';
  return (
    <div className="perf" onKeyDown={(e) => { if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation(); }}>
      <div className="perf-head">
        性能 · F9
        <button onClick={toggleGfxPanel}>×</button>
      </div>
      <div className={GFX.soft ? 'perf-gpu bad' : GFX.igpu ? 'perf-gpu warn' : 'perf-gpu'}>
        显卡：{GFX.gpu || '……'}
      </div>
      {GFX.soft && <p className="perf-tip bad">浏览器没有用显卡，在用 CPU 软件渲染，所以很卡。打开浏览器设置里的「使用图形加速功能」；如果浏览器是「由组织管理」的，换 Edge 或别的浏览器试试。</p>}
      {GFX.igpu && <p className="perf-tip warn">浏览器在用 CPU 自带的核显。Windows 设置 → 系统 → 屏幕 → 显示卡，把浏览器设成「高性能」（独显），再完全重开浏览器。</p>}
      <div className="perf-grid">
        <span>帧数</span>
        <b style={{ color: fpsCol }}>{GFX.fps.toFixed(0)}</b>
        <span>每帧</span>
        <b>
          {GFX.ms.toFixed(1)} ms（最慢 {GFX.worst.toFixed(0)}）
        </b>
        <span>游戏逻辑</span>
        <b>{GFX.sim.toFixed(1)} ms</b>
        <span>卡顿</span>
        <b>{GFX.hitches} 次 / 10 秒</b>
        <span>画面</span>
        <b>{GFX.canvas}</b>
        <span>绘制</span>
        <b>
          {GFX.calls} 次 · {(GFX.tris / 1e6).toFixed(2)}M 三角
        </b>
        <span>着色器</span>
        <b>{GFX.programs}</b>
      </div>
      <div className="perf-q">
        画质
        {(['auto', 'uhd', 'high', 'mid', 'low'] as GfxPick[]).map((p) => (
          <button key={p} disabled={p === 'uhd' && GFX.soft} className={GFX.pick === p ? 'on' : ''} onClick={() => setGfx(p)}>
            {NAME[p]}
          </button>
        ))}
      </div>
      <p className="perf-note">{GFX.pick === 'uhd' ? '4K · 按窗口比例渲染，最高 3840 × 2160。掉帧时建议选自动。' : GFX.pick === 'auto' ? '自动 · ' + NAME[lv] + (lv === 'high' && GFX.balanced ? '（优先流畅）' : '') : NAME[lv] + '画质'}</p>
      <div className="perf-q">
        <button onClick={() => void sendDiag(sim, 'button').then(() => usePerfTick())} disabled={diag.sending}>
          {diag.sending ? '发送中……' : '发送诊断'}
        </button>
        {diag.code && <b className="perf-code">诊断码 {diag.code}</b>}
        {diag.err && <span className="perf-tip bad">{diag.err}</span>}
      </div>
      <p className="perf-note">诊断只含显卡型号、帧率、卡顿、绘制量和浏览器版本这些数字，发到游戏服务器，开发者在后台看。很卡的时候也会自动发一份。</p>
    </div>
  );
}
