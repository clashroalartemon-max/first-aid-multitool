"use strict";
// Controlled local fixtures only. The production site is never modified.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const crypto=require("node:crypto");
const record=require("../release.json");
const pin=crypto.createHash("sha256").update(Buffer.from(record.key,"base64")).digest("hex");
const count=Object.keys(record.payload.files).length;
const base="http://127.0.0.1:4173/";
async function verify(page,full=false) {
  const block=page.locator("#site-trust");
  await block.locator("summary").click();
  assert.equal(await block.locator("code").innerText(),pin);
  await block.locator("button").nth(+full).click();
  await block.locator("button:enabled").first().waitFor({timeout:90000});
  return block.locator("[role=status]").innerText();
}
(async()=>{
  const browser=await chromium.launch({args:["--no-sandbox"]});
  try {
    const page=await browser.newPage({serviceWorkers:"block",viewport:{width:360,height:800},reducedMotion:"reduce"});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    for(const [lang,prefix] of [["ru","Подпись верна"],["en","Signature valid"],["zh","签名有效"]]){
      await page.goto(base);
      await page.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);
      await page.reload();
      const result=await verify(page);
      assert.ok(result.includes(prefix),result);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      console.log(lang,result);
    }
    await page.route("**/release.json",route=>route.fulfill({json:{...record,payload:{...record.payload,version:"different"}}}));
    await page.goto(base+"scenarios.html#check");
    await page.waitForFunction(()=>document.querySelector("#lab-info")?.textContent.length>0);
    assert.ok(!await page.locator("#lab-check").isVisible());
    assert.match(await verify(page),/验证失败/);
    assert.equal(await page.evaluate(()=>window.PP_TRUST.sensitive),false);
    await page.unroute("**/release.json");
    await page.route("**/scenarios/bank.json",route=>route.fulfill({json:[]}));
    assert.equal(await page.evaluate(()=>window.PP_TRUST.data("scenarios/bank.json").then(()=>true,()=>false)),false);
    await page.route("**/js/effects.js*",route=>route.fulfill({contentType:"text/javascript",body:"/* changed fixture */"}));
    await page.goto(base);
    await page.locator("#trust-alert").waitFor();
    assert.equal(await page.evaluate(()=>window.PP_TRUST.sensitive),false);
    assert.deepEqual(errors,[]);
    console.log("Rejected an invalid release, changed data and mismatched script. Key controls unavailable.");
    await page.close();

    const ctx=await browser.newContext({serviceWorkers:"allow",reducedMotion:"reduce"});
    const app=await ctx.newPage();
    await app.goto(base);
    await app.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:85000});
    await ctx.setOffline(true);
    await app.goto(base+"scenarios.html?check=offline#check");
    await app.locator("#lab-unlock").waitFor();
    const status=await verify(app,true);
    console.log(status);
    assert.ok(status.includes(count+" / "+count),status);
    const cached=await app.evaluate(async()=>{
      const store=await caches.open((await caches.keys()).find(k=>k.startsWith("pp-v")));
      const names=await store.keys();
      await store.put("scenarios/bank.json",new Response("[]"));
      return [names.length,names.some(r=>new URL(r.url).search!=="")];
    });
    assert.ok(cached[0]>=count+1 && !cached[1]);
    // Chromium can allow a worker to use the network even during offline emulation.
    await ctx.route("**/scenarios/bank.json",route=>route.abort());
    assert.equal(await app.evaluate(()=>fetch("scenarios/bank.json").then(()=>true,()=>false)),false);
    await ctx.unroute("**/scenarios/bank.json");
    await ctx.setOffline(false);
    assert.equal(await app.evaluate(()=>window.PP_TRUST.data("scenarios/bank.json").then(r=>r.ok)),true);
    const illustration=Object.keys(record.payload.images)[0];
    assert.equal(await app.evaluate(async path=>{
      const response=await fetch(path);
      return response.ok && !!(await caches.match(path));
    },illustration),true);
    console.log("No search parameters cached. Changed offline entry blocked, original verified online.");
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
