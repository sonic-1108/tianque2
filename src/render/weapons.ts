// Hand weapons from the old game (天阙 1): each hero's own, built from shapes (a few load a Tripo prop). Laid along +Y with the grip at the origin; base/tip markers drive the ribbon trail.
import * as THREE from 'three';
import { bladeStyles, makeBlade } from './blades';
import { QLoader } from './qloader';
const DAGGER_URL = `${import.meta.env.BASE_URL}models/dagger.glb`;
const EMPEROR_SWORD_URL = `${import.meta.env.BASE_URL}models/emperor_sword.glb`;
export function buildJian() {
  const g = new THREE.Group();
  const blade = new THREE.Shape();
  blade.moveTo(-0.019, 0);
  blade.lineTo(0.019, 0);
  blade.lineTo(0.016, 0.66);
  blade.lineTo(0, 0.74);
  blade.lineTo(-0.016, 0.66);
  blade.closePath();
  const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.005, bevelSegments: 2 });
  geo.translate(0, 0, -0.003);
  const steel = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 });
  const b = new THREE.Mesh(geo, steel);
  b.position.y = 0.11;
  b.castShadow = true;
  const iron = new THREE.MeshStandardMaterial({ color: '#4a4741', metalness: 0.7, roughness: 0.5 });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.022, 0.03), iron);
  guard.position.y = 0.1;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.16, 10), new THREE.MeshStandardMaterial({ color: '#d8ccb0', roughness: 0.95 }));
  grip.position.y = 0.01;
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), iron);
  pommel.position.y = -0.08;
  // a short hemp tassel off the pommel
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.09, 6), new THREE.MeshStandardMaterial({ color: '#cbb994', roughness: 1 }));
  tassel.position.y = -0.135;
  g.add(b, guard, grip, pommel, tassel);
  return g;
}

/** 交易员's weapon: a silver attaché case stuffed with cash, the handle in the fist, the case along the swing */
export function buildBriefcase() {
  const g = new THREE.Group();
  const alu = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.9, roughness: 0.3, envMapIntensity: 1.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1b1c1f', metalness: 0.3, roughness: 0.6 });
  const cash = new THREE.MeshStandardMaterial({ color: '#7fae6a', roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.11), alu);
  body.position.set(0, 0.26, 0);
  body.castShadow = true;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.35, 0.012), dark);
  rim.position.set(0, 0.26, 0);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI), dark);
  handle.rotation.set(0, 0, Math.PI);
  handle.position.set(0, 0.09, 0);
  // a few bills poking out of the seam
  for (const x of [-0.12, 0.04, 0.15]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.004), cash);
    b.position.set(x, 0.44, 0.012);
    b.rotation.z = x * 2;
    g.add(b);
  }
  for (const x of [-0.15, 0.15]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.02), dark);
    latch.position.set(x, 0.12, 0.06);
    g.add(latch);
  }
  g.add(body, rim, handle);
  // the weapon group is turned a quarter round the hand; undo that so the case hangs off the fist along the fingers
  // (down at the side when the arm hangs, out in front on a swing) instead of across the shoulder
  g.rotation.z = -Math.PI / 2;
  g.position.set(0.005, 0, -0.025);
  g.scale.setScalar(0.85);
  return g;
}

/** 地仙's 鹤头杖: gnarled dark wood, a silver crane head on top, a little celadon gourd on a green cord. Laid along +Y
 *  like a blade (so the swings carry it), gripped a third of the way up */
export function buildCraneStaff() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.85 });
  const silver = new THREE.MeshStandardMaterial({ color: '#c9ccc8', metalness: 0.85, roughness: 0.35 });
  const jade = new THREE.MeshStandardMaterial({ color: '#8fbfa4', metalness: 0.05, roughness: 0.3, emissive: new THREE.Color('#0f2a1c') });
  const cord = new THREE.MeshStandardMaterial({ color: '#2f5a43', roughness: 0.9 });
  // the shaft, a little crooked: three pieces leaning off true
  const pts = [new THREE.Vector3(0, -0.55, 0), new THREE.Vector3(0.015, 0.0, 0.01), new THREE.Vector3(-0.012, 0.55, -0.008), new THREE.Vector3(0.01, 1.05, 0.005)];
  const shaft = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.019, 7, false), wood);
  shaft.castShadow = true;
  g.add(shaft);
  for (const y of [-0.2, 0.35, 0.8]) {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.027, 8, 6), wood);
    knot.position.set(0, y, 0);
    knot.scale.set(1, 0.6, 1);
    g.add(knot);
  }
  // crane head: neck curving forward, the head, a long beak
  const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.01, 1.03, 0), new THREE.Vector3(0.0, 1.13, 0.0), new THREE.Vector3(0.03, 1.2, 0.0), new THREE.Vector3(0.08, 1.21, 0)]), 12, 0.013, 6, false), silver);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), silver);
  head.position.set(0.085, 1.215, 0);
  head.scale.set(1.2, 0.9, 0.85);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.09, 6), silver);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.15, 1.21, 0);
  const crest = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshStandardMaterial({ color: '#b3121b', roughness: 0.5 }));
  crest.position.set(0.085, 1.24, 0);
  g.add(neck, head, beak, crest);
  // the gourd hanging under the head
  const cordM = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 4), cord);
  cordM.position.set(0.02, 0.98, 0.03);
  const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), jade);
  g1.position.set(0.02, 0.89, 0.03);
  const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), jade);
  g2.position.set(0.02, 0.935, 0.03);
  g.add(cordM, g1, g2);
  g.position.set(0, -0.05, 0);
  return g;
}

export function buildCleaver(glow: THREE.Color) {
  const group = new THREE.Group();

  const blade = new THREE.Shape();
  blade.moveTo(-0.028, 0.0);
  blade.lineTo(0.03, 0.0);
  blade.bezierCurveTo(0.075, 0.25, 0.085, 0.5, 0.05, 0.74);
  blade.lineTo(0.0, 0.8);
  blade.bezierCurveTo(-0.03, 0.62, -0.035, 0.3, -0.028, 0.0);
  const bladeGeo = new THREE.ExtrudeGeometry(blade, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 24,
  });
  bladeGeo.translate(0, 0, -0.006);
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.95, roughness: 0.22, envMapIntensity: 1.4 });
  const bladeMesh = new THREE.Mesh(bladeGeo, steel);
  bladeMesh.position.y = 0.11;
  bladeMesh.castShadow = true;

  // fuller groove glow (subtle, pulses with blood rage)
  const fullerGeo = new THREE.PlaneGeometry(0.012, 0.5);
  const fullerMat = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const fuller = new THREE.Mesh(fullerGeo, fullerMat);
  fuller.position.set(0.012, 0.42, 0.013);
  fuller.name = 'fuller';

  const guard = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.025, 0.045),
    new THREE.MeshStandardMaterial({ color: '#3b2a1c', metalness: 0.6, roughness: 0.45 })
  );
  guard.position.y = 0.1;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.019, 0.17, 12),
    new THREE.MeshStandardMaterial({ color: '#2a1a12', metalness: 0.1, roughness: 0.85 })
  );
  grip.position.y = 0.01;
  const pommel = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#8a6a3a', metalness: 0.8, roughness: 0.35 })
  );
  pommel.position.y = -0.085;

  const base = new THREE.Object3D();
  base.position.y = 0.16;
  base.name = 'bladeBase';
  const tip = new THREE.Object3D();
  tip.position.y = 0.88;
  tip.name = 'bladeTip';

  group.add(bladeMesh, fuller, guard, grip, pommel, base, tip);
  return { group, base, tip, fullerMat, steel };
}

// Short throwing knife held by 暗器 (blade along +Y)
export function buildKnife(glow: THREE.Color) {
  const group = new THREE.Group();
  const blade = new THREE.Shape();
  blade.moveTo(-0.018, 0);
  blade.lineTo(0.018, 0);
  blade.lineTo(0.012, 0.2);
  blade.lineTo(0, 0.26);
  blade.lineTo(-0.012, 0.2);
  blade.closePath();
  const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2 });
  geo.translate(0, 0, -0.003);
  const steel = new THREE.MeshStandardMaterial({ color: '#e3e9ef', metalness: 0.95, roughness: 0.2 });
  const b = new THREE.Mesh(geo, steel);
  b.position.y = 0.06;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.09, 8), new THREE.MeshStandardMaterial({ color: '#1f4d48', roughness: 0.7 }));
  grip.position.y = 0.01;
  const tassel = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: glow }));
  tassel.position.y = -0.045;
  const base = new THREE.Object3D();
  base.position.y = 0.08;
  const tip = new THREE.Object3D();
  tip.position.y = 0.33;
  group.add(b, grip, tassel, base, tip);
  const fullerMat = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0 });
  return { group, base, tip, fullerMat, steel };
}

// 影刃's dagger: the Tripo prop, shared geometry, loaded once (blade along +Y, grip at the origin)
let daggerProto: Promise<THREE.Object3D> | null = null;
function daggerModel() {
  if (!daggerProto)
    daggerProto = new Promise((resolve, reject) =>
      newLoader().load(
        DAGGER_URL,
        (g) => {
          g.scene.traverse((o: any) => {
            if (o.isMesh) o.castShadow = true;
          });
          const box = new THREE.Box3().setFromObject(g.scene);
          const len = Math.max(0.01, box.max.y - box.min.y);
          g.scene.scale.setScalar(0.32 / len); // about 32 cm from pommel to point
          resolve(g.scene);
        },
        undefined,
        reject
      )
    );
  return daggerProto;
}
let swordProto: Promise<THREE.Object3D> | null = null;
function swordModel() {
  if (!swordProto)
    swordProto = new Promise((resolve, reject) =>
      newLoader().load(
        EMPEROR_SWORD_URL,
        (g) => {
          g.scene.traverse((o: any) => {
            if (o.isMesh) {
              o.castShadow = true;
              // a little self-light so the gilt and the blade catch the eye at night
              const m = (o.material as THREE.MeshStandardMaterial).clone();
              m.emissive = new THREE.Color('#ffffff');
              m.emissiveMap = m.map;
              m.emissiveIntensity = 0.18;
              o.material = m;
            }
          });
          const box = new THREE.Box3().setFromObject(g.scene);
          g.scene.scale.setScalar(1.05 / Math.max(0.01, box.max.y - box.min.y)); // about 1 m from pommel to point
          resolve(g.scene);
        },
        undefined,
        reject
      )
    );
  return swordProto;
}
export function buildImperialSword(glow: THREE.Color) {
  const group = new THREE.Group();
  swordModel()
    .then((proto) => group.add(proto.clone()))
    .catch(() => group.add(buildCleaver(glow).group)); // missing file: a cleaver stands in
  const base = new THREE.Object3D();
  base.position.y = 0.2;
  const tip = new THREE.Object3D();
  tip.position.y = 0.88;
  group.add(base, tip);
  const fullerMat = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c8d3de', metalness: 0.9, roughness: 0.25 });
  return { group, base, tip, fullerMat, steel };
}

export function buildDagger(glow: THREE.Color) {
  const group = new THREE.Group();
  daggerModel()
    .then((proto) => group.add(proto.clone()))
    .catch(() => group.add(buildKnife(glow).group)); // missing file: a plain knife stands in
  const base = new THREE.Object3D();
  base.position.y = 0.08;
  const tip = new THREE.Object3D();
  tip.position.y = 0.27;
  group.add(base, tip);
  const fullerMat = new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c8d3de', metalness: 0.9, roughness: 0.25 });
  return { group, base, tip, fullerMat, steel };
}

function newLoader() {
  const l = new QLoader(() => 60);
  return l;
}

/** which weapon(s) a body holds, by model file */
export function weaponsFor(model: string, glow: THREE.Color, player = false): { right: THREE.Object3D | null; left: THREE.Object3D | null; reverse: boolean; staff: THREE.Object3D | null; base: THREE.Object3D | null; tip: THREE.Object3D | null } {
  const none = { right: null, left: null, reverse: false, staff: null, base: null, tip: null };
  const pair = (mk: () => { group: THREE.Object3D; base: THREE.Object3D; tip: THREE.Object3D }, reverse = false) => {
    const r = mk();
    return { right: r.group, left: mk().group, reverse, staff: null, base: r.base, tip: r.tip };
  };
  const style = player && bladeStyles[model];
  if (style) {
    const make = () => makeBlade(style);
    if (style === 'cleaver' || style === 'swallow' || style === 'thorn') return pair(make, style === 'thorn');
    const r = make();
    return { ...none, right: r.group, base: r.base, tip: r.tip };
  }
  // the Tripo weapon, with the old built one held until it has loaded (never empty-handed on a slow line)
  const hd = (k: string, oldOne: () => THREE.Object3D) => () => {
    const stand = oldOne();
    const r = propFrom(PW[k], () => (stand.visible = false));
    r.group.add(stand);
    return r;
  };
  switch (model) {
    case 'berserker.glb':
      return pair(hd('hdCleaver', () => buildCleaver(glow).group));
    case 'ranger.glb':
      return pair(hd('hdKnife', () => buildKnife(glow).group));
    case 'shadowblade.glb':
      return pair(hd('hdDagger', () => buildDagger(glow).group), true);
    case 'guard.glb':
    case 'emperor.glb': {
      const r = hd('hdImperial', () => buildImperialSword(glow).group)();
      return { ...none, right: r.group, base: r.base, tip: r.tip };
    }
    case 'trader.glb':
      return { ...none, right: caseHD() };
    case 'dixian.glb':
      return { ...none, staff: hd('hdCrane', () => buildCraneStaff())().group };
    case 'wanderer_m.glb': {
      const r = hd('hdJian', () => buildJian())();
      return { ...none, right: r.group, base: r.base, tip: r.tip };
    }
    default:
      return none;
  }
}
/** 交易员's lacquered treasure case (Tripo), hanging off the fist by its handle like the old one */
function caseHD() {
  const g = new THREE.Group();
  const stand = buildBriefcase(); // the old case until the new one is in
  stand.rotation.z = 0;
  stand.position.set(0, 0, 0);
  g.add(stand);
  newLoader().load(
    `${import.meta.env.BASE_URL}models/w-hd-case.glb`,
    (gl) => {
      const s = 0.44; // about 44 cm wide
      const turn = new THREE.Group(); // its long side across the fist
      turn.rotation.y = Math.PI / 2;
      turn.add(gl.scene);
      const flip = new THREE.Group(); // the handle toward the fist, the case beyond it along +Y
      flip.rotation.z = Math.PI;
      flip.add(turn);
      flip.scale.setScalar(s);
      flip.position.y = 0.43 * s;
      gl.scene.traverse((o: any) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.userData.weapon = true;
        }
      });
      g.add(flip);
      stand.visible = false;
    },
    undefined,
    (e) => console.warn('[tq2] weapon w-hd-case.glb', e),
  );
  g.rotation.z = -Math.PI / 2;
  g.position.set(0.005, 0, -0.025);
  return g;
}

// ---------------------------------------------------------------- the added houses' weapons (Tripo props)
// Each prop lies at a slant in its own file: `dir` is its long axis (found offline, principal axis of the points),
// `c` its middle, `lo` / `hi` its ends along dir, `blade` which way the business end points (+1 toward hi), `grip`
// where the hand goes (0 = the lo end, 1 = the hi end), `len` how long it is in the hand (metres).
export interface PropWeapon {
  file: string;
  dir: [number, number, number];
  c: [number, number, number];
  lo: number;
  hi: number;
  blade: 1 | -1;
  grip: number;
  len: number;
}
const PW: Record<string, PropWeapon> = {
  jian: { file: 'w-jian.glb', dir: [-0.553, 0.522, 0.65], c: [0.215, -0.197, -0.237], lo: -1.076, hi: 1.928, blade: 1, grip: 0.17, len: 1.0 },
  saber: { file: 'w-saber.glb', dir: [-0.004, 0.715, -0.699], c: [0.001, 0.313, -0.398], lo: -1.873, hi: 0.825, blade: -1, grip: 0.86, len: 0.95 },
  dagger: { file: 'w-gudagger.glb', dir: [0, 0.736, 0.677], c: [0, -0.047, -0.208], lo: -1.165, hi: 1.57, blade: 1, grip: 0.15, len: 0.48 },
  taomu: { file: 'w-taomu.glb', dir: [-0.328, 0.629, 0.705], c: [-0.048, 0.155, 0.169], lo: -1.679, hi: 1.148, blade: -1, grip: 0.86, len: 0.95 },
  spear: { file: 'w-spear.glb', dir: [0.002, 0.708, 0.706], c: [0.002, 0.288, 0.358], lo: -1.844, hi: 0.957, blade: 1, grip: 0.35, len: 2.4 },
  bonestaff: { file: 'w-bonestaff.glb', dir: [-0.048, 0.994, 0.097], c: [0.009, 0.518, -0.035], lo: -1.521, hi: 0.472, blade: 1, grip: 0.35, len: 1.7 },
  bow: { file: 'w-bow.glb', dir: [0.719, -0.57, 0.398], c: [0.239, 0.048, 0.141], lo: -1.501, hi: 1.106, blade: 1, grip: 0.52, len: 1.3 },
  crossbow: { file: 'w-crossbow.glb', dir: [0.988, -0.156, -0.01], c: [0.194, 0.104, -0.052], lo: -1.194, hi: 0.807, blade: 1, grip: 0.4, len: 0.75 },
  // the seven houses' own, remade on Tripo at full detail (owner 2026-12: the old ones were built in code and looked flat)
  hdJian: { file: 'w-hd-jian.glb', dir: [0.339, -0.677, 0.653], c: [-0.085, 0.165, -0.199], lo: -0.404, hi: 0.985, blade: 1, grip: 0.1, len: 1.0 },
  hdCleaver: { file: 'w-hd-cleaver.glb', dir: [0.718, -0.602, -0.35], c: [0.057, 0.001, -0.086], lo: -0.778, hi: 0.62, blade: -1, grip: 0.88, len: 1.05 },
  hdKnife: { file: 'w-hd-knife.glb', dir: [0.062, -0.668, 0.741], c: [-0.002, 0.092, -0.119], lo: -0.488, hi: 0.805, blade: 1, grip: 0.2, len: 0.55 },
  hdDagger: { file: 'w-hd-dagger.glb', dir: [-0.056, 0.716, -0.696], c: [0.001, 0.186, -0.16], lo: -0.937, hi: 0.428, blade: -1, grip: 0.84, len: 0.5 },
  hdImperial: { file: 'w-hd-imperial.glb', dir: [-0.004, 0.709, -0.705], c: [0.003, 0.074, -0.085], lo: -0.803, hi: 0.556, blade: -1, grip: 0.86, len: 1.05 },
  hdCrane: { file: 'w-hd-crane.glb', dir: [-0.168, 0.986, -0.019], c: [0.014, 0.243, 0.004], lo: -0.737, hi: 0.256, blade: 1, grip: 0.35, len: 1.7 },
  guqin: { file: 'w-guqin.glb', dir: [0.996, -0.075, 0.049], c: [-0.206, 0.017, 0.001], lo: -0.803, hi: 1.218, blade: 1, grip: 0.5, len: 1.25 },
};
const pwCache = new Map<string, Promise<THREE.Object3D>>();
/** a prop weapon laid along +Y with the grip at the origin (filled in when its file has loaded) */
function propWeapon(key: string) {
  return propFrom(PW[key]);
}
/** the same for any prop described the same way (the forged weapons' Tripo models, mats.ts FW_ART); `onLoad` gets the
 * laid out model when it arrives */
export function propFrom(w: PropWeapon, onLoad?: (obj: THREE.Object3D) => void) {
  const holder = new THREE.Group();
  let p = pwCache.get(w.file);
  if (!p) {
    p = new Promise((res, rej) => newLoader().load(`${import.meta.env.BASE_URL}models/${w.file}`, (g) => res(g.scene), undefined, rej));
    pwCache.set(w.file, p);
    p.catch(() => pwCache.delete(w.file));
  }
  p.then((scene) => {
    const obj = scene.clone(true);
    const dir = new THREE.Vector3(...w.dir).normalize().multiplyScalar(w.blade);
    const s = w.len / (w.hi - w.lo);
    const gripAt = w.lo + (w.hi - w.lo) * w.grip;
    const grip = new THREE.Vector3(...w.c).addScaledVector(new THREE.Vector3(...w.dir), gripAt);
    const inner = new THREE.Group();
    inner.add(obj);
    obj.position.copy(grip).multiplyScalar(-1);
    inner.quaternion.setFromUnitVectors(dir, new THREE.Vector3(0, 1, 0));
    inner.scale.setScalar(s);
    obj.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.userData.weapon = true;
      }
    });
    holder.add(inner);
    onLoad?.(inner);
  }).catch((e) => console.warn('[tq2] weapon', w.file, e));
  // the trail runs from near the grip to the tip
  const base = new THREE.Object3D();
  base.position.y = w.len * 0.15;
  const tip = new THREE.Object3D();
  tip.position.y = w.len * (w.blade === 1 ? 1 - w.grip : w.grip) * 0.98;
  holder.add(base, tip);
  return { group: holder, base, tip };
}
/** the added houses' hands (and backs) */
export function heroWeapons(model: string, player = false): (ReturnType<typeof weaponsFor> & { back?: THREE.Object3D | null }) | null {
  const none = { right: null, left: null, reverse: false, staff: null, base: null, tip: null, back: null };
  if (player && bladeStyles[model]) return weaponsFor(model, new THREE.Color(), true);
  const one = (k: string) => {
    const r = propWeapon(k);
    return { ...none, right: r.group, base: r.base, tip: r.tip };
  };
  switch (model) {
    case 'hero-jianke.glb':
      return one('jian');
    case 'hero-fushi.glb':
      return one('taomu');
    case 'hero-qiangwang.glb':
      return one('spear');
    case 'hero-jiguan.glb':
      return one('crossbow');
    case 'hero-yushou.glb': {
      const r = propWeapon('bonestaff');
      return { ...none, staff: r.group };
    }
    case 'hero-gongshou.glb': {
      const r = propWeapon('bow');
      return { ...none, left: r.group };
    }
    // 四方
    case 'foe-langzhang.glb':
    case 'boss-helian.glb': {
      const r = propWeapon('bow');
      return { ...none, left: r.group };
    }
    case 'foe-mafei.glb':
    case 'boss-tuoba.glb':
      return one('spear');
    case 'foe-gutu.glb': {
      const a = propWeapon('dagger'), b = propWeapon('dagger');
      return { ...none, right: a.group, left: b.group, base: a.base, tip: a.tip };
    }
    case 'boss-gumu.glb':
      return none;
    case 'foe-haikou.glb':
    case 'boss-jingwang.glb':
    case 'hero-shuangdao.glb': {
      const a = propWeapon('saber'), b = propWeapon('saber');
      return { ...none, right: a.group, left: b.group, base: a.base, tip: a.tip };
    }
    case 'hero-duzong.glb': {
      const a = propWeapon('dagger'), b = propWeapon('dagger');
      return { ...none, right: a.group, left: b.group, base: a.base, tip: a.tip };
    }
    case 'hero-qinshi.glb':
      return { ...none, back: propWeapon('guqin').group };
    case 'hero-quanshi.glb':
    case 'hero-qizong.glb':
      return none;
    default:
      return null;
  }
}
