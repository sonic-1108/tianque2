// 飞物 (owner: every move its own look): the things a move throws into the air, each a small picture painted once
// into one atlas: peach and lotus petals, willow, maple and bamboo leaves, feathers, copper coins, banknotes, paper
// charms, paper scraps, notes, glints, ice shards, drops, ash, butterflies, gu beetles, snowflakes, plum blossoms,
// tufts of fur, gears, bone chips, ink spatter, sand, soft puffs, ripples, scales, sparks, embers, stone chips, gold
// leaf, and written characters (卍 佛 令 敕 雷 斩 ...). They burst, fan out, fall fluttering, rise, swirl, stream to a
// point, run out in a ring, hang, or stand along a line; things tumble and settle on the ground where they land,
// lights face the camera and add. Two instanced draws (things, lights) for all of them, moved on the CPU.
import * as THREE from 'three';
import { GLYPHS, MOTE_KINDS, type MoteKind, type MoteMode, type MoteOpts } from '../../game/lookTypes';
import { WATER_U } from '../season';

const CELL = 128, GRID = 8, ATLAS = CELL * GRID;
const MAX = 1400;

// ---------------------------------------------------------------- the atlas
type C2 = CanvasRenderingContext2D;
const PAINT: Record<string, (x: C2) => void> = {
  petal(x) {
    const g = x.createLinearGradient(0, 50, 0, -50);
    g.addColorStop(0, '#fff6f7');
    g.addColorStop(0.6, '#f9c9d6');
    g.addColorStop(1, '#f09ab4');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 52);
    x.bezierCurveTo(-46, 20, -40, -40, -10, -50);
    x.lineTo(0, -40);
    x.lineTo(10, -50);
    x.bezierCurveTo(40, -40, 46, 20, 0, 52);
    x.fill();
    x.strokeStyle = 'rgba(214,110,140,0.35)';
    x.lineWidth = 1.5;
    for (const a of [-0.35, 0, 0.35]) {
      x.beginPath();
      x.moveTo(0, 48);
      x.quadraticCurveTo(a * 40, 0, a * 60, -40);
      x.stroke();
    }
  },
  lotus(x) {
    const g = x.createLinearGradient(0, 58, 0, -58);
    g.addColorStop(0, '#fffdf6');
    g.addColorStop(0.55, '#fde4ec');
    g.addColorStop(1, '#ee86ab');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 58);
    x.bezierCurveTo(-34, 30, -30, -30, 0, -60);
    x.bezierCurveTo(30, -30, 34, 30, 0, 58);
    x.fill();
    x.strokeStyle = 'rgba(200,100,140,0.3)';
    x.lineWidth = 1.2;
    for (const a of [-0.5, -0.2, 0.2, 0.5]) {
      x.beginPath();
      x.moveTo(0, 54);
      x.quadraticCurveTo(a * 30, 0, a * 16, -50);
      x.stroke();
    }
  },
  leaf(x) {
    const g = x.createLinearGradient(-20, 0, 20, 0);
    g.addColorStop(0, '#41692a');
    g.addColorStop(0.5, '#79a648');
    g.addColorStop(1, '#3d6326');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 60);
    x.bezierCurveTo(-24, 20, -20, -30, 0, -60);
    x.bezierCurveTo(20, -30, 24, 20, 0, 60);
    x.fill();
    x.strokeStyle = 'rgba(210,230,160,0.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(0, 58);
    x.lineTo(0, -56);
    x.stroke();
  },
  maple(x) {
    const g = x.createRadialGradient(0, 10, 4, 0, 0, 60);
    g.addColorStop(0, '#f3a13a');
    g.addColorStop(1, '#c2361f');
    x.fillStyle = g;
    x.beginPath();
    const lobes = [[-90, 56], [-45, 46], [-135, 46], [0, 30], [180, 30]];
    x.moveTo(0, 8);
    for (let k = 0; k < 5; k++) {
      const [deg, r] = lobes[k];
      const a = (deg * Math.PI) / 180;
      x.lineTo(Math.cos(a - 0.22) * r * 0.55, Math.sin(a - 0.22) * r * 0.55);
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      x.lineTo(Math.cos(a + 0.22) * r * 0.55, Math.sin(a + 0.22) * r * 0.55);
    }
    x.closePath();
    x.fill();
    x.strokeStyle = '#7a2414';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 8);
    x.lineTo(0, 56);
    x.stroke();
  },
  bamboo(x) {
    x.rotate(0.5);
    const g = x.createLinearGradient(-12, 0, 12, 0);
    g.addColorStop(0, '#2f5a22');
    g.addColorStop(0.5, '#5f8f3a');
    g.addColorStop(1, '#2f5a22');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 62);
    x.bezierCurveTo(-14, 20, -12, -30, 0, -62);
    x.bezierCurveTo(12, -30, 14, 20, 0, 62);
    x.fill();
  },
  feather(x) {
    x.rotate(0.3);
    x.strokeStyle = '#e9e4da';
    x.lineWidth = 1.6;
    for (let i = -46; i < 44; i += 3) {
      const w = 26 * Math.sin(((i + 46) / 92) * Math.PI) + 4;
      x.beginPath();
      x.moveTo(0, i);
      x.lineTo(-w, i - 12);
      x.moveTo(0, i);
      x.lineTo(w, i - 12);
      x.stroke();
    }
    x.fillStyle = 'rgba(90,84,78,0.55)';
    x.beginPath();
    x.ellipse(0, -40, 18, 8, 0, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#cfc6b6';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 60);
    x.lineTo(0, -52);
    x.stroke();
  },
  coin(x) {
    const g = x.createRadialGradient(-14, -14, 4, 0, 0, 50);
    g.addColorStop(0, '#f0c77a');
    g.addColorStop(0.6, '#b8853a');
    g.addColorStop(1, '#6e4a1c');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 50, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = '#5a3a14';
    x.lineWidth = 4;
    x.beginPath();
    x.arc(0, 0, 44, 0, Math.PI * 2);
    x.stroke();
    x.strokeRect(-20, -20, 40, 40);
    x.globalCompositeOperation = 'destination-out';
    x.fillRect(-15, -15, 30, 30);
    x.globalCompositeOperation = 'source-over';
  },
  bill(x) {
    x.fillStyle = '#cfdcc0';
    x.fillRect(-58, -30, 116, 60);
    x.strokeStyle = '#3f5a3a';
    x.lineWidth = 3;
    x.strokeRect(-53, -25, 106, 50);
    x.beginPath();
    x.ellipse(0, 0, 16, 19, 0, 0, Math.PI * 2);
    x.stroke();
    x.fillStyle = '#4d6a44';
    x.font = '700 18px serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('100', -36, -12);
    x.fillText('100', 36, 13);
  },
  talisman(x) {
    x.fillStyle = '#efcf5e';
    x.fillRect(-24, -60, 48, 120);
    x.strokeStyle = '#b4231a';
    x.lineWidth = 2.5;
    x.strokeRect(-20, -56, 40, 112);
    x.fillStyle = '#b4231a';
    x.font = '700 26px "KaiTi","STKaiti","Kaiti SC","Noto Serif CJK SC","Noto Serif SC",serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('敕', 0, -32);
    x.fillText('令', 0, 0);
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(0, 16);
    x.bezierCurveTo(-12, 26, 12, 34, 0, 48);
    x.stroke();
  },
  paper(x) {
    x.fillStyle = '#f2eee4';
    x.beginPath();
    x.moveTo(-44, -50);
    x.lineTo(40, -56);
    x.lineTo(50, 40);
    x.lineTo(-30, 54);
    x.lineTo(-52, 10);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(120,110,95,0.35)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(-40, -20);
    x.lineTo(44, 10);
    x.moveTo(-8, -52);
    x.lineTo(4, 50);
    x.stroke();
  },
  note(x) {
    x.fillStyle = '#fff';
    x.save();
    x.translate(-14, 30);
    x.rotate(-0.35);
    x.beginPath();
    x.ellipse(0, 0, 19, 13, 0, 0, Math.PI * 2);
    x.fill();
    x.restore();
    x.fillRect(2, -48, 6, 78);
    x.beginPath();
    x.moveTo(8, -48);
    x.bezierCurveTo(30, -36, 40, -20, 26, 2);
    x.bezierCurveTo(30, -16, 22, -26, 8, -30);
    x.fill();
  },
  star(x) {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 30, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#fff';
    for (const r of [0, Math.PI / 2]) {
      x.save();
      x.rotate(r);
      x.beginPath();
      x.moveTo(0, -62);
      x.lineTo(4, 0);
      x.lineTo(0, 62);
      x.lineTo(-4, 0);
      x.fill();
      x.restore();
    }
  },
  shard(x) {
    x.fillStyle = 'rgba(214,238,252,0.75)';
    x.beginPath();
    x.moveTo(-8, -60);
    x.lineTo(26, 30);
    x.lineTo(-4, 56);
    x.lineTo(-28, 18);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(255,255,255,0.95)';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(-8, -60);
    x.lineTo(26, 30);
    x.stroke();
  },
  drop(x) {
    const g = x.createRadialGradient(-6, 14, 2, 0, 10, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.5, 'rgba(190,220,240,0.6)');
    g.addColorStop(1, 'rgba(150,190,220,0.15)');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, -50);
    x.bezierCurveTo(10, -20, 32, 0, 30, 20);
    x.arc(0, 20, 30, 0, Math.PI);
    x.bezierCurveTo(-32, 0, -10, -20, 0, -50);
    x.fill();
  },
  ash(x) {
    x.fillStyle = '#4f4a45';
    x.beginPath();
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, r = 30 + Math.sin(k * 2.7) * 16;
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7);
    }
    x.fill();
    x.fillStyle = '#8a837a';
    x.beginPath();
    x.arc(-8, -4, 8, 0, Math.PI * 2);
    x.fill();
  },
  butterfly(x) {
    const wing = (sx: number) => {
      x.save();
      x.scale(sx, 1);
      x.fillStyle = '#e6e6e6';
      x.strokeStyle = '#2b2b2b';
      x.lineWidth = 4;
      x.beginPath();
      x.moveTo(2, -4);
      x.bezierCurveTo(30, -60, 62, -40, 56, -10);
      x.bezierCurveTo(52, 4, 20, 4, 2, 0);
      x.fill();
      x.stroke();
      x.beginPath();
      x.moveTo(2, 2);
      x.bezierCurveTo(34, 8, 50, 40, 30, 46);
      x.bezierCurveTo(14, 48, 6, 24, 2, 4);
      x.fill();
      x.stroke();
      x.fillStyle = '#2b2b2b';
      x.beginPath();
      x.arc(38, -24, 6, 0, Math.PI * 2);
      x.fill();
      x.restore();
    };
    wing(1);
    wing(-1);
    x.fillStyle = '#1e1e1e';
    x.fillRect(-3, -22, 6, 52);
  },
  bug(x) {
    x.strokeStyle = '#1d170e';
    x.lineWidth = 3;
    for (const s of [-1, 1])
      for (const y of [-12, 4, 18]) {
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(s * 34, y + (y < 0 ? -12 : 10));
        x.stroke();
      }
    const g = x.createRadialGradient(-6, -8, 2, 0, 0, 30);
    g.addColorStop(0, '#5e6a2a');
    g.addColorStop(1, '#1b170c');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(0, 6, 18, 26, 0, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(0, -24, 10, 0, Math.PI * 2);
    x.fill();
  },
  snow(x) {
    x.strokeStyle = '#fff';
    x.lineWidth = 5;
    for (let k = 0; k < 6; k++) {
      x.save();
      x.rotate((k / 6) * Math.PI * 2);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(0, -54);
      x.moveTo(0, -30);
      x.lineTo(-14, -44);
      x.moveTo(0, -30);
      x.lineTo(14, -44);
      x.stroke();
      x.restore();
    }
  },
  blossom(x) {
    for (let k = 0; k < 5; k++) {
      x.save();
      x.rotate((k / 5) * Math.PI * 2);
      const g = x.createRadialGradient(0, -28, 2, 0, -28, 26);
      g.addColorStop(0, '#fff3f6');
      g.addColorStop(1, '#f3a9c0');
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, -30, 24, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    x.fillStyle = '#f2b13c';
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7;
      x.beginPath();
      x.arc(Math.cos(a) * 9, Math.sin(a) * 9, 3, 0, Math.PI * 2);
      x.fill();
    }
  },
  fur(x) {
    x.lineWidth = 2;
    for (let k = 0; k < 40; k++) {
      x.strokeStyle = k % 3 ? '#8c7b64' : '#c4b39a';
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, l = 40 + Math.random() * 20;
      x.beginPath();
      x.moveTo((Math.random() - 0.5) * 16, 40);
      x.quadraticCurveTo(Math.cos(a) * l * 0.5 + 8, 40 + Math.sin(a) * l * 0.5, Math.cos(a) * l, 40 + Math.sin(a) * l * 1.6);
      x.stroke();
    }
  },
  gear(x) {
    x.fillStyle = '#9c7a44';
    x.beginPath();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, r = k % 2 ? 40 : 54;
      x.lineTo(Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r);
      x.lineTo(Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r);
    }
    x.fill();
    x.strokeStyle = '#5c4422';
    x.lineWidth = 3;
    x.stroke();
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    x.arc(0, 0, 14, 0, Math.PI * 2);
    x.fill();
    x.globalCompositeOperation = 'source-over';
  },
  bone(x) {
    x.fillStyle = '#e4d9c2';
    x.beginPath();
    x.moveTo(-40, -14);
    x.lineTo(30, -26);
    x.lineTo(44, 6);
    x.lineTo(10, 22);
    x.lineTo(-36, 16);
    x.closePath();
    x.fill();
    x.strokeStyle = '#a89a80';
    x.lineWidth = 2;
    x.stroke();
  },
  ink(x) {
    x.fillStyle = '#121010';
    x.beginPath();
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, r = 26 + (k % 2 ? 14 : 0) * Math.random();
      x.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    x.fill();
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * 6.28, r = 40 + Math.random() * 16;
      x.beginPath();
      x.arc(Math.cos(a) * r, Math.sin(a) * r, 3 + Math.random() * 5, 0, Math.PI * 2);
      x.fill();
    }
  },
  sand(x) {
    for (let k = 0; k < 40; k++) {
      x.fillStyle = k % 2 ? '#c9a86e' : '#a88a54';
      const a = Math.random() * 6.28, r = Math.random() * 48;
      x.beginPath();
      x.arc(Math.cos(a) * r, Math.sin(a) * r, 2 + Math.random() * 3, 0, Math.PI * 2);
      x.fill();
    }
  },
  puff(x) {
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, r = k ? 22 : 0;
      const g = x.createRadialGradient(Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r, 40);
      g.addColorStop(0, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(-64, -64, 128, 128);
    }
  },
  ripple(x) {
    // a ring of disturbed air: a fine bright crest and a faint wake inside it
    x.strokeStyle = 'rgba(255,255,255,0.7)';
    x.lineWidth = 2.5;
    x.beginPath();
    x.arc(0, 0, 56, 0, Math.PI * 2);
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.14)';
    x.lineWidth = 9;
    x.beginPath();
    x.arc(0, 0, 51, 0, Math.PI * 2);
    x.stroke();
  },
  scale(x) {
    const g = x.createLinearGradient(0, -50, 0, 50);
    g.addColorStop(0, '#e8f0ea');
    g.addColorStop(1, '#8a9a90');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(-44, -40);
    x.lineTo(44, -40);
    x.quadraticCurveTo(46, 30, 0, 54);
    x.quadraticCurveTo(-46, 30, -44, -40);
    x.fill();
    x.strokeStyle = 'rgba(60,70,64,0.6)';
    x.lineWidth = 3;
    x.stroke();
  },
  spark(x) {
    const g = x.createLinearGradient(0, -60, 0, 60);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.ellipse(0, 0, 5, 60, 0, 0, Math.PI * 2);
    x.fill();
  },
  ember(x) {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 40);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,210,150,0.8)');
    g.addColorStop(1, 'rgba(255,140,60,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 40, 0, Math.PI * 2);
    x.fill();
  },
  chip(x) {
    x.fillStyle = '#7a7268';
    x.beginPath();
    x.moveTo(-30, -36);
    x.lineTo(34, -24);
    x.lineTo(40, 20);
    x.lineTo(-6, 42);
    x.lineTo(-42, 8);
    x.closePath();
    x.fill();
    x.fillStyle = '#9c948a';
    x.beginPath();
    x.moveTo(-30, -36);
    x.lineTo(34, -24);
    x.lineTo(0, 0);
    x.fill();
  },
  gold(x) {
    const g = x.createLinearGradient(-40, -40, 40, 40);
    g.addColorStop(0, '#fff0b0');
    g.addColorStop(0.5, '#e6b445');
    g.addColorStop(1, '#a8781e');
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(-36, -30);
    x.lineTo(30, -40);
    x.lineTo(44, 22);
    x.lineTo(-10, 40);
    x.lineTo(-44, 12);
    x.closePath();
    x.fill();
  },
  doll(x) {
    // 纸人: a paper figure cut from one sheet, a charm pasted on its chest
    x.fillStyle = '#efe9da';
    x.strokeStyle = 'rgba(120,108,90,0.6)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(0, -46, 12, 0, Math.PI * 2);
    x.moveTo(-8, -34);
    x.lineTo(8, -34);
    x.lineTo(30, -24);
    x.lineTo(34, 6);
    x.lineTo(24, 6);
    x.lineTo(20, -12);
    x.lineTo(18, 60);
    x.lineTo(4, 60);
    x.lineTo(0, 18);
    x.lineTo(-4, 60);
    x.lineTo(-18, 60);
    x.lineTo(-20, -12);
    x.lineTo(-24, 6);
    x.lineTo(-34, 6);
    x.lineTo(-30, -24);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = '#e8c44e';
    x.fillRect(-7, -26, 14, 30);
    x.fillStyle = '#b4231a';
    x.fillRect(-1.5, -22, 3, 22);
    x.fillStyle = '#2a2420';
    x.fillRect(-6, -49, 3, 3);
    x.fillRect(3, -49, 3, 3);
  },
};
let atlasTex: THREE.Texture | null = null;
function atlas() {
  if (atlasTex) return atlasTex;
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS;
  const x = c.getContext('2d')!;
  MOTE_KINDS.forEach((k, i) => {
    x.save();
    x.translate((i % GRID) * CELL + CELL / 2, Math.floor(i / GRID) * CELL + CELL / 2);
    x.beginPath();
    x.rect(-CELL / 2, -CELL / 2, CELL, CELL);
    x.clip();
    PAINT[k]?.(x);
    x.restore();
  });
  // the written characters, white, a brush hand where the machine has one
  [...GLYPHS].forEach((ch, i) => {
    const j = 32 + i;
    x.save();
    x.translate((j % GRID) * CELL + CELL / 2, Math.floor(j / GRID) * CELL + CELL / 2);
    x.fillStyle = '#fff';
    x.font = '700 104px "KaiTi","STKaiti","Kaiti SC","BiauKai","Noto Serif CJK SC","Noto Serif SC","Songti SC",serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(ch, 0, 6);
    x.restore();
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  atlasTex = t;
  return t;
}

// ---------------------------------------------------------------- how each kind moves and shows
interface KindLook {
  g: number;
  drag: number;
  /** sways as it falls */
  flutter: number;
  face: 'cam' | 'free' | 'flat';
  glow: boolean;
  settle: boolean;
  spin: number;
  size: number;
  life: number;
  /** a butterfly's wings beat */
  flap?: boolean;
}
const K = (g: number, drag: number, flutter: number, face: KindLook['face'], glow: boolean, settle: boolean, spin: number, size: number, life: number, flap = false): KindLook => ({ g, drag, flutter, face, glow, settle, spin, size, life, flap });
const KIND: Record<string, KindLook> = {
  petal: K(1.4, 1.6, 1.2, 'free', false, true, 3, 0.09, 2.6),
  lotus: K(1.2, 1.5, 1.0, 'free', false, true, 2, 0.14, 2.6),
  leaf: K(1.8, 1.4, 1.2, 'free', false, true, 4, 0.12, 2.4),
  maple: K(1.6, 1.4, 1.3, 'free', false, true, 3, 0.13, 2.6),
  bamboo: K(1.8, 1.5, 1.0, 'free', false, true, 4, 0.14, 2.4),
  feather: K(0.9, 2.0, 1.4, 'free', false, true, 2, 0.16, 3),
  coin: K(9.8, 0.3, 0, 'free', false, true, 14, 0.09, 2.2),
  bill: K(1.3, 1.8, 1.4, 'free', false, true, 3, 0.2, 3),
  talisman: K(1.0, 1.8, 1.0, 'free', false, true, 2, 0.24, 2.6),
  paper: K(1.2, 1.8, 1.3, 'free', false, true, 3, 0.14, 2.6),
  note: K(0, 1.2, 0, 'cam', true, false, 0.4, 0.24, 1.2),
  star: K(0, 2, 0, 'cam', true, false, 1, 0.18, 0.6),
  shard: K(9.8, 0.4, 0, 'free', true, false, 10, 0.12, 1.0),
  drop: K(9.8, 0.2, 0, 'cam', false, false, 0, 0.07, 0.9),
  ash: K(0.6, 2.2, 1.5, 'free', false, true, 3, 0.07, 3),
  butterfly: K(0, 1.5, 0.6, 'cam', false, false, 0.2, 0.2, 2.4, true),
  bug: K(0, 3, 0.8, 'cam', false, false, 0, 0.07, 1.6),
  snow: K(0.7, 2.2, 1.0, 'cam', true, false, 1, 0.07, 2.4),
  blossom: K(1.3, 1.6, 1.2, 'free', false, true, 2, 0.11, 2.6),
  fur: K(2.5, 2.0, 0.8, 'free', false, true, 4, 0.14, 1.8),
  gear: K(9.8, 0.3, 0, 'free', false, true, 9, 0.12, 2.2),
  bone: K(9.8, 0.4, 0, 'free', false, true, 10, 0.1, 2),
  ink: K(9.8, 0.6, 0, 'cam', false, false, 0, 0.12, 0.9),
  sand: K(9.8, 0.8, 0, 'cam', false, false, 0, 0.12, 1.0),
  puff: K(-0.4, 2.0, 0, 'cam', false, false, 0.5, 0.6, 1.4),
  ripple: K(0, 0, 0, 'cam', true, false, 0, 0.5, 0.5),
  scale: K(9.8, 0.5, 0, 'free', true, true, 8, 0.1, 1.8),
  spark: K(6, 1, 0, 'cam', true, false, 0, 0.12, 0.45),
  ember: K(-0.6, 1.4, 0.6, 'cam', true, false, 0, 0.06, 1.4),
  chip: K(9.8, 0.4, 0, 'free', false, true, 12, 0.09, 1.8),
  gold: K(2.2, 1.6, 1.0, 'free', true, true, 5, 0.07, 2.4),
  doll: K(0, 1, 0, 'cam', false, false, 0, 1.6, 3),
  glyph: K(0, 1.5, 0, 'cam', true, false, 0, 0.45, 1.3),
};

interface Mote {
  live: boolean;
  t: number;
  delay: number;
  life: number;
  cell: number;
  look: KindLook;
  glow: boolean;
  face: KindLook['face'];
  settle: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  g: number;
  drag: number;
  size: number;
  end: number;
  col: THREE.Color;
  a: number;
  q: THREE.Quaternion;
  axis: THREE.Vector3;
  spin: number;
  rot: number;
  flutter: number;
  ph: number;
  landed: number;
  mode: MoteMode;
  /** swirl: centre, angle, radius, turns a second, rise */
  cx: number;
  cy: number;
  cz: number;
  ang: number;
  rad: number;
  w: number;
  vy: number;
  to: THREE.Vector3 | null;
}

const VERT = /* glsl */ `
  attribute vec3 aPos;
  attribute vec4 aQ;     // free: the turn; cam: x = the turn in the picture
  attribute vec3 aSz;    // size, wing beat (x squash), face (0 free, 1 cam)
  attribute float aCell;
  attribute vec4 aCol;
  varying vec2 vUv;
  varying vec4 vCol;
  varying float vShade;
  vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  void main() {
    float c = mod(aCell, 8.0), r = floor(aCell / 8.0);
    vUv = (vec2(c, 7.0 - r) + uv) / 8.0;
    vCol = aCol;
    vec3 p = position * vec3(aSz.x * aSz.y, aSz.x, 1.0);
    if (aSz.z > 0.5) {
      vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
      float cs = cos(aQ.x), sn = sin(aQ.x);
      mv.xy += vec2(cs * p.x - sn * p.y, sn * p.x + cs * p.y);
      gl_Position = projectionMatrix * mv;
      vShade = 1.0;
    } else {
      vec3 w = aPos + qrot(aQ, p);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0);
      vec3 n = qrot(aQ, vec3(0.0, 0.0, 1.0));
      vShade = 0.72 + 0.28 * abs(n.y);
    }
  }`;
const FRAG = (glow: boolean) => /* glsl */ `
  uniform sampler2D uMap;
  uniform float uDay;
  varying vec2 vUv;
  varying vec4 vCol;
  varying float vShade;
  void main() {
    vec4 t = texture2D(uMap, vUv);
    float a = t.a * vCol.a;
    if (a < ${glow ? '0.004' : '0.06'}) discard;
    vec3 c = t.rgb * vCol.rgb;
    ${glow ? 'gl_FragColor = vec4(c * 1.5, a);' : 'gl_FragColor = vec4(c * vShade * mix(0.38, 1.0, uDay), a);'}
  }`;

class Batch {
  mesh: THREE.Mesh;
  geo: THREE.InstancedBufferGeometry;
  pos = new Float32Array(MAX * 3);
  q = new Float32Array(MAX * 4);
  sz = new Float32Array(MAX * 3);
  cell = new Float32Array(MAX);
  col = new Float32Array(MAX * 4);
  n = 0;
  constructor(glow: boolean) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute('position', base.attributes.position);
    this.geo.setAttribute('uv', base.attributes.uv);
    const ia = (a: Float32Array, k: number) => new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aPos', ia(this.pos, 3));
    this.geo.setAttribute('aQ', ia(this.q, 4));
    this.geo.setAttribute('aSz', ia(this.sz, 3));
    this.geo.setAttribute('aCell', ia(this.cell, 1));
    this.geo.setAttribute('aCol', ia(this.col, 4));
    this.geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      this.geo,
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: atlas() }, uDay: WATER_U.uDay },
        vertexShader: VERT,
        fragmentShader: FRAG(glow),
        transparent: true,
        depthWrite: false,
        blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: !glow,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = glow ? 32 : 15;
  }
  put(m: Mote, alpha: number, size: number, flapX: number) {
    if (this.n >= MAX) return;
    const i = this.n++;
    this.pos[i * 3] = m.p.x;
    this.pos[i * 3 + 1] = m.p.y;
    this.pos[i * 3 + 2] = m.p.z;
    if (m.face === 'cam') {
      this.q[i * 4] = m.rot;
    } else {
      this.q[i * 4] = m.q.x;
      this.q[i * 4 + 1] = m.q.y;
      this.q[i * 4 + 2] = m.q.z;
      this.q[i * 4 + 3] = m.q.w;
    }
    this.sz[i * 3] = size;
    this.sz[i * 3 + 1] = flapX;
    this.sz[i * 3 + 2] = m.face === 'cam' ? 1 : 0;
    this.cell[i] = m.cell;
    this.col[i * 4] = m.col.r;
    this.col[i * 4 + 1] = m.col.g;
    this.col[i * 4 + 2] = m.col.b;
    this.col[i * 4 + 3] = alpha;
  }
  end() {
    this.geo.instanceCount = this.n;
    if (this.n)
      for (const k of ['aPos', 'aQ', 'aSz', 'aCell', 'aCol']) {
        const at = this.geo.attributes[k] as THREE.InstancedBufferAttribute;
        at.needsUpdate = true;
        at.addUpdateRange(0, this.n * at.itemSize);
      }
  }
}

const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), tv2 = new THREE.Vector3();
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export class Motes {
  root = new THREE.Group();
  /** the ground's height (VFXSystem passes PARTICLE_FLOOR.at) */
  floor: (x: number, z: number) => number = () => 0;
  private pool: Mote[] = [];
  private things: Batch;
  private lights: Batch;
  constructor() {
    this.things = new Batch(false);
    this.lights = new Batch(true);
    this.root.add(this.things.mesh, this.lights.mesh);
  }
  private take(): Mote {
    let m = this.pool.find((x) => !x.live);
    if (!m) {
      if (this.pool.length < MAX * 2) {
        m = {
          live: false, t: 0, delay: 0, life: 1, cell: 0, look: KIND.petal, glow: false, face: 'free', settle: false,
          p: new THREE.Vector3(), v: new THREE.Vector3(), g: 0, drag: 0, size: 0.1, end: 1, col: new THREE.Color(), a: 1,
          q: new THREE.Quaternion(), axis: new THREE.Vector3(0, 1, 0), spin: 0, rot: 0, flutter: 0, ph: 0, landed: 0, mode: 'burst',
          cx: 0, cy: 0, cz: 0, ang: 0, rad: 0, w: 0, vy: 0, to: null,
        };
        this.pool.push(m);
      } else m = this.pool.reduce((a, c) => (a.t / a.life > c.t / c.life ? a : c));
    }
    return m;
  }

  emit(kind: MoteKind, mode: MoteMode, at: THREE.Vector3, n: number, o: MoteOpts = {}) {
    const look = KIND[kind] ?? KIND.petal;
    const base = kind === 'glyph' ? -1 : MOTE_KINDS.indexOf(kind);
    const chars = kind === 'glyph' ? [...(o.ch ?? GLYPHS)].map((c) => GLYPHS.indexOf(c)).filter((i) => i >= 0) : [];
    const r = o.r ?? 0.4, v = o.v ?? 3;
    n = Math.min(n, 160);
    for (let i = 0; i < n; i++) {
      const m = this.take();
      m.live = true;
      m.t = 0;
      m.delay = o.spread_t ? Math.random() * o.spread_t : 0;
      m.look = look;
      m.cell = base >= 0 ? base : 32 + (chars.length ? chars[i % chars.length] : Math.floor(Math.random() * [...GLYPHS].length));
      m.glow = o.glow ?? look.glow;
      m.face = o.face ?? look.face;
      m.settle = o.settle ?? look.settle;
      m.g = o.g ?? look.g;
      m.drag = o.drag ?? look.drag;
      // (things that hang where they're put, written characters and figures keep their size and time exactly)
      const exact = mode === 'hover' || kind === 'glyph' || kind === 'doll';
      m.size = (o.size ?? look.size) * (kind === 'glyph' || kind === 'doll' ? 1 : 0.75 + Math.random() * 0.5);
      m.end = o.end ?? 1;
      m.life = (o.life ?? look.life) * (exact ? 1 : 0.75 + Math.random() * 0.5);
      m.col.set(o.color ?? '#ffffff');
      m.a = o.a ?? 1;
      // (hung things only stir; falling ones rock side to side)
      m.flutter = look.flutter * (0.6 + Math.random() * 0.8) * (mode === 'hover' ? 0.12 : 1);
      m.ph = Math.random() * 10;
      m.landed = 0;
      m.mode = mode;
      m.to = null;
      m.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      m.spin = look.spin * (0.5 + Math.random()) * (Math.random() < 0.5 ? -1 : 1);
      // written characters and figures stand upright; notes and butterflies only lean a little
      m.rot = kind === 'glyph' || kind === 'doll' ? 0 : kind === 'note' || kind === 'butterfly' || kind === 'drop' ? (Math.random() - 0.5) * 0.6 : Math.random() * Math.PI * 2;
      m.q.setFromAxisAngle(m.axis, Math.random() * 6.28);
      if (m.face === 'flat') m.q.copy(FLAT).multiply(tq.setFromAxisAngle(tv.set(0, 0, 1), Math.random() * 6.28));
      const ang = Math.random() * Math.PI * 2, rr = r * Math.sqrt(Math.random());
      m.p.set(at.x + Math.cos(ang) * rr, at.y, at.z + Math.sin(ang) * rr);
      m.v.set(0, 0, 0);
      switch (mode) {
        case 'burst': {
          tv.set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).normalize();
          m.v.copy(tv).multiplyScalar(v * (0.45 + Math.random() * 0.55));
          m.v.y += o.vy ?? 0;
          break;
        }
        case 'fan': {
          const yaw = (o.yaw ?? 0) + (Math.random() * 2 - 1) * (o.spread ?? 0.5);
          const sp = v * (0.55 + Math.random() * 0.45);
          m.v.set(-Math.sin(yaw) * sp, (o.vy ?? 0.6) * (0.5 + Math.random()), -Math.cos(yaw) * sp);
          break;
        }
        case 'fall':
          m.p.y += o.h ?? 3;
          m.v.set((Math.random() - 0.5) * 0.6, -(o.vy ?? 0.3), (Math.random() - 0.5) * 0.6);
          break;
        case 'rise':
          m.p.y += (o.h ?? 0) * Math.random();
          m.v.set((Math.random() - 0.5) * v * 0.3, (o.vy ?? 1.5) * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * v * 0.3);
          break;
        case 'swirl':
          m.cx = at.x;
          m.cy = at.y + (o.h ?? 0) * Math.random();
          m.cz = at.z;
          m.ang = ang;
          m.rad = Math.max(0.2, r * (0.55 + Math.random() * 0.45));
          m.w = (o.w ?? 1) * Math.PI * 2 * (0.75 + Math.random() * 0.5);
          m.vy = (o.vy ?? 0.4) * (0.5 + Math.random());
          m.p.set(m.cx + Math.cos(m.ang) * m.rad, m.cy, m.cz + Math.sin(m.ang) * m.rad);
          break;
        case 'stream':
          m.to = new THREE.Vector3(...(o.to ?? [at.x, at.y + 1, at.z]));
          m.p.y += (Math.random() - 0.3) * (o.h ?? 1);
          m.v.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(v * 0.4);
          break;
        case 'ring': {
          const a2 = (i / n) * Math.PI * 2 + Math.random() * 0.2;
          m.p.set(at.x + Math.cos(a2) * r * 0.3, at.y + (o.h ?? 0), at.z + Math.sin(a2) * r * 0.3);
          m.v.set(Math.cos(a2) * v, o.vy ?? 0.2, Math.sin(a2) * v);
          break;
        }
        case 'hover':
          m.p.y += (o.h ?? 0) + (Math.random() - 0.5) * r * 0.6;
          m.v.set((Math.random() - 0.5) * 0.2, o.vy ?? 0.15, (Math.random() - 0.5) * 0.2);
          break;
        case 'line': {
          const to = o.to ?? [at.x, at.y, at.z];
          const q = n > 1 ? i / (n - 1) : 0.5;
          m.p.set(at.x + (to[0] - at.x) * q + (Math.random() - 0.5) * r, at.y + (to[1] - at.y) * q + (o.h ?? 0), at.z + (to[2] - at.z) * q + (Math.random() - 0.5) * r);
          m.v.set((Math.random() - 0.5) * v * 0.3, (o.vy ?? 0.3) * Math.random(), (Math.random() - 0.5) * v * 0.3);
          m.delay = (o.spread_t ?? 0) * q;
          break;
        }
      }
    }
  }

  update(dt: number) {
    this.things.n = this.lights.n = 0;
    for (const m of this.pool) {
      if (!m.live) continue;
      m.t += dt;
      const t = m.t - m.delay;
      if (t < 0) continue;
      if (t >= m.life) {
        m.live = false;
        continue;
      }
      const k = t / m.life;
      if (m.landed > 0) {
        m.landed += dt;
      } else if (m.mode === 'swirl') {
        m.ang += m.w * dt;
        m.rad += m.rad * 0.25 * dt;
        m.cy += m.vy * dt;
        m.p.set(m.cx + Math.cos(m.ang) * m.rad, m.cy + Math.sin(m.ang * 2 + m.ph) * 0.08, m.cz + Math.sin(m.ang) * m.rad);
      } else {
        if (m.to) {
          tv.copy(m.to).sub(m.p);
          const d = tv.length();
          if (d < 0.35) {
            m.live = false;
            continue;
          }
          m.v.addScaledVector(tv.normalize(), dt * (14 + t * 30));
          m.v.multiplyScalar(Math.exp(-2.2 * dt));
        } else {
          m.v.y -= m.g * dt;
          m.v.multiplyScalar(Math.exp(-m.drag * dt));
        }
        if (m.flutter > 0) {
          // falling leaves and paper rock side to side
          const s = Math.sin(t * 3.1 + m.ph) * m.flutter;
          m.p.x += s * dt * 0.9;
          m.p.z += Math.cos(t * 2.3 + m.ph * 1.7) * m.flutter * dt * 0.7;
        }
        if (m.look.flap) {
          m.v.x += (Math.random() - 0.5) * 6 * dt;
          m.v.y += (Math.random() - 0.45) * 4 * dt;
          m.v.z += (Math.random() - 0.5) * 6 * dt;
        }
        m.p.addScaledVector(m.v, dt);
        const fl = this.floor(m.p.x, m.p.z);
        if (m.p.y < fl + 0.02) {
          if (m.settle) {
            // it comes to rest lying on the ground and fades there
            m.p.y = fl + 0.02 + Math.random() * 0.01;
            m.v.set(0, 0, 0);
            m.landed = 0.0001;
            if (m.face !== 'cam') m.q.copy(FLAT).multiply(tq.setFromAxisAngle(tv2.set(0, 0, 1), Math.random() * 6.28));
            m.life = Math.max(m.life, t + 1.6);
          } else if (m.g > 0.5) {
            m.live = false;
            continue;
          } else m.p.y = fl + 0.02;
        }
      }
      if (m.landed <= 0) {
        if (m.face === 'cam') m.rot += m.spin * dt;
        else if (m.face === 'free') m.q.premultiply(tq.setFromAxisAngle(m.axis, m.spin * dt * (m.flutter > 0 ? 0.5 + Math.abs(Math.sin(t * 2 + m.ph)) : 1)));
      }
      const fadeIn = Math.min(1, t / 0.06);
      const fadeOut = m.landed > 0 ? 1 - Math.max(0, (k - 0.7) / 0.3) : 1 - Math.max(0, (k - 0.55) / 0.45) ** 1.3;
      const alpha = m.a * fadeIn * fadeOut;
      const size = m.size * (1 + (m.end - 1) * k) * (m.look === KIND.ripple ? 0.4 + k * 1.6 : 1);
      const flap = m.look.flap && m.landed <= 0 ? 0.25 + 0.75 * Math.abs(Math.sin(t * 22 + m.ph)) : 1;
      (m.glow ? this.lights : this.things).put(m, alpha, size, flap);
    }
    this.things.end();
    this.lights.end();
  }
}
