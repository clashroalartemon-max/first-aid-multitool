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
  var catalogLoading=false, catalogRetrying=false;
  var codeKey = "pp-learner-code-v1", progressKey = "pp-learner-checkpoint-v1";
  function say(message, error) { status.textContent = message; status.setAttribute("data-state", error ? "error" : "ok"); }
  function localized(ru, en, zh) {
    if (zh != null && window.PP && PP.getLang && PP.getLang() === "zh") return zh;
    return window.PP && typeof PP.t === "function" ? PP.t(ru, en) : ru;
  }
  function escapeHtml(value) { return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  // Pure strict JSON scanner synchronized with classroom-core.js (pilot strict import).
  // Keep learner independent of teacher modules; parity is verified in QA.
  function fitsUtf8(raw,maxBytes) {
    if(typeof raw!=="string"||!Number.isSafeInteger(maxBytes)||maxBytes<=0||raw.length>maxBytes)return false;
    var bytes=0;
    for(var i=0;i<raw.length;i++){
      var c=raw.charCodeAt(i);
      if(c<0x80)bytes++;
      else if(c<0x800)bytes+=2;
      else if(c>=0xd800&&c<=0xdbff&&i+1<raw.length&&raw.charCodeAt(i+1)>=0xdc00&&raw.charCodeAt(i+1)<=0xdfff){bytes+=4;i++;}
      else bytes+=3; // UTF-8 replacement for any lone surrogate, as TextEncoder
      if(bytes>maxBytes)return false;
    }
    return true;
  }
  function parseStrictJson(raw, maxBytes, oversizedMessage, malformedMessage) {
    var badText=malformedMessage||"Файл не является корректным JSON.";
    if(!fitsUtf8(raw,maxBytes))throw new Error(oversizedMessage||"Файл пуст или превышает допустимый размер.");
    if(raw.charAt(0)==="\ufeff")raw=raw.slice(1);
    var i=0,tokens=0,limit=Math.min(250000,maxBytes),atom=/(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?)/y;
    function bad(){throw new Error(badText);}
    function tick(){if(++tokens>limit)throw new Error("Слишком сложная структура JSON.");}
    function space(){while(i<raw.length&&(raw[i]===" "||raw[i]==="\t"||raw[i]==="\r"||raw[i]==="\n"))i++;}
    function string(){
      if(raw[i++]!=='"')bad();
      var start=i-1;
      while(i<raw.length){
        var c=raw[i++];
        if(c==="\\"){if(i>=raw.length)bad();i++;continue;}
        if(c==='"'){try{return JSON.parse(raw.slice(start,i));}catch(_){bad();}}
        if(c.charCodeAt(0)<32)bad();
      }
      bad();
    }
    function value(depth){
      if(depth>48)throw new Error("Слишком сложная структура JSON.");
      tick();space();
      if(raw[i]==="{"){
        i++;space();var names=new Set();
        if(raw[i]==="}"){i++;return;}
        while(true){
          space();tick();var name=string();
          if(names.has(name))throw new Error("Файл JSON содержит повторяющееся имя поля.");
          names.add(name);space();if(raw[i++]!==":")bad();
          value(depth+1);space();if(raw[i]==="}"){i++;return;}if(raw[i++]!==",")bad();
        }
      }
      if(raw[i]==="["){
        i++;space();if(raw[i]==="]"){i++;return;}
        while(true){value(depth+1);space();if(raw[i]==="]"){i++;return;}if(raw[i++]!==",")bad();}
      }
      if(raw[i]==='"'){string();return;}
      atom.lastIndex=i;var match=atom.exec(raw);if(!match)bad();i=atom.lastIndex;
    }
    value(0);space();if(i!==raw.length)bad();
    try{return JSON.parse(raw);}catch(_){bad();}
  }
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
  function scenarioName(id) { return scenarioCatalog[id] || localized("Ситуация " + id, "Scenario " + id, "情景 " + id); }
  function loadScenarioCatalog(retryControl) {
    if(catalogLoading)return Promise.resolve();
    catalogLoading=true;catalogRetrying=!!retryControl;
    var owned = retryControl && document.activeElement === retryControl;
    var moved = false;
    function observeFocus(event) {
      if (event.target !== retryControl && event.target !== document.body) moved = true;
    }
    if (owned) document.addEventListener("focusin", observeFocus);
    function finishFocus(target) {
      if (owned) document.removeEventListener("focusin", observeFocus);
      if (owned && !moved && target && (document.activeElement === document.body ||
          document.activeElement === retryControl)) target.focus();
    }
    scenarioCatalogState = "loading";
    render();
    var catalogFailure = localized("Не удалось проверить список ситуаций. Обновите страницу при подключённом сайте и повторите загрузку задания.", "The scenario list could not be verified. Refresh the site while online and reload the assignment.", "无法验证情景列表。联网后刷新网站并重新加载任务。");
    if (retryControl && status.textContent === catalogFailure) {
      var retryLang = window.PP && PP.getLang ? PP.getLang() : "ru";
      say(retryLang === "en" ? "Checking the scenario list…" : retryLang === "zh" ? "正在检查情景列表…" : "Проверяем список ситуаций…", false);
    }
    var catalogRequest;
    if (window.PP && typeof PP.loadJson === "function") {
      catalogRequest = PP.loadJson("scenarios/index.json");
    } else if (window.fetch) {
      catalogRequest = window.PP_TRUST.data("scenarios/index.json").then(function (response) {
        if (!response.ok) throw new Error(localized("Каталог ситуаций недоступен.", "The scenario catalog is unavailable."));
        return response.json();
      });
    } else {
      catalogLoading=catalogRetrying=false;
      scenarioCatalogState = "error";
      render();
      finishFocus(retry);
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
      catalogLoading=catalogRetrying=false;
      scenarioCatalogState = "ready";
      render();
      if (assignment && !completedCount()) {
        var missing = missingScenarioIds();
        say(missing.length
          ? localized("В задании есть неизвестные ситуации. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios. Ask the instructor to create a new assignment file.")
          : localized("Список ситуаций проверен. Задание готово к выполнению.", "The scenario list is verified. The assignment is ready.", "情景列表已验证，可以开始任务。"), missing.length > 0);
      }
      finishFocus(startButton.disabled ? fileInput : startButton);
    }).catch(function () {
      catalogLoading=catalogRetrying=false;
      scenarioCatalogState = "error";
      render();
      if (assignment) say(catalogFailure, true);
      finishFocus(retry);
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
  var historyViewSignature = null;
  function setHistoryView(value, textOnly, onlyChanged) {
    var signature = (textOnly ? "text:" : "html:") + value;
    if (onlyChanged === true && signature === historyViewSignature) return;
    historyViewSignature = signature;
    if (textOnly) historyList.textContent = value; else historyList.innerHTML = value;
  }
  function renderHistory() { return renderHistoryView(false); }
  function renderHistoryView(onlyChanged) {
    if (!historyList) return;
    var code = String(codeInput.value || "").trim().toLocaleLowerCase();
    if (!code) { historyClear.disabled = true; setHistoryView('<p class="pc-note">Введите условный код выше, чтобы посмотреть сохранённые результаты.</p>', false, onlyChanged); return; }
    var history;
    try { history = window.PP_LEARNER_HISTORY.read(); }
    catch (error) { historyClear.disabled = true; setHistoryView(historyWarning(), true, onlyChanged); return; }
    var items = history.filter(function (item) { return item.studentCode.toLocaleLowerCase() === code; })
      .sort(function (a, b) { return b.completedAt - a.completedAt; });
    if (historyClear.disabled !== !items.length) historyClear.disabled = !items.length;
    if (!items.length) { setHistoryView('<p class="pc-note">Для этого кода пока нет сохранённых завершённых заданий на этом устройстве.</p>', false, onlyChanged); return; }
    setHistoryView(items.map(function (item) {
      var totalCorrect = item.results.reduce(function (sum, result) { return sum + (Number(result.correct) || 0); }, 0);
      var totalQuestions = item.results.reduce(function (sum, result) { return sum + (Number(result.total) || 0); }, 0);
      var weak = item.results.filter(function (result) { return result.percent < 70; });
      var date = new Date(item.completedAt).toLocaleDateString("ru-RU");
      return '<article class="learner-history-entry"><div class="learner-history-entry-head"><strong>' + escapeHtml(item.title) + '</strong><span>' + date + '</span></div>' +
        '<p><b>' + (totalQuestions ? Math.round(totalCorrect * 100 / totalQuestions) : 0) + '%</b> ' + localized('общий результат · ' + item.results.length + ' ситуаций · ' + totalCorrect + '/' + totalQuestions + ' верных решений', 'overall result · ' + item.results.length + ' scenarios · ' + totalCorrect + '/' + totalQuestions + ' correct decisions', '总体结果 · ' + item.results.length + ' 个情景 · ' + totalCorrect + '/' + totalQuestions + ' 个正确决策') + '</p>' +
        '<ul>' + item.results.map(function (result) { return '<li>' + (Object.hasOwn(scenarioCatalog, result.scenarioId) && result.percent < 70
          ? '<a href="scenarios.html?case=' + encodeURIComponent(result.scenarioId) + '">' + escapeHtml(result.title) + ' · ' + localized('Повторить', 'Repeat', '复习') + '</a>'
          : escapeHtml(result.title)) + ' — ' + result.percent + '%</li>'; }).join("") + '</ul>' +
        (weak.length ? '<p class="learner-history-review"><strong>Стоит повторить:</strong> ' + weak.map(function (result) { return escapeHtml(result.title); }).join(", ") + '</p>' : '<p class="learner-history-good">По результатам этой серии нет ситуаций ниже 70%. Продолжайте практику.</p>') +
        '</article>';
    }).join(""), false, onlyChanged);
  }
  function historyLinkKey(link) {
    if (!link || link.tagName !== "A" || !historyList.contains(link)) return null;
    var entry = link.closest(".learner-history-entry"), heading = entry && entry.querySelector(".learner-history-entry-head");
    return heading ? JSON.stringify([link.getAttribute("href"), heading.textContent]) : null;
  }
  window.addEventListener("storage", function(event) {
    if (event.key !== "pp-learner-history-v1" && event.key !== null) return;
    try { if (event.storageArea && event.storageArea !== localStorage) return; } catch (error) {}
    var active = document.activeElement, clearOwned = active === historyClear;
    var inside = historyList && historyList.contains(active), linkKey = inside ? historyLinkKey(active) : null;
    // Read the current durable journal, not possibly stale event bytes. Do
    // not re-render unrelated selected history or touch the draft/session.
    renderHistoryView(true);
    if (!(clearOwned && historyClear.disabled) && !(inside && active && !active.isConnected)) return;
    if (document.activeElement !== document.body && document.activeElement !== active) return;
    var equivalents = linkKey ? Array.from(historyList.querySelectorAll("a")).filter(function(link) { return historyLinkKey(link) === linkKey; }) : [];
    var target = equivalents.length === 1 ? equivalents[0] : document.getElementById("learner-history-title");
    if (target) { if (target.tagName !== "A") target.setAttribute("tabindex", "-1"); target.focus(); }
  });
  function completedCount(raw) {
    try {
      var saved = JSON.parse(arguments.length ? raw : sessionStorage.getItem(progressKey));
      if (assignment && saved && saved.lessonId === assignment.lessonId && saved.assignmentId === assignment.assignmentId && saved.studentCode === codeInput.value.trim() &&
          saved.mode === assignment.mode && Array.isArray(saved.results) && saved.results.length <= assignment.scenarioIds.length &&
          saved.results.every(function (result, i) { return result.id === assignment.scenarioIds[i]; })) return saved.results.length;
    } catch (error) { return 0; }
    return 0;
  }
  function render() {
    // Keep an explicitly activated retry visible and focused while the
    // verified catalogue is pending. aria-disabled plus the in-flight guard
    // prevents another request without removing the native tab stop.
    retry.hidden = scenarioCatalogState !== "error"&&!catalogRetrying;
    var lang=window.PP&&PP.getLang?PP.getLang():"ru";
    var label=catalogRetrying?(lang==="en"?"Retrying catalogue…":lang==="zh"?"正在重新加载目录…":"Повторная загрузка каталога…"):
      (lang==="en"?"Retry loading the catalogue":lang==="zh"?"重新加载目录":"Повторить загрузку каталога");
    if(retry.textContent!==label)retry.textContent=label;
    if(catalogRetrying)retry.setAttribute("aria-disabled","true");else retry.removeAttribute("aria-disabled");
    preview.hidden = !assignment;
    var count = completedCount();
    var complete = assignment && count === assignment.scenarioIds.length;
    saveChoice.disabled = !!complete;
    var missing = missingScenarioIds();
    startButton.disabled = pending || !assignment || scenarioCatalogState !== "ready" || missing.length > 0;
    startButton.textContent = complete ? "Открыть итог и скачать отчёт" : count ? "Продолжить задание" : "Начать выполнение";
    var step = complete ? 2 : assignment && !missing.length ? 1 : 0;
    document.querySelectorAll(".study-steps li").forEach(function (item, i) {
      if (i === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
    });
    renderHistory();
    fileName.textContent = assignment ? "Выбрать другой файл" : "Открыть задание";
    if (!assignment) { preview.innerHTML = ""; return; }
    var mode = assignment.mode === "exam" ? localized("Экзамен · разбор в конце серии", "Exam · review at the end of the series", "考试 · 系列结束后解析") : localized("Тренировка · разбор после каждого решения", "Practice · review after each decision", "练习 · 每次决策后解析");
    var message = scenarioCatalogState === "loading" ? localized("Проверяем ситуации…", "Checking scenarios…", "正在检查情景…")
      : scenarioCatalogState === "error" ? localized("Выполнение заблокировано до загрузки каталога.", "The assignment is locked until the catalogue loads.", "目录加载前无法开始任务。")
      : missing.length ? localized("Нет в каталоге — " + missing.join(", "), "Not in the catalogue — " + missing.join(", "), "目录中不存在 — " + missing.join(", "))
      : localized("Пройдено " + count + " из " + assignment.scenarioIds.length, "Completed " + count + " of " + assignment.scenarioIds.length, "已完成 " + count + " / " + assignment.scenarioIds.length);
    preview.innerHTML = "<strong>" + escapeHtml(assignment.title) + "</strong><p>" +
      (assignment.groupLabel ? localized("Группа ", "Group ", "小组 ") + escapeHtml(assignment.groupLabel) + " · " : "") + mode + "</p>" +
      (assignment.briefing ? "<p>" + escapeHtml(assignment.briefing) + "</p>" : "") +
      '<ol class="learner-scenario-list">' + assignment.scenarioIds.map(function (id, i) {
        return "<li>" + escapeHtml(scenarioName(id)) + (i < count ? " · пройдено" : "") + "</li>";
      }).join("") + "</ol><b>" + escapeHtml(message) + "</b>";
  }
  async function loadFile(file) {
    if (!file) return;
    var number = ++readNumber;
    pending = true;
    render();
    var sizeError = localized("Файл задания пуст или превышает 20 КБ.", "The assignment file is empty or exceeds 20 KB.", "任务文件为空或超过 20 KB。");
    var jsonError = localized("Не удалось прочитать JSON. Проверьте файл задания.", "Could not read the JSON. Check the assignment file.", "无法读取 JSON。请检查任务文件。");
    try {
      if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 20000)
        throw new Error(sizeError);
      var bytes = await file.arrayBuffer();
      if (number !== readNumber) return;
      if (!(bytes instanceof ArrayBuffer) || bytes.byteLength !== file.size)
        throw new Error("Не удалось прочитать файл задания целиком.");
      var raw;
      try { raw = new TextDecoder("utf-8", {fatal:true,ignoreBOM:true}).decode(bytes); }
      catch (error) { throw new Error(localized("Файл задания не является корректным UTF-8.", "The assignment file is not valid UTF-8.", "任务文件不是有效的 UTF-8。")); }
      var data = parseStrictJson(raw,20000,sizeError,jsonError);
      if (data && data.kind === "pp-scenario-mission-result") throw new Error(localized("Это отчёт. Выберите файл задания от преподавателя.", "This is a report. Select the assignment file from the instructor.", "这是报告。请选择教师提供的任务文件。"));
      assignment = validAssignment(data);
      say(missingScenarioIds().length ? localized("Есть неизвестные ситуации. Запросите новый файл.", "The assignment contains unknown scenarios. Request a new file.", "任务包含未知情景，请请求新文件。") : localized("Файл открыт. Проверьте код и группу.", "File opened. Check your code and group.", "文件已打开。请检查代码和小组。"), !!missingScenarioIds().length);
    } catch (error) {
      if (number !== readNumber) return;
      assignment = null;
      say(error instanceof SyntaxError ? jsonError : error.message, true);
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
  retry.addEventListener("click", function () { loadScenarioCatalog(retry); });
  // Session storage is synchronous but does not offer a multi-key transaction.
  // Read exact prior bytes, write and verify only changed keys, with the old
  // checkpoint removed last. A failed operation can restore only values
  // that still match our own attempted write, never a conflicting value.
  var startSessionKeys = [STORAGE_KEY, codeKey, "pp-learner-save", progressKey];
  function readStartSession() {
    var values = Object.create(null);
    startSessionKeys.forEach(function (key) { values[key] = sessionStorage.getItem(key); });
    return values;
  }
  function sameStartSession(expected) {
    return startSessionKeys.every(function (key) {
      return sessionStorage.getItem(key) === expected[key];
    });
  }
  function writeStartSessionValue(key, value) {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  }
  function persistStartSession(before, next) {
    var expected = Object.assign(Object.create(null), before), attempted = [];
    try {
      startSessionKeys.forEach(function (key) {
        if (!sameStartSession(expected)) throw new Error("Session changed");
        if (expected[key] === next[key]) return;
        attempted.push(key);
        writeStartSessionValue(key, next[key]);
        if (sessionStorage.getItem(key) !== next[key]) throw new Error("Session write not verified");
        expected[key] = next[key];
      });
      if (!sameStartSession(next)) throw new Error("Session write not verified");
      return {ok:true};
    } catch (error) {
      attempted.reverse().forEach(function (key) {
        try {
          var current = sessionStorage.getItem(key);
          if (current === next[key] && current !== before[key]) writeStartSessionValue(key, before[key]);
        } catch (rollbackError) {}
      });
      var restored = false;
      try { restored = sameStartSession(before); } catch (readError) {}
      return {ok:false,restored:restored};
    }
  }
  startButton.addEventListener("click", function () {
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
    if (scenarioCatalogState !== "ready") { say(localized("Список ситуаций ещё не проверен. Обновите страницу и повторите попытку.", "The scenario list has not been verified yet. Refresh the page and try again."), true); return; }
    var unavailableScenarios = missingScenarioIds();
    if (unavailableScenarios.length) { say(localized("В задании есть неизвестные ситуации: {ids}. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios: {ids}. Ask the instructor to create a new assignment file.").replace("{ids}", unavailableScenarios.join(", ")), true); return; }
    var code = String(codeInput.value || "").trim();
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) { say("Введите условный код: до 24 букв, цифр, точки, дефиса или подчёркивания.", true); codeInput.focus(); return; }
    var storageError = "Браузер не разрешил временно сохранить задание. Проверьте настройки хранения сайта.";
    var before;
    try { before = readStartSession(); }
    catch (error) { say(storageError, true); return; }
    var replace = !completedCount(before[progressKey]) && !!before[progressKey];
    if (replace && !window.confirm("Заменить прошлую попытку в этой вкладке? Сначала скачайте отчёт, если он ещё нужен.")) return;
    var payload = Object.assign({}, assignment);
    if (!payload.lessonId) delete payload.lessonId;
    var next = Object.assign(Object.create(null), before);
    next[STORAGE_KEY] = JSON.stringify(payload);
    next[codeKey] = code;
    next["pp-learner-save"] = saveChoice.checked ? "1" : "0";
    if (replace) next[progressKey] = null;
    var saved = persistStartSession(before, next);
    if (!saved.ok) {
      say(saved.restored ? storageError : localized(
        "Не удалось сохранить новое задание и подтвердить восстановление прежних данных вкладки. Не обновляйте страницу: проверьте настройки хранения сайта.",
        "The new assignment could not be saved, and the previous tab data could not be verified as restored. Do not refresh the page; check the site’s storage settings.",
        "无法保存新任务，也无法确认原有标签页数据已恢复。请勿刷新页面；请检查网站存储设置。"), true);
      return;
    }
    say("Задание открывается. Удачной работы."); window.location.href = "scenarios.html?learnerAssignment=1";
  });
  document.getElementById("learner-clear").addEventListener("click", function () {
    var clearError = localized("Не удалось очистить данные вкладки.", "Could not clear the tab data.", "无法清除标签页数据。");
    var before;
    try { before = readStartSession(); }
    catch (error) { say(clearError, true); return; }
    if (before[progressKey] && !window.confirm("Удалить текущую попытку и отчёт из вкладки? Сохранённые баллы останутся в истории.")) return;
    var next = Object.create(null);
    startSessionKeys.forEach(function (key) { next[key] = null; });
    var cleared = persistStartSession(before, next);
    if (!cleared.ok) {
      say(cleared.restored ? clearError : localized(
        "Не удалось очистить вкладку и подтвердить восстановление прежних данных. Не обновляйте страницу: проверьте настройки хранения сайта.",
        "The tab could not be cleared, and the previous data could not be verified as restored. Do not refresh the page; check the site’s storage settings.",
        "无法清除标签页，也无法确认原有数据已恢复。请勿刷新页面；请检查网站存储设置。"), true);
      return;
    }
    readNumber++; pending = false; assignment = null; codeInput.value = ""; saveChoice.checked = false;
    render(); say("Задание и код очищены.");
  });
  codeInput.addEventListener("input", render);
  codeInput.addEventListener("keydown", function (event) { if (event.key === "Enter") startButton.click(); });
  historyClear.addEventListener("click", function () {
    var owned = document.activeElement === historyClear;
    var code = codeInput.value.trim().toLocaleLowerCase();
    if (!code || !window.confirm(localized("Удалить сохранённые баллы для кода " + code + "?", "Delete the saved scores for code " + code + "?", "删除代码 " + code + " 的已保存成绩？"))) return;
    try {
      window.PP_LEARNER_HISTORY.clearCode(code);
      renderHistory(); say("История этого кода удалена.");
    } catch (error) {
      renderHistory();
      say(window.PP && PP.getLang && PP.getLang() === "zh" ? "无法清空此浏览器中的历史记录。" :
        localized("Не удалось очистить историю в этом браузере.", "Cannot clear history in this browser."), true);
    }
    // A failed write keeps the existing clear action available. Restore
    // its focus only for the action that owned it; successful deletion or
    // an unreadable journal leaves the named history region as the target.
    if (owned && (document.activeElement === document.body ||
        document.activeElement === historyClear)) {
      if (!historyClear.disabled) {
        if (document.activeElement !== historyClear) historyClear.focus();
      } else {
        var heading = document.getElementById("learner-history-title");
        if (heading) { heading.setAttribute("tabindex", "-1"); heading.focus(); }
      }
    }
  });
  // Language reload restores only the explicitly started assignment from
  // session storage. A newly selected file/code is still a private draft.
  window.PP_LEARNER_PAGE = {hasUnsavedDraft:function(){
    if(pending)return true;
    var code=String(codeInput.value||"").trim();
    try{
      var raw=sessionStorage.getItem(STORAGE_KEY),saved=raw?validAssignment(JSON.parse(raw)):null;
      var savedCode=saved?String(sessionStorage.getItem(codeKey)||"").trim():"";
      var savedChoice=sessionStorage.getItem("pp-learner-save")==="1";
      return JSON.stringify(assignment)!==JSON.stringify(saved)||code!==savedCode||saveChoice.checked!==savedChoice;
    }catch(error){return !!assignment||!!code||saveChoice.checked;}
  }};
  function restore() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      assignment = raw ? validAssignment(JSON.parse(raw)) : null;
      codeInput.value = assignment ? sessionStorage.getItem(codeKey) || "" : "";
      saveChoice.checked = sessionStorage.getItem("pp-learner-save") === "1";
    } catch (error) { assignment = null; }
    render();
    if (completedCount()) say("Попытка восстановлена в этой вкладке.");
  }
  window.addEventListener("pageshow", function (event) { if (event.persisted) restore(); });
  restore();
  loadScenarioCatalog();
})();
