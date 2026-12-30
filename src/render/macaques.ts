import * as T from 'three';
import { caveX } from '../game/waterCave';
import { groundHeight } from '../game/world';
import { Batch, V } from './landmarkBatch';
import { landDetail } from './landDetail';

const { sin, cos } = Math;
const fur = '#bd632b',
  mane = '#eea54b',
  cream = '#ffe5ac',
  paw = '#754031',
  umber = '#54271d';
type Mood = 'peach' | 'wave' | 'doze' | 'scratch' | 'watch';
type Monkey = [
  name: string,
  u: number,
  z: number,
  size: number,
  yaw: number,
  coat: string,
  tie: string,
  mood: Mood,
  ledge?: number,
];
export const troop: Monkey[] = [
  ['桃核', 3.02, 247.7, 1.07, 3.38, '#fff4eb', '#d63426', 'peach'],
  ['小满', 4.49, 247.83, 0.83, 3.56, '#ffddc8', '#209e95', 'wave'],
  ['耳朵', -4.9, 251.2, 0.96, 2.22, '#e6bfa6', '#f9b531', 'scratch'],
  ['石哨', 5.1, 259.5, 1.16, 4.1, '#ffc890', '#347997', 'watch'],
  ['阿团', -4.4, 263.3, 0.93, 2.24, '#ffe6ba', '#b73730', 'doze'],
  ['枣儿', -5.43, 263.5, 0.76, 2.9, '#ffdfc8', '#527a50', 'peach'],
  ['栗子', 11.7, 273.8, 0.84, 4.5, '#f6bc91', '#418968', 'scratch', 1.28],
  ['白眉', -12.4, 281.4, 1.18, 1.73, '#cdd3df', '#244e7b', 'watch', 1.28],
  ['阿七', 7.4, 289.8, 0.9, 0.41, '#ffd7ab', '#c43228', 'wave', 1.28],
  ['石榴', 6.35, 290.55, 0.78, 1, '#ffe6c1', '#dd7227', 'peach', 1.28],
  ['懒懒', -5.9, 290.9, 1.04, -0.7, '#ffc8a5', '#7c64ad', 'doze', 1.28],
];
const sphere = new T.SphereGeometry(1, 26, 18),
  small = new T.SphereGeometry(1, 12, 8),
  up = V(0, 1, 0);
type Pt = [number, number, number];
function oval(b: Batch, p: Pt, size: Pt, c: string, angle = 0) {
  b.put(
    Math.max(...size) > 0.145 ? sphere : small,
    V(...p),
    V(...size),
    c,
    new T.Quaternion().setFromAxisAngle(V(0, 0, 1), angle),
  );
}
function stroke(b: Batch, pts: Pt[], r: number, c: string, taper = 0.18, steps = 8) {
  const path = new T.CatmullRomCurve3(pts.map((p) => V(...p))),
    g = new T.TubeGeometry(path, steps, r, 8),
    a = g.attributes.position;
  for (let i = 0; i <= steps; i++) {
    const center = path.getPointAt(i / steps);
    for (let j = 0; j <= 8; j++) {
      const k = i * 9 + j,
        v = V(0, 0, 0)
          .fromBufferAttribute(a, k)
          .lerp(center, (1 - taper) * (i / steps) ** 1.6);
      a.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  b.put(g, V(0, 0, 0), V(1, 1, 1), c);
}
function portrait() {
  const head = new Batch(),
    eyes = new Batch(),
    lids = new Batch(),
    brows = new Batch(),
    crest = new Batch(),
    beard = new Batch();
  oval(head, [0, 0, 0], [0.316, 0.301, 0.276], fur);
  oval(head, [0, -0.098, 0.09], [0.27, 0.198, 0.211], cream);
  for (const s of [-1, 1]) {
    oval(head, [0.32 * s, 0.002, -0.036], [0.121, 0.137, 0.075], mane, -0.26 * s);
    oval(head, [0.33 * s, 0.002, 0.002], [0.096, 0.108, 0.058], '#a44c37', -0.26 * s);
    oval(head, [0.332 * s, -0.01, 0.021], [0.075, 0.079, 0.052], '#ffb089', -0.3 * s);
    stroke(
      head,
      [
        [0.316 * s, -0.057, 0.075],
        [0.356 * s, -0.018, 0.078],
        [0.33 * s, 0.04, 0.072],
      ],
      0.013,
      '#b76547',
    );
    for (let i = 0; i < 8; i++) {
      const y = 0.086 - i * 0.032,
        x = 0.239 + 0.028 * sin(i * 0.55);
      stroke(
        head,
        [
          [s * x, y, 0.109],
          [s * (x + 0.044), y - 0.065, 0.096],
          [s * (x + 0.093), y - 0.092, -0.025],
        ],
        0.049,
        i < 2 ? mane : i % 2 ? cream : '#f5c581',
        0.03,
        6,
      );
    }
    oval(head, [0.107 * s, 0.013, 0.192], [0.153, 0.18, 0.114], cream, -0.32 * s);
    oval(head, [0.098 * s, 0.004, 0.21], [0.139, 0.158, 0.106], '#ffc98e', -0.37 * s);
    oval(head, [0.178 * s, -0.077, 0.252], [0.051, 0.022, 0.017], '#ee9264', 0.17 * s);
    stroke(
      brows,
      [
        [0.056 * s, 0.124, 0.296],
        [0.12 * s, 0.146, 0.275],
        [0.19 * s, 0.112, 0.24],
      ],
      0.013,
      '#ffffff',
      0.3,
    );
    for (let k = 0; k < 4; k++)
      stroke(
        beard,
        [
          [0.055 * s * k, -0.191, 0.226],
          [0.051 * s * k, -0.265, 0.19],
          [0.038 * s * k, -0.39 + 0.032 * k, 0.178],
        ],
        0.045,
        cream,
        0.05,
      );

    // The lid, iris and catchlights share a pivot.
    const x = 0.111 * s;
    stroke(
      lids,
      [
        [0.05 * s, 0.002, 0.318],
        [x, -0.012, 0.318],
        [0.169 * s, 0.006, 0.292],
      ],
      0.009,
      umber,
      0.6,
    );
    oval(eyes, [x, 0, 0.294], [0.065, 0.075, 0.031], umber);
    oval(eyes, [x, -0.003, 0.301], [0.06, 0.067, 0.031], '#301d1a');
    oval(eyes, [x, -0.016, 0.31], [0.049, 0.05, 0.027], '#9f5520');
    oval(eyes, [x, 0.003, 0.319], [0.042, 0.053, 0.024], '#170f14');
    oval(eyes, [x - 0.017, 0.027, 0.341], [0.016, 0.018, 0.007], '#ffffef');
    oval(eyes, [x + 0.022, -0.027, 0.341], [0.007, 0.007, 0.004], '#fff4c7');
  }
  oval(head, [0, -0.12, 0.255], [0.145, 0.101, 0.096], '#ffe4b3');
  oval(head, [0, -0.067, 0.337], [0.056, 0.032, 0.031], '#a25037');
  for (const s of [-1, 1]) oval(head, [s * 0.022, -0.073, 0.364], [0.012, 0.007, 0.006], umber, s * 0.3);
  stroke(
    head,
    [
      [-0.068, -0.132, 0.338],
      [-0.015, -0.151, 0.347],
      [0.042, -0.145, 0.344],
      [0.078, -0.121, 0.336],
    ],
    0.007,
    umber,
    0.38,
  );
  for (let k = -4; k <= 4; k++) {
    const x = k * 0.039,
      y = 0.26 - 0.005 * k * k;
    stroke(
      crest,
      [
        [x, y - 0.065, 0.115],
        [x + 0.017, y + 0.036, 0.075],
        [x + 0.065, y + 0.101 - 0.018 * cos(k), -0.036],
      ],
      0.047,
      k % 2 ? mane : '#d88132',
      0.03,
    );
  }
  return { head, eyes, lids, brows, crest, beard };
}
function anatomy() {
  const body = new Batch(),
    tail = new Batch(),
    sash = new Batch(),
    fruit = new Batch();
  oval(body, [0, 0.4, -0.035], [0.24, 0.371, 0.216], fur);
  oval(body, [0, 0.401, 0.072], [0.19, 0.265, 0.158], cream);
  for (const s of [-1, 1]) {
    oval(body, [s * 0.18, 0.208, 0.093], [0.132, 0.208, 0.19], fur, -s * 0.46);
    oval(body, [s * 0.227, 0.17, 0.207], [0.103, 0.153, 0.094], mane, -s * 0.42);
    oval(body, [s * 0.197, 0.066, 0.27], [0.108, 0.064, 0.135], paw, s * 0.15);
    for (let i = 0; i < 4; i++)
      oval(body, [s * (0.136 + i * 0.04), 0.046, 0.373 - 0.007 * i], [0.026, 0.029, 0.066 - 0.006 * i], '#b56844');
  }
  sash.put(
    new T.TorusGeometry(0.205, 0.04, 10, 36),
    V(0, 0.678, 0.004),
    V(1, 0.95, 1),
    '#ffffff',
    new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 1.43),
  );
  oval(sash, [0.148, 0.634, 0.17], [0.064, 0.058, 0.052], '#ffffff');
  stroke(
    sash,
    [
      [0.143, 0.64, 0.17],
      [0.198, 0.559, 0.155],
      [0.179, 0.476, 0.18],
    ],
    0.042,
    '#ffffff',
    0.26,
  );
  oval(body, [0.133, 0.582, 0.211], [0.039, 0.042, 0.034], '#ffbf38');
  stroke(
    tail,
    [
      [0, 0, 0],
      [-0.18, 0.002, -0.29],
      [-0.51, 0.048, -0.467],
      [-0.7, 0.226, -0.45],
      [-0.686, 0.463, -0.395],
      [-0.526, 0.494, -0.375],
      [-0.475, 0.369, -0.421],
    ],
    0.063,
    mane,
    0.56,
    36,
  );
  oval(tail, [-0.475, 0.37, -0.421], [0.037, 0.044, 0.038], cream);
  for (const s of [-1, 1])
    oval(fruit, [0.032 * s, 0, 0], [0.091, 0.107, 0.106], s === 1 ? '#fc745c' : '#ffa268', 0.25 * s);
  oval(fruit, [-0.03, 0.099, 0], [0.015, 0.034, 0.015], umber);
  oval(fruit, [-0.072, 0.113, 0], [0.062, 0.023, 0.036], '#5c992f', -0.42);
  const upper = new Batch(),
    lower = new Batch(),
    hand = new Batch();
  oval(upper, [0, 0.116, 0], [0.081, 0.185, 0.081], fur);
  oval(lower, [0, 0.12, 0], [0.068, 0.169, 0.069], mane);
  oval(lower, [0, 0.209, 0], [0.059, 0.077, 0.059], paw);
  oval(hand, [0, 0.012, 0], [0.066, 0.077, 0.055], paw);
  for (let i = -1.5; i <= 1.5; i++)
    stroke(
      hand,
      [
        [0.026 * i, 0.042, 0],
        [0.026 * i, 0.081, 0.019],
        [0.023 * i, 0.095, 0.049],
      ],
      0.016,
      '#efaa79',
      0.68,
      5,
    );
  oval(hand, [0.047, 0.046, 0.046], [0.021, 0.041, 0.026], '#efaa79', -0.48);
  return { body, tail, sash, fruit, upper, lower, hand };
}
// Solve the elbow on the intersection of the upper-arm and forearm spheres.
const arm = 0.245,
  fore = 0.25;
export function elbowAt(shoulder: T.Vector3, wrist: T.Vector3, s: number) {
  const axis = wrist.clone().sub(shoulder);
  const d = T.MathUtils.clamp(axis.length(), 0.102, arm + fore - 0.002);
  axis.normalize();
  wrist.copy(shoulder).addScaledVector(axis, d);
  const bend = V(s * 0.76, -1, -0.38);
  bend.addScaledVector(axis, -bend.dot(axis)).normalize();
  const along = (arm * arm - fore * fore + d * d) / (2 * d);
  return shoulder
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(bend, Math.sqrt(arm * arm - along * along));
}
export function macaques() {
  const root = new T.Group(),
    rocks = new Batch();
  const ledgeStone = new T.CylinderGeometry(0.76, 0.94, 1, 11);
  for (const [, u, z, , , , , , ledge] of troop) {
    if (ledge === undefined) continue;
    const h = ledge - groundHeight(caveX + u, z) + 0.85;
    rocks.put(ledgeStone, V(caveX + u, ledge - h / 2, z), V(1, h, 0.91), '#485b61');
    rocks.put(ledgeStone, V(caveX + u, ledge - 0.025, z), V(0.944, 0.049, 0.86), '#73877a');
  }
  root.add(new T.Mesh(rocks.bake(), new T.MeshStandardMaterial({ vertexColors: true })));
  const parts = { ...portrait(), ...anatomy() };
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
  coat.onBeforeCompile = (sh) => {
    sh.uniforms.pelt = { value: landDetail() };
    sh.vertexShader =
      'varying vec3 localFur;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalFur=position;');
    sh.fragmentShader =
      'uniform sampler2D pelt; varying vec3 localFur;\n' +
      sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
 #include <emissivemap_fragment>
 vec2 strand=vec2(localFur.x+localFur.z*.64+.12*sin(localFur.y*13.),localFur.y)*vec2(7.,.8);
 float soft=texture2D(pelt,strand).a;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float key=.36+.59*max(0.,dot(wn,vec3(.32,.9,-.29)));
 totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.89,.78)*(key+.18*soft+.35*edge);
 `,
      );
  };
  type Part = keyof typeof parts;
  const meshes = {} as Record<Part, T.InstancedMesh>;
  for (const key of Object.keys(parts) as Part[]) {
    const mesh = (meshes[key] = new T.InstancedMesh(parts[key].bake(), coat, troop.length * 2));
    mesh.name = 'macaque-' + key;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere = new T.Sphere(V(caveX, 2, 269), 34);
    root.add(mesh);
  }
  const all = Object.values(meshes);
  const contact = new T.InstancedMesh(
    new T.PlaneGeometry(1.18, 0.94),
    new T.MeshBasicMaterial({ color: 0x311b19, transparent: true, opacity: 0.52, depthWrite: false }),
    troop.length,
  );
  contact.material.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'varying vec2 footUV;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfootUV=uv;');
    sh.fragmentShader =
      'varying vec2 footUV;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        'diffuseColor.a*=1.-smoothstep(.12,.5,length(footUV-.5));',
      );
  };
  contact.boundingSphere = meshes.head.boundingSphere;
  contact.renderOrder = 1;
  root.add(contact);
  const frustum = new T.Frustum(),
    projection = new T.Matrix4();
  const base = new T.Matrix4(),
    local = new T.Matrix4(),
    q = new T.Quaternion(),
    m = new T.Matrix4(),
    one = V(1, 1, 1),
    color = new T.Color();
  const put = (key: Part, parent: T.Matrix4, p: T.Vector3, rot: T.Quaternion, tint: string, scale = one) => {
    const mesh = meshes[key],
      k = mesh.count++;
    m.multiplyMatrices(parent, local.compose(p, rot, scale));
    mesh.setMatrixAt(k, m);
    mesh.setColorAt(k, color.set(tint));
  };
  const face = new T.Matrix4();
  // Batch each body part, but reject whole animals first so hidden faces don't cost a draw.
  // Include the waving hand and the curled tail in each conservative bound.
  const bounds = troop.map(([, u, cz, size, , , , , ledge]) => {
    const cx = caveX + u;
    const y = ledge === undefined ? groundHeight(cx, cz) + 0.043 : ledge + 0.005;
    return new T.Sphere(V(cx, y + 0.6 * size, cz), 1.35 * size);
  });
  function update(t: number, x: number, z: number, camera?: T.Camera) {
    root.visible = Math.abs(x - caveX) < 55 && z > 199 && z < 343;
    if (!root.visible) return;
    if (camera) {
      camera.updateWorldMatrix(true, false);
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    for (const mesh of all) mesh.count = 0;
    contact.count = 0;
    troop.forEach(([, u, cz, size, yaw, coat, tie, mood], i) => {
      const cx = caveX + u,
        d = Math.hypot(cx - x, cz - z);
      if (d > 24 || (camera && !frustum.intersectsSphere(bounds[i]))) return;
      const a = t * (0.84 + 0.047 * i) + i * 2.71,
        nap = mood === 'doze',
        snack = mood === 'peach';
      const turn = Math.atan2(x - cx, z - cz) - yaw,
        look = Math.atan2(sin(turn), cos(turn));
      const follow = (1 - T.MathUtils.smoothstep(d, 2, 6)) * (1 - T.MathUtils.smoothstep(Math.abs(look), 1.3, 2.4));
      const yawHead = nap ? 0.16 : 0.34 * sin(0.91 * a) * (1 - follow) + T.MathUtils.clamp(look, -0.83, 0.83) * follow;
      const bite = snack ? Math.max(0, sin(a * 2.25)) ** 3 : 0;
      const y = bounds[i].center.y - 0.6 * size;
      base.compose(V(cx, y, cz), q.setFromAxisAngle(up, yaw), V(size, size, size));
      contact.setMatrixAt(contact.count++, m.multiplyMatrices(base, local.makeRotationX(-Math.PI / 2)));
      put('body', base, V(0, 0, 0), q.identity(), coat);
      put('sash', base, V(0, 0, 0), q.identity(), tie);
      put(
        'tail',
        base,
        V(0, 0.133, -0.134),
        q.setFromEuler(
          new T.Euler(0.109 * sin(a * 1.55), 0.28 * sin(1.13 * a) + (i === 0 ? -2.44 : i === 4 ? -0.58 : 0), 0),
        ),
        coat,
      );
      const pitch = nap ? 0.47 + 0.05 * sin(a) : 0.042 * sin(2.4 * a) + bite * 0.185 - 0.19 * follow * (1 - bite);
      const rise = 0.909 + 0.013 * sin(2.61 * a) - (nap ? 0.086 : 0);
      face.multiplyMatrices(
        base,
        local.compose(
          V(0, rise, 0.045 + (nap ? 0.073 : 0)),
          q.setFromEuler(new T.Euler(pitch, yawHead * (1 - 0.8 * bite), nap ? 0.21 : 0.085 * sin(a), 'YXZ')),
          one,
        ),
      );
      put('head', face, V(0, 0, 0), q.identity(), coat);
      const tuft = size < 0.9 ? 0.75 : nap ? 0.84 : 1;
      put('crest', face, V(0, 0.226 * (1 - tuft), 0), q.setFromAxisAngle(up, 0.33 * cos(i * 3)), coat, V(1, tuft, 1));
      if (mood === 'watch') put('beard', face, V(0, 0, 0), q.identity(), i === 7 ? '#fffee5' : '#ebbea1');
      put('brows', face, V(0, nap ? -0.024 : 0, 0), q.identity(), i === 7 ? '#fff4c1' : nap ? '#8b492b' : '#6b321e');
      const blink = nap ? 0.053 : 0.054 + 0.946 * T.MathUtils.smoothstep(Math.abs(sin(a * 1.03)), 0, 0.104);
      if (blink < 0.12) put('lids', face, V(0, 0.007, 0), q.identity(), coat);
      else put('eyes', face, V(0, 0.007, 0), q.identity(), '#ffffff', V(1, blink, 1));
      const peach = V(0.018 * sin(a), 0.473 + 0.203 * bite, 0.38 + 0.061 * bite);
      if (snack) put('fruit', base, peach, q.identity(), '#ffffff');
      for (const s of [-1, 1]) {
        const shoulder = V(0.178 * s, 0.593, 0.004);
        let wrist = V(0.291 * s, 0.307, 0.289);
        if (snack) wrist = peach.clone().add(V(s * 0.113, -0.046, 0));
        else if (s === 1 && mood === 'wave') {
          // Raise from the lap in an outward arc when a visitor approaches.
          const greet = (1 - T.MathUtils.smoothstep(d, 3, 7)) * (1 - T.MathUtils.smoothstep(Math.abs(look), 1.5, 2.4));
          const lift = greet * (0.85 + 0.15 * sin(a * 1.36));
          wrist.lerp(V(0.46 + 0.064 * sin(a * 6), 0.916 + 0.028 * cos(a * 6), 0.118), lift);
          wrist.x += 0.125 * sin(Math.PI * lift);
        } else if (s === 1 && mood === 'scratch') wrist = V(0.394, 0.832 + 0.037 * cos(a * 9), 0.04);
        else if (nap) wrist = V(0.089 * s, 0.32, 0.265);
        else if (mood === 'watch') wrist = V(0.139 * s, 0.425, 0.305);
        const elbow = elbowAt(shoulder, wrist, s);
        const rotate = (a: T.Vector3, b: T.Vector3) => q.setFromUnitVectors(up, b.clone().sub(a).normalize());
        put('upper', base, shoulder, rotate(shoulder, elbow), coat);
        put('lower', base, elbow, rotate(elbow, wrist), coat);
        const aim = snack ? peach.clone().sub(wrist) : wrist.clone().sub(elbow);
        const right = V(1, 0, 0);
        aim.normalize();
        const palm = right.clone().cross(aim).normalize();
        q.setFromRotationMatrix(local.makeBasis(aim.clone().cross(palm), aim, palm));
        put('hand', base, wrist, q, coat);
      }
    });
    if (!contact.count) return;
    contact.instanceMatrix.needsUpdate = true;
    for (const mesh of all) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  return { root, update };
}
