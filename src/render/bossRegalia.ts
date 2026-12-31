import * as T from 'three';
import { Forge, series, type Pt } from './royalFigures';
const { sin, cos, PI } = Math,
  gold = '#eda949',
  bright = '#ffe39b',
  bronze = '#794227',
  silver = '#dcecf9',
  jade = '#55e5cf';
const sides = [-1, 1];
const style: Record<string, string> = {
  'giant-leibiao': 'blood',
  'boss-leibiao': 'blood',
  'giant-tongren': 'seal',
  'giant-qianji': 'gear',
  'giant-tianmo': 'fiend',
  emperor: 'sun',
  'boss-kuhan': 'lotus',
  'boss-helian': 'north',
  'boss-tuoba': 'desert',
  'boss-gumu': 'moth',
  'boss-jingwang': 'tide',
  'boss-jianhun': 'sword',
  'boss-wumian': 'raven',
  'boss-xuanyin': 'moon',
};

// Designs are in metres at human scale. Bake one pair of meshes per style; only transforms are per actor.
const cache = new Map<string, T.Group>();
function regalia(kind: string) {
  const base = new Forge(),
    inlay = new Forge(),
    root = new T.Group();
  const ice = kind === 'lotus',
    metal = ice || ['north', 'moon', 'raven', 'sword', 'tide'].includes(kind) ? silver : gold;
  const jewel = ice ? '#73d7ff' : kind === 'moth' ? jade : metal === silver ? '#448cbe' : '#d33d2b';
  const ring = (r: number, w: number, c: string) => base.hoop([0, 0.18, -0.32], r, w, c);
  const polar = (a: number, r: number, z = -0.32): Pt => [sin(a) * r, 0.18 + cos(a) * r, z];
  // Forged cross-piece, straps and a central setting on the back.
  for (const s of sides) {
    base.line(
      [
        [s * 0.14, 0.11, -0.052],
        [s * 0.19, 0.13, -0.185],
        [s * 0.12, 0.06, -0.32],
        [0, -0.13, -0.319],
      ],
      0.039,
      bronze,
    );
    base.line(
      [
        [s * 0.14, 0.135, -0.061],
        [s * 0.18, 0.146, -0.197],
        [s * 0.12, 0.085, -0.343],
        [0, -0.12, -0.346],
      ],
      0.009,
      metal,
    );
  }
  base.gem(0, 0.08, -0.34, 0.104, 0.118, jewel);
  if (['seal', 'gear', 'sun', 'moon', 'lotus'].includes(kind)) {
    const clock = kind === 'seal' || kind === 'gear';
    ring(0.49, 0.026, clock ? '#845031' : metal);
    ring(0.528, 0.008, metal);
    if (clock) ring(0.403, 0.016, metal);
    const n = ice ? 14 : kind === 'seal' ? 8 : kind === 'gear' ? 24 : kind === 'moon' ? 12 : 18;
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * PI) / n;
      if (clock) {
        const arc = (v: number, r: number) => polar(a + v / n, r);
        base.line([arc(-1.7, 0.47), arc(-1.7, 0.58), arc(1.7, 0.58), arc(1.7, 0.47)], 0.021, metal, 1, 10);
        base.line([arc(0, 0.38), arc(0, 0.44), arc(0, 0.49)], 0.017, bronze);
        inlay.oval(arc(0, 0.546), [0.013, 0.031, 0.032], j % 2 ? bright : jade, -a);
      } else {
        const length = kind === 'moon' ? 0.58 : ice ? 0.73 : 0.64 + (j % 2) * 0.154;
        const w = ice ? 0.097 : 0.047;
        base.blade(polar(a, 0.427), polar(a + 0.032, 0.558, -0.39), polar(a, length, -0.28), w, metal, 0.57);
        inlay.blade(
          polar(a, 0.47, -0.296),
          polar(a + 0.031, 0.56, -0.315),
          polar(a, length - 0.026, -0.262),
          w * 0.69,
          ice ? jewel : bright,
        );
        base.oval(polar(a, 0.49, -0.274), [0.023, 0.036, 0.021], jewel, -a);
      }
    }
    if (kind === 'moon')
      for (const s of sides)
        base.line(
          [
            [s * 0.42, 0.39, -0.36],
            [s * 0.352, 0.632, -0.34],
            [s * 0.21, 0.813, -0.31],
            [s * 0.03, 0.866, -0.3],
          ],
          0.058,
          silver,
          0.035,
        );
  } else
    for (const s of sides) {
      if (kind === 'moth') {
        // Two veined enamel wings per side, with a scalloped edge and peacock spots.
        for (const l of [1, -1]) {
          const wing = (u: number, v: number): Pt => {
            const r = (l === 1 ? 0.72 : 0.51) * v * (1 - 0.052 * cos(8 * PI * u));
            return [
              s * (0.09 + r * (1.08 - 0.84 * u * u)),
              0.09 + l * r * (0.165 + 0.82 * u),
              -0.239 - 0.23 * v + 0.051 * sin(u * PI),
            ];
          };
          base.sheet(32, 9, wing, l === 1 ? '#16414e' : '#22575b');
          base.line(
            series(36, (u) => wing(u, 1)),
            0.013,
            metal,
          );
          for (let j = 0; j <= 6; j++)
            base.line(
              series(6, (v) => wing(j / 6, v)),
              0.007,
              j % 2 ? jade : metal,
              0.37,
            );
          for (let j = 0; j < 4; j++) {
            const [x, y, z] = wing(0.12 + 0.2 * j, 0.807);
            base.oval([x, y, z], [0.045, 0.063, 0.026], gold, -s * l * 0.7);
            inlay.oval([x, y, z + 0.013], [0.034, 0.047, 0.02], jade, -s * l * 0.7);
          }
        }
      } else if (kind === 'desert' || kind === 'sword') {
        for (let j = 0; j < 3; j++) {
          const a = s * (0.33 + j * 0.344);
          base.blade(polar(a, 0.12), polar(a, 0.54), polar(a, 0.924 - 0.108 * j), 0.046, metal, 0.7);
          base.line(
            [polar(a, 0.21, -0.28), polar(a, 0.57, -0.291), polar(a, 0.886 - 0.108 * j, -0.309)],
            0.008,
            bright,
            0.07,
          );
          base.line([polar(a - 0.22, 0.374), polar(a, 0.332), polar(a + 0.22, 0.374)], 0.019, bronze);
          if (kind === 'desert')
            for (let k = 0; k < 4; k++) {
              const [x, y, z] = polar(a, 0.476);
              base.blade(
                [x, y, z],
                [x + s * 0.17, y - 0.068, z - 0.06],
                [x + s * (0.18 + 0.039 * k), y - 0.32 + 0.057 * k, z - 0.103],
                0.024,
                k % 2 ? '#d83d1a' : '#9c1923',
              );
            }
        }
      } else if (kind === 'fiend' || kind === 'blood') {
        for (let k = 0; k < (kind === 'fiend' ? 4 : 2); k++) {
          const path: Pt[] = [
            [s * 0.146, 0.092, -0.21],
            [s * 0.38, 0.245 - 0.096 * k, -0.27],
            [s * (0.461 + 0.084 * k), 0.458 - 0.125 * k, -0.23],
            [s * (0.339 + 0.147 * k), 0.79 - 0.14 * k, -0.136],
          ];
          base.line(path, 0.074, kind === 'blood' ? '#802021' : '#351938', 0.016, 22);
          inlay.line(
            path.map(([x, y, z], i) => [x, y, z + 0.064 * (1 - (i * i) / 9)]),
            0.014,
            kind === 'blood' ? '#ff8a54' : '#de6afe',
            0.02,
          );
        }
        for (let j = 0; j <= 12; j++)
          base.hoop(
            [s * (0.147 + 0.028 * j), 0.107 - 0.164 * sin((j * PI) / 12), -0.26],
            0.034,
            0.008,
            j % 2 ? metal : bronze,
            j % 2 === 0,
          );
      } else {
        const sea = kind === 'tide',
          wolf = kind === 'north';
        for (let j = 0; j < 12; j++) {
          const u = j / 11,
            dx = s * (0.396 + 0.307 * u),
            dy = 0.785 - 1.013 * u;
          const col = sea ? ['#297c97', '#51b5ca'] : wolf ? ['#b7cde2', '#6e859e'] : ['#253047', '#513951'];
          base.blade(
            [s * 0.12, 0.09, -0.24],
            [s * 0.34, 0.343 - 0.26 * u, -0.29],
            [dx, dy, -0.39 + 0.05 * sin(j)],
            0.063,
            col[j % 2],
            0.69,
          );
          base.line(
            [
              [s * 0.19, 0.123, -0.19],
              [s * 0.349, 0.256 - 0.23 * u, -0.23],
              [dx, dy, -0.38 + 0.05 * sin(j)],
            ],
            0.007,
            metal,
            0.065,
          );
        }
        if (sea)
          for (let j = 0; j < 3; j++)
            base.line(
              series(18, (u) => [
                s * (0.409 + 0.155 * cos(5 * u) + 0.036 * j),
                0.21 + 0.15 * sin(5 * u) + 0.031 * j,
                -0.174,
              ]),
              0.023,
              silver,
              0.05,
            );
      }
      base.line(
        [
          [s * 0.131, 0.128, -0.183],
          [s * 0.26, 0.228, -0.164],
          [s * 0.367, 0.228, -0.184],
        ],
        0.026,
        metal,
      );
      inlay.gem(s * 0.34, 0.23, -0.155, 0.039, 0.064, jewel);
    }
  root.add(base.piece(kind + ' mount', 0.46), inlay.piece(kind + ' inlay', 0.21));
  return root;
}

// Remove rest-bone axes and importer units once, preserving the animated parent.
function attach(bone: T.Object3D, mesh: T.Object3D, scale: number, turn = 0) {
  bone.updateWorldMatrix(true, false);
  const q = bone.getWorldQuaternion(new T.Quaternion()).invert();
  mesh.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -turn));
  mesh.scale.setScalar(1 / (scale * bone.getWorldScale(new T.Vector3()).x));
  bone.add(mesh);
}
// Some imported bind poses face +X, others +Z. The shoulder line survives clip retargeting.
export function shoulderTurn(bone: T.Object3D) {
  const left = bone.children.find((o) => /LeftShoulder$/i.test(o.name));
  const right = bone.children.find((o) => /RightShoulder$/i.test(o.name));
  if (!left || !right) return 0;
  const span = left.getWorldPosition(new T.Vector3()).sub(right.getWorldPosition(new T.Vector3()));
  return Math.atan2(span.z, span.x);
}
export function equipBoss(file: string, bone: T.Object3D | undefined, scale: number) {
  const kind = style[file.replace(/\.glb$/, '')];
  if (!kind || !bone) return;
  if (!cache.has(kind)) cache.set(kind, regalia(kind));
  const ornament = cache.get(kind)!.clone();
  attach(bone, ornament, scale, shoulderTurn(bone));
  const accent = ornament.children[1] as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  accent.material = accent.material.clone();
  const mat = accent.material;
  mat.emissive.set(kind === 'lotus' ? '#3c90fc' : '#ecad67');
  let hot = false;
  return {
    tick(t: number, phase: number, open: boolean) {
      if (kind === 'lotus' && hot !== (phase === 3)) {
        hot = phase === 3;
        mat.color.set(hot ? '#ff4422' : '#ffffff');
        mat.emissive.set(hot ? '#ff4210' : '#3c90fc');
      }
      mat.emissiveIntensity = open ? 0.68 : (hot ? 0.5 : 0.15) + 0.075 * sin(t * 3.2);
      accent.scale.setScalar(1 + 0.006 * sin(t * 2.8));
    },
    dispose() {
      mat.dispose();
      ornament.removeFromParent();
    },
  };
}
export function wolfCrest(obj: T.Object3D, scale: number, turn: number) {
  const neck: T.Object3D[] = [];
  obj.traverse((o) => {
    if (/Head_1$/.test(o.name)) neck.push(o);
  });
  if (!neck.length) return;
  const b = new Forge();
  for (const s of sides)
    for (let j = 0; j < 7; j++) {
      const u = j / 6;
      b.blade(
        [s * 0.03, 0.01, 0],
        [s * 0.13, 0.115 - 0.196 * u, -0.064],
        [s * (0.11 + 0.127 * u), 0.272 - 0.401 * u, -0.204],
        0.037,
        j % 2 ? '#659ec4' : '#d6f7ff',
        0.73,
      );
      b.blade(
        [s * 0.064, 0.013, 0],
        [s * 0.135, 0.129 - 0.196 * u, -0.057],
        [s * (0.11 + 0.127 * u), 0.272 - 0.401 * u, -0.199],
        0.014,
        '#c8faff',
      );
    }
  attach(neck[0], b.piece('frost ruff', 0.19), scale, turn);
}
export function riverCrest(bones: T.Bone[]) {
  for (let i = 2; i <= 9; i++) {
    const b = new Forge(),
      h = i === 9 ? 0.06 : i <= 4 ? 0.038 : 0.061;
    for (const s of sides) {
      b.blade(
        [s * 0.012, h * 0.28, 0],
        [s * 0.034, h + 0.044, -0.026],
        [s * 0.044, h + 0.067, -0.085],
        0.017,
        '#24868b',
        0.96,
      );
      b.line(
        [
          [s * 0.014, h * 0.33, 0],
          [s * 0.03, h + 0.04, -0.022],
          [s * 0.044, h + 0.067, -0.085],
        ],
        0.006,
        '#e8bd72',
        0.04,
      );
      if (i === 9) {
        b.line(
          [
            [s * 0.026, 0.011, 0],
            [s * 0.073, 0.063, -0.021],
            [s * 0.103, 0.11, -0.115],
            [s * 0.079, 0.15, -0.179],
          ],
          0.018,
          '#dfab60',
          0.05,
        );
        b.line(
          [
            [s * 0.079, 0.078, -0.046],
            [s * 0.118, 0.101, -0.05],
            [s * 0.138, 0.125, -0.089],
          ],
          0.011,
          bright,
          0.03,
        );
      }
    }
    bones[i].add(b.piece('river crown ' + i, 0.36));
  }
}
