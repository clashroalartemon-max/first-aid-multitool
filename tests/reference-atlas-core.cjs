"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {buildAtlasModel,sourceHrefAllowed}=require("../js/reference.js");
require("../js/scenario-routes.js");
const root=path.join(__dirname,"..");
function read(locale,file){return JSON.parse(fs.readFileSync(path.join(root,locale==="ru"?"":locale,file),"utf8"));}
let baseline, linksChecked=0;
for(const lang of ["ru","en","zh"]){
 const methods=read(lang,"data/method-index.json").articles, terms=read(lang,"data/glossary.json").items;
 const bank=PP_ROUTES.expand(read(lang,"scenarios/bank.json"),lang);
 const model=buildAtlasModel(methods,terms,bank);
 assert.equal(model.length,10);
 assert.equal(model.reduce((sum,t)=>sum+t.count,0),bank.items.length);
 assert.equal(bank.items.length,500);
 assert.deepEqual(model.flatMap(t=>t.articles.map(x=>x.id)).sort(),methods.map(x=>x.id).sort());
 const signatures=model.map(t=>[t.id,t.count,t.articles.map(x=>x.id),t.terms.map(x=>x.id),t.examples.map(x=>x.id)]);
 if(!baseline)baseline=signatures;else assert.deepEqual(signatures,baseline);
 for(const topic of model){
  assert.equal(topic.count,bank.items.filter(b=>b.topic===topic.id).length);
  assert.equal(topic.examples.length,3);
  for(const ex of topic.examples)assert.ok(bank.items.some(b=>b.id===ex.id && b.topic===topic.id && b.title===ex.title));
  for(const term of topic.terms)assert.ok(term.links.some(link=>link.href==="scenarios.html?topic="+topic.id || topic.articles.some(m=>link.href==="method.html#"+m.id)));
  for(const m of topic.articles){
   const original=read(lang,m.file);
   assert.equal(original.id,m.id);assert.equal(original.title,m.title);
   for(const link of original.sources){
    assert.ok(sourceHrefAllowed(link.href),lang+" "+m.id+" "+link.href);
    linksChecked++;
   }
  }
 }
}
{
 const methods=read("ru","data/method-index.json").articles, terms=read("ru","data/glossary.json").items;
 const bank=PP_ROUTES.expand(read("ru","scenarios/bank.json"),"ru");
 const duplicate={...methods.find(x=>x.id==="m03")};
 const missingPath={...methods.find(x=>x.id==="m04"),file:"../outside.json"};
 const safe=buildAtlasModel(methods.filter(x=>x.id!=="m04").concat(duplicate,missingPath),terms.concat(terms[0]),{...bank,items:bank.items.concat(bank.items[0])});
 assert.equal(safe.find(t=>t.id==="bleed").articles.length,0);
 assert.ok(!safe.find(t=>t.id==="cpr").articles.some(x=>x.id==="m04"));
 assert.ok(!safe.find(t=>t.id==="pravo").terms.some(x=>x.id===terms[0].id));
 assert.equal(safe.find(t=>t.id===bank.items[0].topic).count,bank.items.filter(b=>b.topic===bank.items[0].topic).length-1);
}
for(const href of ["javascript:alert(1)","data:text/plain,1","//example.org","https://name:pass@example.org","https://example.org\\x","alg.html#../ x","../other.html","http://example.org","https://"])assert.equal(sourceHrefAllowed(href),false,href);
console.log("PASS: atlas 10 topics, 14 articles, 500 cases and identical stable connections in RU/EN/ZH; "+linksChecked+" source links, malformed and duplicate IDs, unsafe source URLs.");
