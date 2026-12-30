'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4327').replace(/\/$/,'');
const baseline=process.env.MEASURE_BASELINE==='1';
async function run(b,lang,mode){
 const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),errors=[],foreign=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))foreign.push(r.url())});
 let release,seen;const hold=new Promise(r=>release=r),entered=new Promise(r=>seen=r);
 try{
 await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0')},lang);
 await p.route('**/scenarios/bank.json*',async r=>{seen();await hold;await r.continue()});
 await p.goto(base+'/reference.html?atlas=cpr#reference-atlas',{waitUntil:'domcontentloaded'});await entered;
 await p.waitForFunction(l=>document.documentElement.lang===l,lang);await p.evaluate(()=>document.fonts.ready);
 const search=p.locator('#reference-search');
 if(mode==='type'){
  await search.click();await p.keyboard.type(lang==='zh'?'ABC':'CPR');await search.press('ArrowLeft');
  await p.mouse.wheel(0,100);await p.waitForTimeout(100);
 }else if(mode==='wheel'){
  await p.mouse.move(350,550);await p.mouse.wheel(0,500);await p.waitForTimeout(100);
 }
 const read=()=>p.evaluate(()=>{const s=document.querySelector('#reference-search');return {focus:document.activeElement?.id,scroll:window.scrollY,query:s.value,caret:s.selectionStart,end:s.selectionEnd,heading:document.getElementById('reference-atlas-title').getBoundingClientRect().top}});
 const before=await read();release();await p.locator('#reference-atlas-topics button[aria-pressed=true]').first().waitFor();await p.waitForLoadState('networkidle');
 const after=await read();console.log(JSON.stringify({lang,mode,before,after,errors,foreign}));
 assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
 assert.equal(await p.locator('#reference-atlas-topics button[aria-pressed=true]').count(),1);
 if(mode==='none'){assert.equal(after.focus,'reference-atlas');assert.ok(after.heading>=0&&after.heading<844);}
 if(mode==='type'){assert.equal(before.focus,'reference-search');assert.equal(before.caret,2);assert.equal(before.query,lang==='zh'?'ABC':'CPR');assert.equal(after.query,before.query);assert.equal(after.caret,before.caret);if(!baseline){assert.equal(after.focus,before.focus);assert.ok(Math.abs(after.scroll-before.scroll)<=120 && after.heading<0,'native search scroll not reset to atlas heading');}}
 if(mode==='wheel'&&!baseline){assert.notEqual(after.focus,'reference-atlas');assert.ok(after.scroll>before.scroll-120,'native wheel scroll not reset to atlas heading');}
 }finally{release();await c.close()}
}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{for(const lang of ['ru','en','zh'])for(const mode of ['type','wheel','none'])await run(b,lang,mode)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
