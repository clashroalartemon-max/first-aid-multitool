"use strict";
const assert=require("node:assert/strict");
const { chromium }=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"")+"/";
const names=["book","pulse","badge"];
const report=process.env.INTRO_PROOF;
const getPref=p=>p.evaluate(()=>localStorage.getItem("pp-intro"));
const splash=".pp-splash";
const fit=p=>p.evaluate(()=>{
  const r=document.querySelector(".pp-splash .fa-word").getBoundingClientRect();
  const caption=document.querySelector(".pp-splash .fa-caption").getBoundingClientRect();
  const art=document.querySelector(".pp-splash .fa-drawing").getBoundingClientRect();
  return Math.min(r.x,art.x,caption.x,art.top)>=-1 && Math.max(r.right,art.right,caption.right)<=innerWidth+1 &&
   Math.max(r.bottom,caption.bottom,art.bottom)<=innerHeight+1;
});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try {
  for (const [width,height,lang] of [[393,852,"ru"],[320,660,"en"],[844,390,"zh"],[1365,768,"ru"]]){
    const context=await b.newContext({locale:lang,viewport:{width,height},isMobile:width<1024,hasTouch:width<1024,reducedMotion:"no-preference",serviceWorkers:"block"});
    const errors=[];
    context.on("page",p=>p.on("pageerror",e=>errors.push(e.message)));
    await context.addInitScript(lang=>{if(location.protocol==="http:"||location.protocol==="https:")localStorage.setItem("pp-lang",lang);},lang);
    const page=await context.newPage();
    await page.goto(base+"intro/");
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator("article").count(),3);
    assert.ok(await page.locator("article").nth(2).evaluate(e=>e.classList.contains("chosen")));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    for (const [i,id] of names.entries()){
      const choice=page.locator(".pick").nth(i);
      const old=await getPref(page);
      await page.locator(".watch").nth(i).click();
      await page.waitForSelector(splash);
      assert.equal(await page.getAttribute(splash,"data-scene"),id);
      await page.waitForTimeout(330);
      assert.ok(await fit(page),lang+" "+width+" "+id+" in preview");
      await page.keyboard.press("Escape");
      assert.equal(await getPref(page),old);
      await choice.click();
      assert.equal(await getPref(page),id);
      assert.equal(await choice.getAttribute("aria-pressed"),"true");
      const first=await context.newPage();
      await first.goto(base+"index.html",{waitUntil:"domcontentloaded"});
      await first.locator(splash).waitFor({timeout:4000});
      assert.equal(await first.getAttribute(splash,"data-scene"),id);
      const draw=()=>first.locator(".pp-splash svg").evaluate(e=>e.innerHTML);
      const early=await draw();await first.waitForTimeout(280);
      assert.notEqual(await draw(),early);
      assert.ok(await fit(first),lang+" "+width+" "+id+" on the homepage");
      if(report && (width===393||width===844)) {
        await first.waitForTimeout(1240);
        await first.screenshot({path:report+"/"+width+"-"+id+".png"});
      }
      if(i===2 && width===393) {
        await first.waitForSelector(splash,{state:"detached",timeout:4500});
        await first.reload();
        assert.equal(await first.locator(splash).count(),0);
        await first.locator("[data-style-btn]").first().click();
        const link=first.locator(".pp-scenes-link");
        assert.equal(await link.getAttribute("href"),"intro/index.html");
        await first.locator("[data-style-reset]").click();
        assert.equal(await getPref(first),null);
        await link.click();
        await first.waitForURL(base+"intro/index.html");
        assert.equal(await first.locator("article").count(),3);
      } else {
        await first.keyboard.press("Tab");
        assert.equal(await first.locator(splash).count(),0);
      }
      await first.close();
    }
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(()=>document.querySelector(".watch").disabled);
    await page.goto(base+"intro/?play=badge");
    assert.equal(await page.locator(".pp-splash").count(),0);
    assert.equal(await page.locator(".watch:disabled").count(),3);
    assert.deepEqual(errors,[]);
    console.log("PASS",width,height,lang,"all 3 previews and first launches, choice, motion, focus");
    await context.close();
  }
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
