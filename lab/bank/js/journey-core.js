/* Neutral synthetic training only. No clinical/legal content, production bank, identity, score writes. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PP_NEUTRAL_JOURNEY=Object.freeze(api);})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const KEY='pp-plan2-v5-neutral-journey',SCHEMA='pp-neutral-journey-v1',PIN='f89cfcd46a2b460e80285a1e8fa0d809c57de35ef403d24f52d01911ae07c3f0',REF_VERSION='DEMO-REFERENCE-2026.12.29.1',LANGS=['ru','en','zh'];
const phases=['first','loss','second','complete'],answers=['old','other','clarify'],lossOptions=['current','place','time'];
function need(test,code){if(!test)throw new Error(code);}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function exact(value,keys){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>own(value,k));}
const validGeneration=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v);
function makeGeneration(){let g;try{g=globalThis.crypto.randomUUID();}catch{throw new Error('store-lock');}need(validGeneration(g),'store-lock');return g;}
function blank(generation=null){return {schema:SCHEMA,generation,revision:0,phase:'first',first:null,loss:null,second:null};}
function valid(s){need(exact(s,['schema','generation','revision','phase','first','loss','second'])&&s.schema===SCHEMA&&(s.generation===null||validGeneration(s.generation))&&Number.isInteger(s.revision)&&s.revision>=0&&s.revision<=3&&s.phase===phases[s.revision],'bad-record');for(const [i,field,options] of [[1,'first',answers],[2,'loss',lossOptions],[3,'second',answers]])need(s.revision>=i?options.includes(s[field]):s[field]===null,'bad-record');return s;}
function decode(raw){if(raw===null)return blank();need(typeof raw==='string'&&raw.length<=250,'bad-record');let s;try{s=JSON.parse(raw);}catch{throw new Error('bad-record');}valid(s);need(validGeneration(s.generation)&&raw===JSON.stringify({schema:s.schema,generation:s.generation,revision:s.revision,phase:s.phase,first:s.first,loss:s.loss,second:s.second}),'bad-record');return s;}
function advance(s,value){valid(s);const rule={first:['first',answers],loss:['loss',lossOptions],second:['second',answers]}[s.phase];need(rule&&rule[1].includes(value),'bad-transition');const next={...s,[rule[0]]:value,revision:s.revision+1,phase:phases[s.revision+1]};return valid(next);}
function review(s){valid(s);need(s.phase==='complete','not-complete');return {first:s.first==='clarify',lostFact:s.loss==='current',transfer:s.second==='clarify',technicalOnly:true};}
function readRaw(storage){try{return storage.getItem(KEY);}catch{throw new Error('store-read');}}
function open(storage){const raw=readRaw(storage);return {raw,state:decode(raw)};}
function assertSnapshot(storage,snapshot){need(snapshot&&typeof snapshot==='object'&&own(snapshot,'raw'),'bad-snapshot');need(readRaw(storage)===snapshot.raw,'stale-record');}
function commit(storage,snapshot,value){assertSnapshot(storage,snapshot);const current=decode(snapshot.raw),next=advance({...current,generation:current.generation||makeGeneration()},value),raw=JSON.stringify(next);try{storage.setItem(KEY,raw);}catch{throw new Error('store-write');}need(readRaw(storage)===raw,'stale-record');return {raw,state:next};}
async function exclusive(locks,action){need(locks&&typeof locks.request==='function'&&typeof action==='function','store-lock');return locks.request(KEY,{mode:'exclusive'},lock=>{need(lock&&lock.mode==='exclusive','store-lock');return action();});}
function restart(storage,raw,confirmed){need(confirmed===true,'confirmation-required');assertSnapshot(storage,{raw});const state=blank(makeGeneration()),nextRaw=JSON.stringify(state);try{storage.setItem(KEY,nextRaw);}catch{throw new Error('store-write');}need(readRaw(storage)===nextRaw,'stale-record');return {raw:nextRaw,state};}
function refText(v){return typeof v==='string'&&v.trim().length>0&&v.length<=700;}
function languageMap(v,predicate){return exact(v,LANGS)&&LANGS.every(l=>predicate(v[l]));}
function validateReference(s){need(exact(s,['version','cards'])&&s.version===REF_VERSION&&Array.isArray(s.cards)&&s.cards.length===2,'bad-reference');const ids=new Set();for(const c of s.cards){need(exact(c,['id','title','text','terms'])&&['current-label','shown-fact'].includes(c.id)&&!ids.has(c.id)&&languageMap(c.title,refText)&&languageMap(c.text,refText)&&languageMap(c.terms,v=>Array.isArray(v)&&v.length>0&&v.length<=12&&v.every(refText)),'bad-reference');ids.add(c.id);}return s;}
async function verifyReference(bytes,digest){need(bytes instanceof Uint8Array&&bytes.byteLength>0&&bytes.byteLength<=8192&&typeof digest==='function','bad-reference');need(await digest(bytes)===PIN,'reference-integrity');let s;try{s=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw new Error('bad-reference');}return validateReference(s);}
function normalize(v){return v.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');}
function search(s,lang,q){validateReference(s);need(LANGS.includes(lang)&&typeof q==='string'&&q.length<=100,'bad-search');q=normalize(q);if(!q)return [];return s.cards.filter(c=>[c.title[lang],c.text[lang],...c.terms[lang]].some(w=>normalize(w).includes(q)));}
// Separate session-only source exercise. Its expected conclusions are
// designed for these two fictional cards, not inferred from medical prose.
const CLAIMS={
  ru:["Место предмета зависит от действующей метки.","Если новый факт не указан, прежнее значение точно осталось тем же.","Коробку переставили во вторник."],
  en:["An object's location depends on its current label.","If the new fact is absent, the earlier value is certainly unchanged.","The box was moved on Tuesday."],
  zh:["物品的位置由当前标签决定。","如果缺少新的事实，原值一定保持不变。","箱子是在星期二被移走的。"]
};
const EXPECTED=[["supported","current-label"],["contradicted","shown-fact"],["not-addressed",null]];
function sourceClaim(s,lang,index){
  validateReference(s);need(LANGS.includes(lang)&&Number.isInteger(index)&&index>=0&&index<CLAIMS[lang].length,"bad-claim");
  return {index,claim:CLAIMS[lang][index],version:s.version};
}
function assessClaim(s,lang,index,classification,cardId,quotation){
  sourceClaim(s,lang,index);
  need(["supported","contradicted","not-addressed"].includes(classification)&&
    (cardId===null||typeof cardId==="string")&&typeof quotation==="string"&&quotation.length<=700,"bad-claim-answer");
  const expected=EXPECTED[index], card=s.cards.find(c=>c.id===cardId);
  const classificationCorrect=classification===expected[0];
  // Use exact full definition as a selectable quotation for this deliberately
  // small two-card task. No claim is accepted just because a word matches.
  const sourceCorrect=expected[1]===null?cardId===null&&quotation==="":
    !!card&&card.id===expected[1]&&quotation===card.text[lang];
  return {classificationCorrect,sourceCorrect,complete:classificationCorrect&&sourceCorrect,
    expectedClassification:expected[0],expectedCard:expected[1],technicalOnly:true};
}
return Object.freeze({KEY,PIN,REF_VERSION,blank,valid,decode,advance,review,readRaw,open,commit,exclusive,restart,verifyReference,search,sourceClaim,assessClaim});
});
