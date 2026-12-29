"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict");
const base=new URL(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4189");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(base.hostname),"local synthetic validation only");
const keys=["pp-classroom-v1","pp-classroom-consent","pp-live-classroom-v1"];
const codes=Array.from({length:20},(_,i)=>"QA-EQUIV-"+String(i+1).padStart(2,"0"));
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),keys);
const rows=raw=>JSON.parse(raw).sessions[0].students.map(s=>({code:s.code,results:s.scenarioResults}));
const url=page=>new URL(page,base.href.endsWith("/")?base.href:base.href+"/").href;
function payload(report,i){return{name:"SYNTHETIC-"+i+".json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(report))};}
async function download(p,selector){const [file]=await Promise.all([p.waitForEvent("download"),p.locator(selector).click()]);const chunks=[];for await(const c of await file.createReadStream())chunks.push(c);return Buffer.concat(chunks);}
async function setup(p){
 await p.goto(url("teachers.html"));await p.locator("#pc-consent").check();
 await p.waitForFunction(()=>localStorage.getItem("pp-classroom-consent")==="1");
 await p.locator("#pc-group").fill("QA-GROUP");await p.locator("#pc-title").fill("QA equivalence");
 await p.locator("#pc-session-form button").click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.length===1);
 await p.locator("#pc-student-codes-bulk").fill(codes.join("\n"));await p.locator("#pc-student-bulk-add").click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.length===20);
}
async function countWrites(p){await p.evaluate(()=>{const native=Storage.prototype.setItem;window.journalWrites=0;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==="pp-classroom-v1")window.journalWrites++;return native.call(this,k,v);};});}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  const ca=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:900}}),
        cb=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:900}}),
        cl=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:900}});
  const a=await ca.newPage(),p=await cb.newPage(),l=await cl.newPage(),errors=[],external=[];
  for(const c of [ca,cb,cl])await c.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===base.origin?route.continue():(external.push(route.request().url()),route.abort()));
  for(const page of [a,p,l]){page.on("pageerror",e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem("pp-splash","0"));}
  await setup(a);await setup(p);
  await a.locator("#pc-jump").selectOption("tp-lesson-builder");
  await a.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
  await a.selectOption("#tl-topic","pravo");await a.fill("#tl-group","QA-GROUP");await a.fill("#tl-title","QA synthetic equivalence");await a.click("#tl-generate");
  const assignment=await download(a,"#tl-assignment-export");
  await l.goto(url("learner.html"));await l.locator("#learner-assignment-file").setInputFiles({name:"synthetic-assignment.json",mimeType:"application/json",buffer:assignment});
  await l.fill("#learner-code",codes[0]);await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);
  for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
  const original=JSON.parse(await download(l,'[data-mission-export="1"]'));assert.ok(!original.lessonId);
  const reports=codes.map((code,i)=>{if(i===0)return original;const delta=i*1000,start=original.startedAt+delta;return {...structuredClone(original),studentCode:code,startedAt:start,completedAt:original.completedAt+delta,reportId:"r-"+start.toString(36),results:original.results.map(r=>({...structuredClone(r),completedAt:r.completedAt+delta}))};});
  assert.equal(new Set(reports.map(r=>r.reportId)).size,20);
  for(const page of [a,p]){await page.locator("#pc-jump").selectOption("pc-analytics");await page.locator("#pc-scenario-stage").selectOption("practice");await countWrites(page);}
  const beforeA=await raw(a),beforeP=await raw(p);
  for(let i=0;i<reports.length;i++){
   const report=reports[i];await a.locator("#pc-scenario-student").selectOption(report.studentCode);
   const [chooser]=await Promise.all([a.waitForEvent("filechooser"),a.locator("#pc-scenario-import").click()]);
   await chooser.setFiles(payload(report,i));
   await a.waitForFunction(id=>JSON.parse(localStorage.getItem("pp-classroom-v1")).sessions[0].students.some(s=>s.scenarioResults.filter(r=>r.reportId===id).length===2),report.reportId);
   await a.waitForFunction(()=>document.getElementById("pc-scenario-file").files.length===0&&document.getElementById("pp-classroom").dataset.journalPending==="false");
   assert.equal(await a.evaluate(()=>journalWrites),i+1,"one durable journal write per individual file");
  }
  const acceptedA=await raw(a);assert.equal(acceptedA[1],beforeA[1]);assert.equal(acceptedA[2],beforeA[2]);
  assert.equal(rows(acceptedA[0]).flatMap(s=>s.results).length,40);
  await a.locator("#pc-scenario-student").selectOption(reports[0].studentCode);
  const [dup]=await Promise.all([a.waitForEvent("filechooser"),a.locator("#pc-scenario-import").click()]);
  await dup.setFiles(payload(reports[0],0));await a.waitForFunction(()=>document.getElementById("pc-scenario-file").files.length===0&&/уже импортирован/.test(document.getElementById("pc-status").textContent));
  assert.deepEqual(await raw(a),acceptedA);assert.equal(await a.evaluate(()=>journalWrites),20);
  const [batch]=await Promise.all([p.waitForEvent("filechooser"),p.locator("#pc-scenario-batch-choose").click()]);
  await batch.setFiles(reports.map(payload));await p.locator("#pc-scenario-batch-commit:enabled").waitFor();
  assert.deepEqual(await raw(p),beforeP);assert.equal(await p.evaluate(()=>journalWrites),0);
  p.once("dialog",d=>d.accept());await p.locator("#pc-scenario-batch-commit").click();
  await p.waitForFunction(()=>/Пакет сохранён в журнале: 20 файлов/.test(document.getElementById("pc-scenario-batch-status").textContent));
  const acceptedP=await raw(p);assert.equal(await p.evaluate(()=>journalWrites),1,"single durable journal key write for 20-file batch");
  assert.equal(acceptedP[1],beforeP[1]);assert.equal(acceptedP[2],beforeP[2]);
  assert.deepEqual(rows(acceptedP[0]),rows(acceptedA[0]),"20 ordinary report imports and batch must produce same exact normalized result records");
  await a.reload();await p.reload();assert.deepEqual(await raw(a),acceptedA);assert.deepEqual(await raw(p),acceptedP);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("PASS exact 20 private synthetic individual report UI imports (20 durable journal writes, 40 rows, duplicate no write) versus same 20-file durable batch (one journal write, 40 exact identical normalized records); consent/pult unchanged, reload, no external requests.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
