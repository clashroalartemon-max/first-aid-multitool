(function () {
  "use strict";

  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Индикатор прокрутки ---------- */

  var bar = document.createElement("div");
  bar.className = "scroll-progress";
  bar.setAttribute("aria-hidden", "true");
  bar.innerHTML = "<i></i>";
  document.body.appendChild(bar);
  var barFill = bar.firstChild;
  var barFrame = 0;

  function updateBar() {
    barFrame = 0;
    var h = document.documentElement;
    var max = h.scrollHeight - h.clientHeight;
    var pct = max > 0 ? (h.scrollTop || document.body.scrollTop) / max : 0;
    barFill.style.width = Math.min(100, Math.max(0, pct * 100)).toFixed(2) + "%";
  }

  window.addEventListener(
    "scroll",
    function () {
      if (barFrame) return;
      barFrame = window.requestAnimationFrame(updateBar);
    },
    { passive: true }
  );
  updateBar();

  /* ---------- Компактная шапка ---------- */

  var topbar = document.querySelector(".topbar");
  if (topbar) {
    var onScroll = function () {
      document.body.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Появление блоков ---------- */

  if (!reduce && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(
      ".card, .quick-tile, .test-card, .cheat, .article-page, .node-panel, .hero-copy > *, .section-title"
    );
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    var revealCount = 0;
    Array.prototype.forEach.call(targets, function (el, i) {
      if (revealCount >= 24) return;
      revealCount += 1;
      el.classList.add("reveal");
      el.style.transitionDelay = Math.min(i % 6, 5) * 40 + "ms";
      io.observe(el);
    });
  }

  /* ---------- Командная палитра ---------- */

  function pg(ru, en, zh, href) {
    return { ru: ru.split("|"), en: en.split("|"), zh: zh.split("|"), href: href };
  }

  var PAGES = [
    pg("Главная|справочник обязанности сотрудника", "Home|officer duties reference", "首页|参考资料 警察职责", "index.html"),
    pg("Нормативные правовые акты|статьи законы приказ 220н", "Legal acts|articles laws order 220n", "规范性法律文件|条款 法律 第220n号命令", "npa.html"),
    pg("Алгоритм первой помощи|схема шаги пошаговый режим", "First aid algorithm|scheme steps step-by-step mode", "急救流程|流程图 步骤 分步模式", "alg.html"),
    pg("Методичка|статьи кровотечения слр ожоги", "Study guide|articles bleeding CPR burns", "教学材料|文章 出血 心肺复苏 烧伤", "method.html"),
    pg("Проверь себя|тесты вопросы результат", "Test yourself|tests questions result", "自我检测|测试 问题 结果", "tests.html"),
    pg("Ситуации|сценарии решения разбор", "Scenarios|scenarios decisions review", "情景演练|情景 决策 分析", "scenarios.html"),
    pg("Инструменты|метроном таймер жгута чек-лист", "Tools|metronome tourniquet timer checklist", "工具|节拍器 止血带计时器 清单", "tools.html"),
    pg("Поиск по сайту|найти термин", "Site search|find a term", "站内搜索|查找术语", "search.html"),
    pg("Метроном СЛР|темп 110 компрессии цикл 30:2", "CPR metronome|rate 110 compressions cycle 30:2", "心肺复苏节拍器|频率110 按压 30:2循环", "tools.html#main"),
    pg("Таймер жгута|время наложения кровотечение", "Tourniquet timer|application time bleeding", "止血带计时器|绑扎时间 出血", "tools.html#main"),
    pg("Чек-лист выезда|последовательность мероприятий", "Departure checklist|sequence of actions", "出警清单|措施顺序", "tools.html#main"),
    pg("Как пользоваться|карта разделов режимы горячие клавиши офлайн", "How to use|site map modes hotkeys offline", "使用说明|栏目地图 模式 快捷键 离线", "guide.html"),
    pg("Глоссарий|термины определения первая помощь жгут слр", "Glossary|terms definitions first aid tourniquet CPR", "术语表|术语 定义 急救 止血带 心肺复苏", "glossary.html"),
    pg("Вопросы и ответы|частые вопросы сохранение актуальность норм", "FAQ|common questions saving current rules", "问答|常见问题 保存 规范时效", "faq.html"),
    pg("Преподавателю|планы занятий критерии печать теста с ключом", "For teachers|lesson plans criteria printable test with key", "教师专区|课程计划 评价标准 打印测试含答案", "teachers.html"),
    pg("Мой прогресс|баллы уровни достижения", "My progress|points levels achievements", "我的进度|积分 等级 成就", "progress.html"),
    pg("Обратная связь|ошибка предложение вопрос отзыв", "Feedback|error suggestion question review", "反馈|错误 建议 问题 评价", "feedback.html"),
    pg("О ресурсе|паспорт ресурса безопасность версии", "About|resource passport security versions", "关于本站|资源说明 安全 版本", "about.html")

  ];

  var index = null;
  var indexLoaded = false;
  var loading = null;

  function uiLabel(ru, en, zh) {
    var l = window.PP && PP.getLang ? PP.getLang() : "ru";
    return l === "zh" ? zh : l === "en" ? en : ru;
  }

  function buildIndex() {
    if (indexLoaded) return Promise.resolve(index);
    if (loading) return loading;
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    var items = PAGES.map(function (p) {
      var pair = p[lang] || p.ru;
      return { title: pair[0], text: pair[1], href: p.href };
    });

    loading = Promise.all([
      PP.loadJson("data/npa-list.json"),
      PP.loadJson("data/method-index.json"),
      PP.loadJson("tests/index.json"),
      PP.loadJson("scenarios/index.json"),
      PP.loadJson("data/algorithm.json")
    ])
      .then(function (res) {
        res[0].items.forEach(function (d) {
          items.push({
            title: d.short || d.title,
            text: d.title + " " + (d.short || ""),
            href: "npa.html#" + (d.file.indexOf("220n") !== -1 ? "prikaz-220n" : d.file.indexOf("police") !== -1 ? "fz-3" : "fz-323")
          });
        });
        res[1].articles.forEach(function (a) {
          items.push({ title: a.title, text: a.lead || "", href: "method.html#" + a.id });
        });
        res[2].tests.forEach(function (t) {
          items.push({ title: uiLabel("Тест: ", "Test: ", "测试：") + t.title, text: t.description || "", href: "tests.html" });
        });
        res[3].items.forEach(function (s) {
          items.push({ title: uiLabel("Ситуация: ", "Scenario: ", "情景：") + s.title, text: s.description || "", href: "scenarios.html" });
        });
        res[4].nodes.forEach(function (n) {
          items.push({
            title: uiLabel("Пункт ", "Item ", "第 ") + n.num + uiLabel("", "", " 项") + ". " + n.short,
            text: (n.how || []).join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        index = items;
        indexLoaded = true;
        return items;
      })
      .catch(function () {
        // Keep the built-in page shortcuts usable, but allow a later retry
        // for the data-backed entries when the network becomes available.
        index = items;
        loading = null;
        return items;
      });

    return loading;
  }

  var overlay = document.createElement("div");
  overlay.className = "cmdk";
  overlay.id = "cmdk-overlay";
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Быстрый переход">' +
    '<input id="cmdk-input" type="search" autocomplete="off" placeholder="Раздел, пункт, тема: жгут, судороги, СЛР" aria-label="Поиск по разделам" aria-controls="cmdk-list">' +
    '<ul id="cmdk-list" role="listbox" aria-label="Результаты"></ul>' +
    '<div class="cmdk-foot"><span>↑ ↓ — выбор</span><span>Enter — открыть</span><span>Esc — закрыть</span></div>' +
    "</div>";
  document.body.appendChild(overlay);

  var lastFocus = null;
  var triggerButton = document.querySelector(".search-jump button");
  if (triggerButton) {
    triggerButton.setAttribute("aria-haspopup", "dialog");
    triggerButton.setAttribute("aria-controls", "cmdk-overlay");
    triggerButton.setAttribute("aria-expanded", "false");
  }
  var input = overlay.querySelector("#cmdk-input");
  var list = overlay.querySelector("#cmdk-list");
  var current = -1;
  var results = [];

  function norm(s) {
    return PP.normalizeText(s);
  }

  function renderResults(q) {
    var query = norm(q);
    if (query.length < 2) {
      results = [];
      list.innerHTML = '<li class="cmdk-empty">Введите минимум два символа</li>';
      current = -1;
      return;
    }
    var scored = [];
    (index || []).forEach(function (item) {
      var t = norm(item.title);
      var body = norm(item.text);
      var score = -1;
      if (t.indexOf(query) === 0) score = 0;
      else if (t.indexOf(query) !== -1) score = 1;
      else if (body.indexOf(query) !== -1) score = 2;
      if (score >= 0) scored.push({ item: item, score: score });
    });
    scored.sort(function (a, b) {
      return a.score - b.score;
    });
    results = scored.slice(0, 8).map(function (s) {
      return s.item;
    });
    if (!results.length) {
      list.innerHTML = '<li class="cmdk-empty">Ничего не найдено</li>';
      current = -1;
      return;
    }
    list.innerHTML = results
      .map(function (r, i) {
        return (
          '<li role="option" id="cmdk-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
          '<span class="cmdk-title">' + PP.escapeHtml(r.title) + "</span>" +
          (r.text ? '<span class="cmdk-text">' + PP.escapeHtml(r.text) + "</span>" : "") +
          "</li>"
        );
      })
      .join("");
    current = 0;
    select(0);
  }

  function select(i) {
    var nodes = list.querySelectorAll("li[data-i]");
    if (!nodes.length) return;
    current = (i + nodes.length) % nodes.length;
    Array.prototype.forEach.call(nodes, function (n, k) {
      n.setAttribute("aria-selected", k === current ? "true" : "false");
      n.classList.toggle("is-active", k === current);
    });
    input.setAttribute("aria-activedescendant", "cmdk-opt-" + current);
    var active = nodes[current];
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }

  function open() {
    lastFocus = document.activeElement === document.body ? triggerButton : document.activeElement;
    overlay.hidden = false;
    if (triggerButton) triggerButton.setAttribute("aria-expanded", "true");
    document.body.classList.add("cmdk-open");
    input.value = "";
    renderResults("");
    buildIndex().then(function () {
      if (input.value.trim().length >= 2) renderResults(input.value);
    });
    input.focus();
  }

  function close() {
    overlay.hidden = true;
    if (triggerButton) triggerButton.setAttribute("aria-expanded", "false");
    document.body.classList.remove("cmdk-open");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    lastFocus = null;
  }

  function go(i) {
    var r = results[i];
    if (!r) return;
    close();
    location.href = r.href;
  }

  // The search input is the only tab stop in this listbox-style dialog.
  overlay.addEventListener("keydown", function (e) {
    if (e.key === "Tab" && !overlay.hidden) {
      e.preventDefault();
      input.focus();
    }
  });

  input.addEventListener("input", function () {
    var v = input.value;
    if (!indexLoaded) {
      buildIndex().then(function () {
        renderResults(v);
      });
      return;
    }
    renderResults(v);
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      select(current + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      select(current - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(current);
    } else if (e.key === "Escape") {
      close();
    }
  });

  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) close();
    var li = e.target.closest("li[data-i]");
    if (li) go(Number(li.getAttribute("data-i")));
  });

  document.addEventListener("keydown", function (e) {
    var isK = (e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K");
    if (isK) {
      e.preventDefault();
      if (overlay.hidden) open();
      else close();
      return;
    }
    if (e.key === "Escape" && !overlay.hidden) {
      close();
      return;
    }
    var tag = (document.activeElement && document.activeElement.tagName) || "";
    var typing = tag === "INPUT" || tag === "TEXTAREA" || document.activeElement.isContentEditable;
    if (e.key === "/" && !typing && overlay.hidden) {
      e.preventDefault();
      open();
    }
  });

  /* ---------- Нижняя панель разделов на узких экранах ---------- */

  if (window.matchMedia && window.matchMedia("(max-width: 1180px)").matches) {
    var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    var icon = function (d) {
      return (
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        d +
        "</svg>"
      );
    };
    var tabs = [
      { href: "index.html", label: "Главная", d: '<path d="M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z"/>' },
      { href: "alg.html", label: "Алгоритм", d: '<circle cx="6" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.4 6H13a3.5 3.5 0 0 1 0 7H9a3.5 3.5 0 0 0 0 7h6.6"/>' },
      { href: "scenarios.html", label: "Ситуации", d: '<path d="M4 6.5h16M4 12h16M4 17.5h10"/>' },
      { href: "tests.html", label: "Тесты", d: '<path d="M5 12.5l4 4 10-10"/>' },
      { href: "tools.html", label: "Инструменты", d: '<circle cx="6" cy="6" r="1.6"/><circle cx="12" cy="6" r="1.6"/><circle cx="18" cy="6" r="1.6"/><circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="12" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/>' }
    ];
    var bar2 = document.createElement("nav");
    bar2.className = "tabbar";
    bar2.setAttribute("aria-label", "Разделы сайта");
    bar2.innerHTML = tabs
        .map(function (t) {
          var on = t.href === here;
          return (
            '<a href="' + t.href + '" class="' + (on ? "is-current" : "") + '"' +
            (on ? ' aria-current="page"' : "") + ">" + icon(t.d) + "<span>" + t.label + "</span></a>"
          );
        })
        .join("");
    document.body.appendChild(bar2);
  }

  /* Кнопка «Поиск» в шапке открывает палитру вместо перехода на страницу поиска */
  var jumpWrap = document.querySelector(".search-jump");
  if (jumpWrap) {
    var btn = jumpWrap.querySelector("button");
    if (btn) {
      btn.removeAttribute("onclick");
      btn.setAttribute("aria-keyshortcuts", "Control+K");
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        open();
      });
    }
  }
})();
