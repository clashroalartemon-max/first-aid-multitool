"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
  try {
    for (const [lang, label] of [["ru","Сброс"], ["en","Reset"], ["zh","重置"]]) {
      const page = await browser.newPage({serviceWorkers:"block", viewport:{width:360,height:740}, reducedMotion:"reduce"});
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.addInitScript(lang => localStorage.setItem("pp-lang", lang), lang);
      const gate = Promise.withResolvers();
      await page.route("**/data/algorithm.json", async route => {
        await gate.promise;
        await route.continue();
      });
      const reset = page.locator("#alg-reset");
      await page.goto(base + "/alg.html?test=1#node-1", {waitUntil:"domcontentloaded"});
      assert.ok(await reset.isDisabled());
      await reset.dispatchEvent("click");
      gate.resolve();
      await page.locator("#node-panel:not([hidden])").waitFor();
      assert.equal(await reset.textContent(), label);
      await page.locator("#tab-scheme").press("ArrowRight");
      assert.equal(await page.evaluate(() => document.activeElement.id), "tab-steps");
      const first = await page.locator("#step-card .step-node").textContent();
      await page.locator("#step-card [data-ans]").first().press("Enter");
      await page.locator(".step-history li").first().waitFor();
      await reset.press("Space");
      assert.equal(await page.evaluate(() => document.activeElement.id), "tab-scheme");
      assert.equal(await page.locator('[role="tab"][aria-selected="true"]').getAttribute("id"), "tab-scheme");
      assert.equal(page.url(), base + "/alg.html?test=1");
      assert.ok(await page.locator("#node-panel").isHidden());
      assert.equal(await page.locator(".step-history").count(), 0);
      assert.equal(await page.locator("#step-card .step-node").textContent(), first);
      await page.locator("#tab-scheme").press("End");
      await page.locator("#state-cards-list button").first().press("Enter");
      await reset.press("Enter");
      assert.ok(await page.locator("#state-panel").isHidden());
      await page.route("**/data/algorithm.json", route => route.abort());
      await page.reload();
      await page.locator("#flow[role=alert]").waitFor();
      assert.ok(await reset.isDisabled());
      assert.deepEqual(errors, []);
      console.log(lang, "reset passed before load, after a step, from a condition and after load failure");
      await page.close();
    }
    const page=await browser.newPage({serviceWorkers:"block", viewport:{width:360,height:670}, isMobile:true, hasTouch:true, reducedMotion:"reduce"});
    await page.addInitScript(()=>localStorage.setItem("pp-lang","ru"));
    await page.goto(base+"/alg.html",{waitUntil:"load"});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>!document.querySelector("#alg-reset").disabled);
    await page.locator("#tab-steps").evaluate(el=>el.click());
    const hit=await page.evaluate(()=>{
      const b=document.querySelector("#alg-reset"), r=b.getBoundingClientRect();
      return {hits:[.1,.5,.9].every(f=>[.1,.5,.9].every(y=>b.contains(document.elementFromPoint(r.x+r.width*f,r.y+r.height*y)))), overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.equal(hit.hits,true,"reset is covered on 360×670 mobile viewport");
    assert.equal(hit.overflow,false);
    await page.close();
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
