(function () {
  "use strict";
  var root = document.getElementById("tp-lesson-builder");
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var duration = $("tl-duration"), topic = $("tl-topic"), level = $("tl-level");
  var group = $("tl-group"), title = $("tl-title"), scenarioBox = $("tl-scenarios");
  var testSelect = $("tl-test"), planBox = $("tl-plan"), status = $("tl-status");
  var scenarios = [], tests = [], topics = [], currentStages = [];
  var storageKey = "pp-teacher-lesson-plan-v1";
  var acknowledgedRaw = null;
  var saving = false;
  var templates = {
    "45": [
      ["Организационный момент", "Цель, правила безопасности, порядок работы и критерии оценки.", 3, "teachers.html"],
      ["Краткая теория и нормативная основа", "Разберите ключевые правила выбранной темы и границы первой помощи.", 7, "npa.html"],
      ["Показ алгоритма", "Преподаватель демонстрирует последовательность действий и типичные ошибки.", 8, "alg.html"],
      ["Практическая отработка", "Работа в парах или малых группах. Решите выбранные ситуационные задачи.", 17, "scenarios.html"],
      ["Контроль знаний", "Пройдите выбранный тест и разберите ошибки по пояснениям.", 7, "tests.html"],
      ["Подведение итогов", "Зафиксируйте вопросы, темы для повторения и домашнее задание.", 3, "glossary.html"]
    ],
    "90": [
      ["Введение и входная диагностика", "Обозначьте цели занятия, правила и начальный уровень группы.", 5, "teachers.html"],
      ["Нормативная и теоретическая часть", "Разберите правовые основания и ключевые правила выбранной темы.", 12, "npa.html"],
      ["Показ и обсуждение алгоритма", "Покажите порядок действий, условия выбора и критические ошибки.", 15, "alg.html"],
      ["Практическая отработка ситуаций", "Отработайте выбранные задачи с наблюдением преподавателя и обратной связью.", 32, "scenarios.html"],
      ["Контроль знаний и разбор ошибок", "Выполните тест, обсудите обоснование правильных решений.", 16, "tests.html"],
      ["Закрепление и итог", "Повторите слабые места, сформулируйте выводы и задание для самостоятельной работы.", 10, "glossary.html"]
    ]
  };
  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function say(message) { if (status) status.textContent = message; }
  function selectedScenarios() {
    return Array.prototype.slice.call(scenarioBox.querySelectorAll("input[type=checkbox]:checked"))
      .map(function (input) { return input.value; });
  }
  function renderScenarios(preselect) {
    var chosen = Array.isArray(preselect) ? preselect : null;
    var maxLevel = Number(level.value) || 2;
    var list = scenarios.filter(function (item) { return item.topic === topic.value && Number(item.level || 1) <= maxLevel; });
    if (!list.length) { scenarioBox.textContent = "Для этой темы и уровня задачи не найдены."; return; }
    scenarioBox.innerHTML = list.map(function (item, index) {
      var checked = chosen !== null ? chosen.indexOf(item.id) !== -1 : index < 2;
      return '<label class="tp-scenario-pick"><input type="checkbox" value="' + esc(item.id) + '"' +
        (checked ? " checked" : "") + '><span><strong>' + esc(item.title) + '</strong><br><span>' +
        esc(item.description || "") + '</span></span></label>';
    }).join("");
  }
  function selectedTopicTitle() {
    var item = topics.find(function (x) { return x.id === topic.value; });
    return item ? item.title : "Первая помощь";
  }
  function makeStages(minutes) {
    var source = templates[String(minutes)] || templates["45"];
    var selected = selectedScenarios().map(function (id) { return scenarios.find(function (s) { return s.id === id; }); }).filter(Boolean);
    var test = tests.find(function (x) { return x.file === testSelect.value; });
    return source.map(function (row, index) {
      var description = row[1];
      if (index === 3 && selected.length) description += " Задачи: " + selected.map(function (s) { return s.title; }).join("; ") + ".";
      if (index === 3 && !selected.length) description += " Добавьте задачи в блоке выбора материалов.";
      if (index === 4 && test) description += " Тест: " + test.title + ".";
      return { title: row[0], description: description, minutes: row[2], href: index === 4 && test ? "tests.html?set=" + (tests.indexOf(test)+1) : row[3] };
    });
  }
  function getPlan() {
    var total = currentStages.reduce(function (sum, stage) { return sum + (Number(stage.minutes) || 0); }, 0);
    return { version: 1, title: title.value.trim() || "Занятие по первой помощи", group: group.value.trim(),
      duration: Number(duration.value), topic: topic.value, topicTitle: selectedTopicTitle(),
      level: Number(level.value), test: testSelect.value, scenarios: selectedScenarios(),
      stages: currentStages.map(function (s) { return { title: s.title, description: s.description, minutes: Number(s.minutes) || 0, href: s.href || "" }; }),
      total: total, savedAt: new Date().toISOString() };
  }
  function renderPlan() {
    if (!currentStages.length) { planBox.innerHTML = '<div class="tp-builder-empty">Выберите параметры и соберите план.</div>'; return; }
    var plan = getPlan();
    var cards = currentStages.map(function (stage, index) {
      return '<article class="tp-stage-card" data-stage="' + index + '">' +
        '<label class="tp-stage-minutes">Минуты<input type="number" min="1" max="180" data-field="minutes" value="' + esc(stage.minutes) + '"></label>' +
        '<div class="tp-stage-fields"><input type="text" maxlength="120" aria-label="Название этапа" data-field="title" value="' + esc(stage.title) + '">' +
        '<textarea maxlength="700" aria-label="Описание этапа" data-field="description">' + esc(stage.description) + '</textarea>' +
        '<a href="' + esc(stage.href || "teachers.html") + '">' + (stage.href === "scenarios.html" ? "Открыть ситуации" : /^tests\.html\?set=\d+$/.test(stage.href) ? "Открыть выбранный тест" : stage.href === "tests.html" ? "Открыть тесты" : stage.href === "npa.html" ? "НПА" : stage.href === "alg.html" ? "Алгоритм" : "Материалы") + '</a></div>' +
        '<div class="tp-stage-actions"><button type="button" data-action="up" aria-label="Переместить выше">↑ Выше</button><button type="button" data-action="down" aria-label="Переместить ниже">↓ Ниже</button><button type="button" data-action="remove">Удалить</button></div></article>';
    }).join("");
    planBox.innerHTML = cards + '<div class="tp-builder-total"><span>' + esc(plan.title) + (plan.group ? " · " + esc(plan.group) : "") +
      '</span><output id="tl-total" aria-live="polite">' + plan.total + " / " + plan.duration + " минут" + '</output></div>';
    updateTotal();
  }
  function updateTotal() {
    var total = currentStages.reduce(function (sum, s) { return sum + (Number(s.minutes) || 0); }, 0);
    var output = $("tl-total"), expected = Number(duration.value);
    if (output) output.textContent = total + " / " + expected + " минут";
    var valid = total === expected && currentStages.every(function (s) { return Number(s.minutes) > 0 && String(s.title).trim(); });
    if (output) output.style.color = valid ? "var(--pp-ink)" : "#c43d4b";
    return valid;
  }
  function generate() {
    currentStages = makeStages(Number(duration.value));
    renderPlan();
    say("План собран из выбранной темы, ситуационных задач и теста. Проверьте формулировки и распределение времени.");
  }
  function parseSavedPlan(raw) {
    var plan = JSON.parse(raw);
    if (!plan || !Array.isArray(plan.stages) || !plan.stages.length || plan.stages.length > 100 ||
        plan.stages.some(function (s) { return !s || typeof s !== "object" || Array.isArray(s); })) {
      throw new Error("Некорректный файл плана.");
    }
    return plan;
  }
  async function save() {
    if (saving) return;
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    var plan = getPlan();
    if (!updateTotal()) { say("Сумма времени должна точно совпадать с продолжительностью занятия; у каждого этапа должно быть название и не менее 1 минуты."); return; }
    saving = true; $("tl-save").disabled = true;
    try {
      var previous = localStorage.getItem(storageKey);
      if (previous !== null) {
        try { parseSavedPlan(previous); }
        catch (e) {
          say("Сохранённый план повреждён и не перезаписан. Скачайте сохранённую копию для восстановления или новый план отдельно.");
          return;
        }
        if (previous !== acknowledgedRaw && !window.confirm("В браузере уже есть другой сохранённый план. Заменить его текущим черновиком? Если не уверены, отмените и скачайте сохранённую копию.")) {
          say("Замена отменена. Сохранённый план и текущий черновик не изменены.");
          return;
        }
      } else if (acknowledgedRaw !== null && !window.confirm("Сохранённый план был удалён в другой вкладке. Сохранить текущий черновик заново?")) {
        say("Сохранение отменено; черновик не изменён."); return;
      }
      var payload = JSON.stringify(plan);
      function commit() {
        if (localStorage.getItem(storageKey) !== previous) {
          say("План изменился в другой вкладке во время сохранения. Черновик остался на экране. Повторите сохранение после проверки копии.");
          return;
        }
        localStorage.setItem(storageKey, payload);
        acknowledgedRaw = payload;
        say("План сохранён в локальном хранилище этого браузера.");
      }
      if (navigator.locks && navigator.locks.request) await navigator.locks.request(storageKey, commit);
      else commit();
    }
    catch (e) { say("Браузер не разрешил сохранение. Используйте «Скачать JSON» для резервной копии."); }
    finally { saving = false; $("tl-save").disabled = false; }
  }
  function applyPlan(plan) {
    if (!plan || !Array.isArray(plan.stages) || !plan.stages.length || plan.stages.length>100) throw new Error("Некорректный файл плана.");
    duration.value = String(plan.duration === 90 ? 90 : 45);
    if (topics.some(function (x) { return x.id === plan.topic; })) topic.value = plan.topic;
    level.value = String([1, 2, 3].indexOf(Number(plan.level)) >= 0 ? Number(plan.level) : 2);
    group.value = String(plan.group || ""); title.value = String(plan.title || "");
    if (plan.test === "" || tests.some(function (x) { return x.file === plan.test; })) testSelect.value = plan.test;
    renderScenarios(Array.isArray(plan.scenarios) ? plan.scenarios : undefined);
    currentStages = plan.stages.map(function (s) { return { title: String(s.title || ""), description: String(s.description || ""),
      minutes: Math.max(1, Math.min(180, Number(s.minutes) || 1)), href: typeof s.href==="string" && /^(?:(?:teachers|alg|scenarios|npa|glossary)\.html|tests\.html(?:\?set=\d{1,3})?)$/.test(s.href) ? s.href : "teachers.html" }; });
    renderPlan(); say("Сохранённый план загружен. Проверьте сумму времени перед печатью.");
  }
  function download(name, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }
  topic.addEventListener("change", function () { renderScenarios(); });
  level.addEventListener("change", function () { renderScenarios(); });
  $("tl-generate").addEventListener("click", generate);
  $("tl-add-stage").addEventListener("click", function () {
    currentStages.push({ title: "Новый этап", description: "Уточните содержание и длительность.", minutes: 5, href: "teachers.html" });
    renderPlan(); say("Этап добавлен. Скорректируйте минуты так, чтобы общая сумма совпала с продолжительностью занятия.");
  });
  planBox.addEventListener("input", function (event) {
    var card = event.target.closest("[data-stage]"); if (!card) return;
    var index = Number(card.dataset.stage), field = event.target.dataset.field;
    if (!currentStages[index] || !field) return;
    currentStages[index][field] = field === "minutes" ? Number(event.target.value) : event.target.value;
    updateTotal();
  });
  planBox.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]"); if (!button) return;
    var card = button.closest("[data-stage]"), index = Number(card.dataset.stage), action = button.dataset.action;
    if (action === "remove") currentStages.splice(index, 1);
    if (action === "up" && index > 0) { var prev = currentStages[index - 1]; currentStages[index - 1] = currentStages[index]; currentStages[index] = prev; }
    if (action === "down" && index < currentStages.length - 1) { var next = currentStages[index + 1]; currentStages[index + 1] = currentStages[index]; currentStages[index] = next; }
    renderPlan();
  });
  $("tl-save").addEventListener("click", save);
  $("tl-load").addEventListener("click", function () {
    if (saving) return;
    try { var raw = localStorage.getItem(storageKey); if (raw === null) { say("В этом браузере нет сохранённого плана."); return; } applyPlan(parseSavedPlan(raw)); acknowledgedRaw = raw; }
    catch (e) { say("Не удалось загрузить сохранённый план: " + e.message); }
  });
  $("tl-recover-store").addEventListener("click", function () {
    try {
      var raw = localStorage.getItem(storageKey);
      if (raw === null) { say("В этом браузере нет сохранённого плана."); return; }
      download("plan-saved-recovery.json", raw, "application/json;charset=utf-8");
      say("Сохранённая копия скачана без изменений.");
    } catch (e) { say("Не удалось прочитать сохранённую копию."); }
  });
  window.addEventListener("storage", function (event) {
    if (event.key === storageKey || event.key === null) say("Сохранённый план изменился в другой вкладке. Текущий черновик не изменён; перед заменой проверьте копию.");
  });
  $("tl-export").addEventListener("click", function () {
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    var plan = getPlan();
    if (!updateTotal()) { say("Скорректируйте минуты: сумма должна точно равняться продолжительности."); return; }
    download("plan-pervaya-pomoshch.json", JSON.stringify(plan, null, 2), "application/json;charset=utf-8");
    say("JSON-файл плана подготовлен для скачивания.");
  });
  function clearPrintFields() {
    planBox.querySelectorAll(".tp-print-field").forEach(function (field) { field.remove(); });
  }
  function preparePrintFields() {
    clearPrintFields();
    planBox.querySelectorAll(".tp-stage-card [data-field]").forEach(function (field) {
      var kind = field.getAttribute("data-field");
      var copy = document.createElement(kind === "description" ? "p" : "span");
      copy.className = "tp-print-field";
      copy.setAttribute("data-print-field", kind);
      copy.textContent = field.value;
      field.insertAdjacentElement("afterend", copy);
    });
  }
  $("tl-print").addEventListener("click", function () {
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    if (!updateTotal()) { say("Перед печатью сумма минут должна точно совпадать с продолжительностью."); return; }
    preparePrintFields();
    document.body.classList.add("print-lesson"); window.print();
  });
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-lesson");
    clearPrintFields();
  });
  Promise.all([
    window.PP_TRUST.data("scenarios/index.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить банк ситуаций."); return r.json(); }),
    window.PP_TRUST.data("scenarios/bank.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить список тематических блоков."); return r.json(); }),
    window.PP_TRUST.data("tests/index.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить список тестов."); return r.json(); })
  ]).then(function (data) {
    scenarios = Array.isArray(data[0].items) ? data[0].items : [];
    tests = Array.isArray(data[2].tests) ? data[2].tests : [];
    topics = (data[1].topics || []).slice();
    topic.innerHTML = topics.map(function (item) { return '<option value="' + esc(item.id) + '">' + esc(item.title) + '</option>'; }).join("");
    testSelect.innerHTML = '<option value="">Без отдельного теста</option>' + tests.map(function (item) {
      return '<option value="' + esc(item.file) + '">' + esc(item.title) + ' · ' + esc(item.count) + ' вопросов</option>';
    }).join("");
    if (topics.some(function (x) { return x.id === "bleed"; })) topic.value = "bleed";
    if (tests.some(function (x) { return x.file === "test-04-krovotecheniya.json"; })) testSelect.value = "test-04-krovotecheniya.json";
    renderScenarios(); say("Материалы загружены. Выберите тему, уровень и задачи, затем соберите план.");
    try { var saved = localStorage.getItem(storageKey); if (saved) say("Есть сохранённый план. Нажмите «Загрузить сохранённый», чтобы продолжить работу."); } catch (e) {}
  }).catch(function (error) {
    topic.innerHTML = '<option value="bleed">Кровотечения</option>';
    scenarioBox.textContent = "Не удалось загрузить банк ситуаций. Проверьте соединение и обновите страницу.";
    testSelect.innerHTML = '<option value="">Список тестов недоступен</option>';
    say(error.message + " Конструктор можно использовать после восстановления доступа к материалам.");
  });
})();
