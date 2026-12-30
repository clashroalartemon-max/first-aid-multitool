"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4190");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"synthetic local test only");
const keys=["pp-classroom-v1","pp-classroom-consent","pp-live-classroom-v1"],url=page=>new URL(page,base.href.endsWith("/")?base.href:base.href+"/").href;
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
async function downloaded(p,sel){const [f]=await Promise.all([p.waitForEvent("download"),p.locator(sel).click()]);const parts=[];for await(const c of await f.createReadStream())parts.push(c);return Buffer.concat(parts);}
const payload=(buffer,n)=>({name:"PRIVATE-FILENAME-"+n+".json",mimeType:"application/json",buffer});
function variant(original,code,delta,extra={}){const start=original.startedAt+delta;return {...structuredClone(original),studentCode:code,startedAt:start,completedAt:original.completedAt+delta,reportId:"r-"+start.toString(36),results:original.results.map(r=>({...structuredClone(r),completedAt:r.completedAt+delta})),...extra};}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const c=await b.newContext({locale:"ru-RU",viewport:{width:390,height:900},serviceWorkers:"block",acceptDownloads:true});
  const t=await c.newPage(),l=await c.newPage(),errors=[];
  for(const p of [t,l]){p.on("pageerror",e=>errors.push(e.message));await p.addInitScript(()=>localStorage.setItem("pp-splash","0"));}
  await t.goto(url("teachers.html"));await t.locator("#pc-consent").check();await t.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1");
  await t.fill("#pc-group","SYNTH-GROUP");await t.fill("#pc-title","Synthetic strict batch");await t.click("#pc-session-form button");
  await t.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions.length===1);
  await t.fill("#pc-student-codes-bulk","QA-01\nQA-02\nQA-03\nQA-04");await t.click("#pc-student-bulk-add");
  await t.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.length===4);
  await t.locator("#pc-jump").selectOption("tp-lesson-builder");await t.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
  await t.selectOption("#tl-topic","pravo");await t.fill("#tl-group","SYNTH-GROUP");await t.fill("#tl-title","Synthetic assignment");await t.click("#tl-generate");
  const assignment=await downloaded(t,"#tl-assignment-export");
  await l.goto(url("learner.html"));await l.locator("#learner-assignment-file").setInputFiles({name:"synthetic-assignment.json",mimeType:"application/json",buffer:assignment});
  await l.fill("#learner-code","QA-01");await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html/);
  for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
  const original=JSON.parse(await downloaded(l,'[data-mission-export="1"]'));assert.ok(!original.lessonId);
  const reportB=variant(original,"QA-02",1000),bad=variant(original,"QA-03",2000),oversize=variant(original,"QA-04",3000),foreign=variant(original,"QA-04",4000,{groupLabel:"OTHER-GROUP"});
  const duplicateNested=JSON.stringify(bad).replace('"text":','"te\\u0078t":"PRIVATE-NESTED-KEY","text":');
  assert.notEqual(duplicateNested,JSON.stringify(bad),"test must contain duplicate decoded nested key");
  const files=[
    Buffer.from("\ufeff\r\n"+JSON.stringify(original,null,4).replace(/\n/g,"\r\n")+"\r\n"),
    Buffer.from(JSON.stringify(original)),
    Buffer.from(JSON.stringify(reportB,null,1)+"\n"),
    Buffer.from(duplicateNested),
    Buffer.from(JSON.stringify(oversize)+" ".repeat(150000)),
    Buffer.from(JSON.stringify(foreign))
  ].map(payload);
  await t.locator("#pc-jump").selectOption("pc-analytics");await t.locator("#pc-scenario-stage").selectOption("practice");
  const before=await raw(t);await t.evaluate(()=>{const native=Storage.prototype.setItem;window.writes=0;Storage.prototype.setItem=function(k,v){if(k==="pp-classroom-v1")window.writes++;return native.call(this,k,v);};});
  const [chooser]=await Promise.all([t.waitForEvent("filechooser"),t.locator("#pc-scenario-batch-choose").click()]);await chooser.setFiles(files);
  await t.locator("#pc-scenario-batch-commit:enabled").waitFor();
  const summary=await t.locator("#pc-scenario-batch-summary").innerText();
  const expected=[
   ["Проверено файлов",6],
   ["Подходят для принятия пакетом без замены",2],
   ["Новых строк в подходящих отчётах",4],
   ["Повтор или конфликт идентификатора отчёта",1],
   ["Повреждённые, неоднозначные или слишком большие файлы",2],
   ["Другая группа",1],
   ["Другое занятие",0],
   ["Несовпадение известного задания пульта",0],
   ["Код отсутствует в журнале",0],
   ["Пересечение результатов: требуется отдельное решение",0],
   ["Превышен лимит результатов участника",0]
  ];
  for(const [label,n] of expected)assert.ok(summary.includes(label+": "+n),label+" expected "+n+"; got "+summary);
  assert.ok(!summary.includes("PRIVATE-FILENAME")&&!summary.includes("PRIVATE-NESTED-KEY"));
  assert.deepEqual(await raw(t),before);assert.equal(await t.evaluate(()=>writes),0);
  t.once("dialog",d=>d.accept());await t.locator("#pc-scenario-batch-commit").click();
  await t.waitForFunction(()=>/Пакет сохранён в журнале: 2 файлов/.test(document.getElementById("pc-scenario-batch-status").textContent));
  const after=await raw(t),students=JSON.parse(after[0]).sessions[0].students;
  assert.deepEqual(students.map(s=>s.scenarioResults.length),[2,2,0,0]);
  assert.equal(await t.evaluate(()=>writes),1);assert.equal(after[1],before[1]);assert.equal(after[2],before[2]);
  assert.deepEqual(errors,[]);
  console.log("PASS strict batch preview exact six-file accounting: ready2/rows4, canonical-equivalent duplicate1, nested duplicate+oversize damaged2, foreign1; no preview writes; durable batch exactly one journal write/4 rows; private names absent, pult and consent unchanged.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
