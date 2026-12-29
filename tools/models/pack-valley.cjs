const code = require('esbuild').buildSync({
  entryPoints: ['tools/models/valley.ts'],
  bundle: true,
  write: false,
  minify: true,
  define: { 'import.meta.env.BASE_URL': '""', 'import.meta.env.DEV': 'false' },
}).outputFiles[0].text;
const nav = ['听瀑谷', '石拱桥', '潭边', '钟亭', '云渡全景', '悬索桥', '云渡阁', '俯看双瀑', '竹影坡', '放纸鸢'];
const html = `<!doctype html><html lang="zh"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>天阙 · 云渡古道</title>
<style>
:root{color-scheme:dark}
body{margin:0;background:#193233;color:#fff4dc;font:16px "Songti SC","Noto Serif SC",serif;overflow:hidden}
canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer,nav,aside{position:fixed;text-shadow:0 2px 6px #16282c}
header{top:6%;left:4%;pointer-events:none;letter-spacing:.26em}
h1{margin:.23em 0;font-size:clamp(26px,3.8vw,58px);font-weight:500}
nav{right:3%;top:5%;display:flex;gap:6px}
footer{bottom:3%;left:2%;width:96%;text-align:center}
footer p{font:13px sans-serif;margin:.8em;color:#f8f5ed}
button{background:#0c252ae6;color:inherit;border:1px solid #dec79d77;border-radius:4px;margin:2px;font:inherit;padding:9px 14px;cursor:pointer}
button:hover,button[aria-pressed=true],#launch{background:#ffe5af;color:#362718;border-color:#f9da95}
aside{bottom:20%;left:50%;transform:translateX(-50%);padding:12px 22px;text-align:center;background:#0d2228e8;border-radius:6px;min-width:235px}
#meter{margin:13px 0;background:linear-gradient(to right,#795847 28%,#4bb5a2 28% 72%,#795847 72%);height:8px;position:relative}
#thumb{position:absolute;top:-4px;width:5px;height:16px;background:white}
#launch{margin-top:10px;min-width:130px}
@media(max-width:850px){body{font-size:13px}button{padding:6px 8px}nav{top:2%;gap:0}header{top:10%}footer{bottom:1%}aside{bottom:25%}}
</style><canvas></canvas>
<header>天阙 · 青石村西南<h1 id="view">云渡全景</h1></header>
<nav><button id="evening">暮色</button><button id="autumn">秋景</button><button id="lights">灯会</button></nav>
<aside id="play" hidden><div id="guide"></div><div id="meter" hidden><div id="thumb"></div></div><button id="launch">放飞纸鸢</button></aside>
<footer><p>拖动环看　·　滚轮缩放　·　右键平移</p>${[4, 5, 6, 7, 8, 0, 1, 2, 3, 9].map((i) => '<button data-view="' + i + '">' + nav[i] + '</button>').join('')}</footer>
<script>${code}</script></html>`;
require('node:fs').writeFileSync(process.argv[2] || '听瀑谷.html', html);
