"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  for(const width of [320,390,1365]){
   const c=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0');},lang);
   const page=await c.newPage();await page.goto(base+'/scenarios.html?topic=bleed&level=2',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
   const chip=selector=>page.locator(selector),query=chip('#scn-q');await query.waitFor();
   assert.equal(await chip('[data-topic=bleed]').getAttribute('aria-pressed'),'true');assert.equal(await chip('[data-lvl="2"]').getAttribute('aria-pressed'),'true');
   async function press(selector,key,verify){const button=chip(selector);await button.focus();await page.keyboard.press(key);assert.ok(await button.evaluate(e=>e===document.activeElement&&getComputedStyle(e).visibility==='visible'),selector+' lost focus');if(verify)await verify(button);}
   await press('[data-topic=safety]','Enter',async b=>assert.equal(await b.getAttribute('aria-pressed'),'true'));
   assert.equal(await chip('[data-topic=bleed]').getAttribute('aria-pressed'),'true');assert.equal(await chip('[data-lvl="2"]').getAttribute('aria-pressed'),'true');
   const next=await chip('[data-topic=safety]').evaluate(e=>e.nextElementSibling?.getAttribute('data-topic'));assert.ok(next);await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('data-topic')),next,'Tab advances from retained topic control');
   await press('[data-topic=safety]','Space',async b=>assert.equal(await b.getAttribute('aria-pressed'),'false'));
   await press('[data-lvl="1"]','Space',async b=>assert.equal(await b.getAttribute('aria-pressed'),'true'));assert.equal(await chip('[data-lvl="2"]').getAttribute('aria-pressed'),'false');assert.equal(await chip('[data-topic=bleed]').getAttribute('aria-pressed'),'true');
   await press('[data-sort=topic]','Enter',async b=>assert.ok(await b.evaluate(e=>e.classList.contains('is-on'))));
   await press('[data-chains="1"]','Space',async b=>assert.equal(await b.getAttribute('aria-pressed'),'true'));
   await press('[data-chains="1"]','Enter',async b=>assert.equal(await b.getAttribute('aria-pressed'),'false'));
   await press('[data-timed="1"]','Space',async b=>assert.equal(await b.getAttribute('aria-pressed'),'true'));
   await press('[data-timed="1"]','Enter',async b=>assert.equal(await b.getAttribute('aria-pressed'),'false'));
   await press('[data-mission-mode=exam]','Enter',async b=>assert.ok(await b.evaluate(e=>e.classList.contains('is-on'))));
   await press('[data-mission-mode=practice]','Space',async b=>assert.ok(await b.evaluate(e=>e.classList.contains('is-on'))));
   await query.fill('SYNTHETIC-FILTER-PROBE');await page.waitForTimeout(200);await press('[data-topic=all]','Enter',async b=>assert.equal(await b.getAttribute('aria-pressed'),'true'));assert.equal(await query.inputValue(),'SYNTHETIC-FILTER-PROBE');
   // A non-focused/programmatic filter change does not steal unrelated focus.
   const outside=chip('[data-style-btn]');assert.ok(await outside.isVisible());await outside.focus();await page.evaluate(()=>document.querySelector('[data-topic=bleed]').click());assert.ok(await outside.evaluate(e=>e===document.activeElement));
   // More/results controls keep focus if the equivalent still exists. No new
   // training session, result, or scoring operation is started by this test.
   await query.fill('');await page.waitForTimeout(200);await press('[data-topic=all]','Space');await press('[data-lvl=all]','Enter');const more=chip('[data-more="1"]');
   if(await more.count()){await more.focus();await page.keyboard.press('Enter');if(await more.count())assert.ok(await more.evaluate(e=>e===document.activeElement));}
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log(`PASS ${lang}/${width}: topic, Tab, difficulty, sort, chains, timing, mode, query, outside focus, show-more equivalent`);await c.close();
  }
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
