'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const receiptA='a'.repeat(24),receiptB='b'.repeat(24),sample=(receipt,mode)=>JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode,order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
const file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.from(typeof raw==='string'?raw:JSON.stringify(raw,null,2))});
const storageKey='firstaid-study-group-session-v11';
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true,viewport:{width:320,height:820},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))errors.push(r.url())});
 if(process.env.PWA_OFFLINE==='1'){await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await c.setOffline(true);await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000})}
 const response=await p.goto(base+'/lab/groups/index.html');if(process.env.PWA_OFFLINE==='1')assert.equal(response.fromServiceWorker(),true);
 const q=id=>p.locator('#'+id),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 const state=()=>p.evaluate(()=>({wire:document.getElementById('wire').value,mode:document.getElementById('mode').value,order:document.getElementById('order').value,empty:document.getElementById('empty').checked}));
 const selection={wire:'plan2-v6-summary-1',mode:'trio',order:'AB',empty:true},defaults={wire:'',mode:'',order:'',empty:false};
 async function choose(){await q('wire').selectOption(selection.wire);await q('mode').selectOption(selection.mode);await q('order').selectOption(selection.order);await q('empty').check()}
 async function dl(id){const[d]=await Promise.all([p.waitForEvent('download'),q(id).click()]);return fs.readFileSync(await d.path(),'utf8')}
 await q('persist').check();await q('files').setInputFiles([file('a.json',sample(receiptA,'trio')),file('b.json',sample(receiptB,'solo'))]);await wait('totals',/Принято попыток: 2/);await choose();await wait('filter-summary',/Попыток в выбранных условиях: 1/);
 await p.reload();await wait('storage-status',/Сеанс и выбранные условия восстановлены/);assert.deepEqual(await state(),selection);await wait('totals',/Принято попыток: 2/);
 const backup=await dl('backup-save'),aggregate=await dl('export'),local=await p.evaluate(k=>sessionStorage.getItem(k),storageKey);
 assert.equal(JSON.parse(local).schema,'firstaid-study-group-local-v12');assert.deepEqual(JSON.parse(local).filters,selection);assert.ok(!aggregate.includes(receiptA)&&!aggregate.includes(receiptB));assert.ok(!Object.hasOwn(JSON.parse(aggregate),'filters'));assert.ok(!Object.hasOwn(JSON.parse(backup),'filters'));assert.match(backup,new RegExp(receiptA));
 // Stale preview disappears across reload; current data and filters remain.
 const other=JSON.parse(backup);other.entries=other.entries.filter(x=>x.receipt===receiptB);
 await q('backup-file').setInputFiles(file('different.json',other));await wait('backup-status',/Копия проверена: 1/);assert.equal(await q('backup-apply').isEnabled(),true);
 await q('mode').selectOption('solo');await p.reload();assert.equal(await q('backup-apply').isDisabled(),true);assert.equal((await state()).mode,'solo');await wait('totals',/Принято попыток: 2/);await wait('filter-summary',/Попыток в выбранных условиях: 1/);
 // Legacy snapshot migrates, malformed filter metadata is repaired without losing validated attempts.
 await p.evaluate(([k,raw])=>sessionStorage.setItem(k,raw),[storageKey,backup]);await p.reload();await wait('storage-status',/прежней копии/);assert.deepEqual(await state(),defaults);await wait('totals',/Принято попыток: 2/);
 await choose();await p.evaluate(k=>{const x=JSON.parse(sessionStorage.getItem(k));x.filters.order='foreign';sessionStorage.setItem(k,JSON.stringify(x,null,2))},storageKey);await p.reload();await wait('storage-status',/повреждённые условия сравнения сброшены/);assert.deepEqual(await state(),defaults);await wait('totals',/Принято попыток: 2/);
 await choose();await q('filters-reset').focus();await p.keyboard.press('Enter');assert.deepEqual(await state(),defaults);await p.reload();assert.deepEqual(await state(),defaults);await wait('totals',/Принято попыток: 2/);
 // Quota failure retains current data/selection in memory but removes stale persisted copy.
 await p.evaluate(k=>{const old=Storage.prototype.setItem;Storage.prototype.setItem=function(key,v){if(key===k)throw Error('quota fixture');return old.call(this,key,v)}},storageKey);
 await q('mode').selectOption('trio');await wait('storage-status',/не удалось/);assert.equal(await q('persist').isChecked(),false);assert.equal((await state()).mode,'trio');await wait('totals',/Принято попыток: 2/);assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),storageKey),null);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);assert.deepEqual(errors,[]);
 await p.reload();await wait('totals',/Принято попыток: 0/);assert.deepEqual(await state(),defaults);
 console.log('PASS report filters+data opt-in reload, hidden pending preview cleared, legacy migration, filter corruption repair, keyboard reset, quota fail memory/clear, no receipt in aggregate/no filters in exports, offline='+String(process.env.PWA_OFFLINE==='1')+', mobile, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
