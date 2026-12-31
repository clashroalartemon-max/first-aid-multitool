(()=>{'use strict';
const $=id=>document.getElementById(id),out=(id,s)=>{$(id).textContent=s},button=(id,fn)=>$(id).addEventListener('click',fn);
const va=$('va'),vb=$('vb'),vids=[[va,'A'],[vb,'B']];let stage=1,ready=false,textMode=false,playing=false,wantPlaying=false,vepoch=0,finished=new Set(),videoComplete=false,disposed=false;
let exposure=new Set(),preparedChoice=null,preClass=null,videoRecords=new Map(),textSeen=false,exposureChanged=false;
const recordView=()=>{for(const k of ['a','b'])if($('show'+k).checked)exposure.add(k.toUpperCase());};
const exposureClass=()=>textMode?(exposure.size?'Видео + переход к тексту':'Текст'):textSeen?'Видео + открытый текст':exposureChanged?'Изменены ракурсы в ходе просмотра':exposure.size===1?[...exposure][0]:exposure.size===2?'А + Б': 'Нет видимого ракурса';
function renderVideoRecords(){const rows=[...videoRecords.values()];out('video-record',rows.length?rows.map(r=>r.mode+': прогноз — '+({known:'номер',late:'время',skip:'пропуск'}[r.before])+', после — '+({before:'до встречи',after:'после сравнения',skip:'пропуск'}[r.after])+' ('+r.postMode+')').join('\n')+'\nЭто самоотметки, не исследование.':'Нет сопоставленных самоотметок.');}
function postReady(){if(stage===2&&preparedChoice)$('vpost').disabled=false;}
function pauseBoth(){wantPlaying=false;playing=false;va.pause();vb.pause();};
const matching=(v,k)=>(v.currentSrc||v.src).endsWith('/'+k.toLowerCase()+stage+'.webm');
const setPlaybackButtons=()=>{$('vplay').disabled=disposed||textMode||stage===1&&ready;$('vpause').disabled=disposed||textMode||stage===1&&ready||videoComplete};
function focusIfDisabled(){const a=document.activeElement;if(a?.disabled||a?.closest?.('fieldset[disabled]'))$('vstatus').focus?.();}
function completeVideo(){
 if(finished.size!==2||videoComplete)return;
 ++vepoch;pauseBoth();videoComplete=true;
 if(stage===1){ready=true;$('prediction').disabled=false;out('vstatus','Обе дорожки завершены. Пауза перед продолжением: запишите прогноз.')}
 else {out('vstatus','Обе дорожки продолжения завершены. Сопоставьте факты.');postReady();}
 setPlaybackButtons();focusIfDisabled();
}
for(const [v,k] of vids){
 v.addEventListener('ended',()=>{if(disposed||textMode||!v.ended||!matching(v,k)||videoComplete)return;finished.add(k);if(finished.size===2)completeVideo();else out('vstatus','Дорожка '+k+' завершена; ожидается другая дорожка.')});
 v.addEventListener('error',()=>{if(disposed||textMode||!v.error||!matching(v,k)||stage===1&&ready)return;++vepoch;pauseBoth();out('vstatus','Дорожка '+k+' недоступна. Повторите запуск или используйте текстовый режим.');setPlaybackButtons()});
 // The deferred controller can start after a missing offline clip has already failed.
 if(v.error&&matching(v,k)&&!(stage===1&&ready)){++vepoch;pauseBoth();out('vstatus','Дорожка '+k+' недоступна. Повторите запуск или используйте текстовый режим.');setPlaybackButtons()}
}
va.addEventListener('timeupdate',()=>{if(playing&&!finished.size&&!va.ended&&!vb.ended&&Math.abs(va.currentTime-vb.currentTime)>0.20&&!vb.seeking&&vb.readyState>=2)vb.currentTime=va.currentTime;});
async function play(){
 if(disposed||stage===1&&ready||textMode)return;
 if(stage===1){if(!$('showa').checked&&!$('showb').checked){out('vstatus','Выберите хотя бы один ракурс или текстовый режим.');return}recordView();}
 if(videoComplete&&stage===2){$('vpost').disabled=true;videoComplete=false;finished.clear();va.currentTime=0;vb.currentTime=0}
 const epoch=++vepoch;wantPlaying=true;setPlaybackButtons();
 try{
  // Never rewind a track that completed before the other, including pause/resume.
  if(!finished.size&&!va.ended&&!vb.ended)vb.currentTime=va.currentTime;
  const pending=vids.filter(([v,k])=>!finished.has(k)&&!v.ended);
  if(!pending.length){for(const [v,k] of vids)if(v.ended)finished.add(k);completeVideo();return}
  await Promise.all(pending.map(([v])=>v.play().then(()=>{if(!wantPlaying||disposed)v.pause()})));
  if(epoch!==vepoch){if(!wantPlaying)pauseBoth();return}
  if(!wantPlaying||videoComplete||textMode||disposed){pauseBoth();return}
  playing=true;out('vstatus',finished.size?'Оставшаяся дорожка воспроизводится.':'Обе дорожки воспроизводятся.')
 }catch{if(epoch!==vepoch)return;pauseBoth();out('vstatus','Видео не воспроизводится. Используйте текстовый режим.')}
}
button('vplay',play);button('vpause',()=>{++vepoch;pauseBoth();out('vstatus',ready&&stage===1?'Прогноз до продолжения':'Пауза воспроизведения');});
for(const k of ['a','b'])$('show'+k).addEventListener('change',()=>{$('v'+k+'-wrap').hidden=!$('show'+k).checked;if(stage===1&&!ready&&(playing||wantPlaying||exposure.size)){exposureChanged=true;recordView();}});
$('first-text').addEventListener('toggle',()=>{if(stage===1&&$('first-text').open)textSeen=true});
function loadStage(n){for(const [v,k] of vids){v.hidden=false;v.src='assets/'+k.toLowerCase()+n+'.webm';v.load()}finished.clear();videoComplete=false}
button('vreset',()=>{++vepoch;pauseBoth();stage=1;ready=false;textMode=false;disposed=false;exposure.clear();exposureChanged=false;textSeen=$('first-text').open===true;preparedChoice=null;preClass=null;$('vpost').disabled=true;document.querySelectorAll('[name=post]').forEach(x=>x.checked=false);loadStage(1);$('prediction').disabled=true;document.querySelectorAll('[name=prediction]').forEach(x=>x.checked=false);$('vreveal').hidden=true;$('va-wrap').hidden=!$('showa').checked;$('vb-wrap').hidden=!$('showb').checked;out('cap-a','А: синяя папка, номер 24. Время неизвестно.');out('cap-b','Б: время 10:30. Номер неизвестен.');out('vstatus','Запустите первый фрагмент.');setPlaybackButtons();});
button('vstatic',()=>{if(disposed)return;++vepoch;pauseBoth();textMode=true;for(const [v] of vids){v.hidden=true;v.removeAttribute('src');v.load()}finished.clear();videoComplete=true;if(stage===1){ready=true;$('prediction').disabled=false;out('vstatus','Текстовый режим. Прогноз до продолжения.')}else {out('vstatus','Текстовое продолжение доступно ниже; устаревшие видеокадры скрыты.');postReady();}setPlaybackButtons()});
button('vcontinue',()=>{if(disposed||!ready||stage!==1)return;const chosen=document.querySelector('[name=prediction]:checked');if(!chosen||!['known','late','skip'].includes(chosen.value)){out('vstatus','Выберите прогноз или «Пропустить».');return}
 preparedChoice=chosen.value;preClass=exposureClass();renderVideoRecords();
 const moveFocus=document.activeElement===$('vcontinue');++vepoch;pauseBoth();stage=2;$('prediction').disabled=true;$('vreveal').hidden=false;out('cap-a','А: после сравнения знает оба факта.');out('cap-b','Б: после сравнения знает оба факта.');
 if(!textMode)loadStage(2);else postReady();
 if(moveFocus)$('vreveal').focus?.();
 out('vstatus',chosen.value==='known'?'До встречи А знал номер.':chosen.value==='late'?'Время А узнаёт только после сравнения.':'Пропуск не оценивается как ошибка.');setPlaybackButtons()});
button('vsave',()=>{if(disposed||stage!==2||$('vpost').disabled||!preClass||!preparedChoice)return;const chosen=document.querySelector('[name=post]:checked');if(!chosen||!['before','after','skip'].includes(chosen.value)){out('video-record','Выберите ответ после продолжения или «Пропустить».');return}videoRecords.set(preClass,{mode:preClass,before:preparedChoice,after:chosen.value,postMode:textMode?'текстовое продолжение':'видеопродолжение'});renderVideoRecords();});
button('video-clear',()=>{videoRecords.clear();renderVideoRecords();});
$('vpost').disabled=true;setPlaybackButtons();
let audioURL=null,muted=false,aepoch=0,wantAudio=false,ctx,controller;
const observations=new Map(),wordNames=['Положение папки','Маркировка B7','Готовность станции'];
let currentMix=null,mixUnsuitable=false;
function excludeMix(reason){mixUnsuitable=true;$('audio-mark').disabled=true;if(wantAudio&&!disposed)out('a-status',reason+' Для самоотметки создайте новую смесь. Текст доступен.');}
const mixed=$('mixed');mixed.addEventListener('seeking',()=>{if(wantAudio)excludeMix('Выполнена перемотка.')});mixed.addEventListener('ratechange',()=>{if(wantAudio&&mixed.playbackRate!==1)excludeMix('Скорость изменена.')});mixed.addEventListener('volumechange',()=>{if(wantAudio&&(mixed.muted||mixed.volume===0))excludeMix('Звук выключен.')});
const renderAudio=()=>{const rows=[...observations.values()];out('audio-summary',rows.length?rows.map(r=>r.mode+' · '+r.level+'%: '+r.words.length+' из 3 не различено'+(r.words.length?' ('+r.words.join(', ')+')':'')).join('\n')+'\nСамоотметки, не результаты испытаний.':'Нет отметок. Дослушайте смесь и нажмите «Зафиксировать».')};
$('audio-mark').disabled=true;
button('audio-mark',()=>{if(!currentMix||disposed||$('audio-mark').disabled)return;const words=[...document.querySelectorAll('.lost-word:checked')].map(e=>e.value).filter(x=>wordNames.includes(x));const key=currentMix.mode+'|'+currentMix.level;observations.set(key,{...currentMix,words:[...new Set(words)]});renderAudio()});
$('mixed').addEventListener('ended',()=>{if(currentMix&&!mixUnsuitable&&$('mixed').ended&&wantAudio&&!disposed)$('audio-mark').disabled=false});
button('audio-clear',()=>{observations.clear();for(const e of document.querySelectorAll('.lost-word'))e.checked=false;renderAudio()});
function clearAudio(message){++aepoch;wantAudio=false;controller?.abort();controller=null;currentMix=null;$('audio-mark').disabled=true;for(const e of document.querySelectorAll('.lost-word'))e.checked=false;const m=$('mixed');m.pause();m.removeAttribute('src');m.load();if(audioURL){URL.revokeObjectURL(audioURL);audioURL=null}if(message)out('a-status',message)}
$('a-level').addEventListener('input',()=>{out('a-percent',$('a-level').value+'%');clearAudio('Уровень изменён. Создайте новую смесь.');});
$('a-mode').addEventListener('change',()=>clearAudio('Вид помех изменён. Создайте новую смесь.'));
button('a-stop',()=>clearAudio('Остановлено. Создайте смесь для нового воспроизведения.'));
button('a-mute',()=>{muted=!muted;$('mixed').muted=muted;if(muted&&wantAudio)excludeMix('Звук выключен.');$('a-mute').setAttribute('aria-pressed',String(muted));out('a-mute',muted?'Включить звук':'Отключить звук')});
function wav(buf,sampleRate){const bytes=new ArrayBuffer(44+2*buf.length),d=new DataView(bytes);const tag=(o,s)=>{for(let i=0;i<s.length;i++)d.setUint8(o+i,s.charCodeAt(i))};tag(0,'RIFF');d.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,sampleRate,true);d.setUint32(28,sampleRate*2,true);d.setUint16(32,2,true);d.setUint16(34,16,true);tag(36,'data');d.setUint32(40,buf.length*2,true);for(let i=0;i<buf.length;i++){const x=Math.max(-1,Math.min(1,buf[i]));d.setInt16(44+2*i,Math.round(x*32767),true)}return new Blob([bytes],{type:'audio/wav'})}
button('a-play',async()=>{if(disposed)return;clearAudio();const epoch=++aepoch;wantAudio=true;mixUnsuitable=muted||$('mixed').volume===0;$('mixed').playbackRate=1;controller=typeof AbortController==='function'?new AbortController():null;const signal=controller?.signal;const level=Number($('a-level').value)/100,mode=$('a-mode').value;out('a-status','Готовим смесь в памяти…');try{
 if(!Number.isFinite(level)||level<0||level>1||!['noise','interrupt'].includes(mode))throw Error('Некорректная смесь');
 ctx??=new AudioContext();await ctx.resume();
 const load=async file=>{const response=await fetch('assets/'+file+'.wav',{signal});if(!response.ok)throw Error('Файл недоступен');const raw=await response.arrayBuffer();if(raw.byteLength>1500000)throw Error('Файл слишком велик');return ctx.decodeAudioData(raw)};
 const [a,b]=await Promise.all([load('source'),load(mode)]);if(epoch!==aepoch||disposed)return;if(a.sampleRate!==b.sampleRate||a.length!==b.length||a.numberOfChannels!==1||b.numberOfChannels!==1||a.sampleRate<8000||a.sampleRate>96000||a.length>960000)throw Error('Несовместимые исходники');
 const x=a.getChannelData(0),y=b.getChannelData(0),result=new Float32Array(x.length);let peak=0;for(let i=0;i<x.length;i++){result[i]=x[i]*(1-level)+y[i]*level;if(!Number.isFinite(result[i]))throw Error('Некорректный отсчёт');peak=Math.max(peak,Math.abs(result[i]))}
 if(epoch!==aepoch||disposed)return;audioURL=URL.createObjectURL(wav(result,a.sampleRate));$('mixed').src=audioURL;$('mixed').muted=muted;await $('mixed').play();if(epoch!==aepoch){if(!wantAudio)$('mixed').pause();return}if(disposed||!wantAudio){clearAudio();return}$('mixed').muted=muted;currentMix={mode:mode==='noise'?'Шум':'Перебивающая реплика',level:Math.round(level*100)};$('audio-mark').disabled=mixUnsuitable||!$('mixed').ended;out('a-status',(mixUnsuitable?'Проба не предназначена для самоотметки. ':'')+'Смесь '+Math.round(level*100)+'%, '+(mode==='noise'?'шум':'перебивающая реплика')+', пик '+peak.toFixed(3)+'; исходный текст не изменён.')
 }catch(e){if(epoch===aepoch){clearAudio();out('a-status','Не удалось воспроизвести. Текст остаётся доступен: '+e.message)}}
});
window.addEventListener('pagehide',()=>{disposed=true;++vepoch;pauseBoth();clearAudio();setPlaybackButtons()});
window.addEventListener('pageshow',e=>{if(e.persisted){disposed=false;setPlaybackButtons();if(!videoComplete&&!ready)out('vstatus','Пауза при уходе со страницы. Можно возобновить воспроизведение.');else if(stage===2&&!videoComplete&&!textMode)out('vstatus','Продолжение остановлено при уходе; возобновите воспроизведение.');out('a-status','Смесь остановлена при уходе со страницы. Создайте её снова.')}});
const space=new Map(),formats=['Четыре ракурса','Плоские описания'];
function renderSpace(note=''){const rows=formats.map(mode=>mode+': '+(space.has(mode)?space.get(mode)+' из 4':'нет пробы'));if(space.size===2)rows.push('Разность самоотметок (ракурсы − описания): '+(space.get(formats[0])-space.get(formats[1]))+'. Не доказательство эффективности.');out('space-result',(note?note+'\n':'')+rows.join('\n'))}
button('space-add',()=>{const mode=$('space-mode').value;if(!formats.includes(mode)){renderSpace('Внешнее наблюдение не зарегистрировано: нужен реальный участник и стенд.');return}space.set(mode,[...document.querySelectorAll('.detail:checked')].length);renderSpace()});
button('space-clear',()=>{space.clear();for(const e of document.querySelectorAll('.detail'))e.checked=false;renderSpace()});
$('space-mode').addEventListener('change',()=>{for(const e of document.querySelectorAll('.detail'))e.checked=false;renderSpace()});
})();
