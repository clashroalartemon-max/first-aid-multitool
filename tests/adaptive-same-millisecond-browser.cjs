"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const scenario=require("../scenarios/bank.json").items.find(x=>x.id==="s031");
const lock="pp-local-learning-journal-v1",key="pp-adaptive-learning-v1";
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:820},reducedMotion:"reduce"});
  const a=await ctx.newPage(),p=await ctx.newPage(),q=await ctx.newPage();
  await a.goto(base+"/progress.html");await a.locator("#pp-consent-toggle").check();await a.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  for(const x of [p,q]){await x.goto(base+"/scenarios.html?case=s031");await x.locator("#scn-choices [data-choice]").first().waitFor();}
  await a.evaluate(name=>{window.__locked=false;navigator.locks.request(name,()=>{window.__locked=true;return new Promise(resolve=>window.__release=resolve);});},lock);
  await a.waitForFunction(()=>window.__locked);
  // Only the timestamp is controlled; the two completions are real UI flows.
  const at=Date.now();
  for(const x of [p,q])await x.evaluate(at=>{window.__realNow=Date.now;Date.now=()=>at;},at);
  const choice=scenario.scenes[scenario.start].choices.findIndex(x=>x.correct);
  await Promise.all([p,q].map(async x=>{await x.locator('[data-choice="'+choice+'"]').click();await x.locator(".pp-quality").waitFor();await x.evaluate(()=>Date.now=window.__realNow);}));
  await a.waitForFunction(async name=>(await navigator.locks.query()).pending.filter(x=>x.name===name).length>=4,lock);
  await a.evaluate(()=>window.__release());
  await a.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").attempts?.length===2,key);
  const data=await a.evaluate(k=>({attempts:JSON.parse(localStorage.getItem(k)).attempts,progress:JSON.parse(localStorage.getItem("pp-progress-v1"))}),key);
  assert.deepEqual(data.attempts.map(x=>x.at),[at,at]);
  assert.deepEqual(data.attempts.map(x=>x.id),["s031","s031"]);
  assert.equal(new Set(data.attempts.map(x=>x.attemptId)).size,2);
  assert.equal(data.progress.scn.done,1);assert.equal(data.progress.xp,3);
  await a.reload();assert.equal(await a.evaluate(()=>PP_ADAPTIVE.snapshot().length),2);
  const history=a.locator('#pp-adaptive-root [data-adaptive-focus^="history-scenario-s031-"]');
  assert.equal(await history.count(),2);
  assert.notEqual(await history.nth(0).getAttribute("data-adaptive-focus"),await history.nth(1).getAttribute("data-adaptive-focus"));
  const saving=a.waitForEvent("download");await a.locator('[data-adaptive-action="json"]').click();
  const report=JSON.parse(fs.readFileSync(await (await saving).path(),"utf8"));assert.equal(report.attempts.length,2);
  assert.ok(report.attempts.every(x=>!Object.hasOwn(x,"attemptId")));
  console.log("Actual same-millisecond same-case retakes: both adaptive records survive reload, separate history links, one progress XP credit, local IDs excluded from report.");
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
