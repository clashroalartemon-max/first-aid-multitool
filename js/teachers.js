/* Преподавателю: печать плана и теста с ответами или без. */
(function () {
  "use strict";

  var sel = document.getElementById("tp-test");
  var printTestBtn = document.getElementById("tp-print-test");
  var printBlankBtn = document.getElementById("tp-print-test-blank");
  var printPlanBtn = document.getElementById("tp-print-plan");
  var wrap = document.getElementById("tp-print-wrap");
  var sheet = document.getElementById("tp-sheet");
  var status = document.getElementById("tp-status");
  var tests = [];

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function isEn() {
    return document.documentElement.getAttribute("lang") === "en";
  }

  function t(ru, en) {
    return isEn() ? en : ru;
  }

  if (printPlanBtn) {
    printPlanBtn.addEventListener("click", function () {
      document.body.classList.remove("print-test");
      if (wrap) wrap.hidden = true;
      window.print();
    });
  }

  PP.loadJson("tests/index.json")
    .then(function (data) {
      tests = Array.isArray(data) ? data : data.tests || [];
      if (!sel) return;
      sel.innerHTML = tests.map(function (test) {
        return '<option value="' + esc(test.file) + '">' + esc(test.title) + " · " +
          (test.count || "?") + t(" вопр.", " q.") + "</option>";
      }).join("");
    })
    .catch(function () {});

  function renderSheet(test, withAnswers) {
    var qs = test.questions.slice().sort(function (a, b) {
      return (Number(a.level) || 2) - (Number(b.level) || 2);
    });

    var html = '<article class="tp-sheet">';
    html += "<h1>" + esc(test.title) + "</h1>";
    html += '<p class="tp-sheet-sub">' +
      t("Учебный тест · ", "Training test · ") +
      (withAnswers ? t("с ответами · ", "with answers · ") : t("без ответов · ", "without answers · ")) +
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
      if (!file) {
        if (status) status.textContent = t("Выберите тест.", "Choose a test.");
        return;
      }
      if (status) status.textContent = t("Готовлю печатную версию…", "Preparing the printable version…");
      PP.loadJson("tests/" + file)
        .then(function (test) {
          renderSheet(test, withAnswers);
          if (wrap) wrap.hidden = false;
          document.body.classList.add("print-test");
          if (status) status.textContent = t(
            "Открывается окно печати. В нём выберите «Сохранить в PDF» или принтер.",
            "The print dialog opens. Choose Save as PDF or a printer."
          );
          setTimeout(function () { window.print(); }, 120);
        })
        .catch(function () {
          if (status) status.textContent = t("Не удалось загрузить тест.", "Could not load the test.");
        });
    });
  }

  bindPrint(printTestBtn, true);
  bindPrint(printBlankBtn, false);

  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-test");
    if (wrap) wrap.hidden = true;
  });
})();
