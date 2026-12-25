(function () {
  "use strict";
  var printBtn = document.getElementById("print-memo");
  if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

  var list = document.getElementById("field-list");
  if (!list) return;
  var items = [
    ["home", "Главная открывается, видны три входа: на месте, учёба, занятие"],
    ["alg", "Алгоритм листается по шагам"],
    ["search", "Поиск находит «жгут» в режиме «по корню» по запросу «жгута»"],
    ["scene", "Открывается хотя бы одна учебная ситуация"],
    ["tool", "Метроном или таймер жгута запускается и останавливается"],
    ["offline", "После первого открытия страница алгоритма открывается без сети"],
    ["lesson", "Занятие на 45 минут читается и печатается"],
    ["memo", "Памятка помещается на один экран или один лист"]
  ];
  var key = "pp-field-check-20261225";
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) { saved = {}; }
  var status = document.getElementById("field-status");
  function paint() {
    var n = items.filter(function (it) { return saved[it[0]]; }).length;
    if (status) status.textContent = "Отмечено " + n + " из " + items.length + ".";
  }
  items.forEach(function (it) {
    var li = document.createElement("li");
    var label = document.createElement("label");
    label.style.display = "flex";
    label.style.gap = "10px";
    label.style.alignItems = "flex-start";
    var input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !!saved[it[0]];
    input.addEventListener("change", function () {
      saved[it[0]] = input.checked;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (err) {}
      paint();
    });
    var span = document.createElement("span");
    span.textContent = it[1];
    label.appendChild(input);
    label.appendChild(span);
    li.appendChild(label);
    list.appendChild(li);
  });
  var reset = document.getElementById("field-reset");
  if (reset) reset.addEventListener("click", function () {
    saved = {};
    try { localStorage.removeItem(key); } catch (err) {}
    Array.prototype.forEach.call(list.querySelectorAll("input"), function (el) { el.checked = false; });
    paint();
  });
  paint();
})();
