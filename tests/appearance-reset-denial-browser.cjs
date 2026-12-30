'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.SMOKE_BASE_URL,keys=['pp-theme','pp-style','pp-accent','pp-splash','pp-motion'];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox']});try{
 for(const deniedKey of ['pp-theme','pp-motion','read-denied','healthy']){
 const c=await b.newContext({serviceWorkers:'block',reducedMotion:'no-preference',colorScheme:'light',viewport:{width:320,height:780}}),p=await c.newPage();const errors=[],outside=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base+'/'))outside.push(r.url())});
 await c.addInitScript(({keys,deniedKey})=>{if(localStorage.getItem('qa-seeded')!=='1'){['dark','ocean','#336699','0','0'].forEach((v,i)=>localStorage.setItem(keys[i],v));localStorage.setItem('qa-seeded','1');localStorage.setItem('qa-unrelated-private','UNCHANGED')}const native=Storage.prototype.removeItem;window.__nativeGet=Storage.prototype.getItem;window.__readDenied=false;Storage.prototype.getItem=function(k){if(this===localStorage&&k==='pp-motion'&&window.__readDenied)throw new DOMException('synthetic read denial','SecurityError');return window.__nativeGet.call(this,k)};window.__ops=[];Storage.prototype.removeItem=function(k){if(this===localStorage&&keys.includes(k)){window.__ops.push(k);if(deniedKey==='read-denied'&&k==='pp-motion'){window.__readDenied=true;throw new DOMException('synthetic unknown motion','SecurityError')}if(k===deniedKey)throw new DOMException('synthetic denied setting','SecurityError')}return native.call(this,k)}},{keys,deniedKey});
 await p.goto(base+'/feedback.html');await p.locator('[data-style-btn]').click();await p.locator('.pp-style-modal').waitFor();
 const snapshot=()=>p.evaluate(keys=>({raw:keys.map(k=>window.__nativeGet.call(localStorage,k)),unrelated:localStorage.getItem('qa-unrelated-private'),notice:document.querySelector('[data-style-reset-status]').textContent,focus:document.activeElement?.hasAttribute('data-style-reset'),theme:document.documentElement.dataset.theme,style:document.documentElement.dataset.style,motion:document.documentElement.dataset.motion||null,checked:document.querySelector('[data-motion-toggle]').getAttribute('aria-checked'),hint:document.querySelector('[data-motion-hint]').textContent,ops:window.__ops}),keys);
 const before=await snapshot();assert.equal(before.motion,'off');assert.equal(before.checked,'false');
 await p.locator('[data-style-reset]').focus();await p.keyboard.press('Enter');const after=await snapshot();
 assert.equal(after.focus,true);assert.equal(after.unrelated,'UNCHANGED');assert.deepEqual(after.ops,keys);
 assert.equal(await p.locator('[data-style-reset-status]').getAttribute('role'),'status');assert.equal(await p.locator('[data-style-reset-status]').getAttribute('aria-live'),'polite');
 const expected=deniedKey==='pp-theme'?['dark',null,null,null,null]:deniedKey==='healthy'?[null,null,null,null,null]:[null,null,null,null,'0'];
 assert.deepEqual(after.raw,expected);
 if(deniedKey==='pp-motion'||deniedKey==='read-denied'){assert.equal(after.motion,'off');assert.equal(after.checked,'false');}else{assert.equal(after.motion,null);assert.equal(after.checked,'true');}
 if(deniedKey==='healthy')assert.match(after.notice,/Оформление сброшено/);else assert.match(after.notice,/подтверждён не полностью/);
 assert.equal(after.theme,deniedKey==='pp-theme'?'dark':'light');assert.equal(after.style,'classic');
 await p.reload();await p.locator('[data-style-btn]').click();await p.locator('.pp-style-modal').waitFor();const restored=await snapshot();assert.equal(restored.motion,after.motion);assert.equal(restored.checked,after.checked);assert.deepEqual(restored.raw,expected);assert.equal(restored.unrelated,'UNCHANGED');assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 console.log('PASS per-key reset actual readback and effective motion state preserved',JSON.stringify({deniedKey,after,restored}));
 await c.close();
 }
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
