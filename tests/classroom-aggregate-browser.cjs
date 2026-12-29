#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try {
  const context=await browser.newContext({locale:"ru-RU",serviceWorkers:"block",acceptDownloads:true,reducedMotion:"reduce",viewport:{width:390,height:900}});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await context.addInitScript(()=>{window.print=()=>{};localStorage.setItem("pp-splash","0");});
  await page.goto(base+"/teachers.html");await page.locator("#pc-consent").check();
  await page.locator("#pc-group").fill("PRIVATE-GROUP");await page.locator("#pc-title").fill("PRIVATE-LESSON");await page.locator("#pc-session-form button").click();
  async function student(code){
    await page.locator("#pc-student-code").fill(code);await page.locator("#pc-student-form button").click();
    await page.locator("#pc-card-code").selectOption(code);
  }
  async function fill(stage,value){
    const input=page.locator('[data-field="'+stage+'Test"]');await input.fill(String(value));await input.press("Tab");
  }
  await student("SECRET1");await fill("pre",0);await fill("post",0);
  await student("SECRET2");await fill("pre",100);
  await student("SECRET3");await fill("post",40);
  const paired=page.locator('section[aria-labelledby="pc-paired-title"]');await paired.scrollIntoViewIfNeeded();
  assert.deepEqual(await paired.locator(".pc-analytics-summary strong").allTextContents(),["1 / 3","0%","0%","0 п.п."]);
  assert.match(await paired.innerText(),/1 \/ 1 \/ 0/);
  const [download]=await Promise.all([page.waitForEvent("download"),paired.locator("#pc-analytics-aggregate").click()]);
  const chunks=[];for await(const c of await download.createReadStream())chunks.push(c);const raw=Buffer.concat(chunks).toString();
  assert.equal(download.suggestedFilename(),"classroom-aggregate-local.json");
  assert.ok(!raw.includes("SECRET")&&!raw.includes("PRIVATE-"));
  const r=JSON.parse(raw);
  assert.deepEqual([r.paired,r.pre_pct,r.post_pct,r.delta_pp,r.pre_only,r.post_only],[1,0,0,0,1,1]);
  assert.equal(r.provenance_verified,false);assert.equal(r.external_approval_required,true);
  // Removing the only complete pair leaves valid observations, not a zero comparison.
  await page.locator("#pc-card-code").selectOption("SECRET1");await fill("post","");
  assert.deepEqual(await paired.locator(".pc-analytics-summary strong").allTextContents(),["0 / 3","—","—","—"]);
  // Exact receipt fractions are aggregated from raw numerators/denominators,
  // not rounded visual percentages (1/3 → 2/3).
  await student("SECRET4");
  async function importReceipt(stage, score) {
    await page.selectOption("#pc-quiz-student","SECRET4");await page.selectOption("#pc-quiz-stage",stage);
    const [chooser]=await Promise.all([page.waitForEvent("filechooser"),page.click("#pc-quiz-import")]);
    await chooser.setFiles({name:"synthetic-ratio.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({
      kind:"pp-quiz-result",version:1,file:"test-03-slr-and.json",title:"Synthetic receipt",score,total:3,completedAt:1797200000000+(stage==="post"?1:0)
    }))});
    await page.waitForFunction(()=>document.getElementById("pc-quiz-file").value==="");
  }
  await importReceipt("pre",1);await importReceipt("post",2);
  assert.deepEqual(await paired.locator(".pc-analytics-summary strong").allTextContents(),["1 / 4","33.33%","66.67%","33.33 п.п."]);
  const [ratioDownload]=await Promise.all([page.waitForEvent("download"),paired.locator("#pc-analytics-aggregate").click()]);
  const c2=[];for await(const c of await ratioDownload.createReadStream())c2.push(c);
  const raw2=Buffer.concat(c2).toString();assert.ok(!raw2.includes("SECRET")&&!raw2.includes("Synthetic receipt"));
  const d=JSON.parse(raw2);assert.equal(d.schema,"pp-classroom-paired-aggregate-2");
  assert.deepEqual([d.pre_pct,d.post_pct,d.delta_pp,d.paired_imported_both,d.paired_manual_both,d.paired_mixed],[33.33,66.67,33.33,1,0,0]);
  assert.deepEqual(errors,[]);console.log("PASS classroom browser aggregate: real teacher consent/roster/score entry, 1/3 paired zero, aggregate-only download, missing pair null, real receipt import 1/3→2/3 exact +33.33 pp.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
