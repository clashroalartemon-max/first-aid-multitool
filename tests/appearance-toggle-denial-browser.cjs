'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL;
(async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{
 for(const failure of ['write','readback','noop','healthy'])for(const initial of ['1','0']){
  const c=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'no-preference',serviceWorkers:'block'});
  await c.addInitScript(({failure,initial})=>{
   const set=Storage.prototype.setItem,get=Storage.prototype.getItem,remove=Storage.prototype.removeItem;
   if(!get.call(localStorage,'qa-probe')){for(const [k,v] of Object.entries({'pp-motion':initial,'pp-splash':'0','pp-theme':'dark','pp-style':'ocean','pp-accent':'#335577','qa-probe':'unrelated'}))set.call(localStorage,k,v);}
   window.qaFailure=false;window.qaRaw=()=>get.call(localStorage,'pp-motion');window.qaOther=()=>['pp-splash','pp-theme','pp-style','pp-accent','qa-probe'].map(k=>get.call(localStorage,k));window.qaProbe=0;window.qaResets=[];
   Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==='pp-motion'&&window.qaFailure){window.qaProbe++;if(failure==='write')throw new DOMException('Denied synthetic preference write','QuotaExceededError');if(failure==='noop')return;}return set.call(this,k,v)};
   Storage.prototype.getItem=function(k){if(this===localStorage&&k==='pp-motion'&&window.qaFailure&&window.qaProbe&&failure==='readback')throw new DOMException('Denied synthetic readback','SecurityError');return get.call(this,k)};
   Storage.prototype.removeItem=function(k){if(this===localStorage&&window.qaFailure)window.qaResets.push(k);return remove.call(this,k)};
  },{failure,initial});
  const p=await c.newPage(),errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
  await p.goto(base+'/index.html');const modal=p.locator('.pp-style-modal');await p.locator('[data-style-btn]').click();
  const button=modal.locator('[data-motion-toggle]');
  const state=()=>p.evaluate(()=>({raw:qaRaw(),off:document.documentElement.dataset.motion==='off',checked:document.querySelector('[data-motion-toggle]')?.getAttribute('aria-checked'),focus:document.activeElement?.hasAttribute('data-motion-toggle'),notice:document.querySelector('[data-style-reset-status]')?.textContent,other:qaOther(),writeAttempts:qaProbe,resets:qaResets}));
  const before=await state(),target=initial==='1'?'0':'1';assert.equal(before.raw,initial);assert.equal(before.off,initial==='0');
  await p.evaluate(()=>qaFailure=true);await button.focus();await p.keyboard.press('Enter');const after=await state();
  const expectedRaw=failure==='write'||failure==='noop'?initial:target;
  assert.equal(after.raw,expectedRaw);assert.equal(after.off,failure==='healthy'?target==='0':true);assert.equal(after.checked,String(!after.off));assert.equal(after.focus,true);assert.equal(after.writeAttempts,1);assert.deepEqual(after.other,before.other);assert.deepEqual(after.resets,[]);
  if(failure==='healthy')assert.equal(after.notice,'');else assert.match(after.notice,/Не удалось подтвердить сохранение настройки.*после перезагрузки/);
  assert.equal(await modal.locator('[data-style-reset-status]').getAttribute('role'),'status');assert.equal(await modal.locator('[data-style-reset-status]').getAttribute('aria-live'),'polite');
  await p.reload();await p.locator('[data-style-btn]').click();const reopened=await state();
  assert.equal(reopened.raw,expectedRaw);assert.equal(reopened.off,expectedRaw==='0');assert.equal(reopened.checked,String(expectedRaw!=='0'));assert.deepEqual(reopened.other,before.other);
  // With storage restored, a real user can explicitly reapply either direction.
  await button.focus();await p.keyboard.press('Enter');const healthy=await state();assert.equal(healthy.raw,expectedRaw==='0'?'1':'0');assert.equal(healthy.off,!reopened.off);assert.equal(healthy.notice,'');assert.equal(healthy.focus,true);assert.deepEqual(healthy.other,before.other);
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('PASS',failure,initial,JSON.stringify({before,after,reopened,healthy}));await c.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
