'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=process.env.SMOKE_BASE_URL,KEY='pp-teacher-lesson-plan-v1';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 const c=await b.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 await p.goto(base+'/teachers.html');await p.selectOption('#pc-jump','tp-lesson-builder');await p.waitForFunction(()=>document.querySelector('#tl-topic').options.length>1);
 const q=id=>p.locator('#'+id),raw=()=>p.evaluate(k=>localStorage.getItem(k),KEY),dl=async()=>{const[d]=await Promise.all([p.waitForEvent('download'),q('tl-export').click()]);return fs.readFileSync(await d.path())},set=(name,buffer)=>q('tl-import-file').setInputFiles({name,mimeType:'application/json',buffer});
 await q('tl-title').fill('QA OLD DURABLE');await q('tl-group').fill('QA');await q('tl-generate').click();await q('tl-save').click();await p.waitForFunction(()=>document.querySelector('#tp-lesson-builder').dataset.storagePending!=='true'&&!!localStorage.getItem('pp-teacher-lesson-plan-v1'));const before=await raw();
 await q('tl-title').fill('QA SUBSTITUTED PLAN');const replacement=await dl();assert.ok(replacement.length>2);
 await p.evaluate(bytes=>{const original=File.prototype.arrayBuffer;window.__seen=[];File.prototype.arrayBuffer=function(){if(this.name==='mismatch.json'){const raw=Uint8Array.from(bytes).buffer;window.__seen.push([this.size,raw.byteLength]);return Promise.resolve(raw)}if(this.name==='reject.json'){return Promise.reject(new Error('synthetic read error'))}if(this.name==='held.json'){const f=this;return new Promise(resolve=>window.__release=()=>original.call(f).then(resolve))}return original.call(this)}},[...replacement]);
 let dialogs=0;p.on('dialog',d=>{dialogs++;void d.dismiss()});
 for(const selected of [Buffer.from('{}'),Buffer.alloc(replacement.length+1,32)]){
  await q('tl-title').fill('QA CURRENT DRAFT');await q('tl-title').focus();await set('mismatch.json',selected);await q('tl-status').getByText(/Размер прочитанного файла не совпадает/).waitFor();
  assert.equal(await q('tl-title').inputValue(),'QA CURRENT DRAFT');assert.equal(await raw(),before);assert.equal(await p.evaluate(()=>document.activeElement.id),'tl-title');assert.equal(dialogs,0);
  console.log('PASS mismatched selected/read size safely rejected',JSON.stringify({selected:selected.length,returned:replacement.length,editor:await q('tl-title').inputValue(),oldDurableExact:true}));
 }
 p.removeAllListeners('dialog');
 assert.deepEqual(await p.evaluate(()=>window.__seen),[[2,replacement.length],[replacement.length+1,replacement.length]]);
 await q('tl-title').fill('QA LATEST DRAFT');await q('tl-title').focus();await set('reject.json',Buffer.from('{}'));await q('tl-status').getByText(/Импорт отклонён/).waitFor();assert.equal(await q('tl-title').inputValue(),'QA LATEST DRAFT');assert.equal(await raw(),before);assert.equal(await p.evaluate(()=>document.activeElement.id),'tl-title');
 await set('held.json',replacement);await p.waitForFunction(()=>typeof window.__release==='function');await q('tl-title').fill('QA MOVED DURING READ');await p.evaluate(()=>window.__release());await q('tl-status').getByText(/изменён во время чтения/).waitFor();assert.equal(await q('tl-title').inputValue(),'QA MOVED DURING READ');assert.equal(await raw(),before);
 p.once('dialog',d=>d.accept());await set('valid.json',replacement);await q('tl-status').getByText(/План восстановлен из JSON/).waitFor();assert.equal(await q('tl-title').inputValue(),'QA SUBSTITUTED PLAN');assert.equal(await raw(),before);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS actual failed read and stale delayed valid read preserve current draft/raw; valid subsequent import accepted. Both size directions rejected with no confirmation, no durable change.');
 await c.close();
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
