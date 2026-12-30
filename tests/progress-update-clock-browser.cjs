"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const next=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),old=(process.env.SMOKE_OLD_BASE_URL||next).replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items,quiz=require("./test-02-algoritm.json");
const key="pp-progress-v1",adaptive="pp-adaptive-learning-v1",gen="pp-progress-generation-v1",consent="pp-progress-consent",DAY=86400000;
const keys=[key,adaptive,gen,consent];
async function bytes(p){return p.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),keys);}
async function progress(p,url=next){await p.goto(url+"/progress.html");await p.locator("#pp-consent-toggle").waitFor();}
async function open(p,url,id){await p.goto(url+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();}
async function finish(p,id,correct){
 const a=bank.find(x=>x.id===id),i=a.scenes[a.start].choices.findIndex(x=>x.correct===correct);
 await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();
 await p.waitForFunction(()=>!PP_PROGRESS.pending||PP_PROGRESS.pending()===0);
}
async function completeQuiz(p,url){
 await p.goto(url+"/tests.html?set=2");
 for(let i=0;i<quiz.questions.length;i++){
  await p.locator("#q-next").waitFor();
  if(await p.locator("#q-input").count())await p.locator("#q-input").fill("TEST");
  else await p.locator(".q-opt input").first().check();
  await p.locator("#q-next").click();
  if(await p.locator(".q-opt input:disabled,#q-input:disabled").count())await p.locator("#q-next").click();
 }
 await p.locator(".review-item").first().waitFor();
 await p.waitForFunction(()=>!PP_PROGRESS.pending||PP_PROGRESS.pending()===0);
}
async function seed(ctx,data,shift=0){
 await ctx.addInitScript(({data,shift})=>{
   // Storage fixture is written only once per isolated context/page.
   if(!sessionStorage.getItem("test-old-state-loaded")){
      for(const [k,v] of Object.entries(data)){if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);}
      sessionStorage.setItem("test-old-state-loaded","1");
   }
   if(shift){const actual=Date.now;Date.now=()=>actual()-shift;}
 },{data,shift});
 const p=await ctx.newPage();await progress(p);return p;
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce",timezoneId:"Europe/Moscow"});
  const p=await ctx.newPage();await progress(p,old);
  await p.locator("#pp-consent-toggle").check();
  // The native checkbox may be checked before the shared Web Lock commits
  // consent. Do not unload that document until durable opt-in is confirmed.
  await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1"&&PP_PROGRESS.enabled()&&(!PP_PROGRESS.pending||PP_PROGRESS.pending()===0));
  await open(p,old,"s031");await finish(p,"s031",true);await completeQuiz(p,old);
  const baseline=await bytes(p);
  const oldAttempts=JSON.parse(baseline[adaptive]).attempts;
  assert.equal(oldAttempts.length,2);if(old!==next)assert.ok(oldAttempts.every(a=>a.attemptId===undefined));
  const oldCore=JSON.parse(baseline[key]);assert.ok(oldCore.reviews["test-02-algoritm.json"]);
  await progress(p,next);
  assert.deepEqual(await bytes(p),baseline,"opening updated path must not rewrite old persisted bytes");
  assert.equal(await p.evaluate(()=>PP_ADAPTIVE.snapshot().length),2);
  await open(p,next,"s032");await finish(p,"s032",false);
  const post=await bytes(p);assert.equal(JSON.parse(post[adaptive]).attempts.length,3);
  assert.deepEqual(JSON.parse(post[adaptive]).attempts.slice(0,2),oldAttempts);
  assert.deepEqual(JSON.parse(post[key]).reviews,oldCore.reviews);
  await progress(p,next);
  const q=await ctx.newPage();await open(q,next,"s032");
  await open(p,next,"s032");
  await finish(p,"s032",false);await finish(q,"s032",false);
  await progress(p,next);
  const wrong=await p.evaluate(()=>PP_ADAPTIVE.mistakes().find(x=>x.id==="s032"));
  assert.equal(wrong.count,3);assert.equal(wrong.errors,1);
  await q.locator("#scn-restart").click();await q.locator("#scn-choices [data-choice]").first().waitFor();await finish(q,"s032",true);
  await p.waitForFunction(()=>!PP_ADAPTIVE.mistakes().some(x=>x.id==="s032"));
  const fresh=await bytes(p);
  // Deliver deliberately stale event bytes after a later durable commit.
  await p.evaluate(({baseline,keys})=>{for(const k of keys)window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:baseline[k],oldValue:null,storageArea:localStorage,url:location.href}));},{baseline,keys});
  assert.deepEqual(await bytes(p),fresh);assert.equal(await p.evaluate(()=>PP_ADAPTIVE.snapshot().length),6);
  assert.ok(!(await p.evaluate(()=>PP_ADAPTIVE.mistakes().some(x=>x.id==="s032"))));
  p.once("dialog",d=>d.accept());await p.locator("#pp-reset").click();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
  const resetBytes=await bytes(p);assert.notEqual(resetBytes[gen],fresh[gen]);
  await q.evaluate(({baseline,keys})=>{for(const k of keys)window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:baseline[k],oldValue:null,storageArea:localStorage,url:location.href}));},{baseline,keys});
  assert.deepEqual(await bytes(q),resetBytes);
  assert.equal(await q.evaluate(()=>PP_ADAPTIVE.snapshot().length),0);assert.equal(await q.evaluate(()=>PP_PROGRESS.get().xp),0);
  p.once("dialog",d=>d.accept());await p.locator("#pp-consent-toggle").uncheck();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
  await q.evaluate(({baseline,keys})=>{for(const k of keys)window.dispatchEvent(new StorageEvent("storage",{key:k,newValue:baseline[k],oldValue:null,storageArea:localStorage,url:location.href}));},{baseline,keys});
  assert.deepEqual(await bytes(q),Object.fromEntries(keys.map(k=>[k,null])));
  assert.equal(await q.evaluate(()=>PP_ADAPTIVE.snapshot().length),0);
  console.log("Delayed prior-generation storage events after reset and opt-out do not resurrect results or consent.");
  await ctx.close();console.log((old!==next?"Published .8 → updated candidate":"Current version reload")+" retains exact persisted bytes and extends both journals; two tabs same erroneous case, real correction, stale storage payload ignored.");
  const zones=["Pacific/Kiritimati","America/Adak"];
  let expectation;
  for(const timezoneId of zones){
   const c=await b.newContext({serviceWorkers:"block",timezoneId});
   const x=await seed(c,baseline);
   const t=await x.evaluate(()=>{
    const row=PP_ADAPTIVE.summary().find(x=>x.topic==="bleed");
    const before=PP_ADAPTIVE.plan(row.dueAt-1),after=PP_ADAPTIVE.plan(row.dueAt);
    return {zone:Intl.DateTimeFormat().resolvedOptions().timeZone,dueAt:row.dueAt,before:before.later.some(x=>x.topic==="bleed"),after:after.due.some(x=>x.topic==="bleed")};
   });
   assert.equal(t.zone,timezoneId);assert.equal(t.before,true);assert.equal(t.after,true);
   if(expectation)assert.equal(t.dueAt,expectation);else expectation=t.dueAt;
   await c.close();
  }
  console.log("Timezone ± one calendar day preserves absolute due instant and exact 1ms boundary.");
  const shifted=await b.newContext({serviceWorkers:"block",timezoneId:"Europe/Moscow",reducedMotion:"reduce"});
  const s=await seed(shifted,baseline,2*DAY);
  const visible=await s.evaluate(()=>({core:PP_PROGRESS.get().xp,adaptive:PP_ADAPTIVE.snapshot().length}));
  console.log("Clock rollback before completion",JSON.stringify(visible));
  await open(s,next,"s033");await finish(s,"s033",true);
  const shiftedBytes=await bytes(s),after=JSON.parse(shiftedBytes[adaptive]),core=JSON.parse(shiftedBytes[key]);
  console.log("Clock rollback after completion",JSON.stringify({attempts:after.attempts.length,reviews:Object.keys(core.reviews)}));
  assert.equal(visible.adaptive,2,"valid historical attempt must not disappear solely on clock rollback");
  assert.equal(after.attempts.length,3,"new attempt after clock rollback must be retained");
  assert.deepEqual(core.reviews,oldCore.reviews,"old completed quiz review must survive clock rollback and new save");
  assert.equal(after.attempts.at(-1).id,"s033");
  await progress(s,next);
  await s.locator("#pp-adaptive-root [role=status]").filter({hasText:"даты позже текущего времени устройства"}).waitFor();
  await s.locator("#pp-progress-root [role=status]").filter({hasText:"проверьте дату и время"}).waitFor();
  await shifted.close();
  console.log("Clock rollback: old reviews/attempts retained, new result appended without forging original timestamps.");
  // Keep an actual completion queued while its clock crosses local midnight.
  const delayed=await b.newContext({serviceWorkers:"block",timezoneId:"Europe/Moscow",reducedMotion:"reduce"});
  const holder=await delayed.newPage(),learner=await delayed.newPage();
  await progress(holder);await holder.locator("#pp-consent-toggle").check();await holder.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  await open(learner,next,"s034");
  const lname="pp-local-learning-journal-v1";
  await holder.evaluate(name=>{window.__lockReady=false;navigator.locks.request(name,()=>{window.__lockReady=true;return new Promise(resolve=>window.__release=resolve);});},lname);
  await holder.waitForFunction(()=>window.__lockReady);
  const before=Date.UTC(2026,11,29,20,59,59,999),afterMidnight=before+2;
  await learner.evaluate(at=>{Date.now=()=>at;},before);
  const item=bank.find(x=>x.id==="s034"),idx=item.scenes[item.start].choices.findIndex(x=>x.correct);
  await learner.locator('[data-choice="'+idx+'"]').click();await learner.locator(".pp-quality").waitFor();
  await holder.waitForFunction(async n=>(await navigator.locks.query()).pending.filter(x=>x.name===n).length>=2,lname);
  await learner.evaluate(at=>{Date.now=()=>at;},afterMidnight);
  await holder.evaluate(()=>window.__release());
  await learner.waitForFunction(()=>PP_PROGRESS.pending()===0);
  const recorded=await bytes(holder);
  const pp=JSON.parse(recorded[key]),aa=JSON.parse(recorded[adaptive]).attempts;
  assert.equal(pp.history[0].t,before);assert.equal(pp.scn.completed.s034,before);assert.equal(aa[0].at,before);
  await delayed.close();
  console.log("Queued completion crossing local midnight keeps exact event instant in both journals, not later commit instant.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
