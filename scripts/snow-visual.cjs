const {chromium}=require(process.env.PW);
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try {
  fs.mkdirSync(process.env.FRAMES,{recursive:true});
  const page=await browser.newPage({viewport:{width:640,height:420}});
  const fail=[];
  page.on('pageerror',e=>{console.log(e.message);fail.push(e.message);});
  page.on('console',m=>{if(m.type()==='error'&&/WebGLProgram|Shader Error/.test(m.text())) fail.push(m.text());});
  for(const [name,query] of [['before','?old'],['after','']]) {
   await page.goto('http://127.0.0.1:4173/tianque2/snow-preview.html'+query);
   await page.waitForFunction(()=>globalThis.draws>=3,null,{timeout:45000});
   await page.screenshot({path:process.env.FRAMES+'/'+name+'.png'});
  }
  if(fail.length) throw new Error(fail.join('\n'));
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
