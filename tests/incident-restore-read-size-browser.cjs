'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=process.env.SMOKE_BASE_URL,KEY='pp-teacher-incidents-v1';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 const c=await b.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 await p.goto(base+'/teachers.html');await p.selectOption('#pc-jump','tp-incident-builder');await p.waitForFunction(()=>!document.querySelector('#ib-save').disabled);
 const q=id=>p.locator('#'+id),raw=()=>p.evaluate(k=>localStorage.getItem(k),KEY);
 await q('ib-title').fill('QA TEMPLATE');await q('ib-save').click();await p.waitForFunction(()=>document.querySelector('#tp-incident-builder').dataset.storagePending!=='true'&&!!localStorage.getItem('pp-teacher-incidents-v1'));const before=await raw();assert.equal(JSON.parse(before).templates.length,1);
 const[d]=await Promise.all([p.waitForEvent('download'),q('ib-export').click()]);const replacement=fs.readFileSync(await d.path());assert.ok(replacement.length>2);
 await p.evaluate(bytes=>{const native=FileReader.prototype.readAsArrayBuffer;window.__seen=[];FileReader.prototype.readAsArrayBuffer=function(f){if(f.name==='mismatch.json'){const replacement=new Blob([Uint8Array.from(bytes)],{type:'application/json'});window.__seen.push([f.size,replacement.size]);return native.call(this,replacement)}return native.call(this,f)}},[...replacement]);
 let prompts=0;const guard=d=>{prompts++;void d.dismiss()};p.on('dialog',guard);
 for(const [i,selected] of [Buffer.from('{}'),Buffer.alloc(replacement.length+1,32)].entries()){
  await q('ib-title').fill('QA CURRENT DRAFT '+i);await q('ib-title').focus();await q('ib-import-file').setInputFiles({name:'mismatch.json',mimeType:'application/json',buffer:selected});await p.waitForFunction(()=>document.querySelector('#ib-status').textContent.includes('Размер прочитанного файла не совпадает')&&!document.querySelector('#ib-import-file').value);
  assert.equal(await raw(),before);assert.equal(await q('ib-title').inputValue(),'QA CURRENT DRAFT '+i);assert.equal(await p.evaluate(()=>document.activeElement.id),'ib-title');assert.equal(prompts,0);
  console.log('PASS mismatched actual native reader selected/read size rejected before write',JSON.stringify({selected:selected.length,returned:replacement.length,oldTemplatesExact:true,draftUnchanged:true,focus:'ib-title'}));
 }
 await q('ib-import-file').setInputFiles({name:'valid.json',mimeType:'application/json',buffer:replacement});await p.waitForFunction(()=>JSON.parse(localStorage.getItem('pp-teacher-incidents-v1')).templates.length===2&&document.querySelector('#tp-incident-builder').dataset.storagePending!=='true');
 const after=await raw(),templates=JSON.parse(after).templates;assert.equal(templates.length,2);assert.deepEqual(templates.slice(0,-1),JSON.parse(before).templates);assert.equal(templates.at(-1).title,'QA TEMPLATE');assert.equal(await q('ib-title').inputValue(),'QA CURRENT DRAFT 1');assert.equal(prompts,0);
 console.log('PASS valid exact native import appends intended template without extra confirmation, existing list and unsaved draft unchanged');
 assert.deepEqual(await p.evaluate(()=>window.__seen),[[2,replacement.length],[replacement.length+1,replacement.length]]);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS native mismatch rejection both directions, valid import and exact original list/draft; no medical/scoring changes.');
 await c.close();
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
