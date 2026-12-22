// The breakable things (game/breakables.ts) on the land: glazed wine jars with red cloth over their mouths, plank
// crates, hooped barrels, bamboo baskets. Instanced per kind; a broken one is gone (its pieces are EnvFx's) until it
// comes back; one knocked but not broken rocks on its base.
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { Sim } from '../game/sim';
import { BREAKABLES, type BrKind } from '../game/breakables';
import { BR_KNOCK } from './env/EnvFx';

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
let seed = 3;
const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** boards with grain and nail heads; the frame darker */
const plankTex = () =>
  canvasTex(256, 256, (g) => {
    for (let i = 0; i < 4; i++) {
      const y = i * 64;
      g.fillStyle = `hsl(30, ${34 + r() * 10}%, ${36 + r() * 8}%)`;
      g.fillRect(0, y, 256, 64);
      g.strokeStyle = 'rgba(40,24,10,0.25)';
      for (let k = 0; k < 12; k++) {
        g.beginPath();
        const yy = y + 4 + r() * 56;
        g.moveTo(0, yy);
        g.bezierCurveTo(80, yy + (r() - 0.5) * 8, 170, yy + (r() - 0.5) * 8, 256, yy + (r() - 0.5) * 6);
        g.stroke();
      }
      g.fillStyle = 'rgba(20,12,6,0.7)';
      g.fillRect(0, y, 256, 2);
    }
    g.strokeStyle = 'rgba(30,18,8,0.85)';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 242, 242);
    g.beginPath();
    g.moveTo(10, 10);
    g.lineTo(246, 246);
    g.stroke();
    g.fillStyle = '#1a1410';
    for (const [x, y] of [[14, 14], [242, 14], [14, 242], [242, 242], [128, 128]]) g.fillRect(x - 3, y - 3, 6, 6);
  });
/** staves, two iron hoops */
const barrelTex = () =>
  canvasTex(256, 256, (g) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = `hsl(28, ${32 + r() * 10}%, ${30 + r() * 9}%)`;
      g.fillRect(i * 16, 0, 16, 256);
      g.fillStyle = 'rgba(20,12,6,0.6)';
      g.fillRect(i * 16, 0, 1.5, 256);
    }
    for (const y of [36, 218]) {
      g.fillStyle = '#2c2a28';
      g.fillRect(0, y - 9, 256, 18);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(0, y - 8, 256, 3);
    }
  });
/** woven bamboo */
const basketTex = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = '#b8945a';
    g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8)
      for (let x = 0; x < 128; x += 16) {
        const o = (y / 8) % 2 ? 8 : 0;
        g.fillStyle = 'rgba(70,45,15,0.35)';
        g.fillRect(x + o, y, 8, 8);
        g.fillStyle = 'rgba(255,240,200,0.15)';
        g.fillRect(x + o + 8, y + 1, 7, 2);
      }
  });

function jarGeo() {
  const prof = [[0.0, 0], [0.2, 0], [0.26, 0.05], [0.33, 0.25], [0.34, 0.42], [0.28, 0.6], [0.16, 0.7], [0.15, 0.76], [0.17, 0.78], [0, 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 16);
  // glaze dark brown, a paler band at the shoulder, the red cloth tied over the mouth
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0.69) c.set('#a8321e');
    else if (y > 0.55 && y < 0.6) c.set('#5a3a22');
    else c.set(y < 0.06 ? '#6b5a48' : '#2e1c12');
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function barrelGeo() {
  const prof: THREE.Vector2[] = [];
  for (let k = 0; k <= 10; k++) {
    const y = (k / 10) * 1.05;
    prof.push(new THREE.Vector2(0.36 + Math.sin((k / 10) * Math.PI) * 0.06, y));
  }
  prof.unshift(new THREE.Vector2(0, 0));
  prof.push(new THREE.Vector2(0, 1.05));
  return new THREE.LatheGeometry(prof, 16);
}

export function Breakables({ sim }: { sim: Sim }) {
  const S = useMemo(() => {
    const geos: Record<BrKind, THREE.BufferGeometry> = {
      jar: jarGeo(),
      crate: new THREE.BoxGeometry(0.9, 0.9, 0.9).translate(0, 0.45, 0),
      barrel: barrelGeo(),
      basket: new THREE.CylinderGeometry(0.36, 0.28, 0.55, 14, 1, false).translate(0, 0.275, 0),
    };
    const mats: Record<BrKind, THREE.Material> = {
      jar: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05 }),
      crate: new THREE.MeshStandardMaterial({ map: plankTex(), roughness: 0.85 }),
      barrel: new THREE.MeshStandardMaterial({ map: barrelTex(), roughness: 0.75 }),
      basket: new THREE.MeshStandardMaterial({ map: basketTex(), roughness: 0.9 }),
    };
    const meshes = {} as Record<BrKind, { mesh: THREE.InstancedMesh; ids: number[] }>;
    const group = new THREE.Group();
    for (const k of ['jar', 'crate', 'barrel', 'basket'] as BrKind[]) {
      const ids = BREAKABLES.filter((b) => b.kind === k).map((b) => b.id);
      const mesh = new THREE.InstancedMesh(geos[k], mats[k], Math.max(1, ids.length));
      mesh.userData.tag = 'break'; // (穿模 audit: not a solid)
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      meshes[k] = { mesh, ids };
      group.add(mesh);
    }
    return { meshes, group, m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1), zero: new THREE.Vector3(0, 0, 0) };
  }, []);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const out = sim.indoor < 0;
    S.group.visible = out;
    if (!out) return;
    for (const k of ['jar', 'crate', 'barrel', 'basket'] as BrKind[]) {
      const { mesh, ids } = S.meshes[k];
      ids.forEach((id, i) => {
        const b = BREAKABLES[id];
        if (b.broken) {
          mesh.setMatrixAt(i, S.m.compose(S.v.set(b.x, -999, b.z), S.q.identity(), S.zero));
          return;
        }
        const kt = BR_KNOCK.get(id);
        const age = kt !== undefined ? t - kt : 99;
        const rock = age < 1.2 ? Math.sin(age * 22) * 0.12 * Math.exp(-age * 3.5) : 0;
        S.e.set(rock, b.yaw, rock * 0.6);
        S.q.setFromEuler(S.e);
        mesh.setMatrixAt(i, S.m.compose(S.v.set(b.x, b.y, b.z), S.q, S.one));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  });
  return <primitive object={S.group} />;
}
