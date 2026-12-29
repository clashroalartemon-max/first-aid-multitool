"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
async function complete(p,id){
 await p.goto(base+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();
 const x=bank.find(a=>a.id===id),i=x.scenes[x.start].choices.findIndex(c=>c.correct);
 await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"});
  await ctx.addInitScript(()=>Object.defineProperty(navigator,"locks",{value:undefined,configurable:true}));
  const a=await ctx.newPage(),p=await ctx.newPage(),q=await ctx.newPage();
  await a.goto(base+"/progress.html");await a.locator("#pp-consent-toggle").check();assert.equal(await a.evaluate(()=>!!navigator.locks),false);
  await complete(p,"s031");await complete(q,"s032");
  await a.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-progress-v1")).scn.done===2);
  let data=await a.evaluate(()=>({xp:PP_PROGRESS.get().xp,cases:PP_ADAPTIVE.snapshot().map(x=>x.id).sort()}));
  assert.equal(data.xp,6);assert.deepEqual(data.cases,["s031","s032"]);
  await q.goto(base+"/scenarios.html?case=s033");await q.locator("#scn-choices [data-choice]").first().waitFor();
  a.once("dialog",d=>d.accept());await a.locator("#pp-consent-toggle").uncheck();
  const item=bank.find(x=>x.id==="s033"),i=item.scenes[item.start].choices.findIndex(c=>c.correct);
  await q.locator('[data-choice="'+i+'"]').click();await q.locator(".pp-quality").waitFor();
  assert.deepEqual(await q.evaluate(()=>["pp-progress-consent","pp-progress-v1","pp-progress-generation-v1","pp-adaptive-learning-v1"].map(k=>localStorage.getItem(k))),[null,null,null,null]);
  await ctx.close();
  const deny=await b.newContext({serviceWorkers:"block"}),d=await deny.newPage();
  await deny.addInitScript(()=>{navigator.locks.request=()=>Promise.reject(Error("synthetic lock denied"));});
  await d.goto(base+"/progress.html");
  await d.locator("#pp-consent-toggle").click();
  await d.locator(".pp-toast").waitFor();
  assert.equal(await d.locator("#pp-consent-toggle").isChecked(),false);
  assert.equal(await d.evaluate(()=>localStorage.getItem("pp-progress-consent")),null);
  await deny.close();
  console.log("Actual browser with Web Locks unavailable: sequential cross-tab writes retained and revoke respected. Denied lock during opt-in leaves consent off with warning.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
