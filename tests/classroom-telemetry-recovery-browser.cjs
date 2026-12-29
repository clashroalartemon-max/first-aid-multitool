'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=data=>({name:'audit.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 const q=id=>p.locator('#'+id),click=id=>q(id).click(),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function snap(){const [d]=await Promise.all([p.waitForEvent('download'),click('csvAudit')]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 await p.goto(base+'/lab/classroom/workshop.html');await q('csvPersist').check();await click('csvSample');await q('csvMarkerId').fill('2');await q('csvMarkerTime').fill('250');await click('csvMark');await q('csvMarkerId').fill('1');await q('csvMarkerTime').fill('0');await click('csvMark');const a=await snap();
 assert.deepEqual(a.markers,[{id:1,atMs:0},{id:2,atMs:250}]);assert.deepEqual(a.counts,{missing:1,zero:1,nonzero:2});
 await p.reload();await wait('csvStorage',/восстановлены/);assert.deepEqual(await snap(),a);
 await q('csvRestore').setInputFiles(file({...a,markers:[{id:1,atMs:0},{id:2,atMs:0}]}));await wait('csvStatus',/Отклонено/);assert.deepEqual(await snap(),a);
 p.once('dialog',d=>d.dismiss());await q('csvRestore').setInputFiles(file({...a,markers:[]}));await wait('csvStatus',/Отменено/);assert.deepEqual(await snap(),a);
 p.once('dialog',d=>d.accept());await q('csvRestore').setInputFiles(file({...a,counts:{missing:99},rows:[]}));await wait('csvStatus',/восстановлен/);assert.deepEqual(await snap(),a);
 await p.evaluate(()=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='firstaid-classroom-csv-audit-v12')throw Error('quota fixture');return old.call(this,k,v)}});
 await click('csvClearMarks');await wait('csvStorage',/Сохранение не удалось/);assert.equal(await q('csvPersist').isChecked(),false);assert.deepEqual((await snap()).markers,[]);assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-classroom-csv-audit-v12')),null);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);console.log('PASS synthetic audit reload, strict marker duplicate rejection, cancellation, derived recalc, quota memory, 320px, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
