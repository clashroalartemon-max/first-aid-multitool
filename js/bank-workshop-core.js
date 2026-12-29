/* Neutral educational workshop; no first-aid guidance, assessment mutation or persistence. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PP_BANK_WORKSHOP=Object.freeze(api);})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const confidence=['low','medium','high'],categories=['notice','term','order','other'];
const assert=(ok,msg)=>{if(!ok)throw new Error(msg);};
const text=v=>typeof v==='string'&&v.trim().length>0&&v.length<=500;
const one=(v,a)=>a.includes(v);
const result=(decision,reason)=>decision?(reason?'both':'decision-only'):(reason?'reason-only':'neither');
function preCode(value){const norm=String(value??'').trim().normalize('NFKC').toLowerCase();if(['a','а'].includes(norm))return 'a';if(['b','б','в'].includes(norm))return 'b';if(['?','unknown','неизвестно','не знаю','未知','信息不足'].includes(norm))return 'unknown';throw new Error('invalid-before');}
function startAttempt(id,conf,own,pre){assert(text(id)&&one(conf,confidence)&&text(own)&&one(pre,['a','b','unknown']),'invalid-before');return {id,confidence:conf,own:own.trim(),pre,stage:'before',changed:false};}
function reveal(a){assert(a.stage==='before','invalid-stage');return {...a,stage:'revealed'};}
function answer(a,choice,why,expected,expectedWhy,category){
 assert(a.stage==='revealed'&&one(choice,['a','b','unknown'])&&one(why,['fact','assumption','order'])&&one(expected,['a','b','unknown'])&&one(expectedWhy,['fact','assumption','order']),'invalid-answer');
 const d=choice===expected,r=why===expectedWhy;assert(d&&r||one(category,categories),'missing-error-category');
 // Return explicitly enumerated fields: the initial free wording isn't kept in the completed record.
 return {id:a.id,stage:'completed',confidence:a.confidence,changed:choice!==a.pre,decisionCorrect:d,reasonCorrect:r,combination:result(d,r),category:d&&r?null:category,next:d&&r?'transfer':category==='notice'?'notice-practice':category==='term'?'glossary-practice':category==='order'?'sequence-practice':'review-practice'};
}
function summarizeAttempts(rows){assert(Array.isArray(rows)&&rows.every(r=>r.stage==='completed'),'incomplete-attempt');
 const priority=r=>r.confidence==='high'&&(!r.decisionCorrect||!r.reasonCorrect)?0:(!r.decisionCorrect||!r.reasonCorrect)?1:2;
 const sorted=rows.map((r,i)=>({r,i})).sort((a,b)=>priority(a.r)-priority(b.r)||a.i-b.i).map(x=>x.r);
 return {total:rows.length,changed:rows.filter(r=>r.changed).length,highConfidenceErrors:rows.filter(r=>priority(r)===0).length,decisionOnly:rows.filter(r=>r.combination==='decision-only').length,ordered:sorted};
}
function pairDiff(a,b){assert(a&&b&&Object.keys(a).length&&Object.keys(a).sort().join()===Object.keys(b).sort().join(),'invalid-pair');return Object.keys(a).filter(k=>a[k]!==b[k]);}
function transfer(a,b,answers){const changes=pairDiff(a,b);assert(changes.length===1,'pair-not-single-change');
 assert(answers&&one(answers.change,['yes','no','unknown'])&&text(answers.reason)&&text(answers.condition)&&one(answers.conditionMet,['yes','no','unknown']),'missing-transfer');
 return {changedField:changes[0],change:answers.change,conditionMet:answers.conditionMet,manualReview:true}; // no free text retained here
}
function reverse(selected,unknown){const ids=['a','b','c'];assert(Array.isArray(selected)&&selected.length===new Set(selected).size&&selected.every(x=>one(x,ids))&&text(unknown),'invalid-reverse');return {selected:[...selected],unknownPresent:true,manualReview:true};}
function compareTransfer(modes){assert(Array.isArray(modes)&&modes.length===3&&new Set(modes.map(x=>x.mode)).size===3&&modes.every(x=>one(x.mode,['yard','class','station'])&&one(x.choice,['a','b','unknown'])&&text(x.reason)),'invalid-decorations');return {sameChoice:modes.every(r=>r.choice===modes[0].choice),count:3,reasonReviewPending:true};}
function termPair(term,plain,equal){assert(text(term)&&text(plain)&&one(equal,['confirmed','rejected','pending']),'invalid-equivalence');return {status:equal,comparable:equal==='confirmed',technicalOnly:true};}
function grammar(stem,options,flags){assert(text(stem)&&Array.isArray(options)&&options.length>=2&&options.length<=8&&options.every(text)&&Array.isArray(flags)&&flags.length===options.length&&flags.every(x=>one(x,['ok','mismatch','pending'])),'invalid-grammar');return {rows:options.map((value,i)=>({index:i+1,sentence:stem.trim()+' '+value.trim(),status:flags[i]})),allReviewed:flags.every(x=>x!=='pending'),allAllowed:flags.every(x=>x==='ok')};}
function distractors(n,counts,min){assert(Number.isInteger(n)&&n>=1&&n<=100000&&Number.isInteger(min)&&min>=1&&min<=100000&&Array.isArray(counts)&&counts.length>=2&&counts.length<=8&&counts.every(x=>Number.isInteger(x)&&x>=0&&x<=n)&&counts.reduce((s,x)=>s+x,0)===n,'invalid-frequencies');return {n,min,sufficient:n>=min,counts:counts.map((count,i)=>({index:i+1,count,rate:count/n,zeroCandidate:count===0&&n>=min})),technicalOnly:true};}
function blindReview(a,b){assert(a&&b&&a!==b&&one(a.choice,['a','b','c','unknown'])&&one(b.choice,['a','b','c','unknown'])&&text(a.reason)&&text(b.reason)&&one(a.second,['yes','no','unknown'])&&one(b.second,['yes','no','unknown']),'invalid-blind');const agrees=a.choice===b.choice&&a.choice!=='unknown'&&a.second==='no'&&b.second==='no';return {agreement:agrees,blocked:!agrees,clinicalValidation:false,manualApprovalRequired:true};}
function paraphrases(rows){assert(Array.isArray(rows)&&rows.length===5&&rows.every(r=>text(r.paraphrase)&&one(r.category,['same','different','unknown'])),'need-five-paraphrases');let counts={same:0,different:0,unknown:0};for(const r of rows)counts[r.category]++;return {n:5,...counts,requiresRevision:counts.different+counts.unknown>0,manualReview:true};}
function validateDataset(rows){assert(Array.isArray(rows)&&rows.length>0&&rows.length<=1000,'bad-dataset');const keys=new Set();for(const r of rows){assert(r&&text(r.id)&&text(r.version)&&r.answers&&typeof r.answers==='object'&&!Array.isArray(r.answers)&&Object.keys(r.answers).length&&Object.keys(r.answers).length<=100&&Object.entries(r.answers).every(([k,v])=>/^[a-zA-Z0-9_-]{1,60}$/.test(k)&&one(v,['a','b','c','unknown'])),'bad-attempt');const k=r.version+'\0'+r.id;assert(!keys.has(k),'duplicate-attempt');keys.add(k);}return rows;}
function score(row,key){const questions=Object.keys(key);assert(questions.length>0,'empty-key');assert(questions.every(q=>Object.prototype.hasOwnProperty.call(row.answers,q)),'missing-answer');return questions.reduce((n,q)=>n+(key[q].includes(row.answers[q])?1:0),0)/questions.length;}
function validateKey(key){assert(key&&typeof key==='object'&&!Array.isArray(key)&&Object.keys(key).length>0&&Object.entries(key).every(([k,v])=>/^[a-zA-Z0-9_-]{1,60}$/.test(k)&&Array.isArray(v)&&v.length>0&&new Set(v).size===v.length&&v.every(x=>one(x,['a','b','c']))),'bad-key');return key;}
function appeal(rows,key,version,q,accepted,approved){validateDataset(rows);validateKey(key);assert(text(version)&&Object.prototype.hasOwnProperty.call(key,q)&&one(accepted,['a','b','c']),'bad-appeal');assert(approved===true,'approval-needed');
 assert(!key[q].includes(accepted),'already-accepted');const newKey={...key,[q]:[...key[q],accepted]};const affected=rows.filter(r=>r.version===version);assert(affected.length>0,'no-version-match');
 const out=affected.map(r=>({id:r.id,before:score(r,key),after:score(r,newKey)}));return {version,question:q,accepted,affected:affected.length,changed:out.filter(x=>x.before!==x.after).length,rows:out,synthetic:true,writes:0};}
function sensitivity(rows,key,version,threshold){validateDataset(rows);validateKey(key);assert(typeof threshold==='number'&&Number.isFinite(threshold)&&threshold>=0&&threshold<=1&&text(version)&&Object.keys(key).length>=2,'bad-sensitivity');
 const affected=rows.filter(r=>r.version===version);assert(affected.length>0,'no-version-match');const avg=k=>affected.reduce((n,r)=>n+score(r,k),0)/affected.length,base=avg(key);
 const alternatives=Object.keys(key).map(q=>{const reduced=Object.fromEntries(Object.entries(key).filter(([k])=>k!==q)),mean=avg(reduced);return {question:q,mean,decisionChanged:(mean>=threshold)!==(base>=threshold)};});
 return {n:affected.length,base,threshold,alternatives,synthetic:true,manualReview:true,writes:0};}
return Object.freeze({preCode,startAttempt,reveal,answer,summarizeAttempts,pairDiff,transfer,reverse,compareTransfer,termPair,grammar,distractors,blindReview,paraphrases,appeal,sensitivity});
});
