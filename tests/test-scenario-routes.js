"use strict";
const assert=require("node:assert/strict");
require("../js/scenario-routes.js");
const banks=["ru","en","zh"].map(lang=>PP_ROUTES.expand(require("../"+(lang==="ru"?"":lang+"/")+"scenarios/bank.json"),lang));
const shape = bank=>bank.items.map(item=>{
  const steps=item.steps||[item.start];
  assert.ok([1,3,4,5].includes(steps.length));
  return [item.id,item.level,item.topic,steps.map((key,i)=>{
    const scene=item.scenes[key];
    assert.ok(scene.caption);
    assert.equal(scene.choices.filter(c=>c.correct).length,1);
    const ids=scene.choices.map(c=>{
      assert.ok(c.source && c.text && c.comment);
      const next=item.scenes[c.next];
      assert.equal(next.end,true);
      assert.equal(next.verdict,c.correct);
      assert.equal(next.continues||undefined,steps[i+1]);
      return [c.next,c.correct];
    });
    return [key,ids];
  })];
});
const standard=shape(banks[0]);
for(const bank of banks){
  assert.deepEqual(shape(bank),standard);
  assert.equal(new Set(bank.items.map(s=>s.id)).size,500);
  assert.equal(bank.items.filter(s=>s.steps).length,400);
  const topics=bank.topics.map(t=>t.id);
  const multi=bank.items.filter(s=>s.steps);
  const set=PP_ROUTES.sample(multi,topics,20,arr=>arr.slice().reverse());
  assert.equal(new Set(set.slice(0,10).map(s=>s.topic)).size,10);
  assert.equal(new Set(set.map(s=>s.id)).size,20);
  assert.equal(new Set(multi.map(s=>s.steps.map(k=>s.scenes[k].caption).join("|"))).size,400);
  console.log("500 unique IDs, 400 distinct decision sequences", multi.reduce((n,s)=>(n[s.steps.length]=(n[s.steps.length]||0)+1,n),{}));
}
