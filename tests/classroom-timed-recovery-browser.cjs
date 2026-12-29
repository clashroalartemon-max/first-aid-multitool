'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=data=>({name:'timed.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 const q=id=>p.locator('#'+id),click=id=>q(id).click(),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function snap(){const [d]=await Promise.all([p.waitForEvent('download'),click('timedExport')]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 const cell=n=>q('timedGrid').getByRole('button',{name:'Ячейка '+n,exact:true});
 await p.goto(base+'/lab/classroom/workshop.html');await q('timedPersist').check();await click('timedSample');await q('timedItem').selectOption('OBJ-B');await p.reload();assert.equal(await q('timedItem').inputValue(),'OBJ-B');
 await click('timedBefore');await cell(1).click();await p.reload();await wait('timedSummary',/Замер прерван/);assert.equal(await q('timedBefore').isDisabled(),true);
 const stopped=await snap();assert.deepEqual(stopped.before.map(x=>x.cell),[1]);assert.equal(stopped.result.delta,null);
 p.once('dialog',d=>d.accept());await click('timedReset');await click('timedBefore');await cell(5).click();const before=await snap();
 await p.reload();assert.equal(await q('timedReview').isEnabled(),true);assert.deepEqual(await snap(),before);
 await click('timedReview');await p.reload();assert.equal(await q('timedAfter').isEnabled(),true);assert.ok(await q('timedGrid').getByRole('button',{name:/Ячейка 5 • OBJ-B/}).isVisible());
 await click('timedAfter');await cell(5).click();const done=await snap();assert.ok(Number.isSafeInteger(done.result.delta));await p.reload();assert.deepEqual(await snap(),done);
 await q('timedRestore').setInputFiles(file({...done,scope:'physical'}));await wait('timedStatus',/Отклонено/);assert.deepEqual(await snap(),done);
 p.once('dialog',d=>d.dismiss());await q('timedRestore').setInputFiles(file(stopped));await wait('timedStatus',/Отменено/);assert.deepEqual(await snap(),done);
 p.once('dialog',d=>d.accept());await q('timedRestore').setInputFiles(file({...before,result:{delta:999}}));await wait('timedStatus',/восстановлен/);assert.deepEqual(await snap(),before);
 await p.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='firstaid-classroom-kit-timed-v12')throw Error('quota fixture');return old.call(this,k,v)}});
 await click('timedReview');await wait('timedStorage',/Сохранение не удалось/);assert.equal(await q('timedPersist').isChecked(),false);assert.equal((await snap()).reviewed,true);assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-classroom-kit-timed-v12')),null);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);console.log('PASS timed map reload (preparation, active wrong cell, before, reviewed, after), strict import/derived recalculation, cancel, quota, mobile, zero errors/external');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
