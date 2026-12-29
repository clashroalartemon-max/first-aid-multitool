"use strict";
const assert=require("node:assert/strict");
require("../js/classroom-core.js");const c=global.PP_CLASSROOM_CORE;
const parse=(s,max=1000000)=>c.parseStrictJson(s,max);
const dup=/повторяющееся имя поля/,bad=/корректным JSON/,big=/допустимый размер|превышает/;
const valid={a:[{"x":1},{"x":2}],unicode:"Пример 😀",line:"\n",flag:true,none:null,n:-1.2e-4};
assert.deepEqual(parse(JSON.stringify(valid)),valid);
assert.deepEqual(parse("\ufeff\r\n "+JSON.stringify(valid,null,4).replace(/\n/g,"\r\n")+"\r\n\t"),valid);
assert.deepEqual(parse(' { "b" : 2 , "a" : 1 } '),{b:2,a:1});
for(const raw of [
 '{"a":0,"a":1}','{"a":1,"a":1}','{"a":0,"\\u0061":1}',
 '{"nest":[{"x":1,"\\u0078":2}]}','{"\\ud83d\\ude00":1,"😀":2}',
 '{"__proto__":1,"__proto__":2}','{"a":{"b":1,"b":2}}'
]) assert.throws(()=>parse(raw),dup);
assert.deepEqual(parse('{"a":{"x":1},"b":{"x":2}}'),{a:{x:1},b:{x:2}});
for(const raw of ['\ufeff\ufeff{}',' \ufeff{}','{"a":01}','{"a":truex}','{"a":1,}','{"a":"\\q"}','{"a":"x\ny"}','[1,]','{"a":1}xxx',''])assert.throws(()=>parse(raw),bad);
assert.throws(()=>parse("[".repeat(50)+"0"+"]".repeat(50)),/Слишком сложная структура JSON/);
assert.throws(()=>parse("["+Array.from({length:250001},()=>0).join(",")+"]"),/Слишком сложная структура JSON/);
// Exact byte boundary: multibyte labels, surrogate pairs, one BOM.
for(const raw of ['"é"','"😀"','\ufeff{"a":1}']){
 const bytes=new TextEncoder().encode(raw).length;
 assert.doesNotThrow(()=>parse(raw,bytes));assert.throws(()=>parse(raw,bytes-1),big);
}
const quiz={kind:"pp-quiz-result",version:1,file:"test-03-slr-and.json",title:"Synthetic",score:2,total:3,completedAt:1797200000000};
const q0=c.parseQuizResult(JSON.stringify(quiz));
assert.deepEqual(c.parseQuizResult("\ufeff\r\n"+JSON.stringify(quiz,null,4)+"\n"),q0);
assert.throws(()=>c.parseQuizResult(JSON.stringify(quiz).replace('"score":2','"score":0,"\\u0073core":2')),dup);
const scenario={kind:"pp-scenario-result",version:1,scenarioId:"s001",title:"Synthetic",level:1,chain:false,correct:1,total:1,timed:false,elapsedSeconds:1,completedAt:1,decisions:[{text:"Synthetic decision",correct:true,comment:"",source:""}]};
const s0=c.parseScenarioResult(JSON.stringify(scenario));assert.deepEqual(c.parseScenarioResult("\ufeff"+JSON.stringify(scenario,null,1)),s0);
assert.throws(()=>c.parseScenarioResult(JSON.stringify(scenario).replace('"text":"Synthetic decision"','"text":"Changed","te\\u0078t":"Synthetic decision"')),dup);
const {kind,version,...caseRow}=scenario;
const mission={kind:"pp-scenario-mission-result",version:1,reportId:"r-synthetic",assignmentId:"qa-assignment",assignmentTitle:"Synthetic assignment",studentCode:"QA-01",startedAt:1,completedAt:2,elapsedSeconds:1,results:[caseRow,{...caseRow,scenarioId:"s002"}]};
const m0=c.parseScenarioMissionResult(JSON.stringify(mission));assert.deepEqual(c.parseScenarioMissionResult("\ufeff"+JSON.stringify(mission,null,2).replace(/\n/g,"\r\n")),m0);
assert.throws(()=>c.parseScenarioMissionResult(JSON.stringify(mission).replace('"correct":1','"correct":0,"correct":1')),dup);
const backup={version:1,sessions:[{id:"lesson-1",date:"2026-12-29",group:"SYNTH",title:"Synthetic",createdAt:1,students:[{code:"QA-01",scores:[0,null,null,null,null],preTest:0,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]}]}]};
assert.deepEqual(c.parseImport("\ufeff"+JSON.stringify(backup,null,2)),c.normalizeState(backup));
assert.throws(()=>c.parseImport(JSON.stringify(backup).replace('"preTest":0','"preTest":100,"preTest":0')),dup);
for(const [fn,max,raw] of [[c.parseQuizResult,20000,JSON.stringify(quiz)],[c.parseScenarioResult,40000,JSON.stringify(scenario)],[c.parseScenarioMissionResult,150000,JSON.stringify(mission)],[c.parseImport,1000000,JSON.stringify(backup)]]){
 assert.throws(()=>fn(raw+" ".repeat(max)),big);
}
console.log("PASS strict classifier: old valid formatting/whitespace/order/BOM, duplicate escaped aliases nested/top-level across quiz/scenario/mission/backup, malformed/trailing JSON, depth/token bounds and exact UTF-8 bytes including multibyte.");
