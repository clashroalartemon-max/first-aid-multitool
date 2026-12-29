"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
require("../js/scenario-routes.js");const bank=PP_ROUTES.expand(require("../scenarios/bank.json"),"ru").items;
const key="pp-progress-v1",adaptive="pp-adaptive-learning-v1";
const selected=bank.filter(x=>!["s031","s032","s033"].includes(x.id)).slice(0,120),t=Date.now()-600000;
const attempts=selected.map((a,i)=>({kind:"scenario",id:a.id,title:i===0?"<img src=x onerror=window.__injected=1> "+("Длинный中文🙂").repeat(20)+"\ud800":a.title,topic:a.topic,level:1,correct:0,total:1,elapsedSeconds:10,at:t+i,attemptId:"stress-"+i,decisions:[{sceneId:"start",correct:false,elapsedSeconds:10}]}));
const history=Array.from({length:60},(_,i)=>({t:t+1000-i,type:"scenario",title:i===0?"W".repeat(160):"Synthetic XP fixture "+i,xp:3}));
const completed=Object.fromEntries(bank.filter(x=>!["s031","s032","s033"].includes(x.id)).map(x=>[x.id,t]));
const core={generation:"stress",xp:1500,scn:{done:Object.keys(completed).length,perfect:100,chains:10,completed},history,ach:{},tests:{},reviews:{}};
async function open(p,id){await p.goto(base+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();}
async function finish(p,id,correct=true){const a=bank.find(x=>x.id===id),i=a.scenes[a.start].choices.findIndex(x=>x.correct===correct);await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
async function read(p){return p.evaluate(([k,a])=>({core:JSON.parse(localStorage.getItem(k)),adaptive:JSON.parse(localStorage.getItem(a))}),[key,adaptive]);}
async function seed(p,data,progressRaw=JSON.stringify(core)){
 await p.goto(base+"/progress.html");
 await p.evaluate(({data,progressRaw})=>{localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-progress-generation-v1","stress");localStorage.setItem("pp-progress-v1",progressRaw);localStorage.setItem("pp-adaptive-learning-v1",data);},{data,progressRaw});
 await p.reload();await p.locator("#pp-consent-toggle").waitFor();
}
async function tabUntil(p,selector,max){
 for(let n=1;n<=max;n++){await p.keyboard.press("Tab");if(await p.evaluate(s=>document.activeElement.matches(s),selector))return n;}
 throw Error("Keyboard target not reached: "+selector);
}
async function focusVisible(p){return p.evaluate(()=>{const r=document.activeElement.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1;});}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});
  const p=await ctx.newPage(),q=await ctx.newPage();
  await seed(p,JSON.stringify({version:1,generation:"stress",attempts}));
  const root=p.locator("#pp-adaptive-root");
  assert.equal(await p.evaluate(()=>PP_ADAPTIVE.snapshot().length),120);
  assert.equal(await root.locator('[data-adaptive-focus^="history-scenario-"]').count(),120);
  assert.equal(await root.locator('[data-adaptive-focus^="mistake-"]').count(),120);
  assert.equal(await root.locator('[data-adaptive-focus^="mistake-"]:visible').count(),5);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.ok(await p.evaluate(()=>{const row=document.querySelector(".pp-hist li");return row.scrollWidth<=row.clientWidth+1;}),"long textual XP title wraps");
  assert.equal(await p.evaluate(()=>window.__injected),undefined);
  if(process.env.MEASURE_ADAPTIVE_RENDER==="1"){
   const cdp=await ctx.newCDPSession(p);await cdp.send("Emulation.setCPUThrottlingRate",{rate:4});
   const timing=await p.evaluate(()=>{
    const times=[];for(let i=0;i<7;i++){const start=performance.now();PP_ADAPTIVE.render();document.querySelector("#pp-adaptive-root").getBoundingClientRect();times.push(Math.round(performance.now()-start));}
    return times;
   });
   await cdp.send("Emulation.setCPUThrottlingRate",{rate:1});
   console.log("120-case 320px CPU4x render+layout ms:",JSON.stringify(timing));
  }
  // Actual keyboard path to the core review link and a live other-tab update.
  await tabUntil(p,'#pp-progress-root [data-progress-focus="diagnostic"]',100);
  await open(q,"s031");await finish(q,"s031");
  await p.waitForFunction(()=>PP_ADAPTIVE.snapshot().some(x=>x.id==="s031"));
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("data-progress-focus")),"diagnostic");
  assert.ok(await focusVisible(p));
  // Actual keyboard path from the diagnostic link to the scrollable table.
  const tableTabs=await tabUntil(p,'[data-adaptive-focus="topic-results"]',100);
  await open(q,"s032");await finish(q,"s032");
  await p.waitForFunction(()=>PP_ADAPTIVE.snapshot().some(x=>x.id==="s032"));
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),"topic-results");
  assert.ok(await p.evaluate(()=>{const r=document.activeElement.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight;}));
  const saved=await read(p);
  assert.equal(saved.adaptive.attempts.length,120);assert.equal(saved.adaptive.attempts[0].attemptId,"stress-2");
  assert.equal(saved.adaptive.attempts.at(-1).id,"s032");assert.equal(saved.core.history.length,60);assert.equal(saved.core.history[0].xp,3);
  assert.equal(saved.core.scn.done,499);assert.equal(saved.core.xp,1506);
  // Open all mistakes by real keyboard commands; close before moving to archive.
  await tabUntil(p,'[data-adaptive-focus="mistakes-details"]',10);
  await p.keyboard.press("Enter");
  assert.equal(await root.locator('[data-adaptive-focus^="mistake-"]:visible').count(),118);
  await p.keyboard.press("Tab");
  assert.ok(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus").startsWith("mistake-")));
  await p.keyboard.press("Shift+Tab");await p.keyboard.press("Enter");
  assert.equal(await root.locator('[data-adaptive-focus^="mistake-"]:visible').count(),5);
  await root.locator(".pp-table-wrap").focus(); // setup; subsequent traversal uses real keys
  const archiveTabs=await tabUntil(p,'[data-adaptive-focus="history-details"]',20);
  await p.keyboard.press("Enter");assert.equal(await root.locator('details[data-adaptive-details="history"]').getAttribute("open"),"");
  await p.keyboard.press("Tab");
  assert.ok(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus").startsWith("history-scenario-")));
  const oldest=root.locator('details[data-adaptive-details="history"] a').last();
  await oldest.focus();await oldest.scrollIntoViewIfNeeded();
  const oldFocus=await oldest.getAttribute("data-adaptive-focus");
  await open(q,"s033");await finish(q,"s033");
  await p.waitForFunction(()=>PP_ADAPTIVE.snapshot().some(x=>x.id==="s033"));
  assert.notEqual(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),oldFocus);
  assert.ok(await p.evaluate(()=>document.activeElement.matches('details[data-adaptive-details="history"] li:last-child a')));
  assert.ok(await focusVisible(p),"evicted record focus moves to visible neighbouring oldest record");
  const full=await read(p);assert.equal(full.adaptive.attempts.length,120);assert.equal(full.adaptive.attempts[0].attemptId,"stress-3");
  assert.equal(full.core.history.length,60);assert.equal(full.core.scn.done,500);assert.equal(Object.keys(full.core.scn.completed).length,500);assert.equal(full.core.xp,1509);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log("Capacity 120/60 and 500 scenario IDs: exact normal eviction, XP, safe long UTF-16 title; focus core/table retained, all mistakes accessible, archive reachable in "+archiveTabs+" real Tab strokes, evicted focus visible. Diagnostic→table "+tableTabs+" Tab strokes.");
  await ctx.close();
  // A corrupt decision within a valid JSON record must not be silently erased.
  const c2=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),r=await c2.newPage();
  const bad=[{...attempts[0],decisions:[{sceneId:"start",correct:"false",elapsedSeconds:5}]}];
  const raw=JSON.stringify({version:1,generation:"stress",attempts:bad});
  await seed(r,raw);
  assert.equal(await r.evaluate(()=>PP_ADAPTIVE.snapshot().length),0);
  const retry=r.locator('[data-adaptive-action="reload"]');await retry.waitFor();
  await retry.focus();await r.keyboard.press("Enter");assert.equal(await r.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),"reload");
  await open(r,"s033");await finish(r,"s033");
  assert.equal(await r.evaluate(k=>localStorage.getItem(k),adaptive),raw);
  await r.goto(base+"/progress.html");await retry.waitFor();
  // Explicit fixture recovery: a real legacy record with optional decision field absent.
  const legacy={...attempts[0]};delete legacy.decisions;delete legacy.attemptId;
  const repaired=JSON.stringify({version:1,generation:"stress",attempts:[legacy]});
  await r.evaluate(([k,v])=>localStorage.setItem(k,v),[adaptive,repaired]);
  await retry.focus();await r.keyboard.press("Enter");
  await r.waitForFunction(()=>PP_ADAPTIVE.snapshot().length===1);
  assert.equal(await r.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),"heading");
  assert.ok(await focusVisible(r));
  await open(r,"s032");await finish(r,"s032");assert.equal((await read(r)).adaptive.attempts.length,2);
  await c2.close();
  const c3=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),z=await c3.newPage();
  const malformed='{"version":1,"attempts": [\ud800',malformedCore='{"xp":\ud800';
  await seed(z,malformed,malformedCore);await open(z,"s033");await finish(z,"s033");
  assert.deepEqual(await z.evaluate(([k,a])=>[localStorage.getItem(k),localStorage.getItem(a)],[key,adaptive]),[malformedCore,malformed]);
  await c3.close();
  const c4=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),o=await c4.newPage();
  const excessive=JSON.stringify({version:1,generation:"stress",attempts:[...attempts,{...attempts[0],attemptId:"excessive"}]});
  await seed(o,excessive);await o.locator('[data-adaptive-action="reload"]').waitFor();
  await open(o,"s033");await finish(o,"s033");assert.equal(await o.evaluate(k=>localStorage.getItem(k),adaptive),excessive);
  await c4.close();
  console.log("Malformed persisted decision, invalid JSON/lone surrogate and overcapacity 121 raw preserved across real completions; legacy omitted details recover via keyboard Retry.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
