/* Instructor live-control board: local journal plus an optional network room connection. */
(function () {
  "use strict";
  var root = document.getElementById("pc-live-control");
  if (!root) return;
  var app = window.PP_CLASSROOM_APP, core = window.PP_CLASSROOM_CORE, teams = window.PP_CLASSROOM_TEAMS;
  var KEY = "pp-live-classroom-v1", TEMPLATE_KEY = "pp-teacher-incidents-v1";
  var store = { version: 1, runs: [] }, activeRunId = "";
  var timerHandle = 0, networkConnection = null, networkRoom = null, networkOnline = [], networkResults = [];
  var stagesDefault = [
    { id: "briefing", title: "Вводная и правила занятия" },
    { id: "roles", title: "Распределение ролей и ресурсов" },
    { id: "scenario", title: "Разбор учебного происшествия" },
    { id: "practice", title: "Практическая отработка" },
    { id: "debrief", title: "Разбор и обратная связь" }
  ];
  var $ = function (selector) { return root.querySelector(selector); };
  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function say(message, error) {
    var node = $("#pc-live-status");
    if (node) { node.textContent = message; node.setAttribute("data-state", error ? "error" : "ok"); }
  }
  function readStore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { version: 1, runs: [] };
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.runs) || parsed.runs.length > 100) throw new Error("format");
      parsed.runs = parsed.runs.filter(function (run) {
        return run && typeof run.id === "string" && typeof run.sessionId === "string" &&
          Array.isArray(run.participants) && Array.isArray(run.stages) && Array.isArray(run.events);
      });
      parsed.runs.forEach(function (run) {
        run.teamCount = teams.normalizeCount(run.teamCount || 2, run.participants.length);
        run.participants = run.participants.map(function (person) {
          var team = Number(person.team);
          return Object.assign({}, person, {
            team: Number.isInteger(team) && team >= 1 && team <= run.teamCount ? team : 0,
            role: teams.isRole(person.role) ? person.role : "unassigned"
          });
        });
        var savedTeamTasks = run.teamTasks && typeof run.teamTasks === "object" && !Array.isArray(run.teamTasks) ? run.teamTasks : {};
        run.teamTasks = {};
        Object.keys(savedTeamTasks).forEach(function (key) {
          if (/^[1-6]$/.test(key) && typeof savedTeamTasks[key] === "string" && savedTeamTasks[key].trim()) run.teamTasks[key] = savedTeamTasks[key].trim().slice(0, 240);
        });
        var savedIndividualTasks = run.individualTasks && typeof run.individualTasks === "object" && !Array.isArray(run.individualTasks) ? run.individualTasks : {};
        run.individualTasks = Object.create(null);
        run.participants.forEach(function (person) {
          var task = savedIndividualTasks[person.code];
          if (typeof task === "string" && task.trim()) run.individualTasks[person.code] = task.trim().slice(0, 240);
        });
      });
      return parsed;
    } catch (error) {
      say("Не удалось прочитать пульт занятий. Существующий журнал не изменён; экспортируйте резервные копии, если они есть.", true);
      return { version: 1, runs: [] };
    }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); return true; }
    catch (error) { say("Браузер не смог сохранить пульт. Освободите место и экспортируйте отчёт.", true); return false; }
  }
  function currentRun() { return store.runs.find(function (run) { return run.id === activeRunId; }) || null; }
  function activeJournal() { return app && app.getActive ? app.getActive() : null; }
  function elapsed(run) {
    return Math.max(0, Number(run.elapsedMs) || 0) + (run.segmentStartedAt ? Math.max(0, Date.now() - run.segmentStartedAt) : 0);
  }
  function clock(ms) {
    var seconds = Math.floor(Math.max(0, ms) / 1000);
    return String(Math.floor(seconds / 3600)).padStart(2, "0") + ":" +
      String(Math.floor(seconds % 3600 / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }
  function log(run, text, code) {
    run.events.push({ at: Date.now(), elapsedSeconds: Math.floor(elapsed(run) / 1000), text: String(text).slice(0, 180), code: code || "" });
    if (run.events.length > 200) run.events.shift();
  }
  function templates() {
    try {
      var parsed = JSON.parse(localStorage.getItem(TEMPLATE_KEY) || "{}");
      return parsed && parsed.version === 1 && Array.isArray(parsed.templates) ? parsed.templates.filter(function (item) {
        return item && typeof item.id === "string" && Array.isArray(item.casualties);
      }) : [];
    } catch (error) { return []; }
  }
  function renderSelectors() {
    var journal = activeJournal(), sessionSelect = $("#pc-live-journal"), templateSelect = $("#pc-live-template");
    var previous = sessionSelect.value;
    var sessions = app && app.isEnabled() && app.getState ? app.getState().sessions : [];
    sessionSelect.innerHTML = sessions.length ? sessions.map(function (session) {
      return '<option value="' + esc(session.id) + '">' + esc(session.date + " · " + session.group + " · " + session.title) + '</option>';
    }).join("") : '<option value="">Нет занятий в журнале</option>';
    if (sessions.some(function (session) { return session.id === previous; })) sessionSelect.value = previous;
    else if (journal) sessionSelect.value = journal.id;
    var list = templates();
    var templatePrevious = templateSelect.value;
    templateSelect.innerHTML = '<option value="">Без шаблона происшествия</option>' + list.map(function (item) {
      return '<option value="' + esc(item.id) + '">' + esc(item.title || "Учебное происшествие") + '</option>';
    }).join("");
    if (list.some(function (item) { return item.id === templatePrevious; })) templateSelect.value = templatePrevious;
  }
  function runStatus(run) {
    return run.status === "running" ? "Идёт" : run.status === "paused" ? "Пауза" : run.status === "completed" ? "Завершено" : "Подготовлено";
  }
  function renderStages(run) {
    return '<ol class="pcl-stage-list">' + run.stages.map(function (stage, index) {
      var state = stage.status || "pending";
      return '<li class="pcl-stage ' + esc(state) + '"><div><span class="pcl-stage-number">' + (index + 1) + '</span><strong>' + esc(stage.title) + '</strong><small>' +
        (state === "done" ? "Завершён" : state === "active" ? "В работе" : "Ожидает") + '</small></div><div class="pcl-stage-actions">' +
        (state !== "done" ? '<button type="button" class="btn secondary" data-stage="' + esc(stage.id) + '" data-stage-action="' + (state === "active" ? "done" : "start") + '">' + (state === "active" ? "Завершить этап" : "Начать этап") + '</button>' : '<span class="pcl-done-mark">✓</span>') + '</div></li>';
    }).join("") + '</ol>';
  }
  function roleLabel(role) {
    var item = teams.roles.find(function (entry) { return entry.id === role; });
    return item ? item.label : "Не назначена";
  }
  function renderParticipants(run) {
    var count = teams.normalizeCount(run.teamCount || 2, run.participants.length);
    run.teamCount = count;
    var teamOptions = '<option value="0">Без команды</option>' + Array.from({ length: count }, function (_, index) {
      return '<option value="' + (index + 1) + '">Команда ' + (index + 1) + '</option>';
    }).join("");
    var roleOptions = teams.roles.map(function (role) { return '<option value="' + esc(role.id) + '">' + esc(role.label) + '</option>'; }).join("");
    return '<div class="pcl-team-tools"><label>Число команд<select id="pcl-team-count">' +
      Array.from({ length: Math.min(6, run.participants.length) }, function (_, index) {
        var value = index + 1;
        return '<option value="' + value + '"' + (value === count ? " selected" : "") + '>' + value + '</option>';
      }).join("") +
      '</select></label><button type="button" class="btn secondary" data-team-distribute>Распределить равномерно</button><small>Состав и роли сохраняются в журнале занятия и отчёте.</small></div>' +
      '<div class="pcl-participant-list">' + run.participants.map(function (person) {
        var attendance = person.attendance || "unmarked", task = person.taskStatus || "not_started";
        var team = Number(person.team) || 0, role = teams.isRole(person.role) ? person.role : "unassigned";
        return '<article class="pcl-participant"><div class="pcl-person-code"><strong>' + esc(person.code) + '</strong><small>' +
          (task === "done" ? "Задание выполнено" : task === "working" ? "В работе" : "Не начато") + '</small></div>' +
          '<label>Команда<select data-person="' + esc(person.code) + '" data-person-field="team">' + teamOptions.replace('value="' + team + '"', 'value="' + team + '" selected') + '</select></label>' +
          '<label>Роль<select data-person="' + esc(person.code) + '" data-person-field="role">' + roleOptions.replace('value="' + role + '"', 'value="' + role + '" selected') + '</select></label>' +
          '<label>Присутствие<select data-person="' + esc(person.code) + '" data-person-field="attendance"><option value="unmarked"' + (attendance === "unmarked" ? " selected" : "") + '>Не отмечено</option><option value="present"' + (attendance === "present" ? " selected" : "") + '>Присутствует</option><option value="late"' + (attendance === "late" ? " selected" : "") + '>Опоздал(а)</option><option value="absent"' + (attendance === "absent" ? " selected" : "") + '>Отсутствует</option></select></label>' +
          '<label>Задание<select data-person="' + esc(person.code) + '" data-person-field="taskStatus"><option value="not_started"' + (task === "not_started" ? " selected" : "") + '>Не начато</option><option value="working"' + (task === "working" ? " selected" : "") + '>В работе</option><option value="done"' + (task === "done" ? " selected" : "") + '>Выполнено</option></select></label></article>';
      }).join("") + '</div>';
  }
  function renderTeamSummary(run) {
    var groups = teams.summarize(run.participants);
    if (!groups.length) return '<p class="pc-empty">Пока никто не распределён по командам. Используйте автоматическое распределение или назначьте команды вручную.</p>';
    return '<div class="pcl-team-summary">' + groups.map(function (group) {
      return '<article><h5>Команда ' + group.number + ' <span>' + group.members.length + ' уч.</span></h5><ul>' +
        group.members.map(function (person) { return '<li><strong>' + esc(person.code) + '</strong><span>' + esc(roleLabel(person.role)) + '</span></li>'; }).join("") +
        '</ul></article>';
    }).join("") + '</div>';
  }
  function teamProgress(run) {
    return teams.summarize(run.participants).map(function (group) {
      var members = run.participants.filter(function (person) { return Number(person.team) === group.number; });
      var present = members.filter(function (person) { return person.attendance === "present" || person.attendance === "late"; }).length;
      var done = members.filter(function (person) { return person.taskStatus === "done"; }).length;
      var working = members.filter(function (person) { return person.taskStatus === "working"; }).length;
      var roles = {};
      members.forEach(function (person) { var label = roleLabel(person.role); roles[label] = (roles[label] || 0) + 1; });
      return { number: group.number, total: members.length, present: present, done: done, working: working,
        attendancePercent: members.length ? Math.round(present / members.length * 100) : 0,
        taskPercent: members.length ? Math.round(done / members.length * 100) : 0,
        roles: roles, assignment: run.teamTasks && run.teamTasks[String(group.number)] || "" };
    });
  }
  function renderTeamProgress(run) {
    var rows = teamProgress(run);
    if (!rows.length) return '<section class="pcl-panel pcl-team-progress-panel"><h4>Сводка по командам</h4><p class="pc-empty">Распределите участников, чтобы увидеть сводку.</p></section>';
    return '<section class="pcl-panel pcl-team-progress-panel"><div class="pcl-panel-heading"><h4>Сводка по командам</h4><small>Организационные отметки, не оценка медицинских навыков</small></div><div class="pcl-team-progress-grid">' +
      rows.map(function (item) {
        var roleSummary = Object.keys(item.roles).map(function (label) { return label + ': ' + item.roles[label]; }).join(' · ');
        return '<article class="pcl-team-progress-card"><div class="pcl-team-progress-head"><strong>Команда ' + item.number + '</strong><span>' + item.total + ' уч.</span></div>' +
          '<div class="pcl-team-progress-metrics"><span>На занятии <b>' + item.present + '/' + item.total + '</b></span><span>Выполнено <b>' + item.done + '/' + item.total + '</b></span><span>В работе <b>' + item.working + '</b></span></div>' +
          '<div class="pcl-progress-track" role="progressbar" aria-label="Отметки выполнения команды ' + item.number + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + item.taskPercent + '"><span style="width:' + item.taskPercent + '%"></span></div>' +
          '<small>' + item.taskPercent + '% отметок «Выполнено» · посещаемость ' + item.attendancePercent + '%</small>' +
          '<p>' + esc(item.assignment || "Командное поручение не задано") + '</p><small>' + esc(roleSummary) + '</small></article>';
      }).join("") + '</div><p class="pc-note">Показатели отражают только отметки преподавателя о посещении и ходе задания. Они не подтверждают правильность действий или готовность к оказанию первой помощи.</p></section>';
  }
  function renderTaskAssignments(run) {
    var groups = teams.summarize(run.participants);
    var teamFields = groups.length ? groups.map(function (group) {
      var value = run.teamTasks && run.teamTasks[String(group.number)] || "";
      return '<label class="pcl-task-card"><strong>Команда ' + group.number + '</strong><small>' + group.members.length + ' участников</small><textarea data-team-task="' + group.number + '" maxlength="240" rows="2" placeholder="Например: согласовать порядок действий и подготовить общий доклад">' + esc(value) + '</textarea></label>';
    }).join("") : '<p class="pc-empty">Сначала распределите участников по командам, чтобы назначить групповые задания.</p>';
    var individualFields = run.participants.map(function (person) {
      var value = run.individualTasks && run.individualTasks[person.code] || "";
      return '<label class="pcl-individual-task"><strong>' + esc(person.code) + '</strong><textarea data-person-task="' + esc(person.code) + '" maxlength="240" rows="2" placeholder="Индивидуальное поручение (необязательно)">' + esc(value) + '</textarea></label>';
    }).join("");
    return '<section class="pcl-panel pcl-task-panel"><div class="pcl-panel-heading"><h4>Задания командам и курсантам</h4><small>До 240 символов на каждое поручение</small></div>' +
      '<form class="pcl-task-assignments-form"><h5>Групповые задания</h5><div class="pcl-task-grid">' + teamFields + '</div>' +
      '<details class="pcl-individual-task-details"><summary>Индивидуальные поручения (' + run.participants.length + ')</summary><div class="pcl-individual-task-list">' + individualFields + '</div></details>' +
      '<button class="btn secondary" type="submit">Сохранить задания</button><p class="pc-note">В сетевом режиме каждый курсант получает задание своей команды и только собственное индивидуальное поручение.</p></form></section>';
  }
  function renderEvents(run) {
    if (!run.events.length) return '<p class="pc-empty">События появятся после начала занятия и изменения статусов.</p>';
    return '<ol class="pcl-event-list">' + run.events.slice().reverse().map(function (event) {
      return '<li><time>' + clock(event.elapsedSeconds * 1000) + '</time><span>' + esc(event.text) +
        (event.code ? ' <small>· ' + esc(event.code) + '</small>' : '') + '</span><small>' + new Date(event.at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) + '</small></li>';
    }).join("") + '</ol>';
  }
  function report(run) {
    var present = run.participants.filter(function (p) { return p.attendance === "present" || p.attendance === "late"; }).length;
    var done = run.participants.filter(function (p) { return p.taskStatus === "done"; }).length;
    var completedStages = run.stages.filter(function (stage) { return stage.status === "done"; }).length;
    return { participants: run.participants.length, teams: teams.summarize(run.participants).length, present: present, tasksDone: done, stagesDone: completedStages, stagesTotal: run.stages.length, duration: clock(elapsed(run)), teamProgress: teamProgress(run) };
  }
  function renderRun() {
    var run = currentRun(), host = $("#pc-live-run");
    if (!run) { host.innerHTML = '<div class="pcl-empty"><strong>Пульт ещё не запущен</strong><p>Выберите занятие из журнала, при необходимости подключите шаблон происшествия и создайте сессию управления.</p></div>'; return; }
    var summary = report(run), status = runStatus(run);
    var task = esc(run.assignment || "Задание группе ещё не задано.");
    var template = run.templateId ? templates().find(function (item) { return item.id === run.templateId; }) : null;
    var templateLink = template ? '<a class="btn secondary" href="scenarios.html?customIncident=' + encodeURIComponent(run.templateId) + '">Открыть симулятор происшествия</a><button type="button" class="btn secondary" data-report="assignment">Скачать задание курсанту</button>' : "";
    host.innerHTML = '<div class="pcl-run-head"><div><span class="pp-kicker">Пульт ведущего</span><h3>' + esc(run.title) + '</h3><p>' + esc(run.groupLabel) + ' · ' + esc(run.date) + '</p></div><span class="pcl-status ' + esc(run.status) + '">' + status + '</span></div>' +
      '<div class="pcl-kpis"><article><small>Участники</small><strong>' + summary.participants + '</strong></article><article><small>Команды</small><strong>' + summary.teams + '</strong></article><article><small>Присутствуют</small><strong>' + summary.present + '</strong></article><article><small>Задание выполнено</small><strong>' + summary.tasksDone + ' / ' + summary.participants + '</strong></article><article><small>Этапы</small><strong>' + summary.stagesDone + ' / ' + summary.stagesTotal + '</strong></article></div>' +
      '<div class="pcl-timer-panel"><div><small>Время занятия</small><strong id="pc-live-clock">' + summary.duration + '</strong></div><div class="pcl-actions">' +
      (run.status === "planned" || run.status === "paused" ? '<button type="button" class="btn" data-run-action="start">' + (run.status === "paused" ? "Продолжить" : "Начать занятие") + '</button>' : '') +
      (run.status === "running" ? '<button type="button" class="btn secondary" data-run-action="pause">Пауза</button>' : '') +
      (run.status !== "completed" ? '<button type="button" class="btn ghost" data-run-action="finish">Завершить занятие</button>' : '') +
      '</div></div>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Задание группе</h4><small>Общее задание ведущего</small></div><p>' + task + '</p>' +
      '<form class="pcl-assignment-form"><label class="pc-field">Текст задания<textarea name="assignment" maxlength="240" rows="2" placeholder="Например: пройти назначенные учебные ситуации и подготовить передачу бригаде">' + esc(run.assignment || "") + '</textarea></label><button class="btn secondary" type="submit">Сохранить задание</button></form></section>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Этапы занятия</h4><small>Отмечайте ход работы по мере проведения</small></div>' + renderStages(run) + '</section>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Участники, команды и роли</h4><small>Распределение сохраняется в локальном отчёте</small></div>' + renderParticipants(run) + '<h5 class="pcl-team-summary-title">Состав команд</h5>' + renderTeamSummary(run) + '</section>' +
      renderTeamProgress(run) + renderTaskAssignments(run) +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Хронология ведущего</h4><small>' + run.events.length + ' записей</small></div><form class="pcl-event-form"><label class="pc-field">Добавить заметку ведущего<input name="event" maxlength="180" placeholder="Краткая организационная запись"></label><button class="btn secondary" type="submit">Добавить в хронологию</button></form>' + renderEvents(run) + '</section>' +
      '<section class="pcl-panel pcl-report"><div class="pcl-panel-heading"><h4>Итог занятия</h4><small>Обновляется автоматически</small></div><p>Продолжительность: <strong>' + summary.duration + '</strong>. Присутствовали: <strong>' + summary.present + ' из ' + summary.participants + '</strong>. Выполнили задание: <strong>' + summary.tasksDone + '</strong>. Завершено этапов: <strong>' + summary.stagesDone + ' из ' + summary.stagesTotal + '</strong>.</p><div class="pcl-actions"><button type="button" class="btn secondary" data-report="json">Экспорт отчёта JSON</button><button type="button" class="btn secondary" data-report="csv">Скачать таблицу CSV</button><button type="button" class="btn ghost" data-report="print">Печать / PDF</button>' + templateLink + '</div></section>';
  }
  function render() {
    if (!app || !core || !app.isEnabled()) {
      $("#pc-live-disabled").hidden = false; $("#pc-live-workspace").hidden = true;
      return;
    }
    $("#pc-live-disabled").hidden = true; $("#pc-live-workspace").hidden = false;
    renderSelectors();
    var sessionId = $("#pc-live-journal").value;
    var candidates = store.runs.filter(function (run) { return run.sessionId === sessionId; });
    if (!candidates.some(function (run) { return run.id === activeRunId; })) {
      activeRunId = candidates.length ? candidates[candidates.length - 1].id : "";
    }
    var history = $("#pc-live-history");
    history.innerHTML = candidates.length ? candidates.map(function (run) {
      return '<button type="button" class="pcl-history-item ' + (run.id === activeRunId ? "selected" : "") + '" data-open-run="' + esc(run.id) + '"><strong>' + esc(run.title) + '</strong><small>' + esc(run.date) + ' · ' + runStatus(run) + '</small></button>';
    }).join("") : '<p class="pc-empty">Для этого занятия ещё нет сессий пульта.</p>';
    renderRun();
  }
  function createRun() {
    var session = activeJournal(), selectedId = $("#pc-live-journal").value;
    if (!session || session.id !== selectedId) {
      if (!app || !app.setActive || !app.setActive(selectedId)) { say("Сначала выберите занятие в журнале преподавателя.", true); return; }
      session = activeJournal();
    }
    if (!session) { say("Нет выбранного занятия.", true); return; }
    var templateId = $("#pc-live-template").value, template = templates().find(function (item) { return item.id === templateId; });
    var run = {
      id: "live-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      sessionId: session.id, templateId: template ? template.id : "", title: template ? String(template.title || "Учебное происшествие").slice(0, 120) : session.title,
      groupLabel: session.group, date: session.date, status: "planned", createdAt: Date.now(), startedAt: 0, endedAt: 0,
      elapsedMs: 0, segmentStartedAt: 0, assignment: "", teamCount: teams.normalizeCount(2, session.students.length), teamTasks: {}, individualTasks: Object.create(null), stages: stagesDefault.map(function (stage) { return { id: stage.id, title: stage.title, status: "pending" }; }),
      participants: session.students.map(function (student) { return { code: student.code, attendance: "unmarked", taskStatus: "not_started", team: 0, role: "unassigned" }; }),
      events: []
    };
    if (!run.participants.length) { say("Добавьте участников в локальный журнал перед созданием пульта.", true); return; }
    store.runs.push(run);
    if (store.runs.length > 100) store.runs.shift();
    activeRunId = run.id;
    log(run, "Создан пульт занятия" + (template ? " · " + run.title : ""));
    if (!persist()) return;
    render(); say("Пульт создан. Отметьте присутствие, задайте группе работу и начните занятие.");
  }
  function runAction(action) {
    var run = currentRun(); if (!run) return;
    if (action === "start" && (run.status === "planned" || run.status === "paused")) {
      var firstStart = !run.startedAt, now = Date.now();
      run.status = "running"; run.segmentStartedAt = now; if (firstStart) run.startedAt = now;
      log(run, firstStart ? "Занятие начато" : "Занятие продолжено");
    } else if (action === "pause" && run.status === "running") {
      run.elapsedMs = elapsed(run); run.segmentStartedAt = 0; run.status = "paused"; log(run, "Пауза занятия");
    } else if (action === "finish" && run.status !== "completed") {
      if (run.status === "running") run.elapsedMs = elapsed(run);
      run.segmentStartedAt = 0; run.status = "completed"; run.endedAt = Date.now(); log(run, "Занятие завершено");
    }
    persist(); render(); updateClock();
  }
  function updateClock() {
    var run = currentRun(), clockNode = $("#pc-live-clock");
    if (run && clockNode) clockNode.textContent = clock(elapsed(run));
  }
  function stageAction(id, action) {
    var run = currentRun(); if (!run || run.status === "completed") return;
    var stage = run.stages.find(function (item) { return item.id === id; });
    if (!stage) return;
    if (action === "start") {
      run.stages.forEach(function (item) { if (item.status === "active") item.status = "pending"; });
      stage.status = "active"; log(run, "Начат этап: " + stage.title);
    } else if (action === "done") { stage.status = "done"; log(run, "Завершён этап: " + stage.title); }
    persist(); render();
  }
  function updateParticipant(code, field, value) {
    var run = currentRun(); if (!run || run.status === "completed") return;
    var person = run.participants.find(function (item) { return item.code === code; });
    if (!person) return;
    if (field === "team") {
      var team = Number(value);
      if (!Number.isInteger(team) || team < 0 || team > run.teamCount) return;
      person.team = team;
      if (!team) person.role = "unassigned";
      log(run, team ? "Назначена команда " + team : "Участник исключён из команды", code);
    } else if (field === "role") {
      if (!teams.isRole(value) || (!person.team && value !== "unassigned")) return;
      person.role = value;
      log(run, "Назначена роль: " + roleLabel(value), code);
    } else {
      var allowed = field === "attendance" ? ["unmarked", "present", "late", "absent"] : ["not_started", "working", "done"];
      if (allowed.indexOf(value) === -1) return;
      person[field] = value;
      var labels = field === "attendance" ? { unmarked: "не отмечено", present: "присутствует", late: "опоздал(а)", absent: "отсутствует" } :
        { not_started: "не начато", working: "в работе", done: "выполнено" };
      log(run, (field === "attendance" ? "Присутствие: " : "Статус задания: ") + labels[value], code);
    }
    persist(); if (field === "team" || field === "role") syncNetworkTeams(run); render();
  }
  function distributeTeams() {
    var run = currentRun();
    if (!run || run.status === "completed") return;
    var selector = $("#pcl-team-count");
    run.teamCount = teams.normalizeCount(selector ? selector.value : run.teamCount, run.participants.length);
    run.participants = teams.distribute(run.participants, run.teamCount);
    log(run, "Курсанты распределены по " + run.teamCount + " командам с назначением ролей");
    persist(); syncNetworkTeams(run); render(); say("Команды сформированы равномерно, роли назначены. При необходимости измените их вручную.");
  }
  function download(name, data) {
    var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }));
    var link = document.createElement("a"); link.href = url; link.download = name; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function exportCsvReport() {
    var run = currentRun(); if (!run) return;
    var exporter = window.PP_CLASSROOM_EXPORT;
    if (!exporter || typeof exporter.buildCsv !== "function") { say("Модуль экспорта CSV не загрузился.", true); return; }
    var summary = report(run);
    var headers = ["Дата", "Группа", "Занятие", "Код участника", "Команда", "Учебная роль", "Присутствие", "Статус задания", "Задание команды", "Индивидуальное поручение", "Участников в команде", "Присутствуют в команде", "Отмечено выполнено", "Посещаемость команды, %", "Отметки выполнения команды, %"];
    var attendanceLabels = { unmarked: "Не отмечено", present: "Присутствует", late: "Опоздал(а)", absent: "Отсутствует" };
    var taskLabels = { not_started: "Не начато", working: "В работе", done: "Выполнено" };
    var rows = run.participants.map(function (person) {
      var team = Number(person.team) || 0;
      var progress = team ? summary.teamProgress.find(function (item) { return item.number === team; }) : null;
      return [run.date, run.groupLabel, run.title, person.code, team ? "Команда " + team : "Без команды",
        roleLabel(person.role), attendanceLabels[person.attendance] || "Не отмечено",
        taskLabels[person.taskStatus] || "Не начато",
        team && run.teamTasks ? run.teamTasks[String(team)] || "" : "",
        run.individualTasks ? run.individualTasks[person.code] || "" : "",
        progress ? progress.total : 0, progress ? progress.present : 0, progress ? progress.done : 0,
        progress ? progress.attendancePercent : 0, progress ? progress.taskPercent : 0];
    });
    var csv = exporter.buildCsv(headers, rows);
    var url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    var link = document.createElement("a"); link.href = url; link.download = "otchet-zanyatiya-" + run.date + ".csv"; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    say("Таблица занятия экспортирована в CSV. В файле используются только условные коды участников.");
  }
  function exportReport() {
    var run = currentRun(); if (!run) return;
    var summary = report(run);
    download("otchet-zanyatiya-" + run.date + ".json", {
      kind: "pp-live-classroom-report", version: 1, exportedAt: Date.now(),
      session: { date: run.date, group: run.groupLabel, title: run.title },
      summary: summary, assignment: run.assignment,
      teamTasks: run.teamTasks || {}, individualTasks: run.individualTasks || {}, teamProgress: summary.teamProgress,
      stages: run.stages, participants: run.participants, timeline: run.events
    });
    say("Отчёт занятия экспортирован в JSON.");
  }
  function exportAssignment() {
    var run = currentRun(), template = run && run.templateId ? templates().find(function (item) { return item.id === run.templateId; }) : null;
    if (!run || !template || !Array.isArray(template.casualties)) { say("Для выдачи задания выберите сохранённый шаблон с происшествием.", true); return; }
    var ids = template.casualties.map(function (item) { return String(item && item.scenarioId || ""); })
      .filter(function (id) { return /^[a-z0-9_-]{1,48}$/i.test(id); });
    ids = ids.filter(function (id, index) { return ids.indexOf(id) === index; });
    if (ids.length < 2 || ids.length > 5) { say("В шаблоне должно быть от двух до пяти уникальных ситуаций из банка.", true); return; }
    var payload = {
      kind: "pp-learner-assignment", version: 1, assignmentId: run.id,
      title: String(template.title || run.title || "Учебное задание").trim().slice(0, 120),
      briefing: String(template.briefing || "").slice(0, 600),
      scenarioIds: ids, mode: "practice", createdAt: Date.now()
    };
    download("zadanie-kursantu-" + run.date + ".json", payload);
    say("Файл задания подготовлен. Передайте его курсантам вместе с их условными кодами.");
  }
  function printReport() {
    var run = currentRun(); if (!run) return;
    var summary = report(run), area = $("#pc-live-print");
    area.innerHTML = '<h1>Отчёт о проведении учебного занятия</h1><p>' + esc(run.date) + ' · ' + esc(run.groupLabel) + ' · ' + esc(run.title) + '</p><p>Продолжительность: ' + summary.duration + ' · присутствовали: ' + summary.present + '/' + summary.participants + ' · выполнено заданий: ' + summary.tasksDone + ' · этапы: ' + summary.stagesDone + '/' + summary.stagesTotal + '</p>' +
      '<h2>Задание группе</h2><p>' + esc(run.assignment || "Не задано") + '</p><h2>Этапы</h2><ol>' + run.stages.map(function (stage) { return '<li>' + esc(stage.title) + ' — ' + (stage.status === "done" ? "завершён" : stage.status === "active" ? "в работе" : "не начат") + '</li>'; }).join("") + '</ol>' +
      '<h2>Сводка по командам</h2><table><thead><tr><th>Команда</th><th>Участники</th><th>Присутствуют</th><th>Отмечено выполнено</th><th>В работе</th><th>Посещаемость</th><th>Отметки выполнения</th></tr></thead><tbody>' + summary.teamProgress.map(function (item) { return '<tr><td>' + item.number + '</td><td>' + item.total + '</td><td>' + item.present + '</td><td>' + item.done + '</td><td>' + item.working + '</td><td>' + item.attendancePercent + '%</td><td>' + item.taskPercent + '%</td></tr>'; }).join("") + '</tbody></table><p>Сводка отражает только организационные отметки преподавателя, а не оценку правильности или безопасности медицинских действий.</p>' +
      '<h2>Задания команд</h2><ul>' + teams.summarize(run.participants).map(function (group) { return '<li>Команда ' + group.number + ': ' + esc(run.teamTasks && run.teamTasks[String(group.number)] || "Не задано") + '</li>'; }).join("") + '</ul><h2>Индивидуальные поручения</h2><ul>' + run.participants.map(function (person) { return '<li>' + esc(person.code) + ': ' + esc(run.individualTasks && run.individualTasks[person.code] || "Не задано") + '</li>'; }).join("") + '</ul>' +
      '<h2>Участники и команды</h2><table><thead><tr><th>Код</th><th>Команда</th><th>Роль</th><th>Присутствие</th><th>Задание</th></tr></thead><tbody>' + run.participants.map(function (person) {
        return '<tr><td>' + esc(person.code) + '</td><td>' + (person.team ? "Команда " + person.team : "Без команды") + '</td><td>' + esc(roleLabel(person.role)) + '</td><td>' + ({ unmarked: "Не отмечено", present: "Присутствует", late: "Опоздал(а)", absent: "Отсутствует" }[person.attendance] || "Не отмечено") + '</td><td>' + ({ not_started: "Не начато", working: "В работе", done: "Выполнено" }[person.taskStatus] || "Не начато") + '</td></tr>';
      }).join("") + '</tbody></table><h2>Хронология</h2><ol>' + run.events.map(function (event) { return '<li>' + clock(event.elapsedSeconds * 1000) + ' — ' + esc(event.text) + (event.code ? " · " + esc(event.code) : "") + '</li>'; }).join("") + '</ol><p class="pcl-print-note">Учебный организационный отчёт. Не является медицинской аттестацией, протоколом реального происшествия или подтверждением профессиональной компетентности.</p>';
    document.body.classList.add("print-live-classroom"); window.print();
  }
  var HOST_ROOM_KEY = "pp-classroom-host-room-v1";
  var NETWORK_IMPORT_KEY = "pp-classroom-network-imported-v1";
  function networkStatus(message, error) {
    var node = document.getElementById("pcl-network-status");
    if (node) { node.textContent = message; node.setAttribute("data-state", error ? "error" : "ok"); }
  }
  function networkTeamAssignments(run) {
    return { version: 1, members: run.participants.map(function (person) {
      var team = Number(person.team) || 0;
      return { studentCode: person.code, team: team, role: team && teams.isRole(person.role) ? person.role : "unassigned" };
    }) };
  }
  function syncNetworkTeams(run) {
    if (!run || !networkRoom || networkRoom.runId !== run.id || !networkConnection) return;
    networkConnection.send({ type: "team-assignments", teams: networkTeamAssignments(run) });
  }
  function networkTaskAssignments(run) {
    var teamTasks = Object.keys(run.teamTasks || {}).map(function (key) {
      return { team: Number(key), text: String(run.teamTasks[key] || "").trim().slice(0, 240) };
    }).filter(function (item) { return Number.isInteger(item.team) && item.team >= 1 && item.team <= 6 && item.text; });
    var individualTasks = run.participants.map(function (person) {
      var text = run.individualTasks && run.individualTasks[person.code];
      return typeof text === "string" && text.trim() ? { studentCode: person.code, text: text.trim().slice(0, 240) } : null;
    }).filter(Boolean);
    return { version: 1, teamTasks: teamTasks, individualTasks: individualTasks };
  }
  function syncNetworkTasks(run) {
    if (!run || !networkRoom || networkRoom.runId !== run.id || !networkConnection) return;
    networkConnection.send({ type: "task-assignments", tasks: networkTaskAssignments(run) });
  }
  function networkAssignment(run) {
    var template = run && run.templateId ? templates().find(function (item) { return item.id === run.templateId; }) : null;
    if (!run || !template || !Array.isArray(template.casualties)) throw new Error("Для сетевого задания выберите сохранённый шаблон комплексного происшествия.");
    var ids = template.casualties.map(function (item) { return String(item && item.scenarioId || ""); })
      .filter(function (id) { return /^[a-z0-9_-]{1,48}$/i.test(id); });
    ids = ids.filter(function (id, index) { return ids.indexOf(id) === index; });
    if (ids.length < 2 || ids.length > 5) throw new Error("В шаблоне должно быть от двух до пяти уникальных ситуаций.");
    return { kind: "pp-learner-assignment", version: 1, assignmentId: run.id,
      title: String(template.title || run.title || "Учебное задание").trim().slice(0, 120),
      briefing: String(template.briefing || "").slice(0, 600), scenarioIds: ids, mode: "practice", createdAt: Date.now() };
  }
  function networkPersonLabel(code) {
    var run = networkRoom && store.runs.find(function (item) { return item.id === networkRoom.runId; });
    var person = run && run.participants.find(function (item) { return item.code === code; });
    if (!person || !person.team) return code;
    return code + " · Команда " + person.team + " · " + roleLabel(person.role);
  }
  function networkTeamResultSummary() {
    var run = networkRoom && store.runs.find(function (item) { return item.id === networkRoom.runId; });
    if (!run) return [];
    var groups = teams.summarize(run.participants).map(function (group) {
      return { number: group.number, label: "Команда " + group.number, codes: group.members.map(function (person) { return person.code; }) };
    });
    var unassigned = run.participants.filter(function (person) { return !person.team; }).map(function (person) { return person.code; });
    if (unassigned.length) groups.push({ number: 0, label: "Без команды", codes: unassigned });
    return groups.map(function (group) {
      var submitted = networkResults.filter(function (item) { return group.codes.indexOf(item.studentCode) !== -1; });
      var scenarios = 0, correct = 0, total = 0;
      submitted.forEach(function (item) {
        var rows = item.result && Array.isArray(item.result.results) ? item.result.results : [];
        scenarios += rows.length;
        rows.forEach(function (row) {
          if (Number.isFinite(row.correct) && row.correct >= 0) correct += row.correct;
          if (Number.isFinite(row.total) && row.total >= 0) total += row.total;
        });
      });
      return { number: group.number, label: group.label, members: group.codes.length, submitted: submitted.length,
        scenarios: scenarios, correct: correct, total: total };
    });
  }
  function renderNetworkTeamResults() {
    var rows = networkTeamResultSummary();
    if (!rows.length) return "";
    return '<section class="pcl-network-team-results"><div class="pcl-panel-heading"><h4>Отчёты по командам</h4><small>Данные из присланных курсантами отчётов</small></div><div class="pcl-network-team-grid">' +
      rows.map(function (item) {
        return '<article><strong>' + esc(item.label) + '</strong><span>Отчёты: ' + item.submitted + ' / ' + item.members + '</span><span>Завершено ситуаций: ' + item.scenarios + '</span><span>Правильных решений в отчётах: ' + item.correct + ' / ' + item.total + '</span></article>';
      }).join("") + '</div><p class="pc-note">Это сведения из отправленных учебных отчётов. Они не являются независимой проверкой действий, медицинской оценкой или подтверждением компетентности.</p></section>';
  }
  function renderNetworkRoom() {
    var box = document.getElementById("pcl-network-room");
    if (!box) return;
    if (!networkRoom) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    var join = new URL("learner.html", window.location.href);
    join.searchParams.set("room", networkRoom.roomCode);
    join.searchParams.set("server", networkRoom.apiBase);
    var participants = networkRoom.participants || [];
    var resultCodes = networkResults.map(function (item) { return item.studentCode; });
    box.innerHTML = '<div class="pcl-network-code"><span>Код комнаты</span><strong>' + esc(networkRoom.roomCode) + '</strong><small>Действует до ' + esc(new Date(networkRoom.expiresAt).toLocaleTimeString()) + '</small></div>' +
      '<p><a class="btn secondary" href="' + esc(join.toString()) + '" target="_blank" rel="noopener">Открыть ссылку для курсантов</a> <button type="button" class="btn ghost pc-danger" data-network-close>Закрыть комнату</button></p>' +
      '<div class="pcl-network-columns"><div><h4>Подключение участников</h4><ul>' + (participants.length ? participants.map(function (person) {
        return '<li><span>' + esc(networkPersonLabel(person.code)) + '</span><b>' + (person.online ? "В сети" : "Не подключён") + '</b></li>';
      }).join("") : '<li>Ожидание подключений…</li>') + '</ul></div><div><h4>Полученные отчёты</h4><ul>' +
      (resultCodes.length ? networkResults.map(function (item) { return '<li><span>' + esc(networkPersonLabel(item.studentCode)) + '</span><b>Получен</b></li>'; }).join("") : '<li>Пока нет отчётов</li>') +
      '</ul></div></div>' + renderNetworkTeamResults() + '<p class="pc-note">Секрет преподавателя хранится только в этой вкладке. Не пересылайте его участникам.</p>';
  }
  function importNetworkResult(message) {
    if (!networkRoom || !app || !app.isEnabled()) { networkStatus("Отчёт получен, но локальный журнал выключен.", true); return; }
    var run = store.runs.find(function (item) { return item.id === networkRoom.runId; });
    var session = run && app.getState().sessions.find(function (item) { return item.id === run.sessionId; });
    if (!session || !session.students.some(function (item) { return item.code === message.studentCode; })) {
      networkStatus("Отчёт получен, но код участника не найден в выбранном занятии.", true); return;
    }
    var dedupeKey = networkRoom.roomCode + "|" + message.studentCode + "|" + message.result.completedAt;
    var imported = [];
    try { imported = JSON.parse(localStorage.getItem(NETWORK_IMPORT_KEY) || "[]"); } catch (error) {}
    if (imported.indexOf(dedupeKey) !== -1) return;
    try {
      app.setActive(run.sessionId);
      var stage = document.getElementById("pc-scenario-stage"), input = document.getElementById("pc-scenario-file");
      if (!input || typeof DataTransfer === "undefined" || typeof File === "undefined") throw new Error("Браузер не поддерживает автоматический импорт отчёта.");
      if (stage) stage.value = "practice";
      var transfer = new DataTransfer();
      transfer.items.add(new File([JSON.stringify(message.result)], "network-result-" + message.studentCode + ".json", { type: "application/json" }));
      input.files = transfer.files;
      imported.push(dedupeKey); if (imported.length > 300) imported = imported.slice(-300);
      localStorage.setItem(NETWORK_IMPORT_KEY, JSON.stringify(imported));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      networkStatus("Отчёт " + message.studentCode + " принят и передан в журнал.");
    } catch (error) { networkStatus(error.message || "Не удалось передать отчёт в журнал.", true); }
  }
  function handleNetworkMessage(message) {
    if (message.type === "participants") {
      var current = networkRoom && networkRoom.participants || [];
      networkOnline = message.participants || [];
      if (networkRoom) networkRoom.participants = current.map(function (person) {
        return { code: person.code, online: networkOnline.indexOf(person.code) !== -1 };
      });
      renderNetworkRoom();
    }
    if (message.type === "participant" && networkRoom) {
      networkRoom.participants = networkRoom.participants || [];
      var person = networkRoom.participants.find(function (item) { return item.code === message.code; });
      if (person) person.online = !!message.online;
      renderNetworkRoom();
    }
    if (message.type === "result") {
      networkResults = networkResults.filter(function (item) { return item.studentCode !== message.studentCode; });
      networkResults.push(message); renderNetworkRoom(); importNetworkResult(message);
    }
    if (message.type === "results") {
      networkResults = message.results || []; renderNetworkRoom();
      networkResults.forEach(function (item) { importNetworkResult(item); });
    }
    if (message.type === "team-assignments-saved") networkStatus("Состав команд и роли сохранены в сетевой комнате; участники получат назначения при подключении.");
    if (message.type === "task-assignments-saved") networkStatus("Командные и индивидуальные задания сохранены в сетевой комнате.");
    if (message.type === "error") networkStatus(message.message || "Ошибка сетевой комнаты.", true);
    if (message.type === "room-closed") {
      if (networkConnection) networkConnection.close();
      networkConnection = null; networkRoom = null; networkResults = [];
      try { sessionStorage.removeItem(HOST_ROOM_KEY); } catch (error) {}
      renderNetworkRoom(); networkStatus("Сетевая комната закрыта.");
    }
  }
  function connectHostRoom(room) {
    if (!window.PP_CLASSROOM_NETWORK) { networkStatus("Модуль сетевого подключения не загружен.", true); return; }
    if (networkConnection) networkConnection.close();
    networkRoom = room;
    var run = store.runs.find(function (item) { return item.id === room.runId; });
    if (run) networkRoom.participants = run.participants.map(function (person) { return { code: person.code, online: false }; });
    networkResults = [];
    renderNetworkRoom();
    networkConnection = window.PP_CLASSROOM_NETWORK.connect(room, { role: "host", token: room.hostToken }, {
      onStatus: networkStatus,
      onAuthenticated: function () { networkConnection.send({ type: "refresh" }); syncNetworkTeams(run); syncNetworkTasks(run); },
      onMessage: handleNetworkMessage
    });
  }
  function closeNetworkRoom() {
    if (!networkRoom) return;
    if (networkConnection && networkConnection.isConnected()) {
      networkConnection.send({ type: "close" });
      networkStatus("Отправлен запрос на закрытие комнаты…");
      return;
    }
    if (networkConnection) networkConnection.close();
    networkConnection = null; networkRoom = null; networkResults = [];
    try { sessionStorage.removeItem(HOST_ROOM_KEY); } catch (error) {}
    renderNetworkRoom(); networkStatus("Локальная связь закрыта. Серверная комната завершится по таймеру.");
  }
  async function createNetworkRoom() {
    var apiField = document.getElementById("pcl-network-api"), button = document.getElementById("pcl-network-create");
    var run = currentRun();
    if (!run) { networkStatus("Сначала создайте или выберите пульт занятия.", true); return; }
    if (!window.PP_CLASSROOM_NETWORK) { networkStatus("Модуль сетевого подключения не загружен.", true); return; }
    button.disabled = true;
    try {
      var apiBase = window.PP_CLASSROOM_NETWORK.normalizeApiBase(apiField.value);
      localStorage.setItem("pp-classroom-api-url-v1", apiBase);
      var assignment = networkAssignment(run);
      var participants = run.participants.map(function (person) { return person.code; });
      var room = await window.PP_CLASSROOM_NETWORK.createRoom(apiBase, { title: run.title, participants: participants, assignment: assignment, teams: networkTeamAssignments(run), tasks: networkTaskAssignments(run) });
      room.runId = run.id; room.participants = run.participants.map(function (person) { return { code: person.code, online: false }; });
      sessionStorage.setItem(HOST_ROOM_KEY, JSON.stringify(room));
      connectHostRoom(room);
      networkStatus("Комната создана. Передайте курсантам код и ссылку для подключения.");
    } catch (error) { networkStatus(error.message || "Не удалось создать комнату.", true); }
    finally { button.disabled = false; }
  }
  root.addEventListener("click", function (event) {
    var button = event.target.closest("button"); if (!button) return;
    if (button.hasAttribute("data-create-run")) createRun();
    if (button.id === "pcl-network-create") createNetworkRoom();
    if (button.hasAttribute("data-network-close")) closeNetworkRoom();
    if (button.hasAttribute("data-team-distribute")) distributeTeams();
    if (button.hasAttribute("data-run-action")) runAction(button.getAttribute("data-run-action"));
    if (button.hasAttribute("data-stage")) stageAction(button.getAttribute("data-stage"), button.getAttribute("data-stage-action"));
    if (button.hasAttribute("data-open-run")) { activeRunId = button.getAttribute("data-open-run"); render(); }
    if (button.getAttribute("data-report") === "json") exportReport();
    if (button.getAttribute("data-report") === "csv") exportCsvReport();
    if (button.getAttribute("data-report") === "print") printReport();
    if (button.getAttribute("data-report") === "assignment") exportAssignment();
  });
  root.addEventListener("change", function (event) {
    var target = event.target;
    if (target.id === "pc-live-journal") { if (app && app.setActive && target.value) app.setActive(target.value); activeRunId = ""; render(); }
    if (target.id === "pcl-team-count") {
      var run = currentRun();
      if (run && run.status !== "completed") {
        run.teamCount = teams.normalizeCount(target.value, run.participants.length);
        run.participants.forEach(function (person) { if (Number(person.team) > run.teamCount) { person.team = 0; person.role = "unassigned"; } });
        log(run, "Изменено число команд: " + run.teamCount);
        persist(); syncNetworkTeams(run); render(); say("Число команд обновлено. Проверьте распределение участников.");
      }
    }
    if (target.hasAttribute("data-person")) updateParticipant(target.getAttribute("data-person"), target.getAttribute("data-person-field"), target.value);
  });
  root.addEventListener("submit", function (event) {
    var form = event.target;
    if (form.matches(".pcl-assignment-form")) {
      event.preventDefault(); var run = currentRun(); if (!run || run.status === "completed") return;
      var field = form.querySelector('[name="assignment"]'); run.assignment = String(field.value || "").trim().slice(0, 240);
      log(run, "Обновлено задание группе"); persist(); render(); say("Задание группы сохранено.");
    }
    if (form.matches(".pcl-task-assignments-form")) {
      event.preventDefault();
      var taskRun = currentRun(); if (!taskRun || taskRun.status === "completed") return;
      var teamTasks = {};
      form.querySelectorAll("[data-team-task]").forEach(function (field) {
        var value = String(field.value || "").trim().slice(0, 240);
        if (value) teamTasks[String(field.getAttribute("data-team-task"))] = value;
      });
      var individualTasks = Object.create(null);
      form.querySelectorAll("[data-person-task]").forEach(function (field) {
        var value = String(field.value || "").trim().slice(0, 240);
        if (value) individualTasks[field.getAttribute("data-person-task")] = value;
      });
      taskRun.teamTasks = teamTasks; taskRun.individualTasks = individualTasks;
      log(taskRun, "Обновлены задания команд и индивидуальные поручения");
      persist(); syncNetworkTasks(taskRun); render(); say("Задания команд и индивидуальные поручения сохранены.");
    }
    if (form.matches(".pcl-event-form")) {
      event.preventDefault(); var active = currentRun(), input = form.querySelector('[name="event"]');
      if (!active || active.status === "completed" || !String(input.value || "").trim()) return;
      log(active, String(input.value).trim()); persist(); render(); say("Запись добавлена в хронологию.");
    }
  });
  var journalRoot = document.getElementById("pp-classroom");
  if (journalRoot) {
    journalRoot.addEventListener("change", function (event) {
      if (event.target.id === "pc-consent" && app && !app.isEnabled()) {
        store = { version: 1, runs: [] }; activeRunId = "";
        if (networkRoom) closeNetworkRoom();
        if (networkConnection) networkConnection.close(); networkConnection = null; networkRoom = null;
        try { sessionStorage.removeItem(HOST_ROOM_KEY); } catch (error) {}
        renderNetworkRoom();
        try { localStorage.removeItem(KEY); } catch (error) {}
        say("Локальный журнал отключён: данные пульта также удалены с этого устройства.");
      }
      if (event.target.id === "pc-session") $("#pc-live-journal").value = event.target.value;
      if (event.target.id === "pc-session" || event.target.id === "pc-consent") render();
    });
    journalRoot.addEventListener("submit", render);
    journalRoot.addEventListener("click", function (event) {
      var deleteAll = event.target.closest("#pc-delete-all");
      var deleteSession = event.target.closest("#pc-delete-session");
      var removedSessionId = deleteSession && activeJournal() ? activeJournal().id : "";
      if (deleteAll) {
        if (networkRoom) closeNetworkRoom();
        store = { version: 1, runs: [] }; activeRunId = "";
        try { localStorage.removeItem(KEY); } catch (error) {}
      } else if (removedSessionId) {
        if (networkRoom && store.runs.some(function (run) { return run.id === networkRoom.runId && run.sessionId === removedSessionId; })) closeNetworkRoom();
        window.setTimeout(function () {
          store.runs = store.runs.filter(function (run) { return run.sessionId !== removedSessionId; });
          if (currentRun() && currentRun().sessionId === removedSessionId) activeRunId = "";
          persist(); render();
        }, 0);
      }
      if (event.target.closest("#pc-delete-session, #pc-delete-all, #pc-roster [data-remove], #pc-demo-load, #pc-demo-clear")) window.setTimeout(render, 0);
    }, true);
  }
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-live-classroom"); });
  try {
    if (app && app.isEnabled()) { if (localStorage.getItem(KEY)) store = readStore(); }
    else localStorage.removeItem(KEY);
  } catch (error) { say("Браузер запретил доступ к локальному хранилищу пульта.", true); }
  render();
  try {
    var apiField = document.getElementById("pcl-network-api");
    if (apiField) apiField.value = localStorage.getItem("pp-classroom-api-url-v1") || "";
    var savedRoom = JSON.parse(sessionStorage.getItem(HOST_ROOM_KEY) || "null");
    if (savedRoom && savedRoom.runId && store.runs.some(function (run) { return run.id === savedRoom.runId; })) connectHostRoom(savedRoom);
  } catch (error) {}
  timerHandle = window.setInterval(updateClock, 1000);
  window.addEventListener("pagehide", function () { if (timerHandle) window.clearInterval(timerHandle); if (networkConnection) networkConnection.close(); });
})();