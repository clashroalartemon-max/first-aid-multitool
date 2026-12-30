'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:4486',baseline=process.env.OWNER_ORGANIZER_SIZE_BASELINE==='1',KEY='fa-owner-review-session-v1';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox']});try{
 const c=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:320,height:780}}),errors=[];const q=(p,id)=>p.locator('#'+id),dl=async p=>{await p.bringToFront();const[d]=await Promise.all([p.waitForEvent('download'),q(p,'export').click()]);return fs.readFileSync(await d.path())},watch=p=>{p.on('pageerror',e=>errors.push(e.message));return p};
 const record=async(p,kind,note)=>{if(kind==='owner'){const row=p.locator('#rows article').first();await row.locator('select').first().selectOption('pass');await row.locator('input[type=text]').fill(note);await row.getByRole('button',{name:'Записать',exact:true}).click()}else{await q(p,'ed-phrase').fill(note);await q(p,'ed-a').fill('QA-SYNTH-A');await q(p,'ed-b').fill('QA-SYNTH-B');await p.locator('#editor-create button').click();await q(p,'editor-list').getByText(new RegExp(note)).waitFor()}};
 for(const [kind,path] of [['owner','lab/acceptance/index.html'],['organizer','lab/planqa/index.html']]){
 const producer=watch(await c.newPage()),p=watch(await c.newPage());await producer.goto(base+'/'+path);await record(producer,kind,'SYNTH NEW '+kind);const replacement=await dl(producer);assert.ok(replacement.length>2);
 await p.goto(base+'/'+path);await record(p,kind,'SYNTH OLD '+kind);if(kind==='owner')await q(p,'review-persist').check();const old=await dl(p),oldRaw=kind==='owner'?await p.evaluate(k=>sessionStorage.getItem(k),KEY):null;assert.ok(old.includes('SYNTH OLD '+kind));
 await p.evaluate(({kind,bytes})=>{const original=File.prototype.arrayBuffer;window.__qaRead=null;File.prototype.arrayBuffer=function(){if(this.name!=='mismatch-'+kind+'.json')return original.call(this);const raw=Uint8Array.from(bytes).buffer;window.__qaRead={selected:this.size,returned:raw.byteLength};return Promise.resolve(raw)}},{kind,bytes:[...replacement]});
 const input=kind==='owner'?'import':'import-file';
 await q(p,input).setInputFiles({name:'mismatch-'+kind+'.json',mimeType:'application/json',buffer:Buffer.from('{}')});
 if(kind==='owner'){
  if(baseline){await q(p,'import-stage').waitFor({state:'visible'});p.once('dialog',d=>d.accept());await q(p,'apply').click();await q(p,'msg').getByText(/Отметки из файла открыты/).waitFor()}
  else{await q(p,'msg').getByText(/Файл не подходит или повреждён/).waitFor();assert.equal(await q(p,'import-stage').isVisible(),false)}
 }else{
  if(baseline)p.once('dialog',d=>d.accept());await q(p,'import').click();await q(p,'files-status').getByText(baseline?/Комплект импортирован и проверен/:/Размер прочитанного файла/).waitFor()
 }
 const seen=await p.evaluate(()=>window.__qaRead),status=await q(p,kind==='owner'?'msg':'files-status').textContent(),after=await dl(p);assert.equal(seen.selected,2);assert.equal(seen.returned,replacement.length);
 console.log(JSON.stringify({kind,seen,status,changed:!old.equals(after),oldRawPreserved:kind==='owner'?await p.evaluate(k=>sessionStorage.getItem(k),KEY)===oldRaw:null}));
 if(baseline){assert.notDeepEqual(after,old);assert.ok(after.includes('SYNTH NEW '+kind));if(kind==='owner')assert.notEqual(await p.evaluate(k=>sessionStorage.getItem(k),KEY),oldRaw)}
 else{assert.deepEqual(after,old);if(kind==='owner')assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),KEY),oldRaw);
 await q(p,input).setInputFiles({name:'mismatch-'+kind+'.json',mimeType:'application/json',buffer:Buffer.alloc(replacement.length+1,32)});
 if(kind==='owner'){await q(p,'msg').getByText(/Файл не подходит или повреждён/).waitFor();assert.equal(await q(p,'import-stage').isVisible(),false)}else{await q(p,'import').click();await q(p,'files-status').getByText(/Размер прочитанного файла/).waitFor()}
 const short=await p.evaluate(()=>window.__qaRead);assert.equal(short.selected,replacement.length+1);assert.equal(short.returned,replacement.length);console.log(JSON.stringify({kind,mismatch:'shorter',seen:short,status:await q(p,kind==='owner'?'msg':'files-status').textContent()}));assert.deepEqual(await dl(p),old);if(kind==='owner')assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),KEY),oldRaw);
 await q(p,input).setInputFiles({name:'valid-'+kind+'.json',mimeType:'application/json',buffer:replacement});if(kind==='owner'){await q(p,'import-stage').waitFor({state:'visible'});p.once('dialog',d=>d.accept());await q(p,'apply').click();await q(p,'msg').getByText(/Отметки из файла открыты/).waitFor()}else{p.once('dialog',d=>d.accept());await q(p,'import').click();await q(p,'files-status').getByText(/Комплект импортирован и проверен/).waitFor()}assert.deepEqual(await dl(p),replacement)}
 await p.close();await producer.close();}
 assert.deepEqual(errors,[]);await c.close();console.log(baseline?'BASELINE actual selected File size mismatch native owner/organizer imports accept substituted valid records and replace previous state':'PASS actual both mismatch imports reject, old raw exact, valid native import unchanged');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
