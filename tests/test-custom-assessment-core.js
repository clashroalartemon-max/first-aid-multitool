"use strict";
const assert=require("node:assert/strict");
const t=require("node:test");
const c=require("../js/custom-assessment-core.js");
const source={id:"test-1",title:"Synthetic",minutes:1,thresholds:{pass:33,good:67,excellent:100},questions:Array.from({length:3},()=>({text:"Placeholder?",options:["Right","Wrong"],correct:0}))};
let {assignment:a,key:k}=c.create(source);
const report=(answers={},status="completed",finishedAt=60000)=>c.makeReport(a,{code:"К-1",startedAt:0,finishedAt,status,answers});
t("keeps answers and thresholds in teacher key only",()=>{
  assert.deepEqual(Object.keys(a),["kind","version","id","title","minutes","questions"]);
  for(const q of a.questions) assert.equal(q.options.find(o=>o.id===k.correct[q.id]).text,"Right");
  assert.notEqual(a,k.assignment);
  assert.deepEqual(c.parseAssignment(JSON.parse(JSON.stringify(a))),a);
  assert.deepEqual(c.parseKey(JSON.parse(JSON.stringify(k))),k);
});
t("grades exact ratios, omissions and inclusive thresholds",()=>{
  assert.deepEqual(c.grade(k,report({q1:k.correct.q1,q2:k.correct.q2})),{score:2,total:3,percent:67,grade:3});
  assert.equal(c.grade(k,report(k.correct)).grade,5);
  assert.equal(c.grade(k,report()).grade,2);
  assert.equal(c.grade(k,report({}, "expired")).grade,2);
  assert.deepEqual(c.parseReport(JSON.parse(JSON.stringify(report()))),report());
});
t("rejects malformed schemas, unsafe IDs, extra fields and time mismatches",()=>{
  assert.throws(()=>c.parseAssignment({...a,thresholds:k.thresholds}));
  assert.throws(()=>c.create({...source,minutes:0}));
  assert.throws(()=>c.create({...source,thresholds:{pass:33,good:33,excellent:100}}));
  assert.throws(()=>report({q1:"o99"}));
  assert.throws(()=>report(JSON.parse('{"__proto__":"o1"}')));
  assert.throws(()=>report({}, "expired",59999));
  assert.throws(()=>report({}, "completed",60001));
  assert.throws(()=>c.grade(k,{...report(),assignmentId:"other"}));
  assert.throws(()=>c.parseAssignment(Object.create(a)));
  assert.throws(()=>c.parseAssignment({...a,get title(){throw Error("getter executed");}}),/Invalid assessment data/);
});
