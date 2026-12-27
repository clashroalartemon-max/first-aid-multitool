(function () {
  "use strict";

  var root = document.getElementById("tp-incident-builder");
  if (!root) return;

  var $ = function (id) { return document.getElementById(id); };
  var STORAGE_KEY = "pp-teacher-incidents-v1";
  var scenarios = [];
  var templates = [];
  var editingId = null;
  var draft = null;
  var catalogReady = false;
  var storedRaw = null;
  var storageLocked = false;
  var busy = false;
  var MAX_STORE = 2 * 1024 * 1024;
  var storageMessage = "";
  function storageButtons() {
    $("ib-save").disabled = !catalogReady || storageLocked || busy;
    $("ib-import").disabled = !catalogReady || storageLocked || busy;
    $("ib-new").disabled = busy;
    $("ib-refresh-store").hidden = !storageLocked;
    $("ib-recover-store").hidden = !storageLocked;
    $("ib-refresh-store").disabled = busy;
    $("ib-recover-store").disabled = busy;
    root.querySelectorAll("[data-template-action]").forEach(function (b) { b.disabled = busy || storageLocked; });
    root.querySelectorAll("#ib-saved a[data-incident-launch]").forEach(function (a) { a.hidden = storageLocked; });
  }
  function lockStorage(message) {
    storageLocked = true; storageMessage = message;
    storageButtons(); say(message, true);
  }
  function parseStore(raw) {
    if (raw === null) return [];
    if (raw.length > MAX_STORE) throw new Error("size");
    var data = JSON.parse(raw), ids = new Set();
    if (!data || data.version !== 1 || !Array.isArray(data.templates)) throw new Error("schema");
    data.templates.forEach(function (item) {
      // Preserve valid legacy records and their unknown optional fields exactly.
      if (!item || typeof item !== "object" || typeof item.id !== "string" ||
          !/^[a-zA-Z0-9_-]{1,120}$/.test(item.id) || ids.has(item.id) ||
          typeof item.title !== "string" || !Array.isArray(item.casualties) ||
          item.casualties.length < 2 || item.casualties.length > 5 ||
          !item.casualties.every(function (c) { return c && typeof c.scenarioId === "string" && c.scenarioId; })) throw new Error("record");
      ids.add(item.id);
    });
    return data.templates;
  }
  var status = $("ib-status");

  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function say(message, isError) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("is-error", !!isError);
  }

  function scenarioTitle(id) {
    var item = scenarios.find(function (entry) { return entry.id === id; });
    return item ? item.title : "Неизвестная ситуация";
  }

  function newId() {
    return "incident-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function emptyDraft() {
    return {
      version: 1,
      id: "",
      title: "",
      briefing: "",
      teamSize: 4,
      casualties: [
        { scenarioId: scenarios[0] ? scenarios[0].id : "" },
        { scenarioId: scenarios[1] ? scenarios[1].id : scenarios[0] ? scenarios[0].id : "" }
      ],
      roles: { coordinator: "1", emergency_contact: "2", access_guide: "3", recorder: "4" },
      resources: { communication: "unknown", first_aid_kit: "unknown", aed: "unknown", access: "unknown" },
      events: []
    };
  }

  function readStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var entries = parseStore(raw);
      storedRaw = raw; storageLocked = false; storageMessage = "";
      return entries;
    } catch (error) {
      lockStorage("Локальная копия недоступна или повреждена. Сохранение остановлено; исходные данные не изменены. Скачайте резервную копию.");
      return [];
    }
  }

  async function writeStore(next) {
    if (storageLocked || busy) return false;
    busy = true; storageButtons();
    function commit() {
      if (storageLocked || localStorage.getItem(STORAGE_KEY) !== storedRaw) {
        lockStorage("Список изменился в другой вкладке. Обновите список; ваш черновик сохранится на экране.");
        return false;
      }
      var payload = JSON.stringify({ version: 1, templates: next });
      if (payload.length > MAX_STORE) throw new Error("size");
      parseStore(payload);
      localStorage.setItem(STORAGE_KEY, payload);
      storedRaw = payload; templates = next;
      document.dispatchEvent(new CustomEvent("pp:templates-change"));
      return true;
    }
    try {
      return navigator.locks && navigator.locks.request ?
        await navigator.locks.request(STORAGE_KEY, commit) : commit();
    } catch (error) {
      say("Не удалось сохранить конструктор в этом браузере. Черновик остался на экране; скачайте JSON или освободите место.", true);
      return false;
    } finally { busy = false; storageButtons(); }
  }

  function normalizeTemplate(source, preserveId) {
    var item = source && typeof source === "object" ? source : {};
    var teamSize = Math.max(2, Math.min(8, Math.round(Number(item.teamSize) || 4)));
    var casualties = Array.isArray(item.casualties) ? item.casualties.slice(0, 5).map(function (entry) {
      return { scenarioId: String(entry && entry.scenarioId || "") };
    }) : [];
    var roles = {};
    ["coordinator", "emergency_contact", "access_guide", "recorder"].forEach(function (key) {
      var value = String(item.roles && item.roles[key] || "");
      roles[key] = /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= teamSize ? value : "";
    });
    var resources = {};
    ["communication", "first_aid_kit", "aed", "access"].forEach(function (key) {
      var value = String(item.resources && item.resources[key] || "unknown");
      resources[key] = ["unknown", "available", "unavailable"].indexOf(value) !== -1 ? value : "unknown";
    });
    var events = Array.isArray(item.events) ? item.events.slice(0, 30).map(function (entry, index) {
      return {
        minute: Math.max(0, Math.min(240, Math.round(Number(entry && entry.minute) || 0))),
        text: String(entry && entry.text || "").slice(0, 180),
        order: index
      };
    }).filter(function (entry) { return entry.text.trim(); }).sort(function (a, b) {
      return a.minute - b.minute || a.order - b.order;
    }).map(function (entry) { return { minute: entry.minute, text: entry.text }; }) : [];
    return {
      version: 1,
      id: preserveId && typeof item.id === "string" && item.id ? item.id : newId(),
      title: String(item.title || "").trim().slice(0, 120),
      briefing: String(item.briefing || "").slice(0, 600),
      teamSize: teamSize,
      casualties: casualties,
      roles: roles,
      resources: resources,
      events: events,
      savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString()
    };
  }

  function validate(item) {
    var errors = [];
    if (!item.title.trim()) errors.push("Укажите название происшествия.");
    if (item.casualties.length < 2 || item.casualties.length > 5) errors.push("Добавьте от 2 до 5 учебных ситуаций.");
    item.casualties.forEach(function (casualty, index) {
      if (!scenarios.some(function (entry) { return entry.id === casualty.scenarioId; })) {
        errors.push("Выберите ситуацию для участника " + (index + 1) + ".");
      }
    });
    if (item.events.length > 30) errors.push("Допускается не более 30 вводных событий.");
    item.events.forEach(function (event, index) {
      if (!event.text.trim()) errors.push("Заполните текст вводной №" + (index + 1) + " или удалите её.");
      if (event.minute < 0 || event.minute > 240) errors.push("Время вводной №" + (index + 1) + " должно быть от 0 до 240 минут.");
    });
    return errors;
  }

  function renderCasualties() {
    var box = $("ib-casualties");
    if (!box || !draft) return;
    var options = scenarios.map(function (item) {
      return '<option value="' + esc(item.id) + '">' + esc(item.title) + ' · ' + esc(item.level || "1") + '</option>';
    }).join("");
    box.innerHTML = draft.casualties.map(function (casualty, index) {
      return '<label class="ib-casualty"><span><strong>Участник ' + (index + 1) + '</strong><small>Учебная ситуация из проверенного банка</small></span><select data-casualty-index="' + index + '" aria-label="Ситуация участника ' + (index + 1) + '">' + options + '</select><button type="button" class="ib-icon-button" data-remove-casualty="' + index + '" aria-label="Удалить участника ' + (index + 1) + '">×</button></label>';
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("[data-casualty-index]"), function (select, index) {
      select.value = draft.casualties[index].scenarioId;
    });
    $("ib-casualty-count").value = String(draft.casualties.length);
  }

  function renderRoles() {
    var box = $("ib-roles");
    if (!box || !draft) return;
    var roles = [
      ["coordinator", "Координатор"],
      ["emergency_contact", "Связь с экстренными службами"],
      ["access_guide", "Встреча и сопровождение служб"],
      ["recorder", "Фиксация времени и событий"]
    ];
    var options = '<option value="">Не назначено</option>';
    for (var n = 1; n <= draft.teamSize; n++) options += '<option value="' + n + '">Участник ' + n + '</option>';
    box.innerHTML = roles.map(function (role) {
      return '<label class="ib-field"><span>' + role[1] + '</span><select data-role-key="' + role[0] + '">' + options + '</select></label>';
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("[data-role-key]"), function (select) {
      select.value = draft.roles[select.getAttribute("data-role-key")] || "";
    });
  }

  function renderResources() {
    var box = $("ib-resources");
    if (!box || !draft) return;
    var resources = [
      ["communication", "Средства связи"],
      ["first_aid_kit", "Аптечка первой помощи"],
      ["aed", "АНД (если доступен)"],
      ["access", "Доступ к месту происшествия"]
    ];
    var choices = '<option value="unknown">Не проверено</option><option value="available">Доступно</option><option value="unavailable">Недоступно</option>';
    box.innerHTML = resources.map(function (item) {
      return '<label class="ib-field"><span>' + item[1] + '</span><select data-resource-key="' + item[0] + '">' + choices + '</select></label>';
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("[data-resource-key]"), function (select) {
      select.value = draft.resources[select.getAttribute("data-resource-key")] || "unknown";
    });
  }

  function renderEvents() {
    var box = $("ib-events");
    if (!box || !draft) return;
    box.innerHTML = draft.events.length ? draft.events.map(function (event, index) {
      return '<article class="ib-event-row" data-event-row="' + index + '"><label><span>Минута от начала</span><input type="number" min="0" max="240" step="1" value="' + esc(event.minute) + '" data-event-minute="' + index + '"></label><label class="ib-event-text"><span>Вводная для преподавателя</span><input type="text" maxlength="180" value="' + esc(event.text) + '" data-event-text="' + index + '" placeholder="Например: прибыл дополнительный участник"></label><button type="button" class="ib-icon-button" data-remove-event="' + index + '" aria-label="Удалить вводную">×</button></article>';
    }).join("") : '<p class="ib-empty-inline">Пока нет запланированных вводных. Добавьте событие, чтобы раскрывать его во время миссии.</p>';
  }

  function renderForm() {
    if (!draft) return;
    $("ib-title").value = draft.title;
    $("ib-briefing").value = draft.briefing;
    $("ib-team-size").value = String(draft.teamSize);
    renderCasualties();
    renderRoles();
    renderResources();
    renderEvents();
    $("ib-editing-label").textContent = editingId ? "Редактирование сохранённого шаблона" : "Новый шаблон";
  }

  function syncForm() {
    if (!draft) return;
    draft.title = $("ib-title").value.slice(0, 120);
    draft.briefing = $("ib-briefing").value.slice(0, 600);
    draft.teamSize = Math.max(2, Math.min(8, Number($("ib-team-size").value) || 2));
    Array.prototype.forEach.call($("ib-casualties").querySelectorAll("[data-casualty-index]"), function (select) {
      var index = Number(select.getAttribute("data-casualty-index"));
      if (draft.casualties[index]) draft.casualties[index].scenarioId = select.value;
    });
    Array.prototype.forEach.call($("ib-roles").querySelectorAll("[data-role-key]"), function (select) {
      draft.roles[select.getAttribute("data-role-key")] = select.value;
    });
    Array.prototype.forEach.call($("ib-resources").querySelectorAll("[data-resource-key]"), function (select) {
      draft.resources[select.getAttribute("data-resource-key")] = select.value;
    });
    Array.prototype.forEach.call($("ib-events").querySelectorAll("[data-event-row]"), function (row) {
      var index = Number(row.getAttribute("data-event-row"));
      if (!draft.events[index]) return;
      var minute = row.querySelector("[data-event-minute]");
      var text = row.querySelector("[data-event-text]");
      draft.events[index].minute = Math.max(0, Math.min(240, Math.round(Number(minute.value) || 0)));
      draft.events[index].text = text.value.slice(0, 180);
    });
  }

  function renderSaved() {
    var box = $("ib-saved");
    if (!box) return;
    if (!templates.length) {
      box.innerHTML = storageLocked ? '<div class="ib-empty">Список недоступен. Исходная копия не изменена.</div>' : '<div class="ib-empty">Сохранённых шаблонов пока нет. Создайте первый учебный сценарий выше.</div>';
      return;
    }
    box.innerHTML = templates.slice().sort(function (a, b) { return String(b.savedAt).localeCompare(String(a.savedAt)); }).map(function (item) {
      var safe = normalizeTemplate(item, true);
      var launch = "scenarios.html?customIncident=" + encodeURIComponent(safe.id);
      return '<article class="ib-saved-card"><div class="ib-saved-main"><h4>' + esc(safe.title) + '</h4><p>' + esc(safe.briefing || "Без вводного описания") + '</p><small>' + safe.casualties.length + ' участников · ' + safe.events.length + ' вводных · команда ' + safe.teamSize + ' чел.</small></div><div class="ib-saved-actions"><button type="button" data-template-action="edit" data-template-id="' + esc(safe.id) + '">Изменить</button><button type="button" data-template-action="duplicate" data-template-id="' + esc(safe.id) + '">Копия</button><a class="btn" data-incident-launch href="' + esc(launch) + '">Запустить</a><button type="button" class="ib-danger" data-template-action="delete" data-template-id="' + esc(safe.id) + '">Удалить</button></div></article>';
    }).join("");
    storageButtons();
  }

  async function save() {
    if (!catalogReady || storageLocked || busy) return;
    syncForm();
    var normalized = normalizeTemplate(draft, false);
    var errors = validate(normalized);
    if (errors.length) { say(errors.join(" "), true); return; }
    var now = new Date().toISOString();
    normalized.savedAt = now;
    var next = templates.slice();
    if (editingId) {
      normalized.id = editingId;
      var index = templates.findIndex(function (item) { return item.id === editingId; });
      if (index >= 0) next[index] = normalized;
      else { lockStorage("Редактируемый шаблон больше не найден. Обновите список."); return; }
    } else next.push(normalized);
    if (!(await writeStore(next))) return;
    editingId = normalized.id;
    draft.id = normalized.id;
    draft.savedAt = normalized.savedAt;
    $("ib-editing-label").textContent = "Редактирование сохранённого шаблона";
    renderSaved();
    say("Шаблон сохранён в этом браузере. Чтобы перенести его на другое устройство, скачайте JSON-копию.");
  }

  function reset() {
    if (busy) return;
    draft = emptyDraft();
    editingId = null;
    renderForm();
    say("Создан новый черновик. Предыдущие сохранённые шаблоны не изменены.");
  }

  function download(name, content, type) {
    var url = URL.createObjectURL(new Blob([content], { type: type }));
    var link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportCurrent() {
    syncForm();
    var normalized = normalizeTemplate(draft, true);
    var errors = validate(normalized);
    if (errors.length) { say(errors.join(" "), true); return; }
    var payload = { kind: "pp-teacher-incident-template", version: 1, template: normalized };
    download("uchebnoe-proisshestvie.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    say("JSON-копия шаблона подготовлена.");
  }

  function importFile(file) {
    if (!file || storageLocked || busy || !catalogReady) return;
    if (file.size > 1024 * 1024) { say("Файл слишком большой. Максимальный размер — 1 МБ.", true); return; }
    var reader = new FileReader();
    busy = true; storageButtons();
    reader.onload = async function () {
      busy = false;
      try {
        var data = JSON.parse(String(reader.result || ""));
        var incoming = data && data.kind === "pp-teacher-incident-template" ? [data.template] :
          data && data.version === 1 && Array.isArray(data.templates) ? data.templates : [];
        if (!incoming.length) throw new Error("Это не JSON-копия конструктора комплексных происшествий.");
        var imported = [];
        incoming.forEach(function (item) {
          var normalized = normalizeTemplate(item, false);
          var errors = validate(normalized);
          if (errors.length) throw new Error(errors.join(" "));
          imported.push(normalized);
        });
        if (!(await writeStore(templates.concat(imported)))) return;
        renderSaved();
        say("Импортировано шаблонов: " + imported.length + ". Исходные данные не изменены.");
      } catch (error) {
        say("Не удалось импортировать файл: " + error.message, true);
      } finally { $("ib-import-file").value = ""; storageButtons(); }
    };
    reader.onerror = function () { busy = false; $("ib-import-file").value = ""; storageButtons(); say("Не удалось прочитать выбранный файл.", true); };
    reader.readAsText(file);
  }

  function printCurrent() {
    syncForm();
    var item = normalizeTemplate(draft, true);
    var errors = validate(item);
    if (errors.length) { say(errors.join(" "), true); return; }
    var roles = [
      ["Координатор", item.roles.coordinator],
      ["Связь с экстренными службами", item.roles.emergency_contact],
      ["Встреча и сопровождение служб", item.roles.access_guide],
      ["Фиксация времени и событий", item.roles.recorder]
    ];
    var resources = [
      ["Средства связи", item.resources.communication],
      ["Аптечка первой помощи", item.resources.first_aid_kit],
      ["АНД", item.resources.aed],
      ["Доступ к месту", item.resources.access]
    ];
    var stateLabels = { unknown: "Не проверено", available: "Доступно", unavailable: "Недоступно" };
    $("ib-print-sheet").innerHTML =
      '<header><h1>' + esc(item.title) + '</h1><p>' + esc(item.briefing) + '</p><p>Команда: ' + item.teamSize + ' человек · Участников происшествия: ' + item.casualties.length + '</p></header>' +
      '<h2>Учебные ситуации</h2><ol>' + item.casualties.map(function (c) { return '<li>' + esc(scenarioTitle(c.scenarioId)) + '</li>'; }).join("") + '</ol>' +
      '<h2>Распределение ролей</h2><ul>' + roles.map(function (r) { return '<li>' + esc(r[0]) + ': ' + (r[1] ? 'Участник ' + esc(r[1]) : "Не назначено") + '</li>'; }).join("") + '</ul>' +
      '<h2>Ресурсы и условия</h2><ul>' + resources.map(function (r) { return '<li>' + esc(r[0]) + ': ' + stateLabels[r[1]] + '</li>'; }).join("") + '</ul>' +
      '<h2>План вводных</h2><ol>' + (item.events.length ? item.events.map(function (e) { return '<li><strong>+' + e.minute + ' мин.</strong> ' + esc(e.text) + '</li>'; }).join("") : "<li>Нет запланированных вводных.</li>") + '</ol>' +
      '<p class="ib-print-note">Учебный организационный сценарий. Он не задаёт медицинскую сортировку, не изменяет клинические состояния и не заменяет утверждённые алгоритмы первой помощи.</p>';
    document.body.classList.add("print-incident-template");
    window.print();
  }

  $("ib-save").addEventListener("click", save);
  $("ib-new").addEventListener("click", reset);
  $("ib-export").addEventListener("click", exportCurrent);
  $("ib-print").addEventListener("click", printCurrent);
  $("ib-import").addEventListener("click", function () { $("ib-import-file").click(); });
  $("ib-import-file").addEventListener("change", function () { importFile(this.files && this.files[0]); });
  $("ib-add-casualty").addEventListener("click", function () {
    syncForm();
    if (draft.casualties.length >= 5) { say("В одном учебном происшествии можно связать не более пяти ситуаций.", true); return; }
    draft.casualties.push({ scenarioId: scenarios[0] ? scenarios[0].id : "" });
    renderCasualties();
  });
  $("ib-casualties").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove-casualty]");
    if (!button) return;
    syncForm();
    if (draft.casualties.length <= 2) { say("Для комплексного происшествия нужны минимум две ситуации.", true); return; }
    draft.casualties.splice(Number(button.getAttribute("data-remove-casualty")), 1);
    renderCasualties();
  });
  $("ib-casualties").addEventListener("change", function (event) {
    var select = event.target.closest("[data-casualty-index]");
    if (select && draft.casualties[Number(select.getAttribute("data-casualty-index"))]) {
      draft.casualties[Number(select.getAttribute("data-casualty-index"))].scenarioId = select.value;
    }
  });
  $("ib-team-size").addEventListener("change", function () {
    syncForm();
    renderRoles();
  });
  $("ib-add-event").addEventListener("click", function () {
    syncForm();
    if (draft.events.length >= 30) { say("Допускается не более 30 вводных событий.", true); return; }
    draft.events.push({ minute: draft.events.length ? draft.events[draft.events.length - 1].minute : 0, text: "" });
    renderEvents();
  });
  $("ib-events").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove-event]");
    if (!button) return;
    syncForm();
    draft.events.splice(Number(button.getAttribute("data-remove-event")), 1);
    renderEvents();
  });
  $("ib-events").addEventListener("input", function (event) {
    var minute = event.target.closest("[data-event-minute]");
    var text = event.target.closest("[data-event-text]");
    if (minute) draft.events[Number(minute.getAttribute("data-event-minute"))].minute = Math.max(0, Math.min(240, Math.round(Number(minute.value) || 0)));
    if (text) draft.events[Number(text.getAttribute("data-event-text"))].text = text.value.slice(0, 180);
  });
  $("ib-saved").addEventListener("click", async function (event) {
    if (storageLocked || busy) return;
    var button = event.target.closest("[data-template-action]");
    if (!button) return;
    var id = button.getAttribute("data-template-id");
    var item = templates.find(function (entry) { return entry.id === id; });
    if (!item) return;
    var action = button.getAttribute("data-template-action");
    if (action === "edit") {
      editingId = item.id;
      draft = normalizeTemplate(item, true);
      renderForm();
      say("Шаблон открыт для редактирования. Сохраните изменения, чтобы обновить его.");
      root.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (action === "duplicate") {
      var copy = normalizeTemplate(item, false);
      copy.title = (copy.title || "Происшествие").slice(0, 112) + " — копия";
      copy.savedAt = new Date().toISOString();
      if (await writeStore(templates.concat([copy]))) { renderSaved(); say("Создана отдельная копия шаблона."); }
    } else if (action === "delete") {
      if (!window.confirm("Удалить сохранённый шаблон «" + item.title + "»?")) return;
      if (!(await writeStore(templates.filter(function (entry) { return entry.id !== id; })))) return;
      if (editingId === id) reset();
      renderSaved();
      say("Шаблон удалён из локального хранилища.");
    }
  });

  $("ib-title").addEventListener("input", function () { if (draft) draft.title = this.value.slice(0, 120); });
  $("ib-briefing").addEventListener("input", function () { if (draft) draft.briefing = this.value.slice(0, 600); });
  $("ib-roles").addEventListener("change", function (event) {
    var select = event.target.closest("[data-role-key]");
    if (select && draft) draft.roles[select.getAttribute("data-role-key")] = select.value;
  });
  $("ib-resources").addEventListener("change", function (event) {
    var select = event.target.closest("[data-resource-key]");
    if (select && draft) draft.resources[select.getAttribute("data-resource-key")] = select.value;
  });

  window.addEventListener("afterprint", function () { document.body.classList.remove("print-incident-template"); });

  $("ib-recover-store").addEventListener("click", function () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) { say("Сохранённой локальной копии нет.", true); return; }
      download("incident-store-recovery.json", raw, "application/json;charset=utf-8");
      say("Исходная локальная копия скачана; она не была изменена.");
    } catch (error) { say("Не удалось прочитать исходную локальную копию.", true); }
  });
  $("ib-refresh-store").addEventListener("click", function () {
    if (busy) return;
    if (draft) syncForm();
    templates = readStore();
    if (!storageLocked) {
      editingId = null;
      if (draft) draft.id = "";
      $("ib-editing-label").textContent = "Черновик — новый шаблон";
      say("Список обновлён. Черновик остался на экране; сохранение создаст отдельный шаблон.");
    }
    renderSaved(); storageButtons();
  });
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY || event.key === null) {
      lockStorage("Список изменился в другой вкладке. Обновите список; ваш черновик сохранится на экране.");
    }
  });
  templates = readStore();
  renderSaved(); storageButtons();
  window.PP_TRUST.data("scenarios/index.json").then(function (response) {
    if (!response.ok) throw new Error("Не удалось загрузить банк ситуаций.");
    return response.json();
  }).then(function (data) {
    scenarios = Array.isArray(data.items) ? data.items.filter(function (item) { return item && item.id && item.title; }) : [];
    if (!scenarios.length) throw new Error("Банк ситуаций пуст.");
    catalogReady = true;
    draft = emptyDraft();
    renderForm();
    storageButtons();
    $("ib-export").disabled = false;
    $("ib-print").disabled = false;
    if (storageLocked) say(storageMessage, true);
    else say("Банк ситуаций загружен. Выберите от двух до пяти задач и составьте план происшествия.");
  }).catch(function (error) {
    $("ib-save").disabled = true;
    $("ib-export").disabled = true;
    $("ib-print").disabled = true;
    say(error.message + " Конструктор пока недоступен.", true);
  });
})();
