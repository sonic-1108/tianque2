// 存在电脑里 (owner 2026-12): GitHub Pages lets a browser keep a file for ten minutes only, so every visit asked about
// every file again over a slow line. A service worker (sw.js, written by vite.config.ts with each file's hash) keeps
// them on the disk until they really change. Started once your own body is in, so it never competes with the first load.
import { STREAM } from '../render/stream';

export function keepFiles() {
  if (!import.meta.env.PROD) return;
  const t0 = Date.now();
  const iv = setInterval(() => {
    const quiet = STREAM.playerReady && STREAM.running === 0 && STREAM.waiting === 0;
    if (!quiet && Date.now() - t0 < 180000) return;
    clearInterval(iv);
    // the splat renderer in the quiet, so a 秘境 opens at once
    void import('../render/Realm').catch(() => {});
    if (!('serviceWorker' in navigator)) return;
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker
      .register(base + 'sw.js', { scope: base, updateViaCache: 'none' })
      .then(() => navigator.serviceWorker.ready)
      .then((r) => {
        // what this visit has already brought (most of it still in the browser's own ten minute store)
        const got = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(location.origin + base));
        r.active?.postMessage({ keep: [...new Set(got)] });
      })
      .catch(() => {});
  }, 2000);
}
