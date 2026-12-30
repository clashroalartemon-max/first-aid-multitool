(()=>{'use strict';
const $=id=>document.getElementById(id);
let generation=0,url=null,model=null,timer=null,raw=null,library=null;
const announce=message=>{$('state').textContent=message};
function busy(value){
 for(const id of ['actual','expected','confirm','compare'])$(id).disabled=value;
 $('run').disabled=value||!url;
}
function invalidate(){$('confirm').checked=false;$('result').replaceChildren()}
function release(){
 clearTimeout(timer);
 model?.worker?.terminate();
 model=null;
}
function reset(){
 generation++;release();invalidate();
 const player=$('player');player.pause();player.removeAttribute('src');player.load();player.hidden=true;
 if(url)URL.revokeObjectURL(url);
 url=raw=null;$('file').value='';$('actual').value='';$('draft').textContent='';$('draft').hidden=true;
 busy(false);announce('Запись и текст очищены.');
}
$('clear').onclick=reset;
window.addEventListener('pagehide',reset);
$('actual').oninput=invalidate;
$('expected').onchange=()=>{reset();announce('Выбрана другая реплика. Введите текст или откройте запись.')};
$('file').onchange=()=>{
 const file=$('file').files[0];if(!file)return;
 // Reject an invalid selection before clearing an existing recording or confirmed manual comparison.
 if(!Number.isSafeInteger(file.size)||file.size>6000000||file.size<44){$('file').value='';announce('Нужна непустая запись до 6 МБ. Текущая запись и текст сохранены.');return}
 reset();
 url=URL.createObjectURL(file);
 $('player').src=url;$('player').hidden=false;busy(false);
 announce('Прослушайте запись. Распознавание запустится только по кнопке.');
};
function loadLibrary(){
 if(window.Vosk)return Promise.resolve();
 return library ||= new Promise((ok,fail)=>{
  const script=document.createElement('script');
  script.integrity='sha384-YxS0Go+OYkIrOdLGhynPXgd4f0oBDrAyepOdreeHehfTMSKsmZsRvzjpElupFUqA';
  script.src='vosk.js';script.onload=ok;
  script.onerror=()=>{library=null;fail(Error('library'))};document.head.append(script);
 });
}
function decode(samples){
 return new Promise((ok,fail)=>{
  model=new Vosk.Model(new URL('ru-022.tar.gz',location.href).href,-1);
  model.worker.onerror=()=>fail(Error('worker'));
  model.on('error',()=>fail(Error('model')));
  model.on('load',message=>{
   try{
    if(!message.result)throw Error('load');
    const recognizer=new model.KaldiRecognizer(16000);
    announce('Распознавание на устройстве…');
    const seq=[];
    // Each chunk produces one response, including a partial hypothesis.
    // Flush only after that response and keep both endpoint and tail words.
    let flushed=false;
    function next(m){
     if(m.result?.text)seq.push(m.result.text);
     if(flushed){ok(seq.join(' ').trim());return}
     flushed=true;recognizer.retrieveFinalResult();
    }
    recognizer.on('result',next);recognizer.on('partialresult',next);
    recognizer.on('error',()=>fail(Error('recognizer')));
    recognizer.acceptWaveformFloat(samples,16000);
   }catch(e){fail(e)}
  });
 });
}
$('run').onclick=async()=>{
 if(!url)return;
 if($('actual').value.trim()&&!window.confirm('Заменить введённый текст новым черновиком при успешном распознавании?'))return;
 const token=++generation;invalidate();busy(true);announce('Чтение записи…');
 const player=$('player');
 const stop=new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),240000)});
 try{
  if(!(player.duration>0&&player.duration<=30.01)&&Number.isFinite(player.duration))throw Error('duration');
  const data=await Promise.race([fetch(url).then(r=>r.arrayBuffer()),stop]);
  const audio=await Promise.race([new OfflineAudioContext(1,1,16000).decodeAudioData(data),stop]);
  if(!audio.length||audio.duration>30.01)throw Error('duration');
  if(token!==generation)return;
  const mono=new Float32Array(audio.length);
  for(let c=0;c<audio.numberOfChannels;c++){
   const channel=audio.getChannelData(c);
   for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/audio.numberOfChannels;
  }
  announce('Загрузка русской модели для обработки на устройстве…');
  await Promise.race([loadLibrary(),stop]);
  if(token!==generation)return;
  const result=await Promise.race([decode(mono),stop]);
  if(token!==generation)return;
  if(!result||result.length>800)throw Error('empty');
  raw=result;$('draft').textContent='Распознано до исправлений — '+raw;$('draft').hidden=false;
  $('actual').value=raw;announce('Черновик готов. Проверьте числа и названия, исправьте текст и подтвердите его.');
 }catch(e){
  if(token===generation)announce(e.message==='duration'?'Выберите запись до 30 секунд.':e.message==='empty'?'Короткая реплика не распознана. Введите текст вручную.':'Распознать не удалось. Проверьте файл и наличие модели или введите текст вручную.');
 }finally{if(token===generation){release();busy(false)}}
};
function normalize(s){
 // Only the numerical forms used by the three prepared phrases.
 const forms={'двадцать четыре':'24','двадцать два':'22','сто один':'101','семнадцать':'17','тридцать':'30','двенадцать':'12','десять':'10'};
 return (' '+s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ')+' ').replace(/ (двадцать четыре|двадцать два|сто один|семнадцать|тридцать|двенадцать|десять)(?= )/gu,(_,key)=>' '+forms[key]).trim();
}
$('check').onsubmit=e=>{
 e.preventDefault();const box=$('result');box.replaceChildren();
 if(!$('confirm').checked)return;
 const show=(title,input)=>{
  const result=PlanWorkflow.transcript($('expected').value,normalize(input),true);
  const p=document.createElement('p');
  p.textContent=title+' — '+(result.exactSequence?'слова и порядок совпадают.':
   'нет в ответе — '+(result.missing.join(', ')||'нет пропусков')+'. Лишние — '+(result.extra.join(', ')||'нет')+'. Последовательность отличается.');
  box.append(p);
 };
 try{
  if(raw)show('До исправлений',raw);
  show('Подтверждённый текст',$('actual').value);
 }catch{box.textContent='Проверьте введённую строку.'}
};
})();
