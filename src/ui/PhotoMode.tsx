// 拍照 (L) and 打卡 (owner: people come to 雪岭之巅 to 打卡; the game needs a camera). The screen as the picture will be:
// no HUD, the filter on the canvas, the frame's lettering laid over it; drag to turn round the point you look at, wheel
// to come closer, WASD to move that point, Q / E down and up; Space or the button takes it. The picture is put
// together from the frame just drawn (render/photo.ts compose), saved as a PNG on request, a small copy kept in this
// browser's album; the first picture at each 图鉴 place is its 打卡 (game/photo.ts).
import { useEffect, useRef, useState } from 'react';
import type { Sim } from '../game/sim';
import { FILTERS, FRAMES, album, cssFilter, drawFrame, photo, type FilterId, type FrameId } from '../render/photo';
import { cardTotal, checkIn, photoDate, photoPlace } from '../game/photo';
import { placed } from '../game/explore';
import { myName } from '../net/coop';
import { loadBrush } from '../render/brush';

export function PhotoMode({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const [, setTick] = useState(0);
  const [shot, setShot] = useState<null | { url: string; card: string }>(null);
  const [book, setBook] = useState(false);
  const [flash, setFlash] = useState(false);
  const overlay = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const place = useRef(photoPlace(sim));
  const redraw = () => setTick((n) => n + 1);

  // on: the camera free, the caption filled in; off: back to the game's camera
  useEffect(() => {
    photo.on = true;
    photo.init = false;
    void loadBrush().then(redraw);
    return () => {
      photo.on = false;
      const cv = document.querySelector('.app canvas') as HTMLCanvasElement | null;
      if (cv) cv.style.filter = '';
    };
  }, []);
  // the caption follows you (the world clock runs in a party)
  useEffect(() => {
    const id = setInterval(() => {
      place.current = photoPlace(sim);
      photo.caption = { name: place.current.name, sub: place.current.sub, date: photoDate(sim), who: myName(sim) };
      redraw();
    }, 500);
    place.current = photoPlace(sim);
    photo.caption = { name: place.current.name, sub: place.current.sub, date: photoDate(sim), who: myName(sim) };
    return () => clearInterval(id);
  }, [sim]);
  // the filter on the live view, the frame's lettering over it
  useEffect(() => {
    const cv = document.querySelector('.app canvas') as HTMLCanvasElement | null;
    if (cv) cv.style.filter = cssFilter(photo.filter);
    const o = overlay.current;
    if (!o) return;
    const k = Math.min(2, window.devicePixelRatio || 1);
    o.width = Math.round(window.innerWidth * k);
    o.height = Math.round(window.innerHeight * k);
    const x = o.getContext('2d')!;
    x.clearRect(0, 0, o.width, o.height);
    if (photo.frame === 'seal') drawFrame(x, o.width, o.height, 'seal');
  });

  const take = () => {
    if (photo.want) return;
    photo.want = true;
    setFlash(true);
    setTimeout(() => setFlash(false), 260);
    const ci = checkIn(sim, place.current);
    const card = ci?.first ? `打卡 · ${place.current.name}（第 ${ci.n} 处，共 ${cardTotal()} 处）+20 文` : place.current.id ? `${place.current.name} · 已打过卡` : '';
    // the picture is put together a frame later; wait for it
    const t0 = Date.now(), had = photo.last?.url;
    const wait = setInterval(() => {
      if (photo.last && photo.last.url !== had) {
        clearInterval(wait);
        setShot({ url: photo.last.url, card });
      } else if (Date.now() - t0 > 8000) clearInterval(wait);
    }, 60);
  };
  const save = () => {
    if (!photo.last) return;
    const a = document.createElement('a');
    a.href = photo.last.url;
    a.download = `天阙_${photo.last.name}_${photoDate(sim).replace(/ · /g, '')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Escape' || e.code === 'KeyL') {
        if (book) setBook(false);
        else if (shot) setShot(null);
        else onClose();
        e.stopPropagation();
      }
      if ((e.code === 'Space' || e.code === 'Enter') && !shot && !book) {
        e.preventDefault();
        take();
      }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  });

  const set = (f: Partial<{ filter: FilterId; frame: FrameId; hideMe: boolean; fov: number }>) => {
    Object.assign(photo, f);
    redraw();
  };
  return (
    <div className="photo">
      <canvas ref={overlay} className="photo-overlay" />
      <div
        className="photo-pad"
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY };
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          photo.yaw -= (e.clientX - d.x) * 0.005;
          photo.pitch = Math.max(-1.2, Math.min(1.45, photo.pitch + (e.clientY - d.y) * 0.004));
          drag.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (drag.current = null)}
        onWheel={(e) => (photo.dist = Math.max(0.6, Math.min(30, photo.dist * (1 + e.deltaY * 0.001))))}
      />
      {photo.frame === 'scroll' && (
        <div className="photo-scroll">
          <b>{photo.caption.name}</b> <i>{photo.caption.sub}</i>
          <span>{photo.caption.date}　{photo.caption.who} 摄</span>
        </div>
      )}
      {flash && <div className="photo-flash" />}
      <div className="photo-top">
        <span className="photo-where">{place.current.name}{place.current.id && (sim.progress.done as any)?.['card:' + place.current.id] !== undefined ? ' · 已打卡' : place.current.id ? ' · 可打卡' : ''}</span>
        <span className="photo-keys">拖动转视角 · 滚轮远近 · WASD 移动 · Q/E 升降 · 空格拍照 · L 退出</span>
      </div>
      <div className="photo-bar">
        <div className="photo-row">
          <label>滤镜</label>
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className={photo.filter === f.id ? 'on' : ''} onClick={() => set({ filter: f.id })}>{f.name}</button>
          ))}
        </div>
        <div className="photo-row">
          <label>画框</label>
          {FRAMES.map((f) => (
            <button key={f.id} type="button" className={photo.frame === f.id ? 'on' : ''} onClick={() => set({ frame: f.id })}>{f.name}</button>
          ))}
          <label>视野</label>
          <input type="range" min={20} max={90} value={photo.fov} onChange={(e) => set({ fov: +e.target.value })} />
          <button type="button" className={photo.hideMe ? 'on' : ''} onClick={() => set({ hideMe: !photo.hideMe })}>{photo.hideMe ? '显示自己' : '隐藏自己'}</button>
        </div>
        <div className="photo-row">
          <button type="button" className="photo-shoot" onClick={take}>拍 照</button>
          <button type="button" onClick={() => setBook(true)}>相册 · 打卡</button>
          <button type="button" onClick={onClose}>退出</button>
        </div>
      </div>
      {shot && (
        <div className="photo-result">
          <img src={shot.url} alt="" />
          {shot.card && <p className="photo-card">{shot.card}</p>}
          <div className="photo-row">
            <button type="button" className="photo-shoot" onClick={save}>保存图片</button>
            <button type="button" onClick={() => setShot(null)}>继续拍</button>
            <button type="button" onClick={() => { setShot(null); setBook(true); }}>相册</button>
          </div>
          <p className="photo-tip">保存后可以发给朋友，或者发到群里打卡</p>
        </div>
      )}
      {book && <PhotoBook sim={sim} onClose={() => setBook(false)} />}
    </div>
  );
}

function PhotoBook({ sim, onClose }: { sim: Sim; onClose: () => void }) {
  const snaps = album();
  const D = (sim.progress.done ?? {}) as Record<string, number>;
  const sites = placed().sites;
  const doneN = sites.filter((s) => D['card:' + s.id] !== undefined).length;
  return (
    <div className="photo-book" onClick={(e) => e.stopPropagation()}>
      <div className="photo-book-head">
        <b>江湖留影</b>
        <span>已打卡 {doneN} / {sites.length} 处</span>
        <button type="button" onClick={onClose}>关闭</button>
      </div>
      <div className="photo-thumbs">
        {snaps.length ? snaps.map((s, i) => (
          <figure key={i}>
            <img src={s.thumb} alt="" />
            <figcaption>{s.name}<br /><small>{s.date}</small></figcaption>
          </figure>
        )) : <p>还没有照片。按空格拍第一张。</p>}
      </div>
      <div className="photo-places">
        {sites.map((s) => (
          <span key={s.id} className={D['card:' + s.id] !== undefined ? 'on' : ''}>{s.name}</span>
        ))}
      </div>
      <p className="photo-tip">照片只存在这台电脑的浏览器里（最近 40 张的小图）；想留原图，拍完点「保存图片」。</p>
    </div>
  );
}
