(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.RelayCore=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const textA='В 10:20 я был у входа Б в учебный корпус. На столе лежали две папки. Преподаватель сказал, что внутри есть список. Я не открывал папки. Время следующей группы мне неизвестно.';
const textB='У аудитории 17 стоят три стула. На одном лежит зелёный блокнот. Коллега сообщил, что владелец вернётся после перерыва. Я владельца не видел. Часы в коридоре остановились.';
const make=(id,title,source,facts,distortions,pairs)=>Object.freeze({id,title,source,options:Object.freeze([...facts.map((text,i)=>Object.freeze({id:id+'-f'+String(i+1).padStart(2,'0'),text,kind:'fact'})),...distortions.map((text,i)=>Object.freeze({id:id+'-d'+String(i+1).padStart(2,'0'),text,kind:'distortion'}))]),pairs:Object.freeze(pairs.map(([f,d,why])=>Object.freeze({f:id+'-f'+String(f).padStart(2,'0'),d:id+'-d'+String(d).padStart(2,'0'),why})))});
const stories=Object.freeze({
A:make('A','Учебный корпус',textA,['10:20.','Вход Б.','Две папки на столе.','О списке сказал преподаватель.','Папки не открывали.','Время следующей группы неизвестно.'],['Сам наблюдатель — преподаватель.','Список видели лично.','Группа придёт в 11:00.'],[[6,3,'Точное время в источнике неизвестно; заявка на 11:00 не подтверждена источником.']]),
B:make('B','Перед занятием',textB,['Аудитория 17.','Три стула.','Зелёный блокнот на одном из них.','Возвращение после перерыва упомянул коллега.','Владельца не видели.','Часы стоят.'],['Стульев четыре.','Блокнот на окне.','Наблюдатель лично видел владельца.'],[[2,1,'Количество стульев различается.'],[3,2,'Место блокнота различается.'],[5,3,'Личное наблюдение владельца прямо отрицается источником.']])
});
function story(id){if(!Object.hasOwn(stories,id))throw new Error('Неизвестная история');return stories[id]}
function score(id,selected){const s=story(id);if(!Array.isArray(selected))throw new TypeError('Нужен массив ID');const valid=new Set(s.options.map(o=>o.id));if(selected.some(x=>!valid.has(x)))throw new Error('Неизвестное утверждение');const set=new Set(selected),retained=s.options.filter(o=>o.kind==='fact'&&set.has(o.id)),omitted=s.options.filter(o=>o.kind==='fact'&&!set.has(o.id)),added=s.options.filter(o=>o.kind==='distortion'&&set.has(o.id));const contradictions=s.pairs.filter(p=>set.has(p.d)).map(p=>({bothSelected:set.has(p.f),fact:s.options.find(o=>o.id===p.f),addition:s.options.find(o=>o.id===p.d),reason:p.why}));return {retained,omitted,added,contradictions}}
function syntheticExport(id,familiar,selected){if(typeof familiar!=='boolean')throw new Error('Неизвестное состояние знакомства');if(!Array.isArray(selected)||new Set(selected).size!==selected.length)throw new Error('Некорректный набор ID');const out=score(id,selected);return {schema:'firstaid-relay.synthetic.v1',synthetic:true,story:id,condition:familiar?'repeat-exposure':'first-exposure',selected:[...selected].sort(),result:{retained:out.retained.length,omitted:out.omitted.length,added:out.added.length,contradictions:out.contradictions.length}}}
function shuffle(array,rand=Math.random){const a=[...array];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const SESSION_SCHEMA='firstaid-relay.local-session.v1',SESSION_LIMIT=60,MODES=['solo','trio'],INTERVENTIONS=['не указано','нет','одно','два или больше'];
function rotation(history){return history.filter(x=>x.mode==='trio'&&x.type==='completed').length%3}
function roles(history){const k=rotation(history),seats=['A','B','C'];return{source:seats[k],relay:seats[(k+1)%3],receiver:seats[(k+2)%3]}}
function exact(o,keys){return o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===keys}
function validatedSession(x){
 if(!exact(x,'active,history,mode,schema')||x.schema!==SESSION_SCHEMA||!MODES.includes(x.mode)||!Array.isArray(x.history)||x.history.length>SESSION_LIMIT)throw Error('Неверная схема локального журнала');
 let familiar=new Set();
 const history=x.history.map(row=>{
  if(!exact(row,'familiar,id,interventions,mode,selected,type')||!['completed','interrupted'].includes(row.type)||!MODES.includes(row.mode)||!Object.hasOwn(stories,row.id)||row.familiar!==familiar.has(row.id)||!INTERVENTIONS.includes(row.interventions))throw Error('Недопустимая запись журнала');
  familiar.add(row.id);
  if(row.type==='interrupted'){if(row.selected!==null||row.interventions!=='не указано')throw Error('Прерванная попытка не оценивается')}
  else{if(!Array.isArray(row.selected)||new Set(row.selected).size!==row.selected.length)throw Error('Выбор утверждений невалиден');score(row.id,row.selected)}
  return{type:row.type,id:row.id,mode:row.mode,familiar:row.familiar,selected:row.selected===null?null:[...row.selected].sort(),interventions:row.interventions};
 });
 let active=null;
 if(x.active!==null){
  if(history.length>=SESSION_LIMIT||!exact(x.active,'id,mode')||!Object.hasOwn(stories,x.active.id)||!MODES.includes(x.active.mode)||x.active.mode!==x.mode)throw Error('Недопустимая незавершённая попытка');
  active={id:x.active.id,mode:x.active.mode};
 }
 return{schema:SESSION_SCHEMA,mode:x.mode,history,active};
}
function serializeSession(history,mode,active){return JSON.stringify(validatedSession({schema:SESSION_SCHEMA,mode,history,active}))}
function recoverSession(raw){
 if(typeof raw!=='string'||!raw.length||new TextEncoder().encode(raw).length>65536)throw Error('Недопустимый размер');
 const x=JSON.parse(raw);if(JSON.stringify(x)!==raw)throw Error('Неоднозначный JSON');const d=validatedSession(x);
 // The displayed source might have been read. Interrupted work is never scored.
 if(d.active){d.history.push({type:'interrupted',id:d.active.id,mode:d.active.mode,familiar:d.history.some(r=>r.id===d.active.id),selected:null,interventions:'не указано'});d.active=null}
 return {mode:d.mode,history:d.history};
}
const BACKUP_SCHEMA='firstaid-relay.synthetic-backup.v1',EXERCISE_VERSION='neutral-relay-AB-v1';
function backupSession(history,mode){return JSON.stringify({schema:BACKUP_SCHEMA,exercise:EXERCISE_VERSION,synthetic:true,session:JSON.parse(serializeSession(history,mode,null))})}
function importBackup(raw){
 if(typeof raw!=='string'||!raw.length||new TextEncoder().encode(raw).length>65536)throw Error('Недопустимый размер копии');
 const x=JSON.parse(raw);if(JSON.stringify(x)!==raw||!exact(x,'exercise,schema,session,synthetic')||x.schema!==BACKUP_SCHEMA||x.exercise!==EXERCISE_VERSION||x.synthetic!==true||x.session?.active!==null)throw Error('Неизвестная версия или неподходящая копия');
 return recoverSession(JSON.stringify(x.session))
}
return Object.freeze({stories,story,score,shuffle,syntheticExport,SESSION_LIMIT,roles,serializeSession,recoverSession,backupSession,importBackup});
});
