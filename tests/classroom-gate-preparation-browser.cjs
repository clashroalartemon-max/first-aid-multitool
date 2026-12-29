'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
(async()=>{
 const browser=await chromium.launch({args:[]});
 try{
 const contexts=await Promise.all([1,2].map(()=>browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:790}})));
 const pages=await Promise.all(contexts.map(c=>c.newPage())),errors=[];
 for(const p of pages){p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});await p.goto(base+'/lab/classroom/workshop.html')}
 const [a,b]=pages,q=(p,id)=>p.locator('#'+id),wait=(p,id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function dl(p,id){const [d]=await Promise.all([p.waitForEvent('download'),q(p,id).click()]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 await q(a,'gateCode').fill('K7ABC1');await q(a,'gateSizeA').fill('3');await q(a,'gateSizeB').fill('4');
 const setup=await dl(a,'gatePrepare');assert.equal(setup.sizeA,3);assert.equal(setup.sizeB,4);
 await q(b,'gateSetupOpen').setInputFiles(file('setup.json',setup));await wait(b,'gateAssignment',/A: 3 \/ B: 4/);await q(b,'gateRoom').selectOption('B');
 assert.equal(await q(a,'gateSize').inputValue(),'3');assert.equal(await q(b,'gateSize').inputValue(),'4');assert.equal(await q(a,'gateSize').evaluate(e=>e.readOnly),true);
 for(const p of pages)await q(p,'gatePersist').check();
 async function room(p,n){await q(p,'gateReady').fill(String(n));return dl(p,'gateSave')}
 async function importPkt(p,packet){await q(p,'gateImport').setInputFiles(file('room.json',packet))}
 const pa=await room(a,3),pb=await room(b,4);
 await importPkt(a,{...pb,ticket:'f'.repeat(32)});await wait(a,'gateStatus',/Другое назначение/);await wait(a,'gateStage',/пауза 1/);
 await importPkt(a,{...pb,size:3,ready:3});await wait(a,'gateStatus',/Размер комнаты/);
 await importPkt(a,pb);await wait(a,'gateStage',/пауза 2/);await importPkt(b,pa);await wait(b,'gateStage',/пауза 2/);
 assert.equal(await q(a,'gateReady').inputValue(),'');
 await q(a,'gateSetupOpen').setInputFiles(file('same.json',setup));await wait(a,'gateStatus',/Та же подготовка/);await wait(a,'gateStage',/пауза 2/);
 await a.reload();await wait(a,'gateStage',/пауза 2/);await wait(a,'gateAssignment',/A: 3 \/ B: 4/);assert.equal(await q(a,'gateSize').inputValue(),'3');
 await b.reload();await wait(b,'gateStage',/пауза 2/);assert.equal(await q(b,'gateRoom').inputValue(),'B');assert.equal(await q(b,'gateSize').inputValue(),'4');
 const snapshot=await dl(a,'gateSnapshot');assert.equal(snapshot.setup.ticket,setup.ticket);
 await q(a,'gateRestore').setInputFiles(file('bad.json',{...snapshot,setup:{...snapshot.setup,sizeB:3}}));await wait(a,'gateStatus',/Отклонено/);await wait(a,'gateStage',/пауза 2/);
 const secondSetup={...setup,ticket:'a'.repeat(32)};
 a.once('dialog',d=>d.dismiss());await q(a,'gateSetupOpen').setInputFiles(file('other.json',secondSetup));await wait(a,'gateStatus',/Отменено/);await wait(a,'gateStage',/пауза 2/);
 for(let stage=2;stage<=4;stage++){const x=await room(a,3),y=await room(b,4);await importPkt(a,y);await importPkt(b,x);for(const p of pages)await wait(p,'gateStage',stage===4?/Четыре паузы завершены/:new RegExp('пауза '+(stage+1)))}
 for(const p of pages)assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
 assert.deepEqual(errors,[]);console.log('PASS two isolated browser contexts, same preparation, staged exchange, wrong ticket/size/restore rejected, duplicate setup/cancel retain data, reload, complete four stages, 320px, no JS/external');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
