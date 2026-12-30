"use strict";
const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm");
const src=fs.readFileSync("js/lesson-builder.js","utf8");
const catalog={
 topics: JSON.parse(fs.readFileSync("scenarios/bank.json","utf8")).topics,
 scenarios: JSON.parse(fs.readFileSync("scenarios/index.json","utf8")).items,
 tests: JSON.parse(fs.readFileSync("tests/index.json","utf8")).tests
};
const topic=catalog.topics.find(x=>x.id==="bleed"), test=catalog.tests.find(x=>x.file==="test-04-krovotecheniya.json");
const selection=catalog.scenarios.filter(x=>x.topic===topic.id&&Number(x.level||1)<=2).slice(0,2);
const plan={version:1,title:"QA <план>",group:"QA-GROUP",duration:45,topic:topic.id,topicTitle:topic.title,level:2,test:test.file,scenarios:selection.map(x=>x.id),stages:[{title:"QA этап",description:"Сохранённое описание",minutes:45,href:"tests.html?set="+(catalog.tests.indexOf(test)+1)}],total:45,savedAt:"2026-12-29T17:00:00.000Z"};
const state={maxPlanBytes:512000,ArrayBuffer,TextEncoder,TextDecoder,materialsReady:true,editRevision:0,importing:false,loading:false,assignmentText:(ru)=>ru,currentStages:[{}],...catalog};
let applied=[],status="",answer=true,confirmations=0;
state.applyPlan=p=>applied.push(p);state.say=s=>status=s;state.window={confirm:()=>{confirmations++;return answer}};
vm.runInNewContext(src.slice(src.indexOf("  function validateImportedPlan("),src.indexOf("  function save()")),state);
const validate=(raw)=>state.validateImportedPlan(raw,catalog);
const encode=x=>JSON.stringify(x,null,2);
function file(raw){const a=Buffer.from(raw);return {size:a.length,arrayBuffer:async()=>a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength)}}
(async()=>{
 const raw=encode(plan), validFile=file(raw);
 assert.ok(validFile.size>raw.length,"fixture contains multi-byte UTF-8");
 assert.equal(JSON.stringify(validate(raw)),JSON.stringify(plan));
 assert.equal(JSON.stringify(validate(JSON.stringify(plan))),JSON.stringify(plan));
 assert.equal(JSON.stringify(validate(raw+"\n")),JSON.stringify(plan));
 let rejected=0;
 const bad=[
  "{broken","",raw.replace('"version": 1,','"version": 1,\n  "version": 1,'),
  encode({...plan,version:2}),encode({...plan,level:4}),encode({...plan,duration:90}),
  encode({...plan,topic:"unknown"}),encode({...plan,topicTitle:"wrong"}),
  encode({...plan,scenarios:["missing"]}),encode({...plan,scenarios:[selection[0].id,selection[0].id]}),
  encode({...plan,test:"missing.json"}),encode({...plan,savedAt:"2026-02-30T00:00:00.000Z"}),
  encode({...plan,group:"g".repeat(61)}),encode({...plan,title:""}),encode({...plan,extra:1}),
  encode({...plan,stages:[{...plan.stages[0],minutes:44.5}]}),
  encode({...plan,stages:[{...plan.stages[0],minutes:44}]}),
  encode({...plan,stages:[{...plan.stages[0],href:"javascript:alert(1)"}]}),
  encode({...plan,stages:[{...plan.stages[0],href:"tests.html?set=999"}]}),
  encode({...plan,stages:[{...plan.stages[0],description:"a".repeat(701)}]}),
  encode({...plan,stages:[{...plan.stages[0],description:"\u202e"}]}),
  encode({...plan,stages:[{...plan.stages[0],description:"\ud800"}]}),
  encode({...plan,stages:[{...plan.stages[0],extra:true}]}),
  encode({...plan,stages:[]}),"a".repeat(512001)
 ];
 for(const value of bad){assert.throws(()=>validate(value));rejected++}
 // A rejected file never reaches applyPlan; valid replacement requires explicit accept.
 for(const value of bad){await state.importPlan(file(value));assert.equal(applied.length,0);assert.match(status,/отклонён/)}
 answer=false;await state.importPlan(file(raw));assert.equal(applied.length,0);assert.match(status,/отменён/);
 answer=true;await state.importPlan(file(raw));assert.equal(applied.length,1);assert.equal(JSON.stringify(applied[0]),JSON.stringify(plan));assert.match(status,/Локальная сохранённая копия не изменена/);
 // A size mismatch must reject before confirmation or mutation, even when the bytes form a valid plan.
 const priorConfirmations=confirmations, priorPlan=JSON.stringify(applied[0]);
 for(const size of [2,validFile.size+1]){
  await state.importPlan({...validFile,size});
  assert.equal(confirmations,priorConfirmations);assert.equal(applied.length,1);assert.equal(JSON.stringify(applied[0]),priorPlan);
  assert.match(status,/Размер прочитанного файла не совпадает с выбранным/);assert.equal(state.importing,false);
 }
 // Invalid bytes and pending read with edit in progress preserve the plan.
 await state.importPlan(file(Buffer.from([0xc3,0x28])));assert.equal(applied.length,1);assert.match(status,/отклонён/);
 let complete;const pending=state.importPlan({size:validFile.size,arrayBuffer:()=>new Promise(r=>{complete=r})});
 state.editRevision++;complete(await file(raw).arrayBuffer());await pending;assert.equal(applied.length,1);assert.match(status,/изменён во время чтения/);
 state.loading=true;let reads=0;await state.importPlan({size:validFile.size,arrayBuffer:async()=>{reads++;return file(raw).arrayBuffer()}});assert.equal(reads,0);assert.equal(applied.length,1);assert.match(status,/окончания загрузки плана/);assert.equal(state.importing,false);state.loading=false;
 state.materialsReady=false;await state.importPlan(file(raw));assert.equal(applied.length,1);assert.match(status,/каталога/);
 console.log("Lesson import: 3 encodings, "+rejected+" rejected malformed inputs (no mutation), explicit confirmation, UTF-8 rejection, two read-size mismatch rejections before confirmation, in-flight edit and missing-catalog guards.");
})().catch(e=>{console.error(e);process.exitCode=1});
