/* Прогресс: баллы, уровни, достижения. Хранение — только по согласию пользователя. */
(function () {
  "use strict";

  var KEY = "pp-progress-v1";
  var CONSENT = "pp-progress-consent";
  var MAX_HISTORY = 60;
  var TEST_FILES = [
    "test-01-obiazannosti.json",
    "test-02-algoritm.json",
    "test-03-slr-and.json",
    "test-04-krovotecheniya.json",
    "test-05-situacii.json"
  ];

  for (var n=1; n<=16; n++) TEST_FILES.push("topic-" + String(n).padStart(2,"0") + ".json");
  TEST_FILES.push("course.json","mixed.json");
  for (var b=1; b<=16; b++) TEST_FILES.push("builder-" + String(b).padStart(2,"0") + ".json");
  function mixCode(value) {
    return typeof value === "string" && /^[1-9a-f][0-9a-f]{0,3}-[0-3]-[1-9]\d{0,2}-[01]$/.test(value) ? value : "";
  }

  var LEVELS = [
    { min: 0, name: "Новичок" },
    { min: 60, name: "Практикант" },
    { min: 160, name: "Специалист" },
    { min: 350, name: "Инструктор" },
    { min: 600, name: "Эксперт" }
  ];

  var ACHIEVEMENTS = [
    { id: "first_test", icon: "🎯", title: "Первый шаг", text: "Пройден первый тест" },
    { id: "test_80", icon: "✅", title: "Уверенно", text: "Тест с результатом 80 % и выше" },
    { id: "test_100", icon: "💯", title: "Без ошибок", text: "Тест на 100 %" },
    { id: "all_tests", icon: "🏁", title: "Пять из пяти", text: "Пройдены первые пять тестов" },
    { id: "first_scn", icon: "🚑", title: "Первый вызов", text: "Разобрана первая ситуация" },
    { id: "scn_perfect", icon: "🧭", title: "Точно по алгоритму", text: "Ситуация без ошибок" },
    { id: "chain", icon: "🔗", title: "Цепочка пройдена", text: "Цепочка из 3–5 этапов без ошибок" },
    { id: "ten_scn", icon: "🔟", title: "Десятка", text: "Разобрано десять ситуаций" },
    { id: "xp_300", icon: "🏅", title: "Специалист", text: "Набрано 300 баллов" }
  ];

  var enabled = false;
  var state = blank();
  var toastShown = false;
  var storageErrorShown = false;
  var storageFault="", storedRaw=null, localStop=false, ADAPTIVE_KEY="pp-adaptive-learning-v1";
  var LOCK="pp-progress-storage-v1";

  function blank() {
    return {
      xp: 0,
      history: [],
      ach: {},
      tests: {},
      reviews: {},
      scn: { done: 0, perfect: 0, chains: 0, completed: {} }
    };
  }

  function storageText(ru,en,zh){var lang=window.PP&&PP.getLang?PP.getLang():"ru";return lang==="en"?en:lang==="zh"?zh:ru;}
  function warning(){
    if(storageFault==="invalid"||storageFault==="orphan") return storageText("Сохранённые данные не прочитаны или остались от прежнего согласия. Они не перезаписываются. Скачайте резервную копию или явно сбросьте прогресс.","Saved data cannot be read or remain from previous consent. They are not overwritten. Download a recovery copy or explicitly reset progress.","无法读取已保存的数据，或数据来自先前的同意。不会覆盖这些数据。请下载恢复副本或明确重置进度。");
    if(storageFault==="disable") return storageText("Сохранение в этой вкладке остановлено, но не удалось отключить его для всего браузера. Проверьте настройки хранения сайта.","Saving is stopped in this tab, but could not be disabled for the whole browser. Check site storage settings.","此标签页已停止保存，但无法在整个浏览器中停用保存。请检查网站存储设置。");
    if(storageFault==="delete") return storageText("Не удалось удалить все сохранённые данные. Проверьте настройки хранения и повторите явное удаление.","Could not delete all saved data. Check storage settings and explicitly retry deletion.","无法删除全部已保存数据。请检查存储设置并明确重试删除。");
    if(storageFault==="changed") return storageText("Прогресс изменился в другой вкладке. Новая запись не сохранена, прежние данные не перезаписаны.","Progress changed in another tab. The new record was not saved; existing data were not overwritten.","另一标签页已修改进度。新记录未保存，原有数据未被覆盖。");
    return storageText("Не удалось прочитать или сохранить прогресс. Проверьте свободное место и настройки хранения. Прежние данные не перезаписываются при ошибке чтения.","Could not read or save progress. Check storage and free space. Existing data are not overwritten after a read failure.","无法读取或保存进度。请检查存储和可用空间。读取失败时不会覆盖现有数据。");
  }
  function notifyFault(){if(storageFault&&!storageErrorShown){storageErrorShown=true;toast(warning());}}
  function update(){document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));}
  function withStorageLock(action){
    var locks=window.navigator&&window.navigator.locks;
    if(locks&&typeof locks.request==="function") return locks.request(LOCK,action).catch(function(){storageFault="write";notifyFault();update();});
    return action();
  }
  function consentNow(){try{return !localStop&&localStorage.getItem(CONSENT)==="1";}catch(e){return false;}}
  function removeChecked(key){localStorage.removeItem(key);if(localStorage.getItem(key)!==null)throw Error("Storage deletion failed");}
  function downloadRecovery(){
    try{var data={kind:"pp-progress-recovery",version:1,consent:localStorage.getItem(CONSENT),progress:localStorage.getItem(KEY),adaptive:localStorage.getItem(ADAPTIVE_KEY)};
      var url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json;charset=utf-8"}));var a=document.createElement("a");a.href=url;a.download="first-aid-progress-recovery.json";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);
      toast(storageText("Начато скачивание локальной копии. Не отправляйте её посторонним. Ошибка хранения ещё не устранена.","Local recovery copy download started. Do not share it. The storage problem is not fixed.","已开始下载本地恢复副本，请勿与他人分享。存储问题尚未解决。"));
    }catch(e){toast(warning());}
  }

  function safeCount(value, max) {
    // Progress events and persisted state are JSON data: accept only actual
    // non-negative safe integers, not booleans, strings, fractions or Infinity.
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return 0;
    return Math.min(value, max == null ? 1000000000 : max);
  }

  function load(preserveVolatile) {
    var wasEnabled=enabled, raw;
    try {enabled=!localStop&&localStorage.getItem(CONSENT)==="1";}
    catch(e){enabled=false;storageFault="read";if(!preserveVolatile||wasEnabled)state=blank();return false;}
    if (!enabled) { if(!preserveVolatile||wasEnabled)state=blank();storedRaw=null;if(!localStop&&storageFault!=="orphan"&&storageFault!=="delete")storageFault="";return !storageFault; }
    try {raw=localStorage.getItem(KEY);storedRaw=raw;}catch(e){state=blank();storageFault="read";return false;}
    if (raw===null) { state = blank();storageFault="";storageErrorShown=false;return true; }
    try {
      var d = JSON.parse(raw);
      if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Invalid progress data");
      var scn = d.scn && typeof d.scn === "object" && !Array.isArray(d.scn) ? d.scn : {};
      var history = Array.isArray(d.history) ? d.history.slice(0, MAX_HISTORY).filter(function (h) {
        return h && typeof h === "object" && !Array.isArray(h) && typeof h.t === "number" && Number.isFinite(h.t) && h.t > 0;
      }).map(function (h) {
        return {
          t: h.t,
          type: typeof h.type === "string" ? h.type.slice(0, 40) : "action",
          title: typeof h.title === "string" ? h.title.slice(0, 160) : "",
          xp: safeCount(h.xp, 10000)
        };
      }) : [];
      var tests = {};
      if (d.tests && typeof d.tests === "object" && !Array.isArray(d.tests)) {
        Object.keys(d.tests).slice(0, 100).forEach(function (key) {
          if (TEST_FILES.indexOf(key) === -1) return;
          var value = d.tests[key];
          if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100) tests[key] = value;
        });
      }
      var reviews = {};
      TEST_FILES.forEach(function (file) {
        var item = d.reviews && d.reviews[file];
        if (item && Number.isInteger(item.pct) && item.pct >= 0 && item.pct <= 100 &&
            Number.isSafeInteger(item.at) && item.at > 0 && item.at <= Date.now()) {
          reviews[file] = { pct: item.pct, at: item.at };
          if (mixCode(item.mix)) reviews[file].mix = item.mix;
        }
      });
      var completed = {};
      if (scn.completed && typeof scn.completed === "object" && !Array.isArray(scn.completed)) {
        Object.keys(scn.completed).slice(0, 5000).forEach(function (key) {
          // Scenario IDs are stable catalog identifiers: s001-s100, k01-k08 and r001-r392.
          // Ignore arbitrary keys from edited or corrupted localStorage.
          if (!/^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(key)) return;
          var value = scn.completed[key];
          if (typeof value === "number" && Number.isFinite(value) && value > 0) completed[key] = value;
        });
      }
      var achievements = {};
      if (d.ach && typeof d.ach === "object" && !Array.isArray(d.ach)) {
        ACHIEVEMENTS.forEach(function (item) {
          var value = d.ach[item.id];
          if (typeof value === "number" && Number.isFinite(value) && value > 0) achievements[item.id] = value;
        });
      }
      state = {
        xp: safeCount(d.xp),
        history: history,
        ach: achievements,
        tests: tests,
        reviews: reviews,
        scn: {
          done: safeCount(scn.done, 100000),
          perfect: safeCount(scn.perfect, 100000),
          chains: safeCount(scn.chains, 100000),
          completed: completed
        }
      };
      storageFault="";storageErrorShown=false;return true;
    } catch (e) {
      state = blank();storageFault="invalid";return false;
    }
  }

  function save() {
    if (!enabled || storageFault) return false;
    try {
      if(!consentNow()){enabled=false;storageFault="changed";notifyFault();return false;}
      if(localStorage.getItem(KEY)!==storedRaw){storageFault="changed";notifyFault();return false;}
      var next=JSON.stringify(state);localStorage.setItem(KEY,next);storedRaw=next;
      if(!consentNow()) { try{if(localStorage.getItem(CONSENT)!=="1"&&localStorage.getItem(KEY)===next)removeChecked(KEY);}catch(e){} enabled=false;storageFault="changed";notifyFault();return false; }
      storageErrorShown=false;return true;
    }catch(e){storageFault="write";notifyFault();return false;}
  }

  function levelOf(xp) {
    var cur = LEVELS[0];
    for (var i = 0; i < LEVELS.length; i++) {
      if (xp >= LEVELS[i].min) cur = LEVELS[i];
    }
    return cur;
  }

  function nextLevel(xp) {
    for (var i = 0; i < LEVELS.length; i++) {
      if (xp < LEVELS[i].min) return LEVELS[i];
    }
    return null;
  }

  function has(id) {
    return !!state.ach[id];
  }

  function unlock(id) {
    if (state.ach[id]) return null;
    state.ach[id] = Date.now();
    var a = null;
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (ACHIEVEMENTS[i].id === id) a = ACHIEVEMENTS[i];
    }
    return a;
  }

  function toast(html) {
    var el = document.createElement("div");
    el.className = "pp-toast";
    el.setAttribute("role", "status");
    el.textContent = String(html);
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add("is-on"); });
    setTimeout(function () {
      el.classList.remove("is-on");
      setTimeout(function () { el.remove(); }, 300);
    }, 6000);
  }

  function announce(xp, unlocked) {
    if (unlocked && unlocked.length) {
      var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
      var names = unlocked.map(function (a) {
        var title = lang === "ru" ? a.title : (window.PP_SETTINGS && PP_SETTINGS.translate ? PP_SETTINGS.translate(a.title) : a.title);
        return a.icon + " " + title;
      }).join(", ");
      var prefix = lang === "zh" ? "成就：" : lang === "en" ? "achievement: " : "достижение: ";
      toast((xp > 0 ? "+" + xp + " XP · " : "") + prefix + names);
      return;
    }
    if (!enabled) {
      if (toastShown) return;
      toastShown = true;
      var tl = window.PP && PP.getLang ? PP.getLang() : "ru";
      var offMsg = tl === "zh"
        ? "已获得 +" + xp + " XP，但进度未保存。请打开 progress.html 启用保存。"
        : tl === "en"
          ? "Earned +" + xp + " XP, but progress is not saved. Open progress.html to enable saving."
          : "Начислено +" + xp + " XP, но прогресс не сохраняется. Откройте progress.html, чтобы включить сохранение.";
      toast(offMsg);
      return;
    }
    toast("+" + xp + " XP");
  }

  function addXp(xp, title, type) {
    xp = Math.max(0, Math.round(xp));
    if (!xp) return;
    state.xp += xp;
    state.history.unshift({ t: Date.now(), type: type || "action", title: title || "", xp: xp });
    state.history = state.history.slice(0, MAX_HISTORY);
    var unlocked = [];
    if (state.xp >= 300) { var a = unlock("xp_300"); if (a) unlocked.push(a); }
    var persisted=save();
    if(!enabled||persisted)announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function onTest(d) {
    if (!d || typeof d !== "object") return;
    var total = safeCount(d.total, 1000);
    var score = safeCount(d.score, total);
    var file = typeof d.file === "string" ? d.file.trim().slice(0, 100) : "";
    if (!total || TEST_FILES.indexOf(file) === -1 || score > total) return;
    var pct = Math.round((score / total) * 100);
    var firstAttempt = !Object.prototype.hasOwnProperty.call(state.tests, file);
    var prev = state.tests[file] || 0;
    if (firstAttempt || pct > prev) state.tests[file] = pct;
    state.reviews[file] = { pct: pct, at: Date.now() };
    if (mixCode(d.mix)) state.reviews[file].mix = d.mix;
    var xp = firstAttempt ? score * 2 + (pct >= 80 ? 10 : 0) : 0;
    var unlocked = [];
    var a = unlock("first_test"); if (a) unlocked.push(a);
    if (pct >= 80) { a = unlock("test_80"); if (a) unlocked.push(a); }
    if (pct === 100) { a = unlock("test_100"); if (a) unlocked.push(a); }
    if (TEST_FILES.slice(0,5).every(function (f) { return Object.prototype.hasOwnProperty.call(state.tests,f); })) { a = unlock("all_tests"); if (a) unlocked.push(a); }
    if (xp > 0) {
      state.xp += xp;
      state.history.unshift({ t: Date.now(), type: "test", title: (typeof d.title === "string" ? d.title : file).slice(0, 160), xp: xp });
      state.history = state.history.slice(0, MAX_HISTORY);
    }
    if (state.xp >= 300) { a = unlock("xp_300"); if (a) unlocked.push(a); }
    var persisted=save();
    if ((!enabled||persisted) && (xp > 0 || unlocked.length)) announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function onScenario(d) {
    if (!d || typeof d !== "object") return;
    var total = safeCount(d.total, 1000);
    var correct = safeCount(d.correct, total);
    var chain = d.chain === true;
    var id = typeof d.id === "string" ? d.id.trim().slice(0, 120) : "";
    if (!total || correct > total || !/^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(id)) return;
    if (Object.prototype.hasOwnProperty.call(state.scn.completed, id)) return;
    state.scn.completed[id] = Date.now();
    state.scn.done += 1;
    if (correct === total) state.scn.perfect += 1;
    if (chain) state.scn.chains += 1;
    var xp = correct * 3 + (chain && correct === total ? 10 : 0);
    var unlocked = [];
    var a = unlock("first_scn"); if (a) unlocked.push(a);
    if (total && correct === total) { a = unlock("scn_perfect"); if (a) unlocked.push(a); }
    if (chain && total >= 3 && correct === total) { a = unlock("chain"); if (a) unlocked.push(a); }
    if (state.scn.done >= 10) { a = unlock("ten_scn"); if (a) unlocked.push(a); }
    state.xp += xp;
    state.history.unshift({ t: Date.now(), type: "scenario", title: (typeof d.title === "string" ? d.title : (typeof d.id === "string" ? d.id : "Ситуация")).slice(0, 160), xp: xp });
    state.history = state.history.slice(0, MAX_HISTORY);
    if (state.xp >= 300) { a = unlock("xp_300"); if (a) unlocked.push(a); }
    var persisted=save();
    if(!enabled||persisted)announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function snapshot() {
    return {
      enabled: enabled,
      storageBlocked: !!storageFault,
      xp: state.xp,
      level: levelOf(state.xp),
      next: nextLevel(state.xp),
      ach: Object.assign({}, state.ach),
      tests: Object.assign({}, state.tests),
      scn: Object.assign({}, state.scn),
      history: state.history.slice(0, 10)
    };
  }

  function setEnabled(on) {
    return withStorageLock(function(){
      if(on){
        try{
          localStop=false;
          if(localStorage.getItem(CONSENT)==="1"){load(false);notifyFault();update();return;}
          if(localStorage.getItem(KEY)!==null||localStorage.getItem(ADAPTIVE_KEY)!==null){enabled=false;storageFault="orphan";notifyFault();update();return;}
          localStorage.setItem(CONSENT,"1");if(localStorage.getItem(CONSENT)!=="1")throw Error("Consent not saved");
          enabled=true;storedRaw=null;storageFault="";storageErrorShown=false;save();
        }catch(e){enabled=false;storageFault="write";notifyFault();}
      }else{
        localStop=true;enabled=false;state=blank();storedRaw=null;
        try{removeChecked(CONSENT);}catch(e){storageFault="disable";notifyFault();update();return;}
        var deletionFailed=false;[KEY,ADAPTIVE_KEY].forEach(function(key){try{removeChecked(key)}catch(e){deletionFailed=true;}});
        storageFault=deletionFailed?"delete":"";localStop=deletionFailed;if(deletionFailed)notifyFault();else storageErrorShown=false;
      }
      update();
    });
  }

  function reset() {
    return withStorageLock(function(){
      var failed=false;
      try{if(consentNow()){localStorage.setItem(KEY,JSON.stringify(blank()));storedRaw=localStorage.getItem(KEY);if(storedRaw!==JSON.stringify(blank()))throw Error("Reset failed");}else removeChecked(KEY);}
      catch(e){failed=true;}
      try{removeChecked(ADAPTIVE_KEY);}catch(e){failed=true;}
      if(failed){storageFault="delete";notifyFault();update();return;}
      state=blank();enabled=consentNow();storageFault=localStop?"disable":"";storageErrorShown=false;
      document.dispatchEvent(new CustomEvent("pp:progress-reset", { detail: snapshot() }));update();
    });
  }

  // Latest attempt drives review, best score remains the achievement metric.
  function reviewPlan() {
    var lang = window.PP ? window.PP.getLang() : "ru";
    function tr(ru, en, zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
    var files = TEST_FILES.filter(function (file) { return state.reviews[file]; });
    if (!files.length) return '<div class="pp-card"><a href="tests.html?set=2">' +
      tr("Начать диагностику по алгоритму", "Start algorithm assessment", "开始流程测评") + '</a></div>';
    function due(file) {
      var r = state.reviews[file];
      return r.at + (r.pct < 80 ? 1 : r.pct < 100 ? 3 : 7) * 86400000;
    }
    files.sort(function (a,b) { return due(a) - due(b); });
    var topics = [
      tr("Право","Law","法律"), tr("Алгоритм","Sequence","流程"),
      tr("СЛР и АНД","CPR and AED","心肺复苏与AED"),
      tr("Кровотечения и травмы","Bleeding and injuries","出血与创伤"),
      tr("Ситуации","Cases","情景"),
      tr("Право и обязанности","Legal duties","法律与职责"),
      tr("Безопасность на месте","Scene safety","现场安全"),
      tr("Кровотечения","Bleeding","出血"),
      tr("СЛР","CPR","心肺复苏"),
      tr("Дефибриллятор (АНД)","Defibrillator (AED)","自动体外除颤器"),
      tr("Устойчивое боковое положение","Recovery position","恢复体位"),
      tr("Инородное тело в дыхательных путях","Choking","气道异物"),
      tr("Ожоги и перегрев","Burns and overheating","烧伤与过热"),
      tr("Переохлаждение и отморожение","Hypothermia and frostbite","失温与冻伤"),
      tr("Отравления и укусы","Poisoning and bites","中毒与咬伤"),
      tr("Травмы","Injuries","创伤"),
      tr("Судороги","Seizures","惊厥"),
      tr("Психологическая поддержка","Psychological support","心理支持"),
      tr("Вызов помощи и передача","Emergency call and handover","呼救与交接"),
      tr("Утопление и острые состояния","Drowning and acute conditions","溺水与急症"),
      tr("Порядок действий","Sequence of care","救助顺序"),
      tr("Весь курс","Full course","全部课程"),tr("По темам","By topic","按主题")
    ];
    topics = topics.concat(topics.slice(5,21).map(function (label) { return label + " · " + tr("свой тест","custom","自选"); }));
    var rows = files.map(function (file) {
      var i = TEST_FILES.indexOf(file);
      var days = Math.ceil((due(file) - Date.now()) / 86400000);
      var query = state.reviews[file].mix ? "mix=" + state.reviews[file].mix : "set=" + (i+1);
      return '<li><a href="tests.html?' + query + '">' + topics[i] + '</a> · ' +
        state.reviews[file].pct + '% · ' + (days <= 0 ? tr("повторить сегодня","review today","今天复习") :
        tr("дней до повтора","days until review","距离复习天数") + " — " + days) + '</li>';
    });
    return '<section class="pp-card"><h2>' + tr("План повторения","Review plan","复习计划") +
      '</h2><p>' + tr("По последней попытке. Ниже 80% — через сутки, 80–99% — через три дня, 100% — через неделю.",
      "Latest score. Under 80% — one day, 80–99% — three days, 100% — one week.",
      "按最近成绩，低于80%隔一天，80–99%隔三天，100%隔一周。") + '</p><ol>' + rows.join("") + '</ol></section>';
  }

  function renderInto(root) {
    var focused=document.activeElement, focusId=focused&&focused.id&&root.contains&&root.contains(focused)?focused.id:"";
    if (!root) return;
    var s = snapshot();
    var lvl = s.level;
    var next = s.next;
    var from = lvl.min;
    var to = next ? next.min : lvl.min;
    var pct = next ? Math.max(0, Math.min(100, Math.round(((s.xp - from) / (to - from)) * 100))) : 100;

    var achHtml = ACHIEVEMENTS.map(function (a) {
      return (
        '<div class="pp-ach' + (s.ach[a.id] ? " is-on" : "") + '">' +
        '<span class="pp-ach-ico" aria-hidden="true">' + a.icon + "</span>" +
        "<b>" + a.title + "</b><span>" + a.text + "</span></div>"
      );
    }).join("");

    var histHtml = s.history.length
      ? s.history.map(function (h) {
          var d = new Date(h.t);
          var when = ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + " " +
            ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
          return "<li><span>" + when + " · " + escapeHtml(h.title) + "</span><b>+" + h.xp + "</b></li>";
        }).join("")
      : '<li class="pp-empty">Пока нет записей. Пройдите тест или ситуацию.</li>';

    root.innerHTML = (s.storageBlocked ? '<div class="notice" role="status">'+escapeHtml(warning())+'<p><button class="btn secondary" type="button" id="pp-progress-recovery">'+escapeHtml(storageText("Скачать локальную резервную копию","Download local recovery copy","下载本地恢复副本"))+'</button></p></div>' : "") + reviewPlan() +
      '<div class="pp-card">' +
      '<div class="pp-progress-head">' +
      "<div><div class=\"pp-level\">Уровень</div><div class=\"pp-xp-num\">" + lvl.name + "</div>" +
      '<div class="pp-level" style="margin-top:6px">' + s.xp + " XP" +
      (next ? " · до «" + next.name + "» " + Math.max(0, next.min - s.xp) + " XP" : " · максимальный уровень") +
      "</div></div>" +
      '<div><span class="pp-badge ' + (s.enabled && !s.storageBlocked ? "ok" : "warn") + '">' +
      (s.storageBlocked ? storageText("Сохранение заблокировано","Saving blocked","保存已阻止") : s.enabled ? "Сохранение включено" : "Сохранение выключено") + "</span></div>" +
      "</div>" +
      '<div class="pp-xp-bar" role="progressbar" aria-label="Прогресс опыта" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      "</div>" +

      '<div class="pp-section"><h2>Достижения</h2><div class="pp-ach-grid">' + achHtml + "</div></div>" +

      '<div class="pp-section"><h2>Последние начисления</h2><div class="pp-card"><ul class="pp-hist">' + histHtml + "</ul></div></div>" +

      '<div class="pp-section"><h2>Сохранение на устройстве</h2>' +
      '<div class="pp-consent"><p>По умолчанию сайт не сохраняет результаты. Если включить сохранение, баллы и достижения будут храниться только в этом браузере (localStorage), не покинут устройство и не будут отправлены на сервер. Отключение удаляет данные.</p>' +
      '<label class="pp-radio-row" style="display:inline-flex"><input type="checkbox" id="pp-consent-toggle"' + (s.enabled ? " checked" : "") + "> Сохранять прогресс на этом устройстве</label>" +
      '<div class="pp-actions" style="margin-top:12px"><button class="btn ghost" type="button" id="pp-reset">Сбросить прогресс</button></div></div></div>';

    var t = root.querySelector("#pp-consent-toggle");
    if (t) t.addEventListener("change", function () {
      var lang = window.PP ? window.PP.getLang() : "ru";
      var msg = lang === "en" ? "Delete saved progress and the review plan?" :
        lang === "zh" ? "删除已保存的学习进度和复习计划？" : "Удалить сохранённый прогресс и план повторения?";
      if (!t.checked && !window.confirm(msg)) { t.checked = true; return; }
      setEnabled(t.checked);
    });
    var recovery=root.querySelector("#pp-progress-recovery");if(recovery)recovery.addEventListener("click",downloadRecovery);
    var r = root.querySelector("#pp-reset");
    if (r) r.addEventListener("click", function () {
      var msg = window.PP && PP.t
        ? PP.t("Сбросить баллы, достижения и историю?", "Reset points, achievements and history?")
        : "Сбросить баллы, достижения и историю?";
      if (window.confirm(msg)) { reset(); }
    });
    if(focusId&&/^[a-z0-9_-]+$/i.test(focusId)){var nextFocus=root.querySelector("#"+focusId);if(nextFocus&&typeof nextFocus.focus==="function")nextFocus.focus({preventScroll:true});}
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function consume(handler,detail){return withStorageLock(function(){if(!load(true)){notifyFault();update();return;}handler(detail);});}
  document.addEventListener("pp:test-complete", function (e) { consume(onTest,e.detail); });
  document.addEventListener("pp:scenario-complete", function (e) { consume(onScenario,e.detail); });
  if(window.addEventListener)window.addEventListener("storage",function(e){if(e.key===KEY||e.key===CONSENT||e.key===null)withStorageLock(function(){load(true);notifyFault();update();});});

  load(false);

  window.PP_PROGRESS = {
    get: snapshot,
    setEnabled: setEnabled,
    reset: reset,
    renderInto: renderInto,
    levels: LEVELS,
    achievements: ACHIEVEMENTS,
    enabled: function () { return consentNow() && !storageFault; },
    withStorageLock: withStorageLock
  };
})();
