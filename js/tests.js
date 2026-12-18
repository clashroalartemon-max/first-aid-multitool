(function () {
  "use strict";

  var state = {
    index: null,
    current: null,
    qIndex: 0,
    answers: [],
    randomize: false,
    order: [],
    requestId: 0,
    startedAt: 0
  };

  var RECO = {
    "test-01-obiazannosti.json": [
      { label: "Правовые основы", href: "method.html#m01" },
      { label: "Статья 12 ФЗ-3", href: "npa.html#fz-3/st-12" },
      { label: "Ситуации: право", href: "scenarios.html?topic=pravo" }
    ],
    "test-02-algoritm.json": [
      { label: "Алгоритм по шагам", href: "alg.html" },
      { label: "Порядок № 220н", href: "npa.html#prikaz-220n" },
      { label: "Ситуации: безопасность", href: "scenarios.html?topic=safety" }
    ],
    "test-03-slr-and.json": [
      { label: "СЛР", href: "method.html#m04" },
      { label: "СЛР и АНД", href: "method.html#m05" },
      { label: "Ситуации: реанимация", href: "scenarios.html?topic=cpr" }
    ],
    "test-04-krovotecheniya.json": [
      { label: "Кровотечения", href: "method.html#m03" },
      { label: "Травмы", href: "method.html#m11" },
      { label: "Ситуации: кровотечения", href: "scenarios.html?topic=bleed" }
    ],
    "test-05-situacii.json": [
      { label: "Все ситуации", href: "scenarios.html" },
      { label: "Глоссарий", href: "glossary.html" },
      { label: "Алгоритм", href: "alg.html" }
    ]
  };

  var listPane = document.getElementById("pane-list");
  var quizPane = document.getElementById("pane-quiz");
  var listEl = document.getElementById("test-list");
  var metaEl = document.getElementById("quiz-meta");

  function renderList() {
    var idx = state.index || [];
    var html = '<div class="test-list">';
    idx.forEach(function (t) {
      html +=
        '<article class="test-card">' +
        "<h3 role=\"heading\" aria-level=\"2\">" + PP.escapeHtml(t.title) + "</h3>" +
        '<div class="meta">' + PP.escapeHtml(t.description || "") + "</div>" +
        '<div class="meta">Вопросов: ' + PP.escapeHtml(t.count == null ? "—" : t.count) + "</div>" +
        '<button class="btn" type="button" data-test="' + PP.escapeHtml(t.file) + '">Начать</button>' +
        "</article>";
    });
    html += "</div>";
    if (!idx.length) {
      html = '<div class="notice"><p>Тесты не найдены. Проверьте индекс tests/index.json.</p></div>';
    }
    listEl.innerHTML = html;
  }

  function t(ru, en) {
    return window.PP && PP.t ? PP.t(ru, en) : ru;
  }

  function scoreLine(score, total) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return "得分：" + score + " / " + total;
    if (lang === "en") return "Score: " + score + " of " + total;
    return "Итог: " + score + " из " + total;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function scrollToQuizTop() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var head = quizPane.querySelector(".quiz-head") || quizPane;
    var offset = 80;
    var top = head.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
  }

  function prepareQuestion(q) {
    if (!q || q.type === "input" || !q.options || !q.options.length) return q;
    var order = shuffle(q.options.map(function (_, i) { return i; }));
    var map = {};
    order.forEach(function (orig, idx) { map[orig] = idx; });
    var res = {};
    for (var k in q) {
      if (Object.prototype.hasOwnProperty.call(q, k)) res[k] = q[k];
    }
    res.options = order.map(function (i) { return q.options[i]; });
    res.correct = (q.correct || []).map(function (i) { return map[i]; });
    if (q.explanations && q.explanations.length === q.options.length) {
      res.explanations = order.map(function (i) { return q.explanations[i]; });
    }
    return res;
  }

  function start(file) {
    if (!Object.prototype.hasOwnProperty.call(RECO, file)) {
      PP.renderError(listEl, new Error("Недопустимый файл теста."));
      return;
    }
    var requestId = ++state.requestId;
    PP.loadJson("tests/" + file)
      .then(function (test) {
        if (requestId !== state.requestId) return;
        // PP caches JSON objects. Keep the source bank immutable across attempts.
        test = JSON.parse(JSON.stringify(test));
        test.questions = test.questions.map(prepareQuestion);
        state.current = test;
        state.startedAt = Date.now();
        state.reported = false;
        state.qIndex = 0;
        state.answers = [];
        state.order = test.questions
          .map(function (q, i) {
            return { i: i, level: Number(q.level) || 2 };
          })
          .sort(function (a, b) {
            return a.level - b.level || a.i - b.i;
          })
          .map(function (x) {
            return x.i;
          });
        if (state.randomize) {
          var byLevel = {};
          state.order.forEach(function (i) {
            var lv = Number(test.questions[i].level) || 2;
            (byLevel[lv] = byLevel[lv] || []).push(i);
          });
          state.order = Object.keys(byLevel)
            .sort()
            .reduce(function (acc, lv) {
              return acc.concat(shuffle(byLevel[lv]));
            }, []);
        }
        listPane.hidden = true;
        quizPane.hidden = false;
        renderQuestion();
        scrollToQuizTop();
      })
      .catch(function (err) {
        if (requestId === state.requestId) PP.renderError(listEl, err);
      });
  }

  function currentQuestion() {
    return state.current.questions[state.order[state.qIndex]];
  }

  function renderQuestion() {
    var q = currentQuestion();
    var total = state.order.length;
    var pct = Math.round((state.qIndex / total) * 100);
    var hint =
      q.type === "multiple"
        ? "Выберите один или несколько вариантов."
        : q.type === "input"
        ? "Введите ответ: число или слово (фразу)."
        : "Выберите один вариант.";

    var html = "";
    html +=
      '<div class="quiz-head"><h2>' + PP.escapeHtml(state.current.title) +
      '</h2><div class="q-count">Вопрос ' + (state.qIndex + 1) + " из " + total + "</div></div>";
    html += '<div class="bar"><i style="width:' + pct + '%"></i></div>';

    html += '<div class="quiz-body">';
    html += '<p class="q-text">' + PP.escapeHtml(q.text) + "</p>";
    html += '<p class="q-hint">' + hint + "</p>";

    if (q.type === "single" || q.type === "multiple") {
      html += '<div class="q-opts">';
      q.options.forEach(function (opt, i) {
        var inputType = q.type === "single" ? "radio" : "checkbox";
        html +=
          '<label class="q-opt"><input type="' + inputType + '" name="q-opt" value="' + i + '"><span>' +
          PP.escapeHtml(opt) + "</span></label>";
      });
      html += "</div>";
    } else {
      html += '<input class="q-input" type="text" id="q-input" autocomplete="off" placeholder="Введите ответ">';
    }

    html +=
      '<div class="quiz-foot"><span class="privacy-tag">По умолчанию не сохраняется</span>' +
      '<button class="btn" type="button" id="q-next">Ответить</button></div>';
    html += "</div>";

    quizPane.innerHTML = html;

    quizPane.querySelectorAll(".q-opt input").forEach(function (inp) {
      inp.addEventListener("change", function () {
        if (q.type === "single") {
          quizPane.querySelectorAll(".q-opt").forEach(function (l) {
            l.classList.remove("selected");
          });
          inp.closest(".q-opt").classList.add("selected");
        } else {
          inp.closest(".q-opt").classList.toggle("selected", inp.checked);
        }
      });
    });

    document.getElementById("q-next").addEventListener("click", nextQuestion);
    var input = document.getElementById("q-input");
    if (input) {
      input.focus();
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") nextQuestion();
      });
    }
  }

  function collectAnswer() {
    var q = currentQuestion();
    if (q.type === "single") {
      var sel = quizPane.querySelector(".q-opt input:checked");
      return sel ? [Number(sel.value)] : null;
    }
    if (q.type === "multiple") {
      var arr = [];
      quizPane.querySelectorAll(".q-opt input:checked").forEach(function (i) {
        arr.push(Number(i.value));
      });
      return arr;
    }
    var v = document.getElementById("q-input").value;
    return v;
  }

  function nextQuestion() {
    var ans = collectAnswer();
    if (ans === null || (Array.isArray(ans) && ans.length === 0) || (typeof ans === "string" && !ans.trim())) {
      metaEl.textContent = "Выберите вариант ответа или введите ответ.";
      return;
    }
    metaEl.textContent = "";
    state.answers.push(ans);
    state.qIndex++;
    if (state.qIndex < state.order.length) {
      renderQuestion();
      scrollToQuizTop();
    } else {
      renderResult();
    }
  }

  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[.,;:!?"«»()]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isCorrect(q, ans) {
    if (q.type === "input") {
      var accepted = (q.correct || []).map(norm);
      return accepted.indexOf(norm(ans)) !== -1;
    }
    var correct = (q.correct || []).slice().sort().join(",");
    return correct === (Array.isArray(ans) ? ans.slice().sort().join(",") : "");
  }

  function answerText(q, ans) {
    if (q.type === "input") return ans;
    return (ans || [])
      .map(function (i) {
        return q.options[i];
      })
      .join("; ");
  }

  function correctText(q) {
    if (q.type === "input") return (q.correct || []).join(" / ");
    return (q.correct || [])
      .map(function (i) {
        return q.options[i];
      })
      .join("; ");
  }

  function downloadQuizResult(file, title, score, total) {
    var payload = { kind: "pp-quiz-result", version: 1, file: file, title: title, score: score, total: total, completedAt: Date.now() };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = "rezultat-" + file.replace(/\.json$/i, "") + ".json";
    a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderResult() {
    var total = state.order.length;
    var score = 0;
    var items = "";
    state.order.forEach(function (qi, k) {
      var q = state.current.questions[qi];
      var ok = isCorrect(q, state.answers[k]);
      if (ok) score++;
      items +=
        '<div class="review-item ' + (ok ? "ok" : "fail") + '">' +
        '<div class="rv-status">' + (ok ? t("Верно", "Correct") : t("Неверно", "Incorrect")) + "</div>" +
        '<div class="rv-q">' + (k + 1) + ". " + PP.escapeHtml(q.text) + "</div>" +
        '<div class="rv-line"><b>' + t("Ваш ответ: ", "Your answer: ") + "</b>" + PP.escapeHtml(answerText(q, state.answers[k]) || t("нет ответа", "no answer")) + "</div>" +
        (ok ? "" : '<div class="rv-line"><b>' + t("Правильный ответ: ", "Correct answer: ") + "</b>" + PP.escapeHtml(correctText(q)) + "</div>") +
        '<div class="rv-expl">' + PP.escapeHtml(q.explanation || "") + "</div>" +
        (q.explanations
          ? '<div class="rv-opts">' +
            q.options.map(function (opt, oi) {
              var good = (q.correct || []).indexOf(oi) !== -1;
              return '<div class="rv-opt ' + (good ? "ok" : "no") + '"><span class="rv-opt-mark">' +
                (good ? "✓" : "✕") + "</span><span>" + PP.escapeHtml(opt) +
                " — " + PP.escapeHtml(q.explanations[oi] || "") + "</span></div>";
            }).join("") +
            "</div>"
          : "") +
        (q.source ? '<div class="rv-src">Источник: ' + PP.escapeHtml(q.source) + "</div>" : "") +
        "</div>";
    });

    var pct = Math.round((score / total) * 100);
    var html = "";
    html +=
      '<div class="result-head">' +
      '<div class="score-ring" style="--p:' + pct + '%"><span>' + pct + "%</span></div>" +
      '<div class="result-summary"><h3>' + scoreLine(score, total) + "</h3>" +
      "<p>Ответы не сохраняются. Можно скачать обезличенный файл с итоговым баллом и передать его преподавателю для импорта в локальный журнал.</p></div></div>";
    if (pct < 100) {
      var reco = RECO[state.currentSourceFile] || [];
      html += '<div class="pp-card" style="margin:16px 0"><h3 style="margin-top:0">' + t("Что повторить", "What to review") + '</h3>' +
        '<p>' + t("Ошибки полезно закрыть сразу: откройте материал по теме и вернитесь к тесту через день.", "It helps to close gaps right away: open the material on the topic and come back to the test a day later.") + '</p>';
      if (reco.length) {
        html += '<div class="pp-actions">' + reco.map(function (r) {
          return '<a class="btn ghost" href="' + r.href + '">' + PP.escapeHtml(r.label) + "</a>";
        }).join("") + "</div>";
      }
      html += "</div>";
    }
    html += items;
    html +=
      '<div class="quiz-foot" style="padding-top:14px">' +
      '<button class="btn" type="button" id="r-again">' + t("Пройти заново", "Retake the test") + '</button>' +
      '<button class="btn secondary" type="button" id="r-print">' + t("Печать результата", "Print the result") + '</button>' +
      '<button class="btn secondary" type="button" id="r-export">' + t("Скачать файл для преподавателя", "Download result for instructor") + '</button>' +
      '<button class="btn secondary" type="button" id="r-close">Закрыть</button></div>';

    quizPane.innerHTML = html;

    if (!state.reported) {
      state.reported = true;
      document.dispatchEvent(new CustomEvent("pp:test-complete", {
        detail: {
          file: state.currentSourceFile || "",
          title: state.current.title,
          score: score,
          total: total,
          elapsedSeconds: Math.max(0, Math.round((Date.now() - state.startedAt) / 1000)),
          completedAt: Date.now()
        }
      }));
    }

    document.getElementById("r-print").addEventListener("click", function () { window.print(); });
    document.getElementById("r-export").addEventListener("click", function () { downloadQuizResult(state.currentSourceFile || "", state.current.title || "", score, total); });

    document.getElementById("r-again").addEventListener("click", function () {
      state.reported = false;
      start(state.current.file || state.currentSourceFile);
    });
    document.getElementById("r-close").addEventListener("click", function () {
      quizPane.hidden = true;
      listPane.hidden = false;
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-test]");
    if (b) {
      var f = b.getAttribute("data-test");
      state.currentSourceFile = f;
      start(f);
    }
  });

  var rnd = document.getElementById("q-random");
  if (rnd) {
    rnd.addEventListener("change", function () {
      state.randomize = rnd.checked;
    });
  }

    PP.loadJson("tests/index.json")
    .then(function (index) {
      state.index = Array.isArray(index) ? index : index.tests || [];
      renderList();
      var set = PP.query("set");
      if (/^[1-5]$/.test(set) && state.index[Number(set)-1]) {
        state.currentSourceFile = state.index[Number(set)-1].file;
        start(state.currentSourceFile);
      }
    })
    .catch(function (err) {
      PP.renderError(listEl, err);
    });
})();
