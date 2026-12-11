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
      '<button type="button" class="flow-node ' + (cls || "") + '" data-node="' + PP.escapeHtml(id) + '" aria-label="' +
      tr3("Пункт ", "Clause ", "第 ") + PP.escapeHtml(n.num) + tr3(": ", ": ", " 项：") + PP.escapeHtml(n.short) + '">' +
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
      '<div class="branch-label">После пункта 3 — ветвление по состоянию пострадавшего</div>' +
      '<div class="branch-cols">' +
      '<div class="branch-col"><div class="branch-cond yes">Есть сознание и дыхание → пункт 5</div>' +
      nodeButton("5", "") +
      "</div>" +
      '<div class="branch-col"><div class="branch-cond no-life">Нет сознания, нет дыхания → пункт 4.1</div>' +
      nodeButton("4.1", "") +
      "</div>" +
      '<div class="branch-col"><div class="branch-cond no-cons">Нет сознания, есть дыхание → пункт 4.2</div>' +
      nodeButton("4.2", "") +
      "</div>" +
      "</div>" +
      '<div class="recover-arrow"><span class="arr" aria-hidden="true">↳</span> При появлении у пострадавшего признаков жизни при проведении реанимации — переход к подпункту 4.2</div>' +
      "</div>";
    html += arrow();
    html += nodeButton("6", "");
    html += '<div class="branch-label" style="margin:10px 0 4px">Подпункты пункта 6 — карточки состояний</div>';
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
    html += '<h4>Текст Перечня мероприятий</h4>';
    html += '<p class="legal-text">' + PP.escapeHtml(node.full) + "</p>";
    if (node.how && node.how.length) {
      html += "<h4>Как выполнять</h4><ul>";
      node.how.forEach(function (h) {
        html += "<li>" + PP.escapeHtml(h) + "</li>";
      });
      html += "</ul>";
    }
    if (node.cards && node.cards.length) {
      html += "<h4>Подпункты</h4><div class=\"btn-row\">";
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
      '<p style="margin-top:14px;font-size:13.5px;color:var(--muted)">Источник: Приложение № 2 к Порядку оказания первой помощи (приказ Минздрава России от 03.05.2024 № 220н). <a href="npa.html#prikaz-220n/poryadok">Порядок и приложения</a></p>';
    return html;
  }

  function openNode(id, panel, titleEl, bodyEl) {
    var n = state.nodes[id];
    if (!n) return;
    titleEl.textContent = "Пункт " + n.num + ". " + n.short;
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

    var html = '<div class="step-node">' + PP.escapeHtml(s.title) + "</div>";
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
      hist = '<div class="step-history"><strong>Пройденный путь</strong><ol>';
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
    state.history.push({ title: s.title, answer: a.label });

    if (a.note) {
      stepExtra.innerHTML =
        '<div class="step-note"><strong>Важно.</strong> ' + PP.escapeHtml(a.note) + "</div>" +
        stepExtra.innerHTML;
    }

    if (a.end) {
      stepCard.innerHTML =
        '<div class="step-node">Алгоритм завершен</div>' +
        "<h3>Действия завершены</h3>" +
        '<div class="step-done"><p style="margin-top:0"><strong>' + PP.escapeHtml(a.label) + "</strong></p><p>" +
        PP.escapeHtml(a.end) + "</p></div>";
      var hist = '<div class="step-history"><strong>Пройденный путь</strong><ol>';
      state.history.forEach(function (h) {
        hist += "<li>" + PP.escapeHtml(h.title) + " — " + PP.escapeHtml(h.answer) + "</li>";
      });
      hist += "</ol></div>";
      stepExtra.innerHTML = hist;
      stepProgress.innerHTML = "";
      return;
    }

    var next = findStep(a.next);
    if (next) {
      state.step = next;
      renderStep();
    }
  }

  function resetAll() {
    state.step = state.data.steps[0];
    state.history = [];
    state.openNode = null;
    panelEl.hidden = true;
    statePanel.hidden = true;
    renderStep();
    stepExtra.innerHTML = "";
    showTab(0);
    flowEl.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function showTab(i) {
    tabs.forEach(function (t, k) {
      t.btn.setAttribute("aria-selected", k === i ? "true" : "false");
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

      var target = location.hash.replace("#", "");
      if (target.indexOf("node-") === 0) {
        var id = target.slice(5);
        if (state.nodes[id]) {
          openNode(id, panelEl, npTitle, npBody);
        }
      }
    })
    .catch(function (err) {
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
  document.getElementById("alg-reset").addEventListener("click", resetAll);
})();
