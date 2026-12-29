"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const routes=["index.html","workflow.html","print-catalog.html","print-learner.html","print-teacher.html"];
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const route of routes){const p=await b.newPage({viewport:{width:320,height:820},serviceWorkers:"block",reducedMotion:"reduce"}),errors=[];
 p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/lab/planqa/"+route);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);
 const result=await p.evaluate(()=>{const list=[document.body,...document.body.querySelectorAll("*")].filter(e=>e instanceof HTMLElement);const vals=list.map(e=>parseFloat(getComputedStyle(e).fontSize));list.forEach((e,i)=>{if(Number.isFinite(vals[i]))e.style.fontSize=(vals[i]*2)+"px"});return{width:document.documentElement.scrollWidth,viewport:innerWidth,font:parseFloat(getComputedStyle(document.body).fontSize),height:document.documentElement.scrollHeight}});
 assert.equal(result.font,32);assert.equal(result.width,320,route+" text clips or overflows");assert.equal(await p.locator("h1").count(),1);assert.ok(await p.locator("h1").isVisible());
 const first=p.locator("a").first();await first.focus();assert.equal(await first.evaluate(e=>document.activeElement===e),true);await p.keyboard.press("Tab");
 assert.deepEqual(errors,[]);console.log("PASS",route,"320px and 200% computed text reflow",result);await p.close();
 } }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
