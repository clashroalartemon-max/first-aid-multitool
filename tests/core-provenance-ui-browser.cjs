"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,""),bank=require("../scenarios/bank.json").items;
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"}),p=await ctx.newPage();await p.goto(base+"/progress.html");
 await p.locator("#pp-game-level-label").waitFor();assert.equal(await p.locator("#pp-game-level-label").textContent(),"Игровой уровень");assert.equal(await p.locator("#pp-restored-level-note").count(),0);
 await p.locator("#pp-consent-toggle").check();await p.waitForFunction(()=>localStorage.getItem("pp-progress-consent")==="1");
 // Synthetic plausible structural fixture, not achieved or authenticated.
 const at=Date.now()-10000,progress={xp:600,history:[{t:at,type:"test",title:"Synthetic provenance probe",xp:600}],ach:{first_test:at,test_100:at,test_80:at,xp_300:at},tests:{"test-02-algoritm.json":100},reviews:{"test-02-algoritm.json":{pct:100,at}},scn:{done:0,perfect:0,chains:0,completed:{}}};
 const raw=JSON.stringify({format:"pp-core-private-backup",version:1,progress});
 assert.equal(await p.evaluate(raw=>PP_PROGRESS.parsePrivateCoreBackup(raw).xp,raw),600);
 const before=await p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1")]);
 await p.locator("#pp-core-backup-file").setInputFiles({name:"synthetic.json",mimeType:"application/json",buffer:Buffer.from(raw)});
 await p.waitForFunction(()=>document.getElementById("pp-core-backup-status").textContent.includes("Предпросмотр готов"));
 assert.deepEqual(await p.evaluate(()=>[localStorage.getItem("pp-progress-v1"),localStorage.getItem("pp-adaptive-learning-v1")]),before);
 p.once("dialog",d=>d.accept());await p.locator("#pp-core-backup-restore").click();await p.locator("#pp-restored-level-note").waitFor();
 assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),600);assert.equal(await p.evaluate(()=>PP_PROGRESS.get().selfRestored),true);
 assert.equal(await p.evaluate(()=>PP_ADAPTIVE.snapshot().length),0);
 for(const [lang,label,note] of [["ru","Игровой уровень","Из локальной копии · не аттестация"],["en","Game level","Restored locally · not a qualification"],["zh","游戏等级","本地备份恢复 · 非资格认证"]]){
   await p.evaluate(l=>localStorage.setItem("pp-lang",l),lang);await p.reload();await p.locator("#pp-restored-level-note").waitFor();
   assert.equal(await p.locator("#pp-game-level-label").textContent(),label);assert.equal(await p.locator("#pp-restored-level-note").innerText(),note);
   assert.ok(await p.evaluate(()=>{const label=document.getElementById("pp-game-level-label"),marker=document.getElementById("pp-restored-level-note");return label.closest(".pp-card")===marker.closest(".pp-card")&&marker.getBoundingClientRect().height>0;}));
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 // Real new scenario preserves marker and adds ordinary XP, not fabricated score.
 await p.evaluate(()=>localStorage.setItem("pp-lang","ru"));
 await p.goto(base+"/scenarios.html?case=s031");const q=bank.find(x=>x.id==="s031"),i=q.scenes[q.start].choices.findIndex(c=>c.correct);
 await p.locator("#scn-choices [data-choice]").first().waitFor();await p.locator('[data-choice="'+i+'"]').click();await p.locator(".pp-quality").waitFor();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
 await p.goto(base+"/progress.html");await p.locator("#pp-restored-level-note").waitFor();
 assert.equal(await p.evaluate(()=>PP_PROGRESS.get().xp),603);assert.equal(await p.evaluate(()=>PP_ADAPTIVE.snapshot().length),1);
 await p.reload();await p.locator("#pp-restored-level-note").waitFor();assert.equal(await p.evaluate(()=>PP_PROGRESS.get().selfRestored),true);
 p.once("dialog",d=>d.accept());await p.locator("#pp-reset").click();await p.waitForFunction(()=>PP_PROGRESS.pending()===0);
 assert.equal(await p.evaluate(()=>PP_PROGRESS.get().selfRestored),false);assert.equal(await p.locator("#pp-restored-level-note").count(),0);assert.equal(await p.locator("#pp-game-level-label").textContent(),"Игровой уровень");
 console.log("Core game-level provenance: ordinary label, explicit high-XP synthetic local restore (structure only), adjacent visible marker RU/EN/ZH 320px, actual practice + reload persists, reset clears; adaptive untouched by restore PASS.");
 await ctx.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
