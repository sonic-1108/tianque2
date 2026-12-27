// The page: the start screen until a path is chosen, then the 3D view with the HUD over it.
import { keepFiles } from './net/keep';
import * as FOLK_T from './game/furnish';
import { whistle } from './game/mounts';
import { twSwapKey } from './net/coop';
import { drawingRatio, GFX, readGpu, toggleGfxPanel, useGfx } from './render/gfx';
import { Perf } from './ui/Perf';
import { PhotoMode } from './ui/PhotoMode';
import { loadBrush } from './render/brush';
import { onSecond } from './render/gfx';
import { BOOT, bootHide, HOLD } from './render/boot';
import { watchDiag } from './net/diag';
/** made once (a new object each render could make the canvas think its options changed) */
const GL_OPTS = { antialias: true, powerPreference: 'high-performance' as const };
import { placed } from './game/explore';
import * as LPT from './game/landplay';
import { finish as finishEvent, startEvent } from './game/events';
import { pickBless, startLunhui } from './game/lunhui';
import { BREAKABLES } from './game/breakables';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Sim } from './game/sim';
import { SKILLS } from './game/skills';
import { groundHeight } from './game/world';
import { chooseHero } from './game/progress';
import { look, Scene } from './render/Scene';
import { Hud } from './ui/Hud';
import { SkillTree, StartScreen } from './ui/Panels';
import { TQ_POS, TQ_ROAD, roadPoint, tqWorld } from './game/layout';
import { Dialog, ChapterCard, NoteCard, chapterDue } from './ui/Dialog';
import { BigMap } from './ui/BigMap';
import { Chronicle } from './ui/Chronicle';
import { Games } from './ui/Games';
import { ROOMS, roomExit } from './game/interiors';
import { use } from './game/play';
import { attachInput, ui } from './input';
import { Chat } from './ui/Chat';
import { account, checkSession } from './net/account';
import { world } from './net/world';
import { BUILD, coop, hostRoom, joinRoom, resumeCoop } from './net/coop';
(globalThis as any).__T2_NET = { world, account, coop, hostRoom, joinRoom, build: BUILD }; // headless tests read the network state (and open / join a room)
(globalThis as any).__T2_PLAY = { startEvent, finishEvent, startLunhui, pickBless, BREAKABLES }; // headless tests start a 奇遇 or a 秘境 run

declare const __BUILD_TIME__: string;

export function App() {
  const sim = useMemo(() => new Sim(), []);
  const gfx = useGfx(); // 画质 (F9)
  const [started, setStarted] = useState(sim.progress.chosen);
  // the start screen is drawn: the loading screen steps aside (render/boot.ts brings it back while the world gets ready)
  useEffect(() => {
    if (!started) bootHide();
  }, [started]);
  const [tree, setTree] = useState(false);
  const [tick, setTick] = useState(0);
  const [version, setVersion] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  (globalThis as any).__T2 = sim;
  (globalThis as any).__T2_EX = { placed }; // tests: where the chests, views, caves and wonders are
  (globalThis as any).__T2_LP = LPT; // tests: the four lands' play
  (globalThis as any).__T2_SKILLS = SKILLS;
  // (the audit's ground: a room's floor is 0)
  (globalThis as any).__T2_GROUND = (x: number, z: number) => (x > 3000 && z > 3000 ? 0 : groundHeight(x, z));
  (globalThis as any).__T2_ROOMS = ROOMS;
  (globalThis as any).__T2_FOLK = FOLK_T; // tests: 乡亲, 人情事, 家什
  (globalThis as any).__T2_ROOM_EXIT = roomExit;
  (globalThis as any).__T2_TQ = { c: TQ_POS, gate: tqWorld(0, 30), far: roadPoint(TQ_ROAD, 560), road: roadPoint(TQ_ROAD, 735) };
  const [bigMap, setBigMap] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chron, setChron] = useState(false);
  const [photoOn, setPhotoOn] = useState(false); // 拍照 (L)
  const photoRef = useRef(false);
  photoRef.current = photoOn;
  const card = started && !tree && chapterDue(sim);
  const note = started && !tree && !!sim.note && !(globalThis as any).__T2_NOCARD;

  useEffect(() => {
    keepFiles(); // the files stay on this computer (net/keep.ts)
    void checkSession(); // still signed in? (and what the cloud holds)
    void loadBrush(); // the calligraphy fonts (titles, boards, photo frames)
    onSecond(() => watchDiag(sim)); // 诊断: a session that runs badly for a minute reports itself (net/diag.ts)
  }, []);
  // a refresh (or a new version) puts this tab back in the 联机 room it was in
  useEffect(() => {
    if (started) resumeCoop(sim);
  }, [started]);
  useEffect(() => {
    if (!started || !wrap.current) return;
    const canvas = wrap.current.querySelector('canvas');
    if (!canvas) return;
    return attachInput(canvas);
  }, [started]);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 100);
    return () => clearInterval(id);
  }, []);
  // is a panel holding the keys and the mouse: worked out again on every render (ten a second), never kept from an effect
  // with dependencies: sim.game changes outside React, so an effect could read "open" after its render had seen "closed",
  // and nothing ran it again (owner 2026-12: after changing clothes no key and no click did anything, at random)
  useLayoutEffect(() => {
    ui.open = tree || chron || !started || sim.dialog >= 0 || card || note || bigMap || !!sim.game || chatOpen || !!account.choose || photoOn;
    if (ui.open && document.pointerLockElement) document.exitPointerLock();
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!started) return;
      // typing (chat, a name, a password): the keys are the text's, not the game's
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      // 拍照: L, when nothing else is open (in it, its own keys: ui/PhotoMode.tsx)
      if (photoRef.current) return;
      if (e.code === 'KeyL' && !sim.game && sim.dialog < 0 && !sim.note) {
        setTree(false);
        setBigMap(false);
        setChron(false);
        setPhotoOn(true);
        return;
      }
      if (e.code === 'KeyK' || e.code === 'Tab') setTree((v) => !v);
      if (e.code === 'KeyM') setBigMap((v) => !v);
      if (e.code === 'KeyJ' && !e.repeat && sim.dialog < 0 && !sim.game && !sim.note && !chatOpen && !card) {
        setTree(false);
        setBigMap(false);
        setChron((v) => !v);
      }
      if (chron && e.code !== 'Escape' && e.code !== 'F9') return;
      if (e.code === 'KeyO' && !sim.game) sim.game = { kind: 'online' };
      else if (e.code === 'KeyO' && sim.game?.kind === 'online') sim.game = null;
      if (e.code === 'KeyG' && (!sim.game || sim.game.kind === 'bag')) sim.game = { kind: 'atlas' };
      else if (e.code === 'KeyG' && (sim.game?.kind === 'atlas' || sim.game?.kind === 'forge' || sim.game?.kind === 'gear')) sim.game = null;
      if (e.code === 'KeyB' && !sim.game) sim.game = { kind: 'bag' };
      else if (e.code === 'KeyB' && sim.game?.kind === 'bag') sim.game = null;
      if (e.code === 'KeyP' && (!sim.game || sim.game.kind === 'bag') && sim.dialog < 0) sim.game = { kind: 'party' };
      else if (e.code === 'KeyP' && sim.game?.kind === 'party') sim.game = null;
      if (e.code === 'KeyC' && (!sim.game || sim.game.kind === 'bag')) sim.game = { kind: 'ward' };
      else if (e.code === 'KeyC' && sim.game?.kind === 'ward') sim.game = null;
      if (e.code === 'KeyH' && !sim.game && sim.dialog < 0) use(sim, 'plaster') || sim.toast('包袱里没有金疮药（云游道人那里有卖）');
      if (e.code === 'KeyX' && !sim.game && sim.dialog < 0) whistle(sim);
      if (e.code === 'KeyT' && !sim.game && sim.dialog < 0) twSwapKey(sim); // 天工阙: trade seals with the one beside you
      if (e.code === 'F9' && !e.repeat) {
        e.preventDefault();
        toggleGfxPanel(); // 性能 and 画质 (render/gfx.ts)
      }
      if (e.code === 'KeyN' && sim.dialog < 0) sim.game = sim.game?.kind === 'codex' ? null : !sim.game || sim.game.kind === 'bag' ? { kind: 'codex' } : sim.game;
      if (e.code === 'Escape') {
        if (GFX.show) toggleGfxPanel();
        setTree(false);
        setBigMap(false);
        setChron(false);
        sim.dialog = -1;
        sim.game = null;
      }
      if (e.code === 'KeyF' && sim.dialog >= 0 && ui.open) sim.dialog = -1;
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [started, sim, chron, chatOpen, card]);

  return (
    <div ref={wrap} className="app">
      {started && (
        <>
          <Canvas
            shadows
            dpr={drawingRatio(gfx, window.innerWidth, window.innerHeight)}
            camera={{ fov: 62, near: 0.15, far: 2000 }}
            gl={GL_OPTS}
            onCreated={({ gl, scene }) => {
              // (render/boot.ts) the world isn't drawn until its models are in and its shaders are built: drawn at
              // once, every shader was built inside the first frames on the main thread and the page hung, black
              const draw = gl.render.bind(gl);
              gl.render = ((s: THREE.Object3D, c: THREE.Camera) => {
                if ((!BOOT.ready || HOLD.on) && s === scene) return;
                draw(s, c);
              }) as typeof gl.render;
              gl.toneMapping = THREE.NoToneMapping; // the post pass does ACES
              // (hitches) don't ask the driver whether each shader compiled: the question makes the browser wait for the
              // compile right there, on the main thread (slow on Windows); dev builds still check
              if (!import.meta.env.DEV && !/shaderdebug=1/.test(location.search)) gl.debug.checkShaderErrors = false;
              // 显卡上下文丢失 (Safari on a Mac out of graphics memory, a driver reset on Windows): ask the browser to give it
              // back, and if it doesn't come back in a few seconds start the page over (it used to sit on a dead canvas)
              {
                const cv = gl.domElement;
                let lostAt = 0;
                cv.addEventListener('webglcontextlost', (e) => {
                  e.preventDefault();
                  lostAt = Date.now();
                  sim.toast('显卡上下文丢失了，正在恢复……');
                  console.warn('[tq2] webgl context lost');
                  setTimeout(() => {
                    if (!lostAt || !gl.getContext().isContextLost()) return;
                    // (lost again and again: start the next time at 低, which asks the card for far less; after three, stop)
                    let n = 0;
                    try {
                      n = +(sessionStorage.getItem('tq2_lost') ?? 0) + 1;
                      sessionStorage.setItem('tq2_lost', String(n));
                      if (n >= 2) localStorage.setItem('tq2_gfx', 'low');
                    } catch {}
                    if (n < 4) location.reload();
                    else sim.toast('显卡一直掉线：请关掉其他占显卡的网页，或者按 F9 把画质调到低再刷新');
                  }, 4000);
                });
                cv.addEventListener('webglcontextrestored', () => {
                  lostAt = 0;
                  console.warn('[tq2] webgl context restored');
                  location.reload(); // every shader, texture and buffer must be made again: simplest is to start over
                });
              }
              gl.shadowMap.type = THREE.PCFShadowMap;
              // which GPU the browser really draws with (none at all: drawn on the CPU, say so and drop to 低)
              readGpu(gl.getContext());
              if (GFX.soft) sim.toast('浏览器没有用显卡（软件渲染），画质已自动调到最低。按 F9 看详情');
              else if (GFX.igpu) sim.toast('浏览器在用核显，可能会卡。按 F9 看怎么切到独显');
            }}
          >
            <Scene sim={sim} version={version} />
          </Canvas>
          {!photoOn && <Hud sim={sim} tick={tick} onJournal={() => setChron(v => !v)} />}
          {photoOn && <PhotoMode sim={sim} onClose={() => setPhotoOn(false)} />}
          <Perf sim={sim} />
          {sim.dialog >= 0 && !tree && <Dialog sim={sim} onClose={() => (sim.dialog = -1)} onChange={() => setTick((n) => n + 1)} />}
          {note && <NoteCard sim={sim} onClose={() => setTick((n) => n + 1)} />}
          {card && <ChapterCard sim={sim} onClose={() => setTick((n) => n + 1)} />}
          {bigMap && <BigMap sim={sim} onClose={() => setBigMap(false)} />}
          {chron && <Chronicle sim={sim} onClose={() => setChron(false)} />}
          {sim.game && <Games sim={sim} onClose={() => setTick((n) => n + 1)} />}
          {!tree && !photoOn && <Chat sim={sim} open={chatOpen} setOpen={setChatOpen} />}
          {tree && <SkillTree sim={sim} onClose={() => setTree(false)} onHero={() => setVersion((v) => v + 1)} />}
          {!document.pointerLockElement && !look.on && !GFX.show && !tree && !photoOn && !bigMap && !chron && !sim.game && sim.dialog < 0 && sim.near < 0 && sim.door === -1 && !sim.touch && !note && !card && <div className="lockhint">点击画面开始（锁定鼠标转视角）</div>}
          {!photoOn && GFX.show && <div className="build">tianque2 · {new Date(__BUILD_TIME__).toLocaleString()}</div>}
        </>
      )}
      {!started && (
        <StartScreen
          retired={sim.progress.retired}
          level={sim.progress.level}
          onPick={(hero) => {
            chooseHero(sim.progress, hero);
            sim.refreshPlayer();
            setVersion((v) => v + 1);
            setStarted(true);
            if (!Object.keys(sim.progress.skills).length) sim.toast('按 K 打开技能树，用技能点学第一招');
          }}
        />
      )}
    </div>
  );
}
