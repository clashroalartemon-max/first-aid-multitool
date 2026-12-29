(function(root){
"use strict";
function tokens(raw){return String(raw||"").split(/[\s,;]+/u).map(x=>x.trim().toLowerCase()).filter(Boolean);}
function lookup(raw,byId){
 const seen=new Set(),known=[],unknown=[],duplicates=[];
 for(const id of tokens(raw)){
  if(seen.has(id)){if(!duplicates.includes(id))duplicates.push(id);continue;}
  seen.add(id);if(byId.has(id))known.push(byId.get(id));else unknown.push(id);
 }
 return {known,unknown,duplicates,empty:seen.size===0};
}
function compare(data,rawRoutes,rawQuestions,setFiles,rawPlanned){
 const routeMap=new Map(data.routes.map(r=>[r.id,r])), qMap=new Map(data.questions.map(q=>[q.key,q]));
 const past=lookup(rawRoutes,routeMap), previous=lookup(rawQuestions,qMap), planned=lookup(rawPlanned,routeMap);
 const bases=new Set(past.known.map(r=>r.baseId)), previousKeys=new Set(previous.known.map(q=>q.key));
 const sets=new Set(setFiles), selected=data.questions.filter(q=>sets.has(q.file));
 const rows=selected.map(q=>{
  const fam=q.familiarity.filter(x=>bases.has(x.baseId)), opts=previous.known.filter(x=>q.options&&q.options===x.options), stems=previous.known.filter(x=>q.stem===x.stem);
  const related=data.similarity.filter(([a,b])=>(a===q.key&&previousKeys.has(b))||(b===q.key&&previousKeys.has(a)));
  return {q,baseIds:[...new Set(fam.map(x=>x.baseId))],start:fam.some(x=>x.start),options:fam.some(x=>x.options)||opts.length>0,routeBoth:fam.some(x=>x.start&&x.options),sameQuestion:previousKeys.has(q.key),literalStem:stems.length>0,semanticCandidate:related.length>0,related};
 });
 const warned=rows.filter(isWarning);
 const replacements=row=>data.questions.filter(q=>q.topic!=null&&q.topic===row.q.topic&&q.key!==row.q.key&&!previousKeys.has(q.key)&&!q.familiarity.some(f=>bases.has(f.baseId))&&!previous.known.some(p=>p.stem===q.stem||q.options&&q.options===p.options)&&!data.similarity.some(([a,b])=>(a===q.key&&previousKeys.has(b))||(b===q.key&&previousKeys.has(a))));
 return {past,previous,planned,bases:[...bases],rows,warned,replacements,plannedFamiliar:planned.known.filter(r=>bases.has(r.baseId)),
  missingSets:[...sets].filter(f=>!data.sets.some(s=>s.file===f))};
}
function isWarning(row){return row.start||row.options||row.sameQuestion||row.literalStem||row.semanticCandidate;}
function reserveCandidates(data,result,topic){
 const known=new Set(result.bases);
 return data.routes.filter(r=>r.id===r.baseId&&(!topic||r.topic===topic)).map(r=>({id:r.id,topic:r.topic,title:r.title,reportedEarlier:known.has(r.id)}));
}
function protocol(data,result,decisions,reserve={}){
 return {schema:1,release:data.release,language:data.language,routes:result.past.known.map(r=>r.id),starts:result.bases,planned:result.planned.known.map(r=>r.id),
  sets:[...new Set(result.rows.map(r=>r.q.file))],previousQuestions:result.previous.known.map(q=>q.key),
  reserve:Object.entries(reserve).filter(([id,d])=>d?.selected&&data.routes.some(r=>r.id===id&&r.baseId===id)).map(([id,d])=>({baseId:id,reason:String(d.reason||"").slice(0,500),reportedEarlier:result.bases.includes(id)})),
  questions:result.rows.filter(r=>isWarning(r)||decisions[r.q.key]?.semantic||decisions[r.q.key]?.action).map(r=>({file:r.q.file,id:r.q.id,ordinal:r.q.ordinal,baseIds:r.baseIds,start:r.start,options:r.options,routeBoth:r.routeBoth,sameQuestion:r.sameQuestion,literalStem:r.literalStem,semanticCandidate:r.semanticCandidate,decision:decisions[r.q.key]||null})),
  unresolved:{unknownRoutes:result.past.unknown,unknownQuestions:result.previous.unknown,missingSets:result.missingSets,unknownPlanned:result.planned.unknown}};
}
root.PP_BANK_REVIEW={compare,protocol,isWarning,lookup,reserveCandidates};
})(globalThis);
