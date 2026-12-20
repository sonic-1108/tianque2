// 拍照 (L): the camera's own state while taking pictures, the filters (one colour matrix each, so the live view, a CSS
// filter on the canvas, and the saved picture, worked out pixel by pixel, agree), the frames, and putting the picture
// together from what the renderer just drew (Scene.tsx PhotoCapture reads the canvas in the same frame it was drawn).
import * as THREE from 'three';
import { KAI, XING, loadBrush } from './brush';

export type FilterId = 'none' | 'ink' | 'warm' | 'snow' | 'film' | 'old' | 'mono';
export type FrameId = 'seal' | 'scroll' | 'none';
type Op = ['gray' | 'sepia' | 'sat' | 'hue' | 'bright' | 'contrast', number];
export const FILTERS: { id: FilterId; name: string; ops: Op[]; grain?: number; vig?: number }[] = [
  { id: 'none', name: '原色', ops: [] },
  { id: 'ink', name: '水墨', ops: [['gray', 1], ['contrast', 1.35], ['bright', 1.08], ['sepia', 0.12]], grain: 6, vig: 0.35 },
  { id: 'warm', name: '暖阳', ops: [['sepia', 0.25], ['sat', 1.25], ['bright', 1.05], ['hue', -6]], vig: 0.2 },
  { id: 'snow', name: '冷雪', ops: [['sat', 0.75], ['hue', 10], ['bright', 1.08], ['contrast', 1.06]] },
  { id: 'film', name: '胶片', ops: [['contrast', 1.12], ['sat', 1.15], ['sepia', 0.12], ['bright', 1.02]], grain: 10, vig: 0.3 },
  { id: 'old', name: '怀旧', ops: [['sepia', 0.65], ['contrast', 0.95], ['bright', 0.97], ['sat', 0.9]], grain: 8, vig: 0.4 },
  { id: 'mono', name: '黑白', ops: [['gray', 1], ['contrast', 1.2]], grain: 4, vig: 0.25 },
];
export const FRAMES: { id: FrameId; name: string }[] = [
  { id: 'seal', name: '题字' },
  { id: 'scroll', name: '卷轴' },
  { id: 'none', name: '无框' },
];

export const photo = {
  on: false,
  yaw: 0,
  pitch: 0.15,
  dist: 4,
  fov: 55,
  focus: new THREE.Vector3(),
  filter: 'none' as FilterId,
  frame: 'seal' as FrameId,
  hideMe: false,
  /** set by the UI: take the picture this frame (PhotoCapture clears it) */
  want: false,
  /** what the picture is of, filled in by the UI before it asks */
  caption: { name: '', sub: '', date: '', who: '' },
  /** the last picture: a blob URL, and the place it was of */
  last: null as null | { url: string; w: number; h: number; name: string },
  /** started this session (the panel opens with the camera where the game camera was) */
  init: false,
};
(globalThis as any).__T2_PHOTO = photo;

export function cssFilter(id: FilterId) {
  const f = FILTERS.find((x) => x.id === id)!;
  return f.ops.map(([k, v]) => (k === 'gray' ? `grayscale(${v})` : k === 'sepia' ? `sepia(${v})` : k === 'sat' ? `saturate(${v})` : k === 'hue' ? `hue-rotate(${v}deg)` : k === 'bright' ? `brightness(${v})` : `contrast(${v})`)).join(' ') || 'none';
}

// the CSS filter functions as 4x5 colour matrices (Filter Effects spec), composed in order
type M = number[]; // 20: rows r g b a, each [r g b a offset]
const I: M = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
function mul(a: M, b: M): M {
  // a after b
  const o = new Array(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) o[r * 5 + c] += a[r * 5 + k] * b[k * 5 + c];
    o[r * 5 + 4] = a[r * 5 + 4] + a[r * 5] * b[4] + a[r * 5 + 1] * b[9] + a[r * 5 + 2] * b[14] + a[r * 5 + 3] * b[19];
  }
  return o;
}
function opM([k, v]: Op): M {
  if (k === 'gray') {
    const a = 1 - v;
    return [0.2126 + 0.7874 * a, 0.7152 - 0.7152 * a, 0.0722 - 0.0722 * a, 0, 0, 0.2126 - 0.2126 * a, 0.7152 + 0.2848 * a, 0.0722 - 0.0722 * a, 0, 0, 0.2126 - 0.2126 * a, 0.7152 - 0.7152 * a, 0.0722 + 0.9278 * a, 0, 0, 0, 0, 0, 1, 0];
  }
  if (k === 'sepia') {
    const a = 1 - v;
    return [0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0, 0, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0, 0, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a, 0, 0, 0, 0, 0, 1, 0];
  }
  if (k === 'sat') return [0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0, 0, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0, 0, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v, 0, 0, 0, 0, 0, 1, 0];
  if (k === 'hue') {
    const a = (v * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return [
      0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
      0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0,
      0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
      0, 0, 0, 1, 0,
    ];
  }
  if (k === 'bright') return [v, 0, 0, 0, 0, 0, v, 0, 0, 0, 0, 0, v, 0, 0, 0, 0, 0, 1, 0];
  const o = 0.5 - 0.5 * v; // contrast (offset in 0..1)
  return [v, 0, 0, 0, o, 0, v, 0, 0, o, 0, 0, v, 0, o, 0, 0, 0, 1, 0];
}
function matrixOf(id: FilterId): M {
  let m = I;
  for (const op of FILTERS.find((x) => x.id === id)!.ops) m = mul(opM(op), m);
  return m;
}
/** the filter, grain and vignette on a 2D canvas's pixels */
function grade(x: CanvasRenderingContext2D, w: number, h: number, id: FilterId) {
  const f = FILTERS.find((q) => q.id === id)!;
  if (!f.ops.length && !f.grain && !f.vig) return;
  const img = x.getImageData(0, 0, w, h), d = img.data, m = matrixOf(id);
  const g = f.grain ?? 0, vg = f.vig ?? 0, cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy);
  for (let y = 0; y < h; y++)
    for (let i = y * w * 4, xx = 0; xx < w; xx++, i += 4) {
      const r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
      let nr = m[0] * r + m[1] * gg + m[2] * b + m[4];
      let ng = m[5] * r + m[6] * gg + m[7] * b + m[9];
      let nb = m[10] * r + m[11] * gg + m[12] * b + m[14];
      let k = 1;
      if (vg) {
        const q = Math.hypot(xx - cx, y - cy) / R;
        k = 1 - vg * Math.max(0, q - 0.45) * 1.8;
      }
      const n = g ? (Math.random() - 0.5) * (g / 255) * 2 : 0;
      nr = (nr + n) * k;
      ng = (ng + n) * k;
      nb = (nb + n) * k;
      d[i] = nr * 255;
      d[i + 1] = ng * 255;
      d[i + 2] = nb * 255;
    }
  x.putImageData(img, 0, 0);
}

/** a red seal: the characters cut white out of a red square, its edge a little worn */
function seal(x: CanvasRenderingContext2D, px: number, py: number, s: number, text: string) {
  x.save();
  x.fillStyle = '#b3221e';
  x.beginPath();
  x.roundRect(px, py, s, s, s * 0.08);
  x.fill();
  x.strokeStyle = 'rgba(255,240,230,0.85)';
  x.lineWidth = s * 0.04;
  x.strokeRect(px + s * 0.08, py + s * 0.08, s * 0.84, s * 0.84);
  x.fillStyle = '#f6e6d8';
  x.font = `${s * 0.36}px ${KAI}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const ch = [...text];
  // 2 x 2, read right column first (top to bottom), the old way
  const at = [[0.7, 0.3], [0.7, 0.7], [0.3, 0.3], [0.3, 0.7]];
  ch.slice(0, 4).forEach((c, i) => x.fillText(c, px + s * at[i][0], py + s * at[i][1]));
  x.restore();
}
/** the frame's lettering over a w x h picture (also the live preview's overlay) */
export function drawFrame(x: CanvasRenderingContext2D, w: number, h: number, frame: FrameId) {
  const c = photo.caption;
  if (frame === 'none') return;
  if (frame === 'seal') {
    const u = Math.min(w, h) / 100;
    // a soft dark under the corner, the name large, the date and who took it small, the seal
    const g = x.createLinearGradient(0, h * 0.62, 0, h);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    x.fillStyle = g;
    x.fillRect(0, h * 0.62, w, h * 0.38);
    x.save();
    x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,0.6)';
    x.shadowBlur = u * 0.8;
    x.fillStyle = '#f7ecd2';
    x.font = `${u * 9}px ${KAI}`;
    const left = u * 5;
    x.fillText(c.name, left, h - u * 12);
    const nameW = x.measureText(c.name).width;
    x.font = `${u * 3.6}px ${XING}`;
    x.fillStyle = 'rgba(247,236,210,0.9)';
    x.fillText(c.sub, left + nameW + u * 2.5, h - u * 12.5);
    x.font = `${u * 2.6}px "Noto Serif SC", "Songti SC", serif`;
    x.fillStyle = 'rgba(247,236,210,0.85)';
    x.fillText(`${c.date}　${c.who} 摄`, left + u * 0.3, h - u * 6);
    x.restore();
    seal(x, w - u * 14, h - u * 16, u * 10, '天阙留影');
    return;
  }
}
/** the whole picture: what was drawn, graded, framed. The scroll puts a paper mount round it with the caption below. */
export function compose(src: HTMLCanvasElement | ImageBitmap, sw: number, sh: number) {
  const fr = photo.frame;
  const pad = fr === 'scroll' ? Math.round(Math.min(sw, sh) * 0.06) : 0;
  const foot = fr === 'scroll' ? Math.round(sh * 0.2) : 0;
  const W = sw + pad * 2, H = sh + pad * 2 + foot;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  if (fr === 'scroll') {
    // rice paper: warm, uneven, a darker rim
    x.fillStyle = '#efe4c8';
    x.fillRect(0, 0, W, H);
    for (let k = 0; k < 900; k++) {
      x.fillStyle = `rgba(${120 + Math.random() * 60},${100 + Math.random() * 40},60,${Math.random() * 0.05})`;
      x.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    const g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(90,60,20,0.18)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
  }
  // the picture, graded on its own canvas, then laid in
  const pc = document.createElement('canvas');
  pc.width = sw;
  pc.height = sh;
  const px = pc.getContext('2d', { willReadFrequently: true })!;
  px.drawImage(src as any, 0, 0, sw, sh);
  grade(px, sw, sh, photo.filter);
  if (fr === 'seal') drawFrame(px, sw, sh, 'seal');
  x.drawImage(pc, pad, pad);
  if (fr === 'scroll') {
    x.strokeStyle = 'rgba(60,40,20,0.55)';
    x.lineWidth = Math.max(1, pad * 0.04);
    x.strokeRect(pad - 1, pad - 1, sw + 2, sh + 2);
    const c = photo.caption, u = foot / 10;
    x.fillStyle = '#2a1e12';
    x.textBaseline = 'middle';
    x.font = `${u * 4.2}px ${KAI}`;
    x.fillText(c.name, pad, pad + sh + foot * 0.42);
    const nw = x.measureText(c.name).width;
    x.font = `${u * 2.1}px ${XING}`;
    x.fillStyle = '#4a3828';
    x.fillText(c.sub, pad + nw + u * 1.5, pad + sh + foot * 0.4);
    x.font = `${u * 1.5}px "Noto Serif SC", "Songti SC", serif`;
    x.fillText(`${c.date}　${c.who} 摄`, pad, pad + sh + foot * 0.75);
    seal(x, W - pad - u * 5.2, pad + sh + foot * 0.22, u * 5.2, '天阙留影');
  }
  return cv;
}

// ---------------------------------------------------------------- the album: small pictures kept in this browser
export interface Snap {
  thumb: string;
  name: string;
  date: string;
  at: number;
}
const ALBUM = 'tq2_album';
export function album(): Snap[] {
  try {
    return JSON.parse(localStorage.getItem(ALBUM) ?? '[]');
  } catch {
    return [];
  }
}
export function keepSnap(cv: HTMLCanvasElement) {
  const t = document.createElement('canvas');
  const k = 360 / Math.max(cv.width, cv.height);
  t.width = Math.round(cv.width * k);
  t.height = Math.round(cv.height * k);
  t.getContext('2d')!.drawImage(cv, 0, 0, t.width, t.height);
  const list = album();
  list.unshift({ thumb: t.toDataURL('image/jpeg', 0.72), name: photo.caption.name, date: photo.caption.date, at: Date.now() });
  for (let n = Math.min(list.length, 40); n > 0; n--) {
    try {
      localStorage.setItem(ALBUM, JSON.stringify(list.slice(0, n)));
      return;
    } catch {
      /* full: keep fewer */
    }
  }
}
export function startPhotoFonts() {
  void loadBrush();
}
