/* Единый каталог знаний: использует проверяемые исходные материалы проекта без копирования медицинских рекомендаций. */
(function () {
  "use strict";
  var root = document.getElementById("reference-catalog");
  var search = document.getElementById("reference-search");
  var typeSelect = document.getElementById("reference-type");
  var status = document.getElementById("reference-status");
  var records = [];
  var query = "";
  var type = "all";

  function esc(value) { return PP.escapeHtml(value == null ? "" : value); }
  function norm(value) { return PP.normalizeText(value); }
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
    status.textContent = "Найдено материалов: " + filtered.length + " из " + records.length;
  }

  if (search) search.addEventListener("input", function () { query = search.value; render(); });
  if (typeSelect) typeSelect.addEventListener("change", function () { type = typeSelect.value; render(); });

  Promise.all([
    PP.loadJson("data/method-index.json"),
    PP.loadJson("data/glossary.json"),
    PP.loadJson("scenarios/bank.json")
  ]).then(function (data) {
    var methods = data[0].articles || [];
    var glossary = data[1].items || [];
    var bank = data[2];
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
        description: topic.short + ". Учебных ситуаций: " + count + ".",
        searchText: topic.id + " " + topic.short,
        href: "scenarios.html?topic=" + encodeURIComponent(topic.id)
      });
    });
    render();
  }).catch(function (error) {
    PP.renderError(root, error);
    status.textContent = "Не удалось загрузить каталог. Проверьте подключение или повторите попытку.";
  });
})();