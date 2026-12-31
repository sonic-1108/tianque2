import * as T from 'three';
import type { GLTF } from 'three-stdlib';
import { Forge, series, type Pt } from './royalFigures';
import { V } from './landmarkBatch';
import { ease, seaLead, type SeaVisit } from '../game/seaVisit';
import { arena } from '../game/celestials';
import { choreography } from './duel';
const { sin, cos, PI } = Math;
const gold = '#d69943',
  pale = '#ffeaba',
  deep = '#07364b',
  jade = '#16837e',
  ice = '#8cf4df',
  sides = [-1, 1];

function dragonCrown() {
  const b = new Forge();
  b.loft(
    [
      [0.057, 0.064, 0.069],
      [0.07, 0.068, 0.071],
      [0.089, 0.064, 0.068],
      [0.113, 0.049, 0.053],
      [0.123, 0.025, 0.029],
    ],
    deep,
    44,
  );
  for (const y of [0.059, 0.069, 0.088])
    b.line(
      series(40, (v) => [0.066 * sin(2 * PI * v), y - 0.011 * cos(2 * PI * v), 0.071 * cos(2 * PI * v)]),
      0.003,
      gold,
    );
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const a = s * (0.055 + 0.015 * j);
      b.blade(
        [s * 0.007, 0.056, 0.071],
        [a, 0.073, 0.061],
        [a, 0.103 + 0.019 * j, 0.021],
        0.012,
        j === 1 ? jade : gold,
      );
    }
    // Paired antlers and two upward tines on each beam.
    b.line(
      [
        [s * 0.048, 0.064, 0.003],
        [s * 0.086, 0.097, -0.014],
        [s * 0.138, 0.139, -0.045],
        [s * 0.155, 0.207, -0.112],
        [s * 0.131, 0.246, -0.179],
      ],
      0.016,
      gold,
      0.025,
    );
    b.line(
      [
        [s * 0.096, 0.106, -0.024],
        [s * 0.094, 0.153, -0.023],
        [s * 0.059, 0.192, -0.044],
      ],
      0.009,
      pale,
      0.03,
    );
    b.line(
      [
        [s * 0.141, 0.151, -0.048],
        [s * 0.181, 0.185, -0.054],
        [s * 0.202, 0.225, -0.05],
      ],
      0.009,
      pale,
      0.045,
    );
    b.line(
      [
        [s * 0.055, 0.065, 0.018],
        [s * 0.074, 0.009, 0.012],
        [s * 0.086, -0.056, -0.01],
      ],
      0.0024,
      gold,
    );
    b.oval([s * 0.086, -0.063, -0.01], [0.007, 0.015, 0.008], ice);
    for (let j = 0; j < 4; j++) {
      const x = s * (0.057 + 0.003 * j);
      b.blade(
        [x, 0.023, -0.012],
        [x * 1.6, -0.044, -0.069],
        [x * 2.1, -0.112 - 0.008 * j, -0.126],
        0.007,
        j % 2 ? pale : ice,
      );
    }
  }
  b.blade([0, 0.061, 0.068], [0, 0.124, 0.078], [0, 0.175, 0.011], 0.026, gold);
  b.gem(0, 0.084, 0.082, 0.014, 0.028, ice);
  return b.piece('龙王 · 珊瑚金冠', 0.56);
}

function courtDress() {
  const b = new Forge();
  for (const s of sides) {
    // Stepped overlapping scales on a curved shoulder shell.
    for (let j = 0; j < 4; j++) {
      const panel = (u: number, v: number): Pt => {
        const a = (u - 0.5) * PI,
          r = 0.066 + 0.021 * j + 0.04 * v;
        return [
          s * (0.06 + r * cos(a)),
          0.069 + 0.03 * (1 - v) - j * 0.014 + 0.014 * cos(6 * a) * v,
          0.013 + r * 0.81 * sin(a),
        ];
      };
      b.sheet(30, 6, panel, j % 2 ? jade : deep);
      b.line(
        series(42, (u) => panel(u, 1)),
        0.003,
        gold,
      );
    }
    for (let j = 0; j < 6; j++) {
      const v = j / 5;
      b.blade(
        [s * 0.061, 0.075, 0.01],
        [s * (0.105 + 0.074 * v), 0.178 - 0.048 * v, -0.04],
        [s * (0.129 + 0.122 * v), 0.262 - 0.176 * v, -0.148],
        0.018,
        j % 2 ? deep : jade,
      );
      b.line(
        [
          [s * 0.061, 0.075, 0.022],
          [s * (0.11 + 0.076 * v), 0.162 - 0.042 * v, -0.029],
          [s * (0.129 + 0.122 * v), 0.262 - 0.176 * v, -0.148],
        ],
        0.0026,
        pale,
        0.2,
      );
    }
    for (let j = 0; j < 3; j++) {
      const at = (t: number): Pt => [
        s * (0.013 + t * 0.117),
        -0.074 + 0.139 * t - 0.022 * j + 0.022 * sin(PI * t),
        0.116 - 0.051 * t * t,
      ];
      b.line(series(17, at), 0.004, j === 1 ? jade : gold);
      for (let k = 0; k < 9; k++) b.oval(at(k / 9), [0.005, 0.006, 0.006], (k + j) % 3 ? gold : ice);
    }
  }
  b.gem(0, -0.091, 0.118, 0.026, 0.039, ice);
  // A layered mantle falls behind the legs. Its lower edge trails the walk.
  const cape = new Forge();
  const cloth = (u: number, v: number): Pt => [
    (u - 0.5) * (0.333 + 0.211 * v),
    0.071 - v * (0.664 + 0.048 * cos(u * 10 * PI)),
    -0.069 - 0.261 * v + 0.03 * sin(u * 10 * PI) * v,
  ];
  cape.sheet(56, 32, cloth, deep);
  for (const u of [0.006, 0.038, 0.962, 0.994])
    cape.line(
      series(28, (v) => cloth(u, v)),
      0.004,
      gold,
    );
  for (const v of [0.856, 0.913, 0.989])
    cape.line(
      series(104, (u) => cloth(u, v)),
      0.004,
      v > 0.9 ? gold : ice,
    );
  for (let j = 0; j < 13; j++) {
    const u = 0.5 + (j - 6) * 0.041;
    cape.blade(cloth(u, 0.133), cloth(u, 0.47), cloth(u, 0.741 - 0.021 * Math.abs(j - 6)), 0.009, j % 3 ? jade : gold);
  }
  return { armour: b.piece('沧海鳞甲', 0.47), cloak: cape.piece('玄青云氅', 0.12) };
}

export function makeSeaKing(g: Pick<GLTF, 'scene' | 'animations'>) {
  const root = new T.Group(),
    body = g.scene,
    bones: Record<string, T.Bone> = {};
  body.traverse((o) => {
    if (o instanceof T.Bone) bones[o.name.replace(/^mixamorig[:_]?/, '')] = o;
    if (o instanceof T.Mesh) {
      o.castShadow = true;
      o.frustumCulled = false;
      const mat = o.material as T.MeshStandardMaterial;
      mat.roughness = 0.62;
      mat.metalness = 0.09;
      mat.emissiveMap = mat.map;
      mat.emissive.set('#718e9a');
      mat.emissiveIntensity = 0.29;
    }
  });
  // Asset bind pose faces +X. Convert all accessory sockets to +Z once.
  body.rotation.y = -PI / 2;
  body.updateMatrixWorld(true);
  function socket(parent: T.Bone) {
    const node = new T.Group();
    node.quaternion.copy(parent.getWorldQuaternion(new T.Quaternion())).invert();
    node.scale.setScalar(1 / parent.getWorldScale(new T.Vector3()).x);
    parent.add(node);
    return node;
  }
  const head = socket(bones.Head),
    chest = socket(bones.Spine2),
    { armour, cloak } = courtDress();
  head.add(dragonCrown());
  chest.add(armour, cloak);
  const mixer = new T.AnimationMixer(body);
  const action = (name: string) => {
    const clip = g.animations.find((c) => c.name === name)!.clone();
    // Keep vertical weight transfer and hip sway, remove the clip's sideways origin.
    const hips = clip.tracks.find((t) => t.name.endsWith('Hips.position'))!;
    const initial = hips.values[2];
    for (let j = 2; j < hips.values.length; j += 3) hips.values[j] -= initial;
    return mixer.clipAction(clip).play();
  };
  const idle = action('idle'),
    walk = action('walk');
  const eyeAxis = V(0, 1, 0).applyQuaternion(head.quaternion),
    tiltAxis = V(1, 0, 0).applyQuaternion(head.quaternion);
  const q = new T.Quaternion(),
    foot = V(0, 0, 0),
    baseHead = bones.Head.quaternion.clone();
  root.add(body);
  root.name = '覆海龙王';
  function pose(v: SeaVisit) {
    const { x, y, z, t, speed, leaving, distance, yaw, man } = v;
    // Shorten the inbound stride as he slows for the procession.
    const cycle = leaving ? (64 - distance) / 6.4 : distance / 2.56;
    idle.time = (t + seaLead) % idle.getClip().duration;
    walk.time = (cycle % 1) * walk.getClip().duration;
    const weight = leaving ? speed : speed * 0.48;
    walk.setEffectiveWeight(weight);
    idle.setEffectiveWeight(1 - weight);
    bones.Head.quaternion.copy(baseHead);
    mixer.update(0);
    baseHead.copy(bones.Head.quaternion);
    let turn = 0.085 * sin(1.36 * t) + v.survey * (0.39 + 0.21 * sin(0.62 * t)),
      pitch = 0.027 * sin(1.82 * t);
    if (!v.arriving && !leaving) {
      const {
        actors: [sun],
        strike,
      } = choreography(t);
      const dx = arena.x + sun.px - x,
        dz = arena.z + sun.pz - z;
      turn = -Math.atan2(dz, dx);
      pitch = -Math.atan2(arena.y + sun.y + 3.7 - y - 3.75, Math.hypot(dx, dz)) + 0.095 * strike;
    }
    bones.Head.quaternion.multiply(q.setFromAxisAngle(eyeAxis, turn)).multiply(q.setFromAxisAngle(tiltAxis, pitch));
    cloak.rotation.x = 0.11 + 0.14 * speed + 0.045 * sin(t * 2.43);
    cloak.rotation.y = 0.099 * sin(t * 1.95);
    root.rotation.y = yaw;
    const scale = 4.38 * (0.24 + 0.76 * man);
    root.scale.setScalar(scale);
    root.position.set(x, y, z);
    // Track the lower of the heels and toes instead of anchoring at the pelvis.
    let floor = Infinity;
    for (const bone of [bones.LeftFoot, bones.RightFoot, bones.LeftToeBase, bones.RightToeBase]) {
      bone.getWorldPosition(foot);
      floor = Math.min(floor, foot.y - scale * (bone.name.includes('Toe') ? 0.036 : 0.054));
    }
    root.position.y += y - floor + 2.28 * (1 - man);
  }
  return { root, pose };
}
