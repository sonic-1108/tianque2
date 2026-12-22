// The start screen (散人 or a hero) and the skill tree (K): spend points, set the bar, 转职 at 30.
import { useEffect, useState } from 'react';
import { account, logout } from '../net/account';
import { AccountForm } from './Online';
import { SaveChoice } from './Chat';
import type { Sim } from '../game/sim';
import { SKILLS } from '../game/skills';
import { HEROES, HeroId, LOW_SKILLS, TRANSFER_LEVEL, WANDERER, heroOf } from '../game/heroes';
import { HOUSES } from '../game/sects';
import { BAR_KEYS, capOf, chooseHero, learn, resetSkills, save, spFree, spTotal, stepCost } from '../game/progress';
import { XW_STATS, putXw, realmName, resetXw, xw, xwFor, xwFree, xwOpen } from '../game/xiuwei';
import { fullHp } from '../game/jianghu';

const IMG = import.meta.env.BASE_URL + 'portraits/';
const KEYS = BAR_KEYS;

function StartAccount() {
  const [open, setOpen] = useState(false);
  const [, setN] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setN((n) => n + 1), 500);
    return () => clearInterval(t);
  }, []);
  const a = account.auth;
  return (
    <>
    <div className="start-acct">
      {a ? (
        <>
          已登录：<b>{a.name}</b>
          <button onClick={() => void logout()}>退出</button>
        </>
      ) : (
        <button className="hot" onClick={() => setOpen(true)}>
          登录 / 注册
        </button>
      )}
    </div>
    {/* the sign-in box covers the whole screen: inside the small corner box above it was squeezed to the button's
        width and its top (the email and password fields) pushed off the screen, so nobody could type in it */}
    {open && !a && (
      <div className="game-wrap acct-wrap">
        <div className="game-box online-box">
          <div className="game-title">账 号</div>
          <AccountForm onDone={() => setOpen(false)} />
          <button className="game-close" onClick={() => setOpen(false)}>
            关闭
          </button>
        </div>
      </div>
    )}
    {/* (the "which save to keep" box after signing in, likewise over the whole screen) */}
    <div className="acct-wrap-host">
      <SaveChoice />
    </div>
    </>
  );
}

export function StartScreen({ onPick, retired, level }: { onPick: (hero: HeroId | null) => void; retired?: string; level?: number }) {
  return (
    <div className="start">
      <StartAccount />
      <h1>天阙 · 散人行</h1>
      {retired && <p className="sub retired">你原来的职业「{retired}」已经取消。请重新选一个：{level} 级、装备、铜钱和剧情都还在，技能点全部退回。</p>}
      <p className="sub">一开始就选好职业，或者做个散人一路闯到 30 级再转职。30 级之前没有大招。</p>
      <div className="picks">
        <button className="pick wanderer" onClick={() => onPick(null)}>
          <img src={IMG + WANDERER.portrait} alt="" />
          <b>散人</b>
          <small>各家的基础招都能学（每招最高 10 级），没有大招。30 级可以转职。</small>
        </button>
        {HEROES.map((h) => (
          <button key={h.id} className="pick" style={{ borderColor: h.color }} onClick={() => onPick(h.id)}>
            <img src={IMG + h.portrait} alt="" />
            <b>
              {h.title} · {h.name}
            </b>
            <small>{h.blurb} 十招专精（最高 10 级）：三招起手，3 / 6 / 10 / 14 / 18 / 24 级陆续解锁，30 级解锁大招。</small>
          </button>
        ))}
      </div>
      <p className="sub">选了就不能改（散人到 30 级可以转一次）。进度保存在这个浏览器里；登录账号后也存在云端，换台电脑登录接着玩。</p>
    </div>
  );
}

function SkillCard({ sim, id, onChange }: { sim: Sim; id: string; onChange: () => void }) {
  const P = sim.progress;
  const sk = SKILLS[id];
  const lv = P.skills[id] ?? 0;
  const { cap, why } = capOf(P, id);
  const can = cap > 0 && lv < cap && spFree(P) >= stepCost(lv + 1);
  const slot = P.bar.indexOf(id);
  const [msg, setMsg] = useState('');
  return (
    <div className={`card ${lv ? 'have' : ''} ${cap ? '' : 'locked'}`} title={sk.desc}>
      <div className="card-top">
        <span className="icon">{sk.icon}</span>
        <b>{sk.name}</b>
        {sk.ult && <em className="ult">大招</em>}
      </div>
      <div className="card-lv">{cap ? `Lv ${lv} / ${cap}` : why}</div>
      <p>{sk.desc}</p>
      <div className="card-btns">
        <button
          disabled={!can}
          onClick={() => {
            const e = learn(P, id);
            setMsg(e ?? '');
            onChange();
          }}
        >
          {lv ? `升级 (${stepCost(lv + 1)} 点)` : `学习 (1 点)`}
        </button>
        {lv > 0 && !sk.ult && (
          <select
            value={slot}
            onChange={(e) => {
              const k = +e.target.value;
              if (k >= 0) sim.setSlot(k, id);
              else if (slot >= 0) sim.setSlot(slot, '');
              onChange();
            }}
          >
            <option value={-1}>不放</option>
            {BAR_KEYS.slice(0, -1).map((_, k) => (
              <option key={k} value={k}>
                放在 {KEYS[k]} 键
              </option>
            ))}
          </select>
        )}
        {lv > 0 && sk.ult && <span className="on-r">R 键</span>}
      </div>
      {msg && <div className="card-msg">{msg}</div>}
    </div>
  );
}

/** 修为 past level 30 (xiuwei.ts): the realm, the bar to the next point, five 心法 to put points in */
function XiuweiBox({ sim, onChange }: { sim: Sim; onChange: () => void }) {
  const P = sim.progress;
  const [armed, setArmed] = useState(false);
  if (!xwOpen(P)) return <div className="xw-box locked">修为：30 级之后，经验不再浪费，会化成修为点，可以一直练下去。</div>;
  const X = xw(P), free = xwFree(P);
  return (
    <div className="xw-box">
      <div className="xw-head">
        <b>修为 · {realmName(X.pts)}</b>
        <span>
          共 {X.pts} 点 · 可用 <em>{free}</em> · 下一点 {X.xp} / {xwFor(X.pts)}
        </span>
        <button
          onClick={() => {
            if (!armed) return setArmed(true);
            resetXw(P);
            save(P);
            setArmed(false);
            sim.player.maxHp = fullHp(P);
            sim.player.hp = Math.min(sim.player.hp, sim.player.maxHp);
            onChange();
          }}
          onBlur={() => setArmed(false)}
        >
          {armed ? '再点一次确认' : '散功重修'}
        </button>
      </div>
      <div className="xw-stats">
        {XW_STATS.map((st) => {
          const n = X.put[st.id] ?? 0;
          return (
            <div key={st.id} className="xw-stat">
              <span className="xw-ic">{st.icon}</span>
              <span className="xw-nm">
                {st.name} <i>{n}</i>
              </span>
              <span className="xw-ds">{n ? st.desc(n) : '每点：' + st.desc(1)}</span>
              <button
                disabled={free <= 0}
                onClick={() => {
                  if (!putXw(P, st.id)) return;
                  save(P);
                  sim.player.maxHp = fullHp(P);
                  onChange();
                }}
              >
                +
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SkillTree({ sim, onClose, onHero }: { sim: Sim; onClose: () => void; onHero: () => void }) {
  const [, force] = useState(0);
  const P = sim.progress;
  const h = heroOf(P.hero);
  const [pick, setPick] = useState<HeroId>('Berserker');
  const [armed, setArmed] = useState(false);
  const refresh = () => force((n) => n + 1);
  return (
    <div className="panel-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="panel">
        <header>
          <div>
            <h2>技能树 · {h ? `${h.title} ${h.name}` : '散人'}</h2>
            <div className="sp">
              Lv {P.level} · 技能点 <b>{spFree(P)}</b> / 共 {spTotal(P)}（每升一级 +2；30 级后每得一点修为再 +1；技能升到 6 级起每级花 2 点）
            </div>
          </div>
          <div className="hdr-btns">
            <button
              onClick={() => {
                if (!armed) return setArmed(true);
                resetSkills(P);
                setArmed(false);
                refresh();
              }}
              onBlur={() => setArmed(false)}
            >
              {armed ? '再点一次确认洗点' : '洗点'}
            </button>
            <button onClick={onClose}>关闭 (K)</button>
          </div>
        </header>
        <XiuweiBox sim={sim} onChange={refresh} />
        {h ? (
          <div className="grid hero-grid">
            {[...h.tree, ...h.more].map((id) => (
              <SkillCard key={id} sim={sim} id={id} onChange={refresh} />
            ))}
          </div>
        ) : (
          <div className="houses">
            {HOUSES.filter((ho) => ho.skills.some((id) => LOW_SKILLS.includes(id))).map((ho) => (
              <div key={ho.id} className="house">
                <div className="house-name" style={{ color: ho.color }}>
                  <img src={IMG + ho.portrait} alt="" />
                  {ho.name}
                </div>
                {ho.skills.filter((id) => LOW_SKILLS.includes(id)).map((id) => (
                  <SkillCard key={id} sim={sim} id={id} onChange={refresh} />
                ))}
              </div>
            ))}
          </div>
        )}
        {!h && (
          <div className="transfer">
            <b>转职</b>
            {P.level < TRANSFER_LEVEL ? (
              <span>{TRANSFER_LEVEL} 级后可以转职成任意一个职业（现在 {P.level} 级）。转职后只保留那个职业的招，其它技能点退回。</span>
            ) : (
              <>
                <select value={pick} onChange={(e) => setPick(e.target.value as HeroId)}>
                  {HEROES.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title} · {x.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    const e = chooseHero(P, pick);
                    if (!e) {
                      sim.refreshPlayer();
                      onHero();
                      refresh();
                    }
                  }}
                >
                  确认转职（不能反悔）
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
