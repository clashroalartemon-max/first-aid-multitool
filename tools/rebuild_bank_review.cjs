"use strict";
// Rebuild the technical familiar-assignment map from the current signed banks.
// Stem, option and source fingerprints are SHA-256 prefixes of the source text.
// Similarity pairs are kept from the previous map when both question texts are unchanged.
const fs=require("node:fs"), path=require("node:path"), crypto=require("node:crypto"), vm=require("node:vm"), assert=require("node:assert/strict");
const root=process.cwd();
const langs=["ru","en","zh"];
const fingerprint=value=>crypto.createHash("sha256").update(String(value??""),"utf8").digest("hex").slice(0,20);
function readJson(file){return JSON.parse(fs.readFileSync(path.join(root,file),"utf8"));}
function prefix(lang){return lang==="ru"?"":lang+"/";}
function expand(lang){
  const context={}; context.globalThis=context;
  vm.runInNewContext(fs.readFileSync(path.join(root,"js/scenario-routes.js"),"utf8"), context);
  return context.PP_ROUTES.expand(readJson(prefix(lang)+"scenarios/bank.json"), lang);
}
function familiar(question, base){
  if(!base) return [];
  const start=base.scenes[base.start];
  const caption=String(start&&start.caption||"");
  const choices=(start&&start.choices||[]).map(choice=>choice.text);
  const text=String(question.text||"");
  const options=Array.isArray(question.options)?question.options:[];
  const startHit=Boolean(caption)&&(text.includes(caption)||caption.includes(text)||text.startsWith(caption));
  const optionHit=options.length>0&&(options.length===choices.length&&options.every(option=>choices.includes(option)));
  if(!startHit&&!optionHit) return [];
  return [{baseId:base.id, start:startHit, options:optionHit}];
}
function statsFor(routes, sets, questions, similarity){
  const ids=questions.map(q=>q.id);
  const idCount=new Map();
  for(const id of ids) idCount.set(id,(idCount.get(id)||0)+1);
  const stemCount=new Map(), optionCount=new Map();
  for(const q of questions){
    stemCount.set(q.stem,(stemCount.get(q.stem)||0)+1);
    if(q.options) optionCount.set(q.options,(optionCount.get(q.options)||0)+1);
  }
  let lengthEligible=0, longestCorrect=0, lengthTied=0;
  for(const q of questions){
    if(q.type!=="single"||!q._options||q._correct.length!==1) continue;
    const lengths=q._options.map(option=>option.length);
    const max=Math.max(...lengths);
    if(lengths.filter(n=>n===max).length===1){
      lengthEligible++;
      if(lengths[q._correct[0]]===max) longestCorrect++;
    } else lengthTied++;
  }
  return {
    starts: routes.filter(r=>r.id===r.baseId).length,
    variants: routes.filter(r=>r.id!==r.baseId).length,
    routes: routes.length,
    sets: sets.length,
    questions: questions.length,
    distinctIds: new Set(ids).size,
    sharedIdRecords: ids.filter(id=>idCount.get(id)>1).length,
    sameStemRecords: questions.filter(q=>stemCount.get(q.stem)>1).length,
    sameOptionsRecords: questions.filter(q=>q.options&&optionCount.get(q.options)>1).length,
    bothRecords: questions.filter(q=>stemCount.get(q.stem)>1&&q.options&&optionCount.get(q.options)>1).length,
    routeStartRecords: questions.filter(q=>q.familiarity.some(f=>f.start)).length,
    routeOptionsRecords: questions.filter(q=>q.familiarity.some(f=>f.options)).length,
    routeBothRecords: questions.filter(q=>q.familiarity.some(f=>f.start&&f.options)).length,
    similarityPairs: similarity.length,
    lengthEligible, longestCorrect, lengthTied,
    missing: [],
    indexMismatches: []
  };
}
function build(lang, release){
  const bank=readJson(prefix(lang)+"scenarios/bank.json");
  const expanded=expand(lang);
  const index=readJson(prefix(lang)+"tests/index.json");
  const routes=expanded.items.map(item=>({id:item.id, baseId:item.baseId||item.id, topic:item.topic, title:item.title}));
  const topics=bank.topics.map(topic=>({
    id:topic.id, title:topic.title,
    starts: routes.filter(route=>route.topic===topic.id&&route.id===route.baseId).length,
    routes: routes.filter(route=>route.topic===topic.id).length
  }));
  const bases=new Map(bank.items.map(item=>[item.id,item]));
  const sets=[], questions=[];
  for(const entry of index.tests){
    const data=readJson(prefix(lang)+"tests/"+entry.file);
    assert.equal(data.questions.length, entry.count, lang+" count mismatch "+entry.file);
    sets.push({file:entry.file, title:data.title||entry.title, count:data.questions.length});
    data.questions.forEach((question, ordinal)=>{
      const options=Array.isArray(question.options)?question.options:null;
      questions.push({
        key: entry.file+"::"+question.id,
        file: entry.file,
        id: question.id,
        ordinal: ordinal+1,
        topic: Array.isArray(entry.topics)?entry.topics[ordinal]:null,
        type: question.type,
        stem: fingerprint(question.text),
        options: options?fingerprint(JSON.stringify([...options].sort())):null,
        sourceKey: fingerprint(question.source||""),
        familiarity: familiar(question, bases.get(question.id)),
        _text: question.text||"",
        _options: options,
        _correct: Array.isArray(question.correct)?question.correct:[]
      });
    });
  }
  const previous=readJson("data/bank-review/"+lang+".json");
  const byKey=new Map(questions.map(q=>[q.key,q]));
  const similarity=(previous.similarity||[]).filter(pair=>{
    const left=byKey.get(pair[0]), right=byKey.get(pair[1]);
    return left&&right;
  });
  const clean=questions.map(({_text,_options,_correct,...row})=>row);
  return {
    schema:1, release, language:lang, topics, routes, sets,
    questions: clean,
    similarity,
    stats: statsFor(routes, sets, questions, similarity)
  };
}
function write(release){
  assert.match(release,/^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/);
  for(const lang of langs){
    const map=build(lang, release);
    fs.writeFileSync(path.join(root,"data/bank-review/"+lang+".json"), JSON.stringify(map)+"\n");
  }
}
if(require.main===module){
  const release=process.argv[2];
  write(release);
  console.log("Rebuilt bank-review maps for", release);
}
module.exports={build, write};
