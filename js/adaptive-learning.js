/* Адаптивное обучение: локальная аналитика попыток и персональные рекомендации. */
(function () {
  "use strict";
  var KEY = "pp-adaptive-learning-v1", CONSENT = "pp-progress-consent", GENERATION = "pp-progress-generation-v1", MAX_ATTEMPTS = 120, DAY = 86400000;
  var TOPICS = {
    pravo:"Право и обязанности", safety:"Безопасность на месте", call:"Вызов скорой и передача", general:"Ситуации и комплексные задачи",
    bleed:"Кровотечения", cpr:"Реанимация и АНД", choke:"Удушье и инородное тело",
    trauma:"Травмы", burn:"Ожоги, холод и перегрев", poison:"Отравления и укусы", water:"Утопление и острые состояния"
  };
  var TOPIC_LABELS = {
    pravo:["Legal duties","法律与职责"], safety:["Scene safety","现场安全"], call:["Emergency call and handover","呼救与交接"], general:["Comprehensive practice","综合练习"],
    bleed:["Bleeding","出血"], cpr:["CPR and AED","心肺复苏与 AED"], choke:["Choking and foreign body","气道异物"],
    trauma:["Injuries","创伤"], burn:["Burns, cold and overheating","烧伤、低温和过热"], poison:["Poisoning and bites","中毒与咬伤"], water:["Drowning and acute conditions","溺水与急症"]
  };
  var QUESTION_TOPICS = ["","pravo","safety","bleed","cpr","cpr","cpr","choke","burn","burn","poison","trauma","water","general","call","water","general"];
  function lang(){return window.PP && window.PP.getLang ? window.PP.getLang() : "ru";}
  function tr(ru,en,zh){var current=lang();return current==="en"?en:current==="zh"?zh:ru;}
  function topicTitle(topic){var labels=TOPIC_LABELS[topic];return tr(TOPICS[topic],labels[0],labels[1]);}
  var TEST_TOPICS = {
    "test-01-obiazannosti.json":"pravo", "test-02-algoritm.json":"safety",
    "test-03-slr-and.json":"cpr", "test-04-krovotecheniya.json":"bleed", "test-05-situacii.json":"general"
  };
  ["pravo","safety","bleed","cpr","cpr","cpr","choke","burn","burn","poison","trauma","water","general","call","water","general"].forEach(function (topic,i) {
    var suffix = String(i+1).padStart(2,"0") + ".json";
    TEST_TOPICS["topic-" + suffix] = TEST_TOPICS["builder-" + suffix] = topic;
  });
  TEST_TOPICS["mixed.json"] = TEST_TOPICS["course.json"] = "general";
  var attempts = [], storageProblem = false, deletionProblem = false, root = document.getElementById("pp-adaptive-root");
  function consented() {
    // PP_PROGRESS is an in-memory flag: read the durable consent as well to
    // respect an opt-out performed in a different tab.
    try {return localStorage.getItem(CONSENT)==="1" && !!(window.PP_PROGRESS && typeof window.PP_PROGRESS.enabled==="function" && window.PP_PROGRESS.enabled());}
    catch(e){return false;}
  }
  function generation(){return localStorage.getItem(GENERATION);}
  function safeSet(raw) { try { localStorage.setItem(KEY,raw); return true; } catch (e) { return false; } }
  function removeExact(raw){
    try{
      // Do not erase a fresh journal from a concurrently updated tab.
      if(raw!==null&&localStorage.getItem(KEY)===raw){
        localStorage.removeItem(KEY);
        if(localStorage.getItem(KEY)===raw)throw Error("Adaptive journal removal failed");
      }
      deletionProblem=false;
      return true;
    }catch(e){deletionProblem=true;return false;}
  }
  function discardOld(reset){
    try{
      var raw=localStorage.getItem(KEY);
      if(raw===null){deletionProblem=false;return;}
      if(consented()){
        if(!reset)return;
        var epoch=generation();
        if(epoch!==null){
          // Reset in this tab must not delete a result already saved in
          // the new generation by another tab.
          try{if(JSON.parse(raw).generation===epoch){deletionProblem=false;return;}}catch(e){}
        }
      }
      removeExact(raw);
    }catch(e){deletionProblem=true;}
  }
  function integer(v,min,max) { return typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max; }
  function clean(v,max) { return typeof v === "string" ? v.replace(/[\u0000-\u001f]/g," ").trim().slice(0,max) : ""; }
  function validId(id) { return /^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(id); }
  function breakdown(raw,total,correct){
    if(raw===undefined)return [];
    if(!Array.isArray(raw)||!raw.length||raw.length>16)return null;
    var ids=new Set(), all=0,right=0,result=[];
    for(var i=0;i<raw.length;i++){
      var item=raw[i];
      if(!item||typeof item!=="object"||!integer(item.id,1,16)||ids.has(item.id)||
        !integer(item.total,1,total)||!integer(item.correct,0,item.total))return null;
      ids.add(item.id);all+=item.total;right+=item.correct;
      result.push({id:item.id,correct:item.correct,total:item.total});
    }
    if(all!==total||right!==correct)return null;
    return result.sort(function(a,b){return a.id-b.id;});
  }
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
    var details=kind==="test"?breakdown(item.topicResults,total,correct):[];
    if(details===null)return null;
    var result={kind:kind,id:id,title:clean(item.title,180)||id,topic:topic,
      level:kind==="scenario"&&integer(item.level,1,3)?item.level:0,
      correct:correct,total:total,elapsedSeconds:elapsed,at:at,decisions:decisions};
    if(details.length)result.topicResults=details;
    return result;
  }
  function load() {
    attempts=[];storageProblem=false;
    if (!consented()) {
      // An off-consent tab must not present previous records. Confirm that
      // the old journal was removed when durable consent has been revoked.
      try{if(localStorage.getItem(CONSENT)!=="1")discardOld(false);}catch(e){}
      return false;
    }
    try {
      var raw=localStorage.getItem(KEY);
      if(raw===null){deletionProblem=false;return true;}
      var parsed=JSON.parse(raw);
      if (!parsed || parsed.version!==1 || !Array.isArray(parsed.attempts) || parsed.attempts.length>MAX_ATTEMPTS) throw Error("Invalid adaptive history");
      // An explicit progress reset/opt-in advances the shared generation.
      // A v1 journal without a generation is accepted only on legacy consent.
      var savedGeneration=Object.hasOwn(parsed,"generation")?parsed.generation:null;
      if(savedGeneration!==null&&typeof savedGeneration!=="string")throw Error("Invalid adaptive generation");
      if(savedGeneration!==generation()){removeExact(raw);return true;}
      deletionProblem=false;
      var loaded=parsed.attempts.map(normalize);
      // Never silently overwrite malformed history with a partial journal.
      if(loaded.some(function(x){return !x;}))throw Error("Invalid adaptive attempt");
      var seen=new Set();
      loaded.forEach(function(a){var id=a.kind+"|"+a.id+"|"+a.at;if(seen.has(id))throw Error("Duplicate adaptive attempt");seen.add(id);});
      attempts=loaded.sort(function(a,b){return a.at-b.at;});
      return true;
    } catch(e) { attempts=[];storageProblem=true;return false; }
  }
  function add(raw) {
    if (!consented()) return;
    var item=normalize(raw); if (!item) return;
    var epoch;try{epoch=generation();}catch(e){storageProblem=true;render();return;}
    function commit(){
      if(!consented()||!load()){render();return;}
      if(attempts.some(function(old){return old.kind===item.kind&&old.id===item.id&&old.at===item.at;})){render();return;}
      var next=attempts.concat(item).sort(function(a,b){return a.at-b.at;}).slice(-MAX_ATTEMPTS);
      try{
        if(!consented()||generation()!==epoch){load();render();return;}
        var written=JSON.stringify({version:1,generation:epoch,attempts:next});
        if(!safeSet(written)){storageProblem=true;render();return;}
        // Consent/reset can change while a different tab is writing. Delete
        // only this exact obsolete value, never the new tab's generation.
        if(!consented()||generation()!==epoch){
          removeExact(written);load();render();return;
        }
      }catch(e){storageProblem=true;render();return;}
      attempts=next;render();
    }
    // Share the progress/consent lock; the callback rechecks the generation.
    // Older browsers use the prior synchronous, best-effort fallback.
    if(window.PP_PROGRESS&&typeof window.PP_PROGRESS.journalLock==="function")
      window.PP_PROGRESS.journalLock(commit,function(){storageProblem=true;render();});
    else commit();
  }
  function onScenario(e) {
    var d=e&&e.detail; if(!d)return;
    // Classroom/learner assignments have their own history; do not include
    // assigned results from a shared device in an independent-study plan.
    if(window.location && new URLSearchParams(window.location.search).has("learnerAssignment"))return;
    add({kind:"scenario",id:d.id,title:d.title,topic:d.topic,level:d.level,correct:d.correct,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now(),decisions:d.decisions});
  }
  function onTest(e) {
    var d=e&&e.detail; if(!d)return;
    add({kind:"test",id:d.file,title:d.title,topic:TEST_TOPICS[d.file],correct:d.score,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now(),topicResults:d.topicResults});
  }
  function snapshot() {
    if(!consented())return [];
    return attempts.map(function(a){var copy=Object.assign({},a,{decisions:a.decisions.map(function(d){return Object.assign({},d);})});if(a.topicResults)copy.topicResults=a.topicResults.map(function(d){return Object.assign({},d);});return copy;});
  }
  function summarize() {
    if(!consented())return [];
    var groups=Object.create(null);
    function record(topic,a){
      var g=groups[topic]||(groups[topic]={topic:topic,title:topicTitle(topic),attempts:[],wrong:Object.create(null),times:[],levels:[]});
      g.attempts.push(a); if(a.level)g.levels.push(a.level);
      a.decisions.forEach(function(d){if(!d.correct)g.wrong[d.sceneId]=(g.wrong[d.sceneId]||0)+1;g.times.push(d.elapsedSeconds);});
    }
    attempts.forEach(function(a){
      if(a.kind==="test"&&a.topicResults){
        var byTopic=Object.create(null);
        a.topicResults.forEach(function(d){
          var topic=QUESTION_TOPICS[d.id], part=byTopic[topic]||(byTopic[topic]={correct:0,total:0,at:a.at,level:0,decisions:[]});
          part.correct+=d.correct;part.total+=d.total;
        });
        Object.keys(byTopic).forEach(function(topic){record(topic,byTopic[topic]);});
      }else record(a.topic,a);
    });
    return Object.keys(groups).map(function(key){
      var g=groups[key], recent=g.attempts.slice(-5), last=recent[recent.length-1];
      var pct=Math.round(recent.reduce(function(sum,a){return sum+a.correct/a.total*100;},0)/recent.length);
      var avg=g.times.length?Math.round(g.times.reduce(function(s,v){return s+v;},0)/g.times.length):null;
      var level=g.levels.length?g.levels[g.levels.length-1]:1, next=level;
      // Difficulty reacts to actual scenario outcomes at the current level,
      // not a topic quiz score. Quiz-only histories stay at the basic level.
      var levelAttempts=g.attempts.filter(function(a){return a.level===level;}).slice(-2);
      if(levelAttempts.length===2){
        var lpct=levelAttempts.reduce(function(sum,a){return sum+a.correct/a.total*100;},0)/2;
        if(lpct>=85)next=Math.min(3,level+1);
        else if(lpct<60)next=Math.max(1,level-1);
      }
      var errors=Object.keys(g.wrong).map(function(id){return {sceneId:id,count:g.wrong[id]};}).sort(function(a,b){return b.count-a.count||a.sceneId.localeCompare(b.sceneId);});
      var lastScore=Math.round(last.correct/last.total*100), dueAt=last.at+(lastScore<80?1:lastScore<100?3:7)*DAY;
      return {topic:g.topic,title:g.title,attempts:g.attempts.length,recentCount:recent.length,score:pct,
        averageDecisionSeconds:avg,status:pct<60?"priority":pct<80?"practice":"steady",
        currentLevel:level,recommendedLevel:next,errors:errors,lastAt:last.at,lastScore:lastScore,dueAt:dueAt,
        scenarioCount:g.levels.length,answers:recent.reduce(function(sum,a){return sum+a.total;},0)};
    }).sort(function(a,b){return a.score-b.score||b.attempts-a.attempts||a.topic.localeCompare(b.topic);});
  }
  function recommendations(){return summarize().filter(function(x){return x.score<80;}).slice(0,5);}
  function routeHref(topic,level){
    return "scenarios.html?"+(topic==="general"?"":"topic="+encodeURIComponent(topic)+"&")+"level="+level;
  }
  function plan(now){
    now=integer(now,1,Date.now()+365*DAY)?now:Date.now();
    var rows=summarize(), known=new Set(rows.map(function(x){return x.topic;}));
    var due=rows.filter(function(x){return x.dueAt<=now||x.status==="priority";}).sort(function(a,b){
      return Number(b.status==="priority")-Number(a.status==="priority")||a.dueAt-b.dueAt||a.score-b.score;
    });
    var later=rows.filter(function(x){return !due.includes(x);}).sort(function(a,b){return a.dueAt-b.dueAt||a.score-b.score;});
    var unmeasured=Object.keys(TOPICS).filter(function(t){return t!=="general"&&!known.has(t);}).map(function(t){return {topic:t,title:topicTitle(t),href:routeHref(t,1)};});
    return {due:due,later:later,unmeasured:unmeasured};
  }
  function teacherSummary(){
    var rows=summarize(); if(!rows.length)return tr("Пока недостаточно данных для рекомендаций.","No data for recommendations yet.","暂无足够的建议数据。");
    var lines=[tr("Индивидуальная учебная сводка","Individual learning summary","个人学习摘要"),tr("Попыток: ","Attempts: ","尝试次数：")+attempts.length,""];
    rows.forEach(function(x){
      lines.push(x.title+": "+x.score+tr("% по последним ","% over the last ","% 最近 ")+x.recentCount+tr(" попыткам; всего попыток: "," attempts; total: "," 次；累计：")+x.attempts+
        tr(". Рекомендуемая сложность: ",". Recommended level: ","。建议难度：")+levelName(x.recommendedLevel)+".");
      if(x.averageDecisionSeconds!==null)lines.push("  "+tr("Среднее время решения: ","Mean decision time: ","平均决策时间：")+x.averageDecisionSeconds+tr(" с (описательная статистика, не норматив)."," s (descriptive, not a standard)."," 秒（描述性统计，并非标准）。"));
      if(x.errors.length)lines.push("  "+tr("Повторить узлы сценариев: ","Review scenario nodes: ","复习情景节点：")+x.errors.slice(0,3).map(function(e){return e.sceneId;}).join(", ")+".");
    });
    lines.push("",tr("Учебная аналитика не является оценкой клинической компетентности.","Learning analytics is not an assessment of clinical competence.","学习分析不代表临床能力评估。"));
    return lines.join("\n");
  }
  function esc(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
  function levelName(v){return ["",tr("Базовый","Basic","基础"),tr("Средний","Intermediate","中级"),tr("Сложный","Advanced","高级")][v]||tr("Базовый","Basic","基础");}
  function render(){
    if(!root)return;
    var heading=tr("Персональный тренер","Personal trainer","个性化教练");
    if(deletionProblem){
      root.innerHTML='<section class="pp-card adaptive-card"><h2>'+heading+'</h2><p role="status">'+tr("Не удалось подтвердить удаление личного учебного журнала. Проверьте разрешения хранилища и снова выполните отключение сохранения или сброс прогресса.","Could not confirm deletion of your learning journal. Check browser storage permissions, then turn saving off or reset progress again.","无法确认个人学习记录已删除。请检查浏览器存储权限，然后再次关闭保存或重置进度。")+'</p></section>';
      return;
    }
    if(!consented()){
      root.innerHTML='<section class="pp-card adaptive-card"><h2>'+heading+'</h2><p>'+tr("Чтобы составить личный план, включите сохранение прогресса выше. Данные останутся в этом браузере.","Enable progress saving above to create your personal plan. Data stays in this browser.","请在上方启用进度保存以生成个人计划。数据仅保存在此浏览器。")+'</p></section>';
      return;
    }
    if(storageProblem){
      root.innerHTML='<section class="pp-card adaptive-card"><h2>'+heading+'</h2><p role="status">'+tr("Не удалось прочитать или записать журнал. Сохранённые записи не заменены. Проверьте настройки хранения; если журнал повреждён, подтвердите общий сброс прогресса.","Unable to read or write the history. Saved entries were not replaced. Check storage settings; if the history is damaged, use the confirmed progress reset.","无法读取或写入记录。已保存的记录未被覆盖。请检查存储设置；如记录损坏，请确认后重置进度。")+'</p><button type="button" class="btn secondary" data-adaptive-action="reload">'+tr("Проверить ещё раз","Try again","重试")+'</button></section>';
      return;
    }
    var rows=summarize(), schedule=plan();
    function action(x){
      return '<a href="'+routeHref(x.topic,x.recommendedLevel||1)+'">'+
        (x.topic==="general"?tr("Открыть практику всех тем","Open all-topic practice","打开综合练习"):tr("Открыть ситуации по теме","Practice this topic","练习本主题"))+'</a>';
    }
    function entry(x,when){
      var evidence=x.recentCount<2?tr("Предварительная оценка: одна попытка.","Preliminary estimate: one attempt.","初步评估：仅一次练习。"):"";
      return '<li><strong>'+esc(x.title)+' — '+x.score+'%</strong> <span class="adaptive-tag">'+when+'</span><p>'+
        tr("Сложность: ","Level: ","难度：")+levelName(x.recommendedLevel)+'. '+evidence+' '+action(x)+'</p></li>';
    }
    var next=rows.length?schedule.due.slice(0,5).map(function(x){return entry(x,tr("На сегодня","Today","今天"));}).join(""):"";
    var upcoming=schedule.later.slice(0,5).map(function(x){
      var days=Math.max(1,Math.ceil((x.dueAt-Date.now())/DAY));
      return entry(x,tr("Через ","In ","还需 ")+days+tr(" дн."," day(s)"," 天"));
    }).join("");
    var unmeasured=schedule.unmeasured.map(function(x){return '<li><a href="'+x.href+'">'+esc(x.title)+'</a></li>';}).join("");
    var table=rows.map(function(x){
      var status=x.status==="priority"?tr("Приоритетный повтор","Priority review","优先复习"):x.status==="practice"?tr("Доп. практика","More practice","增加练习"):tr("Устойчивый результат","Steady result","稳定结果");
      return '<tr><th scope="row">'+esc(x.title)+'</th><td>'+x.score+'%'+(x.recentCount<2?' *':'')+'</td><td>'+x.attempts+'</td><td>'+
        (x.averageDecisionSeconds===null?"—":x.averageDecisionSeconds+tr(" с"," s"," 秒"))+'</td><td>'+levelName(x.recommendedLevel)+'</td><td>'+status+'</td></tr>';
    }).join("");
    var errorRows=rows.filter(function(x){return x.errors.length;}).map(function(x){
      return '<li><strong>'+esc(x.title)+":</strong> "+x.errors.slice(0,4).map(function(e){return esc(e.sceneId)+" ("+e.count+")";}).join(", ")+"</li>";
    }).join("");
    root.innerHTML='<section class="pp-card adaptive-card"><div class="adaptive-head"><div><span class="pp-kicker">'+tr("Личное обучение","Personal learning","个人学习")+'</span><h2>'+heading+'</h2></div><span class="pp-badge ok">'+attempts.length+tr(" попыток"," attempts"," 次尝试")+'</span></div>'+
      '<p>'+tr("План опирается на последние пять попыток по каждой теме. Одна попытка — предварительный результат (*). Сложность меняется только после двух ситуаций одного уровня.","The plan uses up to five recent attempts per topic. One attempt is preliminary (*). Level changes require two scenarios at the same level.","计划基于每个主题最近五次以内的练习。一次练习为初步结果（*）。同一难度完成两次情景练习后才调整难度。")+'</p>'+
      '<h3>'+tr("На сегодня","Today","今日练习")+'</h3>'+
      (next?'<ol class="adaptive-route">'+next+'</ol>':'<p>'+tr("Нет обязательных повторов. Выберите новую тему или начните диагностику.","No reviews due. Choose a new topic or start an assessment.","暂无到期复习。请选择新主题或开始测评。")+'</p><a class="btn secondary" href="tests.html?set=2">'+tr("Диагностика по алгоритму","Algorithm assessment","流程测评")+'</a>')+
      (upcoming?'<h3>'+tr("Следующие повторы","Upcoming reviews","后续复习")+'</h3><ol class="adaptive-route">'+upcoming+'</ol>':'')+
      (unmeasured?'<details class="adaptive-unmeasured"><summary>'+tr("Темы без данных: ","Topics without data: ","尚无数据的主题：")+schedule.unmeasured.length+'</summary><p>'+tr("Отсутствие попыток не означает слабый навык. Выберите базовую ситуацию для диагностики.","No attempts does not imply low skill. Choose a basic scenario for assessment.","没有练习记录不代表能力不足。请选择基础情景进行测评。")+'</p><ul>'+unmeasured+'</ul></details>':'')+
      (table?'<h3>'+tr("Динамика по темам","Topic results","主题成绩")+'</h3><div class="pp-table-wrap" role="region" tabindex="0" aria-label="'+tr("Результаты по темам","Topic results","主题成绩")+'"><table class="pp-table adaptive-table"><thead><tr><th>'+tr("Тема","Topic","主题")+'</th><th>'+tr("Результат","Score","成绩")+'</th><th>'+tr("Попытки","Attempts","尝试次数")+'</th><th>'+tr("Среднее время решения","Mean decision time","平均决策时间")+'</th><th>'+tr("Следующая сложность","Next level","下次难度")+'</th><th>'+tr("Вывод","Status","状态")+'</th></tr></thead><tbody>'+table+'</tbody></table></div>':'')+
      (errorRows?'<h3>'+tr("Ошибки для повторения","Mistakes to review","待复习错题")+'</h3><ul>'+errorRows+'</ul>':'')+
      (rows.length?'<div class="adaptive-actions"><button type="button" class="btn secondary" data-adaptive-action="copy">'+tr("Скопировать рекомендации преподавателю","Copy recommendations for instructor","复制教师建议")+'</button><button type="button" class="btn secondary" data-adaptive-action="json">'+tr("Экспортировать отчёт JSON","Export JSON report","导出 JSON 报告")+'</button><button type="button" class="btn ghost" data-adaptive-action="print">'+tr("Печать сводки","Print summary","打印摘要")+'</button></div>':'')+
      '<p class="pp-hint">'+tr("Учебная аналитика, не оценка медицинской компетентности. Записи только в этом браузере; отчёт создаётся вручную и содержит результаты и даты попыток.","Learning analytics, not a clinical competence assessment. Browser-only data; reports are created manually and contain scores and attempt dates.","这是学习分析，不是医学能力评估。数据仅在本浏览器；报告由用户手动生成，包含成绩与练习日期。")+'</p></section>';
  }
  function download(name,content,type){
    var blob=new Blob([content],{type:type}),url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }
  function exportReport(){
    var report={version:1,generatedAt:new Date().toISOString(),disclaimer:tr("Учебная аналитика, не оценка клинической компетентности.","Learning analytics, not a clinical competence assessment.","学习分析不代表临床能力评估。"),summary:summarize(),attempts:snapshot().map(function(a){delete a.title;return a;})};
    download("first-aid-learning-report.json",JSON.stringify(report,null,2),"application/json;charset=utf-8");
  }
  function copyReport(){
    var value=teacherSummary();
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(value).then(function(){alert(tr("Рекомендации скопированы.","Recommendations copied.","建议已复制。"));}).catch(function(){alert(tr("Не удалось скопировать. Используйте экспорт отчёта.","Could not copy. Use report export.","无法复制，请导出报告。"));});
      return;
    }
    var field=document.createElement("textarea");field.value=value;document.body.appendChild(field);field.select();
    try{document.execCommand("copy");alert(tr("Рекомендации скопированы.","Recommendations copied.","建议已复制。"));}catch(e){alert(tr("Не удалось скопировать. Используйте экспорт отчёта.","Could not copy. Use report export.","无法复制，请导出报告。"));}
    field.remove();
  }
  function onRootClick(e){
    var button=e.target&&e.target.closest?e.target.closest("[data-adaptive-action]"):null;if(!button)return;
    var action=button.getAttribute("data-adaptive-action");
    if(action==="reload"){load();render();return;}
    if(!consented()||storageProblem||deletionProblem)return;
    if(action==="json")exportReport();else if(action==="copy")copyReport();else if(action==="print")window.print();
  }
  document.addEventListener("pp:scenario-complete",onScenario);
  document.addEventListener("pp:test-complete",onTest);
  document.addEventListener("pp:progress-reset",function(){attempts=[];discardOld(true);render();});
  document.addEventListener("pp:progress-update",function(){
    if(!consented()){attempts=[];discardOld(false);}else load();
    render();
  });
  if(typeof window.addEventListener==="function"){
    window.addEventListener("storage",function(e){if(e.key===KEY||e.key===CONSENT||e.key===GENERATION||e.key===null){load();render();}});
    window.addEventListener("pageshow",function(e){if(e.persisted){load();render();}});
  }
  if(root)root.addEventListener("click",onRootClick);
  load();
  window.PP_ADAPTIVE={snapshot:snapshot,summary:summarize,recommendations:recommendations,plan:plan,teacherSummary:teacherSummary,render:render};
  render();
})();