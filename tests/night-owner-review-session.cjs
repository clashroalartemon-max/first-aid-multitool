"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const key="fa-owner-review-session-v1";
(async()=>{
 const browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
 try{
 const ctx=await browser.newContext({viewport:{width:320,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
 await ctx.addInitScript(()=>{window.__denyReview=false;const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(window.__denyReview&&this===sessionStorage&&k==="fa-owner-review-session-v1")throw new DOMException("fixture","QuotaExceededError");return set.call(this,k,v)}});
 const p=await ctx.newPage(),errors=[],external=[];p.on("pageerror",e=>errors.push(e.message));ctx.on("request",r=>{if(!r.url().startsWith(base)&&!r.url().startsWith("blob:")&&!r.url().startsWith("data:"))external.push(r.url())});
 const go=()=>p.goto(base+"/lab/acceptance/index.html");
 const count=()=>p.locator("article[data-state='pass']").count();
 const record=async(note)=>{
  const row=p.locator("#rows article").first();await row.locator("select").first().selectOption("pass");await row.locator('input[type=text]').fill(note);await row.getByRole("button",{name:"Записать",exact:true}).click()
 };
 await go();assert.match(await p.locator("#baseline-summary").innerText(),/V8.*План II \(120\).*76.*38.*6/);await p.locator("#plan").selectOption("all");assert.match(await p.locator("#baseline-summary").innerText(),/План-90 \(90\).*72.*1.*15.*2/);assert.match(await p.locator("#summary").innerText(),/Личные отметки владельца/);await p.locator("#plan").selectOption("II");assert.equal(await p.locator("#review-persist").isChecked(),false);await record("SYNTHETIC QA 1");assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),null);
 await p.locator("#review-persist").check();const bytes=await p.evaluate(k=>sessionStorage.getItem(k),key);assert.ok(bytes.includes("SYNTHETIC QA 1"));
 await p.reload();await p.locator("#review-restore-apply").waitFor();assert.equal(await count(),0,"no automatic restore");
 await p.locator("#review-restore-apply").click();assert.equal(await count(),1);assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),bytes);
 // Denied update keeps record in memory and removes stale persisted state.
 await p.evaluate(()=>window.__denyReview=true);await record("SYNTHETIC QA 2");assert.match(await p.locator("#review-storage-status").innerText(),/не удалось/);assert.equal(await p.locator("#review-persist").isChecked(),false);assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),null);assert.ok((await p.locator("#rows").innerText()).includes("SYNTHETIC QA 2"));
 await p.reload();assert.equal(await count(),0);
 // Invalid stored data is never overwritten or restored by merely enabling the switch.
 await p.evaluate(k=>sessionStorage.setItem(k,'{"corrupt":true}'),key);await p.reload();assert.equal(await p.locator("#review-restore-apply").isDisabled(),true);await p.locator("#review-persist").click();assert.equal(await p.locator("#review-persist").isChecked(),false);assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),'{"corrupt":true}');
 await p.locator("#review-restore-delete").click();assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),null);await record("SYNTHETIC QA 3");await p.locator("#review-persist").check();await p.locator("#review-persist").uncheck();assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),key),null);assert.equal(await count(),1);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);await ctx.close();console.log("PASS owner review: no consent, opt-in, reload preview, exact restore, quota rollback, corrupt preservation, delete/opt-out, 320px, no external requests");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
