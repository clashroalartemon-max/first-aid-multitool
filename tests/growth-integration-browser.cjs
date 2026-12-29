"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs");
const {chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
const KEYS=["pp-progress-consent","pp-progress-v1","pp-progress-generation-v1","pp-adaptive-learning-v1"];
async function openCase(p,id) {
 await p.goto(base+"/scenarios.html?case="+id);
 await p.locator("#scn-choices [data-choice]").first().waitFor();
}
async function finishCase(p,id,correct) {
 const item=bank.find(x=>x.id===id);
 assert.ok(item&&!item.steps&&item.scenes[item.start].choices.length);
 const i=item.scenes[item.start].choices.findIndex(x=>x.correct===correct);
 assert.ok(i>=0);
 await p.locator('#scn-choices [data-choice="'+i+'"]').click();
 await p.locator("#scn-restart").waitFor();
}
async function progress(p) {
 await p.goto(base+"/progress.html");
 await p.locator("#pp-consent-toggle").waitFor();
}
async function stats(p) {
 return p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),KEYS);
}
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 const context=await browser.newContext({serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:820}});
 const errors=[],foreign=[];
 context.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base+"/"))foreign.push(r.url())});
 function watch(p){p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(12000);return p}
 const a=watch(await context.newPage()), b=watch(await context.newPage());
 try {
  // Start with the actual learner entry point and no consent.
  await openCase(b,"s001");await finishCase(b,"s001",false);
  assert.deepEqual(Object.values(await stats(b)),[null,null,null,null]);
  await progress(a);
  await a.locator("#pp-consent-toggle").check();
  await a.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  // One completed actual scenario must appear in the adaptive history after navigation.
  await openCase(b,"s001");await finishCase(b,"s001",false);
  await b.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||'{}').attempts?.some(x=>x.id==="s001"));
  await a.reload();
  await a.locator('#pp-adaptive-root a[href*="topic=pravo"]').first().waitFor();
  assert.equal(await a.evaluate(()=>PP_ADAPTIVE.summary().find(x=>x.topic==="pravo").score),0);
  const download=a.waitForEvent("download");
  await a.locator('[data-adaptive-action="json"]').click();
  const r=JSON.parse(fs.readFileSync(await (await download).path(),"utf8"));
  assert.equal(r.attempts.length,1);assert.equal(r.attempts[0].id,"s001");
  assert.doesNotMatch(JSON.stringify(r),/"(?:studentName|studentCode|email|phone|userId)"/i);
  // The actual recommended route must open the catalog with the intended filters.
  const route=a.locator('#pp-adaptive-root a[href*="topic=pravo"]').first();
  await route.click();await a.locator('#scn-list [data-open]').first().waitFor();
  assert.equal(new URL(a.url()).searchParams.get("topic"),"pravo");
  assert.equal(await a.locator('[data-topic="pravo"]').getAttribute("aria-pressed"),"true");
  assert.equal(await a.locator('[data-lvl="1"]').getAttribute("aria-pressed"),"true");
  await progress(a);
  // Already-open scenario survives reset, but old history cannot reappear.
  await openCase(b,"s002");
  a.once("dialog",d=>d.accept());
  await a.locator("#pp-reset").click();
  await b.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-progress-v1")||'{}').scn?.done===0);
  await finishCase(b,"s002",true);
  await b.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||'{}').attempts?.some(x=>x.id==="s002"));
  let s=await stats(b),core=JSON.parse(s["pp-progress-v1"]),adaptive=JSON.parse(s["pp-adaptive-learning-v1"]);
  assert.deepEqual(Object.keys(core.scn.completed),["s002"]);assert.equal(core.xp,3);
  assert.deepEqual(adaptive.attempts.map(x=>x.id),["s002"]);
  // Revoke on one tab while another already has its next case open.
  await openCase(b,"s003");await progress(a);
  a.once("dialog",d=>d.accept());
  await a.locator("#pp-consent-toggle").uncheck();
  await b.waitForFunction(()=>localStorage.getItem("pp-progress-consent")===null);
  await finishCase(b,"s003",true);
  assert.deepEqual(Object.values(await stats(b)),[null,null,null,null]);
  await progress(a);
  assert.equal(await a.locator("#pp-consent-toggle").isChecked(),false);
  assert.equal(await a.evaluate(()=>PP_ADAPTIVE.snapshot().length),0);
  // A genuinely fresh private browser context and an already-loaded offline
  // scenario: completion must remain ephemeral (not a full offline PWA test).
  const privateContext=await browser.newContext({serviceWorkers:"block",viewport:{width:320,height:800}});
  try{
   const p=watch(await privateContext.newPage());await openCase(p,"s001");
   await privateContext.setOffline(true);await finishCase(p,"s001",true);
   assert.deepEqual(Object.values(await stats(p)),[null,null,null,null]);
  }finally{await privateContext.close()}
  assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
  console.log("Growth integration browser: actual scenario → progress and personalized route, report, reset and cross-tab revoke, fresh offline private session, no external network and JS errors: PASS.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
