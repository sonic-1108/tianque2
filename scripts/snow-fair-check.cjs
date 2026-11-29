const {chromium}=require(process.env.PW);
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const b=await chromium.launch();
 try {
  fs.mkdirSync(process.env.FRAMES,{recursive:true});
  const page=await b.newPage({viewport:{width:900,height:680}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/tianque2/snow-fair-preview.html');
  const btn=(text)=>page.getByRole('button',{name:text,exact:true});
  const snap=(name)=>page.screenshot({path:process.env.FRAMES+'/'+name+'.png'});
  await btn('冰面寻路').waitFor();
  await snap('ice');
  await btn('换练习路线').click();
  await btn('↓ 南').click();
  await page.getByRole('status').filter({hasText:'到达对岸'}).waitFor();
  assert.equal(await page.evaluate(()=>testSim.progress.coins??0),0);
  await btn('雪行配重').click();
  for(const item of ['羊毛毯','干粮袋','应急包']) await page.getByLabel(new RegExp(item)).check();
  await btn('检查行囊').click();
  await page.getByRole('status').filter({hasText:'配重合格'}).waitFor();
  await snap('packs');
  await btn('巡山委托').click();
  await btn('交给守山人').click();
  await page.getByRole('status').filter({hasText:'委托交付'}).waitFor();
  assert.equal(await page.evaluate(()=>testSim.progress.bag.lotus),0);
  await btn('风中射靶').click();
  await page.setViewportSize({width:390,height:650});
  await snap('wind');
  for(let i=0;i<5;i++) await btn('放箭 · '+i+'/5').click();
  await btn('再来五箭').waitFor();
  assert.deepEqual(errors,[]);
  console.log('All four activities interacted with in Chromium.');
 } finally {await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
