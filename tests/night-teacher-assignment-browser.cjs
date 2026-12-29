"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await browser.newContext({locale:"ru-RU",viewport:{width:390,height:844},serviceWorkers:"block",acceptDownloads:true});
 await c.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");
 await p.check("#pc-consent");await p.fill("#pc-group","QA-PLAN");await p.fill("#pc-title","QA synthetic classroom");
 await p.click("#pc-session-form button");await p.locator("#pc-current").getByText("QA synthetic classroom",{exact:false}).waitFor();
 await p.fill("#pc-student-code","QA-01");await p.click("#pc-student-form button");await p.locator("#pc-roster").getByText("QA-01",{exact:true}).waitFor();
 const journalKey="pp-classroom-v1",pultKey="pp-live-classroom-v1";
 const get=()=>p.evaluate(([j,l])=>[localStorage.getItem(j),localStorage.getItem(l)],[journalKey,pultKey]);
 const original=await get();
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
 await p.selectOption("#tl-topic","pravo");await p.selectOption("#tl-level","2");await p.fill("#tl-title","QA independent practice");await p.fill("#tl-group","QA-PLAN");await p.click("#tl-generate");
 const controls=p.locator("#tl-scenarios input");
 await controls.first().waitFor();assert.equal(await controls.nth(0).inputValue(),"s001");assert.equal(await controls.nth(1).inputValue(),"s002");
 await p.locator('.tp-stage-card [data-field="description"]').first().fill("QA-STAGE-PRIVATE");
 const button=p.locator("#tl-assignment-export");
 let downloads=0;p.on("download",()=>downloads++);
 await controls.nth(1).uncheck();await button.click();assert.match(await p.locator("#tl-status").textContent(),/двух до пяти/);assert.equal(downloads,0);
 await controls.nth(1).check();const n=await controls.count();assert.ok(n>=6);
 for(let i=2;i<6;i++)await controls.nth(i).check();
 await button.click();assert.match(await p.locator("#tl-status").textContent(),/двух до пяти/);assert.equal(downloads,0);
 for(let i=2;i<6;i++)await controls.nth(i).uncheck();
 async function exportFile(){
  const [download]=await Promise.all([p.waitForEvent("download"),button.click()]);
  assert.equal(download.suggestedFilename(),"samostoyatelnoe-zadanie.json");
  return await fs.readFile(await download.path());
 }
 const raw=await exportFile(),assignment=JSON.parse(raw);
 assert.equal(assignment.kind,"pp-learner-assignment");assert.equal(assignment.version,1);assert.equal(assignment.mode,"practice");
 assert.deepEqual(assignment.scenarioIds,["s001","s002"]);assert.equal(assignment.groupLabel,"QA-PLAN");
 assert.ok(!Object.hasOwn(assignment,"lessonId"));assert.ok(!raw.toString().includes("QA-STAGE-PRIVATE"));assert.ok(!raw.toString().includes("QA-01"));
 assert.deepEqual(await exportFile(),raw,"same open constructor export is byte-identical");
 assert.deepEqual(await get(),original,"export must not write journal or pult data");
 await p.fill("#tl-title","QA changed title");const changed=JSON.parse(await exportFile());assert.notEqual(changed.assignmentId,assignment.assignmentId);
 await p.setViewportSize({width:320,height:640});await button.scrollIntoViewIfNeeded();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1));assert.ok(await button.isVisible());
 // Accept exactly the old, existing public learner format in an isolated course flow.
 await p.goto(base+"/learner.html");await p.locator("#learner-assignment-file").setInputFiles({name:"qa-plan.json",mimeType:"application/json",buffer:raw});
 await p.fill("#learner-code","QA-01");await p.locator("#learner-start:enabled").waitFor();await p.click("#learner-start");await p.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await p.locator("#scn-choices [data-choice]").first().waitFor();await p.locator("#scn-choices [data-choice]").first().click();await p.locator("#scn-mission-next").waitFor();await p.click("#scn-mission-next");}
 const [reported]=await Promise.all([p.waitForEvent("download"),p.locator('[data-mission-export="1"]').click()]);
 const result=await fs.readFile(await reported.path()),report=JSON.parse(result);
 assert.equal(report.kind,"pp-scenario-mission-result");assert.equal(report.assignmentId,assignment.assignmentId);
 assert.equal(report.studentCode,"QA-01");assert.equal(report.groupLabel,"QA-PLAN");assert.deepEqual(report.results.map(x=>x.scenarioId),assignment.scenarioIds);
 assert.ok(!Object.hasOwn(report,"lessonId")||report.lessonId==null);
 await p.goto(base+"/teachers.html");await p.locator("#pc-scenario-student").selectOption("QA-01");
 async function receive(){
  const [chooser]=await Promise.all([p.waitForEvent("filechooser"),p.locator("#pc-scenario-import").click()]);
  await chooser.setFiles({name:"qa-result.json",mimeType:"application/json",buffer:result});
 }
 await receive();await p.waitForFunction(()=>/Импортировано ситуаций: 2/.test(document.querySelector("#pc-status").textContent));
 assert.doesNotMatch(await p.locator("#pc-status").textContent(),/Статус задания в пульте обновлён/);
 const after=await get();assert.equal(after[1],original[1],"standalone practice does not mark a pult run");
 const stored=JSON.parse(after[0]);const student=stored.sessions.flatMap(s=>s.students).find(s=>s.code==="QA-01");assert.equal(student.scenarioResults.length,2);
 await receive();await p.waitForFunction(()=>/уже импортирован/.test(document.querySelector("#pc-status").textContent));
 assert.deepEqual(await get(),after,"duplicate import does not mutate durable bytes");
 assert.deepEqual(errors,[]);
 console.log("Standalone lesson assignment: limits 2–5, identical repeat bytes, fresh ID on change, no private stage/roster or journal/pult mutation, 320px, actual learner two-case result and manual teacher import/duplicate rejection PASS.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
