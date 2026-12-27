// Hand-built blades. The hand is at the origin, the cutting edge runs up +Y.
// All the fittings and cut faces share a vertex-painted mesh and one draw per hand.
import * as THREE from 'three';
import { WATER_U } from './season';

export type Style = 'reed' | 'cloud' | 'imperial' | 'cleaver' | 'swallow' | 'thorn' | 'spear';
type Section = [height: number, centre: number, halfWidth: number];
interface Pattern {
  title: string;
  steel: string;
  silk: string;
  stone: string;
  guard: number;
  heel: number;
  profile: Section[];
}
export const patterns: Record<Style, Pattern> = {
  reed: {
    title: '霜汀', steel: '#a8c7d8', silk: '#30505b', stone: '#7bddcf', guard: .091, heel: -.114,
    profile: [[.098, 0, .034], [.15, 0, .031], [.49, 0, .027], [.78, 0, .022], [.86, 0, .014], [.904, 0, .0003]],
  },
  cloud: {
    title: '穿云', steel: '#a0cae4', silk: '#15416b', stone: '#66edff', guard: .103, heel: -.143,
    profile: [[.1, 0, .037], [.155, 0, .026], [.217, 0, .029], [.66, 0, .022], [.87, 0, .016], [.975, 0, .0003]],
  },
  imperial: {
    title: '金阙', steel: '#e0cb8f', silk: '#842329', stone: '#ffba49', guard: .12, heel: -.149,
    profile: [[.11, 0, .047], [.163, 0, .051], [.213, 0, .037], [.67, 0, .032], [.838, 0, .027], [.938, 0, .0003]],
  },
  cleaver: {
    title: '赤崖', steel: '#9ca9be', silk: '#7a2922', stone: '#ff6532', guard: .095, heel: -.157,
    profile: [[.1, 0, .047], [.163, -.01, .071], [.28, -.014, .064], [.52, -.006, .077], [.72, .018, .087], [.81, .052, .077], [.94, .125, .0004]],
  },
  swallow: {
    title: '回燕', steel: '#afded4', silk: '#11645c', stone: '#48efd2', guard: .056, heel: -.091,
    profile: [[.074, 0, .022], [.125, -.003, .038], [.183, 0, .024], [.314, .012, .029], [.38, .037, .019], [.45, .074, .0003]],
  },
  thorn: {
    title: '夜棘', steel: '#918fbf', silk: '#41254e', stone: '#c995ff', guard: .064, heel: -.1,
    profile: [[.076, 0, .035], [.126, 0, .047], [.145, 0, .027], [.205, 0, .034], [.33, 0, .019], [.412, 0, .0003]],
  },
  spear: {
    title: '燎原', steel: '#c0d2e4', silk: '#9e2422', stone: '#ff7638', guard: .06, heel: -.84,
    profile: [[1.13, 0, .018], [1.197, 0, .048], [1.235, 0, .041], [1.38, 0, .033], [1.57, 0, .0003]],
  },
};
export const bladeStyles: Record<string, Style> = {
  'wanderer_m.glb': 'reed', 'hero-jianke.glb': 'cloud', 'emperor.glb': 'imperial', 'berserker.glb': 'cleaver',
  'ranger.glb': 'swallow', 'shadowblade.glb': 'thorn', 'hero-qiangwang.glb': 'spear',
};

const meshes = new Map<Style, THREE.BufferGeometry>();
const brass = '#d89a46', gold = '#ffe2a1', black = '#20212b';
function smith(style: Style) {
  const spec = patterns[style];
  const pos: number[] = [], normals: number[] = [], colours: number[] = [], metal: number[] = [];
  // metal: 0 cord, 1 gilt fittings, 2 cutting steel, 3 active inlay.
  function cast(g: THREE.BufferGeometry, color: string, surface = 1) {
    const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(color);
    for (let j = 0; j < (g.index?.count ?? p.count); j++) {
      const k = g.index ? g.index.getX(j) : j;
      pos.push(p.getX(k), p.getY(k), p.getZ(k));
      normals.push(n.getX(k), n.getY(k), n.getZ(k));
      colours.push(c.r, c.g, c.b);
      metal.push(surface);
    }
    g.dispose();
  }
  function band(y: number, radius: number, length: number, color: string, surface = 1, top = radius) {
    cast(new THREE.CylinderGeometry(top, radius, length, 16).translate(0, y, 0), color, surface);
  }
  function thread(points: [number, number, number][], r: number, color: string, surface = 1) {
    const path = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)));
    cast(new THREE.TubeGeometry(path, Math.max(6, points.length * 2), r, 5), color, surface);
  }
  // Nine longitudinal ridges per face: polished bevel, blue steel, a recessed
  // groove, then the raised centre. Each facet keeps its own hard normal.
  const rib = [-1, -.78, -.32, -.19, 0, .19, .32, .78, 1];
  const depth = [0, .62, .93, .74, 1.23, .74, .93, .62, 0];
  const tones = ['#edfaff', spec.steel, '#394961', '#d5edf5', '#8cabc4', '#334256', spec.steel, '#f9fbfc'];
  const profile = spec.profile;
  for (const side of [1, -1]) {
    const point = ([y, x, w]: Section, k: number) => [x + w * rib[k], y, side * depth[k] * Math.min(.009, w * .27)];
    for (let k = 0; k < rib.length - 1; k++) {
      const strip = [];
      for (let j = 1; j < profile.length; j++) {
        const a = point(profile[j - 1], k), b = point(profile[j - 1], k + 1);
        const c = point(profile[j], k), d = point(profile[j], k + 1);
        strip.push(...(side > 0 ? [...a, ...b, ...c, ...b, ...d, ...c] : [...a, ...c, ...b, ...b, ...c, ...d]));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3));
      geo.computeVertexNormals();
      cast(geo, tones[k], 2);
    }
    // Bright filament follows the actual spine, even on a curved blade.
    const end = profile.length - 1;
    const inlay = profile.slice(0, end).map(([y, x, w]): [number, number, number] =>
      [x, y, side * (Math.min(.009, w * .27) * 1.23 + .0005)]);
    thread(inlay, .0017, spec.stone, 3);
  }
  const spear = style === 'spear';
  const y = profile[0][0], bottom = spec.heel, radius = spear ? .018 : .016;
  band((y + bottom) / 2, radius, y - bottom, black, 0);
  const wrapStart = spear ? -.18 : bottom + .021, wrapEnd = spear ? .23 : y - .023;
  const turns = spear ? 19 : 11;
  for (const dir of [-1, 1]) {
    const winding: [number, number, number][] = [];
    for (let j = 0; j <= turns * 8; j++) {
      const a = j * Math.PI * .25;
      winding.push([Math.sin(a) * radius, wrapStart + j / (turns * 8) * (wrapEnd - wrapStart), Math.cos(a) * radius * dir]);
    }
    thread(winding, .0036, spec.silk, 0);
  }
  for (const h of [bottom, wrapStart, wrapEnd, y - .01]) band(h, .021, .009, brass);
  const w = spec.guard;
  if (spear) {
    for (const off of [-.63, -.57, .52, .57, .97, 1, 1.035]) band(off, .019, .013, brass);
    band(bottom - .06, .001, .12, spec.steel, 2, .023);
    // Separate curving strands leave gaps in the red horsehair tuft.
    for (let j = 0; j < 22; j++) {
      const a = j * Math.PI * 2 / 22, h = .18 + .04 * Math.sin(j * 4);
      const strand = new THREE.CatmullRomCurve3([0, .25, .65, 1].map(t => new THREE.Vector3(
        Math.sin(a + t * .5) * (.022 + t * .052) + t * t * .044, 1.09 - h * t,
        Math.cos(a + t * .5) * (.021 + t * .047))));
      cast(new THREE.TubeGeometry(strand, 6, .006, 5), ['#ff4423', '#9a141b', '#d52b19'][j % 3], 0);
    }
  } else {
    // Pierced, swept quillons. Hooked guards on short blades turn back towards the hand.
    const sweep = style === 'thorn' || style === 'cleaver' ? -1 : 1;
    for (const side of [-1, 1]) {
      const wing = new THREE.Shape();
      wing.moveTo(0, -.014);
      wing.bezierCurveTo(.34 * w, -.026, .93 * w, -.014, w, w * .45);
      wing.bezierCurveTo(.67 * w, w * .17, .61 * w, .014, 0, .023);
      wing.closePath();
      const shape = new THREE.ExtrudeGeometry(wing, { depth: .019, bevelSize: .002, bevelThickness: .002, bevelSegments: 2, curveSegments: 8 });
      shape.translate(0, 0, -.0095).rotateY(side < 0 ? Math.PI : 0).rotateX(sweep < 0 ? Math.PI : 0).translate(0, y, 0);
      cast(shape, brass);
      for (const z of [-.013, .013]) {
        thread([[0, y, z], [.53 * w * side, y + sweep * .002, z], [.91 * w * side, y + sweep * w * .32, z]], .002, gold);
      }
      thread([[0, y - .044 * sweep, 0], [w * side * .51, y - .026 * sweep, 0], [w * side * .84, y + .01 * sweep, 0]], .004, brass);
    }
    cast(new THREE.TorusGeometry(.023, .005, 7, 22).translate(0, bottom - .024, 0), brass);
    cast(new THREE.OctahedronGeometry(.012).translate(0, bottom - .024, 0), spec.stone, 3);
  }
  band(y, .028, .045, brass, 1, .022);
  for (const off of [-.022, .022]) band(y + off, .029, .005, gold);
  for (const side of [-1, 1]) {
    cast(new THREE.OctahedronGeometry(.019).scale(.88, 1.55, .55).translate(0, y, side * .026), spec.stone, 3);
  }
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  result.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  result.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  result.setAttribute('finish', new THREE.Float32BufferAttribute(metal, 1));
  result.computeBoundingSphere();
  return result;
}

// The world has no environment map. A sky, horizon and ground reflection keeps
// the facets legible as the weapon turns, without a cube map or screen-space pass.
export function temper(m: THREE.MeshStandardMaterial) {
  m.customProgramCacheKey = () => 'tq-tempered-1';
  m.onBeforeCompile = sh => {
    sh.uniforms.uBladeNight = WATER_U.uNight;
    sh.vertexShader = 'attribute float finish; varying float vFinish;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish = finish;');
    sh.fragmentShader = 'varying float vFinish; uniform float uBladeNight;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vFinish < 1.5) diffuseColor.rgb = vColor.rgb;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        if (vFinish < 0.5) { metalnessFactor = 0.02; roughnessFactor = 0.82; }
        else if (vFinish < 1.5) { metalnessFactor = 0.78; roughnessFactor = 0.32; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= vFinish > 2.5 ? 1.2 : (vFinish > 1.5 ? 0.095 : 0.015);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        vec3 skyRay = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float skyBand = smoothstep(-0.12, 0.22, skyRay.y);
        float lightStrip = smoothstep(0.65, 0.98, abs(dot(skyRay, vec3(0.22, 0.9, 0.376))));
        vec3 tqBladeLight = mix(vec3(0.21,0.17,0.15), vec3(0.62,0.81,1.0), skyBand);
        reflectedLight.indirectSpecular += (tqBladeLight + lightStrip * 1.1) * diffuseColor.rgb
          * metalnessFactor * (1.0 - uBladeNight * 0.56);`);
  };
}

export function makeBlade(style: Style) {
  const spec = patterns[style];
  if (!meshes.has(style)) meshes.set(style, smith(style));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .8, roughness: .28 });
  temper(m);
  const mesh = new THREE.Mesh(meshes.get(style)!, m);
  mesh.name = spec.title;
  mesh.userData.tempered = mesh.userData.weapon = true;
  mesh.castShadow = true;
  const group = new THREE.Group(), base = new THREE.Object3D(), tip = new THREE.Object3D();
  base.position.y = spec.profile[0][0];
  const [height, bend] = spec.profile[spec.profile.length - 1];
  tip.position.set(bend, height, 0);
  group.add(mesh, base, tip);
  return { group, base, tip };
}
