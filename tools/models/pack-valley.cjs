const code = require('esbuild').buildSync({
  entryPoints: ['tools/models/valley.ts'],
  bundle: true,
  write: false,
  minify: true,
  define: { 'import.meta.env.BASE_URL': '""', 'import.meta.env.DEV': 'false' },
}).outputFiles[0].text;
require('node:fs').writeFileSync(
  process.argv[2] || '听瀑谷.html',
  `<!doctype html><html lang="zh"><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>天阙 · 听瀑谷</title>
<style>body{margin:0;background:#1b343b;color:#fff5e0;font:16px "Songti SC",serif;overflow:hidden}canvas{display:block;touch-action:none}header,footer{position:fixed;text-shadow:0 2px 5px #16282c}header{top:5%;left:4%;pointer-events:none;letter-spacing:.32em}h1{margin:.2em 0;font-size:clamp(27px,4vw,56px);font-weight:400}footer{bottom:4%;width:100%;text-align:center}button{background:#152c30d9;color:inherit;border:1px solid #d5c3a45e;border-radius:4px;margin:3px;font:inherit;padding:9px 13px;cursor:pointer}button:hover,button:focus{background:#ffe9b9;color:#312d24}</style><canvas></canvas><header>天阙 · 青石村西南<h1>听瀑谷</h1></header><footer>拖动环看　·　滚轮缩放　·　右键平移<p><button>俯瞰</button><button>桥上</button><button>潭边</button><button>钟亭</button><button>春秋</button><button>浮灯</button></p></footer><script>${code}</script></html>`,
);
