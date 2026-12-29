"use strict";
const assert=require("node:assert/strict");const {chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const title="QA: печать плана занятия (90 минут)",studentMarker="QA-PRINT-PRIVATE",groupMarker="QA-JOURNAL-ONLY",courseMarker="QA-COURSE-ONLY";
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined});
 try{
  const c=await browser.newContext({locale:"ru-RU",serviceWorkers:"block"});
  try{
   const origin=new URL(base).origin;
   await c.route(/^https?:\/\//,route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
   const page=await c.newPage();const errors=[];page.on("pageerror",error=>errors.push(error.message));page.setDefaultTimeout(10000);
   await page.goto(base+"/teachers.html",{waitUntil:"domcontentloaded"});
   await page.check("#pc-consent");
   await page.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1"&&Array.isArray(JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions));
   await page.fill("#pc-group",groupMarker);await page.fill("#pc-title",courseMarker);await page.click("#pc-session-form button");
   await page.waitForFunction(({group,title})=>{
    const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);
    return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group===group&&s.title===title;
   },{group:groupMarker,title:courseMarker});
   const fixtureSession=await page.locator("#pc-session").inputValue();
   await page.fill("#pc-student-code",studentMarker);await page.click("#pc-student-form button");
   await page.waitForFunction(({id,code})=>{
    const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);
    return document.getElementById("pp-classroom").dataset.journalPending==="false"&&document.getElementById("pc-session").value===id&&s?.students.some(student=>student.code===code)&&document.getElementById("pc-roster").textContent.includes(code);
   },{id:fixtureSession,code:studentMarker});
   assert.match(await page.locator("#pc-roster").innerText(),new RegExp(studentMarker));
   assert.match(await page.locator("#pc-current").innerText(),new RegExp(courseMarker));
   await page.selectOption("#pc-jump","tp-lesson-builder");
   await page.waitForFunction(()=>document.querySelector("#tl-test").options.length>1);
   await page.selectOption("#tl-duration","90");
   await page.fill("#tl-title",title);
   await page.click("#tl-generate");
   assert.match(await page.locator("#tl-total").innerText(),/90 \/ 90/);
   const key = "pp-teacher-lesson-plan-v1";
   const settled=()=>page.waitForFunction(()=>document.querySelector("#tp-lesson-builder").dataset.storagePending!=="true");
   for (const damaged of ["{broken", "", '{"stages":[null]}', '{"stages":[]}']) {
    await page.evaluate(([key,damaged])=>localStorage.setItem(key,damaged),[key,damaged]);
    await page.click("#tl-save");await settled();
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),damaged);
    assert.match(await page.locator("#tl-status").innerText(),/повреждён и не перезаписан/);
   }
   await page.evaluate(key=>localStorage.removeItem(key),key);
   await page.click("#tl-save");await settled();
   const saved = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   assert.equal(saved.title,title);
   await page.fill("#tl-title",title+" updated");
   await page.click("#tl-save");await settled();
   assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).title,key),title+" updated");
   await page.fill("#tl-title",title);
   await page.click("#tl-save");await settled();
   const screenDescription=page.locator(".tp-stage-card").first().getByRole("textbox",{name:"Описание этапа 1",exact:true});
   const before="QA plain text preview\nSecond line: <not markup>";
   await screenDescription.fill(before);
   assert.equal(await page.locator(".tp-print-field").count(),0);
   // Observe the browser print trigger without opening a native print/PDF dialog.
   await page.evaluate(()=>{
    window.__printCalls=[];
    window.print=()=>window.__printCalls.push({
      lesson:document.body.classList.contains("print-lesson"),
      classroom:document.body.classList.contains("print-classroom"),
      protocol:document.body.classList.contains("print-protocol")
    });
   });
   await page.click("#tl-print");
   assert.deepEqual(await page.evaluate(()=>window.__printCalls),[{lesson:true,classroom:false,protocol:false}]);
   await page.emulateMedia({media:"print"});
   const proof=await page.evaluate(()=>{
    const visible=element=>Boolean(element&&getComputedStyle(element).visibility==="visible"&&element.getClientRects().length);
    const plan=document.getElementById("tp-lesson-builder");
    const scoped=Array.from(document.querySelectorAll("main .container > *")).filter(visible).map(x=>x.id);
    const suppressed=["#pp-classroom","#pc-live-workspace","#pc-print-area","#tp-print-wrap",".topbar",".site-footer",".tp-builder-toolbar",".tp-builder-controls",".tp-builder-materials","#tl-status"];
    const leaked=suppressed.filter(selector=>Array.from(document.querySelectorAll(selector)).some(visible));
    const visibleStageRows=Array.from(plan.querySelectorAll(".tp-stage-card")).filter(visible).map(row=>({
      minutes:Number(row.querySelector('[data-print-field="minutes"]').textContent),
      titleVisible:visible(row.querySelector('[data-print-field="title"]')),
      descriptionVisible:visible(row.querySelector('[data-print-field="description"]')),
      description:row.querySelector('[data-print-field="description"]').textContent,
      controlsVisible:visible(row.querySelector(".tp-stage-actions")) ||
        Array.from(row.querySelectorAll("[data-field]")).some(visible)
    }));
    return {scoped,leaked,printText:document.body.innerText,plan:visible(plan),rows:visibleStageRows};
   });
   assert.deepEqual(proof.scoped,["tp-lesson-builder"]);
   assert.deepEqual(proof.leaked,[]);
   assert.equal(proof.plan,true);
   assert.equal(proof.rows.length,6);
   assert.equal(proof.rows.reduce((n,r)=>n+r.minutes,0),90);
   assert.ok(proof.rows.every(r=>r.titleVisible&&r.descriptionVisible&&!r.controlsVisible));
   assert.equal(proof.rows[0].description,before);
   assert.ok(proof.printText.includes(title));
   for(const marker of [studentMarker,groupMarker,courseMarker])assert.ok(!proof.printText.includes(marker),"journal field leaked into print");
   await page.evaluate(()=>window.dispatchEvent(new Event("afterprint")));
   await page.emulateMedia({media:"screen"});
   assert.equal(await page.evaluate(()=>document.body.classList.contains("print-lesson")),false);
   assert.equal(await page.locator("#tl-print").isVisible(),true);
   assert.equal(await page.locator(".tp-print-field").count(),0);
   assert.equal(await screenDescription.inputValue(),before);
   await screenDescription.focus();
   assert.ok(await screenDescription.evaluate(field=>field===document.activeElement));
   assert.match(await page.locator("#pc-roster").innerText(),new RegExp(studentMarker));
   assert.deepEqual(errors,[]);
   console.log("90-minute lesson print: only 6 plan stages and title are visible; journal and editor are excluded; afterprint restores screen.");
  }finally{await c.close();}
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
