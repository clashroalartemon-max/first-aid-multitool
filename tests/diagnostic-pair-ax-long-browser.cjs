"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright"),{build}=require("../js/diagnostic-pair-core.js");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),strict=process.env.PAIR_AX_BASELINE!=="1";
function bank(lang){const folder=path.join(__dirname,"..",lang==="ru"?"":lang,"tests");return JSON.parse(fs.readFileSync(path.join(folder,"index.json"))).tests.flatMap(t=>JSON.parse(fs.readFileSync(path.join(folder,t.file))).questions.map((q,i)=>({...q,file:t.file,topic:t.topic||t.topics[i]})));}
async function ax(cdp,selector){const {root}=await cdp.send("DOM.getDocument");const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:root.nodeId,selector});assert.ok(nodeId,selector);const {nodes}=await cdp.send("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:true});const n=nodes[0];return {role:n.role?.value,name:n.name?.value,description:n.description?.value,ignored:n.ignored,properties:Object.fromEntries((n.properties||[]).map(p=>[p.name,p.value?.value]))};}
async function saved(p){return p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1"),localStorage.getItem("pp-progress-generation-v1"),localStorage.getItem("pp-progress-consent")]);}
async function enter(p,id){await p.locator(id).focus();await p.keyboard.press("Enter");}
async function answer(p){if(await p.locator("#q-input").count())await p.locator("#q-input").fill("TEST");else await p.locator(".q-opt input").first().check();await enter(p,"#q-next");}
async function finish(p,form,lookup){for(const item of form){await p.locator("#question").waitFor();assert.equal(await p.locator("#question").innerText(),lookup.get(item.key).text);await answer(p);}await p.locator(".result-head").waitFor();assert.equal(await p.locator(".review-item").count(),12);await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 for(const lang of ["ru","en","zh"]){
  const ctx=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce",viewport:{width:320,height:800}}),p=await ctx.newPage();
  await p.goto(base+"/progress.html");await p.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);
  if(lang==="ru"){await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");}
  await p.goto(base+"/tests.html");await p.locator("#pair-build").waitFor();
  const cdp=await ctx.newCDPSession(p);await cdp.send("Accessibility.enable");
  const region=await ax(cdp,"#paired-diagnostic"),legend=await ax(cdp,"#paired-diagnostic fieldset"),count=await ax(cdp,"#pair-count"),level=await ax(cdp,"#pair-level"),seed=await ax(cdp,"#pair-seed"),status=await ax(cdp,"#pair-status");
  assert.equal(region.role,"region");assert.ok(region.name);assert.equal(legend.role,"group");assert.ok(legend.name);assert.equal(count.role,"combobox");assert.ok(count.name);assert.equal(level.role,"combobox");assert.ok(level.name);assert.equal(seed.role,"spinbutton");assert.ok(seed.name);assert.equal(status.role,"status");assert.equal(status.properties.live,"polite");
  const first=await ax(cdp,'[data-pair-topic][value="1"]');assert.equal(first.role,"checkbox");assert.ok(first.name);assert.equal(first.properties.checked,"false");
  const initial=await saved(p);await p.locator("#pair-count").selectOption("12");for(let i=1;i<=12;i++){const c=p.locator('[data-pair-topic][value="'+i+'"]');await c.focus();await p.keyboard.press("Space");}
  await p.evaluate(()=>{window.mutations=0;new MutationObserver(rs=>window.mutations+=rs.length).observe(document.getElementById("pair-status"),{childList:true,characterData:true,subtree:true});});
  await p.locator("#pair-seed").focus();await p.keyboard.type("4294967295");await p.waitForTimeout(80);
  const mutationCount=await p.evaluate(()=>window.mutations);
  console.log(lang+" seed input status mutation count="+mutationCount+" AX seed description="+JSON.stringify((await ax(cdp,"#pair-seed")).description));
  if(strict){assert.ok(mutationCount<=1,"identical live message must not repeat on every seed digit");assert.ok(!(await ax(cdp,"#pair-seed")).description,"numeric seed must not use volatile live status as description");}
  await enter(p,"#pair-build");await p.locator("#pair-start-A").waitFor();
  const ready=await ax(cdp,"#pair-start-A"),summary=await ax(cdp,"#pair-output summary");assert.equal(ready.role,"button");assert.ok(ready.name);assert.equal(summary.properties.expanded,false);
  await p.locator("#pair-output summary").focus();await p.keyboard.press("Enter");assert.equal((await ax(cdp,"#pair-output summary")).properties.expanded,true);
  assert.equal(await p.locator("#pair-output code").count(),24);
  const layout=await p.evaluate(()=>({w:innerWidth,scroll:document.documentElement.scrollWidth,section:document.getElementById("paired-diagnostic").scrollWidth,client:document.getElementById("paired-diagnostic").clientWidth}));
  assert.ok(layout.scroll<=layout.w+1&&layout.section<=layout.client+1,JSON.stringify(layout));
  await p.setViewportSize({width:640,height:800});await p.waitForTimeout(150);
  await p.evaluate(()=>document.getElementById("paired-diagnostic").style.setProperty("zoom","2","important"));
  await p.waitForFunction(()=>getComputedStyle(document.getElementById("paired-diagnostic")).zoom==="2");
  const zoom=await p.evaluate(()=>{const e=document.getElementById("paired-diagnostic");return {width:e.clientWidth,scroll:e.scrollWidth,right:e.getBoundingClientRect().right,max:innerWidth,zoom:getComputedStyle(e).zoom};});
  console.log(lang+" scoped 200% layout "+JSON.stringify(zoom));
  if(strict)assert.ok(zoom.zoom==="2"&&zoom.scroll<=zoom.width+1&&zoom.right<=zoom.max+1,"actual scoped 200% overflow");
  await p.evaluate(()=>document.getElementById("paired-diagnostic").style.zoom="");await p.setViewportSize({width:320,height:800});
  assert.deepEqual(await saved(p),initial);
  if(strict){
   const rows=bank(lang),lookup=new Map(rows.map(q=>[q.file+"::"+q.id,q])),pair=build(rows,{count:12,topics:Array.from({length:12},(_,i)=>i+1),seed:4294967295});
   assert.ok(pair.ok);assert.deepEqual(await p.locator("#pair-output code").allTextContents(),pair.formA.concat(pair.formB).map(x=>x.key));
   await p.evaluate(()=>{window.events=[];document.addEventListener("pp:test-complete",e=>window.events.push(e.detail));});
   await enter(p,"#pair-start-A");assert.deepEqual(await saved(p),initial);await finish(p,pair.formA,lookup);const a=await saved(p);
   await enter(p,"#r-close");await enter(p,"#pair-start-B");await finish(p,pair.formB,lookup);const z=await saved(p);
   const e=await p.evaluate(()=>window.events);assert.equal(e.length,2);assert.equal(e[0].total,12);assert.equal(e[1].total,12);assert.deepEqual(e[0].topicResults.map(x=>[x.id,x.total]),e[1].topicResults.map(x=>[x.id,x.total]));
   if(lang==="ru"){assert.equal(JSON.parse(z[1]).attempts.length,2);assert.equal(JSON.parse(a[0]).xp,JSON.parse(z[0]).xp);}else assert.deepEqual(z,initial);
   await enter(p,"#r-close");assert.equal(await p.evaluate(()=>document.activeElement.id),"pair-start-B");
  }
  await ctx.close();
 }
 console.log("Pair long-scope AX/320/200% isolated browser audit "+(strict?"PASS (actual A/B 12 each, consent and exact scoring contract).":"BASELINE measured."));
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
