"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{
  for(const lang of ['ru','en','zh'])for(const width of [320,390,768]){
   const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
   await context.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
   const page=await context.newPage();
   await page.goto(base+'/reference.html',{waitUntil:'networkidle'});
   await page.locator('#reference-atlas-topics[aria-busy=false] button').first().waitFor();
   // Text-only enlargement surrogate: root rem doubles; viewport stays fixed.
   await page.evaluate(()=>document.documentElement.style.fontSize='200%');
   await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);
   await page.evaluate(()=>document.fonts.ready);
   const result=await page.evaluate(()=>({rootFont:parseFloat(getComputedStyle(document.documentElement).fontSize),width:innerWidth,documentWidth:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('#reference-atlas-topics button')].map(b=>({label:b.textContent,w:b.clientWidth,sw:b.scrollWidth,h:b.clientHeight,sh:b.scrollHeight,font:parseFloat(getComputedStyle(b).fontSize)}))}));
   assert.equal(result.buttons.length,10);assert.ok(result.rootFont>=31.99);
   assert.ok(result.documentWidth<=width+1,'page fits at enlarged text');
   assert.ok(result.buttons.every(b=>b.font>=30&&b.sh<=b.h+1&&b.sw<=b.w+1),JSON.stringify(result.buttons));
   const button=page.locator('#reference-atlas-topics [data-topic="bleed"]');
   await button.focus();await page.keyboard.press('Space');
   assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.ok(await page.locator('#reference-atlas-selection a[href="method.html#m03"]').isVisible());
   await page.evaluate(()=>document.documentElement.style.fontSize='');
   await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)<=16.01);
   assert.equal(await button.evaluate(b=>b.getBoundingClientRect().height),68,'normal label footprint remains unchanged');
   console.log(`PASS ${lang}/${width}: 10 enlarged labels fit, keyboard selection works, normal 68px row restored`);
   await context.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
