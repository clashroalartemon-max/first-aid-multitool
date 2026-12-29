"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const locales={ru:'Справочник первой помощи',en:'First aid reference',zh:'急救参考资料'};
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{
 const cases=[];for(const lang of Object.keys(locales))for(const width of [320,390,550,768,1365])cases.push([lang,width,500]);
 for(const lang of Object.keys(locales))cases.push([lang,390,0]);
 for(const [lang,width,delay] of cases){
  const c=await browser.newContext({viewport:{width,height:width>=768?900:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(l=>{localStorage.setItem('pp-lang',l);window.__nightCLS=0;new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__nightCLS+=e.value;}).observe({type:'layout-shift',buffered:true});},lang);
  const page=await c.newPage();
  if(delay)await page.route('**/*',async r=>{if(/\/(data\/(method-index|glossary)\.json|scenarios\/bank\.json|js\/i18n(?:-zh)?\.(?:js|json))$/.test(new URL(r.request().url()).pathname))await new Promise(resolve=>setTimeout(resolve,delay));return r.continue();});
  await page.goto(base+'/reference.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  await page.waitForFunction(t=>document.querySelector('h1')?.textContent===t,locales[lang]);
  await page.locator('#reference-atlas-topics[aria-busy=false] button').first().waitFor();
  await page.locator('#reference-catalog .pp-term').first().waitFor();
  await page.waitForLoadState('networkidle'); await page.evaluate(()=>document.fonts.ready);
  const report=await page.evaluate(()=>{
   const h1=document.querySelector('h1'),range=document.createRange();range.selectNodeContents(h1);
   const heading=h1.getBoundingClientRect(),text=range.getBoundingClientRect(),line=parseFloat(getComputedStyle(h1).lineHeight);
   const tabs=[...document.querySelectorAll('.knowledge-tabs a')]; const fit=el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1;
   return {cls:window.__nightCLS,doc:document.documentElement.scrollWidth,w:innerWidth,headingSpace:Math.max(0,heading.height-text.height),line,tabsFit:tabs.every(fit),buttonsFit:[...document.querySelectorAll('#reference-atlas-topics button')].every(fit),noticeVisible:!!document.querySelector('main .notice').getBoundingClientRect().height,heading: h1.textContent};
  });
  console.log(JSON.stringify({lang,width,delay,...report}));
  assert.ok(report.cls<=.1,`layout shift ${lang}/${width}: ${report.cls}`);
  assert.ok(report.doc<=width+1 && report.tabsFit && report.buttonsFit,'content fits viewport');
  assert.ok(report.headingSpace<=report.line*1.65+2,'heading reserve limited to a single additional line plus font ascent/descent');
  assert.ok(report.noticeVisible,'existing safety notice remains visible');
  await c.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
