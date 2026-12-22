(function () {
  "use strict";

  function tr3(ru, en, zh) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  var state = {
    data: null,
    nodes: {},
    openNode: null,
    step: null,
    history: []
  };

  var resetButton = document.getElementById("alg-reset");
  var flowEl = document.getElementById("flow");
  var panelEl = document.getElementById("node-panel");
  var npTitle = document.getElementById("np-title");
  var npBody = document.getElementById("np-body");
  var npClose = document.getElementById("np-close");

  var stepCard = document.getElementById("step-card");
  var stepProgress = document.getElementById("step-progress");
  var stepExtra = document.getElementById("step-extra");

  var stateList = document.getElementById("state-cards-list");
  var statePanel = document.getElementById("state-panel");
  var spTitle = document.getElementById("sp-title");
  var spBody = document.getElementById("sp-body");
  var spClose = document.getElementById("sp-close");

  var tabs = [
    { btn: document.getElementById("tab-scheme"), pane: document.getElementById("pane-scheme") },
    { btn: document.getElementById("tab-steps"), pane: document.getElementById("pane-steps") },
    { btn: document.getElementById("tab-states"), pane: document.getElementById("pane-states") }
  ];

  function nodeButton(id, cls) {
    var n = state.nodes[id];
    if (!n) return "";
    return (
      '<button type="button" class="flow-node ' + (cls || "") + '" data-node="' + PP.escapeHtml(id) + '">' +
      '<span class="fn-head"><span class="num">' + PP.escapeHtml(n.num) + "</span>" +
      '<span class="fn-title">' + PP.escapeHtml(n.short) + "</span></span></button>"
    );
  }

  function arrow() {
    return '<div class="flow-arrow" aria-hidden="true"></div>';
  }

  function renderFlow() {
    var html = "";
    html += nodeButton("1", "");
    html += arrow();
    html += nodeButton("2", "");
    html += arrow();
    html += nodeButton("3", "");
    html +=
      '<div class="branch" style="margin-top:12px">' +
      '<div class="branch-label">' + tr3("После пункта 3 — ветвление по состоянию пострадавшего", "After item 3 — branching by the casualty's condition", "第3项之后——按伤员状态分支") + '</div>' +
      '<div class="branch-cols">' +
      '<div class="branch-col"><div class="branch-cond yes">' + tr3("Есть сознание и дыхание → пункт 5", "Conscious and breathing → item 5", "有意识和呼吸 → 第5项") + '</div>' +
      nodeButton("5", "") +
      "</div>" +
      '<div class="branch-col"><div class="branch-cond no-life">' + tr3("Нет сознания, нет дыхания → пункт 4.1", "Unconscious, not breathing → item 4.1", "无意识、无呼吸 → 第4.1项") + '</div>' +
      nodeButton("4.1", "") +
      "</div>" +
      '<div class="branch-col"><div class="branch-cond no-cons">' + tr3("Нет сознания, есть дыхание → пункт 4.2", "Unconscious but breathing → item 4.2", "无意识但有呼吸 → 第4.2项") + '</div>' +
      nodeButton("4.2", "") +
      "</div>" +
      "</div>" +
      '<div class="recover-arrow"><span class="arr" aria-hidden="true">↳</span> ' + tr3("При появлении у пострадавшего признаков жизни при проведении реанимации — переход к подпункту 4.2", "If the casualty shows signs of life during resuscitation, go to item 4.2", "复苏过程中若伤员出现生命迹象，请转至第4.2项") + '</div>' +
      "</div>";
    html += arrow();
    html += nodeButton("6", "");
    html += '<div class="branch-label" style="margin:10px 0 4px">' + tr3("Подпункты пункта 6 — карточки состояний", "Sub-items of item 6 — condition cards", "第6项各分段——状态卡") + '</div>';
    html += '<div class="state-cards">';
    state.data.nodes
      .filter(function (n) {
        return n.parent === "6";
      })
      .forEach(function (n) {
        html +=
          '<button type="button" class="state-card" data-state="' + PP.escapeHtml(n.id) + '">' +
          '<span class="num">' + PP.escapeHtml(n.num) + "</span>" +
          '<div class="sc-title">' + PP.escapeHtml(n.short) + "</div></button>";
      });
    html += "</div>";
    html += arrow();
    html += nodeButton("7", "");
    html += arrow();
    html += nodeButton("8", "");
    html += arrow();
    html += nodeButton("9", "");
    flowEl.innerHTML = html;
  }

  function fillPanel(node) {
    var html = "";
    html +=  '<h4>' + tr3("Текст Перечня мероприятий", "Text of the list of measures", "措施清单文本") + '</h4>';
    html += '<p class="legal-text">' + PP.escapeHtml(node.full) + "</p>";
    if (node.how && node.how.length) {
      html += tr3("<h4>Как выполнять</h4><ul>", "<h4>How to perform</h4><ul>", "<h4>如何操作</h4><ul>");
      node.how.forEach(function (h) {
        html += "<li>" + PP.escapeHtml(h) + "</li>";
      });
      html += "</ul>";
    }
    if (node.cards && node.cards.length) {
      html += tr3("<h4>Подпункты</h4><div class=\"btn-row\">", "<h4>Sub-items</h4><div class=\"btn-row\">", "<h4>子项</h4><div class=\"btn-row\">");
      node.cards.forEach(function (c) {
        var n = state.nodes[c];
        if (n) {
          html +=
            '<button type="button" class="btn ghost" data-open="' + PP.escapeHtml(c) + '">' +
            PP.escapeHtml(n.num) + " · " + PP.escapeHtml(n.short) + "</button>";
        }
      });
      html += "</div>";
    }
    html +=
      '<p style="margin-top:14px;font-size:13.5px;color:var(--muted)">' + tr3("Источник: Приложение № 2 к Порядку оказания первой помощи (приказ Минздрава России от 03.05.2024 № 220н).", "Source: Appendix No. 2 to the First Aid Procedure (Order of the Russian Ministry of Health No. 220n of 03.05.2024).", "来源：俄罗斯联邦卫生部2024年5月3日第220н号命令批准的《急救程序》附件2。") + ' <a href="npa.html#prikaz-220n/poryadok">' + tr3("Порядок и приложения", "Procedure and appendices", "程序及附件") + '</a></p>';
    return html;
  }

  function openNode(id, panel, titleEl, bodyEl) {
    var n = state.nodes[id];
    if (!n) return;
    titleEl.textContent = tr3("Пункт ", "Item ", "第 ") + n.num + tr3(". ", ". ", " 项。") + n.short;
    bodyEl.innerHTML = fillPanel(n);
    panel.hidden = false;
    panel.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function renderStateCards() {
    var html = "";
    state.data.nodes
      .filter(function (n) {
        return n.parent === "6";
      })
      .forEach(function (n) {
        html +=
          '<button type="button" class="state-card" data-state="' + PP.escapeHtml(n.id) + '">' +
          '<span class="num">' + PP.escapeHtml(n.num) + "</span>" +
          '<div class="sc-title">' + PP.escapeHtml(n.short) + "</div></button>";
      });
    stateList.innerHTML = html;
  }

  /* --- Пошаговый режим --- */
  function findStep(id) {
    return state.data.steps.filter(function (s) {
      return s.node === id;
    })[0];
  }

  function renderStep() {
    var s = state.step;
    if (!s) return;
    var total = state.data.steps.length;
    var idx = state.data.steps.indexOf(s) + 1;
    var dots = "";
    for (var i = 0; i < total; i++) {
      var cls = i + 1 < idx ? "done" : i + 1 === idx ? "current" : "";
      dots += '<span class="step-dot ' + cls + '"></span>';
    }
    stepProgress.innerHTML = dots;

    var previous = state.history[state.history.length - 1];
    var html = previous && previous.note
      ? '<div class="step-note" role="status"><strong>' + tr3("Важно. ", "Important. ", "重要。") +
        '</strong>' + PP.escapeHtml(previous.note) + '</div>' : "";
    html += '<div class="step-node">' + PP.escapeHtml(s.title) + "</div>";
    html += "<h3>" + PP.escapeHtml(s.title.replace(/^Шаг \d+(\.\d+)?\.\s*/, "")) + "</h3>";
    html += "<p>" + PP.escapeHtml(s.text) + "</p>";
    if (s.question) {
      html += '<div class="step-q">' + PP.escapeHtml(s.question) + "</div>";
      html += '<div class="step-answers">';
      s.answers.forEach(function (a, i) {
        html += '<button type="button" class="step-answer" data-ans="' + i + '">' + PP.escapeHtml(a.label) + "</button>";
      });
      html += "</div>";
    }
    stepCard.innerHTML = html;

    var hist = "";
    if (state.history.length) {
      hist = '<div class="step-history"><strong>' + tr3("Пройденный путь", "Path taken", "已走过路径") + '</strong><ol>';
      state.history.forEach(function (h) {
        hist += "<li>" + PP.escapeHtml(h.title) + " — " + PP.escapeHtml(h.answer) + "</li>";
      });
      hist += "</ol></div>";
    }
    stepExtra.innerHTML = hist;
  }

  function answerStep(i) {
    var s = state.step;
    var a = s.answers[i];
    if (!a) return;
    var previous = state.history[state.history.length - 1];
    if (!previous || previous.title !== s.title || previous.answer !== a.label) {
      state.history.push({ title: s.title, answer: a.label, note: a.note });
      if (state.history.length > 50) state.history.shift();
    }

    if (a.end) {
      stepCard.innerHTML =
        '<div class="step-node">' + tr3("Алгоритм завершен", "Algorithm complete", "算法已完成") + '</div>' +
        tr3("<h3>Действия завершены</h3>", "<h3>Actions completed</h3>", "<h3>操作已完成</h3>") +
        '<div class="step-done"><p style="margin-top:0"><strong>' + PP.escapeHtml(a.label) + "</strong></p><p>" +
        PP.escapeHtml(a.end) + "</p></div>";
      var hist = '<div class="step-history"><strong>' + tr3("Пройденный путь", "Path taken", "已走过路径") + '</strong><ol>';
      state.history.forEach(function (h) {
        hist += "<li>" + PP.escapeHtml(h.title) + " — " + PP.escapeHtml(h.answer) + "</li>";
      });
      hist += "</ol></div>";
      stepExtra.innerHTML = hist;
      stepProgress.innerHTML = "";
      stepCard.tabIndex = -1;
      stepCard.focus();
      return;
    }

    var next = findStep(a.next);
    if (next) {
      state.step = next;
      renderStep();
      stepCard.tabIndex = -1;
      stepCard.focus();
    }
  }

  function resetAll() {
    if (!state.data || resetButton.disabled) return;
    state.step = state.data.steps[0];
    state.history = [];
    state.openNode = null;
    panelEl.hidden = true;
    statePanel.hidden = true;
    renderStep();
    stepExtra.innerHTML = "";
    showTab(0);
    if (location.hash.indexOf("#node-") === 0) {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    tabs[0].btn.focus();
  }

  function showTab(i) {
    tabs.forEach(function (t, k) {
      t.btn.setAttribute("aria-selected", k === i ? "true" : "false");
      t.btn.tabIndex = k === i ? 0 : -1;
      t.pane.hidden = k !== i;
    });
  }

  /* --- Инициализация --- */
  PP.loadJson("data/algorithm.json")
    .then(function (data) {
      state.data = data;
      data.nodes.forEach(function (n) {
        state.nodes[n.id] = n;
      });
      renderFlow();
      renderStateCards();
      state.step = data.steps[0];
      renderStep();
      resetButton.disabled = false;

      var target = location.hash.replace("#", "");
      if (target.indexOf("node-") === 0) {
        var id = target.slice(5);
        if (state.nodes[id]) {
          openNode(id, panelEl, npTitle, npBody);
        }
      }
    })
    .catch(function (err) {
      showTab(0);
      flowEl.setAttribute("role", "alert");
      PP.renderError(flowEl, err);
    });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-node]");
    if (btn) {
      openNode(btn.getAttribute("data-node"), panelEl, npTitle, npBody);
      return;
    }
    var st = e.target.closest("[data-state]");
    if (st) {
      var id = st.getAttribute("data-state");
      if (!statePanel.hidden || document.getElementById("pane-states").hidden === false) {
        openNode(id, statePanel, spTitle, spBody);
      } else {
        openNode(id, panelEl, npTitle, npBody);
      }
      return;
    }
    var op = e.target.closest("[data-open]");
    if (op) {
      openNode(op.getAttribute("data-open"), panelEl, npTitle, npBody);
      return;
    }
    var ans = e.target.closest("[data-ans]");
    if (ans) {
      answerStep(Number(ans.getAttribute("data-ans")));
    }
  });

  tabs.forEach(function (t, i) {
    t.btn.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      var next;
      switch (event.key) {
        case "ArrowRight": next = (i + 1) % tabs.length; break;
        case "ArrowLeft": next = (i + tabs.length - 1) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      showTab(next);
      tabs[next].btn.focus();
    });
    t.btn.addEventListener("click", function () {
      showTab(i);
    });
  });

  npClose.addEventListener("click", function () {
    panelEl.hidden = true;
  });
  spClose.addEventListener("click", function () {
    statePanel.hidden = true;
  });
  showTab(0);
  resetButton.addEventListener("click", resetAll);
})();
