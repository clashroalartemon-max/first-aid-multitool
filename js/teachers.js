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

  var protocol = document.getElementById("tp-protocol");
  var protocolKey = "pp-teacher-protocol-v1";
  function loadProtocol() {
    try {
      var saved = JSON.parse(localStorage.getItem(protocolKey) || "{}");
      document.querySelectorAll("[data-protocol]").forEach(function (field) {
        if (typeof saved[field.dataset.protocol] === "string") field.value = saved[field.dataset.protocol];
      });
    } catch (e) {}
  }
  function saveProtocol() {
    var values = {};
    document.querySelectorAll("[data-protocol]").forEach(function (field) { values[field.dataset.protocol] = field.value; });
    try { localStorage.setItem(protocolKey, JSON.stringify(values)); } catch (e) {
      if (status) status.textContent = "Не удалось сохранить протокол в браузере. Заполненные поля останутся доступны до закрытия страницы.";
    }
  }
  function clearProtocolPrintMode() { document.body.classList.remove("print-protocol"); }
  window.addEventListener("afterprint", clearProtocolPrintMode);
  loadProtocol();
  document.querySelectorAll("[data-protocol]").forEach(function (field) {
    field.addEventListener("input", saveProtocol);
    field.addEventListener("change", saveProtocol);
  });
  if (printProtocolBtn) {
    printProtocolBtn.addEventListener("click", function () {
      saveProtocol();
      document.body.classList.add("print-protocol");
      window.print();
    });
  }
  var clearProtocol = document.getElementById("tp-clear-protocol");
  if (clearProtocol) clearProtocol.addEventListener("click", function () {
    if (!window.confirm("Очистить все поля протокола?")) return;
    document.querySelectorAll("[data-protocol]").forEach(function (field) { field.value = ""; });
    saveProtocol();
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
