// The finish: bloom on bright things (snow in the sun, fire, gold), filmic tone mapping, a soft vignette.
// A scrub pass first, so one bad pixel can't be blurred over the whole screen by the bloom (the old game's black screens).
import * as THREE from 'three';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GFX, useGfx } from './gfx';
import { useFrame, useThree } from '@react-three/fiber';
import { HAZE } from './vfx/haze';
import { HazeEffect } from './vfx/hazeEffect';
import type { Sim } from '../game/sim';
import { ROOMS } from '../game/interiors';
import { EffectComposer, Bloom, Vignette, ToneMapping } from '@react-three/postprocessing';
import { EffectComposer as Composer, Effect, Pass, ToneMappingMode } from 'postprocessing';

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

/** 低: no post pass at all; the renderer does the tone curve itself (and gives it back to the post pass after) */
function PlainTone() {
  const gl = useThree((t) => t.gl);
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    return () => {
      gl.toneMapping = THREE.NoToneMapping;
    };
  }, [gl]);
  return null;
}
export function Post({ sim }: { sim: Sim }) {
  const lv = useGfx();
  const composer = useRef<Composer>(null);
  const dpr = useThree(s => s.viewport.dpr);
  const size = useThree(s => s.size);
  // A change in pixel ratio does not necessarily change the CSS viewport.
  useEffect(() => { composer.current?.setSize(size.width, size.height); }, [dpr, size]);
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
  if (lv === 'low') return <PlainTone />;
  return (
    <>
    {lv === 'high' && <HazeLayer effect={haze} />}
    <EffectComposer ref={composer} multisampling={lv === 'high' && GFX.pick !== 'uhd' && !(GFX.pick === 'auto' && GFX.balanced) ? 2 : 0}>
      <primitive object={sanitize} />
      {lv === 'high' ? <primitive object={haze} /> : <></>}
      {/* effects are drawn above white (toneMapped off), so they bloom; the threshold keeps sunlit snow from glowing */}
      <Bloom mipmapBlur intensity={0.61} luminanceThreshold={1.02} luminanceSmoothing={0.24} />
      <ToneMapping mode={realm ? ToneMappingMode.NEUTRAL : ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.4} darkness={0.24} />
    </EffectComposer>
    </>
  );
}
