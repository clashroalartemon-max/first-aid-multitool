#!/usr/bin/env node
/* Root-only nonclinical metadata for the teacher's lesson constructor. */
"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const file="scenarios/lesson-topics.json";
function expected(root){
  const bank=JSON.parse(fs.readFileSync(path.join(root,"scenarios/bank.json"),"utf8"));
  assert.ok(Number.isSafeInteger(bank.version)&&bank.version>0,"Invalid scenario bank version");
  assert.ok(Array.isArray(bank.topics)&&bank.topics.length>0,"Invalid scenario topic list");
  const topics=bank.topics.map(item=>{
    assert.ok(item&&typeof item.id==="string"&&item.id&&typeof item.title==="string"&&item.title,"Invalid scenario topic metadata");
    return {id:item.id,title:item.title};
  });
  assert.equal(new Set(topics.map(item=>item.id)).size,topics.length,"Duplicate scenario topic id");
  return JSON.stringify({version:bank.version,topics},null,2)+"\n";
}
function verify(root){
  assert.equal(fs.readFileSync(path.join(root,file),"utf8"),expected(root),"Lesson topic metadata is stale; regenerate with node tools/lesson_topics.cjs --write");
}
if(require.main===module){
  const root=path.resolve(__dirname,"..");
  if(process.argv[2]==="--write")fs.writeFileSync(path.join(root,file),expected(root));
  else assert.equal(process.argv[2],"--verify","Use --write or --verify");
  verify(root);console.log("Ordered root lesson-topic metadata verified.");
}
module.exports={verify};
