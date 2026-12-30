'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:4481',baseline=process.env.TRANSFER_SIZE_BASELINE==='1';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),producer=await c.newPage(),errors=[];producer.on('pageerror',e=>errors.push(e.message));const q=(p,id)=>p.locator('#'+id),dl=async(p,id)=>{await p.bringToFront();const[d]=await Promise.all([p.waitForEvent('download'),q(p,id).click()]);return fs.readFileSync(await d.path())},url=base+'/lab/transfer/index.html';
 await producer.goto(url);const event=await dl(producer,'publish');const planned=producer.locator('#items input').first();await planned.fill('2');await planned.press('Tab');const state=await dl(producer,'save');assert.ok(event.length>2&&state.length>2);
 for(const [kind,bytes] of [['event',event],['state',state]]){const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);const old=await dl(p,'save');
 await p.evaluate(({kind,bytes})=>{const original=File.prototype.arrayBuffer;window.__qaRead=null;File.prototype.arrayBuffer=function(){if(this.name!=='mismatch-'+kind+'.json')return original.call(this);const raw=Uint8Array.from(bytes).buffer;window.__qaRead={selected:this.size,returned:raw.byteLength};return Promise.resolve(raw)}},{kind,bytes:[...bytes]});
 const input=kind==='event'?'eventfile':'loadfile';await q(p,input).setInputFiles({name:'mismatch-'+kind+'.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 if(kind==='event'){await q(p,'inspect').click();if(baseline){await q(p,'preview').getByText(/контрольная сумма совпала/).waitFor();await q(p,'apply').click()}else await q(p,'status').getByText(/Размер прочитанного файла/).waitFor();}
 else{if(baseline)p.once('dialog',d=>d.accept());await q(p,'load').click();await q(p,'status').getByText(baseline?/Локальная опись восстановлена/:/Размер прочитанного файла/).waitFor()}
 const seen=await p.evaluate(()=>window.__qaRead),importStatus=await q(p,'status').textContent(),after=await dl(p,'save');assert.equal(seen.selected,2);assert.equal(seen.returned,bytes.length);console.log(JSON.stringify({kind,seen,status:importStatus,changed:!old.equals(after),apply:await q(p,'apply').isEnabled()}));if(baseline)assert.notDeepEqual(after,old);else{assert.deepEqual(after,old);assert.equal(await q(p,'apply').isDisabled(),true)}
 // Native properly selected original bytes remain usable after the failed transfer.
 if(!baseline){
 await q(p,input).setInputFiles({name:'mismatch-'+kind+'.json',mimeType:'application/json',buffer:Buffer.alloc(bytes.length+1,32)});
 await q(p,kind==='event'?'inspect':'load').click();await q(p,'status').getByText(/Размер прочитанного файла/).waitFor();
 const short=await p.evaluate(()=>window.__qaRead),shortStatus=await q(p,'status').textContent();console.log(JSON.stringify({kind,mismatch:'shorter',seen:short,status:shortStatus}));assert.equal(short.selected,bytes.length+1);assert.equal(short.returned,bytes.length);assert.deepEqual(await dl(p,'save'),old);assert.equal(await q(p,'apply').isDisabled(),true);
 await q(p,input).setInputFiles({name:'valid-'+kind+'.json',mimeType:'application/json',buffer:bytes});if(kind==='event'){await q(p,'inspect').click();await q(p,'preview').getByText(/контрольная сумма совпала/).waitFor();await q(p,'apply').click()}else{p.once('dialog',d=>d.accept());await q(p,'load').click();await q(p,'status').getByText(/Локальная опись восстановлена/).waitFor()}assert.notDeepEqual(await dl(p,'save'),old)}
 await p.close();}
 assert.deepEqual(errors,[]);await c.close();console.log(baseline?'BASELINE actual selected File size mismatch native event/state imports accept substituted valid envelope and mutate prior state':'PASS actual both size mismatch imports reject, old raw exact, subsequent real valid transfer intact');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
