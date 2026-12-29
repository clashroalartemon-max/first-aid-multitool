"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items,DAY=86400000;
const ids=["s031","s032","s033","s034","s035","s036","s037","s038"];
const attempts=ids.map((id,i)=>{const a=bank.find(x=>x.id===id);return {kind:"scenario",id,title:a.title,topic:a.topic,level:1,correct:0,total:1,elapsedSeconds:5,at:Date.now()+DAY+i,attemptId:"ax-fixture-"+i,decisions:[{sceneId:"start",correct:false,elapsedSeconds:5}]};});
async function ax(cdp,selector){
 const {root}=await cdp.send("DOM.getDocument");
 const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:root.nodeId,selector});assert.ok(nodeId,selector);
 const {nodes}=await cdp.send("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:true});
 const n=nodes[0];return {role:n.role?.value,name:n.name?.value,description:n.description?.value,ignored:n.ignored,properties:Object.fromEntries((n.properties||[]).map(p=>[p.name,p.value?.value]))};
}
async function waitStatus(p,pattern){await p.waitForFunction(pattern=>new RegExp(pattern).test(document.getElementById("pp-learning-status").textContent),pattern);}
async function waitPlan(p,pattern){await p.waitForFunction(pattern=>new RegExp(pattern).test(document.getElementById("pp-learning-plan-status").textContent),pattern);}
async function stale(p,key="pp-progress-v1"){await p.evaluate(async key=>{for(let i=0;i<5;i++)window.dispatchEvent(new StorageEvent("storage",{key,newValue:"stale-payload",storageArea:localStorage,url:location.href}));await new Promise(resolve=>setTimeout(resolve,50));},key);}
async function actualCase(p,id){
 await p.goto(base+"/scenarios.html?case="+id);
 const x=bank.find(a=>a.id===id),i=x.scenes[x.start].choices.findIndex(c=>c.correct);
 await p.locator("#scn-choices [data-choice]").first().waitFor();
 await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});
  const p=await ctx.newPage(),q=await ctx.newPage();
  await p.goto(base+"/progress.html");const cdp=await ctx.newCDPSession(p);await cdp.send("Accessibility.enable");
  await waitStatus(p,"Сохранение выключено");
  let checkbox=await ax(cdp,"#pp-consent-toggle");
  assert.equal(checkbox.role,"checkbox");assert.equal(checkbox.name,"Сохранять прогресс на этом устройстве");assert.equal(checkbox.properties.checked,"false");assert.match(checkbox.description,/Данные остаются в этом браузере/);
  const region=await ax(cdp,"#pp-learning-status");
  assert.equal(region.role,"status");assert.equal(region.properties.live,"polite");assert.equal(region.properties.atomic,true);
  const planRegion=await ax(cdp,"#pp-learning-plan-status");assert.equal(planRegion.role,"status");assert.equal(planRegion.properties.live,"polite");assert.equal(planRegion.properties.atomic,true);
  const adaptiveRoot=await ax(cdp,"#pp-adaptive-root");assert.notEqual(adaptiveRoot.properties.live,"polite");
  await p.locator("#pp-consent-toggle").focus();await p.keyboard.press("Space");
  await waitStatus(p,"Сохранение включено");checkbox=await ax(cdp,"#pp-consent-toggle");assert.equal(checkbox.properties.checked,"true");
  // Isolated synthetic old records to exercise warnings and collapsed errors.
  await p.evaluate(({attempts})=>{localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-progress-generation-v1","ax");localStorage.setItem("pp-progress-v1",JSON.stringify({generation:"ax",reviews:{"test-02-algoritm.json":{pct:100,at:Date.now()+86400000}}}));localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify({version:1,generation:"ax",attempts}));},{attempts});
  await p.reload();await waitStatus(p,"Проверьте часы устройства");await waitPlan(p,"попыток: 8");
  for(const sel of ["#pp-progress-root [role=status]","#pp-adaptive-root [role=status]"]){
   const a=await ax(cdp,sel);assert.equal(a.role,"status");assert.notEqual(a.properties.live,"polite");
  }
  assert.equal((await p.locator("#pp-learning-status").innerText()).match(/Проверьте часы устройства/g).length,1);
  await p.evaluate(()=>{const region=document.getElementById("pp-learning-status"),plan=document.getElementById("pp-learning-plan-status");window.__liveRef=region;window.__planRef=plan;window.__liveMutations=0;window.__planMutations=0;window.__liveObserver=new MutationObserver(rs=>window.__liveMutations+=rs.length);window.__liveObserver.observe(region,{childList:true,characterData:true,subtree:true});window.__planObserver=new MutationObserver(rs=>window.__planMutations+=rs.length);window.__planObserver.observe(plan,{childList:true,characterData:true,subtree:true});});
  await stale(p);
  assert.deepEqual(await p.evaluate(()=>({same:window.__liveRef===document.getElementById("pp-learning-status")&&window.__planRef===document.getElementById("pp-learning-plan-status"),changes:window.__liveMutations,planChanges:window.__planMutations})),{same:true,changes:0,planChanges:0});
  const visibleMistake=await ax(cdp,'[data-adaptive-focus="mistake-s038"]'),visibleSecond=await ax(cdp,'[data-adaptive-focus="mistake-s037"]');
  assert.equal(visibleMistake.role,"link");assert.match(visibleMistake.name,/Пройти эту ситуацию снова.*s038/);assert.match(visibleSecond.name,/s037/);assert.notEqual(visibleMistake.name,visibleSecond.name);
  const plan=await ax(cdp,'[data-adaptive-focus^="plan-"]');assert.match(plan.name,/Открыть ситуации по теме.*Кровотечения/);
  const hist=await ax(cdp,'[data-adaptive-focus^="history-scenario-s038-"]');assert.match(hist.name,/Пройти заново.*s038/);
  const summarySel='summary[data-adaptive-focus="mistakes-details"]',summary=p.locator(summarySel);
  let disclosure=await ax(cdp,summarySel);assert.equal(disclosure.role,"DisclosureTriangle");assert.equal(disclosure.properties.expanded,false);
  assert.equal((await ax(cdp,'[data-adaptive-focus="mistake-s031"]')).ignored,true);
  await summary.focus();await p.keyboard.press("Enter");disclosure=await ax(cdp,summarySel);assert.equal(disclosure.properties.expanded,true);
  await p.keyboard.press("Tab");assert.ok(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus").startsWith("mistake-")));
  assert.equal((await ax(cdp,'[data-adaptive-focus="mistake-s031"]')).ignored,false);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Scope 200% content scaling to the two owned dashboards at width 640.
  // CSS zoom on the whole document does not change responsive media queries
  // like genuine browser zoom, so is not a physical global zoom assertion.
  await p.setViewportSize({width:640,height:800});
  await p.evaluate(()=>["pp-progress-root","pp-adaptive-root"].forEach(id=>document.getElementById(id).style.zoom="2"));
  assert.ok(await p.evaluate(()=>["pp-progress-root","pp-adaptive-root"].every(id=>{const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1;})));
  await p.evaluate(()=>["pp-progress-root","pp-adaptive-root"].forEach(id=>document.getElementById(id).style.zoom=""));
  await p.setViewportSize({width:320,height:800});
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Actual new result in another tab produces one meaningful stable update.
  const planLink=p.locator('[data-adaptive-focus^="plan-"]').first(),planKey=await planLink.getAttribute("data-adaptive-focus"),href=await planLink.getAttribute("href");
  await planLink.focus();await p.evaluate(()=>{window.__liveMutations=0;window.__planMutations=0;});
  await actualCase(q,"s039");await waitPlan(p,"попыток: 9");
  await p.waitForFunction(()=>PP_ADAPTIVE.snapshot().length===9);
  assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),planKey);
  assert.deepEqual(await p.evaluate(()=>[window.__liveMutations,window.__planMutations]),[0,1],"new attempt announces plan only, not unchanged clock warning");
  await stale(p);assert.deepEqual(await p.evaluate(()=>[window.__liveMutations,window.__planMutations]),[0,1]);
  // The same topic can receive a different recommended level after a new
  // result; Enter must use the newly rendered destination, not stale href.
  const updatedHref=await p.evaluate(()=>document.activeElement.getAttribute("href"));
  assert.equal(new URL(updatedHref,base+"/").searchParams.get("topic"),new URL(href,base+"/").searchParams.get("topic"));
  await p.keyboard.press("Enter");await p.locator("#scn-list [data-open]").first().waitFor();
  assert.equal(new URL(p.url()).search,new URL(updatedHref,base+"/").search);
  const topic=new URL(updatedHref,base+"/").searchParams.get("topic");assert.ok(topic);assert.equal(await p.locator('[data-topic="'+topic+'"]').getAttribute("aria-pressed"),"true");
  // Verify another filter can be operated by keyboard and remains selected.
  const other=p.locator('[data-topic="safety"]');await other.focus();await p.keyboard.press("Enter");
  assert.equal(await other.getAttribute("aria-pressed"),"true");
  // Catalog focus is owned by the scenario module, not these dashboards.
  // Record the actual focus outcome without hiding the known catalog issue.
  console.log("Scenario catalog keyboard filter safety selected; current focus:",await p.evaluate(()=>document.activeElement.getAttribute("data-topic")));
  await p.goto(base+"/progress.html");await waitPlan(p,"попыток: 9");
  // Clipboard fallback returns false; keyboard focus and truthful error.
  await p.evaluate(()=>{Object.defineProperty(navigator,"clipboard",{value:undefined,configurable:true});document.execCommand=()=>false;});
  let copiedDialog="";p.once("dialog",d=>{copiedDialog=d.message();return d.accept();});
  await p.locator('[data-adaptive-action="copy"]').focus();await p.keyboard.press("Enter");
  assert.match(copiedDialog,/Не удалось скопировать/);assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-action")),"copy");
  // Storage failure status is visible, but only shared stable live region announces.
  await p.evaluate(()=>{localStorage.setItem("pp-adaptive-learning-v1","{broken");window.dispatchEvent(new StorageEvent("storage",{key:"pp-adaptive-learning-v1",storageArea:localStorage,url:location.href}));});
  await waitStatus(p,"Не удалось прочитать или записать учебный журнал");
  let error=await ax(cdp,"#pp-adaptive-root [role=status]");assert.equal(error.role,"status");assert.notEqual(error.properties.live,"polite");
  const retry=await ax(cdp,'[data-adaptive-action="reload"]');assert.equal(retry.role,"button");assert.equal(retry.name,"Проверить ещё раз");
  await p.evaluate(()=>{const r=document.getElementById("pp-learning-status");window.__errorChanges=0;new MutationObserver(rs=>window.__errorChanges+=rs.length).observe(r,{childList:true,characterData:true,subtree:true});});
  await stale(p,"pp-adaptive-learning-v1");assert.equal(await p.evaluate(()=>window.__errorChanges),0);
  await p.locator('[data-adaptive-action="reload"]').focus();await p.keyboard.press("Enter");assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("data-adaptive-action")),"reload");
  // A confirmed opt-out through the native keyboard checkbox changes once.
  p.once("dialog",d=>d.accept());await p.locator("#pp-consent-toggle").focus();await p.keyboard.press("Space");
  await waitStatus(p,"Сохранение выключено");checkbox=await ax(cdp,"#pp-consent-toggle");assert.equal(checkbox.properties.checked,"false");
  assert.deepEqual(await p.evaluate(()=>["pp-progress-consent","pp-progress-v1","pp-progress-generation-v1","pp-adaptive-learning-v1"].map(k=>localStorage.getItem(k))),[null,null,null,null]);
  for(const [lang,name,description,status] of [["en","Save progress on this device",/Data stays in this browser/,"Saving is off"],["zh","在此设备上保存进度",/数据仅保存在此浏览器/,"保存已关闭"]]){
   await p.evaluate(l=>localStorage.setItem("pp-lang",l),lang);await p.reload();
   await p.getByRole("checkbox",{name}).waitFor();await waitStatus(p,status);
   const c=await ax(cdp,"#pp-consent-toggle");assert.equal(c.name,name);assert.match(c.description,description);assert.equal(c.properties.checked,"false");
  }
  await ctx.close();
  console.log("Chromium AX/DOM: RU/EN/ZH consent name+description+state, two independent persistent polite regions, repeated identical/stale event zero live mutations, actual new cross-tab result one plan mutation, zero warning mutations, clock/error warnings readable, contextual names, disclosure AX expanded by real keys, adaptive filter-link focus, truthful copy failure and focus, 320px full page and scoped 200% content scale PASS.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
