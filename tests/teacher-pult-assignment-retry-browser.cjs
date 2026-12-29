"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"local synthetic test only");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const context=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:"block"});
  try{
   const p=await context.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));
   await p.goto(new URL("teachers.html",base.href.endsWith("/")?base.href:base.href+"/").href);
   await p.locator("#pc-consent").check();
   await p.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1"&&Array.isArray(JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions));
   await p.locator("#pc-group").fill("SYNTH");
   await p.locator("#pc-title").fill("Synthetic classroom");
   await p.locator("#pc-session-form button").click();
   // The roster input is visible before the asynchronous session write has
   // committed. Wait for the real accepted session before submitting a code.
   await p.waitForFunction(()=>{
    const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);
    return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="SYNTH"&&s.title==="Synthetic classroom";
   });
   const fixtureSession=await p.locator("#pc-session").inputValue();
   await p.locator("#pc-student-code").fill("S-01");await p.locator("#pc-student-form button").click();
   await p.waitForFunction(id=>{
    const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);
    return document.getElementById("pp-classroom").dataset.journalPending==="false"&&document.getElementById("pc-session").value===id&&s?.students.some(student=>student.code==="S-01");
   },fixtureSession);
   await p.locator("#pc-jump").selectOption("pc-live-control");await p.locator("#pc-live-create:enabled").waitFor();await p.locator("#pc-live-create").click();
   await p.waitForFunction(id=>JSON.parse(localStorage.getItem("pp-live-classroom-v1")||"null")?.runs.some(run=>run.sessionId===id&&run.participants.some(student=>student.code==="S-01")),fixtureSession);
   const raw=()=>p.evaluate(()=>({journal:localStorage.getItem("pp-classroom-v1"),pult:localStorage.getItem("pp-live-classroom-v1"),consent:localStorage.getItem("pp-classroom-consent")}));
   const before=await raw();const run=JSON.parse(before.pult).runs[0];
   assert.equal(run.participants[0].code,"S-01");assert.notEqual(run.participants[0].taskStatus,"done");
   const args=[run.sessionId,run.id,"S-01","r-fixture123"];
   await p.evaluate(()=>{const native=Storage.prototype.setItem;window.denyPult=true;window.markWrites=0;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==="pp-live-classroom-v1"){window.markWrites++;if(window.denyPult)throw new DOMException("synthetic pult storage denial","QuotaExceededError");}return native.call(this,k,v);}});
   const mark=(v=args)=>p.evaluate(args=>PP_CLASSROOM_LIVE.markAssignmentReport(...args),v);
   // Two denied attempts must both fail and preserve all exact durable keys.
   assert.equal(await mark(),false);assert.equal(await mark(),false);assert.deepEqual(await raw(),before);
   assert.equal(await p.evaluate(()=>window.markWrites),2,"second retry must attempt durable write");
   // Explicit retry after recovery writes one mark and one event, no journal/consent changes.
   await p.evaluate(()=>window.denyPult=false);
   assert.equal(await mark(),true);
   const after=await raw(), saved=JSON.parse(after.pult).runs[0];
   assert.equal(after.journal,before.journal);assert.equal(after.consent,before.consent);
   assert.equal(saved.participants[0].taskStatus,"done");
   assert.equal(saved.participants[0].assignmentReportId,args[3]);
   assert.equal(saved.events.length,run.events.length+1);
   assert.equal(await mark(),true);assert.deepEqual(await raw(),after);
   assert.equal(await p.evaluate(()=>window.markWrites),3,"known durable duplicate must not write");
   // A failed replacement must preserve the previous real saved mark.
   await p.evaluate(()=>window.denyPult=true);
   assert.equal(await mark([...args.slice(0,3),"r-newattempt"]),false);
   assert.deepEqual(await raw(),after);
   // Reload from actual storage, duplicates remain idempotent.
   await p.reload();assert.equal(await mark(),true);assert.deepEqual(await raw(),after);
   // If the durable mark no longer exists, a stale local duplicate cannot claim success.
   await p.evaluate(pult=>localStorage.setItem("pp-live-classroom-v1",pult),before.pult);
   assert.equal(await mark(),false);assert.equal((await raw()).pult,before.pult);
   assert.deepEqual(errors,[]);
   console.log("PASS pult assignment report: denied retries both false, exact durable keys unchanged, recovered retry commits one event, durable duplicate no write, failed replacement rollback, reload and stale local completion cannot claim durable success.");
  }finally{await context.close()}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
