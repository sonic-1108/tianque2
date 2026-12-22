// 天阙's service worker: files kept on the disk by their hash. HASH is filled in at build time (vite.config.ts).
const HASH = /*HASH*/ {};
const NAME = 'tq2-files-v1';
const BASE = new URL('./', self.location).pathname;
const going = new Map(); // downloads under way: a second ask waits for the first
const keyOf = (p) => self.location.origin + BASE + p + '?h=' + HASH[p];
const pathOf = (url) => {
  const u = new URL(url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return null;
  const p = decodeURIComponent(u.pathname.slice(BASE.length));
  return Object.prototype.hasOwnProperty.call(HASH, p) ? p : null;
};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      // what changed since, or is gone, leaves the disk
      const c = await caches.open(NAME), live = new Set(Object.keys(HASH).map((p) => new URL(keyOf(p)).href));
      for (const r of await c.keys()) if (!live.has(r.url)) await c.delete(r);
      await self.clients.claim();
    })(),
  ),
);
async function serve(e, p) {
  const key = keyOf(p);
  const c = await caches.open(NAME);
  const hit = await c.match(key);
  if (hit) return hit;
  if (going.has(key)) {
    await going.get(key);
    const h = await c.match(key);
    if (h) return h;
  }
  // (asked for by its hash: no store in between can answer with an older one)
  const r = await fetch(key, { credentials: 'same-origin', signal: e.request.signal });
  if (r.status !== 200) return r;
  const put = c.put(key, r.clone()).catch(() => {}).finally(() => going.delete(key));
  going.set(key, put);
  e.waitUntil(put);
  return r;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  const p = pathOf(e.request.url);
  if (!p) return;
  e.respondWith(serve(e, p).catch(() => fetch(e.request)));
});
self.addEventListener('message', (e) => {
  if (!e.data || !Array.isArray(e.data.keep)) return;
  e.waitUntil(
    (async () => {
      const c = await caches.open(NAME);
      for (const url of e.data.keep) {
        const p = pathOf(url);
        if (!p || (await c.match(keyOf(p)))) continue;
        try {
          const r = await fetch(url);
          if (r.status !== 200) continue;
          // (the browser's own store may hold the file from before an update: only the right bytes are kept)
          const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-1', await r.clone().arrayBuffer()))].map((b) => b.toString(16).padStart(2, '0')).join('');
          if (sum.startsWith(HASH[p])) await c.put(keyOf(p), r);
        } catch {}
      }
    })(),
  );
});
