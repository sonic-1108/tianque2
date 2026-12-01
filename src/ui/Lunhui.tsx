// 轮回秘境 between stages: three 机缘, pick one (click, or 1 / 2 / 3). Closing without picking only hides it; it
// comes back until you choose (lunhui.ts).
import { useEffect, useState } from 'react';
import type { Sim } from '../game/sim';
import { blessOf, pickBless } from '../game/lunhui';

export function LunhuiPick({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [, force] = useState(0);
  const run = sim.lh.run;
  const offer = run?.offer ?? [];
  const choose = (id: string) => {
    pickBless(sim, id);
    force((n) => n + 1);
    onClose();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i >= 0 && offer[i]) {
        e.preventDefault();
        choose(offer[i]);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  if (!run || run.state !== 'pick') return null;
  return (
    <div className="game-wrap">
      <div className="game-box lh-pick">
        <div className="game-title">第 {run.depth} 层已破 · 挑一样机缘</div>
        <p className="game-note">只管这一轮。走出殿门或者倒下，机缘就散了。</p>
        <div className="lh-cards">
          {offer.map((id, i) => {
            const b = blessOf(id);
            const have = run.bless[id] ?? 0;
            return (
              <button key={id} className={'lh-card' + (b.rare ? ' rare' : '')} onClick={() => choose(id)}>
                <span className="lh-key">{i + 1}</span>
                <span className="lh-icon">{b.icon}</span>
                <b>{b.name}</b>
                <span className="lh-desc">{b.desc}</span>
                {have > 0 && <span className="lh-have">已有 {have} 层</span>}
                {b.rare && <span className="lh-rare">稀有</span>}
              </button>
            );
          })}
        </div>
        {Object.keys(run.bless).length > 0 && (
          <p className="game-tip">
            身上：
            {Object.entries(run.bless)
              .map(([id, n]) => `${blessOf(id).name}${n > 1 ? ' ×' + n : ''}`)
              .join('、')}
          </p>
        )}
      </div>
    </div>
  );
}
