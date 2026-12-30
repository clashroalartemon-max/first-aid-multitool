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
  var readFault = false, journalBlocked = false, consentUnknown = false, deletionProblem=false, pendingWrites=0;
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
      var unknown=core.unknown||adaptive.unknown;
      var messages=[unknown?tr("Не удалось подтвердить согласие на сохранение. Проверьте хранилище и выполните повторную проверку.","Saving consent could not be confirmed. Check storage and recheck.","无法确认保存同意状态。请检查存储设置并重新检查。"):core.enabled?tr("Сохранение включено.","Saving is on.","保存已开启。"):tr("Сохранение выключено.","Saving is off.","保存已关闭。")];
      if(core.deletion||adaptive.deletion)messages.push(tr("Не удалось подтвердить удаление учебных данных. Проверьте хранилище и повторите сброс.","Could not confirm deletion of learning data. Check storage and retry Reset.","无法确认学习数据已删除。请检查存储并重试重置。"));
      if(core.problem||adaptive.problem)messages.push(tr("Не удалось прочитать или записать учебный журнал. Проверьте хранилище.","Unable to read or write the learning journal. Check storage.","无法读取或写入学习记录。请检查存储。"));
      if(core.clock||adaptive.clock)messages.push(tr("Проверьте часы устройства: сохранённые даты позже текущего времени.","Check the device clock: some saved dates are later than the current time.","请检查设备时钟：部分保存日期晚于当前时间。"));
      var text=messages.join(" ");
      if(text!==lastLive){lastLive=text;region.textContent=text;}
      // Count updates must not re-announce an unchanged privacy/clock/error
      // warning. Their independent stable region changes only if its text does.
      var planRegion=document.getElementById("pp-learning-plan-status");
      var planText=!unknown&&core.enabled&&adaptive.enabled&&!core.deletion&&!adaptive.deletion&&!core.problem&&!adaptive.problem?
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

  function readConsentFlag() {
    try { return localStorage.getItem(CONSENT); }
    catch(e) { readFault=true; consentUnknown=true; return null; }
  }
  function durableEnabled() {
    return !revocationBlocked && readConsentFlag() === "1";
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
    readFault=false; journalBlocked=false; consentUnknown=false;
    enabled = durableEnabled();
    generation = enabled ? safeGet(GENERATION) : null;
    if (!enabled) {
      state=blank();
      // On a confirmed off-consent state, any remaining journal is hidden.
      // A denied read cannot establish that deletion happened.
      var off=readConsentFlag(), orphan=safeGet(KEY), orphanGeneration=safeGet(GENERATION);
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
      if(d.selfRestored===true)state.selfRestored=true;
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
    } else readConsentFlag();
    // Hide the unconfirmed journal, not a purported zero result. Only load()
    // (explicit recheck or the normal accepted-state refresh) resolves it.
    if(consentUnknown){enabled=false;generation=null;state=blank();}
    return {
      enabled: enabled,
      consentUnknown:consentUnknown,
      selfRestored: state.selfRestored===true,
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
    if(s.consentUnknown){
      var prior=document.activeElement, owned=root.contains&&prior&&root.contains(prior), priorId=owned?prior.id:"";
      function tr(ru,en,zh){var l=window.PP?window.PP.getLang():"ru";return l==="en"?en:l==="zh"?zh:ru;}
      var unknownText=tr("Не удалось подтвердить согласие на хранение. Существующие данные не заменены. Баллы, достижения, история и план скрыты до повторной проверки.","Saving consent could not be confirmed. Existing data was not replaced. Points, achievements, history and plan are hidden until rechecked.","无法确认保存同意状态。已有数据未被覆盖；积分、成就、历史和计划已隐藏，等待重新检查。");
      root.innerHTML='<section class="pp-card"><h2>'+tr("Сохранение на устройстве","Saving on this device","设备保存")+'</h2><p id="pp-consent-unknown">'+unknownText+'</p>'+
        ((deletionProblem||revocationBlocked)?'<p>'+tr("Не удалось подтвердить удаление старого прогресса. Проверьте хранилище и повторите сброс.","Could not confirm deletion of old progress data. Check storage and retry Reset.","无法确认旧进度已删除。请检查存储并重试重置。")+'</p>':"")+
        '<label class="pp-radio-row"><input type="checkbox" id="pp-consent-toggle" disabled aria-describedby="pp-consent-unknown"> '+tr("Сохранять прогресс на этом устройстве","Save progress on this device","在此设备保存进度")+'</label>'+
        '<div class="pp-actions"><button class="btn secondary" type="button" id="pp-consent-recheck">'+tr("Проверить ещё раз","Recheck storage","重新检查存储")+'</button><button class="btn ghost" type="button" id="pp-reset">'+tr("Сбросить прогресс","Reset progress","重置进度")+'</button></div></section>';
      var unknownToggle=root.querySelector("#pp-consent-toggle"),recheck=root.querySelector("#pp-consent-recheck"),resetButton=root.querySelector("#pp-reset");
      unknownToggle.indeterminate=true;
      recheck.addEventListener("click",function(){
        // Read-only: do not call setEnabled, reset, nor the ordinary update
        // event which may clean up orphan adaptive records after opt-out.
        load();document.dispatchEvent(new CustomEvent("pp:progress-recheck",{detail:snapshot()}));
      });
      resetButton.addEventListener("click",function(){if(window.confirm(tr("Сбросить баллы, достижения и историю?","Reset points, achievements and history?","重置积分、成就和历史？")))reset();});
      if(owned)(priorId==="pp-reset"?resetButton:recheck).focus({preventScroll:true});
      updateLearningStatus("core",{enabled:false,unknown:true,deletion:deletionProblem||revocationBlocked,problem:journalBlocked,clock:false});
      return;
    }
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
    var restoredNotice=s.selfRestored?'<p class="notice">'+(deletionLabel==="en"?"Personal game progress restored from a local backup. Structurally checked, not authenticated or graded.":deletionLabel==="zh"?"个人游戏进度来自本地备份恢复。仅检查结构，未验证真实性或评分。":"Личный игровой прогресс восстановлен из локальной копии. Проверена структура, не подлинность или аттестация.")+'</p>':"";
    root.innerHTML = deletionWarning+warning+restoredNotice+reviewPlan() +
      '<div class="pp-card">' +
      '<div class="pp-progress-head">' +
      '<div><div class="pp-level" id="pp-game-level-label">'+(deletionLabel==="en"?"Game level":deletionLabel==="zh"?"游戏等级":"Игровой уровень")+'</div><div class="pp-xp-num">' + lvl.name + "</div>" +
      '<div class="pp-level" style="margin-top:6px">' + s.xp + " XP" +
      (next ? " · до «" + next.name + "» " + Math.max(0, next.min - s.xp) + " XP" : " · максимальный уровень") +
      "</div>" +
      (s.selfRestored?'<span id="pp-restored-level-note" class="pp-badge warn" style="margin-top:8px;white-space:normal;overflow-wrap:anywhere">'+(deletionLabel==="en"?"Restored locally · not a qualification":deletionLabel==="zh"?"本地备份恢复 · 非资格认证":"Из локальной копии · не аттестация")+'</span>':"")+
      "</div>" +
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
    if(focusId===(t&&t.id)||focusId==="pp-consent-recheck")target=t;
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

  // Separate portable core journal: structural validation, not an
  // authentication or grade. History is bounded; old XP cannot be rebuilt.
  var CORE_BACKUP_LIMIT=128*1024,coreBackupRoot=typeof document.getElementById==="function"?document.getElementById("pp-core-backup-root"):null;
  if(coreBackupRoot&&coreBackupRoot.id!=="pp-core-backup-root")coreBackupRoot=null;
  var corePreview=null,coreRead=0,coreBusy=false,coreMessage="",coreUnknown=false,coreLang="";
  function coreLanguage(){return window.PP&&window.PP.getLang?window.PP.getLang():"ru";}
  function coreTr(ru,en,zh){var l=coreLanguage();return l==="en"?en:l==="zh"?zh:ru;}
  function coreInt(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
  function coreDate(v){return coreInt(v,1,Math.min(MAX_TIMESTAMP,Date.now()));}
  function coreText(v,max){
    if(typeof v!=="string"||v.length>max)return false;
    for(var i=0;i<v.length;i++){var c=v.charCodeAt(i);if(c>=0xd800&&c<=0xdbff){if(++i>=v.length||v.charCodeAt(i)<0xdc00||v.charCodeAt(i)>0xdfff)return false;}else if(c>=0xdc00&&c<=0xdfff)return false;}
    return true;
  }
  function coreObject(v,keys,required){
    if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).some(function(k){return !keys.includes(k);})||
      required.some(function(k){return !Object.hasOwn(v,k);}))throw Error("Invalid core object");
  }
  function coreMap(v,allowed,value,max){
    if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).length>max)throw Error("Invalid map");
    var out={};Object.keys(v).sort().forEach(function(k){if(!allowed(k))throw Error("Invalid key");out[k]=value(v[k],k);});return out;
  }
  function coreCanonical(d,legacy){
    var fields=["xp","history","ach","tests","reviews","scn"];
    coreObject(d,legacy?fields.concat(["generation","selfRestored"]):fields,legacy?fields.filter(function(k){return k!=="reviews";}):fields);
    if(Object.hasOwn(d,"selfRestored")&&d.selfRestored!==true)throw Error("Invalid provenance");
    if(!coreInt(d.xp,0,1000000000)||!Array.isArray(d.history)||d.history.length>MAX_HISTORY)throw Error("Invalid history");
    var hist=d.history.map(function(h){
      coreObject(h,["t","type","title","xp"],["t","type","title","xp"]);
      if(!coreDate(h.t)||!["test","scenario","action"].includes(h.type)||!coreText(h.title,160)||
        !coreInt(h.xp,0,h.type==="test"?2010:h.type==="scenario"?3010:10000))throw Error("Invalid history row");
      return {t:h.t,type:h.type,title:h.title,xp:h.xp};
    });
    var tests=coreMap(d.tests,function(k){return TEST_FILES.includes(k);},function(v){if(!coreInt(v,0,100))throw Error("Invalid score");return v;},TEST_FILES.length);
    var reviews=coreMap(legacy&&!Object.hasOwn(d,"reviews")?{}:d.reviews,function(k){return Object.hasOwn(tests,k);},function(v,k){
      coreObject(v,["pct","at","mix"],["pct","at"]);
      if(!coreInt(v.pct,0,tests[k])||!coreDate(v.at)||Object.hasOwn(v,"mix")&&!mixCode(v.mix))throw Error("Invalid review");
      var out={pct:v.pct,at:v.at};if(v.mix)out.mix=v.mix;return out;
    },TEST_FILES.length);
    coreObject(d.scn,["done","perfect","chains","completed"],["done","perfect","chains","completed"]);
    var completed=coreMap(d.scn.completed,function(k){return /^(?:s(?:00[1-9]|0[1-9][0-9]|100)|k0[1-8]|r(?:00[1-9]|0[1-9]\d|[12]\d{2}|3[0-8]\d|39[0-2]))$/.test(k);},function(v){if(!coreDate(v))throw Error("Invalid completion");return v;},500);
    var done=Object.keys(completed).length, testCount=Object.keys(tests).length;
    if(d.scn.done!==done||!coreInt(d.scn.perfect,0,done)||!coreInt(d.scn.chains,0,done)||
      hist.filter(function(h){return h.type==="scenario";}).length>done||
      hist.filter(function(h){return h.type==="test";}).length>testCount||
      hist.reduce(function(sum,h){return sum+h.xp;},0)>d.xp||
      d.xp>done*3010+testCount*2010)throw Error("Inconsistent totals");
    var best=Object.values(tests),possible={first_test:testCount>0,test_80:best.some(function(v){return v>=80;}),test_100:best.includes(100),
      all_tests:TEST_FILES.slice(0,5).every(function(k){return Object.hasOwn(tests,k);}),first_scn:done>0,
      scn_perfect:d.scn.perfect>0,chain:d.scn.chains>0&&d.scn.perfect>0,ten_scn:done>=10,xp_300:d.xp>=300};
    var ach=coreMap(d.ach,function(k){return Object.hasOwn(possible,k)&&possible[k];},function(v){if(!coreDate(v))throw Error("Invalid achievement");return v;},ACHIEVEMENTS.length);
    return {xp:d.xp,history:hist,ach:ach,tests:tests,reviews:reviews,scn:{done:done,perfect:d.scn.perfect,chains:d.scn.chains,completed:completed}};
  }
  function coreBackupText(data){return JSON.stringify({format:"pp-core-private-backup",version:1,progress:coreCanonical(data,false)});}
  function parseCoreBackup(raw){
    if(typeof raw!=="string"||!raw||raw.length>CORE_BACKUP_LIMIT||raw.charCodeAt(0)===0xfeff)throw Error("Invalid backup");
    var d=JSON.parse(raw);
    if(!d||d.format!=="pp-core-private-backup"||d.version!==1||coreBackupText(d.progress)!==raw)throw Error("Invalid backup");
    return coreCanonical(d.progress,false);
  }
  function currentCoreBackup(){
    if(localStorage.getItem(CONSENT)!=="1"||revocationBlocked)throw Error("Consent required");
    var epoch=localStorage.getItem(GENERATION),raw=localStorage.getItem(KEY),data=blank();
    if(raw!==null){
      if(raw.length>CORE_BACKUP_LIMIT)throw Error("Invalid current progress");
      var d=JSON.parse(raw);if(!d||JSON.stringify(d)!==raw||(Object.hasOwn(d,"generation")?d.generation:null)!==epoch)throw Error("Invalid current journal");
      data=coreCanonical(d,true);
    }
    if(localStorage.getItem(CONSENT)!=="1"||localStorage.getItem(GENERATION)!==epoch||localStorage.getItem(KEY)!==raw)throw Error("Journal changed");
    return {raw:raw,epoch:epoch,data:data};
  }
  function coreCanRestore(){try{return !!(window.navigator&&window.navigator.locks&&typeof window.navigator.locks.request==="function");}catch(e){return false;}}
  function coreClear(){corePreview=null;coreRead++;coreBusy=false;}
  function coreSetMessage(text,unknown){coreMessage=text;coreUnknown=unknown===true;renderCoreBackup();}
  var sharedConsentRecheckQueued=false;
  function requestSharedConsentRecheck(){
    // Backup-local read faults can occur without a storage event. The
    // first actual consent denial must also hide other personal panels.
    // A refresh already displaying unknown consent must not recurse.
    if(consentUnknown||sharedConsentRecheckQueued)return;
    sharedConsentRecheckQueued=true;
    Promise.resolve().then(function(){
      try{
        if(consentUnknown)return;
        load();
        document.dispatchEvent(new CustomEvent("pp:progress-recheck",{detail:snapshot()}));
      }finally{sharedConsentRecheckQueued=false;}
    });
  }
  function recoverBackupFocus(owner,prior,confirmedOff){
    // Only the backup control which actually disappeared owns recovery.
    // Core and adaptive panels may render in different listeners of one
    // storage notification; resolve the new visible target after both.
    if(!prior||prior===document.body||!owner||!owner.contains||!owner.contains(prior))return function(){};
    return function(){
      Promise.resolve().then(function(){
        var active=document.activeElement;
        if(prior.isConnected&&!owner.hidden&&prior.getClientRects().length)return;
        if(active!==document.body&&active!==prior)return;
        var target=document.getElementById("pp-consent-recheck")||
          (confirmedOff?document.getElementById("pp-consent-toggle"):null)||document.getElementById("pp-reset");
        if(!target||target.disabled||!target.getClientRects().length)return;
        target.focus({preventScroll:true});
        target.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"});
      });
    };
  }
  function renderCoreBackup(){
    if(!coreBackupRoot)return;
    var flag,readable=true;try{flag=localStorage.getItem(CONSENT);}catch(e){readable=false;}
    if(!readable||flag!=="1"||revocationBlocked){
      if(!readable)requestSharedConsentRecheck();
      var restoreFocus=recoverBackupFocus(coreBackupRoot,document.activeElement,readable&&flag!=="1");
      coreClear();coreLang="";
      if(readable&&flag!=="1"){coreMessage="";coreUnknown=false;coreBackupRoot.hidden=true;coreBackupRoot.textContent="";restoreFocus();return;}
      coreBackupRoot.hidden=false;
      var warning=coreBackupRoot.querySelector("#pp-core-backup-warning");
      if(!warning){coreBackupRoot.innerHTML='<section class="pp-card adaptive-card"><p id="pp-core-backup-status" role="status" aria-live="polite" aria-atomic="true"></p><p id="pp-core-backup-warning"></p></section>';warning=coreBackupRoot.querySelector("#pp-core-backup-warning");}
      var blocked=coreTr("Не удалось подтвердить согласие на хранение. Данные и действия с копией скрыты.","Saving consent could not be confirmed. Backup data and controls are hidden.","无法确认保存同意状态。备份数据及操作已隐藏。");
      if(warning.textContent!==blocked)warning.textContent=blocked;
      var live=coreBackupRoot.querySelector("#pp-core-backup-status"),msg=coreUnknown?coreMessage:"";if(live.textContent!==msg)live.textContent=msg;restoreFocus();return;
    }
    coreBackupRoot.hidden=false;
    if(coreLang!==coreLanguage()){
      coreLang=coreLanguage();
      coreBackupRoot.innerHTML='<section class="pp-card adaptive-card"><h2>'+coreTr("Личная копия баллов и достижений","Private points and achievements backup","个人积分及成就备份")+'</h2><p>'+
        coreTr("Отдельный файл игрового прогресса: баллы, достижения, последние начисления и отметки выполнения. Нет журнала попыток или заданий преподавателя. Храните приватно. Проверяется структура, не подлинность: ограниченная история не позволяет подтвердить прежние баллы. Восстановление отмечается в профиле; это не аттестация.","Separate game-progress file: points, achievements, recent rewards and completion markers. No adaptive attempts or instructor assignments. Keep private. Structure is checked, not authenticity: bounded history cannot attest previous points. Restore is marked on the dashboard; not a grade.","独立游戏进度文件：积分、成就、最近奖励和完成标记。不含个性化练习记录或教师任务。请私密保存。仅验证结构，不验证真实性；有限历史无法证明原有积分。恢复将在面板标记，非考核。")+'</p>'+
        '<button class="btn secondary" type="button" id="pp-core-backup-export">'+coreTr("Скачать копию баллов","Download points backup","下载积分备份")+'</button>'+
        '<p><label for="pp-core-backup-file">'+coreTr("Выбрать копию для предпросмотра без записи","Choose backup for preview without writing","选择备份，仅预览不写入")+'</label></p>'+
        '<input type="file" id="pp-core-backup-file" accept=".json,application/json"><p id="pp-core-backup-preview"></p><div class="adaptive-actions">'+
        '<button class="btn secondary" type="button" id="pp-core-backup-restore" hidden>'+coreTr("Заменить баллы и достижения","Replace points and achievements","替换积分及成就")+'</button><button class="btn ghost" type="button" id="pp-core-backup-cancel" hidden>'+coreTr("Отменить","Cancel","取消")+'</button></div>'+
        '<p id="pp-core-backup-status" role="status" aria-live="polite" aria-atomic="true"></p></section>';
    }
    var preview=coreBackupRoot.querySelector("#pp-core-backup-preview"),status=coreBackupRoot.querySelector("#pp-core-backup-status"),restore=coreBackupRoot.querySelector("#pp-core-backup-restore"),cancel=coreBackupRoot.querySelector("#pp-core-backup-cancel"),input=coreBackupRoot.querySelector("#pp-core-backup-file"),prior=document.activeElement;
    var text=corePreview?coreTr("Сейчас: ","Current: ","现有：")+corePreview.current.data.xp+" XP / "+Object.keys(corePreview.current.data.ach).length+coreTr(" достижений; в копии: "," achievements; backup: "," 个成就；备份：")+corePreview.data.xp+" XP / "+Object.keys(corePreview.data.ach).length+coreTr(" достижений. Записи не изменены. Замена, не слияние; журнал попыток не меняется. Сначала скачайте текущую копию."," achievements. Nothing written. Replaces, does not merge; adaptive attempts unchanged. Download current copy first."," 个成就。未写入。替换而非合并；个性化练习记录不变。请先下载当前备份。"):"";
    if(!coreCanRestore())text+=" "+coreTr("Без безопасной блокировки доступны только скачивание и предпросмотр.","Without safe locking, download and preview only.","没有安全锁定，仅可下载及预览。");
    if(preview.textContent!==text)preview.textContent=text;if(status.textContent!==coreMessage)status.textContent=coreMessage;
    restore.hidden=!corePreview||!coreCanRestore();restore.disabled=coreBusy;cancel.hidden=!corePreview&&!coreBusy;input.disabled=coreBusy;
    if((prior===restore&&restore.hidden)||(prior===cancel&&cancel.hidden))input.focus({preventScroll:true});
  }
  async function corePreviewFile(file){
    coreClear();var token=coreRead;coreBusy=true;coreSetMessage(coreTr("Чтение копии…","Reading backup…","正在读取备份…"));
    try{
      if(!file||!coreInt(file.size,1,CORE_BACKUP_LIMIT))throw Error("Invalid size");
      var current=currentCoreBackup(),bytes=await file.arrayBuffer();if(token!==coreRead)return;
      if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size)throw Error("Invalid file");
      var v=new Uint8Array(bytes);if(v[0]===239&&v[1]===187&&v[2]===191)throw Error("BOM");
      var data=parseCoreBackup(new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(v)),fresh=currentCoreBackup();
      if(fresh.raw!==current.raw||fresh.epoch!==current.epoch)throw Error("Changed");
      corePreview={current:current,data:data};coreBusy=false;coreSetMessage(coreTr("Предпросмотр готов. Записи не изменены.","Preview ready. Nothing written.","预览已就绪。未写入。"));
    }catch(e){if(token!==coreRead)return;coreClear();coreSetMessage(coreTr("Копия не принята: неверная структура, размер, дата, либо изменившийся или недоступный журнал. Записи не изменены.","Backup rejected: invalid structure, size, date, or changed/unavailable journal. Nothing written.","备份被拒绝：结构、大小、日期无效，或日志变化／不可用。未写入。"));}
  }
  function coreRestore(){
    if(!corePreview||coreBusy||!coreCanRestore())return;
    if(!window.confirm(coreTr("Заменить личные баллы и достижения? Копия не подтверждает подлинность. Журнал попыток сохранится.","Replace personal points and achievements? Backup does not authenticate results. Adaptive attempts stay unchanged.","替换个人积分及成就？备份不验证真实性，个性化练习记录保持不变。")))return;
    var selected=corePreview,token=coreRead;coreBusy=true;coreSetMessage(coreTr("Ожидание безопасной записи…","Waiting for safe write…","正在等待安全写入…"));
    function finish(text,unknown){if(token!==coreRead)return;coreClear();coreSetMessage(text,unknown);}
    function changed(){finish(coreTr("Восстановление отменено: данные или согласие изменились, либо хранилище недоступно. Новая запись не выполнена.","Restore cancelled: data or consent changed, or storage unavailable. No new write.","恢复已取消：数据或同意状态变化，或存储不可用。未执行新写入。"));}
    function uncertain(){finish(coreTr("Исход записи неизвестен. Проверьте журнал после повторного открытия. Успешное восстановление не подтверждено.","Write outcome unknown. Reopen and check the journal. Successful restore not confirmed.","写入结果未知。请重新打开检查日志。未确认恢复成功。"),true);}
    journalLock(function(){
      if(token!==coreRead)return;
      var current,data;
      try{current=currentCoreBackup();if(current.raw!==selected.current.raw||current.epoch!==selected.current.epoch||!coreCanRestore())return changed();data=coreCanonical(selected.data,false);}catch(e){return changed();}
      data.selfRestored=true;if(current.epoch!==null)data.generation=current.epoch;
      var written=JSON.stringify(data);
      try{localStorage.setItem(KEY,written);}catch(e){
        try{if(localStorage.getItem(KEY)===current.raw)return finish(coreTr("Не удалось записать копию. Прежние байты подтверждены.","Could not write backup. Previous bytes confirmed unchanged.","无法写入备份。已确认原有数据未变化。"));}catch(ignore){}
        return uncertain();
      }
      try{
        if(localStorage.getItem(CONSENT)!=="1"||localStorage.getItem(GENERATION)!==current.epoch){
          var removed=true;
          if(localStorage.getItem(KEY)===written){localStorage.removeItem(KEY);removed=localStorage.getItem(KEY)!==written;}
          return finish(removed?coreTr("Согласие или поколение изменилось. Восстановление не подтверждено.","Consent or generation changed. Restore not confirmed.","同意或代次已变化。未确认恢复。"):coreTr("Не удалось подтвердить удаление устаревшей записи. Проверьте хранилище и повторите сброс.","Could not confirm removal of obsolete write. Check storage and retry reset.","无法确认过时写入已删除。请检查存储并重试重置。"),!removed);
        }
        if(localStorage.getItem(KEY)!==written)throw Error("Unknown outcome");
      }catch(e){return uncertain();}
      load();
      finish(coreTr("Баллы и достижения заменены; байты подтверждены. Копия не удостоверяет результаты. Журнал попыток не изменён.","Points and achievements replaced; bytes verified. Backup does not authenticate results. Adaptive attempts unchanged.","积分及成就已替换，数据已验证。备份不验证真实性。个性化练习记录未改变。"));
      document.dispatchEvent(new CustomEvent("pp:progress-update",{detail:snapshot()}));
    },changed);
  }
  if(coreBackupRoot){
    coreBackupRoot.addEventListener("change",function(e){if(e.target.id==="pp-core-backup-file"){var f=e.target.files[0];e.target.value="";if(f)corePreviewFile(f);}});
    coreBackupRoot.addEventListener("click",function(e){
      if(e.target.id==="pp-core-backup-export"){
        try{var raw=coreBackupText(currentCoreBackup().data);if(new TextEncoder().encode(raw).length>CORE_BACKUP_LIMIT)throw Error("Too large");
          var url=URL.createObjectURL(new Blob([raw],{type:"application/json;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="first-aid-private-points-backup.json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
          coreSetMessage(coreTr("Копия подготовлена для скачивания. Храните приватно.","Backup prepared for download. Keep private.","备份已准备下载，请私密保存。"));
        }catch(err){coreSetMessage(coreTr("Не удалось подготовить копию. Проверьте структуру журнала, часы и разрешения хранения.","Could not prepare backup. Check journal structure, clock and storage permissions.","无法准备备份。请检查日志结构、时钟及存储权限。"));}
      }else if(e.target.id==="pp-core-backup-restore")coreRestore();
      else if(e.target.id==="pp-core-backup-cancel"){coreClear();coreSetMessage(coreTr("Отменено. Новая запись не выполнялась.","Cancelled. No new write.","已取消，未执行新写入。"));}
    });
    document.addEventListener("pp:progress-update",renderCoreBackup);
    document.addEventListener("pp:progress-recheck",renderCoreBackup);
    document.addEventListener("pp:progress-core-recheck",renderCoreBackup);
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
      if(e.key==="pp-adaptive-learning-v1"){
        // A replay can change only the adaptive journal. If the shared
        // consent has become unreadable, refresh the core display too;
        // healthy adaptive-only changes must not rebuild the core panel.
        if(!consentUnknown){try{localStorage.getItem(CONSENT);return;}catch(err){}}
        load();
        // This is a read-only core refresh, not an ordinary update. The
        // adaptive journal has its own handler for this same storage event.
        document.dispatchEvent(new CustomEvent("pp:progress-core-recheck",{detail:snapshot()}));
        return;
      }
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
    recoverBackupFocus: recoverBackupFocus,
    requestSharedConsentRecheck: requestSharedConsentRecheck,
    levels: LEVELS,
    achievements: ACHIEVEMENTS,
    enabled: durableEnabled,
    consentUnknown: function(){return consentUnknown;},
    journalLock: journalLock,
    storageWarning: storageWarning,
    updateLearningStatus: updateLearningStatus,
    pending: function(){return pendingWrites;},
    parsePrivateCoreBackup:parseCoreBackup
  };
  renderCoreBackup();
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
