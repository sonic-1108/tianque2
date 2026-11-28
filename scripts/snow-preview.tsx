import React from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {Color,MeshStandardMaterial} from 'three';
import {TQ_DYE,applyCharacterShading} from '../src/render/characterShading';
import {TQ_DYE as oldDye,applyCharacterShading as oldShading} from './old-character-shading';

const old=new URLSearchParams(location.search).has('old');
const y=125;
for (const dye of [TQ_DYE,oldDye]) dye.a.value=dye.b.value=new Color('#667788');
const materials=[new MeshStandardMaterial({color:'#e89427'}),new MeshStandardMaterial({color:'#3bc8ad'})];
materials.forEach((material,i)=>(old?oldShading:applyCharacterShading)(material,i===0,false));
function Aim() {
 useFrame(({camera,gl})=>{
  camera.lookAt(0,y+1,0);
  (globalThis as any).draws=gl.info.render.calls;
 });
 return null;
}
createRoot(document.getElementById('root')!).render(
 <Canvas camera={{position:[0,y+1.45,6],near:0.1,far:40,fov:48}}>
  <color attach="background" args={['#445674']}/>
  <ambientLight intensity={0.75}/>
  <directionalLight position={[3,132,4]} intensity={1.1}/>
  <mesh position={[0,y-0.025,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[50,50]}/><meshStandardMaterial color="#b4c6df"/></mesh>
  <mesh position={[-1.2,y+0.95,0]} material={materials[0]}><capsuleGeometry args={[0.37,1.25,4,12]}/></mesh>
  <mesh position={[1.2,y+0.95,0]} material={materials[1]}><capsuleGeometry args={[0.37,1.25,4,12]}/></mesh>
  <Aim/>
 </Canvas>
);
