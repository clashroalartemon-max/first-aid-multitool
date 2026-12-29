'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=data=>({name:'waits.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
(async()=>{
 const browser=await chromium.launch({args:[]});
 try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 const q=id=>p.locator('#'+id),click=id=>q(id).click(),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function snap(){const [d]=await Promise.all([p.waitForEvent('download'),click('liveExport')]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 await p.goto(base+'/lab/classroom/workshop.html');
 await q('livePersist').check();await click('liveStart');await q('liveNecessary').selectOption('no');await click('liveBegin');await p.waitForTimeout(40);await click('liveEnd');
 await q('liveRole').selectOption('R2');await q('liveNeeds').selectOption('R3');await click('liveBegin');const active=await snap();assert.equal(active.rounds.before.active.length,1);
 await p.reload();await wait('liveBoard',/^Прерван/);assert.equal(await q('livePersist').isChecked(),true);assert.equal(await q('liveClose').isDisabled(),true);assert.equal(await q('liveStart').isDisabled(),true);
 const recovered=await snap();assert.equal(recovered.rounds.before.interrupted,true);assert.deepEqual(recovered.rounds.before.active,[]);assert.equal(recovered.rounds.before.intervals.length,1);assert.equal(recovered.comparison.before,null);
 // Malformed restore is atomic; cancelled restore leaves old journal unchanged.
 await q('liveRestore').setInputFiles(file({...active,scope:'physical'}));await wait('liveStatus',/Отклонено/);assert.deepEqual(await snap(),recovered);
 p.once('dialog',d=>d.dismiss());await q('liveRestore').setInputFiles(file(active));await wait('liveStatus',/Отменено/);assert.deepEqual(await snap(),recovered);
 p.once('dialog',d=>d.accept());await q('liveRestore').setInputFiles(file(active));await wait('liveStatus',/восстановлен/);assert.equal((await snap()).comparison.before,null);
 p.once('dialog',d=>d.accept());await click('liveReset');await click('liveStart');await click('liveZero');await q('liveRound').selectOption('after');await click('liveStart');await click('liveZero');const done=await snap();assert.ok(done.comparison.delta);assert.equal(done.comparison.delta.unnecessaryMs,0);
 await p.reload();await wait('liveBoard',/^Закрыт/);assert.equal(await q('liveRound').inputValue(),'after');assert.deepEqual(await snap(),done);
 // Write denial may not erase live records, removes stale copy and disables opt-in.
 await p.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='firstaid-classroom-live-waits-v12')throw Error('quota fixture');return old.call(this,k,v)}});
 await q('liveRound').selectOption('before');await wait('liveStorage',/Сохранение не удалось/);assert.equal(await q('livePersist').isChecked(),false);assert.deepEqual(await snap(),done);assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-classroom-live-waits-v12')),null);
 await p.addInitScript(snapshot=>{const key='firstaid-classroom-live-waits-v12';sessionStorage.setItem(key,JSON.stringify({schema:'classroom-waits-local-v1',rounds:snapshot.rounds,phase:'after'}));const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===key)throw Error('quota startup fixture');return old.call(this,k,v)}},done);
 await p.reload();await wait('liveStorage',/Сохранение не удалось/);assert.equal(await q('livePersist').isChecked(),false);assert.deepEqual(await snap(),done);assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-classroom-live-waits-v12')),null);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);
 console.log('PASS live waits real reload interruption, retained interval, strict atomic import/cancel, completed zero round trip, quota preserves memory, 320px, JS/external 0');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
