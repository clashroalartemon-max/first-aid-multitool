"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
const bank=require("../scenarios/bank.json").items;
const topics=Array.from(new Map(bank.slice().reverse().map(x=>[x.topic,x])).values());
const day=86400000,at=Date.UTC(2020,11,29,23,59,59,999);
(async()=>{
 const b=await chromium.launch({headless:true,args:["--no-sandbox"]});
 try{
  for(const [lang,timezoneId] of [["ru","Pacific/Kiritimati"],["en","Pacific/Honolulu"],["zh","Asia/Shanghai"]]){
   const ctx=await b.newContext({timezoneId,serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"});
   const p=await ctx.newPage();await p.goto(base+"/progress.html");
   const root=p.locator("#pp-adaptive-root"),toggle=root.locator("#pp-adaptive-experiment");
   assert.equal(await toggle.count(),0);
   // Synthetic isolated attempts use only catalog IDs and titles; not learner data.
   const attempts=topics.map((a,i)=>({kind:"scenario",id:a.id,title:a.title,topic:a.topic,level:1,correct:i===0?0:i===1?9:10,total:10,elapsedSeconds:1,at,decisions:i===0?[{sceneId:"start",correct:false,elapsedSeconds:1}]:[]}));
   attempts.push({kind:"test",id:"mixed.json",title:"Synthetic quiz",topic:"general",level:0,correct:10,total:10,elapsedSeconds:1,at,decisions:[]});
   await p.evaluate(({attempts,lang})=>{localStorage.setItem("pp-lang",lang);localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify({version:1,generation:null,attempts}));},{attempts,lang});
   await p.reload();await toggle.waitFor();
   const raw=await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
   const planLinks=root.locator('a[data-adaptive-focus^="plan-"]');
   assert.equal(await planLinks.count(),11);assert.equal(await root.locator('a[data-adaptive-focus^="plan-"]:visible').count(),5);
   const mistake=root.locator('a[data-adaptive-focus^="card-error-"]');
   assert.equal(await mistake.getAttribute("href"),"scenarios.html?case="+attempts[0].id);
   assert.match(await mistake.locator("xpath=../..").innerText(),/0%/);
   await root.locator('details[data-adaptive-details="due"] summary').click();
   await toggle.focus();await p.keyboard.press("Space");
   assert.ok(await toggle.isChecked());assert.equal(await p.evaluate(()=>document.activeElement.id),"pp-adaptive-experiment");
   assert.equal(await root.locator('a[data-adaptive-focus^="plan-"]:visible').count(),3);
   await root.locator('details[data-adaptive-details="due"] summary').click();
   assert.equal(await root.locator('a[data-adaptive-focus^="plan-"]:visible').count(),11);
   const proof=await p.evaluate(({at,day,topics})=>topics.map(([topic,days])=>({topic,before:PP_ADAPTIVE.plan(at+days*day-1,true).later.find(x=>x.topic===topic)?.dueAt,after:PP_ADAPTIVE.plan(at+days*day,true).due.find(x=>x.topic===topic)?.dueAt})),{at,day,topics:[[attempts[0].topic,1],[attempts[1].topic,7],["general",14]]});
   for(let i=0;i<proof.length;i++){const stamp=at+[1,7,14][i]*day;assert.equal(proof[i].before,stamp);assert.equal(proof[i].after,stamp);}
   assert.equal(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),raw,"view switch must not persist anything");
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.reload();await toggle.waitFor();assert.equal(await toggle.isChecked(),false);
   assert.equal(await p.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort())),raw);
   await mistake.click();assert.equal(new URL(p.url()).searchParams.get("case"),attempts[0].id);
   await p.locator("#scn-choices [data-choice]").first().waitFor();
   await p.goto(base+"/progress.html");await toggle.waitFor();
   // Upcoming-only case: all eleven reachable, none initially shown.
   await p.evaluate(()=>{const data=JSON.parse(localStorage.getItem("pp-adaptive-learning-v1"));data.attempts.forEach(a=>{a.at=Date.now()-1000;a.correct=10;a.decisions=[];});localStorage.setItem("pp-adaptive-learning-v1",JSON.stringify(data));});
   await p.reload();await toggle.waitFor();await toggle.check();
   assert.equal(await root.locator('a[data-adaptive-focus^="plan-"]:visible').count(),0);
   await root.locator('details[data-adaptive-details="later"] summary').click();
   assert.equal(await root.locator('a[data-adaptive-focus^="plan-"]:visible').count(),11);
   await ctx.close();console.log(lang+" "+timezoneId+": boundaries, max3, all11, exact link, toggle keyboard, no persistence, reload default, consent and mobile PASS.");
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
