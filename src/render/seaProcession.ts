import * as T from 'three';
import type { GLTF } from 'three-stdlib';
import { buildSerpent, type SerpentBody } from './GiantSerpent';
import { armourLoader } from './monkeyKings';
import { makeSeaKing } from './seaKing';
import { ease, seaStart, seaVisit, waveHeight, type SeaVisit } from '../game/seaVisit';
import { WATER_Y } from '../game/world';
import { Forge, series } from './royalFigures';
const { sin, cos, PI } = Math,
  tau = PI * 2;
export const seaFiles = ['giant-jiao', 'wanderer-baiyi'];
const water = '#63ffe9';
function surface(color: string, opacity: number, add = false) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
  });
}
function tide() {
  const root = new T.Group();
  const wake = new T.Group();
  root.add(wake);
  const ring = new T.RingGeometry(0.979, 1, 96);
  const ripples = Array.from({ length: 6 }, (_, i) => {
    const obj = new T.Mesh(ring, surface(i % 2 ? water : '#faffff', 0.65));
    obj.rotation.x = -PI / 2;
    wake.add(obj);
    return obj;
  });
  const drops = new T.BufferGeometry(),
    positions = new T.BufferAttribute(new Float32Array(780 * 3), 3);
  drops.setAttribute('position', positions);
  const spray = new T.Points(
    drops,
    new T.PointsMaterial({ size: 0.081, color: '#b2fff6', transparent: true, depthWrite: false }),
  );
  spray.frustumCulled = false;
  root.add(spray);
  // A breaking wave curves into a short causeway. Both boots and the crest sample the same profile.
  const wave = new Forge();
  const point = (u: number, v: number): [number, number, number] => {
    const x = 458 + 16 * v,
      h = waveHeight(x),
      edge = 2 * u - 1;
    return [x, h - 0.06 - Math.pow(edge, 4) * (h - WATER_Y + 0.07), 356 + edge * (2.24 + 0.22 * sin(22 * v))];
  };
  wave.sheet(32, 48, point, '#197d96');
  for (let j = 0; j <= 10; j++)
    wave.line(
      series(47, (v) => point(0.12 + 0.076 * j, v)),
      0.034,
      j % 2 ? water : '#efffff',
      0.36,
    );
  const bridge = wave.mesh('踏浪长阶', true);
  bridge.material.transparent = true;
  bridge.material.depthWrite = false;
  root.add(bridge);
  const pearl = new T.Mesh(new T.SphereGeometry(1, 32, 24), surface('#efffff', 1));
  const shell = new T.Mesh(new T.SphereGeometry(1, 32, 24), surface(water, 0.27, true));
  const vortex = new T.Group();
  root.add(pearl, shell, vortex);
  const strands = Array.from({ length: 7 }, (_, j) => {
    const path = new T.CatmullRomCurve3(
      Array.from({ length: 32 }, (_, k) => {
        const u = k / 31,
          a = 2.18 * PI * u + (j * tau) / 7,
          r = 1.5 + 1.67 * sin(u * PI);
        return new T.Vector3(r * sin(a), 6.2 * u - 2.95, r * cos(a));
      }),
    );
    const obj = new T.Mesh(
      new T.TubeGeometry(path, 48, j % 2 ? 0.034 : 0.086, 5, false),
      surface(j % 3 ? water : '#ffdf8c', 0.75, true),
    );
    vortex.add(obj);
    return obj;
  });
  function update(v: SeaVisit) {
    const { x, y, u, t } = v;
    const foam = ease(u, 0, 3) * (1 - ease(u, 21, 28)),
      spiral = ease(u, 11, 17) * (1 - ease(u, 19, 23));
    const path = ease(u, 17, 22) * (1 - ease(u, 30, 35));
    bridge.visible = path > 0;
    bridge.material.opacity = 0.86 * path;
    wake.visible = spray.visible = foam > 0;
    pearl.visible = shell.visible = vortex.visible = spiral > 0;
    if (!foam) return;
    const x0 = Math.min(x, 462);
    wake.position.set(x0, WATER_Y + 0.17, 356);
    ripples.forEach((obj, i) => {
      const a = (u * 0.39 + i / 6) % 1;
      obj.scale.setScalar(0.97 + a * 8.3);
      obj.material.opacity = 0.82 * (1 - a) * foam;
    });
    for (let i = 0; i < positions.count; i++) {
      const f = (i * 0.618034 + u * (0.45 + 0.019 * (i % 18))) % 1;
      const a = i * 2.39996 + spiral * t * 2;
      const h = 4 * f * (1 - f) * (1.4 + 4.9 * sin(i * 17) ** 2 + 2.91 * spiral);
      const r = (1.65 + 4.6 * f + 0.81 * cos(i)) * (1 - 0.54 * spiral);
      positions.setXYZ(i, x0 + r * sin(a), WATER_Y + h * foam, 356 + r * cos(a));
    }
    positions.needsUpdate = true;
    spray.material.opacity = foam * 0.91;
    const r = spiral * (0.5 + 2.07 * ease(u, 14, 17.8) * (1 - ease(u, 18, 21)));
    pearl.position.set(x0, y + 2.36, 356);
    shell.position.copy(pearl.position);
    vortex.position.copy(pearl.position);
    pearl.scale.setScalar(r * 0.64);
    shell.scale.setScalar(r * 1.12);
    vortex.rotation.y = -t * 2.68;
    vortex.scale.setScalar(0.53 + 0.53 * spiral);
    for (const mesh of strands) mesh.material.opacity = 0.66 * spiral;
  }
  return { root, update };
}

function swim(body: SerpentBody, v: SeaVisit) {
  const { u, x, z, dragon, leaving } = v;
  const lift = ease(u, 2, 7),
    coil = ease(u, 11, 18);
  const { root, bones } = body;
  root.rotation.y = PI / 2 + 0.16 * sin(u * 0.83) + (leaving ? PI : 0) + coil * PI;
  root.scale.setScalar((16 / 0.98) * dragon);
  root.position.set(x, WATER_Y - 9.9 + lift * 6.82 + coil * 3.79, z);
  for (let i = 0; i <= 9; i++) {
    const tail = i < 6;
    const roll = sin(u * 1.97 - i * 0.74);
    bones[i].rotation.set(
      tail ? 0.094 * roll : i === 6 ? -0.27 * lift : i === 7 ? -0.31 * lift : i === 8 ? -0.17 : 0.51 + 0.12 * roll,
      (tail ? 0.19 : 0.068) * roll + (tail ? 0.31 : -0.22) * coil,
      0.065 * cos(u * 1.64 + i),
    );
  }
  for (let k = 0; k < 4; k++) {
    const beat = 0.27 * sin(2.3 * u + k * PI);
    bones[10 + k].rotation.x = 0.35 + beat;
    bones[14 + k].rotation.x = -0.6 + 0.19 * beat;
    bones[18 + k].rotation.x = 0.32 - beat;
  }
  bones[22].rotation.x = 0.1 + 0.48 * ease(u, 5, 7) * (1 - ease(u, 9, 12)) + 0.048 * sin(u * 3);
}

function release(node: T.Object3D) {
  node.traverse((o) => {
    if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      for (const tex of new Set([m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.aoMap])) tex?.dispose();
      m.dispose();
    }
  });
  node.removeFromParent();
}

export function seaProcession() {
  const root = new T.Group();
  root.name = '覆海蛟龙 · 赴会';
  root.visible = false;
  let fx: ReturnType<typeof tide> | undefined,
    dragon: SerpentBody | undefined,
    king: ReturnType<typeof makeSeaKing> | undefined;
  let closed = false;
  const pending = [false, false],
    retry = [0, 0];
  function install(i: number, g: Pick<GLTF, 'scene' | 'animations'>) {
    if (closed) {
      release(g.scene);
      return;
    }
    if (i === 0) {
      dragon = buildSerpent(g.scene);
      dragon.root.visible = false;
      root.add(dragon.root);
    } else {
      king = makeSeaKing(g);
      king.root.visible = false;
      root.add(king.root);
    }
  }
  function request(i: number) {
    if (
      typeof document === 'undefined' ||
      closed ||
      pending[i] ||
      (i === 0 ? dragon : king) ||
      performance.now() < retry[i]
    )
      return;
    pending[i] = true;
    const file = seaFiles[i];
    const url = (globalThis as any).__royalPreview?.[file] ?? import.meta.env.BASE_URL + 'models/' + file + '.glb';
    armourLoader()
      .loadAsync(url)
      .then((g) => install(i, g))
      .catch(() => {
        retry[i] = performance.now() + 5000;
      })
      .finally(() => {
        pending[i] = false;
      });
  }
  function update(second: number, x: number, z: number) {
    root.visible = false;
    if (closed || Math.hypot(x - 498, z - 360) > 175) return;
    const v = seaVisit(second);
    if (!v && second < seaStart - 15) return;
    request(1);
    if (!v || v.arriving || v.leaving || second > 885) request(0);
    if (!v) return;
    root.visible = true;
    if (v.u < 36 && !fx) {
      fx = tide();
      root.add(fx.root);
    }
    if (fx) {
      fx.root.visible = v.u < 36;
      if (fx.root.visible) fx.update(v);
    }
    if (dragon) {
      dragon.root.visible = v.dragon > 0;
      if (dragon.root.visible) swim(dragon, v);
    }
    if (king) {
      king.root.visible = v.man > 0;
      if (king.root.visible) king.pose(v);
    }
  }
  return {
    root,
    install,
    update,
    activate() {
      closed = false;
    },
    dispose() {
      closed = true;
      if (king) release(king.root);
      if (dragon) release(dragon.root);
      if (fx) release(fx.root);
      king = dragon = fx = undefined;
    },
  };
}
