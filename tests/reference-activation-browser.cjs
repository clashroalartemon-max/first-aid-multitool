"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items,adaptive="pp-adaptive-learning-v1";
async function context(b){const c=await b.newContext({serviceWorkers:"block",acceptDownloads:true,reducedMotion:"reduce"});await c.addInitScript(()=>{window.__referenceAuditEvents=[];document.addEventListener("pp:scenario-complete",e=>window.__referenceAuditEvents.push({id:e.detail.id,assigned:e.detail.assigned,referenceOpened:typeof e.detail.referenceOpened==="boolean"?e.detail.referenceOpened:null}));});return c;}
async function open(p,id){await p.goto(base+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();}
async function finish(p,id){const a=bank.find(x=>x.id===id),i=a.scenes[a.start].choices.findIndex(x=>x.correct);await p.locator('[data-choice="'+i+'"]').click();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
async function reference(p,keyboard=false){const link=p.locator("#scn-study-link");await link.waitFor();const notice=p.locator("#scn-study-privacy");await notice.waitFor();assert.match(await notice.innerText(),/отметка перехода по этой ссылке/);assert.match(await link.getAttribute("aria-describedby"),/scn-study-privacy/);const popup=p.waitForEvent("popup");if(keyboard){await link.focus();await p.keyboard.press("Enter");}else await link.click();const tab=await popup;await tab.waitForLoadState("domcontentloaded");assert.match(tab.url(),/reference\.html\?study=1/);await tab.close();}
async function persisted(p){return p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{"attempts":[]}').attempts,adaptive);}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const c=await context(b),p=await c.newPage();await p.goto(base+"/progress.html");assert.match(await p.locator("#pp-learning-privacy").innerText(),/отметка перехода по ссылке справочника/);await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  // A valid old record without reference metadata is not reclassified.
  await p.evaluate(()=>{const generation=localStorage.getItem("pp-progress-generation-v1");localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify({version:1,generation,attempts:[{kind:"scenario",id:"s030",title:"Synthetic old record",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,at:Date.now()-3600000,decisions:[]}]}));});
  await open(p,"s031");await reference(p,true);
  await p.locator("#scn-study-quote").fill("QA-PRIVATE-QUOTE-ONLY");
  const forget=p.getByRole("button",{name:"Удалить сохранённый путь"});await forget.waitFor();await forget.click();
  await finish(p,"s031");let a=await persisted(p);assert.equal(a.length,2);
  assert.ok(!Object.hasOwn(a[0],"referenceOpened"));assert.equal(a[1].referenceOpened,true);
  assert.deepEqual(await p.evaluate(()=>window.__referenceAuditEvents),[{id:"s031",assigned:false,referenceOpened:true}]);
  // Restart resets the marker. Closing/forgetting the reference in the
  // previous attempt could not erase the fact of the earlier activation.
  await p.locator("#scn-restart").click();await p.locator("#scn-choices [data-choice]").first().waitFor();await finish(p,"s031");
  a=await persisted(p);assert.equal(a.length,3);assert.equal(a[2].referenceOpened,false);
  assert.equal(await p.locator("#scn-study-link").isVisible(),false);
  // A synthetic activation of the now-hidden link cannot change a result.
  await p.evaluate(()=>document.getElementById("scn-study-link").click());
  assert.equal((await persisted(p))[2].referenceOpened,false);
  await p.locator("#scn-restart").click();await p.locator("#scn-choices [data-choice]").first().waitFor();await finish(p,"s031");
  a=await persisted(p);assert.equal(a.length,4);assert.equal(a[3].referenceOpened,false);
  const afterThree=await p.evaluate(()=>({xp:PP_PROGRESS.get().xp,summary:PP_ADAPTIVE.summary().find(x=>x.topic==="bleed")}));
  assert.equal(afterThree.xp,3);assert.equal(afterThree.summary.score,100);
  // A restored practice remains review-only even though the reference was used.
  await open(p,"s032");await reference(p);await p.reload();await p.locator("#scn-choices [data-choice]").first().waitFor();await finish(p,"s032");
  await p.getByText("Восстановленная тренировка предназначена только для разбора.",{exact:false}).first().waitFor();
  assert.equal((await persisted(p)).length,4);assert.equal(await p.evaluate(()=>window.__referenceAuditEvents.length),0);
  // Timed mode does not offer tracked reference UI, so the marker is unknown.
  await p.goto(base+"/scenarios.html");await p.locator("#scn-list [data-open]").first().waitFor();await p.locator("[data-timed]").click();
  await p.locator("#scn-q").fill(bank.find(x=>x.id==="s033").title);
  await p.locator('#scn-list [data-open="s033"]').first().click();await p.locator("#scn-choices [data-choice]").first().waitFor();assert.equal(await p.locator("#scn-study-link").isVisible(),false);assert.equal(await p.locator("#scn-study-privacy").isVisible(),false);
  await finish(p,"s033");a=await persisted(p);assert.equal(a.length,5);assert.equal(a[4].id,"s033");assert.ok(!Object.hasOwn(a[4],"referenceOpened"));
  // Reference accessed independently, not through the tracked button, is not
  // evidence of either link activation or absence of help.
  await open(p,"s034");const external=await c.newPage();await external.goto(base+"/reference.html");await external.close();await finish(p,"s034");
  a=await persisted(p);assert.equal(a.length,6);assert.equal(a[5].referenceOpened,false);
  await p.goto(base+"/progress.html");assert.match(await p.locator("#pp-adaptive-root").innerText(),/Переход по ссылке справочника: зарегистрирован/);
  const teacher=await p.evaluate(()=>PP_ADAPTIVE.teacherSummary());assert.match(teacher,/зарегистрирован — 1, не зарегистрирован — 3, нет данных — 2/);assert.match(teacher,/не подтверждает чтение или отсутствие помощи/);
  const dl=p.waitForEvent("download");await p.locator('[data-adaptive-action="json"]').click();const stream=await(await dl).createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
  const report=JSON.parse(Buffer.concat(chunks).toString("utf8"));assert.deepEqual(report.attempts.map(a=>a.referenceOpened),[undefined,true,false,false,undefined,false]);
  assert.match(report.referenceTrackingNote,/Не доказывает чтение или отсутствие помощи/);assert.ok(report.attempts.every(x=>!Object.hasOwn(x,"attemptId")&&!Object.hasOwn(x,"title")));
  assert.doesNotMatch(JSON.stringify(report),/QA-PRIVATE-QUOTE-ONLY|reference\.html/);
  assert.doesNotMatch(await p.evaluate(k=>localStorage.getItem(k),adaptive),/QA-PRIVATE-QUOTE-ONLY|reference\.html/);
  await c.close();
  const off=await context(b),q=await off.newPage();await open(q,"s031");await reference(q);await finish(q,"s031");
  assert.deepEqual(await q.evaluate(()=>window.__referenceAuditEvents),[{id:"s031",assigned:false,referenceOpened:true}]);
  assert.equal(await q.evaluate(k=>localStorage.getItem(k),adaptive),null);
  assert.equal(await q.evaluate(()=>localStorage.getItem("pp-progress-v1")),null);
  await off.close();
  console.log("Actual trusted keyboard reference activation, popup close/forget, restart, hidden after finish, restored-only, timed unknown, external access no inference, old unknown, no-consent no storage, report semantics and unchanged scores PASS.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
