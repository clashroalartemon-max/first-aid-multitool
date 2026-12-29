"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const testFixture=require("../tests/test-02-algoritm.json");
const scenario=require("../scenarios/bank.json").items.find(x=>x.id==="s031");
const key="pp-adaptive-learning-v1";
(async()=>{
 const args=process.env.CHROMIUM_ARGS_JSON?JSON.parse(process.env.CHROMIUM_ARGS_JSON):["--no-sandbox"];
 const browser=await chromium.launch({args,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
 try{
  const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:390,height:844},reducedMotion:"reduce"});
  const page=await ctx.newPage();
  await page.goto(base+"/progress.html");
  await page.locator("#pp-consent-toggle").waitFor();
  // No consent: a real completed scenario may not create personal history.
  async function completeScenario(){
   await page.goto(base+"/scenarios.html?case=s031");
   await page.locator("#scn-choices [data-choice]").first().waitFor();
   const choice=scenario.scenes[scenario.start].choices.findIndex(x=>x.correct);
   await page.locator('[data-choice="'+choice+'"]').click();
   await page.locator(".pp-quality").waitFor();
  }
  await completeScenario();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await page.goto(base+"/progress.html");
  await page.locator("#pp-consent-toggle").click();
  await page.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  assert.equal(await page.evaluate(()=>localStorage.getItem("pp-progress-consent")),"1");
  await completeScenario();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").attempts?.length===1,key);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).attempts.length,key),1);
  // Real quiz completion yields per-question thematic counts, not one aggregate.
  await page.goto(base+"/tests.html");
  await page.locator('[data-test="test-02-algoritm.json"]').click();
  for(let i=0;i<testFixture.questions.length;i++){
   await page.locator("#q-next").waitFor();
   if(await page.locator("#q-input").count())await page.locator("#q-input").fill("TEST");
   else await page.locator(".q-opt input").first().check();
   await page.locator("#q-next").click();
   if(await page.locator(".q-opt input:disabled,#q-input:disabled").count())await page.locator("#q-next").click();
  }
  await page.locator(".review-item").first().waitFor();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").attempts?.length===2,key);
  const stored=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).attempts,key);
  assert.equal(stored.length,2);
  const quiz=stored.find(x=>x.kind==="test");
  assert.ok(quiz.topicResults.length>1);
  assert.equal(quiz.topicResults.reduce((sum,x)=>sum+x.total,0),quiz.total);
  assert.equal(quiz.topicResults.reduce((sum,x)=>sum+x.correct,0),quiz.correct);
  await page.goto(base+"/progress.html");
  assert.equal(await page.evaluate(()=>PP_ADAPTIVE.snapshot().length),2);
  const data=await page.evaluate(()=>({summary:PP_ADAPTIVE.summary(),plan:PP_ADAPTIVE.plan()}));
  assert.ok(data.summary.length>2);
  assert.ok(data.summary.find(x=>x.topic==="bleed"));
  assert.ok(data.plan.unmeasured.length<10);
  const unmeasured=page.locator('#pp-adaptive-root details[data-adaptive-details="unmeasured"]');
  await unmeasured.locator("summary").click();
  const link=unmeasured.locator("a[href^='scenarios.html?topic=']").first();
  assert.ok(await link.count());
  const href=await link.getAttribute("href");
  await link.click();
  assert.equal(new URL(page.url()).search,new URL(href,base+"/").search,"real plan link opens filtered practice");
  await page.goto(base+"/progress.html");
  await page.setViewportSize({width:320,height:800});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"mobile no page overflow");
  await page.evaluate(()=>localStorage.setItem("pp-lang","en"));await page.reload();
  await page.getByRole("heading",{name:"Personal trainer"}).waitFor();
  await page.evaluate(()=>localStorage.setItem("pp-lang","zh"));await page.reload();
  await page.getByRole("heading",{name:"个性化教练"}).waitFor();
  await page.evaluate(()=>localStorage.setItem("pp-lang","ru"));await page.reload();
  page.once("dialog",d=>d.accept());
  await page.locator("#pp-consent-toggle").click();
  await page.waitForFunction(k=>localStorage.getItem(k)===null&&localStorage.getItem("pp-progress-consent")===null,key);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await completeScenario();
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await ctx.close();
  console.log("Adaptive trainer browser PASS: actual no-consent scenario, consent, actual scenario + mixed-topic quiz, reload, plan navigation, mobile, EN/ZH, opt-out.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
