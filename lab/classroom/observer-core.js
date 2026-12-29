/* Synthetic observation rehearsal: separate packets, explicit missing evidence, no grades. */
((root,factory)=>{if(typeof module==='object'&&module.exports)module.exports=factory();else root.NeutralObserver=factory()})(globalThis,()=>{
'use strict';
const SCHEMA='classroom-observation-neutral-v1',EXERCISE='ST-K7-v1',LIMIT=50,MAX_BYTES=4096;
const demos=Object.freeze(['D01','D02','D03','D04','D05']);
const criteria=Object.freeze(['source','time','unconfirmed','revision']);
const marks=Object.freeze(['self','prompt','notDone','notSeen']);
function exact(o,k){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k}
function validate(d){
 if(!exact(d,'demo,exercise,marks,observer,phase,schema,target')||d.schema!==SCHEMA||d.exercise!==EXERCISE||!['A','B'].includes(d.observer)||!demos.includes(d.demo)||!['first','repeat'].includes(d.phase))throw Error('Неверные поля условного наблюдения');
 const selected=d.phase==='first'?criteria:[d.target];
 if(d.phase==='first'?d.target!==null:!criteria.includes(d.target))throw Error('Неверный фрагмент');
 if(!exact(d.marks,[...selected].sort().join(','))||selected.some(c=>!marks.includes(d.marks[c])))throw Error('Выберите явный вариант по каждому критерию');
 return {schema:SCHEMA,exercise:EXERCISE,observer:d.observer,demo:d.demo,phase:d.phase,target:d.target,marks:Object.fromEntries(selected.map(c=>[c,d.marks[c]]))};
}
function parse(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('Лимит файла');
 const data=JSON.parse(raw);
 if(JSON.stringify(data,null,2)!==raw.replace(/\r\n/g,'\n'))throw Error('Неверный или неоднозначный формат JSON');
 return validate(data)
}
const key=d=>[d.demo,d.phase,d.target||'-',d.observer].join(':');
function compare(a,b){
 if(a===null||b===null||a===undefined||b===undefined)return 'missingPacket';
 if(a==='notSeen'&&b==='notSeen')return 'bothNotSeen';
 if(a==='notSeen'||b==='notSeen')return 'oneNotSeen';
 return a===b?'agree':'disagree'
}
function collector(){
 let records=new Map();
 function get(demo,phase,target,observer){return records.get([demo,phase,target||'-',observer].join(':'))}
 function status(demo,phase,target,c){
  const a=get(demo,phase,target,'A'),b=get(demo,phase,target,'B');
  return {a:a?.marks[c]??null,b:b?.marks[c]??null,conflict:a===null||b===null};
 }
 function summarize(){
  // First phase includes all five planned demonstrations (never invent values for unobserved).
  const rows=[];const counts={agree:0,disagree:0,bothNotSeen:0,oneNotSeen:0,missingPacket:0,conflict:0};
  for(const demo of demos)for(const criterion of criteria){
   const {a,b,conflict}=status(demo,'first',null,criterion);const outcome=conflict?'conflict':compare(a,b);counts[outcome]++;
   const rep=status(demo,'repeat',criterion,criterion);const repeatPresent=get(demo,'repeat',criterion,'A')!==undefined||get(demo,'repeat',criterion,'B')!==undefined;
   // A repeat is displayed, never used instead of the original. It is not comparable without a valid observed original.
   const repeat=repeatPresent?{...rep,outcome:rep.conflict?'conflict':compare(rep.a,rep.b),originalComparable:outcome==='agree'||outcome==='disagree'}:null;
   rows.push({demo,criterion,first:{a,b,outcome},repeat});
  }
  const comparable=counts.agree+counts.disagree;
  return {schema:'classroom-observation-neutral-aggregate-v1',exercise:EXERCISE,scope:'neutral-training-only',packetCount:[...records.values()].filter(Boolean).length,quarantined:[...records.values()].filter(v=>v===null).length,counts,comparable,agreement:comparable?{numerator:counts.agree,denominator:comparable}:null,rows}
 }
 return {ingest(input){
  if(!Array.isArray(input)||input.length>LIMIT)throw Error('Слишком много файлов');
  const staged=new Map(records);let added=0,repeat=0,conflict=0,bad=0;
  for(const raw of input){let d;try{d=parse(raw)}catch{bad++;continue}const k=key(d);
   if(!staged.has(k)){staged.set(k,d);added++}
   else if(staged.get(k)&&JSON.stringify(staged.get(k))===JSON.stringify(d))repeat++;
   else{if(staged.get(k)!==null)conflict++;staged.set(k,null)}
  }
  if(staged.size>LIMIT)return {committed:false,added:0,repeat:0,conflict:0,bad,known:records.size};
  records=staged;return {committed:true,added,repeat,conflict,bad,known:records.size}
 },report:summarize,clear(){records=new Map()}}
}
return Object.freeze({SCHEMA,EXERCISE,LIMIT,MAX_BYTES,demos,criteria,marks,validate,parse,compare,collector})
});
