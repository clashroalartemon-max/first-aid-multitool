'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');const base=process.env.SMOKE_BASE_URL,baseline=process.env.HISTORY_BASELINE==='1';
(async()=>{const b=await chromium.launch({ignoreDefaultArgs:['--disable-back-forward-cache'],args:['--enable-features=BackForwardCache']});
try{
 const c=await b.newContext({serviceWorkers:'allow',viewport:{width:320,height:640},acceptDownloads:true}),p=await c.newPage();
 await c.addInitScript(()=>{window.__qa=Date.now()+':'+Math.random();window.__persisted=false;window.addEventListener('pageshow',e=>window.__persisted=e.persisted)});
 await p.goto(base+'/index.html');await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:180000});await p.reload();await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});
 const probe=await p.evaluate(()=>new URL('__group24-transport-'+Date.now()+'.txt',location.href).href);assert.equal(await p.evaluate(async u=>{try{return(await fetch(u,{cache:'no-store'})).status}catch{return null}},probe),404);await c.setOffline(true);await p.waitForFunction(async u=>{try{await fetch(u+'?offline=1',{cache:'no-store'});return false}catch{return true}},probe,{timeout:10000});
 const go=async path=>{const r=await p.goto(base+'/'+path);assert.ok(r.ok()&&r.fromServiceWorker())};
 const q=id=>p.locator('#'+id),sample={schema:'plan2-v6-summary-1',exercise:'synthetic',receipt:'a'.repeat(24),mode:'solo',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))};
 await go('lab/groups/index.html');await q('persist').check();await q('files').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(sample,null,2))});await q('totals').getByText(/Принято попыток: 1/).waitFor();await q('mode').selectOption('solo');await q('empty').check();
 const old=await p.evaluate(()=>({id:window.__qa,raw:sessionStorage.getItem('firstaid-study-group-session-v11')}));await go('lab/index.html');await go('lab/groups/index.html?new=1');await q('totals').getByText(/Принято попыток: 1/).waitFor();await q('clear').click();assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-study-group-session-v11')),null);
 await p.goBack();await p.goBack();await p.waitForFunction(()=>window.__persisted||performance.getEntriesByType('navigation')[0]?.type==='back_forward');await p.evaluate(()=>new Promise(requestAnimationFrame));
 const result=await p.evaluate(()=>({id:window.__qa,persisted:window.__persisted,raw:sessionStorage.getItem('firstaid-study-group-session-v11'),nav:performance.getEntriesByType('navigation')[0]?.type,notRestored:performance.getEntriesByType('navigation')[0]?.notRestoredReasons?.toJSON?.(),total:document.querySelector('#totals')?.textContent,consent:document.querySelector('#persist')?.checked,mode:document.querySelector('#mode')?.value,empty:document.querySelector('#empty')?.checked}));
 console.log('BFCACHE_RESULT',JSON.stringify({old:old.id,...result}));if(result.persisted&&result.id===old.id){assert.equal(result.raw,null);console.log('ACTUAL_BFCACHE');}else console.log('FRESH_BACK_DOCUMENT');
 assert.equal(result.raw,null);
 if(baseline){assert.equal(result.consent,true);assert.match(result.total,/Принято попыток: 0/)}else{assert.equal(result.consent,false);assert.match(result.total,/Принято попыток: 0/);assert.equal(result.mode,'');assert.equal(result.empty,false)}
 const item={...sample,receipt:'b'.repeat(24)};
 await q('files').setInputFiles({name:'new-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(item,null,2))});await q('totals').getByText(/Принято попыток: 1/).waitFor();
 const after=await p.evaluate(()=>({checked:document.querySelector('#persist').checked,raw:sessionStorage.getItem('firstaid-study-group-session-v11')}));
 console.log('NEW_ACCEPTED_STATE',JSON.stringify(after));assert.equal(after.raw,null);
 if(baseline){assert.equal(after.checked,true);console.log('REPRODUCED visible checked opt-in but new accepted session not saved after clear/back');}
 else{assert.equal(after.checked,false);await q('persist').check();assert.ok(await p.evaluate(()=>sessionStorage.getItem('firstaid-study-group-session-v11')));await q('persist').uncheck();assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-study-group-session-v11')),null);console.log('PASS cleared history returns unchecked/default filters, new accepted data remains memory-only until explicit new opt-in, revoke works');
  // Newer explicit same-tab consent wins over the older history entry's unchecked form.
  await go('lab/index.html');await go('lab/groups/index.html?new=2');await q('persist').check();await q('files').setInputFiles({name:'latest-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...sample,receipt:'c'.repeat(24)},null,2))});await q('totals').getByText(/Принято попыток: 1/).waitFor();await q('mode').selectOption('trio');await q('empty').check();const current=await p.evaluate(()=>sessionStorage.getItem('firstaid-study-group-session-v11'));assert.ok(current);await p.goBack();await p.goBack();await p.waitForFunction(()=>document.querySelector('#totals')?.textContent.includes('Принято попыток: 1'));await p.evaluate(()=>new Promise(requestAnimationFrame));
  assert.equal(await q('persist').isChecked(),true);assert.equal(await q('mode').inputValue(),'trio');assert.equal(await q('empty').isChecked(),true);assert.equal(await p.evaluate(()=>sessionStorage.getItem('firstaid-study-group-session-v11')),current);
  console.log('PASS newer same-tab explicit opt-in and accepted raw/filter selections survive Back exactly, no old data resurfaced');
 }

}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
