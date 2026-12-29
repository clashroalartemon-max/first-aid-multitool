"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const origin=new URL(base).origin;
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{for(const lang of ['ru','en','zh']){
  const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block'});
  await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const methodPath=new URL(base+'/'+(lang==='ru'?'':lang+'/')+'data/glossary.json').pathname;
  let attempts=0,fallback=0,unblock;
  const hold=new Promise(resolve=>{unblock=resolve;});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
   if(u.pathname.endsWith('/data/glossary.json')){
    if(u.pathname!==methodPath)fallback++;
    else{
     attempts++;
     if(attempts<=2)return r.fulfill({status:503,body:'Synthetic unavailable'});
     if(attempts===3)await hold;
    }
   }return r.continue();
  });
  try{
   // A preset link should only focus the selected topic when the local retry
   // actually retained focus, not after the learner moves on to a different task.
   await page.goto(base+'/reference.html?atlas=bleed#reference-atlas',{waitUntil:'domcontentloaded'});
   const grid=page.locator('#reference-atlas-topics'),local=page.locator('#reference-atlas-retry'),lower=page.locator('#reference-retry'),search=page.locator('#reference-search');
   await local.waitFor();await lower.waitFor();
   assert.equal(await grid.getAttribute('aria-busy'),'false');
   assert.equal(await grid.locator('span[aria-hidden=true]').count(),0);assert.equal(await grid.locator('button').count(),1);
   assert.equal(await local.getAttribute('aria-controls'),'reference-atlas-topics reference-catalog');
   assert.ok(await grid.evaluate(el=>el.getBoundingClientRect().height<160),'failure does not leave a giant placeholder grid');
   await local.focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.getElementById('reference-atlas-retry')?.getAttribute('aria-disabled')===null);
   assert.equal(attempts,2);assert.ok(await local.evaluate(e=>e===document.activeElement),'repeated failure retains retry focus');
   await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname===methodPath),page.keyboard.press('Space')]);
   assert.equal(await local.getAttribute('aria-disabled'),'true');assert.equal(await lower.getAttribute('aria-disabled'),'true');
   assert.equal(await grid.getAttribute('aria-busy'),'true'); await page.keyboard.press('Enter');
   if(lang==='zh')await search.focus();
   unblock();await local.waitFor({state:'detached'});await lower.waitFor({state:'hidden'});
   const selected=grid.locator('[data-topic=bleed]');assert.equal(await selected.getAttribute('aria-pressed'),'true');
   assert.equal(await grid.locator('button').count(),10);assert.equal(await grid.getAttribute('aria-busy'),'false');
   assert.ok(await (lang==='zh'?search:selected).evaluate(e=>e===document.activeElement),'focus restored only if retry retained focus');
   assert.equal(attempts,3);assert.equal(fallback,0);assert.deepEqual(errors,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log(`PASS ${lang}: error replaces skeleton; repeated failure, shared guarded retry, no duplicate/fallback, preset recovery and conditional focus`);
  }finally{unblock();await c.close();}
 }}finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
