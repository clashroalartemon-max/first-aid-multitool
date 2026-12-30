"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"..","js","adaptive-learning.js"),"utf8");
function runtime(enabled,initial){
 const values=new Map(Object.entries(initial||{})),events=Object.create(null),root={innerHTML:"",addEventListener(){}};
 const document={getElementById(){return root;},addEventListener(n,f){(events[n]||(events[n]=[])).push(f);},
  createElement(){return {click(){},remove(){},select(){}};},body:{appendChild(){}}};
 const localStorage={getItem(k){return values.has(k)?values.get(k):null;},setItem(k,v){values.set(k,String(v));},removeItem(k){values.delete(k);}};
 if(enabled.value)values.set("pp-progress-consent","1");
 const window={PP_PROGRESS:{enabled:()=>enabled.value},location:{search:""},PP:{getLang:()=>enabled.lang||"ru"}};
 const context={window,document,localStorage,Date,Number,Math,Object,Array,String,JSON,RegExp,Set,URLSearchParams,Blob:function(){},URL:{createObjectURL(){return"";},revokeObjectURL(){}},navigator:{},alert(){},console};
 vm.runInNewContext(source,context,{filename:"js/adaptive-learning.js"});
 return {api:window.PP_ADAPTIVE,values,events,enabled,root,window,localStorage};
}
function emit(rt,type,detail){(rt.events[type]||[]).forEach(fn=>fn({type,detail}));}
(function consentAndAnalysis(){
 const enabled={value:false},rt=runtime(enabled);
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",title:"Кровотечение",level:2,correct:1,total:3,elapsedSeconds:30,completedAt:1000,decisions:[{sceneId:"start",correct:false,elapsedSeconds:10}]});
 assert.equal(rt.api.snapshot().length,0,"no analytics without consent");
 enabled.value=true;rt.values.set("pp-progress-consent","1");emit(rt,"pp:progress-update",{});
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
 emit(rt,"pp:progress-reset",{});
 assert.equal(rt.api.snapshot().length,0,"explicit progress reset must clear adaptive attempts");
 assert.equal(rt.values.has("pp-adaptive-learning-v1"),false,"explicit progress reset must remove adaptive storage");
 emit(rt,"pp:scenario-complete",{id:"s002",topic:"pravo",level:1,correct:1,total:1,elapsedSeconds:2,completedAt:6001,decisions:[]});
 rt.enabled.value=false;rt.values.delete("pp-progress-consent");emit(rt,"pp:progress-update",{});
 assert.equal(rt.api.snapshot().length,0);assert.equal(rt.values.has("pp-adaptive-learning-v1"),false);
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

(function actualTopicBreakdown(){
 const rt=runtime({value:true});
 emit(rt,"pp:test-complete",{file:"mixed.json",title:"Mixed",score:5,total:10,elapsedSeconds:60,completedAt:10000,topicResults:[
  {id:3,correct:1,total:5},{id:4,correct:2,total:2},{id:5,correct:2,total:3}
 ]});
 const rows=rt.api.summary();
 assert.equal(rows.length,2);
 assert.equal(rows.find(x=>x.topic==="bleed").score,20);
 assert.equal(rows.find(x=>x.topic==="cpr").score,80);
 assert.equal(rows.find(x=>x.topic==="cpr").attempts,1,"two CPR subtopics within one test are one grouped attempt");
 assert.equal(rows.find(x=>x.topic==="cpr").recommendedLevel,1,"quiz data cannot raise scenario level");
 assert.equal(rt.api.snapshot().length,1,"one actual test remains one attempt");
 emit(rt,"pp:test-complete",{file:"mixed.json",score:5,total:10,elapsedSeconds:60,completedAt:10001,topicResults:[{id:3,correct:5,total:9}]});
 assert.equal(rt.api.snapshot().length,1,"reject inconsistent breakdown");
 emit(rt,"pp:test-complete",{file:"mixed.json",score:5,total:10,elapsedSeconds:60,completedAt:10002,topicResults:[{id:3,correct:1,total:5},{id:3,correct:4,total:5}]});
 assert.equal(rt.api.snapshot().length,1,"reject duplicate topic breakdown");
 const copy=rt.api.snapshot();copy[0].topicResults[0].correct=99;
 assert.equal(rt.api.snapshot()[0].topicResults[0].correct,1);
 const reloaded=runtime({value:true},Object.fromEntries(rt.values));
 assert.equal(reloaded.api.summary().find(x=>x.topic==="cpr").score,80);
})();
(function actualCoverageAndReview(){
 const rt=runtime({value:true});
 const t=Date.now()-1000;
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",level:1,correct:1,total:2,elapsedSeconds:20,completedAt:t,decisions:[]});
 emit(rt,"pp:test-complete",{file:"mixed.json",score:10,total:10,elapsedSeconds:60,completedAt:t+1});
 const p=rt.api.plan(t+2);
 assert.equal(p.due[0].topic,"bleed","priority topic actionable now");
 assert.equal(p.later[0].topic,"general","completed mixed set can schedule later review");
 assert.equal(p.unmeasured.length,9,"unmeasured domains are not zeros");
 assert.match(rt.root.innerHTML,/scenarios\.html\?level=1/);
 assert.doesNotMatch(rt.root.innerHTML,/topic=general/);
 assert.equal(rt.api.plan(t+8*86400000).later.length,0);
 const en=runtime({value:true,lang:"en"}),zh=runtime({value:true,lang:"zh"});
 assert.match(en.root.innerHTML,/Personal trainer/);
 assert.match(zh.root.innerHTML,/个性化教练/);
})();
(function storageSafety(){
 const rt=runtime({value:true});
 function add(id,at){emit(rt,"pp:scenario-complete",{id,topic:"bleed",level:1,correct:2,total:3,elapsedSeconds:20,completedAt:at,decisions:[]});}
 add("s031",1000);
 var stored=JSON.parse(rt.values.get("pp-adaptive-learning-v1"));
 stored.attempts.push({...stored.attempts[0],id:"s032",at:2000,attemptId:"synthetic-second-tab-attempt"});
 rt.values.set("pp-adaptive-learning-v1",JSON.stringify(stored)); // simulates another tab
 add("s033",3000);
 assert.equal(rt.api.snapshot().length,3,"re-read latest journal before adding");
 rt.values.delete("pp-progress-consent");
 add("s034",4000);
 assert.equal(rt.api.snapshot().length,0,"cached consent cannot resurrect opt-out");
 assert.equal(JSON.parse(rt.values.get("pp-adaptive-learning-v1")).attempts.length,3);
 rt.values.set("pp-progress-consent","1");
 rt.values.set("pp-adaptive-learning-v1","{malformed");
 add("s035",5000);
 assert.equal(rt.values.get("pp-adaptive-learning-v1"),"{malformed","corrupt history is not silently overwritten");
 assert.match(rt.root.innerHTML,/не заменены/);
 rt.values.delete("pp-adaptive-learning-v1");
 rt.window.location.search="?learnerAssignment=1";
 add("s031",6000);
 assert.equal(rt.values.has("pp-adaptive-learning-v1"),false,"assigned practice stays outside personal trainer");
 rt.window.location.search="";
 rt.localStorage.setItem=()=>{throw Error("quota");};
 add("s031",7000);
 assert.match(rt.root.innerHTML,/не заменены/);
 assert.equal(rt.api.snapshot().length,0,"failed write does not claim a saved entry");
})();
console.log("Adaptive growth regression: actual topic breakdown; due/unmeasured plan; locale; sequential tabs; revoked consent; retention on corrupted storage; assignment isolation; failed writes.");

(function explicitGeneration(){
 const rt=runtime({value:true});
 function attempt(at){emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",level:1,correct:2,total:3,completedAt:at,elapsedSeconds:10,decisions:[]});}
 attempt(1000);
 assert.equal(rt.api.snapshot().length,1);
 rt.values.set("pp-progress-generation-v1","new-epoch");
 emit(rt,"pp:progress-update",{});
 assert.equal(rt.api.snapshot().length,0,"legacy journal must not survive an explicit generation change");
 attempt(2000);
 assert.equal(JSON.parse(rt.values.get("pp-adaptive-learning-v1")).generation,"new-epoch");
 assert.equal(rt.api.snapshot().length,1);
 const reload=runtime({value:true},Object.fromEntries(rt.values));
 assert.equal(reload.api.snapshot().length,1,"normal same-generation reload preserves adaptive history");
 rt.values.set("pp-progress-generation-v1","another-epoch");
 emit(rt,"pp:progress-update",{});
 assert.equal(rt.api.snapshot().length,0);
 attempt(3000);
 assert.equal(rt.api.snapshot().length,1);
 assert.equal(rt.api.snapshot()[0].at,3000);
})();
console.log("Adaptive progress generation isolation and same-generation recovery passed.");

(function postWritePrivacyFaults(){
 const key="pp-adaptive-learning-v1",consent="pp-progress-consent",gen="pp-progress-generation-v1";
 function attempt(rt,at=1000,caseId="s031"){emit(rt,"pp:scenario-complete",{id:caseId,topic:"bleed",level:1,correct:1,total:2,completedAt:at,elapsedSeconds:4,decisions:[]});}
 function setup(){return runtime({value:true},{[gen]:"old"});}
 // Consent removal during a stale local write: physical key must not remain.
 const off=setup();
 off.localStorage.setItem=(k,v)=>{if(k===key){off.values.delete(consent);off.values.delete(gen);off.values.delete(key);}off.values.set(k,v);};
 attempt(off);
 assert.equal(off.values.has(key),false,"post-write cleanup removes exact stale bytes after revoke");
 assert.equal(off.api.snapshot().length,0);
 // A simultaneous fresh generation may already have a real saved result.
 const newer=setup();
 newer.localStorage.setItem=(k,v)=>{
  newer.values.set(k,v);
  if(k===key){const data=JSON.parse(v);newer.values.set(gen,"new");data.generation="new";data.attempts[0].id="s032";data.attempts[0].at=2000;newer.values.set(key,JSON.stringify(data));}
 };
 attempt(newer);
 assert.equal(JSON.parse(newer.values.get(key)).generation,"new","newer tab's exact value survives cleanup");
 assert.equal(newer.api.snapshot()[0].id,"s032");
 emit(newer,"pp:progress-reset",{});emit(newer,"pp:progress-update",{});
 assert.equal(newer.api.snapshot()[0].id,"s032","reset event preserves already-written actual new generation");
 // A physical deletion failure must remain explicit after the subsequent update.
 const denied=setup();attempt(denied);
 denied.localStorage.removeItem=()=>{throw Error("deletion blocked");};
 denied.values.delete(consent);denied.values.delete(gen);
 emit(denied,"pp:progress-update",{});
 assert.match(denied.root.innerHTML,/Не удалось подтвердить удаление/);
 assert.equal(denied.api.snapshot().length,0);
 assert.equal(denied.values.has(key),true);
 const reopen=runtime({value:false},Object.fromEntries(denied.values));
 // A normal reopen with storage allowed physically clears the prior orphan.
 assert.equal(reopen.values.has(key),false);
 // Repeat fault at reset with consent still enabled; stale generation stays hidden,
 // and the warning is not erased by a normal follow-on progress-update.
 const reset=setup();attempt(reset);
 reset.localStorage.removeItem=()=>{throw Error("deletion blocked");};
 reset.values.set(gen,"next");
 emit(reset,"pp:progress-reset",{});emit(reset,"pp:progress-update",{});
 assert.match(reset.root.innerHTML,/Не удалось подтвердить удаление/);
 assert.equal(reset.api.snapshot().length,0);
 assert.equal(JSON.parse(reset.values.get(key)).generation,"old");
})();
console.log("Post-write revoke/reset cleanup, newer-generation preservation, and deletion-denial warning passed.");

(function concreteMistakeRoutesAndHistory(){
 const rt=runtime({value:true});
 const attempt=(id,at,correct)=>emit(rt,"pp:scenario-complete",{id,topic:"bleed",title:"Synthetic exercise",level:1,correct:correct?1:0,total:1,elapsedSeconds:3,completedAt:at,decisions:[{sceneId:"start",correct,elapsedSeconds:3}]});
 attempt("s031",1000,false);attempt("s032",2000,false);
 assert.deepEqual(Array.from(rt.api.mistakes(),x=>x.id).sort(),["s031","s032"],"identical nodes in different cases remain distinct");
 attempt("s031",3000,true);
 assert.deepEqual(Array.from(rt.api.mistakes(),x=>x.id),["s032"],"only actual correction of this case clears its mistake");
 assert.match(rt.root.innerHTML,/data-adaptive-focus="mistake-s032" aria-label="[^"]*s032[^"]*" href="scenarios.html\?case=s032"/);
 assert.doesNotMatch(rt.root.innerHTML,/data-adaptive-focus="mistake-s031"/);
 assert.match(rt.root.innerHTML,/История практики/);
 emit(rt,"pp:test-complete",{file:"mixed.json",score:1,total:2,elapsedSeconds:10,completedAt:4000,mix:"3-0-2-0"});
 assert.match(rt.root.innerHTML,/tests.html\?mix=3-0-2-0/);
 assert.equal(rt.api.snapshot().find(x=>x.kind==="test").mix,"3-0-2-0");
 for(let i=5;i<20;i++)attempt("s032",i*1000,true);
 assert.match(rt.root.innerHTML,/data-adaptive-details="history"/);
 assert.equal(rt.api.mistakes().length,0);
 console.log("Concrete scenario correction, repeat history, preserved custom quiz settings and archive pass.");
})();

(function unreadableConsentIsNotRevocation(){
 const enabled={value:true},rt=runtime(enabled);
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,completedAt:1000});
 const key="pp-adaptive-learning-v1",old=rt.values.get(key);
 const read=rt.localStorage.getItem;
 rt.localStorage.getItem=function(k){if(k==="pp-progress-consent")throw Error("consent temporarily unreadable");return read.call(this,k);};
 emit(rt,"pp:progress-update",{});
 assert.equal(rt.values.get(key),old);
 assert.equal(rt.api.snapshot().length,0);
 rt.localStorage.getItem=read;
 emit(rt,"pp:progress-update",{});
 assert.equal(rt.api.snapshot().length,1);
 console.log("Adaptive unreadable consent hides but does not delete saved entries, recovers on retry.");
})();

(function allDueThemesRemainReachable(){
 const rt=runtime({value:true});
 const topics=["pravo","safety","call","bleed","cpr","choke","trauma","burn","poison","water"];
 topics.forEach((topic,i)=>emit(rt,"pp:scenario-complete",{id:"s"+String(i+1).padStart(3,"0"),topic,level:1,correct:0,total:1,elapsedSeconds:3,completedAt:1000+i}));
 emit(rt,"pp:test-complete",{file:"mixed.json",score:0,total:1,elapsedSeconds:3,completedAt:2000});
 assert.equal(rt.api.plan().due.length,11);
 assert.match(rt.root.innerHTML,/data-adaptive-details="due"/);
 assert.match(rt.root.innerHTML,/Ещё тем: 6/);
 assert.equal((rt.root.innerHTML.match(/data-adaptive-focus="plan-/g)||[]).length,11);
 console.log("All 11 due themes available, including general practice, beyond five initially visible.");
})();

(function equalMillisecondDistinctRetakes(){
 const rt=runtime({value:true});
 const detail={id:"s031",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:0,completedAt:1234,decisions:[]};
 emit(rt,"pp:scenario-complete",detail);
 emit(rt,"pp:scenario-complete",detail);
 assert.equal(rt.api.snapshot().length,1,"same event detail object must not create a duplicate record");
 emit(rt,"pp:scenario-complete",{...detail});
 assert.equal(rt.api.snapshot().length,2,"distinct events at same timestamp remain distinct");
 assert.notEqual(rt.api.snapshot()[0].attemptId,rt.api.snapshot()[1].attemptId);
 const reload=runtime({value:true},Object.fromEntries(rt.values));
 assert.equal(reload.api.snapshot().length,2,"distinct same-ms attempts survive reload");
 const legacy=JSON.parse(rt.values.get("pp-adaptive-learning-v1"));
 delete legacy.attempts[0].attemptId;legacy.attempts=legacy.attempts.slice(0,1);
 const old=runtime({value:true},{"pp-adaptive-learning-v1":JSON.stringify(legacy)});
 assert.equal(old.api.snapshot().length,1,"legacy schema without attempt ID preserved");
 emit(old,"pp:scenario-complete",{...detail});
 assert.equal(old.api.snapshot().length,2);
 console.log("Distinct same-millisecond records persist with local IDs; event replay and legacy format covered.");
})();

(function snapshotChecksGenerationWithoutStorageEvent(){
 const rt=runtime({value:true},{"pp-progress-generation-v1":"old"});
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:4,completedAt:1000});
 assert.equal(rt.api.snapshot().length,1);
 rt.values.set("pp-progress-generation-v1","new");
 assert.equal(rt.api.snapshot().length,0,"old generation hidden even before storage event");
 assert.equal(rt.api.summary().length,0);
})();

(function clockRollbackDoesNotEvictLatestAttempt(){
 const now=Date.now(),future=now+2*86400000;
 const old=Array.from({length:120},(_,i)=>({kind:"scenario",id:"s031",title:"Synthetic fixture",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,at:future+i,attemptId:"future-fixture-"+i,decisions:[]}));
 const key="pp-adaptive-learning-v1";
 const rt=runtime({value:true},{[key]:JSON.stringify({version:1,generation:null,attempts:old})});
 assert.equal(rt.api.snapshot().length,120);
 assert.match(rt.root.innerHTML,/даты позже текущего времени устройства/);
 emit(rt,"pp:scenario-complete",{id:"s032",topic:"bleed",level:1,correct:0,total:1,elapsedSeconds:2,completedAt:now});
 const saved=rt.api.snapshot();assert.equal(saved.length,120);
 assert.equal(saved[0].attemptId,"future-fixture-1");
 assert.equal(saved.at(-1).id,"s032");assert.equal(saved.at(-1).at,now);
 assert.equal(rt.api.summary()[0].lastAt,now,"new completion remains latest despite earlier wall clock");
 assert.equal(rt.api.summary()[0].lastScore,0);
 const reload=runtime({value:true},Object.fromEntries(rt.values));
 assert.equal(reload.api.snapshot().at(-1).id,"s032");
 console.log("Clock rollback: prior valid 120 records retained until normal capacity eviction; actual new completion is last.");
})();

(function malformedPersistedDecisionCannotBeSilentlyDropped(){
 const key="pp-adaptive-learning-v1",base={kind:"scenario",id:"s031",title:"Legacy",topic:"bleed",level:1,correct:0,total:1,elapsedSeconds:1,at:1000};
 for(const decisions of [{sceneId:"start"},[{sceneId:"start",correct:"false",elapsedSeconds:1}],[{sceneId:"start\u0000",correct:false,elapsedSeconds:1}],Array.from({length:21},()=>({sceneId:"start",correct:false,elapsedSeconds:1}))]){
  const raw=JSON.stringify({version:1,attempts:[{...base,decisions}]});
  const rt=runtime({value:true},{[key]:raw});
  assert.equal(rt.api.snapshot().length,0);
  emit(rt,"pp:scenario-complete",{id:"s032",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,completedAt:2000});
  assert.equal(rt.values.get(key),raw);
  assert.match(rt.root.innerHTML,/не заменены/);
 }
 const legacy=runtime({value:true},{[key]:JSON.stringify({version:1,attempts:[base]})});
 assert.equal(legacy.api.snapshot().length,1);
 console.log("Malformed persisted decisions preserve bytes; genuinely omitted legacy details remain readable.");
})();

(function assignmentClassificationPrecedesUrl(){
 const rt=runtime({value:true});
 rt.window.location.search="?learnerAssignment=1";
 const detail={id:"s031",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,completedAt:1000};
 emit(rt,"pp:scenario-complete",{...detail,assigned:true});
 emit(rt,"pp:scenario-complete",{...detail});
 assert.equal(rt.api.snapshot().length,0);
 emit(rt,"pp:scenario-complete",{...detail,assigned:false});
 assert.equal(rt.api.snapshot().length,1);
 rt.window.location.search="";
 emit(rt,"pp:scenario-complete",{...detail,assigned:true,id:"s032"});
 assert.equal(rt.api.snapshot().length,1);
 console.log("Explicit assignment provenance prevents mix; legacy URL fallback and independent false supported.");
})();

(function optionalNeutralReferenceActivationDoesNotAffectScores(){
 const key="pp-adaptive-learning-v1",old={kind:"scenario",id:"s031",title:"Legacy",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,at:1000,decisions:[]};
 const rt=runtime({value:true},{[key]:JSON.stringify({version:1,attempts:[old]})});
 const control=runtime({value:true},{[key]:JSON.stringify({version:1,attempts:[old]})});
 assert.ok(!Object.hasOwn(rt.api.snapshot()[0],"referenceOpened"));
 const event={id:"s031",topic:"bleed",level:1,correct:1,total:1,elapsedSeconds:1,completedAt:2000};
 emit(rt,"pp:scenario-complete",{...event,referenceOpened:true});
 emit(rt,"pp:scenario-complete",{...event,completedAt:3000,referenceOpened:false});
 emit(control,"pp:scenario-complete",{...event});
 emit(control,"pp:scenario-complete",{...event,completedAt:3000});
 assert.deepEqual(JSON.parse(JSON.stringify(rt.api.summary())),JSON.parse(JSON.stringify(control.api.summary())));
 const saved=rt.api.snapshot();assert.deepEqual(Array.from(saved,x=>x.referenceOpened),[undefined,true,false]);
 emit(rt,"pp:scenario-complete",{...event,assigned:true,referenceOpened:true,completedAt:4000});
 assert.equal(rt.api.snapshot().length,3);
 assert.match(rt.api.teacherSummary(),/зарегистрирован — 1, не зарегистрирован — 1, нет данных — 1/);
 assert.match(rt.root.innerHTML,/Переход по ссылке справочника: зарегистрирован/);
 const reloaded=runtime({value:true},Object.fromEntries(rt.values));
 assert.deepEqual(Array.from(reloaded.api.snapshot(),a=>a.referenceOpened),[undefined,true,false]);
 console.log("Neutral reference-link marker true/false/legacy unknown retained, assigned excluded, scores/due plan unchanged.");
})();

(function experimentalQueue(){
 const now=Date.now()-86400000*20,day=86400000;
 const rt=runtime({value:true});
 const add=(id,topic,correct)=>emit(rt,"pp:scenario-complete",{id,topic,level:1,correct,total:100,completedAt:now,elapsedSeconds:12,decisions:[]});
 add("s031","bleed",50);add("s001","cpr",90);add("s003","safety",100);
 const raw=rt.values.get("pp-adaptive-learning-v1"), summary=JSON.stringify(rt.api.summary());
 assert.equal(rt.api.plan(now).due[0].topic,"bleed");
 for(const [topic,days] of [["bleed",1],["cpr",7],["safety",14]]){
   const boundary=now+days*day;
   assert.equal(rt.api.plan(boundary-1,true).later.find(x=>x.topic===topic).dueAt,boundary);
   assert.ok(rt.api.plan(boundary,true).due.some(x=>x.topic===topic));
 }
 assert.equal(rt.api.summary().find(x=>x.topic==="cpr").dueAt,now+3*day);
 assert.equal(rt.api.summary().find(x=>x.topic==="safety").dueAt,now+7*day);
 assert.equal(JSON.stringify(rt.api.summary()),summary);
 assert.equal(rt.values.get("pp-adaptive-learning-v1"),raw);
 assert.match(rt.root.innerHTML,/Попыток: 1 · Среднее по последним: 1 · Последняя оценка: 50%/);
 const off=runtime({value:false});assert.doesNotMatch(off.root.innerHTML,/pp-adaptive-experiment/);
 assert.equal(off.api.plan(now,true).due.length,0);
 console.log("Experimental queue deterministic 24/168/336-hour boundaries; unchanged default plan/bytes and consent gating PASS.");
})();

(function privateBackupParsing(){
 const rt=runtime({value:true});const at=Date.now()-1000;
 emit(rt,"pp:scenario-complete",{id:"s031",topic:"bleed",title:"Synthetic",level:1,correct:1,total:1,elapsedSeconds:1,completedAt:at,decisions:[]});
 const record=rt.api.snapshot()[0],text=JSON.stringify({format:"pp-adaptive-private-backup",version:1,attempts:[record]});
 assert.equal(rt.api.parsePrivateBackup(text).length,1);
 for(const invalid of [text.replace('"version":1','"version":1,"version":1'),text.replace('"version":1','"version":2'),text.replace('"version":1','"version":1,"generation":"foreign"'),text+"\n",JSON.stringify({format:"pp-adaptive-private-backup",version:1,attempts:[record,record]}),text.replace(String(at),String(Date.now()+dayForBackup())),text.replace("Synthetic","\\ud800"),text.replace('"level":1','"level":4')])
  assert.throws(()=>rt.api.parsePrivateBackup(invalid));
 function dayForBackup(){return 86400000;}
 assert.equal(rt.api.snapshot().length,1);
 console.log("Private backup parser: canonical v1, duplicate keys/IDs, foreign epoch, future date, malformed UTF-16 and invalid attempt rejected.");
})();
