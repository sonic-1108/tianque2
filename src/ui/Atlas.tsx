// 兵器图谱 (G anywhere; 打造 at 张记铁铺 with 张大锤): the nine elements' weapon lines, five stages each, what every stage
// takes and where those things come from; the materials by element; armour and charms; the old plain weapons and the
// prizes. Forging and reforging only at the smithy (`make`); wearing anywhere. Logic in game/forge.ts, data in mats.ts.
import { useId, useState } from 'react';
import type { Sim } from '../game/sim';
import { AFFINITY, EL, ELS, FORM_NAME, FORM_OF, GRADE_NAME, LINE_FORM, MATS, PAIRED, RESONANCE, STAGES, TIERS, nextTier, prevTier, fwArt, fwId, fwName, holdsLine, matId, matName, recipe, BASE_MATS, type El, type Form } from '../game/mats';
import { fwBlock, fwForge, houseOf, ownedStage, wielded } from '../game/forge';
import { GEAR, SLOT_NAME, equipped, forge, forgeBlock, gearName, owned, wear, type Slot } from '../game/jianghu';
import { bag, purse } from '../game/play';

type Tab = 'atlas' | 'mats' | 'armor' | 'old';

/** a weapon drawn as a silhouette in its element's light; the stages add glow, runes and a halo */
export function WeaponGlyph({ form, el, n, size = 56 }: { form: Form; el: El; n: number; size?: number }) {
  const E = EL[el], id = useId();
  const blade = `url(#${id}b)`;
  const glow = [1.5, 3, 5, 8, 12][n - 1];
  const runes = n >= 2;
  const body = (() => {
    switch (form) {
      case 'jian':
        return (
          <g transform="rotate(45 32 32)">
            <path d="M29.6 42 L34.4 42 L33.6 11 L32 4 L30.4 11 Z" fill={blade} stroke={E.deep} strokeWidth="0.8" />
            {runes && <path d="M32 14 L32 38" stroke="#fff" strokeOpacity={0.35 + 0.12 * n} strokeWidth="0.9" strokeDasharray={n >= 4 ? '' : '2 2'} />}
            <path d={n >= 4 ? 'M22 42 Q32 47 42 42 L40 45 Q32 49 24 45 Z' : 'M24 42 L40 42 L40 45 L24 45 Z'} fill={E.deep} stroke={E.color} strokeWidth="0.6" />
            <rect x="30.4" y="45" width="3.2" height="10" rx="1" fill="#3a2a1c" />
            <circle cx="32" cy="57" r={n >= 3 ? 2.6 : 2} fill={n >= 3 ? E.color : E.deep} />
            {n >= 3 && <path d="M32 59 Q29 63 31 66 Q33 63 32 59" fill={E.color} opacity="0.85" />}
          </g>
        );
      case 'dao':
        return (
          <g transform="rotate(45 32 32)">
            <path d="M29.5 42 L34.5 42 C37.5 30 37.5 18 33 5 C31 15 29.5 30 29.5 42 Z" fill={blade} stroke={E.deep} strokeWidth="0.8" />
            {runes && <path d="M33.5 12 C35.5 22 35 32 33.5 39" fill="none" stroke="#fff" strokeOpacity={0.35 + 0.12 * n} strokeWidth="0.9" />}
            <ellipse cx="32" cy="43.5" rx={n >= 4 ? 7 : 5.5} ry="2" fill={E.deep} stroke={E.color} strokeWidth="0.6" />
            <rect x="30.4" y="45" width="3.2" height="10" rx="1" fill="#3a2a1c" />
            <circle cx="32" cy="58" r="2.8" fill="none" stroke={n >= 3 ? E.color : E.deep} strokeWidth="1.4" />
          </g>
        );
      case 'bi':
        return (
          <g transform="rotate(45 32 32)">
            <path d="M29.5 40 L34.5 40 L33.4 22 L32 15 L30.6 22 Z" fill={blade} stroke={E.deep} strokeWidth="0.8" />
            {runes && <path d="M32 22 L32 37" stroke="#fff" strokeOpacity={0.4 + 0.1 * n} strokeWidth="0.8" />}
            <path d="M26 40 L38 40 L36 43 L28 43 Z" fill={E.deep} stroke={E.color} strokeWidth="0.6" />
            <rect x="30.5" y="43" width="3" height="8" rx="1" fill="#3a2a1c" />
            <circle cx="32" cy="53" r="2" fill={n >= 3 ? E.color : E.deep} />
          </g>
        );
      case 'qiang':
        return (
          <g transform="rotate(45 32 32)">
            <rect x="31" y="14" width="2" height="50" rx="1" fill="#5a3a22" />
            <path d="M28.5 15 L32 1 L35.5 15 L32 18 Z" fill={blade} stroke={E.deep} strokeWidth="0.8" />
            <path d="M32 18 Q27 24 28 30 Q31 25 32 22 Q33 25 36 30 Q37 24 32 18" fill={E.color} opacity={0.55 + 0.08 * n} />
          </g>
        );
      case 'zhang':
        return (
          <g transform="rotate(45 32 32)">
            <rect x="30.8" y="12" width="2.4" height="52" rx="1.2" fill="#4a3220" />
            <circle cx="32" cy="9" r="6" fill="none" stroke={blade} strokeWidth="2.4" />
            <circle cx="32" cy="9" r={2 + n * 0.4} fill={E.color} />
            {n >= 3 && <circle cx="32" cy="9" r="9" fill="none" stroke={E.color} strokeOpacity="0.4" strokeWidth="0.8" />}
          </g>
        );
      case 'gong':
        return (
          <g>
            <path d="M18 8 Q50 32 18 56" fill="none" stroke={blade} strokeWidth="3.4" strokeLinecap="round" />
            <path d="M18 8 L18 56" stroke={E.color} strokeOpacity="0.8" strokeWidth="0.8" />
            <path d="M14 32 L48 32 M44 29 L49 32 L44 35" stroke={E.deep} strokeWidth="1.4" fill="none" />
            {n >= 3 && <circle cx="34" cy="32" r="2.4" fill={E.color} />}
          </g>
        );
      case 'nu':
        return (
          <g>
            <rect x="14" y="30" width="38" height="5" rx="1.5" fill="#4a3220" />
            <path d="M44 14 Q54 32 44 50" fill="none" stroke={blade} strokeWidth="3" strokeLinecap="round" />
            <path d="M44 14 L44 50" stroke={E.color} strokeOpacity="0.7" strokeWidth="0.8" />
            <path d="M18 35 L22 46 L26 35" fill="#3a2a1c" />
            {n >= 3 && <circle cx="40" cy="32.5" r="2.2" fill={E.color} />}
          </g>
        );
      case 'qin':
        return (
          <g transform="rotate(-20 32 32)">
            <rect x="8" y="24" width="48" height="14" rx="5" fill={blade} stroke={E.deep} strokeWidth="1" />
            {[0, 1, 2, 3, 4].map((k) => (
              <path key={k} d={`M10 ${27 + k * 2} L54 ${27 + k * 2}`} stroke="#fff" strokeOpacity={0.3 + 0.08 * n} strokeWidth="0.5" />
            ))}
            {n >= 3 && <circle cx="47" cy="31" r="2" fill={E.color} />}
          </g>
        );
      case 'wan':
        return (
          <g transform="rotate(-30 32 32)">
            <rect x="16" y="20" width="32" height="24" rx="8" fill={blade} stroke={E.deep} strokeWidth="1" />
            <path d="M24 20 L24 44 M32 20 L32 44 M40 20 L40 44" stroke={E.deep} strokeWidth="1.2" opacity="0.7" />
            {n >= 3 && <circle cx="32" cy="32" r="3.2" fill={E.color} stroke="#fff" strokeOpacity="0.6" strokeWidth="0.6" />}
          </g>
        );
      case 'xia':
        return (
          <g>
            <rect x="12" y="22" width="40" height="28" rx="3" fill={blade} stroke={E.deep} strokeWidth="1" />
            <path d="M26 22 Q26 14 32 14 Q38 14 38 22" fill="none" stroke={E.deep} strokeWidth="2" />
            <rect x="12" y="34" width="40" height="2" fill={E.deep} opacity="0.6" />
            {n >= 3 && <rect x="29" y="31" width="6" height="7" rx="1" fill={E.color} />}
          </g>
        );
    }
  })();
  return (
    <svg className={'wglyph' + (n >= 4 ? ' pulse' : '')} viewBox="0 0 64 64" width={size} height={size} style={{ filter: `drop-shadow(0 0 ${glow}px ${E.color})` }}>
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.55 + 0.08 * n} />
          <stop offset="0.45" stopColor={E.color} />
          <stop offset="1" stopColor={E.deep} />
        </linearGradient>
      </defs>
      {n >= 5 && <circle cx="32" cy="32" r="29" fill="none" stroke={E.color} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 4" />}
      {body}
    </svg>
  );
}

/** a forged weapon's picture: rendered from its Tripo model when there is one, else drawn */
/** whose weapons the pictures show (every house its one kind: set by the atlas as it draws) */
let picHouse: string | null = null;
/** each house's weapon as a picture of its real 3D model (the Tripo previews, keyed out: public/codex/wpn-*.webp) */
const WPN_PIC: Record<string, string> = {
  kuangren: 'cleaver', anqi: 'knife', yingren: 'dagger', tianzi: 'imperial', jiaoyi: 'case', dixian: 'crane', jianke: 'jian',
  qiangwang: 'spear', fushi: 'taomu', qinshi: 'guqin', yushou: 'bonestaff', duzong: 'gudagger', gongshou: 'bow',
  shuangdao: 'saber', jiguan: 'crossbow',
};
/** the metal of each tier over the picture: rough iron, bronze, bright silver, gold */
const TIER_FILTER = ['', 'grayscale(0.55) brightness(0.72) contrast(1.15)', 'sepia(0.85) saturate(1.5) hue-rotate(-12deg) brightness(0.9) contrast(1.1)', 'grayscale(0.6) brightness(1.3) contrast(1.2)', 'sepia(1) saturate(3.2) hue-rotate(2deg) brightness(1.12) contrast(1.1)', 'sepia(1) saturate(3.2) hue-rotate(2deg) brightness(1.12) contrast(1.1)'];
export function WeaponPic({ el, n, size = 56 }: { el: El; n: number; size?: number }) {
  if (fwArt(el, n) && holdsLine(picHouse, el))
    return <img className={'wpic' + (n >= 4 ? ' pulse' : '')} src={`${import.meta.env.BASE_URL}portraits/fw-${el}-${n}.png`} width={size} height={size} alt="" style={{ filter: `drop-shadow(0 0 ${[2, 3, 5, 8, 12][n - 1]}px ${EL[el].color})` }} />;
  const pic = picHouse ? WPN_PIC[picHouse] : 'jian';
  if (pic) {
    const glow = [0, 2, 4, 7, 12, 12][n] ?? 4;
    return (
      <span className={'wpic3d' + (n >= 3 ? ' lit' : '') + (n >= 4 ? ' pulse' : '')} style={{ width: size, height: size, ['--el' as any]: EL[el].color }}>
        <img src={`${import.meta.env.BASE_URL}codex/wpn-${pic}.webp`} width={size} height={size} alt="" draggable={false} style={{ filter: `${TIER_FILTER[n] ?? ''} drop-shadow(0 0 ${glow}px ${EL[el].color})` }} />
      </span>
    );
  }
  return <WeaponGlyph form={picHouse ? FORM_OF[picHouse] ?? 'jian' : 'jian'} el={el} n={n} size={size} />;
}

/** a material's seal: its element's character, its grade in the border */
export function Seal({ id, size = 30 }: { id: string; size?: number }) {
  const M = MATS[id];
  if (!M) return <span className="mseal base" style={{ width: size, height: size, fontSize: size * 0.5 }}>{(BASE_MATS[id]?.name ?? id).slice(0, 1)}</span>;
  const E = EL[M.el];
  return (
    <span className={`mseal g${M.grade}`} style={{ width: size, height: size, fontSize: size * 0.55, background: E.deep, color: E.color, borderColor: M.grade === 2 ? '#f6c445' : E.color, boxShadow: M.grade ? `0 0 ${M.grade * 6}px ${E.color}` : undefined }} title={M.name}>
      {E.name}
    </span>
  );
}

export function Atlas({ sim, make, onClose }: { sim: Sim; make: boolean; onClose: () => void }) {
  const [, setN] = useState(0);
  const detailId = useId();
  const bump = () => setN((k) => k + 1);
  const P = sim.progress, B = bag(P);
  const house = houseOf(P), aff = AFFINITY[house ?? ''];
  const w = wielded(P);
  const [tab, setTab] = useState<Tab>('atlas');
  const [sel, setSel] = useState<{ el: El; n: number }>(() => (w ? { el: w.el, n: Math.min(5, w.n + 1) } : { el: aff ?? 'fire', n: 1 }));
  const [notice, setNotice] = useState('');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [matQuery, setMatQuery] = useState('');
  const [onlyReady, setOnlyReady] = useState(false);
  const [readyElements, setReadyElements] = useState(false);
  const query = matQuery.trim().toLowerCase();
  const materialIds = [...ELS.flatMap((el) => ([0, 1, 2] as const).map((g) => matId(el, g))), ...Object.keys(BASE_MATS)]
    .filter((id) => (!onlyOwned || (B[id] ?? 0) > 0) && (!query || `${matName(id)} ${MATS[id]?.from ?? BASE_MATS[id]?.from ?? ''}`.toLowerCase().includes(query)));
  const element = EL[sel.el];
  picHouse = houseOf(P);
  const have = ownedStage(P, sel.el);
  const ready = ELS.filter((el) => {
    const next = nextTier(ownedStage(P, el));
    return next <= 5 && !fwBlock(sim, el, next, true);
  });
  const inspect = (el: El, n: number) => {
    setSel({ el, n });
    setNotice('');
  };
  const selectElement = (el: El) => inspect(el, Math.min(5, nextTier(ownedStage(P, el))));
  const confirm = (message: string) => {
    setNotice(message);
    bump();
  };
  return (
    <div className="game-wrap">
      <div className="game-box atlas-box" role="dialog" aria-modal="true" aria-labelledby="atlas-title">
        <header className="atlas-header">
          <div>
            <h2 id="atlas-title">{make ? '张记铁铺' : '兵器图谱'}</h2>
            <p className="atlas-hand">当前兵器 <strong>{gearName(P, equipped(P).weapon)}</strong>
              {w && <span> · {EL[w.el].name}系{w.res ? ' · 共鸣' : ''}</span>}
            </p>
          </div>
          <div className="atlas-header-actions">
            <span className="atlas-coins"><strong>{purse(P).toLocaleString('zh-CN')}</strong> 文</span>
            <button type="button" className="atlas-close" onClick={onClose} aria-label="关闭兵器图谱" title="关闭（Esc）">×</button>
          </div>
        </header>
        <nav className="atlas-tabs" aria-label="铁铺分类">
          {([
            ['atlas', '兵器 · 品级'], ['mats', '材料与来源'], ['armor', '护甲 · 佩饰 · 鞋履'], ['old', '旧兵与奖赏'],
          ] as [Tab, string][]).map(([key, name]) => (
            <button type="button" key={key} aria-pressed={tab === key} onClick={() => { setTab(key); setNotice(''); }}>{name}</button>
          ))}
        </nav>
        <div className="atlas-content">
          {tab === 'atlas' && (
            <div className="atlas-body">
              <div className="atlas-catalog">
                <div className="atlas-section-head">
                  <h3>选择元素</h3>
                  {make && (ready.length > 0 || readyElements) && (
                    <button type="button" className="atlas-plain" aria-pressed={readyElements} onClick={() => {
                      if (!readyElements && !ready.includes(sel.el)) selectElement(ready[0]);
                      setReadyElements(!readyElements);
                    }}>
                      {readyElements ? '显示全部元素' : `只看可锻造 · ${ready.length} 系`}
                    </button>
                  )}
                </div>
                <div className="atlas-elements" aria-label="兵器元素">
                  {ELS.filter((el) => !readyElements || ready.includes(el) || el === sel.el).map((el) => (
                    <button type="button" className="atlas-element" key={el} aria-pressed={sel.el === el} onClick={() => selectElement(el)}>
                      <span className="ag-el" style={{ background: EL[el].deep, borderColor: EL[el].color, color: EL[el].color }}>{EL[el].name}</span>
                      <span><strong>{EL[el].effect}</strong><small>{aff === el ? '本命共鸣' : make && ready.includes(el) ? '可锻造' : ownedStage(P, el) ? `已有${STAGES[ownedStage(P, el) - 1].name}` : '未铸造'}</small></span>
                    </button>
                  ))}
                </div>
                <div className="atlas-section-head"><h3>{element.name}系 · 品级</h3></div>
                <div className="atlas-stages" aria-label="兵器品级">
                  {TIERS.map((stage) => {
                    const n = stage.n;
                    const status = w?.el === sel.el && w.n === n ? '已装备' : have === n ? '已拥有' : have > n ? '已升级'
                      : stage.pro && !P.hero ? '散人不能用' : n === have + 1 && ready.includes(sel.el) && make ? '可锻造' : `需 ${stage.lvl} 级`;
                    return (
                      <button type="button" className="atlas-stage" key={n} aria-pressed={sel.n === n} onClick={() => inspect(sel.el, n)}>
                        <WeaponPic el={sel.el} n={n} size={54} />
                        <strong>{stage.name}</strong><small>{status}</small>
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="atlas-jump atlas-plain" onClick={() => document.getElementById(detailId)?.scrollIntoView({ block: 'start' })}>
                  查看所选兵器 ↓
                </button>
                <p className="atlas-tip">{make ? '升级会把上一档兵器回炉。已装备的同系兵器会随之升级。散人最高白银，黄金要转职。' : '可查看配方或切换已拥有的兵器。打造和升级找张大锤；宝箱、秘洞、副本和打碎的罐子里也能捡到。'}</p>
              </div>
              <Detail sectionId={detailId} sim={sim} make={make} el={sel.el} n={sel.n} onForge={confirm} onWear={bump} />
            </div>
          )}
          {tab === 'mats' && (
            <>
              <div className="atlas-tools">
                <input type="search" aria-label="搜索材料或来源" placeholder="搜索材料或来源" value={matQuery} onChange={(e) => setMatQuery(e.target.value)} onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }} />
                <label><input type="checkbox" checked={onlyOwned} onChange={(e) => setOnlyOwned(e.target.checked)} /> 只看已持有</label>
              </div>
              <div className="atlas-materials">
                {materialIds.map((id) => (
                  <div className="atlas-mat" key={id}>
                    <Seal id={id} size={32} />
                    <div><strong>{matName(id)}</strong><small>{MATS[id] ? `${GRADE_NAME[MATS[id].grade]}料 · ` : ''}{MATS[id]?.from ?? BASE_MATS[id]?.from}</small></div>
                    <span>×{B[id] ?? 0}</span>
                  </div>
                ))}
              </div>
              {!materialIds.length && <p className="atlas-empty">没有符合条件的材料。</p>}
            </>
          )}
          {(tab === 'armor' || tab === 'old') && (
            <>
              {make && <div className="atlas-tools"><label><input type="checkbox" checked={onlyReady} onChange={(e) => setOnlyReady(e.target.checked)} /> 只看可打造</label></div>}
              <GearList sim={sim} make={make} which={tab} onlyReady={onlyReady} onChange={bump} onForge={confirm} />
            </>
          )}
        </div>
        <footer className="atlas-footer">
          <span role="status">{notice || (make ? '张大锤在此打造、升级与换兵器' : '图谱查阅 · 已拥有武器可随时换装')}</span>
          <button type="button" className="atlas-plain" onClick={onClose}>离开 · Esc</button>
        </footer>
      </div>
    </div>
  );
}

function Detail({ sectionId, sim, make, el, n, onForge, onWear }: { sectionId: string; sim: Sim; make: boolean; el: El; n: number; onForge: (msg: string) => void; onWear: () => void }) {
  const P = sim.progress, B = bag(P), E = EL[el], st = STAGES[n - 1];
  const house = houseOf(P), form = LINE_FORM[el], res = AFFINITY[house ?? ''] === el;
  const have = ownedStage(P, el), mine = have >= n, id = fwId(el, n);
  const why = mine ? null : fwBlock(sim, el, n, make);
  const R = recipe(el, n);
  const on = equipped(P).weapon === fwId(el, have);
  const extra = el === 'wind' ? '跑得快，出手快' : el === 'earth' ? '少受伤' : el === 'wood' ? '吸血' : el === 'water' ? '回气快' : el === 'metal' ? '暴击' : '';
  return (
    <section id={sectionId} className="atlas-detail" aria-label={fwName(el, n, house)}>
      <div className="ad-pic" style={{ background: `radial-gradient(circle at 50% 45%, ${E.deep} 0%, #120d09 72%)` }}>
        <WeaponPic el={el} n={n} size={146} />
      </div>
      <div className="ad-name" style={{ color: E.color }}>
        {fwName(el, n, house)}
      </div>
      <div className="ad-sub">
        {E.name}系 · {st.name} · {FORM_NAME[form]}
        {house && PAIRED.has(house) && FORM_OF[house] === form ? '（一对）' : ''}
        {!holdsLine(house, el) && <span className="ad-note">（你的职业不拿{FORM_NAME[form]}：手里还是原来的兵器，带上{E.name}系的光和特效）</span>}
        {res && <b className="ag-aff">本命共鸣：特效强 {Math.round((RESONANCE - 1) * 100)}%</b>}
      </div>
      <div className="ad-stats">
        伤害 +{Math.round(st.dmg * 100)}%{extra && ` · ${extra}`} · 特效强度 {Math.round(st.k * (res ? RESONANCE : 1) * 100)}%
      </div>
      <p className="ad-effect"><b style={{ color: E.color }}>{E.effect}</b>　{E.desc}</p>
      {mine ? (
        <div className="ad-own">
          {have === n ? '已铸成' : `已铸到${STAGES[have - 1].name}`}
          {have === n && (
            <button
              onClick={() => {
                wear(sim, id);
                onWear();
              }}
            >
              {on ? '卸下' : '拿在手里'}
            </button>
          )}
        </div>
      ) : (
        <>
          <h3 className="atlas-recipe-title">锻造配方</h3>
          <div className="ad-recipe">
            {n > 1 && (
              <div className={'ar-line' + (have >= prevTier(n) ? '' : ' short')}>
                <WeaponPic el={el} n={prevTier(n)} size={26} />
                <span>{fwName(el, prevTier(n), house)}（回炉升级）</span>
                <span className="ar-n">{have >= prevTier(n) ? '有' : '没有'}</span>
              </div>
            )}
            {Object.entries(R).map(([m, k]) => {
              const h = B[m] ?? 0;
              return (
                <div key={m} className={'ar-line' + (h >= k ? '' : ' short')}>
                  <Seal id={m} size={26} />
                  <span>
                    {matName(m)}
                    <small>{MATS[m]?.from ?? BASE_MATS[m]?.from}</small>
                  </span>
                  <span className="ar-n">
                    {h} / {k}{h < k && <small>缺 {k - h}</small>}
                  </span>
                </div>
              );
            })}
            <div className={'ar-line coins' + (purse(P) < st.coins ? ' short' : '')}>
              <span>铜钱</span><strong className="ar-n">{purse(P)} / {st.coins} 文</strong>
            </div>
            <div className={'ar-line coins' + (P.level < st.lvl || (st.pro && !P.hero) ? ' short' : '')}>
              <span>锻造门槛</span><strong className="ar-n">{st.lvl} 级{st.pro ? ' · 转职后' : ''}</strong>
            </div>
          </div>
          <button
            className="ad-forge"
            disabled={!!why}
            onClick={() => {
              if (fwForge(sim, el, n)) onForge(`${fwName(el, n, house)} · ${n === 1 ? '打造完成' : '升级完成'}`);
            }}
          >
            {n === 1 ? '打造兵器' : `升级为${st.name}`}
          </button>
          {why && <p className="atlas-block">{why}</p>}
        </>
      )}
      <details className="ad-more">
        <summary>白银与黄金特效</summary>
        <ul className="ad-fx">
          <li className={n >= 3 ? '' : 'off'}><b style={{ color: E.color }}>白银 · {E.sub[0]}</b>　{E.sub[1]}</li>
          <li className={n >= 5 ? '' : 'off'}><b style={{ color: E.color }}>黄金异象 · {E.ult[0]}</b>　{E.ult[1]}</li>
        </ul>
      </details>
    </section>
  );
}

function GearList({ sim, make, which, onlyReady, onChange, onForge }: {
  sim: Sim; make: boolean; which: 'armor' | 'old'; onlyReady: boolean; onChange: () => void; onForge: (message: string) => void;
}) {
  const P = sim.progress, equippedGear = equipped(P), mine = owned(P), B = bag(P);
  const list = GEAR.filter((g) => (which === 'armor' ? g.slot !== 'weapon' : g.slot === 'weapon'))
    .filter((g) => make || mine.includes(g.id) || g.prize || g.seller)
    .filter((g) => !make || !onlyReady || (!g.prize && !g.seller && !mine.includes(g.id) && !forgeBlock(sim, g)));
  if (!list.length) return <p className="atlas-empty">暂无符合条件的装备。</p>;
  return (
    <div className="atlas-gear">
      {list.map((g) => {
        const has = mine.includes(g.id), on = equippedGear[g.slot as Slot] === g.id;
        const why = !has && !g.prize && !g.seller ? (make ? forgeBlock(sim, g) : '到张记铁铺打造') : null;
        return (
          <article key={g.id} className="atlas-gear-card">
            <div className="atlas-gear-heading"><strong>{g.name}</strong><span>{on ? '已装备' : has ? '已拥有' : SLOT_NAME[g.slot]}</span></div>
            <p>{g.desc}</p>
            {g.prize && !has && <p className="atlas-prize">获取方式 · {g.prize === 'arena' ? '擂台魁首' : g.prize === 'tower' ? '试炼塔' : g.prize === 'land' ? '四方首领（头一回打倒就给）' : g.prize === 'quest' ? '第六章 · 四方的最后一步' : g.prize === 'saga' ? '雪岭 · 寒钟记' : '巨人挑战 · 噩梦'}</p>}
            {g.seller && !has && <p className="atlas-prize">获取方式 · {g.seller}有卖（{g.coins} 文）</p>}
            {!has && !g.prize && !g.seller && (
              <div className="atlas-costs">
                {g.lvl > 1 && <span className={P.level < g.lvl ? 'short' : ''}>需 {g.lvl} 级</span>}
                {g.coins > 0 && <span className={purse(P) < g.coins ? 'short' : ''}>铜钱 {purse(P)} / {g.coins}</span>}
                {Object.entries(g.mats).map(([id, n]) => (
                  <span key={id} className={(B[id] ?? 0) < n ? 'short' : ''}>{matName(id)} {B[id] ?? 0} / {n}</span>
                ))}
              </div>
            )}
            {has && <button type="button" className="ad-forge" onClick={() => (wear(sim, g.id), onChange())}>{on ? '卸下' : g.slot === 'weapon' ? '装备兵器' : '穿戴装备'}</button>}
            {!has && !g.prize && !g.seller && <><button type="button" className="ad-forge" disabled={!!why} onClick={() => { if (forge(sim, g)) onForge(`${g.name} · 打造完成`); }}>打造</button>{why && <p className="atlas-block">{why}</p>}</>}
          </article>
        );
      })}
    </div>
  );
}
