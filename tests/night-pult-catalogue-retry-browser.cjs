'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.SMOKE_BASE_URL;
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 for(const own of [false,true,"revoke"]) {
 const c=await b.newContext({serviceWorkers:'block',viewport:{width:320,height:780},reducedMotion:'reduce'}),p=await c.newPage();await c.addInitScript(()=>localStorage.setItem('pp-lang','ru'));
 const errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url());});
 let phase='fail',failedRequests=0,retryRequests=0;const releases=[];
 await p.route(u=>u.pathname==='/scenarios/index.json',async r=>{
  if(phase==='fail'){failedRequests++;return r.fulfill({status:503,contentType:'text/plain',body:'synthetic unavailable'});}
  retryRequests++;return new Promise(resolve=>releases.push(async ok=>{try{if(ok) await r.continue();else await r.fulfill({status:503,contentType:'text/plain',body:'synthetic unavailable again'});}finally{resolve()}}));
 });
 await p.goto(base+'/teachers.html');await p.selectOption('#pc-jump','pp-classroom');await p.check('#pc-consent');
 await p.waitForFunction(()=>localStorage.getItem('pp-classroom-consent')==='1'&&document.getElementById('pp-classroom').dataset.journalPending==='false');
 await p.fill('#pc-group','SYNTH');await p.fill('#pc-title','QA catalog retry');await p.click('#pc-session-form button');
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions?.length===1&&document.getElementById('pp-classroom').dataset.journalPending==='false');
 await p.fill('#pc-student-code','QA-01');await p.click('#pc-student-form button');
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions[0].students.length===1&&document.getElementById('pp-classroom').dataset.journalPending==='false');
 await p.selectOption('#pc-jump','pc-live-control');await p.click('#pc-live-create');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('pp-live-classroom-v1'))?.runs?.length===1);
 await p.evaluate(()=>{document.documentElement.style.fontSize='200%';document.body.style.fontSize='32px';});
 const retry=p.locator('[data-reload-catalog]'),status=p.locator('#pcl-catalog-status');await retry.waitFor();await status.getByText(/Не удалось загрузить каталог/).waitFor();
 const raw=()=>p.evaluate(()=>['pp-live-classroom-v1','pp-classroom-v1','pp-classroom-consent'].map(k=>localStorage.getItem(k)));
 const before=await raw();
 await p.evaluate(()=>{window.__retryNode=document.querySelector('[data-reload-catalog]');window.__panelChanges=0;window.__observer=new MutationObserver(records=>{window.__panelChanges+=records.filter(r=>r.target.id==='pcl-issue').length});window.__observer.observe(document.querySelector('#pcl-issue'),{childList:true});});
 phase='held';async function start(n){await retry.focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('[data-reload-catalog]').getAttribute('aria-disabled')==='true');await status.getByText(/Загрузка каталога/).waitFor();await p.keyboard.press('Enter');await p.keyboard.press('Space');await retry.dispatchEvent('click');await p.waitForTimeout(100);assert.equal(retryRequests,n);assert.equal(await retry.evaluate(e=>e===window.__retryNode&&e===document.activeElement&&!e.disabled&&e.getClientRects().length>0),true);assert.equal(await status.getAttribute('role'),'status');assert.equal(await status.getAttribute('aria-live'),'polite');assert.equal(await p.evaluate(()=>window.__panelChanges),0)}
 await start(1);await releases.shift()(false);await status.getByText(/Не удалось загрузить каталог/).waitFor();assert.equal(await retry.getAttribute('aria-disabled'),null);assert.equal(await retry.evaluate(e=>e===window.__retryNode&&e===document.activeElement),true);assert.deepEqual(await raw(),before);
 await start(2);
 if(own==="revoke"){
   await p.selectOption('#pc-jump','pp-classroom');p.once('dialog',d=>d.accept());await p.uncheck('#pc-consent');
   await p.waitForFunction(()=>localStorage.getItem('pp-classroom-consent')===null&&document.getElementById('pp-classroom').dataset.journalPending==='false');
   await p.locator('#pc-live-workspace').waitFor({state:'hidden'});const revoked=await raw();assert.deepEqual(revoked,[null,null,null]);
   await releases.shift()(true);await p.waitForTimeout(150);
   assert.deepEqual(await raw(),revoked);assert.equal(await p.locator('#pc-live-workspace').isVisible(),false);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   console.log('PASS explicit consent revocation during delayed retry, late signed response does not reopen workspace or resurrect journal/board/consent');
   await c.close();continue;
 }
 if(!own){await p.fill('#pcl-filter','QA FILTER');await p.selectOption('#pcl-recipient','QA-01');await p.locator('#pcl-filter').focus();await p.evaluate(()=>{document.querySelector('#pcl-filter').setSelectionRange(2,5);window.__filterNode=document.querySelector('#pcl-filter');});}
 await releases.shift()(true);await status.getByText(/Каталог загружен/).waitFor();await retry.waitFor({state:'hidden'});
 if(!own){const after=await p.evaluate(()=>({filter:document.querySelector('#pcl-filter').value,recipient:document.querySelector('#pcl-recipient').value,focus:document.activeElement.id,oldFilterConnected:window.__filterNode.isConnected,caret:[document.querySelector('#pcl-filter').selectionStart,document.querySelector('#pcl-filter').selectionEnd]}));assert.deepEqual(after,{filter:'QA FILTER',recipient:'QA-01',focus:'pcl-filter',oldFilterConnected:true,caret:[2,5]});console.log(JSON.stringify({own,after}));await p.fill('#pcl-filter','');}
 else assert.equal(await p.evaluate(()=>document.activeElement.id),'pcl-add-case');
 assert.equal(await p.locator('#pcl-add-case option').count(),109);assert.deepEqual(await raw(),before);assert.equal(await p.evaluate(()=>window.__panelChanges),0);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 // Normal assignment selection/export is still available, after explicit user action.
 await p.selectOption('#pcl-add-case','s001');await p.selectOption('#pcl-add-case','s002');const afterSelect=await raw();const board=JSON.parse(afterSelect[0]);assert.deepEqual(board.runs[0].draft.scenarioIds,['s001','s002']);assert.equal(afterSelect[1],before[1]);assert.equal(afterSelect[2],before[2]);
 console.log('PASS',own?'owned retry focus transfers to case selector':'unrelated filter+recipient/caret/focus preserved', 'actual repeated fault and success, same visible aria-disabled retry, extra activation one request/attempt, zero full panel rerenders, durable bytes exact after retry and explicit selection works, 320 true200; failed initial requests',failedRequests);
 await c.close();
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
