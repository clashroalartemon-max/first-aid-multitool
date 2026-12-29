"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),{execFileSync}=require("node:child_process");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const text=async p=>execFileSync("pdftotext",["-raw","-","-"],{input:await p.pdf({format:"A4",printBackground:true}),encoding:"utf8"});
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const route of ["index.html","workflow.html"]){const p=await b.newPage({viewport:{width:320,height:820},serviceWorkers:"block"}),errors=[];
 p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/lab/planqa/"+route);
 const marker=route==="index.html"?"QA-ORGANIZER-PRIVATE":"QA-WORKFLOW-PRIVATE";
 if(route==="index.html"){
  await p.fill("#ed-phrase",marker);await p.fill("#ed-a","QA-SYNTH-A");await p.fill("#ed-b","QA-SYNTH-B");
  await p.locator("#editor-create button").click();await p.locator("#editor-list").getByText(new RegExp(marker)).waitFor();
 }else await p.fill("#actual",marker);
 assert.equal(await p.locator("#include-local-print").isChecked(),false);
 let pdf=await text(p);assert(!pdf.includes(marker),route+" private text appears without opt-in");
 assert.match(pdf,/Локальные записи скрыты/);
 await p.locator("#include-local-print").check();pdf=await text(p);assert(pdf.includes(marker),route+" explicitly selected content missing");
 await p.locator("#include-local-print").uncheck();pdf=await text(p);assert(!pdf.includes(marker));
 if(route==="index.html")assert.ok(await p.locator("#editor-list").getByText(new RegExp(marker)).isVisible());
 else assert.equal(await p.locator("#actual").inputValue(),marker);
 assert.deepEqual(errors,[]);await p.close();console.log("PASS",route,"real A4 print excludes private markers by default; explicit opt-in reversible; local data preserved");
 }
 const p=await b.newPage();await p.goto(base+"/lab/planqa/print-learner.html");assert.match(await text(p),/Тетрадь участника/);assert.match(await text(p),/EX-01/);await p.close();
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
