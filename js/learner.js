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
      if (assignment) {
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
    var code = String(codeInput.value || "").trim().toLocaleLowerCase();
    if (!code) { historyList.innerHTML = '<p class="pc-note">Введите условный код выше, чтобы посмотреть сохранённые результаты.</p>'; return; }
    var items = readHistory().filter(function (item) { return item.studentCode.toLocaleLowerCase() === code; })
      .sort(function (a, b) { return b.completedAt - a.completedAt; });
    if (!items.length) { historyList.innerHTML = '<p class="pc-note">Для этого кода пока нет сохранённых завершённых заданий на этом устройстве.</p>'; return; }
    historyList.innerHTML = items.map(function (item) {
      var totalCorrect = item.results.reduce(function (sum, result) { return sum + (Number(result.correct) || 0); }, 0);
      var totalQuestions = item.results.reduce(function (sum, result) { return sum + (Number(result.total) || 0); }, 0);
      var weak = item.results.filter(function (result) { return result.percent < 70; });
      var date = new Date(item.completedAt).toLocaleDateString("ru-RU");
      return '<article class="learner-history-entry"><div class="learner-history-entry-head"><strong>' + escapeHtml(item.title) + '</strong><span>' + date + '</span></div>' +
        '<p><b>' + item.percent + '%</b> общий результат · ' + item.results.length + ' ситуаций · ' + totalCorrect + '/' + totalQuestions + ' верных решений</p>' +
        '<ul>' + item.results.map(function (result) { return '<li>' + escapeHtml(result.title) + ' — ' + result.percent + '%</li>'; }).join("") + '</ul>' +
        (weak.length ? '<p class="learner-history-review"><strong>Стоит повторить:</strong> ' + weak.map(function (result) { return escapeHtml(result.title); }).join(", ") + '</p>' : '<p class="learner-history-good">По результатам этой серии нет ситуаций ниже 70%. Продолжайте практику.</p>') +
        '</article>';
    }).join("");
  }
  function render() {
    if (!assignment) { preview.innerHTML = "<strong>Задание ещё не загружено</strong><p>После выбора файла здесь появится название и список назначенных ситуаций.</p>"; startButton.disabled = true; return; }
    var missing = missingScenarioIds();
    var catalogMessage = scenarioCatalogState === "loading"
      ? localized("Проверяем назначенные ситуации…", "Checking assigned scenarios…")
      : scenarioCatalogState === "error"
        ? localized("Не удалось загрузить каталог ситуаций. Выполнение заблокировано, чтобы не открыть неполное или неверное задание.", "The scenario catalog could not be loaded. Starting is blocked to prevent an incomplete or invalid assignment.")
        : missing.length
          ? localized("В каталоге отсутствуют ситуации: {ids}. Попросите преподавателя сформировать новый файл задания.", "The catalog is missing these scenarios: {ids}. Ask the instructor to create a new assignment file.").replace("{ids}", missing.map(escapeHtml).join(", "))
           : localized("Все назначенные ситуации найдены.", "All assigned scenarios were found.");
    preview.innerHTML = "<strong>" + escapeHtml(assignment.title) + "</strong>" + (assignment.briefing ? "<p>" + escapeHtml(assignment.briefing) + "</p>" : "") +
      "<p>" + assignment.scenarioIds.length + " ситуаций · режим по умолчанию: " + (assignment.mode === "exam" ? "экзамен" : "тренировка") + "</p>" +
      "<ol class=\"learner-scenario-list\">" + assignment.scenarioIds.map(function (id) { return "<li>" + escapeHtml(scenarioName(id)) + "</li>"; }).join("") + "</ol>" +
      "<p class=\"pc-note\">" + catalogMessage + "</p>" +
      "<small>Код задания: " + escapeHtml(assignment.assignmentId.slice(0, 12)) + "…</small>";
    startButton.disabled = scenarioCatalogState !== "ready" || missing.length > 0;
  }
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0]; if (!file) return;
    if (file.size > 20000) { assignment = null; render(); say("Файл задания превышает 20 КБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () { try { assignment = validAssignment(JSON.parse(String(reader.result || ""))); render();
      if (scenarioCatalogState === "ready") {
        var missing = missingScenarioIds();
        say(missing.length ? localized("В задании есть неизвестные ситуации. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios. Ask the instructor to create a new assignment file.") : localized("Задание загружено и список ситуаций проверен. Введите свой условный код.", "The assignment is loaded and its scenarios are verified. Enter your learner code."), missing.length > 0);
      } else if (scenarioCatalogState === "error") {
        say(localized("Файл прочитан, но каталог ситуаций недоступен. Обновите страницу и повторите загрузку.", "The file was read, but the scenario catalog is unavailable. Refresh the page and try again."), true);
      } else {
        say(localized("Файл задания прочитан. Проверяем назначенные ситуации…", "The assignment file was read. Checking assigned scenarios…"));
      }
      } catch (error) { assignment = null; render(); say(error.message || "Не удалось прочитать файл задания.", true); } finally { fileInput.value = ""; } };
    reader.onerror = function () { say("Не удалось прочитать файл.", true); fileInput.value = ""; };
    reader.readAsText(file, "utf-8");
  });
  startButton.addEventListener("click", function () {
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
    if (scenarioCatalogState !== "ready") { say(localized("Список ситуаций ещё не проверен. Обновите страницу и повторите попытку.", "The scenario list has not been verified yet. Refresh the page and try again."), true); return; }
    var unavailableScenarios = missingScenarioIds();
    if (unavailableScenarios.length) { say(localized("В задании есть неизвестные ситуации: {ids}. Попросите преподавателя сформировать новый файл.", "The assignment contains unknown scenarios: {ids}. Ask the instructor to create a new assignment file.").replace("{ids}", unavailableScenarios.join(", ")), true); return; }
    var code = String(codeInput.value || "").trim();
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) { say("Введите условный код: до 24 букв, цифр, точки, дефиса или подчёркивания.", true); codeInput.focus(); return; }
    var selectedMode = document.querySelector('input[name="learner-mode"]:checked'), payload = Object.assign({}, assignment, { mode: selectedMode ? selectedMode.value : assignment.mode });
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); sessionStorage.setItem("pp-learner-code-v1", code); }
    catch (error) { say("Браузер не разрешил временно сохранить задание. Проверьте настройки хранения сайта.", true); return; }
    say("Задание открывается. Удачной работы."); window.location.href = "scenarios.html?learnerAssignment=1";
  });
  document.getElementById("learner-clear").addEventListener("click", function () {
    assignment = null; codeInput.value = ""; try { sessionStorage.removeItem(STORAGE_KEY); sessionStorage.removeItem("pp-learner-code-v1"); } catch (error) {}
    render(); say("Загруженное задание и код очищены.");
  });
  codeInput.addEventListener("input", renderHistory);
  if (historyClear) historyClear.addEventListener("click", function () {
    if (!window.confirm("Удалить всю локальную историю заданий из этого браузера?")) return;
    try { localStorage.removeItem("pp-learner-history-v1"); renderHistory(); say("Локальная история удалена."); }
    catch (error) { say("Не удалось очистить историю в этом браузере.", true); }
  });
  render();
  renderHistory();
  loadScenarioCatalog();
})();