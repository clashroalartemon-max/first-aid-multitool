(function () {
  "use strict";
  var fileInput = document.getElementById("learner-assignment-file");
  var codeInput = document.getElementById("learner-code");
  var preview = document.getElementById("learner-assignment-preview");
  var startButton = document.getElementById("learner-start");
  var status = document.getElementById("learner-status");
  var assignment = null, networkConnection = null, teamInfo = null, teamInfoReceived = false, learnerTasks = null, learnerTasksReceived = false, networkStudentCode = "";
  var networkApiInput = document.getElementById("learner-network-api");
  var roomCodeInput = document.getElementById("learner-room-code");
  var networkStatus = document.getElementById("learner-network-status");
  var STORAGE_KEY = "pp-learner-assignment-v1";
  function say(message, error) { status.textContent = message; status.setAttribute("data-state", error ? "error" : "ok"); }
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
    return { kind: data.kind, version: 1, assignmentId: data.assignmentId, title: data.title.trim(),
      briefing: data.briefing, scenarioIds: data.scenarioIds.slice(), mode: data.mode, createdAt: data.createdAt };
  }
  function render() {
    if (!assignment) {
      preview.innerHTML = "<strong>Задание ещё не загружено</strong><p>После выбора файла здесь появится название и список назначенных ситуаций.</p>";
      startButton.disabled = true; renderTeamInfo(); renderTaskInfo(); return;
    }
    preview.innerHTML = "<strong>" + escapeHtml(assignment.title) + "</strong>" +
      (assignment.briefing ? "<p>" + escapeHtml(assignment.briefing) + "</p>" : "") +
      "<p>" + assignment.scenarioIds.length + " ситуаций · режим по умолчанию: " + (assignment.mode === "exam" ? "экзамен" : "тренировка") + "</p>" +
      "<small>Код задания: " + escapeHtml(assignment.assignmentId.slice(0, 12)) + "…</small>";
    startButton.disabled = false;
    renderTeamInfo(); renderTaskInfo();
  }
  function escapeHtml(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function networkSay(message, error) {
    if (networkStatus) { networkStatus.textContent = message; networkStatus.setAttribute("data-state", error ? "error" : "ok"); }
  }
  function learnerRoleLabel(role) {
    var module = window.PP_CLASSROOM_TEAMS;
    var item = module && module.roles.find(function (entry) { return entry.id === role; });
    return item ? item.label : "Не назначена";
  }
  function renderTeamInfo() {
    var box = document.getElementById("learner-team-info");
    if (!box) return;
    if (!teamInfoReceived) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    if (!teamInfo || !teamInfo.team) {
      box.innerHTML = "<strong>Команда пока не назначена</strong><p>Преподаватель ещё не распределил ваш код по командам. Блок обновится автоматически после назначения.</p>";
      return;
    }
    box.innerHTML = "<strong>Ваша команда: " + teamInfo.team + "</strong><p>Учебная роль: <b>" + escapeHtml(learnerRoleLabel(teamInfo.role)) + "</b></p><small>Назначение передано преподавателем через сетевую комнату.</small>";
  }
  function acceptTeamAssignment(data) {
    teamInfoReceived = true;
    if (data === null) { teamInfo = null; renderTeamInfo(); networkSay("Подключение активно. Команда пока не назначена."); return; }
    var keys = ["studentCode", "team", "role"], module = window.PP_CLASSROOM_TEAMS;
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).length !== keys.length || Object.keys(data).some(function (key) { return keys.indexOf(key) === -1; }) ||
        data.studentCode !== (networkStudentCode || String(codeInput.value || "").trim()) ||
        !Number.isInteger(data.team) || data.team < 0 || data.team > 6 ||
        !module || !module.isRole(data.role) || (data.team === 0 && data.role !== "unassigned")) {
      teamInfo = null; renderTeamInfo(); networkSay("Получено некорректное назначение команды.", true); return;
    }
    teamInfo = { studentCode: data.studentCode, team: data.team, role: data.role };
    renderTeamInfo();
    networkSay(data.team ? "Вы назначены в команду " + data.team + ". Роль: " + learnerRoleLabel(data.role) + "." : "Подключение активно. Команда пока не назначена.");
  }
  function renderTaskInfo() {
    var box = document.getElementById("learner-task-info");
    if (!box) return;
    if (!learnerTasksReceived) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    var parts = [];
    if (learnerTasks && learnerTasks.teamTask) {
      parts.push("<section><strong>Задание вашей команды №" + learnerTasks.teamTask.team + "</strong><p>" + escapeHtml(learnerTasks.teamTask.text) + "</p></section>");
    }
    if (learnerTasks && learnerTasks.individualTask) {
      parts.push("<section><strong>Ваше индивидуальное поручение</strong><p>" + escapeHtml(learnerTasks.individualTask) + "</p></section>");
    }
    box.innerHTML = parts.length ? parts.join("") : "<strong>Дополнительные поручения не назначены</strong><p>Если преподаватель добавит задание, оно появится здесь автоматически.</p>";
  }
  function acceptLearnerTasks(data) {
    var keys = ["teamTask", "individualTask"];
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        Object.keys(data).length !== keys.length || Object.keys(data).some(function (key) { return keys.indexOf(key) === -1; })) {
      learnerTasks = null; learnerTasksReceived = true; renderTaskInfo(); networkSay("Получен некорректный формат поручений.", true); return;
    }
    var teamTask = data.teamTask, individualTask = data.individualTask;
    if (teamTask !== null && (!teamTask || typeof teamTask !== "object" || Array.isArray(teamTask) ||
        Object.keys(teamTask).length !== 2 || !Number.isInteger(teamTask.team) || teamTask.team < 1 || teamTask.team > 6 ||
        typeof teamTask.text !== "string" || !teamTask.text.trim() || teamTask.text.length > 240 ||
        (teamInfoReceived && (!teamInfo || teamInfo.team !== teamTask.team)))) {
      learnerTasks = null; learnerTasksReceived = true; renderTaskInfo(); networkSay("Назначение группового задания не прошло проверку.", true); return;
    }
    if (individualTask !== null && (typeof individualTask !== "string" || !individualTask.trim() || individualTask.length > 240)) {
      learnerTasks = null; learnerTasksReceived = true; renderTaskInfo(); networkSay("Индивидуальное поручение не прошло проверку.", true); return;
    }
    learnerTasks = { teamTask: teamTask ? { team: teamTask.team, text: teamTask.text } : null, individualTask: individualTask };
    learnerTasksReceived = true; renderTaskInfo();
  }
  function acceptNetworkAssignment(data) {
    try {
      assignment = validAssignment(data);
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(assignment));
      render();
      say("Задание получено из сетевой комнаты. Проверьте код участника и начните выполнение.");
      networkSay("Задание от преподавателя получено.");
    } catch (error) { networkSay(error.message || "Получено некорректное задание.", true); }
  }
  function connectToRoom() {
    var network = window.PP_CLASSROOM_NETWORK;
    if (!network) { networkSay("Модуль сетевого подключения не загрузился.", true); return; }
    var apiBase, roomCode = String(roomCodeInput.value || "").trim().toUpperCase();
    var studentCode = String(codeInput.value || "").trim();
    try { apiBase = network.normalizeApiBase(networkApiInput.value); }
    catch (error) { networkSay(error.message, true); return; }
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(roomCode)) { networkSay("Введите шестизначный код комнаты.", true); roomCodeInput.focus(); return; }
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(studentCode)) { networkSay("Сначала введите свой условный код участника ниже.", true); codeInput.focus(); return; }
    var ws = new URL("/api/rooms/" + roomCode + "/connect", apiBase);
    ws.protocol = ws.protocol === "https:" ? "wss:" : "ws:";
    if (networkConnection) networkConnection.close();
    try { localStorage.setItem("pp-classroom-api-url-v1", apiBase); } catch (error) {}
    teamInfo = null; teamInfoReceived = false; learnerTasks = null; learnerTasksReceived = false; networkStudentCode = studentCode; renderTeamInfo(); renderTaskInfo();
    var saved = { role: "learner", apiBase: apiBase, roomCode: roomCode, websocketUrl: ws.toString(), code: studentCode };
    if (!network.saveLearnerRoom(saved)) { networkSay("Не удалось сохранить параметры комнаты в текущей вкладке.", true); return; }
    networkConnection = network.connect({ websocketUrl: ws.toString() }, { role: "learner", code: studentCode }, {
      onStatus: networkSay,
      onMessage: function (message) {
        if (message.type === "authenticated") {
          if (message.assignment) acceptNetworkAssignment(message.assignment);
          if (Object.prototype.hasOwnProperty.call(message, "team")) acceptTeamAssignment(message.team);
          if (Object.prototype.hasOwnProperty.call(message, "tasks")) acceptLearnerTasks(message.tasks);
        }
        if (message.type === "assignment") acceptNetworkAssignment(message.assignment);
        if (message.type === "team-assignment") acceptTeamAssignment(message.team);
        if (message.type === "learner-tasks") acceptLearnerTasks(message.tasks);
        if (message.type === "result-received") networkSay("Преподаватель получил ваш отчёт.");
        if (message.type === "room-closed") {
          networkSay("Преподаватель закрыл комнату."); networkConnection = null; network.clearLearnerRoom();
          teamInfo = null; teamInfoReceived = false; learnerTasks = null; learnerTasksReceived = false; networkStudentCode = "";
          renderTeamInfo(); renderTaskInfo();
        }
        if (message.type === "error") networkSay(message.message || "Ошибка комнаты.", true);
      }
    });
    networkSay("Подключаемся к комнате " + roomCode + "…");
  }
  document.getElementById("learner-room-connect").addEventListener("click", connectToRoom);
  codeInput.addEventListener("input", function () {
    if (networkStudentCode && networkStudentCode !== String(codeInput.value || "").trim()) {
      if (networkConnection) networkConnection.close();
      networkConnection = null; networkStudentCode = "";
      if (window.PP_CLASSROOM_NETWORK) window.PP_CLASSROOM_NETWORK.clearLearnerRoom();
      teamInfo = null; teamInfoReceived = false; learnerTasks = null; learnerTasksReceived = false;
      renderTeamInfo(); renderTaskInfo();
      networkSay("Код участника изменён. Подключитесь к комнате повторно.");
    }
  });
  document.getElementById("learner-room-disconnect").addEventListener("click", function () {
    if (networkConnection) networkConnection.close();
    networkConnection = null;
    if (window.PP_CLASSROOM_NETWORK) window.PP_CLASSROOM_NETWORK.clearLearnerRoom();
    teamInfo = null; teamInfoReceived = false; learnerTasks = null; learnerTasksReceived = false; networkStudentCode = "";
    renderTeamInfo(); renderTaskInfo();
    networkSay("Сетевое подключение отключено.");
  });
  try {
    networkApiInput.value = localStorage.getItem("pp-classroom-api-url-v1") || "";
    var query = new URLSearchParams(window.location.search);
    if (query.get("room")) roomCodeInput.value = query.get("room").toUpperCase();
    if (query.get("server")) networkApiInput.value = query.get("server");
  } catch (error) {}
  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 20000) { assignment = null; render(); say("Файл задания превышает 20 КБ.", true); fileInput.value = ""; return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        assignment = validAssignment(JSON.parse(String(reader.result || "")));
        render(); say("Задание загружено и проверено. Введите свой условный код.");
      } catch (error) { assignment = null; render(); say(error.message || "Не удалось прочитать файл задания.", true); }
      finally { fileInput.value = ""; }
    };
    reader.onerror = function () { say("Не удалось прочитать файл.", true); fileInput.value = ""; };
    reader.readAsText(file, "utf-8");
  });
  startButton.addEventListener("click", function () {
    if (!assignment) { say("Сначала загрузите файл задания.", true); return; }
    var code = String(codeInput.value || "").trim();
    if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) { say("Введите условный код: до 24 букв, цифр, точки, дефиса или подчёркивания.", true); codeInput.focus(); return; }
    var selectedMode = document.querySelector('input[name="learner-mode"]:checked');
    var payload = Object.assign({}, assignment, { mode: selectedMode ? selectedMode.value : assignment.mode });
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      sessionStorage.setItem("pp-learner-code-v1", code);
    } catch (error) { say("Браузер не разрешил временно сохранить задание. Проверьте настройки хранения сайта.", true); return; }
    say("Задание открывается. Удачной работы.");
    window.location.href = "scenarios.html?learnerAssignment=1";
  });
  document.getElementById("learner-clear").addEventListener("click", function () {
    assignment = null; codeInput.value = "";
    if (networkConnection) networkConnection.close(); networkConnection = null;
    if (window.PP_CLASSROOM_NETWORK) window.PP_CLASSROOM_NETWORK.clearLearnerRoom();
    try { sessionStorage.removeItem(STORAGE_KEY); sessionStorage.removeItem("pp-learner-code-v1"); } catch (error) {}
    render(); say("Загруженное задание и код очищены.");
  });
  render();
})();