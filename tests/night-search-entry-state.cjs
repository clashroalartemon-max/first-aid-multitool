"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const cases={ru:'сердечно-лёгочная реанимация',en:'cardiopulmonary resuscitation',zh:'心肺复苏'};
const empty={ru:'Введите не менее двух символов.',en:'Type at least two characters.',zh:'输入至少两个字符。'};
(async()=>{
 const options={headless:true,args:['--no-sandbox']};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try {for(const [lang,query] of Object.entries(cases)){
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(l=>{if(!localStorage.getItem('pp-lang'))localStorage.setItem('pp-lang',l);},lang);
  const page=await c.newPage();page.setDefaultTimeout(20000);let leak=[];
  page.on('request',r=>{let decoded=r.url();try{decoded=decodeURIComponent(decoded);}catch(e){}if(decoded.includes(query))leak.push(r.url());});
  const go=async(url=base+'/search.html')=>{await page.goto(url,{waitUntil:'networkidle'});};
  const input=page.locator('#site-q'), status=page.locator('#site-status'), result=page.locator('#site-results .sh-title a'), rootTarget=page.locator('#site-results .sh-title a[href="method.html#m04"]');
  await go();await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  await page.evaluate(()=>history.replaceState({externalTestMarker:1},''));
  await input.fill(query);
  await rootTarget.waitFor();assert.ok(await page.locator('#site-results .sh-title a[href="glossary.html#g-slr"]').count());
  const count=await result.count();assert.ok(count>=2);
  // No false negatives on Han default mode; exact mode has the same source.
  if(lang==='zh'){await page.locator('input[name=search-precision][value=exact]').check();await rootTarget.waitFor();assert.ok(await result.count()>=2);await page.locator('input[name=search-precision][value=root]').check();await rootTarget.waitFor();}
  await page.locator('#f-faq').uncheck();await page.locator('input[name=search-precision][value=exact]').check();await rootTarget.waitFor();
  const state=await page.evaluate(()=>history.state);assert.equal(state.externalTestMarker,1);assert.equal(state.ppSearchV1.query,query);assert.equal(state.ppSearchV1.mode,'exact');assert.equal(new URL(page.url()).searchParams.has('q'),false);
  assert.ok(await page.evaluate(q=>Object.values(localStorage).every(v=>!v.includes(q))&&Object.values(sessionStorage).every(v=>!v.includes(q)),query));
  await rootTarget.focus();await page.keyboard.press('Enter');await page.waitForURL(u=>u.pathname.endsWith('/method.html')&&u.hash==='#m04');
  await page.goBack();await rootTarget.waitFor();assert.equal(await input.inputValue(),query);assert.equal(await page.locator('#f-faq').isChecked(),false);assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),'exact');
  await page.goForward();await page.waitForURL(u=>u.pathname.endsWith('/method.html'));await page.goBack();await rootTarget.waitFor();assert.equal(await input.inputValue(),query);
  // Changing the interface language does not magically translate the query;
  // it stays exact while a fresh signed index for that locale is searched.
  const targetLang=lang==='zh'?'ru':'zh';await page.locator('[data-lang-select]').selectOption(targetLang);
  await page.waitForFunction(l=>document.documentElement.lang===l,targetLang);
  await page.waitForFunction(q=>document.querySelector('#site-q').value===q,query);
  await page.waitForFunction(()=>/^(Найдено:|Found:|发现：)/.test(document.querySelector('#site-status').textContent));
  assert.equal(await page.locator('#f-faq').isChecked(),false);assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),'exact');
  await input.fill('qxvzzqf987654zz');await page.waitForFunction(()=>/^(Найдено: 0\.|Found: 0\.|发现：0。)$/.test(document.querySelector('#site-status').textContent));
  await input.fill('');await page.waitForFunction(t=>document.querySelector('#site-status').textContent===t,empty[targetLang]);
  assert.equal(await page.evaluate(()=>history.state.ppSearchV1.query),undefined);assert.equal(await result.count(),0);
  await page.reload();await page.waitForFunction(t=>document.querySelector('#site-status').textContent===t,empty[targetLang]);assert.equal(await input.inputValue(),'');
  // An independent entry and fresh tab must never inherit this entry's search.
  await page.goto(base+'/index.html');await go();assert.equal(await input.inputValue(),'');assert.equal(await page.locator('#f-faq').isChecked(),true);assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),'root');assert.equal(await page.evaluate(()=>history.state?.ppSearchV1),undefined);
  const tab=await c.newPage();await tab.goto(base+'/search.html',{waitUntil:'networkidle'});assert.equal(await tab.locator('#site-q').inputValue(),'');await tab.close();
  assert.deepEqual(leak,[],'typed query did not appear in network URL');
  // Preset path is pre-existing public navigation, not a typed query; explicit
  // clear removes it from the URL and it cannot resurrect on reload.
  const preset=targetLang==='zh'?'急救':'первая помощь';await go(base+'/search.html?q='+encodeURIComponent(preset));await page.waitForFunction(q=>document.querySelector('#site-q').value===q,preset);
  await input.fill('');await page.waitForFunction(()=>!new URL(location.href).searchParams.has('q'));await page.reload();assert.equal(await input.inputValue(),'');
  // Malformed unrelated state must not be interpreted as a query.
  await page.evaluate(()=>history.replaceState({ppSearchV1:{query:'Unexpected',mode:'invalid',filters:[]}},''));await page.reload();assert.equal(await input.inputValue(),'');
  console.log(`PASS ${lang}: ${count} root results, keyboard result/Back/Forward, language reload, filters/precision, explicit clear, no hit, history privacy/fresh entries`);
  await c.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
