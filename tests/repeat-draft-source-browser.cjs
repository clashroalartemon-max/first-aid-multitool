"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const JOURNAL="pp-classroom-v1",CONSENT="pp-classroom-consent",PLAN="pp-teacher-lesson-plan-v1";
async function wait(p,f,arg){await p.waitForFunction(f,arg,{timeout:20000});}
async function bytes(p){return p.evaluate(ks=>ks.map(k=>localStorage.getItem(k)),[JOURNAL,CONSENT,PLAN]);}
async function setup(p){
 await p.goto(base+"/teachers.html");
 assert.equal(await p.locator("[data-repeat-topic]").count(),0);
 await p.locator("#pc-consent").check();await wait(p,()=>localStorage.getItem("pp-classroom-consent")==="1"&&document.getElementById("pp-classroom").dataset.journalPending==="false");
 await p.locator("#pc-group").fill("PRIVATE-GROUP");await p.locator("#pc-title").fill("PRIVATE-LESSON");await p.locator("#pc-session-form button").click();await wait(p,()=>!!PP_CLASSROOM_APP.getActive()&&document.getElementById("pp-classroom").dataset.journalPending==="false");
 await p.locator("#pc-student-code").fill("PRIVATE-LEARNER");await p.locator("#pc-student-form button").click();await wait(p,()=>PP_CLASSROOM_APP.getActive()?.students.length===1&&document.getElementById("pp-classroom").dataset.journalPending==="false");
 assert.equal(await p.locator("[data-repeat-topic]").count(),0);
 await p.evaluate(()=>{window.repeatRequests=[];window.repeatInvalidations=[];document.addEventListener("pp:repeat-draft-request",e=>window.repeatRequests.push(JSON.parse(JSON.stringify(e.detail))));document.addEventListener("pp:repeat-draft-invalidate",e=>window.repeatInvalidations.push(e.detail.token));});
}
async function grade(p,topic,score){
 await p.locator('[data-topic="'+topic+'"]').selectOption(String(score));
 await wait(p,({topic,score})=>PP_CLASSROOM_APP.getActive()?.students[0]?.topicScores?.[topic]?.score===score&&document.getElementById("pp-classroom").dataset.journalPending==="false",{topic,score});
}
async function receipt(p,id){
 const count=await p.evaluate(()=>PP_CLASSROOM_APP.getActive().students[0].scenarioResults?.length||0);
 const data={kind:"pp-scenario-result",version:1,scenarioId:id,title:"PRIVATE-IMPORTED-TITLE",level:1,chain:false,correct:0,total:1,timed:false,elapsedSeconds:1,completedAt:Date.now(),decisions:[{text:"PRIVATE-ANSWER",correct:false,comment:"PRIVATE-COMMENT",source:"PRIVATE-SOURCE"}]};
 await p.locator("#pc-scenario-student").selectOption("PRIVATE-LEARNER");await p.locator("#pc-scenario-stage").selectOption("practice");
 const chooser=p.waitForEvent("filechooser");await p.locator("#pc-scenario-import").click();await (await chooser).setFiles({name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
 try{await wait(p,n=>(PP_CLASSROOM_APP.getActive()?.students[0]?.scenarioResults?.length||0)===n+1&&document.getElementById("pp-classroom").dataset.journalPending==="false",count);}
 catch(e){console.error("Receipt fixture failed",id,await p.locator("#pc-status").innerText());throw e;}
}
async function check(p,detail){return p.evaluate(d=>{const q={...d,allowed:false};document.dispatchEvent(new CustomEvent("pp:repeat-draft-check",{detail:q}));return q.allowed;},detail);}
async function applyProbe(p,detail,waitOutcome=true){
 return p.evaluate(async({detail,waitOutcome})=>{const q={...detail,apply:()=>{window.appliedProbe=(window.appliedProbe||0)+1;return true;},outcome:null};document.dispatchEvent(new CustomEvent("pp:repeat-draft-apply",{cancelable:true,detail:q}));window.probeOutcome=q.outcome;return waitOutcome?(q.outcome?await q.outcome:null):!!q.outcome;},{detail,waitOutcome});
}
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const lang of ["ru","en","zh"]){
  const c=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});await c.addInitScript(lang=>{localStorage.setItem("pp-lang",lang);localStorage.setItem("pp-splash","0");},lang);
  const p=await c.newPage();await setup(p);await grade(p,"bleeding",0);
  // Accepted imported base and non-base IDs; only the base union crosses.
  await receipt(p,"s034");await receipt(p,"r001");await receipt(p,"PRIVATE-ID");await receipt(p,"s031");
  await grade(p,"trauma",1);assert.equal(await p.locator('[data-repeat-topic="trauma"]').count(),2);
  const trigger=p.locator('[data-repeat-topic="bleeding"][data-repeat-catalog="bleed"]');const before=await bytes(p),url=p.url();
  await trigger.focus();await p.keyboard.press("Enter");await wait(p,()=>window.repeatRequests.length===1);
  const req=await p.evaluate(()=>window.repeatRequests[0]);assert.deepEqual(Object.keys(req).sort(),["catalogTopicId","recordedIds","token"]);
  assert.equal(req.catalogTopicId,"bleed");assert.deepEqual(req.recordedIds,["s031","s034"]);assert.ok(!JSON.stringify(req).includes("PRIVATE"));
  assert.deepEqual(await bytes(p),before);assert.equal(p.url(),url);
  assert.equal(await check(p,req),true);assert.equal(await check(p,{...req,token:req.token+1}),false);
  assert.equal(await check(p,{...req,catalogTopicId:"pravo"}),false);
  assert.equal(await check(p,{...req,recordedIds:["s001"]}),false);assert.equal(await check(p,{...req,recordedIds:["s034","s031"]}),false);
  // Construct actual sparse arrays in the page (serialization from Node
  // would turn holes into explicit undefined values).
  const sparse=await p.evaluate(req=>{
    function probe(ids){
      const q={...req,recordedIds:ids,allowed:false};document.dispatchEvent(new CustomEvent("pp:repeat-draft-check",{detail:q}));
      const a={...req,recordedIds:ids,apply:()=>{window.appliedProbe=(window.appliedProbe||0)+1;return true;},outcome:null};
      document.dispatchEvent(new CustomEvent("pp:repeat-draft-apply",{cancelable:true,detail:a}));return [q.allowed,a.outcome===null];
    }
    const hole=new Array(req.recordedIds.length),masked=new Array(req.recordedIds.length);masked[1]=req.recordedIds[1];masked.extra=req.recordedIds[0];
    const extra=req.recordedIds.slice();extra.extra="s001";
    return [probe(hole),probe(masked),probe(extra)];
  },req);
  assert.deepEqual(sparse,[[false,true],[false,true],[false,true]]);
  assert.equal(await check(p,req),true,"forged request cannot invalidate genuine preview");assert.deepEqual(await bytes(p),before);
  assert.equal(await applyProbe(p,{...req,recordedIds:["s001"]}),null);assert.equal(await p.evaluate(()=>window.appliedProbe||0),0);
  if(lang==="ru"){
   // Preview check cannot authorize final mutation with denied/unavailable lock.
   await p.evaluate(()=>{window.originalLocks=navigator.locks;Object.defineProperty(navigator,"locks",{value:undefined,configurable:true});});
   assert.equal(await applyProbe(p,req),false);assert.equal(await p.evaluate(()=>window.appliedProbe||0),0);
   await p.evaluate(()=>Object.defineProperty(navigator,"locks",{value:{request(){return Promise.reject(Error("synthetic lock denial"));}},configurable:true}));
   assert.equal(await applyProbe(p,req),false);assert.equal(await p.evaluate(()=>window.appliedProbe||0),0);
   await p.evaluate(()=>Object.defineProperty(navigator,"locks",{value:window.originalLocks,configurable:true}));
   assert.equal(await check(p,req),true);
  }
  await grade(p,"bleeding",2);await wait(p,token=>window.repeatInvalidations.includes(token),req.token);
  assert.equal(await check(p,req),false);assert.equal(await p.locator('[data-repeat-topic="bleeding"]').count(),0);
  await grade(p,"bleeding",0);await trigger.click();await wait(p,()=>window.repeatRequests.length===2);
  const req2=await p.evaluate(()=>window.repeatRequests[1]);assert.equal(await check(p,req2),true);
  if(lang==="ru"){
   const holder=await c.newPage();await holder.goto(base+"/teachers.html");const lock=await p.evaluate(()=>PP_CLASSROOM_APP.lockName);
   await holder.evaluate(name=>{navigator.locks.request(name,()=>{window.holding=true;return new Promise(r=>window.release=r);});},lock);
   await wait(holder,()=>window.holding===true);const beforeApply=await bytes(p);
   assert.equal(await applyProbe(p,req2,false),true);
   await wait(holder,async name=>(await navigator.locks.query()).pending.some(x=>x.name===name),lock);
   assert.equal(await p.evaluate(()=>window.appliedProbe||0),0);await holder.evaluate(()=>window.release());
   assert.equal(await p.evaluate(()=>window.probeOutcome),true);assert.equal(await p.evaluate(()=>window.appliedProbe),1);
   assert.deepEqual(await bytes(p),beforeApply);assert.equal(await check(p,req2),false);await holder.close();
  }
  const count=await p.evaluate(()=>window.repeatRequests.length);
  await trigger.click();await wait(p,n=>window.repeatRequests.length===n+1,count);
  const revokeRequest=await p.evaluate(()=>window.repeatRequests.at(-1));assert.equal(await check(p,revokeRequest),true);
  // Durable consent revocation invalidates preview; no context data passed.
  p.on("dialog",d=>d.accept());await p.locator("#pc-consent").uncheck();await wait(p,()=>localStorage.getItem("pp-classroom-consent")!=="1");
  assert.equal(await check(p,revokeRequest),false);assert.equal(await p.locator("[data-repeat-topic]").count(),0);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log(lang+": actual accepted source, imported base ID union only, no writes/URL leakage, tampered check/apply deny, genuine token, RU denied/held lock and token consumption, weak change + revoke invalidation, 320px PASS.");
  await c.close();
 }
 // Actual temporary accepted grade when durable write fails. No handoff.
 const c=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),p=await c.newPage();await setup(p);
 await p.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="pp-classroom-v1")throw new DOMException("Synthetic quota","QuotaExceededError");return set.call(this,k,v);};});
 await grade(p,"bleeding",0);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary()),true);
 await p.locator('[data-repeat-topic="bleeding"][data-repeat-catalog="bleed"]').click();assert.equal(await p.evaluate(()=>window.repeatRequests.length),0);
 console.log("Actual temporary accepted grade: no repeat bridge event, durable source required PASS.");await c.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
