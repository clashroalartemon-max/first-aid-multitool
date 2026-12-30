(()=>{
'use strict';
const A=NeutralObserver,C=ClassroomV5,$=id=>document.getElementById(id),collector=A.collector();
const criterion={source:'Указал источник сообщения',time:'Различил время наблюдения',unconfirmed:'Не добавил неподтверждённых сведений',revision:'Отделил уточнение от первой записи'};
const mark={self:'Самостоятельно',prompt:'С подсказкой',notDone:'Не выполнено',notSeen:'Не наблюдалось'};
const outcome={agree:'Совпало',disagree:'Различается',bothNotSeen:'Оба не наблюдали',oneNotSeen:'Один не наблюдал',missingPacket:'Нет листа',conflict:'Конфликт листов'};
let epoch=0,pending=false,blobURL=null;
function node(tag,text){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el}
function out(id,text){$(id).textContent=text}
function selected(){return $('phase').value==='repeat'?[$('target').value]:A.criteria}
function form(){const parent=$('marks');parent.replaceChildren();$('target-row').hidden=$('phase').value!=='repeat';for(const c of selected()){
 const label=node('label',criterion[c]),sel=node('select');sel.id='mark-'+c;
 const empty=node('option','— Выберите отметку —');empty.value='';sel.append(empty);
 for(const [k,v] of Object.entries(mark)){const opt=node('option',v);opt.value=k;sel.append(opt)}label.append(sel);parent.append(label)
 }out('form-status','');}
for(const id of ['observer','demo','phase','target'])$(id).onchange=form;
function download(file,data){if(blobURL)URL.revokeObjectURL(blobURL);const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=node('a');blobURL=url;a.href=url;a.download=file;a.click();setTimeout(()=>{if(blobURL===url){URL.revokeObjectURL(url);blobURL=null}},2500)}
$('save').onclick=()=>{try{const packet=A.validate({schema:A.SCHEMA,exercise:A.EXERCISE,observer:$('observer').value,demo:$('demo').value,phase:$('phase').value,target:$('phase').value==='repeat'?$('target').value:null,marks:Object.fromEntries(selected().map(c=>[c,$('mark-'+c).value]))});download('ST-K7-'+packet.demo+'-'+packet.observer+'-'+packet.phase+(packet.target?'-'+packet.target:'')+'.json',packet);out('form-status','Условный лист скачан. Передайте его отдельно для сверки.')}catch(e){out('form-status','Не скачано: '+e.message)}};
$('clear-form').onclick=form;
$('blank-paper').onclick=()=>{out('blank-title', $('demo').value+' · наблюдатель '+$('observer').value+' · '+($('phase').value==='repeat'?'повтор':'первая запись'));$('blank-list').replaceChildren();for(const c of selected())$('blank-list').append(node('li',criterion[c]+': __________________'));$('blank-sheet').hidden=false;document.body.classList.add('blank-print');try{window.print()}finally{document.body.classList.remove('blank-print');$('blank-sheet').hidden=true}};
function render(){
 const r=collector.report();out('totals','Листов: '+r.packetCount+' · конфликтных ключей: '+r.quarantined+' · совпало: '+r.counts.agree+' · различается: '+r.counts.disagree+' · оба не наблюдали: '+r.counts.bothNotSeen+' · один не наблюдал: '+r.counts.oneNotSeen+' · нет листа: '+r.counts.missingPacket+' · конфликт: '+r.counts.conflict+'. Сопоставимых критериев: '+r.comparable+'; совпадения: '+(r.agreement?r.agreement.numerator+' / '+r.agreement.denominator:'нет данных')+'.');
 $('rows').replaceChildren();for(const {demo,criterion:c,first,repeat} of r.rows){
 const row=node('tr'),rep=repeat?(mark[repeat.a]||'—')+' / '+(mark[repeat.b]||'—')+' — '+outcome[repeat.outcome]+(repeat.originalComparable?'':' (нет сопоставимого первого наблюдения)'):'—';
 for(const value of [demo,criterion[c],mark[first.a]||'—',mark[first.b]||'—',outcome[first.outcome],rep])row.append(node('td',value));$('rows').append(row)
 }
 $('print').disabled=pending||!(r.packetCount||r.quarantined);$('export').disabled=$('print').disabled;$('cancel-imports').disabled=!pending;
}
function reset(){epoch++;pending=false;collector.clear();$('imports').disabled=false;$('imports').value='';if(blobURL){URL.revokeObjectURL(blobURL);blobURL=null}out('status','Данные очищены.');render()}
$('clear-review').onclick=reset;
$('cancel-imports').onclick=()=>{if(!pending)return;epoch++;pending=false;$('imports').disabled=false;$('imports').value='';out('status','Чтение отменено. Ранее принятые листы и конфликты сохранены.');render();$('imports').focus()};
$('imports').onchange=async e=>{
 const focused=document.activeElement===e.target,files=Array.from(e.target.files||[]);e.target.value='';if(!files.length)return;
 const ticket=++epoch;
 if(files.length>A.LIMIT){pending=false;$('imports').disabled=false;out('status','Не более 50 файлов; данные сохранены.');render();return}
 pending=true;$('imports').disabled=true;render();out('status','Чтение…');if(focused)$('cancel-imports').focus();
 const raws=[];
 for(const file of files){try{if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>A.MAX_BYTES)throw Error('size');const b=await file.arrayBuffer();if(!(b instanceof ArrayBuffer)||b.byteLength!==file.size)throw Error('size');raws.push(C.decodeStrict(b,A.MAX_BYTES))}catch{raws.push(null)}if(ticket!==epoch)return}
 if(ticket!==epoch)return;const cancelFocused=document.activeElement===$('cancel-imports'),result=collector.ingest(raws);pending=false;$('imports').disabled=false;
 out('status',result.committed?'Новых: '+result.added+'; повторов: '+result.repeat+'; конфликтов: '+result.conflict+'; отклонено: '+result.bad+'. Ключей: '+result.known+'.':'Слишком много ключей, подборка сохранена.');
 render();if(cancelFocused||focused&&document.activeElement===document.body)$('imports').focus();
};
$('print').onclick=()=>{if(!$('print').disabled)window.print()};
$('export').onclick=()=>{if(!$('export').disabled)download('ST-K7-observer-comparison.json',collector.report())};
window.addEventListener('pagehide',()=>{reset();form()});
form();render()
})();
