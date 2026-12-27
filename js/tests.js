(function () {
  "use strict";

  var state = {
    index: null,
    current: null,
    qIndex: 0,
    answers: [],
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
  var lang = PP.getLang();
  function tr(ru, en, zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
  var esc = PP.escapeHtml;
  function el(id) { return document.getElementById(id); }
  var levels = [tr("Все уровни","All levels","所有难度"), tr("Базовый","Basic","基础"),
    tr("Средний","Intermediate","中级"), tr("Продвинутый","Advanced","高级")];
  var topics, bank, requested = 32;
  var course = tr("Весь курс","Full course","全部课程");
  var mixed = tr("По темам","By topic","按主题");
  var practice = tr("Тренировка","Practice","练习");
  var control = tr("Контроль","Assessment","测验");

  function renderList() {
    var html = '<div class="test-list">';
    state.index.forEach(function (t, i) {
      html += '<article class="test-card"><div class="meta">' + (i+1).toString().padStart(2,"0") +
        '　/　' + tr("Вопросов","Questions","题数") + ' · ' + t.count + '</div>' +
        '<h3>' + esc(t.title) + '</h3>' +
        (t.description ? '<p class="meta">' + esc(t.description) + '</p>' : '') +
        '<button class="btn secondary" type="button" data-test="' + esc(t.file) + '">' + tr("Начать","Start","开始") + '</button></article>';
    });
    listEl.innerHTML = html + '</div>';
  }

  function buildPanel() {
    el("builder").hidden = false;
    el("builder").setAttribute("aria-busy","false");
    el("quiz-intro").textContent = bank.length + tr(" вопросов · "," questions · "," 题 · ") +
      topics.length + tr(" тем · "," topics · "," 个主题 · ") + state.index.length + tr(" готовый тест"," ready tests"," 套测验");
    el("builder").innerHTML =
      '<div class="qb-row"><h2>' + tr("Собрать тест","Build a test","组卷") + '</h2><a href="#ready">' +
      tr("Готовые тесты ↓","Ready tests ↓","现成测验 ↓") + '</a></div>' +
      '<div class="qb-row qb-scope"><button type="button" class="chip" id="whole" aria-pressed="true">' + course +
      '</button><button type="button" class="chip" id="pick" aria-pressed="false">' + mixed + '</button></div>' +
      '<div id="pick-list" hidden><div class="qb-row"><span>' + tr("Отметьте одну или несколько тем","Choose one or more topics","选择一个或多个主题") +
      '</span><button type="button" class="chip" id="clear">' + tr("Снять выбор","Clear","清空") + '</button></div>' +
      '<div class="topic-grid">' + topics.map(function (t) {
        return '<label><input type="checkbox" value="' + t.topic + '"><span>' + esc(t.title) + '</span><b></b></label>';
      }).join("") + '</div></div>' +
      '<div class="qb-fields"><label>' + tr("Сложность","Difficulty","难度") +
      '<select id="difficulty">' + levels.map(function (v,i) { return '<option value="' + i + '">' + v + '</option>'; }).join("") + '</select></label>' +
      '<label>' + tr("Режим","Mode","模式") + '<select id="mode"><option value="0">' +
      tr("Контроль · разбор в конце","Assessment · review at end","测验 · 结束后解析") + '</option><option value="1">' +
      tr("Тренировка · сразу после ответа","Practice · instant feedback","练习 · 即时反馈") + '</option></select></label>' +
      '<label>' + tr("Количество вопросов","Question count","题数") +
      '<input type="number" step="1" inputmode="numeric" id="amount" aria-describedby="quiz-meta"></label></div>' +
      '<div class="qb-row qb-presets">' + [5,10,16,32,50,0].map(function (n) {
        return '<button type="button" class="chip" data-size="' + n + '">' + (n || tr("Все","All","全部")) + '</button>';
      }).join("") + '</div>' +
      '<p id="quiz-meta" aria-live="polite"></p><div class="qb-row qb-submit"><button class="btn" type="button" id="generate"></button>' +
      '<button class="btn secondary" type="button" id="share">' + tr("Ссылка на настройки","Share settings","分享设置") + '</button></div>' +
      '<div id="shared" role="status"></div>';

    el("ready").textContent = tr("Готовые тесты","Ready tests","现成测验");
    el("shuffle-label").textContent = tr("Перемешать вопросы","Shuffle questions","打乱顺序");
    function scope(all) {
      el("whole").setAttribute("aria-pressed", all);
      el("pick").setAttribute("aria-pressed", !all);
      el("pick-list").hidden = all;
      refresh(true);
    }
    el("whole").onclick = function () { scope(true); };
    el("pick").onclick = function () { scope(false); };
    el("clear").onclick = function () { checks().forEach(function (c) { c.checked = false; }); refresh(true); };
    el("pick-list").onchange = el("difficulty").onchange = function () { refresh(true); };
    el("mode").onchange = function () { refresh(false); };
    el("amount").oninput = function () {
      if (this.valueAsNumber > 0 && Number.isInteger(this.valueAsNumber)) requested = this.valueAsNumber;
      refresh(false);
    };
    el("builder").querySelectorAll("[data-size]").forEach(function (b) {
      b.onclick = function () {
        requested = Number(b.dataset.size) || Number(el("amount").max);
        refresh(true);
      };
    });
    el("generate").onclick = generate;
    el("share").onclick = function () {
      var url = new URL("tests.html",document.baseURI);
      url.searchParams.set("mix", config().code);
      var box = el("shared");
      box.innerHTML = '<label>' + tr("Для нового варианта с теми же настройками","New draw with these settings","同一设置的新试卷") + '<input readonly></label>';
      var input = box.querySelector("input");
      input.value = url.href;
      input.select();
      if (navigator.clipboard) navigator.clipboard.writeText(input.value).then(function () {
        box.appendChild(document.createTextNode(tr("Скопировано","Copied","已复制")));
      }).catch(function () {});
    };
    var saved = /^([a-f0-9]{1,4})-([0-3])-(\d{1,3})-([01])$/.exec(PP.query("mix"));
    if (saved && parseInt(saved[1],16)) {
      var mask = parseInt(saved[1],16);
      checks().forEach(function (c,i) { c.checked = !!(mask & (1 << i)); });
      el("difficulty").value = saved[2];
      requested = Number(saved[3]);
      el("mode").value = saved[4];
      scope(mask === 65535);
    } else refresh(true);
  }

  function checks() { return Array.from(el("pick-list").querySelectorAll("input")); }

  function config() {
    var all = el("pick-list").hidden;
    var level = Number(el("difficulty").value);
    var size = el("amount").valueAsNumber;
    var pool = bank.filter(function (q) { return !level || level === q.level; });
    var mask = 0, groups = [], available = 0;
    checks().forEach(function (c,i) {
      var rows = pool.filter(function (q) { return q.topic === Number(c.value); });
      c.parentNode.querySelector("b").textContent = rows.length;
      if (!all && !c.checked) return;
      groups.push(rows);
      mask |= 1 << i;
      available += rows.length;
    });
    var mode = el("mode").value;
    return { groups:groups, available:available, level:level, size:size, instant:mode==="1",
      code:[mask.toString(16),level,size,mode].join("-") };
  }

  function refresh(adjust) {
    var c = config(), n = c.groups.length, input = el("amount");
    input.min = 1;
    input.max = c.available;
    if (adjust) input.value = n ? Math.min(c.available,requested) : "";
    var size = input.valueAsNumber;
    var valid = n && Number.isInteger(size) && size >= 1 && size <= c.available;
    input.disabled = !n;
    input.setAttribute("aria-invalid", !!n && !valid);
    el("builder").querySelectorAll("[data-size]").forEach(function (b) {
      var count = Number(b.dataset.size);
      b.disabled = !n || count > c.available;
      b.setAttribute("aria-pressed", (count || c.available) === size);
    });
    var summary = tr("Доступно","Available","可用") + " · " + c.available + "　";
    if (!n) summary = tr("Выберите хотя бы одну тему.","Select at least one topic.","请至少选择一个主题。");
    else if (!valid) summary += tr("Введите целое число от 1 до ","Enter a whole number from 1 to ","请输入整数 1 至 ") + c.available;
    else if (size < n) summary += tr("Случайных тем","Random topics","随机主题") + " · " + size + " / " + n +
      tr(". Для охвата всех выберите минимум ",". For full coverage choose at least ","。全部覆盖至少需要 ") + n;
    else summary += tr("Войдут все выбранные темы","All selected topics included","覆盖全部所选主题") + " · " + n;
    el("quiz-meta").textContent = summary;
    el("generate").disabled = el("share").disabled = !valid;
    el("generate").textContent = tr("Начать тест","Start test","开始测验") + (valid ? "　→　" + size : "");
    el("shared").textContent = "";
  }

  // Draw one question per topic each round. Small pools drop out as they empty.
  function generate() {
    if (el("generate").disabled) return;
    var c = config(), groups = c.groups.map(shuffle), selected = [];
    while (selected.length < c.size) {
      shuffle(groups).forEach(function (g) {
        if (g.length && selected.length < c.size) selected.push(g.pop());
      });
    }
    var ids = c.groups.map(function (g) { return g[0].topic; });
    var title = ids.map(function (id) { return topics[id-1].title; }).join(" + ");
    if (ids.length === topics.length) title = c.size >= ids.length ? course : tr("Выборка по курсу","Course sample","课程抽测");
    else if (title.length > 108) title = mixed + " " + ids.join(", ");
    title += " · " + levels[c.level] + " · " + (c.instant ? practice : control);
    begin({title:title, questions:shuffle(selected), file:"mix-" + c.code + ".json", instant:c.instant, custom:true,
      mix:c.code, category:ids.length === 1 ? "builder-" + String(ids[0]).padStart(2,"0") :
        ids.length === topics.length && c.size >= ids.length ? "course" : "mixed"});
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
    var head = quizPane.querySelector(".quiz-head") || quizPane;
    head.setAttribute("tabindex","-1");
    head.focus({preventScroll:true});
    var top = head.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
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
    var entry = state.index.find(function (t) { return t.file === file; });
    if (!entry) return;
    var rows = bank.filter(function (q) { return q.file === file; });
    if (el("q-random").checked) rows = shuffle(rows);
    else rows.sort(function (a,b) { return a.level - b.level; });
    begin({file:file, title:entry.title, questions:rows});
  }

  function begin(test) {
    state.original = test;
    state.current = Object.assign({},test,{questions:test.questions.map(prepareQuestion)});
    state.startedAt = Date.now();
    state.reported = false;
    state.qIndex = 0;
    state.answers = [];
    listPane.hidden = true;
    quizPane.hidden = false;
    renderQuestion();
    scrollToQuizTop();
  }

  function closeQuiz() {
    quizPane.hidden = true;
    quizPane.innerHTML = "";
    listPane.hidden = false;
    state.current = state.original = null;
    state.answers = [];
    el("generate").focus({preventScroll:true});
    window.scrollTo({top:0});
  }

  // A language change reloads this document. Keep the current memory-only
  // attempt unless the learner explicitly agrees to close it.
  document.addEventListener("change", function (event) {
    var picker = event.target;
    if (!state.current || !picker.matches || !picker.matches("[data-lang-select]")) return;
    var current = document.documentElement.lang;
    if (!/^(ru|en|zh)$/.test(current) || picker.value === current) return;
    var completed = state.qIndex >= state.current.questions.length;
    var message = completed ? {
      ru: "Смена языка закроет текущий результат. Если нужен файл для преподавателя, скачайте его перед этим. Сменить язык?",
      en: "Changing language closes the current result. Download the instructor file first if needed. Change language?",
      zh: "切换语言将关闭当前结果。如需提交教师，请先下载成绩文件。要切换语言吗？"
    } : {
      ru: "Смена языка завершит текущую попытку без результата, ответы будут потеряны. Сменить язык?",
      en: "Changing language ends this attempt without a result; answers will be lost. Change language?",
      zh: "切换语言将结束本次测验且不产生结果，答案会丢失。要切换语言吗？"
    };
    if (!window.confirm(message[current])) {
      picker.value = current;
      event.stopImmediatePropagation();
      picker.focus();
    }
  }, true);

  function currentQuestion() {
    return state.current.questions[state.qIndex];
  }

  function renderQuestion() {
    var q = currentQuestion();
    var total = state.current.questions.length;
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
    html += '<div class="qb-row qa-level"><span>' + levels[q.level] + " · " + (state.current.instant ? practice : control) + '</span>' +
      '<button class="chip" type="button" id="quit">' + tr("Выйти","Exit","退出") + '</button></div>';
    html += '<p class="q-text" id="question">' + PP.escapeHtml(q.text) + "</p>";
    html += '<p class="q-hint">' + hint + "</p>";

    if (q.type === "single" || q.type === "multiple") {
      html += '<div class="q-opts" role="group" aria-labelledby="question">';
      q.options.forEach(function (opt, i) {
        var inputType = q.type === "single" ? "radio" : "checkbox";
        html +=
          '<label class="q-opt"><input type="' + inputType + '" name="q-opt" value="' + i + '"><span>' +
          PP.escapeHtml(opt) + "</span></label>";
      });
      html += "</div>";
    } else {
      html += '<input aria-labelledby="question" maxlength="160" class="q-input" type="text" id="q-input" autocomplete="off" placeholder="Введите ответ">';
    }

    html +=
      '<div id="feedback" role="status"></div><div class="quiz-foot">' +
      (state.qIndex && !state.current.instant ? '<button class="btn secondary" type="button" id="prev">' + tr("Назад","Back","返回") + '</button>' : '') +
      '<button class="btn" type="button" id="q-next">' + (state.current.instant ? tr("Проверить","Check","检查") :
        state.qIndex + 1 === total ? tr("Завершить","Finish","完成") : tr("Ответить","Answer","回答")) + '</button></div></div>';

    quizPane.innerHTML = html;
    el("quit").onclick = function () {
      if (window.confirm(tr("Завершить без результата? Ответы этой попытки будут потеряны.","Leave without a result? Answers will be lost.","退出并放弃本次作答？"))) closeQuiz();
    };
    if (el("prev")) el("prev").onclick = function () {
      state.answers[state.qIndex] = collectAnswer();
      state.qIndex--;
      renderQuestion();
      scrollToQuizTop();
    };
    var previous = state.answers[state.qIndex];
    if (previous && q.type === "input") el("q-input").value = previous;
    quizPane.querySelectorAll(".q-opt input").forEach(function (inp) {
      if (previous && previous.includes(Number(inp.value))) {
        inp.checked = true;
        inp.closest(".q-opt").classList.add("selected");
      }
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

    el("q-next").onclick = nextQuestion;
    var input = document.getElementById("q-input");
    if (input) {

      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.isComposing) nextQuestion();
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
      el("feedback").textContent = tr("Выберите ответ или заполните поле.","Select or type an answer.","请选择或输入答案。");
      return;
    }
    state.answers[state.qIndex] = ans;
    if (state.current.instant) {
      var q = currentQuestion(), ok = isCorrect(q,ans);
      quizPane.querySelectorAll("input").forEach(function (inp) { inp.disabled = true; });
      el("feedback").innerHTML = "<strong>" + (ok ? tr("Верно","Correct","正确") :
        tr("Правильный ответ — ","Correct answer — ","正确答案为 ") + esc(correctText(q))) + "</strong><p>" + esc(q.explanation) + "</p>";
      el("q-next").textContent = state.qIndex+1 === state.current.questions.length ? tr("К итогу","See results","查看结果") : tr("Дальше","Next","下一题");
      el("q-next").onclick = advance;
      el("q-next").focus();
    } else advance();
  }

  function advance() {
    state.qIndex++;
    if (state.qIndex < state.current.questions.length) {
      renderQuestion();
      scrollToQuizTop();
    } else {
      renderResult();
      scrollToQuizTop();
    }
  }

  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/(\d)[.,](?=\d)/g, "$1.")
      .replace(/[.,;:!?"«»()]+$/g, "")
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
    var total = state.current.questions.length;
    var score = 0;
    var items = "", misses = [], counts = {};
    state.current.questions.forEach(function (q, k) {
      var ok = isCorrect(q, state.answers[k]);
      var row = counts[q.topic] || (counts[q.topic] = {right:0,total:0});
      row.total++;
      if (ok) { score++; row.right++; }
      else misses.push(q);
      items +=
        '<div class="review-item ' + (ok ? "ok" : "fail") + '">' +
        '<div class="rv-status">' + (ok ? t("Верно", "Correct") : t("Неверно", "Incorrect")) + "</div>" +
        '<div class="rv-q">' + (k + 1) + ". " + PP.escapeHtml(q.text) + "</div>" +
        '<div class="rv-line"><b>' + t("Ваш ответ: ", "Your answer: ") + "</b>" + PP.escapeHtml(answerText(q, state.answers[k]) || t("нет ответа", "no answer")) + "</div>" +
        (ok ? "" : '<div class="rv-line"><b>' + t("Правильный ответ: ", "Correct answer: ") + "</b>" + PP.escapeHtml(correctText(q)) + "</div>") +
        '<div class="rv-expl">' + PP.escapeHtml(q.explanation || "") + "</div>" +
        (q.explanations && !/^u\d+$/.test(q.id)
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
      '<div class="result-head"><div class="score-ring" style="--p:' + pct + '%"><span>' + pct + "%</span></div>" +
      '<div class="result-summary"><h2>' + esc(state.current.title) + '</h2><h3>' + scoreLine(score, total) + '</h3>' +
      (state.current.drill ? tr("Повтор ошибок не влияет на журнал.","Review does not affect the gradebook.","错题复习不计分。") :
        tr("Для журнала скачайте обезличенный результат и передайте его преподавателю.","Download and send your anonymous score to your instructor.","下载匿名成绩并交给教师。")) + '</div></div>';
    html += '<div class="quiz-foot qa-actions">' +
      (misses.length ? '<button class="btn" id="retry">' + tr("Повторить ошибки","Retry mistakes","重做错题") + " · " + misses.length + '</button>' : "") +
      (state.current.custom ? '<button class="btn secondary" id="redraw">' + tr("Новый вариант","New variant","新试卷") + '</button>' : "") +
      '<button class="btn secondary" id="r-again">' + tr("Пройти заново","Retake","重做") + '</button>' +
      (!state.current.drill ? '<button class="btn secondary" id="r-export">' + tr("Скачать файл для преподавателя","Download for instructor","下载成绩文件") + '</button>' : "") +
      '<button class="btn secondary" id="r-print">' + tr("Печать","Print","打印") + '</button>' +
      '<button class="btn secondary" id="r-close">' + tr("К тестам","All tests","返回测验") + '</button></div>';
    html += '<h3>' + tr("Результат по темам","Results by topic","各主题成绩") + '</h3><div class="topic-grid qa-review">';
    Object.keys(counts).forEach(function (id) {
      var row = counts[id];
      var link = id === "16" ? "alg.html" : id === "15" ? "scenarios.html?topic=water" : "method.html#m" + id.padStart(2,"0");
      html += '<a href="' + link + '" target="_blank" rel="noopener">' + esc(topics[id-1].title) + ' ↗ <b>' + row.right + ' / ' + row.total + '</b></a>';
    });
    html += '</div>';
    if (misses.length && RECO[state.current.file]) html += '<div class="qb-row">' + RECO[state.current.file].map(function (r) {
      return '<a target="_blank" rel="noopener" href="' + r.href + '">' + esc(r.label) + ' ↗</a>';
    }).join("") + '</div>';
    if (misses.length) html += '<label class="qa-filter"><input type="checkbox" id="errors">' + tr("Только ошибки","Only mistakes","仅看错题") + '</label>';
    quizPane.innerHTML = html + items;
    if (el("errors")) el("errors").onchange = function () { quizPane.classList.toggle("only-errors",this.checked); };
    quizPane.classList.remove("only-errors");

    if (!state.reported && !state.current.drill) {
      state.reported = true;
      document.dispatchEvent(new CustomEvent("pp:test-complete", {
        detail: {
          file: state.current.category ? state.current.category + ".json" : state.current.file,
          mix: state.current.mix,
          title: state.current.title,
          score: score,
          total: total,
          elapsedSeconds: Math.max(0, Math.round((Date.now() - state.startedAt) / 1000)),
          completedAt: Date.now()
        }
      }));
    }

    document.getElementById("r-print").addEventListener("click", function () { window.print(); });
    if (el("r-export")) el("r-export").onclick = function () { downloadQuizResult(state.current.file, state.current.title, score, total); };
    el("r-again").onclick = function () { begin(state.original); };
    if (el("redraw")) el("redraw").onclick = generate;
    if (el("retry")) el("retry").onclick = function () {
      begin({title:tr("Работа над ошибками","Review mistakes","错题复习"),questions:misses,drill:true,instant:true,custom:state.current.custom});
    };
    el("r-close").onclick = closeQuiz;
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("#test-list [data-test]");
    if (b) {
      var f = b.getAttribute("data-test");
      start(f);
    }
  });

  function loadBank() {
    PP.loadJson("tests/index.json").then(function (index) {
      state.index = index.tests;
      topics = state.index.filter(function (t) { return t.topic; });
      return Promise.all(state.index.map(function (t) {
        return PP.loadJson("tests/" + t.file).then(function (data) {
          if (data.questions.length !== t.count) throw new Error(t.file);
          return data.questions.map(function (q,i) {
            var topic = t.topic || t.topics[i];
            if (!topics[topic-1]) throw new Error(t.file);
            return Object.assign({},q,{topic:topic,file:t.file});
          });
        });
      }));
    }).then(function (sets) {
      bank = sets.flat();
      renderList();
      buildPanel();
      var set = PP.query("set");
      if (/^[1-9]\d?$/.test(set) && state.index[Number(set)-1]) start(state.index[Number(set)-1].file);
    }).catch(function (err) {
      PP.renderError(listEl,err);
      el("builder").hidden = true;
      var retry = document.createElement("button");
      retry.className = "btn";
      retry.textContent = tr("Повторить загрузку","Retry","重试");
      retry.onclick = function () { retry.disabled = true; loadBank(); };
      listEl.appendChild(retry);
    });
  }
  loadBank();
})();
