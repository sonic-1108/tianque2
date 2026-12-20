// 队友指引 (owner: a guide to your teammates in a 联机 room): over each teammate a green tag with the name and how far,
// drawn through walls and hills and kept a readable size however far they are; and when you pick one in the HUD's
// 队友 box, the way (folk.ts) follows them till you're beside them.
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { photo } from './photo';
import type { Sim } from '../game/sim';
import { coop, mateName, mates } from '../net/coop';
import { setWay, wayOf } from '../game/folk';

const tmp = new THREE.Vector3();
/** the teammate the way follows (picked in the HUD's 队友 box) */
export const team = { follow: -1 };

function draw(c: HTMLCanvasElement, name: string, d: number, down: boolean) {
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, c.width, c.height);
  const text = `${name} · ${d} 米`;
  g.font = 'bold 30px serif';
  const w = Math.min(316, g.measureText(text).width + 30);
  g.fillStyle = down ? 'rgba(60,10,10,0.7)' : 'rgba(8,30,14,0.7)';
  g.beginPath();
  g.roundRect((320 - w) / 2, 6, w, 44, 10);
  g.fill();
  g.strokeStyle = down ? '#ff8a8a' : '#7ee08a';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = down ? '#ffb3b3' : '#b8ffc4';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 160, 29);
  // a small arrow under it, pointing down at them
  g.fillStyle = down ? '#ff8a8a' : '#7ee08a';
  g.beginPath();
  g.moveTo(148, 54);
  g.lineTo(172, 54);
  g.lineTo(160, 70);
  g.closePath();
  g.fill();
}

export function Team({ sim }: { sim: Sim }) {
  const S = useMemo(() => {
    const root = new THREE.Group();
    const tags = Array.from({ length: 4 }, () => {
      const c = document.createElement('canvas');
      c.width = 320;
      c.height = 72;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
      s.renderOrder = 20;
      s.visible = false;
      root.add(s);
      return { s, c, t, key: '' };
    });
    return { root, tags };
  }, []);
  useFrame((state) => {
    S.root.visible = !photo.on;
    const list = coop.role === 'off' ? [] : mates(sim);
    const p = sim.player.pos;
    S.tags.forEach((tg, k) => {
      const f = list[k];
      const a = f as any;
      if (!f || a.benched || a.away) {
        tg.s.visible = false;
        return;
      }
      const d = Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]);
      const theyIn = f.pos[0] > 3200 || f.pos[2] > 3200; // (rooms lie off the map)
      tg.s.visible = d > 5 && theyIn === sim.indoor >= 0;
      if (!tg.s.visible) return;
      const dr = Math.round(d), down = f.hp <= 0;
      const key = `${mateName(sim, f)}|${dr}|${down}`;
      if (tg.key !== key) {
        tg.key = key;
        draw(tg.c, mateName(sim, f), dr, down);
        tg.t.needsUpdate = true;
      }
      // the same size on screen near or far (a little bigger close by)
      const cd = state.camera.position.distanceTo(tmp.set(f.pos[0], f.pos[1], f.pos[2]));
      const k2 = Math.max(1, cd / 14);
      tg.s.scale.set(2.2 * k2, 0.5 * k2, 1);
      tg.s.position.set(f.pos[0], f.pos[1] + 2.5 + 0.35 * k2, f.pos[2]);
    });
    // the way follows the one picked, till you're beside them
    if (team.follow >= 0) {
      const f = list.find((x) => x.id === team.follow);
      if (!f) {
        team.follow = -1;
        if (wayOf(sim)?.label.startsWith('队友')) setWay(sim, null);
        return;
      }
      const d = Math.hypot(f.pos[0] - p[0], f.pos[2] - p[2]);
      if (d < 14) {
        team.follow = -1;
        setWay(sim, null);
        sim.toast(`到了${mateName(sim, f)}身边`);
      } else setWay(sim, { x: f.pos[0], z: f.pos[2], label: `队友 ${mateName(sim, f)}` });
    }
  });
  return <primitive object={S.root} />;
}
