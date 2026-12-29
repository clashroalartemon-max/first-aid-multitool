'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const base=process.env.SMOKE_BASE_URL,baseline=process.env.SPEECH_BASELINE==='1';assert.ok(base.startsWith('http://127.0.0.1:'));
function silence(){const n=1600,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b}
(async()=>{const b=await chromium.launch({args:[]});try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:600},reducedMotion:'reduce'}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await c.addInitScript(()=>{if(location.pathname.endsWith('/lab/speech/index.html')){const deny=()=>{throw new DOMException('synthetic storage denied','SecurityError')};Storage.prototype.getItem=deny;Storage.prototype.setItem=deny;Storage.prototype.removeItem=deny;}else try{localStorage.setItem('pp-splash','0')}catch{}});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 const probe=await p.evaluate(()=>new URL('__speech-transport-probe-'+Date.now()+'.txt',location.href).href);assert.equal(await p.evaluate(async u=>{try{return(await fetch(u,{cache:'no-store'})).status}catch{return null}},probe),404);
 await c.setOffline(true);await p.waitForFunction(async u=>{try{await fetch(u+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});
 const response=await p.goto(base+'/lab/speech/index.html');assert.equal(response.fromServiceWorker(),true);const q=id=>p.locator('#'+id);
 assert.equal(await p.evaluate(()=>{try{localStorage.getItem('fixture');return false}catch{return true}}),true);
 assert.equal(await p.evaluate(()=>{try{sessionStorage.setItem('fixture','x');return false}catch{return true}}),true);
 await p.evaluate(()=>{document.documentElement.style.fontSize='200%';document.body.style.fontSize='32px'});assert.equal(await p.evaluate(()=>getComputedStyle(document.body).fontSize),'32px');assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
 const input=q('file'),actual=q('actual'),player=q('player'),confirm=q('confirm'),result=q('result'),run=q('run'),state=q('state');
 await input.setInputFiles({name:'synthetic-silence.wav',mimeType:'audio/wav',buffer:silence()});await p.waitForFunction(()=>document.querySelector('#player').duration>0);assert.equal(await player.isVisible(),true);assert.equal(await run.isEnabled(),true);
 // Actual manual comparison, no model launch or real speech claim.
 const text='Альфа 24 Бета 10 30 тестовыймаркер';await actual.fill(text);await confirm.focus();await p.keyboard.press('Space');await q('compare').focus();await p.keyboard.press('Enter');assert.match(await result.innerText(),/Лишние — тестовыймаркер/);
 const read=()=>p.evaluate(()=>({actual:document.getElementById('actual').value,confirmed:document.getElementById('confirm').checked,result:document.getElementById('result').textContent,src:document.getElementById('player').getAttribute('src'),visible:!document.getElementById('player').hidden,canRun:!document.getElementById('run').disabled}));
 const before=await read();assert.equal(before.actual,text);assert.ok(before.confirmed&&before.src.startsWith('blob:')&&before.canRun);
 await input.focus();await input.setInputFiles({name:'invalid-tiny.wav',mimeType:'audio/wav',buffer:Buffer.alloc(16)});await state.getByText(/Нужна непустая запись/).waitFor();const tiny=await read();console.log('TINY_RESULT',JSON.stringify({before:{...before,src:'blob:local'},after:{...tiny,src:tiny.src?'blob:local':null}}));
 if(baseline){assert.equal(tiny.actual,'');assert.equal(tiny.confirmed,false);assert.equal(tiny.result,'');assert.equal(tiny.src,null);assert.equal(tiny.visible,false);assert.equal(tiny.canRun,false);console.log('REPRODUCED rejected tiny audio wipes established manual transcript/comparison and prior valid audio');}
 else{
  assert.deepEqual(tiny,before);assert.equal(await input.evaluate(e=>e.files.length),0);assert.equal(await p.evaluate(()=>document.activeElement.id),'file');assert.match(await state.innerText(),/сохранены/);
  // Oversize selection also rejected atomically, no model launch/record access.
  await input.setInputFiles({name:'invalid-oversize.wav',mimeType:'audio/wav',buffer:Buffer.alloc(6000001)});await state.getByText(/Нужна непустая запись/).waitFor();assert.deepEqual(await read(),before);assert.equal(await input.evaluate(e=>e.files.length),0);
  await q('compare').focus();await p.keyboard.press('Enter');assert.deepEqual(await read(),before);
  const pdf=path.join(os.tmpdir(),'speech-invalid-preserve-'+process.pid+'.pdf');await p.evaluate(()=>{document.documentElement.style.fontSize='100%';document.body.style.fontSize='16px'});await p.pdf({path:pdf,format:'A4'});const doc=spawnSync('pdftotext',[pdf,'-'],{encoding:'utf8'});assert.equal(doc.status,0);assert.match(doc.stdout,/Расслышать числа и названия/);assert.doesNotMatch(doc.stdout,/тестовыймаркер|synthetic-silence|invalid-tiny|invalid-oversize/);
  // Explicit clear still deletes user-visible temporary data and audio; not a persistence promise.
  await q('clear').focus();await p.keyboard.press('Enter');const cleared=await read();assert.deepEqual(cleared,{actual:'',confirmed:false,result:'',src:null,visible:false,canRun:false});
  console.log('PASS rejected tiny/oversize file preserves actual confirmed text/result/player blob, keyboard focus unchanged, manual compare/retry, print excludes transcript and filenames, explicit clear still works');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual signed SW offline with uncached transport denied, storage SecurityError fixture, 320px true 200% text, no JS/external; no ASR/physical speech claim');
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
