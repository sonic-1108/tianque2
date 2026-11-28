import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LAVA_TILE, lavaTiles, lavaTime } from '../game/kuhanLava';
import type { Sim } from '../game/sim';
import { realmById, realmFloor } from '../game/realms';

export function KuhanLava({ sim }: { sim: Sim }) {
  const mesh = useRef<THREE.Mesh>(null);
  const heat = useRef<THREE.PointLight>(null);
  const { geometry, material } = useMemo(() => {
    const tiles = lavaTiles();
    const geo = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(LAVA_TILE, LAVA_TILE).rotateX(-Math.PI / 2);
    geo.index = plane.index;
    geo.attributes = plane.attributes;
    const offsets = new Float32Array(tiles.length * 4);
    const elevations = new Float32Array(tiles.length * 4);
    const cave = realmById('icecave');
    tiles.forEach(({ x, y, z, starts }, i) => {
      offsets.set([x, y + 0.055, z, starts], i * 4);
      if (!cave) return;
      for (let n = 0; n < 4; n++) {
        const vert = plane.attributes.position;
        elevations[i * 4 + n] = realmFloor(cave, x + vert.getX(n), z + vert.getZ(n)) - y;
      }
    });
    geo.setAttribute('lavaOffset', new THREE.InstancedBufferAttribute(offsets, 4));
    geo.setAttribute('lavaHeight', new THREE.InstancedBufferAttribute(elevations, 4));
    geo.instanceCount = tiles.length;
    const mat = new THREE.ShaderMaterial({
      uniforms: { elapsed: { value: -1 } },
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: `
        attribute vec4 lavaOffset;
        attribute vec4 lavaHeight;
        uniform float elapsed;
        varying vec2 floorPoint;
        varying float life;
        void main() {
          life = elapsed - lavaOffset.w;
          vec3 p = position + lavaOffset.xyz;
          p.y += mix(mix(lavaHeight.z, lavaHeight.w, uv.x), mix(lavaHeight.x, lavaHeight.y, uv.x), uv.y);
          floorPoint = p.xz;
          gl_Position = life < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float elapsed;
        varying vec2 floorPoint;
        varying float life;
        void main() {
          vec2 q = (floorPoint - vec2(4400.0)) * 2.2;
          float ripple = sin(q.x + sin(q.y * 1.2 - elapsed * 0.7)) + sin(q.y * 0.8 + sin(q.x * 0.66 + elapsed * 0.38));
          float vein = 1.0 - smoothstep(0.035, 0.23, abs(ripple));
          vec3 dark = vec3(0.22, 0.018, 0.006);
          vec3 hot = mix(vec3(0.88, 0.11, 0.015), vec3(1.0, 0.55, 0.04), vein);
          vec3 color = mix(dark, hot, smoothstep(0.0, 1.3, life));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });
    return { geometry: geo, material: mat };
  }, []);
  useLayoutEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(() => {
    const t = lavaTime(sim);
    if (mesh.current) mesh.current.visible = t >= 0;
    material.uniforms.elapsed.value = t;
    if (heat.current) {
      heat.current.visible = t >= 0;
      heat.current.intensity = t < 0 ? 0 : Math.min(90, t * 10) * (0.9 + Math.sin(t * 4) * 0.1);
    }
  });
  const cave = realmById('icecave');
  return <>
    <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} visible={false} />
    {cave && <pointLight ref={heat} position={[cave.ox - 4, 3, cave.oz - 20]} color="#ff702c" distance={29} intensity={0} visible={false} />}
  </>;
}
