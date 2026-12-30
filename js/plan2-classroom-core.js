(function(root,factory){if(typeof module==='object')module.exports=factory();else root.ClassroomCore=factory()})(globalThis,function(){
'use strict';
// Match the standalone classroom's strict JSON scanner: reject decoded-key
// collisions before JSON.parse can silently discard the earlier value.
const error=(msg)=>{throw new Error(msg)};
function parseStrict(raw,max=1048576){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>max)error('Файл превышает лимит');
 let i=0;
 const ws=()=>{while(i<raw.length&&' \r\n\t'.includes(raw[i]))i++};
 function str(){const s=i++;while(i<raw.length){const c=raw[i++];if(c==='\\'){i++;continue}if(c==='"'){const tok=raw.slice(s,i);return JSON.parse(tok)}}error('Незавершённая строка')}
 function val(depth){if(depth>32)error('Чрезмерная вложенность');ws();const c=raw[i];if(c==='"'){str();return}
 if(c==='{'){i++;ws();let keys=new Set();if(raw[i]==='}'){i++;return}for(;;){ws();if(raw[i]!=='"')error('Неверный ключ');const k=str();if(keys.has(k)||['__proto__','constructor','prototype'].includes(k))error('Дублирующийся или запрещённый ключ');keys.add(k);ws();if(raw[i++]!==':')error('Ожидается двоеточие');val(depth+1);ws();const ch=raw[i++];if(ch==='}')return;if(ch!==',')error('Неверный объект')}}
 if(c==='['){i++;ws();if(raw[i]===']'){i++;return}for(;;){val(depth+1);ws();const ch=raw[i++];if(ch===']')return;if(ch!==',')error('Неверный список')}}
 const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(raw.slice(i));if(!m)error('Неверное значение JSON');i+=m[0].length;
 }
 val(0);ws();if(i!==raw.length)error('Лишние данные');return JSON.parse(raw);
}
function decodeImportJSON(bytes,max,expectedSize){
 if(!(bytes instanceof ArrayBuffer)&&!ArrayBuffer.isView(bytes))error('Неверные байты');
 const v=ArrayBuffer.isView(bytes)?new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength):new Uint8Array(bytes);
 if(!Number.isSafeInteger(expectedSize)||!v.byteLength||v.byteLength!==expectedSize||v.byteLength>max)error('Недопустимый размер прочитанного файла');
 // The old File.text() accepted one leading UTF-8 BOM. Keep that format,
 // but never replace malformed UTF-8 with silent replacement characters.
 let raw;try{raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(v)}catch{error('Некорректный UTF-8')}
 return parseStrict(raw,max);
}
const choices=['A','B','C','D'];
const integer=v=>v===''||v===null||v===undefined?null:/^\d+$/.test(String(v))&&Number(v)<=1000000?Number(v):null;
const number=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function tally(items){const values=items.map(integer);return {values,known:values.filter(x=>x!==null).length,total:values.every(x=>x!==null)?values.reduce((a,b)=>a+b,0):null}}
function pairComparison(rows,key){let usable=0,corrected=0,newError=0,unchanged=0;for(const [a,b,g] of rows){if(![key,a,b,g].every(x=>choices.includes(x)))continue;usable++;if((a!==key||b!==key)&&g===key)corrected++;else if(a===key&&b===key&&g!==key)newError++;else unchanged++}return{usable,corrected,newError,unchanged,missing:rows.length-usable}}
function compareModes(rows){const out={};for(const m of ['text','visual']){const group=rows.filter(r=>r.mode===m);const c=group.filter(r=>r.correct==='yes'||r.correct==='no');const times=group.map(r=>integer(r.seconds)).filter(x=>x!==null);const clar=group.map(r=>integer(r.clarifications)).filter(x=>x!==null);out[m]={records:group.length,correct:c.filter(r=>r.correct==='yes').length,knownCorrectness:c.length,meanSeconds:times.length?times.reduce((a,b)=>a+b,0)/times.length:null,knownSeconds:times.length,clarificationSum:clar.length?clar.reduce((a,b)=>a+b,0):null,knownClarifications:clar.length}}return out}
function waits(rows){return rows.map(r=>{const start=integer(r.start),end=integer(r.end);return{...r,duration:start!==null&&end!==null&&start<=end?end-start:null}})}
function eventsFromFixture(data){if(!data||data.schema!=='classroom-signal-v1'||!['synthetic-demo','trainer-export'].includes(data.origin)||!Array.isArray(data.events)||data.events.length>1000)throw Error('Неверная схема или источник');return data.events.map(e=>{if(!e||!['stage','signal'].includes(e.type)||!['s','count'].includes(e.unit)||!Object.hasOwn(e,'value')||!(e.value===null||number(e.value)!==null))throw Error('Неподдерживаемое измерение');if(e.type==='stage'&&e.unit!=='s'||e.type==='signal'&&e.unit!=='count')throw Error('Несовместимые единицы');return{type:e.type,unit:e.unit,value:e.value}})}
function makeMarker(now,delay=500){let last=-Infinity;return()=>{let t=now();if(t-last<delay)return null;last=t;return Math.round(t)}}
function stageComparison(before,after,changedByEvidence){return {before:choices.includes(before)?before:null,after:choices.includes(after)?after:null,change:choices.includes(before)&&choices.includes(after)?before!==after:null,reason:changedByEvidence==='yes'?true:changedByEvidence==='no'?false:null}}
function elapsedWaiting(rows){const records=waits(rows);const phases={};for(const phase of ['before','after']){const group=records.filter(r=>r.phase===phase&&r.necessary==='no');const known=group.filter(r=>r.duration!==null);const merged=[];for(const r of known.sort((a,b)=>integer(a.start)-integer(b.start))){const start=integer(r.start),end=integer(r.end);const last=merged[merged.length-1];if(last&&start<=last.end)last.end=Math.max(last.end,end);else merged.push({start,end})}phases[phase]={known:known.length,recorded:group.length,overlapSafeSeconds:group.length&&known.length===group.length?merged.reduce((t,x)=>t+x.end-x.start,0):null,intervals:merged}}return{phases,unclassified:records.filter(r=>!['before','after'].includes(r.phase)||!['yes','no'].includes(r.necessary)).length,segments:records.filter(r=>r.duration!==null&&r.dependency.trim()).sort((a,b)=>integer(a.start)-integer(b.start)).map(r=>({dependency:r.dependency,phase:r.phase,necessary:r.necessary,start:integer(r.start),end:integer(r.end),seconds:r.duration}))}}
function compareRooms(pauseRaw,aRaw,bRaw,aSizeRaw,bSizeRaw){const pause=integer(pauseRaw),a=integer(aRaw),b=integer(bRaw),aSize=integer(aSizeRaw),bSize=integer(bSizeRaw);if(pause===null||pause<1||pause>4)return {status:'missing-pause',pause,a,b,aSize,bSize};if(a===null||b===null)return{status:'missing-count',pause,a,b,aSize,bSize};if(aSize===null||bSize===null)return{status:'missing-size',pause,a,b,aSize,bSize,difference:a-b};if(aSize===0||bSize===0||a>aSize||b>bSize)return{status:'invalid-size',pause,a,b,aSize,bSize};return {status:'comparable',pause,a,b,aSize,bSize,difference:a-b,aShare:100*a/aSize,bShare:100*b/bSize,percentagePointDifference:100*a/aSize-100*b/bSize}}
function relaySynthetic(data){
const exact=(obj,keys)=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
if(!exact(data,['schema','synthetic','story','condition','selected','result'])||data.schema!=='firstaid-relay.synthetic.v1'||data.synthetic!==true||!['A','B'].includes(data.story)||!['first-exposure','repeat-exposure'].includes(data.condition))throw Error('Неподдерживаемая схема или несинтетический файл');
const {story,condition,selected}=data;
if(!Array.isArray(selected)||selected.length>9||selected.some(x=>typeof x!=='string'||!new RegExp('^'+story+'-(?:f0[1-6]|d0[1-3])$').test(x))||new Set(selected).size!==selected.length)throw Error('Дублирующийся или неизвестный ID истории');
const retained=selected.filter(x=>x.startsWith(story+'-f')).length,added=selected.filter(x=>x.startsWith(story+'-d')).length,contradictions=story==='A'?Number(selected.includes('A-d03')):added;
const result={retained,omitted:6-retained,added,contradictions};
if(!exact(data.result,Object.keys(result))||!Object.entries(result).every(([k,v])=>Number.isInteger(data.result[k])&&data.result[k]===v))throw Error('Счётчики не совпадают с проверенным выбором ID');
return{schema:'firstaid-relay.synthetic.v1',synthetic:true,story,condition,selected:[...selected].sort(),result};
}
return{decodeImportJSON,choices,integer,tally,pairComparison,compareModes,waits,eventsFromFixture,makeMarker,stageComparison,elapsedWaiting,compareRooms,relaySynthetic};
})
;/* V4 Plan II classroom: neutral data and explicit measurements only. */
(function (C) {
'use strict';
const fail=m=>{throw new Error(m)};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const textId=x=>typeof x==='string'&&/^[A-Z0-9][A-Z0-9-]{0,15}$/.test(x);
const uint=(x,max=1000000)=>Number.isInteger(x)&&x>=0&&x<=max;
const roles=['R1','R2','R3'];
function dependencyBoard(active,history,phase,now){
 if(!Array.isArray(active)||!Array.isArray(history)||!['before','after'].includes(phase)||!uint(now,86400000))fail('Некорректная запись доски');
 const entries=active.map(x=>{if(!exact(x,['role','needs','necessary','start'])||!roles.includes(x.role)||!roles.includes(x.needs)||x.role===x.needs||!['yes','no','unknown'].includes(x.necessary)||!uint(x.start,now))fail('Некорректная зависимость');return {...x,ageMs:now-x.start}});
 if(new Set(entries.map(x=>x.role)).size!==entries.length)fail('У роли уже есть активное ожидание');
 const cycle=entries.some(e=>{let seen=new Set([e.role]),n=e.needs;while(n){if(seen.has(n))return true;seen.add(n);n=entries.find(x=>x.role===n)?.needs;}return false});
 return {phase,entries,cycle,completed:history.length};
}
function completedWait(boards){
 const summaries={};for(const phase of ['before','after']){const b=boards[phase];if(!b||!b.closed){summaries[phase]=null;continue;}const h=b.history;if(h.some(x=>x.necessary==='unknown')){summaries[phase]=null;continue;}let end=0,total=0;for(const x of h.filter(x=>x.necessary==='no').sort((a,b)=>a.start-b.start)){total+=Math.max(0,x.end-Math.max(end,x.start));end=Math.max(end,x.end);}summaries[phase]={unnecessaryMs:total,count:h.filter(x=>x.necessary==='no').length,observed:h.length};}
 return summaries;
}
const roomSchema='classroom-pause-k7-v1';
function roomPacket(room,pause,ready,size){
 if(!['A','B'].includes(room)||!uint(pause,4)||pause===0||!uint(ready)||!uint(size)||size===0||ready>size)fail('Нужны номер паузы и корректный подсчёт');
 return{schema:roomSchema,scenario:'ST-K7-v1',room,pause,ready,size};
}
function checkRoomPacket(x){if(!exact(x,['schema','scenario','room','pause','ready','size'])||x.schema!==roomSchema||x.scenario!=='ST-K7-v1')fail('Другая схема или сценарий; содержание решений не принимается');return roomPacket(x.room,x.pause,x.ready,x.size)}
function comparePausePackets(a,b){a=checkRoomPacket(a);b=checkRoomPacket(b);if(a.room===b.room||a.pause!==b.pause)fail('Нужны две разные аудитории на одной паузе');return C.compareRooms(a.pause,(a.room==='A'?a:b).ready,(a.room==='B'?a:b).ready,(a.room==='A'?a:b).size,(a.room==='B'?a:b).size)}
const kitSchema='classroom-kit-v1';
function kitMap(x){if(!exact(x,['schema','kit','items'])||x.schema!==kitSchema||!textId(x.kit)||!Array.isArray(x.items)||x.items.length===0||x.items.length>9)fail('Ожидается до девяти условных предметов');const ids=new Set(),cells=new Set();for(const t of x.items){if(!exact(t,['id','cell'])||!textId(t.id)||!uint(t.cell,9)||t.cell===0||ids.has(t.id)||cells.has(t.cell))fail('Дублирующийся ID либо ячейка вне диапазона');ids.add(t.id);cells.add(t.cell)}return{schema:kitSchema,kit:x.kit,items:x.items.map(t=>({...t})).sort((a,b)=>a.cell-b.cell)}}
function kitAttempt(map,id,cell,elapsedMs){map=kitMap(map);if(!map.items.find(t=>t.id===id)||!uint(cell,9)||cell===0||!uint(elapsedMs,86400000))fail('Неверные параметры измерения');return {kit:map.kit,id,cell,correct:map.items.find(t=>t.id===id).cell===cell,elapsedMs,layoutId:JSON.stringify(map.items)}}
function kitCompare(a,b){if(!a||!b||a.id!==b.id||a.kit!==b.kit||a.layoutId!==b.layoutId||!a.correct||!b.correct)return null;return b.elapsedMs-a.elapsedMs}
function kitBegin(map,id,phase,attempts){map=kitMap(map);if(!map.items.some(t=>t.id===id)||!['before','after'].includes(phase))fail('Неверные параметры попытки');if(phase==='after'){const a=attempts.before;if(!a||!a.correct||a.id!==id||a.kit!==map.kit||a.layoutId!==JSON.stringify(map.items))fail('Сначала нужна верная попытка до изучения этого предмета на том же макете');return{before:a,after:null}}return{before:null,after:null}}
const signalSchema='classroom-signal-v2';
function timedSignal(x){if(!exact(x,['schema','synthetic','events'])||x.schema!==signalSchema||x.synthetic!==true||!Array.isArray(x.events)||x.events.length===0||x.events.length>1000)fail('Только синтетическая схема classroom-signal-v2');let prev=-1;return x.events.map(e=>{if(!exact(e,['type','atMs','unit','value'])||!uint(e.atMs,86400000)||e.atMs<prev)fail('Неверная или несортированная временная метка');prev=e.atMs;const base=C.eventsFromFixture({schema:'classroom-signal-v1',origin:'synthetic-demo',events:[{type:e.type,unit:e.unit,value:e.value}]})[0];return{...base,atMs:e.atMs}})}
function signalOverlay(events,markers){return events.map(e=>{const preceding=markers.filter(m=>uint(m.atMs,86400000)&&m.atMs<=e.atMs).sort((a,b)=>a.atMs-b.atMs).at(-1);return{...e,marker:preceding?.id??null}})}
Object.assign(C,{dependencyBoard,completedWait,roomPacket,checkRoomPacket,comparePausePackets,kitMap,kitAttempt,kitCompare,kitBegin,timedSignal,signalOverlay});
})(typeof module==='object'?module.exports:ClassroomCore);
