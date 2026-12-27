/* Адаптивное обучение: локальная аналитика попыток и персональные рекомендации. */
(function () {
  "use strict";
  var KEY = "pp-adaptive-learning-v1", MAX_ATTEMPTS = 120;
  var TOPICS = {
    pravo:"Право и обязанности", safety:"Безопасность на месте", call:"Вызов скорой и передача", general:"Ситуации и комплексные задачи",
    bleed:"Кровотечения", cpr:"Реанимация и АНД", choke:"Удушье и инородное тело",
    trauma:"Травмы", burn:"Ожоги, холод и перегрев", poison:"Отравления и укусы", water:"Утопление и острые состояния"
  };
  var TEST_TOPICS = {
    "test-01-obiazannosti.json":"pravo", "test-02-algoritm.json":"safety",
    "test-03-slr-and.json":"cpr", "test-04-krovotecheniya.json":"bleed", "test-05-situacii.json":"general"
  };
  ["pravo","safety","bleed","cpr","cpr","cpr","choke","burn","burn","poison","trauma","water","general","call","water","general"].forEach(function (topic,i) {
    var suffix = String(i+1).padStart(2,"0") + ".json";
    TEST_TOPICS["topic-" + suffix] = TEST_TOPICS["builder-" + suffix] = topic;
  });
  TEST_TOPICS["mixed.json"] = TEST_TOPICS["course.json"] = "general";
  var attempts = [], root = document.getElementById("pp-adaptive-root"), storedRaw=null, fault=false;
  function consented() {
    return !!(window.PP_PROGRESS && typeof window.PP_PROGRESS.enabled === "function" && window.PP_PROGRESS.enabled());
  }
  function withLock(action){return window.PP_PROGRESS&&typeof window.PP_PROGRESS.withStorageLock==="function"?window.PP_PROGRESS.withStorageLock(action):action();}
  function faultText(){var lang=window.PP&&PP.getLang?PP.getLang():"ru";return lang==="en"?"Learning records could not be read or saved. Existing data remain untouched; use the local recovery copy in My Progress.":lang==="zh"?"无法读取或保存学习记录。现有数据未被覆盖；请在我的进度中下载本地恢复副本。":"Не удалось прочитать или сохранить учебные записи. Прежние данные не перезаписываются при ошибке чтения; резервная копия доступна в разделе «Мой прогресс».";}
  function integer(v,min,max) { return typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max; }
  function clean(v,max) { return typeof v === "string" ? v.replace(/[\u0000-\u001f]/g," ").trim().slice(0,max) : ""; }
  function validId(id) { return /^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(id); }
  function normalize(item) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    var kind=item.kind, id=clean(item.id,100), topic=clean(item.topic,24), total=item.total, correct=item.correct, at=item.at, elapsed=item.elapsedSeconds;
    if (kind!=="scenario" && kind!=="test") return null;
    if (kind==="scenario" && !validId(id)) return null;
    if (kind==="test" && !Object.prototype.hasOwnProperty.call(TEST_TOPICS,id)) return null;
    if (!Object.prototype.hasOwnProperty.call(TOPICS,topic) || !integer(total,1,1000) || !integer(correct,0,total) ||
        !integer(at,1,Date.now()) || !integer(elapsed,0,86400)) return null;
    if (kind==="test" && topic!==TEST_TOPICS[id]) return null;
    var decisions=[];
    if (kind==="scenario" && Array.isArray(item.decisions)) item.decisions.slice(0,20).forEach(function(d) {
      if (!d || typeof d!=="object" || typeof d.correct!=="boolean") return;
      var sceneId=clean(d.sceneId,48);
      if (/^[a-z0-9_-]{1,48}$/i.test(sceneId) && integer(d.elapsedSeconds,0,86400))
        decisions.push({sceneId:sceneId,correct:d.correct,elapsedSeconds:d.elapsedSeconds});
    });
    return {kind:kind,id:id,title:clean(item.title,180)||id,topic:topic,
      level:kind==="scenario"&&integer(item.level,1,3)?item.level:0,
      correct:correct,total:total,elapsedSeconds:elapsed,at:at,decisions:decisions};
  }
  function load() {
    attempts=[];storedRaw=null;fault=false;
    if (!consented()) return false;
    try {
      var raw=localStorage.getItem(KEY);storedRaw=raw;if(raw===null)return true;
      var parsed=JSON.parse(raw);
      if (!parsed || parsed.version!==1 || !Array.isArray(parsed.attempts)) throw Error("Invalid saved learning records");
      attempts=parsed.attempts.slice(-MAX_ATTEMPTS).map(normalize).filter(Boolean);return true;
    } catch(e) { attempts=[];fault=true;return false; }
  }
  function save() {
    if (!consented()||fault) return false;
    try{
      if(localStorage.getItem(KEY)!==storedRaw)throw Error("Learning records changed");
      var next=attempts.slice(-MAX_ATTEMPTS),raw=JSON.stringify({version:1,attempts:next});localStorage.setItem(KEY,raw);storedRaw=raw;attempts=next;
      if(!consented()){try{if(localStorage.getItem("pp-progress-consent")!=="1"&&localStorage.getItem(KEY)===raw)localStorage.removeItem(KEY);}catch(e){}throw Error("Consent changed");}return true;
    }catch(e){fault=true;return false;}
  }
  function add(raw) {
    var item=normalize(raw); if (!item) return;
    return withLock(function(){
      if(!load()){render();return;}
      if (attempts.some(function(old){return old.kind===item.kind&&old.id===item.id&&old.at===item.at;})) return;
      var before=attempts.slice();attempts.push(item); attempts.sort(function(a,b){return a.at-b.at;});if(!save())attempts=before;render();
    });
  }
  function onScenario(e) {
    var d=e&&e.detail; if(!d)return;
    add({kind:"scenario",id:d.id,title:d.title,topic:d.topic,level:d.level,correct:d.correct,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now(),decisions:d.decisions});
  }
  function onTest(e) {
    var d=e&&e.detail; if(!d)return;
    add({kind:"test",id:d.file,title:d.title,topic:TEST_TOPICS[d.file],correct:d.score,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now()});
  }
  function snapshot() {
    if(!consented()||fault)return [];
    return attempts.map(function(a){return Object.assign({},a,{decisions:a.decisions.map(function(d){return Object.assign({},d);})});});
  }
  function summarize() {
    if(!consented()||fault)return [];
    var groups={};
    attempts.forEach(function(a){
      var g=groups[a.topic]||(groups[a.topic]={topic:a.topic,title:TOPICS[a.topic],attempts:[],wrong:{},times:[],levels:[]});
      g.attempts.push(a); if(a.level)g.levels.push(a.level);
      a.decisions.forEach(function(d){if(!d.correct)g.wrong[d.sceneId]=(g.wrong[d.sceneId]||0)+1;g.times.push(d.elapsedSeconds);});
    });
    return Object.keys(groups).map(function(key){
      var g=groups[key], recent=g.attempts.slice(-5);
      var pct=Math.round(recent.reduce(function(sum,a){return sum+a.correct/a.total*100;},0)/recent.length);
      var avg=g.times.length?Math.round(g.times.reduce(function(s,v){return s+v;},0)/g.times.length):null;
      var level=g.levels.length?g.levels[g.levels.length-1]:1, next=level;
      if(recent.length>=2&&pct>=85)next=Math.min(3,level+1);
      else if(recent.length>=2&&pct<60)next=Math.max(1,level-1);
      var errors=Object.keys(g.wrong).map(function(id){return {sceneId:id,count:g.wrong[id]};}).sort(function(a,b){return b.count-a.count;});
      return {topic:g.topic,title:g.title,attempts:g.attempts.length,recentCount:recent.length,score:pct,
        averageDecisionSeconds:avg,status:pct<60?"priority":pct<80?"practice":"steady",
        currentLevel:level,recommendedLevel:next,errors:errors};
    }).sort(function(a,b){return a.score-b.score||b.attempts-a.attempts;});
  }
  function recommendations(){return summarize().filter(function(x){return x.score<80;}).slice(0,5);}
  function teacherSummary(){
    var rows=summarize(); if(!rows.length)return "Пока недостаточно данных для рекомендаций.";
    var lines=["Индивидуальная учебная сводка","Попыток: "+attempts.length,""];
    rows.forEach(function(x){
      lines.push(x.title+": "+x.score+"% по последним "+x.recentCount+" попыткам; всего попыток: "+x.attempts+
        ". Рекомендуемая сложность: "+(["","базовый","средний","сложный"][x.recommendedLevel])+".");
      if(x.averageDecisionSeconds!==null)lines.push("  Среднее время решения: "+x.averageDecisionSeconds+" с (описательная статистика, не норматив).");
      if(x.errors.length)lines.push("  Повторить узлы сценариев: "+x.errors.slice(0,3).map(function(e){return e.sceneId;}).join(", ")+".");
    });
    lines.push("","Учебная аналитика не является оценкой клинической компетентности.");
    return lines.join("\n");
  }
  function esc(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
  function levelName(v){return ["","Базовый","Средний","Сложный"][v]||"Базовый";}
  function render(){
    if(!root)return;
    if(fault || (window.PP_PROGRESS&&window.PP_PROGRESS.get&&window.PP_PROGRESS.get().storageBlocked)){root.innerHTML='<section class="pp-card adaptive-card"><h2>Адаптивное обучение</h2><p role="status">'+esc(faultText())+'</p><button class="btn secondary" type="button" data-adaptive-action="recovery">Скачать локальную копию учебных записей</button></section>';return;}
    if(!consented()){
      root.innerHTML='<section class="pp-card adaptive-card"><h2>Адаптивное обучение</h2><p>Чтобы анализировать повторные попытки, слабые темы и время решений, включите сохранение в разделе «Мой прогресс». Данные останутся в этом браузере.</p><a class="btn secondary" href="progress.html">Настроить сохранение прогресса</a></section>';
      return;
    }
    var rows=summarize();
    if(!rows.length){
      root.innerHTML='<section class="pp-card adaptive-card"><h2>Адаптивное обучение</h2><p>После тестов и учебных ситуаций здесь появятся слабые темы, рекомендуемая сложность, повторение ошибок и личная динамика.</p><p class="pp-hint">Записи хранятся только на устройстве и только при включённом сохранении прогресса.</p></section>';
      return;
    }
    var table=rows.map(function(x){
      var status=x.status==="priority"?"Нужен приоритетный повтор":x.status==="practice"?"Рекомендуется практика":"Уверенный результат";
      return '<tr><th scope="row">'+esc(x.title)+'</th><td>'+x.score+'%</td><td>'+x.attempts+'</td><td>'+
        (x.averageDecisionSeconds===null?"—":x.averageDecisionSeconds+" с")+'</td><td>'+levelName(x.recommendedLevel)+'</td><td>'+status+'</td></tr>';
    }).join("");
    var route=recommendations().map(function(x){
      var scenarioHref="scenarios.html?topic="+encodeURIComponent(x.topic)+"&level="+x.recommendedLevel;
      var errors=x.errors.length?" Повторите узлы: "+x.errors.slice(0,3).map(function(e){return e.sceneId;}).join(", ")+".":"";
      return '<li><strong>'+esc(x.title)+' — '+x.score+'%.</strong> '+
        (x.status==="priority"?"Начните с базовых материалов и простых ситуаций.":"Повторите тему и решите ещё несколько ситуаций.")+
        " Рекомендуемая сложность: "+levelName(x.recommendedLevel)+"."+esc(errors)+
        ' <a href="'+scenarioHref+'">Открыть ситуации по теме</a></li>';
    }).join("");
    var errorRows=rows.filter(function(x){return x.errors.length;}).map(function(x){
      return '<li><strong>'+esc(x.title)+":</strong> "+x.errors.slice(0,4).map(function(e){return esc(e.sceneId)+" ("+e.count+")";}).join(", ")+"</li>";
    }).join("");
    root.innerHTML='<section class="pp-card adaptive-card"><div class="adaptive-head"><div><span class="pp-kicker">Персональная аналитика</span><h2>Адаптивное обучение</h2></div><span class="pp-badge ok">'+attempts.length+' попыток</span></div>'+
      '<p>Оценка темы рассчитана по последним пяти попыткам. Сложность повышается или снижается в рекомендациях только после двух попыток; решение о следующем задании остаётся за учащимся.</p>'+
      '<div class="pp-table-wrap" role="region" tabindex="0" aria-label="Результаты по темам"><table class="pp-table adaptive-table"><thead><tr><th>Тема</th><th>Результат</th><th>Попытки</th><th>Среднее время решения</th><th>Следующая сложность</th><th>Вывод</th></tr></thead><tbody>'+table+'</tbody></table></div>'+
      (route?'<h3>Персональный учебный маршрут</h3><ol class="adaptive-route">'+route+'</ol>':'<p>По текущим результатам нет тем ниже 80%. Продолжайте практику и проверяйте динамику.</p>')+
      (errorRows?'<h3>Ошибки для повторения</h3><ul>'+errorRows+'</ul>':'')+
      '<div class="adaptive-actions"><button type="button" class="btn secondary" data-adaptive-action="copy">Скопировать рекомендации преподавателю</button><button type="button" class="btn secondary" data-adaptive-action="json">Экспортировать отчёт JSON</button><button type="button" class="btn ghost" data-adaptive-action="print">Печать сводки</button></div>'+
      '<p class="pp-hint">Время показано как личная статистика. Оно не является нормативом или критерием медицинской правильности. Отчёт не содержит имени, кода учащегося или других идентификаторов.</p></section>';
  }
  function download(name,content,type){
    var blob=new Blob([content],{type:type}),url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }
  function exportReport(){
    if(!load()){render();return;}
    var report={version:1,generatedAt:new Date().toISOString(),disclaimer:"Учебная аналитика, не оценка клинической компетентности.",summary:summarize(),attempts:snapshot()};
    download("first-aid-learning-report.json",JSON.stringify(report,null,2),"application/json;charset=utf-8");
  }
  function copyReport(){
    if(!load()){render();return;}
    var value=teacherSummary();
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(value).then(function(){alert("Рекомендации скопированы.");}).catch(function(){alert("Не удалось скопировать. Используйте экспорт отчёта.");});
      return;
    }
    var field=document.createElement("textarea");field.value=value;document.body.appendChild(field);field.select();
    try{document.execCommand("copy");alert("Рекомендации скопированы.");}catch(e){alert("Не удалось скопировать. Используйте экспорт отчёта.");}
    field.remove();
  }
  function onRootClick(e){
    var button=e.target&&e.target.closest?e.target.closest("[data-adaptive-action]"):null;if(!button)return;
    var action=button.getAttribute("data-adaptive-action");
    if(action==="json")exportReport();else if(action==="copy")copyReport();else if(action==="print"&&consented()&&!fault)window.print();else if(action==="recovery"){try{download("first-aid-adaptive-recovery.json",JSON.stringify({kind:"pp-adaptive-recovery",version:1,raw:localStorage.getItem(KEY)},null,2),"application/json;charset=utf-8");}catch(e){alert(faultText());}}
  }
  document.addEventListener("pp:scenario-complete",onScenario);
  document.addEventListener("pp:test-complete",onTest);
  document.addEventListener("pp:progress-reset",function(){attempts=[];storedRaw=null;fault=false;render();});
  document.addEventListener("pp:progress-update",function(){load();render();});
  if(window.addEventListener)window.addEventListener("storage",function(e){if(e.key===KEY||e.key==="pp-progress-consent"||e.key===null){load();render();}});
  if(root)root.addEventListener("click",onRootClick);
  load();
  window.PP_ADAPTIVE={snapshot:snapshot,summary:summarize,recommendations:recommendations,teacherSummary:teacherSummary,render:render};
  render();
})();