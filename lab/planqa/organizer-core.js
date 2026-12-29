(function(root,factory){if(typeof module==='object')module.exports=factory();else root.PlanOrganizer=factory()})(globalThis,()=>{'use strict'
const schema='PLANII-ORGANIZER-1',edition='SYNTHETIC-ORGANIZER-3',maxBytes=200000,maxRows=80;
const roles=Object.freeze(['A','B']), directions=Object.freeze(['source','communication']);
const exercises=Object.freeze([
 Object.freeze({id:'EX-01',title:'Три факта',prompt:'Запишите три установленных факта.',key:'Синяя папка; номер 24; время 10:30. Отдельно различать момент, когда факт стал известен конкретному наблюдателю.'}),
 Object.freeze({id:'EX-02',title:'Неизвестный факт',prompt:'Назовите факт, которого не было в источнике до сравнения записей.',key:'А не знает время, Б не знает номер до обмена записями.'}),
 Object.freeze({id:'EX-03',title:'Обоснование',prompt:'Почему нельзя заменить отсутствие данных догадкой?',key:'Предположение не является установленным фактом; запросить или сопоставить сведения.'})
]);
const story='А видит синюю папку и номер 24. Б видит плакат 10:30. После сравнения записей оба знают время и номер.';
const sources=Object.freeze([
 Object.freeze({id:'S1',text:'А видит синюю папку и номер 24. Время А пока неизвестно.'}),
 Object.freeze({id:'S2',text:'Б видит плакат 10:30. Номер Б пока неизвестен.'}),
 Object.freeze({id:'S3',text:'После сравнения записей А и Б узнают оба факта.'})
]);
function fail(msg){throw Error(msg)}
function shape(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('Неизвестная или неполная структура');return o}
function t(value,n=400,optional=false){if(typeof value!=='string'||value.length>n||!optional&&!value.trim()||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(value)||/[\ud800-\udfff]/u.test(value))fail('Некорректный текст');return value}
function choice(v,set){if(!set.includes(v))fail('Недопустимый вариант');return v}
function int(v,min,max){if(!Number.isInteger(v)||v<min||v>max)fail('Число вне допустимых границ');return v}
function id(v,prefix){if(typeof v!=='string'||!new RegExp('^'+prefix+'-[0-9]{3}$').test(v)||v.endsWith('-000'))fail('Недопустимый код записи');return v}
function team(v){if(typeof v!=='string'||!/^T-(0[1-9]|[1-9][0-9])$/.test(v))fail('Используйте код T-01…T-99');return v}
function month(v){if(typeof v!=='string'||!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(v))fail('Укажите месяц 2000–2099');return v}
function list(v,convert,key){if(!Array.isArray(v)||v.length>maxRows)fail('Слишком много записей');const out=v.map(convert);if(new Set(out.map(key)).size!==out.length)fail('Дублирующаяся запись');return out}
function assess(o){shape(o,['role','decision','comment','minutes']);return {role:choice(o.role,roles),decision:choice(o.decision,['confirm','reject','unclear']),comment:t(o.comment,400),minutes:int(o.minutes,0,180)}}
function editor(o){shape(o,['id','phrase','readingA','readingB','reviews']);const a=t(o.readingA),b=t(o.readingB);if(a.trim()===b.trim())fail('Два чтения должны различаться');return {id:id(o.id,'E'),phrase:t(o.phrase),readingA:a,readingB:b,reviews:list(o.reviews,assess,x=>x.role)}}
function question(o){shape(o,['id','question','source','answer','review']);return {id:id(o.id,'Q'),question:t(o.question),source:choice(o.source,sources.map(x=>x.id)),answer:t(o.answer,800),review:choice(o.review,['pending','needs-work','ready'])}}
function monthRow(o){shape(o,['id','month','exercise','phase','first','second']);const phase=choice(o.phase,['draft','prepared','discussion']),first=t(o.first,400,true),second=t(o.second,400,true);if(phase==='discussion'&&(!first.trim()||!second.trim()||first.trim()===second.trim()))fail('Для обсуждения нужны два разных обоснования');if(phase!=='discussion'&&(first||second))fail('Обоснования доступны только на этапе обсуждения');return {id:id(o.id,'M'),month:month(o.month),exercise:choice(o.exercise,exercises.map(x=>x.id)),phase,first,second}}
function monthList(rows){const values=list(rows,monthRow,x=>x.id);if(new Set(values.map(x=>x.month+'|'+x.exercise)).size!==values.length)fail('Повторная задача месяца');return values}
function mentor(o){shape(o,['id','question','boundary','teacherNote']);if(o.boundary!==true)fail('Подтвердите границы наставника');return {id:id(o.id,'N'),question:t(o.question,400),boundary:true,teacherNote:t(o.teacherNote,400,true)}}
function rub(o){shape(o,['role','criterion','comment','conflict']);return {role:choice(o.role,directions),criterion:t(o.criterion,160),comment:t(o.comment,400),conflict:choice(o.conflict,['clear','conflict'])}}
function interdisciplinary(o){shape(o,['id','exercise','reviews']);return {id:id(o.id,'D'),exercise:choice(o.exercise,exercises.map(x=>x.id)),reviews:list(o.reviews,rub,x=>x.role)}}
function votes(o){shape(o,['role','explanation','clarification','difficulty','reason']);return {role:choice(o.role,roles),explanation:int(o.explanation,0,5),clarification:int(o.clarification,0,5),difficulty:choice(o.difficulty,['comparable','review']),reason:t(o.reason,400)}}
function teamRow(o){shape(o,['team','exercise','votes']);return {team:team(o.team),exercise:choice(o.exercise,exercises.map(x=>x.id)),votes:list(o.votes,votes,x=>x.role)}}
function empty(){return {schema,edition,editors:[],questions:[],months:[],mentors:[],disciplines:[],teams:[]}}
function normalize(o){shape(o,Object.keys(empty()));if(o.schema!==schema||o.edition!==edition)fail('Не поддерживается версия комплекта');return {schema,edition,editors:list(o.editors,editor,x=>x.id),questions:list(o.questions,question,x=>x.id),months:monthList(o.months),mentors:list(o.mentors,mentor,x=>x.id),disciplines:list(o.disciplines,interdisciplinary,x=>x.id),teams:list(o.teams,teamRow,x=>x.team)}}
function encode(o){const json=JSON.stringify(normalize(o),null,2)+'\n';if(new TextEncoder().encode(json).length>maxBytes)fail('Комплект превышает 200 КБ');return json}
function decode(s){if(typeof s!=='string'||s.length>maxBytes||new TextEncoder().encode(s).length>maxBytes)fail('Файл превышает 200 КБ');let data;try{data=JSON.parse(s)}catch{fail('Некорректный JSON')};const result=normalize(data);if(encode(result)!==s)fail('Импортируйте неизменённый канонический экспорт (дубли ключей, перестановка или форматирование недопустимы)');return result}
function nextId(rows,prefix){const used=new Set(rows.map(x=>x.id));for(let i=1;i<=999;i++){const value=prefix+'-'+String(i).padStart(3,'0');if(!used.has(value))return value}fail('Нет свободных кодов')}
function update(state,kind,key,value){const s=normalize(state);if(!['editors','questions','months','mentors','disciplines','teams'].includes(kind))fail('Неизвестная операция');const k=kind==='teams'?'team':'id';const i=s[kind].findIndex(x=>x[k]===key);if(value===null){if(i<0)fail('Запись не найдена');s[kind].splice(i,1)}else{if(value[k]!==key)fail('Код записи не совпадает');if(i<0)s[kind].push(value);else s[kind][i]=value}return normalize(s)}
function advanceMonth(row,phase,first='',second=''){const r=monthRow(row);if(!((r.phase==='draft'&&phase==='prepared')||(r.phase==='prepared'&&phase==='discussion')))fail('Переходите по одному этапу');return monthRow({...r,phase,first,second})}
function replaceRole(rows,row){const out=rows.filter(x=>x.role!==row.role);out.push(row);return out.sort((a,b)=>a.role.localeCompare(b.role))}
function editorReport(o){const e=editor(o);const result=e.reviews.length!==2?'pending':e.reviews.every(x=>x.decision==='confirm')?'confirmed':e.reviews.every(x=>x.decision==='reject')?'rejected':'disagreement';return {id:e.id,result,totalMinutes:e.reviews.reduce((s,x)=>s+x.minutes,0)}}
function editorSummary(state){const rows=normalize(state).editors.map(editorReport),paired=rows.filter(r=>r.result!=='pending'),confirmed=paired.filter(r=>r.result==='confirmed');return {paired:paired.length,confirmed:confirmed.length,ratio:paired.length?confirmed.length/paired.length:null,minutes:paired.reduce((s,x)=>s+x.totalMinutes,0),simulation:true}}
function disciplineReport(o){const d=interdisciplinary(o);return d.reviews.some(x=>x.conflict==='conflict')?'conflict':d.reviews.length!==2?'pending':'separate-local-assessments'}
function teamResult(row){const r=teamRow(row);if(r.votes.length!==2)return {team:r.team,status:'pending',total:null};const [a,b]=r.votes;if(a.difficulty!=='comparable'||b.difficulty!=='comparable')return {team:r.team,status:'difficulty-review',total:null};if(a.explanation!==b.explanation||a.clarification!==b.clarification)return {team:r.team,status:'judge-disagreement',total:null};return {team:r.team,status:'agreed-locally',total:a.explanation+a.clarification,explanation:a.explanation,clarification:a.clarification}}
function standings(state){const results=normalize(state).teams.map(teamResult);const complete=results.length>0&&results.every(r=>r.total!==null);if(!complete)return {complete:false,rows:results.map(r=>({...r,rank:null}))};results.sort((a,b)=>b.total-a.total||a.team.localeCompare(b.team));return {complete:true,rows:results.map((r,i)=>({...r,rank:i===0?1:1+results.findIndex(x=>x.total===r.total)}))}}
// Counts describe records in one local neutral exercise, not unique participants.
function aggregateSummary(state){
 const s=normalize(state),e=editorSummary(s),questions=s.questions,months=s.months,mentors=s.mentors,disciplines=s.disciplines,teams=s.teams;
 const result=[
  {id:'18.3-confirmed',numerator:e.confirmed,denominator:e.paired},
  {id:'18.5-ready',numerator:questions.filter(x=>x.review==='ready').length,denominator:questions.length},
  {id:'19.1-prepared',numerator:months.filter(x=>x.phase!=='draft').length,denominator:months.length},
  {id:'19.1-discussion',numerator:months.filter(x=>x.phase==='discussion').length,denominator:months.length},
  {id:'19.4-note',numerator:mentors.filter(x=>x.teacherNote.trim()).length,denominator:mentors.length},
  {id:'20.1-two-roles',numerator:disciplines.filter(x=>x.reviews.length===2).length,denominator:disciplines.length},
  {id:'20.1-conflict',numerator:disciplines.filter(x=>x.reviews.some(r=>r.conflict==='conflict')).length,denominator:disciplines.length},
  {id:'20.2-agreed',numerator:teams.filter(x=>teamResult(x).status==='agreed-locally').length,denominator:teams.length}
 ];return result.map(x=>({...x,ratio:x.denominator?x.numerator/x.denominator:null}));
}
function aggregateCSV(state){return 'scope,metric,numerator,denominator,ratio\n'+aggregateSummary(state).map(x=>['local-synthetic-records',x.id,x.numerator,x.denominator,x.ratio===null?'':x.ratio.toFixed(6)].join(',')).join('\n')+'\n'}
const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lessonLengths=Object.freeze([15,45,90]);
const lessonPhases=Object.freeze(['Вход','Самостоятельная сверка','Ролевая отработка','Разбор','Проверка и резерв']);
const timings=Object.freeze({15:Object.freeze([2,3,4,4,2]),45:Object.freeze([5,8,15,12,5]),90:Object.freeze([10,15,30,25,10])});
const lessonTasks=Object.freeze(['EX-01: каждый выписывает известные факты, отдельно помечает неизвестное.','EX-02: отметить, какие сведения недоступны наблюдателю до обмена.','Роли А и Б раздельно сверяют карточки S1 и S2, меняются ролями; сверка с S3 только после ответа.','EX-03: обосновать, почему предположение не равно факту. Ведущий открывает отдельный ключ и обсуждает расхождения.','Повторная сверка на другой роли; бумажные листы S1–S3 и пустая тетрадь, если устройство недоступно.']);
function lessonTemplate(minutes){
 if(!lessonLengths.includes(minutes))fail('Выберите 15, 45 или 90 минут');
 const total=timings[minutes].reduce((a,b)=>a+b,0);if(total!==minutes)fail('Неверная длительность');
 let end=0;const blocks=timings[minutes].map((n,i)=>{const start=end;end+=n;return {phase:lessonPhases[i],start,end,task:lessonTasks[i]}});
 return {edition,minutes,goal:'Различить известный факт, неизвестное и факт после сверки; без медицинского содержания.',materials:'Карточки S1–S3, отдельный ключ преподавателя, пустая тетрадь, ручки; браузер с локальным комплектом по возможности.',reserve:'Хранить первое решение на листе; при смене устройства отметить новую попытку. Результаты реальной группы не вводить в технический пример.',blocks}
}
function printLesson(minutes){
 const lesson=lessonTemplate(minutes),rows=lesson.blocks.map(b=>'<tr><th scope="row">'+b.start+'–'+b.end+'<br>'+esc(b.phase)+'</th><td>'+esc(b.task)+'</td></tr>').join('');
 return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'"><title>Нейтральное занятие · '+minutes+' минут</title><style>body{font:15px/1.35 system-ui,sans-serif;max-width:760px;margin:2em auto;padding:0 12px;color:#18283a}table{border-collapse:collapse;width:100%;margin:1em 0;table-layout:fixed}td,th{border:1px solid #687c88;padding:6px;vertical-align:top;overflow-wrap:anywhere}th[scope=row]{width:26%;text-align:left}h1{font-size:1.55em}p{margin:.5em 0}tr{break-inside:avoid}@page{size:A4;margin:13mm}@media print{body{margin:0;padding:0;font-size:11pt}table{margin:.5em 0}td,th{padding:4px}}</style></head><body><h1>Нейтральное занятие · '+minutes+' минут</h1><p>'+esc(edition)+' · Черновик технической репетиции, не утверждённая методика первой помощи.</p><p><strong>Цель:</strong> '+esc(lesson.goal)+'</p><p><strong>Материалы:</strong> '+esc(lesson.materials)+'</p><table><thead><tr><th scope="col">Минуты</th><th scope="col">Действие</th></tr></thead><tbody>'+rows+'</tbody></table><p><strong>Резерв:</strong> '+esc(lesson.reserve)+'</p></body></html>';
}
function printBundle(teacher=false){const rows=exercises.map(x=>'<section id="'+x.id+'"><h2>'+x.id+' · '+esc(x.title)+'</h2><p>'+esc(x.prompt)+'</p>'+(teacher?'<p><strong>Ориентир разбора:</strong> '+esc(x.key)+'</p>':'<div class="write"></div>')+'</section>').join('');return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'"><title>'+(teacher?'Ключ преподавателя':'Тетрадь участника')+'</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:2em auto;padding:0 1em;color:#18283a}section{break-inside:avoid;border-top:1px solid #999;padding:1em 0;overflow-wrap:anywhere}.write{min-height:6em;border-bottom:1px dashed #777}@page{size:A4;margin:16mm}@media print{body{margin:0;padding:0}}</style></head><body><h1>'+(teacher?'Ключ преподавателя (локальный нейтральный пример)':'Тетрадь участника (локальный нейтральный пример)')+'</h1><p>Версия '+edition+' · Не медицинский материал. Не данные реального занятия.</p><p>'+esc(story)+'</p>'+rows+'</body></html>'}
return Object.freeze({schema,edition,maxBytes,exercises,sources,empty,normalize,encode,decode,nextId,update,advanceMonth,replaceRole,editorReport,editorSummary,disciplineReport,teamResult,standings,aggregateSummary,aggregateCSV,lessonTemplate,printLesson,printBundle});
});
