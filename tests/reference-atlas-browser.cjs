"use strict";
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const origin=new URL(base).origin;
const langPath={ru:"",en:"en/",zh:"zh/"};
const texts={ru:"Источники статьи",en:"Article sources",zh:"文章来源"};
(async()=>{
 const options={headless:true,args:["--no-sandbox"]};
 if(process.env.CHROMIUM_EXECUTABLE_PATH)options.executablePath=process.env.CHROMIUM_EXECUTABLE_PATH;
 if(process.env.CHROMIUM_TEST_ARGS)options.args=JSON.parse(process.env.CHROMIUM_TEST_ARGS);
 const browser=await chromium.launch(options);
 try{
  for(const lang of ["ru","en","zh"]){
   const page=await browser.newPage({viewport:{width:320,height:844},serviceWorkers:"block"});
   page.setDefaultTimeout(12000);
   const errors=[];page.on("pageerror",e=>errors.push(e.message));
   await page.addInitScript(l=>localStorage.setItem("pp-lang",l),lang);
   let fail=false,sourceHits=0,holdSource=false,releaseSource=null;
   const sourceUrl="/"+langPath[lang]+"data/method/m03-krovotecheniya.json";
   await page.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(u.origin!==origin)return route.abort();
    if(u.pathname.endsWith(sourceUrl)){
      sourceHits++;
      if(holdSource)await new Promise(resolve=>{releaseSource=resolve;});
      if(fail)return route.fulfill({status:503,body:"synthetic outage"});
    }
    return route.continue();
   });
   await page.goto(base+"/reference.html",{waitUntil:"domcontentloaded"});
   const atlas=page.locator("#reference-atlas"), panel=atlas.locator("#reference-atlas-selection"), topics=atlas.locator("#reference-atlas-topics button");
   await atlas.waitFor({state:"visible"});
   await atlas.locator('#reference-atlas-topics[aria-busy="false"]').waitFor();
   assert.equal(await topics.count(),10);assert.equal(await panel.locator("a").count(),0);
   assert.equal(await sourceHits,0,"sources load only on demand");
   const bleed=atlas.locator('[data-topic="bleed"]');
   await bleed.focus();await page.keyboard.press("Space");
   assert.equal(await bleed.getAttribute("aria-pressed"),"true");
   assert.equal(await atlas.locator('[aria-pressed="true"]').count(),1);
   assert.ok(await panel.locator('a[href="method.html#m03"]').count());
   assert.ok(await panel.locator('a[href="glossary.html#g-zhgut"]').count());
   assert.ok(await panel.locator('a[href="scenarios.html?topic=bleed"]').count());
   assert.equal(await panel.locator('a[href^="scenarios.html?case="]').count(),3);
   const sources=panel.locator('[data-method-sources=m03]');
   fail=true;
   await sources.getByText(texts[lang],{exact:true}).click();
   const retry=sources.locator('button');await retry.waitFor({state:"visible"});
   assert.equal(await sources.locator("li a").count(),0);
   assert.ok(sourceHits>0);fail=false;
   await retry.click();await sources.locator("li a").first().waitFor();
   assert.deepEqual(await sources.locator("li a").evaluateAll(links=>links.map(a=>({label:a.textContent,href:a.getAttribute("href")}))), require("../"+langPath[lang]+"data/method/m03-krovotecheniya.json").sources);
   assert.equal(await retry.isVisible(),false);
   assert.ok(await sources.locator("summary").evaluate(el=>document.activeElement===el),"successful retry restores keyboard focus before hiding");
   assert.ok(await sources.locator('a[href="alg.html#node-2"]').count());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"mobile page must fit");
   await atlas.locator('[data-topic="cpr"]').click();
   assert.equal(await panel.locator('[data-method-sources]').count(),3);
   assert.equal(await panel.locator('[data-method-sources=m03]').count(),0);
   assert.equal(await atlas.locator('[aria-pressed="true"]').count(),1);
   // Changed route must take learner to an actual matching case, not just a blank search list.
   const caseLink=panel.locator('a[href^="scenarios.html?case="]').first();
   const href=await caseLink.getAttribute("href"),title=await caseLink.textContent();
   await caseLink.click();await page.waitForURL(base+"/"+href);
   await page.waitForFunction(t=>document.getElementById("scn-title")?.textContent.trim()===t,title);
   await page.goBack();
   await page.locator('#reference-atlas-topics [data-topic="cpr"][aria-pressed="true"]').waitFor();
   assert.ok(new URL(page.url()).searchParams.get("atlas")==="cpr");
   await page.goto(base+"/reference.html?atlas=bleed#reference-atlas");
   await page.locator('#reference-atlas-topics [data-topic="bleed"][aria-pressed="true"]').waitFor();
   assert.ok(await atlas.locator('a[href="reference.html?atlas=bleed#reference-atlas"]').isVisible());
   // An in-flight response for a former topic must not appear in the selected new one.
   holdSource=true;await panel.locator('[data-method-sources=m03] summary').click();
   await page.waitForFunction(()=>document.querySelector('[data-method-sources=m03][aria-busy=true]'));
   for(let i=0;!releaseSource&&i<100;i++)await new Promise(r=>setTimeout(r,20));
   assert.ok(releaseSource,"delayed source request started");
   await atlas.locator('[data-topic="cpr"]').click();holdSource=false;releaseSource();
   assert.equal(await panel.locator('[data-method-sources=m03]').count(),0);
   assert.equal(await panel.locator('[data-method-sources]').count(),3);
   await page.goto(base+"/reference.html?atlas=unknown");
   await atlas.waitFor({state:"visible"});
   await atlas.locator('#reference-atlas-topics[aria-busy="false"]').waitFor();
   assert.equal(await atlas.locator('[aria-pressed="true"]').count(),0);
   assert.deepEqual(errors,[]);
   await page.close();
   console.log("PASS "+lang+": topic keyboard navigation, exact article/term/case links, source fail/retry/race, 320px fit, actual scenario entry, back and deep link");
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
