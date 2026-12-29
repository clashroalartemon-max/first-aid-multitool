"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
async function go(p,id){await p.goto(base+"/scenarios.html?case="+id);await p.locator("#scn-choices [data-choice]").first().waitFor();}
async function finish(p,id,correct){const a=bank.find(x=>x.id===id),i=a.scenes[a.start].choices.findIndex(x=>x.correct===correct);assert.ok(i>=0);await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);}
(async()=>{
 const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try {
  const ctx=await browser.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});
  const a=await ctx.newPage(),b=await ctx.newPage();
  await a.goto(base+"/progress.html");await a.locator("#pp-consent-toggle").check();
  await a.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  await go(b,"s031");await finish(b,"s031",false);await go(b,"s032");await finish(b,"s032",false);
  const root=a.locator("#pp-adaptive-root");
  const miss=id=>root.locator('[data-adaptive-focus="mistake-'+id+'"]');
  await miss("s031").waitFor();await miss("s032").waitFor();
  assert.deepEqual(await a.evaluate(()=>PP_ADAPTIVE.mistakes().map(x=>x.id).sort()),["s031","s032"]);
  await miss("s031").click();assert.equal(new URL(a.url()).searchParams.get("case"),"s031");
  await a.locator("#scn-choices [data-choice]").first().waitFor();await finish(a,"s031",true);
  await a.goto(base+"/progress.html");await miss("s032").waitFor();assert.equal(await miss("s031").count(),0);
  assert.equal(await a.evaluate(()=>PP_ADAPTIVE.snapshot().length),3);
  await root.getByRole("heading",{name:"История практики"}).waitFor();
  // A second tab contributes a newer attempt; the exact old focused link must
  // not silently move to the newest history item.
  const first=root.locator('[data-adaptive-focus^="history-scenario-"]').first();
  const focusKey=await first.getAttribute("data-adaptive-focus"),href=await first.getAttribute("href");
  await first.focus();
  await go(b,"s033");await finish(b,"s033",true);
  await a.waitForFunction(()=>PP_ADAPTIVE.snapshot().length===4);
  assert.equal(await a.evaluate(()=>document.activeElement.getAttribute("data-adaptive-focus")),focusKey);
  assert.equal(await a.evaluate(()=>document.activeElement.getAttribute("href")),href);
  // Open "topics without data", then a different tab updates; expansion remains.
  const unmeasured=root.locator('details[data-adaptive-details="unmeasured"]');
  await unmeasured.locator("summary").click();assert.equal(await unmeasured.getAttribute("open"),"");
  await go(b,"s034");await finish(b,"s034",true);
  await a.waitForFunction(()=>PP_ADAPTIVE.snapshot().length===5);
  assert.equal(await unmeasured.getAttribute("open"),"");
  assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await a.evaluate(()=>localStorage.setItem("pp-lang","en"));await a.reload();
  await root.getByRole("heading",{name:"Practice history"}).waitFor();
  assert.equal(await root.getByRole("link",{name:/^Retry this scenario.*s032/}).count(),1);
  assert.equal(await root.locator('[data-adaptive-focus="mistake-s032"]').innerText(),"Retry this scenario");
  await a.evaluate(()=>localStorage.setItem("pp-lang","zh"));await a.reload();
  await root.getByRole("heading",{name:"练习历史"}).waitFor();
  assert.ok(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
  console.log("Adaptive history browser PASS: two actual wrong cases with shared node, exact retry, correction only of that case, actual repeated attempts, focus/expansion retained after other-tab update, RU/EN/ZH and 320px.");
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
