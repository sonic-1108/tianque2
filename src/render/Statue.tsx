// 土地公 (owner: the shrine's god was a few boxes): the Tripo statue (public/props/prop-tudigong.glb, a painted clay
// earth god seated on his stone throne), set in the shrine's niche outside and on his plinth inside. Tripo's model
// faces +x and sits centred on its origin, one unit tall.
import { useEffect, useRef, useState } from 'react';
import { capTextures, texCap } from './texcap';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { GLTFLoader, MeshoptDecoder } from 'three-stdlib';

const FILE = 'prop-tudigong.glb';
let cache: Promise<THREE.Group> | null = null;
function load() {
  if (!cache) {
    const L = new GLTFLoader();
    L.setMeshoptDecoder(typeof MeshoptDecoder === 'function' ? (MeshoptDecoder as any)() : MeshoptDecoder);
    cache = L.loadAsync(import.meta.env.BASE_URL + 'props/' + FILE).then((g) => {
      capTextures(g.scene, texCap('prop')); // (video memory: render/texcap.ts)
      g.scene.traverse((o: any) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      return g.scene;
    });
  }
  return cache;
}
/** the statue standing at x, y (its feet), z, facing `rot` (the way local +z faces), `h` metres tall; drawn only
 *  within `view` metres of the camera (when given) */
export function Tudigong({ x, y, z, rot, h, view }: { x: number; y: number; z: number; rot: number; h: number; view?: number }) {
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  const [near, setNear] = useState(!view);
  const ref = useRef<THREE.Object3D>(null);
  useFrame(({ camera }) => {
    if (!view) return;
    const d = Math.hypot(camera.position.x - x, camera.position.z - z);
    if (!near && d < view + 60) setNear(true);
    if (ref.current) ref.current.visible = d < view;
  });
  useEffect(() => {
    if (!near) return;
    let alive = true;
    load()
      .then((s) => alive && setObj(s.clone()))
      .catch((e) => console.warn('[tq2] statue', e));
    return () => {
      alive = false;
    };
  }, [near]);
  if (!obj) return null;
  // the model is centred: lift it by half its height; turn its front (+x) to the placement's front (+z)
  return <primitive ref={ref} object={obj} position={[x, y + h / 2, z]} rotation={[0, rot - Math.PI / 2, 0]} scale={h} />;
}
