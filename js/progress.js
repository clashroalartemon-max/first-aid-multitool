/* Прогресс: баллы, уровни, достижения. Хранение — только по согласию пользователя. */
(function () {
  "use strict";

  var KEY = "pp-progress-v1";
  var CONSENT = "pp-progress-consent";
  // The generation is an opaque local reset boundary, never a user identity.
  // Legacy consent=1 and journals without this field remain readable.
  var GENERATION = "pp-progress-generation-v1";
  var MAX_HISTORY = 60, MAX_TIMESTAMP=253402300799999-7*86400000;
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
  var generation = null;
  var revocationBlocked = false;
  var state = blank();
  var toastShown = false;
  var storageErrorShown = false;
  var readFault = false, journalBlocked = false, deletionProblem=false, pendingWrites=0;
  function beforeUnload(e){if(pendingWrites){e.preventDefault();e.returnValue="";}}
  function settleWrite(){if(--pendingWrites===0 && window.removeEventListener)window.removeEventListener("beforeunload",beforeUnload);}
  // A single origin-scoped lock serializes both journals and consent changes.
  // Unsupported browsers keep the existing best-effort synchronous behavior.
  // A rejected lock request is NOT permission to write without the lock.
  function journalLock(work, onError) {
    var locks;
    try{locks=window.navigator && window.navigator.locks;}
    catch(e){if(onError)onError();else storageWarning();return;}
    if (!locks || typeof locks.request !== "function") return work();
    if(pendingWrites++===0&&window.addEventListener)window.addEventListener("beforeunload",beforeUnload);
    function failed(){if(onError)onError();else storageWarning();}
    try {
      return locks.request("pp-local-learning-journal-v1", function () { return work(); }).catch(failed).finally(settleWrite);
    } catch (e) { settleWrite();failed(); }
  }
  var liveStates={core:null,adaptive:null},livePending=false,lastLive=null,lastPlanLive=null;
  function updateLearningStatus(part,next){
    if(!document.getElementById||!document.getElementById("pp-learning-status")||!(part==="core"||part==="adaptive"))return;
    liveStates[part]=next;
    if(livePending)return;
    livePending=true;
    Promise.resolve().then(function(){
      livePending=false;
      var core=liveStates.core,adaptive=liveStates.adaptive,region=document.getElementById("pp-learning-status");
      if(!core||!adaptive||!region)return;
      var l=window.PP&&window.PP.getLang?window.PP.getLang():"ru";
      function tr(ru,en,zh){return l==="en"?en:l==="zh"?zh:ru;}
      var messages=[core.enabled?tr("Сохранение включено.","Saving is on.","保存已开启。"):tr("Сохранение выключено.","Saving is off.","保存已关闭。")];
      if(core.deletion||adaptive.deletion)messages.push(tr("Не удалось подтвердить удаление учебных данных. Проверьте хранилище и повторите сброс.","Could not confirm deletion of learning data. Check storage and retry Reset.","无法确认学习数据已删除。请检查存储并重试重置。"));
      if(core.problem||adaptive.problem)messages.push(tr("Не удалось прочитать или записать учебный журнал. Проверьте хранилище.","Unable to read or write the learning journal. Check storage.","无法读取或写入学习记录。请检查存储。"));
      if(core.clock||adaptive.clock)messages.push(tr("Проверьте часы устройства: сохранённые даты позже текущего времени.","Check the device clock: some saved dates are later than the current time.","请检查设备时钟：部分保存日期晚于当前时间。"));
      var text=messages.join(" ");
      if(text!==lastLive){lastLive=text;region.textContent=text;}
      // Count updates must not re-announce an unchanged privacy/clock/error
      // warning. Their independent stable region changes only if its text does.
      var planRegion=document.getElementById("pp-learning-plan-status");
      var planText=core.enabled&&adaptive.enabled&&!core.deletion&&!adaptive.deletion&&!core.problem&&!adaptive.problem?
        tr("Персональный план, попыток: ","Personal plan, attempts: ","个人计划，练习次数：")+adaptive.count+".":"";
      if(planRegion&&planText!==lastPlanLive){lastPlanLive=planText;planRegion.textContent=planText;}
    });
  }
  function storageWarning() {
    var l = window.PP && window.PP.getLang ? window.PP.getLang() : "ru";
    toast(l==="en"?"Learning data could not be saved. Check storage and try again.":l==="zh"?"无法保存学习数据，请检查存储设置后重试。":"Не удалось сохранить учебные данные. Проверьте хранилище и повторите попытку.");
  }
  function completion(work) {
    readFault=false;
    var wasEnabled=durableEnabled(), epoch=safeGet(GENERATION);
    if(readFault){storageWarning();return;}
    function guarded(){
      readFault=false;
      var now=durableEnabled(), current=safeGet(GENERATION);
      if(readFault){storageWarning();return;}
      if(now!==wasEnabled||current!==epoch)return;
      return work();
    }
    // No consent means no durable journal mutation; don't hold a Web Lock
    // or trigger an unsaved-data navigation warning for ephemeral practice.
    return wasEnabled?journalLock(guarded):guarded();
  }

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

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { readFault=true; return null; }
  }

  function safeSet(key, val) {
    try { localStorage.setItem(key, val); return localStorage.getItem(key)===val; } catch (e) { return false; }
  }

  function safeRemove(key) {
    try { localStorage.removeItem(key); return localStorage.getItem(key)===null; } catch (e) { return false; }
  }

  function durableEnabled() {
    return !revocationBlocked && safeGet(CONSENT) === "1";
  }

  function freshGeneration() {
    // This value only prevents obsolete local writes crossing a reset boundary.
    // It is not an authentication token and is never transmitted.
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + "-" + Math.random().toString(36).slice(2);
  }

  function syncBeforeMutation() {
    // Reload the most recent saved journal so a pre-opened tab cannot revive
    // deleted history or overwrite a previously saved result from another tab.
    if (durableEnabled()) load();
    else if (enabled) { enabled = false; generation = null; state = blank(); }
  }

  function safeCount(value, max) {
    // Progress events and persisted state are JSON data: accept only actual
    // non-negative safe integers, not booleans, strings, fractions or Infinity.
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return 0;
    return Math.min(value, max == null ? 1000000000 : max);
  }

  function load() {
    readFault=false; journalBlocked=false;
    enabled = durableEnabled();
    generation = enabled ? safeGet(GENERATION) : null;
    if (!enabled) {
      state=blank();
      // On a confirmed off-consent state, any remaining journal is hidden.
      // A denied read cannot establish that deletion happened.
      var off=safeGet(CONSENT), orphan=safeGet(KEY), orphanGeneration=safeGet(GENERATION);
      if(!readFault && off!=="1"){
        if(orphan===null&&orphanGeneration===null)revocationBlocked=false;
        deletionProblem=orphan!==null||orphanGeneration!==null||revocationBlocked;
      }
      return;
    }
    var raw = safeGet(KEY);
    if(readFault){journalBlocked=true;state=blank();return;}
    if (raw===null) { state = blank(); deletionProblem=false; return; }
    try {
      var d = JSON.parse(raw);
      if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error("Invalid progress data");
      if ((d.generation === undefined ? null : d.generation) !== generation) { state=blank();deletionProblem=true;return; }
      deletionProblem=false;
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
            Number.isSafeInteger(item.at) && item.at > 0 && item.at <= MAX_TIMESTAMP) {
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
    } catch (e) {
      journalBlocked=true; state = blank();
    }
  }

  function save() {
    if (!enabled) return false;
    if(journalBlocked){storageWarning();return false;}
    if (!durableEnabled() || safeGet(GENERATION) !== generation) {
      load();
      return false;
    }
    var raw = JSON.stringify(generation === null ? state : Object.assign({},state,{generation:generation}));
    var ok = safeSet(KEY, raw);
    // A reset or opt-out may have occurred in another document during the
    // write. Keep the new generation; only remove the exact stale value
    // we wrote. Readers also reject any obsolete generation.
    readFault=false;
    var consentNow=durableEnabled(), currentGeneration=safeGet(GENERATION);
    if(readFault){storageWarning();return false;}
    if (!consentNow || currentGeneration !== generation) {
      if(safeGet(KEY)===raw&&!safeRemove(KEY)){deletionProblem=true;storageWarning();}
      load();
      return false;
    }
    if (!ok && !storageErrorShown) {
      storageErrorShown = true;
      toast("Не удалось сохранить прогресс на устройстве. Проверьте свободное место и настройки хранения браузера.");
    }
    if (ok) {storageErrorShown=false;deletionProblem=false;}
    return ok;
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
    if (!save() && enabled) { load(); document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() })); return; }
    announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function onTest(d,dispatchedAt) {
    if (!d || typeof d !== "object") return;
    var total = safeCount(d.total, 1000);
    var score = safeCount(d.score, total);
    var file = typeof d.file === "string" ? d.file.trim().slice(0, 100) : "";
    if (!total || TEST_FILES.indexOf(file) === -1 || score > total) return;
    syncBeforeMutation();
    if(journalBlocked){storageWarning();return;}
    // Use event completion time, not the later time at which a Web Lock
    // became available. An earlier clock setting must not erase a review.
    var at=Number.isSafeInteger(d.completedAt)&&d.completedAt>0&&d.completedAt<=MAX_TIMESTAMP?d.completedAt:dispatchedAt;
    var pct = Math.round((score / total) * 100);
    var firstAttempt = !Object.prototype.hasOwnProperty.call(state.tests, file);
    var prev = state.tests[file] || 0;
    if (firstAttempt || pct > prev) state.tests[file] = pct;
    state.reviews[file] = { pct: pct, at: at };
    if (mixCode(d.mix)) state.reviews[file].mix = d.mix;
    var xp = firstAttempt ? score * 2 + (pct >= 80 ? 10 : 0) : 0;
    var unlocked = [];
    var a = unlock("first_test"); if (a) unlocked.push(a);
    if (pct >= 80) { a = unlock("test_80"); if (a) unlocked.push(a); }
    if (pct === 100) { a = unlock("test_100"); if (a) unlocked.push(a); }
    if (TEST_FILES.slice(0,5).every(function (f) { return Object.prototype.hasOwnProperty.call(state.tests,f); })) { a = unlock("all_tests"); if (a) unlocked.push(a); }
    if (xp > 0) {
      state.xp += xp;
      state.history.unshift({ t: at, type: "test", title: (typeof d.title === "string" ? d.title : file).slice(0, 160), xp: xp });
      state.history = state.history.slice(0, MAX_HISTORY);
    }
    if (state.xp >= 300) { a = unlock("xp_300"); if (a) unlocked.push(a); }
    if (!save() && enabled) { load(); document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() })); return; }
    if (xp > 0 || unlocked.length) announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function onScenario(d,dispatchedAt) {
    if (!d || typeof d !== "object") return;
    var total = safeCount(d.total, 1000);
    var correct = safeCount(d.correct, total);
    var chain = d.chain === true;
    var id = typeof d.id === "string" ? d.id.trim().slice(0, 120) : "";
    if (!total || correct > total || !/^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(id)) return;
    syncBeforeMutation();
    if(journalBlocked){storageWarning();return;}
    if (Object.prototype.hasOwnProperty.call(state.scn.completed, id)) return;
    var at=Number.isSafeInteger(d.completedAt)&&d.completedAt>0&&d.completedAt<=MAX_TIMESTAMP?d.completedAt:dispatchedAt;
    state.scn.completed[id] = at;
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
    state.history.unshift({ t: at, type: "scenario", title: (typeof d.title === "string" ? d.title : (typeof d.id === "string" ? d.id : "Ситуация")).slice(0, 160), xp: xp });
    state.history = state.history.slice(0, MAX_HISTORY);
    if (state.xp >= 300) { a = unlock("xp_300"); if (a) unlocked.push(a); }
    if (!save() && enabled) { load(); document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() })); return; }
    announce(xp, unlocked);
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function snapshot() {
    if(enabled){
      readFault=false;
      var permitted=durableEnabled(), current=safeGet(GENERATION);
      if(!permitted||readFault){enabled=false;generation=null;state=blank();}
      else if(current!==generation)load();
    }
    return {
      enabled: enabled,
      xp: state.xp,
      level: levelOf(state.xp),
      next: nextLevel(state.xp),
      ach: Object.assign({}, state.ach),
      tests: Object.assign({}, state.tests),
      scn: Object.assign({}, state.scn),
      history: state.history.slice(0, 10)
    };
  }

  function discardSavedProgress() {
    enabled = false;
    generation = null;
    state = blank();
    // Revoke consent first, before removing the journal, to close the gate
    // for other tabs. A blocked removal must never be reported as a success.
    var consentRemoved = safeRemove(CONSENT);
    if(!consentRemoved) consentRemoved=safeSet(CONSENT,"0");
    var dataRemoved = safeRemove(KEY);
    var generationRemoved = safeRemove(GENERATION);
    revocationBlocked = !(consentRemoved && dataRemoved && generationRemoved);
    deletionProblem=revocationBlocked;
    if (revocationBlocked) toast("Не удалось удалить сохранённый прогресс полностью. Проверьте настройки хранения браузера.");
  }

  function rotateGeneration() {
    var next = freshGeneration();
    if (!safeSet(GENERATION,next)) return false;
    generation = next;
    return true;
  }

  function setEnabledNow(on) {
    if (on) {
      readFault=false;
      var wasEnabled = durableEnabled();
      if(readFault){storageWarning();document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));return;}
      syncBeforeMutation();
      if(readFault){storageWarning();document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));return;}
      revocationBlocked = false;
      if (wasEnabled) {
        enabled = true;
      } else if (!rotateGeneration() || !safeSet(CONSENT,"1")) {
        discardSavedProgress();
        if (!storageErrorShown) {
          storageErrorShown = true;
          toast("Браузер запретил сохранение. Разрешите локальное хранилище и повторите попытку.");
        }
      } else {
        enabled = true;
        storageErrorShown = false;
        save();
      }
    } else {
      discardSavedProgress();
    }
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function resetNow() {
    readFault=false;
    syncBeforeMutation();
    var previous=safeGet(KEY);
    if(readFault){storageWarning();return;}
    if(enabled){
      // A failed generation rotation cannot invalidate the old journal.
      if(!rotateGeneration()){storageWarning();document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));return;}
      var epoch=generation;
      state=blank();journalBlocked=false;
      if(!save()){
        // The reset is a deletion request even if a blank replacement
        // cannot be written (quota, storage policy, browser fault).
        // Remove ONLY the exact old bytes and only within this reset epoch.
        readFault=false;
        var current=safeGet(KEY), durableEpoch=safeGet(GENERATION);
        if(readFault)deletionProblem=true;
        else if(current===previous&&current!==null)
          deletionProblem=durableEpoch!==epoch||!safeRemove(KEY);
        else if(current===null)deletionProblem=false;
        if(deletionProblem)storageWarning();
      }
    } else {
      // Also allow an explicit reset to retry a previously denied removal.
      discardSavedProgress();
      journalBlocked=false;
    }
    document.dispatchEvent(new CustomEvent("pp:progress-reset", { detail: snapshot() }));
    document.dispatchEvent(new CustomEvent("pp:progress-update", { detail: snapshot() }));
  }

  function setEnabled(on){return journalLock(function(){setEnabledNow(on);},function(){
    // Privacy revocation is allowed even when the lock service fails.
    // The generation checks prevent obsolete cooperating writers restoring it.
    if(!on)setEnabledNow(false);
    else{storageWarning();document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));}
  });}
  function reset(){return journalLock(resetNow);}

  // Latest attempt drives review, best score remains the achievement metric.
  function reviewPlan() {
    var lang = window.PP ? window.PP.getLang() : "ru";
    function tr(ru, en, zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
    var files = TEST_FILES.filter(function (file) { return state.reviews[file]; });
    if (!files.length) return '<div class="pp-card"><a data-progress-focus="diagnostic" href="tests.html?set=2">' +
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
      var mix=state.reviews[file].mix, missingSettings=i>=21&&!mix;
      var builder=/^builder-(\d\d)\.json$/.exec(file);
      var query=mix?"mix="+mix:i<21?"set="+(i+1):builder?"set="+(5+Number(builder[1])):file==="course.json"?"mix=ffff-0-32-0":"";
      var suffix=missingSettings?" · "+tr("старые настройки не сохранены","old settings unavailable","旧设置不可用"):"";
      return '<li><a data-progress-focus="review-'+file+'" href="tests.html' + (query?"?"+query:"") + '">' + topics[i] + '</a>'+suffix+' · ' +
        state.reviews[file].pct + '% · ' + (days <= 0 ? tr("повторить сегодня","review today","今天复习") :
        tr("дней до повтора","days until review","距离复习天数") + " — " + days) + '</li>';
    });
    var clockNote=files.some(function(file){return state.reviews[file].at>Date.now();})?
      '<p role="status" aria-live="off">'+tr("Некоторые даты позже часов устройства. Данные сохранены; проверьте дату и время.","Some saved dates are later than the device clock. Data is retained; check date and time.","部分保存日期晚于设备时钟。数据已保留；请检查日期和时间。")+'</p>':"";
    return '<section class="pp-card"><h2>' + tr("План повторения","Review plan","复习计划") +
      '</h2>'+clockNote+'<p>' + tr("По последней попытке. Ниже 80% — через сутки, 80–99% — через три дня, 100% — через неделю.",
      "Latest score. Under 80% — one day, 80–99% — three days, 100% — one week.",
      "按最近成绩，低于80%隔一天，80–99%隔三天，100%隔一周。") + '</p><ol>' + rows.join("") + '</ol></section>';
  }

  function renderInto(root) {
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

    var focusId="",focusKey="";
    if(root.contains&&document.activeElement&&root.contains(document.activeElement)){
      focusId=document.activeElement.id;
      focusKey=document.activeElement.getAttribute("data-progress-focus")||"";
    }
    var deletionLabel=window.PP&&window.PP.getLang?window.PP.getLang():"ru";
    var deletionWarning=deletionProblem||revocationBlocked ?  '<div class="pp-card" role="status" aria-live="off">'+
      (deletionLabel==="en"?"Could not confirm deletion of old progress data. Check storage permissions and retry Reset.":deletionLabel==="zh"?"无法确认旧进度数据已删除。请检查存储权限后重试重置。":"Не удалось подтвердить удаление старого прогресса. Проверьте разрешения хранилища и повторите сброс.")+'</div>':"";
    var warning=journalBlocked ?  '<div class="pp-card" role="status" aria-live="off">'+
      ((window.PP&&window.PP.getLang&&window.PP.getLang())==="en"?"Learning history could not be read. Existing data was not overwritten; check browser storage or use a confirmed reset.":(window.PP&&window.PP.getLang&&window.PP.getLang())==="zh"?"无法读取学习历史，已有数据未被覆盖。请检查存储设置，或确认后重置。":"Не удалось прочитать журнал. Сохранённые данные не заменены; проверьте хранилище или подтвердите сброс.")+'</div>':"";
    root.innerHTML = deletionWarning+warning+reviewPlan() +
      '<div class="pp-card">' +
      '<div class="pp-progress-head">' +
      "<div><div class=\"pp-level\">Уровень</div><div class=\"pp-xp-num\">" + lvl.name + "</div>" +
      '<div class="pp-level" style="margin-top:6px">' + s.xp + " XP" +
      (next ? " · до «" + next.name + "» " + Math.max(0, next.min - s.xp) + " XP" : " · максимальный уровень") +
      "</div></div>" +
      '<div><span class="pp-badge ' + (s.enabled ? "ok" : "warn") + '">' +
      (s.enabled ? "Сохранение включено" : "Сохранение выключено") + "</span></div>" +
      "</div>" +
      '<div class="pp-xp-bar" role="progressbar" aria-label="Прогресс опыта" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
      "</div>" +

      '<div class="pp-section"><h2>Достижения</h2><div class="pp-ach-grid">' + achHtml + "</div></div>" +

      '<div class="pp-section"><h2>Последние начисления</h2><div class="pp-card"><ul class="pp-hist">' + histHtml + "</ul></div></div>" +

      '<div class="pp-section"><h2>Сохранение на устройстве</h2>' +
      '<div class="pp-consent"><p>По умолчанию сайт не сохраняет результаты. Если включить сохранение, баллы и достижения будут храниться только в этом браузере (localStorage), не покинут устройство и не будут отправлены на сервер. Отключение удаляет данные.</p>' +
      '<label class="pp-radio-row" style="display:inline-flex"><input type="checkbox" id="pp-consent-toggle" aria-describedby="pp-learning-privacy"' + (s.enabled ? " checked" : "") + "> Сохранять прогресс на этом устройстве</label>" +
      '<div class="pp-actions" style="margin-top:12px"><button class="btn ghost" type="button" id="pp-reset">Сбросить прогресс</button></div></div></div>';

    var t = root.querySelector("#pp-consent-toggle");
    if (t) t.addEventListener("change", function () {
      var lang = window.PP ? window.PP.getLang() : "ru";
      var msg = lang === "en" ? "Delete saved progress and the review plan?" :
        lang === "zh" ? "删除已保存的学习进度和复习计划？" : "Удалить сохранённый прогресс и план повторения?";
      if (!t.checked && !window.confirm(msg)) { t.checked = true; return; }
      setEnabled(t.checked);
    });
    var r = root.querySelector("#pp-reset");
    var target=null;
    if(focusId===(t&&t.id))target=t;
    else if(focusId===(r&&r.id))target=r;
    else if(focusKey&&root.querySelectorAll){
      var links=Array.from(root.querySelectorAll("[data-progress-focus]"));
      target=links.find(function(a){return a.getAttribute("data-progress-focus")===focusKey;})||links[0]||t;
    }
    if(target&&target.focus){
      target.focus({preventScroll:true});
      if(target.getBoundingClientRect){var rect=target.getBoundingClientRect();if(rect.top<0||rect.bottom>window.innerHeight)target.scrollIntoView({block:"nearest",inline:"nearest"});}
    }
    updateLearningStatus("core",{enabled:s.enabled,deletion:deletionProblem||revocationBlocked,problem:journalBlocked,
      clock:s.enabled&&Object.keys(state.reviews).some(function(file){return state.reviews[file].at>Date.now();})});
    if (r) r.addEventListener("click", function () {
      var msg = window.PP && PP.t
        ? PP.t("Сбросить баллы, достижения и историю?", "Reset points, achievements and history?")
        : "Сбросить баллы, достижения и историю?";
      if (window.confirm(msg)) reset();
    });
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  document.addEventListener("pp:test-complete", function (e) { var d=e.detail,at=Date.now();completion(function(){onTest(d,at);}); });
  document.addEventListener("pp:scenario-complete", function (e) {
    var d=e.detail,at=Date.now();
    // Explicit assignment results belong to the learner report/history,
    // never to the personal journal of the browser. Old producers had no
    // flag; protect their assignment URL as a compatibility fallback.
    if(!d||d.assigned===true||(typeof d.assigned!=="boolean"&&window.location&&new URLSearchParams(window.location.search).has("learnerAssignment")))return;
    completion(function(){onScenario(d,at);});
  });

  load();
  if (typeof window.addEventListener === "function") {
    window.addEventListener("storage", function (e) {
      if (e.key !== null && e.key !== KEY && e.key !== CONSENT && e.key !== GENERATION) return;
      load();
      document.dispatchEvent(new CustomEvent("pp:progress-update", {detail:snapshot()}));
    });
  }

  window.PP_PROGRESS = {
    get: snapshot,
    setEnabled: setEnabled,
    reset: reset,
    renderInto: renderInto,
    levels: LEVELS,
    achievements: ACHIEVEMENTS,
    enabled: durableEnabled,
    journalLock: journalLock,
    storageWarning: storageWarning,
    updateLearningStatus: updateLearningStatus,
    pending: function(){return pendingWrites;}
  };
  if(deletionProblem&&!enabled){
    journalLock(function(){
      readFault=false;
      var flag=safeGet(CONSENT);
      if(!readFault&&flag!=="1"){
        discardSavedProgress();
        document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));
      }
    });
  }
})();
