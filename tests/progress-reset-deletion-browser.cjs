"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items,key="pp-progress-v1",gen="pp-progress-generation-v1",adaptive="pp-adaptive-learning-v1";
async function attempt(p,id){
 await p.goto(base+"/scenarios.html?case="+id);
 const x=bank.find(a=>a.id===id),i=x.scenes[x.start].choices.findIndex(c=>c.correct);
 await p.locator("#scn-choices [data-choice]").first().waitFor();
 await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();
 await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
 await p.goto(base+"/progress.html");
}
async function fault(p,denyRemove){
 await p.evaluate(deny=>{const realSet=Storage.prototype.setItem,realRemove=Storage.prototype.removeItem;
 Storage.prototype.setItem=function(k,v){if(k==="pp-progress-v1")throw Error("synthetic blank write blocked");return realSet.call(this,k,v);};
 if(deny)Storage.prototype.removeItem=function(k){if(k==="pp-progress-v1")throw Error("synthetic deletion blocked");return realRemove.call(this,k);};
 },denyRemove);
}
async function reset(p){p.once("dialog",d=>d.accept());await p.locator("#pp-reset").click();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),p=await ctx.newPage();
  await p.goto(base+"/progress.html");await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  await attempt(p,"s031");const oldGen=await p.evaluate(k=>localStorage.getItem(k),gen);
  await fault(p,false);await reset(p);
  let first=await p.evaluate(([k,g,a])=>({p:localStorage.getItem(k),g:localStorage.getItem(g),a:localStorage.getItem(a),xp:PP_PROGRESS.get().xp,c:PP_PROGRESS.enabled()}),[key,gen,adaptive]);
  assert.equal(first.p,null);assert.equal(first.a,null);assert.notEqual(first.g,oldGen);assert.equal(first.xp,0);assert.equal(first.c,true);
  await p.reload();await attempt(p,"s032");
  const oldRaw=await p.evaluate(k=>localStorage.getItem(k),key);assert.ok(oldRaw);
  await fault(p,true);await reset(p);
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),oldRaw);
  assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),0);
  const status=p.locator("#pp-progress-root [role=status]").filter({hasText:"Не удалось подтвердить удаление старого прогресса"});
  await status.waitFor();
  await p.reload();await status.waitFor();assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),0);
  await reset(p);assert.notEqual(await p.evaluate(k=>localStorage.getItem(k),key),oldRaw);assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),0);
  await status.waitFor({state:"hidden"});
  await attempt(p,"s033");assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),3);
  console.log("Actual reset: blank-write denial still deletes exact old core bytes; denied deletion hides and warns across reload, retry clears, later attempt works.");
  await ctx.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
