import assert from 'node:assert/strict';
import { Mesh, Vector3 } from 'three';
import { coast } from '../../src/game/tideData';
import { tideCoast } from '../../src/render/tideCoast';

const model = tideCoast();
for (const [i, site] of model.sites.entries()) {
  const { x, z, name } = coast[i];
  function count(distance: number) {
    site.update(0, x + distance, z, i * 4 + 1, 1);
    let triangles = 0;
    site.root.traverseVisible((o) => {
      if (o instanceof Mesh) {
        const g = o.geometry;
        triangles += Math.min(g.drawRange.count, g.index?.count ?? g.attributes.position.count) / 3;
      }
    });
    return triangles;
  }
  const near = count(10),
    far = count(110);
  console.log(name, '三角面 近 / 远', near, far);
  assert(near > far && far > 0);
  assert.equal(count(180), 0);
  assert.equal(count(62), near);
  site.root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    for (const attr of Object.values(o.geometry.attributes)) {
      assert((attr as any).array.every(Number.isFinite));
    }
    if (o.material.map) assert(o.geometry.attributes.uv);
  });
}
const body = model.root.getObjectByName('绛绡灯鳐') as Mesh;
let tip = 0;
for (let i = 0; i < body.geometry.attributes.position.count; i++) {
  const pos = body.geometry.attributes.position;
  if (pos.getX(i) > pos.getX(tip)) tip = i;
}
const heights = [];
const { x, z } = coast[0];
for (let frame = 0; frame < 160; frame++) {
  const t = frame * 0.13;
  model.sites[0].update(t, x, z, 1, 0);
  const front = new Vector3(0, 0, 1).applyQuaternion(body.parent!.quaternion);
  const tangent = new Vector3(
    8 * 0.32 * Math.cos(0.32 * t),
    -1.42 * 0.58 * Math.sin(0.58 * t),
    -6 * 0.32 * Math.sin(0.32 * t),
  ).normalize();
  assert(front.dot(tangent) > 0.94);
  heights.push(body.getVertexPosition(tip, new Vector3()).y);
}
assert(Math.max(...heights) - Math.min(...heights) > 5);
model.dispose();
