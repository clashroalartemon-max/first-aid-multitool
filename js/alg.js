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
    history: [],
    completed: false
  };

  var resetButton = document.getElementById("alg-reset");
  var flowEl = document.getElementById("flow");
  var outline = document.getElementById("alg-text-outline");
  var outlineList = document.getElementById("alg-outline-list");
  var glossaryRecords = [];
  var outlineOrigin = null;
  var selectionOrigin = null;
  var unresolvedNode = document.getElementById("alg-unresolved-node");
  var panelEl = document.getElementById("node-panel");
  var npTitle = document.getElementById("np-title");
  var npBody = document.getElementById("np-body");
  var npClose = document.getElementById("np-close");

  var stepCard = document.getElementById("step-card");
  var stepProgress = document.getElementById("step-progress");
  var stepExtra = document.getElementById("step-extra");
  var confirmMode = document.getElementById("alg-confirm-mode");
  var confirmArea = document.getElementById("alg-confirm-area");
  var confirmCaption = document.getElementById("alg-confirm-caption");
  var confirmAnswer = document.getElementById("alg-confirm-answer");
  var cancelAnswer = document.getElementById("alg-cancel-answer");
  var pendingAnswer = null;

  function clearPendingAnswer(returnFocus) {
    var previous=pendingAnswer;
    pendingAnswer=null;
    if(confirmArea)confirmArea.hidden=true;
    if(confirmCaption)confirmCaption.textContent="";
    if(stepCard && typeof stepCard.querySelectorAll==="function"){
      stepCard.querySelectorAll("[data-ans]").forEach(function(button){
        if(confirmMode&&confirmMode.checked)button.setAttribute("aria-pressed","false");
        else button.removeAttribute("aria-pressed");
      });
    }
    if(returnFocus && previous && previous.button && previous.button.isConnected)previous.button.focus();
  }
  function stageAnswer(i,button) {
    var current=state.step;
    if(state.completed || !current || !Number.isInteger(i) || i<0 ||
        !Array.isArray(current.answers) || !current.answers[i])return;
    if(!confirmMode || !confirmMode.checked || !confirmArea) {answerStep(i);return;}
    pendingAnswer={step:current,index:i,button:button};
    stepCard.querySelectorAll("[data-ans]").forEach(function(choice){
      choice.setAttribute("aria-pressed",String(choice===button));
    });
    confirmCaption.textContent=tr3("Выбрано — ещё не подтверждено: ","Selected — not yet confirmed: ","已选择但尚未确认：")+current.answers[i].label;
    confirmArea.hidden=false;
  }
  if(confirmMode && confirmAnswer && cancelAnswer) {
    confirmMode.addEventListener("change",function(){clearPendingAnswer(false);});
    confirmAnswer.addEventListener("click",function(){
      if(!pendingAnswer || !confirmMode.checked || state.completed || pendingAnswer.step!==state.step || tabs[1].pane.hidden || confirmArea.hidden) return;
      var i=pendingAnswer.index; clearPendingAnswer(false); answerStep(i);
    });
    cancelAnswer.addEventListener("click",function(){clearPendingAnswer(true);});
  }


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

  function renderOutline() {
    if (!outlineList) return;
    function entry(id) {
      var n = state.nodes[id];
      if (!n) return "";
      return '<li><button type="button" class="btn ghost" style="width:100%;text-align:left;overflow-wrap:anywhere;min-height:44px" data-node="' + PP.escapeHtml(id) + '" aria-controls="node-panel" aria-pressed="false">' +
        PP.escapeHtml(n.num) + " · " + PP.escapeHtml(n.short) + '</button><div data-outline-glossary="' + PP.escapeHtml(id) + '">' + reverseGlossary(n) + '</div></li>';
    }
    function group(title,contents) {
      return '<li><details open><summary>' + PP.escapeHtml(title) + '</summary><ul>' + contents + '</ul></details></li>';
    }
    var branch = group(tr3("После пункта 3 — ветвление по состоянию пострадавшего", "After item 3 — branching by the casualty's condition", "第3项之后——按伤员状态分支"), ["5","4.1","4.2"].map(entry).join(""));
    var sub = group(tr3("Подпункты пункта 6 — карточки состояний", "Sub-items of item 6 — condition cards", "第6项各分段——状态卡"),
      state.data.nodes.filter(function (node) {return node.parent === "6";}).map(function (node) {return entry(node.id);}).join(""));
    outlineList.innerHTML = '<ul style="display:grid;gap:6px;padding-left:1rem">' +
      ["1","2","3"].map(entry).join("") + branch + entry("6") + sub + ["7","8","9"].map(entry).join("") + '</ul>';
    outline.hidden = false;
  }

  function markSelectedNode(id) {
    document.querySelectorAll("#flow [data-node],#flow [data-state],#alg-outline-list [data-node],#state-cards-list [data-state]").forEach(function (button) {
      var selected=(button.getAttribute("data-node") || button.getAttribute("data-state")) === id;
      button.setAttribute("aria-pressed",String(selected));
      if(selected && button.closest("#alg-outline-list")) {
        var group=button.closest("details");
        if(group && group!==outline)group.open=true;
      }
    });
  }

  // Reverse only explicit, existing glossary links that target this exact node.
  // Never infer associations or derive new clinical conclusions.
  function reverseGlossary(node) {
    var href = "alg.html#node-" + node.id;
    var links = glossaryRecords.filter(function (item) {
      return Array.isArray(item.links) && item.links.some(function (link) {return link.href === href;});
    }).map(function (item) {
      return '<li><a href="glossary.html#g-' + encodeURIComponent(item.id) + '">' + PP.escapeHtml(item.term) + '</a></li>';
    });
    return links.length ? '<h4>' + tr3("Связанные ссылки из глоссария", "Links from the glossary", "来自术语表的链接") + '</h4><ul>' + links.join("") + '</ul>' : "";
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
    html += '<div data-reverse-glossary="' + PP.escapeHtml(node.id) + '">' + reverseGlossary(node) + '</div>';
    html +=
      '<p style="margin-top:14px;font-size:13.5px;color:var(--muted)">' + tr3("Источник: Приложение № 2 к Порядку оказания первой помощи (приказ Минздрава России от 03.05.2024 № 220н).", "Source: Appendix No. 2 to the First Aid Procedure (Order of the Russian Ministry of Health No. 220n of 03.05.2024).", "来源：俄罗斯联邦卫生部2024年5月3日第220н号命令批准的《急救程序》附件2。") + ' <a href="npa.html#prikaz-220n/poryadok">' + tr3("Порядок и приложения", "Procedure and appendices", "程序及附件") + '</a></p>';
    return html;
  }

  function openNode(id, panel, titleEl, bodyEl) {
    if (!Object.prototype.hasOwnProperty.call(state.nodes,id)) return;
    var n = state.nodes[id];
    if (!n) return;
    state.openNode = id;
    if (unresolvedNode) unresolvedNode.hidden = true;
    markSelectedNode(id);
    if (location.hash !== "#node-" + id) history.replaceState(history.state, "", location.pathname + location.search + "#node-" + id);
    titleEl.textContent = tr3("Пункт ", "Item ", "第 ") + n.num + tr3(". ", ". ", " 项。") + n.short;
    bodyEl.innerHTML = fillPanel(n);
    if (panel === panelEl) statePanel.hidden = true; else panelEl.hidden = true;
    panel.hidden = false;
    panel.scrollIntoView({ block: "start", behavior: "auto" });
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
    // Keep the track intact while moving between nodes and on Back.
    if (stepProgress.childElementCount !== total) {
      var dots = document.createDocumentFragment();
      for (var n = 0; n < total; n++) dots.appendChild(document.createElement("span"));
      stepProgress.replaceChildren(dots);
    }
    for (var i = 0; i < total; i++) {
      var nodeId=state.data.steps[i].node;
      var completed=state.history.some(function(h){return h.node===nodeId;});
      var cls = i + 1 === idx ? "current" : completed ? "done" : "";
      stepProgress.children[i].className = "step-dot " + cls;
    }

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
        html += '<button type="button" class="step-answer" data-ans="' + i + '"' + (confirmMode&&confirmMode.checked?' aria-pressed="false"':'') + '>' + PP.escapeHtml(a.label) + "</button>";
      });
      html += "</div>";
    }
    clearPendingAnswer(false);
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
    if(state.completed || !s || !Array.isArray(s.answers) || !Number.isInteger(i) || i<0)return;
    var a = s.answers[i];
    if (!a) return;
    var previous = state.history[state.history.length - 1];
    if (!previous || previous.node !== s.node || previous.answer !== a.label) {
      state.history.push({ node:s.node, title: s.title, answer: a.label, note: a.note });
      if (state.history.length > 50) state.history.shift();
    }

    if (a.end) {
      state.completed=true;
      clearPendingAnswer(false);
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
      stepExtra.innerHTML = hist + '<div class="btn-row" style="margin-top:16px"><button type="button" class="btn secondary" id="alg-reset-end" style="min-height:44px;scroll-margin-block-end:calc(88px + env(safe-area-inset-bottom))">' + tr3("Начать заново", "Start again", "重新开始") + '</button></div>';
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

  function resetAll(restartSteps) {
    outlineOrigin=null; selectionOrigin=null;
    if (!state.data || resetButton.disabled) return;
    state.step = state.data.steps[0];
    state.history = [];
    state.completed = false;
    clearPendingAnswer(false);
    state.openNode = null;
    if (unresolvedNode) unresolvedNode.hidden = true;
    markSelectedNode(null);
    panelEl.hidden = true;
    statePanel.hidden = true;
    renderStep();
    stepExtra.innerHTML = "";
    showTab(restartSteps === true ? 1 : 0);
    if (location.hash.indexOf("#node-") === 0) {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    if (restartSteps === true) { stepCard.tabIndex = -1; stepCard.focus(); }
    else tabs[0].btn.focus();
  }

  function showTab(i) {
    if(i!==1 && typeof clearPendingAnswer==="function")clearPendingAnswer(false);
    tabs.forEach(function (t, k) {
      t.btn.setAttribute("aria-selected", k === i ? "true" : "false");
      t.btn.tabIndex = k === i ? 0 : -1;
      t.pane.hidden = k !== i;
    });
  }

  function activateTab(i) {
    // User tab switch is not deep-link navigation. Do not retain selection
    // and a node hash belonging to a pane that is about to become hidden.
    var focusLost = tabs.some(function(tab, index) {
      return index!==i && !tab.pane.hidden && tab.pane.contains(document.activeElement);
    });
    var selectedElsewhere = (!panelEl.hidden && i !== 0) || (!statePanel.hidden && i !== 2) ||
      (unresolvedNode && !unresolvedNode.hidden && i !== 0);
    if (selectedElsewhere) {
      panelEl.hidden=true; statePanel.hidden=true; closeSelection();
      if(unresolvedNode)unresolvedNode.hidden=true;
      outlineOrigin=null; selectionOrigin=null;
    }
    showTab(i);
    if(focusLost)tabs[i].btn.focus();
  }

  function syncFromHash() {
    outlineOrigin=null; selectionOrigin=null;
    if (!state.data) return;
    var target = location.hash.replace("#", "");
    if (target.indexOf("node-") !== 0) {
      // History navigation away from a node must not show a stale selection.
      var active=document.activeElement;
      var focusLost=(!panelEl.hidden && panelEl.contains(active)) || (!statePanel.hidden && statePanel.contains(active));
      state.openNode=null; markSelectedNode(null); panelEl.hidden=true; statePanel.hidden=true;
      if(unresolvedNode)unresolvedNode.hidden=true;
      if(focusLost) {
        var currentTab=tabs.find(function(t){return !t.pane.hidden;});
        if(currentTab) currentTab.btn.focus();
      }
      return;
    }
    var id = target.slice(5);
    var lost=panelEl.contains(document.activeElement)||statePanel.contains(document.activeElement) ||
      tabs.some(function(tab,index){return index!==0 && !tab.pane.hidden && tab.pane.contains(document.activeElement);});
    showTab(0);
    if (Object.prototype.hasOwnProperty.call(state.nodes,id)) {
      openNode(id, panelEl, npTitle, npBody);
      if (lost && typeof npTitle.focus==="function") {
        npTitle.tabIndex=-1; npTitle.focus({preventScroll:true});
      }
    } else {
      state.openNode = null;
      markSelectedNode(null);
      panelEl.hidden = true;
      statePanel.hidden = true;
      if (unresolvedNode) unresolvedNode.hidden = false;
      if(lost)tabs[0].btn.focus();
    }
  }
  window.addEventListener("hashchange",syncFromHash);

  /* --- Инициализация --- */
  PP.loadJson("data/algorithm.json")
    .then(function (data) {
      state.data = data;
      data.nodes.forEach(function (n) {
        state.nodes[n.id] = n;
      });
      renderFlow();
      renderStateCards();
      renderOutline();
      PP.loadReferenceJson("data/glossary.json").then(function (glossary) {
        glossaryRecords = glossary.items || [];
        document.querySelectorAll("[data-reverse-glossary],[data-outline-glossary]").forEach(function (slot) {
          var node = state.nodes[slot.getAttribute("data-reverse-glossary") || slot.getAttribute("data-outline-glossary")];
          if (node) slot.innerHTML = reverseGlossary(node);
        });
      }).catch(function () {});
      state.step = data.steps[0];
      renderStep();
      resetButton.disabled = false;

      syncFromHash();
    })
    .catch(function (err) {
      showTab(0);
      flowEl.setAttribute("role", "alert");
      PP.renderError(flowEl, err);
    });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-node]");
    if (btn) {
      outlineOrigin=btn.closest("#alg-outline-list")?btn:null; selectionOrigin=btn;
      openNode(btn.getAttribute("data-node"), panelEl, npTitle, npBody);
      if(!panelEl.hidden){npTitle.tabIndex=-1;npTitle.focus({preventScroll:true});}
      return;
    }
    var st = e.target.closest("[data-state]");
    if (st) {
      outlineOrigin=null; selectionOrigin=st;
      var id = st.getAttribute("data-state");
      // A child panel's own hidden flag is insufficient: its entire tab may be
      // hidden after switching. Route by the visible pane and clicked origin.
      if (st.closest("#pane-states") && !tabs[2].pane.hidden) {
        openNode(id, statePanel, spTitle, spBody);
        if(!statePanel.hidden){spTitle.tabIndex=-1;spTitle.focus({preventScroll:true});}
      } else {
        openNode(id, panelEl, npTitle, npBody);
        if(!panelEl.hidden){npTitle.tabIndex=-1;npTitle.focus({preventScroll:true});}
      }
      return;
    }
    var op = e.target.closest("[data-open]");
    if (op) {
      // Preserve the originating card when the inner panel is replaced. A
      // child link opened from the states tab must stay inside that visible tab.
      if(!selectionOrigin || !selectionOrigin.isConnected)selectionOrigin=null;
      var insideState=Boolean(op.closest("#state-panel"));
      var destination=insideState?statePanel:panelEl;
      var destinationTitle=insideState?spTitle:npTitle;
      openNode(op.getAttribute("data-open"),destination,destinationTitle,insideState?spBody:npBody);
      if(!destination.hidden){destinationTitle.tabIndex=-1;destinationTitle.focus({preventScroll:true});}
      return;
    }
    if (e.target.closest("#alg-reset-end")) { resetAll(true); return; }
    var ans = e.target.closest("[data-ans]");
    if (ans && !tabs[1].pane.hidden && stepCard.contains(ans)) {
      var index=ans.getAttribute("data-ans");
      if(/^(0|[1-9]\d*)$/.test(index))stageAnswer(Number(index),ans);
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
      activateTab(next);
      tabs[next].btn.focus();
    });
    t.btn.addEventListener("click", function () {
      activateTab(i);
    });
  });

  function closeSelection() {
    state.openNode = null; markSelectedNode(null);
    if (location.hash.indexOf("#node-") === 0) history.replaceState(history.state, "", location.pathname + location.search);
  }
  npClose.addEventListener("click", function () {
    panelEl.hidden = true; closeSelection();
    if(outlineOrigin && outlineOrigin.isConnected){
      var group=outlineOrigin.closest("details");
      if(group)group.open=true;
      if(outline)outline.open=true;
      outlineOrigin.focus();
    } else if(selectionOrigin && selectionOrigin.isConnected) selectionOrigin.focus();
    else tabs[0].btn.focus();
    outlineOrigin=null; selectionOrigin=null;
  });
  spClose.addEventListener("click", function () {
    statePanel.hidden = true; closeSelection();
    if(selectionOrigin && selectionOrigin.isConnected) selectionOrigin.focus();
    else tabs[2].btn.focus();
    selectionOrigin=null; outlineOrigin=null;
  });
  showTab(0);
  resetButton.addEventListener("click", resetAll);
})();
