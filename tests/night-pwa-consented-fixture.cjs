"use strict";
const assert=require("node:assert/strict");
const keys=["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1","pp-classroom-consent","pp-classroom-v1"];
const snapshot=p=>p.evaluate(k=>Object.fromEntries(k.map(x=>[x,localStorage.getItem(x)])),keys);
// Exercise the actual consent and journal entry controls. Never simulate
// consent by inserting a raw, potentially orphaned storage record.
async function create(p,base){
 await p.goto(base+"progress.html");
 await p.locator("#pp-consent-toggle").press("Space");
 await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1"&&
   !!localStorage.getItem("pp-progress-generation-v1")&&!!localStorage.getItem("pp-progress-v1"));
 await p.evaluate(()=>document.dispatchEvent(new CustomEvent("pp:scenario-complete",{detail:{
   id:"s031",title:"Synthetic local QA",topic:"bleed",level:2,correct:4,total:5,elapsedSeconds:12,completedAt:Date.now(),decisions:[]
 }})));
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-progress-v1")||"null")?.xp===12 &&
   JSON.parse(localStorage.getItem("pp-adaptive-learning-v1")||"null")?.attempts?.some(x=>x.id==="s031"));
 await p.goto(base+"teachers.html");
 await p.locator("#pc-consent").check();
 // Journal mutations now settle under a Web Lock. A checked box or a button
 // click can precede committed storage and the corresponding roster render.
 // Older synchronous signed fixtures also satisfy these durable predicates.
 await p.waitForFunction(()=>{
   const app=window.PP_CLASSROOM_APP,root=document.getElementById("pp-classroom");
   const state=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null");
   return localStorage.getItem("pp-classroom-consent")==="1"&&Array.isArray(state?.sessions)&&
     app?.isEnabled()&&!app.isTemporary?.()&&root?.dataset.journalPending!=="true";
 });
 await p.locator("#pc-group").fill("QA");
 await p.locator("#pc-title").fill("Synthetic local QA");
 await p.locator("#pc-session-form button").click();
 await p.waitForFunction(()=>{
   const app=window.PP_CLASSROOM_APP,root=document.getElementById("pp-classroom");
   const rows=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions;
   const row=rows?.length===1?rows[0]:null;
   return !!row&&row.group==="QA"&&row.title==="Synthetic local QA"&&
     app?.getActive()?.id===row.id&&document.getElementById("pc-session")?.value===row.id&&
     !app.isTemporary?.()&&root?.dataset.journalPending!=="true";
 });
 await p.locator("#pc-student-code").fill("QA-01");
 await p.locator("#pc-student-form button").click();
 await p.waitForFunction(()=>{
   const app=window.PP_CLASSROOM_APP,root=document.getElementById("pp-classroom");
   const row=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.[0];
   const grade=document.getElementById("pc-score-0-0");
   return row?.students?.length===1&&row.students[0].code==="QA-01"&&
     app?.getActive()?.students?.[0]?.code==="QA-01"&&!app.isTemporary?.()&&
     root?.dataset.journalPending!=="true"&&!!grade&&!grade.disabled;
 });
 await p.locator("#pc-score-0-0").selectOption("2");
 await p.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1"&&
   JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.[0]?.students?.[0]?.scores?.[0]===2&&
   window.PP_CLASSROOM_APP?.getActive()?.students?.[0]?.scores?.[0]===2&&
   document.getElementById("pp-classroom")?.dataset.journalPending!=="true"&&!window.PP_CLASSROOM_APP?.isTemporary?.());
 const saved=await snapshot(p),epoch=saved["pp-progress-generation-v1"];
 assert.equal(saved["pp-progress-consent"],"1");assert.ok(epoch);
 assert.equal(JSON.parse(saved["pp-progress-v1"]).generation,epoch);
 assert.equal(JSON.parse(saved["pp-progress-v1"]).xp,12);
 assert.equal(JSON.parse(saved["pp-adaptive-learning-v1"]).generation,epoch);
 assert.equal(saved["pp-classroom-consent"],"1");
 assert.equal(JSON.parse(saved["pp-classroom-v1"]).sessions[0].students[0].scores[0],2);
 return saved;
}
module.exports={create,snapshot};
