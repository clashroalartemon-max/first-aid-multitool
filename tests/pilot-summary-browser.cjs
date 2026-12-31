#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),core=require("../lab/pilot/pilot.js");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try {
  const context=await browser.newContext({serviceWorkers:"block",acceptDownloads:true,viewport:{width:320,height:850}});
  const page=await context.newPage(), errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));context.on("request",r=>requests.push(r.url()));
  await page.addInitScript(()=>{
    window.printCalls=0;window.print=()=>window.printCalls++;
    const native=File.prototype.arrayBuffer;
    File.prototype.arrayBuffer=async function(){ if(window.delayFileRead){await new Promise(resolve=>{window.releaseFileRead=resolve;});}return native.call(this);};
  });
  await page.goto(base+"/lab/pilot/index.html");assert.equal(await page.locator('meta[name="robots"]').getAttribute("content"),"noindex, nofollow");
  assert.equal(await page.locator("#save").isDisabled(),true);
  assert.equal(await page.locator("#save-public-review").isDisabled(),true);
  assert.equal(await page.locator("#print").isDisabled(),true);
  async function choose(lines,title="SYNTHETIC",track="2"){
    const csv=core.template(track)+lines;
    await page.locator("#file").setInputFiles({name:"private-local-fixture.csv",mimeType:"text/csv",buffer:Buffer.from(csv)});
    await page.waitForFunction(()=>document.getElementById("status").textContent.includes("Расчёт завершён"));
    assert.equal(await page.locator("#result").isVisible(),true);
    return csv;
  }
  async function exportJson(){
    const [dl]=await Promise.all([page.waitForEvent("download"),page.locator("#save").click()]);
    const stream=await dl.createReadStream();const chunks=[];for await(const c of stream)chunks.push(c);
    const raw=Buffer.concat(chunks).toString();
    assert.ok(!raw.includes("SECRET")&&!raw.includes("private-local-fixture"));
    return JSON.parse(raw);
  }
  async function exportPublicReview(){
    const [dl]=await Promise.all([page.waitForEvent("download"),page.locator("#save-public-review").click()]);
    const chunks=[];for await(const c of await dl.createReadStream())chunks.push(c);
    const raw=Buffer.concat(chunks).toString();assert.equal(dl.suggestedFilename(),"pilot-2-public-review-local.json");
    assert.ok(!raw.includes("SECRET")&&!raw.includes("pre_pct"));return JSON.parse(raw);
  }
  let csv=await choose("SECRET1,0,5,0,5,,,SYNTHETIC\nSECRET2,,,1,2,,,SYNTHETIC\nSECRET3,1,5,,,,,SYNTHETIC\n");
  let r=await exportJson();assert.deepEqual(r,core.report("2",csv,"SYNTHETIC"));assert.equal(r.delta_pp,0);
  assert.equal(r.schema,"pp-pilot-aggregate-2");
  assert.deepEqual(r.coverage,{pre_observed_pct_of_rows:66.67,post_observed_pct_of_rows:66.67,paired_pct_of_rows:33.33,all_pre_pct:10,all_post_pct:25,pre_only_pct:20,post_only_pct:50});
  assert.match(await page.locator("#rows").innerText(),/Охват до \/ после \/ полные пары/);
  assert.match(await page.locator("#warnings").innerText(),/Не вычитайте средние/);
  assert.match(await page.locator("#rows").innerText(),/0%/);
  assert.match(await page.locator("#mark").innerText(),/НЕ результаты реальной/);
  assert.match(await page.locator("#save").innerText(),/внутренние/);
  assert.match(await page.locator("#result").innerText(),/Только для внутренней работы/);
  let publicReview=await exportPublicReview();
  assert.equal(publicReview.sample_band,null);assert.equal(publicReview.anonymity_verified,false);
  assert.equal(publicReview.manual_disclosure_review_required,true);
  await page.locator("#print").click();assert.equal(await page.evaluate(()=>window.printCalls),1);
  assert.ok(!(await page.locator("#result").innerText()).includes("SECRET"));
  // Optional flow and declarations are separate from numerical CSV aggregates.
  assert.equal(await page.locator("#readiness").isVisible(),true);
  await page.locator("#invited").fill("2"); // Three rows already exist.
  assert.equal(await page.locator("#save-draft").isDisabled(),true);
  assert.equal(await page.locator("#print").isDisabled(),true);
  assert.equal(await page.locator("#save").isEnabled(),true);
  assert.match(await page.locator("#draft-status").innerText(),/меньше числа строк/);
  await page.locator("#invited").fill("4");await page.locator("#started").fill("5");
  assert.match(await page.locator("#draft-status").innerText(),/больше приглашённых/);
  assert.equal(await page.locator("#draft-preview").isVisible(),false);
  await page.locator("#invited").fill("6");await page.locator("#started").fill("4");
  for(const select of await page.locator("#draft-checks select").all()) await select.selectOption("DECLARED_AVAILABLE");
  assert.equal(await page.locator("#save-draft").isEnabled(),true);
  assert.match(await page.locator("#draft-status").innerText(),/7 из 7/);
  assert.match(await page.locator("#draft-status").innerText(),/не установлены/);
  const [draftDownload]=await Promise.all([page.waitForEvent("download"),page.locator("#save-draft").click()]);
  const draftBytes=[];for await(const c of await draftDownload.createReadStream())draftBytes.push(c);
  const draftRaw=Buffer.concat(draftBytes).toString();
  assert.ok(!draftRaw.includes("SECRET")&&!draftRaw.includes("private-local-fixture"));
  const draft=JSON.parse(draftRaw);
  assert.equal(draft.submission_ready,false);assert.equal(draft.provenance_verified,false);
  assert.equal(draft.declaration_count,7);assert.equal(draft.coordinator_counts.started_without_csv_rows,1);
  // A second independent input accepts only the exact aggregate/draft schemas.
  await page.locator("#verify-file").setInputFiles({name:"PRIVATE-VERIFY.json",mimeType:"application/json",buffer:Buffer.from(draftRaw)});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("Структура и доступные арифметические связи согласованы"));
  const digest=require("node:crypto").createHash("sha256").update(draftRaw).digest("hex");
  assert.match(await page.locator("#verify-digest").innerText(),new RegExp(digest));
  const [receiptDownload]=await Promise.all([page.waitForEvent("download"),page.locator("#verify-save").click()]);
  const receiptChunks=[];for await(const c of await receiptDownload.createReadStream())receiptChunks.push(c);
  const receiptRaw=Buffer.concat(receiptChunks).toString(),receipt=JSON.parse(receiptRaw);
  assert.equal(receipt.file_sha256,digest);assert.equal(receipt.structural_consistency,true);
  assert.equal(receipt.provenance_verified,false);assert.equal(receipt.submission_ready,false);
  assert.ok(!receiptRaw.includes("PRIVATE")&&!receiptRaw.includes("SECRET")&&!receiptRaw.includes("coordinator_counts"));
  await page.locator("#verify-file").setInputFiles({name:"PRIVATE-VERIFY.json",mimeType:"application/json",buffer:Buffer.from('{"secret":"SECRET-VALUE","secret":"x"}')});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("повторяющийся ключ"));
  assert.equal(await page.locator("#verify-save").isDisabled(),true);
  assert.ok(!(await page.locator("#verify-status").innerText()).includes("SECRET-VALUE"));
  assert.equal(await page.locator("#verify-digest").innerText(),"");
  await page.locator("#verify-file").setInputFiles({name:"PRIVATE-VERIFY.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({...draft,submission_ready:true}))});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("Черновик не согласован"));
  assert.equal(await page.locator("#verify-save").isDisabled(),true);
  // Known published .8 aggregate shape lacked the small-cell list. A large
  // paired cohort with only one repeat remains structurally valid, but receives
  // a recomputed disclosure warning. It is never asserted to come from .8.
  const oldReport={...core.report("2",core.template("2")+Array.from({length:10},(_,i)=>`COMPAT${i},1,4,1,4,${i===0?"1,4":","},SYNTHETIC\n`).join(""),"SYNTHETIC")};
  delete oldReport.schema;delete oldReport.coverage;delete oldReport.small_cell_fields;oldReport.small_sample_warning=false;
  await page.locator("#verify-file").setInputFiles({name:"PRIVATE-COMPAT.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(oldReport))});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("прежняя схема"));
  assert.match(await page.locator("#verify-status").innerText(),/малые подгруппы/);
  assert.match(await page.locator("#verify-status").innerText(),/релиза не установлено/);
  const [legacyReceipt]=await Promise.all([page.waitForEvent("download"),page.locator("#verify-save").click()]);
  const legacyChunks=[];for await(const c of await legacyReceipt.createReadStream())legacyChunks.push(c);
  const legacyCheck=JSON.parse(Buffer.concat(legacyChunks).toString());assert.equal(legacyCheck.schema_variant,"AGGREGATE_LEGACY_8_SHAPE");
  assert.equal(legacyCheck.small_cell_review_required,true);assert.equal(legacyCheck.provenance_verified,false);
  await page.evaluate(()=>{window.delayFileRead=true;window.releaseFileRead=null;});
  await page.locator("#verify-file").setInputFiles({name:"PRIVATE-VERIFY.json",mimeType:"application/json",buffer:Buffer.from(draftRaw)});
  await page.waitForFunction(()=>typeof window.releaseFileRead==="function");
  await page.locator("#verify-clear").click();await page.evaluate(()=>{window.delayFileRead=false;window.releaseFileRead();window.releaseFileRead=null;});
  await page.waitForTimeout(100);assert.equal(await page.locator("#verify-save").isDisabled(),true);
  assert.match(await page.locator("#verify-status").innerText(),/Нет проверенного файла/);
  assert.equal(await page.locator("#save-draft").isEnabled(),true); // verification never imports or modifies draft
  await page.emulateMedia({media:"print"});
  assert.equal(await page.locator("#draft-preview").isVisible(),true);
  assert.equal(await page.locator(".draft-controls").first().isVisible(),false);
  assert.match(await page.locator("#draft-declaration-rows").innerText(),/независимо не проверено/);
  await page.emulateMedia({media:"screen"});
  for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:850});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"overflow at "+width);}
  await page.locator("#clear").click();assert.equal(await page.locator("#result").isVisible(),false);assert.equal(await page.locator("#save").isDisabled(),true);
  assert.equal(await page.locator("#readiness").isVisible(),false);
  assert.equal(await page.locator("#invited").inputValue(),"");
  assert.equal(await page.locator("#started").inputValue(),"");
  assert.ok((await page.locator("#draft-checks select").evaluateAll(nodes=>nodes.map(n=>n.value))).every(v=>v==="NOT_PROVIDED"));
  csv=await choose("SECRET1,0,5,,,,,SYNTHETIC\nSECRET2,,,0,5,,,SYNTHETIC\n");r=await exportJson();assert.equal(r.delta_pp,null);assert.match(await page.locator("#rows").innerText(),/Нет данных/);
  async function reject(buffer, text){
    await page.locator("#file").setInputFiles({name:"private-local-fixture.csv",mimeType:"text/csv",buffer});
    await page.waitForFunction(()=>document.getElementById("status").textContent.includes("Отчёт не создан"));
    assert.match(await page.locator("#status").innerText(),text);
    assert.equal(await page.locator("#save").isDisabled(),true);
    assert.equal(await page.locator("#result").isVisible(),false);
    assert.ok(!(await page.locator("#status").innerText()).includes("SECRET"));
  }
  await reject(Buffer.from(core.template("2")+"SECRET1,0,5,0,5,,,SYNTHETIC\nsecret1,0,5,0,5,,,SYNTHETIC\n"),/строку 3: повтор условного кода/);
  await reject(Buffer.from(core.template("2")+"SECRET1,PRIVATE,5,1,2,,,SYNTHETIC\n"),/поле pre_correct/);
  assert.ok(!(await page.locator("#status").innerText()).includes("PRIVATE"));
  // Prior successful result must never survive malformed, oversized, mismatched, or invalid UTF-8 import.
  await reject(Buffer.from([0xff,0xfe,0xfa]),/UTF-8/);
  await reject(Buffer.alloc(core.maxBytes+1,65),/1 МиБ/);
  await reject(Buffer.from(core.template("2")+"SECRET1,1,2,0,2,,,REAL\n"),/record_kind/);
  await page.selectOption("#track","5");await page.selectOption("#kind","REAL");
  await reject(Buffer.from(core.template("5")),/Пустой шаблон/);
  csv=await choose("SECRET1,1,10,1,10,REAL\nSECRET2,0,90,1,20,REAL\n","REAL","5");r=await exportJson();assert.equal(r.median_seconds_saved,0);assert.equal(r.provenance_verified,false);assert.match(await page.locator("#mark").innerText(),/НЕ подтверждено/);
  await page.evaluate(()=>{window.delayFileRead=true});
  await page.locator("#file").setInputFiles({name:"scope-fixture.csv",mimeType:"text/csv",buffer:Buffer.from(csv)});
  await page.waitForFunction(()=>typeof window.releaseFileRead==="function");
  await page.selectOption("#track","2");
  await page.evaluate(()=>{window.delayFileRead=false;window.releaseFileRead();});
  await page.waitForTimeout(100);assert.equal(await page.locator("#result").isVisible(),false);
  assert.ok((await page.locator("#status").innerText()).includes("Номинация изменена"));
  const [template]=await Promise.all([page.waitForEvent("download"),page.locator("#template").click()]);
  const chunks=[];for await(const c of await template.createReadStream())chunks.push(c);
  assert.equal(Buffer.concat(chunks).toString(),core.template("2"));
  await page.selectOption("#kind","SYNTHETIC");
  const [excel]=await Promise.all([page.waitForEvent("download"),page.locator("#template-excel").click()]);
  const excelChunks=[];for await(const c of await excel.createReadStream())excelChunks.push(c);
  const excelBytes=Buffer.concat(excelChunks);
  assert.equal(excel.suggestedFilename(),"pilot-2-empty-excel.csv");
  assert.equal(excelBytes.subarray(0,3).toString("hex"),"efbbbf");
  assert.equal(excelBytes.toString(),core.template("2",true));
  const excelCsv=excelBytes.toString()+'" A1\u00a0";"0";"5";"1";"5";;;SYNTHETIC\r\n';
  await page.locator("#file").setInputFiles({name:"excel-fixture.csv",mimeType:"text/csv",buffer:Buffer.from(excelCsv)});
  await page.waitForFunction(()=>document.getElementById("status").textContent.includes("Расчёт завершён"));
  const excelResult=await exportJson();assert.deepEqual(excelResult,core.report("2",excelCsv,"SYNTHETIC"));
  assert.equal(excelResult.delta_pp,20);
  // One intentional BOM in JSON is accepted; a repeated BOM must not be
  // silently stripped by both the browser decoder and the parser.
  const reportText=JSON.stringify(excelResult);
  await page.locator("#verify-file").setInputFiles({name:"bom-fixture.json",mimeType:"application/json",buffer:Buffer.from("\ufeff"+reportText)});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("Структура и доступные арифметические связи согласованы"));
  await page.locator("#verify-file").setInputFiles({name:"double-bom-fixture.json",mimeType:"application/json",buffer:Buffer.from("\ufeff\ufeff"+reportText)});
  await page.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("Некорректный JSON"));
  assert.equal(await page.locator("#verify-save").isDisabled(),true);
  await reject(Buffer.from("\ufeff"+excelCsv),/недопустимый символ/);
  await reject(Buffer.from(excelCsv+'a1;0;5;1;5;;;SYNTHETIC\r\n'),/строку 4: повтор условного кода/);
  await reject(Buffer.from("sep=;\r\n"+core.template("2")+"A1,0,5,1,5,,,SYNTHETIC\n"),/Неверные столбцы/);
  await reject(Buffer.from(core.template("2")+"SECRET1,"+" ".repeat(4096)+"1,5,1,5,,,SYNTHETIC\n"),/Слишком длинное поле CSV/);
  const larger=await choose(Array.from({length:20},(_,i)=>`SECRET${i},1,5,1,5,,,SYNTHETIC\n`).join(""));
  publicReview=await exportPublicReview();assert.deepEqual(publicReview,core.preparePublicReview(core.report("2",larger,"SYNTHETIC")));
  assert.equal(publicReview.sample_band,"10–49");assert.equal(publicReview.distribution_approved,false);
  await page.locator("#clear").click();assert.equal(await page.locator("#save-public-review").isDisabled(),true);
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
  assert.ok(requests.every(u=>u.startsWith(base+"/lab/pilot/")||u.startsWith("blob:")||u===base+"/js/aux-locale.js"||u===base+"/js/aux-locale-dict.js"));
  assert.deepEqual(errors,[]);
  console.log("PASS browser pilot: file import/clear, 4 viewport widths, zero/null, aggregate-only export, print trigger / draft declaration and count gates / print CSS, strict JSON verification digest/receipt, legacy shape and race, 6+ privacy-safe rejection paths, stale-read invalidation, both empty templates, Excel BOM/CRLF/semicolon import, double-BOM rejection, no storage/external requests.");
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
