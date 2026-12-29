(function(root,factory){const c=factory();if(typeof module==='object'&&module.exports)module.exports=c;else root.FA_REVIEW_CORE=c;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const outcomes=new Set(['pass','fail','blocked','skip']);
const modes=new Set(['owner','physical','independent','expert']);
const keys=(o,list)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===list.length&&list.every(k=>Object.hasOwn(o,k));
function normalizeRecord(x,ids){
 if(!keys(x,['id','outcome','mode','at','note'])||!ids.has(x.id)||!outcomes.has(x.outcome)||!modes.has(x.mode)||typeof x.note!=='string'||x.note.length>300||/[\u0000-\u001f]/u.test(x.note)||typeof x.at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x.at))throw Error('record');
 const d=new Date(x.at);if(!Number.isFinite(d.getTime())||d.toISOString()!==x.at)throw Error('date');
 return {id:x.id,outcome:x.outcome,mode:x.mode,at:x.at,note:x.note};
}
function pack(meta,records){
 const ids=new Set(meta.tasks.map(x=>x.id)),seen=new Set();
 if(!Array.isArray(records)||records.length>ids.size)throw Error('count');
 const out=records.map(x=>{const r=normalizeRecord(x,ids);if(seen.has(r.id))throw Error('duplicate');seen.add(r.id);return r;}).sort((a,b)=>a.id.localeCompare(b.id,'en'));
 return {schema:meta.schema,digest:meta.digest,records:out};
}
function dump(meta,records){return JSON.stringify(pack(meta,records));}
function parse(meta,bytes){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength>420000||bytes.byteLength<2||bytes[0]===239&&bytes[1]===187&&bytes[2]===191)throw Error('size or BOM');
 const str=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 const parsed=JSON.parse(str);if(!keys(parsed,['schema','digest','records'])||parsed.schema!==meta.schema||parsed.digest!==meta.digest)throw Error('version');
 // Only files exported by this tool are accepted; canonical encoding rejects duplicate keys and noncanonical formatting; schema validation only, not provenance or authentication.
 const canonical=dump(meta,parsed.records);
 if(str!==canonical&&str!==canonical+'\n')throw Error('canonical');
 return pack(meta,parsed.records).records;
}
function totals(tasks,records,plan){const count={pending:0,pass:0,fail:0,blocked:0,skip:0},map=new Map(records.map(r=>[r.id,r]));for(const t of tasks){if(plan!=='all'&&t.plan!==plan)continue;const r=map.get(t.id);count[r?r.outcome:'pending']++;}return count;}
function summary(meta,records){
 const normalized=pack(meta,records).records,map=new Map(normalized.map(r=>[r.id,r]));
 const plans=['II','90'].map(plan=>{
  const tasks=meta.tasks.filter(t=>t.plan===plan),classification={};
  for(const task of tasks)classification[task.baseline]=(classification[task.baseline]||0)+1;
  return {plan,total:tasks.length,baselineClassification:classification,personalOutcomes:totals(meta.tasks,normalized,plan),
   marked:tasks.filter(t=>map.has(t.id)).map(t=>{const r=map.get(t.id);return {id:t.id,outcome:r.outcome,mode:r.mode};})};
 });
 return {schema:'fa-owner-review-summary-1',baseline:meta.baseline,digest:meta.digest,formalAcceptance:false,
  provenance:'PERSONAL_SELF_REPORTED_MARKS_NOT_FORMAL_ACCEPTANCE',plans};
}
return Object.freeze({pack,dump,parse,totals,summary});
});
