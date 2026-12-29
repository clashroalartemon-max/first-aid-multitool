"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),JK="pp-classroom-v1",PK="pp-live-classroom-v1",CK="pp-classroom-consent";
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[JK,PK,CK]);
const codes=Array.from({length:20},(_,i)=>"QA-PREVIEW-"+String(i+1).padStart(2,"0"));
const payload=(v,n=0)=>({name:"PRIVATE-FILENAME-"+n+".json",mimeType:"application/json",buffer:Buffer.isBuffer(v)?v:Buffer.from(JSON.stringify(v,null,2))});
async function download(p,s){await p.bringToFront();const[d]=await Promise.all([p.waitForEvent("download"),p.click(s)]);return fs.readFile(await d.path());}
async function group(p,name,title){await p.fill("#pc-group",name);await p.fill("#pc-title",title);await p.click("#pc-session-form button");await p.locator("#pc-current").getByText(title,{exact:false}).waitFor();return p.inputValue("#pc-session");}
async function chooser(p,s){await p.bringToFront();const [f]=await Promise.all([p.waitForEvent("filechooser"),p.click(s)]);return f;}
async function preview(p,files){const f=await chooser(p,"#pc-scenario-batch-choose");await f.setFiles(files);await p.waitForFunction(()=>/Проверка завершена/.test(document.getElementById("pc-scenario-batch-status").textContent));return p.locator("#pc-scenario-batch-summary").textContent();}
function count(txt,label,n){assert.ok(txt.includes(label+": "+n),label+" count missing in "+txt);}
function variant(base,code,delta,changes={}){const start=base.startedAt+delta;return {...structuredClone(base),studentCode:code,startedAt:start,completedAt:base.completedAt+delta,reportId:"r-"+start.toString(36),results:base.results.map(r=>({...structuredClone(r),completedAt:r.completedAt+delta})),...changes};}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:320,height:740},reducedMotion:"reduce"});
 const external=[];await c.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===new URL(base).origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage(),l=await c.newPage(),q=await c.newPage(),errors=[];for(const x of [p,l,q])x.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");await p.check("#pc-consent");await p.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1");const oldId=await group(p,"QA-OLD","QA old");
 await p.fill("#pc-student-code","QA-OLD");await p.click("#pc-student-form button");await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");await p.click("#pc-live-create");await p.selectOption("#pcl-add-case","s001");await p.selectOption("#pcl-add-case","s002");const oldTask=JSON.parse(await download(p,'[data-report="assignment"]'));
 const id=await group(p,"QA-GROUP","QA preview only");await p.fill("#pc-student-codes-bulk",codes.join("\n"));await p.click("#pc-student-bulk-add");await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);await p.selectOption("#tl-topic","pravo");await p.fill("#tl-group","QA-GROUP");await p.fill("#tl-title","QA preview practice");await p.click("#tl-generate");const assignment=await download(p,"#tl-assignment-export");
 await l.goto(base+"/learner.html");await l.locator("#learner-assignment-file").setInputFiles({name:"qa-assignment.json",mimeType:"application/json",buffer:assignment});await l.fill("#learner-code",codes[0]);await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
 const original=JSON.parse(await download(l,'[data-mission-export="1"]'));const reports=codes.map((code,i)=>i===0?original:variant(original,code,i*1000));
 await p.selectOption("#pc-jump","pp-classroom");await p.locator("#pc-scenario-stage").selectOption("practice");

 const before=await raw(p),secret="PRIVATE-NOT-FOR-STATUS";
 const order=(v)=>Object.fromEntries(Object.entries(v).reverse());
 const formatted=v=>Buffer.from("\ufeff \r\n"+JSON.stringify(order(v),null,4).replace(/\n/g,"\r\n")+"\r\n ");
 const duplicate=v=>Buffer.from(JSON.stringify(v).replace(/^{/,'{"kind":"pp-scenario-mission-result",'));
 const deepDuplicate=v=>Buffer.from(JSON.stringify(v).replace('"title":','"ti\\u0074le":"'+secret+'","title":'));
 const utfBad=v=>Buffer.concat([Buffer.from(JSON.stringify(v).slice(0,-1)+',"qa":"'),Buffer.from([0xff]),Buffer.from('"}')]);
 async function ingest(selector,input,bytes,confirm=false){
  const f=await chooser(p,selector);let dialogs=0;const listener=d=>{dialogs++;return confirm?d.accept():d.dismiss()};p.on("dialog",listener);
  await f.setFiles(payload(bytes));await p.waitForFunction(s=>document.querySelector(s).files.length===0,input);p.off("dialog",listener);
  return {status:await p.locator("#pc-status").textContent(),dialogs};
 }
 await p.locator("#pc-scenario-student").selectOption(codes[0]);
 for(const bad of [duplicate(original),deepDuplicate(original),utfBad(original),Buffer.from("\ufeff\ufeff"+JSON.stringify(original)),Buffer.from('"'+"я".repeat(75000)+'"')]){
   const x=await ingest("#pc-scenario-import","#pc-scenario-file",bad);assert.equal(x.dialogs,0);assert.match(x.status,/JSON|UTF-8|150 КБ/);assert.ok(!x.status.includes(secret));assert.deepEqual(await raw(p),before);
 }
 let x=await ingest("#pc-scenario-import","#pc-scenario-file",formatted(original));assert.match(x.status,/Импортировано ситуаций: 2/);const accepted=await raw(p);assert.notEqual(accepted[0],before[0]);assert.deepEqual(accepted.slice(1),before.slice(1));
 x=await ingest("#pc-scenario-import","#pc-scenario-file",Buffer.from(JSON.stringify(original)));assert.match(x.status,/уже импортирован/);assert.deepEqual(await raw(p),accepted);
 const bk=JSON.parse(await download(p,"#pc-export-json"));
 for(const bad of [Buffer.from(JSON.stringify(bk).replace(/^{/,'{"version":1,')),Buffer.from(JSON.stringify(bk).replace('"title":','"ti\\u0074le":"'+secret+'","title":')),utfBad(bk),Buffer.from("\ufeff\ufeff"+JSON.stringify(bk)),Buffer.from('"'+"я".repeat(500000)+'"')]){
  x=await ingest("#pc-import-json","#pc-import-file",bad);assert.equal(x.dialogs,0);assert.match(x.status,/JSON|UTF-8|1 МБ/);assert.ok(!x.status.includes(secret));assert.deepEqual(await raw(p),accepted);
 }
 x=await ingest("#pc-import-json","#pc-import-file",formatted(bk),true);assert.equal(x.dialogs,1);assert.match(x.status,/Резервная копия импортирована/);let restored=await raw(p);assert.deepEqual(JSON.parse(restored[0]).sessions,JSON.parse(accepted[0]).sessions);assert.deepEqual(restored.slice(1),accepted.slice(1));
 await p.selectOption("#pc-session",id);await p.locator("#pc-scenario-stage").selectOption("practice");
 const mixed=[formatted(reports[1]),Buffer.from(JSON.stringify(reports[1])),formatted(reports[2]),deepDuplicate(reports[3]),utfBad(reports[4]),formatted({...reports[5],groupLabel:"QA-FOREIGN"})];
 const summary=await preview(p,mixed.map(payload));for(const [label,n] of [["Проверено файлов",6],["Подходят для принятия пакетом без замены",2],["Новых строк в подходящих отчётах",4],["Повтор или конфликт идентификатора отчёта",1],["Повреждённые, неоднозначные или слишком большие файлы",2],["Другая группа",1]])count(summary,label,n);
 assert.ok(!summary.includes(secret)&&!summary.includes("PRIVATE-FILENAME"));assert.deepEqual(await raw(p),restored);
 p.once("dialog",d=>d.accept());await p.click("#pc-scenario-batch-commit");await p.waitForFunction(()=>/Пакет сохранён в журнале: 2/.test(document.getElementById("pc-scenario-batch-status").textContent));const after=await raw(p);assert.deepEqual(after.slice(1),restored.slice(1));const students=JSON.parse(after[0]).sessions.find(s=>s.id===id).students;assert.equal(students.reduce((sum,s)=>sum+s.scenarioResults.length,0),6);assert.deepEqual(errors,[]);assert.equal(external.length,0);
 console.log("PASS actual individual mission and journal backup: duplicate decoded nested keys, invalid UTF-8, repeated BOM, multibyte size bound rejected without writes or raw diagnostic; one BOM/CRLF/reordered members accepted; duplicate no recount. Mixed batch 2 eligible/4 rows, duplicate1, damaged2, foreign1, exact durable commit, no external/JS.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
