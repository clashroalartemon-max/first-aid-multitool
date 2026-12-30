"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const JK="pp-classroom-v1",IK="pp-teacher-incidents-v1",PK="pp-live-classroom-v1";
const read=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
async function file(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.locator(selector).click()]);return fs.readFile(await d.path());}
async function choose(p){await p.bringToFront();const button=p.locator("#pc-scenario-import");await button.scrollIntoViewIfNeeded();await button.focus();assert.ok(await button.evaluate(e=>e===document.activeElement));const [f]=await Promise.all([p.waitForEvent("filechooser"),button.press("Enter")]);return f;}
async function set(f,raw){await f.setFiles({name:"qa-result.json",mimeType:"application/json",buffer:raw});}
async function settle(p){await p.waitForFunction(()=>document.querySelector("#tp-incident-builder").dataset.storagePending!=="true");}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:320,height:640}});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const a=await c.newPage(),q=await c.newPage(),learner=await c.newPage(),errors=[];for(const p of [a,q,learner])p.on("pageerror",e=>errors.push(e.message));
 await a.goto(base+"/teachers.html");await a.check("#pc-consent");await a.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1");await a.fill("#pc-group","QA-TABS");await a.fill("#pc-title","QA tabs");await a.click("#pc-session-form button");
 await a.waitForFunction(()=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="QA-TABS"&&s.title==="QA tabs";});const fixtureSession=await a.locator("#pc-session").inputValue();
 await a.fill("#pc-student-code","QA-01");await a.click("#pc-student-form button");await a.waitForFunction(id=>{const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.students.some(student=>student.code==="QA-01");},fixtureSession);await a.locator("#pc-roster").getByText("QA-01",{exact:true}).waitFor();
 await a.selectOption("#pc-jump","tp-lesson-builder");await a.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
 await a.selectOption("#tl-topic","pravo");await a.fill("#tl-group","QA-TABS");await a.fill("#tl-title","QA report");await a.click("#tl-generate");const assignment=await file(a,"#tl-assignment-export");
 await learner.goto(base+"/learner.html");await learner.locator("#learner-assignment-file").setInputFiles({name:"assignment.json",mimeType:"application/json",buffer:assignment});await learner.fill("#learner-code","QA-01");await learner.locator("#learner-start:enabled").waitFor();await learner.click("#learner-start");await learner.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await learner.locator("#scn-choices [data-choice]").first().click();await learner.locator("#scn-mission-next").click();}
 const old=await file(learner,'[data-mission-export="1"]');assert.ok(JSON.parse(old).reportId);
 await q.goto(base+"/teachers.html");await q.locator("#pc-scenario-student").selectOption("QA-01");await a.selectOption("#pc-jump","pp-classroom");await a.locator("#pc-scenario-student").selectOption("QA-01");
 const board=await read(a,PK);const f=await choose(q),g=await choose(a);await set(g,old);
 await a.waitForFunction(()=>/Импортировано ситуаций: 2/.test(document.querySelector("#pc-status").textContent));const accepted=await read(a,JK);
 await set(f,old);
 await q.waitForFunction(()=>/другой вкладке|устарел/.test([document.querySelector("#pc-status"),document.querySelector("#pc-conflict-status")].filter(Boolean).map(x=>x.textContent).join(" ")));
 assert.equal(await read(q,JK),accepted);assert.equal(await read(q,PK),board);
 await q.reload();await q.locator("#pc-scenario-student").selectOption("QA-01");await set(await choose(q),old);await q.waitForFunction(()=>/уже импортирован/.test(document.querySelector("#pc-status").textContent));assert.equal(await read(q,JK),accepted);
 const stored=JSON.parse(accepted).sessions[0].students[0].scenarioResults;assert.equal(stored.length,2);assert.ok(stored.every(x=>x.reportId===JSON.parse(old).reportId));
 console.log("Two actual tabs: stale chooser held over other-tab import; duplicate blocks, after reload old reportId rejected, exact 2 results and unchanged pult PASS");
 await q.selectOption("#pc-jump","tp-incident-builder");await q.locator("#ib-save:enabled").waitFor();await q.fill("#ib-title","QA delete keyboard");await q.click("#ib-save");await settle(q);
 const saved=await read(q,IK);assert.ok(saved);let deleteButton=q.locator('[data-template-action="delete"]');
 await deleteButton.focus();let cancelled=0;q.once("dialog",d=>{cancelled++;return d.dismiss();});await q.keyboard.press("Enter");
 assert.equal(cancelled,1,"keyboard activated actual native confirm; dismissal is Escape semantics");
 assert.equal(await read(q,IK),saved);assert.ok(await deleteButton.evaluate(e=>e===document.activeElement));
 // Denied write after confirmed deletion must preserve exact storage and
 // return focus to the original, re-enabled action.
 await q.evaluate(key=>{window.__originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)throw new DOMException("QA quota","QuotaExceededError");return window.__originalSet.call(this,k,v);};},IK);
 q.once("dialog",d=>d.accept());await q.keyboard.press("Enter");await settle(q);assert.match(await q.locator("#ib-status").textContent(),/Не удалось сохранить/);assert.equal(await read(q,IK),saved);assert.ok(await deleteButton.evaluate(e=>e===document.activeElement));
 await q.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;});
 // Keyboard confirmed removal must leave focus on a useful control rather
 // than body or a deleted card. Do not require a specific next control if
 // another safe focusable in the builder was selected.
 q.once("dialog",d=>d.accept());await q.keyboard.press("Enter");await settle(q);
 assert.equal(JSON.parse(await read(q,IK)).templates.length,0);
 const focus=await q.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id,inBuilder:document.getElementById("tp-incident-builder").contains(document.activeElement)}));assert.ok(focus.inBuilder,JSON.stringify(focus));
 console.log("Incident keyboard native delete confirm cancellation/denial preserves data and focus; confirmed removal restores useful focus PASS",JSON.stringify(focus));
 await q.fill("#ib-title","QA second template");await q.click("#ib-save");await settle(q);
 await q.evaluate(key=>{window.__release=null;navigator.locks.request(key,{mode:"exclusive"},()=>new Promise(resolve=>{window.__release=resolve;}));},IK);await q.waitForFunction(()=>typeof window.__release==="function");
 deleteButton=q.locator('[data-template-action="delete"]');await deleteButton.focus();q.once("dialog",d=>d.accept());await q.keyboard.press("Enter");await q.waitForFunction(()=>document.querySelector("#tp-incident-builder").dataset.storagePending==="true");await q.locator("#ib-title").focus();await q.evaluate(()=>window.__release());await settle(q);
 assert.equal(await q.evaluate(()=>document.activeElement.id),"ib-title","do not steal user focus during async deletion");assert.equal(JSON.parse(await read(q,IK)).templates.length,0);console.log("Async deletion respects a subsequently focused field PASS");
 assert.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
