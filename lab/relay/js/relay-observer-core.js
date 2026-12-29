/* Local, neutral synthetic observation ledger. The packet proves arithmetic, never an identity or real observation. */
(function(root,factory){'use strict';const api=factory(typeof module==='object'?require('./plan2-relay-group.js'):root.RelayGroup);if(typeof module==='object')module.exports=api;else root.RelayObserverCore=api;})(typeof globalThis==='object'?globalThis:this,function(G){'use strict';
const SCHEMA='firstaid-relay.synthetic-observer.v2',MAX=28000,MAX_ROWS=100;
const IDS=['03.2','04.3','04.4','04.5','04.6','06.1','06.2','06.4','06.6'];
const marks=['yes','no','unknown'],review=['yes','unknown'],causes=['discussion','memory','source','unknown'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function requireKeys(o,keys){if(!o||Array.isArray(o)||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==keys.length||keys.some(k=>!own(o,k)))throw Error('structure');return o}
function choose(v,vs){if(!vs.includes(v))throw Error('choice');return v}
function array(v,len,f){if(!Array.isArray(v)||v.length!==len||Object.keys(v).length!==len)throw Error('length');return Array.from(v,f)}
function id(v){if(typeof v!=='string'||!/^([a-f0-9]{32})$/.test(v)||/^0+$/.test(v))throw Error('id');return v}
function generateId(c){if(!c||typeof c.getRandomValues!=='function')throw Error('secure randomness unavailable');const bytes=c.getRandomValues(new Uint8Array(16));return id(Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''))}
function expectedDetail(p){
 switch(p.exercise){
 case '03.2':return {unsupported:p.observations.selected.filter(x=>['pen','color','time'].includes(x)).map(x=>({fact:x,reason:'unknown'}))};
 case '04.5':return {modes:['unknown','unknown']};
 case '04.6':return {rounds:[0,1].map(()=>({before:'unknown',after:'unknown',intervention:'unknown'}))};
 default:return {};
 }
}
function normalizeDetail(p,v){
 const expected=expectedDetail(p);requireKeys(v,Object.keys(expected));
 switch(p.exercise){
 case '03.2':return {unsupported:array(v.unsupported,expected.unsupported.length,(x,i)=>{requireKeys(x,['fact','reason']);if(x.fact!==expected.unsupported[i].fact)throw Error('fact');return {fact:x.fact,reason:choose(x.reason,causes)}})};
 case '04.5':return {modes:array(v.modes,2,x=>choose(x,['audio','text','both','unknown']))};
 case '04.6':return {rounds:array(v.rounds,2,x=>{requireKeys(x,['before','after','intervention']);return {before:choose(x.before,review),after:choose(x.after,review),intervention:choose(x.intervention,marks)}})};
 default:return {};
 }
}
function create(packet,ref,declaration,detail){
 const p=G.replayAudit(packet);choose(p.exercise,IDS);
 return {schema:SCHEMA,id:id(ref),declaration:choose(declaration,['self','other','unknown']),packet:p,detail:normalizeDetail(p,detail)};
}
function encode(record){
 requireKeys(record,['schema','id','declaration','packet','detail']);
 if(record.schema!==SCHEMA)throw Error('schema');
 const c=create(G.encodeAudit(record.packet),record.id,record.declaration,record.detail);
 const encoded=JSON.stringify(c);
 if(encoded.length>MAX||encoded!==JSON.stringify(record))throw Error('canonical');return encoded;
}
function decode(s){
 if(typeof s!=='string'||s.length>MAX)throw Error('size');
 const o=JSON.parse(s);if(encode(o)!==s)throw Error('canonical');return o;
}
function createLedger(){return {records:new Map(),conflicts:new Set(),legacy:new Set()}}
function ingest(ledger,raw){
 if(typeof raw!=='string')throw Error('type');
 let r;
 try{r=decode(raw)}catch(e){
  try{G.replayAudit(raw)}catch{throw e}
  if(ledger.legacy.has(raw))return 'legacy-duplicate';
  if(ledger.legacy.size>=MAX_ROWS)throw Error('legacy limit');
  ledger.legacy.add(raw);return 'legacy';
 }
 if(ledger.conflicts.has(r.id))return 'quarantined';
 const prev=ledger.records.get(r.id);
 if(prev===raw)return 'duplicate';
 if(prev!==undefined){
  ledger.records.delete(r.id);ledger.conflicts.add(r.id);return 'conflict';
 }
 if(ledger.records.size+ledger.conflicts.size>=MAX_ROWS)throw Error('limit');
 ledger.records.set(r.id,raw);return 'accepted';
}
function tally(records){
 const bins=Object.fromEntries(IDS.map(k=>[k,{records:0,declared:{self:0,other:0,unknown:0},metrics:{}}]));
 function add(b,k,label,yes,total,missing=0){
  if(![yes,total,missing].every(x=>Number.isSafeInteger(x)&&x>=0)||yes>total)throw Error('metric');
  const m=b.metrics[k]||{label,numerator:0,denominator:0,missing:0};m.numerator+=yes;m.denominator+=total;m.missing+=missing;b.metrics[k]=m;
 }
 for(const r of records){
  const p=r.packet,b=bins[p.exercise],o=p.observations,x=p.result;
  b.records++;b.declared[r.declaration]++;
  switch(p.exercise){
  case '03.2':{
   add(b,'supported','Факты, совпавшие со схемой',x.retained,3);
   add(b,'unsupported','Неподтверждённые в итоговом листе',x.unsupported,o.selected.length);
   add(b,'novel','Впервые появились после обсуждения',x.newAfterDiscussion,o.selected.length);
   for(const cause of causes){
    const c=r.detail.unsupported;add(b,'reason-'+cause,{'discussion':'Причина: обсуждение','memory':'Причина: память','source':'Причина: источник','unknown':'Причина не установлена'}[cause],c.filter(y=>y.reason===cause).length,c.length);
   }break;
  }
  case '04.3':{
   add(b,'correct','Верное место в итоговой записи',Number(x.finalLocationCorrect),1);
   add(b,'changed','Исправлено ранее неверное место',Number(!x.beforeAlreadyCorrect&&x.finalLocationCorrect),Number(!x.beforeAlreadyCorrect));
   add(b,'untouched','Другие поля не изменились',2-x.changedOthers.length,2);
   add(b,'single','Одно значение в каждом поле',Number(x.singleValuePerField),1);break;
  }
  case '04.4':
   add(b,'before','Единицы в первой версии',x.before,6);
   add(b,'after','Единицы во второй версии',x.after,6);
   add(b,'kept','Сохранено из первой версии',x.retained,x.before);
   add(b,'shortened','Сокращение не менее чем вдвое',Number(o.afterWords<=Math.floor(o.beforeWords/2)),1);break;
  case '04.5':
   add(b,'clarified','Уточнение вместо догадки',x.clarifications,2);
   for(const [i,t] of ['Число','Место'].entries()){
    const mode=r.detail.modes[i],u=o.choices[i]==='unknown';
    for(const modeId of ['text','audio','both']){
     const match=mode===modeId;add(b,'clarified-'+i+'-'+modeId,t+' — '+{'text':'текст','audio':'аудио','both':'оба режима'}[modeId],Number(match&&u),Number(match),Number(mode==='unknown'));
    }
   }break;
  case '04.6':
   for(const [i,round] of o.rounds.entries()){
    const d=r.detail.rounds[i],v=x.rounds[i],pre=d.before==='yes',post=d.after==='yes',both=pre&&post;
    add(b,'before','Смысловые единицы до',pre?v.before:0,pre?4:0,pre?0:4);
    add(b,'after','Смысловые единицы после',post?v.after:0,post?4:0,post?0:4);
    add(b,'restored','Восстановлено из недостающих (пропуск — раунд)',both?v.recovered:0,both?4-v.before:0,both?0:1);
    add(b,'withoutFacilitator','Поправка без вмешательства ведущего (пропуск — раунд)',Number(d.intervention==='no'&&v.fix),Number(d.intervention!=='unknown'&&v.fix),Number(d.intervention==='unknown'&&v.fix)); 
   }break;
  case '06.1':{
   add(b,'exact','Точно по ручной отметке',x.yes,5-x.notReviewed,x.notReviewed);
   add(b,'partial','Частично по ручной отметке',x.partly,5-x.notReviewed,x.notReviewed);
   add(b,'asked','Запросили уточнение',x.asked,5);break;
  }
  case '06.2':
   for(const [k,l] of [['understood','Пожелание понято'],['considered','Пожелание учтено']]){
    const v=o[k];add(b,k,l,Number(v==='yes'),Number(v!=='skip'),Number(v==='skip'));
   }break;
  case '06.4':
   for(const [i,l] of ['Смысл и эмоция сохранены','Нет добавленных фактов','Нет ярлыков и необоснованной уверенности','Неизвестное намерение отделено'].entries()){
    add(b,'manual-'+i,l,Number(o.manual[i]==='yes'),Number(o.manual[i]!=='unknown'),Number(o.manual[i]==='unknown'));
   }break;
  case '06.6':
   for(const [i,l] of ['Термин','Число','Неоднозначное местоимение','Время'].entries())add(b,'matched-'+i,l+' — совпало с учебным ключом',Number(x.matched[i]),1);
   add(b,'expert','Независимая экспертиза перевода подтверждена',0,0,1);break;
  }
 }
 return bins;
}
function summarize(ledger){return {accepted:ledger.records.size,conflicts:ledger.conflicts.size,legacy:ledger.legacy.size,exercises:tally(Array.from(ledger.records.values(),decode))}}
function csvRows(ledger){
 const {accepted,conflicts,legacy,exercises}=summarize(ledger);
 const rows=[['exercise','metric','label','numerator','denominator','not_observed','sheets','self_reported','other_role_reported','unknown_role','accepted_sheets','quarantined_ids','legacy_excluded']];
 for(const code of IDS){
  const x=exercises[code];if(!x.records)continue;
  for(const [k,m] of Object.entries(x.metrics))rows.push([code,k,m.label,m.denominator?m.numerator:'',m.denominator,m.missing,x.records,x.declared.self,x.declared.other,x.declared.unknown,accepted,conflicts,legacy]);
 }
 return rows;
}
const quoteCell=x=>'"'+String(x).replace(/"/g,'""')+'"';
function csv(ledger){return csvRows(ledger).map(r=>r.map(quoteCell).join(',')).join('\r\n')+'\r\n'}
function spreadsheetCsv(ledger){return '\ufeff'+csvRows(ledger).map((row,i)=>row.map((cell,j)=>quoteCell(i&&j===0?'ID '+cell:cell)).join(';')).join('\r\n')+'\r\n'}
return Object.freeze({SCHEMA,MAX,MAX_ROWS,IDS,generateId,expectedDetail,create,encode,decode,createLedger,ingest,summarize,csv,spreadsheetCsv});
});
