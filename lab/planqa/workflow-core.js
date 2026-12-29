(function(root,factory){if(typeof module==='object')module.exports=factory();else root.PlanWorkflow=factory()})(globalThis,()=>{'use strict'
const schema='PLANII-WORKFLOW-1',edition='SYNTHETIC-ORGANIZER-3',maxBytes=200000,maxRecords=80;
const roles=['A','B'],exercises=['EX-01','EX-02','EX-03'],sources=['S1','S2','S3'],decisions=['confirm','reject','unclear'],questions=['S1-known','S2-known','S3-change','unknown','other'],codes=['S1','S2','S3'];
const labels=Object.freeze({'S1-known':'Что было известно А?','S2-known':'Что было известно Б?','S3-change':'Что изменилось после сверки?','unknown':'Какой факт неизвестен?','other':'Другое (не кодируем предположением)'});
const scope='local-neutral-rehearsal';
function fail(msg){throw Error(msg)}
function shape(o,keys){if(!o||Array.isArray(o)||Object.getPrototypeOf(o)!==Object.prototype||keys.length!==Object.keys(o).length||keys.some(k=>!Object.hasOwn(o,k)))fail('Неполная или неизвестная структура');return o}
function text(s,n=400,optional=false){if(typeof s!=='string'||s.length>n||!optional&&!s.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(s)||/[\ud800-\udfff]/u.test(s))fail('Недопустимый текст');return s}
function one(v,choices){if(!choices.includes(v))fail('Недопустимый вариант');return v}
function integer(v,from,to){if(!Number.isInteger(v)||v<from||v>to)fail('Число вне границ');return v}
function key(v){if(typeof v!=='string'||!/^W-[0-9A-F]{16}$/.test(v))fail('Неверный код назначения');return v}
function participant(v){if(typeof v!=='string'||!/^P-(0[1-9]|[1-9][0-9])$/.test(v))fail('Код участника P-01…P-99');return v}
function team(v){if(typeof v!=='string'||!/^T-(0[1-9]|[1-9][0-9])$/.test(v))fail('Код команды T-01…T-99');return v}
function bool(v){if(typeof v!=='boolean')fail('Неверный признак');return v}
function array(v,max,fn,identity=null){if(!Array.isArray(v)||v.length>max)fail('Слишком много записей');const out=v.map(fn);if(identity&&new Set(out.map(identity)).size!==out.length)fail('Повторная запись');return out}
function roleset(v){return array(v,2,x=>one(x,roles),x=>x)}
const variants=Object.freeze({source:Object.freeze({role:'source',criterion:'SOURCE-1',source:'S1',text:'Отметить источник и не заменять неизвестный факт догадкой.'}),communication:Object.freeze({role:'communication',criterion:'COMM-1',source:'S3',text:'Объяснить, когда факт стал известен, и передать его без добавлений.'})});
function taskFields(kind,o){if(kind==='review'){shape(o,['phrase','readingA','readingB']);const a=text(o.readingA),b=text(o.readingB);if(a.trim()===b.trim())fail('Два чтения должны различаться');return {phrase:text(o.phrase),readingA:a,readingB:b}}
if(kind==='question'){shape(o,['predicted','baseline']);return {predicted:array(o.predicted,questions.length,x=>one(x,questions),x=>x),baseline:array(o.baseline,questions.length,x=>one(x,questions),x=>x)}}
if(kind==='month'){shape(o,['month','exercise','participants']);if(typeof o.month!=='string'||!/^20\d\d-(0[1-9]|1[0-2])$/.test(o.month))fail('Неверный месяц');const p=array(o.participants,80,participant,x=>x);if(!p.length)fail('Добавьте хотя бы один анонимный код');return {month:o.month,exercise:one(o.exercise,exercises),participants:p}}
if(kind==='mentor'){shape(o,['question','source','boundary']);if(o.boundary!==true)fail('Подтвердите границы наставника');return {question:text(o.question),source:one(o.source,sources),boundary:true}}
if(kind==='discipline'){shape(o,['exercise']);return {exercise:one(o.exercise,exercises)}}
if(kind==='judge'){shape(o,['team','exercise']);return {team:team(o.team),exercise:one(o.exercise,exercises)}}
fail('Неизвестный вид назначения')}
function assignment(o){shape(o,['kind','id','edition','data']);if(o.edition!==edition)fail('Несовместимая версия');return {kind:one(o.kind,['review','question','month','mentor','discipline','judge']),id:key(o.id),edition,data:taskFields(o.kind,o.data)}}
function create(kind,id,data){return assignment({kind,id,edition,data})}
function slot(a,v){if(a.kind==='review'||a.kind==='judge')return one(v,roles);if(a.kind==='discipline')return one(v,Object.keys(variants));if(a.kind==='month')return one(participant(v),a.data.participants);if(a.kind==='mentor')return one(v,['teacher']);if(a.kind==='question')return one(v,['observer']);fail('Недопустимая роль')}
function payload(a,o){const k=a.kind;
 if(k==='review'){shape(o,['decision','comment','elapsedMs']);return {decision:one(o.decision,decisions),comment:text(o.comment),elapsedMs:integer(o.elapsedMs,0,10800000)}}
 if(k==='question'){shape(o,['observations']);return {observations:array(o.observations,questions.length,x=>one(x,questions),x=>x)}}
 if(k==='month'){shape(o,['first','firstSource','returned','second','secondSource']);const returned=bool(o.returned);const first=text(o.first),firstSource=one(o.firstSource,codes),second=text(o.second,400,true),secondSource=one(o.secondSource,['',...codes]);if(returned&&(!second.trim()||!secondSource)||!returned&&(second||secondSource))fail('Повтор должен содержать обоснование и источник, незавершённый повтор не является возвратом');return {first,firstSource,returned,second,secondSource}}
 if(k==='mentor'){shape(o,['status','note','source']);return {status:one(o.status,['needs-review','resolved']),note:text(o.note),source:one(o.source,sources)}}
 if(k==='discipline'){shape(o,['criterion','source','rating','comment','conflict']);return {criterion:one(o.criterion,['SOURCE-1','COMM-1']),source:one(o.source,sources),rating:one(o.rating,['observed','not-observed','uncertain']),comment:text(o.comment),conflict:bool(o.conflict)}}
 if(k==='judge'){shape(o,['explanation','clarification','difficulty','reason']);return {explanation:integer(o.explanation,0,5),clarification:integer(o.clarification,0,5),difficulty:one(o.difficulty,['comparable','review']),reason:text(o.reason)}}
 fail('Неизвестный вид')}
function packet(o){shape(o,['schema','scope','type','assignment','slot','payload']);if(o.schema!==schema||o.scope!==scope)fail('Несовместимый формат');const a=assignment(o.assignment),s=slot(a,o.slot),type=one(o.type,['assignment','submission']);
 if(type==='assignment'){if(o.payload!==null)fail('Пакет назначения не содержит результата');return {schema,scope,type,assignment:a,slot:s,payload:null}}
 const p=payload(a,o.payload);if(a.kind==='discipline'&&(p.criterion!==variants[s].criterion||p.source!==variants[s].source))fail('Критерий/источник не соответствуют назначенной дисциплине');return {schema,scope,type,assignment:a,slot:s,payload:p}}
function issue(a,s){return packet({schema,scope,type:'assignment',assignment:a,slot:s,payload:null})}
function submit(p,data){const a=packet(p);if(a.type!=='assignment')fail('Нужен пакет назначения');return packet({...a,type:'submission',payload:data})}
function empty(){return {schema,scope,edition,assignments:[],submissions:[]}}
function normalize(o){shape(o,Object.keys(empty()));if(o.schema!==schema||o.scope!==scope||o.edition!==edition)fail('Несовместимый комплект');const assignments=array(o.assignments,maxRecords,assignment,a=>a.id);const teams=assignments.filter(x=>x.kind==='judge').map(x=>x.data.team);if(new Set(teams).size!==teams.length)fail('Повторная команда');const subs=array(o.submissions,1600,packet,p=>p.assignment.id+'|'+p.slot+'|'+JSON.stringify(p.payload));for(const p of subs){const a=assignments.find(x=>x.id===p.assignment.id);if(p.type!=='submission'||!a||JSON.stringify(a)!==JSON.stringify(p.assignment))fail('Ответ не соответствует назначению')}return {schema,scope,edition,assignments,submissions:subs}}
function encode(v){const normalized=Object.hasOwn(v,'type')?packet(v):normalize(v),s=JSON.stringify(normalized,null,2)+'\n';if(new TextEncoder().encode(s).length>maxBytes)fail('Файл превышает 200 КБ');return s}
function decode(s){if(typeof s!=='string'||s.length>maxBytes||new TextEncoder().encode(s).length>maxBytes)fail('Файл превышает 200 КБ');let v;try{v=JSON.parse(s)}catch{fail('Некорректный JSON')};const out=Object.hasOwn(v,'type')?packet(v):normalize(v);if(encode(out)!==s)fail('Импортируйте неизменённый канонический файл');return out}
function addAssignment(state,a){const s=normalize(state),x=assignment(a);if(s.assignments.some(y=>y.id===x.id))fail('Назначение уже существует');if(x.kind==='judge'&&s.assignments.some(y=>y.kind==='judge'&&y.data.team===x.data.team))fail('Команда уже существует');const out=normalize({...s,assignments:s.assignments.concat(x)});encode(out);return out}
function receive(state,p){const s=normalize(state),x=packet(p);if(x.type!=='submission')fail('Нужен пакет результата');const a=s.assignments.find(y=>y.id===x.assignment.id);if(!a||JSON.stringify(a)!==JSON.stringify(x.assignment))fail('Назначение не совпадает');const current=s.submissions.filter(y=>y.assignment.id===a.id&&y.slot===x.slot);if(current.some(y=>JSON.stringify(y)===JSON.stringify(x)))return {state:s,status:'duplicate'};
 // Monthly first and later return are separately retained. A return packet received
 // alone cannot establish that the coordinator received the first answer.
 const out=normalize({...s,submissions:s.submissions.concat(x)});encode(out);
 const slotState=slotResult(a,x.slot,out.submissions);
 return {state:out,status:slotState.status==='conflict'?'conflict':slotState.status==='waiting-first'?'waiting-first':a.kind==='month'&&slotState.data?.returned?'returned':'accepted'}}
function slotResult(a,id,submissions){
 const ps=submissions.filter(x=>x.assignment.id===a.id&&x.slot===id);
 if(!ps.length)return {id,status:'missing',data:null};
 if(a.kind!=='month')return {id,status:ps.length===1?'received':'conflict',data:ps.length===1?ps[0].payload:null};
 const first=ps.filter(x=>!x.payload.returned),later=ps.filter(x=>x.payload.returned);
 if(first.length>1||later.length>1)return {id,status:'conflict',data:null};
 if(!first.length)return {id,status:'waiting-first',data:null};
 if(!later.length)return {id,status:'received',data:first[0].payload};
 const before=first[0].payload,after=later[0].payload;
 return before.first===after.first&&before.firstSource===after.firstSource?{id,status:'received',data:after}:{id,status:'conflict',data:null}}
function slots(state,assignmentId){const a=state.assignments.find(x=>x.id===assignmentId);if(!a)fail('Назначение не найдено');const ids=a.kind==='review'||a.kind==='judge'?roles:a.kind==='discipline'?Object.keys(variants):a.kind==='month'?a.data.participants:a.kind==='mentor'?['teacher']:['observer'];return ids.map(id=>slotResult(a,id,state.submissions))}
function ratio(n,d){return d?n/d:null}
function report(input){const s=normalize(input),all=s.assignments.map(a=>({a,slots:slots(s,a.id)}));const by=k=>all.filter(x=>x.a.kind===k);const valid=x=>x.slots.every(y=>y.status==='received');
 const reviewers=by('review'),pairs=reviewers.filter(valid),agree=pairs.filter(x=>x.slots[0].data.decision===x.slots[1].data.decision),confirmed=pairs.filter(x=>x.slots.every(y=>y.data.decision==='confirm')),elapsed=pairs.flatMap(x=>x.slots.map(y=>y.data.elapsedMs));
 const review={assigned:reviewers.length,paired:pairs.length,agree:agree.length,confirmed:confirmed.length,agreementRatio:ratio(agree.length,pairs.length),confirmedRatio:ratio(confirmed.length,pairs.length),elapsedCount:elapsed.length,meanMs:elapsed.length?elapsed.reduce((n,x)=>n+x,0)/elapsed.length:null};
 const obs=by('question').filter(valid),question={assigned:by('question').length,observedRounds:obs.length,observed:0,predictedHits:0,baselineHits:0};for(const x of obs){const actual=x.slots[0].data.observations;question.observed+=actual.length;question.predictedHits+=actual.filter(y=>x.a.data.predicted.includes(y)).length;question.baselineHits+=actual.filter(y=>x.a.data.baseline.includes(y)).length}question.predictionCoverage=ratio(question.predictedHits,question.observed);question.baselineCoverage=ratio(question.baselineHits,question.observed);
 const months=by('month').flatMap(x=>x.slots),first=months.filter(y=>y.status==='received'),returned=first.filter(y=>y.data.returned);const month={assigned:months.length,first:first.length,returned:returned.length,returnRatio:ratio(returned.length,first.length),waitingFirst:months.filter(x=>x.status==='waiting-first').length,conflicts:months.filter(x=>x.status==='conflict').length};
 const mentors=by('mentor'),answered=mentors.filter(valid),mentor={assigned:mentors.length,answered:answered.length,resolved:answered.filter(x=>x.slots[0].data.status==='resolved').length};
 const disciplines=by('discipline'),complete=disciplines.filter(valid),discipline={assigned:disciplines.length,paired:complete.length,conflict:complete.filter(x=>x.slots.some(y=>y.data.conflict)).length};
 const judges=by('judge'),rows=judges.map(x=>{const v=x.slots.map(y=>y.data);let status='pending',total=null;if(x.slots.some(y=>y.status==='conflict'))status='conflict';else if(valid(x)){if(v.some(y=>y.difficulty!=='comparable'))status='difficulty-review';else if(v[0].explanation!==v[1].explanation||v[0].clarification!==v[1].clarification)status='judge-disagreement';else {status='agreed';total=v[0].explanation+v[0].clarification}}return {team:x.a.data.team,exercise:x.a.data.exercise,status,total,rank:null}});const rankable=rows.length>0&&rows.every(x=>x.total!==null);if(rankable){rows.sort((a,b)=>b.total-a.total||a.team.localeCompare(b.team));for(const x of rows)x.rank=1+rows.findIndex(y=>y.total===x.total)}const judge={assigned:rows.length,agreed:rows.filter(x=>x.status==='agreed').length,rankable,rows};
 return {review,question,month,mentor,discipline,judge,conflicts:all.flatMap(x=>x.slots).filter(x=>x.status==='conflict').length}}
function transcript(expected,actual,confirmed){const e=text(expected,160),a=text(actual,800,true);if(confirmed!==true)fail('Подтвердите результат прослушивания');const tokens=x=>x.toLocaleLowerCase('ru').match(/[\p{L}\p{N}]+/gu)||[];const et=tokens(e),at=tokens(a);if(!et.length)fail('Нет контрольных слов');const counts=s=>s.reduce((m,x)=>(m.set(x,(m.get(x)||0)+1),m),new Map());const actualCounts=counts(at),expectedCounts=counts(et),missing=[],extra=[];for(const [x,n] of expectedCounts)for(let i=0;i<Math.max(0,n-(actualCounts.get(x)||0));i++)missing.push(x);for(const [x,n] of actualCounts)for(let i=0;i<Math.max(0,n-(expectedCounts.get(x)||0));i++)extra.push(x);return {expectedTokens:et.length,actualTokens:at.length,missing,extra,exactSequence:JSON.stringify(et)===JSON.stringify(at),method:'manual-confirmed-token-check-not-ASR'}}
return Object.freeze({schema,scope,edition,maxBytes,roles,questions,labels,exercises,sources,variants,create,assignment,packet,issue,submit,empty,normalize,encode,decode,addAssignment,receive,slots,report,transcript})
})
