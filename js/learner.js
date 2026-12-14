(function () {
  "use strict";
  var fileInput = document.getElementById("learner-assignment-file");
  var codeInput = document.getElementById("learner-code");
  var preview = document.getElementById("learner-assignment-preview");
  var startButton = document.getElementById("learner-start");
  var status = document.getElementById("learner-status");
  var assignment = null, STORAGE_KEY = "pp-learner-assignment-v1", scenarioCatalog = Object.create(null), catalogReady = false;
  function say(message, error) { status.textContent = message; status.setAttribute("data-state", error ? "error" : "ok"); }
  function escapeHtml(value) { return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function validAssignment(data) {
    var keys = ["kind", "version", "assignmentId", "title", "briefing", "scenarioIds", "mode", "createdAt"];
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).some(function (key) { return keys.indexOf(key) === -1; }) ||
        data.kind !== "pp-learner-assignment" || data.version !== 1 ||
        typeof data.assignmentId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(data.assignmentId) ||
        typeof data.title !== "string" || !data.title.trim() || data.title.length > 120 ||
        typeof data.briefing !== "string" || data.briefing.length > 600 ||
        !Array.isArray(data.scenarioIds) || data.scenarioIds.length < 2 || data.scenarioIds.length > 5 ||
        data.scenarioIds.some(function (id) { return typeof id !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(id); }) ||
        data.scenarioIds.some(function (id, index) { return data.scenarioIds.indexOf(id) !== index; }) ||
        (data.mode !== "practice" && data.mode !== "exam") ||
        !Number.isSafeInteger(data.createdAt) || data.createdAt < 1) throw new Error("Файл задания повреждён или имеет неподдерживаемый формат.");
    return { kind: data.kind, version: 1, assignmentId: data.assignmentId, title: data.title.trim(), briefing: data.briefing, scenarioIds: data.scenarioIds.slice(), mode: data.mode, createdAt: data.createdAt };
  }
  function scenarioName(id) { return scenarioCatalog[id] || ("Ситуация " + id); }
  function loadScenarioCatalog() {
    if (!window.fetch) return Promise.resolve();
    return fetch("scenarios/index.json", { cache: "no-cache" }).then(function (response) {
      if (!response.ok) throw new Error("Каталог ситуаций недоступен.");
      return response.json();
    }).then(function (data) {
      var items = Array.isArray(data) ? data : data && data.items;
      if (!Array.isArray(items)) throw new Error("Некорректный каталог ситуаций.");
      items.forEach(function (item) { if (item && typeof item.id === "string" && typeof item.title === "string") scenarioCatalog[item.id] = item.title; });
      catalogReady = true;
      if (assignment) render();
    }).catch(function () { catalogReady = false; });
  }
  function render() {
    if (!assignment) { preview.innerHTML = "<strong>Задание ещё не загружено</strong><p>После выбора файла здесь появится название и список назначенных ситуаций.</p>"; startButton.disabled = true; return; }
    preview.innerHTML = "<strong>" + escapeHtml(assignment.title) + "</strong>" + (assignment.briefing ? "<p>" + escapeHtml(assignment.briefing) + "</p>" : "") +
      "<p>" + assignment.scenarioIds.length + " ситуаций · режим по умолчанию: " + (assignment.mode === "exam" ? "экзамен" : "тренировка") + "</p>" +
      "<ol class=\\"learner-scenario-list\\">" + assignment.scenarioIds.map(function (id) { return "<li>" + escapeHtml(scenarioName(id)) + "</li>"; }).join("") + "</ol>" +
      "<small>Код задания: " + escapeHtml(assignment.assignmentId.slice(0, 12)) + "…</small>";
    startButton.disabled = false;
  }
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0]; if (!file) return;
    if (file.size > 20000) { assignment = null; render(); say("Файл задания превышает 20 КБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () { try { assignment = validAssignment(JSON.parse(String(reader.result || ""))); render(); say("Задание загружено и проверено. Введите свой условный код."); }
      catch (error) { assignment = null; render(); say(error.message || "Не удалось прочитать файл задания.", true); } finally { fileInput.value = ""; } };
    reader.onerror = function () { say("Не удалось прочитать файл.", true); fileInput.value = ""; };
    reader.readAsText(file, "utf-8");
  });
  startButton.addEventListener("click", function () {
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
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
  render();
  loadScenarioCatalog();
})();