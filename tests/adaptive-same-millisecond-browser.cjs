"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const scenario=require("../scenarios/bank.json").items.find(x=>x.id==="s031");
const lock="pp-local-learning-journal-v1",key="pp-adaptive-learning-v1";
// Failure-only diagnostics for these isolated synthetic fixture tabs. Bound
// each raw journal excerpt and the diagnostic wait; never replace the actual
// assertion error or shift the ordinary test's timing/expectations.
async function captureAdaptiveTimeout(pages){
 const tabs=pages.map((_,i)=>({tab:["holder","p","q"][i],capture:"pending"}));
 const work=pages.map(async (page,i)=>{
  try{
   const evidence=await page.evaluate(async name=>{
    const keys=["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1"];
    const bounded=(value,max=16384)=>value==null?null:String(value).slice(0,max);
    const raw=Object.fromEntries(keys.map(k=>[k,bounded(localStorage.getItem(k))]));
    const locks=await navigator.locks.query();
    const filter=list=>list.filter(x=>x.name===name).slice(0,16).map(x=>({name:x.name,mode:x.mode,clientId:bounded(x.clientId,160)}));
    return {raw,locks:{held:filter(locks.held),pending:filter(locks.pending)},pending:window.PP_PROGRESS?.pending?.(),
      adaptive:bounded(JSON.stringify(window.PP_ADAPTIVE?.snapshot?.()??null)),
      warnings:[...document.querySelectorAll('[role=status]')].slice(0,10).map(e=>bounded(e.textContent,300))};
   },lock);
   tabs[i]={...tabs[i],capture:"ok",...evidence};
  }catch(error){tabs[i]={...tabs[i],capture:"error",message:String(error?.message||error).slice(0,300)};}
 });
 let timer;
 try{await Promise.race([Promise.all(work),new Promise(resolve=>{timer=setTimeout(resolve,2500);})]);}
 finally{clearTimeout(timer);}
 console.log(JSON.stringify({checkpoint:"adaptive-same-ms-timeout",tabs:tabs.map(t=>t.capture==="pending"?{...t,capture:"diagnostic-time-limit"}:t)}));
}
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
  try{await a.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||"{}").attempts?.length===2,key);}
  catch(error){
   try{await captureAdaptiveTimeout([a,p,q]);}catch(diagnosticError){console.log("Adaptive timeout diagnostics unavailable:",String(diagnosticError?.message||diagnosticError).slice(0,300));}
   throw error;
  }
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
