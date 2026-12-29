(function(root,factory){if(typeof module==='object')module.exports=factory(require('./core.js'));else root.WorkshopV9=factory(root.ClassroomV5)})(globalThis,function(C){
'use strict';
const fail=msg=>{throw Error(msg)},roles=['R1','R2','R3'],rounds=['before','after'],scope='neutral-training-only',max=C.MAX_MS;
const exact=(x,keys)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fail('Неверные поля');return x};
const pick=(x,set)=>{if(!set.includes(x))fail('Неизвестный вариант');return x};
const integer=(n,min=0,limit=max)=>{if(!Number.isSafeInteger(n)||n<min||n>limit)fail('Целое вне диапазона');return n};
const copy=x=>JSON.parse(JSON.stringify(x));
function blankWait(){return{before:{closed:false,zero:false,intervals:[],active:[],elapsed:null,interrupted:false},after:{closed:false,zero:false,intervals:[],active:[],elapsed:null,interrupted:false}}}
function waitPhase(p){exact(p,['closed','zero','intervals','active','elapsed','interrupted']);if(typeof p.interrupted!=='boolean')fail('Статус раунда');const base=C.phase({closed:p.closed,zero:p.zero,intervals:p.intervals});const elapsed=p.elapsed===null?null:integer(p.elapsed);if(elapsed===null&&(base.intervals.length||p.active.length||base.closed||p.interrupted))fail('Раунд не запущен');if(!Array.isArray(p.active)||p.active.length>3)fail('Неверные активные ожидания');const active=p.active.map(a=>{exact(a,['role','needs','necessary','start']);const role=pick(a.role,roles),needs=pick(a.needs,roles);if(role===needs)fail('Роль ожидает саму себя');const start=integer(a.start);if(start>elapsed)fail('Начало после шкалы');if(base.intervals.some(b=>b.role===role&&b.end>start))fail('Пересечение ожиданий');return{role,needs,necessary:pick(a.necessary,['yes','no','unknown']),start}}).sort((a,b)=>a.role.localeCompare(b.role));
if(new Set(active.map(a=>a.role)).size!==active.length||base.closed&&active.length||p.interrupted&&(base.closed||active.length)||base.intervals.some(i=>i.end>elapsed))fail('Несогласованный раунд');
return{...base,active,elapsed,interrupted:p.interrupted}}
function waitValidate(w){exact(w,rounds);const before=waitPhase(w.before),after=waitPhase(w.after);if(!before.closed&&after.elapsed!==null)fail('Сначала завершите первый раунд');return{before,after}}
function liveWait(w,phase,op,at,row){w=waitValidate(w);phase=pick(phase,rounds);const p=copy(w[phase]);if(op==='reset'){if(phase==='before')w=blankWait();else w.after=blankWait().after;return waitValidate(w)}
if(p.closed||p.interrupted)fail('Раунд завершён или прерван');if(phase==='after'&&!w.before.closed)fail('Сначала завершите первый раунд');at=integer(at);
if(op==='start'){if(p.elapsed!==null||at!==0)fail('Раунд уже начат');p.elapsed=0}
else{if(p.elapsed===null||at<p.elapsed)fail('Несогласованная шкала');p.elapsed=at;
 if(op==='begin'){const role=pick(row.role,roles),needs=pick(row.needs,roles);if(role===needs||p.active.some(a=>a.role===role))fail('Роль уже ожидает или выбрана неверно');p.active.push({role,needs,necessary:pick(row.necessary,['yes','no','unknown']),start:at})}
 else if(op==='end'){const role=pick(row.role,roles),a=p.active.find(x=>x.role===role);if(!a)fail('У роли нет активного ожидания');p.active=p.active.filter(x=>x!==a);p.intervals.push({...a,end:at})}
 else if(op==='close'){if(p.active.length)fail('Завершите все активные ожидания');if(!p.intervals.length&&row?.zero!==true)fail('Подтвердите наблюдаемый ноль');p.closed=true;p.zero=!p.intervals.length}
 else if(op==='interrupt'){p.active=[];p.interrupted=true}
 else fail('Неизвестное действие')
}
w[phase]=p;return waitValidate(w)}
function cycles(active){const edges=new Map(active.map(a=>[a.role,a.needs])),found=new Set();for(const r of roles){let route=[],one=r;while(edges.has(one)&&!route.includes(one)){route.push(one);one=edges.get(one)}if(route.includes(one)){let cycle=route.slice(route.indexOf(one));cycle=cycle.slice(cycle.indexOf(cycle.slice().sort()[0])).concat(cycle.slice(0,cycle.indexOf(cycle.slice().sort()[0])));found.add(cycle.concat(cycle[0]).join(' → '))}}return [...found].sort()}
function replay(p){p=waitPhase(p);const cuts=[...new Set(p.intervals.flatMap(a=>[a.start,a.end]))].sort((a,b)=>a-b),out=[];for(let i=0;i<cuts.length-1;i++){const start=cuts[i],end=cuts[i+1],waiting=p.intervals.filter(x=>x.start<=start&&x.end>=end&&x.end>x.start).map(x=>({role:x.role,needs:x.needs,necessary:x.necessary}));if(waiting.length)out.push({start,end,waiting})}return out}
function waitResult(w){w=waitValidate(w);const summary=p=>C.waitSummary({closed:p.closed,zero:p.zero,intervals:p.intervals}),a=summary(w.before),b=summary(w.after);return{before:a,after:b,delta:a&&b?{unnecessaryMs:b.unnecessaryMs-a.unnecessaryMs,unnecessaryCount:b.unnecessaryCount-a.unnecessaryCount}:null}}
function waitRecover(w){w=waitValidate(w);return waitValidate(Object.fromEntries(rounds.map(r=>{const p=w[r];return[r,p.elapsed!==null&&!p.closed&&!p.interrupted?{...p,active:[],interrupted:true}:p]})))}
function waitSnapshot(w){w=waitValidate(w);return{schema:'classroom-live-waits-v1',scope,rounds:w,comparison:waitResult(w),replay:{before:replay(w.before),after:replay(w.after)}}}
function waitImport(x){exact(x,['schema','scope','rounds','comparison','replay']);if(x.schema!=='classroom-live-waits-v1'||x.scope!==scope)fail('Неверный журнал ожиданий');return waitRecover(x.rounds)}
const gateSchema='classroom-gate-k7-v1',gateSession='classroom-gate-session-v1',gateSchema2='classroom-gate-k7-v2',gateSession2='classroom-gate-session-v2',setupSchema='classroom-gate-setup-v1';
function sessionCode(v){if(typeof v!=='string'||!/^[A-Z0-9]{6,12}$/.test(v))fail('Код занятия: 6–12 латинских заглавных букв/цифр');return v}
function setupTicket(v){if(typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v))fail('Неверная метка назначения');return v}
function gateSetup(x){exact(x,['schema','scenario','session','ticket','sizeA','sizeB']);if(x.schema!==setupSchema)fail('Другой формат подготовки: нужен '+setupSchema);if(x.scenario!==C.SCENE)fail('Другая версия задания: нужна '+C.SCENE);return{schema:setupSchema,scenario:C.SCENE,session:sessionCode(x.session),ticket:setupTicket(x.ticket),sizeA:integer(x.sizeA,1,1000000),sizeB:integer(x.sizeB,1,1000000)}}
function gatePrepare(code,ticket,sizeA,sizeB){return gateSetup({schema:setupSchema,scenario:C.SCENE,session:code,ticket,sizeA,sizeB})}
function packet(v){const v2=v?.schema===gateSchema2;if(v?.schema!==gateSchema&&!v2)fail('Неизвестная версия пакета готовности');exact(v,['schema','scenario','session','stage','room','revision','ready','size',...(v2?['ticket']:[])]);if(v.scenario!==C.SCENE)fail('Другая версия задания: нужна '+C.SCENE);if(!['A','B'].includes(v.room))fail('Комната должна быть A или B');const size=integer(v.size,1,1000000);return{schema:v2?gateSchema2:gateSchema,scenario:C.SCENE,session:sessionCode(v.session),stage:integer(v.stage,1,4),room:pick(v.room,['A','B']),revision:integer(v.revision,1,1000000),ready:integer(v.ready,0,size),size,...(v2?{ticket:setupTicket(v.ticket)}:{})}}
function stageOf(packets){for(let stage=1;stage<=4;stage++){if(!['A','B'].every(r=>packets.some(p=>p.stage===stage&&p.room===r&&p.ready===p.size)))return stage}return 5}
function requireMatching(g,p){if(p.session!==g.session)fail('Другой код занятия');if(g.setup){if(p.schema!==gateSchema2)fail('Версия пакета не совпадает с подготовкой: нужен пакет готовности V2');if(p.ticket!==g.setup.ticket)fail('Другое назначение: метка пакета не совпадает с подготовкой');if(p.size!==g.setup['size'+p.room])fail('Размер комнаты '+p.room+' отличается от плана занятия: ожидается '+g.setup['size'+p.room]+', в пакете '+p.size)}else if(p.schema!==gateSchema)fail('Сначала откройте соответствующий пакет подготовки')}
function gateValidate(x){const v2=x?.schema===gateSession2;exact(x,['schema','scenario','session','packets',...(v2?['setup']:[])]);if((x.schema!==gateSession&&!v2)||x.scenario!==C.SCENE||!Array.isArray(x.packets)||x.packets.length>8)fail('Неверный снимок занятия');const session=sessionCode(x.session),setup=v2?gateSetup(x.setup):null;if(setup&&setup.session!==session)fail('Код подготовки отличается');const packets=x.packets.map(packet).sort((a,b)=>a.stage-b.stage||a.room.localeCompare(b.room));if(new Set(packets.map(p=>p.stage+':'+p.room)).size!==packets.length)fail('Неоднозначные пакеты занятия');const state={schema:v2?gateSession2:gateSession,scenario:C.SCENE,session,packets,...(v2?{setup}:{})};for(const p of packets)requireMatching(state,p);let current=stageOf(packets);if(packets.some(p=>p.stage>current))fail('Будущая пауза до завершения предыдущих');return state}
function gateBlank(code,setup=null){return gateValidate({schema:setup?gateSession2:gateSession,scenario:C.SCENE,session:code,packets:[],...(setup?{setup}:{})})}
function gatePut(g,p){g=gateValidate(g);p=packet(p);requireMatching(g,p);const current=stageOf(g.packets),old=g.packets.find(x=>x.stage===p.stage&&x.room===p.room);if(old&&JSON.stringify(old)===JSON.stringify(p))return{state:g,status:'duplicate'};
if(p.stage!==current)fail('Пауза закрыта или ещё не открыта');
if(old&&(p.revision<=old.revision||p.size!==old.size))fail('Устаревший/противоречивый пакет или изменённый состав комнаты');
let next=gateValidate({...g,packets:g.packets.filter(x=>x!==old).concat(p)});return{state:next,status:stageOf(next.packets)>current?'advanced':'accepted'}}
function gatePacket(g,room,ready,size){g=gateValidate(g);const stage=stageOf(g.packets);if(stage===5)fail('Все паузы завершены');const old=g.packets.find(p=>p.stage===stage&&p.room===room);if(old&&old.ready===ready&&old.size===size)return old;const p=packet({schema:g.setup?gateSchema2:gateSchema,scenario:C.SCENE,session:g.session,stage,room,revision:old?old.revision+1:1,ready,size,...(g.setup?{ticket:g.setup.ticket}:{})});requireMatching(g,p);return p}
const prompts=['Прочитайте лист роли. Не показывайте запись второй аудитории. Отметьте готовность перейти дальше.','Сопоставьте сведения трёх ролей по условной маркировке. Отметьте готовность; решение не отправляйте.','Выделите факт и предположение. Запишите своё объяснение отдельно от этого интерфейса.','Подготовьте общий пересказ. Каждая аудитория отдельно подтверждает, что все участники дошли до конца.'];
function gateInfo(g){g=gateValidate(g);const stage=stageOf(g.packets),done=stage===5;return{stage,done,prompt:done?'Все четыре паузы подтверждены обеими аудиториями. Ведущий может открыть исходные листы и провести совместный разбор.':prompts[stage-1],rows:[1,2,3,4].map(n=>({stage:n,roomA:g.packets.find(p=>p.stage===n&&p.room==='A')||null,roomB:g.packets.find(p=>p.stage===n&&p.room==='B')||null,closed:n<stage}))}}
function trialBlank(map,item){map=C.kitMap(map);if(!map.items.some(x=>x.id===item))fail('Неизвестный предмет');return{schema:'classroom-kit-timed-v1',scope,map,item,before:[],after:[],reviewed:false,interrupted:false}}
function trialValidate(x){exact(x,['schema','scope','map','item','before','after','reviewed','interrupted']);if(x.schema!=='classroom-kit-timed-v1'||x.scope!==scope||typeof x.reviewed!=='boolean'||typeof x.interrupted!=='boolean')fail('Неверная схема замера');const map=C.kitMap(x.map),item=x.item;if(!map.items.some(i=>i.id===item))fail('Неизвестный предмет');function attempts(a){if(!Array.isArray(a)||a.length>9)fail('Лимит попыток');let chosen=new Set(),last=-1,done=false;return a.map(t=>{exact(t,['cell','elapsedMs']);const cell=integer(t.cell,1,9),elapsedMs=integer(t.elapsedMs);if(chosen.has(cell)||done||elapsedMs<last)fail('Некорректная серия');chosen.add(cell);last=elapsedMs;done=map.items.some(i=>i.id===item&&i.cell===cell);return{cell,elapsedMs}})}const before=attempts(x.before),after=attempts(x.after),correct=a=>a.length&&a.at(-1).cell===map.items.find(i=>i.id===item).cell;if(x.reviewed&&!correct(before)||after.length&&!x.reviewed)fail('Сначала верный поиск и изучение карты');return{...x,map,item,before,after}}
function trialAdd(x,round,cell,elapsed){x=trialValidate(x);round=pick(round,rounds);if(x.interrupted)fail('Замер прерван');if(round==='before'&&x.reviewed||round==='after'&&!x.reviewed)fail('Неверная последовательность');x[round]=x[round].concat({cell,elapsedMs:elapsed});return trialValidate(x)}
function trialReview(x){x=trialValidate(x);if(x.interrupted)fail('Замер прерван');return trialValidate({...x,reviewed:true})}
function trialResult(x){x=trialValidate(x);const cell=x.map.items.find(i=>i.id===x.item).cell,stats=a=>a.length&&a.at(-1).cell===cell?{elapsedMs:a.at(-1).elapsedMs,wrong:a.length-1}:null;const before=stats(x.before),after=stats(x.after);return{before,after,delta:before&&after&&!x.interrupted?after.elapsedMs-before.elapsedMs:null}}
function trialRecover(x,active=null){x=trialValidate(x);if(active!==null){
 if(!rounds.includes(active)||x.interrupted||active==='before'&&(x.reviewed||trialResult(x).before)||active==='after'&&(!x.reviewed||trialResult(x).after))fail('Несогласованный активный замер');
 x=trialValidate({...x,interrupted:true});
 }else if(!x.interrupted){const r=trialResult(x);if(!r.before||x.after.length&&!r.after)fail('Незавершённый замер без отметки прерывания')}
 return x}
function trialSnapshot(x){x=trialValidate(x);return{...x,result:trialResult(x)}}
function trialImport(x){exact(x,['schema','scope','map','item','before','after','reviewed','interrupted','result']);const {result,...raw}=x;return trialRecover(raw)}
function csvDemo(raw){if(typeof raw!=='string'||!raw.length||raw.length>100000||/[^ -~\r\n]/.test(raw)||/\r(?!\n)/.test(raw))fail('Только строгий ASCII/UTF-8 CSV без BOM');const lines=raw.replace(/\r\n/g,'\n').split('\n');if(lines.at(-1)==='')lines.pop();if(lines.shift()!=='atMs,type,unit,value'||!lines.length||lines.length>1000)fail('Неверный заголовок или число строк');
const entries=lines.map((l,i)=>{const a=l.split(',');if(a.length!==4)fail('Строка '+(i+2)+': четыре поля');const [time,type,unit,v]=a;if(!/^(?:0|[1-9]\d{0,7})$/.test(time)||v!==''&&!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,3})?$/.test(v))fail('Некорректная запись числа в строке '+(i+2));if(type==='signal'&&v.includes('.'))fail('Счётчик должен быть целым');return{sourceLine:i+2,timeText:time,valueText:v,event:{atMs:Number(time),type,unit,value:v===''?null:Number(v)}}});
const packet=C.signalPacket({schema:'classroom-signal-v2',synthetic:true,events:entries.map(x=>x.event)});return{entries,packet}}
function telemetry(raw,markers=[]){const parsed=csvDemo(raw),result=C.signalResult({packet:parsed.packet,markers});return{packet:parsed.packet,sourceRows:parsed.entries.map((x,i)=>({line:x.sourceLine,timeText:x.timeText,valueText:x.valueText,...result.events[i]})),counts:result.counts}}

function telemetrySnapshot(raw,markers){const r=telemetry(raw,markers),valid=C.signalState({packet:r.packet,markers});return{schema:'classroom-csv-audit-v1',synthetic:true,source:raw,markers:valid.markers,rows:r.sourceRows,counts:r.counts}}
function telemetryImport(x){exact(x,['schema','synthetic','source','markers','rows','counts']);if(x.schema!=='classroom-csv-audit-v1'||x.synthetic!==true)fail('Неизвестный синтетический аудит');return telemetrySnapshot(x.source,x.markers)}
// Validate bounded image dimensions before invoking a browser image decoder.
function photoBounds(bytes,mime){
 if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))fail('Неверные байты фото');
 const u=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 if(u.length<12||u.length>5000000)fail('Размер фото недопустим');
 const d=new DataView(u.buffer,u.byteOffset,u.byteLength),str=(p,n)=>String.fromCharCode(...u.slice(p,p+n)),limit=(w,h)=>{if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8192||h>8192||w*h>16000000)fail('Размер изображения превышает безопасный предел');return{width:w,height:h}};
 if(mime==='image/png'){
  if(u.length<45||![137,80,78,71,13,10,26,10].every((v,i)=>u[i]===v)||d.getUint32(8)!==13||str(12,4)!=='IHDR')fail('Неверный заголовок PNG');
  const dim=limit(d.getUint32(16),d.getUint32(20));let pos=8,ended=false,content=false;
  while(pos+12<=u.length){const size=d.getUint32(pos),type=str(pos+4,4);if(size>u.length-pos-12)fail('Обрезанный PNG');if(type==='acTL'||type==='fcTL'||type==='fdAT')fail('Анимированное изображение не поддерживается');if(type==='IDAT')content=true;if(type==='IEND'){if(size!==0||pos+12!==u.length)fail('Лишние байты PNG');ended=true;break}pos+=size+12}
  if(!ended||!content)fail('PNG без изображения');return dim
 }
 if(mime==='image/jpeg'){
  if(u[0]!==255||u[1]!==216)fail('Неверный заголовок JPEG');
  let pos=2;const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  while(pos+4<=u.length){if(u[pos++]!==255)fail('Некорректный сегмент JPEG');while(pos<u.length&&u[pos]===255)pos++;const tag=u[pos++];if(tag===0xd9||tag===0xda||tag===0||tag===0xd8||tag>=0xd0&&tag<=0xd7)break;if(pos+2>u.length)break;const size=d.getUint16(pos);if(size<2||size>u.length-pos)fail('Обрезанный JPEG');if(sof.has(tag)){if(size<8)fail('Несогласованный размер JPEG');const dim=limit(d.getUint16(pos+5),d.getUint16(pos+3));if(!u[pos+7]||size!==8+3*u[pos+7])fail('Несогласованный SOF');return dim}pos+=size}
  fail('JPEG без размеров изображения')
 }
 if(mime==='image/webp'){
  if(str(0,4)!=='RIFF'||str(8,4)!=='WEBP'||d.getUint32(4,true)!==u.length-8)fail('Неверный заголовок WebP');let pos=12,dim=null,payload=false;
  while(pos+8<=u.length){const tag=str(pos,4),n=d.getUint32(pos+4,true);const start=pos+8,end=start+n;if(n>u.length-start||end+(n%2)>u.length)fail('Обрезанный WebP');
   if(tag==='ANIM'||tag==='ANMF')fail('Анимированное изображение не поддерживается');
   if(tag==='VP8X'){if(n!==10||u[start]&2)fail('Недопустимый VP8X');const val=p=>u[p]|u[p+1]<<8|u[p+2]<<16;dim=limit(val(start+4)+1,val(start+7)+1)}
   if(tag==='VP8 '||tag==='VP8L'){
    if(payload)fail('Несколько изображений WebP');payload=true;let actual;
    if(tag==='VP8 '){if(n<10||u[start]&1||u[start+3]!==0x9d||u[start+4]!==1||u[start+5]!==0x2a)fail('Неверный VP8');actual=limit(d.getUint16(start+6,true)&0x3fff,d.getUint16(start+8,true)&0x3fff)}
    else{if(n<5||u[start]!==0x2f||u[start+4]&0xe0)fail('Неверный VP8L');actual=limit((u[start+1]|(u[start+2]&63)<<8)+1,(u[start+2]>>6|u[start+3]<<2|(u[start+4]&15)<<10)+1)}
    if(dim&&(dim.width!==actual.width||dim.height!==actual.height))fail('Несогласованные размеры WebP');dim=actual
   }pos=end+(n%2)
  }if(pos!==u.length||!payload||!dim)fail('WebP без изображения');return dim
 }
 fail('Неизвестный тип фото')
}
return{blankWait,waitValidate,liveWait,cycles,replay,waitResult,waitRecover,waitSnapshot,waitImport,gatePrepare,gateSetup,gateBlank,gateValidate,gatePut,gatePacket,gateInfo,packet,trialBlank,trialValidate,trialAdd,trialReview,trialResult,trialRecover,trialSnapshot,trialImport,csvDemo,telemetry,telemetrySnapshot,telemetryImport,photoBounds};
});
