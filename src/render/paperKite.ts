import * as T from 'three';
import { reel, kiteGoal, type KiteFlight } from '../game/skytrail';
import { Batch, V } from './landmarkBatch';

const { sin, cos } = Math;
// A folded paper swallow, its bamboo spine and trailing silk streamers.
export function paperKite() {
  const root = new T.Group(),
    frame = new Batch();
  const { x, y, z } = reel;
  for (const s of [-1, 1]) frame.block(x + s * 0.58, y + 0.63, z, 0.14, 1.34, 0.18, '#693424');
  frame.rod(V(x - 0.92, y + 1, z), V(x + 0.92, y + 1, z), 0.09, '#b17642');
  frame.rod(V(x - 0.4, y + 1, z), V(x + 0.4, y + 1, z), 0.32, '#d9c292');
  for (const d of [-0.43, 0.43]) frame.rod(V(x + d - 0.04, y + 1, z), V(x + d + 0.04, y + 1, z), 0.45, '#90432d');
  const stand = new T.Mesh(frame.bake(), new T.MeshStandardMaterial({ vertexColors: true }));
  stand.name = 'skytrail-reel';
  root.add(stand);
  const xyz: number[] = [],
    rgb: number[] = [];
  function paper(a: number[], b: number[], c: number[], color: string) {
    const tone = new T.Color(color);
    xyz.push(...a, ...b, ...c);
    for (let j = 0; j < 3; j++) rgb.push(tone.r, tone.g, tone.b);
  }
  for (const s of [-1, 1]) {
    const beak = [0, 1.53, 0.03],
      tip = [s * 2.65, 1.1, -0.39],
      hip = [s * 1.35, -0.26, -0.15],
      tail = [s * 1.24, -1.92, -0.27],
      chest = [0, 0.3, 0.38],
      end = [0, -0.87, 0.13],
      shoulder = [s * 0.62, 0.73, 0.06];
    paper(chest, beak, shoulder, '#eb4935');
    paper(chest, shoulder, hip, '#f1b741');
    paper(shoulder, tip, hip, '#163a43');
    paper(chest, hip, end, '#fff1c7');
    paper(end, hip, tail, '#ed6934');
    paper(chest, end, [s * 0.38, -0.42, 0.27], '#154955');
    paper([s * 0.14, 1.03, 0.21], [s * 0.34, 0.94, 0.17], [s * 0.22, 0.83, 0.21], '#231721');
    paper([s * 0.91, 0.66, 0.05], [s * 2.22, 0.95, -0.26], [s * 1.23, 0.34, -0.012], '#f4cc76');
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  g.computeVertexNormals();
  const bird = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
  bird.name = 'skytrail-swallow';
  root.add(bird);
  const lineGeo = new T.BufferGeometry(),
    attr = new T.Float32BufferAttribute(new Float32Array(33 * 3), 3).setUsage(T.DynamicDrawUsage);
  lineGeo.setAttribute('position', attr);
  const string = new T.Line(lineGeo, new T.LineBasicMaterial({ color: '#ffdfa1', transparent: true, opacity: 0.8 }));
  string.frustumCulled = false;
  root.add(string);
  const tails = [-1, 1].map((s) => {
    const g = new T.PlaneGeometry(1, 1, 1, 24);
    const stream = new T.Mesh(g, new T.MeshBasicMaterial({ color: s > 0 ? '#f24a28' : '#f6c341', side: T.DoubleSide }));
    stream.frustumCulled = false;
    bird.add(stream);
    return stream;
  });
  function update(t: number, k: KiteFlight | null, won: boolean) {
    const progress = k ? k.steady / kiteGoal : won ? 1 : 0;
    const d = k || won ? 7 + 21 * progress : 2.7;
    const tension = k?.tension ?? 0.5;
    bird.position.set(x - d * 0.43 + sin(t * 0.77) * d * 0.15, y + 2.2 + d * (0.36 + tension * 0.48), z - d);
    bird.scale.setScalar(k || won ? 1 : 0.46);
    bird.rotation.set(-0.35 + 0.14 * sin(t * 2.3), 0.37 + 0.27 * sin(t), 0.21 * sin(t * 1.55));
    for (let i = 0; i < 33; i++) {
      const u = i / 32;
      attr.setXYZ(
        i,
        x + u * (bird.position.x - x),
        y + 1 + u * (bird.position.y - y - 1) - 4 * u * (1 - u) * (0.08 * d * (1 - tension)),
        z - u * d,
      );
    }
    attr.needsUpdate = true;
    tails.forEach((mesh, j) => {
      const a = mesh.geometry.attributes.position,
        s = j ? 1 : -1;
      for (let i = 0; i <= 24; i++) {
        const u = i / 24,
          dx = s * (1.24 + 0.82 * u) + 0.45 * u * sin(10 * u - t * 4);
        for (let k = 0; k < 2; k++)
          a.setXYZ(
            2 * i + k,
            dx + (k - 0.5) * (0.18 - 0.11 * u),
            -1.91 - u * 3.2,
            -0.27 - u * 1.7 + u * 0.63 * cos(11 * u - 4.6 * t),
          );
      }
      a.needsUpdate = true;
    });
  }
  return { root, update };
}
