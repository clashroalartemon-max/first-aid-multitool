"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"local synthetic test only");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const teacherContext=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:"block",acceptDownloads:true});
  const learnerContext=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:"block",acceptDownloads:true});
  try{
   const t=await teacherContext.newPage(),l=await learnerContext.newPage(),errors=[];
   for(const p of [t,l]){p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));}
   const url=page=>new URL(page,base.href.endsWith("/")?base.href:base.href+"/").href;
   async function downloaded(p,selector){
    const [file]=await Promise.all([p.waitForEvent("download"),p.locator(selector).click()]);
    const chunks=[];for await(const c of await file.createReadStream())chunks.push(c);return Buffer.concat(chunks);
   }
   await t.goto(url("teachers.html"));
   await t.locator("#pc-consent").check();
   await t.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");
   await t.locator("#pc-group").fill("SYNTH");await t.locator("#pc-title").fill("Synthetic classroom");
   await t.locator("#pc-session-form button").click();
   await t.waitForFunction(()=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="SYNTH"&&s.title==="Synthetic classroom";});
   const sessionId=await t.locator("#pc-session").inputValue();
   await t.locator("#pc-student-code").fill("S-01");await t.locator("#pc-student-form button").click();
   await t.waitForFunction(id=>{const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.students.some(student=>student.code==="S-01");},sessionId);
   await t.locator("#pc-jump").selectOption("pc-live-control");await t.locator("#pc-live-create:enabled").waitFor();await t.locator("#pc-live-create").click();
   await t.waitForFunction(id=>{const p=JSON.parse(localStorage.getItem("pp-live-classroom-v1")||"null");return p?.runs.some(run=>run.sessionId===id&&run.participants.some(person=>person.code==="S-01"));},sessionId);
   await t.selectOption("#pcl-mode","exam");await t.selectOption("#pcl-add-case","s001");await t.selectOption("#pcl-add-case","s002");
   const task=await downloaded(t,'[data-report="assignment"]'),assignment=JSON.parse(task);
   assert.deepEqual(assignment.scenarioIds,["s001","s002"]);
   await l.goto(url("learner.html"));await l.locator("#learner-assignment-file").setInputFiles({name:"synthetic-task.json",mimeType:"application/json",buffer:task});
   await l.locator("#learner-code").fill("S-01");await l.locator("#learner-start:enabled").waitFor();await l.locator("#learner-start").click();
   await l.waitForURL(/scenarios\.html/);
   for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
   const result=await downloaded(l,'[data-mission-export]'),report=JSON.parse(result);
   assert.equal(report.assignmentId,assignment.assignmentId);assert.equal(report.lessonId,assignment.lessonId);
   assert.match(report.reportId,/^r-[a-z0-9]{1,16}$/i);
   const raw=()=>t.evaluate(()=>({journal:localStorage.getItem("pp-classroom-v1"),pult:localStorage.getItem("pp-live-classroom-v1"),consent:localStorage.getItem("pp-classroom-consent")}));
   const before=await raw();const run=JSON.parse(before.pult).runs.find(r=>r.id===report.assignmentId);
   assert.equal(run.participants[0].code,"S-01");
   await t.evaluate(()=>{const native=Storage.prototype.setItem;window.denyPult=true;window.keyWrites={journal:0,pult:0,consent:0};Storage.prototype.setItem=function(k,v){if(this===localStorage){if(k==="pp-classroom-v1")window.keyWrites.journal++;if(k==="pp-classroom-consent")window.keyWrites.consent++;if(k==="pp-live-classroom-v1"){window.keyWrites.pult++;if(window.denyPult)throw new DOMException("synthetic pult denial","QuotaExceededError");}}return native.call(this,k,v);}});
   await t.locator("#pc-jump").selectOption("pc-analytics");await t.locator("#pc-scenario-student").selectOption("S-01");
   const stage=await t.locator("#pc-scenario-stage").inputValue();
   async function receive(buffer,expected){
    const [chooser]=await Promise.all([t.waitForEvent("filechooser"),t.locator("#pc-scenario-import").click()]);
    await chooser.setFiles({name:"synthetic-report.json",mimeType:"application/json",buffer});
    await t.waitForFunction(()=>document.querySelector("#pc-scenario-file").files.length===0);
    await t.waitForFunction(pattern=>new RegExp(pattern).test(document.querySelector("#pc-status").textContent),expected.source);
   }
   await receive(result,/Статус задания в пульте не подтверждён/);
   const accepted=await raw();assert.notEqual(accepted.journal,before.journal);assert.equal(accepted.pult,before.pult);assert.equal(accepted.consent,before.consent);
   const rows=JSON.parse(accepted.journal).sessions[0].students[0].scenarioResults;
   assert.equal(rows.length,2);assert.ok(rows.every(row=>row.reportId===report.reportId));
   const writesAfterFirst=await t.evaluate(()=>window.keyWrites);
   // Denied repeat attempts may only try pult; no repeated journal write.
   await receive(result,/Не удалось сохранить отметку пульта/);assert.deepEqual(await raw(),accepted);
   assert.equal((await t.evaluate(()=>window.keyWrites)).journal,writesAfterFirst.journal);
   const writesAfterDenied=await t.evaluate(()=>window.keyWrites);
   // Wrong-stage and changed-per-result data with the same ID are not a reconciliation authorization.
   await t.locator("#pc-scenario-stage").selectOption(stage==="pre"?"post":"pre");
   await receive(result,/уже импортирован/);assert.deepEqual(await raw(),accepted);
   await t.locator("#pc-scenario-stage").selectOption(stage);
   const tampered=structuredClone(report);tampered.results[0].completedAt+=1;
   await receive(Buffer.from(JSON.stringify(tampered)),/уже импортирован/);assert.deepEqual(await raw(),accepted);
   assert.deepEqual(await t.evaluate(()=>window.keyWrites),writesAfterDenied);
   await t.evaluate(()=>window.denyPult=false);
   await receive(result,/Недостающая отметка задания в пульте восстановлена/);
   const reconciled=await raw();const restoredRun=JSON.parse(reconciled.pult).runs.find(r=>r.id===report.assignmentId);
   assert.equal(reconciled.journal,accepted.journal);assert.equal(reconciled.consent,accepted.consent);
   assert.equal(restoredRun.participants[0].assignmentReportId,report.reportId);assert.equal(restoredRun.participants[0].taskStatus,"done");
   assert.equal(restoredRun.events.length,run.events.length+1);
   const writesBeforeDuplicate=await t.evaluate(()=>window.keyWrites);
   await receive(result,/уже импортирован/);assert.deepEqual(await raw(),reconciled);
   assert.deepEqual(await t.evaluate(()=>window.keyWrites),writesBeforeDuplicate);
   await t.reload();assert.deepEqual(await raw(),reconciled);
   // A cooperating consent revocation is ordered before a queued pult
   // mark, after the actual journal report was already durable.
   const other=await teacherContext.newPage();other.on("pageerror",e=>errors.push(e.message));await other.addInitScript(()=>localStorage.setItem("pp-splash","0"));
   await other.goto(url("teachers.html"));other.on("dialog",d=>d.accept());
   const lockName="pp-classroom-journal-mutation-v2";
   await t.evaluate(lockName=>{window.releaseBoardLock=null;navigator.locks.request(lockName,{mode:"exclusive"},()=>new Promise(r=>window.releaseBoardLock=r));},lockName);
   await t.waitForFunction(()=>typeof releaseBoardLock==="function");
   await other.locator("#pc-consent").uncheck();
   await t.waitForFunction(async lockName=>(await navigator.locks.query()).pending.filter(x=>x.name===lockName).length===1,lockName);
   const queuedMark=t.evaluate(args=>PP_CLASSROOM_LIVE.markAssignmentReportDurable(...args),[report.lessonId,report.assignmentId,"S-01",report.reportId]);
   await t.waitForFunction(async lockName=>(await navigator.locks.query()).pending.filter(x=>x.name===lockName).length===2,lockName);
   await t.evaluate(()=>releaseBoardLock());assert.equal(await queuedMark,false);
   await t.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")===null&&localStorage.getItem("pp-classroom-v1")===null&&localStorage.getItem("pp-live-classroom-v1")===null);
   assert.deepEqual(await raw(),{journal:null,pult:null,consent:null});assert.deepEqual(errors,[]);
   console.log("PASS actual private pult UI denial/retry + shared-lock revoke before queued durable mark; no journal/pult/consent resurrection, no cross-key atomic guarantee.");
  }finally{await teacherContext.close();await learnerContext.close();}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
