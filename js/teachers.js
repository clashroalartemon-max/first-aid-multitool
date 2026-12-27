/* Преподавателю: печать плана и теста с ответами или без. */
(function () {
  "use strict";

  var sel = document.getElementById("tp-test");
  var levelSel = document.getElementById("tp-level");
  var printTestBtn = document.getElementById("tp-print-test");
  var printBlankBtn = document.getElementById("tp-print-test-blank");
  var printPlanBtn = document.getElementById("tp-print-plan");
  var printProtocolBtn = document.getElementById("tp-print-protocol");
  var wrap = document.getElementById("tp-print-wrap");
  var sheet = document.getElementById("tp-sheet");
  var status = document.getElementById("tp-status");
  var tests = [];

  // The global language picker reloads this page. Draft-only teacher tools
  // have no common durable-save transaction, so protect the touched editor
  // conservatively; successful export does not prove the user kept the file.
  var draftTouched = false;
  document.addEventListener("input", function (event) {
    var el = event.target;
    if (el.closest && el.closest("#tp-lesson-builder, #tp-incident-builder .ib-form, #qb-title, #qb-author-form, #qb-list, #ca-teacher-form")) draftTouched = true;
  }, true);
  document.addEventListener("change", function (event) {
    var el = event.target;
    if (el.closest && el.closest("#tp-lesson-builder, #tp-incident-builder .ib-form, #qb-title, #qb-author-form, #qb-list, #ca-teacher-form")) draftTouched = true;
    if (!draftTouched || !el.matches || !el.matches("[data-lang-select]")) return;
    var current = document.documentElement.lang;
    if (!/^(ru|en|zh)$/.test(current) || el.value === current) return;
    var messages = {
      ru: "При смене языка страница перезагрузится. Возможно, в конструкторах есть несохранённые изменения. Проверьте JSON-копии плана, происшествия, подборки или контрольной. Сменить язык и закрыть текущие черновики?",
      en: "Changing language reloads this page. Teacher editors may have unsaved changes. Check the JSON copies of your lesson, incident, question pack or assessment. Change language and close the current drafts?",
      zh: "切换语言会重新加载此页面。教师编辑器可能有未保存的更改。请检查课程计划、事件、题集或测验的 JSON 副本。要切换语言并关闭当前草稿吗？"
    };
    if (!window.confirm(messages[current])) {
      el.value = current;
      event.stopImmediatePropagation();
      el.focus();
    }
  }, true);
  document.addEventListener("click", function (event) {
    var el = event.target;
    if (el.closest && el.closest("#tl-generate, #tl-add-stage, #tl-plan [data-action], #ib-new, #ib-add-casualty, #ib-add-event, #ib-casualties [data-remove-casualty], #ib-events [data-remove-event], #ib-saved [data-template-action=edit], #qb-author-form button, #ca-teacher-form button")) draftTouched = true;
  }, true);

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function t(ru, en) {
    return window.PP && PP.t ? PP.t(ru, en) : ru;
  }

  function countSuffix() {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "zh" ? " 题" : lang === "en" ? " q." : " вопр.";
  }

  function levelWord(n) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    var ru = ["", "базовый", "средний", "продвинутый"];
    var en = ["", "basic", "intermediate", "advanced"];
    var zh = ["", "基础", "中级", "高级"];
    var arr = lang === "en" ? en : lang === "zh" ? zh : ru;
    return arr[n] || "";
  }

  var protocolKey = "pp-teacher-protocol-v1";
  var fields = Array.from(document.querySelectorAll("#tp-protocol [data-protocol]"));
  var protocolStatus = document.getElementById("tp-protocol-status");
  var clearProtocol = document.getElementById("tp-clear-protocol");
  var recoverProtocol = document.getElementById("tp-recover-protocol");
  var protocolSnapshot, protocolBlocked = false;

  function protocolText(ru, en, zh) {
    return window.PP && PP.getLang && PP.getLang() === "zh" ? zh : t(ru, en);
  }
  function blockProtocol(message) {
    protocolBlocked = true;
    clearProtocol.disabled = true;
    recoverProtocol.hidden = true;
    protocolStatus.textContent = message;
  }
  function readFailed() {
    blockProtocol(protocolText(
      "Не удалось прочитать протокол. Сохранение и очистка заблокированы. Распечатайте черновик и после восстановления доступа откройте страницу заново.",
      "Cannot read the protocol. Saving and clearing are disabled. Print your draft and reopen the page when access returns.",
      "无法读取记录，已停用保存和清空功能。请打印草稿，恢复访问后重新打开页面。"));
  }
  function loadProtocol() {
    try { protocolSnapshot = localStorage.getItem(protocolKey); }
    catch (error) { readFailed(); return; }
    if (protocolSnapshot === null) return;
    var saved;
    try { saved = JSON.parse(protocolSnapshot); } catch (error) { saved = null; }
    if (!saved || typeof saved !== "object" || Array.isArray(saved) ||
        Object.keys(saved).length !== fields.length || !fields.every(function (field) {
          var value = saved[field.dataset.protocol];
          return typeof value === "string" && !value.includes("\r") &&
            (field.tagName === "TEXTAREA" || !value.includes("\n"));
        })) {
      blockProtocol(protocolText(
        "Протокол повреждён или формат неизвестен. Исходная запись сохранена. Скачайте её для восстановления и храните отдельно. Изменения в форме можно только распечатать.",
        "Damaged or unsupported protocol. The original is unchanged. Download it for recovery and keep it private. Edits are available only for printing.",
        "记录损坏或格式不受支持。原始记录未更改，请下载并妥善保管以便恢复。表单中的修改仅可打印。"));
      recoverProtocol.hidden = false;
      return;
    }
    fields.forEach(function (field) { field.value = saved[field.dataset.protocol]; });
  }
  function protocolUnchanged() {
    try {
      if (localStorage.getItem(protocolKey) === protocolSnapshot) return true;
      blockProtocol(protocolText(
        "Сохранённый протокол изменился. Запись заблокирована. Распечатайте черновик и откройте страницу заново.",
        "The stored protocol changed. Saving is disabled. Print your draft and reopen the page.",
        "已保存的记录发生变化。已停用保存功能，请打印草稿后重新打开页面。"));
    } catch (error) { readFailed(); }
    return false;
  }
  function saveProtocol(clear) {
    if (protocolBlocked || !protocolUnchanged()) return false;
    var values = {};
    fields.forEach(function (field) { values[field.dataset.protocol] = clear ? "" : field.value; });
    var next = JSON.stringify(values);
    try { if (next !== protocolSnapshot) localStorage.setItem(protocolKey, next); }
    catch (error) {
      protocolStatus.textContent = protocolText(
        "Не удалось сохранить протокол. Поля оставлены на странице. Распечатайте их до закрытия страницы.",
        "Cannot save the protocol. The fields remain on this page. Print them before you leave.",
        "无法保存记录。内容仍在此页面上，请在离开前打印。");
      return false;
    }
    protocolSnapshot = next;
    savedFields = clear ? fields.map(function () { return ""; }) : protocolValues();
    protocolStatus.textContent = "";
    return true;
  }
  function clearProtocolPrintMode() { document.body.classList.remove("print-protocol"); }
  window.addEventListener("afterprint", clearProtocolPrintMode);
  loadProtocol();
  // Compare the visible draft with the last successfully loaded/saved fields.
  // An unreadable record starts with blank fields, never with inferred data.
  function protocolValues() { return fields.map(function (field) { return field.value; }); }
  var savedFields = protocolValues();
  window.PP_PROTOCOL = Object.freeze({
    hasUnsavedChanges: function () {
      return fields.some(function (field, i) { return field.value !== savedFields[i]; });
    }
  });
  fields.forEach(function (field) {
    function saveEdit() { saveProtocol(false); }
    field.addEventListener("input", saveEdit);
    field.addEventListener("change", saveEdit);
  });
  printProtocolBtn.addEventListener("click", function () {
    // Printing is also available for an unsaved draft. It never writes storage.
    document.body.classList.add("print-protocol");
    window.print();
  });
  clearProtocol.addEventListener("click", function () {
    if (protocolBlocked || !window.confirm(protocolText("Очистить все поля протокола?", "Clear all protocol fields?", "清空记录的所有字段？"))) return;
    if (saveProtocol(true)) fields.forEach(function (field) { field.value = ""; });
  });
  recoverProtocol.addEventListener("click", function () {
    if (recoverProtocol.hidden || !protocolUnchanged()) return;
    var url = URL.createObjectURL(new Blob([protocolSnapshot], { type: "text/plain;charset=utf-8" }));
    var link = document.createElement("a");
    link.href = url;
    link.download = "protocol-recovery.txt";
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  if (printPlanBtn) {
    printPlanBtn.addEventListener("click", function () {
      document.body.classList.remove("print-test", "print-protocol");
      if (wrap) wrap.hidden = true;
      document.body.classList.add("print-plan");
      window.print();
    });
  }

  var fallbackTests = [
    { file: "test-01-obiazannosti.json", title: "Обязанности сотрудника полиции", count: 12 },
    { file: "test-02-algoritm.json", title: "Алгоритм первой помощи", count: 14 },
    { file: "test-03-slr-and.json", title: "СЛР и АНД", count: 12 },
    { file: "test-04-krovotecheniya.json", title: "Кровотечения и травмы", count: 13 },
    { file: "test-05-situacii.json", title: "Ситуации: практические решения", count: 12 }
  ];
  function renderTestOptions() {
    if (!sel) return;
    sel.innerHTML = tests.map(function (test) {
      return '<option value="' + esc(test.file) + '">' + esc(test.title) + " · " +
        esc(test.count == null ? "?" : test.count) + countSuffix() + "</option>";
    }).join("");
  }
  if (sel) sel.innerHTML = '<option value="">Загружаю список тестов…</option>';
  if (window.PP && PP.loadJson) {
    PP.loadJson("tests/index.json").then(function (data) {
      tests = Array.isArray(data) ? data : data.tests || [];
      if (!tests.length) throw new Error("В индексе нет тестов.");
      renderTestOptions();
      if (status) status.textContent = "Список тестов загружен. Выберите тему и уровень сложности.";
    }).catch(function (error) {
      tests = fallbackTests.slice();
      renderTestOptions();
      if (status) status.textContent = "Не удалось получить индекс тестов. Показан встроенный список; если сам тест не откроется, проверьте соединение и обновите страницу.";
    });
  } else {
    tests = fallbackTests.slice(); renderTestOptions();
    if (status) status.textContent = "Не загрузился основной модуль сайта. Показан резервный список тестов.";
  }

  function renderSheet(test, withAnswers, level) {
    var lvl = Number(level) || 0;
    var all = test.questions || [];
    var qs = all.filter(function (q) {
      return !lvl || (Number(q.level) || 2) === lvl;
    }).sort(function (a, b) {
      return (Number(a.level) || 2) - (Number(b.level) || 2);
    });

    var html = '<article class="tp-sheet">';
    html += "<h2 class=\"tp-title\">" + esc(test.title) + "</h2>";
    html += '<p class="tp-sheet-sub">' +
      t("Учебный тест · ", "Training test · ") +
      (withAnswers ? t("с ответами · ", "with answers · ") : t("без ответов · ", "without answers · ")) +
      (lvl ? levelWord(lvl) + " · " : "") +
      qs.length + t(" вопросов", " questions") + "</p>";
    html += '<ol class="tp-questions">';

    qs.forEach(function (q) {
      html += '<li><p class="tp-q">' + esc(q.text) + "</p>";

      if (q.type === "input") {
        if (withAnswers) {
          html += '<p class="tp-a"><b>' + t("Ответ: ", "Answer: ") +
            esc((q.correct || []).join(" / ")) + "</p>";
        } else {
          html += '<p class="tp-a tp-blank">' + t("Ответ: ______________________", "Answer: ______________________") + "</p>";
        }
      } else {
        html += '<ol class="tp-opts">';
        (q.options || []).forEach(function (opt, k) {
          var ok = (q.correct || []).indexOf(k) !== -1;
          html += '<li class="' + (withAnswers && ok ? "is-key" : "") + '">' + esc(opt) +
            (withAnswers && ok ? " ✓" : "") +
            (withAnswers && q.explanations && q.explanations[k]
              ? '<span class="tp-why">' + esc(q.explanations[k]) + "</span>"
              : "") +
            "</li>";
        });
        html += "</ol>";
        if (withAnswers) {
          html += '<p class="tp-a"><b>' + t("Ключ: ", "Key: ") +
            (q.correct || []).map(function (k) { return String.fromCharCode(65 + k); }).join(", ") +
            "</p>";
        }
      }

      if (withAnswers && q.explanation) {
        html += '<p class="tp-exp">' + esc(q.explanation) + "</p>";
      }
      if (withAnswers && q.source) {
        html += '<p class="tp-src">' + t("Источник: ", "Source: ") + esc(q.source) + "</p>";
      }
      html += "</li>";
    });

    html += "</ol>";
    html += '<p class="tp-foot">' + t(
      "Информационный материал. Не заменяет обучение. По умолчанию проверка знаний не сохраняется; включить сохранение баллов можно в «Моём прогрессе».",
      "Training material. Does not replace training. By default the knowledge check is not stored; you can turn on saving points in My progress."
    ) + "</p>";
    html += "</article>";
    sheet.innerHTML = html;
  }

  function bindPrint(btn, withAnswers) {
    if (!btn) return;
    btn.addEventListener("click", function () {
      var file = sel ? sel.value : "";
      var level = levelSel ? Number(levelSel.value) || 0 : 0;
      if (!file) {
        if (status) status.textContent = t("Выберите тест.", "Choose a test.");
        return;
      }
      if (status) status.textContent = t("Готовлю печатную версию…", "Preparing the printable version…");
      PP.loadJson("tests/" + file)
        .then(function (test) {
          var count = (test.questions || []).filter(function (q) {
            return !level || (Number(q.level) || 2) === level;
          }).length;
          if (!count) {
            if (status) status.textContent = t(
              "В этом тесте нет вопросов выбранного уровня.",
              "This test has no questions of the selected level."
            );
            return;
          }
          renderSheet(test, withAnswers, level);
          if (wrap) wrap.hidden = false;
          document.body.classList.add("print-test");
          if (status) status.textContent = t(
            "Открывается окно печати. В нём выберите «Сохранить в PDF» или принтер.",
            "The print dialog opens. Choose Save as PDF or a printer."
          );
          setTimeout(function () { window.print(); }, 120);
        })
        .catch(function () {
          if (status) status.textContent = t("Не удалось загрузить файл теста. Проверьте соединение, обновите страницу и попробуйте ещё раз.", "Could not load the test file. Check your connection, refresh the page and try again.");
        });
    });
  }

  bindPrint(printTestBtn, true);
  bindPrint(printBlankBtn, false);

  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-test", "print-protocol", "print-plan");
    if (wrap) wrap.hidden = true;
  });
})();
