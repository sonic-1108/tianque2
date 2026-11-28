const {chromium}=require(process.env.PW);
const fs=require('node:fs');
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    fs.mkdirSync(process.env.FRAMES,{recursive:true});
    const p=await b.newPage({viewport:{width:720,height:480}});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error/.test(m.text())) errors.push(m.text());});
    await p.goto('http://127.0.0.1:4173/tianque2/river-preview.html',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>globalThis.__T2_OBJ?.[1] && globalThis.draws>2,null,{timeout:60000});
    for(const [id,night] of [['jcross',false],['jundertow',true],['dive',false]]) {
      await p.evaluate(([id,night])=>globalThis.show(id,night),[id,night]);
      await p.waitForTimeout(550);
      await p.screenshot({path:process.env.FRAMES+'/'+id+'-wind.jpg'});
      await p.evaluate(()=>globalThis.impact());
      await p.waitForTimeout(320);
      await p.screenshot({path:process.env.FRAMES+'/'+id+'-impact.jpg'});
    }
    if(errors.length) throw new Error(errors.join('\n'));
    console.log('Six rendered browser frames passed without shader errors.');
  } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
