"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const hints={
 ru:{exact:'Дословно:',root:'По корню:',synonym:'Синонимы:',similar:'Похожие слова:'},
 en:{exact:'Exact:',root:'By stem:',synonym:'Synonyms:',similar:'Similar:'},
 zh:{exact:'精确：',root:'词根：',synonym:'同义词：',similar:'相似词：'}
};
const words={ru:'Глоссарий',en:'Glossary',zh:'术语表'};
const typos={ru:'Глосарий',en:'Glosary'};
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block'});await c.addInitScript(l=>{if(!localStorage.getItem('pp-lang'))localStorage.setItem('pp-lang',l);},lang);
  const page=await c.newPage();page.setDefaultTimeout(20000);await page.goto(base+'/search.html',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  const hint=page.locator('#precision-hint'),q=page.locator('#site-q'),result=page.locator('#site-results .sh-title a[href="glossary.html"]');
  async function verifyHint(l,mode){await page.waitForFunction(s=>document.querySelector('#precision-hint').textContent.startsWith(s),hints[l][mode]);let text=await hint.textContent();if(l==='zh')assert.doesNotMatch(text,/[А-Яа-яЁё]/);if(l==='en')assert.doesNotMatch(text,/[А-Яа-яЁё]/);assert.ok(await hint.evaluate(e=>e.scrollWidth<=e.clientWidth+1));}
  await verifyHint(lang,'root');
  for(const id of ['npa','method','alg','gloss','faq','scn'])await page.locator('#f-'+id).uncheck();
  await q.fill(words[lang]);await result.waitFor();
  // All modes find the ordinary exact page label; change controls by keyboard.
  for(const mode of ['exact','root','synonym','similar']){
   const radio=page.locator('input[name=search-precision][value='+mode+']');await radio.focus();await page.keyboard.press('Space');assert.ok(await radio.isChecked());await verifyHint(lang,mode);await result.waitFor();
  }
  if(lang!=='zh'){
   await q.fill(typos[lang]);await result.waitFor();
   await page.locator('input[name=search-precision][value=exact]').check();await result.waitFor({state:'detached'});
   await verifyHint(lang,'exact');await page.locator('input[name=search-precision][value=similar]').check();await result.waitFor();
  }else{
   // Han literal matching is deliberately used by stem mode, and its hint says so.
   await page.locator('#f-pages').uncheck();await page.locator('#f-method').check();await page.locator('input[name=search-precision][value=root]').check();await q.fill('心肺复苏');await page.locator('#site-results .sh-title a[href="method.html#m04"]').waitFor();await verifyHint(lang,'root');assert.match(await hint.textContent(),/含汉字.*原文匹配/);
  }
  const mode=await page.locator('input[name=search-precision]:checked').inputValue();await page.reload();await verifyHint(lang,mode);
  const target=lang==='zh'?'en':'zh';await page.locator('[data-lang-select]').selectOption(target);await page.waitForFunction(l=>document.documentElement.lang===l,target);await verifyHint(target,mode);
  assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),mode);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log(`PASS ${lang}: 4 localized precision hints, keyboard modes, literal/typo behavior, reload and language switch`);await c.close();
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
