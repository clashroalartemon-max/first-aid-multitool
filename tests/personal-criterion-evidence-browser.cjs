"use strict";
// Technical criterion evidence only, not assessment of learning effectiveness.
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const index=require("./index.json").tests,allQuestions=index.flatMap(x=>require("./"+x.file).questions);
const bank=require("../scenarios/bank.json").items,keys=["pp-progress-consent","pp-progress-generation-v1","pp-progress-v1","pp-adaptive-learning-v1"];
const norm=x=>x.replace(/\s+/g," ").trim();
async function raw(p){return p.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),keys);}
async function wrongAnswer(p){
 const text=norm(await p.locator("#question").innerText());
 const q=allQuestions.find(x=>norm(x.text)===text);assert.ok(q,"actual question present in existing bank");
 if(q.type==="input"){await p.locator("#q-input").fill("QA-incorrect");return;}
 const visible=await p.locator(".q-opt span").allTextContents();
 const wrong=q.options.find((_,i)=>!q.correct.includes(i));
 const i=wrong===undefined?0:visible.findIndex(s=>norm(s)===norm(wrong));
 assert.ok(i>=0,"wrong option present after shuffling");await p.locator(".q-opt input").nth(i).check();
}
async function completeQuiz(p,count,instant){
 for(let i=0;i<count;i++){
  await p.locator("#q-next").waitFor();await wrongAnswer(p);
  await p.locator("#q-next").click();
  if(instant){
   await p.locator("#feedback strong").waitFor();
   assert.ok(await p.locator(".q-opt input:disabled,#q-input:disabled").count());
   await p.locator("#q-next").click();
  }
 }
 await p.locator(".review-item").first().waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
}
async function custom(p,mode){
 await p.goto(base+"/tests.html?mix=1-0-8-"+mode);await p.locator("#generate:enabled").waitFor();
 assert.equal(await p.locator("#amount").inputValue(),"8");assert.equal(await p.locator("#mode").inputValue(),String(mode));
 await p.locator("#generate").click();await completeQuiz(p,8,mode===1);
}
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  const c=await b.newContext({serviceWorkers:"block",reducedMotion:"reduce"}),p=await c.newPage();
  await p.goto(base+"/progress.html");await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
  await custom(p,0);let data=await raw(p),a=JSON.parse(data["pp-adaptive-learning-v1"]).attempts;
  assert.equal(a.length,1);assert.equal(a[0].id,"builder-01.json");assert.equal(a[0].mix,"1-0-8-0");assert.equal(a[0].total,8);
  const first=a[0];assert.equal(first.topicResults.reduce((s,x)=>s+x.total,0),8);
  await custom(p,1);data=await raw(p);a=JSON.parse(data["pp-adaptive-learning-v1"]).attempts;
  assert.equal(a.length,2);assert.equal(a[1].mix,"1-0-8-1");assert.equal(a[1].total,8);
  assert.equal(a[1].topicResults.reduce((s,x)=>s+x.total,0),8);
  const misses=a[1].total-a[1].correct;assert.ok(misses>0);
  await p.locator("#retry").click();await completeQuiz(p,misses,true);
  assert.equal(await p.locator("#r-export").count(),0);
  assert.deepEqual(await raw(p),data,"wrong-answer drill must never modify personal records");
  console.log("Actual configurable 8-question control and instant-feedback practice retained separately by mix code but included in the same topic summary; retry wrong-answer drill did not change either journal.");
  // Ordinary practice allows opening the reference in another tab. No
  // assistance marker is produced, so this is evidence of a criterion gap,
  // not a claim that the resulting attempt was unassisted.
  await p.goto(base+"/scenarios.html?case=s031");
  await p.locator("#scn-study-link").waitFor();const pop=p.waitForEvent("popup");
  await p.locator("#scn-study-link").click();const ref=await pop;await ref.waitForLoadState("domcontentloaded");assert.match(ref.url(),/reference\.html\?study=1/);await ref.close();
  const item=bank.find(x=>x.id==="s031"),i=item.scenes[item.start].choices.findIndex(x=>x.correct);
  await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
  data=await raw(p);a=JSON.parse(data["pp-adaptive-learning-v1"]).attempts;
  assert.equal(a.length,3);assert.equal(a.at(-1).id,"s031");
  assert.equal(a.at(-1).referenceOpened,true);
  assert.ok(!Object.hasOwn(a.at(-1),"hint")&&!Object.hasOwn(a.at(-1),"assisted"));
  await p.goto(base+"/progress.html");
  const summary=await p.evaluate(()=>PP_ADAPTIVE.summary());
  const law=summary.find(x=>x.topic==="pravo"),bleed=summary.find(x=>x.topic==="bleed");
  assert.equal(law.attempts,2);assert.equal(law.recentCount,2);assert.equal(bleed.attempts,1);assert.equal(bleed.recentCount,1);assert.equal(bleed.recommendedLevel,1);
  await p.locator('#pp-adaptive-root [data-adaptive-focus="plan-pravo"]').waitFor();
  const lawCard=await p.locator('[data-adaptive-focus="plan-pravo"]').locator("xpath=ancestor::li").innerText();
  assert.match(lawCard,/Право и обязанности/);
  const lawRow=p.locator('#pp-adaptive-root tbody tr').filter({hasText:"Право и обязанности"});
  assert.equal(await lawRow.locator("td").nth(1).innerText(),"2");
  console.log("Actual ordinary reference opened then completed: neutral recorded link activation, no assistance flag. Summary correctly counts law=2 and bleed=1 preliminary; exact topic/destination and count accessible, but count/last difficulty aren't fully linked on recommendation card. No educational efficacy claim.");
  await c.close();
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
