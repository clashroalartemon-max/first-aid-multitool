'use strict';
(function(){
const C=ClassroomV5,$=id=>document.getElementById(id),key='firstaid-classroom-neutral-v5';let state=C.blank(),persist=false,readBlocked=false,preview=null,backupReading=false,epoch=0;
const out=(id,text)=>{$(id).textContent=text}, val=id=>$(id).value, num=id=>{const x=val(id);return x===''?NaN:Number(x)};
const sampleMap={schema:'classroom-kit-v1',kit:'NEUTRAL-01',items:[{id:'OBJ-A',cell:1},{id:'OBJ-B',cell:5},{id:'OBJ-C',cell:9}]};
const sampleSignal={schema:'classroom-signal-v2',synthetic:true,events:[{type:'stage',atMs:0,unit:'s',value:0},{type:'signal',atMs:250,unit:'count',value:null},{type:'signal',atMs:500,unit:'count',value:3}]};
function showReadBlocked(){persist=false;readBlocked=true;$('persist').checked=false;$('persist').disabled=true;out('storageStatus','Не удалось прочитать прежнюю копию; она не изменена. Текущий сеанс временный. Скачайте данные перед перезагрузкой; восстановите доступ к хранилищу и перезагрузите страницу для чтения копии.')}
function storageWrite(){if(!persist||readBlocked)return;try{sessionStorage.setItem(key,JSON.stringify(state));out('storageStatus','Снимок этой вкладки обновлён. Для переноса скачайте JSON.')}catch(e){try{sessionStorage.removeItem(key)}catch{}persist=false;$('persist').checked=false;out('storageStatus','Сохранение не удалось; старая копия удалена по возможности. Скачайте JSON. Текущий сеанс не потерян.')}}
function invalidate(message='Предпросмотр снимка отменён: текущий сеанс не заменён. Выберите снимок снова.',restoreFocus=true){
 const pending=preview!==null||backupReading;
 if(restoreFocus&&document.activeElement===$('backupApply'))$('backupFile').focus();
 preview=null;backupReading=false;epoch++;$('backupApply').disabled=true;
 if(pending&&message)out('backupStatus',message);
}
function commit(next,restoring=false){state=C.validate(next);invalidate(restoring?null:undefined);storageWrite();render()}
function safe(id,fn){return (...args)=>{try{return fn(...args)}catch(e){out(id,'Отклонено: '+e.message)}}}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function importFile(e,limit,id,accept){const file=e.target.files[0];if(!file)return;invalidate();const ticket=epoch;if(id==='backupStatus'){backupReading=true;out(id,'Проверка снимка… Текущий сеанс не изменён.')}try{if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>limit)throw Error('Файл недопустимого размера');const bytes=await file.arrayBuffer();if(ticket!==epoch)return;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('Размер прочитанного файла не совпал');const raw=C.decodeStrict(bytes,limit);const x=C.parseStrict(raw,limit);if(ticket===epoch)accept(x)}catch(err){if(ticket===epoch)out(id,'Отклонено: '+err.message+'. Принятый сеанс сохранён.')}finally{if(ticket===epoch&&id==='backupStatus')backupReading=false;if(ticket===epoch||e.target.files[0]===file)e.target.value=''}}
function roomInput(){return C.roomPacket({schema:'classroom-pause-k7-v1',scenario:C.SCENE,room:val('room'),pause:num('pause'),ready:num('ready'),size:num('roomSize')})}
function roomAccept(x){const r=C.putRoom(state,x);commit(r.state);out('roomStatus',r.status==='duplicate'?'Повтор: статистика не изменена.':'Пакет принят.') }
function kitLoad(map){commit(C.transition(state,s=>{s.kit={map:C.kitMap(map),before:null,after:null}}));$('kitLayout').hidden=true;out('kitStatus','Условная карта принята; старые измерения не смешиваются.')}
function signalLoad(packet){commit(C.transition(state,s=>{s.signal={packet:C.signalPacket(packet),markers:[]}}));out('signalStatus','Синтетический пакет принят; прежние метки не смешиваются.')}
function render(){
 const waits=['before','after'].map(p=>{const w=state.wait[p],sum=C.waitSummary(w),phase=p==='before'?'До':'После';return phase+': '+(w.closed?'закрыто':'открыто')+'; '+(sum?sum.unnecessaryMs+' мс лишних ожиданий; '+sum.observedCount+' записей':'общий итог не подтверждён')+'\n'+w.intervals.map(x=>x.role+' → '+x.needs+' '+x.start+'–'+x.end+' мс ('+({yes:'необходимое',no:'лишнее',unknown:'не определено'})[x.necessary]+')').join('\n')}).join('\n\n');
 const a=C.waitSummary(state.wait.before),b=C.waitSummary(state.wait.after);
 out('waitSummary',waits+(a&&b?'\nИзменение после − до: '+(b.unnecessaryMs-a.unnecessaryMs)+' мс':''));
 const rows=$('roomRows');rows.replaceChildren();for(const r of C.compareRooms(state)){const tr=document.createElement('tr');for(const v of [r.pause,...[r.a,r.b].map(x=>x?x.ready+' / '+x.size+' ('+x.percent.toFixed(1)+'%)':'нет пакета'),r.deltaPoints===null?'—':r.deltaPoints.toFixed(1)]){const td=document.createElement('td');td.textContent=v;tr.append(td)}rows.append(tr)}
 $('stationPassport').hidden=!state.station.opened;out('stationRepeats','Повторных вводов: '+state.station.repeats);
 const kit=state.kit,old=val('kitID'),sel=$('kitID');sel.replaceChildren();if(kit){for(const x of kit.map.items){const o=document.createElement('option');o.value=x.id;o.textContent=x.id;sel.append(o)}if(kit.map.items.some(x=>x.id===old))sel.value=old;out('kitLayout',Array.from({length:9},(_,i)=>(i+1)+': '+(kit.map.items.find(x=>x.cell===i+1)?.id??'—')).join('\n'));const r=C.kitResult(kit);out('kitSummary','До: '+(kit.before?kit.before.id+' • '+kit.before.elapsedMs+' мс • '+(r.beforeCorrect?'верно':'неверно'):'нет')+'\nПосле: '+(kit.after?kit.after.id+' • '+kit.after.elapsedMs+' мс • '+(r.afterCorrect?'верно':'неверно'):'нет')+'\nРазница: '+(r.deltaMs===null?'не сопоставляется':r.deltaMs+' мс'))}else{out('kitSummary','Нет карты.');out('kitLayout','');$('kitLayout').hidden=true}
 for(const id of ['kitReveal','kitBefore','kitAfter'])$(id).disabled=!kit;
 const s=C.signalResult(state.signal);$('markerAdd').disabled=!s;out('signalCounts',s?'Не измерено: '+s.counts.missing+'; ноль: '+s.counts.zero+'; ненулевых: '+s.counts.nonzero:'Нет измерений.');out('signalSummary',s?s.events.map(e=>e.atMs+' мс • '+e.type+' / '+e.unit+' = '+(e.value===null?'не измерено':e.value)+' • этап '+(e.marker===null?'нет':e.marker)).join('\n'):'');
}
let raw;try{raw=sessionStorage.getItem(key)}catch{showReadBlocked()}
try{if(!readBlocked&&raw!==null){state=C.validate(C.parseStrict(raw));persist=true;$('persist').checked=true;out('storageStatus','Восстановлен снимок этой вкладки.');}}catch(e){try{sessionStorage.removeItem(key)}catch{}out('storageStatus','Снимок не принят; исходные данные не применены.')}
$('persist').onchange=()=>{if(readBlocked){showReadBlocked();return}persist=$('persist').checked;if(persist)storageWrite();else{try{sessionStorage.removeItem(key);out('storageStatus','Автовосстановление выключено; снимок вкладки удалён.')}catch(e){out('storageStatus','Удаление снимка не подтверждено; очистите данные этой вкладки вручную.')}}};
$('backupSave').onclick=()=>download('classroom-neutral-v5.json',C.validate(state));
$('backupFile').onchange=e=>importFile(e,1048576,'backupStatus',x=>{preview=C.validate(x);$('backupApply').disabled=false;out('backupStatus','Снимок проверен: '+preview.rooms.length+' пакетов комнат; '+(preview.signal?preview.signal.packet.events.length:0)+' синтетических измерений. Для замены нажмите подтверждение. Текущий сеанс пока не изменён.')});
$('backupApply').onclick=safe('backupStatus',()=>{if(!preview)throw Error('Нет проверенного снимка');commit(preview,true);$('kitLayout').hidden=true;out('backupStatus','Снимок восстановлен. Производные итоги пересчитаны.')});
$('backupCancel').onclick=()=>{invalidate(null);$('backupFile').value='';out('backupStatus','Импорт отменён. Текущий сеанс сохранён.')};
$('reset').onclick=()=>{if(confirm('Очистить нейтральный сеанс? Скачанные файлы сохранятся.')){commit(C.blank());out('backupStatus','Сеанс очищен.')}};
$('waitAdd').onclick=safe('waitStatus',()=>{commit(C.addWait(state,val('waitPhase'),{role:val('waitRole'),needs:val('waitNeeds'),necessary:val('waitNecessary'),start:num('waitStart'),end:num('waitEnd')}));out('waitStatus','Интервал принят.')});
$('waitClose').onclick=safe('waitStatus',()=>{commit(C.closeWait(state,val('waitPhase'),false));out('waitStatus','Раунд закрыт.')});
$('waitZero').onclick=safe('waitStatus',()=>{commit(C.closeWait(state,val('waitPhase'),true));out('waitStatus','Ноль подтверждён явно.')});
$('roomAdd').onclick=safe('roomStatus',()=>roomAccept(roomInput()));
$('roomDownload').onclick=safe('roomStatus',()=>download('classroom-pause-'+val('room')+'-'+val('pause')+'.json',roomInput()));
$('roomDelete').onclick=safe('roomStatus',()=>{commit(C.transition(state,x=>{const r=val('room'),p=num('pause');if(!x.rooms.some(t=>t.room===r&&t.pause===p))throw Error('Нет такой записи');x.rooms=x.rooms.filter(t=>!(t.room===r&&t.pause===p))}));out('roomStatus','Выбранный пакет удалён.')});
$('roomFile').onchange=e=>importFile(e,2048,'roomStatus',roomAccept);
const station=safe('stationStatus',()=>{const r=C.recordStation(state,val('stationInput'));commit(r.state);out('stationStatus',r.status==='duplicate'?'Повтор распознан: прежний паспорт.':'Паспорт станции найден.')});
$('stationOpen').onclick=station;$('stationInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();station()}};
$('kitSample').onclick=safe('kitStatus',()=>kitLoad(sampleMap));$('kitFile').onchange=e=>importFile(e,4096,'kitStatus',kitLoad);$('kitReveal').onclick=()=>{$('kitLayout').hidden=!$('kitLayout').hidden};
for(const p of ['before','after'])$('kit'+(p==='before'?'Before':'After')).onclick=safe('kitStatus',()=>{commit(C.transition(state,s=>{if(!s.kit)throw Error('Нет карты');if(p==='before')s.kit.after=null;s.kit[p]={id:val('kitID'),cell:num('kitCell'),elapsedMs:num('kitMs')}}));$('kitLayout').hidden=true;out('kitStatus','Попытка принята.')});
$('signalSample').onclick=safe('signalStatus',()=>signalLoad(sampleSignal));$('signalFile').onchange=e=>importFile(e,100000,'signalStatus',signalLoad);
$('signalClear').onclick=()=>{commit(C.transition(state,s=>{s.signal=null}));out('signalStatus','Буфер очищен.')};
$('markerAdd').onclick=safe('signalStatus',()=>{commit(C.transition(state,s=>{if(!s.signal)throw Error('Нет пакета');s.signal.markers.push({id:num('markerId'),atMs:num('markerMs')})}));out('signalStatus','Метка принята.')});
window.addEventListener('pagehide',()=>{invalidate(null,false);for(const id of ['backupFile','roomFile','kitFile','signalFile'])$(id).value=''});
window.addEventListener('pageshow',event=>{if(event.persisted){out('backupStatus','Незавершённый импорт отменён при переходе. Текущий сеанс сохранён.');render()}});
render();
if(location.hash==='#station-ST-K7'){$('stationInput').value='ST-K7';if(!state.station.opened)station();else out('stationStatus','Паспорт восстановлен; перезагрузка не считается новым сканированием.')}
})();
