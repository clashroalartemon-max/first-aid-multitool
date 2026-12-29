"use strict";
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
// Derive the expected canonical titles from the actual existing public nav.
const markup=fs.readFileSync(path.join(__dirname,'../reference.html'),'utf8');
const nav=markup.slice(markup.indexOf('id="main-nav"'),markup.indexOf('</nav>',markup.indexOf('id="main-nav"')));
const pages=Array.from(nav.matchAll(/<a href="([^\"]+\.html)"[^>]*><span data-atlas-en="([^\"]+)" data-atlas-zh="([^\"]+)">([^<]+)<\/span><\/a>/g),m=>({href:m[1],en:m[2],zh:m[3],ru:m[4]}));
assert.equal(pages.length,21);assert.equal(new Set(pages.map(p=>p.href)).size,21);
const allowed=new Set(pages.map(p=>p.href));
const filters=['npa','method','alg','gloss','faq','pages','scn'];
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
  const page=await c.newPage();page.setDefaultTimeout(20000);await page.goto(base+'/search.html',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
  for(const id of filters)if(id!=='pages')await page.locator('#f-'+id).uncheck();
  const input=page.locator('#site-q'),links=page.locator('#site-results .sh-title a');
  const assertAllowed=async()=>{const hrefs=await links.evaluateAll(a=>a.map(el=>el.getAttribute('href')));assert.ok(hrefs.every(h=>allowed.has(h.split(/[?#]/)[0])),JSON.stringify(hrefs));assert.equal(hrefs.length,new Set(hrefs).size,'No duplicate public result route');};
  for(const mode of ['exact','root']){
   await page.locator('input[name=search-precision][value='+mode+']').check();
   for(const entry of pages){
    await input.fill(entry[lang]);
    await page.waitForFunction(href=>document.querySelector('#site-results .sh-title a')?.getAttribute('href')===href,entry.href);
    const target=page.locator('#site-results .sh-title a[href="'+entry.href+'"]');assert.equal(await target.count(),1);assert.equal(await target.textContent(),entry[lang]);await assertAllowed();
   }
  }
  // Direct canonical title beats equally-scored prefix matches in full index.
  for(const id of filters)await page.locator('#f-'+id).check();
  await page.locator('input[name=search-precision][value=exact]').check();
  for(const href of ['reference.html','tools.html','tests.html','learner.html','memo.html']){
   const entry=pages.find(p=>p.href===href);await input.fill(entry[lang]);await page.waitForFunction(h=>document.querySelector('#site-results .sh-title a')?.getAttribute('href')===h,href);await assertAllowed();
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // No owner-only route can appear when searching for a private path.
  for(const id of filters)if(id!=='pages')await page.locator('#f-'+id).uncheck();
  await input.fill('lab/owner-only-qxvzz-987654');await page.waitForFunction(()=>/^(Найдено: 0\.|Found: 0\.|发现：0。)$/.test(document.querySelector('#site-status').textContent));assert.equal(await links.count(),0);
  console.log(`PASS ${lang}: 21/21 canonical page names in exact and root, 5 full-index priority cases, uniqueness + public-route allowlist, no private-route result`);await c.close();
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
