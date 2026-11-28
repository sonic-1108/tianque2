import React from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame } from '@react-three/fiber';
import { GiantSerpent } from '../src/render/GiantSerpent';
import { WaterFx } from '../src/render/WaterFx';
import { Water } from '../src/render/Water';
import { WATER_U } from '../src/render/season';
import { GIANTS } from '../src/game/giants';
import { WATER_Y } from '../src/game/world';

const x=208,z=-187;
const f:any={id:1,pos:[x,-4.6,z],home:[x,z],vel:[0,0,0],hp:10000,maxHp:10000,yaw:Math.PI,actT:0,giant:{key:'jiao',phase:1,open:0,move:null}};
const player={id:0,pos:[x+8,-1,z+11],hp:1,vel:[0,0,0]};
const sim:any={player,fighters:[player,f],indoor:-1,teles:[]};
let t=0;
let rate=0;
function Update() {
  useFrame(({camera,gl},dt)=>{
    camera.lookAt(x-0.6,WATER_Y+0.7,z-4);
    t+=dt*rate;
    const move=f.giant.move;
    if(move) {
      move.t=t;
      f.actT=t;
      for(const m of sim.teles) m.t=t;
    }
    (globalThis as any).draws=gl.info.render.calls;
  },-3);
  return null;
}
(globalThis as any).show=(id:string,night:boolean)=>{
  const m=GIANTS.jiao.moves.find(x=>x.id===id)!;
  t=m.wind-0.35; rate=0; f.giant.move={m,t};
  f.giant.phase=m.phase;
  sim.teles=Array.from({length:m.n??1},(_,i)=>({
    owner:f.id,shape:m.shape,x,z,yaw:f.yaw+((i-(m.n??1)/2+0.5)*(m.spread??0)),
    r:m.r,r2:m.r2??0,t,wind:m.wind,color:GIANTS.jiao.color,
  }));
  WATER_U.uDay.value=night?0.08:0.85;
};
(globalThis as any).impact=()=>{
  t=f.giant.move.m.wind+0.045;
  rate=0;
};
createRoot(document.getElementById('root')!).render(
  <Canvas dpr={1} camera={{position:[x+10,5,z+12],fov:52,far:145}}>
    <color attach="background" args={['#233943']}/>
    <ambientLight intensity={0.35}/>
    <directionalLight color="#c4e2ff" position={[x-10,16,z-10]} intensity={0.75}/>
    <mesh position={[x,WATER_Y-0.7,z]} rotation={[-Math.PI/2,0,0]}>
      <planeGeometry args={[100,100]}/><meshStandardMaterial color="#264246"/>
    </mesh>
    <Update/>
    <Water/>
    <GiantSerpent sim={sim}/>
    <WaterFx sim={sim}/>
  </Canvas>
);
