/* Боковые линейки: алгоритм и оглавление слева, шпаргалка справа. Только широкий экран. */
(function () {
  "use strict";
  if (window.matchMedia && window.matchMedia("(max-width: 1679px)").matches) return;

  var steps = [
    ["1", "Безопасность места"],
    ["2", "Вызов 112 или 103"],
    ["3", "Сознание"],
    ["4", "Дыхательные пути"],
    ["5", "Дыхание"],
    ["6", "Кровотечение и СЛР"],
    ["7", "Устойчивое положение"],
    ["8", "Контроль до приезда"]
  ];

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }

  function card(kicker, title) {
    var box = el("section", "pp-rail-card");
    box.appendChild(el("p", "pp-rail-kicker", kicker));
    if (title) box.appendChild(el("h2", "pp-rail-title", title));
    return box;
  }

  function buildLeft() {
    var rail = el("aside", "pp-rail pp-rail-left");
    rail.setAttribute("aria-label", "Полевая линейка и оглавление");

    var algo = card("Полевая линейка", "Алгоритм · приказ № 220н");
    var list = el("ol");
    steps.forEach(function (step) {
      var item = el("li", "pp-rail-step");
      item.appendChild(el("span", "pp-rail-num", step[0]));
      var link = el("a", "", step[1]);
      link.href = "alg.html";
      item.appendChild(link);
      list.appendChild(item);
    });
    algo.appendChild(list);
    rail.appendChild(algo);

    var heads = Array.prototype.filter.call(
      document.querySelectorAll("main h2, main h3"),
      function (node) { return (node.textContent || "").trim().length > 1; }
    );
    if (heads.length) {
      var index = card("Оглавление атласа", "На этой странице");
      var nav = el("ul");
      heads.slice(0, 10).forEach(function (node, i) {
        if (!node.id) node.id = "pp-rail-h-" + i;
        var item = el("li");
        var link = el("a", "", node.textContent.trim());
        link.href = "#" + node.id;
        item.appendChild(link);
        nav.appendChild(item);
      });
      index.appendChild(nav);
      rail.appendChild(index);
    }
    return rail;
  }

  function buildRight() {
    var rail = el("aside", "pp-rail pp-rail-right");
    rail.setAttribute("aria-label", "Шпаргалка на месте");
    var box = card("На месте", "Коротко");
    var call = el("p", "pp-rail-note");
    call.innerHTML = "<strong>112 или 103.</strong> Адрес, что случилось, сколько пострадавших, что уже сделано.";
    var tourniquet = el("p", "pp-rail-note");
    tourniquet.innerHTML = "<strong>Жгут.</strong> Время написать и не скрывать. Самому не снимать.";
    var ban = el("p", "pp-rail-note");
    ban.innerHTML = "<strong>Нельзя.</strong> Извлекать предмет из раны. Давать пить при ранении живота. Прекращать СЛР без оснований.";
    box.appendChild(call);
    box.appendChild(tourniquet);
    box.appendChild(ban);
    var links = el("div", "pp-rail-links");
    [["alg.html", "Алгоритм"], ["scenarios.html", "Ситуации"], ["tools.html", "Инструменты"], ["npa.html", "НПА"]].forEach(function (pair) {
      var link = el("a", "", pair[1]);
      link.href = pair[0];
      links.appendChild(link);
    });
    box.appendChild(links);
    rail.appendChild(box);
    return rail;
  }

  function mount() {
    if (document.querySelector(".pp-rail")) return;
    document.body.appendChild(buildLeft());
    document.body.appendChild(buildRight());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
