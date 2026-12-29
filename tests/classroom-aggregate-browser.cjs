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
  await page.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1"&&Array.isArray(JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions));
  await page.locator("#pc-group").fill("PRIVATE-GROUP");await page.locator("#pc-title").fill("PRIVATE-LESSON");await page.locator("#pc-session-form button").click();
  // A visible form does not imply that the preceding asynchronous Web Lock
  // transaction has committed. Wait for the actual accepted fixture session.
  await page.waitForFunction(()=>{
    const id=document.getElementById("pc-session").value,session=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);
    return document.getElementById("pp-classroom").dataset.journalPending==="false"&&session?.group==="PRIVATE-GROUP"&&session.title==="PRIVATE-LESSON";
  });
  const fixtureSession=await page.locator("#pc-session").inputValue();
  async function student(code){
    await page.locator("#pc-student-code").fill(code);await page.locator("#pc-student-form button").click();
    await page.waitForFunction(({id,code})=>{
      const session=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id),select=document.getElementById("pc-card-code");
      return document.getElementById("pp-classroom").dataset.journalPending==="false"&&document.getElementById("pc-session").value===id&&session?.students.some(s=>s.code===code)&&select&&Array.from(select.options).some(o=>o.value===code);
    },{id:fixtureSession,code});
    await page.locator("#pc-card-code").selectOption(code);
  }
  async function fill(stage,value){
    const input=page.locator('[data-field="'+stage+'Test"]');await input.fill(String(value));await input.press("Tab");
    await page.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false");
    await page.waitForFunction(field=>!document.querySelector('[data-field="'+field+'Test"]').disabled,stage);
  }
  await student("SECRET1");await fill("pre",0);await fill("post",0);
  await student("SECRET2");await fill("pre",100);
  await student("SECRET3");await fill("post",40);
  const paired=page.locator('section[aria-labelledby="pc-paired-title"]');await paired.scrollIntoViewIfNeeded();
  assert.deepEqual(await paired.locator(".pc-analytics-summary strong").allTextContents(),["1 / 3","0%","0%","0 п.п."]);
  assert.match(await paired.innerText(),/1 \/ 1 \/ 0/);
  assert.match(await paired.locator("#pc-analytics-aggregate").innerText(),/внутренние агрегаты/);
  assert.match(await paired.innerText(),/Только для внутренней работы/);
  const label=paired.locator("#pc-analytics-aggregate span");
  assert.equal(await label.getAttribute("data-atlas-en"),"Download internal aggregates (JSON)");
  assert.equal(await label.getAttribute("data-atlas-zh"),"下载内部汇总（JSON）");
  const actualWarning=paired.locator('span[data-atlas-en^="For internal use only"]');
  assert.match(await actualWarning.getAttribute("data-atlas-en"),/complementary subgroups/);
  assert.match(await actualWarning.getAttribute("data-atlas-zh"),/仅供内部使用/);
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
  for(const [lang,expected,warning,title,disabled,empty,success,failure,unit] of [["en","Download internal aggregates (JSON)","For internal use only","Matched before/after records","Enable the journal to use analytics","Create a session and add participants","Internal aggregate file exported locally","Could not prepare the internal export","pp"],["zh","下载内部汇总（JSON）","仅供内部使用","配对的前测和后测记录","启用日志以使用分析功能","创建课程并添加参与者","内部汇总文件已在本地导出","无法准备内部导出","百分点"]]){
   const localized=await browser.newContext({locale:lang,serviceWorkers:"block",acceptDownloads:true});
   await localized.addInitScript(lang=>{localStorage.setItem("pp-lang",lang);localStorage.setItem("pp-splash","0");},lang);
   try{
    const localizedPage=await localized.newPage();localizedPage.on("pageerror",e=>errors.push(e.message));
    await localizedPage.goto(base+"/teachers.html");
    await localizedPage.waitForFunction(text=>document.getElementById("pc-analytics-content")?.textContent.includes(text),disabled);
    await localizedPage.locator("#pc-consent").check();
    await localizedPage.waitForFunction(text=>document.getElementById("pc-analytics-content")?.textContent.includes(text),empty);
    await localizedPage.waitForFunction(()=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&localStorage.getItem("pp-classroom-consent")==="1"&&Array.isArray(JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions));
    await localizedPage.locator("#pc-group").fill("PRIVATE-GROUP");
    await localizedPage.locator("#pc-title").fill("PRIVATE-LESSON");
    await localizedPage.locator("#pc-session-form button").click();
    await localizedPage.waitForFunction(()=>{const id=document.getElementById("pc-session").value,s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id);return document.getElementById("pp-classroom").dataset.journalPending==="false"&&s?.group==="PRIVATE-GROUP"&&s.title==="PRIVATE-LESSON";});
    const localeSession=await localizedPage.locator("#pc-session").inputValue();
    const section=localizedPage.locator('section[aria-labelledby="pc-paired-title"]');
    await localizedPage.waitForFunction(expected=>document.getElementById("pc-analytics-aggregate")?.textContent.includes(expected),expected);
    assert.match(await section.innerText(),new RegExp(warning));
    assert.equal(await section.locator("#pc-paired-title").innerText(),title);
    for(const item of await section.locator("[data-atlas-"+lang+"]").all()){
      assert.equal(await item.innerText(),await item.getAttribute("data-atlas-"+lang));
    }
    assert.deepEqual(await section.locator(".pc-analytics-summary strong").allTextContents(),["0 / 0","—","—","—"]);
    async function localeStudent(code,pre,post){
      await localizedPage.locator("#pc-student-code").fill(code);await localizedPage.locator("#pc-student-form button").click();
      await localizedPage.waitForFunction(({id,code})=>{const s=JSON.parse(localStorage.getItem("pp-classroom-v1")||"null")?.sessions.find(s=>s.id===id),select=document.getElementById("pc-card-code");return document.getElementById("pp-classroom").dataset.journalPending==="false"&&document.getElementById("pc-session").value===id&&s?.students.some(student=>student.code===code)&&select&&Array.from(select.options).some(o=>o.value===code);},{id:localeSession,code});
      await localizedPage.locator("#pc-card-code").selectOption(code);
      for(const [stage,value] of [["pre",pre],["post",post]]) if(value!=null){
        const input=localizedPage.locator('[data-field="'+stage+'Test"]');await input.fill(String(value));await input.press("Tab");
        await localizedPage.waitForFunction(field=>document.getElementById("pp-classroom").dataset.journalPending==="false"&&!document.querySelector('[data-field="'+field+'Test"]').disabled,stage);
      }
    }
    await localeStudent("SECRET1",0,0);
    await localeStudent("SECRET2",100,null);
    await localeStudent("SECRET3",null,40);
    assert.deepEqual(await section.locator(".pc-analytics-summary strong").allTextContents(),["1 / 3","0%","0%","0 "+unit]);
    for(const item of await section.locator("[data-atlas-"+lang+"]").all()){
      assert.equal(await item.innerText(),await item.getAttribute("data-atlas-"+lang));
    }
    const [file]=await Promise.all([localizedPage.waitForEvent("download"),section.locator("#pc-analytics-aggregate").click()]);
    const parts=[];for await(const c of await file.createReadStream())parts.push(c);
    const exported=Buffer.concat(parts).toString();
    assert.ok(!exported.includes("PRIVATE-")&&!exported.includes("SECRET"));
    assert.deepEqual(JSON.parse(exported),r);
    assert.match(await localizedPage.locator("#pc-status").innerText(),new RegExp(success));
    await localizedPage.evaluate(()=>{window.URL.createObjectURL=()=>{throw new Error("PRIVATE-ERROR")};});
    await section.locator("#pc-analytics-aggregate").click();
    const errorText=await localizedPage.locator("#pc-status").innerText();
    assert.match(errorText,new RegExp(failure));assert.ok(!errorText.includes("PRIVATE-ERROR"));
    assert.deepEqual(await section.locator(".pc-analytics-summary strong").allTextContents(),["1 / 3","0%","0%","0 "+unit]);

   }finally{await localized.close();}
  }
  assert.deepEqual(errors,[]);console.log("PASS classroom browser aggregate: real teacher consent/roster/score entry, 1/3 paired zero, aggregate-only download, missing pair null, real receipt import 1/3→2/3 exact +33.33 pp, RU/EN/ZH paired block, identical aggregate semantics, localized success/error, no raw diagnostics.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
