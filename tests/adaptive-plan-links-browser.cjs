"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
const firstByTopic=Array.from(new Map(bank.slice().reverse().map(x=>[x.topic,x])).values());
async function seed(p,correct){
  await p.goto(base+"/progress.html");
  const at=Date.now()-1000;
  // Synthetic, isolated fixture; IDs/titles only from the existing catalog.
  const attempts=firstByTopic.map((a,i)=>({kind:"scenario",id:a.id,title:a.title,topic:a.topic,level:1,correct,total:1,elapsedSeconds:1,at:at-i,decisions:[]}));
  attempts.push({kind:"test",id:"mixed.json",title:"Synthetic quiz",topic:"general",level:0,correct,total:1,elapsedSeconds:1,at:at-100,decisions:[]});
  const reviews={};for(const file of ["builder-09.json","course.json","mixed.json"])reviews[file]={pct:100,at};
  await p.evaluate(({attempts,reviews})=>{
    localStorage.setItem("pp-progress-consent","1");localStorage.removeItem("pp-progress-generation-v1");
    localStorage.setItem("pp-progress-v1",JSON.stringify({reviews}));
    localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify({version:1,generation:null,attempts}));
  },{attempts,reviews});
  await p.reload();
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});
  const p=await ctx.newPage();
  await seed(p,0);
  const root=p.locator("#pp-adaptive-root"),due=root.locator('details[data-adaptive-details="due"]');
  await due.locator("summary").waitFor();
  assert.equal(await p.evaluate(()=>PP_ADAPTIVE.plan().due.length),11);
  assert.equal(await due.locator("summary").innerText(),"Ещё тем: 6");
  assert.equal(await root.locator('[data-adaptive-focus^="plan-"]').count(),11);
  await due.locator("summary").click();
  const link=due.locator("a").first(),href=await link.getAttribute("href");
  await link.click();await p.locator("#scn-list [data-open]").first().waitFor();
  assert.equal(new URL(p.url()).search,new URL(href,base+"/").search);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await seed(p,1);const later=root.locator('details[data-adaptive-details="later"]');
  await later.locator("summary").waitFor();
  assert.equal(await p.evaluate(()=>PP_ADAPTIVE.plan().later.length),11);
  assert.equal(await root.locator('[data-adaptive-focus^="plan-"]').count(),11);
  await later.locator("summary").click();assert.equal(await later.locator("a:visible").count(),6);
  const review=p.locator("#pp-progress-root"),legacy=review.locator('a[href="tests.html?set=14"]');
  await legacy.click();await p.locator("#q-next").waitFor();
  assert.equal(new URL(p.url()).searchParams.get("set"),"14");
  await p.goto(base+"/progress.html");
  await review.locator('a[href="tests.html?mix=ffff-0-32-0"]').click();
  await p.locator("#generate:enabled").waitFor();
  assert.equal(await p.locator("#amount").inputValue(),"32");
  assert.equal(await p.locator("#difficulty").inputValue(),"0");
  await p.goto(base+"/progress.html");await review.locator('a[href="tests.html"]').click();
  await p.locator("#generate:enabled").waitFor();
  assert.equal(new URL(p.url()).search,"");
  await p.goto(base+"/progress.html");
  await p.evaluate(()=>localStorage.setItem("pp-lang","en"));await p.reload();
  await root.getByRole("heading",{name:"Upcoming reviews"}).waitFor();
  assert.equal(await root.locator('details[data-adaptive-details="later"] summary').innerText(),"More topics: 6");
  await p.evaluate(()=>localStorage.setItem("pp-lang","zh"));await p.reload();
  await root.getByRole("heading",{name:"后续复习"}).waitFor();
  assert.equal(await root.locator('details[data-adaptive-details="later"] summary').innerText(),"更多主题：6");
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await ctx.close();
  console.log("Adaptive plan links: all 11 due/upcoming topics visible or expandable, actual catalog filter, actual legacy ordinary test, preset full course, mixed catalog fallback, RU/EN/ZH and mobile PASS.");
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
