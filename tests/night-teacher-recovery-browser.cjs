"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const LK="pp-teacher-lesson-plan-v1",IK="pp-teacher-incidents-v1";
const raw=(p,key)=>p.evaluate(k=>localStorage.getItem(k),key);
async function open(p,section){await p.goto(base+"/teachers.html");await p.selectOption("#pc-jump",section);await p.waitForFunction(()=>document.querySelector("#tl-test").options.length>1&&!document.querySelector("#ib-save").disabled);}
async function settled(p,section){await p.waitForFunction(section=>document.querySelector("#"+section).dataset.storagePending!=="true",section);}
async function inputFile(p,selector,value){await p.locator(selector).setInputFiles({name:"backup.json",mimeType:"application/json",buffer:Buffer.from(value)});}
async function hold(p,key){await p.evaluate(key=>{window.__release=null;navigator.locks.request(key,{mode:"exclusive"},()=>new Promise(resolve=>{window.__release=resolve;}));},key);await p.waitForFunction(()=>typeof window.__release==="function");}
async function queued(p,key,n){await p.waitForFunction(async([key,n])=>(await navigator.locks.query()).pending.filter(x=>x.name===key).length===n,[key,n]);}
async function download(p,selector){const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);return JSON.parse(await fs.readFile(await d.path(),"utf8"));}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:840}});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const a=await c.newPage(),q=await c.newPage(),errors=[];for(const p of [a,q])p.on("pageerror",e=>errors.push(e.message));
 await open(a,"tp-lesson-builder");await a.fill("#tl-title","QA stored");await a.click("#tl-generate");await a.click("#tl-save");await settled(a,"tp-lesson-builder");const seed=await raw(a,LK);assert.ok(seed);
 await open(q,"tp-lesson-builder");await q.fill("#tl-title","QA pre-build notes");await q.fill("#tl-group","QA group draft");
 // Cancellation must happen even before plan stages have been assembled.
 let prompted=0;q.once("dialog",d=>{prompted++;return d.dismiss();});await q.click("#tl-load");
 assert.equal(prompted,1,"local restore must ask before replacing unassembled edited fields");
 assert.equal(await q.locator("#tl-title").inputValue(),"QA pre-build notes");
 assert.equal(await q.locator("#tl-group").inputValue(),"QA group draft");assert.equal(await raw(q,LK),seed);
 let cancel=0;q.once("dialog",d=>{cancel++;return d.dismiss();});
 await inputFile(q,"#tl-import-file",seed);await q.waitForFunction(()=>/Импорт отменён|План восстановлен/.test(document.querySelector("#tl-status").textContent));
 assert.equal(cancel,1,"JSON restore must ask before replacing unassembled edited fields");
 assert.equal(await q.locator("#tl-title").inputValue(),"QA pre-build notes");
 // Local restoration must ask for a built draft, and cancellation must not
 // refresh its baseline to an unseen newer value from another tab.
 await q.click("#tl-generate");await a.fill("#tl-title","QA second tab wins");await a.click("#tl-save");await settled(a,"tp-lesson-builder");const newest=await raw(a,LK);assert.notEqual(newest,seed);
 await q.locator("#tl-load").focus();q.once("dialog",d=>d.dismiss());await q.keyboard.press("Enter");
 assert.match(await q.locator("#tl-status").textContent(),/отменена/);
 assert.equal(await q.locator("#tl-title").inputValue(),"QA pre-build notes");
 assert.equal(await q.evaluate(()=>document.activeElement.id),"tl-load","keyboard focus remains on cancelled recovery action");
 await q.click("#tl-save");await settled(q,"tp-lesson-builder");assert.match(await q.locator("#tl-status").textContent(),/другой вкладке/);assert.equal(await raw(q,LK),newest);
 assert.equal((await download(q,"#tl-export")).title,"QA pre-build notes");
 q.once("dialog",d=>d.accept());await q.click("#tl-load");await q.waitForFunction(()=>document.querySelector("#tl-title").value==="QA second tab wins"&&document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");assert.equal(await q.locator("#tl-title").inputValue(),"QA second tab wins");
 // A pending save must not replace a newly imported draft.
 await hold(q,LK);await q.fill("#tl-title","QA queued write");await q.click("#tl-save");await queued(q,LK,1);q.once("dialog",d=>d.accept());await inputFile(q,"#tl-import-file",seed);await q.waitForFunction(()=>/восстановлен из JSON/.test(document.querySelector("#tl-status").textContent));
 await q.evaluate(()=>window.__release());await settled(q,"tp-lesson-builder");assert.match(await q.locator("#tl-status").textContent(),/Черновик изменился/);assert.equal(await raw(q,LK),newest);assert.equal(await q.locator("#tl-title").inputValue(),"QA stored");
 console.log("Lesson: pre-build JSON/local restore cancellation, confirmed load, stale cancellation cannot authorize overwrite, keyboard focus, import during queued write PASS");
 await a.selectOption("#pc-jump","tp-incident-builder");await a.fill("#ib-title","QA seed incident");await a.click("#ib-save");await settled(a,"tp-incident-builder");const sample=await raw(a,IK);assert.ok(sample);
 await open(q,"tp-incident-builder");await q.fill("#ib-title","QA draft stays");await hold(q,IK);
 // Queue competing save first, then imported collection. Only the save may
 // commit; the importer must retain the file, draft, and other writer's bytes.
 await a.locator('[data-template-action="edit"]').click();await a.fill("#ib-title","QA incident conflict");await a.click("#ib-save");await queued(q,IK,1);
 await inputFile(q,"#ib-import-file",sample);await queued(q,IK,2);assert.equal(await raw(q,IK),sample);assert.ok(await q.locator("#ib-import").isDisabled());
 await q.evaluate(()=>window.__release());await Promise.all([settled(a,"tp-incident-builder"),settled(q,"tp-incident-builder")]);
 const after=await raw(a,IK);assert.equal(JSON.parse(after).templates.length,1);assert.equal(JSON.parse(after).templates[0].title,"QA incident conflict");assert.match(await q.locator("#ib-status").textContent(),/другой вкладке/);assert.equal(await q.locator("#ib-title").inputValue(),"QA draft stays");
 assert.ok(await q.locator("#ib-import").isEnabled());assert.equal((await download(q,"#ib-export")).template.title,"QA draft stays");
 // On write denial, preserve the complete prior collection; retry must add
 // exactly once, without deleting the draft or original template.
 await open(q,"tp-incident-builder");await q.fill("#ib-title","QA separate draft");await q.evaluate(key=>{window.__originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k===key)throw new DOMException("QA quota","QuotaExceededError");return window.__originalSet.call(this,k,v);};},IK);
 await inputFile(q,"#ib-import-file",sample);await q.waitForFunction(()=>/Не удалось сохранить/.test(document.querySelector("#ib-status").textContent));await settled(q,"tp-incident-builder");
 assert.equal(await raw(q,IK),after);assert.equal(await q.locator("#ib-title").inputValue(),"QA separate draft");
 await q.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;});
 await inputFile(q,"#ib-import-file",sample);await q.waitForFunction(()=>/Импортировано шаблонов: 1/.test(document.querySelector("#ib-status").textContent));await settled(q,"tp-incident-builder");
 const result=JSON.parse(await raw(q,IK)).templates;assert.equal(result.length,2);assert.equal(result[0].title,"QA incident conflict");assert.equal(result[1].title,"QA seed incident");assert.equal(new Set(result.map(x=>x.id)).size,2);assert.equal(await q.locator("#ib-title").inputValue(),"QA separate draft");
 assert.deepEqual(errors,[]);
 console.log("Incident: competing actual Web Lock import/save, exact losing copy, unchanged draft, quota-denied retry once, 2 distinct IDs PASS");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
