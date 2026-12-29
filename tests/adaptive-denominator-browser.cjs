"use strict";
const assert=require("node:assert/strict"),{chromium}=require("playwright");
const base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
async function ax(cdp,selector){const {root}=await cdp.send("DOM.getDocument");const {nodeId}=await cdp.send("DOM.querySelector",{nodeId:root.nodeId,selector});assert.ok(nodeId);const {nodes}=await cdp.send("Accessibility.getPartialAXTree",{nodeId,fetchRelatives:true});return {role:nodes[0].role?.value,description:nodes[0].description?.value};}
(async()=>{const b=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 const ctx=await b.newContext({serviceWorkers:"block",viewport:{width:320,height:800},reducedMotion:"reduce"}),p=await ctx.newPage();await p.goto(base+"/progress.html");
 const at=Date.now()-10000;
 // Deliberately synthetic isolated histories, not pilot/clinical data.
 const attempts=Array.from({length:6},(_,i)=>({kind:"scenario",id:"s031",title:"Synthetic",topic:"bleed",level:1,correct:i?1:0,total:1,elapsedSeconds:100,at:at+i,attemptId:"denominator-"+i,decisions:[{sceneId:"start",correct:!!i,elapsedSeconds:i+1}]}));
 attempts.push({kind:"test",id:"mixed.json",title:"Synthetic mixed",topic:"general",level:0,correct:3,total:4,elapsedSeconds:100,at:at+7,attemptId:"denominator-mix",decisions:[],topicResults:[{id:3,correct:1,total:2},{id:4,correct:2,total:2}]});
 const journal=JSON.stringify({version:1,generation:null,attempts});
 await p.evaluate(raw=>{localStorage.setItem("pp-progress-consent","1");localStorage.setItem("pp-adaptive-learning-v1",raw);},journal);
 const sentences=[
  ["ru","Результат — среднее по последним пяти или меньшему числу попыток в теме, с равным весом каждой попытки. Число попыток и среднее время решения учитывают всю сохранённую историю; время — только по зафиксированным решениям. Один тест с вопросами из нескольких тем может учитываться в каждой из них."],
  ["en","Score is the mean of up to five recent attempts in the topic, with each attempt weighted equally. The attempt count and mean decision time use all retained history; time includes recorded decisions only. A quiz with questions from several topics may count in each of those topics."],
  ["zh","成绩为该主题最近最多五次尝试的平均值，各次尝试权重相同。尝试次数和平均决策时间使用全部已保存的历史记录；时间仅统计已记录的决策。包含多个主题题目的测验可能计入其中每个主题。"]
 ];
 for(const [lang,text] of sentences){
  await p.evaluate(lang=>localStorage.setItem("pp-lang",lang),lang);await p.reload();const note=p.locator("#pp-adaptive-denominator");await note.waitFor();
  assert.equal(await note.innerText(),text);assert.equal(await note.evaluate(e=>e.nextElementSibling.getAttribute("data-adaptive-focus")),"topic-results");
  const cdp=await ctx.newCDPSession(p);await cdp.send("Accessibility.enable");const table=await ax(cdp,'[data-adaptive-focus="topic-results"]');assert.equal(table.role,"region");assert.equal(table.description,text);await cdp.detach();
  const result=await p.evaluate(()=>({global:PP_ADAPTIVE.snapshot().length,rows:PP_ADAPTIVE.summary().map(x=>[x.topic,x.attempts,x.recentCount,x.score,x.averageDecisionSeconds]).sort()}));
  assert.deepEqual(result,{global:7,rows:[["bleed",7,5,90,4],["cpr",1,1,100,null]]});
  const row=p.locator(".adaptive-table tbody tr").filter({hasText:"90%"});assert.match(await row.innerText(),/7/);assert.match(await row.innerText(),/4/);
  assert.equal(await p.evaluate(()=>localStorage.getItem("pp-adaptive-learning-v1")),journal);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log(lang+": note before table and actual AX description; 7 retained → recent5 90%, all decisions mean4s, mixed CPR adds one topical count but not second global record; bytes unchanged PASS.");
 }
 await ctx.close();
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
