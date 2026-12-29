/* Neutral V5.1/V6 study summaries: exact wire import, order-independent conflict quarantine,
 * no assessment, identity, network or mixed-format decoding. Explicit backup snapshots preserve quarantine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.StudyTeacher=api;})(typeof globalThis==='object'?globalThis:this,()=>{
'use strict';
const LIMIT=50, MAX_BYTES=4096, BACKUP_MAX_BYTES=262144, BACKUP_SCHEMA='plan2-v11-teacher-session-1';
const modes=['solo','trio'],flags=[false,true];
const wires=[{id:'plan2-v5-summary-1',label:'V5.1',orders:['AB','BA']},{id:'plan2-v6-summary-1',label:'V6',orders:['AB','BA','CD','DC','EF','FE','GH','HG']}];
for(const w of wires){Object.freeze(w.orders);Object.freeze(w)}Object.freeze(wires);
const issueKeys=['missed','added','conflicts','unsupported','notUpdated'];
const metricKeys=['matched','missed','added','conflicts','supported','updated'];
const keys=(obj,names)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).sort().join(',')===names;
const number=v=>Number.isSafeInteger(v)&&v>=0;
function parse(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX_BYTES||raw.startsWith('\ufeff'))throw Error('wire');
 const d=JSON.parse(raw);
 if(JSON.stringify(d,null,2)!==raw.replace(/\r\n/g,'\n'))throw Error('wire');
 if(d&&typeof d==='object'&&typeof d.schema==='string'&&!wires.some(w=>w.id===d.schema))throw Error('exercise');
 if(!keys(d,'exercise,mode,order,receipt,rounds,schema')||d.exercise!=='synthetic'||typeof d.receipt!=='string'||!/^[a-f0-9]{24}$/.test(d.receipt)||!modes.includes(d.mode)||!wires.find(w=>w.id===d.schema).orders.includes(d.order)||!Array.isArray(d.rounds)||d.rounds.length!==2)throw Error('schema');
 const rounds=d.rounds.map((r,i)=>{
  if(!keys(r,'added,conflicts,helper,matched,missed,story,supported,updated')||r.story!==d.order[i]||typeof r.helper!=='boolean'||typeof r.updated!=='boolean'||![r.matched,r.missed,r.added,r.conflicts,r.supported].every(number)||r.matched+r.missed!==6||r.added>3||r.supported>3||r.conflicts>Math.min(r.matched,r.added)||r.conflicts<Math.max(0,r.matched+r.added-6))throw Error('round');
  return Object.freeze({story:r.story,matched:r.matched,missed:r.missed,added:r.added,conflicts:r.conflicts,supported:r.supported,helper:r.helper,updated:r.updated});
 });
 return Object.freeze({schema:d.schema,exercise:d.exercise,receipt:d.receipt,mode:d.mode,order:d.order,rounds:Object.freeze(rounds)});
}
function decode(bytes){
 if(!(bytes instanceof ArrayBuffer)&&!(ArrayBuffer.isView(bytes)))throw Error('bytes');
 if(bytes.byteLength>MAX_BYTES)throw Error('limit');
 const v=new Uint8Array(bytes.buffer||bytes,bytes.byteOffset||0,bytes.byteLength);
 if(v.length>=3&&v[0]===239&&v[1]===187&&v[2]===191)throw Error('BOM');
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(v);
}
const values=r=>({matched:r.matched,missed:r.missed,added:r.added,conflicts:r.conflicts,supported:r.supported,updated:Number(r.updated)});
const makeMetrics=()=>Object.fromEntries(metricKeys.map(k=>[k,0]));
const makeIssues=()=>Object.fromEntries(issueKeys.map(k=>[k,0]));
function tallyIssues(counts,r){
 if(r.missed>0)counts.missed++;if(r.added>0)counts.added++;
 if(r.conflicts>0)counts.conflicts++;if(r.supported<3)counts.unsupported++;
 if(!r.updated)counts.notUpdated++;
}
const opportunities=n=>({facts:6*n,claims:3*n,updates:n});
function total(current,metrics){for(const k of metricKeys)current[k]+=metrics[k];}
function summarize(entries){
 let valid=[],quarantined=0;
 for(const val of entries.values()){if(val===null)quarantined++;else valid.push(val)}
 const roundGroups=[],pairs=[];
 for(const wire of wires)for(const mode of modes)for(const order of wire.orders){
  for(let i=0;i<2;i++)for(const helper of flags){
   const records=valid.filter(d=>d.schema===wire.id&&d.mode===mode&&d.order===order&&d.rounds[i].helper===helper);
   const n=records.length,sum=makeMetrics(),issues=makeIssues();for(const d of records){total(sum,values(d.rounds[i]));tallyIssues(issues,d.rounds[i])}
   roundGroups.push({wire:wire.id,mode,order,round:i+1,story:order[i],helper,n,totals:n?sum:null,opportunities:n?opportunities(n):null,issueAttempts:n?issues:null});
  }
  for(const firstHelper of flags)for(const secondHelper of flags){
   const records=valid.filter(d=>d.schema===wire.id&&d.mode===mode&&d.order===order&&d.rounds[0].helper===firstHelper&&d.rounds[1].helper===secondHelper);
   const n=records.length,first=makeMetrics(),second=makeMetrics();for(const d of records){total(first,values(d.rounds[0]));total(second,values(d.rounds[1]))}
   const delta=Object.fromEntries(metricKeys.map(k=>[k,second[k]-first[k]]));
   pairs.push({wire:wire.id,mode,order,firstHelper,secondHelper,n,opportunitiesPerRound:n?opportunities(n):null,round1:n?first:null,round2:n?second:null,round2MinusRound1:n?delta:null});
  }
 }
 return {schema:'plan2-v8-teacher-aggregate-1',exercise:'synthetic',studyWires:wires.map(w=>w.id),acceptedAttempts:valid.length,quarantinedReceipts:quarantined,roundGroups,pairs,limits:{attempts:LIMIT,filesPerBatch:LIMIT},interpretation:'Internal technical summary of synthetic or declared exercise records; no confirmation of independent observation. Direct receipt IDs are omitted, but exact small cells and differences across repeated exports may reveal individual contributions; this is not an anonymity guarantee. Do not publish, share as a public benchmark, or use for ranking or grading. Stories and order differ; no causal inference. No version mixing. Empty cohorts use null; observed zero uses 0. Issue counts are counts of attempts, not individuals.'};
}
function restoreBackup(raw){
 if(typeof raw!=='string'||!raw.length||new TextEncoder().encode(raw).length>BACKUP_MAX_BYTES||raw.startsWith('\ufeff'))throw Error('backup');
 const d=JSON.parse(raw);
 if(JSON.stringify(d,null,2)!==raw.replace(/\r\n/g,'\n')||!keys(d,'entries,schema')||d.schema!==BACKUP_SCHEMA||!Array.isArray(d.entries)||d.entries.length>LIMIT)throw Error('backup');
 const entries=new Map();
 for(const row of d.entries){
  if(!keys(row,'receipt,record')||typeof row.receipt!=='string'||!/^[a-f0-9]{24}$/.test(row.receipt)||entries.has(row.receipt))throw Error('backup');
  const value=row.record===null?null:parse(JSON.stringify(row.record,null,2));
  if(value!==null&&value.receipt!==row.receipt)throw Error('backup');
  entries.set(row.receipt,value);
 }
 return entries;
}
function backupOf(entries){return{schema:BACKUP_SCHEMA,entries:[...entries.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([receipt,record])=>({receipt,record}))}}
function createCollector(){
 let entries=new Map();
 return Object.freeze({
  ingest(input){
   if(!Array.isArray(input)||input.length>LIMIT)throw Error('batch');
   const next=new Map(entries);let fresh=0,repeat=0,conflict=0,bad=0,wrongExercise=0;
   for(const raw of input){
    let d;try{d=parse(typeof raw==='string'?raw:decode(raw));}catch(err){bad++;if(err.message==='exercise')wrongExercise++;continue;}
    if(!next.has(d.receipt)){next.set(d.receipt,d);fresh++}
    else{const old=next.get(d.receipt);if(old&&JSON.stringify(old)===JSON.stringify(d))repeat++;else{if(old!==null)conflict++;next.set(d.receipt,null)}}
   }
   if(next.size>LIMIT)return {committed:false,fresh:0,repeat:0,conflict:0,bad,wrongExercise,badFormat:bad-wrongExercise,known:entries.size};
   entries=next;
   return {committed:true,fresh,repeat,conflict,bad,wrongExercise,badFormat:bad-wrongExercise,known:entries.size};
  },report(){return summarize(entries)},backup(){return backupOf(entries)},
  restore(raw){const next=restoreBackup(raw);entries=next;return summarize(entries)},clear(){entries=new Map()}
 });
}
const LOCAL_SCHEMA='firstaid-study-group-local-v12',LOCAL_MAX_BYTES=BACKUP_MAX_BYTES*2;
const defaults=()=>({wire:'',mode:'',order:'',empty:false});
function filters(v){if(!keys(v,'empty,mode,order,wire')||typeof v.empty!=='boolean'||v.wire!==''&&!wires.some(w=>w.id===v.wire)||v.mode!==''&&!modes.includes(v.mode)||v.order!==''&&!wires.some(w=>w.orders.includes(v.order)))throw Error('filters');return{wire:v.wire,mode:v.mode,order:v.order,empty:v.empty}}
function localSnapshot(collector,selection){return JSON.stringify({schema:LOCAL_SCHEMA,backup:collector.backup(),filters:filters(selection)},null,2)}
function restoreLocal(raw,collector){
 if(typeof raw!=='string'||!raw.length||new TextEncoder().encode(raw).length>LOCAL_MAX_BYTES||raw.startsWith('\ufeff'))throw Error('local backup');
 const x=JSON.parse(raw);
 if(x?.schema!==LOCAL_SCHEMA)return{report:collector.restore(raw),filters:defaults(),legacy:true,filtersRecovered:false};
 if(JSON.stringify(x,null,2)!==raw.replace(/\r\n/g,'\n')||!keys(x,'backup,filters,schema'))throw Error('local backup');
 let selection=defaults(),filtersRecovered=false;
 try{selection=filters(x.filters);filtersRecovered=true}catch{}
 const report=collector.restore(JSON.stringify(x.backup,null,2));
 return{report,filters:selection,legacy:false,filtersRecovered}
}
return Object.freeze({LIMIT,MAX_BYTES,BACKUP_MAX_BYTES,BACKUP_SCHEMA,metricKeys:Object.freeze(metricKeys),issueKeys:Object.freeze(issueKeys),wires,parse,decode,createCollector,LOCAL_SCHEMA,LOCAL_MAX_BYTES,defaults,filters,localSnapshot,restoreLocal});
});
