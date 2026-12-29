"use strict";
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=(process.env.SMOKE_BASE_URL||'http://127.0.0.1:4173').replace(/\/$/,'');
const origin=new URL(base).origin;
const filters=['npa','method','alg','gloss','faq','pages','scn'];
const keys=['scenarios','special','international'];
const specs={
 scenarios:{path:'scenarios/bank.json',filter:'scn',item:d=>d.items.find(x=>x.id==='s001')||d.items[0],href:i=>'scenarios.html?case='+i.id},
 special:{path:'data/special-conditions.json',filter:'pages',item:d=>d.tracks[0],href:i=>'special-conditions.html#track-'+i.id},
 international:{path:'data/international-sources.json',filter:'pages',item:d=>d.sources[0],href:i=>'international.html#source-'+i.id}
};
const noFilters={ru:'Выберите хотя бы один раздел.',en:'Select at least one category.',zh:'请选择至少一个类别。'};
const warnings={ru:/Поиск неполный/,en:/Search is incomplete/,zh:/搜索不完整/};
const suffix={ru:/только доступные источники/,en:/available sources only/,zh:/仅可用来源/};
(async()=>{
 const options={headless:true,args:['--no-sandbox']};if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{await Promise.all(['ru','en','zh'].map(async lang=>{
  for(const key of keys){
   const spec=specs[key],prefix=lang==='ru'?'':lang+'/',source=require('../'+prefix+spec.path),item=spec.item(source),query=item.title,href=spec.href(item);
   const c=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await c.addInitScript(l=>localStorage.setItem('pp-lang',l),lang);
   const page=await c.newPage();page.setDefaultTimeout(25000);let count=0,fallback=0,unblock;const hold=new Promise(resolve=>unblock=resolve);const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const expectedPath=new URL(base+'/'+prefix+spec.path).pathname;
   await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();if(u.pathname.endsWith('/'+spec.path)){
    if(u.pathname!==expectedPath)fallback++;
    else {count++;if(count<=2)return r.fulfill({status:503,body:'Synthetic optional source unavailable'});if(count===3)await hold;}
   }return r.continue();});
   try{
    await page.goto(base+'/search.html',{waitUntil:'networkidle'});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
    // Source scope chosen by user. With a failed source selected, zero is not
    // complete and the user must not be told to select an already-checked box.
    for(const id of filters)if(id!==spec.filter)await page.locator('#f-'+id).uncheck();
    await page.locator('input[name=search-precision][value=exact]').check();
    const q=page.locator('#site-q'),status=page.locator('#site-status'),warning=page.locator('#search-partial'),retry=page.locator('#search-partial-retry'),target=page.locator('#site-results .sh-title a[href="'+href+'"]');
    await q.fill(query);await warning.waitFor();assert.match(await warning.textContent(),warnings[lang]);assert.match(await status.textContent(),suffix[lang]);assert.equal(await target.count(),0);
    assert.equal(await page.locator('#f-'+spec.filter).isChecked(),true);assert.equal(count,1);assert.notEqual(await status.textContent(),noFilters[lang]);
    // Excluding the failed category yields ordinary complete no-filter state.
    await page.locator('#f-'+spec.filter).uncheck();assert.equal(await status.textContent(),noFilters[lang]);assert.ok(await warning.isHidden());
    await page.locator('#f-'+spec.filter).check();await warning.waitFor();
    await retry.focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#search-partial-retry')?.getAttribute('aria-disabled')===null);
    assert.equal(count,2);assert.ok(await retry.evaluate(e=>e===document.activeElement),'retry failure retains focus');assert.match(await warning.textContent(),warnings[lang]);
    await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname===expectedPath),page.keyboard.press('Space')]);
    assert.equal(await retry.getAttribute('aria-disabled'),'true');await page.keyboard.press('Enter');
    if(key==='international')await q.focus();
    unblock();await target.waitFor();await warning.waitFor({state:'hidden'});
    assert.equal(count,3);assert.equal(fallback,0);assert.equal(await q.inputValue(),query);
    assert.equal(await page.locator('#f-'+spec.filter).isChecked(),true);assert.equal(await page.locator('input[name=search-precision]:checked').inputValue(),'exact');
    assert.doesNotMatch(await status.textContent(),suffix[lang]);assert.ok(await q.evaluate(e=>e===document.activeElement),'retry recovery returns/preserves query focus');
    assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log(`PASS ${lang}/${key}: partial warning, true filter state, no fallback/dup, failure/retry/recovery, exact source result, preserved query/focus`);
   }finally{unblock();await c.close();}
  }
  // Two missing optional catalogues must not hide real hits from the
  // remaining pages index, and each source is retried only once.
  const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
  await c.addInitScript(l=>localStorage.setItem("pp-lang",l),lang);
  const page=await c.newPage(),counts={special:0,international:0};
  const paths=Object.fromEntries(["special","international"].map(key=>[new URL(base+"/"+(lang==="ru"?"":lang+"/")+specs[key].path).pathname,key]));
  try{
   await page.route("**/*",async r=>{const key=paths[new URL(r.request().url()).pathname];if(key){counts[key]++;if(counts[key]===1)return r.fulfill({status:503,body:"Synthetic unavailable"});}return r.continue();});
   await page.goto(base+"/search.html",{waitUntil:"networkidle"});await page.waitForFunction(l=>document.documentElement.lang===l,lang);
   for(const id of filters)if(id!=="pages")await page.locator("#f-"+id).uncheck();
   const q=page.locator("#site-q"),warning=page.locator("#search-partial"),retry=page.locator("#search-partial-retry"),status=page.locator("#site-status");
   await q.fill({ru:"Глоссарий",en:"Glossary",zh:"术语表"}[lang]);
   await page.locator('#site-results .sh-title a[href="glossary.html"]').waitFor();await warning.waitFor();
   assert.match(await status.textContent(),suffix[lang]);assert.deepEqual(counts,{special:1,international:1});
   const message=await warning.textContent();const names={ru:["Особые условия","Международные источники"],en:["Special conditions","International sources"],zh:["特殊环境","国际资料来源"]}[lang];
   assert.ok(names.every(n=>message.includes(n)));
   await retry.focus();await page.keyboard.press("Enter");await warning.waitFor({state:"hidden"});
   assert.deepEqual(counts,{special:2,international:2});assert.ok(await page.locator('#site-results .sh-title a[href="glossary.html"]').isVisible());
   assert.doesNotMatch(await status.textContent(),suffix[lang]);
   console.log(`PASS ${lang}/combined: real positive hit retained, both missing sources disclosed and recovered once`);
  }finally{await c.close();}
 }));}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
