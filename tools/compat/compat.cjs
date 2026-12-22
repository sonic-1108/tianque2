// 兼容 (owner: Windows, MacBook): the live site in a real browser on a real OS (GitHub's Mac and Windows machines):
// errors, what it draws with, whether a new game starts and the world runs, a picture. Run by .github/workflows/compat.yml.
const pw = require('playwright');
(async () => {
  const kind = process.env.BROWSER || 'chromium';
  const url = process.env.URL || 'https://sonic-1108.github.io/tianque2/';
  const opts = kind === 'msedge' ? { channel: 'msedge' } : {};
  const b = await pw[kind === 'msedge' ? 'chromium' : kind].launch(opts);
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], bad = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + e.message.slice(0, 300)));
  p.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errs.push(m.type() + ' ' + m.text().slice(0, 1500)));
  p.on('response', (r) => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
  const t0 = Date.now();
  await p.goto(url + '?silent=1&v=' + Date.now() + (process.env.QUERY ? '&' + process.env.QUERY : ''), { timeout: 120000 });
  const gl = await p.evaluate(() => {
    try {
      const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
      if (!g) return 'no webgl';
      const e = g.getExtension('WEBGL_debug_renderer_info');
      return (g instanceof WebGL2RenderingContext ? 'webgl2 ' : 'webgl1 ') + (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER));
    } catch (e) {
      return 'err ' + e.message;
    }
  });
  let started = false;
  try {
    await p.waitForSelector('.pick', { timeout: 120000 });
    await p.click('.pick:nth-child(1)');
    await p.waitForFunction(() => globalThis.__T2?.time > 3, null, { timeout: 240000 });
    started = true;
  } catch (e) {
    errs.push('start: ' + e.message.slice(0, 200));
  }
  await new Promise((r) => setTimeout(r, 15000));
  const st = await p.evaluate(() => ({
    t: globalThis.__T2?.time?.toFixed?.(1),
    boot: !!document.querySelector('#boot') && getComputedStyle(document.querySelector('#boot')).display !== 'none',
    canvas: (() => { const c = document.querySelector('canvas'); return c ? `${c.width}x${c.height}` : 'none'; })(),
    model: !!globalThis.__T2_OBJ?.[globalThis.__T2?.player?.id],
    stream: globalThis.__T2_STREAM ? { ready: globalThis.__T2_STREAM.playerReady, wait: globalThis.__T2_STREAM.waiting } : null,
    ua: navigator.userAgent,
  })).catch((e) => ({ err: e.message }));
  // walk a little
  try {
    await p.keyboard.down('KeyW');
    await new Promise((r) => setTimeout(r, 2500));
    await p.keyboard.up('KeyW');
  } catch {}
  const moved = await p.evaluate(() => globalThis.__T2?.player?.pos?.map((v) => +v.toFixed(1))).catch(() => null);
  console.log(JSON.stringify({ name: process.env.NAME, kind, gl, started, secs: Math.round((Date.now() - t0) / 1000), st, moved, http: [...new Set(bad)].slice(0, 20), errors: [...new Set(errs)].slice(0, 60) }, null, 1));
  await p.screenshot({ path: `shot-${process.env.NAME || kind}.png`, timeout: 120000 }).catch((e) => console.log('no picture: ' + e.message.slice(0, 80)));
  await b.close();
})();
