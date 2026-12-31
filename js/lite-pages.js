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
  var storageFault = false, readBlocked = false;
  var status = document.getElementById("field-status");
  var warning = document.getElementById("field-storage-warning");
  var controls = {};
  var actionSequence = 0, resetSettled = 0, pendingChecks = Object.create(null), settledChecks = Object.create(null);

  function tr(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : document.documentElement.lang;
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }
  function readRaw() {
    try { return localStorage.getItem(key); }
    catch (error) { readBlocked = true; throw error; }
  }
  function read() {
    var raw = readRaw();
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
      var pending = pendingChecks[it[0]];
      var checked = pending ? pending.next : saved[it[0]] === true;
      if (controls[it[0]]) controls[it[0]].checked = checked;
      return checked;
    }).length;
    if (status) status.textContent = tr("Отмечено " + n + " из " + items.length + ".",
      "Checked " + n + " of " + items.length + ".", "已选 " + n + " / " + items.length + " 项。");
    if (warning) {
      warning.hidden = !storageFault;
      warning.textContent = readBlocked ? tr("Не удалось прочитать или проверить прежние отметки. Приложение не удалит непрочитанную копию. Сброс очищает только временные отметки. Восстановите доступ к хранилищу и перезагрузите страницу для чтения копии; временные изменения будут потеряны.",
        "Could not read or verify the previous checklist. The unread copy will not be deleted by the app. Reset clears only temporary checks. Restore storage access and reload to read the copy; temporary changes will be lost.",
        "无法读取或确认之前保存的勾选记录。应用不会删除未读取的副本。重置仅清除临时勾选。恢复存储访问后重新加载页面；临时更改将丢失。") : storageFault ? tr("Не удалось прочитать или сохранить отметки. Сейчас изменения только в этой вкладке. Для явного восстановления используйте сброс.",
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
    var label = input.nextElementSibling;
    var shown = label && label.textContent;
    var localized = label && (shown === label.getAttribute("data-atlas-en") || shown === label.getAttribute("data-atlas-zh") || shown === label.getAttribute("data-atlas-ru"));
    return input.getAttribute("data-field-id") === it[0] && input.parentElement.tagName === "LABEL" &&
      label && (shown === it[1] || localized);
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
      var next = input.checked, intent = { seq: ++actionSequence, next: next };
      pendingChecks[it[0]] = intent;
      paint();
      function stale() { return intent.seq <= resetSettled || intent.seq < (settledChecks[it[0]] || 0); }
      function settle() {
        settledChecks[it[0]] = Math.max(settledChecks[it[0]] || 0, intent.seq);
        if (pendingChecks[it[0]] === intent) delete pendingChecks[it[0]];
        paint();
      }
      withLock(function () {
        if (stale()) { settle(); return; }
        if (!storageFault) {
          try { saved = read(); } catch (err) { storageFault = true; }
        }
        saved[it[0]] = next;
        if (!storageFault) {
          try {
            if (readRaw() !== savedRaw) throw Error("Checklist changed");
            var nextRaw = JSON.stringify(saved);
            localStorage.setItem(key, nextRaw);
            if (readRaw() !== nextRaw) throw Error("Write unconfirmed");
            savedRaw = nextRaw;
          } catch (err) { storageFault = true; }
        }
        settle();
      }, function () {
        if (!stale()) { saved[it[0]] = next; storageFault = true; }
        settle();
      });
    });
  });
  var reset = document.getElementById("field-reset");
  if (reset) reset.addEventListener("click", function () {
    var resetIntent = ++actionSequence;
    function settleReset() {
      if (resetIntent < resetSettled) return false;
      resetSettled = resetIntent;
      Object.keys(pendingChecks).forEach(function (id) {
        if (pendingChecks[id].seq <= resetIntent) delete pendingChecks[id];
      });
      return true;
    }
    withLock(function () {
      if (!settleReset()) return;
      saved = {};
      if (readBlocked) { storageFault = true; paint(); return; }
      try {
        localStorage.removeItem(key);
        if (localStorage.getItem(key) !== null) throw Error("Reset unconfirmed");
        savedRaw = null; storageFault = false;
      } catch (err) { storageFault = true; }
      paint();
    }, function () {
      if (!settleReset()) return;
      // An earlier rejected reset must not erase a later, already settled local click.
      var later = {};
      Object.keys(settledChecks).forEach(function (id) {
        if (settledChecks[id] > resetIntent && Object.prototype.hasOwnProperty.call(saved, id)) later[id] = saved[id];
      });
      saved = later; storageFault = true; paint();
    });
  });
  window.addEventListener("storage", function (e) { if (e.key === key || e.key === null) refresh(); });
  window.addEventListener("focus", refresh);
  refresh();
  // A static control is enabled only once its original storage/change
  // handler has been installed and the saved state has been painted.
  Object.keys(controls).forEach(function (id) { controls[id].disabled = false; });
})();
