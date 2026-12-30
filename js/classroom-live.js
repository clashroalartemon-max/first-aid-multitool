/* Instructor live-control board: local journal and lesson controls. */
(function () {
  "use strict";
  var root = document.getElementById("pc-live-control");
  if (!root) return;
  var app = window.PP_CLASSROOM_APP, core = window.PP_CLASSROOM_CORE, teams = window.PP_CLASSROOM_TEAMS;
  var KEY = "pp-live-classroom-v1", TEMPLATE_KEY = "pp-teacher-incidents-v1";
  var templateReadBlocked=false;
  var templateReadNotices={
    ru:"Не удалось проверить сохранённые шаблоны. Они не используются. Восстановите комплект в конструкторе или явно выберите «Без шаблона происшествия».",
    en:"Stored templates could not be verified and are not used. Recover them in the builder or explicitly choose No incident template.",
    zh:"无法核验已保存的模板，因此不使用这些模板。请在构建器中恢复，或明确选择不使用事件模板。"
  },templateStaleNotices={
    ru:"Выбранный шаблон больше недоступен. Выберите другой или явно выберите «Без шаблона происшествия».",
    en:"The selected template is no longer available. Choose another or explicitly choose No incident template.",
    zh:"所选模板已不可用。请选择其他模板，或明确选择不使用事件模板。"
  },templateRefusedNotices={
    ru:"Пульт не создан: выбранный шаблон не удалось подтвердить. Выберите доступный шаблон или явно продолжите без него.",
    en:"Control board not created: the selected template could not be verified. Choose an available template or explicitly continue without one.",
    zh:"未创建管理台：无法核验所选模板。请选择可用模板，或明确选择不使用模板。"
  },templateUnavailableLabels={ru:"Выбранный шаблон недоступен",en:"Selected template unavailable",zh:"所选模板不可用"};
  var store = { version: 1, runs: [] }, activeRunId = "";
  var pultObservedRaw=null,pultObservedState=JSON.stringify(store),pultUnconfirmed=false;
  var storeReadBlocked = false, journalWasEnabled = !!(app && app.isEnabled());
  var timerHandle = 0;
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
    if (app && app.showNotice && (node.getBoundingClientRect().top < 80 || node.getBoundingClientRect().top > innerHeight)) app.showNotice(message, error);
    if (node) { node.textContent = message; node.setAttribute("data-state", error ? "error" : "ok"); }
  }
  function showRecovery(raw) {
    var button = $("#pc-live-recover");
    if (raw === null) { if (button) button.remove(); return; }
    if (!button) {
      button = document.createElement("button");
      button.id = "pc-live-recover";
      button.type = "button";
      button.className = "btn secondary";
      button.textContent = "Скачать исходные данные пульта для восстановления";
      $("#pc-live-status").insertAdjacentElement("afterend", button);
    }
    button.onclick = function () {
      if (app && app.isEnabled()) downloadBlob("pult-recovery.txt", new Blob([raw], { type: "text/plain;charset=utf-8" }));
    };
  }
  function readStore() {
    var raw = null;
    storeReadBlocked = false;
    pultUnconfirmed = false;
    showRecovery(null);
    try {
      raw = localStorage.getItem(KEY);
      if (raw === null) { var empty={version:1,runs:[]};pultObservedRaw=null;pultObservedState=JSON.stringify(empty);return empty; }
      var parsed = core.parseStoredJson(raw);
      if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.runs) || parsed.runs.length > 100) throw new Error("format");
      if (!parsed.runs.every(function (run) {
        return run && typeof run.id === "string" && typeof run.sessionId === "string" &&
          Array.isArray(run.participants) && Array.isArray(run.stages) && Array.isArray(run.events);
      })) throw new Error("run format");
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
      pultObservedRaw=raw;pultObservedState=JSON.stringify(parsed);
      return parsed;
    } catch (error) {
      storeReadBlocked = true;
      showRecovery(raw);
      say(raw === null
        ? "Браузер запретил чтение данных пульта. Создание пульта заблокировано."
        : "Не удалось прочитать данные пульта. Создание заблокировано, исходные данные не изменены. Скачайте их для восстановления.", true);
      return { version: 1, runs: [] };
    }
  }
  function journalTemporary() {
    return !!(app && app.isTemporary && app.isTemporary());
  }
  function journalReadBlocked() {
    return !!(app && app.isReadBlocked && app.isReadBlocked());
  }
  function journalPaused() {
    return journalReadBlocked() || journalTemporary();
  }
  function userActionAllowed() {
    // Check durable journal access before a board action mutates its own state.
    // Rendering, timers and draft keystrokes use the existing cached pause only.
    if (!journalPaused() && (!app || !app.canEdit || app.canEdit(true))) return true;
    render();
    return false;
  }
  var readBlockedNotices = {
    ru: "Пульт заблокирован: журнал недоступен для чтения. Сохранённые данные пульта не изменены. Проверьте сообщение в журнале.",
    en: "The control board is locked because the journal cannot be read. Saved control board data has not changed. Check the message in the journal.",
    zh: "无法读取日志，管理台已锁定。已保存的管理台数据未更改。请查看日志中的提示。"
  };
  var temporaryNotices = {
    ru: "Пульт приостановлен: изменения журнала не сохранены. Скачайте резервную копию журнала. Сохранённые данные пульта не изменены.",
    en: "The control board is paused because journal changes were not saved. Download a journal backup. The saved control board data has not changed.",
    zh: "管理台已暂停，因为日志更改尚未保存。请下载日志备份。已保存的管理台数据未更改。"
  };
  var assignmentLimitNotices = {
    issuedTasks: {
      ru: "Общая инструкция уже закреплена. Сократите поручение команды или личное поручение минимум на %d знаков. Лимит личного файла — 600 знаков.",
      en: "The shared instructions are already locked. Shorten the team task or the individual task by at least %d characters. The personal file is limited to 600 characters.",
      zh: "通用说明已锁定。请将团队任务或个人任务至少缩短 %d 个字符。个人任务文件最多允许 600 个字符。"
    },
    issuedShared: {
      ru: "Общая инструкция уже закреплена. Чтобы выдать это личное задание с ролью, создайте новый пульт и сократите общую инструкцию. Лимит личного файла — 600 знаков.",
      en: "The shared instructions are already locked. To issue this personal assignment with a role, create a new control board and shorten the shared instructions. The personal file is limited to 600 characters.",
      zh: "通用说明已锁定。要发放这份含角色的个人任务，请新建管理台并缩短通用说明。个人任务文件最多允许 600 个字符。"
    },
    draftShared: {
      ru: "До первого скачивания сократите общую инструкцию минимум на %d знаков. С учётом текущих команд и ролей личная инструкция ограничена 600 знаками.",
      en: "Before the first download, shorten the shared instructions by at least %d characters. With the current teams and roles, the personal instructions are limited to 600 characters.",
      zh: "首次下载前，请将通用说明至少缩短 %d 个字符。计入当前团队和角色信息后，个人说明最多允许 600 个字符。"
    },
    draftTasks: {
      ru: "До первого скачивания сократите общую инструкцию или поручения минимум на %d знаков. Лимит личного файла — 600 знаков.",
      en: "Before the first download, shorten the shared instructions or the tasks by at least %d characters. The personal file is limited to 600 characters.",
      zh: "首次下载前，请将通用说明或任务内容至少缩短 %d 个字符。个人任务文件最多允许 600 个字符。"
    }
  };
  function localizedNotice(notices) {
    var lang = window.PP && typeof window.PP.getLang === "function" ? window.PP.getLang() : document.documentElement.lang;
    return notices[lang] || notices.ru;
  }
  function persist() {
    if (storeReadBlocked || journalPaused()) return false;
    pultUnconfirmed=true;
    var uncertain={
      ru:"Сохранение пульта не подтверждено. Текущие изменения могут быть только в этой вкладке. Экспортируйте отчёт перед выходом.",
      en:"Control board save not confirmed. Current changes may exist only in this tab. Export the report before leaving.",
      zh:"管理台保存未确认。当前修改可能仅在此标签页中。离开前请导出报告。"
    },stale={
      ru:"Сохранённые данные пульта отличаются от последней подтверждённой копии. Запись отменена. Экспортируйте текущий отчёт перед обновлением страницы.",
      en:"Stored board data differs from the last confirmed copy. Write cancelled. Export the current report before refreshing the page.",
      zh:"已保存的管理台数据与上次确认的副本不同。已取消写入。刷新页面前请导出当前报告。"
    };
    try {
      // Synchronous preflight and readback protect known-stale/uncertain
      // snapshots. They are not an atomic transaction between tabs.
      var raw=JSON.stringify(store);
      if(localStorage.getItem(KEY)!==pultObservedRaw){say(localizedNotice(stale),true);return false;}
      localStorage.setItem(KEY,raw);
      if(localStorage.getItem(KEY)!==raw){say(localizedNotice(uncertain),true);return false;}
      pultObservedRaw=raw;pultObservedState=raw;pultUnconfirmed=false;
      var status=$("#pc-live-status");
      if(Object.values(uncertain).includes(status.textContent)||Object.values(stale).includes(status.textContent)){
        status.textContent="";status.removeAttribute("data-state");
      }
      return true;
    } catch (error) { say(localizedNotice(uncertain),true); return false; }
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
    if (run.events.length >= 200) { run.historyLimitReached = true; return false; }
    run.events.push({ at: Date.now(), elapsedSeconds: Math.floor(elapsed(run) / 1000), text: String(text).slice(0, 180), code: code || "" });
    return true;
  }
  function templates() {
    templateReadBlocked=false;
    try {
      var raw=localStorage.getItem(TEMPLATE_KEY);
      if(raw===null)return [];
      // Do not consume an ambiguous persisted template that its own builder
      // rejects. Keep the original raw bytes for recovery in that builder.
      var parsed=core.parseStoredJson(raw);
      if(!parsed||parsed.version!==1||!Array.isArray(parsed.templates))throw new Error("template format");
      return parsed.templates.filter(function(item){return item&&typeof item.id==="string"&&Array.isArray(item.casualties);});
    } catch(error) {templateReadBlocked=true;return [];}
  }
  function showTemplateNotice(stale) {
    var select=$("#pc-live-template"),hint=$("#pc-live-template-notice"),message=templateReadBlocked?localizedNotice(templateReadNotices):stale?localizedNotice(templateStaleNotices):"";
    if(!hint&&message){
      hint=document.createElement("span");hint.id="pc-live-template-notice";hint.className="pp-hint";hint.setAttribute("role","status");hint.setAttribute("aria-live","polite");select.insertAdjacentElement("afterend",hint);
      var described=select.getAttribute("aria-describedby");select.setAttribute("aria-describedby",(described?described+" ":"")+hint.id);
    }
    if(hint){hint.hidden=!message;if(hint.textContent!==message)hint.textContent=message;}
  }
  function renderSelectors() {
    if (journalPaused()) return;
    var journal = activeJournal(), sessionSelect = $("#pc-live-journal"), templateSelect = $("#pc-live-template");
    var previous = journal ? journal.id : "";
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
    var stale=!!templatePrevious&&!list.some(function(item){return item.id===templatePrevious;});
    if(stale){
      // Preserve the unavailable explicit selection until the teacher changes
      // it; a background selector refresh must not silently choose no template.
      var unavailable=document.createElement("option");unavailable.value=templatePrevious;unavailable.textContent=localizedNotice(templateUnavailableLabels);unavailable.disabled=true;templateSelect.appendChild(unavailable);
    }
    if(templatePrevious)templateSelect.value=templatePrevious;
    showTemplateNotice(stale);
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
          (person.assignmentReportId ? "Отчёт получен · задание выполнено" : task === "done" ? "Отмечено выполненным" : task === "working" ? "В работе" : "Не начато") + '</small></div>' +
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
      '<button class="btn secondary" type="submit">Сохранить задания</button><p class="pc-note">Сохраните поручения и выберите код в блоке «Задание курсанту». В персональный файл попадут только роль и поручения выбранного курсанта вместе с общим заданием.</p></form></section>';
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
    var reportsReceived = run.participants.filter(function (p) { return typeof p.assignmentReportId === "string" && /^r-[a-z0-9]{1,16}$/i.test(p.assignmentReportId); }).length;
    var completedStages = run.stages.filter(function (stage) { return stage.status === "done"; }).length;
    return { participants: run.participants.length, teams: teams.summarize(run.participants).length, present: present, tasksDone: done, assignmentReportsReceived: reportsReceived, stagesDone: completedStages, stagesTotal: run.stages.length, duration: clock(elapsed(run)), teamProgress: teamProgress(run), historyLimitReached: !!run.historyLimitReached };
  }
  function renderRun() {
    var run = currentRun(), host = $("#pc-live-run");
    if (!run) { host.innerHTML = '<div class="pcl-empty"><strong>Пульт ещё не запущен</strong><p>Выберите занятие из журнала, при необходимости подключите шаблон происшествия и создайте сессию управления.</p></div>'; return; }
    // A roster or attendance update must not discard unsent notes and tasks.
    var drafts = new Map(), expanded = false;
    function draftKey(field) { return JSON.stringify([field.name, field.dataset.personTask, field.dataset.teamTask]); }
    if (host.dataset.runId === run.id) {
      host.querySelectorAll("form textarea, form input").forEach(function (field) {
        if (field.defaultValue !== field.value) drafts.set(draftKey(field), field.value);
      });
      expanded = !!host.querySelector(".pcl-individual-task-details[open]");
    }
    host.dataset.runId = run.id;
    var summary = report(run), status = runStatus(run);
    var task = esc(run.assignment || "Задание группе ещё не задано.");
    var template = run.templateId ? templates().find(function (item) { return item.id === run.templateId; }) : null;
    if (!run.issued && !run.draft) {
      var ids = template ? template.casualties.map(function (item) { return item && item.scenarioId; }).filter(Boolean) : [];
      run.draft = { scenarioIds: Array.from(new Set(ids)), mode: "practice", briefing: String(template && template.briefing || run.assignment || "").slice(0, 600) };
    }
    var templateLink = template ? '<a class="btn secondary" href="scenarios.html?customIncident=' + encodeURIComponent(run.templateId) + '">Открыть симулятор происшествия</a>' : "";
    host.innerHTML = '<div class="pcl-run-head"><div><span class="pp-kicker">Пульт ведущего</span><h3>' + esc(run.title) + '</h3><p>' + esc(run.groupLabel) + ' · ' + esc(run.date) + '</p></div><span class="pcl-status ' + esc(run.status) + '">' + status + '</span></div>' +
      '<div class="pcl-kpis"><article><small>Участники</small><strong>' + summary.participants + '</strong></article><article><small>Команды</small><strong>' + summary.teams + '</strong></article><article><small>Присутствуют</small><strong>' + summary.present + '</strong></article><article><small>Задание выполнено</small><strong>' + summary.tasksDone + ' / ' + summary.participants + '</strong></article><article><small>Отчёты получены</small><strong>' + summary.assignmentReportsReceived + ' / ' + summary.participants + '</strong></article><article><small>Этапы</small><strong>' + summary.stagesDone + ' / ' + summary.stagesTotal + '</strong></article></div>' +
      '<div class="pcl-timer-panel"><div><small>Время занятия</small><strong id="pc-live-clock">' + summary.duration + '</strong></div><div class="pcl-actions">' +
      (run.status === "planned" || run.status === "paused" ? '<button type="button" class="btn" data-run-action="start">' + (run.status === "paused" ? "Продолжить" : "Начать занятие") + '</button>' : '') +
      (run.status === "running" ? '<button type="button" class="btn secondary" data-run-action="pause">Пауза</button>' : '') +
      (run.status !== "completed" ? '<button type="button" class="btn ghost" data-run-action="finish">Завершить занятие</button>' : '') +
      '</div></div>' +
      '<section class="pcl-panel" id="pcl-issue">' + issuePanel(run) + '</section>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Задание группе</h4><small>Запись для ведущего, в файл не входит</small></div><p>' + task + '</p>' +
      '<form class="pcl-assignment-form"><label class="pc-field">Текст задания<textarea name="assignment" maxlength="240" rows="2" placeholder="Например: пройти назначенные учебные ситуации и подготовить передачу бригаде">' + esc(run.assignment || "") + '</textarea></label><button class="btn secondary" type="submit">Сохранить задание</button></form></section>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Этапы занятия</h4><small>Отмечайте ход работы по мере проведения</small></div>' + renderStages(run) + '</section>' +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Участники, команды и роли</h4><small>Распределение сохраняется в локальном отчёте</small></div>' + renderParticipants(run) + '<h5 class="pcl-team-summary-title">Состав команд</h5>' + renderTeamSummary(run) + '</section>' +
      renderTeamProgress(run) + renderTaskAssignments(run) +
      '<section class="pcl-panel"><div class="pcl-panel-heading"><h4>Хронология ведущего</h4><small>' + run.events.length + ' записей</small></div>' + (summary.historyLimitReached ? '<p class="pc-note" role="status">Достигнут предел в 200 записей хронологии. Старые записи сохранены; новые события не добавляются. Экспортируйте JSON-отчёт, чтобы сохранить историю.</p>' : '') + '<form class="pcl-event-form"><label class="pc-field">Добавить заметку ведущего<input name="event" maxlength="180" placeholder="Краткая организационная запись"></label><button class="btn secondary" type="submit">Добавить в хронологию</button></form>' + renderEvents(run) + '</section>' +
      '<section class="pcl-panel pcl-report"><div class="pcl-panel-heading"><h4>Итог занятия</h4><small>Обновляется автоматически</small></div><p>Продолжительность: <strong>' + summary.duration + '</strong>. Присутствовали: <strong>' + summary.present + ' из ' + summary.participants + '</strong>. Выполнили задание: <strong>' + summary.tasksDone + '</strong>. Получено отчётов: <strong>' + summary.assignmentReportsReceived + '</strong>. Завершено этапов: <strong>' + summary.stagesDone + ' из ' + summary.stagesTotal + '</strong>.</p><div class="pcl-actions"><button type="button" class="btn secondary" data-report="json">Экспорт отчёта JSON</button><button type="button" class="btn secondary" data-report="csv">Скачать таблицу CSV</button><button type="button" class="btn ghost" data-report="print">Печать / PDF</button>' + templateLink + '</div></section>';
    filterCases();
    if (expanded) host.querySelector(".pcl-individual-task-details").open = true;
    if (run.status !== "completed") host.querySelectorAll("form textarea, form input").forEach(function (field) {
      var key = draftKey(field);
      if (drafts.has(key)) field.value = drafts.get(key);
    });
    if (run.status === "completed") host.querySelectorAll("form input, form textarea, form button, [data-person], [data-stage], [data-team-distribute], #pcl-team-count").forEach(function (el) { el.disabled = true; });
  }
  function render() {
    var status = $("#pc-live-status");
    if (journalPaused()) {
      $("#pc-live-disabled").hidden = true; $("#pc-live-workspace").hidden = true;
      var notice = localizedNotice(journalReadBlocked() ? readBlockedNotices : temporaryNotices);
      if (status.textContent !== notice) say(notice, true);
      return;
    }
    if (Object.values(temporaryNotices).includes(status.textContent)) {
      status.textContent = "";
      status.removeAttribute("data-state");
    }
    if (!app || !core || !app.isEnabled()) {
      $("#pc-live-disabled").hidden = false; $("#pc-live-workspace").hidden = true;
      return;
    }
    $("#pc-live-disabled").hidden = true; $("#pc-live-workspace").hidden = false;
    renderSelectors();
    var sessionId = $("#pc-live-journal").value;
    $("#pc-live-create").disabled = storeReadBlocked || !activeJournal() || !activeJournal().students.length;
    var candidates = store.runs.filter(function (run) { return run.sessionId === sessionId; });
    if (!candidates.some(function (run) { return run.id === activeRunId; })) {
      activeRunId = candidates.length ? candidates[candidates.length - 1].id : "";
    }
    var history = $("#pc-live-history");
    history.innerHTML = candidates.length ? candidates.map(function (run) {
      return '<button type="button" class="pcl-history-item ' + (run.id === activeRunId ? "selected" : "") + '" data-open-run="' + esc(run.id) + '"><strong>' + esc(run.title) + '</strong><small>' + esc(run.date) + ' · ' + esc(run.id.slice(-6)) + ' · ' + runStatus(run) + '</small></button>';
    }).join("") : '<p class="pc-empty">Для этого занятия ещё нет сессий пульта.</p>';
    renderRun();
  }
  function unsubmittedBoardFields() {
    return Array.from($("#pc-live-run").querySelectorAll("form textarea:not(:disabled),form input:not(:disabled),#pcl-brief:not(:disabled)")).filter(function(field){return field.value!==field.defaultValue;});
  }
  function hasUnsubmittedBoardFields() {return unsubmittedBoardFields().length>0;}
  var boardSwitchNotices={
    ru:"Сначала сохраните или очистите несохранённые поля текущего пульта. Переключение не выполнено.",
    en:"Save or clear the unsubmitted fields on the current control board first. Switch not completed.",
    zh:"请先保存或清除当前管理台中尚未提交的字段。未完成切换。"
  };
  function canLeaveBoard() {
    if(!hasUnsubmittedBoardFields()){
      var status=$("#pc-live-status");
      if(Object.values(boardSwitchNotices).includes(status.textContent)){
        status.textContent="";status.removeAttribute("data-state");
      }
      return true;
    }
    say(localizedNotice(boardSwitchNotices),true);
    return false;
  }
  function createRun() {
    if (storeReadBlocked || !canLeaveBoard()) return;
    var session = activeJournal(), selectedId = $("#pc-live-journal").value;
    if (!session || session.id !== selectedId) {
      if (!app || !app.setActive || !app.setActive(selectedId)) { say("Сначала выберите занятие в журнале преподавателя.", true); return; }
      session = activeJournal();
    }
    if (!session) { say("Нет выбранного занятия.", true); return; }
    var templateId = $("#pc-live-template").value, template = templates().find(function (item) { return item.id === templateId; });
    showTemplateNotice(!!templateId&&!template);
    if(templateId&&!template){say(localizedNotice(templateRefusedNotices),true);return;}
    var run = {
      id: "live-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      sessionId: session.id, templateId: template ? template.id : "", title: template ? String(template.title || "Учебное происшествие").slice(0, 120) : session.title,
      groupLabel: session.group, date: session.date, status: "planned", createdAt: Date.now(), startedAt: 0, endedAt: 0,
      elapsedMs: 0, segmentStartedAt: 0, assignment: "", teamCount: teams.normalizeCount(2, session.students.length), teamTasks: {}, individualTasks: Object.create(null), stages: stagesDefault.map(function (stage) { return { id: stage.id, title: stage.title, status: "pending" }; }),
      participants: session.students.map(function (student) { return { code: student.code, attendance: "unmarked", taskStatus: "not_started", team: 0, role: "unassigned" }; }),
      events: []
    };
    if (!run.participants.length) { say("Добавьте участников в локальный журнал перед созданием пульта.", true); return; }
    if (store.runs.length >= 100) { say("Достигнут предел в 100 пультов. Сначала экспортируйте отчёты завершённых занятий и удалите ненужное занятие в журнале преподавателя.", true); return; }
    store.runs.push(run);
    activeRunId = run.id;
    log(run, "Создан пульт занятия" + (template ? " · " + run.title : ""));
    var saved=persist();render();
    if(saved)say("Пульт создан. Отметьте присутствие, задайте группе работу и начните занятие.");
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
      if (!window.confirm("Завершить занятие? Проверьте, что поручения сохранены. После завершения нельзя будет менять этапы и роли.")) return;
      if (run.status === "running") run.elapsedMs = elapsed(run);
      run.segmentStartedAt = 0; run.status = "completed"; run.endedAt = Date.now(); log(run, "Занятие завершено");
    }
    persist(); render(); updateClock();
  }
  function updateClock() {
    var run = currentRun(), clockNode = $("#pc-live-clock");
    if (run && clockNode) {
      clockNode.textContent = clock(elapsed(run));
      var duration = $(".pcl-report p strong");
      if (duration) duration.textContent = clockNode.textContent;
    }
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
      if (!teams.isRole(value) || (!person.team && value !== "unassigned")) { render(); say("Сначала выберите команду.", true); return; }
      person.role = value;
      log(run, "Назначена роль: " + roleLabel(value), code);
    } else {
      var allowed = field === "attendance" ? ["unmarked", "present", "late", "absent"] : ["not_started", "working", "done"];
      if (allowed.indexOf(value) === -1) return;
      if (field === "taskStatus" && person.assignmentReportId && value !== "done") {
        render(); say("Отчёт уже импортирован. Статус выполнения установлен по отчёту.", true); return;
      }
      person[field] = value;
      var labels = field === "attendance" ? { unmarked: "не отмечено", present: "присутствует", late: "опоздал(а)", absent: "отсутствует" } :
        { not_started: "не начато", working: "в работе", done: "выполнено" };
      log(run, (field === "attendance" ? "Присутствие: " : "Статус задания: ") + labels[value], code);
    }
    persist(); render();
    var control = Array.from(root.querySelectorAll("[data-person]")).find(function (node) {
      return node.dataset.person === code && node.dataset.personField === field;
    });
    if (control) control.focus({preventScroll:true});
  }
  // A journal report and a pult mark are separate commits. Called only
  // after the journal transaction releases its shared lock. The same lock
  // serializes cooperating consent/reconciliation writers; old and other
  // synchronous pult writers are outside that atomicity boundary.
  async function markAssignmentReportDurable(lessonId,assignmentId,studentCode,reportId) {
    if(!lessonId||!assignmentId||!studentCode||typeof reportId!=="string"||!/^r-[a-z0-9]{1,16}$/i.test(reportId))return false;
    if(!navigator.locks||typeof navigator.locks.request!=="function")return false;
    try {
      return await navigator.locks.request("pp-classroom-journal-mutation-v2",{mode:"exclusive"},function(){
        if(journalPaused()||localStorage.getItem("pp-classroom-consent")!=="1")return false;
        var journalRaw=localStorage.getItem("pp-classroom-v1"),boardRaw=localStorage.getItem(KEY);
        if(!journalRaw||!boardRaw||boardRaw!==pultObservedRaw||JSON.stringify(store)!==pultObservedState)return false;
        var wire=core.parseStoredJson(journalRaw);delete wire._ppMutationRevision;
        var journal=core.normalizeState(wire),board=JSON.parse(boardRaw);
        var session=journal.sessions.find(function(s){return s.id===lessonId;});
        var student=session&&session.students.find(function(s){return s.code.toLocaleLowerCase()===String(studentCode).toLocaleLowerCase();});
        var rows=student&&(student.scenarioResults||[]).filter(function(r){return r.reportId===reportId&&r.assignmentId===assignmentId;});
        var run=board&&board.version===1&&Array.isArray(board.runs)&&board.runs.find(function(r){return r.id===assignmentId&&r.sessionId===lessonId;});
        var person=run&&Array.isArray(run.participants)&&run.participants.find(function(p){return p.code.toLocaleLowerCase()===String(studentCode).toLocaleLowerCase();});
        var ids=run&&run.issued&&run.issued.scenarioIds;
        if(!rows||!Array.isArray(ids)||ids.length!==rows.length||!ids.every(function(id){return rows.some(function(r){return r.scenarioId===id;});})||
           !person||person.assignmentReportId&&person.assignmentReportId!==reportId)return false;
        if(localStorage.getItem("pp-classroom-consent")!=="1"||localStorage.getItem("pp-classroom-v1")!==journalRaw||localStorage.getItem(KEY)!==boardRaw)return false;
        if(!markAssignmentReport(lessonId,assignmentId,studentCode,reportId))return false;
        var after=JSON.parse(localStorage.getItem(KEY)||"null"),savedRun=after&&Array.isArray(after.runs)&&after.runs.find(function(r){return r.id===assignmentId&&r.sessionId===lessonId;});
        var savedPerson=savedRun&&savedRun.participants.find(function(p){return p.code.toLocaleLowerCase()===String(studentCode).toLocaleLowerCase();});
        return !!(savedPerson&&savedPerson.taskStatus==="done"&&savedPerson.assignmentReportId===reportId&&
          localStorage.getItem("pp-classroom-consent")==="1"&&localStorage.getItem("pp-classroom-v1")===journalRaw);
      });
    }catch(_){return false;}
  }
  function markAssignmentReport(lessonId, assignmentId, studentCode, reportId) {
    if (journalPaused()) return false;
    if (!lessonId || !assignmentId || !studentCode) return false;
    var run = store.runs.find(function (item) { return item.id === assignmentId && item.sessionId === lessonId; });
    if (!run) return false;
    var person = run.participants.find(function (item) { return String(item.code).toLocaleLowerCase() === String(studentCode).toLocaleLowerCase(); });
    if (!person) return false;
    if (reportId && person.assignmentReportId === reportId && person.taskStatus === "done") {
      // A duplicate is successful only if the corresponding mark is actually
      // durable. This does not make the journal and pult atomic across keys.
      try {
        var saved = JSON.parse(localStorage.getItem(KEY) || "null");
        var savedRun = saved && saved.version === 1 && Array.isArray(saved.runs) && saved.runs.find(function (item) {
          return item.id === assignmentId && item.sessionId === lessonId;
        });
        var savedPerson = savedRun && Array.isArray(savedRun.participants) && savedRun.participants.find(function (item) {
          return String(item.code).toLocaleLowerCase() === String(studentCode).toLocaleLowerCase();
        });
        if (savedPerson && savedPerson.assignmentReportId === reportId && savedPerson.taskStatus === "done") return true;
      } catch (_) {}
      say(localizedNotice({
        ru:"В пульте нет подтверждённой сохранённой отметки. Проверьте журнал и перезагрузите пульт.",
        en:"The board mark is not confirmed in storage. Check the journal and reload the board.",
        zh:"未能确认控制台标记已保存。请检查日志并重新加载控制台。"
      }),true);
      return false;
    }
    // Preserve the previous state exactly, including absent properties and
    // the history-limit flag that log() may set. A failed durable write must
    // not leave a phantom mark that would make the next retry appear saved.
    var fields = ["taskStatus","assignmentReportId","assignmentCompletedAt"];
    var previous = fields.map(function (key) { return {key:key, had:Object.prototype.hasOwnProperty.call(person,key), value:person[key]}; });
    var eventsLength = run.events.length;
    var hadHistoryLimit = Object.prototype.hasOwnProperty.call(run,"historyLimitReached"), historyLimit = run.historyLimitReached;
    person.taskStatus = "done";
    person.assignmentReportId = String(reportId || "").slice(0, 40);
    person.assignmentCompletedAt = Date.now();
    log(run, "Получен отчёт по назначенному заданию", person.code);
    if (!persist()) {
      previous.forEach(function (entry) { if (entry.had) person[entry.key]=entry.value; else delete person[entry.key]; });
      run.events.length = eventsLength;
      if (hadHistoryLimit) run.historyLimitReached=historyLimit; else delete run.historyLimitReached;
      return false;
    }
    if (activeRunId === run.id) render();
    return true;
  }
  function distributeTeams() {
    var run = currentRun();
    if (!run || run.status === "completed") return;
    var selector = $("#pcl-team-count");
    run.teamCount = teams.normalizeCount(selector ? selector.value : run.teamCount, run.participants.length);
    run.participants = teams.distribute(run.participants, run.teamCount);
    log(run, "Курсанты распределены по " + run.teamCount + " командам с назначением ролей");
    var saved=persist();render();
    if(saved)say("Команды сформированы равномерно, роли назначены. При необходимости измените их вручную.");
  }
  function download(name, data) {
    downloadBlob(name, new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" }));
  }
  function downloadBlob(name, blob) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a"); link.href = url; link.download = name; link.hidden = true;
    document.body.appendChild(link); link.click(); link.remove(); window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function exportCsvReport() {
    var run = currentRun(); if (!run) return;
    var exporter = window.PP_CLASSROOM_EXPORT;
    if (!exporter || typeof exporter.buildCsv !== "function") { say("Модуль экспорта CSV не загрузился.", true); return; }
    var summary = report(run);
    var headers = ["Дата", "Группа", "Занятие", "Код участника", "Команда", "Учебная роль", "Присутствие", "Статус задания", "Задание команды", "Индивидуальное поручение", "Участников в команде", "Присутствуют в команде", "Отмечено выполнено", "Отчёт получен", "Посещаемость команды, %", "Отметки выполнения команды, %"];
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
        progress ? progress.total : 0, progress ? progress.present : 0, progress ? progress.done : 0, person.assignmentReportId ? "Да" : "Нет",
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
  // Freeze the ordered selection on first download so subsequent copies are identical.
  var catalog = [], catalogError = false, catalogLoading = false, catalogRetryVisible = false;
  function catalogueStatus() {
    return catalogLoading || !catalog.length && !catalogError ? localizedNotice({
      ru:"Загрузка каталога…",en:"Loading catalogue…",zh:"正在加载目录…"
    }) : catalogError ? localizedNotice({
      ru:"Не удалось загрузить каталог. Повторите попытку.",en:"Catalogue could not be loaded. Try again.",zh:"无法加载目录，请重试。"
    }) : localizedNotice({ru:"Каталог загружен.",en:"Catalogue loaded.",zh:"目录已加载。"});
  }
  function catalogueRetryLabel() {
    return localizedNotice({ru:"Загрузить каталог ещё раз",en:"Reload catalogue",zh:"重新加载目录"});
  }
  function catalogueRetryShown() {
    return catalogError || catalogLoading && catalogRetryVisible;
  }
  function syncCatalogPanel() {
    if (journalPaused()) return;
    var run = currentRun(), box = $("#pcl-issue");
    if (!box || !run || $("#pc-live-run").dataset.runId !== run.id) return;
    // Catalogue completion never rebuilds the assignment form: its filter,
    // recipient, pending briefing and focus belong to the current editor.
    var status = $("#pcl-catalog-status"), retry = box.querySelector("[data-reload-catalog]");
    if (status) status.textContent = catalogueStatus();
    if (retry) {
      if (catalogLoading) retry.setAttribute("aria-disabled", "true");
      else retry.removeAttribute("aria-disabled");
    }
    if (!catalogLoading && !catalogError) {
      box.querySelectorAll("[data-catalog-case-title]").forEach(function (label) {
        var id = label.getAttribute("data-catalog-case-title");
        var item = catalog.find(function (entry) { return entry.id === id; });
        label.textContent = item ? item.title : id;
      });
      var task = run.issued || run.draft, issue = box.querySelector('[data-report="assignment"]');
      if (issue && !run.issued) issue.disabled = task.scenarioIds.length < 2 || task.scenarioIds.length > 5 ||
        task.scenarioIds.some(function (id) { return !catalog.some(function (entry) { return entry.id === id; }); });
      filterCases();
    }
    if (retry) {
      var show = catalogueRetryShown();
      if (!show && document.activeElement === retry) {
        var select = $("#pcl-add-case"), filter = $("#pcl-filter");
        var destination = select && !select.disabled && select.options.length > 1 ? select : filter;
        if (destination) destination.focus({preventScroll:true});
      }
      retry.hidden = !show;
    }
  }
  function loadCatalog() {
    if (catalogLoading) return;
    catalogLoading = true;
    catalogError = false;
    syncCatalogPanel();
    PP.loadJson("scenarios/index.json").then(function (data) {
      var found = (data.items || data).filter(function (item) { return /^[a-z0-9_-]{1,48}$/i.test(item.id) && item.title; });
      if (!found.length) throw new Error("empty");
      catalog = found;
    }).catch(function () { catalogError = true; catalogRetryVisible = true; }).finally(function () {
      catalogLoading = false;
      syncCatalogPanel();
    });
  }
  function refreshIssue() {
    if (journalPaused()) return;
    var run = currentRun(), box = $("#pcl-issue");
    if (box && run) box.innerHTML = issuePanel(run);
  }
  function issuePanel(run) {
    var task = run.issued || run.draft;
    var ready = task.scenarioIds.length >= 2 && task.scenarioIds.length <= 5;
    var items = task.scenarioIds.map(function (id, index) {
      var item = catalog.find(function (entry) { return entry.id === id; });
      if (!item) ready = false;
      return '<li><span data-catalog-case-title="' + esc(id) + '">' + esc(item ? item.title : id) + '</span>' + (run.issued ? "" : ' <button type="button" class="btn ghost" data-drop-case="' + index + '">Убрать</button>') + '</li>';
    }).join("");
    var html = '<h4>Задание курсанту</h4>';
    if (!run.issued) {
      html += '<p>Выберите от 2 до 5 ситуаций в порядке прохождения. В общем файле нет списка участников.</p>' +
        '<div class="issue-fields"><label class="pc-field">Режим<select id="pcl-mode"><option value="practice">Тренировка</option><option value="exam"' +
        (task.mode === "exam" ? " selected" : "") + '>Экзамен</option></select></label>' +
        '<label class="pc-field">Поиск по названию<input type="search" id="pcl-filter" placeholder="Например, ДТП"></label></div>' +
        '<label class="pc-field">Добавить ситуацию<select id="pcl-add-case"' + (task.scenarioIds.length >= 5 ? " disabled" : "") + '></select></label>';
    } else {
      html += '<p>' + (task.mode === "exam" ? "Экзамен" : "Тренировка") + ' · Состав выданного задания сохранён. Для другого варианта создайте новый пульт.</p>';
    }
    if (!run.issued) html += '<p id="pcl-catalog-status" role="status" aria-live="polite" aria-atomic="true">' + esc(catalogueStatus()) + '</p>' +
      '<button type="button" class="btn secondary" data-reload-catalog' + (catalogueRetryShown() ? "" : " hidden") +
      (catalogLoading ? ' aria-disabled="true"' : "") + '>' + esc(catalogueRetryLabel()) + '</button>';
    html += '<ol class="issue-list">' + items + '</ol>';
    if (!run.issued) html += '<label class="pc-field">Инструкция для курсанта<textarea id="pcl-brief" maxlength="600" rows="2" placeholder="Что нужно выполнить">' + esc(task.briefing) + '</textarea></label>';
    else if (task.briefing) html += '<p>' + esc(task.briefing) + '</p>';
    html += '<label class="pc-field">Кому выдать<select id="pcl-recipient"><option value="">Всей группе · без поручений</option>' +
      run.participants.map(function (person) { return '<option value="' + esc(person.code) + '">' + esc(person.code) + ' · с ролью и поручениями</option>'; }).join("") + '</select></label>';
    return html + '<div class="pcl-actions"><button type="button" class="btn" data-report="assignment"' + (!ready && !run.issued ? " disabled" : "") + '>' +
      (run.issued ? "Скачать задание ещё раз" : "Скачать задание курсанту") + '</button><a href="#pc-analytics">Принять отчёты →</a></div>';
  }
  function filterCases() {
    if (journalPaused()) return;
    var select = $("#pcl-add-case"), run = currentRun();
    if (!select || !run || run.issued) return;
    var query = $("#pcl-filter").value.trim().toLocaleLowerCase();
    var available = catalog.filter(function (item) {
      return !run.draft.scenarioIds.includes(item.id) && item.title.toLocaleLowerCase().includes(query);
    });
    select.innerHTML = '<option value="">' + (select.disabled ? "Выбрано 5 из 5" : available.length ? "Выберите из списка" : "Нет подходящих ситуаций") + '</option>' +
      available.map(function (item) { return '<option value="' + esc(item.id) + '">' + esc(item.title) + ' · ур. ' + esc(item.level) + '</option>'; }).join("");
  }
  function updateIssue(run, ids) {
    run.draft.scenarioIds = ids;
    persist(); refreshIssue(); filterCases();
    var focus = $("#pcl-add-case");
    (focus.disabled ? $("#pcl-brief") : focus).focus({preventScroll:true});
  }
  function personalBriefing(run, briefing, person, includeTasks) {
    return [briefing, person.team ? "Команда " + person.team + " · " + roleLabel(person.role) : "",
      includeTasks && person.team && run.teamTasks[person.team] ? "Команде — " + run.teamTasks[person.team] : "",
      includeTasks && run.individualTasks[person.code] ? "Лично вам — " + run.individualTasks[person.code] : ""].filter(Boolean).join("\n");
  }
  function exportAssignment() {
    var run = currentRun();
    if (!run) return;
    var recipient = $("#pcl-recipient").value;
    var person = run.participants.find(function (item) { return item.code === recipient; });
    var shared = (run.issued || run.draft).briefing.trim();
    var briefing = person ? personalBriefing(run, shared, person, true) : shared;
    if (run.issued) {
      if (person && briefing.length > 600) {
        var canShortenTasks = run.status !== "completed" && personalBriefing(run, shared, person, false).length <= 600;
        say(localizedNotice(canShortenTasks ? assignmentLimitNotices.issuedTasks : assignmentLimitNotices.issuedShared)
          .replace("%d", briefing.length - 600), true);
        return;
      }
    } else {
      var ids = run.draft.scenarioIds;
      if (ids.length < 2 || ids.length > 5 || new Set(ids).size !== ids.length ||
          ids.some(function (id) { return !catalog.some(function (item) { return item.id === id; }); })) {
        say("Выберите от двух до пяти разных ситуаций из каталога.", true); return;
      }
      // Check every current recipient before the first export freezes the shared instructions.
      var excess = run.participants.reduce(function (max, item) {
        return Math.max(max, personalBriefing(run, shared, item, false).length - 600);
      }, 0);
      if (excess > 0) {
        say(localizedNotice(assignmentLimitNotices.draftShared).replace("%d", excess), true);
        return;
      }
      if (person && briefing.length > 600) {
        say(localizedNotice(assignmentLimitNotices.draftTasks).replace("%d", briefing.length - 600), true);
        return;
      }
      run.issued = {
        kind: "pp-learner-assignment", version: 1, assignmentId: run.id,
        lessonId: run.sessionId, groupLabel: String(run.groupLabel || "").trim().slice(0, 60),
        title: String(run.title || "Учебное задание").trim().slice(0, 120),
        briefing: run.draft.briefing.trim(), scenarioIds: ids.slice(), mode: run.draft.mode, createdAt: Date.now()
      };
      if (!persist()) { delete run.issued; return; }
      refreshIssue();
    }
    var suffix = person ? "-" + recipient : "";
    download("zadanie-kursantu-" + run.date + "-" + run.id.slice(-6) + suffix + ".json", Object.assign({}, run.issued, { briefing: briefing }));
    say("Передайте файл задания и условные коды курсантам.");
  }
  function checkReport(parsed) {
    var run = store.runs.find(function (item) { return item.id === parsed.assignmentId; });
    if (!run || !run.issued) return; // Backups of the journal can be used without the original control board.
    var expected = run.issued.scenarioIds;
    if (!parsed.results || !parsed.reportId || run.sessionId !== parsed.lessonId || expected.length !== parsed.results.length ||
        parsed.results.some(function (item, i) { return item.scenarioId !== expected[i]; })) {
      throw new Error("Состав отчёта не совпадает с заданием. Запросите полный файл по всем назначенным ситуациям.");
    }
  }
  function printReport() {
    var run = currentRun(); if (!run) return;
    var summary = report(run), area = $("#pc-live-print");
    area.innerHTML = '<h1>Отчёт о проведении учебного занятия</h1><p>' + esc(run.date) + ' · ' + esc(run.groupLabel) + ' · ' + esc(run.title) + '</p><p>Продолжительность: ' + summary.duration + ' · присутствовали: ' + summary.present + '/' + summary.participants + ' · выполнено заданий: ' + summary.tasksDone + ' · этапы: ' + summary.stagesDone + '/' + summary.stagesTotal + '</p>' +
      '<h2>Задание группе</h2><p>' + esc(run.assignment || "Не задано") + '</p><h2>Этапы</h2><ol>' + run.stages.map(function (stage) { return '<li>' + esc(stage.title) + ' — ' + (stage.status === "done" ? "завершён" : stage.status === "active" ? "в работе" : "не начат") + '</li>'; }).join("") + '</ol>' +
      '<h2>Сводка по командам</h2><table><thead><tr><th>Команда</th><th>Участники</th><th>Присутствуют</th><th>Отмечено выполнено</th><th>В работе</th><th>Посещаемость</th><th>Отметки выполнения</th></tr></thead><tbody>' + summary.teamProgress.map(function (item) { return '<tr><td>' + item.number + '</td><td>' + item.total + '</td><td>' + item.present + '</td><td>' + item.done + '</td><td>' + item.working + '</td><td>' + item.attendancePercent + '%</td><td>' + item.taskPercent + '%</td></tr>'; }).join("") + '</tbody></table><p>Сводка отражает только организационные отметки преподавателя, а не оценку правильности или безопасности медицинских действий.</p>' +
      '<h2>Задания команд</h2><ul>' + teams.summarize(run.participants).map(function (group) { return '<li>Команда ' + group.number + ': ' + esc(run.teamTasks && run.teamTasks[String(group.number)] || "Не задано") + '</li>'; }).join("") + '</ul><h2>Индивидуальные поручения</h2><ul>' + run.participants.map(function (person) { return '<li>' + esc(person.code) + ': ' + esc(run.individualTasks && run.individualTasks[person.code] || "Не задано") + '</li>'; }).join("") + '</ul>' +
      '<h2>Участники и команды</h2><table><thead><tr><th>Код</th><th>Команда</th><th>Роль</th><th>Присутствие</th><th>Задание</th><th>Отчёт</th></tr></thead><tbody>' + run.participants.map(function (person) {
        return '<tr><td>' + esc(person.code) + '</td><td>' + (person.team ? "Команда " + person.team : "Без команды") + '</td><td>' + esc(roleLabel(person.role)) + '</td><td>' + ({ unmarked: "Не отмечено", present: "Присутствует", late: "Опоздал(а)", absent: "Отсутствует" }[person.attendance] || "Не отмечено") + '</td><td>' + ({ not_started: "Не начато", working: "В работе", done: "Выполнено" }[person.taskStatus] || "Не начато") + '</td><td>' + (person.assignmentReportId ? "Получен" : "Не получен") + '</td></tr>';
      }).join("") + '</tbody></table><h2>Хронология</h2><ol>' + run.events.map(function (event) { return '<li>' + clock(event.elapsedSeconds * 1000) + ' — ' + esc(event.text) + (event.code ? " · " + esc(event.code) : "") + '</li>'; }).join("") + '</ol><p class="pcl-print-note">Учебный организационный отчёт. Не является медицинской аттестацией, протоколом реального происшествия или подтверждением профессиональной компетентности.</p>';
    document.body.classList.add("print-live-classroom"); window.print();
  }
  window.PP_CLASSROOM_LIVE = { markAssignmentReport: markAssignmentReport };
  window.PP_CLASSROOM_LIVE.checkReport = checkReport;
  window.PP_CLASSROOM_LIVE.markAssignmentReportDurable = markAssignmentReportDurable;
  window.PP_CLASSROOM_LIVE.canLeaveBoard = canLeaveBoard;
  // Capture an in-page comparison closure at explicit deletion confirmation.
  // Never send or persist the local draft snapshot. Only affected boards
  // participate; harmless navigation and unrelated sessions do not veto.
  window.PP_CLASSROOM_LIVE.captureDeletionGuard = function(sessionId, all) {
    function relevant(run){return all||run.sessionId===sessionId;}
    function snapshot(){
      var accepted=JSON.parse(pultObservedState).runs.filter(relevant),acceptedText=JSON.stringify(accepted);
      var volatileText=pultUnconfirmed?JSON.stringify(store.runs.filter(relevant)):acceptedText;
      var run=currentRun(),fields=run&&relevant(run)?unsubmittedBoardFields().map(function(field){
        return [run.id,field.name,field.id,field.dataset.teamTask,field.dataset.personTask,field.value,field.defaultValue];
      }):[];
      return JSON.stringify([acceptedText,volatileText===acceptedText?null:volatileText,fields]);
    }
    var expected;
    try{expected=snapshot();}catch(e){return function(){return false;};}
    return function(){try{return snapshot()===expected;}catch(e){return false;}};
  };
  var demoRemovalNotices={
    ru:"Очистка демо отменена: сохранение изменений пульта не подтверждено. Сохраните изменения или экспортируйте текущий отчёт и явно подтвердите перезагрузку.",
    en:"Demo removal cancelled: control board changes are not confirmed in storage. Save them, or export the current report and explicitly confirm a reload.",
    zh:"已取消删除示范：管理台更改尚未确认已保存。请保存更改，或导出当前报告并明确确认重新加载。"
  };
  window.PP_CLASSROOM_LIVE.canRemoveDemoBoard = function() {
    // Removing a demo persists a changed board collection, so unresolved
    // local-only board changes need an explicit save or discard first.
    if(!pultUnconfirmed||JSON.stringify(store)===pultObservedState){
      var status=$("#pc-live-status");
      if(Object.values(demoRemovalNotices).includes(status.textContent)){
        status.textContent="";status.removeAttribute("data-state");
      }
      return true;
    }
    say(localizedNotice(demoRemovalNotices),true);
    return false;
  };
  // Share the existing page-level reload decision with the constructors.
  // Local-only board changes and not-yet-submitted fields are different
  // from a read-only filter. A failed write never marks the board clean.
  document.addEventListener("pp:teacher-draft-check", function(event) {
    var state=event.detail;
    if(!state||!app||!app.isEnabled())return;
    // Rendering may initialize an empty default assignment draft in memory
    // without an author edit. Only an unconfirmed attempted write or dirty
    // author fields should cause a confirmation.
    var dirty=pultUnconfirmed&&JSON.stringify(store)!==pultObservedState;
    if(!dirty)dirty=hasUnsubmittedBoardFields();
    if(dirty){state.dirty=true;state.pult=true;}
  });
  root.addEventListener("input", function (event) {
    if (journalPaused()) { render(); return; }
    var run = currentRun(), field = event.target;
    if (field.id === "pcl-filter") filterCases();
    if (run && !run.issued && field.id === "pcl-brief") run.draft.briefing = field.value.slice(0, 600);
  });
  root.addEventListener("click", function (event) {
    if (journalPaused()) { render(); return; }
    var button = event.target.closest("button"); if (!button) return;
    if (button.matches("[data-drop-case],[data-create-run],[data-team-distribute],[data-run-action],[data-stage],[data-open-run],[data-report]") &&
        !userActionAllowed()) return;
    if (button.hasAttribute("data-reload-catalog")) {
      if (!button.hidden && !catalogLoading && button.getAttribute("aria-disabled") !== "true") loadCatalog();
      return;
    }
    if (button.hasAttribute("data-drop-case")) {
      var run = currentRun();
      if (run && !run.issued) updateIssue(run, run.draft.scenarioIds.filter(function (id, i) { return i !== Number(button.dataset.dropCase); }));
    }
    if (button.hasAttribute("data-create-run")) createRun();
    if (button.hasAttribute("data-team-distribute")) distributeTeams();
    if (button.hasAttribute("data-run-action")) runAction(button.getAttribute("data-run-action"));
    if (button.hasAttribute("data-stage")) stageAction(button.getAttribute("data-stage"), button.getAttribute("data-stage-action"));
    if (button.hasAttribute("data-open-run")) {
      var requestedRun=button.getAttribute("data-open-run");
      if(requestedRun===activeRunId)return;
      if(!canLeaveBoard())return;
      activeRunId=requestedRun;render();
    }
    if (button.getAttribute("data-report") === "json") exportReport();
    if (button.getAttribute("data-report") === "csv") exportCsvReport();
    if (button.getAttribute("data-report") === "print") printReport();
    if (button.getAttribute("data-report") === "assignment") exportAssignment();
  });
  root.addEventListener("change", function (event) {
    if (journalPaused()) { render(); return; }
    var target = event.target;
    if(target.id==="pc-live-template"){
      var selected=target.value,list=templates();showTemplateNotice(!!selected&&!list.some(function(item){return item.id===selected;}));return;
    }
    if (target.matches("#pcl-add-case,#pcl-mode,#pcl-brief,#pc-live-journal,#pcl-team-count,[data-person]") &&
        !userActionAllowed()) return;
    var draftRun = currentRun();
    if (draftRun && !draftRun.issued && target.id === "pcl-add-case" && target.value && draftRun.draft.scenarioIds.length < 5) {
      updateIssue(draftRun, draftRun.draft.scenarioIds.concat(target.value));
    }
    if (draftRun && !draftRun.issued && target.id === "pcl-mode") { draftRun.draft.mode = target.value; persist(); }
    if (target.id === "pcl-brief" && persist()) target.defaultValue=target.value;
    if (target.id === "pc-live-journal") {
      var before=activeJournal(),requested=target.value;
      if(before&&before.id!==requested&&!canLeaveBoard()){target.value=before.id;return;}
      if(!app||!app.setActive||!requested||!app.setActive(requested)){
        target.value=before?before.id:"";
        var lang=window.PP&&PP.getLang?PP.getLang():"ru";
        say(({ru:"Переключение не выполнено. Проверьте журнал и несохранённые коды участников.",en:"Switch not completed. Check the journal and unsubmitted participant codes.",zh:"未完成切换。请检查日志及未提交的参与者代码。"})[lang]||"Переключение не выполнено.",true);
        return;
      }
      if(before&&before.id===requested)return;
      activeRunId = ""; render();
    }
    if (target.id === "pcl-team-count") {
      var run = currentRun();
      if (run && run.status !== "completed") {
        run.teamCount = teams.normalizeCount(target.value, run.participants.length);
        run.participants.forEach(function (person) { if (Number(person.team) > run.teamCount) { person.team = 0; person.role = "unassigned"; } });
        log(run, "Изменено число команд: " + run.teamCount);
        var saved=persist();render();if(saved)say("Число команд обновлено. Проверьте распределение участников.");
      }
    }
    if (target.hasAttribute("data-person")) updateParticipant(target.getAttribute("data-person"), target.getAttribute("data-person-field"), target.value);
  });
  root.addEventListener("submit", function (event) {
    if (journalPaused()) { event.preventDefault(); render(); return; }
    var form = event.target;
    if (form.matches(".pcl-assignment-form,.pcl-task-assignments-form,.pcl-event-form") && !userActionAllowed()) {
      event.preventDefault();
      return;
    }
    if (form.matches(".pcl-assignment-form")) {
      event.preventDefault(); var run = currentRun(); if (!run || run.status === "completed") return;
      var field = form.querySelector('[name="assignment"]'); run.assignment = String(field.value || "").trim().slice(0, 240);
      field.value = run.assignment; log(run, "Обновлено задание группе"); var assignmentSaved=persist();render();if(assignmentSaved)say("Задание группы сохранено.");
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
      var tasksSaved=persist();render();if(tasksSaved)say("Задания команд и индивидуальные поручения сохранены.");
    }
    if (form.matches(".pcl-event-form")) {
      event.preventDefault(); var active = currentRun(), input = form.querySelector('[name="event"]');
      if (!active || active.status === "completed" || !String(input.value || "").trim()) return;
      if (!log(active, String(input.value).trim())) {
        var limitSaved = persist();
        render();
        if (limitSaved) say("Запись не добавлена: достигнут предел в 200 записей. Скопируйте заметку и экспортируйте хронологию.", true);
        return;
      }
      if (!persist()) {
        active.events.pop();
        return;
      }
      input.value = ""; render(); say("Запись добавлена в хронологию.");
    }
  });
  var journalRoot = document.getElementById("pp-classroom");
  if (journalRoot) {
    journalRoot.addEventListener("pp:journal-change", function () {
      if (journalReadBlocked() || (app.isEnabled() && journalTemporary())) { render(); return; }
      if (!app.isEnabled()) {
        store = { version: 1, runs: [] }; activeRunId = "";
        journalWasEnabled = false;
        storeReadBlocked = false;
        showRecovery(null);
        try { localStorage.removeItem(KEY);pultObservedRaw=null;pultObservedState=JSON.stringify(store); } catch (error) {}
        $("#pc-live-run").textContent = "";
      } else {
        if (!journalWasEnabled) { store = readStore(); journalWasEnabled = true; }
        var sessions = app.getState().sessions;
        var retained = store.runs.filter(function (run) { return sessions.some(function (session) { return session.id === run.sessionId; }); });
        var changed = retained.length !== store.runs.length;
        store.runs = retained;
        retained.forEach(function (run) {
          var session = sessions.find(function (item) { return item.id === run.sessionId; });
          if (run.status === "completed") return;
          var roster = session.students.map(function (student) {
            return run.participants.find(function (person) { return person.code === student.code; }) ||
              { code: student.code, attendance: "unmarked", taskStatus: "not_started", team: 0, role: "unassigned" };
          });
          if (roster.length !== run.participants.length || roster.some(function (person, i) { return person !== run.participants[i]; })) {
            run.participants = roster;
            Object.keys(run.individualTasks).forEach(function (code) {
              if (!roster.some(function (person) { return person.code === code; })) delete run.individualTasks[code];
            });
            changed = true;
          }
        });
        if (changed) persist();
      }
      render();
    });
  }
  document.addEventListener("pp:templates-change", renderSelectors);
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-live-classroom"); });
  try {
    if (journalWasEnabled) store = readStore();
    else if (!journalReadBlocked() && !document.getElementById("pc-recover")) localStorage.removeItem(KEY);
  } catch (error) { say("Браузер запретил доступ к локальному хранилищу пульта.", true); }
  render();
  loadCatalog();
  timerHandle = window.setInterval(updateClock, 1000);
  window.addEventListener("pageshow", function (event) { if (event.persisted) timerHandle = window.setInterval(updateClock, 1000); });
  window.addEventListener("pagehide", function () { if (timerHandle) window.clearInterval(timerHandle); });
})();