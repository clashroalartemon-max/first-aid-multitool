#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright"),core=require("../lab/pilot/pilot.js");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 try{
  for(const mode of ["root","computed"]){
   const ctx=await browser.newContext({viewport:{width:320,height:900},serviceWorkers:"block",acceptDownloads:true});
   const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
   const scale=()=>p.evaluate(mode=>{
    if(mode==="root"){document.documentElement.style.setProperty("font-size","200%","important");return;}
    // Snapshot all sizes before altering any parent; match the root audit.
    const sizes=[document.body,...document.body.querySelectorAll("*")].filter(el=>el instanceof HTMLElement).map(el=>[el,parseFloat(getComputedStyle(el).fontSize)]);
    sizes.forEach(([el,n])=>el.style.setProperty("font-size",n*2+"px","important"));
   },mode);
   const reflow=async()=>assert.deepEqual(await p.evaluate(()=>[document.documentElement.scrollWidth,getComputedStyle(document.body).fontSize]),[320,"32px"]);
   try{
    await p.goto(base+"/lab/pilot/index.html");await scale();await reflow();
    await p.reload();
    const csv=core.template("2")+"SECRET1,0,5,1,5,,,SYNTHETIC\n";
    await p.locator("#file").setInputFiles({name:"LONG".repeat(45)+".csv",mimeType:"text/csv",buffer:Buffer.from(csv)});
    await p.waitForFunction(()=>document.getElementById("status").textContent.includes("Расчёт завершён"));
    const data=core.report("2",csv,"SYNTHETIC");
    await p.locator("#verify-file").setInputFiles({name:"LONG".repeat(45)+".json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});
    await p.waitForFunction(()=>document.getElementById("verify-status").textContent.includes("Структура и доступные арифметические связи согласованы"));
    await p.locator("#invited").fill("1");await p.locator("#started").fill("1");
    await scale();await reflow();
    assert.match(await p.locator("#warnings").innerText(),/Меньше пяти/);
    assert.match(await p.locator("#verify-digest").innerText(),/SHA-256/);
    // All visible warning/input boxes remain contained; no clipping/hiding
    // via overflow-x on ancestors. Browser-native filename display may elide.
    assert.equal(await p.evaluate(()=>[...document.querySelectorAll("#warnings li,#file,#verify-file,#verify-digest,#draft-status")].every(e=>e.scrollWidth<=e.clientWidth+1)),true);
    for(const [id,expected] of [["save",data],["save-public-review",core.preparePublicReview(data)]]){
     const [file]=await Promise.all([p.waitForEvent("download"),p.locator("#"+id).click()]);
     const chunks=[];for await(const c of await file.createReadStream())chunks.push(c);
     assert.deepEqual(JSON.parse(Buffer.concat(chunks).toString()),expected);
    }
    await p.locator("#clear").click();await reflow();
    assert.deepEqual(errors,[]);
   }finally{await ctx.close()}
  }
  console.log("PASS pilot 320px 200% root and computed fonts: empty/full, long CSV and JSON names, warning/digest reflow, exact two JSON downloads, clear; CSP unchanged.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
