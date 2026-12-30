import { bullPatrol } from '../game/bullPatrol';

// Offset the badge above its pin so an overlapping gate or the player stays readable.
export function bullMarker(
  g: CanvasRenderingContext2D,
  X: (v: number) => number,
  Z: (v: number) => number,
  scale?: number,
) {
  const b = bullPatrol();
  g.save();
  g.translate(X(b.x), Z(b.z));
  g.scale(scale ?? 0.8, scale ?? 0.8);
  const w = scale ? 29 : 9,
    h = scale ? 31 : 19;
  g.fillStyle = '#782713';
  g.strokeStyle = '#ffd78c';
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(0, -h);
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 3.5, 0, 2 * Math.PI);
  g.roundRect(-w, -h - 10, w * 2, 20, 7);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffe6ad';
  g.font = 'bold 14px serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(scale ? '牛魔王' : '牛', 0, -h);
  g.restore();
}
