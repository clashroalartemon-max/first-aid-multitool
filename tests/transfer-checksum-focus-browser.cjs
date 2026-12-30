'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('fs');
const base=process.env.SMOKE_BASE_URL,baseline=process.env.TRANSFER_BASELINE==='1';assert.ok(base.startsWith('http://127.0.0.1:'));
(async()=>{const b=await chromium.launch({args:[]});
try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:640},acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 const probe=await p.evaluate(()=>new URL('__group21-transport-'+Date.now()+'.txt',location.href).href);assert.equal(await p.evaluate(async u=>{try{return(await fetch(u,{cache:'no-store'})).status}catch{return null}},probe),404);await c.setOffline(true);await p.waitForFunction(async u=>{try{await fetch(u+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});
 const go=async()=>{const res=await p.goto(base+'/lab/transfer/index.html');assert.ok(res.ok()&&res.fromServiceWorker());await p.evaluate(()=>{document.documentElement.style.fontSize='200%';document.body.style.fontSize='32px'});assert.equal(await p.evaluate(()=>getComputedStyle(document.body).fontSize),'32px')};
 const q=id=>p.locator('#'+id),focus=()=>p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id})),dimensions=()=>p.evaluate(()=>({root:document.documentElement.scrollWidth,files:[...document.querySelectorAll('input[type=file]')].map(e=>({client:e.clientWidth,scroll:e.scrollWidth}))}));
 async function key(id){await q(id).focus();await p.keyboard.press('Enter')}
 async function dl(id){await p.bringToFront();await q(id).focus();const[d]=await Promise.all([p.waitForEvent('download',{timeout:30000}),p.keyboard.press('Enter')]);return fs.readFileSync(await d.path())}
 const file=(name,buffer)=>({name,mimeType:'application/json',buffer}),longname='A'.repeat(200)+'.json';
 await go();const event=await dl('publish');await go();const initial=await dl('save');await q('eventfile').setInputFiles(file(longname,event));await key('inspect');await q('preview').getByText(/Контрольная сумма совпала/i).waitFor();
 const previewAX=await q('preview').evaluate(e=>({live:e.closest('[aria-live],[role=status]')?.getAttribute('aria-live')||null,text:e.textContent}));console.log('CHECKSUM',JSON.stringify({previewAX,geometry:await dimensions(),status:await q('status').innerText()}));
 assert.equal((await dimensions()).root,320);assert.match(await q('active').innerText(),/Активной карточки нет/);
 if(baseline)assert.equal(previewAX.live,null);else assert.equal(previewAX.live,'polite');
 await key('apply');await q('status').getByText(/Локальное применение/).waitFor();await p.evaluate(()=>new Promise(requestAnimationFrame));const f=await focus();console.log('APPLY_FOCUS',JSON.stringify(f));if(baseline)assert.ok(f.tag==='BODY'||f.id==='apply');else assert.equal(f.id,'eventfile');
 const applied=await dl('save');assert.equal(JSON.parse(applied).data.history.length,1);
 const bad=JSON.parse(event);bad.sha256='0'.repeat(64);await q('eventfile').setInputFiles(file('bad.json',Buffer.from(JSON.stringify(bad))));await key('inspect');await q('status').getByText(/Контрольная сумма не совпала|Неоднозначный формат/).waitFor();assert.equal(await q('apply').isDisabled(),true);assert.deepEqual(await dl('save'),applied);
 // Explicit clearing while a real local read is held, never accepts late bytes.
 await p.evaluate(()=>{const orig=File.prototype.arrayBuffer;window.__reads=0;File.prototype.arrayBuffer=function(){if(this.name!=='held.json')return orig.call(this);const self=this;window.__reads++;return new Promise((resolve,reject)=>window.__releaseRead=()=>orig.call(self).then(resolve,reject))}});
 await q('eventfile').setInputFiles(file('held.json',event));await key('inspect');await p.waitForFunction(()=>window.__reads===1);const pendingStatus=await q('status').innerText();console.log('PENDING_STATUS',JSON.stringify(pendingStatus));if(!baseline)assert.match(pendingStatus,/Проверка|Чтение/);
 await q('eventfile').setInputFiles([]);await p.evaluate(()=>window.__releaseRead());await p.evaluate(()=>new Promise(requestAnimationFrame));assert.equal(await q('apply').isDisabled(),true);assert.equal(await q('preview').innerText(),'');assert.deepEqual(await dl('save'),applied);
 if(!baseline) {
  // The explicit cancel action also invalidates a checked but unapplied event.
  await q('eventfile').setInputFiles(file(longname,event));await key('inspect');await q('preview').getByText(/Контрольная сумма совпала/i).waitFor();await key('cancelEvent');await q('status').getByText(/отмен/i).waitFor();assert.equal(await q('apply').isDisabled(),true);assert.equal((await focus()).id,'eventfile');assert.deepEqual(await dl('save'),applied);
 }
 // Explicit restore cancellation leaves current history and inventory bytes intact.
 if(!baseline){
  await q('loadfile').setInputFiles(file(longname,initial));
  const handled=p.waitForEvent('dialog').then(async d=>{assert.match(d.message(),/Заменить опись/);await d.dismiss()});
  await key('load');await handled;await q('status').getByText(/Восстановление отменено/).waitFor();assert.deepEqual(await dl('save'),applied);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual offline neutral file transfer, long safe filename, checksum reject, canceled late bytes, no state changes/network/JS errors');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
