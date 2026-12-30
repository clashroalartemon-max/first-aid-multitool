"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),crypto=require("node:crypto"),{spawnSync}=require("node:child_process"),{chromium}=require("playwright"),core=require("../lab/pilot/pilot.js");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const csv2=core.template("2")+"SYNTHETIC_2,1,5,3,5,,,SYNTHETIC\n";
const csv5=core.template("5")+"SYNTHETIC_5,1,12,1,10,SYNTHETIC\n";
async function exported(p,selector){const [dl]=await Promise.all([p.waitForEvent("download"),p.locator(selector).click()]);return fs.readFileSync(await dl.path(),"utf8")}
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});try{
 const c=await browser.newContext({serviceWorkers:"block",viewport:{width:320,height:780},acceptDownloads:true});const p=await c.newPage(),errors=[],outgoing=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(!r.url().startsWith(base+"/")||r.method()!=="GET")outgoing.push(r.url())});
 assert.ok((await p.goto(base+"/lab/pilot/index.html"))?.ok());const a2=core.report("2",csv2,"SYNTHETIC"),a5=core.report("5",csv5,"SYNTHETIC");
 async function verify(report,nom,kind,scope){
  const raw=JSON.stringify(report);await p.locator("#verify-file").setInputFiles({name:"SYNTHETIC-INTERNAL-FIXTURE.json",mimeType:"application/json",buffer:Buffer.from(raw)});await p.locator("#verify-save:enabled").waitFor();
  const status=await p.locator("#verify-status").innerText(),digest=crypto.createHash("sha256").update(raw).digest("hex");
  assert.ok(status.includes(`№ ${nom} —`));assert.ok(status.includes(kind));assert.ok(status.includes(scope));assert.match(status,/Это не проверка происхождения, подлинности, допуска или готовности к подаче/);
  assert.doesNotMatch(status,/SYNTHETIC-INTERNAL-FIXTURE|SYNTHETIC_2|SYNTHETIC_5/);assert.match(await p.locator("#verify-digest").innerText(),new RegExp(digest));
  const receiptRaw=await exported(p,"#verify-save"),expected={...core.verifyReportJson(raw),file_sha256:digest};assert.deepEqual(JSON.parse(receiptRaw),expected);assert.equal(JSON.parse(receiptRaw).provenance_verified,false);
  return {status,receiptRaw};
 }
 const previous=await verify(a2,"2","SYNTHETIC: тестовые строки","внутренние агрегаты");await p.locator("#track").selectOption("5");
 await p.locator("#file").setInputFiles({name:"synthetic-other.csv",mimeType:"text/csv",buffer:Buffer.from(csv5)});await p.locator("#save:enabled").waitFor();
 assert.deepEqual(JSON.parse(await exported(p,"#save")),a5);assert.equal(await p.locator("#verify-status").innerText(),previous.status);assert.equal(await exported(p,"#verify-save"),previous.receiptRaw); // separate selector cannot relabel independent receipt
 // Actual printable current nomination remains separate from the verified JSON.
 await p.emulateMedia({media:"print"});assert.equal(await p.locator(".verification-panel").isVisible(),false);assert.equal(await p.locator("#result").isVisible(),true);
 const pdf=await p.pdf({format:"A4"});const extracted=spawnSync("pdftotext",["-layout","-","-"],{input:pdf,encoding:"utf8"});assert.equal(extracted.status,0,extracted.stderr||String(extracted.error||""));
 assert.match(extracted.stdout,/№\s*5/);assert.doesNotMatch(extracted.stdout,/Свойства загруженного JSON|SYNTHETIC_2|SYNTHETIC_5|SYNTHETIC-INTERNAL-FIXTURE/);await p.emulateMedia({media:"screen"});
 // A synthetically generated test-only record declares REAL; the UI must not
 // assert real observations or approval on that declaration.
 const declared=core.report("2",core.template("2")+"TEST_DECLARED,1,5,3,5,,,REAL\n","REAL");await verify(declared,"2","REAL: заявленные наблюдения, происхождение не подтверждено","внутренние агрегаты");
 const selections=Object.fromEntries(core.readinessItems.map(row=>[row[0],"NOT_PROVIDED"]));const draft=core.prepareDraft(a5,"2","1",selections);assert.equal(draft.submission_ready,false);await verify(draft,"5","SYNTHETIC: тестовые строки","внутренний черновик отчёта");
 // Invalid file and explicit clear remove status identity, digest and export.
 await p.locator("#verify-file").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from([0xff,0xff])});await p.waitForFunction(()=>document.getElementById("verify-status").textContent!=="Локальная сверка структуры…");assert.equal(await p.locator("#verify-save").isDisabled(),true);assert.equal(await p.locator("#verify-digest").innerText(),"");assert.doesNotMatch(await p.locator("#verify-status").innerText(),/Свойства загруженного JSON/);
 await verify(a2,"2","SYNTHETIC: тестовые строки","внутренние агрегаты");await p.locator("#verify-clear").click();assert.equal(await p.locator("#verify-status").innerText(),"Нет проверенного файла.");assert.equal(await p.locator("#verify-digest").innerText(),"");assert.equal(await p.locator("#verify-save").isDisabled(),true);assert.deepEqual(JSON.parse(await exported(p,"#save")),a5);
 await p.evaluate(()=>document.documentElement.style.fontSize="200%");await verify(a2,"2","SYNTHETIC: тестовые строки","внутренние агрегаты");const geo=await p.locator("#verify-status").evaluate(e=>({width:innerWidth,scroll:document.documentElement.scrollWidth,statusClient:e.clientWidth,statusScroll:e.scrollWidth}));assert.equal(geo.scroll,geo.width);assert.ok(geo.statusScroll<=geo.statusClient+1);
 assert.deepEqual(errors,[]);assert.deepEqual(outgoing,[]);console.log("PASS receipt identity: independent nomination selector, synthetic and declared REAL/AGGREGATE/DRAFT, exact receipt/export/digest, invalid/clear, actual A4 current nomination only, 320px root200 reflow and no external/JS.");await c.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
