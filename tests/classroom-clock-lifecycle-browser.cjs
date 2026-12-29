'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true,viewport:{width:320,height:800},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 if(process.env.PWA_OFFLINE==='1'){await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await c.setOffline(true);await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000})}
 async function go(route){const r=await p.goto(base+route);assert.ok(r?.ok());if(process.env.PWA_OFFLINE==='1')assert.equal(r.fromServiceWorker(),true)}
 const q=id=>p.locator('#'+id),click=id=>q(id).click(),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 async function snap(id){const[d]=await Promise.all([p.waitForEvent('download'),click(id)]);return JSON.parse(fs.readFileSync(await d.path(),'utf8'))}
 async function reset(id){p.once('dialog',d=>d.accept());await click(id)}
 const setClock=t=>p.evaluate(t=>window.__qaClock=t,t);
 const cell=n=>q('timedGrid').getByRole('button',{name:'Ячейка '+n,exact:true});
 await go('/lab/classroom/workshop.html');
 // Intentional monotonic clock fault injection; no claim this happened on hardware.
 await p.evaluate(()=>{window.__qaClock=1000;Object.defineProperty(performance,'now',{value:()=>window.__qaClock,configurable:true})});
 await click('liveStart');await setClock(900);await click('liveZero');await wait('liveStatus',/раунд прерван/);let x=await snap('liveExport');assert.equal(x.rounds.before.closed,false);assert.equal(x.rounds.before.interrupted,true);assert.equal(x.comparison.before,null);
 await click('timedSample');await setClock(1000);await click('timedBefore');await setClock(900);await cell(1).click();await wait('timedStatus',/замер прерван/);let t=await snap('timedExport');assert.equal(t.interrupted,true);assert.deepEqual(t.before,[]);assert.equal(t.result.before,null);
 // Clock regression within positive elapsed preserves only already recorded interval/attempt.
 await reset('liveReset');await setClock(1000);await click('liveStart');await setClock(1100);await click('liveBegin');await setClock(1200);await click('liveEnd');await setClock(1300);await click('liveBegin');await setClock(1250);await click('liveEnd');await wait('liveStatus',/раунд прерван/);
 x=await snap('liveExport');assert.deepEqual(x.rounds.before.intervals.map(i=>[i.start,i.end]),[[100,200]]);assert.equal(x.rounds.before.elapsed,300);assert.deepEqual(x.rounds.before.active,[]);assert.equal(x.comparison.before,null);
 await reset('timedReset');await setClock(1000);await click('timedBefore');await setClock(1100);await cell(2).click();await setClock(1050);await cell(1).click();await wait('timedStatus',/замер прерван/);t=await snap('timedExport');assert.deepEqual(t.before,[{cell:2,elapsedMs:100}]);assert.equal(t.result.before,null);
 // Nonfinite start rejected without creating a timer; excessive duration interrupts rather than fabricating completion.
 await reset('liveReset');await setClock(null);await p.evaluate(()=>window.__qaClock=NaN);await click('liveStart');await wait('liveStatus',/Отклонено/);assert.equal((await snap('liveExport')).rounds.before.elapsed,null);
 await setClock(1000);await click('liveStart');await setClock(86401001);await click('liveZero');await wait('liveStatus',/раунд прерван/);assert.equal((await snap('liveExport')).comparison.before,null);
 // Actual pagehide with injected rollback uses last recorded elapsed, not an invented completion.
 await q('livePersist').check();await reset('liveReset');await setClock(1000);await click('liveStart');await setClock(1100);await click('liveBegin');await setClock(1200);await click('liveEnd');await setClock(1300);await click('liveBegin');await setClock(900);
 await go('/lab/classroom/index.html');await p.goBack();await wait('liveBoard',/Прерван/);x=await snap('liveExport');assert.equal(x.comparison.before,null);assert.equal(x.rounds.before.elapsed,300);assert.deepEqual(x.rounds.before.intervals.map(i=>[i.start,i.end]),[[100,200]]);
 // Real performance clock continues despite an intentionally rolled wall Date.now.
 await p.evaluate(()=>{delete performance.now;window.__wall=Date.now();Date.now=()=>window.__wall});await reset('liveReset');await click('liveStart');await click('liveBegin');await p.waitForTimeout(80);await p.evaluate(()=>window.__wall-=86400000);await click('liveEnd');await click('liveClose');x=await snap('liveExport');assert.equal(x.rounds.before.closed,true);assert.ok(x.rounds.before.intervals[0].end-x.rounds.before.intervals[0].start>=30);
 if(await q('timedReset').isEnabled())await reset('timedReset');else await click('timedSample');await click('timedBefore');await p.waitForTimeout(80);await p.evaluate(()=>window.__wall-=86400000);await cell(1).click();t=await snap('timedExport');assert.ok(t.result.before.elapsedMs>=30);assert.equal(t.interrupted,false);
 // Real navigation/back lifecycle; both active local timers must become interrupted.
 await q('livePersist').check();await q('timedPersist').check();await reset('liveReset');await click('liveStart');await click('liveBegin');await p.waitForTimeout(40);await click('liveEnd');await click('liveBegin');
 await reset('timedReset');await click('timedBefore');await cell(2).click();
 await go('/lab/classroom/index.html');await p.goBack();await wait('liveBoard',/Прерван/);await wait('timedSummary',/Замер прерван/);x=await snap('liveExport');t=await snap('timedExport');assert.equal(x.rounds.before.intervals.length,1);assert.equal(x.comparison.before,null);assert.equal(t.before.length,1);assert.equal(t.before[0].cell,2);assert.equal(t.result.before,null);
 // Actual foreground/background switch when browser exposes visibility transitions.
 await reset('liveReset');await click('liveStart');const other=await c.newPage();await other.goto(base+'/lab/classroom/index.html');await other.bringToFront();
 let hidden=false;try{await p.waitForFunction(()=>document.hidden,null,{timeout:3000,polling:100});hidden=true}catch{}
 await p.bringToFront();if(hidden){await wait('liveBoard',/Прерван/);assert.equal((await snap('liveExport')).comparison.before,null);console.log('PASS actual background tab interruption')}else{console.log('SKIP actual background visibility: this headless environment kept page visible; real navigation/back verified');await reset('liveReset')}await other.close();
 // Pending room packet remains tied to its own room, not the local selection at read completion.
 await q('gateCode').fill('K7ABC1');await q('gateSizeA').fill('3');await q('gateSizeB').fill('4');const setup=await snap('gatePrepare');await q('gateReady').fill('3');const pa=await snap('gateSave'),pb={...pa,room:'B',size:4,ready:4};
 await p.evaluate(()=>{const old=File.prototype.arrayBuffer;File.prototype.arrayBuffer=function(){if(!this.name.startsWith('delay-'))return old.call(this);return new Promise(resolve=>{window.__resolveRead=()=>old.call(this).then(resolve)})}});
 await q('gateImport').setInputFiles(file('delay-room.json',pb));await p.waitForFunction(()=>typeof window.__resolveRead==='function');await q('gateRoom').selectOption('B');await p.evaluate(()=>window.__resolveRead());await wait('gateStage',/пауза 2/);assert.equal(await q('gateRoom').inputValue(),'B');assert.equal(await q('gateSize').inputValue(),'4');assert.equal(await q('gateReady').inputValue(),'');
 const g=await snap('gateSnapshot');assert.deepEqual(g.packets.map(x=>[x.room,x.ready,x.size]),[['A',3,3],['B',4,4]]);
 // Delayed old setup after new task creation must not install; old readiness under same human code rejected by new ticket.
 await p.evaluate(()=>window.__resolveRead=null);await q('gateSetupOpen').setInputFiles(file('delay-setup.json',setup));await p.waitForFunction(()=>typeof window.__resolveRead==='function');p.once('dialog',d=>d.accept());const newSetup=await snap('gatePrepare');assert.notEqual(newSetup.ticket,setup.ticket);await p.evaluate(()=>window.__resolveRead());await p.waitForTimeout(150);
 const current=await snap('gateSnapshot');assert.equal(current.setup.ticket,newSetup.ticket);assert.equal(current.packets.length,0);
 await q('gateImport').setInputFiles(file('old-room.json',pa));await wait('gateStatus',/Другое назначение/);assert.deepEqual(await snap('gateSnapshot'),current);
 assert.deepEqual(errors,[]);console.log('PASS lifecycle: injected monotonic rollback/nonfinite/overflow refused, actual monotonic elapsed unaffected by wall rollback, real back interruption, delayed room selection/new task safe, no invented result, offline='+String(process.env.PWA_OFFLINE==='1')+', JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
