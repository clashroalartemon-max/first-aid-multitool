/* Единый каталог: использует существующие статьи методички, не копируя мединструкции. */
(function () {
  "use strict";
  var root = document.getElementById("reference-catalog");
  var search = document.getElementById("reference-search");
  var status = document.getElementById("reference-status");
  var articles = [];
  var query = "";
  function esc(value) { return PP.escapeHtml(value == null ? "" : value); }
  function norm(value) { return PP.normalizeText(value); }
  function render() {
    var filtered = articles.filter(function (item) {
      return !query || norm([item.title, item.lead, item.group].join(" ")).indexOf(norm(query)) !== -1;
    });
    var groups = [];
    filtered.forEach(function (item) {
      var group = groups.filter(function (g) { return g.name === item.group; })[0];
      if (!group) { group = { name: item.group, items: [] }; groups.push(group); }
      group.items.push(item);
    });
    root.innerHTML = groups.length ? groups.map(function (group) {
      return '<section class="pp-card" style="margin:14px 0;padding:18px"><h2>' + esc(group.name) + '</h2><div class="pp-grid pp-grid-terms">' +
        group.items.map(function (item) {
          return '<article class="pp-term"><h3><a href="method.html#' + encodeURIComponent(item.id) + '">' + esc(item.title) + '</a></h3><p>' + esc(item.lead || "") + '</p><a href="method.html#' + encodeURIComponent(item.id) + '">Открыть материал →</a></article>';
        }).join("") + '</div></section>';
    }).join("") : '<div class="notice"><p>По запросу ничего не найдено. Попробуйте другое название темы.</p></div>';
    status.textContent = "Найдено тем: " + filtered.length + " из " + articles.length;
  }
  if (search) search.addEventListener("input", function () { query = search.value; render(); });
  PP.loadJson("data/method-index.json").then(function (data) {
    articles = (data.articles || []).slice();
    render();
  }).catch(function (error) { PP.renderError(root, error); status.textContent = "Не удалось загрузить каталог."; });
})();