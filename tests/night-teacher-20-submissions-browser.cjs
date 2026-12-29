"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises"),{performance}=require("node:perf_hooks");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),JK="pp-classroom-v1",PK="pp-live-classroom-v1";
const raw=p=>p.evaluate(([j,k])=>({journal:localStorage.getItem(j),pult:localStorage.getItem(k)}),[JK,PK]);
async function download(p,s){const [d]=await Promise.all([p.waitForEvent("download"),p.click(s)]);return fs.readFile(await d.path());}
async function addGroup(p,group,title){await p.fill("#pc-group",group);await p.fill("#pc-title",title);await p.click("#pc-session-form button");await p.locator("#pc-current").getByText(title,{exact:false}).waitFor();return p.inputValue("#pc-session");}
async function reportInput(p,bytes){
 const [chooser]=await Promise.all([p.waitForEvent("filechooser"),p.click("#pc-scenario-import")]);
 await chooser.setFiles({name:"qa-synthetic-report.json",mimeType:"application/json",buffer:Buffer.isBuffer(bytes)?bytes:Buffer.from(JSON.stringify(bytes))});
}
const current=(s,id)=>JSON.parse(s.journal).sessions.find(x=>x.id===id);
const canonical=(m,r,stage="practice")=>({scenarioId:r.scenarioId,title:r.title.trim(),stage,level:r.level,chain:r.chain,correct:r.correct,total:r.total,percent:Math.round(r.correct/r.total*100),timed:r.timed,elapsedSeconds:r.elapsedSeconds,completedAt:r.completedAt,decisions:r.decisions,reportId:m.reportId,assignmentId:m.assignmentId,assignmentTitle:m.assignmentTitle});
function variant(base,code,delta,changes={}){
 const startedAt=base.startedAt+delta;
 return {...structuredClone(base),studentCode:code,startedAt,completedAt:base.completedAt+delta,reportId:"r-"+startedAt.toString(36),
  results:base.results.map(r=>({...structuredClone(r),completedAt:r.completedAt+delta})),...changes};
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:844},reducedMotion:"reduce"});
 const external=[];await c.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===new URL(base).origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage(),l=await c.newPage(),errors=[];for(const q of [p,l])q.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");await p.check("#pc-consent");
 const oldId=await addGroup(p,"QA-OLD","QA unrelated prior session");await p.fill("#pc-student-code","QA-OLD-01");await p.click("#pc-student-form button");await p.selectOption("#pc-score-0-0","2");
 await p.click("#pc-live-create");await p.selectOption("#pcl-add-case","s001");await p.selectOption("#pcl-add-case","s002");const oldTask=JSON.parse(await download(p,'[data-report="assignment"]'));assert.equal(oldTask.lessonId,oldId);
 const oldData=structuredClone(current(await raw(p),oldId));assert.equal(oldData.students[0].scores[0],2);
 const id=await addGroup(p,"QA-20","QA synthetic 20-file acceptance"),codes=Array.from({length:20},(_,i)=>"QA-SYN-"+String(i+1).padStart(2,"0"));
 const rosterStarted=performance.now();await p.fill("#pc-student-codes-bulk",codes.join("\n")+"\n"+codes[0].toLowerCase());await p.click("#pc-student-bulk-add");
 await p.waitForFunction(()=>/Добавлено кодов: 20/.test(document.querySelector("#pc-status").textContent));const rosterMs=performance.now()-rosterStarted;
 const before=await raw(p);assert.deepEqual(current(before,oldId),oldData);assert.equal(current(before,id).students.length,20);assert.deepEqual(current(before,id).students.map(s=>s.code),codes);assert.ok(before.pult);
 assert.equal(await p.locator("#pc-scenario-file").evaluate(e=>e.multiple),false,"the current report import input is single-file, not a batch uploader");
 // Obtain one authentic report from the actual learner interface. The 20
 // submission fixtures below are deterministic, synthetic copies with unique
 // local QA codes/timestamps: never claim 20 actual learners or pilot data.
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
 await p.selectOption("#tl-topic","pravo");await p.fill("#tl-group","QA-20");await p.fill("#tl-title","QA synthetic practice assignment");await p.click("#tl-generate");const assignment=await download(p,"#tl-assignment-export");const assigned=JSON.parse(assignment);
 assert.equal(assigned.groupLabel,"QA-20");assert.equal(assigned.scenarioIds.length,2);assert.ok(!Object.hasOwn(assigned,"lessonId"));
 await l.goto(base+"/learner.html");await l.locator("#learner-assignment-file").setInputFiles({name:"qa-assignment.json",mimeType:"application/json",buffer:assignment});await l.fill("#learner-code",codes[0]);await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);
 for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
 const original=JSON.parse(await download(l,'[data-mission-export="1"]'));assert.equal(original.studentCode,codes[0]);assert.equal(original.assignmentId,assigned.assignmentId);assert.deepEqual(original.results.map(r=>r.scenarioId),assigned.scenarioIds);
 const reports=codes.map((code,i)=>i===0?original:variant(original,code,i*1000));assert.equal(new Set(reports.map(x=>x.reportId)).size,20);
 await p.selectOption("#pc-jump","pp-classroom");await p.locator("#pc-scenario-stage").selectOption("practice");
 const started=performance.now(),times=[];
 for(let i=0;i<reports.length;i++){
  const report=reports[i],t=performance.now();
  // Select an intentionally different roster code to verify mission report
  // routing uses its embedded validated code, not unrelated selector state.
  await p.locator("#pc-scenario-student").selectOption(codes[(i+1)%20]);
  await reportInput(p,report);
  await p.waitForFunction(({id,code,rid,k})=>{const data=JSON.parse(localStorage.getItem(k)),s=data.sessions.find(x=>x.id===id).students.find(x=>x.code===code);return s.scenarioResults.length===2&&s.scenarioResults.every(r=>r.reportId===rid);},{id,code:report.studentCode,rid:report.reportId,k:JK});
  assert.match(await p.locator("#pc-status").textContent(),/Импортировано ситуаций: 2/);
  times.push(performance.now()-t);
 }
 const elapsed=performance.now()-started,accepted=await raw(p);assert.equal(accepted.pult,before.pult);assert.deepEqual(current(accepted,oldId),oldData);
 const all=current(accepted,id).students;assert.equal(all.length,20);assert.equal(all.reduce((n,s)=>n+s.scenarioResults.length,0),40);
 for(let i=0;i<20;i++){assert.equal(all[i].code,codes[i]);assert.deepEqual(all[i].scenarioResults,reports[i].results.map(r=>canonical(reports[i],r)));assert.deepEqual(all[i].scores,[null,null,null,null,null]);assert.deepEqual(all[i].quizResults,[]);}
 console.log("20 synthetic individually imported mission files: exact 20 roster codes / 40 scenario rows / 20 unique report IDs, old session and pult bytes unchanged. Bulk roster ms",Math.round(rosterMs),"import total ms",Math.round(elapsed),"mean ms",Math.round(elapsed/20),"max ms",Math.round(Math.max(...times)));
 async function rejected(report,pattern){
  const prior=await raw(p);await reportInput(p,report);await p.waitForFunction(src=>new RegExp(src).test(document.querySelector("#pc-status").textContent),pattern.source);assert.match(await p.locator("#pc-status").textContent(),pattern);assert.deepEqual(await raw(p),prior);
 }
 await rejected(reports[9],/уже импортирован/);
 await rejected(Buffer.from("{broken"),/не является корректным JSON/);
 await rejected(variant(original,codes[0],21000,{groupLabel:"QA-FOREIGN"}),/относится к группе/);
 await rejected(variant(original,codes[0],22000,{lessonId:oldId}),/для другого занятия/);
 await rejected(variant(original,codes[0],23000,{lessonId:id,assignmentId:oldTask.assignmentId}),/Состав отчёта не совпадает с заданием/);
 await rejected(variant(original,"QA-NOT-IN-ROSTER",24000),/отсутствует|не найден/);
 console.log("Duplicate/damaged/foreign group/foreign session/known foreign board assignment/unknown roster code all rejected with exact prior bytes PASS");
 // Standalone, non-pult assignment may be manually imported because plain
 // JSON is not an identity signature. Its overlap requires an explicit
 // replacement decision; refusal must preserve every accepted record.
 const overlap=variant(original,codes[0],25000,{assignmentId:"plan-qa-other-standalone"});
 let confirmed=0;p.once("dialog",d=>{confirmed++;return d.dismiss();});await reportInput(p,overlap);
 await p.waitForFunction(()=>document.getElementById("pc-scenario-file").files.length===0);
 for(let i=0;i<100&&!confirmed;i++)await p.waitForTimeout(50);
 assert.equal(confirmed,1);assert.deepEqual(await raw(p),accepted);
 p.once("dialog",d=>d.accept());await reportInput(p,overlap);
 await p.waitForFunction(({id,code,rid,k})=>JSON.parse(localStorage.getItem(k)).sessions.find(x=>x.id===id).students.find(x=>x.code===code).scenarioResults.every(r=>r.reportId===rid),{id,code:codes[0],rid:overlap.reportId,k:JK});
 const after=await raw(p),afterStudents=current(after,id).students;assert.equal(afterStudents.reduce((n,s)=>n+s.scenarioResults.length,0),40);assert.deepEqual(afterStudents[0].scenarioResults,overlap.results.map(r=>canonical(overlap,r)));assert.deepEqual(afterStudents.slice(1),all.slice(1));
 assert.deepEqual(current(after,oldId),oldData);assert.equal(after.pult,before.pult);
 await p.reload();await p.locator("#pc-session").selectOption(id);assert.deepEqual(await raw(p),after);
 assert.deepEqual(errors,[]);assert.equal(external.length,0);
 console.log("Controlled standalone overlap: cancel exact preservation; explicit replacement keeps 40 rows and only 2 target records changed; reload exact; external and JS errors zero. Single-file report intake vs actual bulk roster confirmed.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
