const code = require('esbuild').buildSync({
  entryPoints: ['tools/models/valley.ts'],
  bundle: true,
  write: false,
  minify: true,
  define: { 'import.meta.env.BASE_URL': '""', 'import.meta.env.DEV': 'false' },
}).outputFiles[0].text;
const royalAssets = Object.fromEntries(['giant-jiao','wanderer-baiyi','hero-qiangwang', 'wanderer-yinjia'].map(file => [
  file, 'data:model/gltf-binary;base64,' + require('node:fs').readFileSync('public/models/' + file + '.glb').toString('base64'),
]));
const nav = [
  '听瀑谷',
  '石拱桥',
  '潭边',
  '钟亭',
  '云渡全景',
  '悬索桥',
  '云渡阁',
  '俯看双瀑',
  '竹影坡',
  '放纸鸢',
  '九霄灯阙',
  '长明门',
  '惊雷台',
  '观星台',
  '七星坛',
  '凤舞九霄',
  '烟雨埠',
  '柳溪水坊',
  '金穗梯田',
  '苍龙天门',
  '龙首近景',
  '白鹤衔日',
  '曲桥听风',
  '丹顶金翎',
  '莲洲全景',
  '飞瀑石径',
  '穿帘入洞',
  '齐天大圣',
  '大圣侧影',
  '隔帘望湖',
  '凤翅金冠',
  '金阙听雨',
  '七彩石林',
  '桃核与小满',
  '阿团午睡',
  '大圣入梦','孙悟空','牛魔王','六耳猕猴','星轮斗法','莲华法界','桃花坞','万剑林','摩云洞','虚空金门','大圣近景','六耳近景','龙王赴擂',
];
const html = `<!doctype html><html lang="zh"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>天阙 · 诸天奇境</title>
<style>
:root{color-scheme:dark}
body{margin:0;background:#193233;color:#fff4dc;font:16px "Songti SC","Noto Serif SC",serif;overflow:hidden}
canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,footer,nav,aside{position:fixed;text-shadow:0 2px 6px #16282c}
header{top:6%;left:4%;pointer-events:none;letter-spacing:.26em}
h1{margin:.23em 0;font-size:clamp(26px,3.8vw,58px);font-weight:500}
nav{right:3%;top:5%;display:flex;gap:6px}
footer{bottom:2%;left:2%;width:96%;text-align:center;text-wrap:balance}
header small{color:#ffdda2;font:14px "Songti SC",serif;letter-spacing:.15em}
#guide{line-height:1.55}
#play,button{backdrop-filter:blur(7px)}
button:focus-visible{outline:2px solid #ffe6ad;outline-offset:2px}
footer p{pointer-events:none;font:13px sans-serif;margin:.8em;color:#f8f5ed}
button{background:#0c252ae6;color:inherit;border:1px solid #dec79d77;border-radius:4px;margin:2px;font:inherit;padding:9px 14px;cursor:pointer}
button:hover,button[aria-pressed=true],#launch{background:#ffe5af;color:#362718;border-color:#f9da95}
aside{bottom:20%;left:50%;transform:translateX(-50%);padding:12px 22px;text-align:center;background:#0d2228e8;border-radius:6px;min-width:235px}
#track{margin:12px auto;width:min(320px,74vw);height:16px;background:#45525b;position:relative;overflow:hidden;border-radius:9px}
#needle,#track i,#zone{position:absolute;top:0;height:100%}
#needle{width:3px;background:white;z-index:1}
#track i{border-radius:50%;width:12px;height:12px;margin-left:-6px;top:2px}
aside.top{bottom:auto;top:3%;padding:8px 18px}
aside.top button{padding:5px 12px}
footer{pointer-events:none}button{pointer-events:auto}
footer button{font-size:14px;padding:8px clamp(6px,.64vw,13px)}
footer button:nth-child(-n+7){border-color:#e8bc6d}
@media(max-width:900px){aside{bottom:29%}aside.top{top:9%;left:auto;right:3%;transform:none;font-size:12px;min-width:0}footer{max-height:22%;overflow-y:auto;pointer-events:auto}}
#meter{margin:13px 0;background:linear-gradient(to right,#795847 28%,#4bb5a2 28% 72%,#795847 72%);height:8px;position:relative}
#thumb{position:absolute;top:-4px;width:5px;height:16px;background:white}
#launch{margin-top:10px;min-width:130px}
@media(max-width:850px){body{font-size:13px}button{padding:6px 8px}nav{top:2%;gap:0}header{top:10%}footer{bottom:1%}aside{bottom:25%}}
</style><canvas></canvas>
<header><span id="area">天阙 · 江南四景</span><h1 id="view">九霄灯阙</h1><small id=seals>集印　◇ ◇ ◇</small></header>
<nav><button id="evening">暮色</button><button id="autumn">秋景</button><button id="lights">灯会</button></nav>
<aside id="play" hidden><div id="guide"></div><div id="track" hidden><b id="zone"></b><b id="needle"></b></div><div id="meter" hidden><div id="thumb"></div></div><button id="launch">放飞纸鸢</button></aside>
<footer><p>拖动环看　·　滚轮缩放　·　右键平移　·　选惊雷台、观星台、七星坛集印</p>${[47,39,36,38,45,46,35,37,40,41,42,43,44,33, 34, 27, 30, 28, 25, 26, 31, 32, 29, 21, 22, 23, 24, 19, 20, 18, 17, 16, 10, 11, 12, 13, 14, 15, 4, 5, 6, 7, 8, 0, 1, 2, 3, 9].map((i) => '<button data-view="' + i + '">' + nav[i] + '</button>').join('')}</footer>
<script>globalThis.__royalPreview=${JSON.stringify(royalAssets)};</script><script>${code}</script></html>`;
require('node:fs').writeFileSync(process.argv[2] || '听瀑谷.html', html);
