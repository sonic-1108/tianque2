import type * as THREE from 'three';

/**
 * Character look, applied per material:
 *  - a soft fill that comes from the viewer, so a face turned toward the camera is never in black shadow
 *  - a fresnel rim (warm for the player, cool blue for the opponent) so the two read apart without
 *    darkening the opponent's textures
 *  - 梵音 only: brighten the gold skin (gold texels are orange/yellow, the robe is maroon, so a g/r
 *    ratio mask keeps the cloth dark)
 */
/** 0 normal .. 1 pitch-black night: dims the viewer-side fill and rim so characters vanish into the dark */
export const TQ_DARK = { value: 0 };
/** the player's robe dye (game/wardrobe.ts): its light and dark cloth, and how much (0: the clothes as made) */
export const TQ_DYE = { a: { value: null as any }, b: { value: null as any }, k: { value: 0 } };

export function applyCharacterShading(m: THREE.MeshStandardMaterial, isPlayer: boolean, monkGold: boolean, joints: THREE.Vector2, cut?: { value: number }, suit = false, hemp = false) {
  const rim = isPlayer ? 'vec3(1.0, 0.82, 0.55) * 0.22' : 'vec3(0.45, 0.68, 1.0) * 0.28';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tqDark = TQ_DARK;
    sh.uniforms.tqJoints = { value: joints };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 tqJoints;\nvarying float vTqHead;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vTqHead = 0.0;
        #ifdef USE_SKINNING
          vec4 boneDistance = min(abs(skinIndex - tqJoints.x), abs(skinIndex - tqJoints.y));
          vTqHead = dot(1.0 - step(vec4(0.5), boneDistance), skinWeight);
        #endif`);
    if (isPlayer) {
      sh.uniforms.tqDyeA = TQ_DYE.a;
      sh.uniforms.tqDyeB = TQ_DYE.b;
      sh.uniforms.tqDyeK = TQ_DYE.k;
    }
    // 飞虫沙暴: everything above world height tqCut is gone (eaten from the head down), with a glowing ragged edge
    let f = sh.fragmentShader.replace('void main() {', 'uniform float tqDark;\nvarying float vTqHead;\nvoid main() {');
    if (cut) {
      sh.uniforms.tqCut = cut;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float tqWY;')
        .replace('#include <project_vertex>', '#include <project_vertex>\ntqWY = (modelMatrix * vec4(transformed, 1.0)).y;');
      f = f.replace('void main() {', 'uniform float tqCut;\nvarying float tqWY;\nvoid main() {');
      f = f.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float tqGrain = fract(sin(dot(floor(gl_FragCoord.xy / 2.0), vec2(12.9898, 78.233))) * 43758.5453);
      float tqEdge = tqCut + (tqGrain - 0.5) * 0.16 - tqWY;
      if (tqEdge < 0.0) discard;`);
    }
    if (monkGold) {
      f = f
        .replace('#include <map_fragment>', `#include <map_fragment>
        float tqR = max(diffuseColor.r, 1e-4);
        float tqSkin = smoothstep(0.16, 0.34, diffuseColor.g / tqR) * step(diffuseColor.b, diffuseColor.g * 1.05) * smoothstep(0.015, 0.06, diffuseColor.r);
        vec3 tqGold = min(diffuseColor.rgb * 1.85 + vec3(0.04, 0.025, 0.0), vec3(1.0));
        tqGold = mix(tqGold, vec3(1.0, 0.72, 0.26) * max(tqGold.r, 0.5), 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, tqGold, tqSkin);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.42), tqSkin);`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, max(metalnessFactor, 0.55), tqSkin);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += tqSkin * vec3(0.13, 0.08, 0.015) * ${isPlayer ? '1.0' : '0.6'} * (1.0 - tqDark);`);
    }
    if (hemp) {
      // 散人's first look: skin and hair kept, every dyed cloth becomes undyed hemp (light) and faded grey cotton (dark).
      // The face, hair and earrings keep their own colours.
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 tqC = diffuseColor.rgb;
          float tqR = max(tqC.r, 1e-4);
          float tqGR = tqC.g / tqR;
          float tqBG = tqC.b / max(tqC.g, 1e-4);
          float tqLum0 = dot(tqC, vec3(0.3, 0.59, 0.11));
          // lips are redder than the rest of the face: a lower green/red edge, but only where it's bright enough not to be the dark red robe
          float tqSkin = max(smoothstep(0.15, 0.26, tqGR), smoothstep(0.07, 0.13, tqGR) * smoothstep(0.14, 0.22, tqLum0)) * (1.0 - smoothstep(0.9, 1.0, tqGR)) * smoothstep(0.35, 0.5, tqBG) * (1.0 - smoothstep(0.95, 1.1, tqBG)) * smoothstep(0.06, 0.14, tqC.r);
          float tqL = dot(tqC, vec3(0.3, 0.59, 0.11));
          float tqChroma = max(tqC.r, max(tqC.g, tqC.b)) - min(tqC.r, min(tqC.g, tqC.b));
          // hair is dark and nearly colourless (a dark dyed vest is dark too, but it still has its colour)
          float tqHair = (1.0 - smoothstep(0.03, 0.06, tqL)) * (1.0 - smoothstep(1.6, 2.4, tqR / max(tqC.g, 1e-4))) * (1.0 - smoothstep(0.012, 0.03, tqChroma) * step(tqC.r, tqC.b));
          vec3 tqCloth = mix(vec3(0.16, 0.17, 0.18), vec3(0.47, 0.42, 0.33), smoothstep(0.08, 0.3, tqL)) * (0.7 + tqL * 1.2);
          diffuseColor.rgb = mix(tqCloth, tqC, max(max(tqSkin, tqHair), smoothstep(0.08, 0.3, vTqHead)));
        }`);
    }
    if (isPlayer) {
      // the robe bought at the cloth stall: every cloth colour turns the dye's (its light and dark by the texel's
      // brightness, the weave kept as shading); skin and hair keep their own
      f = f.replace('void main() {', 'uniform vec3 tqDyeA;\nuniform vec3 tqDyeB;\nuniform float tqDyeK;\nvoid main() {');
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        if (tqDyeK > 0.0) {
          vec3 tqC = diffuseColor.rgb;
          float tqR = max(tqC.r, 1e-4);
          float tqGR = tqC.g / tqR;
          float tqBG = tqC.b / max(tqC.g, 1e-4);
          float tqL = dot(tqC, vec3(0.3, 0.59, 0.11));
          float tqSkinD = max(smoothstep(0.15, 0.26, tqGR), smoothstep(0.07, 0.13, tqGR) * smoothstep(0.14, 0.22, tqL)) * (1.0 - smoothstep(0.9, 1.0, tqGR)) * smoothstep(0.35, 0.5, tqBG) * (1.0 - smoothstep(0.95, 1.1, tqBG)) * smoothstep(0.06, 0.14, tqC.r);
          float tqChroma = max(tqC.r, max(tqC.g, tqC.b)) - min(tqC.r, min(tqC.g, tqC.b));
          float tqHairD = (1.0 - smoothstep(0.03, 0.06, tqL)) * (1.0 - smoothstep(1.6, 2.4, tqR / max(tqC.g, 1e-4))) * (1.0 - smoothstep(0.012, 0.03, tqChroma) * step(tqC.r, tqC.b));
          vec3 tqDyed = mix(tqDyeB, tqDyeA, smoothstep(0.05, 0.4, tqL)) * (0.7 + tqL * 0.9);
          diffuseColor.rgb = mix(tqC, mix(tqDyed, tqC, max(max(tqSkinD, tqHairD), smoothstep(0.15, 0.5, vTqHead))), tqDyeK);
        }`);
    }
    if (suit) {
      // 交易员's stand-in: everything but skin and hair becomes a navy suit (the texture's detail kept as shading)
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 tqC = diffuseColor.rgb;
          float tqR = max(tqC.r, 1e-4);
          float tqGR = tqC.g / tqR;
          float tqBG = tqC.b / max(tqC.g, 1e-4);
          float tqSkin = smoothstep(0.15, 0.26, tqGR) * (1.0 - smoothstep(0.9, 1.0, tqGR)) * smoothstep(0.35, 0.5, tqBG) * (1.0 - smoothstep(0.95, 1.1, tqBG)) * smoothstep(0.06, 0.14, tqC.r);
          float tqL = dot(tqC, vec3(0.3, 0.59, 0.11));
          float tqHair = (1.0 - smoothstep(0.03, 0.06, tqL)) * (1.0 - smoothstep(1.6, 2.4, tqR / max(tqC.g, 1e-4)));
          vec3 tqSuit = vec3(0.05, 0.07, 0.13) * (0.75 + tqL * 1.6);
          diffuseColor.rgb = mix(tqSuit, tqC, max(tqSkin, tqHair));
        }`);
    }
    if (cut) f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.9, 0.55, 0.2) * (1.0 - smoothstep(0.0, 0.07, tqEdge)) * step(tqCut, 50.0) * 1.5;`);
    // A warm, dielectric skin response just on the head. Preserve ink-dark brows, hair, metal,
    // the original albedo and normal maps, and the monk's intentionally gilded finish.
    if (!monkGold) {
      f = f.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        vec3 tqBase = diffuseColor.rgb;
        float tqWarm = (tqBase.r - tqBase.b) / max(tqBase.r, 0.001);
        float tqSkinMask = smoothstep(0.35, 0.88, vTqHead) * smoothstep(0.045, 0.18, tqBase.r)
          * smoothstep(0.07, 0.27, tqWarm) * (1.0 - smoothstep(0.77, 0.96, tqWarm))
          * (1.0 - smoothstep(0.48, 0.86, metalnessFactor));
        metalnessFactor *= 1.0 - tqSkinMask;
        roughnessFactor = mix(roughnessFactor, clamp(roughnessFactor, 0.46, 0.72), tqSkinMask);`);
    }
    f = f.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      {
        vec3 tqV = normalize(vViewPosition);
        float tqFace = clamp(dot(normal, tqV), 0.0, 1.0);
        // viewer-side fill: lifts the shadowed side of whatever faces the camera
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.12 + 0.38 * tqFace) * (1.0 - tqDark);
        ${monkGold ? '' : `float tqWrap = clamp(0.54 + dot(normal, vec3(-0.36, 0.48, 0.29)), 0.0, 1.0);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.21, 0.117, 0.084)
          * tqSkinMask * tqWrap * (1.0 - tqDark);`}
        float tqRim = pow(1.0 - tqFace, 4.0) * (1.0 - 0.65 * vTqHead);
        reflectedLight.directSpecular += ${rim} * tqRim * (1.0 - tqDark);
      }`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'tq-char-' + (isPlayer ? 'p' : 'e') + (monkGold ? 'g' : '') + (suit ? 's' : '') + (hemp ? 'h' : '') + (cut ? 'c' : '');
  m.needsUpdate = true;
}
