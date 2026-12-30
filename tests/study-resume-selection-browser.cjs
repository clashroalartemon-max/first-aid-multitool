'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('fs');
const base=process.env.SMOKE_BASE_URL,baseline=process.env.STUDY_BASELINE==='1';assert.ok(base.startsWith('http://127.0.0.1:'));
(async()=>{const b=await chromium.launch({args:[]});try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:640},acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await c.addInitScript(()=>{const orig=File.prototype.arrayBuffer;window.__reads=0;File.prototype.arrayBuffer=function(){if(this.name!=='held.json')return orig.call(this);const self=this;window.__reads++;return new Promise((resolve,reject)=>window.__release=()=>orig.call(self).then(resolve,reject))}});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});const probe=await p.evaluate(()=>new URL('__group22-transport-'+Date.now()+'.txt',location.href).href);assert.equal(await p.evaluate(async u=>{try{return(await fetch(u,{cache:'no-store'})).status}catch{return null}},probe),404);await c.setOffline(true);await p.waitForFunction(async u=>{try{await fetch(u+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});
 const q=id=>p.locator('#'+id),focus=()=>p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id})),geometry=()=>p.evaluate(()=>({scroll:document.documentElement.scrollWidth,root:getComputedStyle(document.documentElement).fontSize,body:getComputedStyle(document.body).fontSize}));
 async function key(id,k='Enter'){await q(id).focus();await p.keyboard.press(k)}
 async function dl(){await p.bringToFront();await q('pause').focus();const[d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.keyboard.press('Enter')]);return fs.readFileSync(await d.path())}
 async function large(){await p.evaluate(()=>{document.documentElement.style.fontSize='200%';document.body.style.fontSize='32px'});assert.equal((await geometry()).root,'32px');assert.equal((await geometry()).body,'32px');assert.equal((await geometry()).scroll,320)}
 async function go(route){const url=base+'/'+route+'#adaptive';const res=p.url()===url?await p.reload():await p.goto(url);assert.ok(res.ok()&&res.fromServiceWorker());await q('run').waitFor({timeout:60000});await large()}
 async function details(){await p.locator('#page details summary').focus();await p.keyboard.press('Enter');await q('resume').waitFor();assert.equal((await geometry()).scroll,320)}
 async function choose(buf,name){await q('resume').setInputFiles({name,mimeType:'application/json',buffer:buf})}
 const paths=['lab/study/index.html','plan2-study.html'];
 for(const route of paths){
  await go(route);await key('run');await p.locator('[name=level]').first().check();await p.locator('[name=choice]').first().check();await p.locator('[name=proof7]').first().check();await key('check7');const pause=await dl(),doc=JSON.parse(pause);assert.equal(doc.code,'710');assert.deepEqual(doc.steps,[[0,0,0]]);
  await go(route);await details();await q('resume').focus();await choose(pause,'held.json');await p.waitForFunction(()=>window.__reads===1);const status=await q('resume-status').innerText();console.log('PENDING',route,JSON.stringify(status));
  await q('variant').focus();await p.keyboard.press('ArrowDown');assert.equal(await q('ticket').innerText(),'720');assert.equal((await focus()).id,'variant');
  await p.evaluate(()=>window.__release());
  if(baseline){await p.locator('[name=level]').first().waitFor();assert.equal(await q('ticket').count(),0);const resumed=JSON.parse(await dl());assert.deepEqual(resumed,doc);console.log('REPRODUCED late checked pause overrides newer keyboard assignment 720 with 710',route);continue}
  await p.waitForFunction(()=>document.querySelector('#resume-status')?.textContent.includes('отменено'));await p.evaluate(()=>new Promise(requestAnimationFrame));assert.equal(await q('ticket').innerText(),'720');assert.equal((await focus()).id,'variant');assert.equal(await q('run').isVisible(),true);
  // Explicitly select the old file again; restore its checked rows exactly.
  await choose(pause,'valid-pause.json');await p.locator('[name=level]').first().waitFor();assert.deepEqual(JSON.parse(await dl()),doc);
  // Further races: focus select, typed code and explicit cancel.
  await go(route);await details();await choose(pause,'held.json');await p.waitForFunction(()=>window.__reads===1);await q('focus').focus();await p.keyboard.press('ArrowDown');assert.equal(await q('ticket').innerText(),'711');await p.evaluate(()=>window.__release());await q('resume-status').getByText(/отменено/).waitFor();assert.equal((await focus()).id,'focus');
  await choose(pause,'held.json');await p.waitForFunction(()=>window.__reads===2);await q('code').focus();await p.keyboard.type('735');await p.evaluate(()=>window.__release());await q('resume-status').getByText(/отменено/).waitFor();assert.equal(await q('code').inputValue(),'735');assert.equal((await focus()).id,'code');await key('apply-code');assert.equal(await q('ticket').innerText(),'735');
  await choose(pause,'held.json');await p.waitForFunction(()=>window.__reads===3);await key('cancel-resume');await p.evaluate(()=>window.__release());await q('resume-status').getByText(/отменено/).waitFor();assert.equal((await focus()).id,'resume');assert.equal(await q('ticket').innerText(),'735');assert.equal(await q('run').isVisible(),true);
  // Localized status strings across same active exercise, no exercise source change.
  await q('study-language').selectOption('en');assert.match(await q('resume-status').innerText(),/canceled/i);await q('study-language').selectOption('zh');assert.match(await q('resume-status').innerText(),/取消/);await q('study-language').selectOption('ru');assert.equal((await geometry()).scroll,320);
  await choose(pause,'valid-pause.json');await p.locator('[name=level]').first().waitFor();assert.deepEqual(JSON.parse(await dl()),doc);
  console.log('PASS newer variant/focus/code/cancel preserve chosen assignment and keyboard focus; explicit old pause restores checked rows exactly',route);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual offline SW navigation, transport failure, 320px root/body 200%, no JS/external requests');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
