'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const link=process.env.UPGRADE_FIXTURE_LINK,oldRoot=process.env.UPGRADE_OLD_ROOT,newRoot=process.env.UPGRADE_NEW_ROOT;
if(!link||!oldRoot||!newRoot||!fs.lstatSync(link).isSymbolicLink()||fs.realpathSync(link)!==fs.realpathSync(oldRoot))throw Error('Isolated fixture symlink initially pointing to old verified source required.');
const oldVersion='2026.12.29.10',newVersion='2026.12.29.13';
const receiptA='a'.repeat(24),receiptB='b'.repeat(24),sample=(receipt,mode)=>JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode,order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
const file=(name,raw)=>({name,mimeType:'application/json',buffer:Buffer.from(typeof raw==='string'?raw:JSON.stringify(raw))});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'allow',acceptDownloads:true,viewport:{width:320,height:820},reducedMotion:'reduce'}),errors=[],external=[];
 await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});
 const watch=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});return p};
 const home=watch(await c.newPage());await home.goto(base+'/index.html');await home.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});
 const getVersion=p=>p.evaluate(async()=> (await fetch(new URL('/release.json',location.origin))).json().then(x=>x.payload.version));
 const exactPage=async(response,root,route)=>{assert.equal(response.fromServiceWorker(),true);assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'),crypto.createHash('sha256').update(fs.readFileSync(path.join(root,route))).digest('hex'))};
 assert.equal(await getVersion(home),oldVersion);
 const k=watch(await c.newPage()),g=watch(await c.newPage()),r=watch(await c.newPage());
 const q=(p,id)=>p.locator('#'+id),wait=(p,id,re)=>p.waitForFunction(([i,s])=>new RegExp(s).test(document.getElementById(i)?.textContent||''),[id,re.source]);
 const btn=(p,t)=>p.getByRole('button',{name:t,exact:true});
 async function dl(p,locator){await p.bringToFront();const[d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),locator.click()]);return fs.readFileSync(await d.path(),'utf8')}
 const keys={k:'firstaid-classroom-gate-v11',g:'firstaid-study-group-session-v11',r:'firstaid-relay-session-v11'};
 const raw=(p,key)=>p.evaluate(key=>sessionStorage.getItem(key),key);
 for(const [p,route] of [[k,'lab/classroom/workshop.html'],[g,'lab/groups/index.html'],[r,'plan2-relay.html']]){
   const response=await p.goto(base+'/'+route);await exactPage(response,oldRoot,route);
 }
 await k.bringToFront();await q(k,'gateCode').fill('K7ABC1');await q(k,'gateSizeA').fill('3');await q(k,'gateSizeB').fill('4');const setup=JSON.parse(await dl(k,q(k,'gatePrepare')));
 await q(k,'gatePersist').check();await q(k,'gateReady').fill('2');await dl(k,q(k,'gateSave'));await wait(k,'gateRows',/2 \/ 3 · редакция 1/);
 const kBackup=await dl(k,q(k,'gateSnapshot')),beforeK=await raw(k,keys.k);assert.ok(beforeK);assert.equal(JSON.parse(kBackup).setup.ticket,setup.ticket);
 await g.bringToFront();await q(g,'persist').check();await q(g,'files').setInputFiles([file('a.json',sample(receiptA,'trio')),file('b.json',sample(receiptB,'solo')),file('conflict.json',sample(receiptA,'solo'))]);await wait(g,'totals',/Принято попыток: 1.*Исключено конфликтных номеров: 1/);
 await q(g,'mode').selectOption('solo');const gBackup=await dl(g,q(g,'backup-save')),beforeG=await raw(g,keys.g);assert.equal(JSON.parse(beforeG).schema,'plan2-v11-teacher-session-1');
 await r.bringToFront();await q(r,'plan2-release-gate').waitFor({state:'hidden',timeout:45000});await q(r,'relay-local-storage').check();await btn(r,'Начать').click();await btn(r,'Скрыть и передать').click();await btn(r,'Передано — к ответу третьего').click();await r.locator('input[value="A-f01"]').check();await btn(r,'Проверить ответ').click();await r.getByLabel('Вмешательства ведущего:').selectOption('одно');await btn(r,'Выбрать B').click();await q(r,'relay-backup-consent').check();const rBackup=await dl(r,btn(r,'Скачать журнал демонстрации'));assert.equal(await q(r,'relay-backup-consent').isChecked(),false);
 await btn(r,'Начать').click();await btn(r,'Скрыть и передать').click();const beforeR=await raw(r,keys.r);assert.equal(JSON.parse(beforeR).active.id,'B');
 for(const p of [k,g,r])await p.evaluate(()=>{window.__upgradeFixtureOld=navigator.serviceWorker.controller;window.__upgradeFixtureSameDocument=true;});
 // Switch only the isolated symlink in our local HTTP fixture. Both source releases are immutable.
 const next=link+'.next';fs.symlinkSync(path.resolve(newRoot),next);fs.renameSync(next,link);
 await home.evaluate(async()=>{const reg=await navigator.serviceWorker.getRegistration();await reg.update()});
 for(const p of [k,g,r])await p.waitForFunction(()=>!!window.__upgradeFixtureSameDocument&&!!navigator.serviceWorker.controller&&navigator.serviceWorker.controller!==window.__upgradeFixtureOld,null,{timeout:180000});
 await q(r,'site-update-notice').waitFor({state:'visible',timeout:30000});
 // Upgrade is not an automatic reload. Original raw journals and active state still intact.
 assert.equal(await raw(k,keys.k),beforeK);assert.equal(await raw(g,keys.g),beforeG);assert.equal(await raw(r,keys.r),beforeR);assert.match(await q(r,'app').innerText(),/Шаг 2/);
 // Decline first then accept via each actual update UI.
 for(const [p,route] of [[k,'lab/classroom/workshop.html'],[g,'lab/groups/index.html'],[r,'plan2-relay.html']]){
    await p.bringToFront();let response;
    if(p===r){const update=q(p,'site-update-notice').getByRole('button',{name:'Обновить страницу'});p.once('dialog',d=>d.dismiss());await update.click();assert.equal(await q(p,'site-update-notice').isVisible(),true);p.once('dialog',d=>d.accept());[response]=await Promise.all([p.waitForNavigation({waitUntil:'domcontentloaded',timeout:60000}),update.click()]);}
    else{assert.equal(await q(p,'site-update-notice').count(),0);response=await p.reload({waitUntil:'domcontentloaded',timeout:60000});}
    await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await exactPage(response,newRoot,route);assert.equal(await q(p,'site-update-notice').count(),0);
 }
 await wait(k,'gateRows',/2 \/ 3 · редакция 1/);assert.equal(await q(k,'gatePersist').isChecked(),true);assert.deepEqual(JSON.parse(await dl(k,q(k,'gateSnapshot'))),JSON.parse(kBackup));
 await wait(g,'storage-status',/прежней копии/);await wait(g,'totals',/Принято попыток: 1.*Исключено конфликтных номеров: 1/);assert.equal(await q(g,'persist').isChecked(),true);assert.equal(await q(g,'mode').inputValue(),'');assert.equal(JSON.parse(await raw(g,keys.g)).schema,'firstaid-study-group-local-v12');assert.deepEqual(JSON.parse(await dl(g,q(g,'backup-save'))),JSON.parse(gBackup));const aggregate=await dl(g,q(g,'export'));assert.ok(!aggregate.includes(receiptA)&&!aggregate.includes(receiptB));
 await q(r,'plan2-release-gate').waitFor({state:'hidden',timeout:45000});await wait(r,'app',/Завершено: 1. Прервано: 1/);assert.equal(await q(r,'relay-local-storage').isChecked(),true);assert.equal(await q(r,'relay-backup-consent').isChecked(),false);assert.equal(await btn(r,'Скачать журнал демонстрации').isDisabled(),true);const recovered=JSON.parse(await raw(r,keys.r));assert.deepEqual(recovered.history[0],JSON.parse(rBackup).session.history[0]);assert.deepEqual(recovered.history[1],{type:'interrupted',id:'B',mode:'trio',familiar:false,selected:null,interventions:'не указано'});assert.equal(recovered.active,null);assert.equal(await btn(r,'Скачать синтетический JSON').count(),0);
 console.log('PASS actual PWA controller update .10 -> .13; no automatic reload; relay cancel then accept; standalone lab manual reload; persisted K7 exact, old group backup migration/default filters/conflicts, relay completed + active interrupted, no auto export consent');
 // Import actual old UI backups on three fresh pages, final release offline; persistence opt-in remains disabled.
 await c.setOffline(true);await home.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000});
 const k2=watch(await c.newPage()),g2=watch(await c.newPage()),r2=watch(await c.newPage());
 for(const [p,route] of [[k2,'lab/classroom/workshop.html'],[g2,'lab/groups/index.html'],[r2,'plan2-relay.html']]){
   const response=await p.goto(base+'/'+route);await exactPage(response,newRoot,route);
 }
 await k2.bringToFront();await q(k2,'gateRestore').setInputFiles(file('old-k7.json',kBackup));await wait(k2,'gateRows',/2 \/ 3 · редакция 1/);assert.equal(await q(k2,'gatePersist').isChecked(),false);assert.equal(await raw(k2,keys.k),null);
 await g2.bringToFront();await q(g2,'backup-file').setInputFiles(file('old-group.json',gBackup));await wait(g2,'backup-status',/Копия проверена/);await q(g2,'backup-apply').click();await wait(g2,'totals',/Принято попыток: 1.*Исключено конфликтных номеров: 1/);assert.equal(await q(g2,'persist').isChecked(),false);assert.equal(await raw(g2,keys.g),null);
 await r2.bringToFront();await q(r2,'plan2-release-gate').waitFor({state:'hidden',timeout:45000});await q(r2,'relay-backup-consent').check();r2.once('dialog',d=>d.accept());await q(r2,'relay-backup-file').setInputFiles(file('old-relay.json',rBackup));await wait(r2,'app',/Завершено: 1. Прервано: 0/);assert.equal(await q(r2,'relay-local-storage').isChecked(),false);assert.equal(await q(r2,'relay-backup-consent').isChecked(),false);assert.equal(await raw(r2,keys.r),null);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS final SW offline, actual old portable files imported 3/3, no implicit persistence/consent; pageerror/external 0');await c.close();
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
