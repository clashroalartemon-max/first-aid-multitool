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

  function T(ru, en) {
    return (window.PP_SETTINGS && window.PP_SETTINGS.getLang && window.PP_SETTINGS.getLang() === "en") ? en : ru;
  }

  var SYN = {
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
    { title: "Как пользоваться", text: "карта разделов режимы горячие клавиши офлайн печать", href: "guide.html" },
    { title: "Глоссарий", text: "термины определения первая помощь жгут слр анд", href: "glossary.html" },
    { title: "Вопросы и ответы", text: "частые вопросы сохранение результатов актуальность норм", href: "faq.html" },
    { title: "Преподавателю", text: "планы занятий 45 90 минут критерии оценивания печать теста с ключом", href: "teachers.html" },
    { title: "Мой прогресс", text: "баллы уровни достижения сохранение на устройстве", href: "progress.html" },
    { title: "Обратная связь", text: "сообщить об ошибке предложение опрос отзыв", href: "feedback.html" },
    { title: "О ресурсе", text: "паспорт ресурса структура технологии информационная безопасность версии", href: "about.html" }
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
        title: doc.shortTitle + ": кратко о главном",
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
      group: "Методичка",
      title: idx.title,
      text: text.join(" "),
      href: "method.html#" + idx.id
    };
  }

  function loadAll() {
    if (loaded) return Promise.resolve();
    return PP.loadJson("data/npa-list.json")
      .then(function (list) {
        return Promise.all(
          list.items.map(function (it) { return PP.loadJson(it.file); })
        );
      })
      .then(function (docs) {
        docs.forEach(function (d) { src.npa = src.npa.concat(collectNpa(d)); });
        return PP.loadJson("data/method-index.json");
      })
      .then(function (idx) {
        return Promise.all(
          idx.articles.map(function (a) {
            return PP.loadJson(a.file).then(function (full) {
              src.method.push(collectMethod(a, full));
            });
          })
        );
      })
      .then(function () { return PP.loadJson("data/algorithm.json"); })
      .then(function (alg) {
        alg.nodes.forEach(function (n) {
          src.alg.push({
            group: "Алгоритм",
            title: "Пункт " + n.num + ". " + n.short,
            text: [n.short, n.full, (n.how || []).join(" ")].join(" "),
            href: "alg.html#node-" + n.id
          });
        });
        return PP.loadJson("data/glossary.json");
      })
      .then(function (g) {
        (g.items || []).forEach(function (it) {
          src.glossary.push({
            group: "Глоссарий",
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
          src.faq.push({
            group: "Вопросы",
            title: it.q,
            text: [it.category, it.q, it.a.join(" ")].join(" "),
            href: "faq.html#f-" + it.id
          });
        });
        PAGES.forEach(function (p) {
          src.pages.push({ group: "Разделы", title: p.title, text: p.text, href: p.href });
        });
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
    var title = norm(item.title);
    var body = norm(item.text);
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

  function ensureLoaded() {
    if (loaded) return Promise.resolve();
    if (!loading) {
      loading = loadAll().catch(function (err) {
        // A temporary network error must not poison future attempts.
        // Clear partial results too, otherwise a retry can duplicate entries.
        src = { npa: [], method: [], alg: [], glossary: [], faq: [], pages: [] };
        loading = null;
        throw err;
      });
    }
    return loading;
  }

  function run() {
    if (!loaded) {
      statusEl.textContent = T("Загрузка данных…", "Loading data…");
      ensureLoaded().then(run).catch(function (err) { PP.renderError(resEl, err); });
      return;
    }
    var q = qEl.value.trim();
    if (!q || norm(q).length < 2) {
      resEl.innerHTML = "";
      statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.");
      return;
    }
    var pool = [];
    if (fNpa && fNpa.checked) pool = pool.concat(src.npa);
    if (fMethod && fMethod.checked) pool = pool.concat(src.method);
    if (fAlg && fAlg.checked) pool = pool.concat(src.alg);
    if (fGloss && fGloss.checked) pool = pool.concat(src.glossary);
    if (fFaq && fFaq.checked) pool = pool.concat(src.faq);
    if (fPages && fPages.checked) pool = pool.concat(src.pages);

    var exactHits = 0;
    var exactBest = 0;
    pool.forEach(function (it) {
      var e = score(it, [q]);
      if (e > 0) exactHits += 1;
      if (e > exactBest) exactBest = e;
    });

    var forms = exactHits >= 3 ? [q] : expand(q);
    var toks = tokens(q);
    var scored = [];
    pool.forEach(function (it) {
      var s = score(it, forms);
      if (!s && toks.length && exactHits < 3) {
        var body = norm(it.text);
        var hits = 0;
        toks.forEach(function (t) { if (body.indexOf(t) !== -1) hits += 1; });
        if (hits) s = 1 + hits * 0.25;
      }
      if (s > 0) scored.push({ item: it, s: s, exact: score(it, [q]) });
    });
    scored.sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      if (b.exact !== a.exact) return b.exact - a.exact;
      return a.item.title.localeCompare(b.item.title, "ru");
    });

    if (!scored.length) {
      var hint = suggest(q);
      resEl.innerHTML = '<div class="notice"><p>' + T("По запросу «", "Nothing found for “") + esc(q) +
        T("» ничего не найдено. Попробуйте изменить формулировку или проверьте написание.</p>", "”. Try different wording or check the spelling.</p>") +
        (hint ? '<p>' + T("Возможно, вы искали: ", "Did you mean: ") + '<a href="' + esc(hint.href) + '">' + esc(hint.title) + "</a>.</p>" : "") +
        "</div>";
      statusEl.textContent = T("Найдено: 0.", "Found: 0.");
      return;
    }

    var html = "";
    if (exactBest === 0) {
      var hint = suggest(q);
      if (hint) {
        html += '<div class="notice"><p>' + T("Возможно, вы искали: ", "Did you mean: ") + '<a href="' + esc(hint.href) + '">' +
          esc(hint.title) + "</a>" + T(". Показаны результаты с учётом близких формулировок.</p></div>", ". Results include close wording.</p></div>");
      }
    }
    scored.slice(0, 80).forEach(function (h) {
      html += '<div class="search-hit-block"><div class="sh-title"><a href="' + esc(h.item.href) + '">' +
        esc(h.item.title) + "</a></div>" +
        '<div class="sh-ctx">' + snippet(h.item.text, q) + "</div></div>";
    });
    resEl.innerHTML = html;
    statusEl.textContent = T("Найдено: ", "Found: ") + scored.length + (scored.length > 80 ? T(" (показаны первые 80)", " (first 80 shown)") : "") + ".";
  }

  var t;
  qEl.addEventListener("input", function () {
    clearTimeout(t);
    t = setTimeout(run, 200);
  });
  [fNpa, fMethod, fAlg, fGloss, fFaq, fPages].forEach(function (c) {
    if (c) c.addEventListener("change", run);
  });

  statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.");
  var preset = PP.query("q");
  if (preset) {
    qEl.value = preset;
    run();
  }
})();
