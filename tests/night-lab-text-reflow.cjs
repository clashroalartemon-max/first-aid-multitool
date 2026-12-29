"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const manifest=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../release.json"))).payload;
const routes=Object.keys(manifest.files).filter(x=>x.startsWith("lab/")&&x.endsWith(".html"));
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 assert.equal(routes.length,22,"Signed lab page inventory changed; review coverage explicitly");
 let failures=[];
 for(const route of routes){const p=await b.newPage({viewport:{width:320,height:850},serviceWorkers:"block",reducedMotion:"reduce"}),errors=[];
 p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/"+route,{waitUntil:"load"});
 // Synthetic text-only enlargement of actual computed sizes, not physical
 // screen-reader acceptance or pinch/browser zoom. Preserve document layout.
 const result=await p.evaluate(()=>{const normal=document.documentElement.scrollWidth;
 const targets=[document.body,...document.body.querySelectorAll("*")].filter(e=>e instanceof HTMLElement);
 const fonts=targets.map(e=>parseFloat(getComputedStyle(e).fontSize));targets.forEach((e,i)=>{if(Number.isFinite(fonts[i]))e.style.fontSize=(fonts[i]*2)+"px"});
 const enlarged=document.documentElement.scrollWidth;
 return{normal,enlarged,width:innerWidth,bodyFont:parseFloat(getComputedStyle(document.body).fontSize)}});
 console.log(JSON.stringify({route,...result,errors}));if(result.normal>321||result.enlarged>321||errors.length)failures.push({route,...result,errors});await p.close()}
 assert.deepEqual(failures,[],"Document overflow or JS errors in signed lab initial views");console.log("PASS 22/22 signed lab initial views: 320px, synthetic 200% computed text, no document overflow or page errors");
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
