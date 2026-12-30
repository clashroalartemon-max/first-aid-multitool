'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=process.env.SMOKE_BASE_URL,KEY='pp-classroom-v1';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 const c=await b.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),p=await c.newPage(),errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 await p.goto(base+'/teachers.html');await p.selectOption('#pc-jump','pp-classroom');await p.check('#pc-consent');await p.waitForFunction(()=>localStorage.getItem('pp-classroom-consent')==='1'&&document.getElementById('pp-classroom').dataset.journalPending==='false');
 const raw=()=>p.evaluate(()=>['pp-classroom-v1','pp-classroom-consent','pp-live-classroom-v1'].map(k=>localStorage.getItem(k)));
 async function create(title,code){await p.fill('#pc-group','SYNTH');await p.fill('#pc-title',title);await p.click('#pc-session-form button');await p.waitForFunction(t=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions[0]?.title===t&&document.getElementById('pp-classroom').dataset.journalPending==='false',title);await p.fill('#pc-student-code',code);await p.click('#pc-student-form button');await p.waitForFunction(c=>JSON.parse(localStorage.getItem('pp-classroom-v1'))?.sessions[0].students.some(s=>s.code===c)&&document.getElementById('pp-classroom').dataset.journalPending==='false',code)}
 async function choose(buffer,name='mismatch.json'){const[chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#pc-import-json')]);await chooser.setFiles({name,mimeType:'application/json',buffer})}
 await create('QA REPLACEMENT','QA-01');const[d]=await Promise.all([p.waitForEvent('download'),p.click('#pc-export-json')]);const replacement=fs.readFileSync(await d.path());assert.equal(JSON.parse(replacement).sessions.length,1);
 await p.evaluate(bytes=>{const native=FileReader.prototype.readAsArrayBuffer;window.__seen=[];FileReader.prototype.readAsArrayBuffer=function(f){if(f.name==='mismatch.json'){const replacement=new Blob([Uint8Array.from(bytes)],{type:'application/json'});window.__seen.push([f.size,replacement.size]);return native.call(this,replacement)}return native.call(this,f)}},[...replacement]);
 await create('QA PRIOR CURRENT','QA-02');const before=await raw();assert.equal(JSON.parse(before[0]).sessions.length,2);
 let prompts=0;const guard=d=>{prompts++;void d.dismiss()};p.on('dialog',guard);
 for(const selected of [Buffer.from('{}'),Buffer.alloc(replacement.length+1,32)]){
  await p.locator('#pc-import-json').focus();await choose(selected);
  await p.waitForFunction(()=>document.querySelector('#pc-status').textContent.includes('Размер прочитанного файла не совпадает')&&document.querySelector('#pc-import-file').value==='');
  assert.deepEqual(await raw(),before);assert.equal(prompts,0);assert.equal(await p.evaluate(()=>document.activeElement.id),'pc-import-json');
  console.log('PASS mismatched actual native reader selected/read size rejected before prompt',JSON.stringify({selected:selected.length,returned:replacement.length,journalConsentBoardExact:true,focus:'pc-import-json'}));
 }
 p.off('dialog',guard);
 p.once('dialog',d=>d.accept());await choose(replacement,'valid.json');await p.waitForFunction(()=>document.querySelector('#pc-status').textContent.includes('Резервная копия импортирована')&&document.querySelector('#pp-classroom').dataset.journalPending==='false');
 const after=await raw();assert.equal(JSON.parse(after[0]).sessions.length,1);assert.equal(JSON.parse(after[0]).sessions[0].title,'QA REPLACEMENT');assert.notEqual(after[0],before[0]);assert.equal(after[1],before[1]);assert.equal(after[2],before[2]);
 console.log('PASS subsequent valid native selected file accepted only after explicit confirmation; expected synthetic replacement, consent+pult unchanged');
 assert.deepEqual(await p.evaluate(()=>window.__seen),[[2,replacement.length],[replacement.length+1,replacement.length]]);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('PASS native mismatch rejection both directions, valid restore and exact previous raw/consent/board before explicit valid confirmation; no score updates tested.');
 await c.close();
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
