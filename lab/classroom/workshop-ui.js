(()=>{'use strict';
const C=window.ClassroomV5, W=window.WorkshopV9,$=id=>document.getElementById(id),set=(id,t)=>{$(id).textContent=t},v=id=>$(id).value,n=id=>v(id)===''?NaN:Number(v(id)),round=()=>v('liveRound');
const clocks={before:null,after:null};let waits=W.blankWait(),replayIndex=0,gate=null,map=null,trial=null,trialClock=null,trialPhase=null,rawCsv=null,markers=[],qrEpoch=0;
const epochs={gate:0,kit:0,csv:0,wait:0};const mark=(scope)=>++epochs[scope];
function safe(id,fn){return (...args)=>{try{return fn(...args)}catch(e){set(id,'Отклонено: '+e.message)}}}
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
async function importFile(e,scope,limit,status,parse){const file=e.target.files[0];if(!file)return;const ticket=mark(scope);try{if(!Number.isSafeInteger(file.size)||file.size<1||file.size>limit)throw Error('Размер файла недопустим');const bytes=await file.arrayBuffer();if(ticket!==epochs[scope])return;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('Размер прочитанного файла не совпал');const raw=C.decodeStrict(bytes,limit);if(ticket===epochs[scope])parse(raw)}catch(err){if(ticket===epochs[scope])set(status,'Отклонено: '+err.message+'. Текущие данные сохранены.')}finally{if(ticket===epochs[scope]||e.target.files[0]===file)e.target.value=''}}
const millis=start=>{if(start===null)throw Error('Таймер не работает');return Math.max(0,Math.floor(performance.now()-start))};
const waitStorageKey='firstaid-classroom-live-waits-v12';let waitPersist=false;
function removeWaitCopy(){try{sessionStorage.removeItem(waitStorageKey);return sessionStorage.getItem(waitStorageKey)===null}catch{return false}}
function saveWait(){
 if(!waitPersist)return false;
 try{sessionStorage.setItem(waitStorageKey,JSON.stringify({schema:'classroom-waits-local-v1',rounds:W.waitValidate(waits),phase:round()}));set('liveStorage','Доска сохранена в этой вкладке. Активный отсчёт не возобновляется после перезагрузки.');return true}
 catch{waitPersist=false;$('livePersist').checked=false;set('liveStorage','Сохранение не удалось. '+(removeWaitCopy()?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'Доска остаётся в памяти; скачайте журнал.');return false}
}
function changedWait(){mark('wait');saveWait()}
function loadWait(w,phase=round()){waits=W.waitRecover(w);clocks.before=clocks.after=null;$('liveRound').value=phase;replayIndex=0;liveRender()}
$('livePersist').onchange=()=>{waitPersist=$('livePersist').checked;if(waitPersist)saveWait();else set('liveStorage',removeWaitCopy()?'Автосохранение выключено; копия удалена.':'Удаление копии не подтверждено; очистите данные вкладки вручную.')};
$('liveRestore').onchange=e=>importFile(e,'wait',2097152,'liveStatus',raw=>{const next=W.waitImport(C.parseStrict(raw,2097152));if((waits.before.elapsed!==null||waits.after.elapsed!==null)&&!confirm('Заменить текущую доску проверенным журналом? Активный раунд будет прерван.')){set('liveStatus','Отменено. Текущая доска сохранена.');return}loadWait(next);changedWait();set('liveStatus','Журнал восстановлен; активный отсчёт прерван, итоги пересчитаны.')});
try{const raw=sessionStorage.getItem(waitStorageKey);if(raw!==null){const saved=C.parseStrict(raw,524288);if(saved?.schema!=='classroom-waits-local-v1'||Object.keys(saved).length!==3||!['before','after'].includes(saved.phase))throw Error('local wrapper');waits=W.waitRecover(saved.rounds);$('liveRound').value=saved.phase;waitPersist=true;$('livePersist').checked=true;if(saveWait())set('liveStorage','Доска восстановлена из снимка этой вкладки; незавершённый отсчёт прерван.')}}catch{waits=W.blankWait();set('liveStorage',removeWaitCopy()?'Повреждённая копия отклонена и удалена.':'Копия не принята; удаление не подтверждено.')}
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
$('liveRound').onchange=()=>{replayIndex=0;changedWait();liveRender()};
$('liveStart').onclick=safe('liveStatus',()=>{let p=round();waits=W.liveWait(waits,p,'start',0);clocks[p]=performance.now();replayIndex=0;set('liveStatus','Таймер начат.');changedWait();liveRender()});
function liveAction(op,row,close=false){let p=round();waits=W.liveWait(waits,p,op,millis(clocks[p]),row);if(close)clocks[p]=null;set('liveStatus',close?'Раунд завершён.':'Событие принято.');changedWait();liveRender()}
$('liveBegin').onclick=safe('liveStatus',()=>liveAction('begin',{role:v('liveRole'),needs:v('liveNeeds'),necessary:v('liveNecessary')}));
$('liveEnd').onclick=safe('liveStatus',()=>liveAction('end',{role:v('liveRole')}));
$('liveClose').onclick=safe('liveStatus',()=>liveAction('close',null,true));
$('liveZero').onclick=safe('liveStatus',()=>liveAction('close',{zero:true},true));
$('liveReset').onclick=safe('liveStatus',()=>{if(!confirm('Сбросить выбранный раунд? Первый раунд сбрасывает и второй.'))return;const p=round();waits=W.liveWait(waits,p,'reset',0);clocks[p]=null;if(p==='before')clocks.after=null;replayIndex=0;changedWait();liveRender();set('liveStatus','Раунд сброшен.')});
$('replayPrev').onclick=()=>{replayIndex=Math.max(0,replayIndex-1);liveRender()};$('replayNext').onclick=()=>{replayIndex++;liveRender()};
$('liveExport').onclick=()=>download('classroom-live-waits-v1.json',W.waitSnapshot(waits));
function row(cells){let tr=document.createElement('tr');cells.forEach(x=>{let td=document.createElement('td');td.textContent=x;tr.append(td)});return tr}
const gateStorageKey='firstaid-classroom-gate-v11';let gatePersist=false;
function removeGateCopy(){try{sessionStorage.removeItem(gateStorageKey);return sessionStorage.getItem(gateStorageKey)===null}catch{return false}}
function saveGate(){
 if(!gatePersist)return;
 try{if(gate)sessionStorage.setItem(gateStorageKey,JSON.stringify({schema:'classroom-gate-local-v2',state:W.gateValidate(gate),room:v('gateRoom')}));else if(!removeGateCopy())throw Error('remove');set('gateStorage',gate?'Состояние занятия сохранено в этой вкладке.':'Нет активного занятия; копия удалена.')}
 catch{gatePersist=false;$('gatePersist').checked=false;set('gateStorage','Сохранение не удалось. '+(removeGateCopy()?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'Текущее занятие остаётся в памяти; скачайте состояние.')}
}
function gateRender(focus=false){
 if(focus)for(const id of ['gateCode','gateSizeA','gateSizeB','gateReady','gateSize'])$(id).removeAttribute('aria-invalid');
 const prepared=gate?.setup; $('gateSetupSave').disabled=!prepared; $('gateSize').readOnly=Boolean(prepared); if(prepared){$('gateSize').value=prepared['size'+v('gateRoom')]; $('gateSizeA').value=prepared.sizeA; $('gateSizeB').value=prepared.sizeB} set('gateAssignment',prepared?'Подготовка '+prepared.session+' · '+prepared.scenario+' · метка '+prepared.ticket.slice(-8)+' · A: '+prepared.sizeA+' / B: '+prepared.sizeB:gate?'Исторический режим: проверка по коду без метки назначения.':'Подготовка не открыта.');
 const rows=$('gateRows');rows.replaceChildren();let g=gate?W.gateInfo(gate):null;let complete=g?.done===true;
 $('gateSnapshot').disabled=!gate;$('gateClear').disabled=!gate;$('gateSave').disabled=!gate||complete;$('gateImport').disabled=!gate;$('gateExportPrior').disabled=!gate;
 set('gateStage',g?(complete?'Четыре паузы завершены':'Занятие '+gate.session+' • пауза '+g.stage+'/4'):'Нет занятия');set('gatePrompt',g?.prompt||'Создайте занятие.');$('gateDebrief').hidden=!complete;
 if(g)for(const r of g.rows)rows.append(row([r.stage,...[r.roomA,r.roomB].map(x=>x?x.ready+' / '+x.size+' · редакция '+x.revision:'нет пакета'),r.closed?'закрыта':r.stage===g.stage?'текущая':'ещё закрыта']));
 if(focus)$('gateStage').focus()
}
function gateField(id,valid,message){const el=$(id);if(!valid){el.setAttribute('aria-invalid','true');el.focus();throw Error(message)}el.removeAttribute('aria-invalid')}
function gateCodeValue(){const code=v('gateCode').trim().toUpperCase();gateField('gateCode',/^[A-Z0-9]{6,12}$/.test(code),'Код занятия: 6–12 латинских заглавных букв/цифр');return code}
function gateNumber(id,min,max,message){const value=n(id);gateField(id,Number.isSafeInteger(value)&&value>=min&&value<=max,message);return value}
for(const id of ['gateCode','gateSizeA','gateSizeB','gateReady','gateSize'])$(id).addEventListener('input',()=>$(id).removeAttribute('aria-invalid'));
$('gateRoom').onchange=()=>{if(gate?.setup)$('gateSize').value=gate.setup['size'+v('gateRoom')];$('gateReady').value='';if(gate)saveGate();};
function openSetup(setup,created=false){const next=W.gateBlank(setup.session,setup);if(gate?.setup&&JSON.stringify(gate.setup)===JSON.stringify(setup)){set('gateStatus','Та же подготовка: принятые пакеты сохранены.');return true}if(gate&&!confirm('Открыть другое подготовленное занятие, заменив текущий журнал?')){set('gateStatus','Отменено. Текущий журнал сохранён.');return false}gate=next;mark('gate');$('gateCode').value=gate.session;$('gateReady').value='';saveGate();set('gateStatus',created?'Подготовка создана; передайте файл второй аудитории.':'Пакет подготовки открыт. Проверьте метку и состав.');gateRender(true);return true}
$('gatePrepare').onclick=safe('gateStatus',()=>{const ticket=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');const setup=W.gatePrepare(gateCodeValue(),ticket,gateNumber('gateSizeA',1,1000000,'Укажите численность комнаты A (1–1000000)'),gateNumber('gateSizeB',1,1000000,'Укажите численность комнаты B (1–1000000)'));if(openSetup(setup,true))download('k7-'+setup.session+'-setup.json',setup)});
$('gateSetupSave').onclick=safe('gateStatus',()=>{if(!gate?.setup)throw Error('Нет подготовленного занятия');download('k7-'+gate.session+'-setup.json',W.gateSetup(gate.setup));set('gateStatus','Подготовка скачана без изменения журнала.')});
$('gateSetupOpen').onchange=e=>importFile(e,'gate',4096,'gateStatus',raw=>openSetup(W.gateSetup(C.parseStrict(raw,4096))));
$('gateStart').onclick=safe('gateStatus',()=>{const next=W.gateBlank(gateCodeValue());if(gate&&!confirm('Начать новое занятие, заменив текущий журнал?'))return;gate=next;mark('gate');$('gateReady').value='';$('gateSize').value='';saveGate();set('gateStatus','Занятие создано.');gateRender(true)});
$('gateSave').onclick=safe('gateStatus',()=>{const size=gate?.setup?gate.setup['size'+v('gateRoom')]:gateNumber('gateSize',1,1000000,'Укажите численность комнаты (1–1000000)');const ready=gateNumber('gateReady',0,size,'Укажите число готовых от 0 до '+size);const p=W.gatePacket(gate,v('gateRoom'),ready,size);const r=W.gatePut(gate,p);gate=r.state;mark('gate');saveGate();download('k7-'+p.session+'-'+p.room+'-p'+p.stage+'-r'+p.revision+'.json',p);set('gateStatus',r.status==='advanced'?'Обе комнаты подтвердили готовность.':r.status==='duplicate'?'Повторное скачивание: редакция не изменена.':'Пакет принят: передайте его второй аудитории.');if(r.status==='advanced')$('gateReady').value='';gateRender(r.status==='advanced')});
$('gateExportPrior').onclick=safe('gateStatus',()=>{const p=gate?.packets.find(x=>x.room===v('gateRoom')&&x.stage===n('gatePriorStage'));if(!p)throw Error('Такого принятого пакета нет');download('k7-'+p.session+'-'+p.room+'-p'+p.stage+'-r'+p.revision+'.json',p);set('gateStatus','Принятый пакет скачан без изменения статистики.')});
$('gateImport').onchange=e=>importFile(e,'gate',4096,'gateStatus',raw=>{const r=W.gatePut(gate,C.parseStrict(raw,4096));gate=r.state;saveGate();set('gateStatus',r.status==='duplicate'?'Повтор: нет изменений.':r.status==='advanced'?'Обе комнаты подтвердили готовность.':'Полученный пакет принят.');if(r.status==='advanced')$('gateReady').value='';gateRender(r.status==='advanced')});
$('gateRestore').onchange=e=>importFile(e,'gate',16384,'gateStatus',raw=>{const next=W.gateValidate(C.parseStrict(raw,16384));if(gate&&!confirm('Заменить текущее состояние проверенным файлом?')){set('gateStatus','Отменено.');return}gate=next;saveGate();$('gateCode').value=gate.session;set('gateStatus','Состояние восстановлено.');gateRender(true)});
$('gateSnapshot').onclick=safe('gateStatus',()=>{if(!gate)throw Error('Нет занятия');download('k7-'+gate.session+'-session.json',W.gateValidate(gate))});
$('gatePersist').onchange=()=>{gatePersist=$('gatePersist').checked;if(gatePersist)saveGate();else set('gateStorage',removeGateCopy()?'Автосохранение выключено; копия удалена.':'Автосохранение выключено; удаление копии не подтверждено. Очистите данные вкладки вручную.')};
$('gateClear').onclick=()=>{if(!gate||!confirm('Очистить занятие и его локальную копию? Скачанные файлы сохранятся.'))return;mark('gate');gate=null;gatePersist=false;$('gatePersist').checked=false;$('gateCode').value='';$('gateImport').value='';$('gateRestore').value='';$('gateSetupOpen').value='';$('gateSizeA').value='';$('gateSizeB').value='';$('gateSize').value='';$('gateReady').value='';set('gateStatus','Занятие очищено.');set('gateStorage',removeGateCopy()?'Снимок удалён.':'Удаление снимка не подтверждено.');gateRender(true)};
try{const raw=sessionStorage.getItem(gateStorageKey);if(raw!==null){const saved=C.parseStrict(raw,16384);if(saved?.schema==='classroom-gate-local-v2'){if(Object.keys(saved).length!==3||!['A','B'].includes(saved.room))throw Error('local wrapper');gate=W.gateValidate(saved.state);$('gateRoom').value=saved.room}else gate=W.gateValidate(saved);gatePersist=true;$('gatePersist').checked=true;$('gateCode').value=gate.session;set('gateStorage','Принятые пакеты восстановлены из снимка этой вкладки.')}}catch{gate=null;set('gateStorage',removeGateCopy()?'Снимок отклонён и удалён.':'Снимок не принят; удаление не подтверждено.')}

function openQr(code){const id=C.stationCode(code);$('qrInput').value=id;$('qrPassport').hidden=false;set('qrStatus','Паспорт станции ST-K7 открыт.');}
$('qrOpen').onclick=safe('qrStatus',()=>{qrEpoch++;openQr(v('qrInput'))});$('qrInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('qrOpen').onclick()}};
$('qrPhoto').onchange=async e=>{const file=e.target.files[0];if(!file)return;const ticket=++qrEpoch;let bitmap;try{if(typeof BarcodeDetector!=='function'||typeof createImageBitmap!=='function')throw Error('Декодирование фото в этом браузере недоступно. Введите ST-K7 вручную');if(file.size<1||file.size>5000000||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Допустимо фото PNG/JPEG/WebP до 5 МБ');const bytes=await file.arrayBuffer();if(ticket!==qrEpoch)return;if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error('Размер прочитанного фото не совпал');const bounds=W.photoBounds(bytes,file.type);if(ticket!==qrEpoch)return;bitmap=await createImageBitmap(new Blob([bytes],{type:file.type}));if(ticket!==qrEpoch)return;if(!((bitmap.width===bounds.width&&bitmap.height===bounds.height)||(bitmap.width===bounds.height&&bitmap.height===bounds.width)))throw Error('Декодированные размеры фото не совпали с заголовком');const found=await new BarcodeDetector({formats:['qr_code']}).detect(bitmap);if(ticket!==qrEpoch)return;if(found.length!==1)throw Error('На фото должен быть один QR');openQr(found[0].rawValue)}catch(err){if(ticket===qrEpoch)set('qrStatus','Отклонено: '+err.message)}finally{bitmap?.close();if(ticket===qrEpoch||e.target.files[0]===file)e.target.value=''}};
const sample={schema:'classroom-kit-v1',kit:'NEUTRAL-01',items:[{id:'OBJ-A',cell:1},{id:'OBJ-B',cell:5},{id:'OBJ-C',cell:9}]};
const timedStorageKey='firstaid-classroom-kit-timed-v12';let timedPersist=false;
function removeTimedCopy(){try{sessionStorage.removeItem(timedStorageKey);return sessionStorage.getItem(timedStorageKey)===null}catch{return false}}
function saveTimed(){
 if(!timedPersist)return false;
 try{if(map){sessionStorage.setItem(timedStorageKey,JSON.stringify({schema:'classroom-kit-local-v1',map:C.kitMap(map),item:v('timedItem'),trial:trial?W.trialValidate(trial):null,active:trialPhase}));set('timedStorage','Макет и замер сохранены в этой вкладке. Активный отсчёт после перезагрузки прерывается.')}
 else if(!removeTimedCopy())throw Error('remove');return true}
 catch{timedPersist=false;$('timedPersist').checked=false;set('timedStorage','Сохранение не удалось. '+(removeTimedCopy()?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'Макет и замер остаются в памяти; завершённый или прерванный замер можно скачать.');return false}
}
function changedTimed(){mark('kit');saveTimed()}
function applyMap(valid,item=null){map=valid;const sel=$('timedItem');sel.replaceChildren();for(const itm of map.items){const o=document.createElement('option');o.value=itm.id;o.textContent=itm.id;sel.append(o)}if(item!==null)sel.value=item}
function installMap(next){const valid=C.kitMap(next);if(trial&&!confirm('Сменить карту и сбросить измерения?'))return;trialClock=null;trialPhase=null;trial=null;applyMap(valid);changedTimed();set('timedStatus','Карта принята.');timedRender()}
$('timedItem').onchange=()=>changedTimed();
$('timedPersist').onchange=()=>{timedPersist=$('timedPersist').checked;if(timedPersist){if(!map)set('timedStorage','Автосохранение включено; загрузите карту.');else saveTimed()}else set('timedStorage',removeTimedCopy()?'Автосохранение выключено; копия удалена.':'Удаление копии не подтверждено; очистите данные вкладки вручную.')};
$('timedRestore').onchange=e=>importFile(e,'kit',32768,'timedStatus',raw=>{const next=W.trialImport(C.parseStrict(raw,32768));if(map&&!confirm('Заменить текущие карту и замер проверенным отчётом?')){set('timedStatus','Отменено. Текущие данные сохранены.');return}trial=next;trialClock=trialPhase=null;applyMap(next.map,next.item);changedTimed();set('timedStatus','Отчёт восстановлен; расчёты пересчитаны.');timedRender()});
try{const raw=sessionStorage.getItem(timedStorageKey);if(raw!==null){const saved=C.parseStrict(raw,32768);if(saved?.schema!=='classroom-kit-local-v1'||Object.keys(saved).length!==5)throw Error('local wrapper');const valid=C.kitMap(saved.map);if(!valid.items.some(x=>x.id===saved.item))throw Error('item');const next=saved.trial===null?null:W.trialRecover(saved.trial,saved.active);if(next&&(next.item!==saved.item||JSON.stringify(valid)!==JSON.stringify(next.map))||!next&&saved.active!==null)throw Error('map/active');applyMap(valid,saved.item);trial=next;timedPersist=true;$('timedPersist').checked=true;if(saveTimed())set('timedStorage','Данные восстановлены из снимка вкладки; незавершённый отсчёт прерван.')}}catch{map=null;trial=null;set('timedStorage',removeTimedCopy()?'Повреждённая копия отклонена и удалена.':'Копия не принята; удаление не подтверждено.')}
$('timedSample').onclick=safe('timedStatus',()=>{mark('kit');installMap(sample)});$('timedMap').onchange=e=>importFile(e,'kit',4096,'timedStatus',raw=>installMap(C.parseStrict(raw,4096)));
function timedRender(){
 const stats=trial?W.trialResult(trial):null,active=trialClock!==null;const current=trialPhase&&trial?trial[trialPhase]:[];const review=trial?.reviewed&&!active&&!stats?.after&&!trial?.interrupted;
 $('timedBefore').disabled=!map||!!trial;$('timedReview').disabled=!trial||!stats?.before||trial.reviewed||trial.interrupted;
 $('timedAfter').disabled=!trial||!trial.reviewed||active||!!stats?.after||trial.interrupted||trial.after.length>0;
 $('timedReset').disabled=!trial;$('timedExport').disabled=!trial;$('timedItem').disabled=!!trial||!map;
 const grid=$('timedGrid');grid.replaceChildren();for(let i=1;i<=9;i++){const btn=document.createElement('button');btn.type='button';btn.textContent='Ячейка '+i+(review?' • '+(map.items.find(x=>x.cell===i)?.id??'пусто'):'');btn.disabled=!active||current.some(x=>x.cell===i);btn.setAttribute('aria-pressed',String(current.some(x=>x.cell===i)));btn.onclick=safe('timedStatus',()=>{
  if(trialClock===null)throw Error('Замер не начат');const elapsed=millis(trialClock);trial=W.trialAdd(trial,trialPhase,i,elapsed);const result=W.trialResult(trial),done=!!result[trialPhase];if(done){trialClock=null;trialPhase=null;set('timedStatus','Предмет найден. Замер '+elapsed+' мс.')}else set('timedStatus','Неверная ячейка; выберите другую.');
  changedTimed();timedRender();if(!done){const b=[...grid.children].find(x=>!x.disabled);if(b)b.focus()}else (trial.reviewed?$('timedExport'):$('timedReview')).focus()
 });grid.append(btn)}
 set('timedTarget',trial?'Цель: '+trial.item:map?'Выберите предмет карты '+map.kit:'Карта ещё не загружена.');
 const format=s=>s?s.elapsedMs+' мс; ошибок '+s.wrong:'не измерено';
 set('timedSummary',trial?'До: '+format(stats.before)+'\nПосле: '+format(stats.after)+'\nРазница: '+(stats.delta===null?'не сопоставляется':stats.delta+' мс')+(trial.interrupted?'\nЗамер прерван; повторите от начала.':''):'Нет замеров.');
}
$('timedBefore').onclick=safe('timedStatus',()=>{if(trial)throw Error('Начатый замер');mark('kit');trial=W.trialBlank(map,v('timedItem'));trialPhase='before';trialClock=performance.now();set('timedStatus','Найдите предмет.');changedTimed();timedRender();$('timedGrid').children[0].focus()});
$('timedReview').onclick=safe('timedStatus',()=>{trial=W.trialReview(trial);set('timedStatus','Изучите открытую карту. Второй замер скроет её.');changedTimed();timedRender();$('timedAfter').focus()});
$('timedAfter').onclick=safe('timedStatus',()=>{if(!trial?.reviewed||trialClock!==null||trial.after.length||trial.interrupted)throw Error('Неверная последовательность');trialPhase='after';trialClock=performance.now();set('timedStatus','Макет скрыт. Найдите тот же предмет.');changedTimed();timedRender();$('timedGrid').children[0].focus()});
$('timedReset').onclick=safe('timedStatus',()=>{if(!confirm('Сбросить оба замера?'))return;trial=null;trialClock=null;trialPhase=null;changedTimed();set('timedStatus','Измерения сброшены.');timedRender()});
$('timedExport').onclick=safe('timedStatus',()=>{if(!trial)throw Error('Нет измерения');if(trialClock!==null)throw Error('Завершите или прервите текущий замер');download('classroom-kit-timed-v1.json',W.trialSnapshot(trial))});
const csvExample='atMs,type,unit,value\n0,stage,s,0\n250,signal,count,\n500,signal,count,3\n700,stage,s,0.250\n';
const csvStorageKey='firstaid-classroom-csv-audit-v12';let csvPersist=false;
function removeCsvCopy(){try{sessionStorage.removeItem(csvStorageKey);return sessionStorage.getItem(csvStorageKey)===null}catch{return false}}
function saveCsv(){
 if(!csvPersist)return false;
 try{if(rawCsv){const x=W.telemetrySnapshot(rawCsv,markers);sessionStorage.setItem(csvStorageKey,JSON.stringify({schema:'classroom-csv-local-v1',source:x.source,markers:x.markers}));set('csvStorage','Синтетический CSV и метки сохранены в этой вкладке.')}else if(!removeCsvCopy())throw Error('remove');return true}
 catch{csvPersist=false;$('csvPersist').checked=false;set('csvStorage','Сохранение не удалось. '+(removeCsvCopy()?'Старая копия удалена. ':'Удаление старой копии не подтверждено. ')+'CSV и метки остаются в памяти; скачайте аудит.');return false}
}
function changedCsv(){mark('csv');saveCsv()}
$('csvPersist').onchange=()=>{csvPersist=$('csvPersist').checked;if(csvPersist){if(rawCsv)saveCsv();else set('csvStorage','Автосохранение включено; загрузите синтетический CSV.')}else set('csvStorage',removeCsvCopy()?'Автосохранение выключено; копия удалена.':'Удаление копии не подтверждено; очистите данные вкладки вручную.')};
$('csvRestore').onchange=e=>importFile(e,'csv',1048576,'csvStatus',raw=>{const next=W.telemetryImport(C.parseStrict(raw,1048576));if(rawCsv&&!confirm('Заменить текущие синтетические данные и метки проверенным аудитом?')){set('csvStatus','Отменено. Текущие данные сохранены.');return}rawCsv=next.source;markers=next.markers;changedCsv();set('csvStatus','Аудит восстановлен; строки, счётчики и привязка пересчитаны.');csvRender()});
try{const raw=sessionStorage.getItem(csvStorageKey);if(raw!==null){const saved=C.parseStrict(raw,262144);if(saved?.schema!=='classroom-csv-local-v1'||Object.keys(saved).length!==3)throw Error('local wrapper');const next=W.telemetrySnapshot(saved.source,saved.markers);rawCsv=next.source;markers=next.markers;csvPersist=true;$('csvPersist').checked=true;if(saveCsv())set('csvStorage','CSV и метки восстановлены из снимка этой вкладки.')}}catch{rawCsv=null;markers=[];set('csvStorage',removeCsvCopy()?'Повреждённая копия отклонена и удалена.':'Копия не принята; удаление не подтверждено.')}
function csvRender(){const rows=$('csvRows');rows.replaceChildren();const r=rawCsv?W.telemetry(rawCsv,markers):null;
 for(const id of ['csvPacket','csvAudit','csvMark','csvClearMarks'])$(id).disabled=!r;
 set('csvCounts',r?'Не измерено: '+r.counts.missing+'; ноль: '+r.counts.zero+'; ненулевых: '+r.counts.nonzero:'Нет измерений.');
 if(r)r.sourceRows.forEach(x=>rows.append(row([x.line,x.timeText,x.type,x.unit,x.valueText===''?'(пусто)':x.valueText,x.value===null?'не измерено':x.value===0?'измеренный ноль':'измерено',x.marker??'нет'])))}
function installCsv(raw){W.csvDemo(raw);rawCsv=raw;markers=[];changedCsv();set('csvStatus','Демонстрационный CSV принят; прежние метки сброшены.');csvRender()}
$('csvFile').onchange=e=>importFile(e,'csv',100000,'csvStatus',installCsv);$('csvSample').onclick=safe('csvStatus',()=>{mark('csv');installCsv(csvExample)});
$('csvMark').onclick=safe('csvStatus',()=>{const next=markers.concat({id:n('csvMarkerId'),atMs:n('csvMarkerTime')});W.telemetry(rawCsv,next);markers=next;changedCsv();set('csvStatus','Метка принята.');csvRender()});
$('csvClearMarks').onclick=()=>{markers=[];changedCsv();set('csvStatus','Метки сняты.');csvRender()};
$('csvPacket').onclick=safe('csvStatus',()=>download('classroom-signal-v2.json',W.telemetry(rawCsv,markers).packet));
$('csvAudit').onclick=safe('csvStatus',()=>{download('classroom-csv-audit-v1.json',W.telemetrySnapshot(rawCsv,markers))});
function suspend(){qrEpoch++;Object.keys(epochs).forEach(mark);for(const r of ['before','after'])if(clocks[r]!==null){try{waits=W.liveWait(waits,r,'interrupt',millis(clocks[r]))}finally{clocks[r]=null}set('liveStatus','Раунд прерван: вкладка была скрыта. Сбросьте его перед новым замером.');saveWait()}if(trialClock!==null){trial=W.trialValidate({...trial,interrupted:true});trialClock=null;trialPhase=null;set('timedStatus','Замер прерван: вкладка была скрыта. Сбросьте для повтора.');saveTimed()}liveRender();timedRender()}
window.addEventListener('pagehide',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
liveRender();gateRender();timedRender();csvRender();
})();
