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
 await p.locator("#pc-group").fill("QA");
 await p.locator("#pc-title").fill("Synthetic local QA");
 await p.locator("#pc-session-form button").click();
 await p.locator("#pc-student-code").fill("QA-01");
 await p.locator("#pc-student-form button").click();
 await p.locator("#pc-score-0-0").selectOption("2");
 await p.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1"&&
   JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions?.[0]?.students?.[0]?.scores?.[0]===2);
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
