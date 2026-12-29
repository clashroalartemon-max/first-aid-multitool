"use strict";
const assert=require('node:assert/strict');const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  for(const width of [320,390,1365]){
   const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0');window.__memoCLS=0;window.print=()=>window.__memoPrintCalls=(window.__memoPrintCalls||0)+1;new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__memoCLS+=e.value;})).observe({type:'layout-shift',buffered:true});},lang);
   const page=await c.newPage();await page.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());let release,arrived;const hold=new Promise(r=>release=r),started=new Promise(r=>arrived=r);
   if(lang!=='ru')await page.route(lang==='zh'?'**/js/i18n-zh.json*':'**/js/i18n.js*',async r=>{arrived();await hold;return r.continue();});
   try{
    await page.goto(base+'/memo.html',{waitUntil:'domcontentloaded'});if(lang!=='ru')await started;await page.locator('#print-memo').waitFor();await page.evaluate(()=>document.fonts.ready);
    const measure=()=>page.evaluate(()=>{const group=document.querySelector('#main .pp-actions'),r=group.getBoundingClientRect(),controls=[...group.querySelectorAll('button,a')],rects=controls.map(e=>e.getBoundingClientRect());return {layout:getComputedStyle(group).display,height:r.height,rows:new Set(rects.map(r=>Math.round(r.top))).size,doc:document.documentElement.scrollWidth,fit:controls.every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1),sectionTop:document.querySelector('#main .pp-card').getBoundingClientRect().top,links:controls.slice(1).map(e=>e.getAttribute('href'))};});
    const initial=await measure();if(lang!=='ru')await page.waitForTimeout(450);release();await page.waitForFunction(l=>document.documentElement.lang===l,lang);await page.waitForLoadState('load');await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(250);
    const ready=await measure(),cls=await page.evaluate(()=>window.__memoCLS);
    assert.deepEqual(initial.links,['alg.html','tools.html']);assert.deepEqual(ready.links,initial.links);assert.ok(initial.fit&&ready.fit&&ready.doc<=width+1);
    if(width<=600){assert.equal(initial.layout,'grid');assert.equal(ready.layout,'grid');assert.equal(initial.rows,2);assert.equal(ready.rows,2);assert.ok(Math.abs(initial.height-ready.height)<=1,'action group height stable through language load');}
    await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);const zoom=await measure();assert.ok(zoom.fit&&zoom.doc<=width+1);if(width<=600)assert.equal(zoom.rows,2);
    const print=page.locator('#print-memo');await print.focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.__memoPrintCalls),1);
    console.log(JSON.stringify({pass:true,lang,width,initial,ready,cls,zoomFit:zoom.fit,printKeyboard:true}));
   }finally{release();await c.close();}
  }
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
