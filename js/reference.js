/* Единый каталог знаний: связывает существующие материалы и показывает открытые пункты экспертной проверки. */
(function () {
  "use strict";
  var root = document.getElementById("reference-catalog");
  var search = document.getElementById("reference-search");
  var typeSelect = document.getElementById("reference-type");
  var status = document.getElementById("reference-status");
  var reviewRoot = document.getElementById("reference-review");
  var versionRoot = document.getElementById("reference-version");
  var records = [];
  var query = "";
  var type = "all";

  function label(ru, en, zh) {
    return PP.getLang() === "en" ? en : PP.getLang() === "zh" ? zh : ru;
  }
  function esc(value) { return PP.escapeHtml(value == null ? "" : value); }
  function norm(value) { return PP.normalizeText(value); }

  function renderVersion(release) {
    if (!versionRoot) return;
    if (!release || !release.content_release) {
      versionRoot.innerHTML = '<p role="status"><strong>Версия справочника недоступна.</strong> Статус медицинской проверки нельзя считать подтверждённым.</p>';
      return;
    }
    var statusLabel = release.review_status === "expert_review_required" ? "Требуется экспертная проверка" : "Статус проверки указан в реестре";
    versionRoot.innerHTML = '<p class="pp-kicker">Выпуск справочника</p><p><strong>' + esc(release.content_release) + '</strong> · ' + label('Дата версии ', 'Version date ', '版本日期 ') + esc(release.published_on) + '</p><p>' + esc(statusLabel) + '</p><p><a href="docs/medical-content-versioning.md">Правила версионирования</a></p>';
  }

  function renderReview(registry, methods) {
    if (!reviewRoot) return;
    if (!registry || !Array.isArray(registry.findings)) {
      reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>Статус экспертной проверки не удалось загрузить.</strong></p><p>До восстановления реестра не считайте медицинские материалы полностью проверенными. Откройте первоисточники и методические разделы перед использованием.</p></div>';
      return;
    }
    var sources = {};
    (registry.sources || []).forEach(function (source) { sources[source.id] = source; });
    var pending = registry.findings.filter(function (finding) { return finding.status === "review_required"; });
    var heading = '<section class="pp-card" style="margin:18px 0;padding:18px" aria-labelledby="reference-review-title">' +
      '<h2 id="reference-review-title">Экспертная проверка материалов</h2>' +
      '<p>' + esc(registry.scope || "Реестр редакционных замечаний не является клинической валидацией или юридическим заключением.") + '</p>' +
      '<p class="pp-level">' + label("Дата реестра ", "Register date ", "登记日期 ") + esc(registry.checked_on || "не указана") + label(' · Открытых вопросов ', ' · Pending ', ' · 待审核 ') + pending.length + '</p>';
    if (!pending.length) {
      reviewRoot.innerHTML = heading + '<p>В реестре нет пунктов со статусом «ожидает проверки». Это не заменяет независимую клиническую и юридическую экспертизу.</p></section>';
      return;
    }
    var cards = pending.map(function (finding) {
      var priority = finding.priority === "critical" ? "Критический приоритет" :
        finding.priority === "high" ? "Высокий приоритет" : "Требует внимания";
      var methodLinks = (finding.paths || []).map(function (path) {
        var entry = methods.filter(function (item) { return item.file === path; })[0];
        return entry ? '<a href="method.html#' + esc(entry.id) + '">' + esc(entry.title) + '</a>' : "";
      }).filter(Boolean);
      var sourceLinks = (finding.sources || []).map(function (id) {
        var source = sources[id];
        return source ? '<a href="' + esc(source.url) + '">' + esc(source.title) + '</a>' : "";
      }).filter(Boolean);
      return '<article class="pp-term"><p class="pp-kicker">' + priority + ' · Ожидает экспертной проверки</p>' +
        '<h3>' + esc(finding.title) + '</h3><p>' + esc(finding.id) + label(" · Практические указания по этому вопросу проходят экспертную проверку.", " · Practical guidance on this issue is under expert review.", " · 此问题的实操说明正在接受专家审核。") + '</p>' +
        (finding.required_action ? '<p><strong>Что требуется:</strong> ' + esc(finding.required_action) + '</p>' : '') +
        (methodLinks.length ? '<p><strong>Связанные материалы:</strong> ' + methodLinks.join(" · ") + '</p>' : '') +
        (sourceLinks.length ? '<p><strong>Источники для сверки:</strong> ' + sourceLinks.join(" · ") + '</p>' : '') +
        '</article>';
    }).join("");
    reviewRoot.innerHTML = heading + '<div class="pp-grid pp-grid-terms">' + cards + '</div></section>';
  }

  function makeCard(item) {
    var meta = item.type === "condition" ? "Учебная тема" : item.type === "term" ? "Термин" : "Практические ситуации";
    return '<article class="pp-term"><p class="pp-kicker">' + meta + '</p><h3><a href="' + esc(item.href) + '">' + esc(item.title) + '</a></h3><p>' + esc(item.description) + '</p>' +
      (item.source ? '<p class="pp-level">Источник: ' + esc(item.source) + '</p>' : '') +
      '<a href="' + esc(item.href) + '">' + (item.type === "scenario" ? "Открыть ситуации →" : "Открыть материал →") + '</a></article>';
  }

  function render() {
    var filtered = records.filter(function (item) {
      if (type !== "all" && item.type !== type) return false;
      return !query || norm([item.title, item.description, item.searchText, item.group].join(" ")).indexOf(norm(query)) !== -1;
    });
    var groups = [];
    filtered.forEach(function (item) {
      var name = item.group || (item.type === "condition" ? "Учебные темы" : item.type === "term" ? "Терминология" : "Практические ситуации");
      var group = groups.filter(function (g) { return g.name === name; })[0];
      if (!group) { group = { name: name, items: [] }; groups.push(group); }
      group.items.push(item);
    });
    root.innerHTML = groups.length ? groups.map(function (group) {
      return '<section class="pp-card" style="margin:14px 0;padding:18px"><h2>' + esc(group.name) + '</h2><div class="pp-grid pp-grid-terms">' +
        group.items.map(makeCard).join("") + '</div></section>';
    }).join("") : '<div class="notice"><p>По запросу ничего не найдено. Попробуйте другое название или выберите «Все материалы».</p></div>';
    status.textContent = label("Найдено материалов ", "Materials found ", "找到资料 ") + filtered.length + " / " + records.length;
  }

  if (search) search.addEventListener("input", function () { query = search.value; render(); });
  if (typeSelect) typeSelect.addEventListener("change", function () { type = typeSelect.value; render(); });

  Promise.all([
    PP.loadJson("data/method-index.json"),
    PP.loadJson("data/glossary.json"),
    PP.loadJson("scenarios/bank.json"),
    PP.loadJson("data/medical-review.json").catch(function () { return null; }),
    PP.loadJson("data/reference-release.json").catch(function () { return null; })
  ]).then(function (data) {
    var methods = data[0].articles || [];
    var glossary = data[1].items || [];
    var bank = PP_ROUTES.expand(data[2],PP.getLang());
    renderReview(data[3], methods);
    var release = data[4], registry = data[3];
    renderVersion(release);
    if (release && registry && versionRoot && release.medical_review_checked_on !== registry.checked_on) {
      versionRoot.innerHTML = '<p role="alert">Даты выпуска и реестра не согласованы. Статус экспертной проверки не подтверждён.</p>';
    }
    methods.forEach(function (item) {
      records.push({
        type: "condition", group: item.group || "Учебные темы",
        title: item.title, description: item.lead || "",
        searchText: item.id + " " + item.file,
        href: "method.html#" + encodeURIComponent(item.id)
      });
    });
    glossary.forEach(function (item) {
      records.push({
        type: "term", group: "Терминология",
        title: item.term, description: item.definition || "",
        searchText: (item.aliases || []).join(" ") + " " + (item.source || ""),
        source: item.source || "", href: "glossary.html#g-" + encodeURIComponent(item.id)
      });
    });
    var topicCounts = {};
    (bank.items || []).forEach(function (item) {
      topicCounts[item.topic] = (topicCounts[item.topic] || 0) + 1;
    });
    (bank.topics || []).forEach(function (topic) {
      var count = topicCounts[topic.id] || 0;
      if (!count) return;
      records.push({
        type: "scenario", group: "Практические ситуации",
        title: topic.title,
        description: topic.short + label(" · Учебных ситуаций ", " · Cases ", " · 情景数 ") + count + ".",
        searchText: topic.id + " " + topic.short,
        href: "scenarios.html?topic=" + encodeURIComponent(topic.id)
      });
    });
    render();
  }).catch(function (error) {
    if (reviewRoot) reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>Не удалось загрузить данные справочника и реестр экспертной проверки.</strong></p><p>Не считайте материалы полностью проверенными до восстановления загрузки.</p></div>';
    PP.renderError(root, error);
    status.textContent = "Не удалось загрузить каталог. Проверьте подключение или повторите попытку.";
  });
})();
