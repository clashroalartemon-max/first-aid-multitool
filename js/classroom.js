/* Local-only classroom register. No names, accounts, network requests or server storage. */
(function () {
  "use strict";
  var core = window.PP_CLASSROOM_CORE, root = document.getElementById("pp-classroom");
  if (!root) return;
  if (!core) {
    var missingStatus = document.getElementById("pc-status");
    if (missingStatus) missingStatus.textContent = "Журнал не запущен: не загрузился модуль данных. Обновите страницу без кэша и попробуйте снова.";
    return;
  }
  var KEY = "pp-classroom-v1", CONSENT = "pp-classroom-consent", state = core.blank(), activeId = "", enabled = false;
  var volatileStorage = false, memoryStore = Object.create(null), pendingScenarioImport = null;
  var status = root.querySelector("#pc-status"), consent = root.querySelector("#pc-consent"), sessionForm = root.querySelector("#pc-session-form"), studentForm = root.querySelector("#pc-student-form"), sessionSelect = root.querySelector("#pc-session"), roster = root.querySelector("#pc-roster"), rosterSearch = root.querySelector("#pc-roster-search"), rosterCount = root.querySelector("#pc-roster-count"), printArea = root.querySelector("#pc-print-area"), fileInput = root.querySelector("#pc-import-file"), scenarioStudentSelect = root.querySelector("#pc-scenario-student"), scenarioStageSelect = root.querySelector("#pc-scenario-stage"), scenarioImportButton = root.querySelector("#pc-scenario-import"), scenarioFileInput = root.querySelector("#pc-scenario-file");
  function say(message, error) { if (!status) return; var warning = "ВНИМАНИЕ: временное хранение — данные находятся только в памяти этой вкладки и будут потеряны при её закрытии. Скачайте резервную копию JSON."; var temporary = enabled && volatileStorage; if (temporary && message.indexOf(warning) === -1) message += " " + warning; status.textContent = message; status.setAttribute("data-state", error ? "error" : (temporary ? "warning" : "ok")); }
  function esc(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function localDate() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function safeGet(key) {
    try { return localStorage.getItem(key); }
    catch (e) { volatileStorage = true; return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch (e) { volatileStorage = true; memoryStore[key] = String(value); return true; }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); }
    catch (e) { volatileStorage = true; }
    delete memoryStore[key];
  }
  function save() { if (!enabled) return false; if (!safeSet(KEY, JSON.stringify(state))) { say("Браузер не разрешил сохранение. Экспортируйте резервную копию или освободите место.", true); return false; } return true; }
  function active() { return state.sessions.find(function (s) { return s.id === activeId; }) || null; }
  function createId() { return "lesson-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
  function renderSessions() {
    sessionSelect.innerHTML = state.sessions.length ? state.sessions.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.date + " · " + (s.group || "Группа") + " · " + (s.title || "Занятие")) + "</option>"; }).join("") : '<option value="">Сначала создайте занятие</option>';
    if (activeId && state.sessions.some(function (s) { return s.id === activeId; })) sessionSelect.value = activeId;
    else { activeId = state.sessions.length ? state.sessions[0].id : ""; sessionSelect.value = activeId; }
  }
  function renderRoster() {
    var session = active();
    if (!session) { roster.innerHTML = '<p class="pc-empty">Пока нет занятия. Создайте занятие, чтобы добавить анонимные коды обучающихся.</p>'; root.querySelector("#pc-session-summary").textContent = "Нет выбранного занятия"; return; }
    var summary = core.stats(session);
    var query = rosterSearch ? rosterSearch.value.trim().toLocaleLowerCase() : "";
    var visibleStudents = session.students.map(function (student, index) { return { student: student, index: index }; }).filter(function (item) { return !query || item.student.code.toLocaleLowerCase().indexOf(query) !== -1; });
    if (rosterCount) rosterCount.textContent = query ? "Показано " + visibleStudents.length + " из " + session.students.length + " участников" : "Участников: " + session.students.length;
    root.querySelector("#pc-session-summary").textContent = session.students.length + " участников · оценено " + summary.assessed + " из " + summary.possible + " критериев" + (summary.percent == null ? "" : " · средний результат по оценённым критериям: " + summary.percent + "%");
    var html = '<div class="pc-table-wrap" role="region" tabindex="0" aria-label="Таблица оценок участников; прокручиваемая область"><table class="pc-table"><thead><tr><th scope="col">Код</th>';
    core.rubric.forEach(function (criterion) { html += '<th scope="col">' + esc(criterion.label) + "</th>"; });
    html += '<th scope="col">Баллы</th><th scope="col">Действие</th></tr></thead><tbody>';
    visibleStudents.forEach(function (entry) {
      var student = entry.student, i = entry.index;
      var scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; }), sum = scored.reduce(function (a, b) { return a + b; }, 0);
      html += '<tr><th scope="row">' + esc(student.code) + "</th>";
      student.scores.forEach(function (score, k) {
        html += '<td><label class="pc-score-label" for="pc-score-' + i + "-" + k + '"><span class="pc-sr-only">' + esc(student.code + ", " + core.rubric[k].label) + '</span><select id="pc-score-' + i + "-" + k + '" data-student="' + i + '" data-criterion="' + k + '" aria-label="' + esc(student.code + ": " + core.rubric[k].label) + '"><option value=""' + (score == null ? " selected" : "") + '>—</option><option value="0"' + (score === 0 ? " selected" : "") + '>0</option><option value="1"' + (score === 1 ? " selected" : "") + '>1</option><option value="2"' + (score === 2 ? " selected" : "") + '>2</option></select></label></td>';
      });
      html += "<td>" + sum + " / " + (scored.length * 2) + '</td><td><button class="btn ghost pc-remove" type="button" data-remove="' + i + '" aria-label="Удалить код ' + esc(student.code) + '">Удалить</button></td></tr>';
    });
    html += "</tbody></table></div>";
    if (!session.students.length) html += '<p class="pc-empty">Добавьте коды участников. Не вводите ФИО, телефоны, табельные номера и другие персональные данные.</p>';
    else if (!visibleStudents.length) html += '<p class="pc-empty">По этому коду участники не найдены. Проверьте запрос или очистите поиск.</p>';
    roster.innerHTML = html;
  }
  function renderScenarioImporter() {
    if (!scenarioStudentSelect) return;
    var session = active(), previous = scenarioStudentSelect.value;
    scenarioStudentSelect.innerHTML = session && session.students.length ? session.students.map(function (student) {
      return '<option value="' + esc(student.code) + '">' + esc(student.code) + '</option>';
    }).join("") : '<option value="">Сначала добавьте участника</option>';
    if (session && session.students.some(function (student) { return student.code === previous; })) scenarioStudentSelect.value = previous;
  }
  function render() {
    renderSessions(); renderRoster(); renderScenarioImporter(); consent.checked = enabled;
    root.querySelectorAll("[data-requires-consent]").forEach(function (el) { el.disabled = !enabled; });
    root.querySelector("#pc-workspace").hidden = !enabled; root.querySelector("#pc-disabled").hidden = enabled;
  }
  function download(name, type, content) {
    var url = URL.createObjectURL(new Blob([content], { type: type })), a = document.createElement("a");
    a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function printCurrent() {
    var session = active(); if (!session) { say("Сначала выберите занятие.", true); return; }
    var html = '<h1>Лист оценивания практических навыков</h1><p>' + esc(session.date) + " · " + esc(session.group) + " · " + esc(session.title) + "</p><table><thead><tr><th>Код</th>" + core.rubric.map(function (r) { return "<th>" + esc(r.label) + "</th>"; }).join("") + "<th>Баллы</th></tr></thead><tbody>";
    session.students.forEach(function (student) {
      var vals = student.scores.map(function (x) { return x == null ? "—" : String(x); }), scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; }), sum = scored.reduce(function (a, b) { return a + b; }, 0);
      html += "<tr><th>" + esc(student.code) + "</th>" + vals.map(function (v) { return "<td>" + v + "</td>"; }).join("") + "<td>" + sum + " / " + (scored.length * 2) + "</td></tr>";
    });
    printArea.innerHTML = html + "</tbody></table><p>Учебная форма. Не является документом о квалификации или медицинской аттестации.</p>";
    document.body.classList.add("print-classroom"); window.print();
  }
  consent.addEventListener("change", function () {
    if (consent.checked) {
      if (!safeSet(CONSENT, "1")) { consent.checked = false; say("Хранилище недоступно. Разрешите локальное сохранение в браузере.", true); return; }
      if (!readJournal()) return;
      save(); render();
      say(volatileStorage ? "Журнал включён во временном режиме: браузер запретил постоянное сохранение. Скачивайте резервную копию перед закрытием вкладки." : "Локальный журнал включён. Данные остаются в этом браузере.");
    } else {
      if (state.sessions.length && !window.confirm("Отключение удалит журнал со всеми занятиями. Скачайте резервную копию перед удалением. Удалить журнал?")) {
        consent.checked = true;
        return;
      }
      enabled = false; safeRemove(CONSENT); safeRemove(KEY);
      state = core.blank(); activeId = ""; render(); say("Сохранение выключено; локальный журнал удалён с этого устройства.");
    }
  });
  sessionForm.addEventListener("submit", function (event) {
    event.preventDefault(); if (!enabled) return;
    if (state.sessions.length >= core.limits.sessions) { say("Достигнут лимит в 100 занятий. Экспортируйте архив.", true); return; }
    var date = root.querySelector("#pc-date").value, group = root.querySelector("#pc-group").value.trim(), title = root.querySelector("#pc-title").value.trim();
    if (!date || !group || !title) { say("Заполните дату, условное обозначение группы и тему занятия.", true); return; }
    var item = { id: createId(), date: date, group: group, title: title, createdAt: Date.now(), students: [] };
    state.sessions.unshift(item); activeId = item.id; save(); sessionForm.reset(); root.querySelector("#pc-date").value = localDate(); render(); say("Занятие создано.");
  });
  studentForm.addEventListener("submit", function (event) {
    event.preventDefault(); var session = active(); if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    if (session.students.length >= core.limits.students) { say("В одном занятии допускается не более 60 кодов.", true); return; }
    var input = root.querySelector("#pc-student-code"), code = input.value.trim();
    try { core.normalizeState({ version: 1, sessions: [{ id: "check", date: localDate(), group: "", title: "", students: [{ code: code, scores: [null, null, null, null, null] }] }] }); }
    catch (e) { say(e.message, true); return; }
    if (session.students.some(function (s) { return s.code.toLocaleLowerCase() === code.toLocaleLowerCase(); })) { say("Такой код уже есть в занятии.", true); return; }
    session.students.push({ code: code, scores: [null, null, null, null, null], preTest: null, postTest: null, topicScores: {}, quizResults: [], scenarioResults: [] }); input.value = ""; save(); render(); say("Код участника добавлен.");
  });
  var bulkAddButton = root.querySelector("#pc-student-bulk-add");
  if (bulkAddButton) bulkAddButton.addEventListener("click", function () {
    var session = active(), field = root.querySelector("#pc-student-codes-bulk");
    if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    var raw = field ? field.value : "";
    var codes = raw.split(/[\n,;]+/).map(function (value) { return value.trim(); }).filter(Boolean);
    if (!codes.length) { say("Вставьте хотя бы один условный код.", true); return; }
    var existing = Object.create(null), batch = Object.create(null), additions = [];
    session.students.forEach(function (student) { existing[student.code.toLocaleLowerCase()] = true; });
    for (var i = 0; i < codes.length; i++) {
      var code = codes[i], key = code.toLocaleLowerCase();
      try { core.normalizeState({ version: 1, sessions: [{ id: "check", date: localDate(), group: "", title: "", students: [{ code: code, scores: [null, null, null, null, null] }] }] }); }
      catch (error) { say("Код «" + code + "» не принят: " + error.message + " Список не изменён.", true); return; }
      if (!existing[key] && !batch[key]) { batch[key] = true; additions.push(code); }
    }
    if (!additions.length) { say("Новых кодов нет: все уже присутствуют в журнале или повторяются в списке."); return; }
    if (session.students.length + additions.length > core.limits.students) { say("Можно добавить " + (core.limits.students - session.students.length) + " кодов; сократите список. Журнал не изменён.", true); return; }
    additions.forEach(function (code) { session.students.push({ code: code, scores: [null, null, null, null, null], preTest: null, postTest: null, topicScores: {}, quizResults: [], scenarioResults: [] }); });
    if (field) field.value = "";
    save(); render(); say("Добавлено кодов: " + additions.length + ". Повторы и уже существующие коды пропущены.");
  });
  sessionSelect.addEventListener("change", function () { activeId = sessionSelect.value; renderRoster(); });
  if (rosterSearch) rosterSearch.addEventListener("input", renderRoster);
  roster.addEventListener("change", function (event) {
    var select = event.target.closest("select[data-student]"), session = active(); if (!enabled || !select || !session) return;
    var i = Number(select.dataset.student), k = Number(select.dataset.criterion);
    if (!Number.isInteger(i) || !Number.isInteger(k) || !session.students[i] || k < 0 || k >= core.rubric.length) return;
    session.students[i].scores[k] = select.value === "" ? null : Number(select.value); save(); renderRoster();
  });
  roster.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-remove]"), session = active(); if (!enabled || !button || !session) return;
    var index = Number(button.dataset.remove); if (!Number.isInteger(index) || !session.students[index]) return;
    if (!window.confirm("Удалить код участника и все его результаты из занятия?")) return;
    session.students.splice(index, 1); save(); renderRoster(); say("Код участника удалён.");
  });
  function loadDemoJournal() {
    if (!enabled && safeGet(KEY) !== null) {
      say("На устройстве есть данные журнала. Сначала включите журнал и сохраните резервную копию.", true);
      return;
    }
    if (state.sessions.length && !window.confirm("Загрузить пример вместо текущего журнала? Сначала скачайте резервную копию. Продолжить?")) return;
    if (!enabled) {
      if (!safeSet(CONSENT, "1")) { say("Не удалось включить локальное хранилище.", true); return; }
      enabled = true;
    }
    var now = Date.now(), today = localDate();
    var demo = core.normalizeState({ version: core.version, sessions: [{
      id: "demo-training-90", date: today, group: "DEMO-TRAINING", title: "Демонстрационное занятие — первая помощь", createdAt: now,
      students: [
        { code: "DEMO-01", scores: [2,2,1,2,1], preTest: 45, postTest: 80, topicScores: { cpr: { score: 2, reviewedAt: today }, bleeding: { score: 1, reviewedAt: today } },
          quizResults: [{ file: "test-03-slr-and.json", title: "СЛР и АНД", stage: "pre", score: 5, total: 10, percent: 50, completedAt: now-86400000 }, { file: "test-03-slr-and.json", title: "СЛР и АНД", stage: "post", score: 8, total: 10, percent: 80, completedAt: now }],
          scenarioResults: [{ scenarioId: "demo-bleeding", title: "Контроль кровотечения", stage: "practice", level: 1, chain: false, correct: 3, total: 4, percent: 75, timed: false, elapsedSeconds: 240, completedAt: now, decisions: [{text:"Оценить безопасность",correct:true,comment:"Верное начало.",source:"Демонстрационный пример"},{text:"Оценить состояние",correct:true,comment:"Действие выполнено.",source:"Демонстрационный пример"},{text:"Выбрать способ остановки кровотечения",correct:true,comment:"Выбор соответствует условию.",source:"Демонстрационный пример"},{text:"Передать сведения",correct:false,comment:"Нужно отработать полноту передачи.",source:"Демонстрационный пример"}] }] },
        { code: "DEMO-02", scores: [2,1,2,1,2], preTest: 55, postTest: 70, topicScores: { law: { score: 1, reviewedAt: today } }, quizResults: [], scenarioResults: [] },
        { code: "DEMO-03", scores: [1,1,1,0,1], preTest: 35, postTest: 55, topicScores: { cpr: { score: 0, reviewedAt: today } }, quizResults: [], scenarioResults: [] },
        { code: "DEMO-04", scores: [2,2,2,2,2], preTest: 70, postTest: 90, topicScores: { bleeding: { score: 2, reviewedAt: today } }, quizResults: [], scenarioResults: [] }
      ]
    }] });
    state = demo; activeId = demo.sessions[0].id;
    save(); render();
    say(volatileStorage ? "Демонстрационный пример загружен во временный режим. Он исчезнет после закрытия вкладки; экспортируйте резервную копию." : "Демонстрационный пример загружен. Посмотрите таблицу, аналитику и карточки. Удалите пример перед реальной работой.");
  }
  function clearDemoJournal() {
    var before = state.sessions.length;
    state.sessions = state.sessions.filter(function (session) { return session.group !== "DEMO-TRAINING"; });
    if (state.sessions.length === before) { say("Демонстрационных занятий не найдено."); return; }
    activeId = state.sessions.length ? state.sessions[0].id : "";
    save(); render(); say("Демонстрационные данные удалены. Реальные занятия не затронуты.");
  }
  var demoLoad = root.querySelector("#pc-demo-load"), demoClear = root.querySelector("#pc-demo-clear");
  if (demoLoad) demoLoad.addEventListener("click", loadDemoJournal);
  if (demoClear) demoClear.addEventListener("click", clearDemoJournal);
  root.querySelector("#pc-export-csv").addEventListener("click", function () { if (!enabled) return; download("zhurnal-praktiki.csv", "text/csv;charset=utf-8", core.exportCSV(state)); say("CSV-выгрузка подготовлена. Проверьте файл перед передачей."); });
  root.querySelector("#pc-export-json").addEventListener("click", function () { if (!enabled) return; download("zhurnal-praktiki-backup.json", "application/json;charset=utf-8", JSON.stringify(state, null, 2)); say("Резервная копия JSON подготовлена."); });
  root.querySelector("#pc-import-json").addEventListener("click", function () { fileInput.click(); });
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0]; if (!enabled || !file) return;
    if (file.size > 1000000) { say("Файл превышает 1 МБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () {
      try { var imported = core.parseImport(String(reader.result || "")); if (!window.confirm("Заменить текущий локальный журнал данными из резервной копии?")) return; state = imported; activeId = ""; save(); render(); say("Резервная копия импортирована."); }
      catch (e) { say(e.message || "Не удалось импортировать файл.", true); }
      finally { fileInput.value = ""; }
    };
    reader.onerror = function () { say("Не удалось прочитать файл.", true); fileInput.value = ""; }; reader.readAsText(file, "utf-8");
  });
  if (scenarioImportButton && scenarioFileInput) {
    scenarioImportButton.addEventListener("click", function () {
      var session = active(), code = scenarioStudentSelect.value, stage = scenarioStageSelect.value;
      if (!enabled || !session || !session.students.length || !session.students.some(function (student) { return student.code === code; }) || ["pre", "post", "practice"].indexOf(stage) === -1) { say("Сначала включите журнал и выберите занятие, код курсанта и этап практики.", true); return; }
      pendingScenarioImport = { sessionId: session.id, studentCode: code, stage: stage };
      scenarioFileInput.click();
    });
    scenarioFileInput.addEventListener("change", function () {
      var file = scenarioFileInput.files && scenarioFileInput.files[0], importContext = pendingScenarioImport;
      pendingScenarioImport = null;
      if (!enabled || !file) return;
      if (!importContext) { say("Контекст импорта устарел. Повторите выбор файла.", true); scenarioFileInput.value = ""; return; }
      if (file.size > 150000) { say("Файл результата превышает 150 КБ.", true); scenarioFileInput.value = ""; return; }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var raw = String(reader.result || ""), parsed, results, code, assignmentTitle = "";
          var probe;
          try { probe = JSON.parse(raw); } catch (error) { throw new Error("Файл не является корректным JSON."); }
          if (probe && probe.kind === "pp-scenario-mission-result") {
            parsed = core.parseScenarioMissionResult(raw); results = parsed.results; code = parsed.studentCode; assignmentTitle = parsed.assignmentTitle;
          } else {
            parsed = core.parseScenarioResult(raw); results = [parsed]; code = parsed.studentCode; assignmentTitle = parsed.assignmentTitle;
          }
          var activeSession = active();
          var target = core.resolveImportTarget(state.sessions, activeSession && activeSession.id, importContext, code || importContext.studentCode);
          var session = target.session;
          if (parsed.lessonId && parsed.lessonId !== session.id) throw new Error("Этот отчёт выдан для другого занятия. Выберите исходное занятие в журнале.");
          if (parsed.groupLabel && String(parsed.groupLabel).trim().toLocaleLowerCase() !== String(session.group || "").trim().toLocaleLowerCase()) throw new Error("Этот отчёт относится к группе «" + parsed.groupLabel + "», а выбрана группа «" + (session.group || "не указана") + "». Выберите правильное занятие.");
          var selectedCode = target.student.code;
          if (code) {
            var matched = session.students.find(function (student) { return student.code.toLocaleLowerCase() === code.toLocaleLowerCase(); });
            if (!matched) throw new Error("Код из файла («" + code + "») отсутствует в выбранном занятии. Добавьте этот код или выберите правильный журнал.");
            selectedCode = matched.code;
            scenarioStudentSelect.value = selectedCode;
          }
          var student = session.students.find(function (item) { return item.code === selectedCode; });
          if (!student) throw new Error("Выберите код курсанта для импорта.");
          if (parsed.reportId && state.sessions.some(function (sessionItem) {
            return sessionItem.students.some(function (studentItem) {
              return (studentItem.scenarioResults || []).some(function (item) { return item.reportId === parsed.reportId; });
            });
          })) {
            throw new Error("Этот отчёт уже импортирован в журнал. Повторно начислять результаты не нужно.");
          }
          var stage = target.stage;
          var duplicates = results.filter(function (result) {
            return (student.scenarioResults || []).some(function (item) { return item.stage === stage && item.scenarioId === result.scenarioId; });
          });
          if (duplicates.length && !window.confirm("В журнале уже есть " + duplicates.length + " совпадающих результатов на этом этапе. Заменить их новыми?")) return;
          if (!student.scenarioResults) student.scenarioResults = [];
          results.forEach(function (result) {
            student.scenarioResults = student.scenarioResults.filter(function (item) { return !(item.stage === stage && item.scenarioId === result.scenarioId); });
            student.scenarioResults.push({
              scenarioId: result.scenarioId, title: result.title, stage: stage, level: result.level, chain: result.chain,
              correct: result.correct, total: result.total, percent: result.percent, timed: result.timed,
              elapsedSeconds: result.elapsedSeconds, completedAt: result.completedAt, decisions: result.decisions,
              reportId: result.reportId || parsed.reportId || "", assignmentId: result.assignmentId || (parsed.assignmentId || ""), assignmentTitle: result.assignmentTitle || assignmentTitle
            });
          });
          if (student.scenarioResults.length > 30) student.scenarioResults = student.scenarioResults.slice(-30);
          state = core.normalizeState(state);
          if (!save()) throw new Error("Не удалось сохранить импортированные результаты.");
          var pultUpdated = false;
          if (parsed.lessonId && parsed.assignmentId && window.PP_CLASSROOM_LIVE && typeof window.PP_CLASSROOM_LIVE.markAssignmentReport === "function") {
            pultUpdated = window.PP_CLASSROOM_LIVE.markAssignmentReport(parsed.lessonId, parsed.assignmentId, selectedCode, parsed.reportId || "");
          }
          if (window.PP_CLASSROOM_APP && window.PP_CLASSROOM_APP.render) window.PP_CLASSROOM_APP.render(); else render();
          say("Импортировано ситуаций: " + results.length + " · курсант " + selectedCode + (assignmentTitle ? " · задание: " + assignmentTitle : "") + (pultUpdated ? ". Статус задания в пульте обновлён." : ". Проверьте карточку участника."));
        } catch (error) { say(error.message || "Не удалось импортировать результат ситуации.", true); }
        finally { scenarioFileInput.value = ""; }
      };
      reader.onerror = function () { say("Не удалось прочитать файл результата.", true); scenarioFileInput.value = ""; };
      reader.readAsText(file, "utf-8");
    });
  }
    root.querySelector("#pc-print").addEventListener("click", printCurrent);
  root.querySelector("#pc-delete-session").addEventListener("click", function () {
    if (!enabled || !active() || !window.confirm("Удалить выбранное занятие и все его оценки?")) return;
    state.sessions = state.sessions.filter(function (s) { return s.id !== activeId; }); activeId = ""; save(); render(); say("Занятие удалено.");
  });
  root.querySelector("#pc-delete-all").addEventListener("click", function () {
    if (!enabled || !window.confirm("Удалить весь локальный журнал на этом устройстве?")) return;
    state = core.blank(); activeId = ""; save(); render(); say("Локальный журнал очищен.");
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-classroom"); printArea.innerHTML = ""; });
  function readJournal() {
    var raw = safeGet(KEY);
    try {
      state = raw === null ? core.blank() : core.normalizeState(JSON.parse(raw));
      enabled = true;
      return true;
    } catch (error) {
      // Preserve the original value. Do not initialize a blank replacement.
      enabled = false;
      consent.checked = false;
      root.querySelector("#pc-demo-load").disabled = true;
      say("Не удалось прочитать журнал. Запись заблокирована. Сохраните исходные данные для восстановления в отдельном профиле.", true);
      var recover = root.querySelector("#pc-recover");
      if (!recover) {
        recover = document.createElement("button");
        recover.id = "pc-recover";
        recover.type = "button";
        recover.className = "btn secondary";
        recover.textContent = "Скачать исходный журнал для восстановления";
        status.insertAdjacentElement("afterend", recover);
      }
      recover.onclick = function () { download("journal-recovery.txt", "text/plain;charset=utf-8", raw); };
      return false;
    }
  }
  if (safeGet(CONSENT) === "1") readJournal();
  window.PP_CLASSROOM_APP = root.PP_CLASSROOM_APP = {
    getState: function () { return state; },
    getActive: function () { return active(); },
    isEnabled: function () { return enabled; },
    save: save,
    render: function () { render(); },
    renderRoster: renderRoster,
    say: say,
    setActive: function (id) { if (state.sessions.some(function (s) { return s.id === id; })) { activeId = id; render(); } }
  };
  root.querySelector("#pc-date").value = localDate(); render();
  if (status && !enabled && !root.querySelector("#pc-recover")) say("Модуль журнала загружен. Включите сохранение или нажмите «Показать пример журнала», чтобы попробовать функции.");
})();
