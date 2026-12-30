(function () {
  "use strict";

  var src = { npa: [], method: [], alg: [], glossary: [], faq: [], pages: [], scenarios: [] };
  var loaded = false;
  var missingSources = [];

  var qEl = document.getElementById("site-q");
  var resEl = document.getElementById("site-results");
  var statusEl = document.getElementById("site-status");
  var fNpa = document.getElementById("f-npa");
  var fMethod = document.getElementById("f-method");
  var fAlg = document.getElementById("f-alg");
  var fGloss = document.getElementById("f-gloss");
  var fFaq = document.getElementById("f-faq");
  var fPages = document.getElementById("f-pages");
  var fScn = document.getElementById("f-scn");
  var hintEl = document.getElementById("precision-hint");

  function T(ru, en, zh) {
    var lang = window.PP_SETTINGS && window.PP_SETTINGS.getLang && window.PP_SETTINGS.getLang();
    return lang === "en" ? en : (lang === "zh" && zh ? zh : ru);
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
    "турникет": ["жгут", "кровотечение"],
    "aed": ["дефибриллятор", "анд"],
    "cpr": ["слр", "реанимация"],
    "сердечный массаж": ["слр", "компрессии"],
    "задохнулся": ["инородное тело", "удушье"],
    "искусственное дыхание": ["слр", "вдох"],
    "непрямой массаж": ["компрессия", "слр"],
    "клиническая смерть": ["реанимация", "слр"],
    "обморок": ["сознание"],
    "кровь": ["кровотечение", "жгут"],
    "удушение": ["инородное тело", "удушье"],
    "перелом": ["травма", "иммобилизация", "шина"],
    "дефибриллятор": ["анд"],
    "жгут": ["кровотечение", "турникет"],
    "отморожение": ["переохлаждение"],
    "скорая": ["вызов", "112"],
    "ожог": ["термический", "охлаждение"],
    "отравление": ["яд", "рвота"],
    "укус": ["змея", "насекомое"],
    "ребенок": ["дети", "несовершеннолетний"],
    "отказ": ["несогласие"],
    "грудная клетка": ["окклюзионная", "пневмоторакс"]
  };

  var PAGES = [
    { title: "Как пользоваться", en: "Guide", zh: "使用说明", text: "карта разделов режимы горячие клавиши офлайн печать", href: "guide.html" },
    { title: "Глоссарий", en: "Glossary", zh: "术语表", text: "термины определения первая помощь жгут слр анд", href: "glossary.html" },
    { title: "Вопросы и ответы", en: "FAQ", zh: "问答", text: "частые вопросы сохранение результатов актуальность норм", href: "faq.html" },
    { title: "Преподавателю", en: "For teachers", zh: "教师专区", text: "планы занятий 45 90 минут критерии оценивания печать теста с ключом", href: "teachers.html" },
    { title: "Мой прогресс", en: "My progress", zh: "我的进度", text: "баллы уровни достижения сохранение на устройстве", href: "progress.html" },
    { title: "Обратная связь", en: "Feedback", zh: "反馈", text: "сообщить об ошибке предложение опрос отзыв", href: "feedback.html" },
    { title: "О ресурсе", en: "About", zh: "关于本站", text: "паспорт ресурса структура технологии информационная безопасность версии", href: "about.html" },
    // Canonical labels copied from the existing public navigation. No
    // invented descriptions or private/lab routes are included in this index.
    { title: "Главная", en: "Home", zh: "首页", text: "", href: "index.html" },
    { title: "Справочник", en: "Reference", zh: "参考资料", text: "", href: "reference.html" },
    { title: "Нормативные акты", en: "Legal acts", zh: "规范性法律文件", text: "", href: "npa.html" },
    { title: "Алгоритм первой помощи", en: "First aid algorithm", zh: "急救流程", text: "", href: "alg.html" },
    { title: "Методичка", en: "Manual", zh: "教学材料", text: "", href: "method.html" },
    { title: "Особые условия", en: "Special conditions", zh: "特殊环境", text: "", href: "special-conditions.html" },
    { title: "Международные источники", en: "International sources", zh: "国际资料来源", text: "", href: "international.html" },
    { title: "Проверь себя", en: "Test yourself", zh: "自我检测", text: "", href: "tests.html" },
    { title: "Ситуации", en: "Scenarios", zh: "情景演练", text: "", href: "scenarios.html" },
    { title: "Инструменты", en: "Tools", zh: "工具", text: "", href: "tools.html" },
    { title: "Задание курсанту", en: "Assignment", zh: "学员任务", text: "", href: "learner.html" },
    { title: "Проверка устройства", en: "Device check", zh: "设备检查", text: "", href: "field.html" },
    { title: "Памятка", en: "One-page memo", zh: "一页备忘", text: "", href: "memo.html" },
    { title: "Поиск по сайту", en: "Site search", zh: "站内搜索", text: "", href: "search.html" }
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
      methodId: idx.id,
      group: "Методичка",
      title: idx.title,
      text: text.join(" "),
      href: "method.html#" + idx.id
    };
  }

  function loadAll() {
    if (loaded) return Promise.resolve();
    // Build in isolation: a retry must never reuse a partial index.
    var next = { npa: [], method: [], alg: [], glossary: [], faq: [], pages: [], scenarios: [] };
    var missing = [];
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
          next.glossary.push({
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
          next.faq.push({
            group: "Вопросы",
            title: it.q,
            text: [it.category, it.q, it.a.join(" ")].join(" "),
            href: "faq.html#f-" + it.id
          });
        });
        PAGES.forEach(function (p) {
          // These are the same translated labels already visible in the site's
          // navigation. Keep the Russian keywords for existing queries.
          var title = T(p.title, p.en, p.zh);
          next.pages.push({ group: "Разделы", title: title,
            text: [title, p.title, p.text].join(" "), href: p.href });
        });
        return PP.loadScenarioBankJson().then(function (bank) {
          if (!bank || !Array.isArray(bank.items)) throw new Error("Invalid scenario catalogue");
          bank.items.forEach(function (it) {
            next.scenarios.push({
              group: "Ситуации",
              title: it.title,
              text: [it.title, it.place, it.description, it.topic].join(" "),
              href: "scenarios.html?case=" + encodeURIComponent(it.id)
            });
          });
        }).catch(function () { missing.push("scenarios"); }).then(function () {
        return Promise.all([
          PP.loadJson("data/special-conditions.json")
            .then(function (data) { if (!data || !Array.isArray(data.tracks)) throw new Error("Invalid special catalogue"); return data.tracks; })
            .catch(function () { missing.push("special"); return []; }),
          PP.loadJson("data/international-sources.json")
            .then(function (data) { if (!data || !Array.isArray(data.sources)) throw new Error("Invalid international catalogue"); return data.sources; })
            .catch(function () { missing.push("international"); return []; })
        ]);
      })
      .then(function (catalogs) {
        catalogs[0].forEach(function (track) {
          next.pages.push({ group: "Разделы", title: track.title,
            text: [track.description, track.audience].concat(track.topics || []).join(" "),
            href: "special-conditions.html#track-" + encodeURIComponent(track.id) });
        });
        catalogs[1].forEach(function (source) {
          next.pages.push({ group: "Разделы", title: source.title,
            text: [source.organization, source.scope, source.region].join(" "),
            href: "international.html#source-" + encodeURIComponent(source.id) });
        });
        src = next;
        missingSources = missing;
        loaded = true;
        vocab = null;
      });
        });
  }

  function expand(q) {
    var forms = [q];
    var key = norm(q);
    Object.keys(SYN).forEach(function (k) {
      var nk = norm(k);
      var vals = SYN[k].map(norm);
      if (key.indexOf(nk) !== -1) forms = forms.concat(SYN[k]);
      else if (vals.some(function (v) { return v.length >= 3 && key.indexOf(v) !== -1; })) forms.push(k);
    });
    return forms;
  }

  function wordsOf(s) {
    return norm(s).split(/[^0-9a-zа-яё\u3400-\u9fff]+/).filter(Boolean);
  }

  function hasWord(text, word) {
    return word.length >= 2 && (" " + text + " ").indexOf(" " + word + " ") !== -1;
  }

  var ENDINGS = ["иями","ями","ами","ого","его","ому","ему","ыми","ими","иях","ах","ях","ою","ею","ую","юю","ией","ей","иям","ям","ам","ов","ев","ых","их","ий","ый","ая","ое","ее","ые","ие","ия","ии","ом","ем","ы","и","а","я","у","ю","е","о","й"];

  function stemWord(w) {
    if (!w || w.length < 5) return w;
    for (var i = 0; i < ENDINGS.length; i++) {
      var e = ENDINGS[i];
      if (w.length - e.length >= 4 && w.slice(-e.length) === e) return w.slice(0, w.length - e.length);
    }
    return w;
  }

  function stemHit(text, stem) {
    if (!stem || stem.length < 3) return false;
    var toks = text.split(/[^0-9a-zа-яё]+/);
    for (var i = 0; i < toks.length; i++) {
      var token = toks[i];
      if (!token) continue;
      var st = stemWord(token);
      if (st === stem) return true;
      if (stem.length >= 4 && (token.indexOf(stem) === 0 || st.indexOf(stem) === 0) && Math.abs(token.length - stem.length) <= 4) return true;
    }
    return false;
  }

  var vocab = null;
  function buildVocab() {
    if (vocab) return vocab;
    var set = {};
    ["npa","method","alg","glossary","faq","pages","scenarios"].forEach(function (key) {
      (src[key] || []).forEach(function (item) {
        wordsOf(item.title + " " + (item.aliases || []).join(" ")).forEach(function (w) {
          if (w.length >= 4 && w.length <= 18) set[w] = true;
        });
      });
    });
    vocab = Object.keys(set);
    return vocab;
  }

  function similarWords(q) {
    var base = wordsOf(q);
    var extra = [];
    var list = buildVocab();
    base.forEach(function (w) {
      var limit = w.length <= 5 ? 1 : 2;
      var found = 0;
      for (var i = 0; i < list.length && found < 6; i++) {
        var v = list[i];
        if (v === w || Math.abs(v.length - w.length) > limit) continue;
        if (distance(w, v) <= limit) { extra.push(v); found += 1; }
      }
    });
    return base.concat(extra);
  }

  function precision() {
    var el = document.querySelector('input[name="search-precision"]:checked');
    return el ? el.value : "root";
  }

  function score(item, forms) {
    var title = norm(item.title);
    var body = norm(item.text);
    var best = 0;
    forms.forEach(function (f) {
      var n = norm(f);
      if (n.length < 2) return;
      if (title.indexOf(n) === 0) best = Math.max(best, 4);
      else if (hasWord(title, n) || title.indexOf(n) !== -1) best = Math.max(best, 3);
      else if (hasWord(body, n) || body.indexOf(n) !== -1) best = Math.max(best, 2);
    });
    return best;
  }

  function scoreMode(item, q, mode) {
    var title = norm(item.title);
    var body = norm(item.text);
    var qn = norm(q);
    if (mode === "exact") {
      if (title.indexOf(qn) === 0) return 4;
      if (title.indexOf(qn) !== -1) return 3;
      if (body.indexOf(qn) !== -1) return 2;
      var ws = wordsOf(q);
      if (ws.length > 1 && ws.every(function (w) { return hasWord(title, w); })) return 3;
      if (ws.length > 1 && ws.every(function (w) { return hasWord(title, w) || hasWord(body, w); })) return 1;
      return 0;
    }
    if (mode === "root") {
      var literal = score(item, [q]);
      // Han text is not a Cyrillic/Latin inflected word. Use the same exact
      // substring matcher as short queries; never discard a literal hit.
      if (/[\u3400-\u9fff]/.test(qn)) return literal;
      var stems = wordsOf(q).map(stemWord).filter(function (s) { return s && s.length >= 3; });
      if (!stems.length) return literal;
      var titleHits = 0;
      var bodyHits = 0;
      stems.forEach(function (s) {
        if (stemHit(title, s)) titleHits += 1;
        else if (stemHit(body, s)) bodyHits += 1;
      });
      if (titleHits === stems.length) return Math.max(4, literal);
      if (titleHits) return Math.max(3, literal);
      if (bodyHits === stems.length) return Math.max(2, literal);
      if (bodyHits) return Math.max(1, literal);
      return literal;
    }
    if (mode === "synonym") return score(item, expand(q));
    var sims = similarWords(q);
    var best = 0;
    sims.forEach(function (w) {
      if (hasWord(title, w) || title.indexOf(w) !== -1) best = Math.max(best, 3);
      else if (hasWord(body, w) || body.indexOf(w) !== -1) best = Math.max(best, 2);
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
    if (!loading) loading = loadAll().catch(function (err) {
      loading = null;
      throw err;
    });
    return loading;
  }

  var partialNotice = null, partialText = null, partialRetry = null;
  var requiredRecovery = null, requiredRetry = null;

  // Mandatory data failure is distinct from an optional-source partial
  // result. Offer a stable keyboard retry without publishing fake hits.
  function updateRequiredRetry(show, busy) {
    if (!requiredRecovery && !show) return;
    if (!requiredRecovery) {
      requiredRecovery = document.createElement("div");
      requiredRecovery.id = "search-required-recovery";
      requiredRetry = document.createElement("button");
      requiredRetry.id = "search-required-retry";
      requiredRetry.className = "btn secondary";
      requiredRetry.type = "button";
      requiredRetry.textContent = T("Повторить загрузку поиска", "Retry search data", "重试加载搜索数据");
      requiredRetry.setAttribute("aria-controls", resEl.id);
      requiredRetry.setAttribute("aria-describedby", statusEl.id);
      requiredRecovery.appendChild(requiredRetry);
      statusEl.insertAdjacentElement("afterend", requiredRecovery);
      requiredRetry.addEventListener("click", function () {
        if (loaded || loading || requiredRetry.getAttribute("aria-disabled") === "true") return;
        run();
      });
    }
    if (!show) {
      if (!requiredRecovery.hidden && document.activeElement === requiredRetry) qEl.focus();
      requiredRecovery.hidden = true;
      requiredRetry.removeAttribute("aria-disabled");
      return;
    }
    requiredRecovery.hidden = false;
    if (busy) requiredRetry.setAttribute("aria-disabled", "true");
    else requiredRetry.removeAttribute("aria-disabled");
  }

  function selectedMissingSources() {
    return ["scenarios", "special", "international"].filter(function (key) {
      return missingSources.indexOf(key) !== -1 && (key === "scenarios" ? fScn && fScn.checked : fPages && fPages.checked);
    });
  }

  function updatePartialNotice(keys) {
    if (!keys.length) {
      if (partialNotice) {
        if (document.activeElement === partialRetry) qEl.focus();
        partialNotice.hidden = true;
      }
      return;
    }
    if (!partialNotice) {
      partialNotice = document.createElement("div");
      partialNotice.id = "search-partial";
      partialNotice.className = "notice";
      partialText = document.createElement("p");
      partialText.id = "search-partial-message";
      partialText.setAttribute("role", "status");
      partialRetry = document.createElement("button");
      partialRetry.id = "search-partial-retry";
      partialRetry.type = "button";
      partialRetry.className = "btn secondary";
      partialRetry.textContent = T("Повторить загрузку поиска", "Retry search data", "重试加载搜索数据");
      partialRetry.setAttribute("aria-controls", resEl.id);
      partialRetry.setAttribute("aria-describedby", partialText.id);
      partialNotice.append(partialText, partialRetry);
      statusEl.insertAdjacentElement("afterend", partialNotice);
      partialRetry.addEventListener("click", function () {
        if (!loaded && loading) return;
        partialRetry.setAttribute("aria-disabled", "true");
        partialText.textContent = T("Повторная загрузка источников поиска…", "Retrying search sources…", "正在重试加载搜索来源…");
        loaded = false;
        loading = null;
        run();
      });
    }
    var names = {
      scenarios: T("Ситуации", "Scenarios", "情景演练"),
      special: T("Особые условия", "Special conditions", "特殊环境"),
      international: T("Международные источники", "International sources", "国际资料来源")
    };
    partialNotice.hidden = false;
    partialRetry.removeAttribute("aria-disabled");
    partialText.textContent = T("Поиск неполный: не загрузились источники — ", "Search is incomplete: unavailable sources — ", "搜索不完整：未加载的来源 — ") +
      keys.map(function (key) { return names[key]; }).join(", ") + ".";
  }

  function availableSuffix(partial) {
    return partial ? T(" (только доступные источники)", " (available sources only)", "（仅可用来源）") : "";
  }

  function run() {
    if (!loaded) {
      statusEl.textContent = T("Загрузка данных…", "Loading data…", "正在加载数据…");
      if (requiredRecovery && !requiredRecovery.hidden) updateRequiredRetry(true, true);
      ensureLoaded().then(run).catch(function (err) {
        statusEl.textContent = T("Источники поиска недоступны. Повторите загрузку.",
          "Search sources are unavailable. Retry the load.", "搜索来源不可用，请重试加载。");
        PP.renderError(resEl, err);
        if (partialNotice && !partialNotice.hidden) {
          updateRequiredRetry(false);
          partialRetry.removeAttribute("aria-disabled");
          partialText.textContent = T("Не удалось обновить источники поиска. Повторите загрузку.", "Could not refresh search sources. Retry the load.", "无法更新搜索来源。请重试加载。");
        } else updateRequiredRetry(true, false);
      });
      return;
    }
    updateRequiredRetry(false);
    var q = qEl.value.trim().slice(0, 120);
    if (!q || norm(q).length < 2) {
      updatePartialNotice([]);
      resEl.innerHTML = "";
      statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.", "输入至少两个字符。");
      return;
    }
    var pool = [];
    if (fNpa && fNpa.checked) pool = pool.concat(src.npa);
    if (fMethod && fMethod.checked) pool = pool.concat(src.method);
    if (fAlg && fAlg.checked) pool = pool.concat(src.alg);
    if (fGloss && fGloss.checked) pool = pool.concat(src.glossary);
    if (fFaq && fFaq.checked) pool = pool.concat(src.faq);
    if (fPages && fPages.checked) pool = pool.concat(src.pages);
    if (fScn && fScn.checked) pool = pool.concat(src.scenarios);

    if (!filters.some(function (c) { return c && c.checked; })) {
      updatePartialNotice([]);
      statusEl.textContent = PP.getLang() === "zh" ? "请选择至少一个类别。" :
        T("Выберите хотя бы один раздел.", "Select at least one category.");
      resEl.innerHTML = "";
      return;
    }
    var unavailable = selectedMissingSources();
    updatePartialNotice(unavailable);
    var partial = unavailable.length > 0;
    var mode = precision();
    var exactBest = 0;
    var scored = [];
    pool.forEach(function (it) {
      var exact = score(it, [q]);
      if (exact > exactBest) exactBest = exact;
      var s = scoreMode(it, q, mode);
      if (s > 0) scored.push({ item: it, s: s, exact: exact });
    });
    scored.sort(function (a, b) {
      if (b.s !== a.s) return b.s - a.s;
      if (b.exact !== a.exact) return b.exact - a.exact;
      // An exact title is more useful than an equally scored prefix match.
      var aTitleExact = norm(a.item.title) === norm(q);
      var bTitleExact = norm(b.item.title) === norm(q);
      if (aTitleExact !== bTitleExact) return bTitleExact ? 1 : -1;
      return a.item.title.localeCompare(b.item.title, "ru");
    });

    if (!scored.length) {
      if (partial) {
        resEl.innerHTML = '<div class="notice"><p>' + T(
          "В доступных источниках совпадений нет. Для полного поиска повторите загрузку.",
          "No matches in available sources. Retry loading for a complete search.",
          "可用来源中没有匹配项。请重试加载以完成搜索。") + '</p></div>';
        statusEl.textContent = T("Найдено: 0", "Found: 0", "发现：0") + availableSuffix(true) + (PP.getLang() === "zh" ? "。" : ".");
        return;
      }
      var hint = fGloss && fGloss.checked ? suggest(q) : null;
      resEl.innerHTML = '<div class="notice"><p>' + T("По запросу «", "Nothing found for “", "未找到与“") + esc(q) +
        T("» ничего не найдено. Попробуйте изменить формулировку или проверьте написание.</p>", "”. Try different wording or check the spelling.</p>",
          "”匹配的结果。请更换搜索词或检查拼写。</p>") +
        (hint ? '<p>' + T("Возможно, вы искали: ", "Did you mean: ", "您是不是要找：") + '<a href="' +
          esc(hint.href) + '">' + esc(hint.title) + T("</a>.</p>", "</a>.</p>", "</a>。</p>") : "") +
        "</div>";
      statusEl.textContent = T("Найдено: 0.", "Found: 0.", "发现：0。");
      return;
    }

    var html = "";
    if (exactBest === 0) {
      var hint = fGloss && fGloss.checked ? suggest(q) : null;
      if (hint) {
        html += '<div class="notice"><p>' + T("Возможно, вы искали: ", "Did you mean: ", "您是不是要找：") + '<a href="' + esc(hint.href) + '">' +
          esc(hint.title) + "</a>" + T(". Показаны результаты с учётом близких формулировок.</p></div>", ". Results include close wording.</p></div>", "。结果包含相近表述。</p></div>");
      }
    }
    scored.slice(0, 80).forEach(function (h) {
      html += '<div class="search-hit-block"><div class="sh-title"><a href="' + esc(h.item.href) + '">' +
        esc(h.item.title) + "</a></div>" +
        '<div class="sh-ctx">' + snippet(h.item.text, q) + "</div>" + practiceLinks(h.item) + "</div>";
    });
    resEl.innerHTML = html;
    statusEl.textContent = T("Найдено: ", "Found: ", "发现：") + scored.length + (scored.length > 80 ? T(" (показаны первые 80)", " (first 80 shown)", "（仅显示前 80 条）") : "") + availableSuffix(partial) + (PP.getLang() === "zh" ? "。" : ".");
  }

  // Keep search state only in this browser history entry. Do not write typed
  // queries to URLs, persistent application storage or network requests.
  var filters = [fNpa, fMethod, fAlg, fGloss, fFaq, fPages, fScn];
  var precisionModes = ["exact", "root", "synonym", "similar"];
  var entryKey = "ppSearchV1";

  function rememberSearch() {
    try {
      var previous = history.state;
      if (previous !== null && (typeof previous !== "object" || Array.isArray(previous))) return;
      var next = Object.assign({}, previous || {});
      var entry = { filters: filters.map(function (c) { return !!(c && c.checked); }), mode: precision() };
      var query = qEl.value.slice(0, 120);
      if (query.trim()) entry.query = query;
      next[entryKey] = entry;
      // Clearing a preset query must also clear the already-present URL value;
      // a manually typed query is never copied into the URL.
      var url = new URL(location.href);
      if (!query.trim() && url.searchParams.has("q")) {
        url.searchParams.delete("q");
        history.replaceState(next, "", url.href);
      } else history.replaceState(next, "");
    } catch (error) { /* Search still works if history storage is unavailable. */ }
  }

  function restoreSearch() {
    var state;
    try { state = history.state && history.state[entryKey]; } catch (error) {}
    if (!state || typeof state !== "object" ||
        !Array.isArray(state.filters) || state.filters.length !== filters.length ||
        !state.filters.every(function (v) { return typeof v === "boolean"; }) ||
        precisionModes.indexOf(state.mode) === -1 ||
        (state.query !== undefined && (typeof state.query !== "string" || state.query.length > 120))) return false;
    qEl.value = state.query || "";
    filters.forEach(function (c, i) { if (c) c.checked = state.filters[i]; });
    document.querySelectorAll('input[name="search-precision"]').forEach(function (c) {
      c.checked = c.value === state.mode;
    });
    return true;
  }

  function updatePrecisionHint() {
    if (!hintEl) return;
    var hints = {
      exact: T("Дословно: совпадает введённая фраза или все слова в указанных формах, без подбора словоформ.",
        "Exact: matches the entered phrase or all entered words as written, without stemming.",
        "精确：匹配输入的短语或按原样输入的所有词，不扩展词形。"),
      root: T("По корню: ищет точные совпадения и близкие словоформы; запросы с китайскими иероглифами ищутся дословно.",
        "By stem: matches literal text and related word forms; queries containing Han characters use literal matching.",
        "词根：匹配原文及相近词形；含汉字的查询采用原文匹配。"),
      synonym: T("Синонимы: учитываются соответствия из встроенного поискового словаря.",
        "Synonyms: includes equivalents from the built-in search dictionary.",
        "同义词：包含内置搜索词典中的对应词。"),
      similar: T("Похожие слова: использует близкие написания из указателя названий и вариантов терминов.",
        "Similar: uses close spellings from indexed titles and term aliases.",
        "相似词：利用索引中的标题和术语别名匹配相近拼写。")
    };
    hintEl.textContent = hints[precision()] || "";
  }

  // Bound query length to keep typo suggestions and scoring predictable on mobile.
  qEl.placeholder = T("Поиск по сайту", "Search this site", "站内搜索");
  qEl.maxLength = 120;
  var t;
  qEl.addEventListener("input", function () {
    rememberSearch();
    clearTimeout(t);
    t = setTimeout(run, 200);
  });
  filters.forEach(function (c) {
    if (c) c.addEventListener("change", function () { rememberSearch(); run(); });
  });
  document.querySelectorAll('input[name="search-precision"]').forEach(function (c) {
    c.addEventListener("change", function () {
      rememberSearch();
      updatePrecisionHint();
      run();
    });
  });

  statusEl.textContent = T("Введите не менее двух символов.", "Type at least two characters.", "输入至少两个字符。");
  var restored = restoreSearch();
  if (!restored) {
    var preset = PP.query("q");
    if (preset) qEl.value = preset.slice(0, 120);
  }
  updatePrecisionHint();
  if (qEl.value.trim()) run();
})();
