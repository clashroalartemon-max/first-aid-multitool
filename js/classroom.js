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
  var memoryStore = Object.create(null), pendingScenarioImport = null, readBlock = "";
  var durableJournal = null, durableConsent = null, acceptedJournal = JSON.stringify(state), conflict = "";
  var conflictNotice = document.createElement("p"), revokedFromFocus = null, removalFailed = false;
  conflictNotice.id = "pc-conflict-status";
  conflictNotice.hidden = true;
  conflictNotice.tabIndex = -1;
  conflictNotice.setAttribute("role", "alert");
  var status = root.querySelector("#pc-status"), consent = root.querySelector("#pc-consent"), sessionForm = root.querySelector("#pc-session-form"), studentForm = root.querySelector("#pc-student-form"), sessionSelect = root.querySelector("#pc-session"), roster = root.querySelector("#pc-roster"), rosterSearch = root.querySelector("#pc-roster-search"), rosterCount = root.querySelector("#pc-roster-count"), printArea = root.querySelector("#pc-print-area"), fileInput = root.querySelector("#pc-import-file"), scenarioStudentSelect = root.querySelector("#pc-scenario-student"), scenarioStageSelect = root.querySelector("#pc-scenario-stage"), scenarioImportButton = root.querySelector("#pc-scenario-import"), scenarioFileInput = root.querySelector("#pc-scenario-file");
  status.insertAdjacentElement("afterend", conflictNotice);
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
  function say(message, error) { if (!status) return; var warning = "ВНИМАНИЕ: временное хранение — данные находятся только в памяти этой вкладки и будут потеряны при её закрытии. Скачайте резервную копию JSON."; var temporary = enabled && journalIsTemporary(); if (temporary && message.indexOf(warning) === -1) message += " " + warning; status.textContent = message; status.setAttribute("data-state", error ? "error" : (temporary ? "warning" : "ok"));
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
  var conflictMessages = {
    ru: ["Журнал изменён в другой вкладке.", "Не удалось проверить сохранённые данные журнала.", "Изменение не сохранено. Обновите страницу и повторите действие. Если есть временные записи, сначала скачайте копию этой вкладки: она может быть старее текущего журнала."],
    en: ["The journal changed in another tab.", "The saved journal could not be checked.", "The change was not saved. Reload the page and try again. If you have temporary records, download this tab’s copy first: it may be older than the current journal."],
    zh: ["日志已在其他标签页中更改。", "无法检查已保存的日志。", "更改未保存。请重新加载页面后重试。如有临时记录，请先下载此标签页的副本；它可能不是最新的日志。"]
  };
  var unreadableMessages = {
    ru: "Не удалось проверить сохранённый журнал. Изменение не сохранено. Восстановите доступ к хранилищу. Если есть временные записи, сначала скачайте копию JSON из этой вкладки, затем обновите страницу.",
    en: "The saved journal could not be checked. The change was not saved. Restore storage access. If you have temporary records, download this tab’s JSON backup before reloading.",
    zh: "无法检查已保存的日志，更改未保存。请恢复存储访问权限。如有临时记录，请先下载此标签页的 JSON 备份，再重新加载。"
  };
  var consentRemovalErrors = {
    ru: "Браузер не разрешил отключить сохранение. Журнал не удалён.",
    en: "The browser would not let you turn off storage. The journal was not deleted.",
    zh: "浏览器不允许关闭存储。日志未被删除。"
  };
  var journalRemovalErrors = {
    ru: "Сохранение отключено, но журнал остался в хранилище браузера. Чтобы удалить его, восстановите доступ к хранилищу, обновите страницу, снова включите журнал, а затем отключите его и подтвердите удаление. Само обновление ничего не удаляет.",
    en: "Storage was turned off, but the journal is still in the browser. To delete it, restore storage access, reload, turn the journal back on, then turn it off and confirm deletion. Reloading alone does not delete anything.",
    zh: "存储已关闭，但日志仍在浏览器中。要删除日志，请恢复存储访问权限，重新加载，重新启用日志，然后关闭并确认删除。仅重新加载不会删除任何数据。"
  };
  function localJournalMessage(messages) {
    var lang = window.PP && typeof window.PP.getLang === "function" ? window.PP.getLang() : document.documentElement.lang;
    return messages[lang] || messages.ru;
  }
  var revokedMessages = {
    ru: "Сохранение журнала отключено. Эта вкладка больше не показывает и не выгружает прежние данные. Обновите страницу для продолжения.",
    en: "Journal storage was turned off. This tab no longer displays or exports the old data. Reload the page to continue.",
    zh: "日志存储已关闭。此标签页不再显示或导出旧数据。请重新加载页面后继续。"
  };
  function hideJournalAfterRevocation() {
    // Set the guard before notifying linked modules: the board takes its
    // read-blocked render path, which must not delete or prune its storage.
    var workspace = root.querySelector("#pc-workspace"), liveWorkspace = document.getElementById("pc-live-workspace");
    var previousFocus = document.activeElement;
    if (previousFocus && (workspace.contains(previousFocus) || (liveWorkspace && liveWorkspace.contains(previousFocus)))) revokedFromFocus = previousFocus;
    conflict = "revoked"; enabled = false; activeId = "";
    delete memoryStore[KEY]; delete memoryStore[CONSENT];
    state = core.blank(); acceptedJournal = JSON.stringify(state);
    consent.checked = false; consent.disabled = true;
    workspace.hidden = true;
    root.dispatchEvent(new CustomEvent("pp:journal-change"));
  }
  function journalCurrent(quiet) {
    if (readBlock) return false;
    // Compare the actual durable bytes before a change, not the in-memory
    // quota fallback. This is not an atomic compare-and-set.
    if (conflict !== "revoked") {
      try {
        var currentConsent = localStorage.getItem(CONSENT);
        if (durableConsent === "1" && currentConsent !== "1") hideJournalAfterRevocation();
        else if (!conflict && (localStorage.getItem(KEY) !== durableJournal || currentConsent !== durableConsent)) conflict = "stale";
      } catch (error) { if (conflict !== "revoked") conflict = "unreadable"; }
    }
    if (!conflict) return true;
    var messages = localJournalMessage(conflictMessages);
    var message = conflict === "revoked" ? localJournalMessage(removalFailed ? journalRemovalErrors : revokedMessages)
      : (conflict === "stale" ? messages[0] + " " + messages[2] : localJournalMessage(unreadableMessages));
    if (conflictNotice.textContent !== message) {
      conflictNotice.textContent = message;
      conflictNotice.hidden = false;
    }
    var refocus = revokedFromFocus && (document.activeElement === revokedFromFocus || document.activeElement === document.body);
    revokedFromFocus = null;
    if (refocus) conflictNotice.focus();
    else if (!quiet) say(message, true);
    return false;
  }
  function journalCanExport(backup) {
    if (journalCurrent()) return enabled;
    if (backup !== true || !enabled || (conflict !== "stale" && conflict !== "unreadable")) return false;
    // Keep writes frozen, but let the user salvage accepted temporary records
    // once durable consent and journal reads are available again.
    try {
      var marker = localStorage.getItem(CONSENT);
      var temporaryConsent = durableConsent === null && marker === null && memoryStore[CONSENT] === "1";
      if (marker !== "1" && !temporaryConsent) { journalCurrent(); return false; }
      localStorage.getItem(KEY);
      if (localStorage.getItem(CONSENT) !== marker) { journalCurrent(); return false; }
      return true;
    } catch (error) { say(localJournalMessage(unreadableMessages), true); return false; }
  }
  function rawGet(key) {
    return Object.hasOwn(memoryStore, key) ? memoryStore[key] : localStorage.getItem(key);
  }
  function safeGet(key) {
    try { return rawGet(key); }
    catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); if (key === CONSENT) durableConsent = String(value); delete memoryStore[key]; return true; }
    catch (e) { memoryStore[key] = String(value); return true; }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); if (key === CONSENT) durableConsent = null; }
    catch (e) {}
    delete memoryStore[key];
  }
  function save() {
    if (!enabled || !journalCurrent()) {
      state = JSON.parse(acceptedJournal);
      return false;
    }
    var wasTemporary = journalIsTemporary();
    var raw = JSON.stringify(state);
    // Retry an explicitly enabled but unsaved consent before writing the journal.
    if (Object.hasOwn(memoryStore, CONSENT)) safeSet(CONSENT, memoryStore[CONSENT]);
    if (Object.hasOwn(memoryStore, CONSENT)) memoryStore[KEY] = raw;
    else safeSet(KEY, raw);
    if (!Object.hasOwn(memoryStore, KEY)) durableJournal = raw;
    acceptedJournal = raw;
    // Some journal saves only render the scores/analytics, not the live board.
    if (wasTemporary !== journalIsTemporary()) {
      Promise.resolve().then(function () { if (!conflict) root.dispatchEvent(new CustomEvent("pp:journal-change")); });
    }
    return true;
  }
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
    if (enabled && !conflict) safeSet("pp-classroom-active", activeId);
    else if (!enabled && !readBlock && !conflict) safeRemove("pp-classroom-active");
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
    if (!conflict && (!enabled || journalCurrent(true))) root.dispatchEvent(new CustomEvent("pp:journal-change"));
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
    if (!journalCanExport()) return;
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
    if (readBlock || !journalCurrent()) { consent.checked = enabled; return; }
    if (consent.checked) {
      if (!readJournal()) { render(); return; }
      safeSet(CONSENT, "1");
      if (!save()) return;
      render();
      say(journalIsTemporary() ? "Журнал включён во временном режиме: браузер запретил постоянное сохранение. Скачивайте резервную копию перед закрытием вкладки." : "Локальный журнал включён. Данные остаются в этом браузере.");
    } else {
      if (state.sessions.length && !window.confirm("Отключение удалит журнал со всеми занятиями. Скачайте резервную копию перед удалением. Удалить журнал?")) {
        consent.checked = true;
        return;
      }
      if (!journalCurrent()) { consent.checked = enabled; return; }
      // Revoke permission first. A failed consent removal must not delete the
      // journal; a failed journal removal must not be reported as deletion.
      try { localStorage.removeItem(CONSENT); }
      catch (error) { consent.checked = true; say(localJournalMessage(consentRemovalErrors), true); return; }
      durableConsent = null; delete memoryStore[CONSENT];
      try { localStorage.removeItem(KEY); }
      catch (error) {
        removalFailed = true;
        hideJournalAfterRevocation();
        journalCurrent();
        return;
      }
      delete memoryStore[KEY]; durableJournal = null;
      enabled = false;
      state = core.blank(); acceptedJournal = JSON.stringify(state); activeId = "";
      render(); say("Сохранение выключено; локальный журнал удалён с этого устройства.");
    }
  });
  sessionForm.addEventListener("submit", function (event) {
    event.preventDefault(); if (!enabled || !journalCurrent()) return;
    if (state.sessions.length >= core.limits.sessions) { say("Достигнут лимит в 100 занятий. Экспортируйте архив.", true); return; }
    var date = root.querySelector("#pc-date").value, group = root.querySelector("#pc-group").value.trim(), title = root.querySelector("#pc-title").value.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !group || !title) { say("Заполните дату, условное обозначение группы и тему занятия.", true); return; }
    var item = { id: createId(), date: date, group: group, title: title, createdAt: Date.now(), students: [] };
    state.sessions.unshift(item); if (!save()) return;
    activeId = item.id; sessionForm.reset(); root.querySelector("#pc-date").value = localDate(); render(); say("Занятие создано.");
  });
  studentForm.addEventListener("submit", function (event) {
    event.preventDefault(); var session = active(); if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    if (!journalCurrent()) return;
    if (session.students.length >= core.limits.students) { say("В одном занятии допускается не более 60 кодов.", true); return; }
    var input = root.querySelector("#pc-student-code"), code = input.value.trim();
    try { core.normalizeState({ version: 1, sessions: [{ id: "check", date: localDate(), group: "", title: "", students: [{ code: code, scores: [null, null, null, null, null] }] }] }); }
    catch (e) { say(e.message, true); return; }
    if (session.students.some(function (s) { return s.code.toLocaleLowerCase() === code.toLocaleLowerCase(); })) { say("Такой код уже есть в занятии.", true); return; }
    session.students.push({ code: code, scores: [null, null, null, null, null], preTest: null, postTest: null, topicScores: {}, quizResults: [], scenarioResults: [] });
    if (!save()) return;
    input.value = ""; rosterSearch.value = ""; render(); input.focus(); say("Код участника добавлен.");
  });
  var bulkAddButton = root.querySelector("#pc-student-bulk-add");
  if (bulkAddButton) bulkAddButton.addEventListener("click", function () {
    var session = active(), field = root.querySelector("#pc-student-codes-bulk");
    if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    if (!journalCurrent()) return;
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
    if (!save()) return;
    if (field) field.value = "";
    rosterSearch.value = "";
    render(); say("Добавлено кодов: " + additions.length + ". Повторы и уже существующие коды пропущены.");
  });
  sessionSelect.addEventListener("change", function () { activeId = sessionSelect.value; render(); });
  if (rosterSearch) rosterSearch.addEventListener("input", renderRoster);
  roster.addEventListener("change", function (event) {
    var select = event.target.closest("select[data-student]"), session = active(); if (!enabled || !select || !session) return;
    var i = Number(select.dataset.student), k = Number(select.dataset.criterion);
    if (!Number.isInteger(i) || !Number.isInteger(k) || !session.students[i] || k < 0 || k >= core.rubric.length) return;
    var previous = session.students[i].scores[k];
    if (!journalCurrent()) { select.value = previous == null ? "" : previous; return; }
    session.students[i].scores[k] = select.value === "" ? null : Number(select.value);
    if (!save()) { select.value = previous == null ? "" : previous; return; }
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
    if (!journalCurrent() || !window.confirm("Удалить код участника и все его результаты из занятия?") || !journalCurrent()) return;
    session.students.splice(index, 1); if (!save()) return;
    render(); say("Код участника удалён.");
  });
  function isDemo(session) { return session.id === "demo-training-90" && session.group === "DEMO-TRAINING"; }
  function loadDemoJournal() {
    if (!journalCurrent()) return;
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
    state.sessions.unshift(demo.sessions[0]); if (!save()) return;
    activeId = demo.sessions[0].id; render();
    say(journalIsTemporary() ? "Демонстрационный пример загружен во временный режим. Он исчезнет после закрытия вкладки; экспортируйте резервную копию." : "Демонстрационный пример загружен. Посмотрите таблицу, аналитику и карточки. Удалите пример перед реальной работой.");
  }
  function clearDemoJournal() {
    if (!enabled || !journalCurrent()) return;
    var before = state.sessions.length;
    state.sessions = state.sessions.filter(function (session) { return !isDemo(session); });
    if (state.sessions.length === before) { say("Демонстрационных занятий не найдено."); return; }
    if (!save()) return;
    if (!active()) activeId = "";
    render(); say("Демонстрационные данные удалены. Реальные занятия не затронуты.");
  }
  var demoLoad = root.querySelector("#pc-demo-load"), demoClear = root.querySelector("#pc-demo-clear");
  if (demoLoad) demoLoad.addEventListener("click", loadDemoJournal);
  if (demoClear) demoClear.addEventListener("click", clearDemoJournal);
  root.querySelector("#pc-export-csv").addEventListener("click", function () { if (!journalCanExport()) return; download("zhurnal-praktiki.csv", "text/csv;charset=utf-8", core.exportCSV(state)); say("CSV-выгрузка подготовлена. Проверьте файл перед передачей."); });
  root.querySelector("#pc-export-json").addEventListener("click", function () {
    if (!journalCanExport(true)) return;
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
  root.querySelector("#pc-import-json").addEventListener("click", function () { if (journalCurrent()) fileInput.click(); });
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0]; if (!enabled || !file) return;
    if (file.size > 1000000) { say("Файл превышает 1 МБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () {
      if (!enabled) return;
      try {
        if (!journalCurrent()) return;
        var imported = core.parseImport(String(reader.result || ""));
        if (!window.confirm("Заменить локальный журнал резервной копией? Пульты занятий, которых нет в копии, будут удалены.") || !journalCurrent()) return;
        state = imported; if (!save()) return;
        activeId = ""; render(); say("Резервная копия импортирована.");
      }
      catch (e) { say(e.message || "Не удалось импортировать файл.", true); }
      finally { fileInput.value = ""; }
    };
    reader.onerror = function () { say("Не удалось прочитать файл.", true); fileInput.value = ""; }; reader.readAsText(file, "utf-8");
  });
  if (scenarioImportButton && scenarioFileInput) {
    scenarioImportButton.addEventListener("click", function () {
      var session = active(), code = scenarioStudentSelect.value, stage = scenarioStageSelect.value;
      if (!enabled || !session || !session.students.length || !session.students.some(function (student) { return student.code === code; }) || ["pre", "post", "practice"].indexOf(stage) === -1) { say("Сначала включите журнал и выберите занятие, код курсанта и этап практики.", true); return; }
      if (!journalCurrent()) return;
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
          if (!journalCurrent()) return;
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
          }
          var student = session.students.find(function (item) { return item.code === selectedCode; });
          if (!student) throw new Error("Выберите код курсанта для импорта.");
          var live = window.PP_CLASSROOM_LIVE, stage = target.stage;
          if (parsed.reportId && state.sessions.some(function (sessionItem) {
            return sessionItem.students.some(function (studentItem) {
              return (studentItem.scenarioResults || []).some(function (item) { return item.reportId === parsed.reportId; });
            });
          })) {
            // Existing journal report does not authorize a second score write.
            // It may authorize a missing board mark ONLY when the same
            // complete normalized result set is already durable for this
            // exact lesson, participant, stage and issued assignment.
            if (parsed.lessonId === session.id && parsed.assignmentId && live &&
                typeof live.markAssignmentReport === "function" && !journalIsTemporary() && journalCurrent()) {
              var durable = null, board = null;
              try {
                if (localStorage.getItem(CONSENT) === "1" && localStorage.getItem(KEY) === durableJournal) {
                  durable = core.normalizeState(JSON.parse(durableJournal));
                  board = JSON.parse(localStorage.getItem("pp-live-classroom-v1") || "null");
                }
              } catch (_) {}
              var stored = [];
              if (durable) durable.sessions.forEach(function (s) { s.students.forEach(function (p) {
                (p.scenarioResults || []).forEach(function (r) {
                  if (r.reportId === parsed.reportId) stored.push({lesson:s.id,code:p.code,row:r});
                });
              }); });
              var fields = ["scenarioId","title","level","chain","correct","total","percent","timed","elapsedSeconds","completedAt"];
              var exact = stored.length === results.length && stored.every(function (entry) {
                var r = entry.row, incoming = results.find(function (item) { return item.scenarioId === r.scenarioId; });
                return entry.lesson === session.id && entry.code === selectedCode && r.stage === stage &&
                  r.assignmentId === parsed.assignmentId && r.assignmentTitle === assignmentTitle &&
                  incoming && fields.every(function (key) { return r[key] === incoming[key]; }) &&
                  JSON.stringify(r.decisions) === JSON.stringify(incoming.decisions);
              });
              var run = board && board.version === 1 && Array.isArray(board.runs) && board.runs.find(function (r) {
                return r.id === parsed.assignmentId && r.sessionId === parsed.lessonId;
              });
              var person = run && Array.isArray(run.participants) && run.participants.find(function (p) {
                return p.code === selectedCode;
              });
              var issuedIds = run && run.issued && run.issued.scenarioIds;
              var issuedMatch = Array.isArray(issuedIds) && issuedIds.length === results.length &&
                results.every(function (r,i) { return r.scenarioId === issuedIds[i]; });
              if (exact && issuedMatch && person && !person.assignmentReportId && journalCurrent()) {
                if (live.checkReport) live.checkReport(parsed);
                var reconciled = live.markAssignmentReport(parsed.lessonId,parsed.assignmentId,selectedCode,parsed.reportId);
                say(reconciled
                  ? "Отчёт уже импортирован в журнал. Недостающая отметка задания в пульте восстановлена; результаты не начислены повторно."
                  : "Отчёт уже импортирован в журнал. Не удалось сохранить отметку пульта. Повторите тот же файл после восстановления хранилища; результаты не начислены повторно.", !reconciled);
                return;
              }
            }
            throw new Error("Этот отчёт уже импортирован в журнал. Повторно начислять результаты не нужно.");
          }
          if (live && live.checkReport) live.checkReport(parsed);
          var duplicates = results.filter(function (result) {
            return (student.scenarioResults || []).some(function (item) { return item.stage === stage && item.scenarioId === result.scenarioId; });
          });
          if (duplicates.length && !window.confirm("В журнале уже есть " + duplicates.length + " совпадающих результатов на этом этапе. Заменить их новыми?")) return;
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
          if (!journalCurrent()) return;
          var previous = student.scenarioResults;
          student.scenarioResults = nextResults;
          try { state = core.normalizeState(state); }
          catch (error) { student.scenarioResults = previous; throw error; }
          if (!save()) return;
          scenarioStudentSelect.value = selectedCode;
          var pultUpdated = false;
          if (parsed.lessonId && parsed.assignmentId && window.PP_CLASSROOM_LIVE && typeof window.PP_CLASSROOM_LIVE.markAssignmentReport === "function") {
            pultUpdated = window.PP_CLASSROOM_LIVE.markAssignmentReport(parsed.lessonId, parsed.assignmentId, selectedCode, parsed.reportId || "");
          }
          if (window.PP_CLASSROOM_APP && window.PP_CLASSROOM_APP.render) window.PP_CLASSROOM_APP.render(); else render();
          root.dispatchEvent(new CustomEvent("pp:show-card", { detail: selectedCode }));
          say("Импортировано ситуаций: " + results.length + " · курсант " + selectedCode + (assignmentTitle ? " · задание: " + assignmentTitle : "") + (pultUpdated ? ". Статус задания в пульте обновлён." : parsed.lessonId && parsed.assignmentId ? ". Статус задания в пульте не подтверждён. Если исходный пульт доступен, повторите тот же файл после восстановления хранилища; результаты не будут начислены повторно." : ". Проверьте карточку участника."));
        } catch (error) { say(error.message || "Не удалось импортировать результат ситуации.", true); }
        finally { scenarioFileInput.value = ""; }
      };
      reader.onerror = function () { say("Не удалось прочитать файл результата.", true); scenarioFileInput.value = ""; };
      reader.readAsText(file, "utf-8");
    });
  }
  // Batch PREVIEW only. Existing synchronous journal writers, including
  // analytics and consent revocation, are not a shared atomic transaction.
  // Never use this preview to mutate the journal, memory fallback or pult.
  var batchChoose=root.querySelector("#pc-scenario-batch-choose"),batchFile=root.querySelector("#pc-scenario-batch-file"),
    batchCancel=root.querySelector("#pc-scenario-batch-cancel"),batchStatus=root.querySelector("#pc-scenario-batch-status"),
    batchSummary=root.querySelector("#pc-scenario-batch-summary"),batchGeneration=0,batchContext=null;
  function batchT(ru,en,zh){var lang=document.documentElement.lang;return lang==="en"?en:lang==="zh"?zh:ru;}
  function batchMessage(kind){
    var copy={
      idle:["Отчёты ещё не выбраны.","No reports selected.","尚未选择报告。"],
      reading:["Проверяю файлы. Журнал не изменяется.","Checking files. Journal unchanged.","正在检查文件。日志未更改。"],
      cleared:["Проверка очищена. Журнал не изменён.","Preview cleared. Journal unchanged.","预检已清除。日志未更改。"],
      stale:["Выбранное занятие, этап или данные изменились. Повторите проверку; журнал не изменён.","The session, stage or stored data changed. Preview again; journal unchanged.","课程、阶段或已保存数据已变化。请重新预检；日志未更改。"],
      limit:["Выберите от 1 до 20 файлов. Журнал не изменён.","Select 1 to 20 files. Journal unchanged.","请选择 1 至 20 个文件。日志未更改。"],
      unavailable:["Сначала откройте сохранённое занятие с кодами участников. Проверка недоступна при временном или повреждённом хранилище.","Open a stored session with participant codes first. Preview unavailable with temporary or damaged storage.","请先打开含参与者代码的已保存课程。临时或损坏的存储不支持预检。"],
      done:["Проверка завершена. Ни одного результата не записано; пульт не изменён.","Preview finished. No results saved and the control board is unchanged.","预检已完成。未保存任何结果，课堂控制台未更改。"]
    };
    return batchT.apply(null,copy[kind]);
  }
  function clearBatch(kind){
    if(!batchStatus)return;
    batchGeneration++;batchContext=null;batchFile.value="";batchSummary.hidden=true;batchSummary.textContent="";
    batchStatus.textContent=batchMessage(kind||"cleared");
  }
  function batchSnapshot(){
    if(!enabled||!active()||!active().students.length||journalIsTemporary()||!journalCurrent())return null;
    var stage=scenarioStageSelect.value;
    if(["pre","post","practice"].indexOf(stage)===-1)return null;
    try{
      if(localStorage.getItem(CONSENT)!=="1"||localStorage.getItem(KEY)!==durableJournal)return null;
      return {id:activeId,stage:stage,journal:durableJournal,accepted:acceptedJournal,consent:durableConsent,pult:localStorage.getItem("pp-live-classroom-v1")};
    }catch(e){return null;}
  }
  function batchCurrent(ctx){
    if(!ctx||ctx.generation!==batchGeneration)return false;
    var snapshot=batchSnapshot();
    return !!snapshot&&["id","stage","journal","accepted","consent","pult"].every(function(key){return snapshot[key]===ctx[key];});
  }
  function batchCounts(){return {ready:0,rows:0,duplicate:0,damaged:0,foreignGroup:0,foreignSession:0,foreignAssignment:0,unknownCode:0,overlap:0,capacity:0,individual:0};}
  function assessBatch(files,ctx){
    // Snapshot is a clone of accepted state. No writes, assignments, scores,
    // pult marks or student records can be created by the preview.
    var journal=JSON.parse(ctx.accepted),session=journal.sessions.find(function(s){return s.id===ctx.id;}),counts=batchCounts(),parsedItems=[],candidates=[],groups=new Map();
    if(!session)throw Error("missing preview session");
    var oldReports=new Set();
    journal.sessions.forEach(function(s){s.students.forEach(function(student){(student.scenarioResults||[]).forEach(function(row){if(row.reportId)oldReports.add(row.reportId);});});});
    files.forEach(function(raw){
      if(typeof raw!=="string"){counts.damaged++;return;}
      var probe,parsed;
      try{
        probe=JSON.parse(raw);
        // Original exports are compact or pretty JSON. Reject alternate byte
        // representations rather than silently accepting duplicate JSON keys.
        if(raw!==JSON.stringify(probe)&&raw!==JSON.stringify(probe,null,2)&&raw!==JSON.stringify(probe,null,2)+"\n")throw Error("noncanonical");
        if(!probe||probe.kind!=="pp-scenario-mission-result"){counts.individual++;return;}
        parsed=core.parseScenarioMissionResult(raw);
      }catch(e){counts.damaged++;return;}
      if(!parsed.reportId){counts.individual++;return;}
      if(oldReports.has(parsed.reportId)){counts.duplicate++;return;}
      var item={parsed:parsed,skip:"",fingerprint:JSON.stringify(parsed)};
      parsedItems.push(item);var same=groups.get(parsed.reportId)||[];same.push(item);groups.set(parsed.reportId,same);
    });
    groups.forEach(function(items){
      if(items.length<2)return;
      if(items.some(function(item){return item.fingerprint!==items[0].fingerprint;}))items.forEach(function(item){item.skip="duplicate";});
      else items.slice(1).forEach(function(item){item.skip="duplicate";});
    });
    parsedItems.forEach(function(item){
      if(item.skip){counts[item.skip]++;return;}
      var parsed=item.parsed;
      if(parsed.lessonId&&parsed.lessonId!==ctx.id){counts.foreignSession++;return;}
      if(parsed.groupLabel&&parsed.groupLabel.toLocaleLowerCase()!==String(session.group||"").trim().toLocaleLowerCase()){counts.foreignGroup++;return;}
      var student=session.students.find(function(s){return s.code.toLocaleLowerCase()===parsed.studentCode.toLocaleLowerCase();});
      if(!student){counts.unknownCode++;return;}
      try{var live=window.PP_CLASSROOM_LIVE;if(live&&live.checkReport)live.checkReport(parsed);}catch(e){counts.foreignAssignment++;return;}
      item.student=student;candidates.push(item);
    });
    var overlaps=new Map();
    candidates.forEach(function(item){
      if(item.skip)return;
      var old=item.student.scenarioResults||[];
      if(item.parsed.results.some(function(row){return old.some(function(prior){return prior.stage===ctx.stage&&prior.scenarioId===row.scenarioId;});}))item.skip="overlap";
      // Include already-conflicting reports in the map: a second file with
      // an overlapping case is not silently chosen as a preferred replacement.
      item.parsed.results.forEach(function(row){var key=item.student.code.toLocaleLowerCase()+"|"+ctx.stage+"|"+row.scenarioId;
        var entries=overlaps.get(key)||[];entries.push(item);overlaps.set(key,entries);});
    });
    overlaps.forEach(function(items){if(items.length>1)items.forEach(function(item){if(!item.skip)item.skip="overlap";});});
    var capacity=new Map();
    candidates.forEach(function(item){if(!item.skip){var entries=capacity.get(item.student.code)||[];entries.push(item);capacity.set(item.student.code,entries);}});
    capacity.forEach(function(items){
      var total=(items[0].student.scenarioResults||[]).length+items.reduce(function(sum,item){return sum+item.parsed.results.length;},0);
      if(total>30)items.forEach(function(item){item.skip="capacity";});
    });
    candidates.forEach(function(item){if(item.skip)counts[item.skip]++;else{counts.ready++;counts.rows+=item.parsed.results.length;}});
    if(Object.keys(counts).filter(function(key){return key!=="rows";}).reduce(function(sum,key){return sum+counts[key];},0)!==files.length)throw Error("preview counts mismatch");
    return counts;
  }
  function showBatch(counts,total){
    var labels=[
      ["ready","Подходят для отдельного принятия","Eligible for individual acceptance","可单独接受"],
      ["rows","Новых строк в подходящих отчётах","New scenario rows in eligible reports","合格报告中的新情景记录"],
      ["duplicate","Повтор или конфликт идентификатора отчёта","Duplicate or conflicting report ID","重复或冲突的报告编号"],
      ["damaged","Повреждённые, слишком большие или изменённые файлы","Damaged, oversized or modified files","损坏、过大或已修改的文件"],
      ["foreignGroup","Другая группа","Different group","其他组别"],
      ["foreignSession","Другое занятие","Different session","其他课程"],
      ["foreignAssignment","Несовпадение известного задания пульта","Known board assignment mismatch","已知课堂任务不匹配"],
      ["unknownCode","Код отсутствует в журнале","Code not in journal","代码不在日志中"],
      ["overlap","Пересечение результатов: требуется отдельное решение","Overlapping results: individual decision required","结果重叠：需单独决定"],
      ["capacity","Превышен лимит результатов участника","Participant result limit exceeded","超出参与者结果上限"],
      ["individual","Другой формат или отчёт без идентификатора: только по одному","Other format or report without ID: individual review","其他格式或缺少编号：单独审核"]
    ];
    batchSummary.textContent="";
    var intro=document.createElement("p");intro.textContent=batchT("Проверено файлов: ","Files checked: ","已检查文件：")+total;batchSummary.appendChild(intro);
    var list=document.createElement("ul");labels.forEach(function(row){var li=document.createElement("li");li.textContent=batchT(row[1],row[2],row[3])+": "+counts[row[0]];list.appendChild(li);});batchSummary.appendChild(list);
    batchSummary.hidden=false;batchStatus.textContent=batchMessage("done");
  }
  if(batchChoose&&batchFile&&batchCancel&&batchStatus&&batchSummary){
    batchStatus.textContent=batchMessage("idle");
    batchChoose.addEventListener("click",function(){
      var ctx=batchSnapshot();if(!ctx){clearBatch("unavailable");return;}
      clearBatch("idle");ctx.generation=batchGeneration;batchContext=ctx;batchFile.click();
    });
    batchCancel.addEventListener("click",function(){clearBatch("cleared");batchChoose.focus();});
    batchFile.addEventListener("change",async function(){
      var files=Array.from(batchFile.files||[]),ctx=batchContext;batchFile.value="";
      if(!batchCurrent(ctx)){clearBatch("stale");return;}
      if(!files.length||files.length>20){clearBatch("limit");return;}
      batchStatus.textContent=batchMessage("reading");
      try{
        var raws=await Promise.all(files.map(async function(file){
          if(!file.size||file.size>150000)return null;
          try{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());}catch(e){return null;}
        }));
        if(!ctx||ctx.generation!==batchGeneration)return;
        if(!batchCurrent(ctx)){clearBatch("stale");return;}
        var counts=assessBatch(raws,ctx);
        if(!batchCurrent(ctx)){clearBatch("stale");return;}
        showBatch(counts,files.length);
      }catch(e){if(ctx&&ctx.generation===batchGeneration)clearBatch("stale");}
    });
    root.addEventListener("change",function(event){if(batchContext&&(event.target===sessionSelect||event.target===scenarioStageSelect||event.target===consent))clearBatch("stale");});
    root.addEventListener("pp:journal-change",function(){if(batchContext&&!batchCurrent(batchContext))clearBatch("stale");});
    window.addEventListener("storage",function(event){if(batchContext&&(event.key===null||event.key===KEY||event.key===CONSENT||event.key==="pp-live-classroom-v1")&&!batchCurrent(batchContext))clearBatch("stale");});
  }
  root.querySelector("#pc-print").addEventListener("click", printCurrent);
  root.querySelector("#pc-delete-session").addEventListener("click", function () {
    if (!enabled || !active() || !journalCurrent() || !window.confirm("Удалить выбранное занятие, его пульты и все оценки?") || !journalCurrent()) return;
    state.sessions = state.sessions.filter(function (s) { return s.id !== activeId; }); if (!save()) return;
    activeId = ""; render(); say("Занятие удалено.");
  });
  root.querySelector("#pc-delete-all").addEventListener("click", function () {
    if (!enabled || !journalCurrent() || !window.confirm("Удалить весь локальный журнал и все пульты на этом устройстве?") || !journalCurrent()) return;
    state = core.blank(); if (!save()) return;
    activeId = ""; render(); say("Локальный журнал очищен.");
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-classroom"); printArea.innerHTML = ""; });
  function readJournal() {
    if (readBlock) return false;
    var raw;
    try { raw = rawGet(KEY); }
    catch (error) { blockJournalRead(); return false; }
    try {
      state = raw === null ? core.blank() : core.normalizeState(JSON.parse(raw));
      durableJournal = raw;
      acceptedJournal = JSON.stringify(state);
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
    durableConsent = rawGet(CONSENT);
    if (durableConsent === "1") {
      if (readJournal()) activeId = safeGet("pp-classroom-active") || "";
    } else {
      // Verify access before the board can treat an absent consent marker as ordinary startup.
      durableJournal = rawGet(KEY);
    }
  } catch (error) { blockJournalRead(); }
  window.PP_CLASSROOM_APP = root.PP_CLASSROOM_APP = {
    getState: function () { return state; },
    getActive: function () { return active(); },
    isEnabled: function () { return enabled; },
    isTemporary: journalIsTemporary,
    isReadBlocked: function () { return !!(readBlock || conflict); },
    canEdit: journalCurrent,
    canExport: journalCanExport,
    save: save,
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
  window.addEventListener("storage", function (event) {
    if (enabled && (event.key === null || event.key === KEY || event.key === CONSENT)) journalCurrent(true);
  });
  window.addEventListener("hashchange", followHash);
  requestAnimationFrame(followHash);
})();
