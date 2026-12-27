"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"..","js","adaptive-learning.js"),"utf8");
function runtime(enabled,initial){
 const values=new Map(Object.entries(initial||{})),events=Object.create(null),root={innerHTML:"",addEventListener(){}};
 const document={getElementById(){return root;},addEventListener(n,f){(events[n]||(events[n]=[])).push(f);},
  createElement(){return {click(){},remove(){},select(){}};},body:{appendChild(){}}};
 const localStorage={getItem(k){return values.has(k)?values.get(k):null;},setItem(k,v){values.set(k,String(v));},removeItem(k){values.delete(k);}};
 const window={PP_PROGRESS:{enabled:()=>enabled.value}};
 const context={window,document,localStorage,Date,Number,Math,Object,Array,String,JSON,RegExp,Blob:function(){},URL:{createObjectURL(){return"";},revokeObjectURL(){}},navigator:{},alert(){},console};
 vm.runInNewContext(source,context,{filename:"js/adaptive-learning.js"});
 return {api:window.PP_ADAPTIVE,values,events,enabled,root};
}
function emit(rt,type,detail){(rt.events[type]||[]).forEach(fn=>fn({type,detail}));}
(function consentAndAnalysis(){
 const enabled={value:false},rt=runtime(enabled);
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",title:"Кровотечение",level:2,correct:1,total:3,elapsedSeconds:30,completedAt:1000,decisions:[{sceneId:"start",correct:false,elapsedSeconds:10}]});
 assert.equal(rt.api.snapshot().length,0,"no analytics without consent");
 enabled.value=true;emit(rt,"pp:progress-update",{});
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",title:"Кровотечение",level:2,correct:1,total:3,elapsedSeconds:30,completedAt:2000,decisions:[{sceneId:"start",correct:false,elapsedSeconds:10},{sceneId:"o1",correct:true,elapsedSeconds:20}]});
 emit(rt,"pp:scenario-complete",{id:"s032",topic:"bleed",title:"Кровотечение 2",level:2,correct:1,total:3,elapsedSeconds:24,completedAt:3000,decisions:[{sceneId:"start",correct:false,elapsedSeconds:8},{sceneId:"o2",correct:true,elapsedSeconds:16}]});
 const s=rt.api.summary();assert.equal(s.length,1);assert.equal(s[0].score,33);assert.equal(s[0].averageDecisionSeconds,14);
 assert.equal(s[0].recommendedLevel,1);assert.match(rt.root.innerHTML,/scenarios\.html\?topic=bleed&level=1/);assert.equal(s[0].errors.length,1);assert.equal(s[0].errors[0].count,2,"repeated incorrect decision nodes must be counted across attempts");assert.equal(rt.api.recommendations()[0].topic,"bleed");
 assert.match(rt.values.get("pp-adaptive-learning-v1"),/\"topic\":\"bleed\"/);
 assert.ok(rt.values.has("pp-adaptive-learning-v1"));
})();
(function quizMappingAndValidation(){
 const rt=runtime({value:true});
 emit(rt,"pp:test-complete",{file:"test-03-slr-and.json",title:"СЛР",score:9,total:10,elapsedSeconds:80,completedAt:4000});
 emit(rt,"pp:test-complete",{file:"../bad.json",title:"Bad",score:10,total:10,elapsedSeconds:1,completedAt:5000});
 emit(rt,"pp:test-complete",{file:"test-05-situacii.json",title:"Ситуации",score:6,total:10,elapsedSeconds:45,completedAt:5001});
 assert.equal(rt.api.summary().length,2);assert.equal(rt.api.summary().find(x=>x.topic==="cpr").score,90);assert.equal(rt.api.summary().find(x=>x.topic==="general").score,60);
})();
(function persistenceRestoresAfterReload(){
 const first=runtime({value:true});
 emit(first,"pp:scenario-complete",{id:"s031",topic:"bleed",level:1,correct:2,total:3,elapsedSeconds:24,completedAt:11000,decisions:[{sceneId:"bleed-start",correct:false,elapsedSeconds:12}]});
 const stored=Object.fromEntries(first.values.entries());
 const reloaded=runtime({value:true},stored);
 assert.equal(reloaded.api.snapshot().length,1,"saved adaptive attempt should be restored after reload");
 assert.equal(reloaded.api.summary()[0].topic,"bleed");
 assert.equal(reloaded.api.summary()[0].score,67);
})();
(function adaptiveDifficultyThresholds(){
 const rt=runtime({value:true});
 emit(rt,"pp:scenario-complete",{id:"s001",topic:"cpr",level:1,correct:18,total:20,elapsedSeconds:20,completedAt:7000,decisions:[]});
 assert.equal(rt.api.summary()[0].recommendedLevel,1,"one attempt must not change recommended difficulty");
 emit(rt,"pp:scenario-complete",{id:"s002",topic:"cpr",level:1,correct:18,total:20,elapsedSeconds:20,completedAt:8000,decisions:[]});
 assert.equal(rt.api.summary()[0].recommendedLevel,2,"two recent results at or above 85% should recommend the next level");
 const low=runtime({value:true});
 emit(low,"pp:scenario-complete",{id:"s003",topic:"bleed",level:2,correct:10,total:20,elapsedSeconds:20,completedAt:9000,decisions:[]});
 emit(low,"pp:scenario-complete",{id:"s004",topic:"bleed",level:2,correct:10,total:20,elapsedSeconds:20,completedAt:10000,decisions:[]});
 assert.equal(low.api.summary()[0].recommendedLevel,1,"two recent results below 60% should recommend one level lower");
})();
(function resetAndCorruption(){
 const rt=runtime({value:true});
 emit(rt,"pp:scenario-complete",{id:"s001",topic:"pravo",level:1,correct:1,total:1,elapsedSeconds:2,completedAt:6000,decisions:[]});
 assert.ok(rt.values.has("pp-adaptive-learning-v1"));
 // The progress module owns explicit deletion under the shared lock. A mere
 // UI event or failed consent read must never delete stored adaptive records.
 rt.values.delete("pp-adaptive-learning-v1");emit(rt,"pp:progress-reset",{});
 assert.equal(rt.api.snapshot().length,0,"explicit progress reset must clear adaptive attempts");
 assert.equal(rt.values.has("pp-adaptive-learning-v1"),false,"explicit progress reset must remove adaptive storage");
 emit(rt,"pp:scenario-complete",{id:"s002",topic:"pravo",level:1,correct:1,total:1,elapsedSeconds:2,completedAt:6001,decisions:[]});
 const beforeDenied=rt.values.get("pp-adaptive-learning-v1");rt.enabled.value=false;emit(rt,"pp:progress-update",{});
 assert.equal(rt.api.snapshot().length,0);assert.equal(rt.values.get("pp-adaptive-learning-v1"),beforeDenied,"consent read denial alone must not delete existing records");
 const bad=runtime({value:true},{"pp-adaptive-learning-v1":JSON.stringify({version:1,attempts:[{kind:"scenario",id:"../../x",topic:"bleed",correct:3,total:3,elapsedSeconds:2,at:1}]})});
 assert.equal(bad.api.snapshot().length,0);
})();
console.log("Adaptive learning tests passed: consent, local persistence, weak-topic detection, difficulty guidance, decision timing, error repetition, validation and reset.");

(function privacyAndTeacherFeedback(){
 const rt=runtime({value:true});
 emit(rt,"pp:scenario-complete",{id:"s040",topic:"cpr",title:"СЛР",level:2,correct:1,total:2,elapsedSeconds:30,completedAt:7000,decisions:[{sceneId:"compression",correct:false,elapsedSeconds:12}]});
 const summary=rt.api.teacherSummary();
 assert.match(summary,/Индивидуальная учебная сводка/);
 assert.match(summary,/Среднее время решения/);
 assert.match(summary,/не норматив/);
 assert.doesNotMatch(summary,/studentName|email|phone|userId/i);
 assert.ok(rt.api.recommendations().length<=5);
})();

(function malformedAdaptiveNotOverwritten(){const rt=runtime({value:true},{"pp-adaptive-learning-v1":"{broken"});emit(rt,"pp:test-complete",{file:"test-01-obiazannosti.json",score:5,total:10,elapsedSeconds:1,completedAt:1000});assert.equal(rt.values.get("pp-adaptive-learning-v1"),"{broken");assert.equal(rt.api.snapshot().length,0);console.log("Adaptive malformed bytes preserved.");})();
