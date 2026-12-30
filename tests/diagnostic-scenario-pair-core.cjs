"use strict";
const assert=require("node:assert/strict"),{scenarioCatalogue,scenarioPair}=require("../js/diagnostic-pair-core.js");
const banks=[require("../scenarios/bank.json"),require("../en/scenarios/bank.json"),require("../zh/scenarios/bank.json")];
const normalized=banks.map(scenarioCatalogue);
for(const cat of normalized){assert.equal(cat.topics.length,10);assert.equal(cat.cases.length,100);assert.equal(new Set(cat.cases.map(q=>q.id)).size,100);}
for(const cat of normalized.slice(1))assert.deepEqual(cat.cases.map(q=>[q.id,q.topic,q.level]),normalized[0].cases.map(q=>[q.id,q.topic,q.level]));
let n=0,insufficient=0;
for(const topic of normalized[0].topics)for(const level of [1,2,3]){
 const group=scenarioPair(banks[0],topic.id,level,[]);
 if(group.available<2){assert.equal(topic.id,"poison");assert.equal(level,1);assert.equal(group.available,1);assert.equal(group.reason,"insufficient-cases");insufficient++;continue;}
 assert.equal(group.reason,"choose-two");
 const ids=group.choices.slice(0,2).map(q=>q.id);
 for(const bank of banks){const pair=scenarioPair(bank,topic.id,level,ids);assert.equal(pair.ok,true);assert.deepEqual(pair.pair.map(q=>q.id),ids);assert.ok(pair.pair.every(q=>q.topic===topic.id&&q.level===level));assert.equal(scenarioPair(bank,topic.id,level,[ids[0],ids[0]]).reason,"duplicate-case");assert.equal(scenarioPair(bank,topic.id,level,[ids[0],"k01"]).reason,"outside-group");}
 n++;
}
assert.equal(n,29);assert.equal(insufficient,1);
assert.throws(()=>scenarioCatalogue({...banks[0],items:banks[0].items.concat(banks[0].items[0])}));
assert.throws(()=>scenarioCatalogue({...banks[0],items:[{...banks[0].items[0],id:"fake"}]}));
assert.throws(()=>scenarioPair(banks[0],"general",1,[]));assert.throws(()=>scenarioPair(banks[0],"bleed",0,[]));
console.log("Diagnostic base situations: 100 exact IDs RU/EN/ZH, 29 matched declared topic-level groups, poison/basic insufficient1, duplicate/chain/outside/invalid rejected. No content/scoring/equivalence claim.");
