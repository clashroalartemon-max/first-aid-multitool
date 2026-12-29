'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=(name,raw)=>({name,mimeType:name.endsWith('.csv')?'text/csv':'application/json',buffer:Buffer.isBuffer(raw)?raw:Buffer.from(typeof raw==='string'?raw:JSON.stringify(raw))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780},reducedMotion:'reduce'}),a=await c.newPage(),b=await c.newPage(),errors=[];
 c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 for(const p of [a,b]){p.on('pageerror',e=>errors.push(e.message));await p.goto(base+'/lab/classroom/workshop.html')}
 const q=(p,id)=>p.locator('#'+id),wait=(p,id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function active(p,id){await p.bringToFront();await p.waitForFunction(()=>document.visibilityState==='visible',null,{timeout:10000});await p.waitForFunction(id=>{const el=document.getElementById(id);return el&&!el.disabled},id,{timeout:10000});await q(p,id).scrollIntoViewIfNeeded()}
 async function consumed(p,id){await p.waitForFunction(id=>document.getElementById(id)?.files?.length===0,id,{timeout:15000})}
 async function key(p,id){await active(p,id);await q(p,id).focus();await p.keyboard.press('Enter')}
 async function snap(p,id){await active(p,id);const[d]=await Promise.all([p.waitForEvent('download',{timeout:60000}),q(p,id).click()]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 async function reject(p,id,status,f){await q(p,id).setInputFiles(f);await consumed(p,id);await wait(p,status,/Отклонено/)}
 await q(a,'gateCode').fill('K7ABC1');await key(a,'gateStart');await q(a,'gatePersist').check();
 await q(b,'gateCode').fill('K7XYZ2');await key(b,'gateStart');await q(b,'gatePersist').check();
 await q(a,'gateReady').fill('2');await q(a,'gateSize').fill('2');const pa=await snap(a,'gateSave'),duplicate=await snap(a,'gateSave');assert.deepEqual(duplicate,pa);assert.equal(duplicate.revision,1);
 const before=await snap(a,'gateSnapshot');assert.equal(before.packets.length,1);assert.equal((await snap(b,'gateSnapshot')).packets.length,0);assert.equal((await snap(b,'gateSnapshot')).session,'K7XYZ2');
 // Duplicate UTF-8 JSON key, invalid UTF-8 and hard byte ceiling must leave previous exact snapshot.
 const raw=JSON.stringify(before);
 for(const f of [file('dup.json',raw.replace('"schema":','"schema":"other","schema":')),file('bad.json',Buffer.from([0x7b,0xc3,0x28,0x7d])),file('too-big.json',' '.repeat(16385)),file('bom.json','\ufeff'+raw)]){await reject(a,'gateRestore','gateStatus',f);assert.deepEqual(await snap(a,'gateSnapshot'),before)}
 const pb={...pa,room:'B'};await q(a,'gateImport').setInputFiles(file('room.json',pb));await consumed(a,'gateImport');await wait(a,'gateStage',/пауза 2/);assert.equal(await a.evaluate(()=>document.activeElement.id),'gateStage');assert.equal(await q(a,'gateReady').inputValue(),'');
 await key(a,'gateSave');await wait(a,'gateStatus',/Отклонено/);assert.equal((await snap(a,'gateSnapshot')).packets.length,2);
 // Simulate pending read then replace current session before read resolves.
 await a.evaluate(()=>{const old=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(this.name!=='slow.json')return old.call(this);return new Promise(resolve=>{window.__resolveRead=()=>old.call(this).then(resolve)})}});
 await q(a,'gateRestore').setInputFiles(file('slow.json',before));await a.waitForFunction(()=>typeof window.__resolveRead==='function');
 await q(a,'gateCode').fill('K7NEW1');a.once('dialog',d=>d.accept());await key(a,'gateStart');await a.evaluate(()=>window.__resolveRead());await consumed(a,'gateRestore');await wait(a,'gateStage',/K7NEW1/);
 assert.equal((await snap(a,'gateSnapshot')).session,'K7NEW1');assert.equal((await snap(a,'gateSnapshot')).packets.length,0);
 // Closed wait round: malformed/oversized imports and cancellation unchanged.
 const w=await c.newPage();w.on('pageerror',e=>errors.push(e.message));await w.goto(base+'/lab/classroom/workshop.html');await w.bringToFront();await key(w,'liveStart');await key(w,'liveZero');await wait(w,'liveBoard',/^Закрыт/);const closed=await snap(w,'liveExport');
 for(const f of [file('big.json',' '.repeat(2097153)),file('bad.json','{"schema":'),file('dupe.json',JSON.stringify(closed).replace('"scope":','"scope":"foreign","scope":'))]){await reject(w,'liveRestore','liveStatus',f);assert.deepEqual(await snap(w,'liveExport'),closed)}
 w.once('dialog',d=>d.dismiss());await q(w,'liveRestore').setInputFiles(file('valid.json',closed));await consumed(w,'liveRestore');await wait(w,'liveStatus',/Отменено/);assert.deepEqual(await snap(w,'liveExport'),closed);
 // Timed map: malformed/oversize report and invalid map rejected.
 await key(w,'timedSample');await key(w,'timedBefore');await q(w,'timedGrid').getByRole('button',{name:'Ячейка 1',exact:true}).focus();await w.keyboard.press('Enter');const timed=await snap(w,'timedExport');
 for(const f of [file('big.json',' '.repeat(32769)),file('bad.json','{}'),file('bom.json','\ufeff'+JSON.stringify(timed))]){await reject(w,'timedRestore','timedStatus',f);assert.deepEqual(await snap(w,'timedExport'),timed)}
 await reject(w,'timedMap','timedStatus',file('big.json',' '.repeat(4097)));assert.deepEqual(await snap(w,'timedExport'),timed);
 // CSV: reject malformed CSV and upper byte limit, retaining exact prior audit.
 await key(w,'csvSample');await q(w,'csvMarkerId').fill('1');await q(w,'csvMarkerTime').fill('250');await key(w,'csvMark');const csv=await snap(w,'csvAudit');
 for(const f of [file('big.csv',' '.repeat(100001)),file('invalid.csv','atMs,type,unit,value\n0,stage,count,1\n'),file('bad.csv',Buffer.from([0xc3,0x28]))]){await reject(w,'csvFile','csvStatus',f);assert.deepEqual(await snap(w,'csvAudit'),csv)}
 for(const f of [file('big.json',' '.repeat(1048577)),file('bad.json','{"schema":'),file('dup.json',JSON.stringify(csv).replace('"synthetic":','"synthetic":false,"synthetic":'))]){await reject(w,'csvRestore','csvStatus',f);assert.deepEqual(await snap(w,'csvAudit'),csv)}
 // Same-context tabs remain isolated, including after a change in the other.
 await b.reload();assert.equal((await snap(b,'gateSnapshot')).session,'K7XYZ2');assert.equal((await snap(a,'gateSnapshot')).session,'K7NEW1');
 for(const p of [a,b,w])assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);
 console.log('PASS stress: two same-context independent tabs; unchanged readiness rev1, next-stage old-value cleared, keyboard focus; 17 malformed/oversize imports preserve state; delayed read stale after new session ignored; cancellation; 320px, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
