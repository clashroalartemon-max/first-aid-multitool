'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const base=process.env.SMOKE_BASE_URL,root=process.env.OBSERVER_SOURCE_ROOT||path.resolve(__dirname,'..'),baseline=process.env.OBSERVER_BASELINE==='1';assert.ok(base.startsWith('http://127.0.0.1:'));
const G=require(root+'/lab/relay/js/plan2-relay-group.js'),C=require(root+'/lab/relay/js/relay-observer-core.js');
const packet=(id,choices)=>C.encode(C.create(G.encodeAudit(G.makeAudit('04.5',{choices})),id,'self',{modes:['text','text']}));
const original=packet('a'.repeat(32),['unknown','unknown']),other=packet('b'.repeat(32),['guess2','unknown']);
(async()=>{const b=await chromium.launch({args:[]});try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:568,height:320},acceptDownloads:true,reducedMotion:'reduce'}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});// Unknown, never cached non-navigation path bypasses SW. Verify transport online then actual network failure offline (not navigator.onLine hint).
 const probe=await p.evaluate(()=>new URL('__group-offline-transport-probe-'+Date.now()+'.txt',location.href).href);
 const online=await p.evaluate(async url=>{try{return (await fetch(url,{cache:'no-store'})).status}catch{return null}},probe);assert.equal(online,404);
 await c.setOffline(true);
 await p.waitForFunction(async url=>{try{await fetch(url+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});

 let response=await p.goto(base+'/lab/relay/index.html');assert.equal(response.fromServiceWorker(),true);
 const [next]=await Promise.all([p.waitForNavigation(),p.getByRole('link',{name:'Журнал наблюдений · локальная сверка по отдельным упражнениям'}).click()]);assert.equal(next.fromServiceWorker(),true);assert.match(p.url(),/lab\/relay\/observer.html/);
 const q=id=>p.locator('#'+id),fileButton=q('observer-import'),cancel=q('observer-cancel'),status=q('observer-status');
 await p.evaluate(()=>document.documentElement.style.fontSize='200%');assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'32px');
 const width=await p.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert.equal(width.w,width.v);assert.equal(width.v,568);
 await q('observer-paste').fill(original);await q('observer-add').click();await p.getByText(/Принято листов: 1/).waitFor();
 async function csv(){await p.bringToFront();const[d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),q('observer-csv').click()]);return fs.readFileSync(await d.path(),'utf8')}
 const before=await csv();assert.ok(!before.includes('a'.repeat(32)));
 const table=p.locator('.observer-overflow');assert.ok(await table.evaluate(e=>e.scrollWidth>e.clientWidth));await table.focus();await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.observer-overflow').scrollLeft>0);
 const focus=()=>p.evaluate(()=>({id:document.activeElement.id,tag:document.activeElement.tagName}));
 await p.evaluate(()=>{const orig=File.prototype.arrayBuffer;window.__observerReads=0;File.prototype.arrayBuffer=function(){if(this.name!=='synthetic-pending.json')return orig.call(this);window.__observerReads++;return new Promise((resolve,reject)=>{window.__observerReject=()=>reject(new DOMException('synthetic read failure','NotReadableError'));window.__observerResolve=()=>orig.call(this).then(resolve,reject)})}});
 async function start(n){await q('observer-files').setInputFiles({name:'synthetic-pending.json',mimeType:'application/json',buffer:Buffer.from(other)});await fileButton.focus();await p.keyboard.press('Enter');await p.waitForFunction(n=>window.__observerReads===n,n);await cancel.waitFor({state:'visible'});await p.evaluate(()=>new Promise(requestAnimationFrame));assert.equal(await fileButton.isDisabled(),true);assert.equal(await q('observer-csv').isDisabled(),true)}
 await start(1);const during=await focus();console.log('IMPORT_PENDING_FOCUS',JSON.stringify(during));
 if(!baseline)assert.equal(during.id,'observer-cancel');
 await p.evaluate(()=>window.__observerReject());await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('отклонённые: 1'));await cancel.waitFor({state:'hidden'});await p.evaluate(()=>new Promise(requestAnimationFrame));const afterFailure=await focus();console.log('EARLY_READ_FAILURE_FOCUS',JSON.stringify(afterFailure));if(!baseline)assert.equal(afterFailure.id,'observer-import');assert.equal(await q('observer-files').evaluate(e=>e.files.length),0);assert.equal(await csv(),before);
 await start(2);await cancel.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('Импорт отменён'));await p.evaluate(()=>new Promise(requestAnimationFrame));const afterCancel=await focus();console.log('CANCEL_FOCUS',JSON.stringify(afterCancel));if(!baseline)assert.equal(afterCancel.id,'observer-import');await p.evaluate(()=>window.__observerResolve());await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('Импорт отменён'));assert.equal(await csv(),before);
 if(baseline){assert.ok([during,afterFailure,afterCancel].some(x=>x.tag==='BODY'),'Expected original focus loss reproduced');console.log('REPRODUCED original observer import focus loss on actual offline landscape while ledger preserved');}
 else{
   // User intentionally moved focus elsewhere while reader pending; completion must not steal it.
   await start(3);const back=p.getByRole('link',{name:'← Упражнения'});await back.focus();await p.evaluate(()=>window.__observerReject());await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('отклонённые: 1'));assert.equal(await back.evaluate(e=>e===document.activeElement),true);assert.equal(await csv(),before);assert.equal(await status.getAttribute('role'),'status');assert.equal(await status.getAttribute('aria-live'),'polite');
   // Out-of-range selection stops synchronously, prior archive/keyboard target retained.
   await q('observer-files').setInputFiles([]);await fileButton.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('Выберите от одного до 100'));assert.equal((await focus()).id,'observer-import');assert.equal(await csv(),before);
   await start(4);await p.evaluate(()=>window.__observerResolve());await p.waitForFunction(()=>document.querySelector('#observer-status').textContent.includes('новые: 1'));await cancel.waitFor({state:'hidden'});await p.getByText(/Принято листов: 2/).waitFor();assert.equal((await focus()).id,'observer-import');const accepted=await csv();assert.notEqual(accepted,before);assert.ok(!accepted.includes('b'.repeat(32))&&!accepted.includes('a'.repeat(32)));
   console.log('PASS actual offline landscape observer keyboard transfer/restore on pending failure, cancel and successful import, late read ignored, external focus preserved, empty selection retains focus, failure CSV bytes identical, valid new row accepted, internal table scroll');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS real SW offline routes, 568x320, 200% root, no JS/external');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
