import React from 'react';
import {createRoot} from 'react-dom/client';
import {Canvas,useFrame} from '@react-three/fiber';
import {KuhanLava} from '../src/render/KuhanLava';

import {Rig} from '../src/render/Rig';
import {Sim} from '../src/game/sim';
import {fresh} from '../src/game/progress';
import {ROOMS} from '../src/game/interiors';
import {realmById,realmFloor} from '../src/game/realms';
const s=new Sim(fresh());
const r=realmById('icecave')!;
const monk=s.fighters[s.snow.monk] as any;
const room=ROOMS[monk.room];
s.indoor=room.id;
s.player.pos=[r.ox-2,realmFloor(r,r.ox-2,r.oz-18),r.oz-18];
monk.yaw=Math.PI; monk.giant.awake=true;
(globalThis as any).monkReady=()=>!!(globalThis as any).__T2_OBJ?.[monk.id];
(globalThis as any).heat=(time:number)=>{monk.giant.phase=3;monk.giant.lavaT=time;monk.hp=monk.maxHp*0.45;};
function Camera(){
 useFrame(({camera})=>camera.lookAt(monk.pos[0],monk.pos[1]+1.35,monk.pos[2]));
 return null;
}
createRoot(document.getElementById('root')!).render(
 <Canvas dpr={1} camera={{position:[r.ox-2.5,3,r.oz-17.6],fov:55,near:0.1,far:70}}>
  <color attach="background" args={['#181d26']}/>
  <Camera/>
  <ambientLight intensity={0.68}/>
  <directionalLight position={[r.ox-4,8,r.oz-20]} color="#d6eaff" intensity={1.6}/>
  <mesh position={[r.ox,-0.48,r.oz-16]} rotation={[-Math.PI/2,0,0]}>
    <planeGeometry args={[65,62]}/><meshStandardMaterial color="#304c65"/>
  </mesh>
  <Rig sim={s} id={monk.id}/>
  <KuhanLava sim={s}/>
 </Canvas>
);
