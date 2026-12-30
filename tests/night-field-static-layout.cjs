"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const key='pp-field-check-20261225';const expectedIds=['home','alg','search','scene','tool','offline','lesson','memo'];
const delayedCssMs=Number(process.env.FIELD_STATIC_CSS_DELAY_MS||0);assert.ok(Number.isSafeInteger(delayedCssMs)&&delayedCssMs>=0&&delayedCssMs<=5000,'invalid FIELD_STATIC_CSS_DELAY_MS');
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  for(const width of [320,390,1365]){
   const c=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(({lang,key})=>{if(!localStorage.getItem('pp-lang'))localStorage.setItem('pp-lang',lang);if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({home:true,alg:true}));window.__fieldCLS=0;new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(!e.hadRecentInput)window.__fieldCLS+=e.value;})).observe({type:'layout-shift',buffered:true});},{lang,key});
   const page=await c.newPage();let release;const hold=new Promise(r=>release=r);let requests=0, arrived;const started=new Promise(r=>arrived=r);
   await page.route('**/js/lite-pages.js*',async r=>{requests++;arrived();await hold;return r.continue();});
   // Explicit regression mode for the pre-CSS fixture race; real assets are
   // delayed, not replaced. All nine normal assertions still run.
   if(delayedCssMs)await page.route('**/css/**',async r=>{if(r.request().resourceType()==='stylesheet')await new Promise(x=>setTimeout(x,delayedCssMs));return r.continue();});
   try{
    await page.goto(base+'/field.html',{waitUntil:'commit'});const inputs=page.locator('#field-list input'), fieldset=page.locator('#field-onehand');
    await inputs.nth(7).waitFor();assert.equal(await inputs.count(),8);
    await started;assert.equal(requests,1);
    // A visible DOM after navigation commit can still be unstyled while links
    // are pending. FontFaceSet.ready alone may resolve before CSS discovers
    // the actual font faces. Keep the checklist script blocked and measure
    // the real styled static controls only after all linked styles are ready.
    await page.waitForFunction(()=>{const links=[...document.querySelectorAll('link[rel="stylesheet"]')];return links.length>0&&links.every(e=>e.sheet!==null);},null,{timeout:45000});
    await page.evaluate(async()=>{const list=document.querySelector('#field-list');list.getBoundingClientRect();getComputedStyle(list.querySelector('span')).fontFamily;await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    if(width<=600)await fieldset.waitFor({state:"visible"});else await fieldset.waitFor({state:"hidden"});assert.ok(await fieldset.evaluate(e=>e.disabled));assert.equal(await fieldset.locator("input:disabled").count(),3);
    const original=await inputs.elementHandles();assert.ok(await inputs.evaluateAll(es=>es.every(e=>e.disabled)));assert.deepEqual(await inputs.evaluateAll(es=>es.map(e=>e.getAttribute('data-field-id'))),expectedIds);
    const before=await page.locator('#field-list').boundingBox();assert.ok(before.height>200,'real checklist occupies layout before script');
    const beforeStyle=await page.evaluate(()=>({styles:[...document.querySelectorAll('link[rel="stylesheet"]')].length,loaded:[...document.querySelectorAll('link[rel="stylesheet"]')].filter(e=>e.sheet!==null).length,fonts:document.fonts.status,font:getComputedStyle(document.querySelector('#field-list span')).fontFamily}));assert.equal(beforeStyle.styles,beforeStyle.loaded);assert.equal(beforeStyle.fonts,'loaded');
    await page.waitForTimeout(450);release();await page.waitForFunction(()=>[...document.querySelectorAll('#field-list input')].every(e=>!e.disabled)&&!document.getElementById('field-onehand').disabled);
    await page.waitForFunction(l=>document.documentElement.lang===l,lang);await page.waitForLoadState('networkidle');await page.evaluate(()=>document.fonts.ready);
    // Real controls are identical DOM nodes, not fake skeletons or replacement.
    for(let i=0;i<8;i++)assert.ok(await inputs.nth(i).evaluate((el,old)=>el===old,original[i]));
    const after=await page.locator('#field-list').boundingBox();assert.ok(Math.abs(before.height-after.height)<=80,`checklist footprint remains close through locale/fonts (${lang}/${width}: ${before.height}→${after.height})`);
    const metrics=await page.evaluate(()=>({cls:window.__fieldCLS,doc:document.documentElement.scrollWidth}));assert.ok(metrics.doc<=width+1);
    assert.equal(await inputs.nth(0).isChecked(),true);assert.equal(await inputs.nth(1).isChecked(),true);assert.equal(await inputs.nth(2).isChecked(),false);
    await inputs.nth(2).focus();await page.keyboard.press('Space');await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).search===true,key);assert.ok(await inputs.nth(2).evaluate(e=>e===document.activeElement));
    if(width<=600){const left=page.locator('[name="field-hand-side"][value=left]');await left.focus();await page.keyboard.press('Space');assert.equal(await page.locator('#field-form').getAttribute('data-hand-side'),'left');
    const right=page.locator('[name="field-hand-side"][value=right]');await right.focus();await page.keyboard.press('Space');assert.equal(await page.locator('#field-form').getAttribute('data-hand-side'),'right');}else assert.ok(await fieldset.isHidden());assert.equal(await page.locator('#field-list input:checked').count(),3);
    await page.reload();await page.waitForFunction(()=>[...document.querySelectorAll('#field-list input')].every(e=>!e.disabled));assert.equal(await page.locator('#field-list input:checked').count(),3);assert.equal(await page.locator('[name="field-hand-side"][value=normal]').isChecked(),true);
    await page.locator('#field-reset').focus();await page.keyboard.press('Enter');await page.waitForFunction(k=>localStorage.getItem(k)===null,key);assert.equal(await page.locator('#field-list input:checked').count(),0);
    console.log(JSON.stringify({pass:true,lang,width,initialHeight:before.height,readyHeight:after.height,cls:metrics.cls,beforeStyle,delayedCssMs,originalNodes:true,storageAndHandMode:true}));
   }finally{release();await c.close();}
  }
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
