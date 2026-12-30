'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),{execFileSync}=require('child_process');const base=process.env.SMOKE_BASE_URL,baseline=process.env.PRINT_BASELINE==='1';
(async()=>{const b=await chromium.launch({ignoreDefaultArgs:['--disable-back-forward-cache'],args:['--enable-features=BackForwardCache']});try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:820},acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())});
 await c.addInitScript(()=>{window.__pageId=Date.now()+':'+Math.random();window.__persisted=false;window.addEventListener('pageshow',e=>window.__persisted=e.persisted)});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});const probe=await p.evaluate(()=>new URL('__group26-transport-'+Date.now()+'.txt',location.href).href);assert.equal(await p.evaluate(async u=>{try{return(await fetch(u,{cache:'no-store'})).status}catch{return null}},probe),404);await c.setOffline(true);await p.waitForFunction(async u=>{try{await fetch(u+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});
 const go=async route=>{const res=await p.goto(base+'/'+route);assert.ok(res.ok()&&res.fromServiceWorker())};
 const pdf=async()=>execFileSync('pdftotext',['-raw','-','-'],{input:await p.pdf({format:'A4',printBackground:true}),encoding:'utf8'});
 const q=id=>p.locator('#'+id);
 const cases=[{route:'lab/planqa/workflow.html',id:'include-local-print',field:'actual',marker:'QA-WORKFLOW-HISTORY-ACTUAL'},
 {route:'lab/planqa/index.html',id:'include-local-print',field:'ed-phrase',marker:'QA-ORGANIZER-HISTORY-DRAFT'},
 {route:'lab/acceptance/index.html',id:'print-private',field:'',marker:'QA-ACCEPTANCE-HISTORY-DRAFT'}];
 for(const v of cases){
  await go(v.route);let field=v.field?q(v.field):p.locator('#rows article input[type=text]').first();
  await field.fill(v.marker);assert.equal(await q(v.id).isChecked(),false);assert.doesNotMatch(await pdf(),new RegExp(v.marker));await q(v.id).check();
  if(v.route.includes('acceptance')){
   const row=p.locator('#rows article').first();await row.locator('select').nth(0).selectOption('fail');await row.locator('select').nth(1).selectOption('owner');await row.getByRole('button',{name:'Записать',exact:true}).click();await q('review-persist').check();
  }
  const opted=(await pdf()).includes(v.marker);console.log('OPTED',v.route,opted);
  const old=await p.evaluate(()=>window.__pageId);await go('lab/index.html');await p.goBack();await p.waitForFunction(()=>window.__persisted||performance.getEntriesByType('navigation')[0]?.type==='back_forward');await p.evaluate(()=>new Promise(requestAnimationFrame));
  if(v.route.includes('acceptance')){
   await q('review-restore').waitFor();await p.locator('#rows article input[type=text]').nth(1).fill('QA-RESTORE-DRAFT');await Promise.all([p.waitForEvent('dialog').then(d=>d.accept()),q('review-restore-apply').click()]);await q('review-restore').waitFor({state:'hidden'});
  }
  field=v.field?q(v.field):p.locator('#rows article input[type=text]').first();const now=await p.evaluate(()=>({id:window.__pageId,persisted:window.__persisted,nav:performance.getEntriesByType('navigation')[0]?.type}));
  const restored=await field.inputValue(),checked=await q(v.id).isChecked(),beforePrint=await p.evaluate(()=>({body:document.body.dataset.printLocal,root:document.documentElement.dataset.printPrivate}));
  const leaked=(await pdf()).includes(v.marker);const afterPrint=await p.evaluate(()=>({body:document.body.dataset.printLocal,root:document.documentElement.dataset.printPrivate}));
  console.log('BACK_PRINT',JSON.stringify({route:v.route,old,now,restored:restored===v.marker,checked,beforePrint,afterPrint,leaked,opted}));
  if(baseline){assert.equal(checked,true);assert.equal(leaked,true);assert.equal(opted,true)}else{assert.equal(checked,false);assert.equal(leaked,false);await q(v.id).evaluate(e=>e.checked=true);assert.doesNotMatch(await pdf(),new RegExp(v.marker));assert.equal(await q(v.id).isChecked(),false);if(!v.route.includes('acceptance'))await field.fill(v.marker);await q(v.id).check();const explicit=(await pdf()).includes(v.marker);assert.equal(explicit,opted);await q(v.id).uncheck();assert.doesNotMatch(await pdf(),new RegExp(v.marker))}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS actual history PDF probes completed, no JS/external');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
