(()=>{'use strict';
const $=id=>document.getElementById(id),api=window.StudyTeacher,collector=api.createCollector();
const labels={matched:'Сохранено фактов',missed:'Пропущено',added:'Добавлено',conflicts:'Противоречий',supported:'Верно классифицированных утверждений',updated:'Уточнений учтено'};
const issueLabels={missed:'Пропущены факты',added:'Добавлены сведения',conflicts:'Есть противоречия',unsupported:'Ошибки классификации утверждений',notUpdated:'Не учтено уточнение'};
const wire=id=>api.wires.find(w=>w.id===id).label;
const mode=x=>x==='trio'?'Тройка':'Самостоятельно',help=x=>x?'справочник открыт при проверке':'справочник не отмечен при проверке';
let epoch=0,url=null,pending=false,filesPending=false,persist=false,readBlocked=false,preview=null,authoritativeFilters=api.defaults();
const storageKey='firstaid-study-group-session-v11';
function showReadBlocked(){persist=false;readBlocked=true;$('persist').checked=false;$('persist').disabled=true;$('storage-status').textContent='Не удалось прочитать прежнюю копию; она не изменена. Текущий сеанс временный. Скачайте данные перед перезагрузкой; восстановите доступ к хранилищу и перезагрузите страницу для чтения копии.'}
const getFilters=()=>({wire:$('wire').value,mode:$('mode').value,order:$('order').value,empty:$('empty').checked});
function applyFilters(x){const f=api.filters(x);authoritativeFilters=f;$('wire').value=f.wire;$('mode').value=f.mode;$('order').value=f.order;$('empty').checked=f.empty}
function syncStorage(){
 if(!persist||readBlocked)return false;
 try{sessionStorage.setItem(storageKey,api.localSnapshot(collector,authoritativeFilters));$('storage-status').textContent='Сеанс и выбранные условия сохранены на время жизни вкладки.';return true}
 catch{persist=false;$('persist').checked=false;let removed=false;try{sessionStorage.removeItem(storageKey);removed=sessionStorage.getItem(storageKey)===null}catch{}$('storage-status').textContent='Автосохранение не удалось. '+(removed?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'Текущий сеанс сохранён в памяти; скачайте резервную копию.';return false}
}
function invalidate(){preview=null;$('backup-apply').disabled=true;$('backup-cancel').disabled=true}
function download(content,name){revoke();url=URL.createObjectURL(new Blob([content],{type:'application/json'}));const a=element('a');a.href=url;a.download=name;a.click();const captured=url;setTimeout(()=>{if(url===captured)revoke()},3000)}

function element(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=String(text);if(cls)node.className=cls;return node;}
function revoke(){if(url!==null){URL.revokeObjectURL(url);url=null}}
function group(parent,title,n,fields,op,sides,issues){const section=element('article',undefined,'row'+(n===0?' missing':''));section.append(element('h4',title),element('p',n?'Попыток: '+n:'Нет данных · 0 попыток'));
 if(n){const dl=element('dl');for(const k of api.metricKeys){let v=fields[k];if(sides)v=sides[0][k]+' → '+sides[1][k]+'; Δ '+(v>0?'+':'')+v;if(op&&!sides&&k==='matched')v+=' / '+op.facts;if(op&&!sides&&k==='supported')v+=' / '+op.claims;if(op&&!sides&&k==='updated')v+=' / '+op.updates;dl.append(element('dt',labels[k]),element('dd',v));}section.append(dl);
 if(sides&&op)section.append(element('p','В каждом раунде: '+op.facts+' фактов, '+op.claims+' утверждений, '+op.updates+' уточнений.'));
 if(issues){
  const ranked=api.issueKeys.filter(k=>issues[k]>0).sort((a,b)=>issues[b]-issues[a]);
  if(ranked.length){const ol=element('ol');for(const k of ranked.slice(0,3))ol.append(element('li',issueLabels[k]+': '+issues[k]+' / '+n+' попыток'));section.append(element('h5','Повод для разбора'),ol);if(ranked.length>3&&issues[ranked[2]]===issues[ranked[3]])section.append(element('p','Есть и другие затруднения с той же частотой. Полные счётчики — в JSON.'))}
  else section.append(element('p','Пять предусмотренных признаков затруднения не отмечены.'));
 }
 }
 parent.append(section);
}
function display(){
 const r=collector.report();$('totals').textContent='Принято попыток: '+r.acceptedAttempts+' (всего в сеансе) · Исключено конфликтных номеров: '+r.quarantinedReceipts+'.';
 $('rounds').replaceChildren();$('pair-first').replaceChildren();$('pairs').replaceChildren();
 $('rounds').className='group-grid';$('pairs').className='group-grid';
 const match=g=>(!$('wire').value||$('wire').value===g.wire)&&(!$('mode').value||$('mode').value===g.mode)&&(!$('order').value||$('order').value===g.order)&&($('empty').checked||g.n>0);
 const rounds=r.roundGroups.filter(match),pairs=r.pairs.filter(match);
 for(const g of rounds)group($('rounds'),wire(g.wire)+' · '+mode(g.mode)+' · '+g.order+' · раунд '+g.round+' · история '+g.story+' · '+help(g.helper),g.n,g.totals,g.opportunities,null,g.issueAttempts);
 const pairRows=[...pairs.filter(p=>p.n>0),...pairs.filter(p=>!p.n)];
 for(const [i,p] of pairRows.entries())group($(i<2?'pair-first':'pairs'),wire(p.wire)+' · '+mode(p.mode)+' · '+p.order+' · '+help(p.firstHelper)+' → '+help(p.secondHelper),p.n,p.round2MinusRound1,p.opportunitiesPerRound,p.n?[p.round1,p.round2]:null);
 if(!rounds.length)$('rounds').append(element('p','Нет наблюдений в выбранных условиях.'));
 if(!pairs.length)$('pair-first').append(element('p','Нет сопоставленных раундов в выбранных условиях.'));
 const label=($('wire').value?wire($('wire').value):'Все версии')+' · '+($('mode').value?mode($('mode').value):'Оба формата')+' · '+($('order').value||'Все порядки')+($('empty').checked?' · включая пустые':' · без пустых');
 $('filter-summary').textContent=label+'. Непустых условий: '+rounds.filter(g=>g.n).length+'; парных: '+pairs.filter(g=>g.n).length+'. Попыток в выбранных условиях: '+pairs.reduce((n,g)=>n+g.n,0)+'.';
 const hasData=r.acceptedAttempts>0||r.quarantinedReceipts>0;$('export').disabled=pending||!hasData;$('print').disabled=pending||!hasData;$('backup-save').disabled=pending||!hasData;
 $('backup-file').disabled=pending;$('files').disabled=pending;$('files-cancel').disabled=!filesPending;
}
function reset(){
 epoch++;pending=false;filesPending=false;invalidate();collector.clear();$('files').value='';$('backup-file').value='';revoke();applyFilters(api.defaults());
 if(readBlocked)showReadBlocked();else{let removed=false;try{sessionStorage.removeItem(storageKey);removed=sessionStorage.getItem(storageKey)===null}catch{}
 if(removed)$('storage-status').textContent='Снимок вкладки удалён.';else $('storage-status').textContent='Удаление снимка не подтверждено; очистите данные вкладки вручную.';}
 persist=false;$('persist').checked=false;$('status').textContent='Данные очищены. Условия сравнения сброшены.';$('backup-status').textContent='Приём и восстановление отменены.';display()
}
$('clear').onclick=reset;
 for(const id of ['wire','mode','order','empty'])$(id).onchange=()=>{authoritativeFilters=getFilters();syncStorage();display()};
$('filters-reset').onclick=()=>{applyFilters(api.defaults());syncStorage();display()};
$('files').onchange=async e=>{
 const focused=document.activeElement===e.target,files=Array.from(e.target.files||[]);e.target.value='';if(!files.length)return;
 const turn=++epoch;invalidate();
 if(files.length>api.LIMIT){pending=false;filesPending=false;$('files').disabled=false;$('status').textContent='Не более 50 файлов. Данные не изменены.';display();return}
 pending=true;filesPending=true;$('status').textContent='Чтение файлов…';display();if(focused)$('files-cancel').focus();
 const raw=[];
 for(const file of files){try{if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>api.MAX_BYTES)throw Error('limit');const buf=await file.arrayBuffer();if(!(buf instanceof ArrayBuffer)||buf.byteLength!==file.size)throw Error('length');raw.push(buf);}catch{raw.push(null)}if(turn!==epoch)return}
 if(turn!==epoch)return;
 const cancelFocused=document.activeElement===$('files-cancel');const result=collector.ingest(raw);if(result.committed)syncStorage();pending=false;filesPending=false;$('files').disabled=false;
 $('status').textContent=result.committed?'Новых номеров: '+result.fresh+'. Повторов: '+result.repeat+'. Новых конфликтов: '+result.conflict+'. Неверных: '+result.bad+' (чужое упражнение или схема: '+result.wrongExercise+'; повреждение/поля: '+result.badFormat+'). Всего номеров с карантином: '+result.known+'.':'Превышен общий лимит номеров. Вся пачка отклонена; ранее принятые данные не изменены.';
 display();if(cancelFocused||focused&&document.activeElement===document.body)$('files').focus();
};
$('files-cancel').onclick=()=>{if(!filesPending)return;epoch++;pending=false;filesPending=false;invalidate();$('status').textContent='Приём отменён. Ранее принятые данные и условия сравнения сохранены.';display();$('files').focus()};
$('export').onclick=()=>{
 if($('export').disabled)return;
 download(JSON.stringify(collector.report(),null,2),'FirstAid-study-aggregate.json');
};
$('print').onclick=()=>{if(!$('print').disabled)window.print()};
$('persist').onchange=()=>{
 if(readBlocked){showReadBlocked();return}
 persist=$('persist').checked;
 if(persist){syncStorage();return}
 let removed=false;try{sessionStorage.removeItem(storageKey);removed=sessionStorage.getItem(storageKey)===null}catch{}
 $('storage-status').textContent=removed?'Автосохранение выключено; снимок удалён.':'Автосохранение выключено; удаление снимка не подтверждено. Очистите данные вкладки вручную.';
};
$('backup-save').onclick=()=>{if(!$('backup-save').disabled)download(JSON.stringify(collector.backup(),null,2),'FirstAid-study-session.json')};
$('backup-file').onchange=async e=>{
 const focused=document.activeElement===e.target,file=e.target.files?.[0];e.target.value='';if(!file)return;
 const turn=++epoch;invalidate();pending=true;filesPending=false;$('backup-status').textContent='Проверка копии…';
 // Cancel remains non-destructive even while the selected bytes are reading.
 $('backup-cancel').disabled=false;if(focused)$('backup-cancel').focus();display();
 try{
  if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>api.BACKUP_MAX_BYTES)throw Error('size');
  const bytes=await file.arrayBuffer();if(turn!==epoch)return;
  if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('length');
  const v=new Uint8Array(bytes);if(v.length>=3&&v[0]===239&&v[1]===187&&v[2]===191)throw Error('BOM');
  const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(v);
  const shadow=api.createCollector(),report=shadow.restore(raw);
  preview=raw;$('backup-apply').disabled=false;$('backup-cancel').disabled=false;
  $('backup-status').textContent='Копия проверена: '+report.acceptedAttempts+' попыток, '+report.quarantinedReceipts+' конфликтных номеров. Текущий сеанс пока не изменён.';
 }catch{if(turn===epoch)$('backup-status').textContent='Копия отклонена; текущий сеанс сохранён.'}
 finally{if(turn===epoch){
  const cancelFocused=document.activeElement===$('backup-cancel');
  pending=false;display();
  if(preview===null){if(cancelFocused)$('backup-file').focus();$('backup-cancel').disabled=true}
  if(focused&&document.activeElement===document.body)$('backup-file').focus();
 }}
};
$('backup-apply').onclick=()=>{if(preview===null||pending)return;try{collector.restore(preview);invalidate();syncStorage();$('backup-status').textContent='Сеанс восстановлен; итоги пересчитаны, карантин сохранён.';display();$('report-title').focus()}catch{invalidate();$('backup-status').textContent='Восстановление отклонено; текущий сеанс сохранён.';$('backup-file').focus()}};
$('backup-cancel').onclick=()=>{if(filesPending)return;epoch++;pending=false;invalidate();$('backup-status').textContent='Восстановление отменено; текущий сеанс сохранён.';display();$('backup-file').focus()};
function recoverCurrent(){
 // The current same-tab storage (not browser history form state) determines
 // whether a prior explicit opt-in is still valid.
 if(readBlocked){showReadBlocked();return}
 let raw;try{raw=sessionStorage.getItem(storageKey)}catch{showReadBlocked();return}
 collector.clear();persist=false;$('persist').checked=false;applyFilters(api.defaults());
 try{if(raw!==null){const saved=api.restoreLocal(raw,collector);applyFilters(saved.filters);persist=true;$('persist').checked=true;if(syncStorage())$('storage-status').textContent=saved.filtersRecovered?'Сеанс и выбранные условия восстановлены из снимка этой вкладки.':saved.legacy?'Сеанс восстановлен из прежней копии; условия сравнения по умолчанию.':'Сеанс восстановлен; повреждённые условия сравнения сброшены.'}
 else $('storage-status').textContent='Автосохранение выключено; снимка вкладки нет.'}
 catch{let removed=false;try{sessionStorage.removeItem(storageKey);removed=sessionStorage.getItem(storageKey)===null}catch{}$('storage-status').textContent=removed?'Повреждённая копия отклонена и удалена.':'Копия не принята; удаление не подтверждено.'}
}
recoverCurrent();
window.addEventListener('pagehide',()=>{epoch++;pending=false;filesPending=false;invalidate();revoke();if(!persist)collector.clear()});
window.addEventListener('pageshow',e=>{
 if(e.persisted){recoverCurrent();$('status').textContent='Приём незавершённых файлов отменён при уходе со страницы.';}
 // Some browsers restore form controls independently during history traversal.
 // Reflect only the application state, never treat this as user opt-in.
 requestAnimationFrame(()=>{$('persist').checked=persist;applyFilters(authoritativeFilters);display()});
});
display();
})();
