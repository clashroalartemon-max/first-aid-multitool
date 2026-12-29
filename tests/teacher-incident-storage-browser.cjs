"use strict";
const assert=require("node:assert/strict"), {chromium}=require("playwright"), fs=require("node:fs/promises");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""), key="pp-teacher-incidents-v1";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
  const context=await browser.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true});
  await context.addInitScript(k=>{
    const set=Storage.prototype.setItem;
    window.__denyIncidentWrite=false;
    Storage.prototype.setItem=function(name,value){if(name===k&&window.__denyIncidentWrite)throw new DOMException("fixture quota","QuotaExceededError");return set.call(this,name,value);};
  },key);
  const p=await context.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  async function ready(page){await page.goto(base+"/teachers.html");await page.selectOption("#pc-jump","tp-incident-builder");await page.waitForFunction(()=>!document.querySelector("#ib-save").disabled);}
  const read=page=>page.evaluate(k=>localStorage.getItem(k),key);
  const count=page=>page.locator("#ib-saved .ib-saved-card").count();
  const settled=page=>page.waitForFunction(()=>document.querySelector("#tp-incident-builder").dataset.storagePending!=="true");
  await ready(p);
  await p.fill("#ib-title","QA исходный шаблон");await p.click("#ib-save");await settled(p);
  const saved=await read(p);assert.ok(saved);assert.equal(await count(p),1);
  await p.click("#ib-add-event");
  await p.fill("[data-event-minute]","1.5");
  await p.fill("[data-event-text]","QA контрольная вводная");
  await p.click("#ib-save");await settled(p);assert.equal(await read(p),saved);assert.match(await p.locator("#ib-status").innerText(),/целую минуту/);
  await p.fill("[data-event-minute]","2");await p.fill("[data-event-text]","");
  await p.click("#ib-save");await settled(p);assert.equal(await read(p),saved);assert.match(await p.locator("#ib-status").innerText(),/заполните текст/);
  await p.locator("[data-remove-event]").click();
  const [download]=await Promise.all([p.waitForEvent("download"),p.click("#ib-export")]);
  const file=await fs.readFile(await download.path());
  await p.evaluate(()=>window.__denyIncidentWrite=true);
  await p.fill("#ib-title","QA изменение");await p.click("#ib-save");await settled(p);
  assert.equal(await read(p),saved);assert.equal(await count(p),1);
  assert.match(await p.locator("#ib-saved").innerText(),/исходный шаблон/);
  await p.locator('[data-template-action="duplicate"]').click();await settled(p);assert.equal(await count(p),1);assert.equal(await read(p),saved);
  p.once("dialog",d=>d.accept());await p.locator('[data-template-action="delete"]').click();await settled(p);assert.equal(await count(p),1);assert.equal(await read(p),saved);
  const set=(buffer)=>p.locator("#ib-import-file").setInputFiles({name:"incident.json",mimeType:"application/json",buffer});
  await set(file);await p.waitForFunction(()=>!document.querySelector("#ib-import-file").value);
  assert.equal(await count(p),1);assert.equal(await read(p),saved);
  await p.evaluate(()=>window.__denyIncidentWrite=false);
  await p.click("#ib-save");await settled(p);assert.equal(await count(p),1);assert.match(await p.locator("#ib-saved").innerText(),/QA изменение/);
  // Stale tab cannot overwrite the newer saved template.
  const q=await context.newPage();await ready(q);
  await p.locator('[data-template-action="duplicate"]').click();await settled(p);
  const newer=await read(p);assert.equal(await count(p),2);
  await q.fill("#ib-title","QA устаревшая вкладка");await q.click("#ib-save");await settled(q);
  assert.equal(await read(p),newer);assert.match(await q.locator("#ib-status").innerText(),/изменён в другой вкладке/);
  // Invalid input never adds a normalized/default-rewritten template.
  const invalid=JSON.parse(file);invalid.template.teamSize=999;
  await set(Buffer.from(JSON.stringify(invalid,null,2)));await p.waitForFunction(()=>document.querySelector("#ib-status").textContent.includes("Не удалось импортировать"));
  assert.equal(await count(p),2);assert.equal(await read(p),newer);
  await set(file);await p.waitForFunction(()=>document.querySelector("#ib-status").textContent.includes("Импортировано"));
  assert.equal(await count(p),3);
  await p.evaluate(k=>localStorage.setItem(k,"{broken"),key);await ready(p);
  await p.fill("#ib-title","QA отдельный черновик");await p.click("#ib-save");await settled(p);
  assert.equal(await read(p),"{broken");assert.match(await p.locator("#ib-status").innerText(),/не перезаписана/);
  assert.deepEqual(errors,[]);
  console.log("Incident constructor: save, fractional and blank event rejection, denied update/duplicate/delete/import rollback, stale-tab guard, malformed import, successful import, corrupt-store preservation.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
