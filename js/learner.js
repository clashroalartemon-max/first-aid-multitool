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
  var codeKey = "pp-learner-code-v1", progressKey = "pp-learner-checkpoint-v1", historyKey = "pp-learner-history-v1";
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
      catalogRequest = fetch("scenarios/index.json", { cache: "no-cache" }).then(function (response) {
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
  function readHistory() {
    try {
      var items = JSON.parse(localStorage.getItem("pp-learner-history-v1") || "[]");
      if (!Array.isArray(items)) return [];
      return items.filter(function (item) {
        return item && typeof item.assignmentId === "string" && typeof item.studentCode === "string" &&
          /^[\p{L}\p{N}._-]{1,24}$/u.test(item.studentCode) && typeof item.title === "string" &&
          Number.isSafeInteger(item.completedAt) && item.completedAt > 0 && Array.isArray(item.results) &&
          item.results.length >= 1 && item.results.length <= 5 && item.results.every(function (result) {
            return result && typeof result.title === "string" && Number.isFinite(result.percent) &&
              result.percent >= 0 && result.percent <= 100 && Number.isSafeInteger(result.correct) && Number.isSafeInteger(result.total) && result.correct >= 0 && result.total >= result.correct;
          });
      }).slice(-30);
    } catch (error) { return []; }
  }
  function renderHistory() {
    if (!historyList) return;
    historyClear.disabled = true;
    var code = String(codeInput.value || "").trim().toLocaleLowerCase();
    if (!code) { historyList.innerHTML = '<p class="pc-note">Введите условный код выше, чтобы посмотреть сохранённые результаты.</p>'; return; }
    var items = readHistory().filter(function (item) { return item.studentCode.toLocaleLowerCase() === code; })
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
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
    if (scenarioCatalogState !== "ready") { say(localized("Список ситуаций ещё не проверен. Обновите страницу и повторите попытку.", "The scenario list has not been verified yet. Refresh the page and try again."), true); return; }
    var unavailableScenarios = missingScenarioIds();
    if (unavailableScenarios.length) { say(localized("В задании есть неизвестные ситуации: {ids}. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios: {ids}. Ask the instructor to create a new assignment file.").replace("{ids}", unavailableScenarios.join(", ")), true); return; }
    var code = String(codeInput.value || "").trim();
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) { say("Введите условный код: до 24 букв, цифр, точки, дефиса или подчёркивания.", true); codeInput.focus(); return; }
    try {
      if (!completedCount() && sessionStorage.getItem(progressKey)) {
        if (!window.confirm("Заменить прошлую попытку в этой вкладке? Сначала скачайте отчёт, если он ещё нужен.")) return;
        sessionStorage.removeItem(progressKey);
      }
      var payload = Object.assign({}, assignment);
      if (!payload.lessonId) delete payload.lessonId;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      sessionStorage.setItem(codeKey, code);
      sessionStorage.setItem("pp-learner-save", saveChoice.checked ? "1" : "0");
    }
    catch (error) { say("Браузер не разрешил временно сохранить задание. Проверьте настройки хранения сайта.", true); return; }
    say("Задание открывается. Удачной работы."); window.location.href = "scenarios.html?learnerAssignment=1";
  });
  document.getElementById("learner-clear").addEventListener("click", function () {
    try {
      if (sessionStorage.getItem(progressKey) && !window.confirm("Удалить текущую попытку и отчёт из вкладки? Сохранённые баллы останутся в истории.")) return;
      [STORAGE_KEY, codeKey, progressKey, "pp-learner-save"].forEach(function (key) { sessionStorage.removeItem(key); });
    } catch (error) { say("Не удалось очистить данные вкладки.", true); return; }
    readNumber++; pending = false; assignment = null; codeInput.value = ""; saveChoice.checked = false;
    render(); say("Задание и код очищены.");
  });
  codeInput.addEventListener("input", render);
  codeInput.addEventListener("keydown", function (event) { if (event.key === "Enter") startButton.click(); });
  historyClear.addEventListener("click", function () {
    var code = codeInput.value.trim().toLocaleLowerCase();
    if (!code || !window.confirm("Удалить сохранённые баллы для кода " + code + "?")) return;
    try {
      var remaining = JSON.parse(localStorage.getItem(historyKey) || "[]").filter(function (item) {
        return !item || typeof item.studentCode !== "string" || item.studentCode.toLocaleLowerCase() !== code;
      });
      localStorage.setItem(historyKey, JSON.stringify(remaining));
      renderHistory(); say("История этого кода удалена.");
    } catch (error) { say("Не удалось очистить историю в этом браузере.", true); }
  });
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
