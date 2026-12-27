(function () {
  "use strict";
  var fileInput = document.getElementById("learner-assignment-file");
  var codeInput = document.getElementById("learner-code");
  var preview = document.getElementById("learner-assignment-preview");
  var startButton = document.getElementById("learner-start");
  var status = document.getElementById("learner-status");
  var historyList = document.getElementById("learner-history-list");
  var historyClear = document.getElementById("learner-history-clear");
  var assignment = null, STORAGE_KEY = "pp-learner-assignment-v1", scenarioCatalog = Object.create(null), scenarioCatalogState = "loading";
  var saveChoice = document.getElementById("learner-save");
  var retry = document.getElementById("learner-retry");
  var fileName = document.getElementById("learner-file-name");
  var drop = document.getElementById("learner-drop");
  var readNumber = 0, pending = false;
  var codeKey = "pp-learner-code-v1", progressKey = "pp-learner-checkpoint-v1";
  var saveKey = "pp-learner-save", transitionKey = "pp-learner-transition-v1";
  var sessionKeys = [STORAGE_KEY, codeKey, progressKey, saveKey], storageLocked = false;
  var recoveryButton = document.getElementById("learner-recovery");
  function storageText(ru,en,zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }
  function readSession() {
    var snapshot = Object.create(null);
    sessionKeys.forEach(function (key) { snapshot[key]=sessionStorage.getItem(key); });
    return snapshot;
  }
  function writeRaw(key,value) {
    if (sessionStorage.getItem(key) === value) return;
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,value);
  }
  // Web Storage only commits one key at a time. Persist the exact old bytes
  // first, then write the new metadata; remove the checkpoint only last.
  // A crash/denial before the marker is removed means rollback, not success.
  function recoverTransition() {
    var raw=sessionStorage.getItem(transitionKey);
    if (raw === null) return false;
    var record=JSON.parse(raw);
    if (!record || record.version !== 1 || Object.keys(record).length !== 3 || !record.before || !record.planned ||
        typeof record.before !== "object" || Array.isArray(record.before) || Object.keys(record.before).length !== sessionKeys.length ||
        typeof record.planned !== "object" || Array.isArray(record.planned) || !Object.keys(record.planned).length ||
        Object.keys(record.planned).some(function (key) { return sessionKeys.indexOf(key)===-1 || !(record.planned[key]===null || typeof record.planned[key]==="string"); }) ||
        sessionKeys.some(function (key) { return !Object.prototype.hasOwnProperty.call(record.before,key) ||
          !(record.before[key]===null || typeof record.before[key]==="string"); })) throw Error("Invalid saved transition");
    // Never overwrite an unexpected third state; preserve recovery bytes instead.
    if(sessionKeys.some(function(key){var current=sessionStorage.getItem(key);return current!==record.before[key] && (!Object.prototype.hasOwnProperty.call(record.planned,key)||current!==record.planned[key]);})) throw Error("Session changed during recovery");
    sessionKeys.forEach(function (key) { writeRaw(key,record.before[key]); });
    sessionStorage.removeItem(transitionKey);
    return true;
  }
  function commitSession(before,after) {
    if (sessionStorage.getItem(transitionKey) !== null || sessionKeys.some(function (key) { return sessionStorage.getItem(key)!==before[key]; })) throw Error("Session changed");
    var planned=Object.create(null);sessionKeys.forEach(function(key){if(before[key]!==after[key])planned[key]=after[key];});
    if(!Object.keys(planned).length) return;
    sessionStorage.setItem(transitionKey,JSON.stringify({version:1,before:before,planned:planned}));
    // Any later exception leaves a durable recovery marker until rollback succeeds.
    [STORAGE_KEY,codeKey,saveKey,progressKey].forEach(function (key) { if(sessionStorage.getItem(key)!==before[key])throw Error("Session changed");writeRaw(key,after[key]); });
    sessionStorage.removeItem(transitionKey);
  }
  function lockedMessage() {
    return storageText("Не удалось восстановить временные данные. Не начинайте новую попытку: скачайте резервную копию (если доступна), восстановите доступ к хранилищу и обновите страницу.",
      "Temporary data could not be recovered. Do not start a new attempt: download a recovery copy if available, restore storage access and reload.",
      "无法恢复临时数据。请勿开始新的尝试；如果可以，请下载恢复副本，恢复存储访问后刷新页面。");
  }
  if (recoveryButton) recoveryButton.addEventListener("click",function () {
    try {
      var recovery={kind:"pp-learner-session-recovery",version:1,transition:sessionStorage.getItem(transitionKey),temporary:readSession()};
      var url=URL.createObjectURL(new Blob([JSON.stringify(recovery,null,2)],{type:"application/json;charset=utf-8"}));
      var a=document.createElement("a");a.href=url;a.download="learner-temporary-recovery.json";document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);
      say(storageText("Начато скачивание локальной копии. Проверьте файл. Временное хранилище ещё не восстановлено; не отправляйте копию посторонним.","Local recovery copy download started. Check the file. Temporary storage has not been recovered; do not share the copy with others.","已开始下载本地恢复副本。请检查文件。临时存储尚未恢复；不要与他人分享副本。"));
    } catch (error) { say(lockedMessage(),true); }
  });

  function say(message, error) { status.textContent = message; status.setAttribute("data-state", error ? "error" : "ok"); }
  function localized(ru, en) { return window.PP && typeof PP.t === "function" ? PP.t(ru, en) : ru; }
  function escapeHtml(value) { return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function validAssignment(data) {
    var keys = ["kind", "version", "assignmentId", "lessonId", "groupLabel", "title", "briefing", "scenarioIds", "mode", "createdAt"];
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).some(function (key) { return keys.indexOf(key) === -1; }) ||
        data.kind !== "pp-learner-assignment" || data.version !== 1 ||
        typeof data.assignmentId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(data.assignmentId) ||
        (data.lessonId != null && (typeof data.lessonId !== "string" || !/^[a-z0-9-]{1,48}$/i.test(data.lessonId))) ||
        (data.groupLabel != null && (typeof data.groupLabel !== "string" || data.groupLabel.length > 60)) ||
        typeof data.title !== "string" || !data.title.trim() || data.title.length > 120 ||
        typeof data.briefing !== "string" || data.briefing.length > 600 ||
        !Array.isArray(data.scenarioIds) || data.scenarioIds.length < 2 || data.scenarioIds.length > 5 ||
        data.scenarioIds.some(function (id) { return typeof id !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(id); }) ||
        data.scenarioIds.some(function (id, index) { return data.scenarioIds.indexOf(id) !== index; }) ||
        (data.mode !== "practice" && data.mode !== "exam") ||
        !Number.isSafeInteger(data.createdAt) || data.createdAt < 1) throw new Error("Файл задания повреждён или имеет неподдерживаемый формат.");
    return { kind: data.kind, version: 1, assignmentId: data.assignmentId, lessonId: data.lessonId || "", groupLabel: String(data.groupLabel || "").trim(), title: data.title.trim(), briefing: data.briefing, scenarioIds: data.scenarioIds.slice(), mode: data.mode, createdAt: data.createdAt };
  }
  function scenarioName(id) { return scenarioCatalog[id] || ("Ситуация " + id); }
  function loadScenarioCatalog() {
    scenarioCatalogState = "loading";
    render();
    var catalogRequest;
    if (window.PP && typeof PP.loadJson === "function") {
      catalogRequest = PP.loadJson("scenarios/index.json");
    } else if (window.fetch) {
      catalogRequest = window.PP_TRUST.data("scenarios/index.json").then(function (response) {
        if (!response.ok) throw new Error(localized("Каталог ситуаций недоступен.", "The scenario catalog is unavailable."));
        return response.json();
      });
    } else {
      scenarioCatalogState = "error";
      render();
      return Promise.resolve();
    }
    return catalogRequest.then(function (data) {
      var items = Array.isArray(data) ? data : data && data.items;
      if (!Array.isArray(items) || !items.length) throw new Error(localized("Некорректный или пустой каталог ситуаций.", "The scenario catalog is invalid or empty."));
      items.forEach(function (item) {
        if (item && typeof item.id === "string" && /^[a-z0-9_-]{1,48}$/i.test(item.id) && typeof item.title === "string") {
          scenarioCatalog[item.id] = item.title;
        }
      });
      if (!Object.keys(scenarioCatalog).length) throw new Error(localized("В каталоге нет доступных ситуаций.", "No available scenarios were found in the catalog."));
      scenarioCatalogState = "ready";
      render();
      if (assignment && !completedCount()) {
        var missing = missingScenarioIds();
        say(missing.length
          ? localized("В задании есть неизвестные ситуации. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios. Ask the instructor to create a new assignment file.")
          : localized("Список ситуаций проверен. Задание готово к выполнению.", "The scenario list is verified. The assignment is ready."), missing.length > 0);
      }
    }).catch(function () {
      scenarioCatalogState = "error";
      render();
      if (assignment) say(localized("Не удалось проверить список ситуаций. Обновите страницу при подключённом сайте и повторите загрузку задания.", "The scenario list could not be verified. Refresh the site while online and reload the assignment."), true);
    });
  }
  function missingScenarioIds() {
    if (!assignment || scenarioCatalogState !== "ready") return [];
    return assignment.scenarioIds.filter(function (id) {
      return !Object.prototype.hasOwnProperty.call(scenarioCatalog, id);
    });
  }
  function historyWarning() {
    return window.PP && PP.getLang && PP.getLang() === "zh" ? "无法读取历史记录。已停用保存和删除功能。完成任务后请下载报告。"
      : localized("Не удалось прочитать историю. Сохранение и удаление заблокированы. После задания скачайте отчёт.",
          "Cannot read history. Saving and deletion are disabled. Download the report after completing the assignment.");
  }
  function renderHistory() {
    if (!historyList) return;
    historyClear.disabled = true;
    var code = String(codeInput.value || "").trim().toLocaleLowerCase();
    if (!code) { historyList.innerHTML = '<p class="pc-note">Введите условный код выше, чтобы посмотреть сохранённые результаты.</p>'; return; }
    var history;
    try { history = window.PP_LEARNER_HISTORY.read(); }
    catch (error) { historyList.textContent = historyWarning(); return; }
    var items = history.filter(function (item) { return item.studentCode.toLocaleLowerCase() === code; })
      .sort(function (a, b) { return b.completedAt - a.completedAt; });
    if (!items.length) { historyList.innerHTML = '<p class="pc-note">Для этого кода пока нет сохранённых завершённых заданий на этом устройстве.</p>'; return; }
    historyClear.disabled = false;
    historyList.innerHTML = items.map(function (item) {
      var totalCorrect = item.results.reduce(function (sum, result) { return sum + (Number(result.correct) || 0); }, 0);
      var totalQuestions = item.results.reduce(function (sum, result) { return sum + (Number(result.total) || 0); }, 0);
      var weak = item.results.filter(function (result) { return result.percent < 70; });
      var date = new Date(item.completedAt).toLocaleDateString("ru-RU");
      return '<article class="learner-history-entry"><div class="learner-history-entry-head"><strong>' + escapeHtml(item.title) + '</strong><span>' + date + '</span></div>' +
        '<p><b>' + (totalQuestions ? Math.round(totalCorrect * 100 / totalQuestions) : 0) + '%</b> общий результат · ' + item.results.length + ' ситуаций · ' + totalCorrect + '/' + totalQuestions + ' верных решений</p>' +
        '<ul>' + item.results.map(function (result) { return '<li>' + (Object.hasOwn(scenarioCatalog, result.scenarioId) && result.percent < 70
          ? '<a href="scenarios.html?case=' + encodeURIComponent(result.scenarioId) + '">' + escapeHtml(result.title) + ' · Повторить</a>'
          : escapeHtml(result.title)) + ' — ' + result.percent + '%</li>'; }).join("") + '</ul>' +
        (weak.length ? '<p class="learner-history-review"><strong>Стоит повторить:</strong> ' + weak.map(function (result) { return escapeHtml(result.title); }).join(", ") + '</p>' : '<p class="learner-history-good">По результатам этой серии нет ситуаций ниже 70%. Продолжайте практику.</p>') +
        '</article>';
    }).join("");
  }
  function completedCount() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(progressKey));
      if (assignment && saved && saved.lessonId === assignment.lessonId && saved.assignmentId === assignment.assignmentId && saved.studentCode === codeInput.value.trim() &&
          saved.mode === assignment.mode && Array.isArray(saved.results) && saved.results.length <= assignment.scenarioIds.length &&
          saved.results.every(function (result, i) { return result.id === assignment.scenarioIds[i]; })) return saved.results.length;
    } catch (error) { return 0; }
    return 0;
  }
  function render() {
    retry.hidden = scenarioCatalogState !== "error";
    preview.hidden = !assignment;
    var count = completedCount();
    var complete = assignment && count === assignment.scenarioIds.length;
    saveChoice.disabled = storageLocked || !!complete;
    fileInput.disabled=storageLocked;codeInput.disabled=storageLocked;
    var missing = missingScenarioIds();
    startButton.disabled = storageLocked || pending || !assignment || scenarioCatalogState !== "ready" || missing.length > 0;
    if (recoveryButton) recoveryButton.hidden = !storageLocked;
    startButton.textContent = complete ? "Открыть итог и скачать отчёт" : count ? "Продолжить задание" : "Начать выполнение";
    var step = complete ? 2 : assignment && !missing.length ? 1 : 0;
    document.querySelectorAll(".study-steps li").forEach(function (item, i) {
      if (i === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
    });
    renderHistory();
    fileName.textContent = assignment ? "Выбрать другой файл" : "Открыть задание";
    if (!assignment) { preview.innerHTML = ""; return; }
    var mode = assignment.mode === "exam" ? "Экзамен · разбор в конце серии" : "Тренировка · разбор после каждого решения";
    var message = scenarioCatalogState === "loading" ? "Проверяем ситуации…"
      : scenarioCatalogState === "error" ? "Выполнение заблокировано до загрузки каталога."
      : missing.length ? "Нет в каталоге — " + missing.join(", ")
      : "Пройдено " + count + " из " + assignment.scenarioIds.length;
    preview.innerHTML = "<strong>" + escapeHtml(assignment.title) + "</strong><p>" +
      (assignment.groupLabel ? "Группа " + escapeHtml(assignment.groupLabel) + " · " : "") + mode + "</p>" +
      (assignment.briefing ? "<p>" + escapeHtml(assignment.briefing) + "</p>" : "") +
      '<ol class="learner-scenario-list">' + assignment.scenarioIds.map(function (id, i) {
        return "<li>" + escapeHtml(scenarioName(id)) + (i < count ? " · пройдено" : "") + "</li>";
      }).join("") + "</ol><b>" + escapeHtml(message) + "</b>";
  }
  async function loadFile(file) {
    if (!file) return;
    if(storageLocked){say(lockedMessage(),true);return;}
    var number = ++readNumber;
    pending = true;
    render();
    try {
      if (file.size > 20000) throw new Error("Файл задания превышает 20 КБ.");
      var data = JSON.parse(await file.text());
      if (number !== readNumber) return;
      if (data && data.kind === "pp-scenario-mission-result") throw new Error("Это отчёт. Выберите файл задания от преподавателя.");
      assignment = validAssignment(data);
      say(missingScenarioIds().length ? "Есть неизвестные ситуации. Запросите новый файл." : "Файл открыт. Проверьте код и группу.", !!missingScenarioIds().length);
    } catch (error) {
      if (number !== readNumber) return;
      assignment = null;
      say(error instanceof SyntaxError ? "Не удалось прочитать JSON. Проверьте файл задания." : error.message, true);
    } finally {
      if (number === readNumber) { pending = false; render(); }
    }
  }
  fileInput.addEventListener("change", function () { loadFile(fileInput.files[0]); fileInput.value = ""; });
  drop.addEventListener("dragover", function (event) { event.preventDefault(); drop.classList.add("dragging"); });
  drop.addEventListener("dragleave", function () { drop.classList.remove("dragging"); });
  drop.addEventListener("drop", function (event) {
    event.preventDefault(); drop.classList.remove("dragging"); loadFile(event.dataTransfer.files[0]);
  });
  retry.addEventListener("click", loadScenarioCatalog);
  startButton.addEventListener("click", function () {
    if (storageLocked) { say(lockedMessage(),true); return; }
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
    if (scenarioCatalogState !== "ready") { say(localized("Список ситуаций ещё не проверен. Обновите страницу и повторите попытку.", "The scenario list has not been verified yet. Refresh the page and try again."), true); return; }
    var unavailableScenarios = missingScenarioIds();
    if (unavailableScenarios.length) { say(localized("В задании есть неизвестные ситуации: {ids}. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios: {ids}. Ask the instructor to create a new assignment file.").replace("{ids}", unavailableScenarios.join(", ")), true); return; }
    var code = String(codeInput.value || "").trim();
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) { say("Введите условный код: до 24 букв, цифр, точки, дефиса или подчёркивания.", true); codeInput.focus(); return; }
    try {
      recoverTransition();
      var before=readSession(), next=Object.assign({},before);
      if (!completedCount() && before[progressKey] !== null) {
        if (!window.confirm("Заменить прошлую попытку в этой вкладке? Сначала скачайте отчёт, если он ещё нужен.")) return;
        next[progressKey]=null;
      }
      var payload = Object.assign({}, assignment);
      if (!payload.lessonId) delete payload.lessonId;
      next[STORAGE_KEY]=JSON.stringify(payload);next[codeKey]=code;next[saveKey]=saveChoice.checked?"1":"0";
      commitSession(before,next);
    }
    catch (error) {
      try { recoverTransition(); } catch (recoveryError) { storageLocked=true; }
      render();
      say(storageLocked?lockedMessage():storageText("Браузер не разрешил временно сохранить задание. Прежняя попытка не удалена. Проверьте настройки хранения сайта.","The browser could not temporarily save the assignment. The previous attempt was not deleted. Check site storage settings.","浏览器无法临时保存任务。之前的尝试未被删除。请检查网站存储设置。"),true); return;
    }
    say("Задание открывается. Удачной работы."); window.location.href = "scenarios.html?learnerAssignment=1";
  });
  document.getElementById("learner-clear").addEventListener("click", function () {
    try {
      if ((sessionStorage.getItem(progressKey)!==null || sessionStorage.getItem(transitionKey)!==null) && !window.confirm(storageText("Удалить текущую попытку, отчёт и временную резервную запись из вкладки? Сохранённые баллы останутся в истории.","Remove the current attempt, report and temporary recovery record from this tab? Saved history remains.","是否删除此标签页中的当前尝试、报告和临时恢复记录？已保存的历史记录将保留。"))) return;
      [transitionKey,STORAGE_KEY,codeKey,saveKey,progressKey].forEach(function (key) { sessionStorage.removeItem(key); });
    } catch (error) { storageLocked=true;render();say(storageText("Не удалось очистить все данные вкладки. Проверьте настройки хранения сайта.","Could not clear all tab data. Check site storage settings.","无法清除所有标签页数据。请检查网站存储设置。"), true); return; }
    storageLocked=false;readNumber++; pending = false; assignment = null; codeInput.value = ""; saveChoice.checked = false;
    render(); say("Задание и код очищены.");
  });
  codeInput.addEventListener("input", render);
  codeInput.addEventListener("keydown", function (event) { if (event.key === "Enter") startButton.click(); });
  historyClear.addEventListener("click", function () {
    var code = codeInput.value.trim().toLocaleLowerCase();
    if (!code || !window.confirm("Удалить сохранённые баллы для кода " + code + "?")) return;
    try {
      window.PP_LEARNER_HISTORY.clearCode(code);
      renderHistory(); say("История этого кода удалена.");
    } catch (error) {
      renderHistory();
      say(window.PP && PP.getLang && PP.getLang() === "zh" ? "无法清空此浏览器中的历史记录。" :
        localized("Не удалось очистить историю в этом браузере.", "Cannot clear history in this browser."), true);
    }
  });
  function restore() {
    var recovered=false;
    try {
      recovered=recoverTransition();storageLocked=false;
      var raw = sessionStorage.getItem(STORAGE_KEY);
      assignment = raw ? validAssignment(JSON.parse(raw)) : null;
      codeInput.value = assignment ? sessionStorage.getItem(codeKey) || "" : "";
      saveChoice.checked = sessionStorage.getItem(saveKey) === "1";
    } catch (error) { assignment = null;storageLocked=true; }
    render();
    if(storageLocked) say(lockedMessage(),true);
    else if (completedCount()) say("Попытка восстановлена в этой вкладке.");
    else if (recovered) say(storageText("Незавершённая запись отменена. Прежние временные данные восстановлены.","The incomplete write was rolled back. Previous temporary data were recovered.","未完成的写入已回滚，之前的临时数据已恢复。"));
  }
  window.addEventListener("pageshow", function (event) { if (event.persisted) restore(); });
  restore();
  loadScenarioCatalog();
})();
