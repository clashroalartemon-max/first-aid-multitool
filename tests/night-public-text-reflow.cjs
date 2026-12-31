"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const manifest=JSON.parse(fs.readFileSync(path.resolve(__dirname,"../release.json"))).payload;
const routes=Object.keys(manifest.files).filter(x=>/^[^/]+\.html$/.test(x));
const publicPages=routes.filter(x=>!/^bank-|^plan2-|^404\.html$/.test(x));
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 assert.equal(publicPages.length,21,"Public route inventory changed; audit coverage explicitly");
 let failures=[];for(const locale of ["ru","en","zh"]){
 const ctx=await b.newContext({viewport:{width:320,height:850},serviceWorkers:"block",reducedMotion:"reduce"});
 await ctx.addInitScript(lang=>{localStorage.setItem("pp-lang",lang)},locale);
 for(const route of publicPages){const p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto(base+"/"+route,{waitUntil:"load"});await p.waitForFunction(l=>document.documentElement.lang===l,locale);
 // Await normal asynchronous localization/resources, then make a synthetic
 // text-only enlargement of computed font sizes. This is not physical zoom.
 await p.waitForLoadState("networkidle");
 const result=await p.evaluate(()=>{const normal=document.documentElement.scrollWidth;
 const targets=[document.body,...document.body.querySelectorAll("*")].filter(e=>e instanceof HTMLElement);
 const fonts=targets.map(e=>parseFloat(getComputedStyle(e).fontSize));
 targets.forEach((e,i)=>{if(Number.isFinite(fonts[i]))e.style.fontSize=(fonts[i]*2)+"px"});
 return{normal,enlarged:document.documentElement.scrollWidth,width:innerWidth,lang:document.documentElement.lang}});
 console.log(JSON.stringify({locale,route,...result,errors}));
 if(result.normal>321||result.enlarged>321||errors.length)failures.push({locale,route,...result,errors});
 await p.close()}
 await ctx.close()}
 assert.deepEqual(failures,[],"Document overflow or script errors in public initial views");
 console.log("PASS 63/63 public initial views: 21 routes × 3 locales, 320px and synthetic 200% computed text");
 }finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
