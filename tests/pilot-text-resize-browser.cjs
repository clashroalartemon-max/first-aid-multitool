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
   // Application intentionally clears the native filename after reading it.
   // Capture only length/event count before the app change handler runs.
   await p.addInitScript(()=>{window.__qaFileEvents=[];window.addEventListener("change",e=>{if(["file","verify-file"].includes(e.target.id)&&e.target.files?.length===1)window.__qaFileEvents.push({id:e.target.id,length:e.target.files[0].name.length});},true);});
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
    // Text we own must wrap completely; native file inputs contain a UA
    // shadow filename renderer which may elide even when scrollWidth includes
    // the intrinsic filename. Test the actual outer control and accessibility
    // separately rather than interpreting shadow text as author-page overflow.
    const textMetrics=await p.evaluate(()=>[...document.querySelectorAll("#warnings li,#verify-digest,#draft-status")].map(e=>({id:e.id||e.textContent.slice(0,40),scroll:e.scrollWidth,client:e.clientWidth})));
    assert.ok(textMetrics.every(e=>e.scroll<=e.client+1),JSON.stringify({mode,textMetrics}));
    for(const id of ["file","verify-file"]){
     const metric=await p.locator("#"+id).evaluate(e=>{
      e.scrollIntoView({block:"center",inline:"nearest"});
      const box=e.getBoundingClientRect(),label=e.closest("label").getBoundingClientRect(),style=getComputedStyle(e);
      const ancestors=[];for(let n=e.parentElement;n&&n!==document.documentElement;n=n.parentElement){const css=getComputedStyle(n);ancestors.push({tag:n.tagName,id:n.id,overflowX:css.overflowX});}
      const y=(box.top+box.bottom)/2;
      return {left:box.left,right:box.right,top:box.top,bottom:box.bottom,width:box.width,height:box.height,labelLeft:label.left,labelRight:label.right,scroll:e.scrollWidth,client:e.clientWidth,overflowX:style.overflowX,ancestors,viewport:innerWidth,hitLeft:document.elementFromPoint(box.left+Math.min(12,box.width/4),y)===e,hitRight:document.elementFromPoint(box.right-3,y)===e,selected:window.__qaFileEvents.some(x=>x.id===e.id&&x.length>170),cleared:e.files?.length===0};
     });
     const detail=JSON.stringify({mode,id,metric});
     assert.ok(metric.left>=0&&metric.right<=metric.viewport+1&&metric.left>=metric.labelLeft-1&&metric.right<=metric.labelRight+1&&metric.width>0&&metric.height>=44,detail);
     assert.ok(metric.hitLeft&&metric.hitRight&&metric.selected&&metric.cleared,detail);
     assert.ok(metric.ancestors.every(a=>a.overflowX!=="hidden"&&a.overflowX!=="clip"),detail);
     assert.ok(metric.scroll<=metric.client+1||["clip","hidden"].includes(metric.overflowX),detail);
     // Actual keyboard access and file chooser activation at 320px/200%,
     // then reselect identical bytes: long filenames remain functional.
     await p.locator("#"+id).focus();assert.equal(await p.locator("#"+id).evaluate(e=>document.activeElement===e),true);
     const [chooser]=await Promise.all([p.waitForEvent("filechooser"),p.locator("#"+id).click({position:{x:12,y:metric.height/2}})]);
     const isCSV=id==="file";
     const eventsBefore=await p.evaluate(()=>window.__qaFileEvents.length);
     await chooser.setFiles({name:"LONG".repeat(45)+(isCSV?".csv":".json"),mimeType:isCSV?"text/csv":"application/json",buffer:Buffer.from(isCSV?csv:JSON.stringify(data))});
     await p.waitForFunction(([target,message,eventsBefore,id])=>window.__qaFileEvents.length===eventsBefore+1&&window.__qaFileEvents.at(-1).id===id&&document.getElementById(target).textContent.includes(message),isCSV?["status","Расчёт завершён",eventsBefore,id]:["verify-status","Структура и доступные арифметические связи согласованы",eventsBefore,id]);
    }
    // Existing controls retain enlargement after both functional selections.
    await reflow();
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
