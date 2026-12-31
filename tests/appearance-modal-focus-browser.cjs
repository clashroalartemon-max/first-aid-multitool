"use strict";
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
 try {
  for(const lang of ["ru","en","zh"])for(const width of [320,390,1365]){
   const context=await browser.newContext({viewport:{width,height:844},colorScheme:"light",reducedMotion:"reduce",serviceWorkers:"block"});
   await context.addInitScript(l=>{if(!localStorage.getItem("pp-lang"))localStorage.setItem("pp-lang",l);localStorage.setItem("pp-splash","0");},lang);
   await context.route(/^https?:\/\//,r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
   const p=await context.newPage();p.setDefaultTimeout(15000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.goto(base+"/index.html",{waitUntil:"networkidle"});
   await p.waitForFunction(l=>document.documentElement.lang===l,lang);
   assert.equal(await p.locator("html").getAttribute("lang"),lang);
   const trigger=p.locator("[data-style-btn]"),modal=p.locator(".pp-style-modal"),first=modal.locator(".pp-style-close"),last=modal.locator(".pp-style-done");
   const focused=locator=>locator.evaluate(el=>document.activeElement===el);
   const within=()=>modal.evaluate(el=>el.contains(document.activeElement));
   async function open(){await trigger.focus();await p.keyboard.press("Enter");await modal.waitFor({state:"visible"});assert.ok(await focused(first));}
   await open();
   await p.keyboard.press("Shift+Tab");assert.ok(await focused(last),"reverse wrap to Done");
   await p.keyboard.press("Tab");assert.ok(await focused(first),"forward wrap to Close");
   const gallery=modal.locator('a.pp-scenes-link');
   assert.equal(await gallery.getAttribute("href"),"intro/index.html");
   assert.equal(await gallery.innerText(),{ru:"Выбрать заставку",en:"Choose opening animation",zh:"选择开场动画"}[lang]);
   const count=await modal.locator('a[href],button:not(:disabled),input:not(:disabled)').count();
   // All forward and backward reachable controls stay inside (no hidden or disabled stop).
   const visited=new Set();
   for(let i=0;i<count;i++){await p.keyboard.press("Tab");assert.ok(await within());assert.ok(await p.evaluate(()=>!document.activeElement.matches(":disabled")));visited.add(await p.evaluate(()=>Array.from(document.querySelector(".pp-style-modal").querySelectorAll("a[href],button,input")).indexOf(document.activeElement)));}
   assert.equal(visited.size,count);assert.ok(await focused(first));
   for(let i=0;i<count;i++){await p.keyboard.press("Shift+Tab");assert.ok(await within());}assert.ok(await focused(first));
   await p.locator("a.skip-link").focus();assert.ok(await within(),"programmatic background focus rejected");
   await modal.locator('[data-style-mode="dark"]').click();await modal.locator('[data-style-option="forest"]').click();
   assert.equal(await p.locator("html").getAttribute("data-theme"),"dark");assert.equal(await p.locator("html").getAttribute("data-style"),"forest");
   const color=modal.locator('#pp-accent-input');await color.evaluate(el=>{el.value="#335577";el.dispatchEvent(new Event("change",{bubbles:true}));});
   assert.equal(await modal.locator('[data-accent-reset]').isEnabled(),true);
   await modal.locator('[data-accent-reset]').click();assert.equal(await modal.locator('[data-accent-reset]').isDisabled(),true);
   await p.keyboard.press("Tab");assert.ok(await within(),"focus remains after current reset becomes disabled");
   await p.keyboard.press("Escape");assert.equal(await modal.isVisible(),false);assert.ok(await focused(trigger));
   await p.locator("a.skip-link").focus();assert.ok(await focused(p.locator("a.skip-link")),"outside modal ordinary focus works");
   await p.goto(base+"/reference.html",{waitUntil:"networkidle"});
   assert.equal(await p.locator("html").getAttribute("data-theme"),"dark");assert.equal(await p.locator("html").getAttribute("data-style"),"forest");
   await open();await last.click();assert.equal(await modal.isVisible(),false);assert.ok(await focused(trigger));
   await open();await first.click();assert.equal(await modal.isVisible(),false);assert.ok(await focused(trigger));
   await open();await modal.locator('[data-style-reset]').click();assert.equal(await p.locator("html").getAttribute("data-theme"),"light");assert.equal(await p.locator("html").getAttribute("data-style"),"classic");
   await p.keyboard.press("Escape");assert.ok(await focused(trigger));
   assert.deepEqual(errors,[]);
   await context.close();console.log("PASS",lang,width,"both wraps, all controls, background guard, disabled reset, Escape/Done/Close restore, persist/reset");
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
