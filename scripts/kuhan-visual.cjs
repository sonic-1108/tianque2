const {chromium}=require(process.env.PW);
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  fs.mkdirSync(process.env.FRAMES,{recursive:true});
  const p=await browser.newPage({viewport:{width:840,height:560}});
  const errors=[];
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message);});
  p.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error/.test(m.text())){console.log(m.text());errors.push(m.text());}});
  await p.goto('http://127.0.0.1:4173/tianque2/kuhan-preview.html',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>globalThis.monkReady?.()&&globalThis.__T2_REALM_LOADED?.('icecave'),null,{timeout:75000});
  await p.waitForTimeout(800);
  await p.screenshot({path:process.env.FRAMES+'/ice.png'});
  await p.evaluate(()=>globalThis.heat(6));
  await p.waitForTimeout(260);
  await p.screenshot({path:process.env.FRAMES+'/fire-early.png'});
  await p.evaluate(()=>globalThis.heat(37));
  await p.waitForTimeout(260);
  await p.screenshot({path:process.env.FRAMES+'/fire-late.png'});
  if(errors.length) throw new Error(errors.join('\n'));
  console.log('Actual cave, monk model, early and late lava rendered.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
