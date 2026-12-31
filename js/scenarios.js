(function () {
  "use strict";

  function t(ru, en) {
    return window.PP && PP.t ? PP.t(ru, en) : ru;
  }

  var state = {
    bank: null,
    catalogStatus: "loading",
    missingAssignment: false,
    customIncidentFailure: "",
    topics: {},
    items: [],
    scenario: null,
    sceneId: null,
    path: [],
    finished: false,
    level: "all",
    selectedTopics: [],
    sort: "level",
    chainsOnly: false,
    query: "",
    limit: 24,
    timed: false,
    timerId: null,
    sceneStart: 0,
    openTime: 0,
    reported: false,
    mission: null,
    missionMode: "practice"
  };

  var catalogueReturnControl = null;
  var listPane = document.getElementById("pane-list");
  var playerPane = document.getElementById("pane-player");
  var listEl = document.getElementById("scn-list");
  var stageEl = document.getElementById("scn-stage");
  var capEl = document.getElementById("scn-caption");
  var choicesEl = document.getElementById("scn-choices");
  var badgeEl = document.getElementById("scn-badge");
  var noteEl = document.getElementById("scn-note");
  var debriefEl = document.getElementById("scn-debrief");
  var titleEl = document.getElementById("scn-title");
  var metaEl = document.getElementById("scn-meta");
  var studyPanel = document.getElementById("scn-study-reference");
  var studyLink = document.getElementById("scn-study-link");
  var studyStatus = document.getElementById("scn-study-status");
  // Private note stays in this ordinary practice tab only. It never enters
  // the result, statistics, storage or a separate learning/exam mission.
  var studyQuote = null;
  if (studyPanel && !window.PP_EMBEDDED && !location.pathname.startsWith("/assets/www/")) {
    var quoteLabel = document.createElement("label");
    quoteLabel.htmlFor = "scn-study-quote";
    quoteLabel.textContent = missionText("Какой фрагмент помог? Вставьте цитату и источник (не сохраняется).", "Which passage helped? Paste a quotation and source (not saved).", "哪段内容有帮助？粘贴引文及来源（不保存）。");
    quoteLabel.setAttribute("translate","no");
    studyQuote=document.createElement("textarea");
    studyQuote.id="scn-study-quote";studyQuote.rows=3;studyQuote.maxLength=1200;
    studyQuote.style.cssText="width:100%;max-width:100%;box-sizing:border-box;min-height:44px";
    studyQuote.setAttribute("translate","no");
    studyQuote.disabled=true;
    studyPanel.appendChild(quoteLabel);
    studyPanel.appendChild(studyQuote);
  }
  function clearStudyQuote() { if (studyQuote) studyQuote.value=""; }
  // Presentation-only ordinary practice hand preference. Button order, choice
  // identifiers, grading, focus order and actual decision handlers are untouched.
  var handWrap=null,handSelect=null;
  function applyPracticeHand() {
    if(!handSelect)return;
    var side=canOpenPracticeReference()?handSelect.value:"normal";
    choicesEl.querySelectorAll("button[data-choice],button[data-correct-step]").forEach(function(btn){
      btn.style.width=side==="normal"?"":"88%";
      btn.style.alignSelf=side==="left"?"flex-start":side==="right"?"flex-end":"";
      btn.style.minHeight=side==="normal"?"":"44px";
    });
  }
  if(choicesEl && !window.PP_EMBEDDED && !location.pathname.startsWith("/assets/www/")){
    handWrap=document.createElement("div");handWrap.className="pp-field";
    handWrap.style.cssText="margin:12px 20px;max-width:100%";handWrap.hidden=true;
    handWrap.setAttribute("translate","no");
    var handLabel=document.createElement("label");handLabel.htmlFor="scn-practice-hand";
    handLabel.textContent=missionText("Расположение кнопок","Button alignment","按钮排列");
    handSelect=document.createElement("select");handSelect.id="scn-practice-hand";
    handSelect.style.cssText="max-width:100%;min-height:44px";
    [["normal",missionText("Обычное","Default","默认")],["left",missionText("Для левой руки","Left hand","左手")],["right",missionText("Для правой руки","Right hand","右手")]].forEach(function(spec){var option=document.createElement("option");option.value=spec[0];option.textContent=spec[1];handSelect.appendChild(option);});
    handSelect.addEventListener("change",applyPracticeHand);
    handWrap.appendChild(handLabel);handWrap.appendChild(handSelect);
    choicesEl.insertAdjacentElement("afterend",handWrap);
    if(typeof MutationObserver!=="undefined")new MutationObserver(applyPracticeHand).observe(choicesEl,{childList:true});
  }
  function canOpenPracticeReference() {
    // All timed, assigned, controlled or exam missions remain unchanged.
    return Boolean(state.scenario && !state.finished && !state.mission && !state.timed && state.missionMode !== "exam");
  }
  // Language selection reloads the document. Only ordinary practice with
  // actual decisions or a private, in-memory note has anything to lose.
  // Mission/assignment/timed routes and checkpoint formats are untouched.
  window.PP_SCENARIO_PAGE = {hasUnsavedPractice:function(){
    if(!state.scenario||state.mission||state.timed||state.missionMode==="exam"||!playerPane||playerPane.hidden)return false;
    var unfinished=!state.finished||!!choicesEl.querySelector("[data-correct-step]");
    return unfinished&&(state.path.length>0||!!(studyQuote&&studyQuote.value.trim()));
  },isAssignedExamActive:function(){
    // Language selection is a reload, which the existing exam interruption
    // policy treats as a full discard. Report only the active assigned exam;
    // explicit exits and completed reports retain their existing behavior.
    return !!(state.mission&&state.mission.assigned&&state.mission.mode==="exam"&&playerPane&&!playerPane.hidden);
  },isTimedPracticeActive:function(){
    // Only a real countdown, not the catalogue preference. Non-keyed
    // practice series share this guard; controlled/keyed routes do not.
    // Read the existing deadline; do not extend, pause or expire it here.
    var m=state.mission,ordinary=!m&&state.timed;
    var series=m&&!m.session&&!m.assigned&&!m.incident&&m.mode==="practice"&&m.minutes>0;
    return !!(state.scenario&&(ordinary||series)&&state.deadline&&remaining()>0&&playerPane&&!playerPane.hidden);
  }};
  if (studyLink) studyLink.addEventListener("click", function (event) {
    if (!canOpenPracticeReference()) { event.preventDefault(); return; }
    // Records trusted link activation only, not a successful popup, reading,
    // assistance, or any change to the scenario's scoring.
    if (event.isTrusted && state.referenceTracked) state.referenceOpened = true;
    studyResumeActive = true;
    var saved = saveStudyResume();
    studyStatus.textContent = saved ? missionText("Путь сохранён до следующей загрузки этой вкладки (30 минут с последнего сохранения). Цитата не сохраняется.", "Route saved for a reload in this tab (30 minutes after last save). The quotation is not saved.", "路径已保存，可在此标签页重新加载（最后保存后30分钟内）。引文不保存。") : missionText("Вернитесь в эту вкладку после чтения. Хранилище недоступно; при обновлении путь не восстановится.", "Return to this tab after reading. Storage unavailable; reloading cannot restore the route.", "阅读后请返回此标签页。存储不可用，刷新后无法恢复路径。");
  });


  // Practice-only route checkpoint. It is not a trusted assessment, never
  // meets assigned/timed/exam routes, and holds no quote or learner identifier.
  var STUDY_RESUME_KEY = "pp-study-reference-route-v1";
  var STUDY_RESUME_TTL = 30 * 60 * 1000;
  var studyResumeActive = false;
  var studyForget = null;
  if(studyResumeSupported()){
    studyForget=document.createElement("button");studyForget.type="button";studyForget.className="btn secondary";
    studyForget.hidden=true;studyForget.textContent=missionText("Удалить сохранённый путь","Forget saved route","删除已保存路径");
    studyForget.addEventListener("click",function(){
      var erased=clearStudyResume();
      studyStatus.textContent=erased?missionText("Путь удалён; текущая тренировка остаётся открытой.","Saved route deleted; your current practice is still open.","已删除保存路径；当前练习仍然打开。"):
      missionText("Не удалось удалить путь из хранилища. Закройте вкладку, чтобы сбросить сеанс.","Storage did not allow deletion. Close this tab to discard the session.","存储不允许删除，请关闭标签页以清除会话。");
      studyLink.focus();
    });
    studyPanel.appendChild(studyForget);
  }
  function studyResumeSupported() {
    return Boolean(studyPanel && !window.PP_EMBEDDED && !location.pathname.startsWith("/assets/www/"));
  }
  function clearStudyResume() {
    studyResumeActive = false;
    if(studyForget)studyForget.hidden=true;
    if(studyResumeSupported())try { sessionStorage.removeItem(STUDY_RESUME_KEY); } catch (e) {return false;}
    return true;
  }
  function studyFingerprint(scn) {
    // Revision hint, not a signature. The route itself is replayed using the
    // currently loaded scenario bank; source trust remains a separate check.
    var bytes = JSON.stringify(scn), a=2166136261,b=5381;
    for(var i=0;i<bytes.length;i++){a=Math.imul(a^bytes.charCodeAt(i),16777619)>>>0;b=(Math.imul(b,33)^bytes.charCodeAt(i))>>>0;}
    return bytes.length+":"+a.toString(16)+":"+b.toString(16);
  }
  function studyId(value) { return typeof value==="string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value) && !["constructor","prototype","__proto__"].includes(value); }
  function buildStudyResume(data, bank, lang, now) {
    // Validate shape, time window, bank revision, original graph, permutations
    // and chronology. Never trust text, correctness or scoring from storage.
    if(!data || typeof data!=="object" || Array.isArray(data) || Object.keys(data).sort().join()!=="at,bank,fingerprint,id,lang,opened,path,perm,scene,v" || data.v!==1 || data.lang!==lang || data.bank!==bank.version || !studyId(data.id) || !studyId(data.scene))return null;
    if(!Number.isSafeInteger(data.at)||!Number.isSafeInteger(data.opened)||data.opened<=0||data.opened>data.at||data.at>now||now-data.at>STUDY_RESUME_TTL||data.at-data.opened>12*60*60*1000)return null;
    var scn=(bank.items||[]).find(function(item){return item.id===data.id;});
    if(!scn||!scn.scenes||studyFingerprint(scn)!==data.fingerprint||!Object.hasOwn(scn.scenes,data.scene)||!Object.hasOwn(scn.scenes,scn.start))return null;
    if(!Array.isArray(data.path)||data.path.length>200||!data.perm||typeof data.perm!=="object"||Array.isArray(data.perm)||Object.keys(data.perm).length>200)return null;
    var cursor=scn.start,path=[],visited=new Set([cursor]),lastAt=data.opened;
    for(var p=0;p<data.path.length;p++){
      var item=data.path[p],current=scn.scenes[cursor];
      if(!Array.isArray(item)||item.length!==4||item[0]!==cursor||!current||current.end||!Number.isInteger(item[1])||item[1]<0||!current.choices||item[1]>=current.choices.length||!Number.isSafeInteger(item[2])||item[2]<lastAt||item[2]>data.at||typeof item[3]!=="boolean")return null;
      var choice=current.choices[item[1]],next=choice.next;
      if(!studyId(next)||!Object.hasOwn(scn.scenes,next))return null;
      var target=scn.scenes[next],chain=Array.isArray(scn.steps)&&scn.steps.length>0;
      if(item[3]&&(!chain||choice.correct||!target.end))return null;
      path.push({sceneId:cursor,choiceIndex:item[1],text:choice.text,correct:!!choice.correct,comment:choice.comment,source:choice.source,at:item[2],elapsedSeconds:Math.max(0,Math.round((item[2]-lastAt)/1000)),repaired:item[3]});
      lastAt=item[2];
      cursor=next;visited.add(next);
      if(target.end){
        if(!target.continues)return null; // finished attempts never resume
        if(p+1<data.path.length||data.scene===target.continues){
          if(chain&&!choice.correct&&!item[3])return null;
          if(!studyId(target.continues)||!Object.hasOwn(scn.scenes,target.continues))return null;
          cursor=target.continues;visited.add(cursor);
        }
      }
    }
    if(cursor!==data.scene)return null;
    var perm={};
    for(var id of Object.keys(data.perm)){
      var order=data.perm[id],scene=scn.scenes[id],count=scene&&Array.isArray(scene.choices)?scene.choices.length:0;
      if(!studyId(id)||!visited.has(id)||!Object.hasOwn(scn.scenes,id)||!count||!Array.isArray(order)||order.length!==count||new Set(order).size!==count||order.some(function(i){return !Number.isInteger(i)||i<0||i>=count;}))return null;
      perm[id]=order.slice();
    }
    return {id:scn.id,sceneId:cursor,path:path,perm:perm,openTime:data.opened};
  }
  function saveStudyResume() {
    if(!studyResumeActive||!studyResumeSupported()||!canOpenPracticeReference()||!state.bank)return false;
    if(state.bankLang!==PP.getLang()){clearStudyResume();return false;}
    var now=Date.now(),data={v:1,lang:PP.getLang(),bank:state.bank.version,id:state.currentId,scene:state.sceneId,fingerprint:studyFingerprint(state.scenario),opened:state.openTime,at:now,perm:state.perm||{},path:state.path.map(function(p){return [p.sceneId,p.choiceIndex,p.at,!!p.repaired];})};
    try {
      var raw=JSON.stringify(data);
      if(raw.length>32768||!buildStudyResume(data,state.bank,data.lang,now))throw new Error("Invalid practice checkpoint");
      sessionStorage.setItem(STUDY_RESUME_KEY,raw);
      if(studyForget)studyForget.hidden=false;
      return true;
    } catch (e) { clearStudyResume(); return false; }
  }
  function readStudyResume(direct) {
    if(!studyResumeSupported())return null;
    try {
      var nav=window.performance&&typeof window.performance.getEntriesByType==="function"&&window.performance.getEntriesByType("navigation")[0];
      if(!nav||nav.type!=="reload"||state.mission||state.timed||state.missionMode==="exam"||state.bankLang!==PP.getLang())return null;
      var raw=sessionStorage.getItem(STUDY_RESUME_KEY);
      if(!clearStudyResume())return null; // do not restore an unconsumable checkpoint
      if(!raw||raw.length>32768)return null;
      var data=JSON.parse(raw);
      if(JSON.stringify(data)!==raw)return null; // canonical local JSON; reject duplicate keys / ambiguous input
      if(direct&&data.id!==direct)return null;
      return buildStudyResume(data,state.bank,PP.getLang(),Date.now());
    } catch(e) { return null; }
    finally { clearStudyResume(); } // one consumed route, never a stale later attempt
  }
  function syncStudyRoute() {
    if(!canOpenPracticeReference()){if(studyResumeActive)clearStudyResume();return;}
    if(studyResumeActive&&!saveStudyResume()&&studyStatus)studyStatus.textContent=missionText("Путь больше не сохранён. Не обновляйте вкладку.","Route is no longer saved. Keep this tab open.","路径不再保存，请勿刷新标签页。");
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var previous=Object.create(null);
  function choiceOrder(sceneId, scene) {
    if (!state.perm) state.perm = {};
    if (!state.perm[sceneId]) {
      var key=state.scenario.id+"-"+sceneId;
      var order=shuffle((scene.choices || []).map(function (_, i) { return i; }));
      if (previous[key]===order.join(",")) order.push(order.shift());
      previous[key]=order.join(",");
      state.perm[sceneId]=order;
      if(studyResumeActive && canOpenPracticeReference())syncStudyRoute();
    }
    return state.perm[sceneId];
  }

  var LEVEL_ORDER = { 1: 0, 2: 1, 3: 2 };
  var LEVEL_NAMES = {
    1: { ru: "Базовый", en: "Basic", zh: "基础" },
    2: { ru: "Средний", en: "Intermediate", zh: "中级" },
    3: { ru: "Сложный", en: "Advanced", zh: "高级" }
  };

  function levelCode(value) {
    if (value === 1 || value === 2 || value === 3) return value;
    var s = String(value == null ? "" : value).toLowerCase();
    if (s.indexOf("базов") !== -1 || s.indexOf("basic") !== -1 || s.indexOf("基础") !== -1) return 1;
    if (s.indexOf("средн") !== -1 || s.indexOf("intermediat") !== -1 || s.indexOf("中级") !== -1) return 2;
    if (s.indexOf("сложн") !== -1 || s.indexOf("advanc") !== -1 || s.indexOf("高级") !== -1) return 3;
    return 1;
  }

  function levelName(value) {
    var code = levelCode(value);
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    var names = LEVEL_NAMES[code];
    return names[lang] || names.ru;
  }

  function choicesReview(last) {
    if (!last || !last.sceneId) return "";
    var prev = state.scenario.scenes[last.sceneId];
    if (!prev || !prev.choices || prev.choices.length < 2) return "";
    var out = '<div class="scn-review"><h4>' + t("Разбор вариантов", "Option review") + "</h4>";
    var order = choiceOrder(last.sceneId, prev);
    order.forEach(function (orig) {
      var c = prev.choices[orig];
      var ok = !!c.correct;
      var chosen = c.text === last.text;
      out += '<div class="scn-review-item ' + (ok ? "ok" : "no") + '">' +
        '<div class="scn-review-head"><span class="scn-review-mark">' + (ok ? "✓" : "✕") + "</span>" +
        '<span class="scn-review-text">' + PP.escapeHtml(c.text) + "</span>" +
        (chosen ? '<span class="scn-review-pick">' + t("ваш выбор", "your choice") + "</span>" : "") +
        "</div>" +
        '<p class="scn-review-why">' + PP.escapeHtml(c.comment || "") + "</p>" +
        (c.source ? '<p class="scn-review-src">' + t("Источник: ", "Source: ") + PP.escapeHtml(c.source) + "</p>" : "") +
        "</div>";
    });
    out += "</div>";
    return out;
  }

  function stepPhrase(n, total, finished) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return "第 " + n + " 阶段，共 " + total + " 阶段" + (finished ? " · 复盘" : "");
    if (lang === "en") return "Stage " + n + " of " + total + (finished ? " · review" : "");
    return "Этап " + n + " из " + total + (finished ? " · разбор" : "");
  }

  function stagesWord(n) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return "阶段";
    if (lang === "en") return n === 1 ? "stage" : "stages";
    var tail = n % 100;
    if (tail >= 11 && tail <= 14) return "этапов";
    tail = n % 10;
    if (tail === 1) return "этап";
    if (tail >= 2 && tail <= 4) return "этапа";
    return "этапов";
  }

  function ofTotal(a, b) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return a + " / " + b;
    if (lang === "en") return a + " of " + b;
    return a + " из " + b;
  }

  function qualityCount(correct, total) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return "正确决策：" + correct + " / " + total;
    if (lang === "en") return "Correct decisions: " + correct + " of " + total;
    return "Верных решений: " + correct + " из " + total;
  }

  function levelClass(level) {
    var code = levelCode(level);
    return code === 3 ? "hard" : code === 2 ? "mid" : "base";
  }

  function recommendNext(correct, total) {
    var scn = state.scenario;
    if (!scn || !state.items.length) return null;
    var currentLevel = levelCode(scn.level);
    var pct = total ? correct / total : 0;
    var targetLevel = pct >= 1 ? Math.min(3, currentLevel + 1) : pct < 0.66 ? Math.max(1, currentLevel - 1) : currentLevel;
    function pool(filterLevel, sameTopic) {
      return state.items.filter(function (s) {
        if (s.id === scn.id) return false;
        if (!matches(s) || (s.baseId||s.id)===(scn.baseId||scn.id)) return false;
        if (sameTopic && s.topic !== scn.topic) return false;
        if (filterLevel && levelCode(s.level) !== targetLevel) return false;
        return true;
      });
    }
    var list = pool(true, true);
    if (!list.length) list = pool(false, true);
    if (!list.length) list = pool(true, false);
    if (!list.length) list = pool(false, false);
    return list.length ? list[0] : null;
  }

  function matches(s) {
    if (state.level !== "all" && levelCode(s.level) !== Number(state.level)) return false;
    if (state.selectedTopics.length && !state.selectedTopics.includes(s.topic)) return false;
    if (state.chainsOnly && !(s.steps && s.steps.length)) return false;
    if (!state.query) return true;
    var q = PP.normalizeText(state.query);
    var hay = PP.normalizeText(s.title + " " + (s.description || "") + " " + (state.topics[s.topic] || ""));
    return hay.indexOf(q) !== -1;
  }

  function card(s) {
    var topic = state.topics[s.topic] || "";
    return (
      '<article class="scn-card">' +
      '<a class="thumb" href="#" data-open="' + PP.escapeHtml(s.id) + '">' +
      picture(s,s.start,true) + '<span class="lab-sr">'+PP.escapeHtml(s.title)+'</span></a>' +
      '<div class="body">' +
      '<div class="scn-tags"><span class="lvl lvl-' + levelClass(s.level) + '">' + PP.escapeHtml(levelName(s.level)) + "</span>" +
      (topic ? '<span class="scn-topic">' + PP.escapeHtml(topic) + "</span>" : "") +
      (s.steps && s.steps.length ? '<span class="scn-chain">' + s.steps.length + " " + stagesWord(s.steps.length) + "</span>" : "") +
      "</div>" +
      "<h3 role=\"heading\" aria-level=\"2\">" + PP.escapeHtml(s.title) + "</h3>" +
      '<p class="scn-desc">' + PP.escapeHtml(s.description || "") + "</p>" +
      '<button class="btn" type="button" data-open="' + PP.escapeHtml(s.id) + '">' +
      (s.steps && s.steps.length ? missionText("Пройти цепочку", "Play sequence", "开始情景链") : missionText("Разобрать", "Review", "开始分析")) + "</button>" +
      '<label class="lab-pick"><input type="checkbox" data-pick="'+s.id+'" '+(PP_LAB.checked(s.id)?"checked":"")+'>'+missionText("В мою серию","Add to my set","加入我的练习组")+'</label></div></article>'
    );
  }

  function missionText(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  function startMission(size) {
    var ids=sample(size);
    if(!ids.length) return;
    state.mission={ids:ids,index:0,results:[],startedAt:Date.now(),size:ids.length,mode:state.missionMode};
    document.body.classList.toggle("mission-exam", state.mission.mode === "exam");
    openScenario(state.mission.ids[0]);
  }

  function startIncident(size) {
    var pool = PP_ROUTES.sample(state.items.filter(matches),state.selectedTopics,size,shuffle);
    if (!pool.length) return;
    var count = Math.min(size, pool.length);
    if (!count) return;
    state.mission = { ids: pool.slice(0, count).map(function (item) { return item.id; }), index: 0, results: [], startedAt: Date.now(), size: count, recordedFor: null, mode: state.missionMode, incident: true, teamRoles: {}, resources: {}, eventLog: [] };
    document.body.classList.toggle("mission-exam", state.mission.mode === "exam");
    openScenario(state.mission.ids[0]);
  }

  function startAssignedMission(assignment,focusPlayer,preserveScroll) {
    var code = "";
    try { code = String(sessionStorage.getItem("pp-learner-code-v1") || "").trim(); } catch (error) {}
    var ids = assignment && Array.isArray(assignment.scenarioIds) ? assignment.scenarioIds : [];
    if (!assignment || assignment.kind !== "pp-learner-assignment" || assignment.version !== 1 ||
        typeof assignment.assignmentId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(assignment.assignmentId) ||
        (assignment.lessonId != null && (typeof assignment.lessonId !== "string" || !/^[a-z0-9-]{1,48}$/i.test(assignment.lessonId))) ||
        (assignment.groupLabel != null && (typeof assignment.groupLabel !== "string" || assignment.groupLabel.length > 60)) ||
        typeof assignment.title !== "string" || !assignment.title.trim() || assignment.title.length > 120 ||
        !/^[\p{L}\p{N}._-]{1,24}$/u.test(code) || ids.length < 2 || ids.length > 5 ||
        ids.some(function (id) { return typeof id !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(id) || !state.items.some(function (item) { return item.id === id; }); } ) ||
        ids.filter(function (id, index) { return ids.indexOf(id) === index; }).length !== ids.length) return false;
    state.mission = {
      ids: ids.slice(), index: 0, results: [], startedAt: Date.now(), size: ids.length,
      recordedFor: null, mode: assignment.mode === "exam" ? "exam" : "practice", assigned: true,
      assignmentId: assignment.assignmentId, assignmentTitle: assignment.title.trim(),
      lessonId: assignment.lessonId || "", groupLabel: String(assignment.groupLabel || "").trim(),
      studentCode: code, customTitle: assignment.title.trim(), customBriefing: String(assignment.briefing || "").slice(0, 600)
    };
    document.body.classList.toggle("mission-exam", state.mission.mode === "exam");
    var mission = state.mission;
    try {
      var saved = JSON.parse(sessionStorage.getItem("pp-learner-checkpoint-v1"));
      if (saved && saved.assignmentId === mission.assignmentId && saved.studentCode === code &&
          saved.mode === mission.mode && saved.lessonId === mission.lessonId && saved.results.length <= ids.length &&
          saved.results.every(function (item, index) { return item.id === ids[index]; })) {
        var restored = Object.assign({}, mission, { results: saved.results, startedAt: saved.startedAt });
        window.PP_CLASSROOM_CORE.parseScenarioMissionResult(JSON.stringify(assignedReport(restored)));
        mission.results = saved.results;
        mission.startedAt = saved.startedAt;
        mission.index = mission.results.length;
        mission.historySaved = !!saved.historySaved;
      }
    } catch (error) {
      if (!window.confirm(missionText("Не удалось восстановить попытку. Начать задание заново?", "Cannot restore this attempt. Start again?", "无法恢复进度，是否重新开始？"))) return false;
    }
    if (mission.index === ids.length) {
      listPane.hidden = true;
      playerPane.hidden = false;
      renderMissionSummary(preserveScroll);
      if(focusPlayer&&titleEl){
        titleEl.tabIndex=-1;titleEl.focus({preventScroll:true});
        // The completed summary hides the player tools, so an enlarged
        // sticky header can cover its title even at the normal scroll offset.
        var bar=document.querySelector(".topbar"),top=titleEl.getBoundingClientRect().top;
        if(bar&&top<bar.getBoundingClientRect().bottom)
          window.scrollBy({top:top-bar.getBoundingClientRect().bottom-8,behavior:"instant"});
      }
    } else openScenario(ids[mission.index],focusPlayer,null,preserveScroll);
    return true;
  }

  function startCustomIncident(templateId) {
    state.customIncidentFailure="";
    var saved;
    try {
      var raw=localStorage.getItem("pp-teacher-incidents-v1");
      if(raw===null)return false;
      // Direct links must obey the same persisted JSON ambiguity guard as
      // the teacher's control board. Never rewrite a rejected raw template.
      if(!window.PP_CLASSROOM_CORE||typeof window.PP_CLASSROOM_CORE.parseStoredJson!=="function")throw new Error("template reader unavailable");
      saved=window.PP_CLASSROOM_CORE.parseStoredJson(raw);
      if(!saved||saved.version!==1||!Array.isArray(saved.templates))throw new Error("template format");
    } catch(error) {state.customIncidentFailure="technical";return false;}
    var template = saved.templates.find(function (item) { return item && item.id === templateId; });
    if(!template)return false;
    if(!Array.isArray(template.casualties)){state.customIncidentFailure="technical";return false;}
    var ids = template.casualties.slice(0, 5).map(function (item) { return String(item && item.scenarioId || ""); })
      .filter(function (id) { return state.items.some(function (scenario) { return scenario.id === id; }); });
    if (ids.length < 2) {state.customIncidentFailure="technical";return false;}
    var teamSize = Math.max(2, Math.min(8, Number(template.teamSize) || 4));
    var roles = {};
    ["coordinator", "emergency_contact", "access_guide", "recorder"].forEach(function (key) {
      var value = String(template.roles && template.roles[key] || "");
      roles[key] = /^\d+$/.test(value) && Number(value) <= teamSize ? value : "";
    });
    var resources = {};
    ["communication", "first_aid_kit", "aed", "access"].forEach(function (key) {
      var value = String(template.resources && template.resources[key] || "unknown");
      resources[key] = ["unknown", "available", "unavailable"].indexOf(value) !== -1 ? value : "unknown";
    });
    var plannedEvents = Array.isArray(template.events) ? template.events.slice(0, 30).map(function (event, index) {
      return { minute: Math.max(0, Math.min(240, Math.round(Number(event && event.minute) || 0))),
        text: String(event && event.text || "").slice(0, 180), order: index };
    }).filter(function (event) { return event.text.trim(); }).sort(function (a, b) {
      return a.minute - b.minute || a.order - b.order;
    }).map(function (event) { return { minute: event.minute, text: event.text }; }) : [];
    state.mission = {
      ids: ids, index: 0, results: [], startedAt: Date.now(), size: ids.length,
      recordedFor: null, mode: state.missionMode, incident: true, custom: true,
      customId: String(template.id), customTitle: String(template.title || "Учебное происшествие").slice(0, 120),
      customBriefing: String(template.briefing || "").slice(0, 600), teamSize: teamSize,
      teamRoles: roles, resources: resources, eventLog: [], plannedEvents: plannedEvents,
      customEventTotal: plannedEvents.length
    };
    document.body.classList.toggle("mission-exam", state.mission.mode === "exam");
    openScenario(ids[0]);
    return true;
  }

  function recordIncidentEvent(text, plannedMinute) {
    var mission = state.mission;
    if (!mission || !mission.incident || !text) return;
    if (!mission.eventLog) mission.eventLog = [];
    var entry = { text: String(text).slice(0, 180), timestamp: Date.now(), elapsedSeconds: Math.max(0, Math.round((Date.now() - mission.startedAt) / 1000)) };
    if (plannedMinute !== null && plannedMinute !== undefined) entry.plannedMinute = Math.max(0, Math.min(240, Number(plannedMinute) || 0));
    mission.eventLog.push(entry);
    if (mission.eventLog.length > 100) mission.eventLog.shift();
  }

  function incidentElapsed(seconds) {
    var value = Math.max(0, Number(seconds) || 0);
    return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
  }

  function renderIncidentBoard() {
    var mission = state.mission;
    if (!mission || !mission.incident) return "";
    var pending = mission.ids.map(function (id, index) { return { id: id, index: index }; }).filter(function (item) {
      return !mission.results.some(function (r) { return r.id === item.id; });
    });
    if (!state.reported && state.currentId) pending = pending.filter(function (item) { return item.id !== state.currentId; });
    var buttons = pending.map(function (item) {
      var scenario = state.items.filter(function (x) { return x.id === item.id; })[0];
      return '<button type="button" class="btn secondary incident-case-btn" data-incident-open="' + item.index + '"><span>' + missionText("Пострадавший ", "Casualty ", "伤者 ") + (item.index + 1) + '</span><small>' + PP.escapeHtml(scenario ? scenario.title : item.id) + '</small></button>';
    }).join("");
    var done = mission.results.length;
    var roles = [
      ["coordinator", "Координатор", "Coordinator", "协调员"],
      ["emergency_contact", "Связь с экстренными службами", "Emergency-services contact", "紧急服务联络员"],
      ["access_guide", "Встреча и сопровождение служб", "Meet and guide responders", "接应并引导救援人员"],
      ["recorder", "Фиксация времени и событий", "Time and event recorder", "时间与事件记录员"]
    ];
    var roleRows = roles.map(function (role) {
      var options = '<option value="">' + missionText("Не назначено", "Unassigned", "未分配") + '</option>';
      for (var n = 1; n <= (mission.teamSize || 4); n++) options += '<option value="' + n + '"' + (String(mission.teamRoles[role[0]] || "") === String(n) ? " selected" : "") + '>' + missionText("Участник ", "Team member ", "队员 ") + n + '</option>';
      return '<label class="incident-role-row"><span>' + missionText(role[1], role[2], role[3]) + '</span><select data-team-role="' + role[0] + '" aria-label="' + missionText(role[1], role[2], role[3]) + '">' + options + '</select></label>';
    }).join("");
    var resourceList = [
      ["communication", "Средства связи", "Communication equipment", "通信设备"],
      ["first_aid_kit", "Аптечка первой помощи", "First-aid kit", "急救包"],
      ["aed", "АНД (если доступен)", "AED (if available)", "自动体外除颤器（如有）"],
      ["access", "Доступ к месту происшествия", "Access to the incident site", "事故现场通道"]
    ];
    var resourceRows = resourceList.map(function (item) {
      var value = mission.resources[item[0]] || "unknown";
      return '<label class="incident-resource-row"><span>' + missionText(item[1], item[2], item[3]) + '</span><select data-team-resource="' + item[0] + '" aria-label="' + missionText(item[1], item[2], item[3]) + '"><option value="unknown"' + (value === "unknown" ? " selected" : "") + '>' + missionText("Не проверено", "Not checked", "未检查") + '</option><option value="available"' + (value === "available" ? " selected" : "") + '>' + missionText("Доступно", "Available", "可用") + '</option><option value="unavailable"' + (value === "unavailable" ? " selected" : "") + '>' + missionText("Недоступно", "Unavailable", "不可用") + '</option></select></label>';
    }).join("");
    var hasPlannedEvents = mission.custom && mission.plannedEvents && mission.plannedEvents.length;
    var finish = (!state.reported || pending.length || hasPlannedEvents) ? "" : '<button type="button" class="btn" data-incident-finish="1">' + missionText("Подвести итоги происшествия", "Complete incident report", "生成事件报告") + '</button>';
    var presets = [
      ["extra_member", "Прибыл дополнительный участник", "An additional team member arrived", "新增一名队员"],
      ["contact_ready", "Связь с экстренными службами установлена", "Contact with emergency services established", "已与紧急服务建立联系"],
      ["responders_guided", "Прибывшие службы встречены и сопровождаются", "Responders met and guided to the site", "已接应并引导救援人员"],
      ["resource_prepared", "Учебный ресурс подготовлен к передаче", "Training resource prepared for handover", "训练资源已准备交接"]
    ];
    var eventButtons = presets.map(function (item) { return '<button type="button" class="btn secondary incident-event-btn" data-incident-event="' + item[0] + '">' + missionText(item[1], item[2], item[3]) + '</button>'; }).join("");
    var eventRows = (mission.eventLog || []).slice().reverse().map(function (item) {
      var planLabel = item.plannedMinute !== undefined ? ' <small>(' + missionText("план +", "planned +", "计划 +") + item.plannedMinute + ' ' + missionText("мин.", "min", "分钟") + ')</small>' : "";
      return '<li><time>' + incidentElapsed(item.elapsedSeconds) + '</time><span>' + PP.escapeHtml(item.text) + planLabel + '</span></li>';
    }).join("");
    var customIntro = mission.custom ? '<div class="incident-custom-intro"><h3>' + PP.escapeHtml(mission.customTitle || "") + '</h3>' + (mission.customBriefing ? '<p>' + PP.escapeHtml(mission.customBriefing) + '</p>' : '') + '</div>' : "";
    var nextPlanned = mission.custom && mission.plannedEvents && mission.plannedEvents.length ? mission.plannedEvents[0] : null;
    var plannedPanel = nextPlanned ? '<div class="incident-planned-panel"><p>' + missionText("Следующая вводная готова к раскрытию преподавателем. Текст скрыт до нажатия.", "The next update is ready for the instructor to reveal. Its text stays hidden until selected.", "下一条情况已准备好，由教师决定何时揭示。点击前隐藏内容。") + '</p><button type="button" class="btn secondary" data-incident-reveal="1">' + missionText("Показать следующую вводную", "Reveal next update", "揭示下一条情况") + ' · +' + nextPlanned.minute + ' ' + missionText("мин.", "min", "分钟") + '</button><span>' + mission.plannedEvents.length + ' / ' + mission.customEventTotal + '</span></div>' : (mission.custom ? '<div class="incident-planned-panel">' + missionText("Все запланированные вводные раскрыты.", "All planned updates have been revealed.", "所有计划情况均已揭示。") + '</div>' : "");

    var timeline = '<section class="incident-timeline"><div class="incident-timeline-head"><h3>' + missionText("Хронология происшествия", "Incident timeline", "事件时间线") + '</h3><span>' + (mission.eventLog || []).length + '</span></div><p>' + missionText("Фиксируйте организационные вводные по мере их появления. Записи не меняют состояние пострадавших и не оцениваются как медицинские решения.", "Record coordination updates as they occur. Entries do not change casualty states or score medical decisions.", "记录现场协调进展。记录不会改变伤者状态，也不作为医疗决策评分。") + '</p>' + plannedPanel + '<div class="incident-event-presets">' + eventButtons + '</div><div class="incident-custom-event"><label for="incident-event-note">' + missionText("Своя вводная / заметка преподавателя", "Custom update / instructor note", "自定义情况 / 教师备注") + '</label><div><input id="incident-event-note" type="text" maxlength="180" data-incident-note placeholder="' + missionText("Кратко опишите событие", "Briefly describe the update", "简要描述事件") + '"><button type="button" class="btn" data-incident-event-custom="1">' + missionText("Добавить", "Add", "添加") + '</button></div></div><ol class="incident-event-list">' + (eventRows || '<li class="incident-event-empty">' + missionText("События пока не зафиксированы.", "No events recorded yet.", "尚无事件记录。") + '</li>') + '</ol></section>';
    return '<section class="incident-board">' + customIntro + '<div class="incident-board-head"><strong>' + (mission.custom ? PP.escapeHtml(mission.customTitle || "") : missionText("Обзор происшествия", "Incident overview", "事件概览")) + '</strong><span>' + done + " / " + mission.ids.length + '</span></div><p>' + missionText("Выберите следующего пострадавшего. Порядок выбора не оценивается и не является медицинской сортировкой.", "Choose the next casualty to review. Selection order is not scored and is not medical triage.", "选择下一位伤者进行练习。选择顺序不计分，也不构成医疗检伤分类。") + '</p><div class="incident-coordination"><h3>' + missionText("Координация команды", "Team coordination", "团队协调") + '</h3><p>' + missionText("Распределите организационные роли и отметьте доступность ресурсов. Это учебная запись, она не оценивает медицинские приоритеты.", "Assign coordination roles and record resource availability. This is a training log, not an assessment of medical priorities.", "分配协调角色并记录资源可用性。这是训练记录，不评估医疗优先级。") + '</p><div class="incident-role-grid">' + roleRows + '</div><h4>' + missionText("Ресурсы и условия", "Resources and conditions", "资源与现场条件") + '</h4><div class="incident-resource-grid">' + resourceRows + '</div></div>' + timeline + '<div class="incident-case-list">' + buttons + '</div>' + finish + '</section>';
  }

  function advanceMission(event) {
    var moveFocus = keepSceneFocus(event, event.currentTarget);
    if (!state.mission) return;
    if (state.mission.incident) {
      if (state.mission.results.length >= state.mission.ids.length) renderMissionSummary();
      return;
    }
    if (state.mission.index + 1 < state.mission.ids.length) {
      state.mission.index += 1;
      openScenario(state.mission.ids[state.mission.index], moveFocus);
    } else {
      renderMissionSummary();
      if (moveFocus) focusSceneContent(titleEl);
    }
  }

  function saveCheckpoint(mission) {
    if (!mission.assigned) return;
    try {
      var raw = JSON.stringify({
        assignmentId: mission.assignmentId, lessonId: mission.lessonId, studentCode: mission.studentCode,
        mode: mission.mode, startedAt: mission.startedAt, results: mission.results, historySaved: !!mission.historySaved
      });
      sessionStorage.setItem("pp-learner-checkpoint-v1", raw);
      if (sessionStorage.getItem("pp-learner-checkpoint-v1") !== raw) throw new Error("Learner checkpoint write not verified");
    } catch (error) {
      mission.unsaved = true;
    }
  }

  function assignedReport(mission) {
    var completedAt = mission.results[mission.results.length - 1].completedAt;
    var result = {
      kind: "pp-scenario-mission-result", version: 1, reportId: "r-" + mission.startedAt.toString(36), assignmentId: mission.assignmentId,
      lessonId: mission.lessonId || "", groupLabel: mission.groupLabel || "",
      assignmentTitle: mission.assignmentTitle, studentCode: mission.studentCode,
      startedAt: mission.startedAt, completedAt: completedAt,
      elapsedSeconds: Math.max(0, Math.min(86400, Math.round((completedAt - mission.startedAt) / 1000))),
      results: mission.results.map(function (item) {
        return {
          scenarioId: item.id, title: item.title, level: item.level, chain: !!item.chain,
          correct: item.correct, total: item.total, timed: !!item.timed,
          elapsedSeconds: item.elapsedSeconds, completedAt: item.completedAt || completedAt,
          decisions: item.decisions || []
        };
      })
    };
    if (!result.lessonId) delete result.lessonId;
    return result;
  }

  function exportAssignedMissionResult() {
    var mission = state.completedMission;
    if (!mission || !mission.assigned || mission.results.length !== mission.ids.length) return;
    var payload = assignedReport(mission);
    var url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
    var link = document.createElement("a"); link.href = url; link.download = "otchet-missii-" + mission.studentCode + ".json";
    link.hidden = true; document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function saveLearnerHistory(mission) {
    if (!mission || !mission.assigned || !mission.results || !mission.results.length) return;
    if (mission.historySaved) return;
    try { if (sessionStorage.getItem("pp-learner-save") !== "1") return; }
    catch (error) { mission.historyError = true; return; }
    var total = 0, correct = 0;
    var results = mission.results.map(function (item) {
      var itemTotal = Math.max(0, Number(item.total) || 0), itemCorrect = Math.max(0, Number(item.correct) || 0);
      total += itemTotal; correct += itemCorrect;
      return { scenarioId: String(item.id || "").slice(0, 48), title: String(item.title || "Ситуация").slice(0, 120),
        correct: itemCorrect, total: itemTotal, percent: itemTotal ? Math.round(itemCorrect / itemTotal * 100) : 0 };
    });
    var summary = assignedReport(mission);
    var record = { assignmentId: mission.assignmentId, title: String(mission.assignmentTitle || "Учебное задание").slice(0, 120),
      studentCode: mission.studentCode, completedAt: summary.completedAt, elapsedSeconds: summary.elapsedSeconds,
      percent: total ? Math.round(correct / total * 100) : 0, results: results };
    try {
      window.PP_LEARNER_HISTORY.append(record);
      mission.historySaved = true;
      saveCheckpoint(mission);
    } catch (error) {
      mission.historyError = true;
      /* История необязательна: её недоступность не должна мешать просмотру или экспорту отчёта. */
    }
  }

  function renderMissionSummary(preserveScroll) {
    var mission = state.mission;
    if (!mission) return;
    stopClock();
    document.getElementById("scn-steps").hidden=true;
    document.getElementById("lab-player-tools").hidden=true;
    noteEl.hidden=true;
    saveLearnerHistory(mission);
    var total = 0, correct = 0;
    mission.results.forEach(function (r) { total += r.total; correct += r.correct; });
    var pct = total ? Math.round(correct / total * 100) : 0;
    var elapsed = mission.assigned ? assignedReport(mission).elapsedSeconds : Math.max(0, Math.round((Date.now() - mission.startedAt) / 1000));
    var rows = mission.results.map(function (r, i) {
      var score = r.total ? Math.round(r.correct / r.total * 100) : 0;
      var review = mission.mode === "exam" || mission.assigned ? '<details class="mission-review"><summary>' + missionText("Разбор ответов", "Review answers", "答案复盘") + '</summary><ol>' + (r.decisions || []).map(function (d) { return '<li><strong class="' + (d.correct ? "ok" : "fail") + '">' + (d.correct ? "✓ " : "✕ ") + PP.escapeHtml(d.text) + '</strong><p>' + PP.escapeHtml(d.comment || "") + '</p><small>' + missionText("Время на решение: ", "Decision time: ", "决策用时：") + fmtTime(Math.max(0, Number(d.elapsedSeconds) || 0)) + '</small>' + (d.source ? '<p><small>' + missionText("Источник: ", "Source: ", "来源：") + PP.escapeHtml(d.source) + '</small></p>' : "") + '</li>'; }).join("") + '</ol></details>' : "";
      return '<li class="mission-result-item"><div class="mission-result-row"><span class="mission-result-number">' + (i + 1) + '</span><span class="mission-result-title">' + PP.escapeHtml(r.title) + '</span><strong>' + score + '%</strong><span class="mission-result-detail">' + r.correct + '/' + r.total + '</span></div>' + review + '</li>';
    }).join("");
    titleEl.textContent = (mission.custom || mission.assigned) ? (mission.customTitle + " — " + missionText("итоги", "results", "结果")) : missionText("Итоги учебной миссии", "Training mission results", "训练任务结果");
    if (metaEl) metaEl.innerHTML = '<span class="mission-tag">' + missionText("Завершено", "Completed", "已完成") + '</span>';
    badgeEl.textContent = missionText("Миссия завершена", "Mission complete", "任务完成");
    stageEl.innerHTML = '<div class="mission-finish-mark" aria-hidden="true">✓</div><span class="badge" id="scn-badge">' + missionText("Миссия завершена", "Mission complete", "任务完成") + '</span>';
    badgeEl = document.getElementById("scn-badge");
    capEl.textContent = missionText("Серия ситуаций завершена. Ниже — сводный результат; он рассчитан по учебным вариантам ответов и не является оценкой реальной готовности к оказанию помощи.", "The scenario series is complete. The summary reflects the training answer key and is not a measure of real-world first-aid competence.", "训练情景系列已完成。以下结果依据练习答案计算，不代表真实急救能力评估。");
    var coordinationReport = "";
    if (mission.incident) {
      var roleNames = { coordinator: ["Координатор", "Coordinator", "协调员"], emergency_contact: ["Связь с экстренными службами", "Emergency-services contact", "紧急服务联络员"], access_guide: ["Встреча и сопровождение служб", "Meet and guide responders", "接应并引导救援人员"], recorder: ["Фиксация времени и событий", "Time and event recorder", "时间与事件记录员"] };
      var resourceNames = { communication: ["Средства связи", "Communication equipment", "通信设备"], first_aid_kit: ["Аптечка первой помощи", "First-aid kit", "急救包"], aed: ["АНД", "AED", "自动体外除颤器"], access: ["Доступ к месту", "Site access", "现场通道"] };
      var roleReport = Object.keys(roleNames).map(function (key) { var v = mission.teamRoles[key]; return '<li>' + missionText(roleNames[key][0], roleNames[key][1], roleNames[key][2]) + ': <strong>' + (v ? missionText("Участник ", "Team member ", "队员 ") + v : missionText("Не назначено", "Unassigned", "未分配")) + '</strong></li>'; }).join("");
      var resourceReport = Object.keys(resourceNames).map(function (key) { var v = mission.resources[key] || "unknown"; var labels = { unknown: ["Не проверено", "Not checked", "未检查"], available: ["Доступно", "Available", "可用"], unavailable: ["Недоступно", "Unavailable", "不可用"] }; return '<li>' + missionText(resourceNames[key][0], resourceNames[key][1], resourceNames[key][2]) + ': <strong>' + missionText(labels[v][0], labels[v][1], labels[v][2]) + '</strong></li>'; }).join("");
      var eventReport = (mission.eventLog || []).map(function (item) {
        var planLabel = item.plannedMinute !== undefined ? ' <small>(' + missionText("план +", "planned +", "计划 +") + item.plannedMinute + ' ' + missionText("мин.", "min", "分钟") + ')</small>' : "";
        return '<li><time>' + incidentElapsed(item.elapsedSeconds) + '</time><span>' + PP.escapeHtml(item.text) + planLabel + '</span></li>';
      }).join("");
      coordinationReport = '<section class="incident-report"><h3>' + missionText("Журнал координации", "Coordination log", "协调记录") + '</h3><div class="incident-report-grid"><div><h4>' + missionText("Роли", "Roles", "角色") + '</h4><ul>' + roleReport + '</ul></div><div><h4>' + missionText("Ресурсы и условия", "Resources and conditions", "资源与现场条件") + '</h4><ul>' + resourceReport + '</ul></div></div><h4>' + missionText("Хронология событий", "Event timeline", "事件时间线") + '</h4><ol class="incident-event-list">' + (eventReport || '<li>' + missionText("События не зафиксированы.", "No events recorded.", "尚无事件记录。") + '</li>') + '</ol></section>';
    }
    var learnerExport = mission.assigned ? '<div class="learner-result-export"><p>' + missionText("Передайте единый файл преподавателю. Он импортирует все ситуации в журнал под вашим кодом.", "Send one file to your instructor. All scenarios will be imported under your learner code.", "将一个文件交给教师。所有情景将按您的学员代码导入记录。") + '</p><button class="btn" type="button" data-mission-export="1">' + missionText("Скачать общий отчёт для преподавателя", "Download combined instructor report", "下载教师综合报告") + '</button></div>' : "";
    choicesEl.innerHTML = '<section class="mission-summary"><div class="mission-score"><strong>' + pct + '%</strong><span>' + correct + ' / ' + total + ' ' + missionText("верных решений", "correct decisions", "个正确决策") + '</span></div><div class="mission-stats"><span>' + missionText("Ситуаций", "Scenarios", "情景") + '<b>' + mission.results.length + '</b></span><span>' + missionText("Время", "Time", "用时") + '<b>' + fmtTime(elapsed) + '</b></span></div>' + learnerExport + '<ol class="mission-results">' + rows + '</ol>' + coordinationReport + '<div class="btn-row"><button class="btn" type="button" data-mission-retry="' + mission.size + '">' + missionText("Новая миссия", "New mission", "新任务") + '</button><button class="btn secondary" type="button" data-mission-back="1">' + missionText("К ситуациям", "Back to scenarios", "返回情景列表") + '</button></div></section>';
    debriefEl.innerHTML = "";
    document.body.classList.remove("mission-exam");
    if (mission.minutes) {
      choicesEl.querySelector("[data-mission-retry]").removeAttribute("data-mission-retry");
      choicesEl.querySelector(".btn-row button").onclick=()=>startSet({ids:mission.ids,minutes:mission.minutes});
    }
    if (mission.assigned) {
      var retry = choicesEl.querySelector("[data-mission-retry]");
      retry.outerHTML = '<a class="btn secondary" href="learner.html">' + missionText("К заданию курсанта", "Back to the learner assignment", "返回学员任务") + '</a>';
      var panel = choicesEl.querySelector(".learner-result-export");
      var info = document.createElement("strong");
      info.textContent = [mission.groupLabel, mission.studentCode, mission.mode === "exam" ? missionText("Экзамен","Exam","考试") : missionText("Тренировка","Practice","练习")].filter(Boolean).join(" · ");
      panel.prepend(info);
      if (mission.historyError && !mission.unsaved) panel.insertAdjacentHTML("beforeend", '<p role="alert">' + missionText(
        "Не удалось подтвердить сохранение результата в истории. Скачайте отчёт сейчас. После восстановления хранилища откройте итог заново в этой вкладке.",
        "The result could not be verified as saved in history. Download the report now. When storage is restored, reopen the result in this tab.",
        "无法确认结果已保存到历史记录。请立即下载报告。存储恢复后，请在此标签页重新打开结果。") + '</p>');
      if (mission.unsaved) panel.insertAdjacentHTML("beforeend", '<p role="alert">' + missionText("Не удалось подтвердить сохранение всех данных. Скачайте отчёт сейчас.", "Saving all data could not be verified. Download the report now.", "无法确认所有数据已保存，请立即下载报告。") + '</p>');
      document.getElementById("scn-steps").hidden = true;
      if (noteEl) noteEl.hidden = true;
      if(!preserveScroll)scrollToPlayerHead();
    }
    state.completedMission = mission && mission.assigned ? mission : null;
    state.mission = null;
    state.scenario = null;
  }

  function findEquivalentCatalogueControl(previous) {
    var keys = ["data-chains", "data-timed", "data-random", "data-mission", "data-incident",
      "data-mission-mode", "data-sort", "data-lvl", "data-topic", "data-more", "data-open", "data-pick"];
    var key = keys.find(function (name) { return previous.hasAttribute(name); });
    if (!key) return null;
    return Array.from(listEl.querySelectorAll("[" + key + "]")).find(function (candidate) {
      return candidate.tagName === previous.tagName &&
        candidate.getAttribute(key) === previous.getAttribute(key) &&
        !candidate.disabled && candidate.getClientRects().length;
    }) || null;
  }

  function renderListAfterCatalogueControl(control) {
    // A keyboard-activated catalogue filter is replaced by renderList() even
    // when it represents the same control. Retain that focus only when it
    // was actually on the activated control and the equivalent remains visible.
    var restore = control && document.activeElement === control && listEl.contains(control);
    renderList();
    if (!restore || listPane.hidden) return;
    var equivalent = findEquivalentCatalogueControl(control);
    if (equivalent && getComputedStyle(equivalent).visibility === "visible") equivalent.focus();
  }

  function renderList() {
    listEl.dataset.catalogState = state.catalogStatus;
    if (state.catalogStatus === "loading") {
      // A retry already in focus must remain a real, reachable element.
      if (listEl.querySelector('#scn-retry[aria-disabled="true"]')) return;
      listEl.innerHTML = '<p class="empty" role="status">' +
        missionText("Загрузка ситуаций…", "Loading scenarios…", "正在加载情景…") + "</p>";
      return;
    }
    if (state.catalogStatus === "error") {
      var failure = missionText("Не удалось загрузить ситуации.", "Could not load scenarios.", "无法加载情景。");
      var retryLabel = missionText("Повторить загрузку", "Try loading again", "重新加载");
      var sameRetry = listEl.querySelector("#scn-retry");
      if (sameRetry) {
        var notice = sameRetry.previousElementSibling;
        sameRetry.removeAttribute("aria-disabled");
        if (sameRetry.textContent !== retryLabel) sameRetry.textContent = retryLabel;
        notice.setAttribute("role", "alert");
        if (notice.textContent !== failure) notice.textContent = failure;
        return;
      }
      listEl.innerHTML = '<div class="notice"><p role="alert">' + failure +
        '</p><button class="btn secondary" type="button" id="scn-retry">' + retryLabel + "</button></div>";
      document.getElementById("scn-retry").addEventListener("click", loadCatalog);
      return;
    }
    var levels = ["all", 1, 2, 3];
    var chips = '<div class="chips" role="group" aria-label="'+missionText("Фильтр по уровню","Difficulty","难度筛选")+'">';
    levels.forEach(function (l) {
      var label = l === "all" ? t("Все уровни", "All levels") : levelName(l);
      var on = state.level === String(l);
      chips +=
        '<button type="button" class="chip' + (on ? " is-on" : "") + '" data-lvl="' +
        PP.escapeHtml(l) + '" aria-pressed="' + on + '">' +
        PP.escapeHtml(label) + "</button>";
    });
    chips += "</div>";

    var topicChips = '<div class="chips chips-line" role="group" aria-label="'+missionText("Фильтр по теме","Topics","主题筛选")+'">' +
      '<button type="button" class="chip' + (!state.selectedTopics.length ? " is-on" : "") +
      '" data-topic="all" aria-pressed="' + (!state.selectedTopics.length) + '">' + missionText("Все темы", "All topics", "所有主题") + '</button>';
    Object.keys(state.topics).forEach(function (id) {
      topicChips += '<button type="button" class="chip' + (state.selectedTopics.includes(id) ? " is-on" : "") +
        '" data-topic="' + PP.escapeHtml(id) + '" aria-pressed="' + (state.selectedTopics.includes(id)) + '">' +
        PP.escapeHtml(state.topics[id]) + "</button>";
    });
    topicChips += "</div>";

    var all = state.items.filter(matches).slice();
    all.sort(function (a, b) {
      if (state.sort === "level") {
        var d = (LEVEL_ORDER[levelCode(a.level)] || 0) - (LEVEL_ORDER[levelCode(b.level)] || 0);
        if (d) return d;
      } else if (state.sort === "topic") {
        var t = (state.topics[a.topic] || "").localeCompare(state.topics[b.topic] || "", "ru");
        if (t) return t;
      }
      return a.title.localeCompare(b.title, "ru");
    });
    var items = all.slice(0, state.limit);

    var body = "";
    if (state.sort === "topic") {
      var current = null;
      var seen = 0;
      items.forEach(function (s) {
        var t = state.topics[s.topic] || "Другое";
        if (t !== current) {
          if (current !== null) body += "</div>";
          body += '<h3 class="scn-group">' + PP.escapeHtml(t) + "</h3><div class=\"scn-list\">";
          current = t;
        }
        body += card(s, seen++);
      });
      if (current !== null) body += "</div>";
    } else {
      body = '<div class="scn-list">' + items.map(card).join("") + "</div>";
    }

    var head =
      '<div class="scn-toolbar">' +
      '<label class="scn-search"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>' +
      '<input id="scn-q" type="search" placeholder="' + t("Поиск по ситуациям", "Search scenarios") + '" value="' + PP.escapeHtml(state.query) + '" autocomplete="off"></label>' +
      '<button type="button" class="chip chip-chain' + (state.chainsOnly ? " is-on" : "") +
      '" data-chains="1" aria-pressed="' + state.chainsOnly + '">' + t("Цепочки", "Chains") + '</button>' +
      '<button type="button" class="chip' + (state.timed ? " is-on" : "") +
      '" data-timed="1" aria-pressed="' + state.timed + '">' + t("На время", "Timed") + '</button>' +
      '<button type="button" class="chip" data-random="1">' + t("Случайный вызов", "Random call") + '</button>' +
      '<div class="mission-launch" role="group" aria-label="'+missionText("Учебная миссия","Training mission","训练任务")+'"><span>' + missionText("Учебная миссия", "Training mission", "训练任务") + '</span><button type="button" class="chip" data-mission="3">3</button><button type="button" class="chip" data-mission="5">5</button><button type="button" class="chip" data-mission="8">8</button><span class="incident-launch-label">' + missionText("Происшествие:", "Incident:", "事件：") + '</span><button type="button" class="chip" data-incident="3">3</button><button type="button" class="chip" data-incident="5">5</button><span class="mission-mode-label">' + missionText("Режим:", "Mode:", "模式：") + '</span><button type="button" class="chip' + (state.missionMode === "practice" ? " is-on" : "") + '" data-mission-mode="practice" aria-pressed="' + (state.missionMode === "practice") + '">' + missionText("Тренировка", "Practice", "练习") + '</button><button type="button" class="chip' + (state.missionMode === "exam" ? " is-on" : "") + '" data-mission-mode="exam" aria-pressed="' + (state.missionMode === "exam") + '">' + missionText("Экзамен", "Exam", "考试") + '</button></div>' +
      '<div class="scn-sort" role="group" aria-label="' + t("Сортировка", "Sorting") + '">' +
      '<button type="button" class="chip' + (state.sort === "level" ? " is-on" : "") + '" data-sort="level" aria-pressed="' + (state.sort === "level") + '">' + t("По сложности", "By difficulty") + '</button>' +
      '<button type="button" class="chip' + (state.sort === "topic" ? " is-on" : "") + '" data-sort="topic" aria-pressed="' + (state.sort === "topic") + '">' + t("По темам", "By topic") + '</button>' +
      "</div>" +
      '<span class="scn-count" id="scn-count">' + ofTotal(items.length, all.length) + "</span>" +
      "</div>";

    var more = all.length > items.length
      ? '<div class="pp-actions" style="justify-content:center;margin:18px 0 4px">' +
        '<button class="btn secondary" type="button" data-more="1">' + t("Показать ещё ", "Show more ") +
        Math.min(24, all.length - items.length) + "</button></div>"
      : "";

    listEl.innerHTML =
      head + chips + topicChips + body + more +
      (items.length ? "" : '<div class="notice"><p>' + missionText("По этому запросу ситуаций нет. Измените фильтр или запрос.", "No scenarios match this query. Change the filter or the search text.", "没有符合条件的情景。请更改筛选条件或搜索内容。") + '</p></div>');

    // A late language update or a filter can rebuild the entire list.
    // Keep the recovery link without exposing any other tab's assignment.
    if (state.missingAssignment) {
      var learnerNotice = document.createElement("div");
      learnerNotice.className = "notice";
      learnerNotice.textContent = missionText("Не удалось открыть задание. Вернитесь на страницу «Задание курсанту», импортируйте файл задания и проверьте свой условный код.", "Could not open the assignment. Return to the learner assignment page, import the assignment file and check your learner code.", "无法打开任务。请返回学员任务页面，重新导入任务文件并检查学员代码。");
      learnerNotice.insertAdjacentHTML("beforeend", ' <a href="learner.html">' + missionText("Открыть задание", "Open assignment", "打开任务") + '</a>');
      listEl.insertBefore(learnerNotice, listEl.firstChild);
    }
    // Like a missing assigned mission, a failed direct template remains
    // visible through late catalogue/language re-render until a case opens.
    if(state.customIncidentFailure){
      var customNotice=document.createElement("div");customNotice.className="notice";customNotice.setAttribute("role","status");
      var message=state.customIncidentFailure==="technical"?missionText("Не удалось подтвердить сохранённый шаблон. Он повреждён или недоступен; упражнение не запущено. Откройте конструктор преподавателя для восстановления исходной копии.","The stored template could not be verified. It is damaged or unavailable; the exercise has not started. Open the teacher builder to recover the original copy.","无法核验已保存的模板。模板已损坏或不可用，练习尚未启动。请打开教师构建器以恢复原始副本。"):missionText("Шаблон не найден в локальном хранилище этого браузера. Откройте раздел преподавателя на том же устройстве или импортируйте JSON-копию.", "The template is not available in this browser storage. Open the teacher section on the same device or import its JSON copy.", "此浏览器中找不到该模板。请在同一设备上打开教师页面或导入 JSON 备份。");
      var paragraph=document.createElement("p");paragraph.textContent=message;customNotice.appendChild(paragraph);listEl.insertBefore(customNotice,listEl.firstChild);
    }

    var q = document.getElementById("scn-q");
    if (q) {
      // Bound free-text filtering work on low-powered mobile devices.
      q.maxLength = 120;
      var searchTimer = null;
      q.addEventListener("input", function () {
        // Keep the latest query if another catalogue control renders before the timer.
        state.query = q.value.slice(0, 120);
        state.limit = 24;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
          if (!q.isConnected || listPane.hidden) return;
          var previous = document.activeElement;
          var withinList = listEl.contains(previous);
          var selection = previous === q ? [q.selectionStart, q.selectionEnd, q.selectionDirection] : null;
          renderList();
          if (!withinList) return;
          var again = document.getElementById("scn-q");
          var equivalent = previous === q ? again : findEquivalentCatalogueControl(previous);
          var target = equivalent || again;
          if (!target) return;
          target.focus();
          if (target === again && selection) {
            again.setSelectionRange(selection[0], selection[1], selection[2]);
          }
        }, 140);
      });
    }
    // Never silently ignore the learner's active filters when launching a task.
    listEl.querySelectorAll('[data-mission], [data-incident], [data-random]').forEach(function (button) {
      button.disabled = !all.length;
    });
    PP_LAB.update();
    listEl.hidden = false;
  }

  function backToList(event) {
    var ordinary=state.scenario&&!state.mission&&!state.timed&&state.missionMode!=="exam";
    var restore=ordinary&&((document.activeElement&&playerPane.contains(document.activeElement))||
      (event&&event.isTrusted&&event.detail===0));
    var previous=catalogueReturnControl,id=state.currentId;
    catalogueReturnControl=null;
    if (state.mission?.session) { terminate("void"); return; }
    stopClock();
    document.body.classList.remove("mission-exam");
    if (state.mission && state.mission.assigned) {
      if (state.mission.results.length<state.mission.ids.length) {
        try { sessionStorage.removeItem("pp-learner-checkpoint-v1"); } catch {}
      }
      window.location.href = "learner.html"; return;
    }
    state.mission = null;
    state.scenario = null;
    clearStudyQuote();
    clearStudyResume();
    playerPane.hidden = true;
    listPane.hidden = false;
    renderList();
    if(restore){
      var equivalent=previous&&findEquivalentCatalogueControl(previous);
      if(!equivalent)equivalent=Array.from(listEl.querySelectorAll("button[data-open]")).find(function(button){
        return button.getAttribute("data-open")===id&&!button.disabled&&button.getClientRects().length;
      });
      var target=equivalent||document.getElementById("scn-q");
      if(target&&target.getClientRects().length){
        target.focus({preventScroll:true});
        target.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function scrollToPlayerHead() {
    var head = playerPane.querySelector(".player-head") || playerPane;
    var offset = 76;
    var top = head.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
  }

  function openScenario(id, focusPlayer, restoredStudy, preserveScroll) {
    if (state.mission && expire()) return;
    if (state.timed && !state.mission?.minutes) {
      const field=document.getElementById("lab-minutes");
      if(!field.checkValidity() || !field.value){stopClock();state.mission=null;field.reportValidity();return;}
    }
    var scn = null;
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id === id) {
        scn = state.items[i];
        break;
      }
    }
    if (!scn) return;
    state.customIncidentFailure="";
    state.perm = {}; // Scene IDs such as start repeat across scenarios with different option counts.
    state.scenario = scn;
    state.sceneId = scn.start;
    state.path = [];
    state.finished = false;
    state.currentId = id;
    state.reported = false;
    state.studyRestored = false;
    state.openTime = Date.now();
    if (studyStatus) studyStatus.textContent = "";
    clearStudyQuote();
    clearStudyResume();
    if(restoredStudy && !state.mission && !state.timed && state.missionMode!=="exam" && restoredStudy.id===id){
      state.sceneId=restoredStudy.sceneId;state.path=restoredStudy.path;state.perm=restoredStudy.perm;state.openTime=restoredStudy.openTime;
      studyResumeActive=true;
      state.studyRestored=true;
      if(studyStatus)studyStatus.textContent=missionText("Путь восстановлен только для разбора: итог не попадёт в прогресс или отчёт. Цитату можно внести заново.","Route restored for review only: the result will not enter progress or reports. You may re-enter your quotation.","路径仅为复盘而恢复，结果不会计入进度或报告。可重新填写引文。");
    }
    const partial=state.mission?.partial?.[id];
    if(partial) {
      Object.assign(state,partial);
      delete state.mission.partial[id];
    }
    // New trackable independent web practice only. Assigned, timed, exam,
    // embedded and restored review-only routes have no known marker.
    state.referenceTracked = !!(studyLink && studyResumeSupported() && canOpenPracticeReference() && !state.studyRestored);
    state.referenceOpened = false;
    debriefEl.dataset.open="0";
    stageEl.hidden=false;
    document.getElementById("lab-player-tools").hidden=false;
    if (!state.mission) stopClock();
    listPane.hidden = true;
    playerPane.hidden = false;
    if (titleEl) titleEl.textContent = scn.title;
    if (metaEl) {
      metaEl.innerHTML =
        '<span class="lvl lvl-' + levelClass(scn.level) + '">' + PP.escapeHtml(levelName(scn.level)) + "</span>" +
        '<span class="scn-topic">' + PP.escapeHtml(state.topics[scn.topic] || "") + "</span>" +
        '<span class="scn-place">' + PP.escapeHtml(scn.place || "") + "</span>";
    }
    if (state.mission && !state.mission.assigned) {
      metaEl.insertAdjacentHTML("afterbegin","<strong>"+(state.mission.index+1)+" / "+state.mission.size+"</strong>");
    }
    if (state.mission && state.mission.assigned && metaEl) {
      var mission = state.mission;
      var label = (mission.mode === "exam" ? missionText("Экзамен","Exam","考试") : missionText("Тренировка","Practice","练习")) + " · " + ofTotal(mission.index+1,mission.size);
      metaEl.insertAdjacentHTML("afterbegin", '<a href="learner.html">' + missionText("К заданию", "Back to assignment", "返回任务") + '</a><strong>' + label + '</strong>');
    }
    renderScene();
    if (focusPlayer && titleEl) {
      titleEl.tabIndex = -1;
      titleEl.focus({preventScroll:true});
    }
    if(!preserveScroll)scrollToPlayerHead();
  }

  let style="simple";
  try { style=localStorage.getItem("pp-case-picture")==="real"?"real":"simple"; } catch {}
  // This preference is independent of the verified scenario bank.
  const pictureSelect = document.querySelector("#lab-top [data-picture]");
  pictureSelect.value = style;
  pictureSelect.disabled = false;
  // Only legacy linear steps have preassigned atlas cells.
  // An authored branch uses its own illustration rather than a neighboring crop.
  function artSource(s,step) {
    const id=s.baseId||s.id;
    if(id.startsWith("s")) return +id.slice(1)-1;
    const slot=[100,105,109,112,116,120,125,128][+id.slice(1)-1];
    const index=s.steps?.indexOf(step);
    return Number.isInteger(slot) && index>=0 ? slot+index : null;
  }
  function picture(s,step,small) {
    const slot=artSource(s,step);
    const fallback=s.scenes[step].media;
    if (slot===null) {
      return '<span class="art-crop lab-symbol"><img src="'+PP.escapeHtml(fallback)+
        '" alt="'+PP.escapeHtml(s.title||"")+'" decoding="async" loading="'+(small?"lazy":"eager")+'"></span>';
    }
    const src="scenarios/atlas/real"+(Math.floor(slot/12)+1)+(small?"-small":"")+".webp";
    return '<span class="art-crop'+(style==="simple"?" lab-symbol":"")+'" style="--art-x:'+slot%3+';--art-y:'+Math.floor(slot%12/3)+'">'+
      '<img data-simple="'+PP.escapeHtml(fallback)+'" data-real="'+src+'" src="'+PP.escapeHtml(style==="real"?src:fallback)+'" alt="'+PP.escapeHtml(s.title||"")+'" decoding="async" loading="'+(small?"lazy":"eager")+'"></span>';
  }
  document.addEventListener("change",function(e){
    if(e.target.matches("[data-pick]")) PP_LAB.pick(e.target.dataset.pick,e.target.checked);
    if(!e.target.matches("[data-picture]")) return;
    style=e.target.value;
    try {localStorage.setItem("pp-case-picture",style);} catch {}
    document.querySelectorAll("[data-picture]").forEach(el=>el.value=style);
    document.querySelectorAll("img[data-real]").forEach(img=>{
      img.parentElement.classList.toggle("lab-symbol",style==="simple");
      img.src=img.dataset[style];
    });
  });
  document.addEventListener("error",function(e){
    const img=e.target;
    if(img.dataset?.real && img.getAttribute("src")!==img.dataset.simple) {
      img.parentElement.classList.add("lab-symbol");
      img.src=img.dataset.simple;
    }
  },true);
  function renderMedia(stepId,step) {
    const label=state.scenario.baseId && stepId!=="start"?
      missionText("Исходная обстановка","Opening scene","初始场景"):
      missionText("Учебная реконструкция","Training reconstruction","教学模拟");
    stageEl.innerHTML='<button type="button" class="art-enlarge" aria-label="'+missionText("Увеличить иллюстрацию","Enlarge illustration","放大插图")+'">'+
      picture(state.scenario,stepId,false)+'<span class="art-legend">'+label+'<span aria-hidden="true">⤢</span></span></button>';
    stageEl.querySelector("button").onclick=function(){
      const d=document.createElement("dialog");
      d.className="art-lightbox";
      d.setAttribute("aria-labelledby","scn-art-dialog-title");
      d.setAttribute("aria-describedby","scn-art-dialog-caption");
      d.innerHTML='<header><strong id="scn-art-dialog-title">'+PP.escapeHtml(state.scenario.title)+'</strong><button type="button">'+missionText("Закрыть","Close","关闭")+' ×</button></header>'+
        picture(state.scenario,stepId,false)+'<p id="scn-art-dialog-caption">'+PP.escapeHtml(step.caption)+'</p>';
      d.querySelector("button").onclick=()=>d.close();
      d.onclose=()=>d.remove();
      document.body.append(d);
      d.showModal();
    };
  }

  function statesBlock(st) {
    var labels = { conscious: missionText("Сознание", "Responsiveness", "意识"), breath: missionText("Дыхание", "Breathing", "呼吸"), bleed: missionText("Кровотечение", "Bleeding", "出血") };
    var rows = Object.keys(labels)
      .filter(function (k) {
        return st[k];
      })
      .map(function (k) {
        var v = st[k];
        var tone = "mid";
        if (/^(есть|в норме|норма|спокойное|остановлено|восстановлено)/.test(v)) tone = "good";
        else if (/^(нет|отсутствует|продолжается|критично)/.test(v)) tone = "bad";
        return (
          '<li class="scn-state ' + tone + '"><span>' + PP.escapeHtml(labels[k]) + "</span>" +
          '<b>' + PP.escapeHtml(v) + "</b></li>"
        );
      })
      .join("");
    if (!rows) return "";
    return '<ul class="scn-states" aria-label="'+missionText("Состояние пострадавшего","Condition","伤员状况")+'">' + rows + "</ul>";
  }

  function isChain() {
    return !!(state.scenario && state.scenario.steps);
  }

  function stepSceneOf(sceneId) {
    var scn = state.scenario;
    var sc = scn.scenes[sceneId];
    return sc && sc.choices ? sc : null;
  }

  function currentStepScene() {
    var own = stepSceneOf(state.sceneId);
    if (own) return own;
    for (var i = state.path.length - 1; i >= 0; i--) {
      var sc = stepSceneOf(state.path[i].sceneId);
      if (sc) return sc;
    }
    return null;
  }

  function scenarioStepIndex(scn, id) {
    var direct = scn.steps.indexOf(id);
    if (direct !== -1) return direct;
    // Alternative scenes can occupy the same progress position as a canonical step.
    var authored = scn.scenes[id]?.stepIndex;
    return Number.isInteger(authored) && authored >= 0 && authored < scn.steps.length ? authored : -1;
  }

  function currentStepNumber() {
    var scn = state.scenario;
    if (!scn || !scn.steps) return 0;
    var direct = scenarioStepIndex(scn, state.sceneId);
    if (direct !== -1) return direct;
    var last = state.path[state.path.length - 1];
    return last ? Math.max(0, scenarioStepIndex(scn, last.sceneId)) : 0;
  }

  function renderSteps() {
    var box = document.getElementById("scn-steps");
    if (!box) return;
    if (!isChain()) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    var scn = state.scenario;
    var total = scn.steps.length;
    var idx = currentStepNumber();
    var dots = "";
    for (var i = 0; i < total; i++) {
      var cls = "scn-dot";
      if (i < idx) cls += " done";
      if (i === idx) cls += " now";
      dots += '<li class="' + cls + '"><span>' + (i + 1) + "</span></li>";
    }
    box.hidden = false;
    box.innerHTML =
      '<ol class="scn-dots">' + dots + "</ol>" +
      '<span class="scn-step-label">' + stepPhrase(idx + 1, total, state.finished) + '</span>';
  }

  function stepsSummary() {
    var scn = state.scenario;
    if (!scn || !scn.steps) return "";
    var rows = "";
    state.path.forEach(function (p, i) {
      rows +=
        '<li class="' + (p.correct ? "ok" : "fail") + '">' +
        '<span class="sum-step">' + (i + 1) + "</span>" +
        '<div><strong>' + PP.escapeHtml(p.text) + "</strong>" +
        "<span>" + PP.escapeHtml(p.comment || "") + "</span></div>" +
        '<span class="sum-mark" aria-hidden="true">' + (p.correct ? "✓" : "✕") + "</span></li>";
    });
    return '<h3 class="scn-group">' + missionText("Вся цепочка решений", "All decisions", "全部决策") + '</h3><ol class="scn-summary">' + rows + "</ol>";
  }


  function clearTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function timerEl() {
    var el = document.getElementById("scn-timer");
    if (!el) {
      var head = playerPane.querySelector(".player-head");
      if (!head) return null;
      el = document.createElement("div");
      el.id = "scn-timer";
      el.className = "pp-timer";
      el.hidden = true;
      el.setAttribute("role", "timer");
      head.appendChild(el);
    }
    return el;
  }

  function fmtTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function sample(size) {
    return PP_ROUTES.sample(state.items.filter(matches),state.selectedTopics,size,shuffle).map(s=>s.id);
  }

  function startSet(work,session) {
    state.mission = { ids:work.ids.slice(), index:0, results:[], startedAt:Date.now(),
      size:work.ids.length, mode:session?"exam":state.missionMode,
      session:session, minutes:work.minutes, answers:[] };
    document.body.classList.toggle("mission-exam",state.mission.mode==="exam");
    openScenario(work.ids[0]);
  }

  function stopClock() {
    clearTimer();
    state.deadline=0;
    state.monotonicEnd=0;
    const el=document.getElementById("scn-timer");
    if (el) el.hidden=true;
  }
  function remaining() {
    return Math.min(state.deadline-Date.now(),state.monotonicEnd-performance.now());
  }
  function expire() {
    if (!state.deadline || remaining()>0) return false;
    terminate("timeout");
    return true;
  }
  function startTimer() {
    const mission=state.mission;
    if (!(state.timed || mission?.minutes) || state.deadline) return;
    const field=document.getElementById("lab-minutes");
    const duration=(mission?.minutes||(field.checkValidity() && Number(field.value))||5)*60000;
    state.deadline=Date.now()+duration;
    state.monotonicEnd=performance.now()+duration;
    const el=timerEl();
    el.hidden=false;
    function tick(){
      if (expire()) return;
      const left=Math.ceil(remaining()/1000);
      el.textContent="⏱ "+fmtTime(left);
      el.classList.toggle("is-low",left<=30);
    }
    tick();
    state.timerId=setInterval(tick,250);
  }
  function terminate(status) {
    clearStudyResume();
    const m=state.mission, session=m?.session;
    // A practice checkpoint contains completed cases only. Exam interruption
    // and expiry keep their existing full-discard behavior.
    const keepPracticeCheckpoint=status==="void" && m?.assigned && m.mode==="practice" && m.results.length>0;
    const resumePractice=keepPracticeCheckpoint && !m.unsaved;
    const elapsed=session ? Math.floor((session.work.minutes*60000-remaining())/1000) : 0;
    stopClock();
    document.querySelectorAll("dialog.art-lightbox").forEach(d=>d.close());
    document.body.classList.remove("mission-exam");
    if(m?.assigned && !keepPracticeCheckpoint) {
      try { sessionStorage.removeItem("pp-learner-checkpoint-v1"); } catch {}
    }
    titleEl.textContent=session?session.work.title:PP_LAB.statusText(status);
    metaEl.textContent="";
    document.getElementById("scn-steps").hidden=true;
    document.getElementById("lab-player-tools").hidden=true;
    stageEl.textContent="";
    stageEl.hidden=true;
    noteEl.hidden=true;
    debriefEl.textContent="";
    choicesEl.textContent="";
    capEl.textContent=status==="void"?
      (resumePractice ?
        missionText("Тренировка прервана. Завершённые ситуации сохранены в этой вкладке. Откройте «Задание курсанту», чтобы продолжить.","Practice was interrupted. Completed cases are still saved in this tab. Open Learner assignment to continue.","练习已中断。已完成的情景仍保存在当前标签页。请打开「学员任务」继续。"):
        missionText("Страница была скрыта или задание прервано. Ответы сброшены.","The page was hidden or the attempt was interrupted. Answers cleared.","页面已隐藏或任务中断，答案已清空。")):
      missionText("Приём ответов закрыт.","Answers are now locked.","作答已结束。");
    if (session) {
      PP_LAB.report(choicesEl,session,status==="void"?null:m.answers,status,
        status==="timeout"?session.work.minutes*60:Math.max(0,Math.min(session.work.minutes*60-1,elapsed)));
    } else if (status==="timeout") {
      const completed=m?.results||[];
      const current=state.reported?[]:state.path;
      const total=(m?m.ids:[state.currentId]).reduce((n,id)=>n+(state.items.find(s=>s.id===id).steps?.length||1),0);
      const partial=Object.values(m?.partial||{}).flatMap(saved=>saved.path);
      const points=completed.reduce((n,r)=>n+r.correct,0)+current.concat(partial).filter(p=>p.correct).length;
      capEl.textContent+=" "+qualityCount(points,total);
    }
    if (resumePractice) {
      choicesEl.insertAdjacentHTML("beforeend",'<a class="btn" id="scn-practice-resume" href="learner.html">'+missionText("Продолжить задание","Continue assignment","继续任务")+'</a>');
    }
    choicesEl.insertAdjacentHTML("beforeend",'<button type="button" class="btn secondary" data-mission-back="1">'+missionText("К списку ситуаций","Back to scenarios","返回情景列表")+'</button>');
    state.mission=null;
    state.scenario=null;
    state.path=[];
    state.reported=false;
    state.finished=true;
    scrollToPlayerHead();
  }
  function interrupt() {
    if(!state.scenario || (!state.mission && state.reported)) return;
    // Ordinary untimed self-study may open references in another tab without
    // voiding the attempt. Controlled missions and timed routes remain locked.
    if(canOpenPracticeReference())return;
    if(!expire()) terminate("void");
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden) interrupt();});
  window.addEventListener("pagehide",interrupt);
  document.addEventListener("click",function(e){
    if (playerPane.contains(e.target) && expire()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  // Guided chains use the original options and explanations. Only the first
  // decision counts. A correction cannot change an assigned result.
  var lessons = { k01:"m02", k02:"m04", k03:"m08", k04:"m07",
    k05:"m10", k06:"m03", k07:"m09", k08:"m11" };

  // Target only explicit activations that are about to replace or disable a
  // focused control. Initial loads and language-only renders never move focus.
  function keepSceneFocus(event, trigger) {
    return document.activeElement === trigger || (event.isTrusted && event.detail === 0);
  }

  function focusSceneContent(target) {
    if (!target) return;
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"nearest",behavior:"instant"});
  }

  function focusDecisionOutcome() {
    focusSceneContent(choicesEl.querySelector(".notice[role=status],.verdict") || capEl);
  }

  function correction(step, last) {
    var html = '<p class="notice" role="status">' + PP.escapeHtml(last.comment) +
      '</p><h3>' + missionText("Исправьте решение. В зачёт идёт первая попытка.",
        "Correct your decision. Only the first attempt counts.", "请纠正选择。仅首次作答计分。") + '</h3>';
    choiceOrder(last.sceneId, step).forEach(function (index) {
      var option = step.choices[index];
      if (option.text !== last.text) {
        html += '<button type="button" class="choice-btn" data-correct-step="' + index + '">' +
          PP.escapeHtml(option.text) + '</button>';
      }
    });
    choicesEl.innerHTML = html;
    debriefEl.innerHTML = "";
    choicesEl.querySelectorAll("[data-correct-step]").forEach(function (button) {
      button.addEventListener("click", function (event) {
        var moveFocus = keepSceneFocus(event, button);
        var option = step.choices[Number(button.dataset.correctStep)];
        if (!option.correct) {
          button.disabled = true;
          var notice = choicesEl.querySelector("[role=status]");
          notice.textContent = option.comment;
          if (moveFocus) focusSceneContent(notice);
          return;
        }
        last.repaired = true;
        renderScene();
        if (moveFocus) focusDecisionOutcome();
        else scrollToPlayerHead();
      });
    });
  }

  function renderScene() {
    if (studyPanel) studyPanel.hidden = !canOpenPracticeReference();
    if (studyQuote) {
      studyQuote.disabled=!canOpenPracticeReference();
      if(studyQuote.disabled)clearStudyQuote();
    }
    if(handWrap){handWrap.hidden=!canOpenPracticeReference();handSelect.disabled=handWrap.hidden;applyPracticeHand();}
    syncStudyRoute();
    var scn = state.scenario;
    var scene = scn.scenes[state.sceneId];
    if (!scene) {
      capEl.textContent = missionText("Сцена не найдена", "Scene unavailable", "找不到场景");
      return;
    }

    if (isChain()) {
      var idx = currentStepNumber();
      badgeEl.textContent = stepPhrase(idx + 1, state.scenario.steps.length, false);
    } else {
      badgeEl.textContent = state.finished ? t("Разбор решения", "Decision review") : t("Ситуация", "Scenario");
    }
    renderSteps();
    var exam = state.mission && state.mission.mode === "exam";
    var hiddenResult = exam && scene.end;
    var prior = state.path[state.path.length - 1];
    var origin = prior && scn.scenes[prior.sceneId];
    renderMedia(scene.end && origin ? prior.sceneId : state.sceneId,scene.end && origin ? origin : scene);
    stageEl.appendChild(badgeEl);
    capEl.textContent = scene.caption || "";

    if (["s086","s087","s088","s089","s043","s051","k02","k05"].indexOf(scn.id) !== -1) {
      capEl.textContent += " · " + missionText("Учебный материал на экспертизе", "Under expert review", "专家审核中");
    }
    if (noteEl) {
      if (scene.note && !exam) {
        noteEl.hidden = false;
        noteEl.innerHTML = '<span class="cap-note-label">' + missionText("Практика", "Practice", "练习") + '</span>' + PP.escapeHtml(scene.note);
      } else {
        noteEl.hidden = true;
        noteEl.innerHTML = "";
      }
    }

    if (hiddenResult) {
      capEl.textContent = missionText("Ответ принят. Разбор после завершения миссии.",
        "Answer recorded. Review after the mission.", "答案已记录。任务结束后复盘。");
      if (noteEl) { noteEl.hidden = true; noteEl.textContent = ""; }
    }
    if (scene.end || state.finished) {
      if (state.finished && (!state.mission || state.mission.results.length+1>=state.mission.ids.length)) stopClock();
      var last = state.path[state.path.length - 1];
      var ok = last && last.correct;
      if (!state.mission && isChain() && last && !ok && !last.repaired && !state.timed) {
        correction(origin, last);
        return;
      }
      var html = "";
      html += '<div class="verdict ' + (ok ? "ok" : "fail") + '">';
      html += '<span class="verdict-mark" aria-hidden="true">' + (ok ? "✓" : "✕") + "</span>";
      html += '<div class="verdict-body"><strong>' + (ok ? missionText("Верное решение", "Correct decision", "决策正确") : missionText("Решение с ошибкой", "Incorrect decision", "决策有误")) + "</strong>";
      html += "<span>" + PP.escapeHtml(last ? last.text : "") + "</span></div></div>";
      if (scene.statuses) html += statesBlock(scene.statuses);
      if (last && last.comment) html += '<p class="scn-comment">' + PP.escapeHtml(last.comment) + "</p>";
      if (last && last.source) html += '<p class="scn-source">' + missionText("Источник: ","Source: ","来源：") + PP.escapeHtml(last.source) + "</p>";
      html += choicesReview(last);
      if (exam) html = "";
      if (scene.continues) {
        var nIdx = scenarioStepIndex(scn, scene.continues);
        html += '<div class="btn-row"><button class="btn" type="button" id="scn-next">' + t("Дальше", "Next") + " · " + stepPhrase(nIdx + 1, state.scenario.steps.length, false) + "</button>";
        html += '<button class="btn secondary" type="button" id="scn-back">' + missionText("К списку ситуаций", "Back to scenarios", "返回情景列表") + '</button></div>';
        choicesEl.innerHTML = html;
        debriefEl.innerHTML = exam ? "" : stepsSummary();
        document.getElementById("scn-next").addEventListener("click", function (event) {
          var moveFocus = keepSceneFocus(event, event.currentTarget);
          state.sceneId = scene.continues;
          renderScene();
          if (moveFocus) focusSceneContent(capEl);
          else scrollToPlayerHead();
        });
        if (state.mission && state.mission.assigned) document.getElementById("scn-back").textContent = missionText("К заданию", "Back to assignment", "返回任务");
        document.getElementById("scn-back").addEventListener("click", backToList);
        return;
      }
      var totalChoices = state.path.length;
      var correctChoices = 0;
      state.path.forEach(function (p) { if (p.correct) correctChoices += 1; });
      var qpct = totalChoices ? Math.round((correctChoices / totalChoices) * 100) : 0;
      var spent = state.openTime ? Math.round((Date.now() - state.openTime) / 1000) : 0;
      var verdictText = qpct === 100
        ? t("Отлично", "Excellent")
        : qpct >= 66
          ? t("Хорошо", "Good")
          : qpct > 0
            ? t("Требует повторения", "Needs review")
            : t("Разберите алгоритм заново", "Review the algorithm again");
      if(!state.studyRestored)html += '<div class="pp-quality"><strong>' + t("Качество помощи: ", "Quality of care: ") + qpct + "%</strong>" +
        '<div class="pp-q-row"><span>' + qualityCount(correctChoices, totalChoices) + "</span>" +
        '<span>' + t("Оценка: ", "Rating: ") + "<b>" + verdictText + "</b></span>" +
        (state.timed ? '<span>'+missionText("Время","Time","用时")+' <b>' + fmtTime(spent) + "</b></span>" : "") +
        "</div></div>";

      var rec = state.studyRestored ? null : recommendNext(correctChoices, totalChoices);
      if (!state.mission && lessons[scn.id]) {
        html += '<p><a href="method.html#' + lessons[scn.id] + '">' +
          missionText("Повторить раздел методички", "Review the lesson", "复习本节") + '</a></p>';
      }
      if (rec && !state.mission) {
        html += '<div class="pp-card scn-next"><h3>' + t("Следующий шаг", "Next step") + '</h3>' +
          "<p>" + missionText("Верно " + correctChoices + " из " + totalChoices + ". Следующая тема — ",
            "Correct " + correctChoices + " / " + totalChoices + ". Next topic — ",
            "正确 " + correctChoices + " / " + totalChoices + "。下一主题 — ") +
          PP.escapeHtml(state.topics[rec.topic]) + " · " + PP.escapeHtml(rec.title) + "</p>" +
          '<button class="btn" type="button" data-next="' + PP.escapeHtml(rec.id) + '">' +
          t("Следующая ситуация", "Next scenario") + " · " + PP.escapeHtml(levelName(rec.level)) + "</button></div>";
      }

      if (state.mission) {
        html += '<div class="mission-progress"><strong>' + missionText("Учебная миссия", "Training mission", "训练任务") + '</strong><span>' + (state.mission.index + 1) + ' / ' + state.mission.ids.length + '</span></div>';
      }
      if(state.studyRestored) html += '<p class="notice" role="status">'+missionText("Восстановленная тренировка предназначена только для разбора. Для учёта прогресса и отчёта начните заново.","Restored practice is review-only. Start again for progress and reporting.","恢复的练习仅供复盘。请重新开始以记录进度和报告。")+'</p>';
      else html += '<div class="scn-export-note">'+missionText("Открытый JSON для журнала. Для зашифрованного отчёта начните задание по ключу.","Plain JSON for the journal. Start a keyed assignment for an encrypted report.","普通记录使用明文 JSON。如需加密报告，请使用密钥开始任务。")+'</div>';
      html += '<div class="btn-row">'+(state.studyRestored?'':'<button class="btn" type="button" id="scn-export">'+missionText("Скачать результат для преподавателя", "Download result for teacher", "下载教师用结果")+'</button>')+'<button class="btn secondary" type="button" id="scn-all">'+missionText("Показать все варианты", "Show all options", "显示所有选项")+'</button>';
      html += '<button class="btn secondary" type="button" id="scn-restart">' + missionText("Начать заново", "Restart", "重新开始") + '</button>';
      html += '<button class="btn secondary" type="button" id="scn-back">' + missionText("К списку ситуаций", "Back to scenarios", "返回情景列表") + '</button></div>';
      choicesEl.innerHTML = html;
      debriefEl.innerHTML = exam ? "" : stepsSummary();

      if (!state.reported) {
        state.reported = true;
        if (!state.studyRestored && state.mission && !state.mission.results.some(function (r) { return r.id === state.currentId; })) {
          state.mission.results.push({ id: state.currentId, title: scn.title, level: levelCode(scn.level), chain: isChain(), timed: !!state.timed, correct: correctChoices, total: totalChoices, elapsedSeconds: Math.max(0, Math.round((Date.now() - state.openTime) / 1000)), completedAt: Date.now(), decisions: state.path.map(function (p) { return { sceneId: p.sceneId, text: p.text, correct: !!p.correct, comment: p.comment || "", source: p.source || "", elapsedSeconds: Math.max(0, Number(p.elapsedSeconds) || 0) }; }) });
          state.mission.recordedFor = state.currentId;
          saveCheckpoint(state.mission);
        }
        if(!state.studyRestored)document.dispatchEvent(new CustomEvent("pp:scenario-complete", {
          detail: {
            assigned: !!(state.mission && state.mission.assigned),
            referenceOpened: state.referenceTracked ? state.referenceOpened : undefined,
            id: state.currentId,
            title: scn.title,
            level: levelCode(scn.level),
            chain: isChain(),
            correct: correctChoices,
            total: totalChoices,
            timed: state.timed,
            topic: scn.topic,
            elapsedSeconds: Math.max(0, Math.round((Date.now() - state.openTime) / 1000)),
            completedAt: Date.now(),
            decisions: state.path.map(function (p) {
              return { sceneId: p.sceneId, correct: !!p.correct, elapsedSeconds: Math.max(0, Number(p.elapsedSeconds) || 0) };
            })
          }
        }));
      }

      if (state.mission && state.mission.assigned) {
        if (exam) choicesEl.innerHTML = "";
        else {
          choicesEl.querySelector(".scn-export-note").remove();
          choicesEl.querySelector(".btn-row").remove();
        }
        choicesEl.insertAdjacentHTML("beforeend", '<div class="btn-row"><button type="button" class="btn secondary" id="scn-back">' + missionText("К заданию", "Back to assignment", "返回任务") + '</button></div>');
        if (state.mission.unsaved) choicesEl.insertAdjacentHTML("beforeend", '<p role="alert">' + missionText("Не удалось подтвердить сохранение прогресса. Не закрывайте страницу до скачивания отчёта.", "Progress could not be verified as saved. Download the report before closing this page.", "无法确认进度已保存，下载报告前请勿关闭页面。") + '</p>');
      } else if (exam) {
        choicesEl.innerHTML = '<div class="btn-row"><button type="button" id="scn-back" class="btn secondary">' +
          missionText("Прервать миссию", "Exit mission", "退出任务") + '</button></div>';
      } else if(!state.studyRestored)document.getElementById("scn-export").addEventListener("click", exportScenarioResult);
      if (state.mission && state.mission.incident) {
        choicesEl.insertAdjacentHTML("beforeend", renderIncidentBoard());
      } else if (state.mission) {
        var missionBtn = document.createElement("button");
        missionBtn.type = "button"; missionBtn.className = "btn"; missionBtn.id = "scn-mission-next";
        missionBtn.textContent = state.mission.index + 1 < state.mission.ids.length ? missionText("Следующая ситуация", "Next scenario", "下一个情景") : missionText("Завершить миссию", "Finish mission", "完成任务");
        var missionRow = choicesEl.querySelector(".btn-row");
        if (missionRow) missionRow.insertBefore(missionBtn, missionRow.firstChild);
        missionBtn.addEventListener("click", advanceMission);
      }
      if (!exam && !(state.mission && state.mission.assigned)) document.getElementById("scn-all").addEventListener("click", toggleAll);
      if(state.mission) document.getElementById("scn-restart")?.remove();
      if (!state.mission) document.getElementById("scn-restart").addEventListener("click", function () {
        openScenario(state.currentId);
      });
      document.getElementById("scn-back").addEventListener("click", backToList);
      return;
    }

    startTimer();
    var buttons = "";
    choiceOrder(state.sceneId, scene).forEach(function (orig, pos) {
      var c = scene.choices[orig];
      buttons +=
        '<button class="choice-btn" type="button" data-choice="' + orig + '">' +
        '<span class="choice-num">' + (pos + 1) + "</span>" +
        "<span>" + PP.escapeHtml(c.text) + "</span></button>";
    });
    choicesEl.innerHTML = buttons;
    if (state.mission && state.mission.incident) choicesEl.insertAdjacentHTML("beforeend", renderIncidentBoard());
    debriefEl.innerHTML = "";
  }

  function exportScenarioResult() {
    if (state.studyRestored || !state.scenario || !state.path.length) return;
    var correct = state.path.filter(function (step) { return step.correct; }).length;
    var payload = { kind: "pp-scenario-result", version: 1, scenarioId: state.currentId, title: state.scenario.title,
      level: levelCode(state.scenario.level), chain: isChain(), correct: correct, total: state.path.length,
      timed: !!state.timed, elapsedSeconds: state.openTime ? Math.max(0, Math.min(86400, Math.round((Date.now() - state.openTime) / 1000))) : 0,
      completedAt: Date.now(),
      decisions: state.path.map(function (step) { return { text: step.text, correct: !!step.correct, comment: step.comment || "", source: step.source || "" }; })
    };
    if (state.mission && state.mission.assigned) {
      payload.assignmentId = state.mission.assignmentId;
      payload.assignmentTitle = state.mission.assignmentTitle;
      payload.studentCode = state.mission.studentCode;
    }
    var url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    var link = document.createElement("a"); link.href = url;
    link.download = "rezultat-situatsii-" + String(state.currentId).replace(/[^a-z0-9_-]/gi, "-") + ".json";
    link.hidden = true; document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function toggleAll() {
    var btn = document.getElementById("scn-all");
    if (!btn) return;
    if (debriefEl.dataset.open === "1") {
      debriefEl.dataset.open = "0";
      debriefEl.innerHTML = stepsSummary();
      btn.textContent = missionText("Показать все варианты", "Show all options", "显示所有选项");
      return;
    }
    debriefEl.dataset.open = "1";
    btn.textContent = missionText("Скрыть варианты", "Hide options", "隐藏选项");
    var start = currentStepScene() || state.scenario.scenes[state.scenario.start];
    var html = '<h3 class="scn-group">' + missionText("Что произошло бы в каждом случае", "Possible outcomes", "各种可能的结果") + '</h3><div class="alt-grid">';
    (start.choices || []).forEach(function (c) {
      var end = state.scenario.scenes[c.next] || {};
      html +=
        '<figure class="alt-card ' + (c.correct ? "ok" : "fail") + '">' +
        picture(state.scenario,state.path[state.path.length-1].sceneId,true) +
        "<figcaption>" +
        '<span class="alt-verdict">' + (c.correct ? missionText("Верно", "Correct", "正确") : missionText("Ошибка", "Incorrect", "错误")) + "</span>" +
        "<strong>" + PP.escapeHtml(end.caption || "") + "</strong>" +
        "<span>" + PP.escapeHtml(c.text) + "</span></figcaption></figure>";
    });
    html += "</div>";
    debriefEl.innerHTML = html;
  }

  function choose(i, moveFocus) {
    if (!state.scenario || expire()) return;
    var scene = state.scenario.scenes[state.sceneId];
    var ch = (scene.choices || [])[i];
    if (!ch) return;
    var decisionAt = Date.now();
    var previousDecisionAt = state.path.length ? state.path[state.path.length - 1].at : state.openTime;
    state.path.push({
      sceneId: state.sceneId,
      choiceIndex: i,
      text: ch.text,
      correct: !!ch.correct,
      comment: ch.comment,
      source: ch.source,
      at: decisionAt,
      elapsedSeconds: Math.max(0, Math.round((decisionAt - previousDecisionAt) / 1000))
    });
    state.sceneId = ch.next;
    var next = state.scenario.scenes[ch.next];
    state.finished = !next || (!!next.end && !next.continues);
    if (state.mission?.session) {
      const m=state.mission;
      m.answers.push(i);
      if (next.continues) {
        state.sceneId=next.continues;
        renderScene();
        if (moveFocus) focusSceneContent(capEl);
        else scrollToPlayerHead();
      } else if (++m.index<m.ids.length) openScenario(m.ids[m.index], moveFocus);
      else {
        terminate("submitted");
        if (moveFocus) focusSceneContent(titleEl);
      }
      return;
    }
    var keepY = window.pageYOffset;
    renderScene();
    if (moveFocus) focusDecisionOutcome();
    else {
      // Указатель сохраняет прежнюю прокрутку, если выбор не забрал фокус.
      window.scrollTo({ top: keepY, behavior: "auto" });
    }
  }

  document.addEventListener("change", function (e) {
    if (!state.mission || !state.mission.incident) return;
    var role = e.target.closest("[data-team-role]");
    var resource = e.target.closest("[data-team-resource]");
    if (role) {
      var roleKey = role.getAttribute("data-team-role"), oldRole = state.mission.teamRoles[roleKey] || "";
      if (oldRole !== role.value) { state.mission.teamRoles[roleKey] = role.value; recordIncidentEvent(missionText("Изменено назначение роли: ", "Role assignment changed: ", "角色分配已更改：") + roleKey + " — " + (role.value ? missionText("участник ", "team member ", "队员 ") + role.value : missionText("не назначено", "unassigned", "未分配"))); }
    }
    if (resource) {
      var resourceKey = resource.getAttribute("data-team-resource"), oldResource = state.mission.resources[resourceKey] || "unknown";
      if (oldResource !== resource.value) {
        state.mission.resources[resourceKey] = resource.value;
        var stateLabel = resource.value === "available" ? missionText("доступно", "available", "可用") : resource.value === "unavailable" ? missionText("недоступно", "unavailable", "不可用") : missionText("не проверено", "not checked", "未检查");
        recordIncidentEvent(missionText("Обновлён статус ресурса: ", "Resource status updated: ", "资源状态已更新：") + resourceKey + " — " + stateLabel);
      }
    }
    if (role || resource) {
      var board = choicesEl.querySelector(".incident-board");
      if (board) board.outerHTML = renderIncidentBoard();
    }
  });

  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-mission-export]")) { exportAssignedMissionResult(); return; }
    var incident = e.target.closest("[data-incident]");
    if (incident) { startIncident(Number(incident.getAttribute("data-incident"))); return; }
    var incidentOpen = e.target.closest("[data-incident-open]");
    if (incidentOpen && state.mission && state.mission.incident) {
      if (!state.reported && state.path.length) {
        const saved=state.mission.partial || (state.mission.partial={});
        saved[state.currentId]={path:state.path,sceneId:state.sceneId,perm:state.perm,openTime:state.openTime};
      }
      state.mission.index = Number(incidentOpen.getAttribute("data-incident-open"));
      openScenario(state.mission.ids[state.mission.index]); return;
    }
    var incidentReveal = e.target.closest("[data-incident-reveal]");
    if (incidentReveal && state.mission && state.mission.custom && state.mission.plannedEvents && state.mission.plannedEvents.length) {
      var plannedEvent = state.mission.plannedEvents.shift();
      recordIncidentEvent(plannedEvent.text, plannedEvent.minute);
      var plannedBoard = choicesEl.querySelector(".incident-board");
      if (plannedBoard) plannedBoard.outerHTML = renderIncidentBoard();
      return;
    }
    var incidentEvent = e.target.closest("[data-incident-event]");
    if (incidentEvent && state.mission && state.mission.incident) {
      var eventKey = incidentEvent.getAttribute("data-incident-event");
      var eventText = {
        extra_member: missionText("Прибыл дополнительный участник команды.", "An additional team member arrived.", "新增一名队员。"),
        contact_ready: missionText("Связь с экстренными службами установлена.", "Contact with emergency services established.", "已与紧急服务建立联系。"),
        responders_guided: missionText("Прибывшие службы встречены и сопровождаются к месту.", "Responders have been met and guided to the site.", "已接应并引导救援人员到达现场。"),
        resource_prepared: missionText("Учебный ресурс подготовлен к передаче.", "A training resource has been prepared for handover.", "训练资源已准备交接。")
      };
      if (eventText[eventKey]) { recordIncidentEvent(eventText[eventKey]); var board = choicesEl.querySelector(".incident-board"); if (board) board.outerHTML = renderIncidentBoard(); }
      return;
    }
    var customEvent = e.target.closest("[data-incident-event-custom]");
    if (customEvent && state.mission && state.mission.incident) {
      var noteInput = choicesEl.querySelector("[data-incident-note]");
      var noteText = noteInput ? noteInput.value.trim().slice(0, 180) : "";
      if (noteText) { recordIncidentEvent(missionText("Заметка преподавателя: ", "Instructor note: ", "教师备注：") + noteText); var noteBoard = choicesEl.querySelector(".incident-board"); if (noteBoard) noteBoard.outerHTML = renderIncidentBoard(); }
      else if (noteInput) noteInput.focus();
      return;
    }
    var incidentFinish = e.target.closest("[data-incident-finish]");
    if (incidentFinish && state.mission && state.mission.incident) { renderMissionSummary(); return; }
    var mission = e.target.closest("[data-mission]");
    var missionMode = e.target.closest("[data-mission-mode]");
    if (missionMode) { state.missionMode = missionMode.getAttribute("data-mission-mode"); renderListAfterCatalogueControl(missionMode); return; }
    if (mission) { startMission(Number(mission.getAttribute("data-mission"))); return; }
    var retryMission = e.target.closest("[data-mission-retry]");
    if (retryMission) { startMission(Number(retryMission.getAttribute("data-mission-retry"))); return; }
    var missionBack = e.target.closest("[data-mission-back]");
    if (missionBack) { backToList(); return; }
    var lvl = e.target.closest("[data-lvl]");
    if (lvl) {
      state.level = lvl.getAttribute("data-lvl");
      state.limit = 24;
      renderListAfterCatalogueControl(lvl);
      return;
    }
    var tp = e.target.closest("[data-topic]");
    if (tp) {
      var key=tp.dataset.topic;
      state.selectedTopics=key==="all"?[]:state.selectedTopics.includes(key)?
        state.selectedTopics.filter(x=>x!==key):state.selectedTopics.concat(key);
      state.limit = 24;
      renderListAfterCatalogueControl(tp);
      return;
    }
    var chOnly = e.target.closest("[data-chains]");
    if (chOnly) {
      state.chainsOnly = !state.chainsOnly;
      state.limit = 24;
      renderListAfterCatalogueControl(chOnly);
      return;
    }
    var more = e.target.closest("[data-more]");
    if (more) {
      state.limit += 24;
      renderListAfterCatalogueControl(more);
      return;
    }
    var tm = e.target.closest("[data-timed]");
    if (tm) {
      state.timed = !state.timed;
      if(state.timed)clearStudyResume();
      if(state.timed && !document.getElementById("lab-minutes").checkValidity()) document.getElementById("lab-minutes").value="5";
      renderListAfterCatalogueControl(tm);
      return;
    }
    var rnd = e.target.closest("[data-random]");
    if (rnd) {
      if (!state.items.length) return;
      var pool = state.items.filter(matches);
      if (!pool.length) return;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      openScenario(pick.id, true);
      return;
    }
    var srt = e.target.closest("[data-sort]");
    if (srt) {
      state.sort = srt.getAttribute("data-sort");
      state.limit = 24;
      renderListAfterCatalogueControl(srt);
      return;
    }
    var opn = e.target.closest("[data-open]");
    if (opn) {
      e.preventDefault();
      catalogueReturnControl=listEl.contains(opn)?opn:null;
      openScenario(opn.getAttribute("data-open"), true);
      return;
    }
    var nxt = e.target.closest("[data-next]");
    if (nxt) {
      e.preventDefault();
      openScenario(nxt.getAttribute("data-next"), true);
      return;
    }
    var c = e.target.closest("[data-choice]");
    if (c) {
      choose(Number(c.getAttribute("data-choice")), keepSceneFocus(e, c));
    }
  });


  function rerenderForLang() {
    try {
      if (state.scenario) {
        renderScene();
      } else {
        renderList();
      }
    } catch (e) {}
  }

  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(rerenderForLang).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"]
    });
  }

  var catalogInFlight = false;
  function loadCatalog(event) {
    if (catalogInFlight) return;
    catalogInFlight = true;
    var retry = event && event.currentTarget;
    if (retry) {
      retry.setAttribute("aria-disabled", "true");
      var notice = retry.previousElementSibling;
      notice.setAttribute("role", "status");
      notice.textContent = missionText("Повторная загрузка ситуаций…", "Retrying scenario load…", "正在重新加载情景…");
    }
    state.catalogStatus = "loading";
    renderList();
    var catalogLang=PP.getLang();
    return PP.loadScenarioBankJson()
    .then(function (bank) {
      var restoreSearch = retry && document.activeElement === retry;
      var movedFocus=retry&&!restoreSearch&&document.activeElement&&document.activeElement!==document.body&&
        !listPane.contains(document.activeElement)?document.activeElement:null;
      function preserveMovedFocus(){
        // Retry success can replace the catalogue with a tall player. Do not
        // scroll to that player over a learner who already moved elsewhere.
        if(!movedFocus||document.activeElement!==movedFocus||!movedFocus.isConnected)return;
        var rect=movedFocus.getBoundingClientRect(),bar=document.querySelector(".topbar");
        if(bar&&bar.contains(movedFocus))return; // the sticky control is already visible
        var top=bar?bar.getBoundingClientRect().bottom:0;
        if(rect.top<top||rect.bottom>window.innerHeight)
          movedFocus.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
      }
      function focusRecoveredSearch() {
        var search = document.getElementById("scn-q");
        if (restoreSearch && !listPane.hidden && search) search.focus();
      }
      bank=PP_ROUTES.expand(bank,catalogLang);
      state.bank = bank;
      state.bankLang = catalogLang;
      state.catalogStatus = "ready";
      listEl.dataset.catalogState = "ready";
      state.items = bank.items || [];
      (bank.topics || []).forEach(function (t) {
        state.topics[t.id] = t.title;
      });
      PP_LAB.configure({sample:sample,lookup:id=>state.items.find(s=>s.id===id),start:startSet,
        count:()=>state.items.filter(matches).length,refresh:renderList});
      const playerTools = document.getElementById("lab-player-tools");
      playerTools.replaceChildren(pictureSelect.closest("label").cloneNode(true));
      playerTools.insertAdjacentHTML("beforeend", '<button class="chip" type="button" id="lab-exit">'+missionText("Прервать","Exit","退出")+'</button>');
      document.getElementById("lab-exit").onclick=backToList;
      document.querySelectorAll("[data-picture]").forEach(el=>el.value=style);
      var preset = PP.query("topic");
      if (preset && state.topics[preset]) state.selectedTopics = [preset];
      var presetLevel = PP.query("level");
      if (/^[1-3]$/.test(presetLevel)) state.level = presetLevel;
      var learnerRequested = PP.query("learnerAssignment");
      if (learnerRequested) {
        clearStudyResume();
        var assignmentRaw = "";
        try { assignmentRaw = sessionStorage.getItem("pp-learner-assignment-v1") || ""; } catch (error) {}
        var assignment = null;
        try { assignment = assignmentRaw ? JSON.parse(assignmentRaw) : null; } catch (error) {}
        state.missingAssignment = !startAssignedMission(assignment,restoreSearch,!!movedFocus);
        if (state.missingAssignment) {
          renderList();
          focusRecoveredSearch();
        }
        preserveMovedFocus();
        return;
      }
      var customIncidentId = PP.query("customIncident");
      var direct = PP.query("case");
      if(customIncidentId)clearStudyResume();
      var restoredStudy = !customIncidentId && readStudyResume(direct);
      if(restoredStudy) { openScenario(restoredStudy.id,restoreSearch,restoredStudy,!!movedFocus); preserveMovedFocus(); return; }
      if (!customIncidentId && state.items.some(function (item) { return item.id === direct; })) {
        openScenario(direct,restoreSearch,null,!!movedFocus);
        preserveMovedFocus();
        return;
      }
      if (PP.query("track") === "chains") state.chainsOnly = true;
      if (!customIncidentId || !startCustomIncident(customIncidentId)) {
        if(customIncidentId&&!state.customIncidentFailure)state.customIncidentFailure="missing";
        renderList();
        focusRecoveredSearch();
      }
    })
    .catch(function () {
      state.catalogStatus = "error";
      renderList();
    }).then(function () {
      catalogInFlight = false;
    });
  }
  loadCatalog();
})();
