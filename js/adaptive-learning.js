/* Адаптивное обучение: локальная аналитика попыток и персональные рекомендации. */
(function () {
  "use strict";
  var KEY = "pp-adaptive-learning-v1", CONSENT = "pp-progress-consent", GENERATION = "pp-progress-generation-v1", MAX_ATTEMPTS = 120, DAY = 86400000, MAX_TIMESTAMP=253402300799999-7*86400000;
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
  var attempts = [], experimentalPolicy=false, loadedEpoch=null, eventDetails=new WeakSet(), nextSequence=0, storageProblem = false, deletionProblem = false, root = document.getElementById("pp-adaptive-root");
  var backupRoot=document.getElementById("pp-adaptive-backup-root");
  if(backupRoot===root)backupRoot=null;
  var BACKUP_LIMIT=256*1024, backupPreview=null, backupRead=0, backupBusy=false, backupMessage="", backupLang="", backupUncertain=false;
  function consentUnconfirmed(){
    try{localStorage.getItem(CONSENT);return !!(window.PP_PROGRESS&&typeof window.PP_PROGRESS.consentUnknown==="function"&&window.PP_PROGRESS.consentUnknown());}
    catch(e){return true;}
  }
  function consented() {
    // PP_PROGRESS is an in-memory flag: read the durable consent as well to
    // respect an opt-out performed in a different tab.
    try {return !consentUnconfirmed() && localStorage.getItem(CONSENT)==="1" && !!(window.PP_PROGRESS && typeof window.PP_PROGRESS.enabled==="function" && window.PP_PROGRESS.enabled());}
    catch(e){return false;}
  }
  function generation(){return localStorage.getItem(GENERATION);}
  function safeSet(raw) { try { localStorage.setItem(KEY,raw); return true; } catch (e) { return false; } }
  function notifyProblem(){if(!root&&window.PP_PROGRESS&&typeof window.PP_PROGRESS.storageWarning==="function")window.PP_PROGRESS.storageWarning();}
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
      // An unreadable consent flag is not proof of revocation. Only a
      // durable off flag or a confirmed generation reset permits deletion.
      if(localStorage.getItem(CONSENT)==="1"){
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
  // Distinct real completions may share a millisecond and scenario ID across
  // tabs. A random ID per event disambiguates; it is not a user identifier
  // and is not exported. Legacy journal entries keep their original key.
  function freshAttemptId(){
    if(window.crypto&&typeof window.crypto.randomUUID==="function")return window.crypto.randomUUID();
    return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+(++nextSequence).toString(36);
  }
  function attemptKey(a){return a.attemptId?"new:"+a.attemptId:"legacy:"+a.kind+"|"+a.id+"|"+a.at;}
  function once(detail){
    if(!detail||typeof detail!=="object"||eventDetails.has(detail))return false;
    eventDetails.add(detail);return true;
  }
  function normalize(item,persisted) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    var kind=item.kind, id=clean(item.id,100), topic=clean(item.topic,24), total=item.total, correct=item.correct, at=item.at, elapsed=item.elapsedSeconds;
    if (kind!=="scenario" && kind!=="test") return null;
    if (kind==="scenario" && !validId(id)) return null;
    if (kind==="test" && !Object.prototype.hasOwnProperty.call(TEST_TOPICS,id)) return null;
    if (!Object.prototype.hasOwnProperty.call(TOPICS,topic) || !integer(total,1,1000) || !integer(correct,0,total) ||
        !integer(at,1,persisted?MAX_TIMESTAMP:Math.min(MAX_TIMESTAMP,Date.now())) || !integer(elapsed,0,86400)) return null;
    if (kind==="test" && topic!==TEST_TOPICS[id]) return null;
    var decisions=[];
    // Legacy records may omit decision details. If a persisted record does
    // contain them, however, silently dropping malformed rows would erase
    // evidence and could hide a mistake on the next ordinary save.
    if(persisted&&item.decisions!==undefined&&(!Array.isArray(item.decisions)||item.decisions.length>20||
      (kind==="test"&&item.decisions.length!==0)))return null;
    if (kind==="scenario" && Array.isArray(item.decisions)) {
      for(var j=0;j<Math.min(20,item.decisions.length);j++){
        var d=item.decisions[j], sceneId=d&&typeof d==="object"?(persisted?d.sceneId:clean(d.sceneId,48)):"";
        if(d&&typeof d==="object"&&typeof d.correct==="boolean"&&typeof sceneId==="string"&&
          /^[a-z0-9_-]{1,48}$/i.test(sceneId)&&integer(d.elapsedSeconds,0,86400)){
          decisions.push({sceneId:sceneId,correct:d.correct,elapsedSeconds:d.elapsedSeconds});
        }else if(persisted)return null;
      }
    }
    var details=kind==="test"?breakdown(item.topicResults,total,correct):[];
    if(details===null)return null;
    var result={kind:kind,id:id,title:clean(item.title,180)||id,topic:topic,
      level:kind==="scenario"&&integer(item.level,1,3)?item.level:0,
      correct:correct,total:total,elapsedSeconds:elapsed,at:at,decisions:decisions};
    if(item.attemptId!==undefined){
      if(typeof item.attemptId!=="string"||! /^[a-zA-Z0-9_-]{1,100}$/.test(item.attemptId))return null;
      result.attemptId=item.attemptId;
    }
    if(details.length)result.topicResults=details;
    // Optional neutral provenance: only recorded activation of the scenario
    // reference link. Omitted means unknown/untracked, never "no assistance".
    if(item.referenceOpened!==undefined){
      if(kind!=="scenario"||typeof item.referenceOpened!=="boolean")return null;
      result.referenceOpened=item.referenceOpened;
    }
    if(kind==="test"&&typeof item.mix==="string"&&/^[1-9a-f][0-9a-f]{0,3}-[0-3]-[1-9]\d{0,2}-[01]$/.test(item.mix))result.mix=item.mix;
    return result;
  }
  function load(readOnly) {
    var priorEpoch=loadedEpoch;
    attempts=[];loadedEpoch=null;storageProblem=false;
    if (!consented()) {
      // An off-consent tab must not present previous records. Confirm that
      // the old journal was removed when durable consent has been revoked.
      try{if(localStorage.getItem(CONSENT)!=="1"){if(readOnly)deletionProblem=localStorage.getItem(KEY)!==null;else discardOld(false);}}catch(e){}
      return false;
    }
    try {
      loadedEpoch=generation();
      if(priorEpoch!==loadedEpoch)experimentalPolicy=false;
      var raw=localStorage.getItem(KEY);
      if(raw===null){deletionProblem=false;return true;}
      var parsed=JSON.parse(raw);
      if (!parsed || parsed.version!==1 || !Array.isArray(parsed.attempts) || parsed.attempts.length>MAX_ATTEMPTS) throw Error("Invalid adaptive history");
      // An explicit progress reset/opt-in advances the shared generation.
      // A v1 journal without a generation is accepted only on legacy consent.
      var savedGeneration=Object.hasOwn(parsed,"generation")?parsed.generation:null;
      if(savedGeneration!==null&&typeof savedGeneration!=="string")throw Error("Invalid adaptive generation");
      if(savedGeneration!==generation()){if(readOnly)deletionProblem=true;else removeExact(raw);return true;}
      deletionProblem=false;
      var loaded=parsed.attempts.map(function(item){return normalize(item,true);});
      // Never silently overwrite malformed history with a partial journal.
      if(loaded.some(function(x){return !x;}))throw Error("Invalid adaptive attempt");
      var seen=new Set();
      loaded.forEach(function(a){var id=attemptKey(a);if(seen.has(id))throw Error("Duplicate adaptive attempt");seen.add(id);});
      // Persisted array order is completion/commit order. The system clock
      // may move backward; sorting by wall-clock time would hide newer
      // attempts or evict them from a full journal.
      attempts=loaded;
      return true;
    } catch(e) { attempts=[];storageProblem=true;return false; }
  }
  function add(raw) {
    if (!consented()) return;
    raw.attemptId=freshAttemptId();
    var item=normalize(raw); if (!item) return;
    var epoch;try{epoch=generation();}catch(e){storageProblem=true;render();return;}
    function commit(){
      if(!consented())return;
      if(!load()){notifyProblem();render();return;}
      if(attempts.some(function(old){return attemptKey(old)===attemptKey(item);})){render();return;}
      var next=attempts.concat(item).slice(-MAX_ATTEMPTS);
      try{
        if(!consented()||generation()!==epoch){load();render();return;}
        var written=JSON.stringify({version:1,generation:epoch,attempts:next});
        if(!safeSet(written)){storageProblem=true;notifyProblem();render();return;}
        // Consent/reset can change while a different tab is writing. Delete
        // only this exact obsolete value, never the new tab's generation.
        if(localStorage.getItem(CONSENT)!=="1"||generation()!==epoch){
          removeExact(written);load();render();return;
        }
        if(!consented()){load();storageProblem=true;notifyProblem();render();return;}
        if(localStorage.getItem(KEY)!==written){load();storageProblem=true;notifyProblem();render();return;}
      }catch(e){storageProblem=true;notifyProblem();render();return;}
      attempts=next;render();
    }
    // Share the progress/consent lock; the callback rechecks the generation.
    // Older browsers use the prior synchronous, best-effort fallback.
    if(window.PP_PROGRESS&&typeof window.PP_PROGRESS.journalLock==="function")
      window.PP_PROGRESS.journalLock(commit,function(){storageProblem=true;notifyProblem();render();});
    else commit();
  }
  function onScenario(e) {
    var d=e&&e.detail; if(!once(d))return;
    // Classroom/learner assignments have their own history; do not include
    // assigned results from a shared device in an independent-study plan.
    // A completed assignment can return to the independent catalogue
    // without changing its old URL; an explicit false must take precedence.
    if(d.assigned===true||(typeof d.assigned!=="boolean"&&window.location&&new URLSearchParams(window.location.search).has("learnerAssignment")))return;
    add({kind:"scenario",id:d.id,title:d.title,topic:d.topic,level:d.level,correct:d.correct,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now(),decisions:d.decisions,referenceOpened:d.referenceOpened});
  }
  function onTest(e) {
    var d=e&&e.detail; if(!once(d))return;
    add({kind:"test",id:d.file,title:d.title,topic:TEST_TOPICS[d.file],correct:d.score,total:d.total,
      elapsedSeconds:d.elapsedSeconds,at:d.completedAt||Date.now(),topicResults:d.topicResults,mix:d.mix});
  }
  function visibleJournal(){
    if(!consented())return false;
    try{if(generation()!==loadedEpoch)return load();return true;}catch(e){return false;}
  }
  function snapshot() {
    if(!visibleJournal())return [];
    return attempts.map(function(a){var copy=Object.assign({},a,{decisions:a.decisions.map(function(d){return Object.assign({},d);})});if(a.topicResults)copy.topicResults=a.topicResults.map(function(d){return Object.assign({},d);});return copy;});
  }
  function summarize() {
    if(!visibleJournal())return [];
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
  // Node names such as "start" are reused in different scenarios. Never
  // treat them as a unique error or send a learner to an unrelated case.
  function mistakes(){
    if(!visibleJournal())return [];
    var byCase=Object.create(null);
    attempts.forEach(function(a){
      if(a.kind!=="scenario")return;
      var group=byCase[a.id]||(byCase[a.id]={id:a.id,topic:a.topic,title:a.title,nodes:Object.create(null)});
      group.topic=a.topic;group.title=a.title;
      a.decisions.forEach(function(d){
        var node=group.nodes[d.sceneId]||(group.nodes[d.sceneId]={sceneId:d.sceneId,wrong:0,lastWrong:false,at:0});
        if(!d.correct)node.wrong++;
        node.lastWrong=!d.correct;node.at=a.at;
      });
    });
    return Object.keys(byCase).map(function(id){
      var g=byCase[id], unresolved=Object.values(g.nodes).filter(function(n){return n.lastWrong;});
      return {id:g.id,topic:g.topic,title:g.title,errors:unresolved.length,
        count:unresolved.reduce(function(n,x){return n+x.wrong;},0),
        lastAt:unresolved.reduce(function(n,x){return Math.max(n,x.at);},0)};
    }).filter(function(x){return x.errors;}).sort(function(a,b){return b.count-a.count||b.lastAt-a.lastAt||a.id.localeCompare(b.id);});
  }
  function attemptHref(a){
    if(a.kind==="scenario")return "scenarios.html?case="+encodeURIComponent(a.id);
    if(a.mix)return "tests.html?mix="+encodeURIComponent(a.mix);
    var ready=["test-01-obiazannosti.json","test-02-algoritm.json","test-03-slr-and.json","test-04-krovotecheniya.json","test-05-situacii.json"].indexOf(a.id);
    var topic=/^(?:topic|builder)-(\d\d)\.json$/.exec(a.id);
    return "tests.html"+(ready>=0?"?set="+(ready+1):topic?"?set="+(5+Number(topic[1])):a.id==="course.json"?"?mix=ffff-0-32-0":"");
  }
  function recommendations(){return summarize().filter(function(x){return x.score<80;}).slice(0,5);}
  function routeHref(topic,level){
    return "scenarios.html?"+(topic==="general"?"":"topic="+encodeURIComponent(topic)+"&")+"level="+level;
  }
  function plan(now,experimental){
    now=integer(now,1,Date.now()+365*DAY)?now:Date.now();
    var rows=summarize(), known=new Set(rows.map(function(x){return x.topic;}));
    if(experimental===true)rows=rows.map(function(x){return Object.assign({},x,{dueAt:x.lastAt+(x.lastScore<80?1:x.lastScore<100?7:14)*DAY});});
    var due=rows.filter(function(x){return x.dueAt<=now||(experimental!==true&&x.status==="priority");}).sort(function(a,b){
      return (experimental===true?0:Number(b.status==="priority")-Number(a.status==="priority"))||a.dueAt-b.dueAt||a.score-b.score;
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
      var cases=mistakes().filter(function(m){return m.topic===x.topic;});
      if(cases.length)lines.push("  "+tr("Повторить ситуации: ","Review scenarios: ","复习情景：")+cases.slice(0,3).map(function(m){return m.id;}).join(", ")+".");
    });
    var scenarios=attempts.filter(function(a){return a.kind==="scenario";});
    if(scenarios.length){
      var opened=scenarios.filter(function(a){return a.referenceOpened===true;}).length,
        notRecorded=scenarios.filter(function(a){return a.referenceOpened===false;}).length;
      lines.push("",tr("Переход по ссылке справочника: зарегистрирован — ","Reference-link activation: recorded — ","参考链接操作：已记录 — ")+opened+
        tr(", не зарегистрирован — ",", not recorded — ","，未记录 — ")+notRecorded+
        tr(", нет данных — ",", unknown — ","，未知 — ")+(scenarios.length-opened-notRecorded)+". "+
        tr("Это не подтверждает чтение или отсутствие помощи.","This does not prove reading or lack of assistance.","这不能证明已阅读或未获得帮助。"));
    }
    lines.push("",tr("Учебная аналитика не является оценкой клинической компетентности.","Learning analytics is not an assessment of clinical competence.","学习分析不代表临床能力评估。"));
    return lines.join("\n");
  }
  function esc(v){return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
  function levelName(v){return ["",tr("Базовый","Basic","基础"),tr("Средний","Intermediate","中级"),tr("Сложный","Advanced","高级")][v]||tr("Базовый","Basic","基础");}
  function render(){
    if(!root)return;
    var heading=tr("Персональный тренер","Personal trainer","个性化教练"),expanded=[],focus="";
    if(root.querySelectorAll){
      expanded=Array.from(root.querySelectorAll("details[data-adaptive-details][open]")).map(function(d){return d.getAttribute("data-adaptive-details");});
      var active=document.activeElement;
      if(active&&root.contains(active))focus=active.getAttribute("data-adaptive-focus")||"";
    }
    function restoreFocus(){
      renderBackup();
      var isOn=consented();
      if(window.PP_PROGRESS&&typeof window.PP_PROGRESS.updateLearningStatus==="function")
        window.PP_PROGRESS.updateLearningStatus("adaptive",{enabled:isOn,unknown:consentUnconfirmed(),deletion:deletionProblem,problem:storageProblem,
          clock:isOn&&!storageProblem&&!deletionProblem&&attempts.some(function(a){return a.at>Date.now();}),count:attempts.length});
      if(!root.querySelectorAll)return;
      Array.from(root.querySelectorAll("details[data-adaptive-details]")).forEach(function(d){if(expanded.indexOf(d.getAttribute("data-adaptive-details"))!==-1)d.open=true;});
      if(!focus)return;
      var target=Array.from(root.querySelectorAll("[data-adaptive-focus]")).find(function(d){return d.getAttribute("data-adaptive-focus")===focus;});
      // When a capacity eviction removes the focused record, keep the
      // learner at the neighbouring oldest record rather than jumping to an
      // offscreen heading with preventScroll.
      if(!target&&(focus.indexOf("history-scenario-")===0||focus.indexOf("history-test-")===0))
        target=root.querySelector('details[data-adaptive-details="history"] li:last-child a');
      if(!target)target=root.querySelector("[data-adaptive-focus=heading]");
      if(target){
        var details=target.closest("details");if(details&&target.tagName!=="SUMMARY")details.open=true;
        target.focus({preventScroll:true});
        var rect=target.getBoundingClientRect();
        if(rect.top<0||rect.bottom>window.innerHeight)target.scrollIntoView({block:"nearest",inline:"nearest"});
      }
    }
    if(deletionProblem){
      root.innerHTML= '<section class="pp-card adaptive-card"><h2 tabindex="-1" data-adaptive-focus="heading">'+heading+'</h2><p role="status" aria-live="off">'+tr("Не удалось подтвердить удаление личного учебного журнала. Проверьте разрешения хранилища и снова выполните отключение сохранения или сброс прогресса.","Could not confirm deletion of your learning journal. Check browser storage permissions, then turn saving off or reset progress again.","无法确认个人学习记录已删除。请检查浏览器存储权限，然后再次关闭保存或重置进度。")+'</p></section>';
      restoreFocus();return;
    }
    if(consentUnconfirmed()){
      root.innerHTML='<section class="pp-card adaptive-card"><h2 tabindex="-1" data-adaptive-focus="heading">'+heading+'</h2><p>'+tr("Не удалось подтвердить согласие на хранение. Личный план скрыт. Проверьте разрешения хранилища и выполните повторную проверку выше.","Saving consent could not be confirmed. The personal plan is hidden. Check storage permissions and recheck above.","无法确认保存同意状态。个人计划已隐藏；请检查存储权限并在上方重新检查。")+'</p></section>';
      restoreFocus();return;
    }
    if(!consented()){
      experimentalPolicy=false;
      root.innerHTML= '<section class="pp-card adaptive-card"><h2 tabindex="-1" data-adaptive-focus="heading">'+heading+'</h2><p>'+tr("Чтобы составить личный план, включите сохранение прогресса выше. Данные останутся в этом браузере.","Enable progress saving above to create your personal plan. Data stays in this browser.","请在上方启用进度保存以生成个人计划。数据仅保存在此浏览器。")+'</p></section>';
      restoreFocus();return;
    }
    if(storageProblem){
      root.innerHTML= '<section class="pp-card adaptive-card"><h2 tabindex="-1" data-adaptive-focus="heading">'+heading+'</h2><p role="status" aria-live="off">'+tr("Не удалось прочитать или записать журнал. Сохранённые записи не заменены. Проверьте настройки хранения; если журнал повреждён, подтвердите общий сброс прогресса.","Unable to read or write the history. Saved entries were not replaced. Check storage settings; if the history is damaged, use the confirmed progress reset.","无法读取或写入记录。已保存的记录未被覆盖。请检查存储设置；如记录损坏，请确认后重置进度。")+'</p><button type="button" class="btn secondary" data-adaptive-action="reload" data-adaptive-focus="reload">'+tr("Проверить ещё раз","Try again","重试")+'</button></section>';
      restoreFocus();return;
    }
    var rows=summarize(), schedule=plan(undefined,experimentalPolicy), unresolved=mistakes();
    function action(x){
      var label=x.topic==="general"?tr("Открыть практику всех тем","Open all-topic practice","打开综合练习"):tr("Открыть ситуации по теме","Practice this topic","练习本主题");
      return '<a data-adaptive-focus="plan-'+esc(x.topic)+'" aria-label="'+esc(label+" · "+x.title)+'" href="'+routeHref(x.topic,x.recommendedLevel||1)+'">'+label+'</a>';
    }
    function entry(x,when){
      var evidence=x.recentCount<2?tr("Предварительная оценка: одна попытка.","Preliminary estimate: one attempt.","初步评估：仅一次练习。"):"";
      var exact=unresolved.find(function(m){return m.topic===x.topic;});
      var details=tr("Попыток: ","Attempts: ","尝试次数：")+x.attempts+tr(" · Среднее по последним: "," · Average over latest: "," · 最近平均次数：")+x.recentCount+
        tr(" · Последняя оценка: "," · Latest score: "," · 最新成绩：")+x.lastScore+"%";
      var exactLink=exact?'<p><a data-adaptive-focus="card-error-'+esc(x.topic)+'-'+esc(exact.id)+'" href="scenarios.html?case='+encodeURIComponent(exact.id)+'">'+
        tr("Незакрытая ошибка: ","Unresolved mistake: ","未纠正错误：")+esc(exact.title)+' ('+esc(exact.id)+')</a></p>':"";
      return '<li><strong>'+esc(x.title)+' — '+x.score+'%</strong> <span class="adaptive-tag">'+when+'</span><p>'+details+'</p><p>'+
        tr("Сложность: ","Level: ","难度：")+levelName(x.recommendedLevel)+'. '+evidence+' '+action(x)+'</p>'+exactLink+'</li>';
    }
    function fullPlan(list,key,formatter,limit){
      if(limit===undefined)limit=5;
      var first=list.slice(0,limit).map(formatter).join("");
      return (first?'<ol class="adaptive-route">'+first+'</ol>':"")+
        (list.length>limit?'<details class="adaptive-unmeasured" data-adaptive-details="'+key+'"><summary data-adaptive-focus="'+key+'-details">'+
          (limit===0?tr("Все темы: ","All topics: ","全部主题："):tr("Ещё тем: ","More topics: ","更多主题："))+(list.length-limit)+'</summary><ol class="adaptive-route" start="'+(limit+1)+'">'+list.slice(limit).map(formatter).join("")+'</ol></details>':"");
    }
    var next=fullPlan(schedule.due,"due",function(x){return entry(x,!experimentalPolicy&&x.status==="priority"?tr("Приоритет сейчас","Priority now","立即优先"):tr("На сегодня","Today","今天"));},experimentalPolicy?3:5);
    var upcoming=fullPlan(schedule.later,"later",function(x){
      var days=Math.max(1,Math.ceil((x.dueAt-Date.now())/DAY));
      return entry(x,tr("Через ","In ","还需 ")+days+tr(" дн."," day(s)"," 天"));
    },experimentalPolicy?0:5);
    var unmeasured=schedule.unmeasured.map(function(x){return '<li><a data-adaptive-focus="topic-'+esc(x.topic)+'" href="'+x.href+'">'+esc(x.title)+'</a></li>';}).join("");
    var table=rows.map(function(x){
      var status=x.status==="priority"?tr("Приоритетный повтор","Priority review","优先复习"):x.status==="practice"?tr("Доп. практика","More practice","增加练习"):tr("Устойчивый результат","Steady result","稳定结果");
      return '<tr><th scope="row">'+esc(x.title)+'</th><td>'+x.score+'%'+(x.recentCount<2?' *':'')+'</td><td>'+x.attempts+'</td><td>'+
        (x.averageDecisionSeconds===null?"—":x.averageDecisionSeconds+tr(" с"," s"," 秒"))+'</td><td>'+levelName(x.recommendedLevel)+'</td><td>'+status+'</td></tr>';
    }).join("");
    var errorRows=unresolved.map(function(x){
      var label=tr("Пройти эту ситуацию снова","Retry this scenario","重新练习此情景");
      return '<li><strong>'+esc(x.title)+'</strong><p>'+esc(topicTitle(x.topic))+' · '+esc(x.id)+'</p><p>'+
        tr("Неверные решения в последней встрече с узлом: ","Latest unresolved wrong decisions: ","最近未纠正的错误决定：")+x.errors+
        ' · '+tr("Ошибок в этих узлах за сохранённые попытки: ","Mistakes at these nodes in saved attempts: ","这些节点在已保存练习中的错误：")+x.count+
        '</p><a data-adaptive-focus="mistake-'+esc(x.id)+'" aria-label="'+esc(label+" · "+x.title+" ("+x.id+")")+'" href="scenarios.html?case='+encodeURIComponent(x.id)+'">'+label+'</a></li>';
    });
    var errorList=errorRows.length?'<ul class="adaptive-history">'+errorRows.slice(0,5).join("")+'</ul>'+
      (errorRows.length>5?'<details class="adaptive-unmeasured" data-adaptive-details="mistakes"><summary data-adaptive-focus="mistakes-details">'+
        tr("Ещё ситуаций: ","More scenarios: ","更多情景：")+(errorRows.length-5)+'</summary><ul class="adaptive-history">'+errorRows.slice(5).join("")+'</ul></details>':""):"";
    // Construct the locale formatter once per render, not once per attempt.
    var formatter=null;
    try{formatter=new Intl.DateTimeFormat(lang()==="zh"?"zh-CN":lang()==="en"?"en-GB":"ru-RU",{dateStyle:"short",timeStyle:"short"});}catch(e){}
    function formatTime(at){
      try{if(formatter)return formatter.format(new Date(at));}catch(e){}
      return new Date(at).toISOString().slice(0,16).replace("T"," ");
    }
    function historyRow(a,i){
      var scenario=a.kind==="scenario",label=scenario?tr("Ситуация","Scenario","情景"):tr("Тест","Quiz","测验");
      var actionLabel=scenario?tr("Пройти заново","Retry scenario","重新练习"):a.mix?tr("Новый вариант с теми же настройками","New quiz with same settings","使用同一设置生成新测验"):
        /^builder-/.test(a.id)?tr("Обычный тест по теме (старые настройки не сохранены)","Topic quiz (old settings unavailable)","主题测验（旧设置不可用）"):
        a.id==="mixed.json"||a.id==="course.json"?tr("Новый тест (старые настройки не сохранены)","New quiz (old settings unavailable)","新测验（旧设置不可用）"):
        tr("Открыть новый тест","Open a new quiz","打开新测验");
      var reference=scenario?'<p>'+tr("Переход по ссылке справочника: ","Reference-link activation: ","参考链接操作：")+
        (a.referenceOpened===true?tr("зарегистрирован","recorded","已记录"):a.referenceOpened===false?tr("не зарегистрирован","not recorded","未记录"):tr("нет данных","unknown","未知"))+'</p>':"";
      return '<li><div><time datetime="'+new Date(a.at).toISOString()+'">'+esc(formatTime(a.at))+'</time> · '+label+'</div><strong>'+
        esc(a.title)+'</strong><p>'+esc(topicTitle(a.topic))+(scenario?' · '+esc(a.id):'')+'</p><p>'+
        a.correct+'/'+a.total+' · '+Math.round(a.correct/a.total*100)+'%'+
        (scenario&&a.level?' · '+levelName(a.level):'')+'</p>'+reference+'<a data-adaptive-focus="history-'+esc(a.kind+"-"+a.id+"-"+a.at+(a.attemptId?"-"+a.attemptId:""))+'" aria-label="'+esc(actionLabel+" · "+a.title+(scenario?" ("+a.id+")":"")+" · "+formatTime(a.at))+'" href="'+attemptHref(a)+'">'+actionLabel+'</a></li>';
    }
    var newest=attempts.slice().reverse();
    var history=newest.length?'<h3>'+tr("История практики","Practice history","练习历史")+'</h3><p>'+
      tr("Последние 120 попыток на этом устройстве, включая повторные. Открытие ссылки начинает новую попытку. Отметка справочника фиксирует только зарегистрированный переход по его ссылке, а не факт чтения или отсутствие помощи.","Up to 120 recent attempts on this device, including retries. A link starts a new attempt. The reference marker records link activation only, not reading or lack of assistance.","本设备最近最多120次练习，包括重试。打开链接开始新练习。参考标记仅记录链接操作，不表示已阅读或未获得帮助。")+
      '</p><ol class="adaptive-history">'+newest.slice(0,10).map(historyRow).join("")+'</ol>'+
      (newest.length>10?'<details class="adaptive-unmeasured" data-adaptive-details="history"><summary data-adaptive-focus="history-details">'+tr("Архив попыток: ","Older attempts: ","较早练习：")+(newest.length-10)+'</summary><ol class="adaptive-history" start="11">'+newest.slice(10).map(function(a,i){return historyRow(a,i+10);}).join("")+'</ol></details>':''):"";
    root.innerHTML='<section class="pp-card adaptive-card"><div class="adaptive-head"><div><span class="pp-kicker">'+tr("Личное обучение","Personal learning","个人学习")+'</span><h2 tabindex="-1" data-adaptive-focus="heading">'+heading+'</h2></div><span class="pp-badge ok">'+attempts.length+tr(" попыток"," attempts"," 次尝试")+'</span></div>'+
      (attempts.some(function(a){return a.at>Date.now();})?'<p role="status" aria-live="off">'+tr("Некоторые сохранённые даты позже текущего времени устройства. Проверьте часы: история сохранена, но сроки повторения могут быть смещены.","Some saved dates are later than the device clock. Check the clock: history is retained, but review dates may be shifted.","部分保存日期晚于设备当前时间。请检查时钟：历史记录已保留，但复习日期可能偏移。")+'</p>':"")+
      '<p>'+tr("План опирается на последние пять попыток по каждой теме. Одна попытка — предварительный результат (*). Сложность меняется только после двух ситуаций одного уровня. В стандартном плане темы со средней оценкой ниже 60% доступны для приоритетного повтора сейчас.","The plan uses up to five recent attempts per topic. One attempt is preliminary (*). Level changes require two scenarios at the same level. In the standard plan, topics averaging below 60% are priority reviews now.","计划基于每个主题最近五次以内的练习。一次练习为初步结果（*）。同一难度完成两次情景练习后才调整难度。标准计划中平均成绩低于60%的主题立即优先复习。")+'</p>'+
      '<label class="adaptive-experiment"><input type="checkbox" id="pp-adaptive-experiment" data-adaptive-focus="experiment" aria-describedby="pp-adaptive-experiment-note"'+(experimentalPolicy?' checked':'')+'> '+tr("Экспериментальная очередь 1/7/14 дней","Experimental 1/7/14-day queue","实验性1/7/14天复习队列")+'</label>'+
      '<p class="pp-hint" id="pp-adaptive-experiment-note">'+tr("Гипотеза: повтор через 1 день при последней оценке ниже 80%, через 7 дней при 80–99%, через 14 дней при 100%. Без досрочного приоритета; сначала до трёх тем. Образовательный эффект не подтверждён. Только на этой странице, не меняет оценки, сохранённую историю или стандартный план.","Hypothesis: review after 1 day for a latest score below 80%, 7 days for 80–99%, 14 days for 100%. No early priority; initially up to three topics. Educational effect is not validated. This page only; does not change scores, saved history or the standard plan.","假设：最新成绩低于80%时1天后复习，80–99%时7天后，100%时14天后。不提前优先；初始最多三个主题。教育效果未验证。仅当前页面；不改变成绩、已保存历史或标准计划。")+'</p>'+
      '<h3>'+tr("На сегодня","Today","今日练习")+'</h3>'+
      (next?next:'<p>'+tr("Нет обязательных повторов. Выберите новую тему или начните диагностику.","No reviews due. Choose a new topic or start an assessment.","暂无到期复习。请选择新主题或开始测评。")+'</p><a class="btn secondary" data-adaptive-focus="diagnostic" href="tests.html?set=2">'+tr("Диагностика по алгоритму","Algorithm assessment","流程测评")+'</a>')+
      (upcoming?'<h3>'+tr("Следующие повторы","Upcoming reviews","后续复习")+'</h3>'+upcoming:'')+
      (unmeasured?'<details class="adaptive-unmeasured" data-adaptive-details="unmeasured"><summary data-adaptive-focus="unmeasured-details">'+tr("Темы без данных: ","Topics without data: ","尚无数据的主题：")+schedule.unmeasured.length+'</summary><p>'+tr("Отсутствие попыток не означает слабый навык. Выберите базовую ситуацию для диагностики.","No attempts does not imply low skill. Choose a basic scenario for assessment.","没有练习记录不代表能力不足。请选择基础情景进行测评。")+'</p><ul>'+unmeasured+'</ul></details>':'')+
      (table?'<h3>'+tr("Динамика по темам","Topic results","主题成绩")+'</h3><p class="pp-hint" id="pp-adaptive-denominator">'+tr("Результат — среднее по последним пяти или меньшему числу попыток в теме, с равным весом каждой попытки. Число попыток и среднее время решения учитывают всю сохранённую историю; время — только по зафиксированным решениям. Один тест с вопросами из нескольких тем может учитываться в каждой из них.","Score is the mean of up to five recent attempts in the topic, with each attempt weighted equally. The attempt count and mean decision time use all retained history; time includes recorded decisions only. A quiz with questions from several topics may count in each of those topics.","成绩为该主题最近最多五次尝试的平均值，各次尝试权重相同。尝试次数和平均决策时间使用全部已保存的历史记录；时间仅统计已记录的决策。包含多个主题题目的测验可能计入其中每个主题。")+'</p><div class="pp-table-wrap" data-adaptive-focus="topic-results" role="region" tabindex="0" aria-describedby="pp-adaptive-denominator" aria-label="'+tr("Результаты по темам","Topic results","主题成绩")+'"><table class="pp-table adaptive-table"><thead><tr><th>'+tr("Тема","Topic","主题")+'</th><th>'+tr("Результат","Score","成绩")+'</th><th>'+tr("Попытки","Attempts","尝试次数")+'</th><th>'+tr("Среднее время решения","Mean decision time","平均决策时间")+'</th><th>'+tr("Следующая сложность","Next level","下次难度")+'</th><th>'+tr("Вывод","Status","状态")+'</th></tr></thead><tbody>'+table+'</tbody></table></div>':'')+
      (errorRows.length?'<h3>'+tr("Ошибки для повторения","Mistakes to review","待复习错题")+'</h3><p>'+tr("Только ошибки, не исправленные при более позднем выборе в том же узле той же ситуации.","Only mistakes not corrected by a later choice at the same node of the same case.","仅显示同一情景的同一节点中尚未通过后续选择纠正的错误。")+'</p>'+errorList:'')+history+
      (rows.length?'<div class="adaptive-actions"><button type="button" class="btn secondary" data-adaptive-action="copy" data-adaptive-focus="copy">'+tr("Скопировать рекомендации преподавателю","Copy recommendations for instructor","复制教师建议")+'</button><button type="button" class="btn secondary" data-adaptive-action="json" data-adaptive-focus="json">'+tr("Экспортировать отчёт JSON","Export JSON report","导出 JSON 报告")+'</button><button type="button" class="btn ghost" data-adaptive-action="print" data-adaptive-focus="print">'+tr("Печать сводки","Print summary","打印摘要")+'</button></div>':'')+
      '<p class="pp-hint">'+tr("Учебная аналитика, не оценка медицинской компетентности. Записи только в этом браузере; отчёт создаётся вручную и содержит результаты, даты попыток и отметки перехода по ссылке справочника при наличии.","Learning analytics, not a clinical competence assessment. Browser-only data; reports are created manually and contain scores, attempt dates and recorded reference-link markers when available.","这是学习分析，不是医学能力评估。数据仅在本浏览器；报告由用户手动生成，包含成绩、练习日期和已有的参考链接操作标记。")+'</p></section>';
    restoreFocus();
  }
  function download(name,content,type){
    var blob=new Blob([content],{type:type}),url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
  }
  // Portable, private adaptive-only backup. Canonical wire format produced
  // by this version; no generation, consent, XP or instructor data.
  function validUnicode(s){
    for(var i=0;i<s.length;i++){
      var c=s.charCodeAt(i);
      if(c>=0xd800&&c<=0xdbff){if(++i>=s.length||s.charCodeAt(i)<0xdc00||s.charCodeAt(i)>0xdfff)return false;}
      else if(c>=0xdc00&&c<=0xdfff)return false;
    }
    return true;
  }
  function canonicalAttempts(list,strict){
    if(!Array.isArray(list)||list.length>MAX_ATTEMPTS)throw Error("Invalid history");
    var seen=new Set();
    return list.map(function(item){
      var a=normalize(item,true);
      if(!a||!validUnicode(a.title)||seen.has(attemptKey(a)))throw Error("Invalid attempt");
      if(strict&&(a.at>Date.now()||JSON.stringify(a)!==JSON.stringify(item)))throw Error("Invalid backup attempt");
      seen.add(attemptKey(a));return a;
    });
  }
  function backupText(list){return JSON.stringify({format:"pp-adaptive-private-backup",version:1,attempts:canonicalAttempts(list,true)});}
  function parseBackup(raw){
    if(typeof raw!=="string"||!raw||raw.length>BACKUP_LIMIT||raw.charCodeAt(0)===0xfeff)throw Error("Invalid backup");
    var parsed=JSON.parse(raw);
    if(!parsed||parsed.format!=="pp-adaptive-private-backup"||parsed.version!==1||backupText(parsed.attempts)!==raw)throw Error("Invalid backup format");
    return canonicalAttempts(parsed.attempts,true);
  }
  function currentBackupState(){
    // Read-only snapshot. Do not call load() here: preview/export must not
    // repair, delete or replace anything even if current bytes are damaged.
    if(!consented())throw Error("Consent required");
    var epoch=generation(),raw=localStorage.getItem(KEY),items=[];
    if(raw!==null){
      if(raw.length>BACKUP_LIMIT)throw Error("Invalid current history");
      var d=JSON.parse(raw);
      if(!d||d.version!==1||(Object.hasOwn(d,"generation")?d.generation:null)!==epoch||
        JSON.stringify(d)!==raw||Object.keys(d).some(function(k){return !["version","generation","attempts"].includes(k);}))throw Error("Invalid current history");
      items=canonicalAttempts(d.attempts,false);
      // Older saved attempts may omit decisions, but never silently discard
      // unknown/invalid fields while producing a supposedly restorable copy.
      d.attempts.forEach(function(item,i){
        var normalized=items[i];
        if(normalized.at>Date.now()||Object.keys(item).some(function(k){return !Object.hasOwn(normalized,k)||JSON.stringify(item[k])!==JSON.stringify(normalized[k]);})||
          Object.keys(normalized).some(function(k){return k!=="decisions"&&!Object.hasOwn(item,k);}))throw Error("Invalid current attempt");
      });
    }
    if(localStorage.getItem(CONSENT)!=="1"||generation()!==epoch||localStorage.getItem(KEY)!==raw)throw Error("History changed");
    return {epoch:epoch,raw:raw,items:items};
  }
  function canRestore(){
    try{return !!(window.navigator&&window.navigator.locks&&typeof window.navigator.locks.request==="function"&&window.PP_PROGRESS&&typeof window.PP_PROGRESS.journalLock==="function");}
    catch(e){return false;}
  }
  function backupSetMessage(value,uncertain){backupMessage=value;backupUncertain=uncertain===true;renderBackup();}
  function clearBackup(){backupPreview=null;backupRead++;backupBusy=false;}
  function renderBackup(){
    if(!backupRoot)return;
    if(!consented()){
      clearBackup();
      var confirmedOff=false;
      try{confirmedOff=localStorage.getItem(CONSENT)!=="1";}catch(e){
        if(window.PP_PROGRESS&&typeof window.PP_PROGRESS.requestSharedConsentRecheck==="function")
          window.PP_PROGRESS.requestSharedConsentRecheck();
      }
      var restoreFocus=window.PP_PROGRESS&&typeof window.PP_PROGRESS.recoverBackupFocus==="function"?
        window.PP_PROGRESS.recoverBackupFocus(backupRoot,document.activeElement,confirmedOff):function(){};
      backupLang="";
      if(confirmedOff){backupMessage="";backupUncertain=false;backupRoot.hidden=true;backupRoot.textContent="";restoreFocus();return;}
      // Unreadable consent is not revocation. Hide data and controls, but
      // retain a prior uncertain write status so it cannot disappear.
      backupRoot.hidden=false;
      var warning=backupRoot.querySelector("#pp-backup-consent-warning");
      if(!warning){backupRoot.innerHTML='<section class="pp-card adaptive-card"><p id="pp-backup-status" role="status" aria-live="polite" aria-atomic="true"></p><p id="pp-backup-consent-warning"></p></section>';warning=backupRoot.querySelector("#pp-backup-consent-warning");}
      var blocked=tr("Не удалось подтвердить согласие на хранение. Данные и действия с копией скрыты до повторной проверки.","Saving consent could not be confirmed. Backup data and controls are hidden until rechecked.","无法确认保存同意状态。备份数据及操作已隐藏，等待重新检查。");
      if(warning.textContent!==blocked)warning.textContent=blocked;
      var uncertain=backupUncertain?backupMessage:"",live=backupRoot.querySelector("#pp-backup-status");
      if(live.textContent!==uncertain)live.textContent=uncertain;
      restoreFocus();return;
    }
    backupRoot.hidden=false;
    if(backupLang!==lang()){
      backupLang=lang();
      backupRoot.innerHTML='<section class="pp-card adaptive-card"><h2>'+tr("Личная резервная копия попыток","Private attempt backup","个人练习备份")+'</h2><p>'+
        tr("Это не отчёт преподавателю. Файл содержит результаты, даты, локальные идентификаторы попыток и отметки справочника; не содержит идентификатора курсанта или цитат справочника. Храните его приватно. Баллы, достижения и задания преподавателя в него не входят и при восстановлении не изменяются.","This is not an instructor report. The file contains scores, timestamps, local attempt IDs and reference-link markers; no learner identifier or reference excerpts. Keep it private. Points, achievements and instructor assignments are excluded and unchanged by restore.","这不是教师报告。文件包含成绩、日期、本地练习编号及参考链接标记，不包含学员身份标识或参考资料摘录。请私密保存。积分、成就及教师任务不包含在内，恢复不会更改它们。")+'</p>'+
        '<button type="button" class="btn secondary" id="pp-backup-export">'+tr("Скачать резервную копию","Download private backup","下载个人备份")+'</button>'+
        '<p><label for="pp-backup-file">'+tr("Выбрать резервную копию для предпросмотра без записи","Choose backup for preview without writing","选择备份，仅预览不写入")+'</label></p>'+
        '<input type="file" id="pp-backup-file" accept=".json,application/json">'+
        '<p id="pp-backup-preview"></p><div class="adaptive-actions"><button type="button" class="btn secondary" id="pp-backup-restore" hidden>'+tr("Заменить личный журнал попыток","Replace personal attempt history","替换个人练习历史")+'</button><button type="button" class="btn ghost" id="pp-backup-cancel" hidden>'+tr("Отменить","Cancel","取消")+'</button></div>'+
        '<p id="pp-backup-status" role="status" aria-live="polite" aria-atomic="true"></p></section>';
    }
    var preview=backupRoot.querySelector("#pp-backup-preview"),status=backupRoot.querySelector("#pp-backup-status"),
      restore=backupRoot.querySelector("#pp-backup-restore"),cancel=backupRoot.querySelector("#pp-backup-cancel");
    var note=backupPreview?tr("Сейчас попыток: ","Current attempts: ","现有练习：")+backupPreview.current.items.length+
      tr("; в копии: ","; in backup: ","；备份中：")+backupPreview.items.length+
      tr(". Записи не изменены. Восстановление заменяет только этот журнал, не объединяет его. Сначала сохраните текущую копию.",". Nothing has been written. Restore replaces this journal only; it does not merge. Download the current backup first.","。尚未写入。恢复只替换此练习日志，不合并。请先下载当前备份。"):"";
    if(!canRestore())note+=" "+tr("В этом браузере безопасная блокировка недоступна: только скачивание и предпросмотр.","Safe locking is unavailable in this browser: download and preview only.","此浏览器不支持安全锁定：仅可下载和预览。");
    if(preview.textContent!==note)preview.textContent=note;
    if(status.textContent!==backupMessage)status.textContent=backupMessage;
    var previous=document.activeElement,
      input=backupRoot.querySelector("#pp-backup-file");
    restore.hidden=!backupPreview||!canRestore();restore.disabled=backupBusy;
    cancel.hidden=!backupPreview&&!backupBusy;
    input.disabled=backupBusy;
    if((previous===restore&&restore.hidden)||(previous===cancel&&cancel.hidden))input.focus({preventScroll:true});
  }
  async function previewBackup(file){
    clearBackup();
    var token=backupRead;backupBusy=true;backupSetMessage(tr("Чтение копии…","Reading backup…","正在读取备份…"));
    try{
      if(!file||!Number.isSafeInteger(file.size)||file.size<1||file.size>BACKUP_LIMIT)throw Error("Invalid size");
      var current=currentBackupState(),bytes=await file.arrayBuffer();
      if(token!==backupRead)return;
      if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error("Invalid file");
      var data=new Uint8Array(bytes);
      if(data[0]===239&&data[1]===187&&data[2]===191)throw Error("BOM");
      var items=parseBackup(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(data));
      var fresh=currentBackupState();
      if(fresh.epoch!==current.epoch||fresh.raw!==current.raw)throw Error("History changed");
      backupPreview={current:current,items:items};backupBusy=false;
      backupSetMessage(tr("Предпросмотр готов. Записи не изменены.","Preview ready. Nothing has been written.","预览已就绪。未写入任何记录。"));
    }catch(e){
      if(token!==backupRead)return;
      clearBackup();backupSetMessage(tr("Копия не принята: неверный формат, размер, дата или изменившийся/недоступный журнал. Записи не изменены.","Backup rejected: invalid format, size, date, or changed/unavailable journal. Nothing has been written.","备份被拒绝：格式、大小、日期无效，或日志已变化／不可用。未写入任何记录。"));
    }
  }
  function restoreBackup(){
    if(!backupPreview||backupBusy||!canRestore()||!consented())return;
    if(!window.confirm(tr("Заменить только личный журнал попыток резервной копией? Текущие попытки будут заменены. Баллы и достижения не изменятся.","Replace only your personal attempt journal with the backup? Current attempts will be replaced. Points and achievements will not change.","用备份替换个人练习日志吗？当前练习记录将被替换。积分及成就不会改变。")))return;
    var selected=backupPreview,token=backupRead;backupBusy=true;
    backupSetMessage(tr("Ожидание безопасной записи…","Waiting for safe write…","正在等待安全写入…"));
    function finish(message,uncertain){if(token!==backupRead)return;clearBackup();backupSetMessage(message,uncertain);}
    function changed(){finish(tr("Восстановление отменено: данные или согласие изменились, либо хранилище недоступно. Новая запись не выполнена. Повторите предпросмотр.","Restore cancelled: data or consent changed, or storage is unavailable. No new write was made. Preview again.","恢复已取消：数据或同意状态已变化，或存储不可用。未执行新写入。请重新预览。"));}
    window.PP_PROGRESS.journalLock(function(){
      if(token!==backupRead)return;
      var current;
      try{current=currentBackupState();if(current.epoch!==selected.current.epoch||current.raw!==selected.current.raw||!canRestore())return changed();
        // Revalidate dates in case system time moved during preview.
        canonicalAttempts(selected.items,true);
      }catch(e){return changed();}
      var written=JSON.stringify({version:1,generation:current.epoch,attempts:selected.items});
      if(!safeSet(written)){
        // A failed setItem is atomic for compliant localStorage. If a fault
        // injection or nonstandard implementation changed it anyway, do
        // not declare preservation without a verified read.
        try{if(localStorage.getItem(KEY)===current.raw)return finish(tr("Не удалось записать копию. Прежние байты подтверждены.","Could not write backup. Previous bytes are confirmed unchanged.","无法写入备份。已确认原有数据未变化。"));}catch(e){}
        return finish(tr("Исход записи неизвестен. Проверьте журнал после повторного открытия. Успешное восстановление не подтверждено.","Write outcome unknown. Reopen and check the journal. Successful restore is not confirmed.","写入结果未知。请重新打开并检查日志。未确认恢复成功。"),true);
      }
      try{
        if(localStorage.getItem(CONSENT)!=="1"||generation()!==current.epoch){
          var removed=removeExact(written);load();render();
          return finish(removed?tr("Согласие или поколение изменилось. Восстановление не подтверждено.","Consent or generation changed. Restore not confirmed.","同意状态或代次已变化。未确认恢复。"):tr("Не удалось подтвердить удаление устаревшей записи. Проверьте хранилище и повторите сброс либо отключение.","Could not confirm removal of the obsolete write. Check storage and retry reset or opt-out.","无法确认已删除过时写入。请检查存储并重试重置或关闭保存。"));
        }
        if(localStorage.getItem(KEY)!==written||!consented())throw Error("Write uncertain");
      }catch(e){
        return finish(tr("Исход записи неизвестен. Проверьте журнал после повторного открытия. Успешное восстановление не подтверждено.","Write outcome unknown. Reopen and check the journal. Successful restore is not confirmed.","写入结果未知。请重新打开并检查日志。未确认恢复成功。"),true);
      }
      load();render();
      finish(tr("Личный журнал заменён; записанные байты подтверждены. Баллы и достижения не изменены.","Personal attempt history replaced; written bytes verified. Points and achievements unchanged.","个人练习日志已替换，写入数据已验证。积分及成就未变化。"));
    },changed);
  }
  if(backupRoot){
    backupRoot.addEventListener("change",function(e){if(e.target.id==="pp-backup-file"){var file=e.target.files[0];e.target.value="";if(file&&consented())previewBackup(file);}});
    backupRoot.addEventListener("click",function(e){
      if(e.target.id==="pp-backup-export"){
        try{var current=currentBackupState(),raw=backupText(current.items);
          if(new TextEncoder().encode(raw).length>BACKUP_LIMIT)throw Error("Backup too large");
          download("first-aid-private-attempt-backup.json",raw,"application/json;charset=utf-8");
          backupSetMessage(tr("Копия подготовлена для скачивания. Храните файл приватно.","Backup prepared for download. Keep the file private.","备份已准备下载。请私密保存文件。"));
        }catch(err){backupSetMessage(tr("Не удалось подготовить копию. Проверьте журнал, часы и разрешения хранилища.","Could not prepare backup. Check history, clock and storage permissions.","无法准备备份。请检查日志、时钟和存储权限。"));}
      }else if(e.target.id==="pp-backup-restore")restoreBackup();
      else if(e.target.id==="pp-backup-cancel"){clearBackup();backupSetMessage(tr("Отменено. Новая запись не выполнялась.","Cancelled. No new write was made.","已取消。未执行新写入。"));}
    });
  }
  function exportReport(){
    var report={version:1,generatedAt:new Date().toISOString(),disclaimer:tr("Учебная аналитика, не оценка клинической компетентности.","Learning analytics, not a clinical competence assessment.","学习分析不代表临床能力评估。"),referenceTrackingNote:tr("referenceOpened отмечает только зарегистрированный переход по ссылке справочника: true — зарегистрирован, false — не зарегистрирован, отсутствие поля — нет данных. Не доказывает чтение или отсутствие помощи и не меняет оценку.","referenceOpened records activation of the reference link only: true — recorded, false — not recorded, field absent — unknown. It does not prove reading or lack of assistance and does not change scores.","referenceOpened 仅记录参考链接操作：true — 已记录，false — 未记录，缺少字段 — 未知。该标记不能证明已阅读或未获得帮助，也不改变成绩。"),summary:summarize(),mistakes:mistakes().map(function(m){delete m.title;return m;}),attempts:snapshot().map(function(a){delete a.title;delete a.mix;delete a.attemptId;return a;})};
    download("first-aid-learning-report.json",JSON.stringify(report,null,2),"application/json;charset=utf-8");
  }
  function copyReport(){
    var value=teacherSummary();
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(value).then(function(){alert(tr("Рекомендации скопированы.","Recommendations copied.","建议已复制。"));}).catch(function(){alert(tr("Не удалось скопировать. Используйте экспорт отчёта.","Could not copy. Use report export.","无法复制，请导出报告。"));});
      return;
    }
    var prior=document.activeElement,field=document.createElement("textarea"),copied=false;
    field.value=value;field.readOnly=true;field.tabIndex=-1;field.className="pp-learning-status";
    field.setAttribute("aria-label",tr("Текст рекомендаций для копирования","Recommendations to copy","待复制建议"));
    document.body.appendChild(field);
    try{field.select();copied=document.execCommand("copy")===true;}catch(e){}
    field.remove();
    if(prior&&prior.isConnected&&typeof prior.focus==="function")prior.focus({preventScroll:true});
    alert(copied?tr("Рекомендации скопированы.","Recommendations copied.","建议已复制。"):
      tr("Не удалось скопировать. Используйте экспорт отчёта.","Could not copy. Use report export.","无法复制，请导出报告。"));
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
  document.addEventListener("pp:progress-reset",function(){experimentalPolicy=false;attempts=[];discardOld(true);render();});
  document.addEventListener("pp:progress-recheck",function(){load(true);render();});
  document.addEventListener("pp:progress-update",function(){
    if(!consented()){attempts=[];discardOld(false);}else load();
    render();
  });
  if(typeof window.addEventListener==="function"){
    window.addEventListener("storage",function(e){if(e.key===KEY||e.key===CONSENT||e.key===GENERATION||e.key===null){load();render();}});
    window.addEventListener("pageshow",function(e){if(e.persisted){load();render();}});
  }
  if(root){
    root.addEventListener("click",onRootClick);
    root.addEventListener("change",function(e){
      if(e.target&&e.target.id==="pp-adaptive-experiment"&&consented()&&!storageProblem&&!deletionProblem){
        experimentalPolicy=e.target.checked;
        Array.from(root.querySelectorAll('details[data-adaptive-details="due"],details[data-adaptive-details="later"]')).forEach(function(d){d.open=false;});
        render();
      }
    });
  }
  load();
  window.PP_ADAPTIVE={snapshot:snapshot,summary:summarize,recommendations:recommendations,plan:plan,mistakes:mistakes,teacherSummary:teacherSummary,parsePrivateBackup:parseBackup,render:render};
  render();
})();