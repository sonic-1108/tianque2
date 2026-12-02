// The finish: bloom on bright things (snow in the sun, fire, gold), filmic tone mapping, a soft vignette.
// A scrub pass first, so one bad pixel can't be blurred over the whole screen by the bloom (the old game's black screens).
import * as THREE from 'three';
import { useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { HAZE } from './vfx/haze';
import type { Sim } from '../game/sim';
import { ROOMS } from '../game/interiors';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { Effect, Pass, ToneMappingMode } from 'postprocessing';

class SanitizePass extends Pass {
  mat: THREE.ShaderMaterial;
  constructor() {
    super('SanitizePass');
    this.mat = new THREE.ShaderMaterial({
      uniforms: { inputBuffer: { value: null } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `uniform sampler2D inputBuffer; varying vec2 vUv;
        float ok(float v) { return (v >= 0.0 && v <= 2000.0) ? v : (v > 2000.0 ? 2000.0 : 0.0); }
        void main() { vec4 c = texture2D(inputBuffer, vUv); gl_FragColor = vec4(ok(c.r), ok(c.g), ok(c.b), 1.0); }`,
      depthWrite: false,
      depthTest: false,
    });
    this.fullscreenMaterial = this.mat;
  }
  render(renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget, outputBuffer: THREE.WebGLRenderTarget) {
    this.mat.uniforms.inputBuffer.value = inputBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.camera);
  }
}

/** 气浪: shifts the frame by the bent-air map (vfx/haze.ts), the far edge of the bend a hair redder (air as a lens) */
class HazeEffect extends Effect {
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

/** renders the bent-air map each frame, before the composer draws */
function HazeLayer({ effect }: { effect: HazeEffect }) {
  const gl = useThree((t) => t.gl);
  const camera = useThree((t) => t.camera);
  const size = useThree((t) => t.size);
  useFrame((_, dt) => {
    HAZE.update(Math.min(0.05, dt));
    const on = HAZE.render(gl, camera, size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio());
    effect.uniforms.get('hazeMap')!.value = HAZE.rt!.texture;
    effect.uniforms.get('uOn')!.value = on ? 1 : 0;
  });
  return null;
}

export function Post({ sim }: { sim: Sim }) {
  // (端详 once had a depth of field here; it focused behind the face it was meant to keep sharp, so it's gone)
  const sanitize = useMemo(() => new SanitizePass(), []);
  const haze = useMemo(() => new HazeEffect(), []);
  // in a 秘境 the splats already carry their painted light: a neutral curve keeps their colours as Atlas made them
  const [realm, setRealm] = useState(false);
  const was = useRef(false);
  useFrame(() => {
    const now = sim.indoor >= 0 && !!ROOMS[sim.indoor]?.realm;
    if (now !== was.current) {
      was.current = now;
      setRealm(now);
    }
  });
  return (
    <>
    <HazeLayer effect={haze} />
    <EffectComposer multisampling={2}>
      <primitive object={sanitize} />
      <primitive object={haze} />
      {/* effects are drawn above white (toneMapped off), so they bloom; the threshold keeps sunlit snow from glowing */}
      <Bloom mipmapBlur intensity={0.8} luminanceThreshold={0.9} luminanceSmoothing={0.2} />
      <ToneMapping mode={realm ? ToneMappingMode.NEUTRAL : ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.38} darkness={0.32} />
    </EffectComposer>
    </>
  );
}
