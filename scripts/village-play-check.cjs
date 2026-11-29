const {chromium}=require(process.env.PW);
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch();
 try{
  fs.mkdirSync(process.env.FRAMES,{recursive:true});
  const p=await b.newPage({viewport:{width:850,height:650}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const open=async game=>{await p.goto('http://127.0.0.1:4173/tianque2/village-play-preview.html?game='+game);await p.locator('.village-play').waitFor();};
  const button=name=>p.getByRole('button',{name,exact:true});
  const pass=()=>p.getByRole('status').filter({hasText:/达标 · 得/}).waitFor();
  const snap=name=>p.screenshot({path:process.env.FRAMES+'/'+name+'.png'});
  await open('market');
  await snap('market');
  for(const n of [10,10,8]) {
    const text=await p.locator('.village-play p').first().innerText();
    const m=text.match(/买了 (\d+) 个桃（每个 (\d+) 文）和 (\d+) 棵白菜（每棵 4 文），给你 (\d+) 文/);
    assert.ok(m);
    await button((Number(m[4])-m[1]*m[2]-m[3]*4)+' 文').click();
  }
  await pass();
  await open('music');
  await button('合上曲谱').click();
  for(const n of ['宫','角','商','羽','徵']) await button(n).click();
  await pass();
  await open('herbs');
  await p.getByLabel(/桂皮/).check(); await p.getByLabel(/陈皮/).check();
  await button('交给慧明').click();
  await pass();
  await open('smith');
  await snap('smith');
  for(let i=0;i<5;i++){
   await p.evaluate(step=>new Promise(resolve=>{
    const check=()=>{
     const box=document.querySelector('.village-play-timing');
     const el=[...document.querySelectorAll('button')].find(n=>n.textContent==='落锤 · '+step+'/5');
     if(el&&Math.abs(parseFloat(box.querySelector('i').style.left)-parseFloat(box.querySelector('span').style.left)-9)<4){el.click();resolve();}
     else requestAnimationFrame(check);
    };check();
   }),i);
  }
  await pass();
  await open('water');
  await p.setViewportSize({width:390,height:650});
  await snap('water');
  for(const i of [0,1,5,6,10,11,15]) for(let j=0;j<(4-(i*3+1)%4)%4;j++)
    await button(i===0?'旋转入水口':i===15?'旋转田口':'旋转第 '+(i+1)+' 格').click();
  await button('放水验渠').click();
  await pass();
  assert.deepEqual(errors,[]);
  console.log('All five village games completed in Chromium.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
