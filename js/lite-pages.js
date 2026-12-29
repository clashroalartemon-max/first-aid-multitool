(function () {
  "use strict";
  var printBtn = document.getElementById("print-memo");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

  var list = document.getElementById("field-list");
  if (!list) return;
  var items = [
    ["home", "Главная открывается, видны три входа: на месте, учёба, занятие"],
    ["alg", "Алгоритм листается по шагам"],
    ["search", "Поиск находит «жгут» в режиме «по корню» по запросу «жгута»"],
    ["scene", "Открывается хотя бы одна учебная ситуация"],
    ["tool", "Метроном или таймер жгута запускается и останавливается"],
    ["offline", "После первого открытия страница алгоритма открывается без сети"],
    ["lesson", "Занятие на 45 минут читается и печатается"],
    ["memo", "Памятка помещается на один экран или один лист"]
  ];
  var key = "pp-field-check-20261225";
  var saved = {}, savedRaw = null;
  var storageFault = false;
  var status = document.getElementById("field-status");
  var warning = document.getElementById("field-storage-warning");
  var controls = {};

  function tr(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : document.documentElement.lang;
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }
  function read() {
    var raw = localStorage.getItem(key);
    savedRaw = raw;
    if (raw === null) return {};
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error("Invalid checklist");
    var allowed = items.map(function (item) { return item[0]; });
    if (Object.keys(parsed).some(function (id) {
      return allowed.indexOf(id) === -1 || typeof parsed[id] !== "boolean";
    })) throw Error("Invalid checklist field");
    return parsed;
  }
  function paint() {
    var n = items.filter(function (it) {
      if (controls[it[0]]) controls[it[0]].checked = saved[it[0]] === true;
      return saved[it[0]] === true;
    }).length;
    if (status) status.textContent = tr("Отмечено " + n + " из " + items.length + ".",
      "Checked " + n + " of " + items.length + ".", "已选 " + n + " / " + items.length + " 项。");
    if (warning) {
      warning.hidden = !storageFault;
      warning.textContent = storageFault ? tr("Не удалось прочитать или сохранить отметки. Сейчас изменения только в этой вкладке. Для явного восстановления используйте сброс.",
        "The checks could not be read or saved. Changes are local to this tab. Use Reset to explicitly recover.",
        "无法读取或保存勾选记录。更改仅在此选项卡中保留。使用重置明确恢复。") : "";
    }
  }
  function refresh() {
    if (!storageFault) {
      try { saved = read(); } catch (e) { storageFault = true; }
    }
    paint();
  }
  function withLock(action, rejected) {
    if (navigator.locks && navigator.locks.request) {
      // A refused lock is not an absent Web Locks implementation. Do not
      // silently perform an unlocked durable write after a lock refusal.
      try {
        navigator.locks.request(key, action).catch(function () { rejected(); });
      } catch (error) { rejected(); }
    } else action();
  }
  // The web page provides the exact same eight real controls in its initial
  // HTML, eliminating the empty checklist's late layout shift. Keep the
  // existing dynamic path for older bundled markup without these controls.
  var initial = Array.from(list.querySelectorAll('input[type="checkbox"][data-field-id]'));
  var staticReady = initial.length === items.length && items.every(function (it, index) {
    var input = initial[index];
    return input.getAttribute("data-field-id") === it[0] && input.parentElement.tagName === "LABEL" &&
      input.nextElementSibling && input.nextElementSibling.textContent === it[1];
  });
  if (!staticReady) list.replaceChildren();
  items.forEach(function (it, index) {
    var input;
    if (staticReady) input = initial[index];
    else {
      var li = document.createElement("li");
      var label = document.createElement("label");
      label.style.display = "flex";
      label.style.gap = "10px";
      label.style.alignItems = "flex-start";
      input = document.createElement("input");
      input.type = "checkbox";
      var span = document.createElement("span");
      span.textContent = it[1];
      label.appendChild(input);
      label.appendChild(span);
      li.appendChild(label);
      list.appendChild(li);
    }
    controls[it[0]] = input;
    input.addEventListener("change", function () {
      var next = input.checked;
      withLock(function () {
        if (!storageFault) {
          try { saved = read(); } catch (err) { storageFault = true; }
        }
        saved[it[0]] = next;
        if (!storageFault) {
          try {
            if (localStorage.getItem(key) !== savedRaw) throw Error("Checklist changed");
            var nextRaw = JSON.stringify(saved);
            localStorage.setItem(key, nextRaw);
            if (localStorage.getItem(key) !== nextRaw) throw Error("Write unconfirmed");
            savedRaw = nextRaw;
          } catch (err) { storageFault = true; }
        }
        paint();
      }, function () { saved[it[0]] = next; storageFault = true; paint(); });
    });
  });
  var reset = document.getElementById("field-reset");
  if (reset) reset.addEventListener("click", function () {
    withLock(function () {
      saved = {};
      try {
        localStorage.removeItem(key);
        if (localStorage.getItem(key) !== null) throw Error("Reset unconfirmed");
        savedRaw = null; storageFault = false;
      } catch (err) { storageFault = true; }
      paint();
    }, function () { saved = {}; storageFault = true; paint(); });
  });
  window.addEventListener("storage", function (e) { if (e.key === key || e.key === null) refresh(); });
  window.addEventListener("focus", refresh);
  refresh();
  // A static control is enabled only once its original storage/change
  // handler has been installed and the saved state has been painted.
  Object.keys(controls).forEach(function (id) { controls[id].disabled = false; });
})();
