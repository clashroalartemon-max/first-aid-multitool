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
  var lastSaved = null, importTicket = 0;
  var memoryStore = Object.create(null), pendingScenarioImport = null, readBlock = "";
  var status = root.querySelector("#pc-status"), consent = root.querySelector("#pc-consent"), sessionForm = root.querySelector("#pc-session-form"), studentForm = root.querySelector("#pc-student-form"), sessionSelect = root.querySelector("#pc-session"), roster = root.querySelector("#pc-roster"), rosterSearch = root.querySelector("#pc-roster-search"), rosterCount = root.querySelector("#pc-roster-count"), printArea = root.querySelector("#pc-print-area"), fileInput = root.querySelector("#pc-import-file"), scenarioStudentSelect = root.querySelector("#pc-scenario-student"), scenarioStageSelect = root.querySelector("#pc-scenario-stage"), scenarioImportButton = root.querySelector("#pc-scenario-import"), scenarioFileInput = root.querySelector("#pc-scenario-file");
  var lastSession = "", noticeTimer;
  var jump = document.getElementById("pc-jump");
  var notice = document.createElement("div");
  notice.className = "workspace-notice";
  notice.hidden = true;
  document.body.appendChild(notice);
  function showNotice(message, error) {
    notice.textContent = message;
    notice.dataset.state = error ? "error" : "ok";
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { notice.hidden = true; }, error ? 8000 : 4000);
  }
  function journalIsTemporary() {
    return Object.hasOwn(memoryStore, KEY) || Object.hasOwn(memoryStore, CONSENT);
  }
  function localized(ru, en, zh) {
    var lang = window.PP ? window.PP.getLang() : document.documentElement.lang;
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }
  function say(message, error) {
    if (!status) return;
    var temporary = enabled && journalIsTemporary();
    if (temporary) {
      message = window.PP_SETTINGS.translate(message) + " " + localized(
        "ВНИМАНИЕ: временное хранение — данные находятся только в памяти этой вкладки и будут потеряны при её закрытии. Скачайте резервную копию JSON.",
        "Changes are only in this tab. Download a JSON backup before closing it.",
        "更改仅保存在当前标签页中。请在关闭前下载 JSON 备份。"
      );
    }
    status.textContent = message;
    status.setAttribute("data-state", error ? "error" : (temporary ? "warning" : "ok"));
    if (root.querySelector("#pc-analytics").contains(document.activeElement) || pendingScenarioImport) {
      root.querySelector("#pc-import-status").textContent = message;
    }
    if (status.getBoundingClientRect().top < 80 || status.getBoundingClientRect().top > window.innerHeight) showNotice(message, error);
  }
  function esc(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function localDate() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var readDeniedMessages = {
    ru: "Браузер не разрешил чтение данных журнала. Журнал и пульт заблокированы; сохранённые данные не изменены. Восстановите доступ к хранилищу и перезагрузите страницу.",
    en: "The browser did not allow the journal data to be read. The journal and control board are locked; saved data has not changed. Restore storage access and reload this page.",
    zh: "浏览器未允许读取日志数据。日志和管理台已锁定；已保存的数据未更改。请恢复存储访问权限并重新加载此页面。"
  };
  function blockJournalRead() { readBlock = "denied"; enabled = false; }
  function rawGet(key) {
    return Object.hasOwn(memoryStore, key) ? memoryStore[key] : localStorage.getItem(key);
  }
  function safeGet(key) {
    try { return rawGet(key); }
    catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); delete memoryStore[key]; }
    catch (e) { memoryStore[key] = String(value); }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); }
    catch (e) { return false; }
    delete memoryStore[key];
    return true;
  }
  function unchanged() {
    if (!enabled || readBlock) return false;
    try {
      // Compare durable bytes even if a newer draft exists only in memory.
      var consentValue = localStorage.getItem(CONSENT);
      return (consentValue === "1" || (consentValue === null && memoryStore[CONSENT] === "1")) &&
        localStorage.getItem(KEY) === lastSaved;
    } catch (error) { return false; }
  }
  function warnChanged() {
    var lang = window.PP ? window.PP.getLang() : "ru";
    say(lang === "en" ? "The journal changed. Reload this tab before editing or importing again." :
      lang === "zh" ? "日志已更改。请刷新本页后再编辑或导入。" :
      "Журнал изменён. Обновите вкладку перед повторным редактированием или импортом.", true);
  }
  function beginImport() {
    var ticket = ++importTicket;
    return function () {
      if (!enabled || ticket !== importTicket) return false;
      if (unchanged()) return true;
      warnChanged();
      return false;
    };
  }
  function save() {
    if (!enabled || readBlock) return false;
    if (!unchanged()) { warnChanged(); return false; }
    var wasTemporary = journalIsTemporary();
    var raw = JSON.stringify(state);
    // Retry an explicitly enabled but unsaved consent before writing the journal.
    if (Object.hasOwn(memoryStore, CONSENT)) safeSet(CONSENT, memoryStore[CONSENT]);
    if (Object.hasOwn(memoryStore, CONSENT)) memoryStore[KEY] = raw;
    else safeSet(KEY, raw);
    if (!Object.hasOwn(memoryStore, KEY)) lastSaved = raw;
    importTicket++;
    // Some journal saves only render the scores/analytics, not the live board.
    if (wasTemporary !== journalIsTemporary()) {
      Promise.resolve().then(function () { root.dispatchEvent(new CustomEvent("pp:journal-change")); });
    }
    return true;
  }
  // An old editor must not overwrite a newer journal or delete a newer roster.
  ["click", "submit", "change"].forEach(function (name) {
    root.addEventListener(name, function (event) {
      if (!enabled || event.target.closest("#pc-export-json,#pc-export-csv") || unchanged()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      consent.checked = true;
      warnChanged();
    }, true);
  });
  function active() { return state.sessions.find(function (s) { return s.id === activeId; }) || null; }
  function createId() { return "lesson-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
  function renderSessions() {
    sessionSelect.innerHTML = state.sessions.length ? state.sessions.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.date + " · " + (s.group || "Группа") + " · " + (s.title || "Занятие")) + "</option>"; }).join("") : '<option value="">Сначала создайте занятие</option>';
    if (activeId && state.sessions.some(function (s) { return s.id === activeId; })) sessionSelect.value = activeId;
    else { activeId = state.sessions.length ? state.sessions[0].id : ""; sessionSelect.value = activeId; }
  }
  function renderRoster() {
    var session = active();
    if (!session) { rosterCount.textContent = ""; roster.innerHTML = '<p class="pc-empty">Пока нет занятия. Создайте занятие, чтобы добавить анонимные коды обучающихся.</p>'; root.querySelector("#pc-session-summary").textContent = "Нет выбранного занятия"; return; }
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
      html += '<tr><th scope="row"><button type="button" class="pc-open-card" data-card="' + i +
        '" aria-label="Открыть карточку ' + esc(student.code) + '">' + esc(student.code) + '</button></th>';
      student.scores.forEach(function (score, k) {
        html += '<td><label class="pc-score-label" for="pc-score-' + i + "-" + k + '"><span class="pc-sr-only">' + esc(core.rubric[k].label) + '</span><select id="pc-score-' + i + "-" + k + '" data-student="' + i + '" data-criterion="' + k + '" aria-label="' + esc(student.code + ": " + core.rubric[k].label) + '"><option value=""' + (score == null ? " selected" : "") + '>—</option><option value="0"' + (score === 0 ? " selected" : "") + '>0</option><option value="1"' + (score === 1 ? " selected" : "") + '>1</option><option value="2"' + (score === 2 ? " selected" : "") + '>2</option></select></label></td>';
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
    renderSessions();
    if (lastSession !== activeId) {
      rosterSearch.value = "";
      root.querySelector("#pc-import-status").textContent = "";
      root.querySelector("#pc-student-codes-bulk").value = "";
      studentForm.reset();
      lastSession = activeId;
    }
    if (enabled) safeSet("pp-classroom-active", activeId);
    else if (!readBlock) safeRemove("pp-classroom-active");
    renderRoster(); renderScenarioImporter(); consent.checked = enabled;
    root.querySelectorAll("[data-requires-consent]").forEach(function (el) { el.disabled = !enabled; });
    root.querySelector("#pc-workspace").hidden = !enabled;
    root.querySelector("#pc-disabled").hidden = enabled || !!readBlock;
    consent.disabled = root.querySelector("#pc-demo-load").disabled = !!readBlock;
    if (readBlock === "denied") {
      var lang = window.PP && typeof window.PP.getLang === "function" ? window.PP.getLang() : document.documentElement.lang;
      var message = readDeniedMessages[lang] || readDeniedMessages.ru;
      if (status.textContent !== message) say(message, true);
    }
    var session = active(), count = session ? session.students.length : 0;
    var go = document.getElementById("pc-go");
    var reports = session ? session.students.filter(function (student) {
      return (student.scenarioResults || []).some(function (result) { return result.reportId; });
    }).length : 0;
    document.getElementById("pc-current").textContent = session ? session.group + " · " + session.title : "Начало работы";
    document.getElementById("pc-next").hidden = !!readBlock;
    go.hidden = !!readBlock;
    document.getElementById("pc-next").textContent = !enabled ? "Включите журнал или откройте пример занятия."
      : !session ? "Укажите дату, группу и тему первого занятия." : !count ? "Добавьте условные коды курсантов по одному или списком."
      : session.date.split("-").reverse().join(".") + " · Участников " + count + " · Сдали общий отчёт " + reports + " из " + count;
    go.href = !enabled ? "#pp-classroom" : !session ? "#pc-session-form" : !count ? "#pc-student-form" : "#pc-live-control";
    go.textContent = !enabled ? "К журналу" : !session ? "Создать занятие" : !count ? "Добавить курсантов" : "Открыть пульт";
    root.querySelector("#pc-shortcuts").hidden = !count;
    root.querySelectorAll("#pc-analytics button[data-requires-consent]").forEach(function (button) { button.disabled = !count; });
    root.querySelector("#pc-demo-clear").hidden = !state.sessions.some(isDemo);
    root.dispatchEvent(new CustomEvent("pp:journal-change"));
  }
  // Hide only on screen. Print styles can still address each section directly.
  var panels = ["tp-lesson-builder", "tp-question-bank", "tp-incident-builder", "pc-howto", "teacher-materials", "tp-protocol"];
  function toggleTool(panel, open) {
    panel.classList.toggle("tool-folded", !open);
    panel.previousElementSibling.setAttribute("aria-expanded", String(open));
  }
  panels.forEach(function (id) {
    var panel = document.getElementById(id);
    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "tool-toggle";
    trigger.setAttribute("aria-controls", id);
    trigger.textContent = id === "teacher-materials" ? "Готовые планы, критерии и печать тестов" : panel.querySelector("h2").textContent;
    panel.before(trigger);
    toggleTool(panel, false);
    trigger.addEventListener("click", function () { toggleTool(panel, panel.classList.contains("tool-folded")); });
  });
  function jumpTo(id) {
    var target = document.getElementById(id);
    if (!target && id === "pc-card-code") target = studentForm;
    if (!target) return;
    var panel = target.closest(".tool-folded");
    if (panel) toggleTool(panel, true);
    if (target.closest("#pc-workspace") && !enabled) target = readBlock ? status : consent;
    else if (!active() && ["pc-student-form", "pc-grades", "pc-analytics", "pc-analytics-content", "pc-card-code"].includes(id)) target = sessionForm;
    if (!target.hasAttribute("tabindex") && !target.matches("input,button,select")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  jump.addEventListener("change", function () { jumpTo(jump.value); jump.value = ""; });
  document.querySelectorAll('.workspace-nav a, #pc-go, .workspace-links a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) { event.preventDefault(); jumpTo(link.hash.slice(1)); });
  });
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
    if (readBlock) { consent.checked = false; return; }
    if (consent.checked) {
      if (!readJournal()) { render(); return; }
      safeSet(CONSENT, "1");
      save(); render();
      say(journalIsTemporary() ? localized("Журнал включён во временном режиме.", "Temporary journal enabled.", "已启用临时日志。") : "Локальный журнал включён. Данные остаются в этом браузере.");
    } else {
      if (state.sessions.length && !window.confirm(window.PP_SETTINGS.translate("Отключение удалит журнал со всеми занятиями. Скачайте резервную копию перед удалением. Удалить журнал?"))) {
        consent.checked = true;
        return;
      }
      importTicket++; pendingScenarioImport = null;
      if (!unchanged() || !safeRemove(CONSENT)) {
        consent.checked = true;
        say(localized("Не удалось отключить журнал. Проверьте доступ к хранилищу и обновите страницу.",
          "Cannot disable the journal. Check storage access and reload.", "无法停用日志。请检查存储权限并刷新页面。"), true);
        return;
      }
      enabled = false;
      if (!safeRemove(KEY)) {
        readBlock = "retained";
        render();
        say(localized("Сохранение отключено. Браузер не удалил журнал. Проверьте доступ к хранилищу и обновите страницу.",
          "Saving is disabled. The browser could not delete the journal. Check storage access and reload.",
          "已停用保存，但浏览器未能删除日志。请检查存储权限并刷新页面。"), true);
        return;
      }
      lastSaved = null;
      state = core.blank(); activeId = ""; render(); say(localized("Сохранение выключено. Локальный журнал удалён с этого устройства.", "Saving disabled. The local journal was deleted from this device.", "已停用保存并删除此设备的本地日志。"));
    }
  });
  sessionForm.addEventListener("submit", function (event) {
    event.preventDefault(); if (!enabled) return;
    if (state.sessions.length >= core.limits.sessions) { say("Достигнут лимит в 100 занятий. Экспортируйте архив.", true); return; }
    var date = root.querySelector("#pc-date").value, group = root.querySelector("#pc-group").value.trim(), title = root.querySelector("#pc-title").value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !group || !title) { say("Заполните дату, условное обозначение группы и тему занятия.", true); return; }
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
    session.students.push({ code: code, scores: [null, null, null, null, null], preTest: null, postTest: null, topicScores: {}, quizResults: [], scenarioResults: [] }); input.value = ""; rosterSearch.value = ""; save(); render(); input.focus(); say("Код участника добавлен.");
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
    rosterSearch.value = "";
    save(); render(); say("Добавлено кодов: " + additions.length + ". Повторы и уже существующие коды пропущены.");
  });
  sessionSelect.addEventListener("change", function () { activeId = sessionSelect.value; render(); });
  if (rosterSearch) rosterSearch.addEventListener("input", renderRoster);
  roster.addEventListener("change", function (event) {
    var select = event.target.closest("select[data-student]"), session = active(); if (!enabled || !select || !session) return;
    var i = Number(select.dataset.student), k = Number(select.dataset.criterion);
    if (!Number.isInteger(i) || !Number.isInteger(k) || !session.students[i] || k < 0 || k >= core.rubric.length) return;
    session.students[i].scores[k] = select.value === "" ? null : Number(select.value); save();
    var wrap = roster.querySelector(".pc-table-wrap"), left = wrap.scrollLeft, top = wrap.scrollTop;
    renderRoster();
    roster.querySelector(".pc-table-wrap").scrollLeft = left;
    roster.querySelector(".pc-table-wrap").scrollTop = top;
    document.getElementById(select.id).focus({ preventScroll: true });
    root.dispatchEvent(new CustomEvent("pp:grades-change"));
  });
  roster.addEventListener("click", function (event) {
    var link = event.target.closest("[data-card]");
    if (link && active()) {
      var code = active().students[Number(link.dataset.card)].code;
      root.dispatchEvent(new CustomEvent("pp:show-card", { detail: code }));
      jumpTo("pc-card-code");
      return;
    }
    var button = event.target.closest("button[data-remove]"), session = active(); if (!enabled || !button || !session) return;
    var index = Number(button.dataset.remove); if (!Number.isInteger(index) || !session.students[index]) return;
    if (!window.confirm(window.PP_SETTINGS.translate("Удалить код участника и все его результаты из занятия?"))) return;
    session.students.splice(index, 1); save(); render(); say("Код участника удалён.");
  });
  function isDemo(session) { return session.id === "demo-training-90" && session.group === "DEMO-TRAINING"; }
  function loadDemoJournal() {
    if (readBlock) return;
    if (!enabled) {
      var raw;
      try { raw = rawGet(KEY); }
      catch (error) { blockJournalRead(); render(); return; }
      if (raw !== null) {
        say("На устройстве есть данные журнала. Сначала включите журнал и сохраните резервную копию.", true);
        return;
      }
    }
    var existing = state.sessions.find(isDemo);
    if (existing) { activeId = existing.id; render(); jumpTo("pc-grades"); return; }
    if (state.sessions.length >= core.limits.sessions || state.sessions.some(function (item) { return item.id === "demo-training-90"; })) {
      say("Для примера нет свободного места или его идентификатор занят.", true); return;
    }
    if (!enabled) {
      safeSet(CONSENT, "1");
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
    state.sessions.unshift(demo.sessions[0]); activeId = demo.sessions[0].id;
    save(); render();
    say(journalIsTemporary() ? localized("Пример загружен во временный журнал.", "Example loaded into the temporary journal.", "示例已载入临时日志。") : "Демонстрационный пример загружен. Посмотрите таблицу, аналитику и карточки. Удалите пример перед реальной работой.");
  }
  function clearDemoJournal() {
    var before = state.sessions.length;
    state.sessions = state.sessions.filter(function (session) { return !isDemo(session); });
    if (state.sessions.length === before) { say("Демонстрационных занятий не найдено."); return; }
    if (!active()) activeId = "";
    save(); render(); say("Демонстрационные данные удалены. Реальные занятия не затронуты.");
  }
  var demoLoad = root.querySelector("#pc-demo-load"), demoClear = root.querySelector("#pc-demo-clear");
  if (demoLoad) demoLoad.addEventListener("click", loadDemoJournal);
  if (demoClear) demoClear.addEventListener("click", clearDemoJournal);
  root.querySelector("#pc-export-csv").addEventListener("click", function () { if (!enabled) return; download("zhurnal-praktiki.csv", "text/csv;charset=utf-8", core.exportCSV(state)); say("CSV-выгрузка подготовлена. Проверьте файл перед передачей."); });
  root.querySelector("#pc-export-json").addEventListener("click", function () {
    if (!enabled) return;
    var limit = 1000000, body = JSON.stringify(state, null, 2);
    if (new Blob([body]).size > limit) {
      body = JSON.stringify(state);
      if (new Blob([body]).size > limit) {
        var message = {
          ru: "Журнал превышает 1 МБ даже без отступов. Восстанавливаемая копия не создана. Не очищайте журнал и не закрывайте эту вкладку.",
          en: "The journal exceeds 1 MB even without formatting. No restorable backup was created. Do not clear the journal or close this tab.",
          zh: "即使去除格式，日志仍超过 1 MB。未创建可恢复的备份。请勿清除日志或关闭此标签页。"
        };
        say(message[document.documentElement.lang] || message.ru, true);
        return;
      }
    }
    download("zhurnal-praktiki-backup.json", "application/json;charset=utf-8", body);
    say("Резервная копия JSON подготовлена.");
  });
  root.querySelector("#pc-import-json").addEventListener("click", function () { fileInput.click(); });
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0]; if (!enabled || !file) return;
    if (file.size > 1000000) { say("Файл превышает 1 МБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader(), valid = beginImport();
    fileInput.value = "";
    reader.onload = function () {
      if (!valid()) return;
      try {
        var imported = core.parseImport(String(reader.result || ""));
        var lang = window.PP ? window.PP.getLang() : "ru";
        var confirmText = lang === "en" ? "Replace the local journal? Boards for lessons missing from the backup will be deleted." :
          lang === "zh" ? "替换本地日志？备份中没有的课程控制台将被删除。" :
          "Заменить локальный журнал резервной копией? Пульты занятий, которых нет в копии, будут удалены.";
        if (!window.confirm(confirmText) || !valid()) return;
        state = imported;
        activeId = "";
        if (!save()) return;
        render();
        say("Резервная копия импортирована.");
      }
      catch (e) { say(e.message || "Не удалось импортировать файл.", true); }
      finally { fileInput.value = ""; }
    };
    reader.onerror = function () { if (!valid()) return; say("Не удалось прочитать файл.", true); fileInput.value = ""; }; reader.readAsText(file, "utf-8");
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
      var reader = new FileReader(), valid = beginImport();
      scenarioFileInput.value = "";
      reader.onload = function () {
        if (!valid()) return;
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
          var live = window.PP_CLASSROOM_LIVE;
          if (live && live.checkReport) live.checkReport(parsed);
          var stage = target.stage;
          var duplicates = results.filter(function (result) {
            return (student.scenarioResults || []).some(function (item) { return item.stage === stage && item.scenarioId === result.scenarioId; });
          });
          if (duplicates.length && !window.confirm(window.PP_SETTINGS.translate("В журнале уже есть " + duplicates.length + " совпадающих результатов на этом этапе. Заменить их новыми?"))) return;
          var nextResults = (student.scenarioResults || []).slice();
          results.forEach(function (result) {
            nextResults = nextResults.filter(function (item) { return !(item.stage === stage && item.scenarioId === result.scenarioId); });
            nextResults.push({
              scenarioId: result.scenarioId, title: result.title, stage: stage, level: result.level, chain: result.chain,
              correct: result.correct, total: result.total, percent: result.percent, timed: result.timed,
              elapsedSeconds: result.elapsedSeconds, completedAt: result.completedAt, decisions: result.decisions,
              reportId: result.reportId || parsed.reportId || "", assignmentId: result.assignmentId || (parsed.assignmentId || ""), assignmentTitle: result.assignmentTitle || assignmentTitle
            });
          });
          if (nextResults.length > 30) throw new Error("Участник достиг лимита в 30 ситуаций. Сохраните журнал и создайте новое занятие.");
          var previous = student.scenarioResults;
          student.scenarioResults = nextResults;
          try { state = core.normalizeState(state); }
          catch (error) { student.scenarioResults = previous; throw error; }
          if (!save()) throw new Error("Не удалось сохранить импортированные результаты.");
          var pultUpdated = false;
          if (parsed.lessonId && parsed.assignmentId && window.PP_CLASSROOM_LIVE && typeof window.PP_CLASSROOM_LIVE.markAssignmentReport === "function") {
            pultUpdated = window.PP_CLASSROOM_LIVE.markAssignmentReport(parsed.lessonId, parsed.assignmentId, selectedCode, parsed.reportId || "");
          }
          if (window.PP_CLASSROOM_APP && window.PP_CLASSROOM_APP.render) window.PP_CLASSROOM_APP.render(); else render();
          root.dispatchEvent(new CustomEvent("pp:show-card", { detail: selectedCode }));
          say("Импортировано ситуаций: " + results.length + " · курсант " + selectedCode + (assignmentTitle ? " · задание: " + assignmentTitle : "") + (pultUpdated ? ". Статус задания в пульте обновлён." : ". Проверьте карточку участника."));
        } catch (error) { say(error.message || "Не удалось импортировать результат ситуации.", true); }
        finally { scenarioFileInput.value = ""; }
      };
      reader.onerror = function () { if (!valid()) return; say("Не удалось прочитать файл результата.", true); scenarioFileInput.value = ""; };
      reader.readAsText(file, "utf-8");
    });
  }
  root.querySelector("#pc-print").addEventListener("click", printCurrent);
  root.querySelector("#pc-delete-session").addEventListener("click", function () {
    if (!enabled || !active() || !window.confirm(window.PP_SETTINGS.translate("Удалить выбранное занятие, его пульты и все оценки?"))) return;
    state.sessions = state.sessions.filter(function (s) { return s.id !== activeId; }); activeId = ""; save(); render(); say("Занятие удалено.");
  });
  root.querySelector("#pc-delete-all").addEventListener("click", function () {
    if (!enabled || !window.confirm(window.PP_SETTINGS.translate("Удалить весь локальный журнал и все пульты на этом устройстве?"))) return;
    state = core.blank(); activeId = ""; save(); render(); say("Локальный журнал очищен.");
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-classroom"); printArea.innerHTML = ""; });
  function readJournal() {
    if (readBlock) return false;
    var raw;
    try { raw = lastSaved = localStorage.getItem(KEY); }
    catch (error) { blockJournalRead(); return false; }
    try {
      state = raw === null ? core.blank() : core.normalizeState(JSON.parse(raw));
      enabled = true;
      return true;
    } catch (error) {
      // Preserve the original value. Do not initialize a blank replacement.
      readBlock = "corrupt";
      enabled = false;
      consent.checked = false;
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
  try {
    if (rawGet(CONSENT) === "1") {
      if (readJournal()) activeId = safeGet("pp-classroom-active") || "";
    } else {
      // Verify access before the board can treat an absent consent marker as ordinary startup.
      rawGet(KEY);
    }
  } catch (error) { blockJournalRead(); }
  window.PP_CLASSROOM_APP = root.PP_CLASSROOM_APP = {
    getState: function () { return state; },
    getActive: function () { return active(); },
    isEnabled: function () { return enabled; },
    isTemporary: journalIsTemporary,
    isReadBlocked: function () { return !!readBlock; },
    save: save,
    beginImport: beginImport,
    render: function () { render(); },
    renderRoster: renderRoster,
    say: say,
    showNotice: showNotice,
    setActive: function (id) { if (state.sessions.some(function (s) { return s.id === id; })) { activeId = id; render(); return true; } return false; }
  };
  root.querySelector("#pc-date").value = localDate(); render();
  function followHash() {
    var target = document.getElementById(location.hash.slice(1));
    if (target && (target.closest(".tool-folded") || target.closest("#pc-workspace"))) jumpTo(target.id);
  }
  window.addEventListener("hashchange", followHash);
  requestAnimationFrame(followHash);
})();
