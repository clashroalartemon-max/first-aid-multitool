"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const baseline=process.env.MEASURE_BASELINE==="1", evidence=[];
async function intro(browser,width,options={}){
 const mobile=width<=1020, c=await browser.newContext({viewport:{width,height:mobile?760:900},isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",reducedMotion:options.reduce?"reduce":"no-preference"});
 const p=await c.newPage(),errors=[],foreign=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(!r.url().startsWith(base+"/"))foreign.push(r.url())});
 await p.addInitScript(({off,hold,lang})=>{localStorage.setItem("pp-splash","1");localStorage.setItem("pp-lang",lang);if(off)localStorage.setItem("pp-motion","0");
  // Deliberately delayed timer execution represents a busy device. Native
  // keyboard/touch input is not mocked; a key must never wait for the fade.
  if(hold){const native=window.setTimeout.bind(window);window.setTimeout=function(fn,ms,...a){const intro=typeof fn==="function"&&((fn.name==="leave"&&ms===2400)||(fn.name==="finish"&&ms===340));return native(fn,intro?8000:ms,...a)}}
 },{off:!!options.off,hold:!!options.hold,lang:options.lang||"ru"});
 try{await p.goto(base+"/index.html",{waitUntil:"domcontentloaded"});await p.waitForFunction(()=>window.PP_SETTINGS&&!!document.querySelector(".atlas-group summary[aria-expanded]"));return {p,c,errors,foreign}}catch(e){await c.close();throw e}
}
const state=p=>p.evaluate(()=>{const active=document.activeElement,s=document.querySelector(".pp-splash"),bg=getComputedStyle(document.documentElement,"::before"),r=active.getBoundingClientRect();return {focus:active.className,href:active.getAttribute("href"),pending:document.documentElement.classList.contains("pp-splash-pending"),leaving:document.documentElement.classList.contains("pp-splash-leaving"),splash:!!s,opacity:s?getComputedStyle(s).opacity:null,backdrop: bg.content!="none"?{opacity:bg.opacity,background:bg.backgroundColor,z:bg.zIndex}:null,focusVisible:active.matches(":focus-visible"),hit:active.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}});
async function keyboard(browser,width,lang,key){const {p,c,errors,foreign}=await intro(browser,width,{hold:true,lang});try{
 await p.locator(".pp-splash").waitFor({state:"attached"});
 if(key==="Tab"){await p.keyboard.press("Tab");let first=await state(p);assert.ok(first.focus.includes("skip-link"));assert.equal(first.focusVisible,true);await p.keyboard.press("Enter");await p.keyboard.press("Tab");}
 else await p.keyboard.press(key);
 let result=await state(p);evidence.push({width,lang,key,...result});
 if(!baseline){assert.equal(result.splash,false,"key dismisses decorative layer before native focus/action");assert.equal(result.pending,false);assert.equal(result.leaving,false);assert.equal(result.backdrop,null)}
 if(key==="Tab"){assert.equal(result.href,"scenarios.html","skip-link native Enter then Tab reaches training action");assert.equal(result.focusVisible,true);assert.equal(result.hit,true);}
 assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
 }finally{await c.close()}}
async function pointer(browser,width){const {p,c,errors,foreign}=await intro(browser,width,{hold:true});try{
 const splash=p.locator(".pp-splash");await splash.waitFor({state:"attached"});
 // The backdrop is still present in the immediate post-click frame and has
 // a real opacity transition, rather than borrowing keyboard's shortcut.
 if(width<=1020)await splash.tap({position:{x:width/2,y:380}});else await splash.click({position:{x:width/2,y:450}});
 let result=await state(p);evidence.push({width,pointer:true,...result});assert.equal(result.leaving,true);assert.equal(result.splash,true);assert.ok(await splash.evaluate(e=>getComputedStyle(e).transitionProperty.includes("opacity")));await p.locator(".pp-splash").waitFor({state:"detached",timeout:12000});assert.equal(await p.locator("html.pp-splash-pending,html.pp-splash-leaving").count(),0);assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);
 }finally{await c.close()}}
async function automatic(browser){const {p,c,errors,foreign}=await intro(browser,390);try{
 const splash=p.locator(".pp-splash");await splash.waitFor({state:"detached",timeout:5000});assert.equal(await p.locator("html.pp-splash-pending,html.pp-splash-leaving").count(),0);assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);evidence.push({automatic:true,...await state(p)})
 }finally{await c.close()}}
async function motionOff(browser,width,reduce){const {p,c,errors,foreign}=await intro(browser,width,{off:!reduce,reduce});try{assert.equal(await p.locator(".pp-splash,html.pp-splash-pending,html.pp-splash-leaving").count(),0);await p.keyboard.press("Tab");assert.ok(await p.locator(".skip-link").evaluate(e=>e===document.activeElement));assert.deepEqual(errors,[]);assert.deepEqual(foreign,[]);evidence.push({width,reduce,off:!reduce,...await state(p)})}finally{await c.close()}}
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});try{
 for(const width of [1365,390,320]){for(const lang of ["ru","en","zh"])await keyboard(b,width,lang,"Tab");await keyboard(b,width,"ru","Escape");}
 for(const width of [1365,390]){await pointer(b,width);await motionOff(b,width,false);await motionOff(b,width,true)}
 await automatic(b);
 console.log(JSON.stringify({version:(await (await fetch(base+"/release.json")).json()).payload.version,baseline,evidence},null,2));
}finally{await b.close()}})().catch(e=>{console.error(e);console.log(JSON.stringify(evidence,null,2));process.exitCode=1});
