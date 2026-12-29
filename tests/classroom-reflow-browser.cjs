'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),A=require('../lab/classroom/observer-core.js');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.from(raw)});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true,viewport:{width:320,height:800},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))errors.push(r.url())});
 if(process.env.PWA_OFFLINE==='1'){await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await c.setOffline(true);await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000})}
 async function go(route){const r=await p.goto(base+route);assert.ok(r?.ok());if(process.env.PWA_OFFLINE==='1')assert.equal(r.fromServiceWorker(),true)}
 const q=id=>p.locator('#'+id);
 async function scale(size){await p.evaluate(size=>document.documentElement.style.fontSize=size,size);assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).fontSize),size==='200%'?'32px':'16px');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320)}
 async function scrollTable(){const region=p.getByRole('region',{name:/таблица с прокруткой/});assert.equal(await region.getAttribute('tabindex'),'0');await region.focus();assert.equal(await region.evaluate(e=>e===document.activeElement),true);await region.evaluate(e=>e.scrollLeft=0);assert.ok(await region.evaluate(e=>e.scrollWidth>e.clientWidth));await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('[role=region][aria-label$="таблица с прокруткой"]').scrollLeft>0);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320)}
 async function clickKey(id){await q(id).focus();await p.keyboard.press('Enter')}
 await go('/lab/classroom/index.html');await scale('100%');await scrollTable();await scale('200%');await scrollTable();
 await q('ready').fill('3');await q('roomSize').fill('4');await clickKey('roomAdd');assert.match(await q('roomRows').innerText(),/3.*4/s);await scale('200%');await scrollTable();await scale('100%');
 const [snapshot]=await Promise.all([p.waitForEvent('download'),clickKey('backupSave')]);const raw=JSON.parse(fs.readFileSync(await snapshot.path(),'utf8'));assert.equal(raw.rooms[0].ready,3);assert.equal(raw.rooms[0].size,4);
 await go('/lab/classroom/observer.html');await scale('100%');await scrollTable();await scale('200%');await scrollTable();
 const packet=(observer,marks)=>JSON.stringify(A.validate({schema:A.SCHEMA,exercise:A.EXERCISE,observer,demo:'D01',phase:'first',target:null,marks}),null,2);
 await q('imports').setInputFiles([file('a.json',packet('A',{source:'self',time:'self',unconfirmed:'notSeen',revision:'notDone'})),file('b.json',packet('B',{source:'self',time:'prompt',unconfirmed:'notSeen',revision:'notSeen'}))]);await p.getByText(/Листов: 2/).waitFor();assert.match(await q('totals').innerText(),/совпадения: 1 \/ 2/);
 await scale('200%');await scrollTable();await scale('100%');await scrollTable();
 const [d]=await Promise.all([p.waitForEvent('download'),clickKey('export')]);const report=JSON.parse(fs.readFileSync(await d.path(),'utf8'));assert.deepEqual(report.agreement,{numerator:1,denominator:2});
 assert.deepEqual(errors,[]);console.log('PASS classroom index+observer 320px normal and 200% text, populated tables, keyboard scroll regions, keyboard room snapshot/observer aggregate exports, offline='+String(process.env.PWA_OFFLINE==='1')+', JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
