"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright"),{build}=require("../js/diagnostic-pair-core.js");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
function bank(lang){const folder=path.join(__dirname,"..",lang==="ru"?"":lang,"tests");return JSON.parse(fs.readFileSync(path.join(folder,"index.json"))).tests.flatMap(t=>JSON.parse(fs.readFileSync(path.join(folder,t.file))).questions.map((q,i)=>({...q,file:t.file,topic:t.topic||t.topics[i]})));}
async function saved(p){return p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1"),localStorage.getItem("pp-progress-generation-v1"),localStorage.getItem("pp-progress-consent")]);}
async function enter(p,id){await p.locator(id).focus();await p.keyboard.press("Enter");}
async function topic(p,n,on){const c=p.locator('[data-pair-topic][value="'+n+'"]');await c.focus();if(await c.isChecked()!==on)await p.keyboard.press("Space");assert.equal(await c.isChecked(),on);}
async function answer(p){if(await p.locator("#q-input").count())await p.locator("#q-input").fill("TEST");else await p.locator(".q-opt input").first().check();await enter(p,"#q-next");}
async function finish(p,form,lookup){
 for(const item of form){const q=lookup.get(item.key);assert.ok(q);await p.locator("#question").waitFor();assert.equal(await p.locator("#question").innerText(),q.text);await answer(p);}
 await p.locator(".result-head").waitFor();assert.equal(await p.locator(".review-item").count(),form.length);
 await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  for(const lang of ["ru","en","zh"]){
   const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce",viewport:{width:320,height:800}}),p=await ctx.newPage();
   await p.goto(base+"/progress.html");await p.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);
   if(lang==="ru"){await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");}
   await p.goto(base+"/tests.html");await p.locator("#pair-build").waitFor();
   const initial=await saved(p);assert.equal(await p.locator("#pair-build").isEnabled(),false);
   // Explicitly insufficient scope; no hidden fallback to ordinary generation.
   await p.locator("#pair-count").selectOption("8");await p.locator("#pair-seed").fill("42");await topic(p,7,true);
   await enter(p,"#pair-build");assert.equal(await p.locator("#pair-start-A").count(),0);
   assert.match(await p.locator("#pair-status").innerText(),/2/);assert.deepEqual(await saved(p),initial);
   await topic(p,7,false);for(const n of [1,2,3,4])await topic(p,n,true);
   assert.equal(await p.locator("#pair-build").isEnabled(),true);
   await enter(p,"#pair-build");await p.locator("#pair-start-A").waitFor();
   const rows=bank(lang),lookup=new Map(rows.map(q=>[q.file+"::"+q.id,q])),expected=build(rows,{count:8,topics:[1,2,3,4],seed:42});
   assert.ok(expected.ok);
   await p.locator("#pair-output details summary").focus();await p.keyboard.press("Enter");
   const keys=await p.locator("#pair-output code").allTextContents();
   assert.deepEqual(keys,[...expected.formA,...expected.formB].map(x=>x.key));assert.equal(new Set(keys).size,16);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // Any changed setup invalidates, rather than retaining stale A/B.
   await p.locator("#pair-seed").fill("43");assert.equal(await p.locator("#pair-start-A").count(),0);await p.locator("#pair-seed").fill("42");await enter(p,"#pair-build");await p.locator("#pair-start-A").waitFor();
   await p.evaluate(()=>{window.events=[];document.addEventListener("pp:test-complete",e=>window.events.push(e.detail));});
   // Real open, partial answer and exit (no actual completion).
   await enter(p,"#pair-start-A");assert.equal(await p.locator("#question").innerText(),lookup.get(expected.formA[0].key).text);
   assert.deepEqual(await saved(p),initial);await answer(p);
   p.once("dialog",d=>d.accept());await enter(p,"#quit");await p.locator("#pair-start-A:visible").waitFor();
   assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-A");assert.deepEqual(await saved(p),initial);assert.equal(await p.evaluate(()=>events.length),0);
   await enter(p,"#pair-start-A");await finish(p,expected.formA,lookup);
   const afterA=await saved(p),firstEvent=await p.evaluate(()=>events[0]);
   assert.equal(firstEvent.total,8);assert.equal(firstEvent.file,"mixed.json");assert.ok(firstEvent.title.includes("A"));assert.equal(firstEvent.mix,undefined);
   if(lang==="ru"){assert.equal(JSON.parse(afterA[1]).attempts.length,1);}else assert.deepEqual(afterA,initial);
   await enter(p,"#r-close");assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-A");
   await enter(p,"#pair-start-B");await finish(p,expected.formB,lookup);
   const afterB=await saved(p),events=await p.evaluate(()=>window.events);
   assert.equal(events.length,2);assert.equal(events[1].total,8);assert.ok(events[1].title.includes("B"));
   assert.deepEqual(events[0].topicResults.map(x=>[x.id,x.total]),events[1].topicResults.map(x=>[x.id,x.total]));
   if(lang==="ru"){assert.equal(JSON.parse(afterB[1]).attempts.length,2);assert.equal(JSON.parse(afterA[0]).xp,JSON.parse(afterB[0]).xp,"standard mixed first-attempt XP once");}else assert.deepEqual(afterB,initial);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   // Real wrong-answer drill must not produce another scored completion.
   if(await p.locator("#retry").count()){
    const misses=await p.locator(".review-item.fail").count();assert.ok(misses>0);
    await enter(p,"#retry");
    for(let i=0;i<misses;i++){
     await p.locator("#question").waitFor();await answer(p);
     if(await p.locator(".q-opt input:disabled,#q-input:disabled").count())await enter(p,"#q-next");
    }
    await p.locator(".result-head").waitFor();assert.equal(await p.evaluate(()=>window.events.length),2);
    assert.deepEqual(await saved(p),afterB);
   }
   await enter(p,"#r-close");assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-B");
   await p.reload();await p.locator("#pair-build").waitFor();assert.equal(await p.locator("#pair-start-A").count(),0);
   await ctx.close();console.log(lang+": exact actual A/B 16 disjoint composite keys; explicit failure/invalidation, keyboard preview/start/partial exit/focus, ordinary consent semantics, 320px PASS.");
  }
  // Helper load failure is isolated: ordinary quiz builder stays usable.
  const c=await b.newContext({serviceWorkers:"block"}),p=await c.newPage();
  await p.route("**/js/diagnostic-pair-core.js*",r=>r.abort());await p.goto(base+"/tests.html");
  await p.locator("#paired-diagnostic [role=status]").waitFor();assert.equal(await p.locator("#pair-build").count(),0);
  await p.locator("#generate:enabled").waitFor();await enter(p,"#generate");await p.locator("#question").waitFor();
  console.log("Missing helper: ordinary quiz start works; pair UI error isolated PASS.");await c.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
