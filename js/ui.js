(function () {
  "use strict";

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

  // Static navigation is usable even before the language dictionary loads.
  function localizeAtlas() {
    if (window.PP_KNOWLEDGE_LOCALE) return;
    var lang = window.PP ? PP.getLang() : document.documentElement.lang;
    if (lang !== "en" && lang !== "zh") return;
    document.querySelectorAll("[data-atlas-" + lang + "]").forEach(function (el) {
      el.textContent = el.getAttribute("data-atlas-" + lang);
    });
  }
  localizeAtlas();
  document.addEventListener("DOMContentLoaded", localizeAtlas);
  var groups = document.querySelectorAll(".atlas-group");
  groups.forEach(function (group) {
    group.addEventListener("toggle", function () {
      if (group.open) groups.forEach(function (other) { if (group !== other) other.open = false; });
    });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && group.open) {
        event.stopPropagation();
        group.open = false;
        group.querySelector("summary").focus();
      }
    });
  });
  function closeMenus(event) {
    groups.forEach(function (group) {
      if (group.open && !group.contains(event.target)) group.open = false;
    });
  }
  document.addEventListener("click", closeMenus);
  document.addEventListener("focusin", closeMenus);

  /* ---------- Командная палитра ---------- */

  function pg(ru, en, zh, href) {
    return { ru: ru.split("|"), en: en.split("|"), zh: zh.split("|"), href: href };
  }

  var PAGES = [
    pg("Справочник|указатель каталог","Reference|index catalogue","参考资料|索引","reference.html"),
    pg("Особые условия оказания помощи|отдельный раздел базы знаний","First aid in special conditions|separate knowledge base section","特殊环境下的急救|独立知识库栏目","special-conditions.html"),
    pg("Международные источники|сравнительные рекомендации","International sources|comparison of guidelines","国际资料来源|比较指南","international.html"),
    pg("Задание курсанту|миссия файл","Assignment|mission file","学员任务|任务 文件","learner.html"),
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
  var loading = null;
  var indexGeneration = 0;

  function uiLabel(ru, en, zh) {
    var l = window.PP && PP.getLang ? PP.getLang() : "ru";
    return l === "zh" ? zh : l === "en" ? en : ru;
  }

  function loadKnowledgeItems(file, field, href, keywords) {
    return PP.loadJson(file).then(function (data) {
      var rows = data && data[field];
      return (Array.isArray(rows) ? rows : []).filter(function (row) {
        return row && typeof row.title === "string" && typeof row.id === "string" && row.id;
      }).map(function (row) {
        return { title: row.title, text: keywords(row), href: href + encodeURIComponent(row.id) };
      });
    }).catch(function () { return null; });
  }

  function buildIndex() {
    if (index) return Promise.resolve(index);
    if (loading) return loading;
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    var generation = indexGeneration;
    var items = PAGES.map(function (p) {
      var pair = p[lang] || p.ru;
      return { title: pair[0], text: pair[1], href: p.href };
    });

    var established = Promise.all([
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
          items.push({ title: uiLabel("Ситуация: ", "Scenario: ", "情景：") + s.title, text: s.description || "", href: "scenarios.html?case=" + encodeURIComponent(s.id) });
        });
        res[4].nodes.forEach(function (n) {
          items.push({
            title: uiLabel("Пункт ", "Item ", "第 ") + n.num + uiLabel("", "", " 项") + ". " + n.short,
            text: (n.how || []).join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        return items;
      })
      .catch(function () { return null; });

    loading = Promise.all([
      established,
      loadKnowledgeItems("data/special-conditions.json", "tracks", "special-conditions.html#track-", function (track) {
        return [track.description, track.audience].concat(track.topics || []).join(" ");
      }),
      loadKnowledgeItems("data/international-sources.json", "sources", "international.html#source-", function (source) {
        return [source.organization, source.scope, source.region].join(" ");
      })
    ]).then(function (groups) {
      if (generation !== indexGeneration) return false;
      index = (groups[0] || items).concat(groups[1] || [], groups[2] || []);
      // A partial index remains usable. Retry failed resources on the next open.
      if (groups.includes(null)) loading = null;
      return true;
    });

    return loading;
  }

  var overlay = document.createElement("div");
  overlay.className = "cmdk";
  overlay.hidden = true;
  overlay.innerHTML =
    '<div class="cmdk-panel" role="dialog" aria-modal="true" aria-label="Быстрый переход">' +
    '<div class="cmdk-header"><input id="cmdk-input" type="search" role="combobox" aria-expanded="true" aria-autocomplete="list" autocomplete="off" placeholder="Раздел, пункт, тема: жгут, судороги, СЛР" aria-controls="cmdk-list">' +
    '<button type="button" class="cmdk-close">×</button></div>' +
    '<ul id="cmdk-list" role="listbox" aria-label="Результаты"></ul>' +
    '<div class="cmdk-foot"><span>↑ ↓ — выбор</span><span>Enter — открыть</span><span>Esc — закрыть</span></div>' +
    "</div>";
  document.body.appendChild(overlay);

  var input = overlay.querySelector("#cmdk-input");
  input.setAttribute("aria-label", uiLabel("Поиск по сайту", "Search the site", "站内搜索"));
  var closeButton = overlay.querySelector(".cmdk-close");
  closeButton.setAttribute("aria-label", uiLabel("Закрыть", "Close", "关闭"));
  closeButton.addEventListener("click", close);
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
      list.innerHTML = '<li class="cmdk-empty" role="option" aria-disabled="true">' +
        (window.PP_KNOWLEDGE_LOCALE ? uiLabel("Введите минимум два символа", "Enter at least two characters", "请输入至少两个字符") : "Введите минимум два символа") + '</li>';
      input.removeAttribute("aria-activedescendant");
      current = -1;
      return;
    }
    var scored = [];
    (index || []).forEach(function (item) {
      var t = item.normalTitle || (item.normalTitle = norm(item.title));
      var body = item.normalText || (item.normalText = norm(item.text));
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
      list.innerHTML = '<li class="cmdk-empty" role="option" aria-disabled="true">' +
        (window.PP_KNOWLEDGE_LOCALE ? uiLabel("Ничего не найдено", "No matches found", "未找到匹配结果") : "Ничего не найдено") + '</li>';
      input.removeAttribute("aria-activedescendant");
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

  var lastFocus;
  function open() {
    if (index && !loading) index = null;
    var menuButton = document.querySelector('.nav-toggle[aria-expanded="true"]');
    if (menuButton) menuButton.click();
    lastFocus = menuButton || document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("cmdk-open");
    input.value = "";
    renderResults("");
    buildIndex().then(function (ready) {
      if (ready && !overlay.hidden && input.value.trim().length >= 2) renderResults(input.value);
    });
    input.focus();
  }

  function close() {
    overlay.hidden = true;
    document.body.classList.remove("cmdk-open");
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function go(i) {
    var r = results[i];
    if (!r || typeof r.href !== "string") return;
    // The command index is loaded from JSON; only allow same-origin navigation.
    var link = document.createElement("a");
    link.href = r.href;
    if (link.protocol !== "http:" && link.protocol !== "https:") return;
    if (link.origin !== location.origin) return;
    close();
    location.href = link.href;
  }

  // Keep command-palette filtering bounded on low-powered devices.
  input.maxLength = 120;
  input.addEventListener("input", function () {
    var v = input.value.slice(0, 120);
    if (!index) {
      buildIndex().then(function (ready) {
        if (ready && !overlay.hidden && input.value.slice(0, 120) === v) renderResults(v);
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
    if (document.body.classList.contains("pp-style-open")) return;
    if (e.key === "Tab" && !overlay.hidden) {
      e.preventDefault();
      (document.activeElement === input ? closeButton : input).focus();
      return;
    }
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

  // CSS handles rotation and resizing, including wide-to-narrow transitions.
  {
    var here = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    var tabs = [
      { href: "index.html", label: uiLabel("Главная", "Home", "首页"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>' },
      { href: "scenarios.html", label: uiLabel("Практика", "Practice", "练习"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/></svg>' },
      { href: "search.html", label: uiLabel("Поиск", "Search", "搜索"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></svg>' },
      { href: "progress.html", label: uiLabel("Профиль", "Profile", "个人"), icon: '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>' }
    ];
    var bar2 = document.createElement("nav");
    bar2.className = "tabbar";
    bar2.setAttribute("aria-label", "Разделы сайта");
    bar2.innerHTML = tabs
        .map(function (t) {
          var on = t.href === here;
          return (
            '<a href="' + t.href + '" class="' + (on ? "is-current" : "") + '"' +
            (on ? ' aria-current="page"' : "") + ">" + t.icon + "<span>" + t.label + "</span></a>"
          );
        })
        .join("");
    document.body.appendChild(bar2);
  }

  if (window.PP_KNOWLEDGE_LOCALE) {
    function translatePalette() {
      overlay.firstElementChild.setAttribute("aria-label", uiLabel("Быстрый переход", "Quick navigation", "快速导航"));
      input.setAttribute("aria-label", uiLabel("Поиск по сайту", "Search the site", "站内搜索"));
      closeButton.setAttribute("aria-label", uiLabel("Закрыть", "Close", "关闭"));
      input.placeholder = uiLabel("Раздел, пункт, тема: жгут, судороги, СЛР",
        "Section, item, topic: tourniquet, seizures, CPR", "栏目、条目、主题：止血带、抽搐、心肺复苏");
      list.setAttribute("aria-label", uiLabel("Результаты", "Results", "结果"));
      var hints = overlay.querySelectorAll(".cmdk-foot span");
      hints[0].textContent = uiLabel("↑ ↓ — выбор", "↑ ↓ — select", "↑ ↓ — 选择");
      hints[1].textContent = uiLabel("Enter — открыть", "Enter — open", "Enter — 打开");
      hints[2].textContent = uiLabel("Esc — закрыть", "Esc — close", "Esc — 关闭");
      bar2.setAttribute("aria-label", uiLabel("Разделы сайта", "Site sections", "网站栏目"));
      var links = bar2.querySelectorAll("a > span");
      links[0].textContent = uiLabel("Главная", "Home", "首页");
      links[1].textContent = uiLabel("Практика", "Practice", "练习");
      links[2].textContent = uiLabel("Поиск", "Search", "搜索");
      links[3].textContent = uiLabel("Профиль", "Profile", "个人");
    }
    translatePalette();
    document.addEventListener("pp:knowledge-locale", function () {
      indexGeneration++;
      index = loading = null;
      translatePalette();
      list.replaceChildren();
      input.removeAttribute("aria-activedescendant");
      current = -1;
      results = [];
      if (overlay.hidden) return;
      renderResults("");
      buildIndex().then(function (ready) {
        if (ready && !overlay.hidden) renderResults(input.value);
      });
    });
  }

  /* Кнопка «Поиск» в шапке открывает палитру вместо перехода на страницу поиска */
  var coverSearch = document.querySelector(".atlas-search");
  if (coverSearch) coverSearch.addEventListener("click", open);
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
