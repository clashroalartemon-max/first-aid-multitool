"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),bank=require("../scenarios/bank.json").items,key="pp-study-reference-route-v1";
const locales={ru:require("../scenarios/bank.json"),en:require("../en/scenarios/bank.json"),zh:require("../zh/scenarios/bank.json")};
async function stored(p){return p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1"),localStorage.getItem("pp-progress-generation-v1"),localStorage.getItem("pp-progress-consent")]);}
async function enter(p,id){await p.locator(id).focus();await p.keyboard.press("Enter");}
async function complete(p,id){await p.locator("#scn-choices [data-choice]").first().waitFor();const q=bank.find(x=>x.id===id);await p.locator('[data-choice="'+q.scenes[q.start].choices.findIndex(c=>c.correct)+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const lang of ["ru","en","zh"]){
  const c=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"}),p=await c.newPage();
  await p.goto(base+"/progress.html");await p.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);
  if(lang==="ru"){
   await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
   // Actual preexisting reference route in the originating tab, not an invented storage record.
   await p.goto(base+"/scenarios.html?case=s031");await p.locator("#scn-choices [data-choice]").first().waitFor();
   const ref=p.waitForEvent("popup");await enter(p,"#scn-study-link");const tab=await ref;await tab.close();
   await p.waitForFunction(key=>!!sessionStorage.getItem(key),key);
  }
  await p.goto(base+"/tests.html");await p.locator("#pair-scn-load").waitFor();
  const original=await stored(p),route=await p.evaluate(key=>sessionStorage.getItem(key),key);
  // An unrelated sentinel proves the entire session namespace is not
  // cloned; the scenario player deliberately clears its own route key.
  await p.evaluate(()=>sessionStorage.setItem("qa-pair-session-sentinel","synthetic-not-in-popup"));
  if(lang==="ru"){assert.ok(route);assert.equal(JSON.parse(route).id,"s031");}else assert.equal(route,null);
  // Build ordinary A/B quiz preview first; it must remain after scenario tabs.
  await p.locator("#pair-count").selectOption("8");await p.locator("#pair-seed").fill("42");
  for(const n of [1,2,3,4])await p.locator('[data-pair-topic][value="'+n+'"]').check();
  await enter(p,"#pair-build");await p.locator("#pair-start-A").waitFor();const keys=await p.locator("#pair-output code").allTextContents();
  assert.equal(keys.length,16);assert.equal(await p.locator("#pair-scn-topic").count(),0);
  // Real network unavailable (without SW), explicit retry; normal quiz remains available.
  if(lang==="ru"){
   // A previously verified bank may still be readable offline. Abort the
   // catalogue request itself so the retry path is observed even when a
   // signed copy is already in the HTTP cache.
   const pattern="**/scenarios/bank.json*";
   await p.route(pattern,r=>r.abort());await enter(p,"#pair-scn-load");await p.waitForFunction(()=>document.getElementById("pair-scn-status").textContent.includes("недоступен"));
   assert.equal(await p.locator("#pair-scn-topic").count(),0);assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-scn-load");
   assert.ok(await p.locator("#pair-start-A").isEnabled());assert.deepEqual(await stored(p),original);
   await p.unroute(pattern);
  }
  if(lang==="en"){
   // Strict localized catalogue failure must not silently fall back to RU.
   const pattern="**/en/scenarios/bank.json*";
   await p.route(pattern,r=>r.abort());await enter(p,"#pair-scn-load");await p.waitForFunction(()=>document.getElementById("pair-scn-status").textContent.includes("unavailable"));
   assert.equal(await p.locator("#pair-scn-topic").count(),0);assert.ok(await p.locator("#pair-start-A").isEnabled());await p.unroute(pattern);
   let allow,intercepted;const reached=new Promise(resolve=>intercepted=resolve),gate=new Promise(resolve=>allow=resolve);
   await p.route(pattern,async r=>{intercepted();await gate;await r.continue();});
   await enter(p,"#pair-scn-load");await reached;await p.locator("#pair-start-A").focus();allow();
   await p.locator("#pair-scn-topic").waitFor();assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-A");await p.unroute(pattern);
  }else{await enter(p,"#pair-scn-load");await p.locator("#pair-scn-topic").waitFor();assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-scn-topic");}
  assert.equal(await p.locator("#pair-scn-A").isEnabled(),false);
  await p.locator("#pair-scn-topic").selectOption("poison");await p.locator("#pair-scn-level").selectOption("1");
  assert.equal(await p.locator("#pair-scn-A").isEnabled(),false);assert.equal(await p.locator("#pair-scn-open-A").count(),0);
  assert.match(await p.locator("#pair-scn-status").innerText(),/1/);
  await p.locator("#pair-scn-topic").selectOption("bleed");
  assert.equal(await p.locator("#pair-scn-A option").count(),4);
  const titles=await p.locator("#pair-scn-A option").allTextContents();
  for(const id of ["s031","s034","s035"]){assert.ok(titles.includes(locales[lang].items.find(x=>x.id===id).title+" ("+id+")"));}
  await p.locator("#pair-scn-A").selectOption("s031");await p.locator("#pair-scn-B").selectOption("s031");assert.equal(await p.locator("#pair-scn-open-A").count(),0);
  await p.locator("#pair-scn-B").selectOption("s034");assert.equal(await p.locator("#pair-scn-open-A").getAttribute("href"),"scenarios.html?case=s031");
  assert.equal(await p.locator("#pair-scn-open-B").getAttribute("href"),"scenarios.html?case=s034");assert.equal(await p.locator("#pair-scn-open-A").getAttribute("rel"),"noopener");
  assert.deepEqual(await stored(p),original);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await p.setViewportSize({width:640,height:800});await p.waitForTimeout(150);
  await p.evaluate(()=>document.getElementById("paired-diagnostic").style.setProperty("zoom","2","important"));
  await p.waitForFunction(()=>getComputedStyle(document.getElementById("paired-diagnostic")).zoom==="2");
  assert.ok(await p.evaluate(()=>{const e=document.getElementById("paired-diagnostic");return e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1;}));
  await p.evaluate(()=>document.getElementById("paired-diagnostic").style.zoom="");await p.setViewportSize({width:320,height:800});
  for(const [name,id] of [["A","s031"],["B","s034"]]){
   const popup=p.waitForEvent("popup");await enter(p,"#pair-scn-open-"+name);const q=await popup;
   await q.locator("#scn-choices [data-choice]").first().waitFor();assert.equal(new URL(q.url()).searchParams.get("case"),id);
   assert.equal(await q.evaluate(()=>window.opener===null),true);assert.equal(await q.evaluate(key=>sessionStorage.getItem(key),key),null);assert.equal(await q.evaluate(()=>sessionStorage.getItem("qa-pair-session-sentinel")),null);
   assert.equal(await p.evaluate(key=>sessionStorage.getItem(key),key),route);assert.equal(await p.evaluate(()=>sessionStorage.getItem("qa-pair-session-sentinel")),"synthetic-not-in-popup");
   await q.evaluate(()=>{window.auditEvents=[];document.addEventListener("pp:scenario-complete",e=>window.auditEvents.push({id:e.detail.id,assigned:e.detail.assigned}));});
   await complete(q,id);await q.waitForFunction(()=>window.auditEvents.length===1);assert.deepEqual(await q.evaluate(()=>window.auditEvents),[{id,assigned:false}]);await q.close();
   assert.deepEqual(await p.locator("#pair-output code").allTextContents(),keys);assert.equal(await p.locator("#pair-scn-open-"+name).isVisible(),true);
  }
  const final=await stored(p);
  if(lang==="ru"){assert.equal(JSON.parse(final[0]).xp,6);assert.deepEqual(JSON.parse(final[1]).attempts.map(x=>x.id),["s031","s034"]);}else assert.deepEqual(final,original);
  await p.locator("#pair-scn-level").selectOption("2");assert.equal(await p.locator("#pair-scn-open-A").count(),0);assert.equal(await p.locator("#pair-scn-A").inputValue(),"");
  console.log(lang+": actual two base cases same declared group, insufficient/duplicate/invalidation, localized titles, new noopener tabs/session isolation, independent completion/consent, quiz keys retained, 320px and scoped actual zoom2 PASS.");
  await c.close();
 }
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
