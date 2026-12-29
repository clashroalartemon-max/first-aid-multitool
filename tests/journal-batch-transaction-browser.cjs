"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),JK="pp-classroom-v1",CK="pp-classroom-consent",PK="pp-live-classroom-v1",LOCK="pp-classroom-journal-mutation-v2";
const read=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[JK,CK,PK]);
const codes=Array.from({length:20},(_,i)=>"QA-BATCH-"+String(i+1).padStart(2,"0"));
const file=(v,i=0)=>({name:"QA-private-file-"+i+".json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(v,null,2))});
async function choose(p,s){const[f]=await Promise.all([p.waitForEvent("filechooser"),p.click(s)]);return f;}
async function getFile(p,s){const[d]=await Promise.all([p.waitForEvent("download"),p.click(s)]);return fs.readFile(await d.path());}
async function settled(p){await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");}
async function group(p,g,t){await p.fill("#pc-group",g);await p.fill("#pc-title",t);await p.click("#pc-session-form button");await settled(p);await p.locator("#pc-current").getByText(t,{exact:false}).waitFor();return p.inputValue("#pc-session");}
async function hold(p){await p.evaluate(key=>{window.__release=null;navigator.locks.request(key,{mode:"exclusive"},()=>new Promise(resolve=>window.__release=resolve));},LOCK);await p.waitForFunction(()=>typeof window.__release==="function");}
async function pending(p,n){await p.waitForFunction(async([key,n])=>(await navigator.locks.query()).pending.filter(x=>x.name===key).length===n,[LOCK,n]);}
async function release(p){await p.evaluate(()=>window.__release());}
async function preview(p,reports){const f=await choose(p,"#pc-scenario-batch-choose");await f.setFiles(reports.map(file));await p.waitForFunction(()=>/Проверка завершена/.test(document.getElementById("pc-scenario-batch-status").textContent));return p.locator("#pc-scenario-batch-summary").textContent();}
async function commit(p,decision="accept"){p.once("dialog",d=>d[decision]());await p.click("#pc-scenario-batch-commit");}
function variant(b,code,delta){const s=b.startedAt+delta;return {...structuredClone(b),studentCode:code,startedAt:s,completedAt:b.completedAt+delta,reportId:"r-"+s.toString(36),results:b.results.map(r=>({...structuredClone(r),completedAt:r.completedAt+delta}))};}
function current(raw,id){return JSON.parse(raw[0]).sessions.find(s=>s.id===id);}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:320,height:740},reducedMotion:"reduce"});
 const external=[];await c.route(/^https?:\/\//,r=>{if(new URL(r.request().url()).origin===new URL(base).origin)return r.continue();external.push(r.request().url());return r.abort();});
 const p=await c.newPage(),q=await c.newPage(),l=await c.newPage(),errors=[];for(const page of [p,q,l])page.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/teachers.html");await p.check("#pc-consent");await settled(p);
 const oldId=await group(p,"QA-OLD","QA unrelated old");await p.fill("#pc-student-code","QA-OLD");await p.click("#pc-student-form button");await settled(p);await p.click("#pc-live-create");await p.selectOption("#pcl-add-case","s001");await p.selectOption("#pcl-add-case","s002");await getFile(p,'[data-report="assignment"]');const old=current(await read(p),oldId);
 const id=await group(p,"QA-GROUP","QA transaction batch");await p.fill("#pc-student-codes-bulk",codes.join("\n"));await p.click("#pc-student-bulk-add");await settled(p);assert.equal(current(await read(p),id).students.length,20);
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);await p.selectOption("#tl-topic","pravo");await p.fill("#tl-group","QA-GROUP");await p.fill("#tl-title","QA independent batch");await p.click("#tl-generate");const assignment=await getFile(p,"#tl-assignment-export");
 await l.goto(base+"/learner.html");await l.locator("#learner-assignment-file").setInputFiles({name:"qa.json",mimeType:"application/json",buffer:assignment});await l.fill("#learner-code",codes[0]);await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
 const authentic=JSON.parse(await getFile(l,'[data-mission-export="1"]'));const reports=codes.map((code,i)=>i===0?authentic:variant(authentic,code,1000*i));
 await p.selectOption("#pc-jump","pp-classroom");await p.locator("#pc-scenario-stage").selectOption("practice");const before=await read(p);
 let summary=await preview(p,reports);assert.match(summary,/Подходят для принятия пакетом без замены: 20/);assert.match(summary,/Новых строк в подходящих отчётах: 40/);assert.deepEqual(await read(p),before);assert.ok(!summary.includes("QA-BATCH")&&!summary.includes("QA-private-file"));
 await commit(p,"dismiss");assert.match(await p.locator("#pc-scenario-batch-status").textContent(),/Принятие отменено/);assert.deepEqual(await read(p),before);
 await p.evaluate(k=>{const native=Storage.prototype.setItem;window.__origSet=native;window.__writes=0;Storage.prototype.setItem=function(key,value){if(key===k)window.__writes++;return native.call(this,key,value);};},JK);
 await commit(p);await p.waitForFunction(()=>/Пакет сохранён в журнале: 20/.test(document.getElementById("pc-scenario-batch-status").textContent));await settled(p);
 const after=await read(p);assert.equal(await p.evaluate(()=>window.__writes),1,"one durable journal write for all 20 reports");await p.evaluate(()=>{Storage.prototype.setItem=window.__origSet;});
 const student=current(after,id).students;assert.equal(student.length,20);assert.equal(student.reduce((n,s)=>n+s.scenarioResults.length,0),40);
 for(let i=0;i<20;i++){assert.equal(student[i].code,codes[i]);assert.deepEqual(student[i].scenarioResults.map(r=>r.reportId),[reports[i].reportId,reports[i].reportId]);assert.deepEqual(student[i].scenarioResults.map(r=>r.scenarioId),reports[i].results.map(r=>r.scenarioId));}
 assert.deepEqual(current(after,oldId),old);assert.equal(after[2],before[2]);assert.equal(after[1],before[1]);assert.notEqual(JSON.parse(after[0])._ppMutationRevision,JSON.parse(before[0])._ppMutationRevision);
 const backup=JSON.parse(await getFile(p,"#pc-export-json"));assert.ok(!Object.hasOwn(backup,"_ppMutationRevision"));assert.equal(backup.sessions.find(s=>s.id===id).students.length,20);
 summary=await preview(p,reports);assert.match(summary,/Повтор или конфликт идентификатора отчёта: 20/);assert.ok(await p.locator("#pc-scenario-batch-commit").isHidden());assert.deepEqual(await read(p),after);
 console.log("Actual 20 synthetic independent files preview/cancel/confirm, one durable write for 40 rows, exact old session+pult, no duplicate recount and clean normalized backup PASS");
 // New report IDs, same cases at different practice stage. Quota denial
 // must not turn the batch into accepted temporary records.
 await p.locator("#pc-scenario-stage").selectOption("post");const second=variant(authentic,codes[0],41000);await preview(p,[second]);
 await p.evaluate(k=>{const native=Storage.prototype.setItem;window.__origSet=native;Storage.prototype.setItem=function(key,value){if(key===k)throw new DOMException("QA quota","QuotaExceededError");return native.call(this,key,value);};},JK);
 await commit(p);await p.waitForFunction(()=>/Пакет не подтверждён/.test(document.getElementById("pc-scenario-batch-status").textContent));assert.deepEqual(await read(p),after);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary()),false);await p.evaluate(()=>{Storage.prototype.setItem=window.__origSet;});
 // Actual runtime lock denial must fail closed too; no implicit memory
 // acceptance, no durable mutation.
 await preview(p,[second]);await p.evaluate(()=>{window.__request=navigator.locks.request;navigator.locks.request=()=>Promise.reject(new DOMException("QA lock denied","SecurityError"));});
 await commit(p);await p.waitForFunction(()=>/Пакет не подтверждён/.test(document.getElementById("pc-scenario-batch-status").textContent));
 assert.deepEqual(await read(p),after);assert.equal(await p.evaluate(()=>PP_CLASSROOM_APP.isTemporary()),false);await p.evaluate(()=>{navigator.locks.request=window.__request;});
 // On a separate signed-in browser profile with a readable journal but no
 // Web Locks, preview remains read-only and commit is unavailable.
 const noLocks=await b.newContext({locale:"ru-RU",serviceWorkers:"block",viewport:{width:320,height:740}});
 await noLocks.addInitScript(({data,key,consent})=>{if(!sessionStorage.getItem("qa-no-lock-seeded")){sessionStorage.setItem("qa-no-lock-seeded","1");localStorage.setItem(key,data);localStorage.setItem(consent,"1");}Object.defineProperty(navigator,"locks",{configurable:true,value:undefined});},{data:after[0],key:JK,consent:CK});
 const n=await noLocks.newPage();await n.goto(base+"/teachers.html");await n.locator("#pc-session").selectOption(id);await n.locator("#pc-scenario-stage").selectOption("post");await preview(n,[second]);assert.ok(await n.locator("#pc-scenario-batch-commit").isHidden());assert.match(await n.locator("#pc-scenario-batch-status").textContent(),/блокировка недоступна/);assert.equal((await read(n))[0],after[0]);await noLocks.close();
 // A report tied to a session/board is reserved for individual review; the
 // batch cannot falsely claim cross-key pult reconciliation.
 const linked={...second,lessonId:id,reportId:"r-qalinked",assignmentId:"qa-linked"};
 summary=await preview(p,[linked]);assert.match(summary,/привязанный к пульту: только по одному: 1/);assert.ok(await p.locator("#pc-scenario-batch-commit").isHidden());assert.deepEqual(await read(p),after);
 // Cancel an already queued transaction before it can acquire the actual lock.
 await preview(p,[second]);await hold(p);await commit(p);await pending(p,1);await p.click("#pc-scenario-batch-cancel");await release(p);await settled(p);assert.deepEqual(await read(p),after);
 // A single ordinary writer wins the same lock before a stale batch.
 await q.goto(base+"/teachers.html");await q.locator("#pc-session").selectOption(id);await preview(p,[second]);await hold(p);
 await q.fill("#pc-student-code","QA-OTHER-TAB");await q.click("#pc-student-form button");await pending(p,1);await commit(p);await pending(p,2);await release(p);
 await Promise.all([settled(q),settled(p)]);await q.locator("#pc-roster").getByText("QA-OTHER-TAB",{exact:true}).waitFor();const newer=await read(q);assert.equal(current(newer,id).students.length,21);assert.equal(current(newer,id).students.reduce((n,s)=>n+s.scenarioResults.length,0),40);assert.equal(newer[2],before[2]);assert.deepEqual(await read(p),newer);
 console.log("Batch durable quota failure (no temporary acceptance), actual queued cancellation, concurrent normal writer first prevents stale batch overwrite PASS");
 // Revocation queued first in one tab, batch second in another. Refresh
 // old tab's stale snapshot before preview; no resurrection under lock.
 await p.reload();await settled(p);await p.locator("#pc-session").selectOption(id);await p.locator("#pc-scenario-stage").selectOption("post");await preview(p,[second]);await hold(p);q.once("dialog",d=>d.accept());await q.uncheck("#pc-consent");await pending(p,1);await commit(p);await pending(p,2);await release(p);await Promise.all([settled(q),settled(p)]);
 await p.waitForFunction(()=>!PP_CLASSROOM_APP.isEnabled());const revoked=await read(p);assert.equal(revoked[0],null);assert.equal(revoked[1],null);
 assert.deepEqual(errors,[]);assert.equal(external.length,0);console.log("Real consent-first queue: batch cannot recreate revoked journal; no JS or external requests PASS");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
