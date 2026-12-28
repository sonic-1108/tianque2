import * as T from 'three';
import { design, portraitMesh } from './sculpt';

function frame(obj: T.Object3D) {
  obj.updateMatrixWorld(true);
  const bones: Record<string, T.Bone> = {};
  let body: T.SkinnedMesh | undefined;
  obj.traverse((o) => {
    if (o instanceof T.Bone)
      bones[
        o.name
          .toLowerCase()
          .replace(/^mixamorig[:_]?/, '')
          .replace(/[^a-z0-9]/g, '')
      ] = o;
    if (o instanceof T.SkinnedMesh && !body) body = o;
  });
  const { head, hips, leftarm, rightarm } = bones;
  if (!head || !hips || !leftarm || !rightarm || !body) return;
  const at = (b: T.Bone) => b.getWorldPosition(new T.Vector3());
  const centre = at(head),
    left = at(leftarm).sub(at(rightarm)).normalize();
  const front = left
    .clone()
    .cross(centre.clone().sub(at(hips)))
    .normalize();
  const up = front.clone().cross(left).normalize();
  const basis = new T.Matrix4().makeBasis(left, up, front).setPosition(centre);
  return { head, chest: bones.spine2 ?? bones.neck ?? head, basis, mesh: body as T.SkinnedMesh };
}

// Trim the old head once for each decoded LOD, before the geometry is shared.
// Dummy animation-only files and rigs without landmarks retain their original geometry.
export function tailor(obj: T.Object3D, file: string, scale: number) {
  if (!design(file)) return;
  const f = frame(obj);
  if (!f) return;
  const { mesh, basis } = f,
    geo = mesh.geometry,
    idx = geo.index;
  if (!idx || geo.userData.tailored) return;
  const transform = basis.clone().invert().multiply(mesh.matrixWorld);
  const hood = file === 'wanderer-piqiu.glb';
  const remove = new Uint8Array(geo.attributes.position.count);
  const v = new T.Vector3(),
    indices: number[] = [];
  for (let i = 0; i < remove.length; i++) {
    mesh.getVertexPosition(i, v).applyMatrix4(transform).multiplyScalar(scale);
    // The fox hood, brim and fur lapels share a single skin with the face.
    // Keep the original hood silhouette in every tier, inset the new brow
    // just beneath the sloping brim, and leave the jaw free to move.
    if (hood) {
      const side = Math.abs(v.x);
      if (v.y < 0.044 - side * 0.24 && v.y > -0.103 && side < 0.081 && v.z > 0.032) remove[i] = 1;
      continue;
    }
    const x = Math.abs(v.x);
    const veteran = file === 'npc-elder.glb';
    const cuirass = file === 'hero-qiangwang.glb' || file === 'hero-yushou.glb' || file === 'npc-smith.glb';
    const beard = veteran && v.y > -0.254 && x < 0.071 && v.z > 0.1;
    // Keep the outer shoulders, raised pauldrons and fur. At the edge of the
    // neckline taper the cut into the lapel to avoid an exposed straight seam.
    const rim = Math.max(x, Math.abs(v.z - 0.016) * 0.77);
    const depth = T.MathUtils.smoothstep(rim, 0.061, 0.144);
    const cut = -0.105 + depth * (cuirass || veteran ? 0.109 : 0.055);
    if (beard || v.y > cut) remove[i] = 1;
  }
  for (let j = 0; j < idx.count; j += 3) {
    const a = idx.getX(j),
      b = idx.getX(j + 1),
      c = idx.getX(j + 2);
    if (!remove[a] && !remove[b] && !remove[c]) indices.push(a, b, c);
  }
  if (indices.length > idx.count * 0.25 && indices.length < idx.count) {
    geo.setIndex(indices);
    geo.userData.tailored = true;
  }
}
export function fitPortrait(obj: T.Object3D, file: string, scale: number, close = true) {
  const d = design(file);
  if (!d) return;
  const f = frame(obj);
  if (!f?.mesh.geometry.userData.tailored) return;
  const { head, chest, basis } = f;
  const portrait = new T.Group();
  portrait.matrixAutoUpdate = false;
  portrait.matrix
    .copy(head.matrixWorld)
    .invert()
    .multiply(basis)
    .scale(new T.Vector3().setScalar(0.001 / scale));
  head.add(portrait);
  obj.userData.portrait = portrait;
  const collar = new T.Group();
  collar.matrixAutoUpdate = false;
  collar.matrix
    .copy(chest.matrixWorld)
    .invert()
    .multiply(basis)
    .scale(new T.Vector3().setScalar(0.001 / scale));
  chest.add(collar);
  // Close portraits use separate surfaces and finishes, the crowd gets three draws.
  // Keep whichever pair was created, so orbiting near the threshold never rebuilds it.
  const levels: { face: T.Group; mantle: T.Group }[] = [];
  let active = -1;
  const phase = (obj.id * 0.618) % 4.45;
  const detail = (distance: number, time = 0) => {
    if (active === 1) {
      const eyes = levels[1].face.userData.features as T.Mesh;
      const t = (time + phase) % 4.45;
      eyes.morphTargetInfluences![0] = Math.exp(-(((t - 1.8) / 0.054) ** 2));
      levels[1].face.userData.cornea.morphTargetInfluences[0] = eyes.morphTargetInfluences![0];
    }
    const index = distance < (active === 1 ? 13 : 9) ? 1 : 0;
    if (active === index) return;
    if (active !== -1) {
      levels[active].face.visible = false;
      levels[active].mantle.visible = false;
    }
    if (!levels[index]) {
      const face = portraitMesh(d, false, !index),
        mantle = portraitMesh(d, true, !index);
      const high = file === 'wanderer-huqi.glb' || file === 'hero-yushou.glb';
      const drop = high ? 36 : file === 'wanderer_m.glb' ? 26 : 18;
      face.position.set(0, -drop, 8);
      mantle.position.y = -drop;
      if (file === 'wanderer-piqiu.glb') {
        face.position.set(0, -54, 46);
        mantle.position.set(0, -49, 23);
        face.scale.setScalar(1.055);
      } else if (file === 'npc-elder.glb') {
        mantle.scale.set(1.4, 1.57, 1.54);
        mantle.position.set(0, -21, 16);
      } else if (file === 'hero-qiangwang.glb') {
        mantle.position.set(0, -28, -14);
        mantle.scale.set(0.88, 0.94, 0.69);
      } else if (file === 'hero-yushou.glb') {
        mantle.position.z = -13;
        mantle.scale.set(0.88, 1, 0.75);
      } else if (file === 'npc-smith.glb') {
        mantle.scale.set(0.92, 1.08, 0.76);
      }
      // The camera follows the eyes rather than the end of the hair bone.
      portrait.userData.focus = new T.Vector3(0, 52, 22).multiply(face.scale).add(face.position);
      portrait.add(face);
      collar.add(mantle);
      levels[index] = { face, mantle };
    }
    levels[index].face.visible = levels[index].mantle.visible = true;
    active = index;
  };
  detail(close ? 0 : 40);
  obj.userData.portraitDetail = detail;
}
