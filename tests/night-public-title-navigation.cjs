"use strict";
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const markup=fs.readFileSync(path.join(__dirname,'../reference.html'),'utf8');
const nav=markup.slice(markup.indexOf('id="main-nav"'),markup.indexOf('</nav>',markup.indexOf('id="main-nav"')));
const pages=Array.from(nav.matchAll(/<a href="([^\"]+\.html)"[^>]*><span data-atlas-en="([^\"]+)" data-atlas-zh="([^\"]+)">([^<]+)<\/span><\/a>/g),m=>({href:m[1],en:m[2],zh:m[3],ru:m[4]}));
assert.equal(pages.length,21);
const expected={
 'reference.html':{en:['First aid reference','First aid reference','Knowledge base sections'],zh:['急救参考资料','急救参考资料','知识库分区']},
 'field.html':{en:['Device check — First aid','Check before training'],zh:['设备检查 — 急救','课前检查']},
 'memo.html':{en:['One-page memo — First aid','One-page memo'],zh:['一页备忘 — 急救','一页备忘']}
};
const langOrder=['ru','en','zh'];const filters=['npa','method','alg','gloss','faq','pages','scn'];
async function settle(page,lang,href){
 await page.waitForLoadState('networkidle');await page.waitForFunction(l=>document.documentElement.lang===l,lang);
 assert.ok(new URL(page.url()).pathname.endsWith('/'+href),page.url());
 await page.evaluate(()=>document.documentElement.style.fontSize='200%');await page.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)>=31.99);
 if(lang!=='ru')await page.waitForFunction(()=>{const c=/[А-Яа-яЁё]/;return !c.test(document.title)&&!c.test(document.querySelector('main h1')?.textContent||'');});
 const actual=await page.evaluate(()=>{const a=s=>document.querySelector(s),text=s=>a(s)?.textContent.trim(),aria=s=>a(s)?.getAttribute('aria-label');return {title:document.title,h1:text('main h1'),nav:aria('#main-nav'),search:aria('#main-nav .search-jump button'),top:aria('#to-top'),langLabel:aria('[data-lang-select]'),menu:text('.nav-toggle span'),skip:text('.skip-link'),knowledge:aria('.knowledge-tabs'),active:[...document.querySelectorAll('#main-nav a[aria-current="page"]')].map(e=>e.getAttribute('href')),labels:[...document.querySelectorAll('#main-nav a span[data-atlas-en]')].map(e=>({text:e.textContent.trim(),en:e.getAttribute('data-atlas-en'),zh:e.getAttribute('data-atlas-zh')})),width:document.documentElement.scrollWidth};});
 assert.deepEqual(actual.active,[href]);assert.ok(actual.title&&actual.h1&&actual.nav&&actual.search&&actual.langLabel&&actual.menu&&actual.skip);if(href!=="learner.html")assert.ok(actual.top);assert.ok(actual.width<=320+1);
 if(lang!=='ru'){
  for(const field of ['title','h1','nav','search','top','langLabel','menu','skip','knowledge'])if(actual[field])assert.doesNotMatch(actual[field],/[А-Яа-яЁё]/,`${lang}/${href}/${field}`);
  assert.ok(actual.labels.every(e=>e.text===e[lang]));
  if(expected[href]){const [title,h1,knowledge]=expected[href][lang];assert.equal(actual.title,title);assert.equal(actual.h1,h1);if(knowledge)assert.equal(actual.knowledge,knowledge);}
 }
 return actual;
}
async function openMenu(page){const toggle=page.locator('.nav-toggle');await toggle.focus();if(await toggle.getAttribute('aria-expanded')!=='true')await page.keyboard.press('Enter');assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));const bad=await page.locator('#main-nav a,#main-nav summary').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&e.clientWidth>0&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)).map(e=>e.textContent));assert.deepEqual(bad,[]);}
async function closeMenu(page){await page.keyboard.press('Escape');assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'),'false');}
async function navTo(page,href){
 await openMenu(page);const link=page.locator('#main-nav a[href="'+href+'"]');assert.equal(await link.count(),1);
 const group=link.locator('xpath=ancestor::details[1]'),context=(await page.locator('html').getAttribute('lang'))+'/'+href;
 if(await group.count()){
  if(!(await group.evaluate(e=>e.open))){
   const summary=group.locator('summary');await summary.waitFor({state:'visible'});await summary.focus();
   assert.equal(await summary.evaluate(e=>document.activeElement===e),true,context+' summary must receive keyboard focus');
   await page.keyboard.press('Enter');
  }
  // Native details toggles/rendering can complete on a later task. Require
  // the actual destination group to be open before moving keyboard focus.
  await page.waitForFunction(h=>Array.from(document.querySelectorAll('#main-nav a')).find(a=>a.getAttribute('href')===h)?.closest('details')?.open===true,href);
  assert.equal(await group.evaluate(e=>e.open),true,context+' destination disclosure must open');
 }
 await link.waitFor({state:'visible'});await link.focus();
 assert.equal(await link.evaluate(e=>document.activeElement===e),true,context+' destination link must receive keyboard focus');
 await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.keyboard.press('Enter')]);
}
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(langOrder.map(async lang=>{
  const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
  await c.addInitScript(l=>{if(!localStorage.getItem('pp-lang'))localStorage.setItem('pp-lang',l);localStorage.setItem('pp-splash','0');},lang);
  const page=await c.newPage();page.setDefaultTimeout(30000);
  await page.goto(base+'/search.html',{waitUntil:'networkidle'});await settle(page,lang,'search.html');
  for(const id of filters)if(id!=='pages')await page.locator('#f-'+id).uncheck();await page.locator('input[name=search-precision][value=exact]').check();
  // Each canonical page is opened via an actual keyboard search-result link.
  for(const entry of pages){
   const input=page.locator('#site-q');await input.fill(entry[lang]);await page.waitForFunction(h=>document.querySelector('#site-results .sh-title a')?.getAttribute('href')===h,entry.href);
   const result=page.locator('#site-results .sh-title a[href="'+entry.href+'"]');assert.equal(await result.count(),1);await result.focus();
   await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.keyboard.press('Enter')]);await settle(page,lang,entry.href);
   await openMenu(page);await closeMenu(page);
   if(entry.href!=='search.html'){
    await page.goBack({waitUntil:'domcontentloaded'});await settle(page,lang,'search.html');assert.equal(await page.locator('#site-q').inputValue(),entry[lang]);
    assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),'exact');
   }
   console.log(`RESULT ${lang}/${entry.href}: actual route, title, active nav, labels, menu 320+200%`);
  }
  // Walk the entire public navigation by actual native keyboard links.
  for(const entry of pages){await navTo(page,entry.href);await settle(page,lang,entry.href);console.log(`NAV ${lang}/${entry.href}: actual keyboard link, active canonical page`);}
  // Same-language history navigation and a change on another page are checked.
  await page.goBack({waitUntil:'domcontentloaded'});await settle(page,lang,pages.at(-2).href);
  await page.goForward({waitUntil:'domcontentloaded'});await settle(page,lang,'search.html');
  await navTo(page,'reference.html');await settle(page,lang,'reference.html');
  const next=langOrder[(langOrder.indexOf(lang)+1)%langOrder.length];await page.locator('[data-lang-select]').selectOption(next);await settle(page,next,'reference.html');
  await page.goBack({waitUntil:'domcontentloaded'});await settle(page,next,'search.html');await page.goForward({waitUntil:'domcontentloaded'});await settle(page,next,'reference.html');
  console.log(`HISTORY ${lang}->${next}: Back/Forward retained current locale, correct title and active navigation`);
  await c.close();
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
