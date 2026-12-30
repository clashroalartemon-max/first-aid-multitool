(()=>{'use strict';
const meta=window.FA_REVIEW_DATA,C=window.FA_REVIEW_CORE,$=id=>document.getElementById(id);
const needs={"II-03.2": "Проверить работу реальных независимых очевидцев и причины расхождений на занятии.", "II-04.3": "Наблюдение фактического исправления участниками.", "II-04.4": "Независимая смысловая оценка сокращённых докладов; свободный текст автоматически не оценивается.", "II-04.5": "Прослушивание на реальных устройствах, групповой эксперимент.", "II-04.6": "Реальная пара участников и независимое наблюдение.", "II-05.6": "Реальная группа, смена задач и сравнение ненужных ожиданий до/после.", "II-06.1": "Партнёр и независимый педагог оценивают понятность.", "II-06.2": "Реальные участники и добровольная оценка удобства.", "II-06.4": "Независимая проверка реальных фраз.", "II-06.6": "Квалифицированный двуязычный рецензент и занятие.", "II-07.6": "Два преподавателя, две реальные аудитории; проверка понимания и процесса.", "II-11.1": "Проверка новой пары независимым преподавателем.", "II-11.2": "Попросите участника найти нужный раздел без точного термина. Запишите исход и количество неудачных попыток.", "II-11.3": "Проверка с клавиатурой и экранным диктором, экспертная оценка связей схемы.", "II-11.4": "Проверьте возврат из справочника к конкретному шагу реальной учебной задачи и полезность перехода.", "II-11.5": "Экспертный выбор источников и самостоятельный поиск участником.", "II-11.6": "Доступ к подписанному историческому изданию и сравнение экспертом.", "II-12.1": "Проверить, объясняет ли реальный участник основную мысль и ограничения.", "II-12.2": "Экранный диктор и равнозначность результата в текстовом режиме.", "II-12.4": "Нужны физические испытания левой и правой рукой. В V10 проверен переход клавишей Tab к ответам после смены сцены.", "II-12.5": "Настоящий звук/голос, диктор, физические устройства и экспертная проверка формулировок.", "II-12.6": "Пять настоящих записей с носителем РЖЯ, согласие, права, языковая и пользовательская проверка.", "II-13.2": "Съёмка физической камерой, работа на реальных телефонах, выбор предметов кафедры.", "II-13.3": "Реальная учебная сумка, участники и замеры времени.", "II-13.6": "Экспорт конкретного производителя тренажёра, согласование формата и проверка точности.", "II-14.2": "Настоящая постановочная видеосцена, браузеры и независимое наблюдение.", "II-14.3": "Две синхронные камерные записи, сравнимые группы, физическая синхронизация.", "II-14.4": "Реальные голосовые записи, устройства, слушатели и проверка потерь слов.", "II-14.5": "Создать настоящую фотопанораму, сравнить на участниках и физических устройствах.", "II-14.6": "Запустите сцену на совместимой гарнитуре и сравните с экраном и реальным макетом. Отдельно учитывайте отказы, нагрузку и стоимость.", "II-15.3": "Два физических телефона, реальные камеры и передача между участниками.", "II-15.5": "Проверить реальную локальную сеть, два устройства и занятие.", "II-15.6": "Испытание на устройствах при отключении питания и разрешённая поставка обновления.", "II-18.3": "Реальные независимые редакторы, время и решения; роли не аутентифицированы.", "II-18.5": "Реальная аудитория и сопоставление с обычным списком вопросов.", "II-18.6": "Нужны согласованные русские записи и измерение ошибок на числах и названиях. В V10 работает локальная модель. Проверяйте черновик до и после правок.", "II-19.1": "Реальная ежемесячная публикация, возвращение участников и представительная выборка.", "II-19.4": "Реальная передача от наставника преподавателю и независимое наблюдение.", "II-20.1": "Совместная экспертиза двух кафедр и одобренные учебные материалы.", "II-20.2": "Два реальных судьи, сравнимость трудности заданий и повторяемость.", "II-20.3": "Физические комплекты и независимый преподаватель с реальным занятием.", "II-20.4": "Самостоятельная работа реального участника и проверка печатной/офлайн-версии.", "II-20.5": "Реальные партнёры, права на объекты, подтверждения получения и отзыва.", "II-20.6": "Утверждённый куратор кафедры, годовой цикл и воспроизведение новым коллективом."};
const drafts=new Map();
const plan90Routes=Object.freeze({"90-01.1":"../../about.html","90-01.4":"../../about.html","90-01.5":"../../index.html","90-02.1":"../../reference.html","90-02.2":"../../reference.html","90-02.3":"../../reference.html","90-02.4":"../../glossary.html","90-02.5":"../../scenarios.html","90-03.1":"../../scenarios.html","90-03.2":"../../tools.html","90-03.3":"../../index.html","90-03.4":"../../index.html","90-03.5":"../../search.html","90-04.1":"../../teachers.html","90-04.2":"../../teachers.html","90-04.3":"../../learner.html","90-04.4":"../../teachers.html","90-04.5":"../../teachers.html","90-05.1":"../../tests.html","90-05.2":"../../progress.html","90-05.3":"../../progress.html","90-05.4":"../../progress.html","90-05.5":"../../progress.html","90-06.1":"../../reference.html","90-06.2":"../../scenarios.html","90-06.3":"../../scenarios.html","90-06.4":"../study/index.html","90-06.5":"../../scenarios.html","90-07.1":"../classroom/workshop.html","90-07.2":"../classroom/workshop.html","90-07.3":"../relay/observer.html","90-07.4":"../classroom/workshop.html","90-07.5":"../groups/index.html","90-08.1":"../pilot/index.html","90-08.5":"../pilot/index.html","90-09.1":"../../reference.html","90-09.2":"../bank/index.html","90-09.3":"../../search.html","90-09.4":"../../reference.html","90-09.5":"../bank/index.html","90-10.1":"../../scenarios.html","90-10.2":"../../reference.html","90-10.3":"../pilot/index.html","90-10.4":"../../guide.html","90-10.5":"../../feedback.html","90-11.1":"../../about.html","90-11.3":"../../search.html","90-11.4":"../../reference.html","90-12.2":"../classroom/workshop.html","90-12.5":"../../index.html","90-13.1":"../pilot/index.html","90-13.2":"../../teachers.html","90-13.3":"../../teachers.html","90-13.4":"../bank/index.html","90-13.5":"../pilot/index.html","90-14.1":"../../teachers.html","90-14.2":"../../teachers.html","90-14.3":"../../learner.html","90-14.4":"../bank/index.html","90-15.2":"../../guide.html","90-15.4":"../pilot/index.html","90-16.2":"../../about.html","90-16.3":"../../teachers.html","90-16.4":"../../learner.html","90-16.5":"../../teachers.html","90-17.1":"../../search.html","90-17.2":"../bank/index.html","90-17.3":"../../teachers.html","90-17.4":"../pilot/index.html","90-18.1":"../../about.html","90-18.3":"../groups/index.html","90-18.4":"../bank/index.html"});
const routes={'II-14.6':'../room/index.html','II-18.6':'../speech/index.html','II-18.5':'../planqa/index.html#questions','II-19.4':'../planqa/index.html#mentor','II-20.1':'../planqa/index.html#discipline','II-20.2':'../planqa/index.html#tournament'};
function draftCount(){$('draftCount').textContent=drafts.size?'Черновиков без записи — '+drafts.size+'. Чтобы включить их в файл, нажмите «Записать» в карточке.':''}
let records=new Map(),pending=null,epoch=0,url=null;
const sessionKey='fa-owner-review-session-v1';
let persistReview=false, recoveredRaw=null, recoveredRows=null, readbackBlocked=false;
const recoverBox=$('review-restore'),persistControl=$('review-persist'),storageStatus=$('review-storage-status');
function clearStoredReview(){
 try{sessionStorage.removeItem(sessionKey);return sessionStorage.getItem(sessionKey)===null}catch{return false}
}
function refreshRecovery(){
 recoveredRows=null;recoveredRaw=null;recoverBox.hidden=true;persistControl.checked=false;persistReview=false;
 try{
  const raw=sessionStorage.getItem(sessionKey);if(raw===null)return;
  recoveredRaw=raw;recoverBox.hidden=false;
  try{recoveredRows=C.parse(meta,new TextEncoder().encode(raw));$('review-restore-apply').disabled=false;storageStatus.textContent='Найден снимок этой вкладки: '+recoveredRows.length+' отметок. Восстановление только по подтверждению.'}
  catch{$('review-restore-apply').disabled=true;storageStatus.textContent='Снимок другой версии или повреждён. Текущие отметки не менялись. Можно удалить снимок.'}
 }catch{storageStatus.textContent='Хранилище вкладки недоступно. Скачайте JSON для сохранения.'}
}
function showReadbackBlocked(){
 persistReview=false;readbackBlocked=true;persistControl.checked=false;persistControl.disabled=true;
 recoveredRaw=null;recoveredRows=null;recoverBox.hidden=true;$('review-restore-apply').disabled=true;
 storageStatus.textContent='Не удалось подтвердить запись: чтение после записи недоступно. Копия не удалена приложением; её наличие и содержимое не проверены. Текущий журнал остаётся в памяти; скачайте JSON перед перезагрузкой. Восстановите доступ и перезагрузите страницу для проверки копии.';
}
function syncReview(){
 if(!persistReview||readbackBlocked)return;
 try{
  const raw=C.dump(meta,[...records.values()]);
  sessionStorage.setItem(sessionKey,raw);
  let observed;try{observed=sessionStorage.getItem(sessionKey)}catch{showReadbackBlocked();return}
  if(observed!==raw)throw Error('write');
  storageStatus.textContent='Записанные отметки сохранены до закрытия вкладки. Черновики — нет. Для переноса скачайте JSON.';
 }catch{
  persistReview=false;persistControl.checked=false;
  const cleared=clearStoredReview();
  storageStatus.textContent=cleared?'Снимок не удалось обновить, старый удалён. Записи остаются в открытой вкладке; скачайте JSON.':'Снимок не удалось обновить или удалить. Не полагайтесь на него; скачайте JSON. При необходимости очистите данные сайта самостоятельно.';
  if(!cleared){recoverBox.hidden=false;$('review-restore-apply').disabled=true}
 }
}
persistControl.onchange=()=>{
 if(readbackBlocked){showReadbackBlocked();return}
 if(!persistControl.checked){
  persistReview=false;const cleared=clearStoredReview();
  recoveredRaw=null;recoveredRows=null;recoverBox.hidden=cleared;$('review-restore-apply').disabled=true;
  storageStatus.textContent=cleared?'Сохранение выключено, снимок удалён.':'Сохранение выключено, удаление снимка не подтверждено. Записи остаются только в памяти; скачайте JSON.';
  return
 }
 try{
  // Never replace an unreviewed recovered snapshot without a decision.
  if(sessionStorage.getItem(sessionKey)!==null&&!persistReview){refreshRecovery();return}
  persistReview=true;syncReview()
 }catch{persistControl.checked=false;persistReview=false;storageStatus.textContent='Хранилище вкладки недоступно. Скачайте JSON.'}
};
$('review-restore-delete').onclick=()=>{
 if(readbackBlocked){showReadbackBlocked();return}
 persistReview=false;persistControl.checked=false;
 if(clearStoredReview()){recoverBox.hidden=true;recoveredRaw=null;recoveredRows=null;storageStatus.textContent='Снимок удалён. Сохранение выключено.'}
 else{storageStatus.textContent='Удаление снимка не подтверждено.';$('review-restore-apply').disabled=true}
};
$('review-restore-apply').onclick=()=>{
 if(!recoveredRows||recoveredRaw===null)return;
 try{if(sessionStorage.getItem(sessionKey)!==recoveredRaw){refreshRecovery();return}}
 catch{storageStatus.textContent='Не удалось прочитать снимок. Текущий журнал сохранён.';return}
 if((records.size||drafts.size)&&!window.confirm('Восстановить снимок и заменить текущие отметки и черновики?'))return;
 clearStage();records=new Map(recoveredRows.map(r=>[r.id,r]));drafts.clear();
 recoveredRows=null;recoveredRaw=null;recoverBox.hidden=true;persistReview=true;persistControl.checked=true;
 syncReview();draw();$('msg').textContent='Снимок вкладки восстановлен.';
};

const status={pending:'Не проверено',pass:'У владельца прошло',fail:'Не прошло',blocked:'Нужны условия',skip:'Отложено'};
const modes={owner:'Самопроверка владельца',physical:'Реальное устройство (со слов проверяющего)',independent:'Независимый участник (со слов проверяющего)',expert:'Профильный эксперт (со слов проверяющего)'};
const base={PROTOTYPE_TESTED:'Технический прототип проверен',PARTIAL_PROTOTYPE:'Частичный прототип',SEPARATE_PROJECT:'Отдельный проект / внешние условия',TECHNICAL_CRITERION_VERIFIED:'Точный технический критерий',PARTIAL_EVIDENCE:'Частичное доказательство',EXTERNAL_NO_RESULT:'Внешнее условие',NOT_VERIFIED:'Нет подтверждённого результата'};
function el(tag,txt){let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
function select(values,selected,label){let s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of Object.entries(values)){let o=el('option',t);o.value=v;s.append(o);}s.value=selected;return s;}
function label(t,control,cls){let l=el('label',t);if(cls)l.className=cls;l.append(control);return l;}
function btn(t,fn,secondary=false){let b=el('button',t);b.type='button';if(secondary)b.className='secondary';b.onclick=fn;return b;}
function updateSummary(){
 let plan=$('plan').value;
 const summarize=p=>{const t=C.totals(meta.tasks,[...records.values()],p);return Object.entries(t).map(([k,v])=>status[k]+': '+v).join(' · ');};
 const snapshot=p=>{
  const selected=meta.tasks.filter(t=>t.plan===p),totals=new Map();
  for(const t of selected)totals.set(t.baseline,(totals.get(t.baseline)||0)+1);
  return (p==='II'?'План II':'План-90')+' ('+selected.length+'): '+[...totals].map(([k,v])=>(base[k]||k)+' — '+v).join(' · ');
 };
 const plans=plan==='all'?['II','90']:[plan];
 $('baseline-summary').textContent='Историческая техническая классификация '+meta.baseline+' (не состояние текущего релиза и не формальная приёмка): '+plans.map(snapshot).join(' | ');
 $('summary').textContent='Личные отметки владельца: '+(plan==='all'?'План II — '+summarize('II')+' | План-90 — '+summarize('90'):summarize(plan));
}
function draw(focusId){const root=$('rows'),q=$('query').value.trim().toLocaleLowerCase('ru'),plan=$('plan').value,filter=$('scope').value,by=$('outcome').value,byMode=$('record-mode').value;root.replaceChildren();draftCount();let visible=0;updateSummary();
 for(const task of meta.tasks){const r=records.get(task.id),s=r?.outcome||'pending';if(plan!=='all'&&task.plan!==plan)continue;if(filter==='remaining'&&['PROTOTYPE_TESTED','TECHNICAL_CRITERION_VERIFIED'].includes(task.baseline))continue;if(by!=='all'&&by!==s)continue;if(byMode!=='all'&&byMode!==(r?.mode||'pending'))continue;if(q&&!([task.id,task.title,task.task,task.criterion,needs[task.id]||""].join(' ').toLocaleLowerCase('ru').includes(q)))continue;visible++;
 const a=el('article');a.id=task.id;a.dataset.state=s;const h=el('h2',task.id+' · '+task.title);h.tabIndex=-1;a.append(h);const b=el('p',base[task.baseline]||task.baseline);b.className='baseline';a.append(b,el('p',task.task),el('p','Критерий проверки: '+task.criterion));if(needs[task.id]){
  const next=el('p');next.className='next';next.append(el('strong','Для приёмки · '),document.createTextNode(needs[task.id]));a.append(next);
 }
 const target=routes[task.id]||plan90Routes[task.id]||task.route;
 const l=el('a',target==='../index.html'?'К общему меню проекта':'Открыть связанный локальный раздел');l.href=target;l.target='_blank';l.rel='noopener noreferrer';l.textContent+=' ↗';l.setAttribute('aria-label',l.textContent+' (новая вкладка)');a.append(l);
 if(task.plan==='90'){const hint=el('p',task.baseline==='EXTERNAL_NO_RESULT'?'Нужна внешняя проверка или решение; переход не подтверждает результат.':target==='../index.html'?'Прямой маршрут для этого организационного шага не определён.':'Раздел для проверки или подготовки; это не доказательство выполнения критерия.');hint.className='baseline';a.append(hint)}
 const current=el('p',r?status[s]+' · '+modes[r.mode]:'Личная проверка ещё не записана.');current.className='current';a.append(current);
 if(r){const detail=el('p',new Date(r.at).toLocaleString('ru-RU')+(r.note?' · '+r.note:''));detail.className='detail';a.append(detail)}
 const controls=el('div');controls.className='record';const result=select(Object.fromEntries(Object.entries(status).filter(([k])=>k!=='pending')),r?.outcome||'blocked','Исход проверки '+task.id);const mode=select(modes,r?.mode||'owner','Тип наблюдения '+task.id);const note=el('input');note.type='text';note.maxLength=300;note.value=r?.note||'';note.placeholder='Без личных или служебных данных';
 const d=drafts.get(task.id);
 if(d){note.value=d.note;mode.value=d.mode;result.value=d.outcome;a.dataset.draft='yes'}
 const changed=()=>{drafts.set(task.id,{note:note.value,mode:mode.value,outcome:result.value});a.dataset.draft='yes';draftCount();clearStage()};
 note.oninput=mode.onchange=result.onchange=changed;
 controls.append(label('Результат',result),label('Тип проверки',mode),label('Краткое объяснение (необязательно)',note,'note'),btn('Записать',()=>{try{const rec={id:task.id,outcome:result.value,mode:mode.value,at:new Date().toISOString(),note:note.value.trim()};C.pack(meta,[rec]);clearStage();records.set(task.id,rec);drafts.delete(task.id);syncReview();$('msg').textContent='Личная отметка записана. Не забудьте сохранить файл.';draw(task.id);}catch{$('msg').textContent='Проверьте поля и длину пояснения.';}}));
 if(d)controls.append(btn('Отменить правки',()=>{drafts.delete(task.id);draw(task.id)},true));
 if(r)controls.append(btn('Удалить отметку',()=>{clearStage();records.delete(task.id);drafts.delete(task.id);syncReview();$('msg').textContent='Личная отметка удалена.';draw(task.id);},true));
 a.append(controls);root.append(a);
 }
 $('shown').textContent='Показано '+visible+' критериев. Это исходная техническая классификация и ваш журнал, не общий процент выполнения.';
 const labels=['plan','scope','outcome','record-mode'].map(id=>$(id).selectedOptions[0]?.textContent||'—');
 $('print-context').textContent='Фильтры печатного списка: '+labels.join(' · ')+' · '+visible+' критериев.'+(q?' Поиск применён.':'');

 if(focusId){const h=document.getElementById(focusId)?.querySelector('h2');if(h)h.focus();else $('outcome').focus();}
}
function clearStage(){++epoch;pending=null;$('import-stage').hidden=true;$('import-note').textContent='';$('import').value='';}
for(const id of ['plan','scope','outcome','record-mode'])$(id).onchange=()=>draw();$('query').oninput=()=>draw();
$('export').onclick=()=>{try{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([C.dump(meta,[...records.values()])+'\n'],{type:'application/json'}));const a=el('a');a.href=url;a.download='FirstAid-owner-review.json';a.click();$('msg').textContent='Файл предложен для сохранения.';}catch{$('msg').textContent='Не удалось подготовить файл. Отметки сохранены в этой вкладке.';}};
$('export-summary').onclick=()=>{try{if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(new Blob([JSON.stringify(C.summary(meta,[...records.values()]),null,2)+'\n'],{type:'application/json'}));const a=el('a');a.href=url;a.download='FirstAid-owner-review-summary.json';a.click();$('msg').textContent='Сводка без заметок подготовлена. Это личные результаты, не формальная приёмка.';}catch{$('msg').textContent='Не удалось подготовить сводку; текущие отметки не менялись.';}};
// Native form history is not a current-page print consent.
let printPrivateAllowed=false;
function syncPrintPreference(){$('print-private').checked=printPrivateAllowed;document.documentElement.dataset.printPrivate=printPrivateAllowed?'yes':'no'}
function resetPrintPreference(){printPrivateAllowed=false;syncPrintPreference()}
$('print-private').onchange=e=>{if(e.isTrusted)printPrivateAllowed=$('print-private').checked;syncPrintPreference()};
window.addEventListener('beforeprint',syncPrintPreference);
window.addEventListener('pagehide',resetPrintPreference);
window.addEventListener('pageshow',()=>{resetPrintPreference();requestAnimationFrame(syncPrintPreference)});
$('print').onclick=()=>{syncPrintPreference();window.print()};
syncPrintPreference();
$('import').onchange=async()=>{const f=$('import').files[0],size=f?.size;clearStage();if(!f)return;const token=epoch;try{if(!Number.isSafeInteger(size)||size<1||size>420000)throw Error('size');const raw=await f.arrayBuffer();if(token!==epoch)return;if(!(raw instanceof ArrayBuffer)||raw.byteLength!==size)throw Error('size');const b=new Uint8Array(raw);pending=C.parse(meta,b);const add=pending.filter(r=>!records.has(r.id)&&!drafts.has(r.id));
 const conflict=pending.filter(r=>drafts.has(r.id)||(records.has(r.id)&&JSON.stringify(records.get(r.id))!==JSON.stringify(r)));
 $('import-note').textContent='В файле отметок — '+pending.length+'. В журнале — '+records.size+'. Новых — '+add.length+'. Конфликты с записями или черновиками — '+(conflict.map(r=>r.id).join(', ')||'нет')+'. При добавлении новых конфликтующие записи пропускаются. Полная замена удаляет прежние отметки и черновики.';
 $('merge').disabled=!add.length;$('import-stage').hidden=false;($('merge').disabled?$('apply'):$('merge')).focus();}catch{if(token===epoch)$('msg').textContent='Файл не подходит или повреждён; текущие отметки не менялись.';}};
$('cancel').onclick=()=>{clearStage();$('msg').textContent='Импорт отменён.';$('import').focus();};
$('merge').onclick=()=>{
 if(!pending)return;
 let n=0;
 for(const r of pending)if(!records.has(r.id)&&!drafts.has(r.id)){records.set(r.id,r);n++}
 clearStage();syncReview();$('msg').textContent='Добавлено отметок — '+n+'. Ваши записи и черновики сохранены.';draw();$('import').focus()
};
$('apply').onclick=()=>{if(!pending)return;
 if((records.size||drafts.size)&&!window.confirm('Заменить весь журнал и сбросить черновики?'))return;
 drafts.clear();records=new Map(pending.map(r=>[r.id,r]));clearStage();syncReview();$('msg').textContent='Отметки из файла открыты.';draw();$('import').focus();};
window.addEventListener('pagehide',()=>{clearStage();if(url){URL.revokeObjectURL(url);url=null;}});
refreshRecovery();draw();
})();
