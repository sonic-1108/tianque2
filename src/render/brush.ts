// 书法字 (owner: the summit's lettering looked cheap): two calligraphy fonts, cut down to the characters the game shows
// in them (tools/fonts/build.sh: place names, the calendar, titles of the photo frames and the 雪岭 story).
// 楷 Ma Shan Zheng for names and inscriptions, 行 Zhi Mang Xing for the small lines. Loaded once, on first use; until
// they're in, text falls back to the serif, and every board made before then is drawn again (boardTex).
import * as THREE from 'three';

export const KAI = '"TQKai", "STKaiti", "KaiTi", serif';
export const XING = '"TQXing", "TQKai", "STKaiti", "KaiTi", serif';
export const brush = { ready: false };
let loading: Promise<void> | null = null;
const waiting = new Set<() => void>();

export function loadBrush(): Promise<void> {
  if (loading) return loading;
  const base = (import.meta as any).env?.BASE_URL ?? '/';
  const one = (name: string, file: string) => {
    if (typeof FontFace === 'undefined') return Promise.resolve();
    const f = new FontFace(name, `url(${base}fonts/${file}.woff2)`);
    return f.load().then((ok) => void (document as any).fonts.add(ok)).catch(() => undefined);
  };
  loading = Promise.all([one('TQKai', 'MaShanZheng'), one('TQXing', 'ZhiMangXing')]).then(() => {
    brush.ready = true;
    for (const f of waiting) f();
    waiting.clear();
  });
  return loading;
}
/** call `redraw` again once the fonts are in (now if they are) */
export function whenBrush(redraw: () => void) {
  redraw();
  if (!brush.ready) {
    waiting.add(redraw);
    void loadBrush();
  }
}

/** a vertical column of characters, centred on x, from y0 to y1 */
export function columnText(x: CanvasRenderingContext2D, text: string, cx: number, y0: number, y1: number) {
  const ch = [...text];
  ch.forEach((c, i) => x.fillText(c, cx, y0 + ((i + 0.5) * (y1 - y0)) / ch.length));
}

/** carved characters on a board: gold leaf in a cut groove on dark lacquer, or dark cut into pale stone (no ground).
 *  Large (a column 128 x 512, a row 384 x 192: the old boards' shapes) in the brush hand, the groove's walls lit from the upper left. */
export function boardTex(text: string, vertical: boolean, fg: string, bg: string | null) {
  const c = document.createElement('canvas');
  c.width = vertical ? 128 : 384;
  c.height = vertical ? 512 : 192;
  const x = c.getContext('2d')!;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const draw = () => {
    x.clearRect(0, 0, c.width, c.height);
    if (bg) {
      // lacquer: the ground colour, a little grain and a darker rim
      x.fillStyle = bg;
      x.fillRect(0, 0, c.width, c.height);
      const g = x.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, 'rgba(255,255,255,0.06)');
      g.addColorStop(0.5, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.25)');
      x.fillStyle = g;
      x.fillRect(0, 0, c.width, c.height);
      x.strokeStyle = 'rgba(0,0,0,0.55)';
      x.lineWidth = vertical ? 8 : 10;
      x.strokeRect(4, 4, c.width - 8, c.height - 8);
      x.strokeStyle = fg;
      x.globalAlpha = 0.5;
      x.lineWidth = 2;
      x.strokeRect(12, 12, c.width - 24, c.height - 24);
      x.globalAlpha = 1;
    }
    const n = [...text].length;
    const size = vertical ? Math.min(104, (512 - 40) / n) : Math.min(140, (384 - 50) / n);
    x.font = `${size}px ${KAI}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const put = (dx: number, dy: number) => {
      if (vertical) columnText(x, text, 64 + dx, 22 + dy, 490 + dy);
      else x.fillText(text, 192 + dx, 100 + dy);
    };
    // the groove: its shadowed upper-left wall, its lit lower-right wall, then the fill
    x.fillStyle = 'rgba(0,0,0,0.75)';
    put(-2, -2);
    x.fillStyle = bg ? 'rgba(255,240,200,0.45)' : 'rgba(255,255,255,0.35)';
    put(2, 2);
    if (bg) {
      const g = x.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, fg);
      g.addColorStop(0.45, '#fff0bf');
      g.addColorStop(0.55, fg);
      g.addColorStop(1, '#8a6420');
      x.fillStyle = g;
    } else x.fillStyle = fg;
    put(0, 0);
    t.needsUpdate = true;
  };
  whenBrush(draw);
  return t;
}
