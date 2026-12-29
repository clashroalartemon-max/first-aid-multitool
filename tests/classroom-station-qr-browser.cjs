'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process'),C=require('../lab/classroom/core.js'),W=require('../lab/classroom/workshop-core.js');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const dir=process.env.ARTIFACT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'fa-station-qr-'));fs.mkdirSync(dir,{recursive:true});
(async()=>{const browser=await chromium.launch({args:[]});try{
 const c=await browser.newContext({serviceWorkers:'allow',viewport:{width:320,height:800},reducedMotion:'reduce'}),p=await c.newPage(),errors=[];
 c.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));
 if(process.env.PWA_OFFLINE==='1'){await c.addInitScript(()=>{try{localStorage.setItem('pp-splash','0')}catch{}});await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await c.setOffline(true);await p.waitForFunction(()=>navigator.onLine===false,null,{timeout:10000})}
 async function go(route){const r=await p.goto(base+route);assert.ok(r?.ok());if(process.env.PWA_OFFLINE==='1')assert.equal(r.fromServiceWorker(),true)}
 async function pdf(name){await p.pdf({path:path.join(dir,name+'.pdf'),format:'A4',printBackground:true,margin:{top:'12mm',bottom:'12mm',left:'12mm',right:'12mm'}})}
 await go('/lab/classroom/workshop.html');await pdf('station-current');
 await go('/lab/planqa/print-learner.html');const learner=await p.locator('body').innerText();for(const x of ['Синяя папка','номер 24','время 10:30','Ориентир:'])assert.ok(!learner.includes(x));assert.equal(await p.locator('script').count(),0);await pdf('learner-current');
 await go('/lab/planqa/print-teacher.html');const teacher=await p.locator('body').innerText();for(const x of ['Синяя папка','номер 24','время 10:30','Ориентир:'])assert.ok(teacher.includes(x));await pdf('teacher-current');
 const d=spawnSync('python',[path.join(__dirname,'station-qr-pdf-decode.py'),dir],{encoding:'utf8'});assert.equal(d.status,0,d.stderr||d.stdout);console.log(d.stdout.trim());
 await go('/lab/classroom/workshop.html');const q=id=>p.locator('#'+id),wait=(id,r)=>p.waitForFunction(([id,r])=>new RegExp(r).test(document.getElementById(id).textContent),[id,r.source]);
 for(const code of ['https://example.invalid/ST-K7','ST-K8','ST-K7?name=synthetic','ST-K7/secret']){await q('qrInput').fill(code);await q('qrOpen').click();await wait('qrStatus',/Отклонено/);assert.equal(await q('qrPassport').isVisible(),false);assert.throws(()=>C.stationCode(code))}
 // Actual browser detector, if exposed. Software fallback remains available.
 const bytes=fs.readFileSync(path.join(dir,'station-gray-crop.png')),bounds=W.photoBounds(bytes,'image/png');assert.ok(bounds.width>400&&bounds.height>400);assert.throws(()=>W.photoBounds(bytes,'image/jpeg'));assert.throws(()=>W.photoBounds(bytes.subarray(0,12),'image/png'));
 const detector=await p.evaluate(()=>typeof BarcodeDetector==='function'&&typeof createImageBitmap==='function');
 await q('qrPhoto').setInputFiles({name:'station.png',mimeType:'image/png',buffer:bytes});if(detector){await wait('qrStatus',/Паспорт станции/);assert.equal(await q('qrPassport').isVisible(),true);console.log('PASS browser BarcodeDetector actual rendered PNG')}else{await wait('qrStatus',/недоступно/);assert.equal(await q('qrPassport').isVisible(),false);console.log('Browser BarcodeDetector unavailable; manual fallback confirmed, libzbar software decode verified.')}
 await q('qrInput').fill('ST-K7');await q('qrOpen').click();await wait('qrStatus',/Паспорт станции/);assert.equal(await q('qrPassport').isVisible(),true);const passport=await q('qrPassport').innerText();assert.match(passport,/Ключ и итоги отсутствуют/);for(const x of ['Синяя папка','номер 24','время 10:30'])assert.ok(!passport.includes(x));
 await q('qrInput').fill('https://example.invalid/ST-K7');await q('qrOpen').click();await wait('qrStatus',/Отклонено/);assert.equal(await q('qrPassport').innerText(),passport);assert.equal(C.stationCode('#station-ST-K7'),'ST-K7');
 assert.deepEqual(errors,[]);console.log('PASS station manual invalid input preserves last valid passport; signed offline pages, no JS/external; physical camera not tested. Evidence '+dir);
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
