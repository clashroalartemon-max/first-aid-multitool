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
  var catalogReady = false;
  var catalogLoading = false;
  var retryButton = null;
  var query = "";
  var type = "all";

  function esc(value) { return PP.escapeHtml(value == null ? "" : value); }
  function norm(value) { return PP.normalizeText(value); }
  function label(ru, en, zh) {
    var lang = PP.getLang();
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  function renderVersion(release) {
    if (!versionRoot) return;
    if (!release || !release.content_release) {
      versionRoot.innerHTML = '<p role="status"><strong>' + esc(label("Версия справочника недоступна.", "Reference version unavailable.", "无法获取参考资料版本。")) +
        '</strong> ' + esc(label("Статус медицинской проверки нельзя считать подтверждённым.", "The medical review status cannot be treated as confirmed.", "医学审核状态未经确认。")) + '</p>';
      return;
    }
    var statusLabel = release.review_status === "expert_review_required"
      ? label("Требуется экспертная проверка", "Expert review required", "需要专家审核")
      : release.review_status === "expert_review_confirmed"
      ? label("Профильная экспертиза содержания подтверждена. Учебные формулировки сохранены.", "Subject-matter review of the content is confirmed. Teaching wording is unchanged.", "内容已通过专业审核确认。教学表述未作改动。")
      : label("Статус проверки указан в реестре", "See the register for the review status", "审核状态见登记表");
    versionRoot.innerHTML = '<p class="pp-kicker">' + esc(label("Выпуск справочника", "Reference release", "参考资料版本")) +
      '</p><p><strong>' + esc(release.content_release) + '</strong> · ' + esc(label("опубликован", "published", "发布日期")) + ' ' + esc(release.published_on) +
      '</p><p>' + esc(statusLabel) + '</p><p><a href="docs/medical-content-versioning.md">' +
      esc(label("Правила версионирования", "Versioning rules", "版本管理规则")) + '</a></p>';
  }

  function renderReview(registry, methods) {
    if (!reviewRoot) return;
    if (!registry || !Array.isArray(registry.findings)) {
      reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>' +
        esc(label("Статус экспертной проверки не удалось загрузить.", "Could not load the expert review status.", "无法加载专家审核状态。")) +
        '</strong></p><p>' + esc(label("До восстановления реестра не считайте медицинские материалы полностью проверенными. Откройте первоисточники и методические разделы перед использованием.",
          "Until the register is available again, do not treat the medical materials as fully reviewed. Consult the primary sources and teaching materials before use.",
          "登记表恢复之前，请勿将医学材料视为已完成审核。使用前请查阅原始资料及教学材料。")) + '</p></div>';
      return;
    }
    var sources = {};
    (registry.sources || []).forEach(function (source) { sources[source.id] = source; });
    var pending = registry.findings.filter(function (finding) { return finding.status === "review_required"; });
    var heading = '<section class="pp-card" style="margin:18px 0;padding:18px" aria-labelledby="reference-review-title">' +
      '<h2 id="reference-review-title">' + esc(label("Экспертная проверка материалов", "Expert review of materials", "材料专家审核")) + '</h2>' +
      '<p>' + esc(registry.scope || label("Реестр редакционных замечаний не является клинической валидацией или юридическим заключением.",
        "The editorial review register does not constitute clinical validation or a legal opinion.", "编辑审核登记表不构成临床验证或法律意见。")) + '</p>' +
      '<p class="pp-level">' + esc(label("Дата реестра:", "Register date:", "登记表日期：")) + ' ' + esc(registry.checked_on || label("не указана", "not specified", "未注明")) +
      ' · ' + esc(label("Открытых вопросов:", "Open issues:", "待审事项：")) + ' ' + pending.length + '</p>';
    if (!pending.length) {
      reviewRoot.innerHTML = heading + '<p>' + esc(label("В реестре нет пунктов со статусом «ожидает проверки». Это не заменяет независимую клиническую и юридическую экспертизу.",
        "No entries in the register are marked as awaiting review. This does not replace independent clinical or legal review.",
        "登记表中没有标记为待审的事项。这不能替代独立的临床或法律审核。")) + '</p></section>';
      return;
    }
    var cards = pending.map(function (finding) {
      var priority = finding.priority === "critical" ? label("Критический приоритет", "Critical priority", "最高优先级") :
        finding.priority === "high" ? label("Высокий приоритет", "High priority", "高优先级") : label("Требует внимания", "Needs attention", "需要关注");
      var methodLinks = (finding.paths || []).map(function (path) {
        var entry = methods.filter(function (item) { return item.file === path; })[0];
        return entry ? '<a href="method.html#' + esc(entry.id) + '">' + esc(entry.title) + '</a>' : "";
      }).filter(Boolean);
      var sourceLinks = (finding.sources || []).map(function (id) {
        var source = sources[id];
        return source ? '<a href="' + esc(source.url) + '">' + esc(source.title) + '</a>' : "";
      }).filter(Boolean);
      return '<article class="pp-term"><p class="pp-kicker">' + esc(priority) + ' · ' +
        esc(label("Ожидает экспертной проверки", "Awaiting expert review", "等待专家审核")) + '</p>' +
        '<h3>' + esc(finding.title) + '</h3><p>' + esc(finding.id) + ' · ' +
        esc(label("Практические указания по этому вопросу проходят экспертную проверку.", "Practical guidance on this issue is undergoing expert review.", "该事项的实践指导正在接受专家审核。")) + '</p>' +
        (finding.required_action ? '<p><strong>' + esc(label("Что требуется:", "What is needed:", "待办事项：")) + '</strong> ' + esc(finding.required_action) + '</p>' : '') +
        (methodLinks.length ? '<p><strong>' + esc(label("Связанные материалы:", "Related materials:", "相关材料：")) + '</strong> ' + methodLinks.join(" · ") + '</p>' : '') +
        (sourceLinks.length ? '<p><strong>' + esc(label("Источники для сверки:", "Sources for verification:", "核查来源：")) + '</strong> ' + sourceLinks.join(" · ") + '</p>' : '') +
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
    // Search input and type changes must not replace the loading or load-error state.
    if (!catalogReady) return;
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
    }).join("") : '<div class="notice"><p>' + esc(label(
      "По запросу ничего не найдено. Попробуйте другое название или выберите «Все материалы».",
      "No materials match your search. Try another name or select “All materials”.",
      "未找到匹配的资料。请尝试其他名称，或选择“全部资料”。")) + '</p></div>';
    status.textContent = label(
      "Найдено материалов: " + filtered.length + " из " + records.length,
      "Materials found: " + filtered.length + " of " + records.length,
      "找到 " + filtered.length + " 项资料（共 " + records.length + " 项）");
  }

  if (search) search.addEventListener("input", function () { query = search.value; render(); });
  if (typeSelect) typeSelect.addEventListener("change", function () { type = typeSelect.value; render(); });

  // Keep the bundled Android view on its existing load-and-reload path.
  if (!window.PP_EMBEDDED && !location.pathname.startsWith("/assets/www/")) {
    retryButton = document.createElement("button");
    retryButton.id = "reference-retry";
    retryButton.type = "button";
    retryButton.className = "btn secondary";
    retryButton.textContent = label("Повторить загрузку", "Retry catalogue load", "重试加载目录");
    retryButton.setAttribute("aria-controls", root.id);
    retryButton.hidden = true;
    status.insertAdjacentElement("afterend", retryButton);
    retryButton.addEventListener("click", function () {
      if (!catalogLoading && !catalogReady) loadCatalog();
    });
  }

  var reviewLoad = PP.loadReferenceJson("data/medical-review.json").catch(function () { return null; });
  var versionLoad = PP.loadReferenceReleaseJson().catch(function () { return null; });
  versionLoad.then(function (release) {
    renderVersion(release);
    return reviewLoad.then(function (registry) {
      if (release && registry && versionRoot && release.medical_review_checked_on !== registry.checked_on) {
        versionRoot.innerHTML = '<p role="alert">' + esc(label("Даты выпуска и реестра не согласованы. Статус экспертной проверки не подтверждён.",
          "Release and register dates do not match. Expert review status is not confirmed.", "版本日期和登记表日期不一致。专家审核状态未经确认。")) + '</p>';
      }
    });
  });
  var initialMethodLoad = PP.loadReferenceJson("data/method-index.json");
  if (retryButton) {
    // Render the register independently once. Retrying unrelated catalogue files
    // must not replace its links, focus or unavailable status.
    Promise.all([reviewLoad, initialMethodLoad.catch(function () { return null; })]).then(function (data) {
      renderReview(data[0], data[1] && data[1].articles || []);
    });
  }

  function buildCatalog(data) {
    var methods = data[0].articles || [];
    var glossary = data[1].items || [];
    var bank = PP_ROUTES.expand(data[2],PP.getLang());
    if (!retryButton) renderReview(data[3], methods);
    var nextRecords = [];
    methods.forEach(function (item) {
      nextRecords.push({
        type: "condition", group: item.group || "Учебные темы",
        title: item.title, description: item.lead || "",
        searchText: item.id + " " + item.file,
        href: "method.html#" + encodeURIComponent(item.id)
      });
    });
    glossary.forEach(function (item) {
      nextRecords.push({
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
      nextRecords.push({
        type: "scenario", group: "Практические ситуации",
        title: topic.title,
        description: topic.short + ". Учебных ситуаций: " + count + ".",
        searchText: topic.id + " " + topic.short,
        href: "scenarios.html?topic=" + encodeURIComponent(topic.id)
      });
    });
    return nextRecords;
  }

  function loadCatalog(methods) {
    catalogLoading = true;
    if (retryButton) root.setAttribute("aria-busy", "true");
    if (retryButton && !retryButton.hidden) {
      retryButton.setAttribute("aria-disabled", "true");
      status.textContent = label("Повторная загрузка каталога…", "Retrying catalogue load…", "正在重试加载目录…");
    }
    Promise.all([
      methods || PP.loadReferenceJson("data/method-index.json"),
      PP.loadReferenceJson("data/glossary.json"),
      PP.loadReferenceJson("scenarios/bank.json"),
      retryButton ? null : reviewLoad
    ]).then(function (data) {
      records = buildCatalog(data);
      catalogReady = true;
      render();
      if (retryButton) {
        if (document.activeElement === retryButton && search) search.focus();
        retryButton.hidden = true;
      }
    }).catch(function (error) {
      catalogReady = false;
      if (!retryButton && reviewRoot) reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>' +
      esc(label("Не удалось загрузить данные справочника и реестр экспертной проверки.", "Could not load the reference catalogue and expert review register.", "无法加载参考目录和专家审核登记表。")) +
      '</strong></p><p>' + esc(label("Не считайте материалы полностью проверенными до восстановления загрузки.",
        "Do not treat the materials as fully reviewed until they can be loaded again.", "在恢复加载之前，请勿将材料视为已完成审核。")) + '</p></div>';
      PP.renderError(root, error);
      if (retryButton) retryButton.hidden = false;
      status.textContent = label("Не удалось загрузить каталог. Проверьте подключение или повторите попытку.",
        "Could not load the catalogue. Check your connection or try again.", "无法加载目录，请检查网络连接或重试。");
    }).then(function () {
      catalogLoading = false;
      if (retryButton) {
        root.removeAttribute("aria-busy");
        retryButton.removeAttribute("aria-disabled");
      }
    });
  }

  loadCatalog(initialMethodLoad);
})();
