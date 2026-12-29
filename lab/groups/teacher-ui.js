(()=>{'use strict';
const $=id=>document.getElementById(id),api=window.StudyTeacher,collector=api.createCollector();
const labels={matched:'Сохранено фактов',missed:'Пропущено',added:'Добавлено',conflicts:'Противоречий',supported:'Верно классифицированных утверждений',updated:'Уточнений учтено'};
const issueLabels={missed:'Пропущены факты',added:'Добавлены сведения',conflicts:'Есть противоречия',unsupported:'Ошибки классификации утверждений',notUpdated:'Не учтено уточнение'};
const wire=id=>api.wires.find(w=>w.id===id).label;
const mode=x=>x==='trio'?'Тройка':'Самостоятельно',help=x=>x?'справочник открыт при проверке':'справочник не отмечен при проверке';
let epoch=0,url=null,pending=false;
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
 const r=collector.report();$('totals').textContent='Принято попыток: '+r.acceptedAttempts+' · Исключено конфликтных номеров: '+r.quarantinedReceipts+'.';
 $('rounds').replaceChildren();$('pairs').replaceChildren();
 $('rounds').className='group-grid';$('pairs').className='group-grid';
 const match=g=>(!$('wire').value||$('wire').value===g.wire)&&(!$('mode').value||$('mode').value===g.mode)&&(!$('order').value||$('order').value===g.order)&&($('empty').checked||g.n>0);
 const rounds=r.roundGroups.filter(match),pairs=r.pairs.filter(match);
 for(const g of rounds)group($('rounds'),wire(g.wire)+' · '+mode(g.mode)+' · '+g.order+' · раунд '+g.round+' · история '+g.story+' · '+help(g.helper),g.n,g.totals,g.opportunities,null,g.issueAttempts);
 for(const p of pairs)group($('pairs'),wire(p.wire)+' · '+mode(p.mode)+' · '+p.order+' · '+help(p.firstHelper)+' → '+help(p.secondHelper),p.n,p.round2MinusRound1,p.opportunitiesPerRound,p.n?[p.round1,p.round2]:null);
 if(!rounds.length)$('rounds').append(element('p','Нет наблюдений в выбранных условиях.'));
 if(!pairs.length)$('pairs').append(element('p','Нет сопоставленных раундов в выбранных условиях.'));
 const label=($('wire').value?wire($('wire').value):'Все версии')+' · '+($('mode').value?mode($('mode').value):'Оба формата')+' · '+($('order').value||'Все порядки')+($('empty').checked?' · включая пустые':' · без пустых');
 $('filter-summary').textContent=label+'. Непустых условий: '+rounds.filter(g=>g.n).length+'; парных: '+pairs.filter(g=>g.n).length+'.';
 const hasData=r.acceptedAttempts>0||r.quarantinedReceipts>0;$('export').disabled=pending||!hasData;$('print').disabled=pending||!hasData;
}
function reset(){epoch++;pending=false;collector.clear();$('files').value='';$('files').disabled=false;revoke();$('status').textContent='Данные очищены.';display()}
$('clear').onclick=reset;
 for(const id of ['wire','mode','order','empty'])$(id).onchange=display;
$('files').onchange=async e=>{
 const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length)return;
 const turn=++epoch;
 if(files.length>api.LIMIT){pending=false;$('files').disabled=false;$('status').textContent='Не более 50 файлов. Данные не изменены.';display();return}
 pending=true;$('files').disabled=true;$('export').disabled=true;$('print').disabled=true;$('status').textContent='Чтение файлов…';
 const raw=[];
 for(const file of files){try{if(!Number.isSafeInteger(file.size)||file.size<=0||file.size>api.MAX_BYTES)throw Error('limit');const buf=await file.arrayBuffer();if(!(buf instanceof ArrayBuffer)||buf.byteLength!==file.size)throw Error('length');raw.push(buf);}catch{raw.push(null)}if(turn!==epoch)return}
 if(turn!==epoch)return;
 const result=collector.ingest(raw);pending=false;$('files').disabled=false;
 $('status').textContent=result.committed?'Новых номеров: '+result.fresh+'. Повторов: '+result.repeat+'. Новых конфликтов: '+result.conflict+'. Неверных: '+result.bad+' (чужое упражнение или схема: '+result.wrongExercise+'; повреждение/поля: '+result.badFormat+'). Всего номеров с карантином: '+result.known+'.':'Превышен общий лимит номеров. Вся пачка отклонена; ранее принятые данные не изменены.';
 display();
};
$('export').onclick=()=>{
 if($('export').disabled)return;
 revoke();const content=JSON.stringify(collector.report(),null,2);url=URL.createObjectURL(new Blob([content],{type:'application/json'}));const a=element('a');a.href=url;a.download='FirstAid-V8-study-aggregate.json';a.click();const captured=url;setTimeout(()=>{if(url===captured)revoke()},3000);
};
$('print').onclick=()=>{if(!$('print').disabled)window.print()};
window.addEventListener('pagehide',reset);
display();
})();
