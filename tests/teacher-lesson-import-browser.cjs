"use strict";
const assert=require("node:assert/strict"), {chromium}=require("playwright");
const fs=require("node:fs/promises"), base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
 try{
  const ctx=await browser.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,viewport:{width:390,height:840}});
  try{
   const page=await ctx.newPage(), errors=[];
   page.on("pageerror",e=>errors.push(e.message));
   await page.goto(base+"/teachers.html");
   await page.selectOption("#pc-jump","tp-lesson-builder");
   await page.waitForFunction(()=>document.querySelector("#tl-topic").options.length>1);
   await page.selectOption("#tl-duration","45");
   await page.fill("#tl-title","QA восстановление");
   await page.fill("#tl-group","QA-ROLE");
   await page.click("#tl-generate");
   assert.match(await page.locator("[data-stage-timing]").first().innerText(),/0–3 мин/);
   assert.match(await page.locator("[data-stage-timing]").last().innerText(),/45 мин/);
   await page.click("#tl-save");
   // Durable writes now acquire an async Web Lock; observe completion before
   // reading the original assertion's exact localStorage value.
   await page.waitForFunction(()=>document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");
   const storageKey="pp-teacher-lesson-plan-v1", saved=await page.evaluate(k=>localStorage.getItem(k),storageKey);
   assert.ok(saved);
   const [download]=await Promise.all([page.waitForEvent("download"),page.click("#tl-export")]);
   const raw=await fs.readFile(await download.path());
   const imported=JSON.parse(raw);
   assert.equal(imported.duration,45);
   await page.fill("#tl-title","Новый локальный черновик");
   await page.fill("#tl-group","DRAFT");
   assert.equal(await page.locator("#tl-plan-name").innerText(),"Новый локальный черновик · DRAFT");
   const set=buffer=>page.locator("#tl-import-file").setInputFiles({name:"plan.json",mimeType:"application/json",buffer});
   await set(Buffer.from('{"version":2}'));
   await page.waitForFunction(()=>document.querySelector("#tl-status").textContent.includes("Импорт отклонён"));
   assert.equal(await page.locator("#tl-title").inputValue(),"Новый локальный черновик");
   page.once("dialog",d=>d.dismiss());await set(raw);
   await page.waitForFunction(()=>document.querySelector("#tl-status").textContent.includes("отменён"));
   assert.equal(await page.locator("#tl-title").inputValue(),"Новый локальный черновик");
   page.once("dialog",d=>d.accept());await set(raw);
   await page.waitForFunction(()=>document.querySelector("#tl-status").textContent.includes("восстановлен"));
   assert.equal(await page.locator("#tl-title").inputValue(),imported.title);
   assert.equal(await page.locator("#tl-group").inputValue(),imported.group);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),saved);
   assert.match(await page.locator("[data-stage-timing]").last().innerText(),/контрольная точка: 45 мин/);
   assert.equal(await page.locator(".tp-stage-card").count(),imported.stages.length);
   assert.deepEqual(errors,[]);
   console.log("Teacher lesson: generate, save, download, corrupt-file rejection, cancel/confirm import, preserved browser copy, exact time checkpoints and current heading.");
  }finally{await ctx.close()}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
