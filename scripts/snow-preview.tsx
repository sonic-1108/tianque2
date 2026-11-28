import React, {Suspense,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame,useLoader} from '@react-three/fiber';
import {Box3, MeshStandardMaterial} from 'three';
import {GLTFLoader,MeshoptDecoder,SkeletonUtils} from 'three-stdlib';
import {applyCharacterShading} from '../src/render/characterShading';
import {applyCharacterShading as oldShading} from './old-character-shading';

const old=new URLSearchParams(location.search).has('old');
const y=125;
function Body({file,x,player}:{file:string;x:number;player:boolean}) {
  const g=useLoader(GLTFLoader,`/tianque2/models/${file}`, loader=>loader.setMeshoptDecoder(typeof MeshoptDecoder==='function'?(MeshoptDecoder as any)():MeshoptDecoder));
  const body=useMemo(()=>{
    const obj=SkeletonUtils.clone(g.scene);
    obj.updateMatrixWorld(true);
    const bounds=new Box3().setFromObject(obj), scale=2/(bounds.max.y-bounds.min.y);
    obj.traverse(o=>{
      if (!(o as any).isMesh) return;
      const mesh=o as any;
      mesh.frustumCulled=false;
      if(mesh.material instanceof MeshStandardMaterial) {
        mesh.material=mesh.material.clone();
        (old?oldShading:applyCharacterShading)(mesh.material,player,false);
      }
    });
    obj.scale.setScalar(scale);
    obj.position.set(x,y-bounds.min.y*scale,0);
    return obj;
  },[g,x,player]);
  useFrame(({camera,gl})=>{
    camera.lookAt(0,y+1,0);
    (globalThis as any).draws=gl.info.render.calls;
  });
  return <primitive object={body}/>;
}
createRoot(document.getElementById('root')!).render(
 <Canvas camera={{position:[0,y+1.45,6],near:0.1,far:40,fov:48}}>
  <color attach="background" args={['#445674']}/>
  <ambientLight intensity={0.75}/>
  <directionalLight position={[3,132,4]} intensity={1.1}/>
  <mesh position={[0,y-0.025,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[50,50]}/><meshStandardMaterial color="#b4c6df"/></mesh>
  <Suspense fallback={null}><Body file="wanderer_m.glb" x={-1.2} player/><Body file="comp-shimeng.glb" x={1.2} player={false}/></Suspense>
 </Canvas>
);
