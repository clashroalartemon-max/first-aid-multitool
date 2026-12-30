(() => {'use strict';const K=KitTransfer,$=id=>document.getElementById(id);let state=K.fresh(),pending=null,epoch=0,hidden=false,reading=null;
const say=s=>$('status').textContent=s;
function clearPending(moveFocus=true){
 const active=document.activeElement;
 ++epoch;pending=null;reading=null;$('preview').textContent='';
 if(moveFocus&&active===$('apply'))$('eventfile').focus();
 $('apply').disabled=true;
}
function update(next){state=next;clearPending();render();}
const itemFields=['planned','issued','returned'];
// Build input/stage controls once. Updating a quantity must not replace the
// focused element during native Tab navigation or suppress a keyboard step.
function render(){
 const body=$('items'),info=K.status(state);
 if(!body.children.length){
  K.ITEMS.forEach(([id,label],i)=>{
   const tr=document.createElement('tr'),heading=document.createElement('th');
   heading.scope='row';heading.textContent=label;tr.append(heading);
   for(const field of itemFields){
    const td=document.createElement('td'),input=document.createElement('input');
    input.type='number';input.inputMode='numeric';input.min='0';input.max='1000';input.step='1';
    input.setAttribute('aria-label',label+' '+({planned:'план',issued:'выдано',returned:'возвращено'})[field]);
    input.addEventListener('change',()=>{
     try{
      const raw=input.value.trim();
      if(input.validity.badInput||(raw&&!/^\d+$/.test(raw))||(!raw&&field==='planned'))throw Error('Введите целое число');
      update(K.setItem(state,id,field,raw===''&&field!=='planned'?null:Number(raw)));say('Опись обновлена.');
     }catch(e){input.value=state.items[i][field]??'';say(e.message);}
    });
    td.append(input);tr.append(td);
   }
   for(const key of ['unissued','missing'])tr.append(document.createElement('td'));
   body.append(tr);
  });
 }
 K.ITEMS.forEach((_,i)=>{
  const row=body.children[i];
  itemFields.forEach((field,j)=>{
   const input=row.children[j+1].firstElementChild;
   input.value=state.items[i][field]??'';
   input.disabled=field==='returned'?state.steps[3].done:state.steps[0].done;
  });
  ['unissued','missing'].forEach((key,j)=>row.children[j+4].textContent=info[i][key]===null?'Не проверено':String(info[i][key]));
 });
 const stages=$('steps');
 if(!stages.children.length)state.steps.forEach((s,i)=>{
  const l=document.createElement('label'),x=document.createElement('input');x.type='checkbox';
  x.addEventListener('change',()=>{try{update(K.setStep(state,s.id,x.checked));say('Этап обновлён.');}catch(e){x.checked=state.steps[i].done;say(e.message);}});
  l.append(x,document.createTextNode(['Выдача по описи завершена','Площадка подготовлена','Учебное занятие завершено','Сбор и возврат по описи завершены'][i]));stages.append(l);
 });
 state.steps.forEach((s,i)=>stages.children[i].firstElementChild.checked=s.done);
 const a=K.active(state);$('active').textContent=a?'Активная локальная редакция '+a.revision+': '+a.card+' '+a.rights:'Активной карточки нет.';$('withdraw').disabled=!a;$('resend').disabled=!state.history.length;$('history').textContent='Применённые редакции локально: '+state.history.map(e=>e.revision+': '+(e.action==='publish'?'выдача':'отзыв')).join('; ');
}
function download(name,raw){const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function read(id){const f=$(id).files?.[0],size=f?.size;if(!f||!Number.isSafeInteger(size)||size<1||size>250000)throw Error('Выберите JSON до 250 КБ');const bytes=await f.arrayBuffer();if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==size)throw Error('Размер прочитанного файла не совпадает с выбранным.');return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);}
$('save').onclick=async()=>{try{const raw=await K.envelope(state);download('neutral-kit.json',raw);say('Локальный файл описи сформирован.');}catch(e){say(e.message)}};
for(const id of ['loadfile','eventfile']){
 const cancel=()=>{const had=reading!==null||pending!==null;clearPending();if(had)say('Проверка файла отменена. Локальные данные не изменены.');};
 $(id).onchange=cancel;$(id).addEventListener('cancel',cancel);
}
$('cancelEvent').onclick=()=>{if(hidden)return;clearPending();$('eventfile').value='';$('eventfile').focus();say('Проверка пакета отменена. Локальные данные не изменены.');};
$('load').onclick=async()=>{if(hidden)return;clearPending();const e=epoch;reading='state';say('Чтение и проверка файла описи…');try{let v=await K.openEnvelope(await read('loadfile'),'state');if(hidden||epoch!==e)return;const next=K.restoreState(state,v);reading=null;if(!confirm('Заменить опись из проверенного файла? Уже известные отзывы и редакции не будут сброшены.')){say('Восстановление отменено. Локальная опись не изменена.');return;}update(next);say('Локальная опись восстановлена, история обмена не потеряна.');}catch(err){if(!hidden&&epoch===e){reading=null;say(err.message)}}};
for(const [id,action] of [['publish','publish'],['withdraw','withdraw']])$(id).onclick=async()=>{if(hidden)return;clearPending();const e=epoch;try{const event=K.makeEvent(state,action),raw=await K.envelope(event);if(hidden||epoch!==e)return;const next=K.applyEvent(state,event);update(next.state);download('neutral-object-r'+event.revision+'.json',raw);say('Применён локальный пакет '+event.revision+'. Получение другой площадкой не подтверждено.');}catch(err){if(!hidden&&epoch===e)say(err.message)}};
$('resend').onclick=async()=>{if(hidden||!state.history.length)return;const event=state.history.at(-1),e=epoch;try{const raw=await K.envelope(event);if(hidden||e!==epoch)return;download('neutral-object-r'+event.revision+'.json',raw);say('Последний пакет скачан снова; редакция не изменена.');}catch(err){if(!hidden&&e===epoch)say(err.message)}};
$('inspect').onclick=async()=>{if(hidden)return;clearPending();const e=epoch;reading='event';say('Чтение и проверка пакета…');try{const event=await K.openEnvelope(await read('eventfile'),'event');if(hidden||epoch!==e)return;const result=K.applyEvent(state,event);reading=null;pending={event,epoch:e};$('preview').textContent='Редакция '+event.revision+'; '+event.action+'; '+result.result+'; контрольная сумма совпала. Действие ещё не применено.';$('apply').disabled=false;say('Проверка пакета завершена. Действие ещё не применено.');}catch(err){if(!hidden&&epoch===e){reading=null;say(err.message)}}};
$('apply').onclick=()=>{if(hidden||!pending||pending.epoch!==epoch)return;try{const v=K.applyEvent(state,pending.event);update(v.state);say('Локальное применение: '+v.result+'. Не подтверждает реального партнёра.');}catch(err){say(err.message)}};
let interruptedCheck=false,ownedApply=false;
window.addEventListener('pagehide',()=>{
 hidden=true;interruptedCheck=reading!==null||pending!==null;
 ownedApply=document.activeElement===$('apply');clearPending(false);
});
window.addEventListener('pageshow',event=>{
 hidden=false;clearPending(false);
 if(event.persisted&&interruptedCheck){
  // A native disabled control may blur to BODY before the persisted page resumes.
  if(ownedApply&&[ $('apply'),document.body,document.documentElement ].includes(document.activeElement))$('eventfile').focus();
  say('Проверка файла отменена при уходе со страницы. Локальные данные не изменены. Проверьте файл заново.');
 }
 interruptedCheck=false;ownedApply=false;
});
render();
})();
