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
  var storageBaseline = null, storageBlocked = false, importing = false, writePending=false, draftRevision=0, cleanDraftRevision=0;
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

  function localeText(ru,en,zh){var lang=document.documentElement.lang;return lang==="en"?en:lang==="zh"?zh:ru;}
  function restoreActionFocus(wasFocused,target){if(wasFocused&&document.activeElement===document.body&&target&&target.isConnected&&!target.disabled&&target.getClientRects().length)target.focus();}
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

  function sameValue(a,b) {
    if (a===b) return true;
    if (!a || !b || typeof a!=="object" || typeof b!=="object" || Array.isArray(a)!==Array.isArray(b)) return false;
    var keys=Object.keys(a), expected=Object.keys(b);
    return keys.length===expected.length && keys.every(function(k){return Object.prototype.hasOwnProperty.call(b,k) && sameValue(a[k],b[k]);});
  }
  function parseStoredTemplates(raw) {
      if(raw===null)return [];
      var parsed=JSON.parse(raw);
      if(raw!==JSON.stringify(parsed)&&raw!==JSON.stringify(parsed,null,2)&&raw!==JSON.stringify(parsed,null,2)+"\n")throw new Error("Неизменённый JSON комплекта не распознан.");
      if (!parsed || parsed.version!==1 || !Array.isArray(parsed.templates) || parsed.templates.some(function(item){return !item || typeof item!=="object" || Array.isArray(item) || typeof item.id!=="string" || !item.id || typeof item.title!=="string" || !Array.isArray(item.casualties);})) throw new Error("Повреждённый комплект.");
      if(new Set(parsed.templates.map(function(item){return item.id;})).size!==parsed.templates.length)throw new Error("Повторяющиеся коды шаблонов.");
      // Preserve any legacy byte representation that normalization would lose.
      var normalized=parsed.templates.map(function (item) { return normalizeTemplate(item, true); });
      if (Object.keys(parsed).some(function(k){return k!=="version" && k!=="templates";}) ||
          parsed.templates.some(function(item,i){return Object.keys(item).some(function(k){return !Object.prototype.hasOwnProperty.call(normalized[i],k)||!sameValue(item[k],normalized[i][k]);});})) throw new Error("Комплект содержит повреждённые или неизвестные поля.");
      return normalized;
  }
  function readStore() {
    try {
      storageBaseline=localStorage.getItem(STORAGE_KEY);
      return parseStoredTemplates(storageBaseline);
    } catch(error) {
      storageBlocked=true;
      return [];
    }
  }

  async function writeStore(next, committed, guard) {
    if(storagePending())return false;
    if (storageBlocked) { say("Сохранённый комплект повреждён или недоступен. Исходная копия не перезаписана; скачайте текущий черновик отдельно.",true); return false; }
    var locks;
    try { locks=navigator.locks; } catch(e){ locks=null; }
    if(!locks||typeof locks.request!=="function"){say("Безопасная блокировка сохранения недоступна. Исходная копия не изменена; скачайте текущий черновик JSON.",true);return false;}
    var expected=storageBaseline;
    setStoragePending(true);
    say("Ожидается безопасная блокировка сохранения. Черновик можно скачать.");
    try{
      return await locks.request(STORAGE_KEY,{mode:"exclusive"},function(){
        // Check the exact observed bytes inside the inter-tab lock. Older tabs
        // that do not use the lock cannot be claimed to participate.
        if(guard&&!guard()){say("Черновик изменился во время ожидания сохранения. Повторите действие.",true);return false;}
        try {
          if(localStorage.getItem(STORAGE_KEY)!==expected||storageBaseline!==expected){say("Комплект изменён в другой вкладке. Скачайте черновик JSON и обновите страницу, чтобы не потерять данные.",true);return false;}
          if(new Set(next.map(function(item){return item.id;})).size!==next.length){say("Повторился код шаблона. Повторите действие.",true);return false;}
          var raw=JSON.stringify({version:1,templates:next});
          localStorage.setItem(STORAGE_KEY,raw);
          // Do not publish a changed saved-template list or clean draft until
          // the exact serialized value is observed inside the shared lock.
          var observed;
          try{observed=localStorage.getItem(STORAGE_KEY);}catch(error){observed=undefined;}
          if(observed!==raw){say(localeText("Сохранение не подтверждено. Текущий черновик не сброшен; скачайте JSON перед выходом.","Save not confirmed. The current draft has not been reset; download JSON before leaving.","保存未确认。当前草稿尚未重置；离开前请下载 JSON。"),true);return false;}
          storageBaseline=raw;templates=next;
        } catch(error) {say("Не удалось сохранить конструктор в этом браузере. Исходный комплект не заменён. Освободите место или скачайте JSON-копию.",true);return false;}
        document.dispatchEvent(new CustomEvent("pp:templates-change"));
        if(committed)committed();
        return true;
      });
    }catch(error){say("Безопасная блокировка сохранения отклонена. Исходный комплект не заменён; скачайте JSON.",true);return false;}
    finally{setStoragePending(false);}
  }
  function setStoragePending(value){
    writePending=value;root.dataset.storagePending=String(value);
    $("ib-save").disabled=value||!catalogReady;$("ib-import").disabled=value;
    root.querySelectorAll('[data-template-action="duplicate"],[data-template-action="delete"]').forEach(function(button){button.disabled=value;});
  }
  function storagePending(){
    if(!writePending)return false;
    say("Предыдущее сохранение ещё выполняется. Черновик не изменён.",true);return true;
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
      return '<div class="ib-casualty"><span><strong>Участник ' + (index + 1) + '</strong><small>Учебная ситуация из проверенного банка</small></span><select data-casualty-index="' + index + '" aria-label="' + localeText("Ситуация участника ","Participant scenario ","参与者情景 ") + (index + 1) + '">' + options + '</select><button type="button" class="ib-icon-button" data-remove-casualty="' + index + '" aria-label="' + localeText("Удалить участника ","Remove participant ","删除参与者 ") + (index + 1) + '">×</button></div>';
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
      return '<article class="ib-event-row" data-event-row="' + index + '"><label><span>Минута от начала</span><input type="number" min="0" max="240" step="1" value="' + esc(event.minute) + '" data-event-minute="' + index + '" aria-label="' + localeText("Минута от начала, вводная ","Event minute from start ","事件开始分钟 ") + (index + 1) + '"></label><label class="ib-event-text"><span>Вводная для преподавателя</span><input type="text" maxlength="180" value="' + esc(event.text) + '" data-event-text="' + index + '" aria-label="' + localeText("Вводная для преподавателя ","Instructor event ","教师事件 ") + (index + 1) + '" placeholder="Например: прибыл дополнительный участник"></label><button type="button" class="ib-icon-button" data-remove-event="' + index + '" aria-label="' + localeText("Удалить вводную ","Remove event ","删除事件 ") + (index + 1) + '">×</button></article>';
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
      draft.events[index].minute = minute.value === "" ? NaN : Number(minute.value);
      draft.events[index].text = text.value.slice(0, 180);
    });
  }

  function renderSaved() {
    var box = $("ib-saved");
    if (!box) return;
    if (!templates.length) {
      box.innerHTML = '<div class="ib-empty">Сохранённых шаблонов пока нет. Создайте первый учебный сценарий выше.</div>';
      return;
    }
    box.innerHTML = templates.slice().sort(function (a, b) { return String(b.savedAt).localeCompare(String(a.savedAt)); }).map(function (item,index) {
      var safe = normalizeTemplate(item, true),label=(index+1)+": "+safe.title;
      var launch = "scenarios.html?customIncident=" + encodeURIComponent(safe.id);
      return '<article class="ib-saved-card"><div class="ib-saved-main"><h4>' + esc(safe.title) + '</h4><p>' + esc(safe.briefing || "Без вводного описания") + '</p><small>' + safe.casualties.length + ' участников · ' + safe.events.length + ' вводных · команда ' + safe.teamSize + ' чел.</small></div><div class="ib-saved-actions"><button type="button" data-template-action="edit" data-template-id="' + esc(safe.id) + '" aria-label="' + esc(localeText("Изменить шаблон ","Edit template ","编辑模板 ")+label) + '">Изменить</button><button type="button" data-template-action="duplicate" data-template-id="' + esc(safe.id) + '" aria-label="' + esc(localeText("Копия шаблона ","Copy template ","复制模板 ")+label) + '">Копия</button><a class="btn" href="' + esc(launch) + '" aria-label="' + esc(localeText("Запустить шаблон ","Launch template ","启动模板 ")+label) + '">Запустить</a><button type="button" class="ib-danger" data-template-action="delete" data-template-id="' + esc(safe.id) + '" aria-label="' + esc(localeText("Удалить шаблон ","Delete template ","删除模板 ")+label) + '">Удалить</button></div></article>';
    }).join("");
  }

  function draftReady() {
    if (!catalogReady || !draft) { say("Дождитесь загрузки банка ситуаций.",true); return false; }
    syncForm();
    var errors=[];
    draft.events.forEach(function(event,index){
      if(!Number.isInteger(event.minute)||event.minute<0||event.minute>240)errors.push("Вводная №"+(index+1)+": укажите целую минуту от 0 до 240.");
      if(!event.text.trim())errors.push("Вводная №"+(index+1)+": заполните текст или удалите строку.");
    });
    if(errors.length){say(errors.join(" "),true);return false;}
    return true;
  }
  function save() {
    if (storagePending() || !draftReady()) return;
    var normalized = normalizeTemplate(draft, false);
    var errors = validate(normalized);
    if (errors.length) { say(errors.join(" "), true); return; }
    var now = new Date().toISOString();
    normalized.savedAt = now;
    var next=templates.slice();
    if (editingId) {
      normalized.id = editingId;
      var index = next.findIndex(function (item) { return item.id === editingId; });
      if (index >= 0) next[index] = normalized;
      else next.push(normalized);
    } else next.push(normalized);
    var revision=draftRevision,saveButton=$("ib-save"),restoreFocus=document.activeElement===saveButton;
    writeStore(next,function(){
      editingId = normalized.id;
      draft = normalizeTemplate(normalized, true);
      cleanDraftRevision=draftRevision;
      renderForm();
      renderSaved();
      say("Шаблон сохранён в этом браузере. Чтобы перенести его на другое устройство, скачайте JSON-копию.");
    },function(){return revision===draftRevision;}).then(function(){restoreActionFocus(restoreFocus,saveButton);});
  }

  function confirmDraftDiscard(){
    if(draftRevision===cleanDraftRevision)return true;
    if(window.confirm(localeText(
      "Заменить текущий черновик? Несохранённые изменения редактора будут потеряны. Сохранённые шаблоны не изменятся.",
      "Replace the current draft? Unsaved editor changes will be lost. Saved templates will not change.",
      "替换当前草稿？编辑器中未保存的修改将丢失，已保存的模板不会更改。")))return true;
    say(localeText("Действие отменено. Черновик и сохранённые шаблоны не изменены.","Action cancelled. Draft and saved templates are unchanged.","已取消操作。草稿和已保存的模板未更改。"));return false;
  }
  function reset() {
    draftRevision++;
    draft = emptyDraft();
    editingId = null;
    cleanDraftRevision=draftRevision;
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
    if (!draftReady()) return;
    var normalized = normalizeTemplate(draft, true);
    var errors = validate(normalized);
    if (errors.length) { say(errors.join(" "), true); return; }
    var payload = { kind: "pp-teacher-incident-template", version: 1, template: normalized };
    download("uchebnoe-proisshestvie.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
    say("JSON-копия шаблона подготовлена.");
  }

  function exportSavedTemplates(){
    try{
      var raw=localStorage.getItem(STORAGE_KEY);
      if(raw===null){say("Сохранённых шаблонов нет. Текущий черновик можно скачать отдельно.");return;}
      if(/[\ud800-\udfff]/u.test(raw)){
        download("incident-store-recovery.json",JSON.stringify({kind:"pp-teacher-raw-recovery",storageKey:STORAGE_KEY,raw:raw},null,2),"application/json;charset=utf-8");
        say("Сохранённая строка содержит повреждённые символы. Скачан контейнер восстановления JSON с исходной строкой. Хранилище не изменено.",true);return;
      }
      var compatible=false;
      if(catalogReady){
        try{
          var normalized=parseStoredTemplates(raw),originals=JSON.parse(raw).templates;
          compatible=normalized.length>0&&normalized.length<=100&&new TextEncoder().encode(raw).length<=1024*1024&&normalized.every(function(item,i){
            return sameValue(item,originals[i])&&item.version===1&&typeof item.savedAt==="string"&&Number.isFinite(Date.parse(item.savedAt))&&validate(item).length===0;
          });
        }catch(e){}
      }
      download(compatible?"uchebnye-proisshestviya-backup.json":"incident-store-recovery.txt",raw,compatible?"application/json;charset=utf-8":"text/plain;charset=utf-8");
      say(compatible?"Скачана копия всех сохранённых шаблонов на момент чтения. Импорт этого файла добавит отдельные копии, не заменяя старые шаблоны.":"Скачан исходный сохранённый текст для восстановления. Автоматический импорт может быть недоступен (формат, каталог или размер комплекта). Хранилище не изменено.",!compatible);
    }catch(e){say("Не удалось прочитать сохранённый комплект. Текущий черновик можно скачать отдельно.",true);}
  }
  function importFile(file) {
    if (!file || importing || storagePending()) return;
    if (!catalogReady) { say("Сначала дождитесь загрузки каталога.",true); return; }
    var size=file.size;
    if (!Number.isSafeInteger(size) || size < 1 || size > 1024 * 1024) { say("Файл пуст или слишком большой. Максимальный размер — 1 МБ.", true); return; }
    importing=true;
    var reader = new FileReader();
    reader.onload = async function () {
      try {
        var bytes=reader.result;
        if (!(bytes instanceof ArrayBuffer) || bytes.byteLength!==size) throw new Error(localeText(
          "Размер прочитанного файла не совпадает с выбранным.","The size of the file read does not match the selected file.","读取的文件大小与所选文件不一致。"));
        var raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes), data=JSON.parse(raw);
        if(raw!==JSON.stringify(data) && raw!==JSON.stringify(data,null,2) && raw!==JSON.stringify(data,null,2)+"\n")throw new Error("Импортируйте неизменённый JSON-экспорт конструктора.");
        var incoming = data && data.kind === "pp-teacher-incident-template" && data.version===1 && Object.keys(data).length===3 ? [data.template] :
          data && data.version === 1 && Array.isArray(data.templates) && Object.keys(data).length===2 ? data.templates : [];
        if (!incoming.length || incoming.length>100) throw new Error("Это не JSON-копия конструктора комплексных происшествий (до 100 шаблонов).");
        var imported = [];
        incoming.forEach(function (item) {
          if(!item || item.version!==1 || typeof item.id!=="string" || !item.id || typeof item.savedAt!=="string" || !Number.isFinite(Date.parse(item.savedAt)))throw new Error("Неполный или неподдерживаемый шаблон.");
          var same=normalizeTemplate(item,true);
          if(!sameValue(item,same))throw new Error("Шаблон содержит неподдерживаемые поля или значения.");
          var normalized = normalizeTemplate(item, false);
          var errors = validate(normalized);
          if (errors.length) throw new Error(errors.join(" "));
          imported.push(normalized);
        });
        await writeStore(templates.concat(imported),function(){
          renderSaved();
          say("Импортировано шаблонов: " + imported.length + ". Исходные данные не изменены.");
        });
      } catch (error) {
        say("Не удалось импортировать файл: " + error.message, true);
      } finally { importing=false; $("ib-import-file").value = ""; }
    };
    reader.onerror = reader.onabort = function () { importing=false; $("ib-import-file").value=""; say("Не удалось прочитать выбранный файл.", true); };
    reader.readAsArrayBuffer(file);
  }

  function printCurrent() {
    if (!draftReady()) return;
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
  $("ib-new").addEventListener("click",function(){if(confirmDraftDiscard())reset();});
  $("ib-export").addEventListener("click", exportCurrent);
  $("ib-export-all").addEventListener("click", exportSavedTemplates);
  $("ib-print").addEventListener("click", printCurrent);
  $("ib-import").addEventListener("click", function () { $("ib-import-file").click(); });
  $("ib-import-file").addEventListener("change", function () { importFile(this.files && this.files[0]); });
  $("ib-add-casualty").addEventListener("click", function () {
    syncForm();
    if (draft.casualties.length >= 5) { say("В одном учебном происшествии можно связать не более пяти ситуаций.", true); return; }
    draft.casualties.push({ scenarioId: scenarios[0] ? scenarios[0].id : "" });
    renderCasualties();
    var n=draft.casualties.length;$("ib-casualties").querySelector('[data-casualty-index="'+(n-1)+'"]').focus();
    say(localeText("Добавлена ситуация участника ","Added participant scenario ","已添加参与者情景 ")+n+".");
  });
  $("ib-casualties").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove-casualty]");
    if (!button) return;
    syncForm();
    if (draft.casualties.length <= 2) { say("Для комплексного происшествия нужны минимум две ситуации.", true); return; }
    var index=Number(button.getAttribute("data-remove-casualty"));draft.casualties.splice(index, 1);
    renderCasualties();
    $("ib-casualties").querySelector('[data-casualty-index="'+Math.min(index,draft.casualties.length-1)+'"]').focus();
    say(localeText("Ситуация удалена. Осталось: ","Scenario removed. Remaining: ","情景已删除。剩余：")+draft.casualties.length+".");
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
    var n=draft.events.length;$("ib-events").querySelector('[data-event-text="'+(n-1)+'"]').focus();
    say(localeText("Добавлена вводная ","Added event ","已添加事件 ")+n+".");
  });
  $("ib-events").addEventListener("click", function (event) {
    var button = event.target.closest("[data-remove-event]");
    if (!button) return;
    syncForm();
    var index=Number(button.getAttribute("data-remove-event"));draft.events.splice(index, 1);
    renderEvents();
    (draft.events.length?$("ib-events").querySelector('[data-event-text="'+Math.min(index,draft.events.length-1)+'"]'):$("ib-add-event")).focus();
    say(localeText("Вводная удалена. Осталось: ","Event removed. Remaining: ","事件已删除。剩余：")+draft.events.length+".");
  });
  $("ib-events").addEventListener("input", function (event) {
    var minute = event.target.closest("[data-event-minute]");
    var text = event.target.closest("[data-event-text]");
    if (minute) draft.events[Number(minute.getAttribute("data-event-minute"))].minute = minute.value === "" ? NaN : Number(minute.value);
    if (text) draft.events[Number(text.getAttribute("data-event-text"))].text = text.value.slice(0, 180);
  });
  $("ib-saved").addEventListener("click", function (event) {
    var button = event.target.closest("[data-template-action]");
    if (!button) return;
    var id = button.getAttribute("data-template-id");
    var item = templates.find(function (entry) { return entry.id === id; });
    if (!item) return;
    var action = button.getAttribute("data-template-action");
    if (action === "edit") {
      if(!confirmDraftDiscard())return;
      draftRevision++;
      editingId = item.id;
      draft = normalizeTemplate(item, true);
      cleanDraftRevision=draftRevision;
      renderForm();
      say("Шаблон открыт для редактирования. Сохраните изменения, чтобы обновить его.");
      root.scrollIntoView({ behavior: "auto", block: "start" });
    } else if (action === "duplicate") {
      var copy = normalizeTemplate(item, false);
      copy.title = (copy.title || "Происшествие").slice(0, 112) + " — копия";
      copy.savedAt = new Date().toISOString();
      var restoreFocus=document.activeElement===button;
      writeStore(templates.concat([copy]),function(){renderSaved();say("Создана отдельная копия шаблона.");}).then(function(committed){
        var target=committed?Array.from($("ib-saved").querySelectorAll('[data-template-action="edit"]')).find(function(el){return el.getAttribute("data-template-id")===copy.id;}):button;
        restoreActionFocus(restoreFocus,target);
      });
    } else if (action === "delete") {
      if (!window.confirm("Удалить сохранённый шаблон «" + item.title + "»?")) return;
      var next=templates.filter(function (entry) { return entry.id !== id; });
      var revision=draftRevision, restoreFocus=document.activeElement===button;
      writeStore(next,function(){
        var retainedDraft=false;
        if (editingId === id) {
          // Deleting a saved item authorizes deletion of that item, not of
          // unsaved editor changes made before or during the queued write.
          if(revision===draftRevision&&draftRevision===cleanDraftRevision)reset();
          else { editingId=null;draft.id="";$("ib-editing-label").textContent="Новый шаблон";retainedDraft=true; }
        }
        renderSaved();
        say(retainedDraft?localeText("Сохранённый шаблон удалён. Несохранённые правки остались в редакторе как новый черновик; сохраните его отдельно.","Saved template deleted. Unsaved edits remain in the editor as a new draft; save it separately.","已保存的模板已删除。未保存的修改仍在编辑器中，作为新草稿；请单独保存。") : "Шаблон удалён из локального хранилища.");
      }).then(function(committed){
        // Disabling the initiating button and rebuilding the cards can leave
        // keyboard focus on body. On refusal restore the same button; after
        // success move to a safe non-destructive action. Do not steal focus
        // from another control selected during the asynchronous write.
        if(!restoreFocus || document.activeElement!==document.body)return;
        var target=committed?($("ib-saved").querySelector('[data-template-action="edit"]')||$("ib-new")):button;
        if(target && target.isConnected && !target.disabled && target.getClientRects().length)target.focus();
      });
    }
  });

  root.addEventListener("input",function(event){if(event.target.id!=="ib-import-file")draftRevision++;},true);
  root.addEventListener("change",function(event){if(event.target.id!=="ib-import-file")draftRevision++;},true);
  document.addEventListener("pp:teacher-draft-check",function(event){
    if(!event.detail)return;
    event.detail.dirty=event.detail.dirty||draftRevision!==cleanDraftRevision;
    event.detail.pending=event.detail.pending||writePending||importing;
  });
  root.addEventListener("click",function(event){
    if(event.target.closest("#ib-add-casualty,#ib-add-event,[data-remove-casualty],[data-remove-event]"))draftRevision++;
  },true);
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

  templates = readStore();
  renderSaved();
  var indexResponse = window.PP && typeof window.PP.loadTeacherIndexResponse === "function" ?
    window.PP.loadTeacherIndexResponse("scenarios/index.json") : window.PP_TRUST.data("scenarios/index.json");
  indexResponse.then(function (response) {
    if (!response.ok) throw new Error("Не удалось загрузить банк ситуаций.");
    return response.json();
  }).then(function (data) {
    scenarios = Array.isArray(data.items) ? data.items.filter(function (item) { return item && item.id && item.title; }) : [];
    if (!scenarios.length) throw new Error("Банк ситуаций пуст.");
    catalogReady = true;
    draft = emptyDraft();
    renderForm();
    $("ib-save").disabled = false;
    $("ib-export").disabled = false;
    $("ib-print").disabled = false;
    say(storageBlocked ? "Сохранённый комплект повреждён или недоступен и не будет перезаписан. Вы можете подготовить черновик и скачать JSON-копию." : "Банк ситуаций загружен. Выберите от двух до пяти задач и составьте план происшествия.",storageBlocked);
  }).catch(function (error) {
    $("ib-save").disabled = true;
    $("ib-export").disabled = true;
    $("ib-print").disabled = true;
    say(error.message + " Конструктор пока недоступен.", true);
  });
})();
