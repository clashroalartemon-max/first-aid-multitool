'use strict';
// Browser reflow and keyboard QA, not a physical screen-reader certification.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const sample=JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt:'a'.repeat(24),mode:'trio',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
const file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.isBuffer(raw)?raw:Buffer.from(typeof raw==='string'?raw:JSON.stringify(raw))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:850},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 const q=s=>p.locator(s),key=k=>p.keyboard.press(k),button=t=>p.getByRole('button',{name:t,exact:true});
 async function press(s,k='Enter'){await q(s).focus();await key(k)}
 async function status(id,pattern){await p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s).textContent),[id,pattern.source]);assert.equal(await q(id).getAttribute('role'),'status')}
 async function focusId(id){assert.equal(await p.evaluate(()=>document.activeElement.id),id)}
 async function large(){await p.evaluate(()=>document.documentElement.style.fontSize='200%');assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).fontSize),'32px');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320)}
 async function downloadActive(){const[d]=await Promise.all([p.waitForEvent('download'),key('Enter')]);return fs.readFileSync(await d.path())}
 await p.goto(base+'/lab/classroom/workshop.html');await large();
 assert.equal(await q('#gateSave').isDisabled(),true);await press('#gatePrepare');await status('#gateStatus',/Отклонено/);await focusId('gateCode');assert.equal(await q('#gateCode').getAttribute('aria-invalid'),'true');
 await p.keyboard.type('K7ABC1');assert.equal(await q('#gateCode').getAttribute('aria-invalid'),null);await key('Tab');await focusId('gateSizeA');await p.keyboard.type('3');await key('Tab');await focusId('gateSizeB');await p.keyboard.type('4');await key('Tab');await focusId('gatePrepare');
 const setup=JSON.parse(await downloadActive());await focusId('gateStage');await status('#gateStatus',/Подготовка создана/);await large();
 await key('Tab');await focusId('gateRoom');await key('Tab');await focusId('gateReady');await key('Tab');await focusId('gateSize');await key('Tab');await focusId('gateSave');
 await key('Enter');await status('#gateStatus',/Отклонено/);await focusId('gateReady');assert.equal(await q('#gateReady').getAttribute('aria-invalid'),'true');
 await p.keyboard.type('3');await q('#gateSave').focus();const pa=JSON.parse(await downloadActive());await status('#gateStatus',/Пакет принят/);
 await q('#gateImport').setInputFiles(file('room.json',{...pa,room:'B',ready:4,size:4,ticket:setup.ticket}));await status('#gateStatus',/Обе комнаты/);await focusId('gateStage');await key('Tab');await focusId('gateRoom');
 const table=q('[role=region][aria-label^="Готовность"]');await table.focus();await key('ArrowRight');await p.waitForFunction(()=>document.querySelector('[role=region][aria-label^="Готовность"]').scrollLeft>0);await large();
 console.log('PASS K7: 320px at 200%, invalid fields announced and focused, keyboard preparation/download and next stage Tab, contained table keyboard scroll');
 await p.goto(base+'/lab/groups/index.html');await large();await q('#files').focus();await q('#files').setInputFiles(file('summary.json',sample));await status('#status',/Новых номеров: 1/);await focusId('files');await large();
 await q('#backup-save').focus();const backup=await downloadActive();await focusId('backup-save');
 await q('#backup-file').focus();await q('#backup-file').setInputFiles(file('bad.json','{}'));await status('#backup-status',/отклонена/);await focusId('backup-file');
 await q('#backup-file').setInputFiles(file('backup.json',backup));await status('#backup-status',/Копия проверена/);await press('#backup-cancel');await status('#backup-status',/отменено/);await focusId('backup-file');
 await q('#backup-file').setInputFiles(file('backup.json',backup));await status('#backup-status',/Копия проверена/);await press('#backup-apply');await status('#backup-status',/восстановлен/);await focusId('report-title');await key('Tab');await focusId('wire');await large();
 // Headless print plumbing: capture actual invocation and print stylesheet; physical dialog not asserted.
 await p.evaluate(()=>{window.print=()=>{window.__calledPrint=document.activeElement.id}});await press('#print');assert.equal(await p.evaluate(()=>window.__calledPrint),'print');await focusId('print');
 await p.emulateMedia({media:'print'});assert.equal(await q('#print').isVisible(),false);assert.equal(await q('#report').isVisible(),true);await p.emulateMedia({media:'screen'});assert.equal(await q('#print').isVisible(),true);
 console.log('PASS groups: 320px at 200% populated data, keyboard file return/apply/cancel/export, live status, print invocation/styles (not OS dialog)');
 await p.goto(base+'/plan2-relay.html');await q('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});await large();assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H1');await key('Tab');assert.equal(await p.evaluate(()=>document.activeElement.name),'mode');
 await key('ArrowDown');assert.equal(await p.evaluate(()=>document.activeElement.value),'solo');await key('ArrowUp');assert.equal(await p.evaluate(()=>document.activeElement.value),'trio');
 await button('Начать').focus();await key('Enter');assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H1');await large();
 await key('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Скрыть и передать');await key('Enter');await large();await key('Tab');assert.equal(await p.evaluate(()=>document.activeElement.textContent),'Передано — к ответу третьего');await key('Enter');await large();await key('Tab');assert.ok(await p.evaluate(()=>document.activeElement.type==='checkbox'));await key('Space');
 await button('Проверить ответ').focus();await key('Enter');await large();
 const consent=p.getByLabel('Подтверждаю: это синтетическая демонстрация, а не результат реального курсанта.');await consent.focus();await key('Space');await button('Скачать синтетический JSON').focus();await downloadActive();assert.equal(await consent.evaluate(e=>e===document.activeElement),true);assert.equal(await consent.isChecked(),false);assert.equal(await button('Скачать синтетический JSON').isDisabled(),true);
 await key('Tab');assert.match(await p.evaluate(()=>document.activeElement.textContent),/Повторить A/);await button('Выбрать B').focus();await key('Enter');await large();
 await press('#relay-backup-consent','Space');await button('Скачать журнал демонстрации').focus();await downloadActive();await focusId('relay-backup-consent');assert.equal(await q('#relay-backup-consent').isChecked(),false);assert.equal(await q('#relay-backup-file').isDisabled(),true);
 await large();assert.deepEqual(errors,[]);
 console.log('PASS signed relay: 320px at 200% setup/source/response/results, radio/checkbox/stage keyboard flow, disabled export focus restored to consent, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
