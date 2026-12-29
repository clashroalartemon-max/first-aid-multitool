"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{build}=require("../js/diagnostic-pair-core.js");
function bank(locale){
 const folder=path.join(__dirname,"..",locale==="ru"?"":locale,"tests"),index=JSON.parse(fs.readFileSync(path.join(folder,"index.json"))).tests;
 return index.flatMap(t=>{
  const questions=JSON.parse(fs.readFileSync(path.join(folder,t.file))).questions;
  assert.equal(questions.length,t.count);
  return questions.map((q,i)=>({...q,file:t.file,topic:t.topic||t.topics[i]}));
 });
}
function check(result,rows){
 assert.equal(result.ok,true);
 assert.equal(result.formA.length,result.count);assert.equal(result.formB.length,result.count);
 const combined=[...result.formA,...result.formB],keys=combined.map(x=>x.key);
 assert.equal(new Set(keys).size,2*result.count);
 const map=new Map(rows.map(q=>[q.file+"::"+q.id,q]));
 for(const form of [result.formA,result.formB]){
  assert.deepEqual([...new Set(form.map(q=>q.topic))].sort((a,b)=>a-b),result.topics);
  for(const row of form){const q=map.get(row.key);assert.ok(q);assert.equal(q.level,row.level);assert.equal(q.topic,row.topic);assert.equal(q.type,row.type);assert.ok(result.levels.includes(row.level));}
 }
 assert.deepEqual(result.formA.map(q=>[q.topic,q.level,q.type]),result.formB.map(q=>[q.topic,q.level,q.type]));
 const sum=result.strata.reduce((n,row)=>n+row.count,0);assert.equal(sum,result.count);
}
const ru=bank("ru"),en=bank("en"),zh=bank("zh");
assert.equal(ru.length,200);assert.equal(new Set(ru.map(q=>q.id)).size,151);
const all=[ru,en,zh];for(const rows of all){
 assert.equal(new Set(rows.map(q=>q.file+"::"+q.id)).size,200);
 assert.equal(new Set(rows.map(q=>q.text.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim())).size,200);
}
for(const rows of [en,zh])assert.deepEqual(rows.map(q=>[q.file,q.id,q.topic,q.level,q.type]),ru.map(q=>[q.file,q.id,q.topic,q.level,q.type]));
let total=0;
for(const count of [8,9,10,11,12]){
 for(const [topics,levels] of [[[1,2,3,4],[1,2,3]],[[5,6,7,8,9,10,11,12],[1,2,3]],[[1,3,4],[2]],[[13,14,15,16],[1,2,3]]]){
  for(const seed of [0,1,123456789,4294967295]){
   const options={count,topics,levels,seed},first=build(ru,options);
   check(first,ru);assert.deepEqual(build(ru.slice().reverse(),options),first);assert.deepEqual(build(en,options),first);assert.deepEqual(build(zh,options),first);total++;
  }
 }
}
const capacity=build(ru,{count:12,topics:Array.from({length:16},(_,i)=>i+1)});
assert.equal(capacity.ok,false);assert.equal(capacity.reason,"too-many-topics");assert.equal(capacity.availablePairs,78);
assert.deepEqual(capacity.topicCapacity.map(x=>x.pairs),[10,4,9,10,3,4,2,3,2,3,6,4,3,6,3,6]);
const insufficient=build(ru,{count:8,topics:[7]});assert.equal(insufficient.ok,false);assert.equal(insufficient.reason,"insufficient-pairs");assert.equal(insufficient.availablePairs,2);assert.ok(!("formA" in insufficient));
const unpaired=build([], {count:8,topics:[1]});assert.equal(unpaired.reason,"unpaired-topic");assert.equal(unpaired.availablePairs,0);
assert.throws(()=>build(ru,{count:7,topics:[1]}));assert.throws(()=>build(ru,{count:8,topics:[1,1]}));
assert.throws(()=>build(ru,{count:8,topics:[]}));assert.throws(()=>build(ru,{count:8,topics:[1],levels:[4]}));
assert.throws(()=>build(ru.concat(ru[0]),{count:8,topics:[1]}));
assert.throws(()=>build([{...ru[0],file:"teacher-local.json"}],{count:8,topics:[1]}));
assert.throws(()=>build([{...ru[0],type:"unknown"}],{count:8,topics:[1]}));
console.log("Diagnostic pair pure tests: 200 composite IDs each RU/EN/ZH; "+total+" exact 8–12-form configurations (+ reversed bank and both locales), same topic×level×response type, disjoint composite IDs, capacity 78, all insufficiencies explicit; no content/score/psychometric claim.");
