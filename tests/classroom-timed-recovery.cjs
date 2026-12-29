'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),W=require('../lab/classroom/workshop-core.js');
const map={schema:'classroom-kit-v1',kit:'QA',items:[{id:'OBJ-A',cell:1},{id:'OBJ-B',cell:5}]};
test('recover before with no click or wrong click as interrupted, never measured; wrong phase rejected',()=>{
 const blank=W.trialBlank(map,'OBJ-A');
 assert.equal(W.trialRecover(blank,'before').interrupted,true);
 const wrong=W.trialAdd(blank,'before',2,10);
 const recovered=W.trialRecover(wrong,'before');
 assert.deepEqual(recovered.before,[{cell:2,elapsedMs:10}]);assert.equal(W.trialResult(recovered).delta,null);
 assert.throws(()=>W.trialRecover(wrong));assert.throws(()=>W.trialRecover(wrong,'after'));assert.throws(()=>W.trialImport(W.trialSnapshot(wrong)));
});
test('completed before/review resume, after interrupted cannot compute delta; fully measured report recalculates',()=>{
 const before=W.trialAdd(W.trialBlank(map,'OBJ-A'),'before',1,100);
 assert.deepEqual(W.trialRecover(before),before);
 const review=W.trialReview(before);assert.deepEqual(W.trialRecover(review),review);
 const stopped=W.trialRecover(review,'after');assert.equal(W.trialResult(stopped).delta,null);assert.equal(stopped.interrupted,true);
 const done=W.trialAdd(review,'after',1,50),restored=W.trialImport({...W.trialSnapshot(done),result:{delta:999}});
 assert.deepEqual(restored,done);assert.equal(W.trialResult(restored).delta,-50);
 assert.throws(()=>W.trialImport({...W.trialSnapshot(done),scope:'physical'}));assert.throws(()=>W.trialImport({...W.trialSnapshot(done),map:{...map,items:[{id:'OTHER',cell:1}]}}));
});
