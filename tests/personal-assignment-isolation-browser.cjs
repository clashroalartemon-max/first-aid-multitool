"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),bank=require("../scenarios/bank.json").items;
const keys=["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1"];
const assignment={kind:"pp-learner-assignment",version:1,assignmentId:"qa-isolation-09",lessonId:"qa-isolation",groupLabel:"QA",title:"Synthetic assignment isolation",briefing:"Synthetic test",scenarioIds:["s001","s002"],mode:"practice",createdAt:Date.now()-1000};
async function raw(p){return p.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),keys);}
async function caseChoice(p,id){const item=bank.find(x=>x.id===id),i=item.scenes[item.start].choices.findIndex(c=>c.correct);await p.locator("#scn-choices [data-choice]").first().waitFor();await p.locator('[data-choice="'+i+'"]').click();await p.waitForFunction(()=>!PP_PROGRESS.pending||PP_PROGRESS.pending()===0);}
async function independent(p,id){await p.goto(base+"/scenarios.html?case="+id);await caseChoice(p,id);await p.locator(".pp-quality").waitFor();}
async function assigned(p,mode,save){
 await p.goto(base+"/learner.html");await p.setInputFiles("#learner-assignment-file",{name:"qa-assignment.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...assignment,mode}))});
 await p.fill("#learner-code","QA-09");await p.locator("#learner-start:enabled").waitFor();
 assert.equal(await p.locator("#learner-save").isChecked(),false);if(save)await p.locator("#learner-save").check();
 await p.locator("#learner-start").click();await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(const id of assignment.scenarioIds){await caseChoice(p,id);await p.locator("#scn-mission-next").click();}
 await p.locator("[data-mission-export]").waitFor();
 const dl=p.waitForEvent("download");await p.locator("[data-mission-export]").click();const stream=await(await dl).createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
 const report=JSON.parse(Buffer.concat(chunks).toString("utf8"));assert.deepEqual(report.results.map(x=>x.scenarioId),assignment.scenarioIds);assert.equal(report.studentCode,"QA-09");assert.ok(report.results.every(x=>x.correct===x.total));
 assert.deepEqual(await p.evaluate(()=>window.__personalAuditEvents),assignment.scenarioIds.map(id=>({id,assigned:true,referenceOpened:null})));
 return report;
}
async function context(b){const c=await b.newContext({serviceWorkers:"block",acceptDownloads:true,reducedMotion:"reduce"});await c.addInitScript(()=>{window.__personalAuditEvents=[];document.addEventListener("pp:scenario-complete",e=>window.__personalAuditEvents.push({id:e.detail.id,assigned:e.detail.assigned,referenceOpened:typeof e.detail.referenceOpened==="boolean"?e.detail.referenceOpened:null}));});return c;}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const off=await context(b),a=await off.newPage();
  await assigned(a,"practice",false);
  assert.deepEqual(await raw(a),Object.fromEntries(keys.map(k=>[k,null])));
  assert.deepEqual(await a.evaluate(()=>({xp:PP_PROGRESS.get().xp,done:PP_PROGRESS.get().scn.done,adaptive:PP_ADAPTIVE.snapshot().length})),{xp:0,done:0,adaptive:0});
  assert.equal(await a.evaluate(()=>localStorage.getItem("pp-learner-history-v1")),null);
  await independent(a,"s031");
  assert.deepEqual(await raw(a),Object.fromEntries(keys.map(k=>[k,null])));
  assert.deepEqual(await a.evaluate(()=>window.__personalAuditEvents),[{id:"s031",assigned:false,referenceOpened:false}]);
  await off.close();
  const c=await context(b),p=await c.newPage();
  await p.goto(base+"/progress.html");await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  await independent(p,"s031");const before=await raw(p);assert.equal(JSON.parse(before["pp-progress-v1"]).xp,3);assert.equal(JSON.parse(before["pp-adaptive-learning-v1"]).attempts.length,1);
  await assigned(p,"exam",true);assert.deepEqual(await raw(p),before,"learner assignment must not change personal XP, history, consent or adaptive plan");
  assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),3);
  const history=await p.evaluate(()=>JSON.parse(localStorage.getItem("pp-learner-history-v1")||"[]"));assert.equal(history.length,1);assert.equal(history[0].studentCode,"QA-09");assert.deepEqual(history[0].results.map(x=>x.scenarioId),assignment.scenarioIds);
  await p.locator("[data-mission-back]").click();
  assert.equal(new URL(p.url()).searchParams.get("learnerAssignment"),"1","legacy URL can remain after returning to catalogue");
  await p.locator('#scn-list [data-open="s001"]').first().click();await caseChoice(p,"s001");await p.locator(".pp-quality").waitFor();
  assert.deepEqual(await p.evaluate(()=>window.__personalAuditEvents),[...assignment.scenarioIds.map(id=>({id,assigned:true,referenceOpened:null})),{id:"s001",assigned:false,referenceOpened:false}]);
  const post=await raw(p),core=JSON.parse(post["pp-progress-v1"]),plan=JSON.parse(post["pp-adaptive-learning-v1"]);
  assert.equal(core.xp,6);assert.deepEqual(Object.keys(core.scn.completed).sort(),["s001","s031"]);
  assert.deepEqual(plan.attempts.map(x=>x.id),["s031","s001"]);
  assert.doesNotMatch(JSON.stringify(post),/QA-09|qa-isolation/);
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem("pp-learner-history-v1")||"[]")),history);
  await c.close();
  console.log("Assignment isolation: actual practice without consent creates no personal state; actual exam with consent preserves personal journal bytes, separate report/history intact; genuine independent case from stale assignment URL records once in both personal journals.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
