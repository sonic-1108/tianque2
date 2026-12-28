// Run from the project root with node tools/models/pack.cjs <output.html>
const fs = require('node:fs');
const base64 = (file) => fs.readFileSync('public/' + file).toString('base64');
let files = {};
for (const id of require('./cast.json')) files[id + '.glb'] = base64('models/' + id + '.glb');
const code = require('esbuild')
  .buildSync({
    entryPoints: ['tools/models/studio.ts'],
    bundle: true,
    write: false,
    minify: true,
    legalComments: 'inline',
    define: { 'import.meta.env.BASE_URL': '""' },
    plugins: [],
  })
  .outputFiles[0].text.replaceAll('"textures/wuxia-cast.png"', '"data:image/png;base64,' + base64('textures/wuxia-cast.png') + '"');
if (!code.includes('data:image/png;base64,iVBOR')) throw Error('missing texture');
const html = `<!doctype html><html lang="zh"><meta charset=utf-8><title>天阙 · 观人</title><meta name=viewport content="width=device-width,initial-scale=1">
<style>
body{margin:0;color:#f5ead4;background:#101c22 radial-gradient(ellipse at 47% 40%,#738886,#344549 38%,#121d22 80%);font:15px "Songti SC",serif;overflow:hidden}
canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer,nav,#busy{position:fixed;z-index:2}header{top:6%;left:4%;pointer-events:none}
small{letter-spacing:.45em;color:#edc483}h1{font-weight:400;letter-spacing:.16em;font-size:clamp(22px,3vw,48px);margin:.3em 0}footer{bottom:3%;left:50%;transform:translateX(-50%);text-align:center;width:96%;color:#d3d8d5;font:13px sans-serif;text-shadow:0 2px 4px #000}
button{font:16px "Songti SC",serif;padding:10px 16px;cursor:pointer;background:#122026cd;color:#ece6d9;border:1px solid #c9b88955;border-radius:5px;transition:.2s;margin:2px}
button:hover,button[aria-pressed=true]{background:#ecd09c;color:#1d2729;border-color:#ffdfb0}
nav{display:flex;right:3%;top:33%;flex-direction:column}#busy{left:50%;top:48%;transform:translateX(-50%)}#menu{margin-top:12px}
@media(max-width:780px){button{font-size:13px;padding:7px 9px}nav{flex-direction:row;top:3%}header{top:10%}}
</style>
<canvas id=stage></canvas><header><small>天阙 · 观人</small><h1 id=role></h1></header><div id=busy>正在载入人物…</div>
<nav><button id=reset>正面</button><button id=spin>环看</button><button id=lamp>柔光</button><button id=clay>素模</button><button id=motion hidden>行走</button></nav>
<footer>拖动旋转　·　滚轮缩放　·　点击光照切换方向<div id=menu></div></footer><script>window.sources=${JSON.stringify(files)};${code}</script></html>`;
fs.writeFileSync(process.argv[2] || '观人.html', html);
