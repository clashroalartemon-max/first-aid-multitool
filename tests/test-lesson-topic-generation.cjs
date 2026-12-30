'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {verify}=require('../tools/lesson_topics.cjs'),root=path.resolve(__dirname,'..');
const bankFile='scenarios/bank.json',metaFile='scenarios/lesson-topics.json';
verify(root);const bank=JSON.parse(fs.readFileSync(path.join(root,bankFile),'utf8')),meta=JSON.parse(fs.readFileSync(path.join(root,metaFile),'utf8'));
assert.deepEqual(meta,{version:bank.version,topics:bank.topics.map(({id,title})=>({id,title}))});
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'pp-lesson-topics-qa-'));
try{fs.mkdirSync(path.join(temp,'scenarios'));fs.copyFileSync(path.join(root,bankFile),path.join(temp,bankFile));fs.copyFileSync(path.join(root,metaFile),path.join(temp,metaFile));verify(temp);
 for(const change of [m=>{m.topics[0].title='QA stale'},m=>{m.topics.reverse()},m=>{m.version++},m=>{m.topics[0].extra='QA extra'},m=>{m.topics.pop()}]){const altered=JSON.parse(JSON.stringify(meta));change(altered);fs.writeFileSync(path.join(temp,metaFile),JSON.stringify(altered,null,2)+'\n');assert.throws(()=>verify(temp),/Lesson topic metadata is stale/)}
}finally{fs.rmSync(temp,{recursive:true,force:true})}
console.log('PASS exact ordered root topic id/title/version projection; stale title/order/version/extra field/missing entry rejected.');
