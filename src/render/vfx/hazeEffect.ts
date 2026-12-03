// The post effect that shifts the finished frame by the bent-air map (vfx/haze.ts); Post.tsx mounts it, the scratch
// effect viewer (zz-fx.html) uses it as it is.
import * as THREE from 'three';
import { Effect } from 'postprocessing';

/** 气浪: shifts the frame by the bent-air map (vfx/haze.ts), the far edge of the bend a hair redder (air as a lens) */
export class HazeEffect extends Effect {
  constructor() {
    super(
      'HazeEffect',
      /* glsl */ `
      uniform sampler2D hazeMap;
      uniform float uOn;
      void mainUv(inout vec2 uv) {
        if (uOn > 0.5) uv += texture2D(hazeMap, uv).rg;
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        outputColor = inputColor;
        if (uOn > 0.5) {
          vec2 o = texture2D(hazeMap, uv).rg;
          float m = length(o);
          if (m > 0.0005) {
            outputColor.r = texture2D(inputBuffer, uv + o * 0.35).r;
            // the bent air catches a little light at its crest
            outputColor.rgb += vec3(0.9, 0.95, 1.0) * smoothstep(0.004, 0.02, m) * 0.05;
          }
        }
      }`,
      { uniforms: new Map<string, THREE.Uniform>([['hazeMap', new THREE.Uniform(null)], ['uOn', new THREE.Uniform(0)]]) },
    );
  }
}

