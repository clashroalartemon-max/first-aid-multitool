'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const file=raw=>({name:'relay.json',mimeType:'application/json',buffer:Buffer.from(raw)});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:'))errors.push(r.url())});
 const q=s=>p.locator(s),button=t=>p.getByRole('button',{name:t,exact:true}),wait=r=>p.waitForFunction(r=>new RegExp(r).test(document.querySelector('#app').textContent),r.source);
 await p.goto(base+'/plan2-relay.html');await q('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});
 assert.equal(await button('Скачать журнал демонстрации').isDisabled(),true);assert.equal(await q('#relay-backup-file').isDisabled(),true);
 await button('Начать').click();await button('Скрыть и передать').click();await button('Передано — к ответу третьего').click();await q('input[value="A-f01"]').check();await button('Проверить ответ').click();await button('Выбрать B').click();
 await q('#relay-backup-consent').check();const [d]=await Promise.all([p.waitForEvent('download'),button('Скачать журнал демонстрации').click()]);const raw=fs.readFileSync(await d.path(),'utf8'),backup=JSON.parse(raw);assert.equal(backup.synthetic,true);assert.equal(backup.session.history.length,1);assert.equal(await q('#relay-backup-file').isDisabled(),true);
 // Reopening a fresh context via a new page has no session history; import does not enable persistence.
 const p2=await c.newPage();p2.on('pageerror',e=>errors.push(e.message));await p2.goto(base+'/plan2-relay.html');await p2.locator('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});
 await p2.locator('#relay-backup-consent').check();await p2.locator('#relay-backup-file').setInputFiles(file(JSON.stringify({...backup,exercise:'wrong'})));await p2.getByText(/Копия отклонена/).waitFor();
 p2.once('dialog',d=>d.dismiss());await p2.locator('#relay-backup-file').setInputFiles(file(raw));await p2.getByText(/Отменено/).waitFor();assert.equal(await p2.getByText(/Завершено: 1/).count(),0);
 p2.once('dialog',d=>d.accept());await p2.locator('#relay-backup-file').setInputFiles(file(raw));await p2.getByText(/Завершено: 1/).waitFor();assert.match(await p2.locator('#app').innerText(),/B читает/);assert.match(await p2.locator('#app').innerText(),/уже предъявлялась/);assert.equal(await p2.locator('#relay-local-storage').isChecked(),false);
 await p2.locator('#relay-local-storage').check();await p2.reload();await p2.locator('#plan2-release-gate').waitFor({state:'hidden',timeout:45000});await p2.getByText(/Завершено: 1/).waitFor();assert.match(await p2.locator('#app').innerText(),/B читает/);
 assert.equal(await p2.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);assert.deepEqual(errors,[]);console.log('PASS signed relay portable synthetic export/consent, bad version, cancel, restore rotation/familiarity, opt-in reload, 320px, JS/external 0');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
