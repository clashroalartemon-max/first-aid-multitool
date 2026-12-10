/* Преподавателю: печать плана и теста с ключом. */
(function () {
  "use strict";

  var sel = document.getElementById("tp-test");
  var printTestBtn = document.getElementById("tp-print-test");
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
      sel.innerHTML = tests.map(function (t) {
        return '<option value="' + esc(t.file) + '">' + esc(t.title) + " · " + (t.count || "?") + (document.documentElement.getAttribute("lang") === "en" ? " q.</option>" : " вопр.</option>");
      }).join("");
    })
    .catch(function () {});

  function renderSheet(test) {
    var html = '<article class="tp-sheet">';
    html += "<h1>" + esc(test.title) + "</h1>";
    html += '<p class="tp-sheet-sub">Учебный тест · печать с ключом · версия 4.0 · ' +
      (test.questions.length) + " + (document.documentElement.getAttribute("lang") === "en" ? " questions" : " вопросов") + "</p>";
    html += "<ol class=\"tp-questions\">";
    test.questions.forEach(function (q, i) {
      html += '<li><p class="tp-q">' + esc(q.text) + "</p>";
      if (q.type === "input") {
        html += '<p class="tp-a"><b>Ответ:</b> ' + esc((q.correct || []).join(" / ")) + "</p>";
      } else {
        html += "<ol class=\"tp-opts\">";
        (q.options || []).forEach(function (o, k) {
          var ok = (q.correct || []).indexOf(k) !== -1;
          html += '<li class="' + (ok ? "is-key" : "") + '">' + esc(o) + (ok ? " ✓" : "") + "</li>";
        });
        html += "</ol>";
        html += '<p class="tp-a"><b>Ключ:</b> ' +
          (q.correct || []).map(function (k) { return String.fromCharCode(1040 + k); }).join(", ") + "</p>";
      }
      if (q.explanation) html += '<p class="tp-exp">' + esc(q.explanation) + "</p>";
      if (q.source) html += '<p class="tp-src">Источник: ' + esc(q.source) + "</p>";
      html += "</li>";
    });
    html += "</ol>";
    html += '<p class="tp-foot">Информационный материал. Не заменяет обучение. По умолчанию проверка знаний не сохраняется; включить сохранение баллов можно в «Моём прогрессе».</p>';
    html += "</article>";
    sheet.innerHTML = html;
  }

  if (printTestBtn) {
    printTestBtn.addEventListener("click", function () {
      var file = sel ? sel.value : "";
      if (!file) { if (status) status.textContent = "Выберите тест."; return; }
      if (status) status.textContent = "Готовлю печатную версию…";
      PP.loadJson("tests/" + file)
        .then(function (test) {
          renderSheet(test);
          if (wrap) wrap.hidden = false;
          document.body.classList.add("print-test");
          if (status) status.textContent = "Открывается окно печати. В нём выберите «Сохранить в PDF» или принтер.";
          setTimeout(function () { window.print(); }, 120);
        })
        .catch(function () {
          if (status) status.textContent = "Не удалось загрузить тест.";
        });
    });
  }

  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-test");
    if (wrap) wrap.hidden = true;
  });
})();
