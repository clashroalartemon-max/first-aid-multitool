(()=>{'use strict'
const printControl=document.getElementById('include-local-print');
if(printControl){
 // Native form history is not a current-page print consent.
 let printAllowed=false;
 const syncPrint=()=>{printControl.checked=printAllowed;document.body.dataset.printLocal=printAllowed?'yes':'no'};
 const resetPrint=()=>{printAllowed=false;syncPrint()};
 printControl.addEventListener('change',e=>{if(e.isTrusted)printAllowed=printControl.checked;syncPrint()});
 window.addEventListener('beforeprint',syncPrint);
 window.addEventListener('pagehide',resetPrint);
 window.addEventListener('pageshow',()=>{resetPrint();requestAnimationFrame(syncPrint)});
 syncPrint();
}
const P=window.PlanOrganizer,$=id=>document.getElementById(id),v=id=>$(id).value;
let state=P.empty(),epoch=0,importSequence=0;
window.addEventListener?.('pagehide',()=>{importSequence++});
function text(id,s){$(id).textContent=s}
function add(parent,tag,s){const e=document.createElement(tag);e.textContent=s;parent.appendChild(e);return e}
function safeSet(next){P.encode(next);state=next;epoch++;render()}
function update(kind,id,row){safeSet(P.update(state,kind,id,row))}
function fieldInt(id){if(v(id).trim()==='')throw Error('Введите оба обязательных числовых поля');return Number(v(id))}
function on(id,fn){$(id).addEventListener('click',fn)}
function form(id,report,fn){$(id).addEventListener('submit',e=>{e.preventDefault();try{fn();text(report,'Локальная запись сохранена.')}catch(err){text(report,err.message||'Ошибка.')}})}
function options(id,rows,selected=null){const el=$(id),old=selected??el.value;el.replaceChildren();if(!rows.length){let o=document.createElement('option');o.textContent='Сначала добавьте запись';o.value='';el.appendChild(o);return}for(const [key,label] of rows){let o=document.createElement('option');o.value=key;o.textContent=label;el.appendChild(o)}if(rows.some(r=>r[0]===old))el.value=old}
function selected(kind,id){const k=kind==='teams'?'team':'id';const r=state[kind].find(x=>x[k]===v(id));if(!r)throw Error('Сначала добавьте запись');return r}
function clear(id){$(id).value=''}
function record(id,kind,key,title,paragraphs,status){const host=$(id),article=document.createElement('article');add(article,'h3',title);for(const p of paragraphs)add(article,'p',p);const b=add(article,'button','Удалить '+key);b.type='button';b.className='secondary';b.setAttribute('aria-label','Удалить запись '+key);b.addEventListener('click',()=>{if(!confirm('Удалить локальную запись '+key+'?'))return;try{update(kind,key,null);text(status,'Локальная запись удалена.');$(status).setAttribute('tabindex','-1');$(status).focus?.()}catch(err){text(status,err.message)}});host.appendChild(article)}
const exercise=id=>P.exercises.find(x=>x.id===id).title;
const trans={pending:'Ожидает второй роли',confirmed:'Обе роли подтвердили',rejected:'Обе роли отклонили',disagreement:'Разногласие',draft:'Черновик',prepared:'Подготовлено локально',discussion:'Обсуждение',ready:'Локально готов', 'needs-work':'Доработка',confirm:'Подтверждено',reject:'Отклонено',unclear:'Неясно',clear:'Без выявленного конфликта',conflict:'Требует согласования','separate-local-assessments':'Две локальные оценки',comparable:'Сопоставимо',review:'Требует проверки','difficulty-review':'Сложность требует проверки','judge-disagreement':'Разногласие ролей','agreed-locally':'Совпадающие локальные оценки',source:'Работа с источником',communication:'Коммуникация'};
function label(x){return trans[x]||x}
const metrics={'18.3-confirmed':'Обе роли подтвердили замечание / парные замечания','18.5-ready':'Локально готовые ответы / репетиции','19.1-prepared':'Подготовлено или обсуждено / записи месяца','19.1-discussion':'Два обоснования внесены / записи месяца','19.4-note':'Внесена заметка / вопросы наставника','20.1-two-roles':'Две локальные роли / карточки','20.1-conflict':'Отмечен конфликт хотя бы одной роли / карточки','20.2-agreed':'Совпадающие решения двух ролей / команды'};
function renderSummary(){const host=$('summary-rows');host.replaceChildren();for(const x of P.aggregateSummary(state))add(host,'p',metrics[x.id]+': '+x.numerator+' / '+x.denominator+(x.ratio===null?' · нет наблюдений':' · '+(100*x.ratio).toFixed(1)+'%'))}

function source(){text('q-preview',P.sources.find(x=>x.id===v('q-source'))?.text||'')}
function monthPhase(){$('m-discussion').hidden=v('m-phase')!=='discussion';$('m-first').required=!$('m-discussion').hidden;$('m-second').required=!$('m-discussion').hidden}
function render(){
 renderSummary();
 text('file-summary','Локальных записей: '+['editors','questions','months','mentors','disciplines','teams'].reduce((n,k)=>n+state[k].length,0)+' · '+P.edition);
 for(const id of ['editor-list','question-list','month-list','mentor-list','discipline-list','team-list','standings'])$(id).replaceChildren();
 for(const [id,k] of [['ed-select','editors'],['q-select','questions'],['m-select','months'],['n-select','mentors'],['d-select','disciplines'],['team-select','teams']])options(id,state[k].map(x=>{const key=x.id||x.team;return [key,key]}));
 const e=P.editorSummary(state);text('editor-summary','Парных замечаний: '+e.paired+' · обе роли подтвердили: '+e.confirmed+' · доля: '+(e.ratio===null?'—':(100*e.ratio).toFixed(1)+'%')+' · минуты парных записей: '+e.minutes+'. Не реальная редакторская статистика.');
 for(const x of state.editors){let r=P.editorReport(x);record('editor-list','editors',x.id,x.id+' · '+label(r.result),[x.phrase,'A: '+x.readingA,'Б: '+x.readingB,...x.reviews.map(y=>'Роль '+y.role+' · '+label(y.decision)+' · '+y.minutes+' мин. '+y.comment)],'editor-status')}
 for(const x of state.questions)record('question-list','questions',x.id,x.id+' · '+(x.review==='pending'?'Ожидает проверки':label(x.review)),[x.question,'Фрагмент '+x.source+': '+P.sources.find(y=>y.id===x.source).text,'Ответ: '+x.answer],'question-status')
 for(const x of state.months)record('month-list','months',x.id,x.id+' · '+x.month+' · '+label(x.phase),[x.exercise+' · '+exercise(x.exercise),...(x.phase==='discussion'?['1: '+x.first,'2: '+x.second]:[])],'month-status')
 for(const x of state.mentors)record('mentor-list','mentors',x.id,x.id+' · '+(x.teacherNote?'Локальная заметка внесена':'Ожидает разбора'),[x.question,...(x.teacherNote?[x.teacherNote]:[]),'Передача преподавателю не подтверждена.'],'mentor-status')
 for(const x of state.disciplines)record('discipline-list','disciplines',x.id,x.id+' · '+label(P.disciplineReport(x)),[x.exercise+' · '+exercise(x.exercise),...x.reviews.map(y=>label(y.role)+' · '+label(y.conflict)+'\nКритерий: '+y.criterion+'\nКомментарий: '+y.comment)],'discipline-status')
 for(const x of state.teams)record('team-list','teams',x.team,x.team+' · '+label(P.teamResult(x).status),[x.exercise+' · '+exercise(x.exercise),...x.votes.map(y=>'Роль '+y.role+' · '+y.explanation+'/5 + '+y.clarification+'/5 · '+label(y.difficulty)+' '+y.reason)],'team-status')
 const rank=P.standings(state);add($('standings'),'p',rank.complete?'Локальное расчётное ранжирование, равные баллы — равное место.':'Ранжирование недоступно: нужна полная согласованная таблица.');for(const r of rank.rows){add($('standings'),'p',r.team+' · '+(r.rank===null?'Без места':'Место '+r.rank)+' · '+(r.total===null?'без итога':r.total+'/10')+' · '+label(r.status));}
}
function clearForms(){for(const f of document.querySelectorAll('form'))f.reset();source();monthPhase();render()}
function saveFile(filename,data,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
on('summary-export',()=>{try{saveFile('PlanII-organizer-aggregate.csv',P.aggregateCSV(state),'text/csv;charset=utf-8');text('summary-status','Локальная сводка выгружена без исходных текстов и кодов.')}catch(e){text('summary-status',e.message)}});
on('export',()=>{try{saveFile('PlanII-organizer.json',P.encode(state),'application/json;charset=utf-8');text('files-status','Файл содержит введённые локальные записи. Храните отдельно.')}catch(e){text('files-status',e.message)}});
on('reset',()=>{if(!confirm('Очистить все локальные записи? Скачайте экспорт, если они нужны.'))return;importSequence++;safeSet(P.empty());clearForms();text('files-status','Комплект очищен. Файлы на диске не изменены.')});
$('import-file').addEventListener('change',()=>{importSequence++;text('files-status','Файл выбран. Нажмите замену комплекта.')})
on('import',async()=>{const file=$('import-file').files?.[0],size=file?.size,ticket=++importSequence,base=epoch;if(!file){text('files-status','Выберите файл.');return}if(!Number.isSafeInteger(size)||size<1){text('files-status','Выберите непустой JSON.');return}if(size>P.maxBytes){text('files-status','Файл превышает 200 КБ.');return}try{const buf=await file.arrayBuffer();if(ticket!==importSequence||base!==epoch)return;if(!(buf instanceof ArrayBuffer)||buf.byteLength!==size)throw Error('Размер прочитанного файла не совпадает с выбранным.');const next=P.decode(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(buf));if(!confirm('Заменить текущий комплект проверенным файлом?'))return;if(ticket!==importSequence||base!==epoch)return;safeSet(next);clearForms();text('files-status','Комплект импортирован и проверен; внешней отправки нет.')}catch(e){if(ticket===importSequence&&base===epoch)text('files-status','Импорт отклонён, старые записи сохранены: '+e.message)}});
options('q-source',P.sources.map(x=>[x.id,x.id]));$('q-source').addEventListener('change',source);source();for(const id of ['m-exercise','d-exercise','team-exercise'])options(id,P.exercises.map(x=>[x.id,x.id+' · '+x.title]));
$('m-phase').addEventListener('change',monthPhase);monthPhase();
form('editor-create','editor-status',()=>{const id=P.nextId(state.editors,'E');update('editors',id,{id,phrase:v('ed-phrase'),readingA:v('ed-a'),readingB:v('ed-b'),reviews:[]});$('ed-select').value=id;for(const x of ['ed-phrase','ed-a','ed-b'])clear(x)})
form('editor-review','editor-status',()=>{const r=selected('editors','ed-select');update('editors',r.id,{...r,reviews:P.replaceRole(r.reviews,{role:v('ed-role'),decision:v('ed-decision'),comment:v('ed-comment'),minutes:fieldInt('ed-minutes')})});clear('ed-comment');clear('ed-minutes')})
form('question-add','question-status',()=>{const id=P.nextId(state.questions,'Q');update('questions',id,{id,question:v('q-prompt'),source:v('q-source'),answer:v('q-answer'),review:v('q-review')});clear('q-prompt');clear('q-answer');$('q-review').value='pending'})
form('question-review','question-status',()=>{const r=selected('questions','q-select');update('questions',r.id,{...r,review:v('q-new-review')})})
form('month-add','month-status',()=>{const id=P.nextId(state.months,'M');if(state.months.some(x=>x.month===v('m-month')&&x.exercise===v('m-exercise')))throw Error('Такой месяц и задача уже есть');update('months',id,{id,month:v('m-month'),exercise:v('m-exercise'),phase:'draft',first:'',second:''});$('m-select').value=id})
form('month-update','month-status',()=>{const r=selected('months','m-select'),phase=v('m-phase');update('months',r.id,P.advanceMonth(r,phase,phase==='discussion'?v('m-first'):'',phase==='discussion'?v('m-second'):''));clear('m-first');clear('m-second')})
form('mentor-add','mentor-status',()=>{const id=P.nextId(state.mentors,'N');update('mentors',id,{id,question:v('n-question'),boundary:$('n-boundary').checked,teacherNote:''});$('n-select').value=id;clear('n-question');$('n-boundary').checked=false})
form('mentor-resolve','mentor-status',()=>{const r=selected('mentors','n-select');update('mentors',r.id,{...r,teacherNote:v('n-note')});clear('n-note')})
form('discipline-add','discipline-status',()=>{const id=P.nextId(state.disciplines,'D');update('disciplines',id,{id,exercise:v('d-exercise'),reviews:[]});$('d-select').value=id})
form('discipline-review','discipline-status',()=>{const r=selected('disciplines','d-select');update('disciplines',r.id,{...r,reviews:P.replaceRole(r.reviews,{role:v('d-role'),criterion:v('d-criterion'),comment:v('d-comment'),conflict:v('d-conflict')})});clear('d-criterion');clear('d-comment')})
form('team-add','team-status',()=>{const id=v('team-code');if(state.teams.some(x=>x.team===id))throw Error('Код команды уже существует');update('teams',id,{team:id,exercise:v('team-exercise'),votes:[]});$('team-select').value=id;clear('team-code')})
form('team-vote','team-status',()=>{const r=selected('teams','team-select');update('teams',r.team,{...r,votes:P.replaceRole(r.votes,{role:v('team-role'),explanation:fieldInt('team-explanation'),clarification:fieldInt('team-clarification'),difficulty:v('team-difficulty'),reason:v('team-reason')})});for(const id of ['team-explanation','team-clarification','team-reason'])clear(id)})
on('print-lesson',()=>{try{const minutes=Number(v('lesson-duration'));saveFile('PlanII-neutral-'+minutes+'min.html',P.printLesson(minutes),'text/html;charset=utf-8');text('print-status','Нейтральный шаблон подготовлен. Выберите A4 в печати браузера.')}catch(e){text('print-status',e.message)}});
for(const kind of ['student','teacher'])on('print-'+kind,()=>{try{saveFile('PlanII-'+kind+'.html',P.printBundle(kind==='teacher'),'text/html;charset=utf-8');text('print-status','Отдельный локальный HTML подготовлен. Откройте и используйте печать браузера.')}catch(e){text('print-status',e.message)}})
render()
})()
