"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),JK="pp-classroom-v1",PK="pp-live-classroom-v1",CK="pp-classroom-consent";
const raw=p=>p.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[JK,PK,CK]);
const codes=Array.from({length:20},(_,i)=>"QA-PREVIEW-"+String(i+1).padStart(2,"0"));
const payload=(v,n=0)=>({name:"PRIVATE-FILENAME-"+n+".json",mimeType:"application/json",buffer:Buffer.isBuffer(v)?v:Buffer.from(JSON.stringify(v,null,2))});
async function download(p,s){const[d]=await Promise.all([p.waitForEvent("download"),p.click(s)]);return fs.readFile(await d.path());}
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
 await p.goto(base+"/teachers.html");await p.check("#pc-consent");const oldId=await group(p,"QA-OLD","QA old");
 await p.fill("#pc-student-code","QA-OLD");await p.click("#pc-student-form button");await p.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");await p.click("#pc-live-create");await p.selectOption("#pcl-add-case","s001");await p.selectOption("#pcl-add-case","s002");const oldTask=JSON.parse(await download(p,'[data-report="assignment"]'));
 const id=await group(p,"QA-GROUP","QA preview only");await p.fill("#pc-student-codes-bulk",codes.join("\n"));await p.click("#pc-student-bulk-add");
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);await p.selectOption("#tl-topic","pravo");await p.fill("#tl-group","QA-GROUP");await p.fill("#tl-title","QA preview practice");await p.click("#tl-generate");const assignment=await download(p,"#tl-assignment-export");
 await l.goto(base+"/learner.html");await l.locator("#learner-assignment-file").setInputFiles({name:"qa-assignment.json",mimeType:"application/json",buffer:assignment});await l.fill("#learner-code",codes[0]);await l.locator("#learner-start:enabled").waitFor();await l.click("#learner-start");await l.waitForURL(/scenarios\.html\?learnerAssignment=1/);for(let i=0;i<2;i++){await l.locator("#scn-choices [data-choice]").first().click();await l.locator("#scn-mission-next").click();}
 const original=JSON.parse(await download(l,'[data-mission-export="1"]'));const reports=codes.map((code,i)=>i===0?original:variant(original,code,i*1000));
 await p.selectOption("#pc-jump","pp-classroom");await p.locator("#pc-scenario-stage").selectOption("practice");
 assert.equal(await p.locator("#pc-scenario-batch-file").evaluate(e=>e.multiple),true);assert.equal(await p.locator("#pc-scenario-file").evaluate(e=>e.multiple),false);
 const before=await raw(p);
 let text=await preview(p,reports.map(payload));count(text,"Проверено файлов",20);count(text,"Подходят для принятия пакетом без замены",20);count(text,"Новых строк в подходящих отчётах",40);
 assert.ok(!text.includes("QA-PREVIEW")&&!text.includes("PRIVATE-FILENAME"));assert.deepEqual(await raw(p),before);assert.match(await p.locator("#pc-scenario-batch-status").textContent(),/Ни одного результата не записано/);
 await p.click("#pc-scenario-batch-cancel");assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),before);
 // Existing single-file workflow genuinely accepts only one report.
 await p.locator("#pc-scenario-student").selectOption(codes[0]);await (await chooser(p,"#pc-scenario-import")).setFiles(payload(original));await p.waitForFunction(()=>/Импортировано ситуаций: 2/.test(document.getElementById("pc-status").textContent));const accepted=await raw(p);assert.notEqual(accepted[0],before[0]);assert.deepEqual(accepted.slice(1),before.slice(1));
 const a=variant(original,codes[4],31000),b2=variant(original,codes[5],32000,{reportId:a.reportId});
 const missing=variant(original,codes[5],33000);delete missing.reportId;
 const badFiles=[
  reports[1],reports[1],reports[2],original,a,b2,Buffer.from("{bad"),Buffer.alloc(150001,0x61),Buffer.from(JSON.stringify(reports[8]).replace(/^{/,'{"kind":"pp-scenario-mission-result",')),Buffer.from([0xff,0xfe]),
  variant(original,codes[7],34000,{groupLabel:"QA-FOREIGN"}),
  variant(original,codes[7],35000,{lessonId:oldId}),
  variant(original,codes[7],36000,{lessonId:id,assignmentId:oldTask.assignmentId}),
  variant(original,"QA-UNKNOWN",37000),
  variant(original,codes[0],38000),variant(original,codes[3],39000),variant(original,codes[3],40000),
  missing,{kind:"pp-scenario-result"},reports[6]
 ];
 text=await preview(p,badFiles.map(payload));
 for(const [label,n] of [["Проверено файлов",20],["Подходят для принятия пакетом без замены",3],["Новых строк в подходящих отчётах",6],["Повтор или конфликт идентификатора отчёта",4],["Повреждённые, неоднозначные или слишком большие файлы",4],["Другая группа",1],["Другое занятие",1],["Несовпадение известного задания пульта",1],["Код отсутствует в журнале",1],["Пересечение результатов: требуется отдельное решение",3],["Другой формат, отчёт без идентификатора или привязанный к пульту: только по одному",2]])count(text,label,n);
 assert.ok(!text.includes("QA-UNKNOWN")&&!text.includes("PRIVATE-FILENAME")&&!text.includes("QA-FOREIGN"));assert.deepEqual(await raw(p),accepted);
 console.log("20-file read-only preview: 20 ready/40 candidate rows; after one real individual acceptance mixed 20: 3 ready/6 rows, 4 duplicate/conflict IDs, 4 damaged, 3 foreign, 1 unknown, 3 overlap, 2 individual. Exact journal/consent/pult bytes unchanged.");
 const excessive=await chooser(p,"#pc-scenario-batch-choose");await excessive.setFiles(reports.concat(reports[0]).map(payload));await p.waitForFunction(()=>/от 1 до 20/.test(document.getElementById("pc-scenario-batch-status").textContent));assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),accepted);
 const stale=await chooser(p,"#pc-scenario-batch-choose");await p.locator("#pc-scenario-stage").selectOption("post");await p.locator("#pc-scenario-stage").selectOption("practice");await stale.setFiles([payload(reports[2])]);await p.waitForFunction(()=>/изменились/.test(document.getElementById("pc-scenario-batch-status").textContent));assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),accepted);
 // Hold the actual selected File read, clear preview while pending, then
 // release bytes. A canceled or superseded generation can never update UI.
 await p.evaluate(()=>{const native=File.prototype.arrayBuffer;window.__fileRead=native;File.prototype.arrayBuffer=function(){const file=this;return new Promise((resolve,reject)=>{window.__releaseFile=()=>native.call(file).then(resolve,reject);});};});
 const pending=await chooser(p,"#pc-scenario-batch-choose");await pending.setFiles([payload(reports[2])]);await p.waitForFunction(()=>typeof window.__releaseFile==="function");await p.click("#pc-scenario-batch-cancel");await p.evaluate(()=>{window.__releaseFile();File.prototype.arrayBuffer=window.__fileRead;});await p.waitForTimeout(250);
 assert.match(await p.locator("#pc-scenario-batch-status").textContent(),/очищена/);assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),accepted);
 // A preview performs no journal writes even if storage would reject them.
 await p.evaluate(key=>{const native=Storage.prototype.setItem;window.__rawSet=native;window.__writeAttempts=0;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key){window.__writeAttempts++;throw new DOMException("QA quota","QuotaExceededError");}return native.call(this,k,v);};},JK);
 text=await preview(p,[payload(reports[2])]);count(text,"Подходят для принятия пакетом без замены",1);assert.equal(await p.evaluate(()=>window.__writeAttempts),0);assert.deepEqual(await raw(p),accepted);await p.evaluate(()=>{Storage.prototype.setItem=window.__rawSet;});
 // Another actual tab changes durable bytes after chooser opened; old
 // tab must neither display stale ready rows nor overwrite the new data.
 await q.goto(base+"/teachers.html");await q.locator("#pc-session").selectOption(id);const held=await chooser(p,"#pc-scenario-batch-choose");await q.fill("#pc-student-code","QA-NEW-TAB");await q.click("#pc-student-form button");await q.waitForFunction(()=>document.querySelector("#pp-classroom").dataset.journalPending!=="true");const newer=await raw(q);assert.notEqual(newer[0],accepted[0]);await held.setFiles([payload(reports[3])]);await p.waitForFunction(()=>/изменились/.test(document.getElementById("pc-scenario-batch-status").textContent));assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),newer);
 // Capacity test fixture: explicit synthetic journal backup, with 29
 // distinct synthetic QA row IDs; no pilot or real clinical result.
 await p.reload();await p.locator("#pc-session").selectOption(id);
 const capState=JSON.parse((await raw(p))[0]),target=capState.sessions.find(x=>x.id===id).students.find(s=>s.code===codes[9]);
 const template=capState.sessions.find(x=>x.id===id).students[0].scenarioResults[0];
 target.scenarioResults=Array.from({length:29},(_,i)=>({...structuredClone(template),scenarioId:"qa-capacity-"+i,title:"QA synthetic capacity fixture "+i,reportId:"r-cap"+i.toString(36),assignmentId:"qa-capacity"}));
 const restoration=await chooser(p,"#pc-import-json");p.once("dialog",d=>d.accept());await restoration.setFiles(payload(capState));await p.waitForFunction(({id,code,k})=>JSON.parse(localStorage.getItem(k)).sessions.find(s=>s.id===id).students.find(s=>s.code===code).scenarioResults.length===29,{id,code:codes[9],k:JK});
 await p.locator("#pc-session").selectOption(id);const capBase=await raw(p);assert.equal(JSON.parse(capBase[0]).sessions.find(x=>x.id===id).students.find(s=>s.code===codes[9]).scenarioResults.length,29);
 text=await preview(p,[payload(reports[9])]);count(text,"Подходят для принятия пакетом без замены",0);count(text,"Превышен лимит результатов участника",1);assert.deepEqual(await raw(p),capBase);
 // Reusing a report ID with different contents cannot silently favor the
 // file that happens to match this group.
 const conflicting=variant(original,codes[8],47000),foreignConflict=variant(original,codes[7],48000,{reportId:conflicting.reportId,groupLabel:"QA-FOREIGN"});
 text=await preview(p,[payload(conflicting),payload(foreignConflict)]);count(text,"Подходят для принятия пакетом без замены",0);count(text,"Повтор или конфликт идентификатора отчёта",2);assert.deepEqual(await raw(p),capBase);
 // Consent revocation in another tab must invalidate an outstanding
 // chooser; the revoked data must not reappear through preview.
 await q.reload();await q.locator("#pc-session").selectOption(id);const revokeHeld=await chooser(p,"#pc-scenario-batch-choose");q.once("dialog",d=>d.accept());await q.uncheck("#pc-consent");await q.waitForFunction(keys=>keys.every(k=>localStorage.getItem(k)===null),[JK,CK]);const revoked=await raw(q);
 await revokeHeld.setFiles([payload(reports[4])]);await p.waitForFunction(()=>/изменились/.test(document.getElementById("pc-scenario-batch-status").textContent));assert.ok(await p.locator("#pc-scenario-batch-summary").isHidden());assert.deepEqual(await raw(p),revoked);
 console.log("Capacity (29 + 2 > 30) flagged; same-ID foreign conflict fails both, actual consent revocation while chooser open never recreates journal PASS.");
 assert.deepEqual(errors,[]);assert.equal(external.length,0);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log("21 files rejected, stage switch-away/back invalidates preview, actual pending file cancellation, quota-denied writes not attempted, actual stale other-tab chooser invalidated, 320px/no errors/no external PASS.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
