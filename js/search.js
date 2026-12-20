(function () {
  "use strict";

  var src = { npa: [], method: [], alg: [], glossary: [], faq: [], pages: [] };
  var loaded = false;

  var qEl = document.getElementById("site-q");
  var resEl = document.getElementById("site-results");
  var statusEl = document.getElementById("site-status");
  var fNpa = document.getElementById("f-npa");
  var fMethod = document.getElementById("f-method");
  var fAlg = document.getElementById("f-alg");
  var fGloss = document.getElementById("f-gloss");
  var fFaq = document.getElementById("f-faq");
  var fPages = document.getElementById("f-pages");

  function T(ru, en, zh) {
    if (PP.getLang() === "zh" && zh) return zh;
    return (window.PP_SETTINGS && window.PP_SETTINGS.getLang && window.PP_SETTINGS.getLang() === "en") ? en : ru;
  }

  // Method ID → paragraph, scenario and quiz set. Only curated destinations.
  var routes = {
    m02:["1","k01",2], m03:["2","k06",4], m04:["4.1","k02",3],
    m05:["4.1","s048",3], m06:["4.2","s006",2], m07:["1","k04",4],
    m08:["6.3","k03",2], m09:["6.4","k07",5], m10:["1","k05",5],
    m11:["6.6","k08",4], m14:["9","s026",5]
  };

  function practiceLinks(item) {
    var route = routes[item.methodId];
    if (!route) return "";
    function link(url, ru, en, zh) {
      return '<a href="' + url + '">' + (PP.getLang() === "zh" ? zh : T(ru,en)) + '</a>';
    }
    return '<div class="study-links">' +
      link("alg.html#node-" + route[0], "Алгоритм", "Algorithm", "流程") +
      link("npa.html#prikaz-220n/prilozhenie-2", "Приказ № 220н", "Order 220n", "第220н号令") +
      link("scenarios.html?case=" + route[1], "Ситуация", "Scenario", "情景") +
      link("tests.html?set=" + route[2], "Учебный тест", "Quiz set", "测试") + '</div>';
  }

  var SYN = {
    "турникет": ["жгут", "наружные кровотечения"],
    "aed": ["дефибриллятор", "анд"],
    "cpr": ["слр", "реанимация"],
    "сердечный массаж": ["слр", "компрессии"],
    "задохнулся": ["инородное тело"],
    "искусственное дыхание": ["слр", "вдох"],
    "непрямой массаж": ["компрессия", "слр"],
    "клиническая смерть": ["реанимация", "слр"],
    "обморок": ["сознание"],
    "кровь": ["кровотечение"],
    "удушение": ["инородное тело", "удушье"],
    "перелом": ["травма", "иммобилизация"],
    "дефибриллятор": ["анд"],
    "жгут": ["кровотечение"],
    "отморожение": ["переохлаждение"],
    "скорая": ["вызов", "передача"]
  };

  var PAGES = [
    { title: T("Как пользоваться","User guide","使用指南"), text: T("карта разделов режимы горячие клавиши офлайн печать","sections modes keyboard shortcuts offline printing","章节 模式 快捷键 离线 打印"), href: "guide.html" },
    { title: T("Глоссарий","Glossary","术语表"), text: T("термины определения первая помощь жгут слр анд","terms definitions first aid tourniquet CPR AED","术语 定义 急救 止血带 心肺复苏 AED"), href: "glossary.html" },
    { title: T("Вопросы и ответы","Frequently asked questions","常见问题"), text: T("частые вопросы сохранение результатов актуальность норм","saving results current rules","保存结果 现行规范"), href: "faq.html" },
    { title: T("Преподавателю","Instructor","教师"), text: T("планы занятий 45 90 минут критерии оценивания печать теста с ключом","lesson plans assessment printing tests answer key","教案 评分 打印试卷 答案"), href: "teachers.html" },
    { title: T("Мой прогресс","My progress","我的进度"), text: T("баллы уровни достижения сохранение на устройстве","scores levels achievements on device","分数 等级 成就 设备"), href: "progress.html" },
    { title: T("Обратная связь","Feedback","反馈"), text: T("сообщить об ошибке предложение опрос отзыв","report errors suggestions survey","报告错误 建议 调查"), href: "feedback.html" },
    { title: T("О ресурсе","About","关于"), text: T("паспорт ресурса структура технологии информационная безопасность версии","technology security versions","技术 安全 版本"), href: "about.html" }
  ];

  function norm(s) {
    return PP.normalizeText(s);
  }

  function esc(s) {
    return PP.escapeHtml(s);
  }

  function snippet(text, q) {
    var flat = String(text || "").replace(/\s+/g, " ").trim();
    var idx = norm(flat).indexOf(norm(q));
    if (idx === -1) idx = 0;
    var start = Math.max(0, idx - 90);
    var chunk = (start > 0 ? "… " : "") + flat.slice(start, start + 280) + (flat.length > start + 280 ? " …" : "");
    var safe = esc(chunk);
    var n = norm(safe);
    var qn = norm(q);
    if (!qn) return safe;
    var out = "";
    var i = 0;
    var p;
    while ((p = n.indexOf(qn, i)) !== -1) {
      out += safe.slice(i, p) + "<mark>" + safe.slice(p, p + qn.length) + "</mark>";
      i = p + qn.length;
    }
    return out + safe.slice(i);
  }

  function collectNpa(doc) {
    var items = [];
    doc.articles.forEach(function (art) {
      var text = [art.title];
      (art.blocks || []).forEach(function (b) {
        if (b.text) text.push(b.text);
        if (b.items) text.push(b.items.join(" "));
      });
      (art.notes || []).forEach(function (n) {
        text.push(n.title + ". " + n.text);
      });
      items.push({
        group: doc.shortTitle,
        title: doc.shortTitle + ", " + art.label + ". " + art.title,
        text: text.join(" "),
        href: "npa.html#" + doc.id + "/" + art.id
      });
    });
    if (doc.keyPoints) {
      items.push({
        group: doc.shortTitle,
        title: doc.shortTitle + T(": кратко о главном", " · Key points", " · 要点"),
        text: doc.keyPoints.join(" "),
        href: "npa.html#" + doc.id
      });
    }
    return items;
  }

  function collectMethod(idx, full) {
    var text = [full.title, full.lead, (full.tags || []).join(" ")];
    (full.sections || []).forEach(function (s) {
      text.push(s.heading || "");
      (s.paras || []).forEach(function (p) { text.push(p); });
      (s.list || []).forEach(function (l) { text.push(l); });
      if (s.table) (s.table.rows || []).forEach(function (r) { text.push(r.join(" ")); });
      (s.subsections || []).forEach(function (ss) {
        text.push(ss.heading || "");
        (ss.paras || []).forEach(function (p) { text.push(p); });
        (ss.list || []).forEach(function (l) { text.push(l); });
      });
    });
    return {
      methodId: idx.id,
      group: T("Методичка","Manual","教学材料"),
      title: idx.title,
      text: text.join(" "),
      href: "method.html#" + idx.id
    };
  }

  function loadAll() {
    if (loaded) return Promise.resolve();
    // Build in isolation: a retry must never reuse a partial index.
    var next = { npa: [], method: [], alg: [], glossary: [], faq: [], pages: [] };
    return PP.loadJson("data/npa-list.json")
      .then(function (list) {
        return Promise.all(
          list.items.map(function (it) { return PP.loadJson(it.file); })
        );
      })
      .then(function (docs) {
        docs.forEach(function (d) { next.npa = next.npa.concat(collectNpa(d)); });
        return PP.loadJson("data/method-index.json");
      })
      .then(function (idx) {
        return Promise.all(
          idx.articles.map(function (a) {
            return PP.loadJson(a.file).then(function (full) {
              next.method.push(collectMethod(a, full));
            });
          })
        );
      })
      .then(function () { return PP.loadJson("data/algorithm.json"); })
      .then(function (alg) {
        alg.nodes.forEach(function (n) {
          next.alg.push({
            group: T("Алгоритм","Algorithm","流程"),
            title: T("Пункт ", "Section ", "第") + n.num + ". " + n.short,
            text: [n.short, n.full, (n.how || []).join(" ")].join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        return PP.loadJson("data/glossary.json");
      })
      .then(function (g) {
        (g.items || []).forEach(function (it) {
          next.glossary.push({
            group: T("Глоссарий","Glossary","术语表"),
            title: it.term,
            aliases: it.aliases || [],
            text: [it.term, (it.aliases || []).join(" "), it.definition, it.source].join(" "),
            href: "glossary.html#g-" + it.id
          });
        });
        return PP.loadJson("data/faq.json");
      })
      .then(function (f) {
        (f.items || []).forEach(function (it) {
          next.faq.push({
            group: T("Вопросы","FAQ","常见问题"),
            title: it.q,
            text: [it.category, it.q, it.a.join(" ")].join(" "),
            href: "faq.html#f-" + it.id
          });
        });
        PAGES.forEach(function (p) {
          next.pages.push({ group: T("Разделы","Pages","页面"), title: p.title, text: p.text, href: p.href });
        });
        return Promise.all([
          PP.loadJson("data/special-conditions.json")
            .then(function (data) { return data.tracks || []; }, function () { return []; }),
          PP.loadJson("data/international-sources.json")
            .then(function (data) { return data.sources || []; }, function () { return []; })
        ]);
      })
      .then(function (catalogs) {
        catalogs[0].forEach(function (track) {
          next.pages.push({ group: T("Разделы","Pages","页面"), title: track.title,
            text: [track.description, track.audience].concat(track.topics || []).join(" "),
            href: "special-conditions.html#track-" + encodeURIComponent(track.id) });
        });
        catalogs[1].forEach(function (source) {
          next.pages.push({ group: T("Разделы","Pages","页面"), title: source.title,
            text: [source.organization, source.scope, source.region].join(" "),
            href: "international.html#source-" + encodeURIComponent(source.id) });
        });
        src = next;
        loaded = true;
      });
  }

  function expand(q) {
    var forms = [q];
    var key = norm(q);
    Object.keys(SYN).forEach(function (k) {
      if (key.indexOf(norm(k)) !== -1) forms = forms.concat(SYN[k]);
    });
    return forms;
  }

  function score(item, forms) {
    var title = item.normalTitle || (item.normalTitle = norm(item.title));
    var body = item.normalText || (item.normalText = norm(item.text));
    var best = 0;
    forms.forEach(function (f) {
      var n = norm(f);
      if (n.length < 2) return;
      if (title.indexOf(n) === 0) best = Math.max(best, 4);
      else if (title.indexOf(n) !== -1) best = Math.max(best, 3);
      else if (body.indexOf(n) !== -1) best = Math.max(best, 2);
    });
    return best;
  }

  function tokens(q) {
    return norm(q).split(/[^0-9a-zа-яё]+/).filter(function (t) { return t.length >= 4; });
  }

  function distance(a, b) {
    a = a || ""; b = b || "";
    var m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    var prev = [];
    for (var j = 0; j <= n; j++) prev[j] = j;
    for (var i = 1; i <= m; i++) {
      var cur = [i];
      for (var k = 1; k <= n; k++) {
        cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }

  function suggest(q) {
    var n = norm(q);
    var best = null;
    var bestD = 99;
    src.glossary.forEach(function (g) {
      var variants = [g.title].concat(g.aliases || []);
      variants.forEach(function (v) {
        var d = distance(n, norm(v));
        if (d < bestD) { bestD = d; best = g; }
      });
    });
    if (best && bestD <= 3) return best;
    return null;
  }

  var loading = null;

  function run() {
    var q = qEl.value.trim().slice(0, 120);
    if (!q || norm(q).length < 2) {
      resEl.innerHTML = "";
      statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.", "请输入至少两个字符。");
      return;
    }
    if (!loaded) {
      statusEl.textContent = T("Загрузка данных…", "Loading data…", "正在加载数据…");
      // One continuation consumes the latest input, even during a slow first load.
      if (!loading) loading = loadAll().then(run).catch(function (err) {
        loading = null;
        if (norm(qEl.value).length < 2) return;
        statusEl.textContent = "";
        PP.renderError(resEl, err);
      });
      return;
    }
    var pool = [];
    if (fNpa && fNpa.checked) pool = pool.concat(src.npa);
    if (fMethod && fMethod.checked) pool = pool.concat(src.method);
    if (fAlg && fAlg.checked) pool = pool.concat(src.alg);
    if (fGloss && fGloss.checked) pool = pool.concat(src.glossary);
    if (fFaq && fFaq.checked) pool = pool.concat(src.faq);
    if (fPages && fPages.checked) pool = pool.concat(src.pages);

    if (!pool.length) {
      statusEl.textContent = PP.getLang() === "zh" ? "请选择至少一个类别。" :
        T("Выберите хотя бы один раздел.", "Select at least one category.");
      resEl.innerHTML = "";
      return;
    }
    var exactHits = 0;
    var exactBest = 0;
    var exactScores = pool.map(function (it) {
      var e = score(it, [q]);
      if (e > 0) exactHits += 1;
      exactBest = Math.max(exactBest, e);
      return e;
    });

    var forms = expand(q);
    var toks = tokens(q);
    var scored = [];
    pool.forEach(function (it, index) {
      var s = forms.length === 1 ? exactScores[index] : score(it, forms);
      if (!s && toks.length && exactHits < 3) {
        var body = it.normalText;
        var hits = 0;
        toks.forEach(function (t) { if (body.indexOf(t) !== -1) hits += 1; });
        if (hits) s = 1 + hits * 0.25;
      }
      if (s > 0) scored.push({ item: it, s: s, exact: exactScores[index] });
    });
    scored.sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      if (b.exact !== a.exact) return b.exact - a.exact;
      return a.item.title.localeCompare(b.item.title, PP.getLang());
    });

    if (!scored.length) {
      var hint = fGloss && fGloss.checked ? suggest(q) : null;
      resEl.innerHTML = '<div class="notice"><p>' + T("По запросу «", "Nothing found for “", "未找到与“") + esc(q) +
        T("» ничего не найдено. Попробуйте изменить формулировку или проверьте написание.</p>", "”. Try different wording or check the spelling.</p>", "”相关的内容。请更换搜索词或检查拼写。</p>") +
        (hint ? '<p>' + T("Возможно, вы искали: ", "Did you mean: ", "您要查找的是：") + '<a href="' + esc(hint.href) + '">' + esc(hint.title) + "</a>.</p>" : "") +
        "</div>";
      statusEl.textContent = T("Найдено: 0.", "Found: 0.", "找到：0。");
      return;
    }

    var html = "";
    if (exactBest === 0) {
      var hint = fGloss && fGloss.checked ? suggest(q) : null;
      if (hint) {
        html += '<div class="notice"><p>' + T("Возможно, вы искали: ", "Did you mean: ", "您要查找的是：") + '<a href="' + esc(hint.href) + '">' +
          esc(hint.title) + "</a>" + T(". Показаны результаты с учётом близких формулировок.</p></div>", ". Results include close wording.</p></div>", "。结果包含近似表述。</p></div>");
      }
    }
    scored.slice(0, 80).forEach(function (h) {
      html += '<div class="search-hit-block"><div class="sh-title"><a href="' + esc(h.item.href) + '">' +
        esc(h.item.title) + "</a></div>" +
        '<div class="sh-ctx">' + snippet(h.item.text, q) + "</div>" + practiceLinks(h.item) + "</div>";
    });
    resEl.innerHTML = html;
    statusEl.textContent = T("Найдено: ", "Found: ", "找到：") + scored.length + (scored.length > 80 ? T(" (показаны первые 80)", " (first 80 shown)", "（仅显示前80项）") : "") + ".";
  }

  // Bound query length to keep typo suggestions and scoring predictable on mobile.
  qEl.maxLength = 120;

  var t;
  qEl.addEventListener("input", function () {
    clearTimeout(t);
    t = setTimeout(run, 200);
  });
  [fNpa, fMethod, fAlg, fGloss, fFaq, fPages].forEach(function (c) {
    if (c) c.addEventListener("change", run);
  });

  statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.", "请输入至少两个字符。");
  var preset = PP.query("q");
  if (preset) {
    qEl.value = preset;
    run();
  }
})();
