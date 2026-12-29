'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),G=require('../lab/groups/teacher-core.js'),O=require('../lab/classroom/observer-core.js');
const sample=receipt=>JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode:'trio',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
test('exact small cells retained with internal warning and no direct receipt/filter identifiers',()=>{
 const c=G.createCollector(),a='a'.repeat(24),b='b'.repeat(24);c.ingest([sample(a)]);
 const first=c.report();assert.equal(first.schema,'plan2-v8-teacher-aggregate-1');assert.equal(first.acceptedAttempts,1);
 assert.deepEqual(Object.keys(first).sort(),['acceptedAttempts','exercise','interpretation','limits','pairs','quarantinedReceipts','roundGroups','schema','studyWires'].sort());
 assert.match(first.interpretation,/Internal technical summary/);assert.match(first.interpretation,/exact small cells and differences across repeated exports/);assert.match(first.interpretation,/not an anonymity guarantee/);assert.match(first.interpretation,/Do not publish/);
 assert.ok(!JSON.stringify(first).includes(a));assert.ok(!Object.hasOwn(first,'filters'));
 c.ingest([sample(b)]);const second=c.report();assert.equal(second.acceptedAttempts,2);assert.ok(!JSON.stringify(second).includes(a)&&!JSON.stringify(second).includes(b));assert.equal(second.interpretation,first.interpretation);
 const p1=first.pairs.find(x=>x.n),p2=second.pairs.find(x=>x.n);assert.equal(p1.n,1);assert.equal(p2.n,2);assert.equal(p2.round1.matched-p1.round1.matched,4);
 assert.ok(JSON.stringify(c.backup()).includes(a)&&JSON.stringify(c.backup()).includes(b));assert.ok(!Object.hasOwn(c.backup(),'interpretation'));
});
test('observer aggregate preserves exact declared marks/denominator, no new fields or identity claims',()=>{
 const c=O.collector(),packet=observer=>JSON.stringify(O.validate({schema:O.SCHEMA,exercise:O.EXERCISE,observer,demo:'D01',phase:'first',target:null,marks:{source:'self',time:'notSeen',unconfirmed:'notSeen',revision:'notSeen'}}),null,2);
 c.ingest([packet('A'),packet('B')]);const r=c.report();assert.equal(r.packetCount,2);assert.deepEqual(r.agreement,{numerator:1,denominator:1});assert.equal(r.counts.bothNotSeen,3);
 assert.deepEqual(Object.keys(r).sort(),['schema','exercise','scope','packetCount','quarantined','counts','comparable','agreement','rows'].sort());
});
