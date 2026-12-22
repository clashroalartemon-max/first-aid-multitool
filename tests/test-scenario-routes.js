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

// Guard the subject of the breathing check, the blocked opening and the
// distinction between "save a person" and "save money" across generated cases.
for (const [lang, bank] of [["en", banks[1]], ["zh", banks[2]]]) {
  const first = id => {
    const item = bank.items.find(x => x.id === id);
    return item.scenes[item.start].choices;
  };
  const breathing = first("s043");
  assert.doesNotMatch(JSON.stringify(breathing), /your breathing|your head|您的呼吸/i);
  assert.match(breathing[0].comment, lang === "en" ? /casualty’s breathing/ : /伤员的呼吸/);
  for (const id of ["s068","r059","r146","r233","r320","r378"])
    assert.match(first(id)[0].comment, lang === "en" ? /opening is blocked/ : /开口被堵塞/, id);
  if (lang === "zh") assert.match(first("s089")[0].comment, /救不了伤员/);
  const quiz = require("../" + lang + "/tests/test-04-krovotecheniya.json");
  assert.match(quiz.questions.find(q => q.id === "q10").explanations[2],
    lang === "en" ? /\. Protect the casualty’s head/ : /。应保护伤员的头部/);
}
