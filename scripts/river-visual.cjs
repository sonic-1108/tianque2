const { chromium } = require(process.env.PW);
const fs = require('node:fs');
const root = process.env.FRAMES;
fs.mkdirSync(root, {recursive:true});
(async () => {
  const b = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const p=await b.newPage({viewport:{width:800,height:480}});
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    p.on('console', m=>{if(m.type()==='error' && /WebGLProgram|Shader Error|VALIDATE_STATUS/.test(m.text())) errors.push(m.text());});
    await p.addInitScript(()=>{globalThis.__T2_NOCARD=true;});
    await p.goto('http://127.0.0.1:4173/tianque2/?river-test='+Date.now(),{waitUntil:'domcontentloaded',timeout:45000});
    await p.locator('.pick.wanderer').click({timeout:45000});
    await p.waitForFunction(()=>globalThis.__T2?.time>0.3,null,{timeout:90000});
    await p.evaluate(()=>{
      const S=globalThis.__T2, f=S.fighters[S.end.jiao];
      globalThis.testMoves=[...globalThis.__T2_GIANTS.jiao.moves];
      globalThis.__T2_CAM.dist=14;
      globalThis.__T2_CAM.pitch=0.38;
      const q=globalThis.__T2_GROUND;
      S.worldT=150;
      S.player.pos=[208,q(208,-178),-178];
      S.player.maxHp=S.player.hp=100000;
      S.progress.quest.idx=999;
      S.note=null;
      f.benched=false;
    });
    await p.waitForFunction(()=>!!globalThis.__T2_OBJ?.[globalThis.__T2.end.jiao],null,{timeout:90000});
    await p.addStyleTag({content:'.lockhint{display:none}'});
    for(const id of ['jtail','jcross','jundertow','dive']){
      await p.evaluate(id=>{
        const S=globalThis.__T2,f=S.fighters[S.end.jiao],q=globalThis.__T2_GROUND,move=globalThis.testMoves.find(m=>m.id===id);
        globalThis.__T2_GIANTS.jiao.moves=[move];
        f.benched=false; f.pos=[208,q(208,-187),-187]; f.vel=[0,0,0]; f.yaw=Math.PI;
        f.lastMove=''; f.hp=f.maxHp*(move.phase===3?0.3:move.phase===2?0.5:0.9);
        Object.assign(f.giant,{move:null,phase:move.phase,cd:0,open:0,roarT:0,awake:true});
        S.teles=[];
        for(const id of [...f.giant.helpers,...f.giant.adds,...S.end.pirates]) S.fighters[id].benched=true;
        const start=id==='spout'||id==='tide'?[208,-195]:[208,-179];
        S.player.pos=[start[0],q(...start),start[1]];
        S.player.vel=[0,0,0]; S.player.hp=S.player.maxHp;
        globalThis.__T2_CAM.yaw=start[1]<-187?Math.PI:0;
        S.giantFight=f.id;
      },id);
      await p.waitForFunction(id=>{const S=globalThis.__T2, m=S.fighters[S.end.jiao].giant.move; return m?.m.id===id&&m.t>=m.m.wind+0.18;},id,{timeout:70000});
      const result=await p.evaluate(()=>{const S=globalThis.__T2,f=S.fighters[S.end.jiao],m=f.giant.move;return {id:m?.m.id,sec:m?.t,marks:S.teles.length,hp:S.player.hp,mesh:!!globalThis.__T2_OBJ?.[f.id],draws:globalThis.__T2_INFO?.calls};});
      console.log(JSON.stringify(result));
      if (!result.mesh || !result.draws) throw new Error('No rendered scene for '+id);
      await p.screenshot({path:root+'/'+id+'.jpg',type:'jpeg',quality:80,timeout:15000});
    }
    if(errors.length) throw new Error(errors.join('\n'));
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
