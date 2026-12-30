'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.SMOKE_BASE_URL;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 for(const switchKind of ['run','session']){
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:320,height:780},reducedMotion:'reduce'}),p=await c.newPage();await c.addInitScript(()=>localStorage.setItem('pp-lang','ru'));const errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 let phase='fail',requests=0,release=null;
 await p.route(u=>u.pathname==='/scenarios/index.json',async r=>{if(phase==='fail')return r.fulfill({status:503,contentType:'text/plain',body:'synthetic unavailable'});requests++;return new Promise(resolve=>release=async()=>{try{await r.continue()}finally{resolve()}})});
 await p.goto(base+'/teachers.html');await p.selectOption('#pc-jump','pp-classroom');await p.check('#pc-consent');await p.waitForFunction(()=>localStorage.getItem('pp-classroom-consent')==='1'&&document.getElementById('pp-classroom').dataset.journalPending==='false');
 async function makeSession(title,code){await p.selectOption('#pc-jump','pp-classroom');await p.fill('#pc-group','SYNTH');await p.fill('#pc-title',title);await p.click('#pc-session-form button');await p.waitForFunction(t=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions[0]?.title===t&&document.getElementById('pp-classroom').dataset.journalPending==='false',title);await p.fill('#pc-student-code',code);await p.click('#pc-student-form button');await p.waitForFunction(c=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions[0].students.some(s=>s.code===c)&&document.getElementById('pp-classroom').dataset.journalPending==='false',code);return p.locator('#pc-session').inputValue()}
 async function makeRun(n){await p.selectOption('#pc-jump','pc-live-control');await p.click('#pc-live-create');await p.waitForFunction(n=>JSON.parse(localStorage.getItem('pp-live-classroom-v1'))?.runs?.length===n,n);return p.locator('#pc-live-run').getAttribute('data-run-id')}
 const firstSession=await makeSession('QA first','QA-01');const A=await makeRun(1);
 const secondSession=switchKind==='session'?await makeSession('QA second','QA-02'):firstSession;const B=await makeRun(2);
 assert.notEqual(A,B);await p.selectOption('#pc-jump','pc-live-control');
 const raw=()=>p.evaluate(()=>['pp-live-classroom-v1','pp-classroom-v1','pp-classroom-consent'].map(k=>localStorage.getItem(k)));
 const original=await raw();
 const move=async(id,sid)=>{if(switchKind==='session'){await p.selectOption('#pc-live-journal',sid);}else await p.locator('[data-open-run="'+id+'"]').click();await p.waitForFunction(id=>document.getElementById('pc-live-run').dataset.runId===id,id)};
 await move(A,firstSession);const retry=p.locator('[data-reload-catalog]');await retry.waitFor();phase='held';await retry.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('[data-reload-catalog]').getAttribute('aria-disabled')==='true');await p.waitForFunction(()=>document.querySelector('#pcl-catalog-status').textContent.includes('Загрузка каталога'));
 assert.equal(requests,1);const oldNode=await retry.elementHandle();
 await move(B,secondSession);assert.equal(await oldNode.evaluate(e=>e.isConnected),false);await retry.waitFor();assert.equal(await retry.getAttribute('aria-disabled'),'true');await retry.focus();await p.keyboard.press('Enter');await p.keyboard.press('Space');await p.waitForTimeout(100);assert.equal(requests,1);
 await p.fill('.pcl-assignment-form [name=assignment]','QA unsent board B');await p.fill('.pcl-event-form [name=event]','QA unsent B note');await p.fill('#pcl-filter','QA B filter');await p.selectOption('#pcl-recipient',switchKind==='session'?'QA-02':'QA-01');await p.locator('#pcl-filter').focus();
 await p.evaluate(()=>{let f=document.querySelector('#pcl-filter');f.setSelectionRange(1,4);window.__caseFilter=f;window.__boardHost=document.querySelector('#pc-live-run');window.__panelChanges=0;new MutationObserver(records=>window.__panelChanges+=records.filter(r=>r.target.id==='pcl-issue').length).observe(document.querySelector('#pcl-issue'),{childList:true})});
 const before=await raw();assert.deepEqual(before,original);assert.equal(await p.locator('#pc-live-run').getAttribute('data-run-id'),B);
 await release();await p.waitForFunction(()=>document.querySelector('#pcl-catalog-status').textContent.includes('Каталог загружен'));await retry.waitFor({state:'hidden'});
 const after=await p.evaluate(()=>({run:document.querySelector('#pc-live-run').dataset.runId,host:window.__boardHost.isConnected,filter:document.querySelector('#pcl-filter').value,recipient:document.querySelector('#pcl-recipient').value,focus:document.activeElement.id,caret:[document.querySelector('#pcl-filter').selectionStart,document.querySelector('#pcl-filter').selectionEnd],oldFilterConnected:window.__caseFilter.isConnected,assignment:document.querySelector('.pcl-assignment-form [name=assignment]').value,note:document.querySelector('.pcl-event-form [name=event]').value,changes:window.__panelChanges,session:document.querySelector('#pc-live-journal').value}));
 assert.deepEqual(after,{run:B,host:true,filter:'QA B filter',recipient:switchKind==='session'?'QA-02':'QA-01',focus:'pcl-filter',caret:[1,4],oldFilterConnected:true,assignment:'QA unsent board B',note:'QA unsent B note',changes:0,session:secondSession});
 assert.deepEqual(await raw(),original);assert.equal(requests,1);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 // Existing switch guard remains active while unsent B fields exist.
 if(switchKind==='session') await p.selectOption('#pc-live-journal',firstSession);else await p.locator('[data-open-run="'+A+'"]').click();
 assert.equal(await p.locator('#pc-live-run').getAttribute('data-run-id'),B);assert.equal(await p.locator('.pcl-assignment-form [name=assignment]').inputValue(),'QA unsent board B');assert.deepEqual(await raw(),original);
 console.log('PASS',switchKind,'switch during held request: current board B retained with unsent fields/filter/recipient/caret/focus, one fetch, zero full redraw, original raw exact, subsequent dirty switch veto retained');
 await c.close();
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
