"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const marker="SYNTHETIC-DELETED-FEEDBACK-ONLY";
const specs=[
 {name:"survey",input:"#fb-survey-comment",preview:"#fb-survey-preview",out:"#fb-survey-out",status:"#fb-survey-status",copy:"#fb-survey-copy",other:["#fb-survey-mail","#fb-survey-save"],submit:"#fb-survey-form button[type=submit]"},
 {name:"error",input:"#fb-contact",preview:"#fb-error-preview",out:"#fb-error-preview",status:"#fb-error-status",copy:"#fb-error-copy",other:["#fb-error-open"],submit:"#fb-error-form button[type=submit]"},
 {name:"suggest",input:"#fb-suggest-contact",preview:"#fb-suggest-preview",out:"#fb-suggest-preview",status:"#fb-suggest-status",copy:"#fb-suggest-copy",other:["#fb-suggest-open"],submit:"#fb-suggest-form button[type=submit]"},
];
const text=(p,s)=>p.locator(s.out).evaluate(e=>e.tagName==="TEXTAREA"?e.value:e.textContent);
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:["--no-sandbox"]});try{
 for(const lang of ["ru","en","zh"]){
  const c=await browser.newContext({serviceWorkers:"block",acceptDownloads:true,permissions:["clipboard-read","clipboard-write"]});
  await c.addInitScript(lang=>localStorage.setItem("pp-lang",lang),lang);
  const p=await c.newPage(),error=[],outgoing=[];p.on("pageerror",e=>error.push(e.message));p.on("request",r=>{if(!r.url().startsWith(base+"/")||r.method()!=="GET")outgoing.push(r.url())});
  assert.ok((await p.goto(base+"/feedback.html"))?.ok());await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
  for(const name of ["sv-use","sv-clear","sv-help"])await p.locator(`input[name="${name}"][value="3"]`).check();
  await p.locator("#fb-what").fill("Synthetic example for an error report only");await p.locator("#fb-suggest-text").fill("Synthetic example for a suggestion only");
  for(const s of specs){
   // Prepare a draft with a synthetic marker, then edit its source. Existing
   // export/copy controls and stale preview must become inaccessible immediately.
   await p.locator(s.input).fill(marker);await p.locator(s.submit).click();assert.ok((await text(p,s)).includes(marker));
   await p.locator(s.input).fill("");
   if(s.name==="survey")await p.locator('input[name="sv-use"][value="5"]').check();
   assert.equal(await p.locator(s.preview).isVisible(),false);assert.equal(await text(p,s),"");
   for(const selector of [s.copy,...s.other]){assert.equal(await p.locator(selector).isVisible(),false);assert.equal(await p.locator(selector).evaluate(el=>el.onclick===null),true)}
   const recheck=await p.locator(s.status).innerText();assert.ok(recheck.trim());
   await p.locator(s.submit).click();const current=await text(p,s);assert.doesNotMatch(current,new RegExp(marker));
   if(s.name==="survey"){
    const [download]=await Promise.all([p.waitForEvent("download"),p.locator("#fb-survey-save").click()]);assert.equal(fs.readFileSync(await download.path(),"utf8"),current);
    assert.match(current.split("\n").find(line=>line.startsWith("1.")),/5\D*5/);
   }
   await p.locator(s.copy).click();await p.waitForFunction(expected=>navigator.clipboard.readText().then(x=>x===expected),current);
   // Hold clipboard request, then edit. A delayed rejection must not invoke
   // fallback with stale data or relabel after a new draft was prepared.
   await p.evaluate(()=>{window.__fbOrig=navigator.clipboard.writeText.bind(navigator.clipboard);window.__fbExec=document.execCommand.bind(document);window.__fbFallback=0;document.execCommand=function(name,...args){if(name==='copy')window.__fbFallback++;return window.__fbExec(name,...args)};navigator.clipboard.writeText=()=>new Promise((resolve,reject)=>{window.__fbResolve=resolve;window.__fbReject=reject})});
   await p.locator(s.input).fill(marker);await p.locator(s.submit).click();await p.locator(s.copy).click();await p.waitForFunction(()=>typeof window.__fbReject==="function");
   await p.locator(s.input).fill("");await p.locator(s.submit).click();const latest=await text(p,s),ready=await p.locator(s.status).innerText();
   await p.evaluate(()=>window.__fbReject(new Error("synthetic deferred clipboard failure")));await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));
   assert.equal(await p.evaluate(()=>window.__fbFallback),0);assert.equal(await p.locator(s.status).innerText(),ready);assert.equal(await text(p,s),latest);
   // Delayed success after an edit cannot show a copied status for the removed
   // draft. The already-requested write is not cancellable by this application.
   await p.locator(s.copy).click();await p.locator(s.input).fill(marker);const invalid=await p.locator(s.status).innerText();await p.evaluate(()=>window.__fbResolve());await p.evaluate(()=>new Promise(r=>setTimeout(r,0)));
   assert.equal(await p.locator(s.status).innerText(),invalid);assert.equal(await text(p,s),"");assert.equal(await p.locator(s.preview).isVisible(),false);
   await p.evaluate(()=>{navigator.clipboard.writeText=window.__fbOrig;document.execCommand=window.__fbExec});await p.locator(s.input).fill("");
  }
  assert.deepEqual(error,[]);assert.deepEqual(outgoing,[]);assert.ok(new URL(p.url()).pathname.endsWith("/feedback.html"));console.log(`PASS ${lang}: survey removed comment and rating draft invalidated; current native TXT/clipboard exact; all 3 draft types late resolve/reject status safe, no stale fallback, no requests.`);await c.close();
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
