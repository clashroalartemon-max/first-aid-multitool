"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const LK="pp-teacher-lesson-plan-v1",IK="pp-teacher-incidents-v1";
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
 const c=await b.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:844}});
 await c.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
 const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 let downloads=0;p.on("download",()=>downloads++);
 const read=k=>p.evaluate(k=>localStorage.getItem(k),k);
 const write=(k,v)=>p.evaluate(([k,v])=>localStorage.setItem(k,v),[k,v]);
 async function download(selector){
  const [d]=await Promise.all([p.waitForEvent("download"),p.click(selector)]);
  return {name:d.suggestedFilename(),raw:(await fs.readFile(await d.path())).toString("utf8")};
 }
 async function ready(section){await p.goto(base+"/teachers.html");await p.selectOption("#pc-jump",section);await p.waitForFunction(()=>document.querySelector("#tl-test").options.length>1&&!document.querySelector("#ib-save").disabled);}
 await ready("tp-lesson-builder");
 await p.click("#tl-export-stored");assert.equal(downloads,0);assert.match(await p.locator("#tl-status").textContent(),/Сохранённого плана нет/);
 await p.fill("#tl-title","QA saved lesson");await p.click("#tl-generate");await p.click("#tl-save");await p.waitForFunction(()=>document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");
 const saved=await read(LK);assert.ok(saved);await p.fill("#tl-title","QA unsaved changes");
 const savedFile=await download("#tl-export-stored");assert.equal(savedFile.name,"plan-pervaya-pomoshch-saved.json");assert.equal(savedFile.raw,saved);assert.equal(await read(LK),saved);
 assert.equal(await p.locator("#tl-title").inputValue(),"QA unsaved changes");
 p.once("dialog",d=>d.accept());await p.locator("#tl-import-file").setInputFiles({name:savedFile.name,mimeType:"application/json",buffer:Buffer.from(savedFile.raw)});
 await p.waitForFunction(()=>/восстановлен из JSON/.test(document.querySelector("#tl-status").textContent));
 assert.equal(await p.locator("#tl-title").inputValue(),"QA saved lesson");assert.equal(await read(LK),saved);
 const corrupt="{broken\n";await write(LK,corrupt);const damaged=await download("#tl-export-stored");assert.equal(damaged.name,"plan-stored-recovery.txt");assert.equal(damaged.raw,corrupt);assert.equal(await read(LK),corrupt);
 const malformed="QA\ud800raw";await write(LK,malformed);const envelope=await download("#tl-export-stored");assert.equal(envelope.name,"plan-stored-recovery.json");assert.deepEqual(JSON.parse(envelope.raw),{kind:"pp-teacher-raw-recovery",storageKey:LK,raw:malformed});assert.equal(await read(LK),malformed);
 await ready("tp-incident-builder");
 await p.click("#ib-export-all");assert.match(await p.locator("#ib-status").textContent(),/Сохранённых шаблонов нет/);
 await p.fill("#ib-title","QA template one");await p.click("#ib-save");await p.waitForFunction(()=>document.querySelectorAll("#ib-saved .ib-saved-card").length===1);
 await p.click("#ib-new");await p.fill("#ib-title","QA template two");await p.click("#ib-save");await p.waitForFunction(()=>document.querySelectorAll("#ib-saved .ib-saved-card").length===2);
 const stored=await read(IK),templates=JSON.parse(stored).templates;assert.equal(templates.length,2);
 await p.fill("#ib-title","QA unsaved incident");
 const collection=await download("#ib-export-all");
 assert.equal(collection.name,"uchebnye-proisshestviya-backup.json");assert.equal(collection.raw,stored);assert.equal(await read(IK),stored);assert.equal(await p.locator("#ib-title").inputValue(),"QA unsaved incident");
 // Explicit clear is a synthetic test fixture only; restore through actual import.
 await p.evaluate(k=>localStorage.removeItem(k),IK);await ready("tp-incident-builder");
 await p.locator("#ib-import-file").setInputFiles({name:collection.name,mimeType:"application/json",buffer:Buffer.from(collection.raw)});
 await p.waitForFunction(()=>/Импортировано шаблонов: 2/.test(document.querySelector("#ib-status").textContent));
 const restored=JSON.parse(await read(IK)).templates;assert.equal(restored.length,2);
 assert.deepEqual(restored.map(({id,...rest})=>rest),templates.map(({id,...rest})=>rest));
 assert.ok(restored.every(x=>!templates.some(y=>y.id===x.id)));
 const duplicate='{"version":1,"templates":[],"templates":[]}';await write(IK,duplicate);const damagedCollection=await download("#ib-export-all");
 assert.equal(damagedCollection.name,"incident-store-recovery.txt");assert.equal(damagedCollection.raw,duplicate);assert.equal(await read(IK),duplicate);
 await write(IK,malformed);const damagedEnvelope=await download("#ib-export-all");assert.equal(damagedEnvelope.name,"incident-store-recovery.json");
 assert.deepEqual(JSON.parse(damagedEnvelope.raw),{kind:"pp-teacher-raw-recovery",storageKey:IK,raw:malformed});assert.equal(await read(IK),malformed);
 await p.evaluate(([LK,IK])=>{const native=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(this===localStorage&&(k===LK||k===IK))throw new DOMException("QA denial","SecurityError");return native.call(this,k);};},[LK,IK]);
 const previousDownloads=downloads;await p.click("#ib-export-all");assert.match(await p.locator("#ib-status").textContent(),/Не удалось прочитать/);assert.equal(downloads,previousDownloads);
 await p.selectOption("#pc-jump","tp-lesson-builder");await p.click("#tl-export-stored");assert.match(await p.locator("#tl-status").textContent(),/Не удалось прочитать/);assert.equal(downloads,previousDownloads);
 await p.setViewportSize({width:320,height:640});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth<=1));
 assert.deepEqual(errors,[]);
 console.log("Saved-plan and complete incident backup: exact saved text without overwriting draft; valid restore, full 2-template restore with new IDs; corrupt/duplicate-key raw recovery, lone UTF-16 recovery envelope, denied read no download, narrow layout PASS.");
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
