/* Local observation UI; values are teaching marks, never real assessments. */
(function(){'use strict';
const C=window.RelayObserverCore,G=window.RelayGroup;
const names={'03.2':'Свидетели одной сцены','04.3':'Исправление одной детали','04.4':'Сократить вдвое','04.5':'Связь с пропуском','04.6':'Обратный пересказ','06.1':'Объяснить без терминов','06.2':'Пожелание собеседника','06.4':'Нейтральное перефразирование','06.6':'Диалог через переводчика'};
const optionLabels={unknown:'Не установлено / не оценивали',self:'Отметки самого участника',other:'Отметки другой учебной роли',discussion:'При обсуждении',memory:'Воспоминание',source:'Перепутали источник',yes:'Да',no:'Нет',audio:'Аудио',text:'Текст',both:'Оба'};
const e=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==null&&text!==undefined)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
const b=(label,fn)=>{const n=e('button',label,{type:'button'});n.addEventListener('click',fn);return n};
function select(parent,label,choices){const row=e('label',label,{class:'observer-field'}),s=e('select');s.append(e('option','— Выберите —',{value:''}));for(const k of choices)s.append(e('option',optionLabels[k]||k,{value:k}));row.append(s);parent.append(row);return s}
function save(raw,id,parent,csv=false){
 try{
  const url=URL.createObjectURL(new Blob([raw],{type:csv?'text/csv;charset=utf-8':'application/json'})),a=e('a','',{download:csv==='spreadsheet'?'relay-aggregate-spreadsheet.csv':csv?'relay-aggregate.csv':'relay-observation-'+id+'.json',href:url});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
 }catch{parent.textContent='Не удалось скачать. Скопируйте точную строку вручную.'}
}
function attach(parent,packet){
 const p=G.replayAudit(packet),expected=C.expectedDetail(p);
 const d=e('details',null,{class:'observer-panel'}),label=e('summary','Лист наблюдения · обезличенная передача ведущему');
 d.append(label,e('p','Запишите только фактические отметки текущей нейтральной тренировки. Выбор другой роли не подтверждает независимость человека и не создаёт оценку учащегося. Имя, текст речи, запись звука, предпочтение собеседника или дата не передаются.'));
 const declaration=select(d,'Кто ставил отметки?',['self','other','unknown']);
 const inputs=[];
 if(p.exercise==='03.2'){
  const labels={pen:'Ручка у двери',color:'Цвет книги',time:'Время размещения'};
  for(const item of expected.unsupported)inputs.push(select(d,'Причина неподтверждённой детали: '+labels[item.fact],['discussion','memory','source','unknown']));
 }else if(p.exercise==='04.5'){
  d.append(e('p','Отметьте способ, которым фактически пользовались, а не только открывали дорожку. Это самоотчёт, не проверка слуха.'));
  for(const [i,t] of ['Число','Место'].entries())inputs.push(select(d,'Режим: '+t,['audio','text','both','unknown']));
 }else if(p.exercise==='04.6'){
  d.append(e('p','Отмечайте «Да» только если действительно проверили данный пересказ по смыслу. Непроверенные раунды не будут приняты за нулевой результат.'));
  for(let i=0;i<2;i++){
   d.append(e('h3','Раунд '+(i+1)));
   inputs.push(select(d,'Исходный пересказ проверен по смыслу?',['yes','unknown']),select(d,'Итоговый пересказ проверен по смыслу?',['yes','unknown']),select(d,'Ведущий вмешивался в обнаружение искажения?',['yes','no','unknown']));
  }
 }
 const status=e('p','',{role:'status'}),generate=b('Зафиксировать лист',()=>{
  try{
   if(!declaration.value||inputs.some(x=>!x.value))throw Error('missing');
   let detail={};
   if(p.exercise==='03.2')detail={unsupported:expected.unsupported.map((x,i)=>({fact:x.fact,reason:inputs[i].value}))};
   if(p.exercise==='04.5')detail={modes:inputs.map(x=>x.value)};
   if(p.exercise==='04.6')detail={rounds:[0,1].map(i=>({before:inputs[i*3].value,after:inputs[i*3+1].value,intervention:inputs[i*3+2].value}))};
   const id=C.generateId(window.crypto),raw=C.encode(C.create(packet,id,declaration.value,detail));
   const output=e('textarea',null,{readonly:'',rows:'5','aria-label':'Лист наблюдения JSON',spellcheck:'false'});output.value=raw;
   declaration.disabled=true;inputs.forEach(x=>x.disabled=true);generate.disabled=true;
   d.append(e('p','Один лист на одну завершённую синтетическую попытку. Повторное сохранение этого файла не будет новой попыткой.'),output,b('Скачать лист JSON',()=>save(raw,id,status)),e('a','Открыть журнал наблюдений',{href:'observer.html'}));
   status.textContent='Лист зафиксирован. Можно скачать или скопировать.';output.focus();
  }catch(err){status.textContent=err.message==='missing'?'Выберите каждую отметку, включая неизвестное.':'Лист не создан: формат или безопасный случайный код недоступен. Старый результат сохранён.';}
 });
 d.append(generate,status);parent.append(d);
}
window.RelayObserver=Object.freeze({attach});
const dashboard=document.getElementById('observer-app');if(!dashboard)return;
const ledger=C.createLedger();let epoch=0,active=false;
const paste=document.getElementById('observer-paste'),files=document.getElementById('observer-files'),pasteButton=document.getElementById('observer-add'),fileButton=document.getElementById('observer-import'),cancel=document.getElementById('observer-cancel'),clear=document.getElementById('observer-clear'),csvButton=document.getElementById('observer-csv'),sheetButton=document.getElementById('observer-csv-sheet'),live=document.getElementById('observer-status'),out=document.getElementById('observer-summary');
const descriptions={accepted:'новые',duplicate:'повторные',conflict:'конфликтные ID изолированы',quarantined:'ранее изолированные ID',legacy:'сводки V8 без ID (не входят в расчёт)','legacy-duplicate':'повторные V8 без ID','invalid':'отклонённые'};
function stage(){return {records:new Map(ledger.records),conflicts:new Set(ledger.conflicts),legacy:new Set(ledger.legacy)}}
function apply(staged){ledger.records=staged.records;ledger.conflicts=staged.conflicts;ledger.legacy=staged.legacy}
function controls(run,restoreFocus=true){
 const prior=document.activeElement,move=run&&[pasteButton,fileButton,files,paste,clear,csvButton,sheetButton].includes(prior);
 active=run;pasteButton.disabled=fileButton.disabled=files.disabled=paste.disabled=clear.disabled=run;cancel.hidden=!run;csvButton.disabled=sheetButton.disabled=run||ledger.records.size===0;
 if(move)cancel.focus();else if(!run&&restoreFocus&&prior===cancel)fileButton.focus();
}
function announce(counts){live.textContent=Object.entries(descriptions).filter(([k])=>counts[k]).map(([k,l])=>l+': '+counts[k]).join('; ')||'Нет новых листов.';}
function summarize(){
 out.replaceChildren();const obj=C.summarize(ledger);csvButton.disabled=sheetButton.disabled=active||obj.accepted===0;
 out.append(e('h2','Принято листов: '+obj.accepted),e('p','Изолированных ID: '+obj.conflicts+'. Сводок V8 без ID: '+obj.legacy+'. Это условные листы и заявленные отметки ролей, не число уникальных людей. Точные малые ячейки и повторные выгрузки — внутренний материал, не анонимная публикация. Не сравнивайте разные задания между собой.'));
 for(const [code,x] of Object.entries(obj.exercises)){
  if(!x.records)continue;
  const section=e('section',null,{class:'observer-panel'});section.append(e('h3',code+' · '+names[code]),e('p','Листов: '+x.records+'. Самоотчёт: '+x.declared.self+'; другая роль: '+x.declared.other+'; не установлено: '+x.declared.unknown+'.'));
  const table=e('table'),caption=e('caption','Отдельные показатели и знаменатели'),thead=e('thead'),tr=e('tr');
  for(const t of ['Что подсчитано','Числитель','Знаменатель','Не оценивали'])tr.append(e('th',t,{scope:'col'}));
  thead.append(tr);table.append(caption,thead);const tbody=e('tbody');
  for(const m of Object.values(x.metrics)){
   const row=e('tr');row.append(e('th',m.label,{scope:'row'}),e('td',m.denominator?String(m.numerator):'—'),e('td',String(m.denominator)),e('td',String(m.missing)));tbody.append(row);
  }
  table.append(tbody);const scroll=e('div',null,{class:'observer-overflow',tabindex:'0','aria-label':'Таблица показателей'});scroll.append(table);section.append(scroll);out.append(section);
 }
}
function note(staged,raw,counts){try{const k=C.ingest(staged,raw);counts[k]=(counts[k]||0)+1}catch{counts.invalid=(counts.invalid||0)+1}}
pasteButton.addEventListener('click',()=>{
 if(active)return;const s=paste.value;if(!s||s.length>C.MAX*(C.MAX_ROWS+1)){live.textContent='Вставка пуста или превышает ограничение объёма.';return;}
 const lines=s.split(/\r?\n/).filter(x=>x!=='');if(lines.length>C.MAX_ROWS){live.textContent='За один импорт не более 100 строк.';return;}
 const st=stage(),counts={};for(const item of lines)note(st,item,counts);apply(st);announce(counts);summarize();
 paste.value='';
});
fileButton.addEventListener('click',async()=>{
 if(active)return;const items=Array.from(files.files||[]);if(!items.length||items.length>C.MAX_ROWS){live.textContent='Выберите от одного до 100 файлов.';return;}
 const run=++epoch,st=stage(),counts={};controls(true);live.textContent='Читаю файлы…';
 try{
  for(const f of items){
   if(run!==epoch)return;
   try{
    if(f.size<1||f.size>C.MAX*4)throw Error('size');
    const data=new Uint8Array(await f.arrayBuffer());if(run!==epoch)return;
    if(data.length!==f.size||data.length>C.MAX*4||(data[0]===0xef&&data[1]===0xbb&&data[2]===0xbf))throw Error('bytes');
    const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data);
    note(st,raw,counts);
   }catch{if(run!==epoch)return;counts.invalid=(counts.invalid||0)+1}
  }
  if(run!==epoch)return;apply(st);announce(counts);summarize();files.value='';
 }finally{if(run===epoch)controls(false)}
});
function abort(msg,restoreFocus=true){if(!active)return;++epoch;controls(false,restoreFocus);files.value='';live.textContent=msg;}
cancel.addEventListener('click',()=>abort('Импорт отменён. Предыдущий журнал не изменился.'));
window.addEventListener('pagehide',()=>abort('Импорт прерван при уходе со страницы. Предыдущий журнал не изменился.',false));
clear.addEventListener('click',()=>{if(active)return;if(!window.confirm('Очистить локальный журнал? Скачанные файлы останутся.'))return;ledger.records.clear();ledger.conflicts.clear();ledger.legacy.clear();live.textContent='Журнал очищен.';summarize()});
csvButton.addEventListener('click',()=>{if(!active&&ledger.records.size)save(C.csv(ledger),'',live,true)});
sheetButton.addEventListener('click',()=>{if(!active&&ledger.records.size)save(C.spreadsheetCsv(ledger),'',live,'spreadsheet')});
summarize();
})();
