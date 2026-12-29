"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try {for(const lang of ['ru','en','zh'])for(const width of [320,390,1365]){
  const c=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce',serviceWorkers:'block'});
  await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage();await page.goto(base+'/glossary.html',{waitUntil:'networkidle'});
  await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  await page.locator('#glossary-list .pp-term').first().waitFor();
  const initialCount=await page.locator('#glossary-list .pp-term').count();assert.ok(initialCount>0);
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);
  const az=page.locator('#glossary-az');
  if(lang==='zh'){
   assert.ok(await az.isHidden());assert.equal(await az.locator('[data-l]').count(),0);
   const query=await page.locator('#glossary-list .pp-term h3').first().textContent();await page.locator('#glossary-search').fill(query);
   await page.waitForFunction(n=>document.querySelectorAll('#glossary-list .pp-term').length<n,initialCount);
   assert.ok(await page.locator('#glossary-list .pp-term').first().isVisible());
   console.log(`PASS ${lang}/${width}: alphabet absent, search remains functional`);
  } else {
   const all=az.locator('[data-l=all]');const letters=az.locator('button:not([disabled]):not([data-l=all])');const a=letters.first(),n=letters.nth(1);
   assert.ok(await letters.count()>1);assert.equal(await all.getAttribute('aria-pressed'),'true');
   await a.focus();const original=await a.elementHandle();await page.keyboard.press('Enter');
   assert.ok(await a.evaluate(e=>e===document.activeElement));assert.ok(await a.evaluate((e,o)=>e===o,original));
   assert.equal(await a.getAttribute('aria-pressed'),'true');assert.equal(await az.locator('[aria-pressed=true]').count(),1);assert.ok(await a.evaluate(e=>e.matches(':focus-visible')&&e.classList.contains('is-on')));
   const count=await page.locator('#glossary-list .pp-term').count();assert.ok(count>0&&count<initialCount);
   await page.keyboard.press('Tab');assert.ok(await n.evaluate(e=>e===document.activeElement),'Tab advances rather than restarting at All');
   await page.keyboard.press('Space');assert.ok(await n.evaluate(e=>e===document.activeElement));assert.equal(await n.getAttribute('aria-pressed'),'true');assert.equal(await a.getAttribute('aria-pressed'),'false');
   await all.focus();await page.keyboard.press('Enter');assert.ok(await all.evaluate(e=>e===document.activeElement));assert.equal(await all.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#glossary-list .pp-term').count(),initialCount);
   assert.equal(await az.locator('[aria-pressed=true]').count(),1);
   console.log(`PASS ${lang}/${width}: Enter/Space, unchanged focus node, next Tab, All restores, selected state announced`);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
