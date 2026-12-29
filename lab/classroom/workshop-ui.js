(()=>{'use strict';
const C=window.ClassroomV5, W=window.WorkshopV9,$=id=>document.getElementById(id),set=(id,t)=>{$(id).textContent=t},v=id=>$(id).value,n=id=>v(id)===''?NaN:Number(v(id)),round=()=>v('liveRound');
const clocks={before:null,after:null};let waits=W.blankWait(),replayIndex=0,gate=null,map=null,trial=null,trialClock=null,trialPhase=null,rawCsv=null,markers=[],qrEpoch=0;
const epochs={gate:0,kit:0,csv:0};const mark=(scope)=>++epochs[scope];
function safe(id,fn){return (...args)=>{try{return fn(...args)}catch(e){set(id,'Отклонено: '+e.message)}}}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function importFile(e,scope,limit,status,parse){const file=e.target.files[0];if(!file)return;const ticket=mark(scope);try{if(!Number.isSafeInteger(file.size)||file.size<1||file.size>limit)throw Error('Размер файла недопустим');const bytes=await file.arrayBuffer();if(ticket!==epochs[scope])return;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('Размер прочитанного файла не совпал');const raw=C.decodeStrict(bytes,limit);if(ticket===epochs[scope])parse(raw)}catch(err){if(ticket===epochs[scope])set(status,'Отклонено: '+err.message+'. Текущие данные сохранены.')}finally{if(ticket===epochs[scope]||e.target.files[0]===file)e.target.value=''}}
const millis=start=>{if(start===null)throw Error('Таймер не работает');return Math.max(0,Math.floor(performance.now()-start))};
function liveRender(){
 const p=waits[round()],live=p.elapsed!==null&&!p.interrupted&&!p.closed,working=Object.values(clocks).some(t=>t!==null);
 $('liveStart').disabled=working||p.elapsed!==null||round()==='after'&&!waits.before.closed;
 $('liveBegin').disabled=!live;$('liveEnd').disabled=!live;$('liveClose').disabled=!live||p.active.length>0;
 $('liveZero').disabled=!live||p.active.length>0||p.intervals.length>0;
 $('liveRound').disabled=working;
 set('liveBoard',(p.interrupted?'Прерван':p.closed?'Закрыт':live?'Идёт':'Не начат')+'\n'+['R1','R2','R3'].map(r=>{const a=p.active.find(x=>x.role===r);return r+': '+(a?'ожидает '+a.needs+' с '+a.start+' мс':'нет активного ожидания')}).join('\n')+(W.cycles(p.active).length?'\nЦикл ожиданий: '+W.cycles(p.active).join('; '):''));
 const frames=W.replay(p);replayIndex=Math.min(replayIndex,Math.max(0,frames.length-1));const current=frames[replayIndex];$('replayPrev').disabled=replayIndex===0;$('replayNext').disabled=replayIndex>=frames.length-1;
 set('replayFrame',current?'Эпизод '+(replayIndex+1)+'/'+frames.length+' · '+current.start+'–'+current.end+' мс: '+current.waiting.map(x=>x.role+' → '+x.needs+' ('+({yes:'необходимое',no:'лишнее',unknown:'не определено'})[x.necessary]+')').join('; '):'Нет записанного ненулевого интервала ожидания; это не подтверждает нулевой раунд.');
 const r=W.waitResult(waits),parts=['before','after'].map(k=>r[k]?(k==='before'?'До':'После')+': '+r[k].unnecessaryCount+' лишних интервалов / '+r[k].unnecessaryMs+' мс на общей шкале':(k==='before'?'До':'После')+': итог не определён');
 set('liveCompare',parts.concat(r.delta?'После − до: '+r.delta.unnecessaryCount+' интервалов; '+r.delta.unnecessaryMs+' мс':'Сравнение недоступно').join('\n'));
}
$('liveRound').onchange=()=>{replayIndex=0;liveRender()};
$('liveStart').onclick=safe('liveStatus',()=>{let p=round();waits=W.liveWait(waits,p,'start',0);clocks[p]=performance.now();replayIndex=0;set('liveStatus','Таймер начат.');liveRender()});
function liveAction(op,row,close=false){let p=round();waits=W.liveWait(waits,p,op,millis(clocks[p]),row);if(close)clocks[p]=null;set('liveStatus',close?'Раунд завершён.':'Событие принято.');liveRender()}
$('liveBegin').onclick=safe('liveStatus',()=>liveAction('begin',{role:v('liveRole'),needs:v('liveNeeds'),necessary:v('liveNecessary')}));
$('liveEnd').onclick=safe('liveStatus',()=>liveAction('end',{role:v('liveRole')}));
$('liveClose').onclick=safe('liveStatus',()=>liveAction('close',null,true));
$('liveZero').onclick=safe('liveStatus',()=>liveAction('close',{zero:true},true));
$('liveReset').onclick=safe('liveStatus',()=>{if(!confirm('Сбросить выбранный раунд? Первый раунд сбрасывает и второй.'))return;const p=round();waits=W.liveWait(waits,p,'reset',0);clocks[p]=null;if(p==='before')clocks.after=null;replayIndex=0;liveRender();set('liveStatus','Раунд сброшен.')});
$('replayPrev').onclick=()=>{replayIndex=Math.max(0,replayIndex-1);liveRender()};$('replayNext').onclick=()=>{replayIndex++;liveRender()};
$('liveExport').onclick=()=>download('classroom-live-waits-v1.json',{schema:'classroom-live-waits-v1',scope:'neutral-training-only',rounds:W.waitValidate(waits),comparison:W.waitResult(waits),replay:{before:W.replay(waits.before),after:W.replay(waits.after)}});
function row(cells){let tr=document.createElement('tr');cells.forEach(x=>{let td=document.createElement('td');td.textContent=x;tr.append(td)});return tr}
const gateStorageKey='firstaid-classroom-gate-v11';let gatePersist=false;
function removeGateCopy(){try{sessionStorage.removeItem(gateStorageKey);return sessionStorage.getItem(gateStorageKey)===null}catch{return false}}
function saveGate(){
 if(!gatePersist)return;
 try{if(gate)sessionStorage.setItem(gateStorageKey,JSON.stringify(W.gateValidate(gate)));else if(!removeGateCopy())throw Error('remove');set('gateStorage',gate?'Состояние занятия сохранено в этой вкладке.':'Нет активного занятия; копия удалена.')}
 catch{gatePersist=false;$('gatePersist').checked=false;set('gateStorage','Сохранение не удалось. '+(removeGateCopy()?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'Текущее занятие остаётся в памяти; скачайте состояние.')}
}
function gateRender(focus=false){
 const rows=$('gateRows');rows.replaceChildren();let g=gate?W.gateInfo(gate):null;let complete=g?.done===true;
 $('gateSnapshot').disabled=!gate;$('gateClear').disabled=!gate;$('gateSave').disabled=!gate||complete;$('gateImport').disabled=!gate;$('gateExportPrior').disabled=!gate;
 set('gateStage',g?(complete?'Четыре паузы завершены':'Занятие '+gate.session+' • пауза '+g.stage+'/4'):'Нет занятия');set('gatePrompt',g?.prompt||'Создайте занятие.');$('gateDebrief').hidden=!complete;
 if(g)for(const r of g.rows)rows.append(row([r.stage,...[r.roomA,r.roomB].map(x=>x?x.ready+' / '+x.size+' · редакция '+x.revision:'нет пакета'),r.closed?'закрыта':r.stage===g.stage?'текущая':'ещё закрыта']));
 if(focus)$('gateStage').focus()
}
$('gateStart').onclick=safe('gateStatus',()=>{const next=W.gateBlank(v('gateCode').trim().toUpperCase());if(gate&&!confirm('Начать новое занятие, заменив текущий журнал?'))return;gate=next;mark('gate');saveGate();set('gateStatus','Занятие создано.');gateRender(true)});
$('gateSave').onclick=safe('gateStatus',()=>{const p=W.gatePacket(gate,v('gateRoom'),n('gateReady'),n('gateSize'));const r=W.gatePut(gate,p);gate=r.state;mark('gate');saveGate();download('k7-'+p.session+'-'+p.room+'-p'+p.stage+'-r'+p.revision+'.json',p);set('gateStatus',r.status==='advanced'?'Обе комнаты подтвердили готовность.':'Пакет принят: передайте его второй аудитории.');gateRender(r.status==='advanced')});
$('gateExportPrior').onclick=safe('gateStatus',()=>{const p=gate?.packets.find(x=>x.room===v('gateRoom')&&x.stage===n('gatePriorStage'));if(!p)throw Error('Такого принятого пакета нет');download('k7-'+p.session+'-'+p.room+'-p'+p.stage+'-r'+p.revision+'.json',p);set('gateStatus','Принятый пакет скачан без изменения статистики.')});
$('gateImport').onchange=e=>importFile(e,'gate',4096,'gateStatus',raw=>{const r=W.gatePut(gate,C.parseStrict(raw,4096));gate=r.state;saveGate();set('gateStatus',r.status==='duplicate'?'Повтор: нет изменений.':r.status==='advanced'?'Обе комнаты подтвердили готовность.':'Полученный пакет принят.');gateRender(r.status==='advanced')});
$('gateRestore').onchange=e=>importFile(e,'gate',16384,'gateStatus',raw=>{const next=W.gateValidate(C.parseStrict(raw,16384));if(gate&&!confirm('Заменить текущее состояние проверенным файлом?')){set('gateStatus','Отменено.');return}gate=next;saveGate();$('gateCode').value=gate.session;set('gateStatus','Состояние восстановлено.');gateRender(true)});
$('gateSnapshot').onclick=safe('gateStatus',()=>{if(!gate)throw Error('Нет занятия');download('k7-'+gate.session+'-session.json',W.gateValidate(gate))});
$('gatePersist').onchange=()=>{gatePersist=$('gatePersist').checked;if(gatePersist)saveGate();else set('gateStorage',removeGateCopy()?'Автосохранение выключено; копия удалена.':'Автосохранение выключено; удаление копии не подтверждено. Очистите данные вкладки вручную.')};
$('gateClear').onclick=()=>{if(!gate||!confirm('Очистить занятие и его локальную копию? Скачанные файлы сохранятся.'))return;mark('gate');gate=null;gatePersist=false;$('gatePersist').checked=false;$('gateCode').value='';$('gateImport').value='';$('gateRestore').value='';set('gateStatus','Занятие очищено.');set('gateStorage',removeGateCopy()?'Снимок удалён.':'Удаление снимка не подтверждено.');gateRender(true)};
try{const raw=sessionStorage.getItem(gateStorageKey);if(raw!==null){gate=W.gateValidate(C.parseStrict(raw,16384));gatePersist=true;$('gatePersist').checked=true;$('gateCode').value=gate.session;set('gateStorage','Принятые пакеты восстановлены из снимка этой вкладки.')}}catch{gate=null;set('gateStorage',removeGateCopy()?'Снимок отклонён и удалён.':'Снимок не принят; удаление не подтверждено.')}

function openQr(code){const id=C.stationCode(code);$('qrInput').value=id;$('qrPassport').hidden=false;set('qrStatus','Паспорт станции ST-K7 открыт.');}
$('qrOpen').onclick=safe('qrStatus',()=>{qrEpoch++;openQr(v('qrInput'))});$('qrInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('qrOpen').onclick()}};
$('qrPhoto').onchange=async e=>{const file=e.target.files[0];if(!file)return;const ticket=++qrEpoch;let bitmap;try{if(typeof BarcodeDetector!=='function'||typeof createImageBitmap!=='function')throw Error('Декодирование фото в этом браузере недоступно. Введите ST-K7 вручную');if(file.size<1||file.size>5000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Допустимо фото PNG/JPEG/WebP до 5 МБ');const bytes=await file.arrayBuffer();if(ticket!==qrEpoch)return;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('Размер прочитанного фото не совпал');const bounds=W.photoBounds(bytes,file.type);if(ticket!==qrEpoch)return;bitmap=await createImageBitmap(new Blob([bytes],{type:file.type}));if(ticket!==qrEpoch)return;if(!((bitmap.width===bounds.width&&bitmap.height===bounds.height)||(bitmap.width===bounds.height&&bitmap.height===bounds.width)))throw Error('Декодированные размеры фото не совпали с заголовком');const found=await new BarcodeDetector({formats:['qr_code']}).detect(bitmap);if(ticket!==qrEpoch)return;if(found.length!==1)throw Error('На фото должен быть один QR');openQr(found[0].rawValue)}catch(err){if(ticket===qrEpoch)set('qrStatus','Отклонено: '+err.message)}finally{bitmap?.close();if(ticket===qrEpoch||e.target.files[0]===file)e.target.value=''}};
const sample={schema:'classroom-kit-v1',kit:'NEUTRAL-01',items:[{id:'OBJ-A',cell:1},{id:'OBJ-B',cell:5},{id:'OBJ-C',cell:9}]};
function installMap(next){const valid=C.kitMap(next);if(trial&&!confirm('Сменить карту и сбросить измерения?'))return;trialClock=null;trialPhase=null;trial=null;map=valid;const sel=$('timedItem');sel.replaceChildren();for(const itm of map.items){const o=document.createElement('option');o.value=itm.id;o.textContent=itm.id;sel.append(o)}set('timedStatus','Карта принята.');timedRender()}
$('timedSample').onclick=safe('timedStatus',()=>{mark('kit');installMap(sample)});$('timedMap').onchange=e=>importFile(e,'kit',4096,'timedStatus',raw=>installMap(C.parseStrict(raw,4096)));
function timedRender(){
 const stats=trial?W.trialResult(trial):null,active=trialClock!==null;const current=trialPhase&&trial?trial[trialPhase]:[];const review=trial?.reviewed&&!active&&!stats?.after&&!trial?.interrupted;
 $('timedBefore').disabled=!map||!!trial;$('timedReview').disabled=!trial||!stats?.before||trial.reviewed||trial.interrupted;
 $('timedAfter').disabled=!trial||!trial.reviewed||active||!!stats?.after||trial.interrupted||trial.after.length>0;
 $('timedReset').disabled=!trial;$('timedExport').disabled=!trial;$('timedItem').disabled=!!trial||!map;
 const grid=$('timedGrid');grid.replaceChildren();for(let i=1;i<=9;i++){const btn=document.createElement('button');btn.type='button';btn.textContent='Ячейка '+i+(review?' • '+(map.items.find(x=>x.cell===i)?.id??'пусто'):'');btn.disabled=!active||current.some(x=>x.cell===i);btn.setAttribute('aria-pressed',String(current.some(x=>x.cell===i)));btn.onclick=safe('timedStatus',()=>{
  if(trialClock===null)throw Error('Замер не начат');const elapsed=millis(trialClock);trial=W.trialAdd(trial,trialPhase,i,elapsed);const result=W.trialResult(trial),done=!!result[trialPhase];if(done){trialClock=null;trialPhase=null;set('timedStatus','Предмет найден. Замер '+elapsed+' мс.')}else set('timedStatus','Неверная ячейка; выберите другую.');
  timedRender();if(!done){const b=[...grid.children].find(x=>!x.disabled);if(b)b.focus()}else (trial.reviewed?$('timedExport'):$('timedReview')).focus()
 });grid.append(btn)}
 set('timedTarget',trial?'Цель: '+trial.item:map?'Выберите предмет карты '+map.kit:'Карта ещё не загружена.');
 const format=s=>s?s.elapsedMs+' мс; ошибок '+s.wrong:'не измерено';
 set('timedSummary',trial?'До: '+format(stats.before)+'\nПосле: '+format(stats.after)+'\nРазница: '+(stats.delta===null?'не сопоставляется':stats.delta+' мс')+(trial.interrupted?'\nЗамер прерван; повторите от начала.':''):'Нет замеров.');
}
$('timedBefore').onclick=safe('timedStatus',()=>{if(trial)throw Error('Начатый замер');mark('kit');trial=W.trialBlank(map,v('timedItem'));trialPhase='before';trialClock=performance.now();set('timedStatus','Найдите предмет.');timedRender();$('timedGrid').children[0].focus()});
$('timedReview').onclick=safe('timedStatus',()=>{trial=W.trialReview(trial);set('timedStatus','Изучите открытую карту. Второй замер скроет её.');timedRender();$('timedAfter').focus()});
$('timedAfter').onclick=safe('timedStatus',()=>{if(!trial?.reviewed||trialClock!==null||trial.after.length||trial.interrupted)throw Error('Неверная последовательность');trialPhase='after';trialClock=performance.now();set('timedStatus','Макет скрыт. Найдите тот же предмет.');timedRender();$('timedGrid').children[0].focus()});
$('timedReset').onclick=safe('timedStatus',()=>{if(!confirm('Сбросить оба замера?'))return;trial=null;trialClock=null;trialPhase=null;mark('kit');set('timedStatus','Измерения сброшены.');timedRender()});
$('timedExport').onclick=safe('timedStatus',()=>{if(!trial)throw Error('Нет измерения');if(trialClock!==null)throw Error('Завершите или прервите текущий замер');download('classroom-kit-timed-v1.json',{...W.trialValidate(trial),result:W.trialResult(trial)})});
const csvExample='atMs,type,unit,value\n0,stage,s,0\n250,signal,count,\n500,signal,count,3\n700,stage,s,0.250\n';
function csvRender(){const rows=$('csvRows');rows.replaceChildren();const r=rawCsv?W.telemetry(rawCsv,markers):null;
 for(const id of ['csvPacket','csvAudit','csvMark','csvClearMarks'])$(id).disabled=!r;
 set('csvCounts',r?'Не измерено: '+r.counts.missing+'; ноль: '+r.counts.zero+'; ненулевых: '+r.counts.nonzero:'Нет измерений.');
 if(r)r.sourceRows.forEach(x=>rows.append(row([x.line,x.timeText,x.type,x.unit,x.valueText===''?'(пусто)':x.valueText,x.value===null?'не измерено':x.value===0?'измеренный ноль':'измерено',x.marker??'нет'])))}
function installCsv(raw){W.csvDemo(raw);rawCsv=raw;markers=[];set('csvStatus','Демонстрационный CSV принят; прежние метки сброшены.');csvRender()}
$('csvFile').onchange=e=>importFile(e,'csv',100000,'csvStatus',installCsv);$('csvSample').onclick=safe('csvStatus',()=>{mark('csv');installCsv(csvExample)});
$('csvMark').onclick=safe('csvStatus',()=>{const next=markers.concat({id:n('csvMarkerId'),atMs:n('csvMarkerTime')});W.telemetry(rawCsv,next);markers=next;mark('csv');set('csvStatus','Метка принята.');csvRender()});
$('csvClearMarks').onclick=()=>{markers=[];mark('csv');set('csvStatus','Метки сняты.');csvRender()};
$('csvPacket').onclick=safe('csvStatus',()=>download('classroom-signal-v2.json',W.telemetry(rawCsv,markers).packet));
$('csvAudit').onclick=safe('csvStatus',()=>{const r=W.telemetry(rawCsv,markers);download('classroom-csv-audit-v1.json',{schema:'classroom-csv-audit-v1',synthetic:true,source:rawCsv,markers,rows:r.sourceRows,counts:r.counts})});
function suspend(){qrEpoch++;Object.keys(epochs).forEach(mark);for(const r of ['before','after'])if(clocks[r]!==null){try{waits=W.liveWait(waits,r,'interrupt',millis(clocks[r]))}finally{clocks[r]=null}set('liveStatus','Раунд прерван: вкладка была скрыта. Сбросьте его перед новым замером.')}if(trialClock!==null){trial=W.trialValidate({...trial,interrupted:true});trialClock=null;trialPhase=null;set('timedStatus','Замер прерван: вкладка была скрыта. Сбросьте для повтора.')}liveRender();timedRender()}
window.addEventListener('pagehide',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
liveRender();gateRender();timedRender();csvRender();
})();
